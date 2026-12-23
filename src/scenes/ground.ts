import type Phaser from 'phaser'
import { HEIGHT, WIDTH, decoration, landmarks, maglevRailAt, roads, terrain, zoneAt } from '../data/world'
import type { Zone } from '../data/world'
import { TILE } from '../systems/state'
import { applyRelief, shoreEdge } from './depth'
import { bayer, canvasInk, hash, mix, valueNoise } from './pixels'
import type { Ink } from './pixels'

const W = WIDTH * TILE
const H = HEIGHT * TILE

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

function busy(tx: number, ty: number) {
  return decoration(tx, ty) !== null || landmarks.some(p => Math.abs(p.x - tx) <= 2 && Math.abs(p.y - ty) <= 2)
}

function tuft(r: Ink, x: number, y: number, colors: number[], blades: number, tall: number) {
  for (let b = 0; b < blades; b++) {
    const h = tall - (b % 2) - (b === 0 ? 1 : 0)
    const bx = x + b - (blades >> 1)
    r(colors[b % colors.length], bx, y - h, 1, h)
  }
  r(colors[0], x - (blades >> 1), y, blades, 1, .5)
}

function details(r: Ink, tx: number, ty: number, z: Zone) {
  const p = PALETTES[z]
  const count = 2 + Math.floor(hash(tx, ty, 41) * (z === 'canopy' ? 7 : 5))
  const free = !busy(tx, ty)
  for (let k = 0; k < count; k++) {
    const x = tx * TILE + 2 + Math.floor(hash(tx, ty, 50 + k) * 12)
    const y = ty * TILE + 3 + Math.floor(hash(tx, ty, 60 + k) * 12)
    const roll = hash(tx, ty, 70 + k)
    if (z === 'flats') {
      if (roll < .45) tuft(r, x, y, [p.detail[1], p.detail[0]], 3 + (roll * 10 | 0) % 2, 3)
      else if (roll < .7) { r(0x140e1e, x + 1, y + 1, 2, 1, .28); r(p.detail[3], x, y, 2, 1); r(p.light, x, y - 1, 1, 1, .75) }
      else if (roll < .82 && free) { r(0x3f8a62, x, y - 1, 1, 2); r(p.detail[2], x - 1, y - 2, 3, 1); r(0xffd3a4, x, y - 2, 1, 1) }
      else { r(p.dark, x, y, 3, 1, .7); r(p.dark, x + 3, y + 1, 2, 1, .6) }
    } else if (z === 'ruins') {
      if (roll < .4) { r(p.detail[0], x, y, 3, 1); r(p.detail[1], x + 1, y - 1, 1, 1) }
      else if (roll < .6) { r(p.dark, x, y, 4, 1); r(p.dark, x + 3, y + 1, 3, 1) }
      else if (roll < .7 && free) { r(0x25222f, x, y, 5, 1); r(p.detail[2], x + 1, y, 1, 1) }
      else r(p.light, x, y, 1, 1, .6)
    } else if (z === 'dunes') {
      if (roll < .35) tuft(r, x, y, [0xb87a4f, p.detail[0]], 3, 4)
      else if (roll < .5) { r(p.detail[3], x, y, 2, 1); r(p.detail[1], x, y - 1, 1, 1) }
      else if (roll < .58 && free) { r(p.detail[2], x, y - 2, 1, 3); r(p.detail[2], x - 1, y - 1, 3, 1) }
    } else if (z === 'canopy') {
      if (roll < .5) tuft(r, x, y, [p.detail[0], p.detail[1], 0x3b6f52], 3 + (roll * 20 | 0) % 3, 4)
      else if (roll < .62 && free) {
        r(0x6c8f86, x, y - 2, 1, 3)
        r(p.detail[2], x - 1, y - 4, 3, 2)
        r(0xe4fff4, x, y - 4, 1, 1)
      } else if (roll < .7 && free) { r(p.detail[3], x, y - 1, 2, 2); r(0xf6d3ff, x, y - 1, 1, 1) }
      else if (roll < .85) { r(0x2f6b4c, x, y, 4, 1); r(0x4f8c62, x + 1, y - 1, 2, 1) }
      else r(0x1a3431, x, y, 5, 1, .7)
    } else {
      if (roll < .3) { r(p.detail[0], x, y, 1, 1); r(p.detail[0], x + 2, y + 1, 1, 1, .7) }
      else if (roll < .5) tuft(r, x, y, [0x5f8b84, p.detail[2]], 3, 3)
      else if (roll < .6) { r(p.dark, x, y, 3, 1); r(p.light, x, y - 1, 2, 1, .6) }
    }
  }
}

