import type Phaser from 'phaser'
import { HEIGHT, WIDTH, decoration, landmarks, maglevRailAt, roads, terrain, zoneAt } from '../data/world'
import type { Zone } from '../data/world'
import { TILE } from '../systems/state'
import { applyRelief, shoreEdge, sunShadowOffset } from './depth'
import { bayer, canvasInk, ellipseInk, hash, mix, pixelRect, shade, valueNoise } from './pixels'
import type { Ink } from './pixels'

const W = WIDTH * TILE
const H = HEIGHT * TILE
const AO = 0x140e1e
const CYAN = 0x76d8e0
const COLONY_CORE = { x1: 38, y1: 23, x2: 58, y2: 38 }
const inColonyCore = (tx: number, ty: number) =>
  tx >= COLONY_CORE.x1 && tx <= COLONY_CORE.x2 && ty >= COLONY_CORE.y1 && ty <= COLONY_CORE.y2

// One static ground light derived from depth.ts's sun vector at mid-afternoon:
// shadows fall south-east, so north/west faces catch the sun and south/east
// faces sit in shade. All baked bevels, glints and contact AO share this.
const SUN = sunShadowOffset(900)
const CAST_X = Math.max(1, Math.min(2, Math.round(SUN.dx)))
const CAST_Y = Math.max(1, Math.min(2, Math.round(SUN.dy)))
const SHADE_X = SUN.dx > 0 ? 1 : -1
const SHADE_Y = SUN.dy > 0 ? 1 : -1

type Palette = { base: number[]; dark: number; light: number; detail: number[] }
export const PALETTES: Record<Zone, Palette> = {
  flats: { base: [0x664751, 0x73515a, 0x805c61, 0x8d6767, 0x9b746d], dark: 0x4f3742, light: 0xb98a77, detail: [0xc9946a, 0xa8775a, 0xe9a585, 0x5a414c] },
  ruins: { base: [0x3c3851, 0x45405c, 0x4f4967, 0x585272, 0x645e80], dark: 0x2d2a40, light: 0x7d77a0, detail: [0x5d7f69, 0x7aa07e, 0xd37cb0, 0x353147] },
  dunes: { base: [0x7f5246, 0x8e5d4c, 0x9c6952, 0xab7559, 0xbb8461], dark: 0x6a443d, light: 0xd9a271, detail: [0xd1935e, 0xe5b47e, 0x6e8a74, 0x5e3d3a] },
  canopy: { base: [0x203d3a, 0x264741, 0x2c5148, 0x335b4f, 0x3c6757], dark: 0x182f2e, light: 0x5a8f6c, detail: [0x4f8c62, 0x6fb377, 0x9ff2cf, 0xd38fe0] },
  strand: { base: [0x6e6258, 0x7a6d60, 0x877967, 0x948571, 0xa1917b], dark: 0x584e44, light: 0xd8cbb2, detail: [0xf2ead8, 0xd8e6df, 0xbfb39e, 0x8a7c6d] },
  coast: { base: [0x435362, 0x4b5d6b, 0x546874, 0x5e727d, 0x6a7f89], dark: 0x34414f, light: 0x8aa3a8, detail: [0xd8e6df, 0x9fd4d6, 0x75b9a4, 0xc59a87] },
}

const SAND = [0x8f8478, 0xa39581, 0xb6a68c, 0xc7b797]
const WATER = [0x48a3a6, 0x3a889a, 0x2f6e89, 0x285a7b, 0x214669]

export type Shore = { x: number; y: number }
export const SHORELINE_CELL = 64
export const shorelineCells = new Map<number, Shore[]>()
export let waterMask = new Uint8Array(0)

function chamfer(mask: (i: number) => boolean) {
  // The deepest colour saturates 73 pixels offshore (146 half-pixels).
  // Capping at 255 still covers every sample and saves 40 MiB across both fields.
  const d = new Uint8Array(W * H)
  const big = 255
  for (let i = 0; i < W * H; i++) d[i] = mask(i) ? 0 : big
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    if (!d[i]) continue
    let v = d[i]
    if (x > 0) v = Math.min(v, d[i - 1] + 2)
    if (y > 0) v = Math.min(v, d[i - W] + 2)
    if (x > 0 && y > 0) v = Math.min(v, d[i - W - 1] + 3)
    if (x < W - 1 && y > 0) v = Math.min(v, d[i - W + 1] + 3)
    d[i] = v
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x
    if (!d[i]) continue
    let v = d[i]
    if (x < W - 1) v = Math.min(v, d[i + 1] + 2)
    if (y < H - 1) v = Math.min(v, d[i + W] + 2)
    if (x < W - 1 && y < H - 1) v = Math.min(v, d[i + W + 1] + 3)
    if (x > 0 && y < H - 1) v = Math.min(v, d[i + W - 1] + 3)
    d[i] = v
  }
  return d
}

