import type Phaser from 'phaser'
import type { Structure, Tier } from '../data/colony'
import type { Plot } from '../systems/state'
import { mix, shade } from './pixels'

type Pt = [number, number]

const hex = (c: number, a = 1) => {
  const r = (c >> 16) & 255
  const g = (c >> 8) & 255
  const b = c & 255
  return a === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`
}

function poly(ctx: CanvasRenderingContext2D, pts: Pt[], fill: string, stroke?: string, lw = 1) {
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lw
    ctx.stroke()
  }
}

type Proj = (lx: number, ly: number, lz?: number) => Pt

function isoBox(
  ctx: CanvasRenderingContext2D,
  p: Proj,
  x: number, y: number, z: number,
  w: number, d: number, h: number,
  wall: number, roof: number, trim?: number,
) {
  const s0 = p(x + w, y + d, z), w0 = p(x, y + d, z), e0 = p(x + w, y, z)
  const nH = p(x, y, z + h), eH = p(x + w, y, z + h), sH = p(x + w, y + d, z + h), wH = p(x, y + d, z + h)
  const left = mix(wall, 0xffffff, 0.14)
  const right = shade(wall, -0.34)
  const top = mix(roof, 0xffffff, 0.18)
  const line = trim !== undefined ? hex(trim, 0.72) : hex(shade(wall, -0.5), 0.75)
  poly(ctx, [w0, s0, sH, wH], hex(left), hex(shade(wall, -0.45), 0.65))
  poly(ctx, [s0, e0, eH, sH], hex(right), hex(shade(wall, -0.55), 0.7))
  poly(ctx, [nH, eH, sH, wH], hex(top), line, 1)
  // Crisp sunlit south ridge highlight
  ctx.beginPath()
  ctx.moveTo(s0[0], s0[1])
  ctx.lineTo(sH[0], sH[1])
  ctx.strokeStyle = hex(mix(trim ?? roof, 0xffffff, 0.35), 0.65)
  ctx.lineWidth = 1
  ctx.stroke()
}

function isoShadow(ctx: CanvasRenderingContext2D, p: Proj, hw: number, hd: number, len: number) {
  poly(ctx, [
    p(hw, -hd, 0),
    p(hw + len, -hd + len * 0.2, 0),
    p(hw + len, hd + len * 0.2, 0),
    p(-hw + len * 0.35, hd + len * 0.2, 0),
    p(-hw, hd, 0),
  ], 'rgba(12, 8, 22, 0.34)')
}

function isoCylinder(
  ctx: CanvasRenderingContext2D,
  p: Proj,
  cx: number, cy: number, z: number,
  radius: number, h: number,
  body: number, cap: number, band?: number,
) {
  const b = p(cx, cy, z)
  const t = p(cx, cy, z + h)
  const rx = radius * 1.4
  const ry = radius * 0.7
  ctx.fillStyle = hex(shade(body, -0.18))
  ctx.fillRect(t[0] - rx, t[1], rx * 2, b[1] - t[1])
  // Sunlit SW highlight strip
  ctx.fillStyle = hex(mix(body, 0xffffff, 0.2), 0.65)
  ctx.fillRect(t[0] - rx, t[1], rx * 0.7, b[1] - t[1])
  // Bottom cap
  ctx.beginPath()
  ctx.ellipse(b[0], b[1], rx, ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = hex(shade(body, -0.3))
  ctx.fill()
  if (band !== undefined) {
    const m = p(cx, cy, z + h * 0.52)
    ctx.beginPath()
    ctx.ellipse(m[0], m[1], rx, ry, 0, 0, Math.PI)
    ctx.strokeStyle = hex(band, 0.9)
    ctx.lineWidth = 2
    ctx.stroke()
  }
  // Top ellipse cap
  ctx.beginPath()
  ctx.ellipse(t[0], t[1], rx, ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = hex(mix(cap, 0xffffff, 0.2))
  ctx.fill()
  ctx.strokeStyle = hex(shade(body, -0.45), 0.7)
  ctx.lineWidth = 1
  ctx.stroke()
}

function isoWindow(ctx: CanvasRenderingContext2D, p: Proj, x0: number, x1: number, y: number, z0: number, z1: number, color: number) {
  poly(ctx, [p(x0, y, z0), p(x1, y, z0), p(x1, y, z1), p(x0, y, z1)], hex(color, 0.94))
}

function isoSideWindow(ctx: CanvasRenderingContext2D, p: Proj, x: number, y0: number, y1: number, z0: number, z1: number, color: number) {
  poly(ctx, [p(x, y0, z0), p(x, y1, z0), p(x, y1, z1), p(x, y0, z1)], hex(shade(color, -0.18), 0.86))
}

/** Draw a 2:1 isometric foundation pad centered at origin. */
export function isoPadSprite(scene: Phaser.Scene, id: Structure) {
  const key = `iso-pad-${id}`
  const cw = 96, ch = 56, ox = 48, oy = 30
  if (scene.textures.exists(key)) return { key, originX: ox / cw, originY: oy / ch }
  const tex = scene.textures.createCanvas(key, cw, ch)!
  const ctx = tex.getContext()
  ctx.imageSmoothingEnabled = false
  const p: Proj = (lx, ly, lz = 0) => [Math.round(ox + lx - ly), Math.round(oy + (lx + ly) * 0.5 - lz)]
  const r = 21
  poly(ctx, [p(-r, -r), p(r, -r), p(r, r), p(-r, r)], 'rgba(46, 40, 58, 0.92)', 'rgba(130, 120, 152, 0.7)', 1)
  poly(ctx, [p(-r + 3, -r + 3), p(r - 3, -r + 3), p(r - 3, r - 3), p(-r + 3, r - 3)], 'rgba(66, 58, 78, 0.75)', 'rgba(224, 174, 96, 0.55)', 1)
  // Corner hazard ticks
  for (const [cx, cy] of [[-r + 2, -r + 2], [r - 4, -r + 2], [r - 4, r - 4], [-r + 2, r - 4]] as const) {
    poly(ctx, [p(cx, cy), p(cx + 2, cy), p(cx + 2, cy + 2), p(cx, cy + 2)], 'rgba(255, 198, 108, 0.8)')
  }
  tex.refresh()
  return { key, originX: ox / cw, originY: oy / ch }
}

/**
 * Baked 2:1 isometric 3D colony facility texture.
 * Origin sits on ground center (0, 0, 0) so placement matches toIso(STRUCTURES[id]).
 */
export function isoFacilitySprite(scene: Phaser.Scene, id: Structure, tier: Tier) {
  const key = `iso-building-${id}-${tier}`
  const cw = 112, ch = 128, ox = 56, oy = 98
  const originX = ox / cw
  const originY = oy / ch
  if (scene.textures.exists(key)) return { key, originX, originY }

  const tex = scene.textures.createCanvas(key, cw, ch)!
  const ctx = tex.getContext()
  ctx.imageSmoothingEnabled = false
  const p: Proj = (lx, ly, lz = 0) => [Math.round(ox + lx - ly), Math.round(oy + (lx + ly) * 0.5 - lz)]

  const hBoost = (tier - 1) * 8
  isoShadow(ctx, p, 18, 18, 14 + tier * 5)

  // Raised concrete plinth for every facility
  isoBox(ctx, p, -18, -18, 0, 36, 36, 4, 0x524b60, 0x6b627a, 0x8d839e)

  if (id === 'habitat') {
    isoBox(ctx, p, -14, -14, 4, 28, 28, 22 + hBoost, 0x8e6b5e, 0x5d4f5a, 0xe8b472)
    isoWindow(ctx, p, -9, -3, 14, 14, 20, 0xffd28c)
    isoWindow(ctx, p, 2, 8, 14, 14, 20, 0xffc278)
    isoSideWindow(ctx, p, 14, -8, -2, 14, 20, 0xffb870)
    // Recessed airlock door
    poly(ctx, [p(-5, 14, 4), p(2, 14, 4), p(2, 14, 12), p(-5, 14, 12)], hex(0x2a2334))
    poly(ctx, [p(-4, 14, 4), p(1, 14, 4), p(1, 14, 10), p(-4, 14, 10)], hex(0xffd28c, 0.5))
    if (tier >= 2) isoBox(ctx, p, -10, -10, 26 + hBoost, 20, 18, 12, 0x7b5d56, 0x4e4656, 0xffd28c)
    if (tier >= 3) isoBox(ctx, p, -6, -6, 38 + hBoost, 12, 10, 8, 0x5f9a86, 0x8fcab0, 0x9ff6dc)
  } else if (id === 'condenser') {
    isoBox(ctx, p, -14, -14, 4, 28, 28, 10, 0x4c6274, 0x3b4d5c, 0x98e6f0)
    isoCylinder(ctx, p, -6, -3, 14, 6, 22 + hBoost, 0x6a8ea6, 0xa8d8e6, 0x7fe6d0)
    if (tier >= 2) isoCylinder(ctx, p, 7, 4, 14, 5, 18 + hBoost, 0x5a7f96, 0x9fdcff, 0x7fe6d0)
    if (tier >= 3) isoCylinder(ctx, p, 2, -8, 14, 4.5, 28 + hBoost, 0x7ea6ba, 0xd8f4fa, 0x9ff6dc)
  } else if (id === 'relay') {
    isoBox(ctx, p, -12, -12, 4, 24, 24, 10, 0x4a4462, 0x36324a, 0xff8fc7)
    const topZ = 38 + hBoost + (tier === 3 ? 10 : 0)
    // Tapered mast
    poly(ctx, [p(-4, 4, 14), p(4, 4, 14), p(1, 1, topZ), p(-1, 1, topZ)], hex(0x8a86a8))
    poly(ctx, [p(4, 4, 14), p(4, -4, 14), p(1, -1, topZ), p(1, 1, topZ)], hex(0x524f6e))
    // Glowing dish head
    const dh = p(0, 0, topZ)
    ctx.beginPath()
    ctx.ellipse(dh[0] + 4, dh[1] - 3, 10 + tier * 2, 6 + tier, -0.4, 0, Math.PI * 2)
    ctx.fillStyle = hex(0x7fe6d0, 0.9)
    ctx.fill()
    ctx.strokeStyle = hex(0xff8fc7, 0.85)
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(dh[0], dh[1] - 12, 3, 0, Math.PI * 2)
    ctx.fillStyle = hex(0xff8fc7)
    ctx.fill()
  } else if (id === 'refinery') {
    isoBox(ctx, p, -15, -14, 4, 30, 28, 18 + Math.round(hBoost * 0.5), 0x5f4b4a, 0x3f3338, 0xfaae68)
    // Glowing furnace viewport
    isoWindow(ctx, p, -8, 6, 14, 7, 13, 0xff9a4a)
    isoCylinder(ctx, p, -7, -6, 22 + Math.round(hBoost * 0.5), 4, 20 + hBoost, 0x4c4248, 0x2f2830, 0xff9a4a)
    if (tier >= 2) isoCylinder(ctx, p, 8, -6, 22 + Math.round(hBoost * 0.5), 4, 24 + hBoost, 0x4c4248, 0x2f2830, 0xfaae68)
    if (tier >= 3) isoBox(ctx, p, 4, 4, 22 + Math.round(hBoost * 0.5), 10, 10, 14, 0x7a5648, 0x4d3a36, 0xffd28c)
  } else if (id === 'observatory') {
    isoCylinder(ctx, p, 0, 0, 4, 13, 18 + hBoost, 0x4e5f76, 0x3a495c, 0xb9a6ff)
    // Stepped dome cap
    const dc = p(0, 0, 22 + hBoost)
    ctx.beginPath()
    ctx.arc(dc[0], dc[1], 16 + tier * 1.5, Math.PI, 0)
    ctx.closePath()
    ctx.fillStyle = hex(0x6e85a4)
    ctx.fill()
    ctx.strokeStyle = hex(0xd9e6ee, 0.85)
    ctx.lineWidth = 1.2
    ctx.stroke()
    // Telescope barrel pointing SE/up
    ctx.beginPath()
    ctx.moveTo(dc[0] + 4, dc[1] - 10)
    ctx.lineTo(dc[0] + 18, dc[1] - 20)
    ctx.strokeStyle = hex(0xe8dcc0)
    ctx.lineWidth = 4
    ctx.stroke()
    if (tier >= 3) {
      ctx.beginPath()
      ctx.arc(dc[0], dc[1] - 18 - tier * 1.5, 2.5, 0, Math.PI * 2)
      ctx.fillStyle = hex(0x9ff6dc)
      ctx.fill()
    }
  } else if (id === 'maglev') {
    isoBox(ctx, p, -16, -12, 4, 32, 24, 10, 0x424a62, 0x30364a, 0x7fe6d0)
    // Arched glass station canopy
    isoBox(ctx, p, -15, -10, 14, 30, 20, 10 + hBoost * 0.6, 0x5ea6b8, 0x9fdcff, 0x7fe6d0)
    // Illuminated guide rail stripe
    poly(ctx, [p(-16, 12, 8), p(16, 12, 8), p(16, 12, 10), p(-16, 12, 10)], hex(0x7fe6d0, 0.95))
    if (tier >= 2) isoBox(ctx, p, -12, -6, 24 + hBoost * 0.6, 8, 12, 10, 0x4a526e, 0x7fe6d0, 0xffffff)
    if (tier >= 3) isoBox(ctx, p, 4, -6, 24 + hBoost * 0.6, 8, 12, 10, 0x4a526e, 0xff8fc7, 0xffffff)
  } else if (id === 'lodge') {
    isoBox(ctx, p, -14, -13, 4, 28, 26, 16 + hBoost * 0.6, 0x7f5848, 0x5e4238, 0xf2c88b)
    // Warm hearth windows
    isoWindow(ctx, p, -8, -1, 13, 9, 15, 0xffd28c)
    isoSideWindow(ctx, p, 14, -6, 2, 9, 15, 0xffb868)
    // Gable roof ridge
    const rZ = 20 + hBoost * 0.6
    const peakZ = rZ + 12 + tier * 2
    poly(ctx, [p(-15, 14, rZ), p(15, 14, rZ), p(15, 0, peakZ), p(-15, 0, peakZ)], hex(0x6e4a3d), hex(0xf2c88b, 0.65))
    poly(ctx, [p(15, 14, rZ), p(15, -14, rZ), p(15, 0, peakZ)], hex(0x4a312c), hex(0x3a2521, 0.8))
    // Chimney
    isoBox(ctx, p, -10, -8, rZ + 4, 5, 5, 14, 0x5b535a, 0x3b353a, 0xffb868)
  } else {
    // greenhouse
    isoBox(ctx, p, -15, -14, 4, 30, 28, 6, 0x3e5250, 0x2f403e, 0x9ff6dc)
    // Lush crop bed visible through glass
    isoBox(ctx, p, -12, -10, 10, 24, 20, 4, 0x5fa668, 0x8fd88a, 0xb6ffda)
    // Translucent glass bay enclosure
    const gh = 14 + hBoost
    poly(ctx, [p(-14, 13, 10), p(14, 13, 10), p(14, 13, 10 + gh), p(-14, 13, 10 + gh)], hex(0xa8f0e0, 0.42), hex(0xc9f5de, 0.9))
    poly(ctx, [p(14, 13, 10), p(14, -13, 10), p(14, -13, 10 + gh), p(14, 13, 10 + gh)], hex(0x76c4ba, 0.36), hex(0x9ff6dc, 0.85))
    poly(ctx, [p(-14, -13, 10 + gh), p(14, -13, 10 + gh), p(14, 13, 10 + gh), p(-14, 13, 10 + gh)], hex(0xd4fcf0, 0.48), hex(0xffffff, 0.8))
  }

  tex.refresh()
  return { key, originX, originY }
}

/**
 * Baked 2:1 isometric 3D construction scaffolding overlay aligned with isoFacilitySprite.
 */
export function isoConstructionFrameSprite(scene: Phaser.Scene) {
  const key = 'iso-construction-frame'
  const cw = 112, ch = 128, ox = 56, oy = 98
  const originX = ox / cw
  const originY = oy / ch
  if (scene.textures.exists(key)) return { key, originX, originY }

  const tex = scene.textures.createCanvas(key, cw, ch)!
  const ctx = tex.getContext()
  ctx.imageSmoothingEnabled = false
  const p: Proj = (lx, ly, lz = 0) => [Math.round(ox + lx - ly), Math.round(oy + (lx + ly) * 0.5 - lz)]

  const r = 19, topZ = 34
  const corners: [number, number][] = [[-r, r], [r, r], [r, -r], [-r, -r]]
  const strokeLine = (a: Pt, b: Pt, color: string, lw = 1.5) => {
    ctx.beginPath()
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(b[0], b[1])
    ctx.strokeStyle = color
    ctx.lineWidth = lw
    ctx.stroke()
  }

  // Vertical corner poles (front 3 visible poles in brighter steel)
  for (const [cx, cy] of corners) {
    strokeLine(p(cx, cy, 0), p(cx, cy, topZ), cy < 0 && cx < 0 ? 'rgba(92,84,108,0.55)' : 'rgba(208,196,176,0.92)', 2)
  }

  // Horizontal scaffold levels and cross bracing on SW & SE faces
  for (const z of [12, 24, topZ]) {
    strokeLine(p(-r, r, z), p(r, r, z), 'rgba(232,196,112,0.9)', 1.5)
    strokeLine(p(r, r, z), p(r, -r, z), 'rgba(196,158,86,0.85)', 1.5)
    strokeLine(p(-r, -r, z), p(-r, r, z), 'rgba(138,128,154,0.5)', 1)
    strokeLine(p(-r, -r, z), p(r, -r, z), 'rgba(138,128,154,0.5)', 1)
  }

  // Diagonal X-braces on visible SW and SE sides
  strokeLine(p(-r, r, 4), p(r, r, 24), 'rgba(244,186,88,0.68)', 1)
  strokeLine(p(r, r, 4), p(-r, r, 24), 'rgba(244,186,88,0.68)', 1)
  strokeLine(p(r, r, 4), p(r, -r, 24), 'rgba(212,152,72,0.6)', 1)
  strokeLine(p(r, -r, 4), p(r, r, 24), 'rgba(212,152,72,0.6)', 1)

  // Corner hazard amber beacon at south apex
  const b = p(r, r, topZ + 2)
  ctx.beginPath()
  ctx.arc(b[0], b[1], 2.5, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,198,92,0.95)'
  ctx.fill()

  tex.refresh()
  return { key, originX, originY }
}

/**
 * Baked 2:1 isometric storm shutter armor plates aligned with isoFacilitySprite.
 */
export function isoShelterShuttersSprite(scene: Phaser.Scene) {
  const key = 'iso-shelter-shutters'
  const cw = 112, ch = 128, ox = 56, oy = 98
  const originX = ox / cw
  const originY = oy / ch
  if (scene.textures.exists(key)) return { key, originX, originY }

  const tex = scene.textures.createCanvas(key, cw, ch)!
  const ctx = tex.getContext()
  ctx.imageSmoothingEnabled = false
  const p: Proj = (lx, ly, lz = 0) => [Math.round(ox + lx - ly), Math.round(oy + (lx + ly) * 0.5 - lz)]

  // SW armored louver panel
  poly(ctx, [p(-15, 15, 6), p(15, 15, 6), p(15, 15, 24), p(-15, 15, 24)], 'rgba(64,58,76,0.88)', 'rgba(224,162,84,0.75)', 1)
  // SE armored louver panel
  poly(ctx, [p(15, 15, 6), p(15, -15, 6), p(15, -15, 24), p(15, 15, 24)], 'rgba(44,40,56,0.9)', 'rgba(182,126,64,0.72)', 1)

  // Horizontal armor slats + amber storm stripe
  for (const z of [10, 14, 18, 22]) {
    ctx.beginPath()
    ctx.moveTo(...p(-14, 15, z))
    ctx.lineTo(...p(14, 15, z))
    ctx.moveTo(...p(15, 14, z))
    ctx.lineTo(...p(15, -14, z))
    ctx.strokeStyle = z === 14 ? 'rgba(255,176,84,0.88)' : 'rgba(156,148,176,0.65)'
    ctx.lineWidth = z === 14 ? 1.5 : 1
    ctx.stroke()
  }

  tex.refresh()
  return { key, originX, originY }
}

/**
 * Baked 2:1 isometric raised colony farm plot for each growth state.
 */
export function isoPlotSprite(scene: Phaser.Scene, state: Plot) {
  const key = `iso-plot-${state}`
  const cw = 64, ch = 48, ox = 32, oy = 28
  const originX = ox / cw
  const originY = oy / ch
  if (scene.textures.exists(key)) return { key, originX, originY }

  const tex = scene.textures.createCanvas(key, cw, ch)!
  const ctx = tex.getContext()
  ctx.imageSmoothingEnabled = false
  const p: Proj = (lx, ly, lz = 0) => [Math.round(ox + lx - ly), Math.round(oy + (lx + ly) * 0.5 - lz)]

  isoShadow(ctx, p, 14, 12, 8)
  const wet = state === 'watered' || state === 'ripe'
  const soil = wet ? 0x364a4c : 0x5c4648
  // Raised wooden/steel planter box
  isoBox(ctx, p, -14, -12, 0, 28, 24, 4, 0x5d4a4c, 0x8f7872, 0xb29b94)
  // Recessed soil surface
  poly(ctx, [p(-11, -9, 4), p(11, -9, 4), p(11, 9, 4), p(-11, 9, 4)], hex(soil), hex(shade(soil, -0.35), 0.7))

  if (state !== 'bare') {
    for (const fy of [-6, -1, 4]) {
      const furrow = wet ? 0x263537 : 0x42323a
      poly(ctx, [p(-9, fy, 4), p(9, fy, 4), p(9, fy + 2.5, 4), p(-9, fy + 2.5, 4)], hex(furrow))
      if (state === 'planted' || state === 'watered') {
        for (const fx of [-6, 0, 6]) {
          const s = p(fx, fy + 1, 5)
          ctx.fillStyle = hex(0x5fa06a)
          ctx.fillRect(s[0] - 1, s[1] - 3, 2, 3)
          ctx.fillStyle = hex(0x9ed38c)
          ctx.fillRect(s[0] - 2, s[1] - 4, 2, 1)
          ctx.fillRect(s[0] + 1, s[1] - 5, 2, 1)
        }
      } else if (state === 'ripe') {
        for (const fx of [-6, 0, 6]) {
          const s = p(fx, fy + 1, 5)
          ctx.fillStyle = hex(0x4f8a62)
          ctx.fillRect(s[0] - 1, s[1] - 7, 2, 7)
          ctx.beginPath()
          ctx.ellipse(s[0], s[1] - 8, 3.5, 2.5, 0, 0, Math.PI * 2)
          ctx.fillStyle = hex(0x6fc07a)
          ctx.fill()
          ctx.fillStyle = hex(0x9ff6dc)
          ctx.fillRect(s[0] - 1, s[1] - 11, 2, 2)
          ctx.fillStyle = hex(0xe8fff0)
          ctx.fillRect(s[0] + 1, s[1] - 9, 1, 1)
        }
      }
    }
  }

  // Moisture sensor post at east corner
  const postBase = p(12, -10, 4)
  const postTop = p(12, -10, 12)
  ctx.fillStyle = hex(0x6f6a88)
  ctx.fillRect(postTop[0], postTop[1], 2, postBase[1] - postTop[1])
  ctx.fillStyle = hex(state === 'watered' ? 0x7fe6d0 : state === 'ripe' ? 0x9ff6dc : 0xd8a878)
  ctx.fillRect(postTop[0] - 1, postTop[1] - 2, 4, 2)

  tex.refresh()
  return { key, originX, originY }
}
