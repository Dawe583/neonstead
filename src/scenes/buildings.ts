import type Phaser from 'phaser'
import type { Block, Zone } from '../data/world'
import type { Light } from './art'
import { hash, mix, paint, shade } from './pixels'
import type { Ink } from './pixels'

type Style = {
  wall: number[]
  roof: number[]
  trim: number
  glass: number[]
  neon: number[]
  height: [number, number]
}

const STYLES: Record<Zone, Style> = {
  flats: { wall: [0x8a5a4e, 0xa86f5c, 0x6a4440], roof: [0x5b4a52, 0x77636a, 0x433842], trim: 0xe5ad62, glass: [0xffc98a, 0xffe3b0], neon: [0xff9a6a, 0xffd38a], height: [26, 36] },
  ruins: { wall: [0x4a4462, 0x5f5880, 0x353049], roof: [0x2f2a42, 0x433e5a, 0x241f33], trim: 0x8a83a8, glass: [0xd77fb8, 0x76d8e0], neon: [0xff8fc7, 0x7fe6d0, 0xb9a6ff], height: [44, 86] },
  dunes: { wall: [0xc79a6c, 0xe0b787, 0x9c7550], roof: [0xb88a5e, 0xd4a878, 0x8f6a48], trim: 0x6f5a52, glass: [0xffd38a, 0x9ff6dc], neon: [0xffc074, 0x9ff6dc], height: [22, 32] },
  canopy: { wall: [0x3e5a56, 0x557a6e, 0x2c403e], roof: [0x5f9a86, 0x8fcab0, 0x3f6e60], trim: 0x9ff6dc, glass: [0x8ff7d8, 0xc9f5de], neon: [0x8ff7d8, 0xb6ffda], height: [28, 42] },
  strand: { wall: [0x8a8078, 0x9a8d7c, 0x6e6258], roof: [0x5c5350, 0x706660, 0x4a4340], trim: 0xe8dcc0, glass: [0xfff2d8, 0xe8f2e8], neon: [0xf2e4b8, 0xd8f2e8], height: [22, 30] },
  coast: { wall: [0x4f6475, 0x6a8296, 0x3a4a58], roof: [0x34404e, 0x4a5a6a, 0x27303c], trim: 0xd9e6ee, glass: [0x9fdcff, 0xffd38a], neon: [0x9fdcff, 0x7fe6d0], height: [26, 38] },
}

export const blockHeight = (b: Block) => {
  const [lo, hi] = STYLES[b.zone].height
  return Math.round(lo + hash(b.x, b.y, 41) * (hi - lo)) + (b.zone === 'ruins' ? b.w * 3 : 0)
}
const roofDepth = (b: Block) => b.h * 16 - 6

