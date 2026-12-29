import type Phaser from 'phaser'
import type { Block, Zone } from '../data/world'
import type { Light } from './art'
import { aoFalloff, bevelWeights, facadeOverhangDepth, groundShadowShape, sunRimDirection, wallElevationShade } from './depth'
import { clampAlpha, disk, ellipseInk, hash, mix, paint, pixelRect, shade } from './pixels'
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

// One canonical baked daylight: early afternoon, sun from the north-west.
// Matches the sunlit north-lip / west-face convention via depth.ts helpers.
export const BUILDING_SUN_MINUTE = 900
const SUN_RIM = sunRimDirection(BUILDING_SUN_MINUTE)
const BEVEL = bevelWeights(BUILDING_SUN_MINUTE)
const WEST_LIT = SUN_RIM.edge !== 'right'
const LIT_SIDE = Math.max(0, BEVEL.left - BEVEL.bottom)
const SHADE_SIDE = Math.max(0, BEVEL.top - BEVEL.right)
const TOP_LIFT = Math.max(0, BEVEL.top - 1)
const LIT_MIX = Math.min(.55, .25 + LIT_SIDE * 1.2)
const SHADE_MIX = Math.min(.7, .35 + SHADE_SIDE)
const CORNICE_SHADE = Math.min(.7, .24 + (1 - BEVEL.bottom) * .8)
const LIP_MIX = Math.min(1, .55 + TOP_LIFT * 3)

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const shadowRect = (r: Ink, x: number, y: number, w: number, h: number, alpha: number) =>
  pixelRect(r, 0x140e1e, x, y, w, h, clampAlpha(alpha))

function sideFaces(base: number, light: number, dark: number) {
  const lit = mix(base, light, LIT_MIX)
  const shaded = mix(base, dark, SHADE_MIX)
  return WEST_LIT ? { west: lit, east: shaded } : { west: shaded, east: lit }
}

export const blockHeight = (b: Block) => {
  const [lo, hi] = STYLES[b.zone].height
  return Math.round(lo + hash(b.x, b.y, 41) * (hi - lo)) + (b.zone === 'ruins' ? b.w * 3 : 0)
}
const roofDepth = (b: Block) => b.h * 16 - 6

type Bounds = { l: number; t: number; r: number; b: number }