function laneAt(tx: number, ty: number) {
  let horizontal = false
  let vertical = false
  for (const [x1, y1, x2, y2] of roads) {
    if (y1 === y2 && ty === y1 && tx >= x1 && tx <= x2) horizontal = true
    if (x1 === x2 && tx === x1 && ty >= y1 && ty <= y2) vertical = true
  }
  return horizontal && vertical ? 'cross' : horizontal ? 'h' : vertical ? 'v' : null
}

function roadBands(tx: number, ty: number) {
  let hCenter = -1
  let vCenter = -1
  for (const [x1, y1, x2, y2] of roads) {
    if (y1 === y2) {
      if (ty >= y1 - 1 && ty <= y1 + 1 && tx >= x1 - 1 && tx <= x2 + 1) hCenter = y1 * TILE + 8
    } else if (tx >= x1 - 1 && tx <= x1 + 1 && ty >= y1 - 1 && ty <= y2 + 1) {
      vCenter = x1 * TILE + 8
    }
  }
  return { hCenter, vCenter }
}

function busy(tx: number, ty: number) {
  return decoration(tx, ty) !== null || landmarks.some(p => Math.abs(p.x - tx) <= 2 && Math.abs(p.y - ty) <= 2)
}

function coat(r: Ink, cx: number, cy: number, rx: number, ry: number, alpha: number) {
  ellipseInk(r, AO, Math.round(cx + SHADE_X), Math.round(cy + SHADE_Y), rx + 1, ry + 1, alpha * .5, 2)
  ellipseInk(r, AO, Math.round(cx), Math.round(cy), rx, ry, alpha, 2)
}

function tuft(r: Ink, x: number, y: number, colors: number[], blades: number, tall: number, shadow = true) {
  if (shadow) {
    pixelRect(r, AO, x - (blades >> 1) + 1, y, blades, 1, .2)
    pixelRect(r, AO, x - (blades >> 1) + 2, y + 1, Math.max(1, blades - 1), 1, .1)
  }
  for (let b = 0; b < blades; b++) {
    const h = tall - (b % 2) - (b === 0 ? 1 : 0)
    const bx = x + b - (blades >> 1)
    r(colors[b % colors.length], bx, y - h, 1, h)
  }
  r(colors[0], x - (blades >> 1), y, blades, 1, .5)
}

function details(r: Ink, tx: number, ty: number, z: Zone, grounded = true) {
  const p = PALETTES[z]
  const count = 2 + Math.floor(hash(tx, ty, 41) * (z === 'canopy' ? 7 : 5))
  const free = !busy(tx, ty)
  for (let k = 0; k < count; k++) {
    const x = tx * TILE + 2 + Math.floor(hash(tx, ty, 50 + k) * 12)
    const y = ty * TILE + 3 + Math.floor(hash(tx, ty, 60 + k) * 12)
    const roll = hash(tx, ty, 70 + k)
    if (z === 'flats') {
      if (roll < .45) tuft(r, x, y, [p.detail[1], p.detail[0]], 3 + (roll * 10 | 0) % 2, 3, grounded)
      else if (roll < .7) {
        if (grounded) pixelRect(r, AO, x + 1, y + 2, 3, 1, .14)
        r(0x140e1e, x + 1, y + 1, 2, 1, .28); r(p.detail[3], x, y, 2, 1); r(p.light, x, y - 1, 1, 1, .75)
      } else if (roll < .82 && free) {
        if (grounded) { pixelRect(r, AO, x - 1, y + 1, 3, 1, .22); pixelRect(r, AO, x, y + 2, 2, 1, .1) }
        r(0x3f8a62, x, y - 1, 1, 2); r(p.detail[2], x - 1, y - 2, 3, 1); r(0xffd3a4, x, y - 2, 1, 1)
      } else {
        if (grounded) pixelRect(r, AO, x + 1, y + 1, 4, 1, .12)
        r(p.dark, x, y, 3, 1, .7); r(p.dark, x + 3, y + 1, 2, 1, .6)
      }
    } else if (z === 'ruins') {
      if (roll < .4) {
        if (grounded) pixelRect(r, AO, x + 1, y + 1, 3, 1, .16)
        r(p.detail[0], x, y, 3, 1); r(p.detail[1], x + 1, y - 1, 1, 1)
      } else if (roll < .6) {
        if (grounded) pixelRect(r, AO, x + 1, y + 1, 4, 1, .14)
        r(p.dark, x, y, 4, 1); r(p.dark, x + 3, y + 1, 3, 1)
      } else if (roll < .7 && free) {
        if (grounded) pixelRect(r, AO, x + 1, y + 1, 5, 1, .18)
        r(0x25222f, x, y, 5, 1); r(p.detail[2], x + 1, y, 1, 1)
      } else r(p.light, x, y, 1, 1, .6)
    } else if (z === 'dunes') {
      if (roll < .35) tuft(r, x, y, [0xb87a4f, p.detail[0]], 3, 4, grounded)
      else if (roll < .5) {
        if (grounded) pixelRect(r, AO, x + 1, y + 1, 3, 1, .18)
        r(p.detail[3], x, y, 2, 1); r(p.detail[1], x, y - 1, 1, 1)
      } else if (roll < .58 && free) {
        if (grounded) { pixelRect(r, AO, x, y + 1, 4, 1, .18); pixelRect(r, AO, x + 1, y + 2, 2, 1, .1) }
        r(p.detail[2], x, y - 2, 1, 3); r(p.detail[2], x - 1, y - 1, 3, 1)
      }
    } else if (z === 'canopy') {
      if (roll < .5) tuft(r, x, y, [p.detail[0], p.detail[1], 0x3b6f52], 3 + (roll * 20 | 0) % 3, 4, grounded)
      else if (roll < .62 && free) {
        if (grounded) { pixelRect(r, AO, x - 1, y + 1, 4, 1, .22); pixelRect(r, AO, x, y + 2, 2, 1, .1) }
        r(0x6c8f86, x, y - 2, 1, 3)
        r(p.detail[2], x - 1, y - 4, 3, 2)
        r(0xe4fff4, x, y - 4, 1, 1)
      } else if (roll < .7 && free) {
        if (grounded) pixelRect(r, AO, x, y + 1, 3, 1, .2)
        r(p.detail[3], x, y - 1, 2, 2); r(0xf6d3ff, x, y - 1, 1, 1)
      } else if (roll < .85) {
        if (grounded) { pixelRect(r, AO, x + 1, y + 1, 4, 1, .18); pixelRect(r, AO, x + 2, y + 2, 3, 1, .1) }
        r(0x2f6b4c, x, y, 4, 1); r(0x4f8c62, x + 1, y - 1, 2, 1)
      } else {
        if (grounded) pixelRect(r, AO, x + 1, y + 1, 5, 1, .12)
        r(0x1a3431, x, y, 5, 1, .7)
      }
    } else {
      if (roll < .3) {
        if (grounded) pixelRect(r, AO, x + 1, y + 1, 3, 1, .14)
        r(p.detail[0], x, y, 1, 1); r(p.detail[0], x + 2, y + 1, 1, 1, .7)
      } else if (roll < .5) tuft(r, x, y, [0x5f8b84, p.detail[2]], 3, 3, grounded)
      else if (roll < .6) {
        if (grounded) pixelRect(r, AO, x + 1, y + 1, 3, 1, .16)
        r(p.dark, x, y, 3, 1); r(p.light, x, y - 1, 2, 1, .6)
      }
    }
  }
}