function roof(r: Ink, b: Block, st: Style, W: number, top: number, depth: number) {
  const [base, light, dark] = st.roof
  r(dark, 0, top, W, depth)
  r(base, 1, top + 1, W - 2, depth - 2)
  // 2.75D beveled parapet wall: sunlit north lip, shaded east/west coping, south cornice
  r(light, 1, top + 1, W - 2, 1)
  r(mix(light, 0xffffff, .22), 2, top + 1, Math.max(1, W - 6), 1)
  r(shade(base, -.22), 1, top + depth - 3, W - 2, 2)
  r(st.trim, 1, top + depth - 1, W - 2, 1)
  r(mix(base, light, .35), 1, top + 2, 2, depth - 4)
  r(mix(base, dark, .55), W - 4, top + 1, 3, depth - 2)
  // Fine rooftop gravel/panel seam micro-detail for close inspection
  if (depth >= 12) {
    for (let px = 6; px < W - 6; px += 12) r(shade(base, -.08), px, top + 2, 1, depth - 5)
    for (let py = top + 5; py < top + depth - 3; py += 7) r(shade(base, -.06), 2, py, W - 5, 1)
  }
  const seed = b.x * 7 + b.y
  if (b.zone === 'dunes') {
    for (let x = 4; x + 10 < W - 3; x += 13) for (let y = top + 3; y + 6 < top + depth - 3; y += 8) {
      r(0x2a3140, x, y, 10, 6)
      r(0x4f7ea0, x + 1, y + 1, 8, 4)
      r(0x8fc6e0, x + 1, y + 1, 3, 1)
      r(0x6f5a52, x + 4, y + 6, 1, 1)
    }
  } else if (b.zone === 'canopy') {
    for (let x = 2; x < W - 2; x += 6) r(0x2f5a50, x, top + 1, 1, depth - 2)
    for (let y = top + 3; y < top + depth - 2; y += 5) r(0x2f5a50, 1, y, W - 2, 1)
    for (let i = 0; i < W / 6; i++) {
      const x = 2 + Math.floor(hash(seed, i, 42) * (W - 6))
      const y = top + 2 + Math.floor(hash(seed, i, 43) * (depth - 5))
      r(0x6fc07a, x, y, 3, 2)
      r(0xb2d789, x + 1, y, 1, 1)
    }
    r(0xc9f5de, 3, top + 2, 6, 1)
  } else {
    for (let i = 0; i < 2 + W / 24; i++) {
      const x = 3 + Math.floor(hash(seed, i, 44) * (W - 12))
      const y = top + 2 + Math.floor(hash(seed, i, 45) * Math.max(1, depth - 9))
      const kind = Math.floor(hash(seed, i, 46) * 4)
      if (kind === 0) {
        r(0x2a2638, x, y, 8, 6); r(0x7a768c, x + 1, y + 1, 6, 4); r(0x3a364a, x + 2, y + 2, 4, 2)
        r(0x2a2638, x + 1, y + 6, 6, 1)
      } else if (kind === 1) {
        r(0x3a3b4a, x, y, 5, 5); r(0x9a9cae, x + 1, y + 1, 3, 3); r(0xd6d8e6, x + 1, y + 1, 1, 1)
        r(0x6f6a88, x + 2, y - 5, 1, 5); r(0xff8fc7, x + 1, y - 6, 3, 1)
      } else if (kind === 2) {
        r(0x3a5a6a, x, y, 7, 7); r(0x5a8a9a, x + 1, y + 1, 5, 5); r(0xa8d8e0, x + 1, y + 1, 2, 1)
        r(0x27303c, x, y + 7, 7, 1)
      } else {
        r(0x4a4048, x, y, 9, 3); r(0x6a5a62, x, y, 9, 1)
        for (let k = 1; k < 9; k += 2) r(0x2a2230, x + k, y + 1, 1, 2)
      }
    }
    r(0x6f6a88, W - 5, top - 9, 1, 10)
    r(st.neon[0], W - 6, top - 10, 3, 2)
  }
}