/** Small grounded ellipse cast south-east on a roof plane by a rooftop prop. */
function roofShadow(r: Ink, x: number, y: number, w: number, h: number, bounds: Bounds) {
  const shape = groundShadowShape(BUILDING_SUN_MINUTE, Math.max(1, Math.round(h * .5)), Math.max(1, Math.round(w * .6)), Math.max(1, Math.round(h * .3)))
  const maxRx = Math.floor((bounds.r - bounds.l) / 2)
  const maxRy = Math.floor((bounds.b - bounds.t) / 2)
  if (maxRx < 1 || maxRy < 1) return
  const rx = clamp(Math.round(shape.rx), 1, maxRx)
  const ry = clamp(Math.round(shape.ry), 1, maxRy)
  const cx = clamp(Math.round(x + w / 2 + shape.dx), bounds.l + rx, bounds.r - rx)
  const cy = clamp(Math.round(y + h / 2 + shape.dy), bounds.t + ry, bounds.b - ry)
  ellipseInk(r, 0x140e1e, cx, cy, rx, ry, clampAlpha(shape.alpha * 1.05), 2)
}
function roof(r: Ink, b: Block, st: Style, W: number, top: number, depth: number) {
  const [base, light, dark] = st.roof
  const faces = sideFaces(base, light, dark)
  const bounds: Bounds = { l: 2, t: top + 2, r: W - 2, b: top + depth - 2 }
  r(dark, 0, top, W, depth)
  r(base, 1, top + 1, W - 2, depth - 2)
  // 2.75D beveled parapet wall: sunlit north lip, shaded east coping, south cornice
  r(mix(base, light, LIP_MIX), 1, top + 1, W - 2, 1)
  r(mix(light, 0xffffff, Math.min(.45, .18 + TOP_LIFT * .5)), 2, top + 1, Math.max(1, W - 6), 1)
  r(mix(base, dark, CORNICE_SHADE), 1, top + depth - 3, W - 2, 2)
  r(st.trim, 1, top + depth - 1, W - 2, 1)
  r(faces.west, 1, top + 2, 2, depth - 4)
  r(faces.east, W - 4, top + 1, 3, depth - 2)
  // Fine rooftop gravel/panel seam micro-detail for close inspection
  if (depth >= 12) {
    for (let px = 6; px < W - 6; px += 12) r(shade(base, -.08), px, top + 2, 1, depth - 5)
    for (let py = top + 5; py < top + depth - 3; py += 7) r(shade(base, -.06), 2, py, W - 5, 1)
  }
  const seed = b.x * 7 + b.y
  if (b.zone === 'dunes') {
    for (let x = 4; x + 10 < W - 3; x += 13) for (let y = top + 3; y + 6 < top + depth - 3; y += 8) {
      shadowRect(r, x + 2, y + 6, 10, 2, .3)
      shadowRect(r, x + 10, y + 2, 2, 5, .22)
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
      roofShadow(r, x, y, 3, 2, bounds)
      r(0x6fc07a, x, y, 3, 2)
      r(0xb2d789, x + 1, y, 1, 1)
    }
    r(0xc9f5de, 3, top + 2, 6, 1)
  } else {
    roofShadow(r, W - 8, top + 3, 5, 3, bounds)
    for (let i = 0; i < 2 + W / 24; i++) {
      const x = 3 + Math.floor(hash(seed, i, 44) * (W - 12))
      const y = top + 2 + Math.floor(hash(seed, i, 45) * Math.max(1, depth - 9))
      const kind = Math.floor(hash(seed, i, 46) * 4)
      const iw = kind === 0 ? 8 : kind === 1 ? 5 : kind === 2 ? 7 : 9
      const ih = kind === 0 ? 6 : kind === 1 ? 5 : kind === 2 ? 7 : 3
      roofShadow(r, x, y, iw, ih, bounds)
      if (kind === 0) {
        r(0x2a2638, x, y, 8, 6); r(0x7a768c, x + 1, y + 1, 6, 4); r(0x3a364a, x + 2, y + 2, 4, 2)
        r(0x9d99b0, x + 1, y + 1, 6, 1); r(0x5b586e, x + 6, y + 2, 1, 3)
        r(0x2a2638, x + 1, y + 6, 6, 1)
      } else if (kind === 1) {
        shadowRect(r, x + 3, y + 4, 2, 1, .34); shadowRect(r, x + 4, y + 5, 3, 1, .26)
        r(0x3a3b4a, x, y, 5, 5); r(0x9a9cae, x + 1, y + 1, 3, 3); r(0xd6d8e6, x + 1, y + 1, 1, 1)
        r(0x6f6a88, x + 2, y - 5, 1, 5); r(0xff8fc7, x + 1, y - 6, 3, 1)
      } else if (kind === 2) {
        r(0x3a5a6a, x, y, 7, 7); r(0x5a8a9a, x + 1, y + 1, 5, 5); r(0xa8d8e0, x + 1, y + 1, 2, 1)
        r(mix(0x5a8a9a, light, .35), x + 1, y + 2, 1, 4); r(shade(0x5a8a9a, -.35), x + 5, y + 2, 1, 4)
        r(0x27303c, x, y + 7, 7, 1)
      } else {
        r(0x4a4048, x, y, 9, 3); r(0x6a5a62, x, y, 9, 1)
        for (let k = 1; k < 9; k += 2) r(0x2a2230, x + k, y + 1, 1, 2)
        shadowRect(r, x + 2, y + 3, 8, 1, .3)
      }
    }
    r(0x6f6a88, W - 5, top - 9, 1, 10)
    r(st.neon[0], W - 6, top - 10, 3, 2)
  }
}
function doorAwning(r: Ink, b: Block, st: Style, dx: number, top: number, H: number) {
  const ax = dx - 2
  const ay = top + H - 15
  // NW sun throws the awning shadow south-east across header and door
  shadowRect(r, ax + 2, ay + 2, 12, 2, .42)
  shadowRect(r, ax + 3, ay + 4, 10, 2, .22)
  shadowRect(r, ax + 1, ay + 2, 11, 1, .38)
  let awn: number
  let stripe: number
  if (b.zone === 'flats' || b.zone === 'dunes') { awn = st.neon[1]; stripe = shade(st.neon[1], -.35) }
  else if (b.zone === 'canopy') { awn = 0x3f7a50; stripe = 0x2c5a44 }
  else if (b.zone === 'strand') { awn = 0xe8dcc0; stripe = 0x8a7a68 }
  else if (b.zone === 'coast') { awn = 0x4a5a6a; stripe = 0x2f3a46 }
  else { awn = 0x524c70; stripe = 0x3a3552 }
  r(awn, ax, ay, 12, 2)
  r(mix(awn, 0xffffff, .32), ax, ay, 12, 1)
  for (let k = 0; k < 12; k += 2) r(stripe, ax + k, ay + 1, 1, 1)
  if (b.zone === 'ruins') {
    r(shade(awn, -.5), ax + 4, ay + 1, 2, 1, .75)
    shadowRect(r, ax + 7, ay + 1, 1, 1, .6)
    r(st.neon[2], ax + 8, ay + 1, 1, 1, .8)
  } else if (b.zone === 'canopy') {
    r(0xb6ffda, ax + 2, ay, 2, 1); r(0x6fc07a, ax + 9, ay, 2, 1)
  } else if (b.zone === 'strand') {
    r(0xf5ecd8, ax + 1, ay, 4, 1); r(0x8a7a68, ax + 8, ay + 1, 2, 1, .7)
  } else if (b.zone === 'coast') {
    r(0x7a4a3a, ax + 3, ay + 1, 1, 1, .75); r(0xd9e6ee, ax, ay, 3, 1, .8)
  }
}