function beachDetail(r: Ink, x: number, y: number, n: number) {
  if (n < .35) { r(0xf0ddd0, x, y, 2, 1); r(0xc59a87, x, y + 1, 2, 1) }
  else if (n < .55) { r(0x6f9a86, x, y, 1, 3); r(0x86b39b, x + 1, y + 1, 1, 2) }
  else r(0x8a7c6d, x, y, 2, 1)
}

const LANDMARK_AO: Record<string, [number, number]> = {
  tower: [12, 4], solar: [16, 5], dome: [14, 4], beacon: [6, 2],
  gate: [8, 3], lander: [12, 4], rig: [9, 3], tent: [8, 3], ark: [14, 5],
}

const DECO_AO: Record<string, [number, number]> = {
  scrub: [5, 2], rock: [6, 3], flowers: [4, 2], barrel: [4, 2], console: [5, 2],
  rubble: [5, 2], sign: [3, 1], pipe: [5, 2], crate: [4, 2], solar: [8, 3],
  cactus: [5, 3], tree: [9, 4], fern: [5, 2], mushroom: [4, 2], crystal: [6, 3], reeds: [5, 2],
}

// All overlay strokes use integer world pixels. Let the individual canvases
// clip a stroke that crosses a seam; never replay the entire world per canvas.
export function chunkInk(inks: readonly Ink[], cols: number, rows: number, shift: number): Ink {
  return (color, x, y, w, h, alpha) => {
    const right = Math.min(cols - 1, (x + w - 1) >> shift)
    const bottom = Math.min(rows - 1, (y + h - 1) >> shift)
    for (let row = Math.max(0, y >> shift); row <= bottom; row++) {
      for (let col = Math.max(0, x >> shift); col <= right; col++) {
        inks[row * cols + col](color, x, y, w, h, alpha)
      }
    }
  }
}

// Equivalent to valueNoise(px / size, py / size, seed) for integer pixels.
// Fold the four lattice corners into interpolation coefficients once per row.
// Keep Float64 precision and the original evaluation order for pixel parity.
export function terrainNoise(size: number, seed: number) {
  const cells = Math.ceil(W / size)
  const coefficients = new Float64Array(cells * 4)
  const offsets = new Uint16Array(W), weights = new Float64Array(W)
  for (let x = 0; x < W; x++) {
    const ix = Math.floor(x / size), fx = x / size - ix
    offsets[x] = ix * 4
    weights[x] = fx * fx * (3 - 2 * fx)
  }
  let row = -1
  return (px: number, py: number) => {
    const iy = Math.floor(py / size)
    if (iy !== row) {
      let a = hash(0, iy, seed), c = hash(0, iy + 1, seed)
      for (let i = 0; i < cells; i++) {
        const b = hash(i + 1, iy, seed), d = hash(i + 1, iy + 1, seed)
        coefficients[i * 4] = a
        coefficients[i * 4 + 1] = b - a
        coefficients[i * 4 + 2] = c - a
        coefficients[i * 4 + 3] = d - c - b + a
        a = b
        c = d
      }
      row = iy
    }
    const fy = py / size - iy, sy = fy * fy * (3 - 2 * fy)
    const i = offsets[px], sx = weights[px]
    return coefficients[i] + coefficients[i + 1] * sx + (coefficients[i + 2] + coefficients[i + 3] * sx) * sy
  }
}