function wall(r: Ink, b: Block, st: Style, W: number, top: number, H: number) {
  const [base, light, dark] = st.wall
  const seed = b.x * 13 + b.y * 3
  r(dark, 0, top, W, H)
  r(base, 1, top, W - 2, H - 1)
  // 2.75D roof-overhang ambient occlusion band + sunlit cornice lip
  const ao = Math.max(2, Math.min(5, Math.round(H * 0.08)))
  r(shade(base, -.34), 1, top, W - 2, ao, .65)
  r(light, 1, top, W - 2, 1)
  r(mix(base, light, .28), 1, top + 1, 2, H - 2)
  r(mix(base, dark, .48), W - 4, top + 1, 3, H - 1)
  // Grounded stone/steel plinth base and contact shadow
  r(shade(base, -.24), 1, top + H - 5, W - 2, 4)
  r(shade(base, -.38), 1, top + H - 2, W - 2, 1)
  for (let rx = 4; rx < W - 4; rx += 8) r(mix(base, light, .2), rx, top + H - 4, 1, 1)
  if (b.zone === 'flats' || b.zone === 'coast') {
    for (let x = 3; x < W - 2; x += 3) r(shade(base, b.zone === 'coast' ? -.08 : .06), x, top + 1, 1, H - 5)
  } else {
    for (let x = 10; x < W - 4; x += 12 + (seed % 3)) r(shade(base, -.1), x, top + 1, 1, H - 5)
  }
  const rows = Math.max(1, Math.floor((H - 12) / 10))
  const cols = Math.max(1, Math.floor((W - 6) / 9))
  const door = Math.floor(cols / 2)
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    if (row === rows - 1 && col === door) continue
    const x = 4 + col * Math.floor((W - 6) / cols)
    const y = top + 4 + row * 10
    const lit = hash(seed, row * 9 + col, 47) > .4
    const wide = b.zone === 'ruins' ? 4 : 5
    r(0x1b1826, x, y, wide + 1, 6)
    if (lit) {
      const c = st.glass[(row + col) % st.glass.length]
      r(c, x + 1, y + 1, wide - 1, 4)
      r(mix(c, 0xffffff, .55), x + 1, y + 1, 1, 1)
      r(shade(c, -.32), x + 1, y + 4, wide - 1, 1)
      // Recessed vertical mullion + subtle sill bounce light
      if (wide >= 5) r(0x1b1826, x + 3, y + 1, 1, 4, .45)
      r(c, x + 1, y + 6, wide - 1, 1, .35)
    } else {
      r(0x2c2a3c, x + 1, y + 1, wide - 1, 4)
      r(0x4a4862, x + 1, y + 1, 1, 1)
      r(0x1e1b2c, x + 1, y + 4, wide - 1, 1)
    }
    r(light, x, y + 6, wide + 1, 1)
    r(shade(base, -.35), x, y + 7, wide + 1, 1, .55)
  }
  const dx = 4 + door * Math.floor((W - 6) / cols) - 1
  r(0x1b1826, dx, top + H - 12, 8, 11)
  r(0x2f3646, dx + 1, top + H - 11, 6, 10)
  r(st.glass[0], dx + 1, top + H - 11, 6, 1)
  r(shade(st.glass[0], -.2), dx + 3, top + H - 8, 2, 1)
  r(st.trim, dx - 1, top + H - 13, 10, 1)
  if (b.zone === 'flats' || b.zone === 'dunes') {
    const ax = dx - 2
    r(st.neon[1], ax, top + H - 15, 12, 2)
    for (let k = 0; k < 12; k += 2) r(shade(st.neon[1], -.35), ax + k, top + H - 14, 1, 1)
  }
  if (W >= 64 || b.zone === 'ruins') {
    const sx = 3 + Math.floor(hash(seed, 1, 48) * (W - 18))
    const c = st.neon[seed % st.neon.length]
    r(0x1d1826, sx, top + 2, 13, 5)
    r(c, sx + 1, top + 3, 11, 3)
    for (let k = 2; k < 11; k += 3) r(shade(c, -.45), sx + k, top + 4, 1, 1)
  }
  if (hash(seed, 2, 49) > .3) {
    const px = hash(seed, 3, 50) > .5 ? 2 : W - 4
    r(0x3a364a, px, top + 3, 2, H - 6)
    r(0x6a6680, px, top + 3, 1, H - 6)
    for (let y = top + 8; y < top + H - 4; y += 9) r(0x2a2638, px - 1, y, 4, 1)
  }
  if (hash(seed, 4, 51) > .4 && b.zone !== 'canopy') {
    const ux = hash(seed, 5, 52) > .5 ? W - 12 : 4
    const uy = top + H - 10
    r(0x2a2638, ux, uy, 8, 7); r(0x8a8ca0, ux + 1, uy + 1, 6, 5)
    disk(r, 0x4a4c5e, ux + 4, uy + 3, 2, 2)
    r(0xc6c8d6, ux + 1, uy + 1, 6, 1)
  }
  if (b.zone === 'canopy') {
    for (let i = 0; i < W / 5; i++) {
      const x = Math.floor(hash(seed, i, 53) * W)
      const len = 3 + Math.floor(hash(seed, i, 54) * (H * .6))
      r(0x3f7a50, x, top, 1, len)
      r(0x6fc07a, x, top + len - 1, 2, 2)
      if (i % 3 === 0) r(0xb6ffda, x + 1, top + len, 1, 1)
    }
  }
  if (b.zone === 'ruins') {
    for (let i = 0; i < 3; i++) {
      const x = 3 + Math.floor(hash(seed, i, 55) * (W - 6))
      const y = top + Math.floor(hash(seed, i, 56) * (H - 8))
      r(0x241f33, x, y, 1, 3); r(0x241f33, x + 1, y + 3, 1, 2)
    }
    // 2.75D recessed steel balcony ledges casting dark underside shadow
    if (W >= 32 && H >= 46) {
      const by = top + Math.floor(H * 0.42)
      r(0x1b1826, 3, by + 2, W - 6, 2, .65)
      r(0x3a3552, 3, by, W - 6, 2)
      r(0x7d7798, 3, by - 1, W - 6, 1)
      for (let bx = 4; bx < W - 4; bx += 5) r(0x524c70, bx, by - 4, 1, 3)
      r(0x8a83a8, 3, by - 4, W - 6, 1)
    }
  }
  if (b.zone === 'flats') {
    // Rust weathering streaks beneath roof lip + warm porch sconce next to door
    for (let i = 0; i < Math.max(2, Math.floor(W / 18)); i++) {
      const rx = 4 + Math.floor(hash(seed, i, 61) * (W - 8))
      const rh = 4 + Math.floor(hash(seed, i, 62) * 9)
      r(0x4b2a2c, rx, top + 2, 1, rh, .55)
    }
    const lx = dx - 4
    if (lx >= 2) {
      r(0x1d1826, lx, top + H - 10, 3, 3)
      r(0xffd38a, lx + 1, top + H - 9, 1, 1)
      r(0xffa96b, lx, top + H - 8, 3, 2, .28)
    }
  }
  if (b.zone === 'dunes') {
    // Wind-piled sand drifts softening the west/east plinth corners
    r(0xd4a878, 1, top + H - 3, Math.min(8, Math.floor(W / 3)), 2)
    r(0xe0b787, 1, top + H - 4, Math.min(5, Math.floor(W / 4)), 1)
    r(0x9c7550, W - Math.min(7, Math.floor(W / 3)), top + H - 2, Math.min(6, Math.floor(W / 3)), 1)
  }
  if (b.zone === 'strand') {
    // Salt-crust waterline band + weathered timber bracing
    r(0xe8dcc0, 1, top + H - 3, W - 2, 1, .55)
    for (let tx = 4; tx < W - 4; tx += 14) r(0x52463d, tx, top + H - 8, 2, 7)
  }
  if (b.zone === 'coast') {
    for (let x = 3; x < W - 2; x += 10) { r(0x2a2230, x, top + H - 1, 2, 3); r(0x5d4a52, x, top + H - 1, 1, 3) }
    // Subtle maritime hazard stripe bar above bulkhead door
    for (let hx = dx; hx < dx + 8; hx += 2) r(0xf2c14e, hx, top + H - 14, 1, 1, .85)
    r(0xff8f6a, W - 9, top + H - 13, 5, 5); r(0xffffff, W - 8, top + H - 12, 3, 3); r(0xff8f6a, W - 7, top + H - 11, 1, 1)
  }
  r(st.trim, 0, top + H - 1, W, 1)
}