function beachDetail(r: Ink, x: number, y: number, n: number) {
  if (n < .35) { r(0xf0ddd0, x, y, 2, 1); r(0xc59a87, x, y + 1, 2, 1) }
  else if (n < .55) { r(0x6f9a86, x, y, 1, 3); r(0x86b39b, x + 1, y + 1, 1, 2) }
  else r(0x8a7c6d, x, y, 2, 1)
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
    return {
      base, lane: laneAt(x, y),
      left: at(x - 1, y) !== 'road', right: at(x + 1, y) !== 'road',
      up: at(x, y - 1) !== 'road', down: at(x, y + 1) !== 'road',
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
      if (dist < 2.2) color = 0xd8f3ea
      else if (dist < 3.6) color = 0x93d8d2
      else {
        const depth = Math.min(1, (dist - 3) / 70) * (WATER.length - 1) + valueNoise(px / 30, py / 30, 13) * .9 - .45
        color = WATER[Math.max(0, Math.min(WATER.length - 1, Math.floor(depth + dither)))]
        const wave = Math.sin(px * .09 + py * .5 + valueNoise(px / 40, py / 12, 14) * 9)
        if (wave > .94 && hash(px >> 1, py, 15) > .25) color = mix(color, 0x9ad9d4, .45)
        else if (wave < -.97) color = mix(color, 0x18314f, .4)
      }
    } else if (road) {
      // Asphalt is opaque: no biome jitter, relief or sand survives underneath it.
      const { base, asphalt, left, right, up, down, lane } = road
      const n = groundNoise(px, py)
      const lx = px & 15
      const ly = py & 15
      color = asphalt[Math.max(0, Math.min(2, Math.floor(n * 3.4 - .3 + dither - .5)))]
      if (valueNoise(px / 5, py / 5, 17) > .86) color = mix(color, base[1], .5)
      if ((up && ly === 0) || (left && lx === 0)) color = 0x9a8890
      else if ((up && ly === 1) || (left && lx === 1)) color = 0x5a4c58
      else if ((down && ly === 15) || (right && lx === 15)) color = 0x2a2232
      else if ((down && ly === 14) || (right && lx === 14)) color = 0x8a7880
      if ((up || down) && (ly === (up ? 0 : 15)) && px % 48 < 2) color = 0x7fe6d0
      if ((left || right) && (lx === (left ? 0 : 15)) && py % 48 < 2) color = 0x7fe6d0
      if (lane === 'h' && (ly === 7 || ly === 8) && px % 16 < 8) color = mix(color, 0xe5ad62, ly === 7 ? .85 : .55)
      if (lane === 'v' && (lx === 7 || lx === 8) && py % 16 < 8) color = mix(color, 0xe5ad62, lx === 7 ? .85 : .55)
      // 2.75D recessed wheel-track ruts & soft curb contact shadow
      if (lane === 'h' && (ly === 4 || ly === 11)) color = mix(color, 0x1b1524, .18)
      if (lane === 'v' && (lx === 4 || lx === 11)) color = mix(color, 0x1b1524, .18)
      if ((up && ly === 2) || (left && lx === 2)) color = mix(color, 0x140e1e, .22)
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
      if (shore < 22) {
        const s = Math.max(0, Math.min(3, Math.floor((shore / 22) * 4 + dither - .5)))
        color = shore < 5 ? mix(SAND[0], 0x5e6b72, .35) : SAND[3 - s]
        if (shore > 15 && dither > .5) color = mix(color, p.base[2], .5)
        // Wet-sand 2.75D sheen highlights near the waterline
        if (shore >= 2 && shore < 10 && valueNoise(px / 7, py / 7, 29) > .82) color = mix(color, 0xb6e8ec, .35)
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
  for (let ty = 0; ty < HEIGHT; ty++) for (let tx = 0; tx < WIDTH; tx++) {
    if (at(tx, ty) !== 'ground') continue
    const c = (ty * TILE + 8) * W + tx * TILE + 8
    if (toWater[c] < 6) continue
    if (toWater[c] < 40) {
      if (hash(tx, ty, 90) < .35) beachDetail(r, tx * TILE + 4 + Math.floor(hash(tx, ty, 91) * 8), ty * TILE + 4 + Math.floor(hash(tx, ty, 92) * 8), hash(tx, ty, 93))
      continue
    }
    details(r, tx, ty, zones[ty * WIDTH + tx])
  }
  for (const [x1, y1, x2, y2] of roads) {
    for (let x = x1; x <= x2; x += 4) for (let y = y1; y <= y2; y += 4) {
      if (hash(x, y, 95) > .4 || at(x, y) !== 'road') continue
      const px = x * TILE + Math.floor(hash(x, y, 96) * 12)
      const py = y * TILE + Math.floor(hash(x, y, 97) * 12)
      r(0x1f1b28, px, py, 4, 1, .6)
      r(0x1f1b28, px + 3, py + 1, 3, 1, .6)
    }
  }

  for (let ty = 0; ty < HEIGHT; ty++) for (let tx = 0; tx < WIDTH; tx++) {
    const rail = maglevRailAt(tx, ty)
    if (!rail) continue
    const x = tx * TILE
    const y = ty * TILE
    const rust = hash(tx, ty, 120)
    const metal = rust < .3 ? 0x8a6248 : 0x847a98
    if (rail === 'h' || rail === 'cross') {
      r(0x241f30, x, y + 3, 16, 10, .7)
      for (let k = 0; k < 16; k += 4) r(0x453a4c, x + k, y + 4, 2, 8)
      r(metal, x, y + 5, 16, 2)
      r(0xc8bce0, x, y + 5, 16, 1, .8)
      r(metal, x, y + 9, 16, 2)
      r(0xc8bce0, x, y + 9, 16, 1, .8)
    }
    if (rail === 'v' || rail === 'cross') {
      r(0x241f30, x + 3, y, 10, 16, .7)
      for (let k = 0; k < 16; k += 4) r(0x453a4c, x + 4, y + k, 8, 2)
      r(metal, x + 5, y, 2, 16)
      r(0xc8bce0, x + 5, y, 1, 16, .8)
      r(metal, x + 9, y, 2, 16)
      r(0xc8bce0, x + 9, y, 1, 16, .8)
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