export function drawGround(scene: Phaser.Scene) {
  const tiles = new Array<string>(WIDTH * HEIGHT)
  const zones = new Array<Zone>(WIDTH * HEIGHT)
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    tiles[y * WIDTH + x] = terrain(x, y)
    zones[y * WIDTH + x] = zoneAt(x, y)
  }
  const at = (x: number, y: number) => tiles[Math.max(0, Math.min(HEIGHT - 1, y)) * WIDTH + Math.max(0, Math.min(WIDTH - 1, x))]
  // Road edges, markings and asphalt are fixed across a 16×16 tile.
  // Resolve them once, instead of scanning the road network for each pixel.
  const roadTile = (x: number, y: number) => {
    const base = PALETTES[zones[y * WIDTH + x]].base
    const bands = roadBands(x, y)
    return {
      base, lane: laneAt(x, y),
      left: at(x - 1, y) !== 'road', right: at(x + 1, y) !== 'road',
      up: at(x, y - 1) !== 'road', down: at(x, y + 1) !== 'road',
      hCenter: bands.hCenter, vCenter: bands.vCenter,
      asphalt: [mix(base[0], 0x262230, .62), mix(base[1], 0x2a2636, .6), mix(base[2], 0x2c2838, .58)],
    }
  }
  const roadTiles = new Array<ReturnType<typeof roadTile> | undefined>(WIDTH * HEIGHT)
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    if (tiles[y * WIDTH + x] === 'road') roadTiles[y * WIDTH + x] = roadTile(x, y)
  }
  const water = new Uint8Array(W * H)
  const waterTop = Uint16Array.from({ length: W }, (_, px) => 512 + Math.floor(valueNoise(px / 18, 3, 5) * 10))
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      if (tiles[(py >> 4) * WIDTH + (px >> 4)] !== 'water' || py < waterTop[px]) continue
      if (px / TILE > shoreEdge(px, py)) water[py * W + px] = 1
    }
  }
  waterMask = water
  const toLand = chamfer(i => !water[i])
  const toWater = chamfer(i => water[i] === 1)

  const broad = terrainNoise(38, 1), grain = terrainNoise(11, 2), speck = terrainNoise(3.5, 3)
  const jitterX = terrainNoise(14, 7), jitterY = terrainNoise(14, 8)
  const groundNoise = (x: number, y: number) => broad(x, y) * .58 + grain(x, y) * .3 + speck(x, y) * .12
  const CHUNK_SHIFT = 11
  const CHUNK_SIZE = 1 << CHUNK_SHIFT
  const cols = Math.ceil(W / CHUNK_SIZE)
  const rows = Math.ceil(H / CHUNK_SIZE)
  const parts: { key: string; x0: number; y0: number; cw: number; ch: number; texture: Phaser.Textures.CanvasTexture; ctx: CanvasRenderingContext2D; image: ImageData; d: Uint8ClampedArray }[] = []
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const x0 = col << CHUNK_SHIFT
    const y0 = row << CHUNK_SHIFT
    const cw = Math.min(CHUNK_SIZE, W - x0)
    const ch = Math.min(CHUNK_SIZE, H - y0)
    const key = `ground-${col}-${row}`
    const texture = scene.textures.createCanvas(key, cw, ch)!
    const ctx = texture.getContext()
    const image = ctx.createImageData(cw, ch)
    parts.push({ key, x0, y0, cw, ch, texture, ctx, image, d: image.data })
  }
  for (const part of parts) for (let ly = 0; ly < part.ch; ly++) for (let lx = 0; lx < part.cw; lx++) {
    const px = part.x0 + lx
    const py = part.y0 + ly
    const i = py * W + px
    const tx = px >> 4
    const ty = py >> 4
    const road = roadTiles[ty * WIDTH + tx]
    const dither = bayer(px, py)
    let color: number
    if (water[i]) {
      const dist = toLand[i] / 2
      const up = py > 0 ? toLand[i - W] : 255
      const down = py < H - 1 ? toLand[i + W] : 255
      const left = px > 0 ? toLand[i - 1] : 255
      const right = px < W - 1 ? toLand[i + 1] : 255
      // Sun-facing slope of the depth contour: positive where water deepens
      // south-east (slope normal faces the NW sun).
      const facing = Math.max(-1, Math.min(1, ((right - left) + (down - up)) / 6))
      // Isometric shoreline cliff drop skirt: sample up-screen (north-west) along the iso basis.
      // Keep the bright surf waterline lip intact (dist < 2.4) so coastal foam still pops.
      let cliff = 0
      if (dist >= 2.4 && dist < 8.5) {
        for (let k = 1; k <= 7; k++) {
          const cx = px - k, cy = py - k
          if (cx >= 0 && cy >= 0 && !water[cy * W + cx]) { cliff = k; break }
        }
      }
      if (cliff > 0) {
        const band = hash(px >> 1, (py + cliff * 2) >> 1, 77)
        if (cliff <= 2) color = facing > .1 ? 0xc2b098 : 0xa89682
        else if (cliff <= 4) color = band > .5 ? 0x948374 : 0x84746b
        else if (cliff <= 6) color = band > .4 ? 0x766c6d : 0x696268
        else color = mix(0x526478, WATER[1], .45)
        if (dither > .7 && cliff < 7) color = shade(color, -.08)
      } else if (dist < 2.4) {
        // Shore waterline lip: bright foam, sun-side warmed and shadow-side cooled.
        color = facing < -.25 ? 0x9fd3d4 : 0xe6fbf4
        if (facing > .25) color = mix(color, 0xfff8ee, .35)
        else if (facing < -.25) color = mix(color, 0x5fa4b6, .3)
        else if (dither + hash(px, py, 15) * .35 > .75) color = mix(color, 0x93d8d2, .4)
      } else {
        const n = valueNoise(px / 30, py / 30, 13)
        const swell = valueNoise(px / 40, py / 12, 14)
        const phase = px * .09 + py * .5 + swell * 9
        const wave = Math.sin(phase)
        const crest = Math.cos(phase) // > 0 faces the NW sun
        if (dist < 4.2) {
          const t = Math.min(1, (dist - 2.4) / 1.8)
          color = mix(0x8fd5cf, 0x62bcc1, t)
          if (crest > .25) color = mix(color, 0xc4eee5, Math.min(.3, crest * .28))
          else if (crest < -.25) color = mix(color, 0x337e9b, Math.min(.28, -crest * .26))
        } else if (dist < 10.5) {
          // Shelved shallows: dither-banded depth with directional wave relief.
          const depth = (dist - 4.2) / 6.3 * 1.45 + n * .7 - .35
          const idx = Math.max(0, Math.min(2, Math.floor(depth + dither)))
          color = WATER[idx]
          const relief = crest * .62 + facing * .28
          if (relief > .1) color = mix(color, 0x66c6c0, Math.min(.28, relief * .3))
          else if (relief < -.1) color = mix(color, 0x1a4164, Math.min(.3, -relief * .3))
          if (wave > .35 && crest > .45 && hash(px >> 1, py >> 1, 15) > .74) color = mix(color, 0xcdf4ec, .34)
        } else if (dist < 12.4) {
          // Shallow-to-deep step: beveled shelf drop, lit NW lip / shaded SE riser.
          const base = mix(WATER[1], WATER[2], (dist - 10.5) / 1.9)
          if (facing > .08) color = mix(base, 0xa5e3dc, Math.min(.4, .16 + facing * .24))
          else if (facing < -.08) color = mix(base, 0x173754, Math.min(.42, .18 - facing * .24))
          else color = dither < .5 ? mix(base, 0x69b8bf, .18) : mix(base, 0x204a6a, .2)
        } else {
          const depth = Math.min(1, (dist - 12.4) / 58) * (WATER.length - 3) + n * .9 - .45
          const idx = Math.max(2, Math.min(WATER.length - 1, Math.floor(2 + depth + dither)))
          color = WATER[idx]
          const relief = crest * .62 + facing * .28
          if (relief > .1) color = mix(color, 0x6abec6, Math.min(.26, relief * .28))
          else if (relief < -.1) color = mix(color, 0x12294a, Math.min(.32, -relief * .32))
          if (wave > .94 && hash(px >> 1, py, 15) > .25) color = mix(color, 0x9ad9d4, .45)
          else if (wave < -.97) color = mix(color, 0x18314f, .4)
          // Subtle sun-side glint on NW-facing wave crests.
          if (crest > .35 && wave > .2 && hash(px >> 1, py >> 1, 15) > .78) {
            color = mix(color, mix(0xcff4ec, 0xfff4e0, SUN.alpha * .45), .36)
          }
        }
      }
    } else if (road) {
      // Asphalt is opaque: no biome jitter, relief or sand survives underneath it.
      const { base, asphalt, left, right, up, down, lane } = road
      const n = groundNoise(px, py)
      const lx = px & 15
      const ly = py & 15
      color = asphalt[Math.max(0, Math.min(2, Math.floor(n * 3.4 - .3 + dither - .5)))]
      if (valueNoise(px / 5, py / 5, 17) > .86) color = mix(color, base[1], .5)
      // Raised road crown: centre catches the sun, outer lanes fall to curb AO.
      const hy = road.hCenter >= 0 ? py - road.hCenter : 0
      const vx = road.vCenter >= 0 ? px - road.vCenter : 0
      let crown = 0
      if (road.hCenter >= 0) {
        const a = Math.abs(hy)
        if (a <= 2) crown += .08
        else if (a <= 5) crown += .03
        else if (a >= 20) crown -= .09
        else if (a >= 17) crown -= .04
        crown += hy < 0 ? .035 : -.035
      }
      if (road.vCenter >= 0) {
        const a = Math.abs(vx)
        if (a <= 2) crown += .06
        else if (a >= 20) crown -= .09
        else if (a >= 17) crown -= .04
        crown += vx < 0 ? .035 : -.035
      }
      if (crown > 0) color = mix(color, 0xcbbbc4, Math.min(.2, crown))
      else if (crown < 0) color = mix(color, AO, Math.min(.26, -crown))
      // Recessed wheel ruts continue across tiles and through junctions, with
      // a sunlit south/east inner wall.
      if (road.hCenter >= 0 && (hy === -4 || hy === 3)) color = mix(color, 0x1b1524, .22)
      if (road.vCenter >= 0 && (vx === -4 || vx === 3)) color = mix(color, 0x1b1524, .22)
      if (road.hCenter >= 0 && (hy === -3 || hy === 4)) color = mix(color, 0xcbbbc4, .1)
      if (road.vCenter >= 0 && (vx === -3 || vx === 4)) color = mix(color, 0xcbbbc4, .1)
      // Curb lip: north/west lit, south/east shaded, contact AO inside the lip.
      if (up && ly === 0) color = mix(color, 0xc9b6b8, .72)
      else if (left && lx === 0) color = mix(color, 0xc9b6b8, .72)
      else if (down && ly === 15) color = mix(color, AO, .68)
      else if (right && lx === 15) color = mix(color, AO, .68)
      else if ((up && ly === 1) || (left && lx === 1)) color = mix(color, AO, .36)
      else if ((down && ly === 14) || (right && lx === 14)) color = mix(color, 0x241d2d, .38)
      if ((up && ly === 2) || (left && lx === 2)) color = mix(color, AO, .16)
      if ((down && ly === 13) || (right && lx === 13)) color = mix(color, AO, .14)
      if ((up || down) && (ly === (up ? 0 : 15)) && px % 48 < 2) color = 0x7fe6d0
      if ((left || right) && (lx === (left ? 0 : 15)) && py % 48 < 2) color = 0x7fe6d0
      if (lane === 'h' && (ly === 7 || ly === 8) && px % 16 < 8) color = mix(color, 0xe5ad62, ly === 7 ? .85 : .55)
      if (lane === 'v' && (lx === 7 || lx === 8) && py % 16 < 8) color = mix(color, 0xe5ad62, lx === 7 ? .85 : .55)
      if (lane === 'cross' && (lx + ly) % 4 === 0 && lx > 2 && lx < 13 && ly > 2 && ly < 13) color = mix(color, 0xe5ad62, .35)
      if ((left || up || right || down) && hash(px, py, 18) < .18) color = mix(color, base[2], .7)
    } else {
      const jx = (jitterX(px, py) - .5) * 24
      const jy = (jitterY(px, py) - .5) * 24
      const zx = Math.max(0, Math.min(WIDTH - 1, Math.floor((px + jx) / TILE)))
      const zy = Math.max(0, Math.min(HEIGHT - 1, Math.floor((py + jy) / TILE)))
      const z = zones[zy * WIDTH + zx]
      const n = groundNoise(px, py)
      const p = PALETTES[z]
      const idx = Math.max(0, Math.min(4, Math.floor(n * 6.2 - .9 + dither - .5)))
      color = p.base[idx]
      if (z === 'dunes') {
        const ripple = Math.sin(px * .19 + py * .62 + valueNoise(px / 30, py / 30, 4) * 7)
        if (ripple > .93) color = mix(color, p.light, .55)
        else if (ripple < -.96) color = mix(color, p.dark, .6)
      } else if (z === 'ruins') {
        const sx = (px + 3) % 24
        const sy = (py + 5) % 24
        if ((sx === 0 || sy === 0) && valueNoise(px / 20, py / 20, 9) > .35) color = valueNoise(px / 6, py / 6, 10) > .7 ? p.detail[0] : p.detail[3]
        else if ((sx === 1 || sy === 1) && valueNoise(px / 20, py / 20, 9) > .35) color = mix(color, p.light, .25)
      } else if (z === 'canopy') {
        if (valueNoise(px / 7, py / 7, 16) > .82) color = mix(color, 0x46805e, .5)
      }
      color = applyRelief(color, p.light, p.dark, px, py, dither)
      const shore = toWater[i] / 2
      if (shore < 10) {
        // Wet-sand band: cool water-darkened grit with a damp sheen at the lip.
        const wet = Math.min(1, shore / 10)
        color = mix(mix(SAND[0], 0x4c5e68, .52), mix(SAND[1], 0x6f7a7c, .25), wet)
        if (dither > .5) color = mix(color, SAND[0], .16)
        if (shore < 3 && valueNoise(px / 5, py / 7, 29) > .78) color = mix(color, 0xc2eaec, .32)
        else if (shore >= 3 && valueNoise(px / 7, py / 7, 29) > .84) color = mix(color, 0xb6e8ec, .24)
      } else if (shore < 22) {
        const s = Math.max(0, Math.min(3, Math.floor(((shore - 10) / 12) * 4 + dither - .5)))
        color = SAND[3 - s]
        if (shore > 16 && dither > .5) color = mix(color, p.base[2], .5)
        if (dither < .06) color = mix(color, SAND[0], .22)
      }
    }
    const li = (ly * part.cw + lx) * 4
    part.d[li] = color >> 16 & 255
    part.d[li + 1] = color >> 8 & 255
    part.d[li + 2] = color & 255
    part.d[li + 3] = 255
  }
  for (const part of parts) part.ctx.putImageData(part.image, 0, 0)

  const r = chunkInk(parts.map(part => canvasInk(part.ctx, -part.x0, -part.y0)), cols, rows, CHUNK_SHIFT)
  // Busy landmark footprints get grounded directional contact AO.
  for (const p of landmarks) {
    const c = (p.y * TILE + 8) * W + p.x * TILE + 8
    if (water[c]) continue
    const [rx, ry] = LANDMARK_AO[p.type] ?? [8, 3]
    coat(r, p.x * TILE + 8, p.y * TILE + 14, rx, ry, .24)
  }
  for (let ty = 0; ty < HEIGHT; ty++) for (let tx = 0; tx < WIDTH; tx++) {
    if (at(tx, ty) !== 'ground') continue
    const c = (ty * TILE + 8) * W + tx * TILE + 8
    if (toWater[c] < 6) continue
    // Busy decoration clusters get contact AO outside the colony core so the
    // core stays calm, and details add their own grounded micro-shadows.
    if (!inColonyCore(tx, ty)) {
      const deco = decoration(tx, ty)
      if (deco) {
        const [rx, ry] = DECO_AO[deco] ?? [4, 2]
        coat(r, tx * TILE + 8, ty * TILE + 12, rx, ry, .18)
      }
    }
    if (toWater[c] < 40) {
      if (hash(tx, ty, 90) < .35) beachDetail(r, tx * TILE + 4 + Math.floor(hash(tx, ty, 91) * 8), ty * TILE + 4 + Math.floor(hash(tx, ty, 92) * 8), hash(tx, ty, 93))
      continue
    }
    details(r, tx, ty, zones[ty * WIDTH + tx], !inColonyCore(tx, ty))
  }
  for (const [x1, y1, x2, y2] of roads) {
    for (let x = x1; x <= x2; x += 4) for (let y = y1; y <= y2; y += 4) {
      if (hash(x, y, 95) > .4 || at(x, y) !== 'road') continue
      const lane = laneAt(x, y)
      if (!lane || lane === 'cross') continue
      const len = hash(x, y, 99) > .5 ? 4 : 3
      if (lane === 'h') {
        // Stay inside one wheel lane so centre markings and curb lips survive.
        const lx = 3 + Math.floor(hash(x, y, 98) * 5)
        const ly = (hash(x, y, 96) < .5 ? 3 : 9) + Math.floor(hash(x, y, 97) * 3)
        const cx = x * TILE + lx
        const cy = y * TILE + ly
        // Recessed crack: grounded AO under it, sunlit south lip, short branch.
        pixelRect(r, AO, cx + 1, cy + 1, len, 1, .2)
        pixelRect(r, 0x1f1b28, cx, cy, len, 1, .62)
        pixelRect(r, 0xcbbbc4, cx, cy + 1, len - 1, 1, .12)
        pixelRect(r, 0x1f1b28, cx + len - 1, cy + 1, 2, 1, .52)
      } else {
        const lx = (hash(x, y, 96) < .5 ? 3 : 9) + Math.floor(hash(x, y, 97) * 3)
        const ly = 3 + Math.floor(hash(x, y, 98) * 5)
        const cx = x * TILE + lx
        const cy = y * TILE + ly
        pixelRect(r, AO, cx + 1, cy + 1, 1, len, .2)
        pixelRect(r, 0x1f1b28, cx, cy, 1, len, .62)
        pixelRect(r, 0xcbbbc4, cx + 1, cy, 1, len - 1, .12)
        pixelRect(r, 0x1f1b28, cx + 1, cy + len - 1, 1, 2, .52)
      }
    }
  }

  for (let ty = 0; ty < HEIGHT; ty++) for (let tx = 0; tx < WIDTH; tx++) {
    const rail = maglevRailAt(tx, ty)
    if (!rail) continue
    const x = tx * TILE
    const y = ty * TILE
    const rust = hash(tx, ty, 120)
    const metal = rust < .3 ? 0x8a6248 : 0x847a98
    const metalLit = shade(metal, .34)
    const metalDark = shade(metal, -.42)
    if (rail === 'h' || rail === 'cross') {
      // Grounded cast shadow line south/east of the raised bed.
      pixelRect(r, AO, x, y + 13, 16, 2, .26)
      pixelRect(r, AO, x + CAST_X, y + 15, 16, 1, .14)
      // Ballast shoulder and beveled bed: north lip lit, south lip shaded.
      pixelRect(r, 0x241f30, x, y + 3, 16, 10, .86)
      pixelRect(r, shade(0x453a4c, .16), x, y + 3, 16, 1, .75)
      pixelRect(r, shade(0x453a4c, -.35), x, y + 12, 16, 1, .85)
      for (let k = 0; k < 16; k += 4) {
        // Sleepers with sunlit north lip and shaded south contact.
        pixelRect(r, shade(0x453a4c, .22), x + k, y + 4, 2, 8, 1)
        pixelRect(r, shade(0x453a4c, .42), x + k, y + 4, 2, 1, .75)
        pixelRect(r, shade(0x453a4c, -.3), x + k + 1, y + 5, 1, 7, .7)
        pixelRect(r, AO, x + k + 2, y + 6, 1, 7, .26)
      }
      for (let k = 0; k < 4; k++) {
        const gx = x + 1 + Math.floor(hash(tx, ty, 121 + k) * 14)
        const gy = y + 4 + Math.floor(hash(tx, ty, 125 + k) * 8)
        pixelRect(r, k % 2 ? 0x756880 : 0x2a2236, gx, gy, 1, 1, k % 2 ? .35 : .45)
      }
      // Powered-line rim glow along the guide rails.
      pixelRect(r, CYAN, x, y + 4, 16, 1, .22)
      pixelRect(r, CYAN, x, y + 11, 16, 1, .16)
      pixelRect(r, CYAN, x, y + 8, 16, 1, .1)
      // Twin raised guide rails: lit north edge, shaded underside.
      pixelRect(r, metal, x, y + 5, 16, 2, 1)
      pixelRect(r, metalLit, x, y + 5, 16, 1, .85)
      pixelRect(r, metalDark, x, y + 6, 16, 1, .8)
      pixelRect(r, 0xe4dcf6, x, y + 5, 16, 1, .45)
      pixelRect(r, metal, x, y + 9, 16, 2, 1)
      pixelRect(r, metalLit, x, y + 9, 16, 1, .85)
      pixelRect(r, metalDark, x, y + 10, 16, 1, .8)
      pixelRect(r, 0xe4dcf6, x, y + 9, 16, 1, .45)
    }
    if (rail === 'v' || rail === 'cross') {
      pixelRect(r, AO, x + 13, y, 2, 16, .26)
      pixelRect(r, AO, x + 15, y + CAST_Y, 1, 16, .14)
      pixelRect(r, 0x241f30, x + 3, y, 10, 16, .86)
      pixelRect(r, shade(0x453a4c, .16), x + 3, y, 1, 16, .75)
      pixelRect(r, shade(0x453a4c, -.35), x + 12, y, 1, 16, .85)
      for (let k = 0; k < 16; k += 4) {
        pixelRect(r, shade(0x453a4c, .22), x + 4, y + k, 8, 2, 1)
        pixelRect(r, shade(0x453a4c, .42), x + 4, y + k, 8, 1, .75)
        pixelRect(r, shade(0x453a4c, -.3), x + 5, y + k + 1, 7, 1, .7)
        pixelRect(r, AO, x + 5, y + k + 2, 7, 1, .26)
      }
      for (let k = 0; k < 4; k++) {
        const gx = x + 4 + Math.floor(hash(tx, ty, 131 + k) * 8)
        const gy = y + 1 + Math.floor(hash(tx, ty, 135 + k) * 14)
        pixelRect(r, k % 2 ? 0x756880 : 0x2a2236, gx, gy, 1, 1, k % 2 ? .35 : .45)
      }
      pixelRect(r, CYAN, x + 4, y, 1, 16, .22)
      pixelRect(r, CYAN, x + 11, y, 1, 16, .16)
      pixelRect(r, CYAN, x + 8, y, 1, 16, .1)
      pixelRect(r, metal, x + 5, y, 2, 16, 1)
      pixelRect(r, metalLit, x + 5, y, 1, 16, .85)
      pixelRect(r, metalDark, x + 6, y, 1, 16, .8)
      pixelRect(r, 0xe4dcf6, x + 5, y, 1, 16, .45)
      pixelRect(r, metal, x + 9, y, 2, 16, 1)
      pixelRect(r, metalLit, x + 9, y, 1, 16, .85)
      pixelRect(r, metalDark, x + 10, y, 1, 16, .8)
      pixelRect(r, 0xe4dcf6, x + 9, y, 1, 16, .45)
    }
  }

  shorelineCells.clear()
  for (let py = 0; py < H; py += 3) for (let px = 0; px < W; px += 2) {
    const i = py * W + px
    if (!water[i] || toLand[i] > 6 || toLand[i] < 3) continue
    const point = { x: px, y: py }
    const key = Math.floor(px / SHORELINE_CELL) + Math.floor(py / SHORELINE_CELL) * 64
    const cell = shorelineCells.get(key)
    if (cell) cell.push(point)
    else shorelineCells.set(key, [point])
  }
  for (const part of parts) part.texture.refresh()
  return parts
}

export const isWaterPixel = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < W && y < H && waterMask[(y | 0) * W + (x | 0)] === 1