function disk(r: Ink, c: number, cx: number, cy: number, rx: number, ry: number) {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)))
    r(c, cx - half, cy + y, half * 2 + 1, 1)
  }
}

export function blockSprite(scene: Phaser.Scene, b: Block) {
  const st = STYLES[b.zone]
  const W = b.w * 16
  const H = blockHeight(b)
  const depth = roofDepth(b)
  const total = depth + H + 12
  const key = `block-${b.zone}-${b.w}-${b.h}-${b.x}-${b.y}`
  return {
    key: paint(scene, key, W + 4, total + 4, 2, total + 1, r => {
      const top = -H - depth
      roof(r, b, st, W, top, depth)
      wall(r, b, st, W, -H, H)
    }, { shadow: [W / 2, 0, W / 2 + 2, 4] }),
    originX: (W / 2 + 2) / (W + 4),
    originY: (total + 1) / (total + 4),
    height: H,
  }
}

export function blockLights(b: Block, px: number, py: number, H: number): Light[] {
  const st = STYLES[b.zone]
  const W = b.w * 16
  const lights: Light[] = [{ x: px, y: py - 4, radius: 30 + W / 3, color: st.glass[0], intensity: .7, flicker: hash(b.x, b.y, 57) > .85 ? .8 : 0 }]
  if (H > 40) lights.push({ x: px, y: py - H / 2, radius: 40 + W / 4, color: st.neon[0], intensity: .55, pulse: b.x })
  return lights
}