function wall(r: Ink, b: Block, st: Style, W: number, top: number, H: number) {
  const [base, light, dark] = st.wall
  const seed = b.x * 13 + b.y * 3
  const faces = sideFaces(base, light, dark)
  const groundAO = 1 - wallElevationShade(H, H)
  r(dark, 0, top, W, H)
  r(base, 1, top, W - 2, H - 1)
  // 2.75D roof-overhang ambient occlusion band + sunlit cornice lip
  const ao = facadeOverhangDepth(H)
  for (let i = 0; i < ao; i++) r(shade(base, -.34), 1, top + i + 1, W - 2, 1, aoFalloff(i, ao) * .65)
  r(mix(base, light, LIP_MIX), 1, top, W - 2, 1)
  r(faces.west, 1, top + 1, 2, H - 2)
  r(faces.east, W - 4, top + 1, 3, H - 1)
  // Grounded stone/steel plinth base, contact AO gradient
  const plinthTone = mix(base, dark, .24 + groundAO * .5)
  r(plinthTone, 1, top + H - 5, W - 2, 4)
  r(mix(plinthTone, light, .32), 1, top + H - 5, W - 2, 1)
  r(mix(plinthTone, dark, .55), 1, top + H - 2, W - 2, 1)
  for (let rx = 4; rx < W - 4; rx += 8) r(mix(base, light, .2), rx, top + H - 4, 1, 1)
  for (let i = 0; i < 3; i++) shadowRect(r, 1, top + H - 4 + i, W - 2, 1, aoFalloff(i, 3) * .22)
  if (b.zone === 'flats' || b.zone === 'coast') {
    for (let x = 3; x < W - 2; x += 3) {
      r(shade(base, b.zone === 'coast' ? -.08 : .06), x, top + 1, 1, H - 5)
      if (b.zone === 'coast' && x + 1 < W - 2) r(mix(base, light, .16), x + 1, top + 2, 1, Math.max(1, H - 9), .5)
    }
  } else {
    for (let x = 10; x < W - 4; x += 12 + (seed % 3)) r(shade(base, -.1), x, top + 1, 1, H - 5)
  }
  const rows = Math.max(1, Math.floor((H - 12) / 10))
  const cols = Math.max(1, Math.floor((W - 6) / 9))
  const door = Math.floor(cols / 2)
  const sillLit = mix(light, 0xffffff, Math.min(.5, .16 + TOP_LIFT * .5))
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
      // Recessed reveal: lintel shadow, shaded west jamb, sunlit east jamb
      r(0x1b1826, x + 1, y + 1, wide - 1, 1, .5)
      r(shade(c, -.4), x + 1, y + 2, 1, 3, .7)
      r(mix(c, 0xffffff, .35), x + wide - 1, y + 2, 1, 3, .65)
      r(mix(c, 0xffffff, .55), x + 2, y + 2, 1, 1)
      r(shade(c, -.32), x + 2, y + 4, wide - 3, 1)
      r(mix(c, 0xffffff, .25), x + 2, y + 4, Math.max(1, wide - 4), 1, .4)
      if (wide >= 5) r(0x1b1826, x + 3, y + 2, 1, 3, .45)
    } else {
      r(0x2c2a3c, x + 1, y + 1, wide - 1, 4)
      r(0x4a4862, x + 1, y + 1, 1, 1)
      r(0x1e1b2c, x + 1, y + 4, wide - 1, 1)
      r(0x1b1826, x + 1, y + 1, wide - 1, 1, .55)
      r(0x3a384c, x + wide - 1, y + 2, 1, 2, .5)
    }
    r(faces.west, x, y + 1, 1, 4)
    r(faces.east, x + wide, y + 1, 1, 4)
    r(shade(base, -.48), x + 1, y, wide - 1, 1)
    r(sillLit, x - 1, y + 6, wide + 3, 1)
    r(shade(base, -.42), x - 1, y + 7, wide + 3, 1, .68)
    r(shade(base, -.3), x, y + 8, wide + 1, 1, .28)
  }
  const step = Math.floor((W - 6) / cols)
  const dx = 4 + door * step - 1
  const dy = top + H - 12
  // Recessed doorway: dark reveal, lit west / shaded east jambs, lintel soffit
  r(0x1b1826, dx, dy, 8, 10)
  r(0x2f3646, dx + 1, dy + 1, 6, 9)
  r(st.glass[0], dx + 1, dy + 1, 6, 1)
  r(shade(st.glass[0], -.24), dx + 3, dy + 4, 2, 1)
  r(shade(base, -.5), dx, dy, 8, 1, .85)
  r(faces.west, dx, dy + 1, 1, 8)
  r(faces.east, dx + 7, dy + 1, 1, 8)
  shadowRect(r, dx + 1, dy + 1, 1, 9, .42)
  r(mix(0x2f3646, 0xffffff, .2), dx + 6, dy + 2, 1, 8, .5)
  r(mix(st.trim, 0xffffff, .18), dx - 1, dy - 1, 10, 1)
  doorAwning(r, b, st, dx, top, H)
  if (W >= 64 || b.zone === 'ruins') {
    const sx = 3 + Math.floor(hash(seed, 1, 48) * (W - 18))
    const c = st.neon[seed % st.neon.length]
    shadowRect(r, sx + 2, top + 7, 11, 2, .22)
    r(0x1d1826, sx, top + 2, 13, 5)
    r(c, sx + 1, top + 3, 11, 3)
    r(mix(c, 0xffffff, .4), sx + 1, top + 3, 11, 1, .7)
    for (let k = 2; k < 11; k += 3) r(shade(c, -.45), sx + k, top + 4, 1, 1)
  }
  if (hash(seed, 2, 49) > .3) {
    const px = hash(seed, 3, 50) > .5 ? 2 : W - 4
    shadowRect(r, px + 2, top + 3, 1, H - 6, .28)
    r(0x3a364a, px, top + 3, 2, H - 6)
    r(0x6a6680, px, top + 3, 1, H - 6)
    for (let y = top + 8; y < top + H - 4; y += 9) {
      shadowRect(r, px, y + 1, 4, 1, .22)
      r(0x2a2638, px - 1, y, 4, 1)
    }
  }
  if (hash(seed, 4, 51) > .4 && b.zone !== 'canopy') {
    const ux = hash(seed, 5, 52) > .5 ? W - 12 : 4
    const uy = top + H - 10
    shadowRect(r, ux + 2, uy + 7, 7, 2, .32)
    r(0x2a2638, ux, uy, 8, 7); r(0x8a8ca0, ux + 1, uy + 1, 6, 5)
    r(mix(0x8a8ca0, light, .3), ux + 1, uy + 1, 6, 1)
    r(mix(0x8a8ca0, dark, .35), ux + 6, uy + 2, 1, 4)
    disk(r, 0x4a4c5e, ux + 4, uy + 3, 2, 2)
    r(0xc6c8d6, ux + 1, uy + 1, 6, 1)
  }
  if (b.zone === 'canopy') {
    // Damp moss plinth with sunlit crest
    r(0x2f5a50, 1, top + H - 4, W - 2, 2, .55)
    r(0x6fc07a, 1, top + H - 4, Math.max(4, Math.floor(W * .35)), 1, .55)
    for (let i = 0; i < W / 5; i++) {
      const x = 1 + Math.floor(hash(seed, i, 53) * Math.max(1, W - 5))
      const len = 3 + Math.floor(hash(seed, i, 54) * (H * .6))
      shadowRect(r, x + 1, top, 1, len, .32)
      shadowRect(r, x + 2, top + len - 1, 2, 1, .22)
      shadowRect(r, x, top, 3, 2, .18)
      r(0x3f7a50, x, top, 1, len)
      r(mix(0x3f7a50, 0x6fc07a, .55), x, top, 1, Math.max(1, Math.floor(len * .45)))
      r(0x6fc07a, x, top + len - 1, 2, 2)
      r(0x9fe0a0, x, top + len - 1, 1, 1, .7)
      if (i % 3 === 0) r(0xb6ffda, x + 1, top + len, 1, 1)
    }
  }
  if (b.zone === 'ruins') {
    for (let i = 0; i < 3; i++) {
      const x = 3 + Math.floor(hash(seed, i, 55) * (W - 8))
      const y = top + Math.floor(hash(seed, i, 56) * (H - 10))
      r(mix(base, light, .28), x - 1, y, 1, 4, .55)
      shadowRect(r, x + 2, y + 1, 1, 3, .32)
      r(0x241f33, x, y, 1, 3); r(0x241f33, x + 1, y + 3, 1, 2)
      r(mix(base, light, .18), x + 1, y + 2, 1, 2, .35)
    }
    for (let i = 0; i < 2 + Math.floor(W / 40); i++) {
      const cx = 3 + Math.floor(hash(seed, i, 58) * (W - 8))
      const cy = top + H - 5 - (i % 2) * 2
      r(mix(base, light, .22), cx, cy, 2, 1, .65)
      r(shade(base, -.45), cx + 1, cy + 1, 2, 1, .5)
    }
    // 2.75D recessed steel balcony: directional cast shadow + lit rail/underside
    if (W >= 32 && H >= 46) {
      const by = top + Math.floor(H * 0.42)
      const bx = 3, bw = W - 6
      shadowRect(r, bx + 2, by + 2, bw, 2, .42)
      shadowRect(r, bx + 4, by + 4, bw - 2, 2, .2)
      r(0x1b1826, bx, by + 2, bw, 2, .65)
      for (let s = 5; s < W - 6; s += 11) { r(0x2a2638, s, by + 2, 1, 2); r(0x524c70, s, by + 2, 1, 1) }
      r(0x3a3552, bx, by, bw, 2)
      r(mix(0x3a3552, light, .35), bx, by, 1, 2)
      r(shade(0x3a3552, -.35), bx + bw - 1, by, 1, 2)
      r(0x7d7798, bx, by - 1, bw, 1)
      for (let px = 4; px < W - 4; px += 5) { shadowRect(r, px + 1, by - 4, 1, 3, .28); r(0x524c70, px, by - 4, 1, 3) }
      r(mix(0x8a83a8, 0xffffff, .2), bx, by - 4, bw, 1)
    }
  }
  if (b.zone === 'flats') {
    for (let i = 0; i < Math.max(2, Math.floor(W / 18)); i++) {
      const rx = 4 + Math.floor(hash(seed, i, 61) * (W - 8))
      const rh = 4 + Math.floor(hash(seed, i, 62) * 9)
      shadowRect(r, rx + 1, top + 2, 1, rh, .28)
      r(mix(0x4b2a2c, light, .3), rx, top + 2, 1, 1, .6)
      r(0x4b2a2c, rx, top + 2, 1, rh, .55)
    }
    const lx = dx - 4
    if (lx >= 2) {
      shadowRect(r, lx + 2, top + H - 9, 2, 3, .3)
      r(0x1d1826, lx, top + H - 10, 3, 3)
      r(0xffd38a, lx + 1, top + H - 9, 1, 1)
      r(0xffa96b, lx, top + H - 8, 3, 2, .28)
      r(0xffd38a, lx, top + H - 7, 3, 1, .16)
    }
  }
  if (b.zone === 'dunes') {
    // Wind-piled sand drifts: sunlit windward crest, shaded lee slope + cast shadow
    const dw = Math.min(12, Math.max(6, Math.floor(W / 3)))
    r(0x9c7550, 1, top + H - 4, dw, 3)
    r(0xd4a878, 1, top + H - 4, Math.max(2, dw - 2), 2)
    r(0xe0b787, 1, top + H - 4, Math.min(6, Math.max(2, dw - 4)), 1)
    r(0x9c7550, 1 + dw, top + H - 3, 2, 2, .7)
    shadowRect(r, 1 + dw - 1, top + H - 2, 3, 1, .25)
    const ew = Math.min(7, Math.max(3, Math.floor(W / 4)))
    r(0x8f6a48, W - ew - 1, top + H - 2, ew, 1)
    r(0xb88a5e, W - ew, top + H - 3, Math.max(2, ew - 2), 1)
  }
  if (b.zone === 'strand') {
    // Salt crust band with lit crest/AO + weathered timber bracing shadows
    r(0xf5ecd8, 1, top + H - 4, W - 2, 1, .75)
    r(0xe8dcc0, 1, top + H - 3, W - 2, 1, .6)
    shadowRect(r, 1, top + H - 2, W - 2, 1, .18)
    for (let tx = 4; tx < W - 4; tx += 14) {
      shadowRect(r, tx + 1, top + H - 8, 2, 7, .32)
      r(0x52463d, tx, top + H - 8, 2, 7)
      r(mix(0x52463d, light, .35), tx, top + H - 8, 1, 7)
      r(0x2f2a28, tx, top + H - 8, 2, 1, .5)
      r(0x8a7a68, tx, top + H - 9, 3, 1, .55)
    }
  }
  if (b.zone === 'coast') {
    for (let i = 0; i < 2 + Math.floor(W / 24); i++) {
      const rx = 4 + Math.floor(hash(seed, i, 63) * (W - 10))
      const rh = 3 + Math.floor(hash(seed, i, 64) * Math.min(12, H * .35))
      shadowRect(r, rx + 1, top + 3, 1, rh, .25)
      r(0x7a4a3a, rx, top + 3, 1, rh, .5)
      r(0xa85e42, rx, top + 3, 1, Math.max(1, Math.floor(rh * .4)), .65)
    }
    for (let x = 3; x < W - 2; x += 10) {
      shadowRect(r, x + 2, top + H - 3, 2, 2, .3)
      r(0x2a2230, x, top + H - 3, 2, 2)
      r(0x5d4a52, x, top + H - 3, 1, 2)
      r(mix(0x5d4a52, light, .3), x, top + H - 3, 1, 1)
    }
    for (let hx = dx; hx < dx + 8; hx += 2) r(0xf2c14e, hx, top + H - 13, 1, 1, .85)
    shadowRect(r, W - 8, top + H - 12, 5, 4, .28)
    r(0xff8f6a, W - 9, top + H - 13, 5, 5)
    r(mix(0xff8f6a, 0xffffff, .3), W - 9, top + H - 13, 5, 1)
    r(0xffffff, W - 8, top + H - 12, 3, 3); r(0xff8f6a, W - 7, top + H - 11, 1, 1)
  }
  r(st.trim, 0, top + H - 1, W, 1)
  // Threshold step catches daylight, riser sits in AO, east edge casts shadow
  r(mix(st.trim, 0xffffff, .22), dx - 1, top + H - 2, 10, 1)
  r(shade(st.trim, -.3), dx - 1, top + H - 1, 10, 1)
  shadowRect(r, dx - 1, top + H - 1, 10, 1, .22)
  shadowRect(r, dx + 8, top + H - 2, 2, 2, .3)
}
export function blockSprite(scene: Phaser.Scene, b: Block) {
  const st = STYLES[b.zone]
  const W = b.w * 16
  const H = blockHeight(b)
  const depth = roofDepth(b)
  const total = depth + H + 12
  const key = `block-${b.zone}-${b.w}-${b.h}-${b.x}-${b.y}`
  // Footprint contact shadow aligned to the canonical NW sun, bounded to padding.
  const foot = groundShadowShape(BUILDING_SUN_MINUTE, 0, W / 2, 3)
  const shadowX = Math.round(W / 2 - 2 + foot.dx)
  const shadowRx = Math.max(4, Math.min(Math.round(foot.rx), Math.floor(W / 2) + 1))
  const shadowY = -Math.max(1, Math.round(foot.dy))
  const shadowRy = Math.max(2, Math.round(foot.ry))
  return {
    key: paint(scene, key, W + 4, total + 4, 2, total + 1, r => {
      const top = -H - depth
      roof(r, b, st, W, top, depth)
      wall(r, b, st, W, -H, H)
    }, { shadow: [shadowX, shadowY, shadowRx, shadowRy] }),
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

const cssHex = (color: number, alpha = 1) => {
  const r = (color >> 16) & 255
  const g = (color >> 8) & 255
  const b = color & 255
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`
}

type QuadPt = [number, number]
const poly = (ctx: CanvasRenderingContext2D, pts: QuadPt[], fill: string, stroke?: string, lineWidth = 1) => {
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lineWidth
    ctx.stroke()
  }
}

/**
 * Baked 2:1 isometric 3D-extruded building texture.
 * Origin sits on the south-most ground corner (b.x + b.w, b.y + b.h) * TILE so
 * placing it at toIso(southX, southY) aligns flush with the isometric ground.
 */
export function isoBlockSprite(scene: Phaser.Scene, b: Block) {
  const key = `iso-block-${b.zone}-${b.w}-${b.h}-${b.x}-${b.y}`
  const st = STYLES[b.zone]
  const W = b.w * 16
  const D = b.h * 16
  const H = Math.round(blockHeight(b) * 1.15)
  const shadowLen = Math.round(Math.min(48, 12 + H * 0.35))
  const pad = 8
  const minX = -W - pad
  const maxX = D + shadowLen + pad
  const minY = -H - (W + D) * 0.5 - 18 - pad
  const maxY = Math.round(shadowLen * 0.45) + pad
  const cw = Math.ceil(maxX - minX)
  const ch = Math.ceil(maxY - minY)
  const ox = -minX
  const oy = -minY

  const originX = ox / cw
  const originY = oy / ch
  if (scene.textures.exists(key)) return { key, originX, originY, height: H }

  const tex = scene.textures.createCanvas(key, cw, ch)!
  const ctx = tex.getContext()
  ctx.imageSmoothingEnabled = false

  // Local 3D -> canvas 2D anchored at south corner (W, D, 0)
  const p = (lx: number, ly: number, lz = 0): QuadPt => [
    Math.round(ox + (lx - W) - (ly - D)),
    Math.round(oy + ((lx - W) + (ly - D)) * 0.5 - lz),
  ]

  const n0 = p(0, 0, 0), e0 = p(W, 0, 0), s0 = p(W, D, 0), w0 = p(0, D, 0)
  const nH = p(0, 0, H), eH = p(W, 0, H), sH = p(W, D, H), wH = p(0, D, H)

  const [wallBase, wallLight, wallDark] = st.wall
  const [roofBase, roofLight, roofDark] = st.roof
  const seed = hash(b.x, b.y, 91)

  // Ground cast shadow (south-east along canonical sun vector)
  poly(ctx, [
    e0,
    [e0[0] + shadowLen, e0[1] + Math.round(shadowLen * 0.42)],
    [s0[0] + shadowLen, s0[1] + Math.round(shadowLen * 0.42)],
    s0,
  ], 'rgba(14, 10, 24, 0.34)')

  // Left (SW) face — sunlit
  const leftBase = mix(wallBase, wallLight, 0.22)
  poly(ctx, [w0, s0, sH, wH], cssHex(leftBase), cssHex(shade(wallDark, -0.35)))
  // Right (SE) face — shaded
  const rightBase = mix(wallBase, wallDark, 0.45)
  poly(ctx, [s0, e0, eH, sH], cssHex(rightBase), cssHex(shade(wallDark, -0.5)))

  // Base plinth AO along both visible walls
  const plinth = Math.max(3, Math.round(H * 0.12))
  poly(ctx, [w0, s0, p(W, D, plinth), p(0, D, plinth)], 'rgba(16, 10, 26, 0.32)')
  poly(ctx, [s0, e0, p(W, 0, plinth), p(W, D, plinth)], 'rgba(16, 10, 26, 0.44)')

  // Left face windows (follows east axis +x)
  const colsL = Math.max(1, Math.floor((W - 8) / 10))
  const rows = Math.max(1, Math.floor((H - 12) / 12))
  for (let row = 0; row < rows; row++) {
    const z0 = 9 + row * 12
    const z1 = Math.min(H - 5, z0 + 6)
    if (z1 <= z0) continue
    for (let col = 0; col < colsL; col++) {
      const lit = hash(b.x + col, b.y + row, 21) > 0.38
      const x0 = 5 + col * 10
      const x1 = x0 + 5
      const color = lit ? st.glass[(col + row) % st.glass.length] : shade(wallDark, -0.45)
      poly(ctx, [p(x0, D, z0), p(x1, D, z0), p(x1, D, z1), p(x0, D, z1)], cssHex(color, lit ? 0.92 : 0.78))
      if (lit) {
        poly(ctx, [p(x0, D, z1 - 1), p(x1, D, z1 - 1), p(x1, D, z1), p(x0, D, z1)], 'rgba(255,255,255,0.4)')
      }
    }
  }

  // Right face windows (follows south axis +y)
  const colsR = Math.max(1, Math.floor((D - 8) / 10))
  for (let row = 0; row < rows; row++) {
    const z0 = 9 + row * 12
    const z1 = Math.min(H - 5, z0 + 6)
    if (z1 <= z0) continue
    for (let col = 0; col < colsR; col++) {
      const lit = hash(b.x + row, b.y + col, 37) > 0.48
      const y0 = 5 + col * 10
      const y1 = y0 + 5
      const color = lit ? st.glass[(col + row + 1) % st.glass.length] : shade(wallDark, -0.6)
      poly(ctx, [p(W, y0, z0), p(W, y1, z0), p(W, y1, z1), p(W, y0, z1)], cssHex(color, lit ? 0.8 : 0.82))
    }
  }

  // Glowing neon fascia band near the top of the front walls
  if (H > 22) {
    const nz0 = H - 4
    const nz1 = H - 2
    const neon = st.neon[Math.floor(seed * st.neon.length) % st.neon.length]
    poly(ctx, [p(0, D, nz0), p(W, D, nz0), p(W, D, nz1), p(0, D, nz1)], cssHex(neon, 0.92))
    poly(ctx, [p(W, D, nz0), p(W, 0, nz0), p(W, 0, nz1), p(W, D, nz1)], cssHex(shade(neon, -0.2), 0.78))
  }

  // Front recessed door on the sunlit SW wall
  const doorX = Math.max(4, Math.floor(W * 0.5) - 4)
  poly(ctx, [p(doorX, D, 0), p(doorX + 8, D, 0), p(doorX + 8, D, 11), p(doorX, D, 11)], cssHex(shade(wallDark, -0.55)))
  poly(ctx, [p(doorX + 1, D, 0), p(doorX + 7, D, 0), p(doorX + 7, D, 9), p(doorX + 1, D, 9)], cssHex(st.glass[0], 0.55))

  // Roof diamond (sunlit top plane) + raised parapet rim
  poly(ctx, [nH, eH, sH, wH], cssHex(mix(roofBase, roofLight, 0.25)), cssHex(st.trim), 1)
  const inset = Math.min(4, Math.floor(Math.min(W, D) * 0.14))
  if (W > inset * 2 + 4 && D > inset * 2 + 4) {
    poly(ctx, [
      p(inset, inset, H),
      p(W - inset, inset, H),
      p(W - inset, D - inset, H),
      p(inset, D - inset, H),
    ], cssHex(mix(roofBase, roofDark, 0.22)), cssHex(roofDark, 0.7), 1)
  }

  // Miniature 3D rooftop HVAC / penthouse box
  const bw = Math.max(8, Math.round(W * 0.32))
  const bd = Math.max(8, Math.round(D * 0.32))
  const bh = Math.round(6 + hash(b.x, b.y, 73) * 10)
  const rx = Math.round((W - bw) * (0.25 + hash(b.x, b.y, 74) * 0.5))
  const ry = Math.round((D - bd) * (0.25 + hash(b.x, b.y, 75) * 0.5))
  if (W >= 24 && D >= 24) {
    const bS0 = p(rx + bw, ry + bd, H), bW0 = p(rx, ry + bd, H), bE0 = p(rx + bw, ry, H)
    const bNT = p(rx, ry, H + bh), bET = p(rx + bw, ry, H + bh), bST = p(rx + bw, ry + bd, H + bh), bWT = p(rx, ry + bd, H + bh)
    poly(ctx, [bW0, bS0, bST, bWT], cssHex(mix(roofLight, wallLight, 0.25)))
    poly(ctx, [bS0, bE0, bET, bST], cssHex(mix(roofDark, wallDark, 0.35)))
    poly(ctx, [bNT, bET, bST, bWT], cssHex(mix(roofLight, 0xffffff, 0.16)), cssHex(st.trim, 0.65), 1)
  }

  // Crisp sunlit front vertical corner highlight along the south ridge
  ctx.beginPath()
  ctx.moveTo(s0[0], s0[1])
  ctx.lineTo(sH[0], sH[1])
  ctx.strokeStyle = cssHex(mix(st.trim, 0xffffff, 0.35), 0.75)
  ctx.lineWidth = 1
  ctx.stroke()

  tex.refresh()
  return { key, originX, originY, height: H }
}

