/**
 * L04 — colour (sRGB) painters for every PBR texture kind.
 *
 * Each painter fills a square canvas. Painters only use the deterministic
 * helpers in paintHelpers/textureCore, so a fixed seed reproduces the exact
 * same texture. Structural patterns use cell counts that divide the canvas
 * and edge features are wrap-drawn for seamless tiling.
 */
import { PALETTE } from '../core/palette'
import {
  TAU,
  applyGrain,
  blotch,
  fillBase,
  leaf,
  paintCrack,
  randomBlotches,
  rivetWrapped,
  roundedRectPath,
  speckle,
  traceHWave,
  traceVWave,
  verticalStreak,
  type Ctx,
  type PaintFn,
  rngFor,
} from './paintHelpers'
import { hexRgb, mixRgb, clampByte, toroidalDistance, type TextureKind } from './textureCore'

// ---------------------------------------------------------------------------
// Ground / natural surfaces
// ---------------------------------------------------------------------------

const paintSand: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, PALETTE.sand)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 42, 0.04, 0.17,
    [PALETTE.sandDark, 0xe9c193, 0xc98d5c, 0xb98256], 0.05, 0.13)
  applyGrain(ctx, s, seed + 11, 12)
  // Faint wind-swept streaks.
  ctx.lineCap = 'round'
  for (let i = 0; i < 70; i++) {
    const x = rng.range(0, s)
    const y = rng.range(0, s)
    const len = rng.range(18, 72)
    const y2 = y + rng.range(-3, 3)
    ctx.strokeStyle = rng.next() > 0.5 ? 'rgba(255,232,196,0.10)' : 'rgba(120,78,50,0.10)'
    ctx.lineWidth = rng.range(0.8, 2)
    const xOffsets = x + len > s ? [0, -s] : [0]
    for (const ox of xOffsets) {
      ctx.beginPath()
      ctx.moveTo(x + ox, y)
      ctx.lineTo(x + len + ox, y2)
      ctx.stroke()
    }
  }
  speckle(ctx, s, rng, 1500, [0xb07a4e, 0xe8c79a, 0x9c6b46, 0xf2dcb8], 0.5, 1.7, 0.16, 0.45)
  speckle(ctx, s, rng, 130, [0x8a6244, 0x6f4e38, 0xd9b487], 1.4, 3.0, 0.22, 0.5)
}

const paintDuneRipple: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, 0xd29a63)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 36, 0.05, 0.18,
    [0xbb8461, 0xe5b47e, 0x8e5d4c, 0xd9a271], 0.05, 0.12)
  applyGrain(ctx, s, seed + 12, 9)
  // Periodic ripple bands; spacing divides the tile so bands wrap in y.
  const spacing = 16
  const bands = Math.round(s / spacing)
  ctx.lineCap = 'round'
  for (let k = 0; k < bands; k++) {
    const y = spacing / 2 + k * spacing
    const phase = (k * 1.731) % TAU
    const amp = 1.5 + ((k * 37) % 10) / 10 * 1.4
    traceHWave(ctx, s, y + 2.4, amp, 3, phase)
    ctx.strokeStyle = 'rgba(110,66,44,0.30)'
    ctx.lineWidth = 3.2
    ctx.stroke()
    traceHWave(ctx, s, y - 1.2, amp, 3, phase)
    ctx.strokeStyle = 'rgba(250,222,176,0.34)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  speckle(ctx, s, rng, 700, [0xc9946a, 0xe5b47e, 0x8a5a44], 0.5, 1.5, 0.12, 0.35)
}

const paintDirt: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, PALETTE.dirt)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 48, 0.04, 0.16,
    [0x5f3f2b, 0x96684a, 0x6b4630, 0x8a5e40], 0.06, 0.16)
  applyGrain(ctx, s, seed + 21, 16)
  // Soil clods.
  speckle(ctx, s, rng, 950, [0x5a3a26, 0x8f6244, 0x6e4a32, 0xa0704c], 1.0, 3.0, 0.25, 0.6)
  // Small stones with a lit rim.
  for (let i = 0; i < 48; i++) {
    const x = rng.range(0, s)
    const y = rng.range(0, s)
    const r = rng.range(2.0, 5.2)
    const base = rng.pick([0x8d8272, 0x6f6658, 0xa3947c, 0x77685a])
    for (const o of [{ ox: 0, oy: 0 }, ...(x < r ? [{ ox: s, oy: 0 }] : []), ...(x > s - r ? [{ ox: -s, oy: 0 }] : []), ...(y < r ? [{ ox: 0, oy: s }] : []), ...(y > s - r ? [{ ox: 0, oy: -s }] : [])]) {
      ctx.fillStyle = `#${base.toString(16).padStart(6, '0')}`
      ctx.beginPath()
      ctx.ellipse(x + o.ox, y + o.oy, r, r * 0.78, rng.range(0, TAU), 0, TAU)
      ctx.fill()
      ctx.fillStyle = 'rgba(235,225,205,0.28)'
      ctx.beginPath()
      ctx.ellipse(x + o.ox - r * 0.25, y + o.oy - r * 0.28, r * 0.42, r * 0.26, 0, 0, TAU)
      ctx.fill()
    }
  }
}

const paintPackedEarth: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, 0x87603f)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 34, 0.05, 0.2,
    [0x6f4c31, 0x9a714c, 0x7a5538, 0xa37c55], 0.05, 0.12)
  applyGrain(ctx, s, seed + 22, 9)
  // Scraped / swept marks.
  ctx.lineCap = 'round'
  for (let i = 0; i < 130; i++) {
    const x = rng.range(-20, s)
    const y = rng.range(0, s)
    const len = rng.range(24, 110)
    ctx.strokeStyle = rng.next() > 0.5 ? 'rgba(226,190,150,0.08)' : 'rgba(58,38,24,0.10)'
    ctx.lineWidth = rng.range(1, 3.2)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + len, y + rng.range(-2, 2))
    ctx.stroke()
  }
  speckle(ctx, s, rng, 260, [0x6b4a30, 0xa07a52, 0x543824], 0.8, 2.2, 0.18, 0.4)
}

// ---------------------------------------------------------------------------
// Roads
// ---------------------------------------------------------------------------

const paintAsphalt: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, 0x413a49)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 26, 0.05, 0.2,
    [0x2c2836, 0x4d4658, 0x35303f, 0x57505e], 0.1, 0.22)
  applyGrain(ctx, s, seed + 31, 15)
  // Fine aggregate.
  speckle(ctx, s, rng, 8500,
    [0x6b6470, 0x2c2836, 0x8a8290, 0x57505e, 0x9a8a72, 0x3a3544],
    0.5, 1.7, 0.22, 0.6)
  // Larger embedded stones.
  speckle(ctx, s, rng, 650,
    [0x7d7686, 0x4a4456, 0x948a96, 0x6a5f52],
    1.6, 3.2, 0.3, 0.65)
  // Old repair patches.
  for (let i = 0; i < 4; i++) {
    const w = rng.range(90, 240)
    const h = rng.range(70, 200)
    const x = rng.range(0, s - w)
    const y = rng.range(0, s - h)
    ctx.fillStyle = 'rgba(28,25,38,0.28)'
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = 'rgba(190,180,200,0.10)'
    ctx.lineWidth = 2
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2)
  }
  // Cracks.
  for (let i = 0; i < 8; i++) {
    paintCrack(ctx, s, rng, rng.range(40, s - 40), rng.range(40, s - 40), {
      segments: rng.int(5, 10), step: rng.range(10, 20), width: rng.range(1.2, 2.4),
    })
  }
}

const paintRoadLine: PaintFn = (ctx, s, seed) => {
  const rng = rngFor(seed)
  ctx.clearRect(0, 0, s, s)
  // One dash + its share of gap per tile (dash ~46% of the period).
  const dashW = s * 0.46
  const dashH = s * 0.11
  const x0 = (s - dashW) / 2
  const y0 = (s - dashH) / 2
  // Dark worn underlay.
  roundedRectPath(ctx, x0 - 3, y0 - 3, dashW + 6, dashH + 6, dashH * 0.42)
  ctx.fillStyle = 'rgba(54,38,12,0.55)'
  ctx.fill()
  // Amber dash with a vertical gradient.
  const g = ctx.createLinearGradient(0, y0, 0, y0 + dashH)
  g.addColorStop(0, '#f6cd72')
  g.addColorStop(0.5, '#e7b14c')
  g.addColorStop(1, '#c98f33')
  roundedRectPath(ctx, x0, y0, dashW, dashH, dashH * 0.36)
  ctx.fillStyle = g
  ctx.fill()
  // Wear: punch deterministic chips out of the paint.
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 300; i++) {
    const x = rng.range(x0, x0 + dashW)
    const y = rng.range(y0, y0 + dashH)
    const r = rng.range(0.6, 2.6)
    ctx.fillStyle = `rgba(0,0,0,${rng.range(0.25, 0.95)})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }
  for (let i = 0; i < 26; i++) {
    const x = rng.range(x0, x0 + dashW)
    const y = rng.range(y0 + 2, y0 + dashH - 2)
    ctx.strokeStyle = `rgba(0,0,0,${rng.range(0.3, 0.8)})`
    ctx.lineWidth = rng.range(0.8, 2)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + rng.range(8, 40), y + rng.range(-2, 2))
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  // Crisp top highlight surviving the wear.
  roundedRectPath(ctx, x0 + 4, y0 + 2, dashW - 8, dashH * 0.28, dashH * 0.14)
  ctx.fillStyle = 'rgba(255,244,214,0.35)'
  ctx.fill()
}

// ---------------------------------------------------------------------------
// Concrete + metal panels
// ---------------------------------------------------------------------------

const paintConcrete: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, 0x948d80)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 42, 0.04, 0.18,
    [0x7d766a, 0xa8a194, 0x877f72, 0xb3ab9c, 0x6f685c], 0.05, 0.14)
  applyGrain(ctx, s, seed + 41, 10)
  // Slab grid: 2x2 large slabs per tile (seams at 0, half, full).
  const cell = s / 2
  ctx.lineCap = 'butt'
  for (let k = 0; k <= 2; k++) {
    const p = k * cell
    ctx.strokeStyle = 'rgba(58,52,46,0.6)'
    ctx.lineWidth = 8
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke()
    ctx.strokeStyle = 'rgba(222,216,202,0.22)'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(p + 5, 0); ctx.lineTo(p + 5, s); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p + 5); ctx.lineTo(s, p + 5); ctx.stroke()
  }
  // Form-tie holes on a regular lattice (interior, no wrap needed).
  for (let ix = 0; ix < 4; ix++) {
    for (let iy = 0; iy < 4; iy++) {
      const x = s * (0.125 + ix * 0.25)
      const y = s * (0.125 + iy * 0.25)
      ctx.fillStyle = 'rgba(52,47,42,0.85)'
      ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill()
      ctx.fillStyle = 'rgba(30,27,24,0.9)'
      ctx.beginPath(); ctx.arc(x, y, 3.4, 0, TAU); ctx.fill()
      ctx.strokeStyle = 'rgba(214,208,194,0.3)'
      ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.arc(x - 1, y - 1, 8, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke()
    }
  }
  // Water / grime streaks.
  for (let i = 0; i < 18; i++) {
    verticalStreak(ctx, s, rng.range(0, s), rng.range(-40, s * 0.4),
      rng.range(90, 320), rng.range(5, 16), 0x4c443c, rng.range(0.05, 0.13))
  }
  // Cracks + sparse aggregate.
  for (let i = 0; i < 3; i++) {
    paintCrack(ctx, s, rng, rng.range(80, s - 80), rng.range(80, s - 80), {
      segments: 8, step: 18, width: 1.8,
    })
  }
  speckle(ctx, s, rng, 520, [0x6f685c, 0xb3ab9c, 0x877f72], 0.6, 1.8, 0.15, 0.4)
}

const paintCopperPanel: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, PALETTE.copper)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 30, 0.05, 0.18,
    [0xb56f3e, 0xd9955f, 0xa86538, 0xcf8a55], 0.06, 0.16)
  applyGrain(ctx, s, seed + 51, 9)
  const panels = 4
  const cell = s / panels
  // Per-panel tone shifts (each cell is a separate sheet).
  for (let ix = 0; ix < panels; ix++) {
    for (let iy = 0; iy < panels; iy++) {
      const tone = rng.pick([0xffffff, 0x8a4f28, 0xffd9a8, 0x7a4526])
      const alpha = rng.range(0.04, 0.12)
      ctx.fillStyle = tone === 0xffffff ? `rgba(255,225,190,${alpha})` : `rgba(${(tone >> 16) & 255},${(tone >> 8) & 255},${tone & 255},${alpha})`
      ctx.fillRect(ix * cell, iy * cell, cell, cell)
    }
  }
  // Seams + rivets (k=0..panels so both tile edges carry half-seams).
  for (let k = 0; k <= panels; k++) {
    const p = k * cell
    ctx.strokeStyle = 'rgba(74,44,24,0.85)'
    ctx.lineWidth = 6
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,214,170,0.22)'
    ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(p + 4, 0); ctx.lineTo(p + 4, s); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p + 4); ctx.lineTo(s, p + 4); ctx.stroke()
    // Rivets every 64px along the seam.
    for (let q = 32; q < s; q += 64) {
      rivetWrapped(ctx, s, p, q, 4.2)
      rivetWrapped(ctx, s, q, p, 4.2)
    }
  }
  // Verdigris weathering, biased toward seams.
  for (let i = 0; i < 30; i++) {
    const onVertical = rng.next() > 0.5
    const seam = rng.int(0, panels + 1) * cell
    const along = rng.range(0, s)
    const x = onVertical ? seam + rng.range(-26, 26) : along
    const y = onVertical ? along : seam + rng.range(-26, 26)
    const r = rng.range(18, 70)
    for (const o of [{ ox: 0, oy: 0 }, ...(x < r ? [{ ox: s, oy: 0 }] : []), ...(x > s - r ? [{ ox: -s, oy: 0 }] : []), ...(y < r ? [{ ox: 0, oy: s }] : []), ...(y > s - r ? [{ ox: 0, oy: -s }] : [])]) {
      blotch(ctx, x + o.ox, y + o.oy, r, rng.pick([0x4f8a7a, 0x3f7a6c, 0x5e9a86, 0x356b5e]), rng.range(0.1, 0.26))
    }
  }
  // Rain streaks.
  for (let i = 0; i < 46; i++) {
    verticalStreak(ctx, s, rng.range(0, s), rng.range(-20, s * 0.5),
      rng.range(60, 260), rng.range(1.5, 4), 0x5e3820, rng.range(0.05, 0.14))
  }
  // Fine scratches.
  ctx.lineCap = 'round'
  for (let i = 0; i < 70; i++) {
    const x = rng.range(0, s)
    const y = rng.range(0, s)
    const len = rng.range(10, 60)
    ctx.strokeStyle = rng.next() > 0.4 ? 'rgba(255,226,190,0.16)' : 'rgba(60,34,18,0.18)'
    ctx.lineWidth = rng.range(0.7, 1.4)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + rng.range(-4, 4)); ctx.stroke()
  }
}

const paintRustedMetal: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, 0x574038)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 64, 0.02, 0.14,
    [0x9c5a3c, 0xb06a42, 0x6e3b28, 0x7d4a33, 0x3a2c28], 0.12, 0.3)
  applyGrain(ctx, s, seed + 52, 18)
  // Bright rust blooms.
  for (let i = 0; i < 26; i++) {
    const x = rng.range(0, s)
    const y = rng.range(0, s)
    const r = rng.range(10, 46)
    for (const o of [{ ox: 0, oy: 0 }, ...(x < r ? [{ ox: s, oy: 0 }] : []), ...(x > s - r ? [{ ox: -s, oy: 0 }] : []), ...(y < r ? [{ ox: 0, oy: s }] : []), ...(y > s - r ? [{ ox: 0, oy: -s }] : [])]) {
      blotch(ctx, x + o.ox, y + o.oy, r, rng.pick([0xc4763f, 0x9c5a3c, 0x8a4a2e]), rng.range(0.18, 0.4))
    }
  }
  // Pits.
  speckle(ctx, s, rng, 1700, [0x241a16, 0x2e211b, 0x1c1410], 0.5, 1.8, 0.3, 0.7)
  // Exposed steel scratches.
  ctx.lineCap = 'round'
  for (let i = 0; i < 42; i++) {
    const x = rng.range(0, s)
    const y = rng.range(0, s)
    const len = rng.range(14, 80)
    ctx.strokeStyle = 'rgba(190,170,150,0.16)'
    ctx.lineWidth = rng.range(0.8, 2)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + rng.range(-3, 3)); ctx.stroke()
  }
}

const paintDarkMetal: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, PALETTE.metalDark)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 24, 0.08, 0.3,
    [0x2e3550, 0x4a5572, 0x333c58], 0.08, 0.18)
  // Brushed streaks spanning the full width (naturally x-tileable).
  ctx.lineCap = 'butt'
  for (let i = 0; i < 950; i++) {
    const y = rng.range(0, s)
    const light = rng.next() > 0.5
    ctx.strokeStyle = light ? 'rgba(190,205,230,0.05)' : 'rgba(10,14,26,0.07)'
    ctx.lineWidth = rng.range(0.6, 1.6)
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y + rng.range(-1, 1)); ctx.stroke()
  }
  applyGrain(ctx, s, seed + 53, 8)
  for (let i = 0; i < 34; i++) {
    const x = rng.range(0, s)
    const y = rng.range(0, s)
    const len = rng.range(12, 70)
    ctx.strokeStyle = rng.next() > 0.5 ? 'rgba(220,230,245,0.14)' : 'rgba(8,10,20,0.22)'
    ctx.lineWidth = rng.range(0.7, 1.5)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + rng.range(-3, 3)); ctx.stroke()
  }
}

// ---------------------------------------------------------------------------
// Wood / roofing / bark / foliage
// ---------------------------------------------------------------------------

function paintKnot(ctx: Ctx, x: number, y: number, r: number, angle: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = 'rgba(66,40,22,0.85)'
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.68, 0, 0, TAU); ctx.fill()
  for (let k = 1; k <= 3; k++) {
    ctx.strokeStyle = `rgba(38,22,12,${0.55 - k * 0.12})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(0, 0, r * (1 - k * 0.22), r * 0.68 * (1 - k * 0.22), 0, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

const paintWoodPlanks: PaintFn = (ctx, s, seed) => {
  const rng = rngFor(seed)
  const rows = 8
  const ph = s / rows
  for (let r = 0; r < rows; r++) {
    const tone = rng.pick([0x6e452c, 0x9c6a45, 0x7a4e32, 0x93603c])
    ctx.fillStyle = `#${tone.toString(16).padStart(6, '0')}`
    ctx.fillRect(0, r * ph, s, ph)
    ctx.fillStyle = `rgba(255,214,170,${rng.range(0.02, 0.07)})`
    ctx.fillRect(0, r * ph, s, ph * 0.18)
  }
  applyGrain(ctx, s, seed + 61, 10)
  // Grain lines, knots and staggered end joints per row.
  ctx.lineCap = 'round'
  for (let r = 0; r < rows; r++) {
    const top = r * ph
    for (let i = 0; i < 26; i++) {
      const y = top + rng.range(8, ph - 8)
      traceHWave(ctx, s, y, rng.range(1.5, 4.5), rng.int(2, 7), rng.range(0, TAU))
      ctx.strokeStyle = rng.next() > 0.45 ? 'rgba(52,30,16,0.22)' : 'rgba(226,180,132,0.14)'
      ctx.lineWidth = rng.range(0.8, 2.0)
      ctx.stroke()
    }
    const knots = rng.int(1, 3)
    for (let k = 0; k < knots; k++) {
      const x = rng.range(40, s - 40)
      const y = top + rng.range(ph * 0.3, ph * 0.7)
      const kr = rng.range(9, 20)
      for (const o of [{ ox: 0, oy: 0 }, ...(x < kr + 6 ? [{ ox: s, oy: 0 }] : []), ...(x > s - kr - 6 ? [{ ox: -s, oy: 0 }] : [])]) {
        paintKnot(ctx, x + o.ox, y, kr, rng.range(-0.4, 0.4))
      }
    }
    const joints = rng.int(1, 3)
    for (let j = 0; j < joints; j++) {
      const x = rng.range(60, s - 60)
      for (const o of [{ ox: 0, oy: 0 }, ...(x < 10 ? [{ ox: s, oy: 0 }] : []), ...(x > s - 10 ? [{ ox: -s, oy: 0 }] : [])]) {
        ctx.strokeStyle = 'rgba(40,24,12,0.7)'
        ctx.lineWidth = 4
        ctx.beginPath(); ctx.moveTo(x + o.ox, top + 3); ctx.lineTo(x + o.ox, top + ph - 3); ctx.stroke()
        ctx.strokeStyle = 'rgba(230,190,140,0.22)'
        ctx.lineWidth = 1.4
        ctx.beginPath(); ctx.moveTo(x + o.ox + 3, top + 4); ctx.lineTo(x + o.ox + 3, top + ph - 4); ctx.stroke()
      }
    }
  }
  // Horizontal row seams (k=0..rows wraps both edges).
  for (let k = 0; k <= rows; k++) {
    const y = k * ph
    ctx.strokeStyle = 'rgba(34,20,10,0.85)'
    ctx.lineWidth = 5
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke()
    ctx.strokeStyle = 'rgba(232,190,140,0.2)'
    ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(0, y + 4); ctx.lineTo(s, y + 4); ctx.stroke()
  }
}

const paintRoofMetal: PaintFn = (ctx, s, seed) => {
  const rng = rngFor(seed)
  // Corrugated galvanized sheet: 32 ridges across 1024 (period 32 divides tile).
  const period = 32
  for (let x = 0; x < s; x++) {
    const t = (Math.cos((x / period) * TAU) + 1) / 2
    const c = mixRgb(hexRgb(0x5d6775), hexRgb(0xaab4c2), t)
    ctx.fillStyle = `rgb(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)})`
    ctx.fillRect(x, 0, 1, s)
  }
  applyGrain(ctx, s, seed + 62, 8)
  // Horizontal lap seam across the middle + wrapped edges.
  for (const y of [0, s / 2, s]) {
    ctx.strokeStyle = 'rgba(30,34,44,0.7)'
    ctx.lineWidth = 7
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke()
    ctx.strokeStyle = 'rgba(220,228,240,0.28)'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, y - 4); ctx.lineTo(s, y - 4); ctx.stroke()
  }
  for (let x = 32; x < s; x += 64) {
    rivetWrapped(ctx, s, x, s / 2, 4)
  }
  // Rust streaks running down the corrugation.
  for (let i = 0; i < 64; i++) {
    verticalStreak(ctx, s, rng.range(0, s), rng.range(-30, s * 0.6),
      rng.range(80, 340), rng.range(2, 7), rng.pick([0x8a4a2e, 0x9c5a3c, 0x6e3b28]),
      rng.range(0.08, 0.22))
  }
  randomBlotches(ctx, s, rng, 22, 0.02, 0.1, [0x9c5a3c, 0x6e3b28, 0xb06a42], 0.1, 0.24)
  // Scratches following the ridges.
  ctx.lineCap = 'round'
  for (let i = 0; i < 40; i++) {
    const x = rng.range(0, s)
    const y = rng.range(0, s)
    ctx.strokeStyle = 'rgba(235,240,250,0.14)'
    ctx.lineWidth = rng.range(0.7, 1.6)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng.range(-3, 3), y + rng.range(20, 90)); ctx.stroke()
  }
}

const paintBark: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, PALETTE.woodDark)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 52, 0.04, 0.2,
    [0x4a2e1e, 0x6e4a30, 0x3c2618, 0x7a5638], 0.08, 0.2)
  applyGrain(ctx, s, seed + 71, 18)
  // Vertical furrows with lit ridge edges.
  ctx.lineCap = 'round'
  for (let i = 0; i < 95; i++) {
    const x = rng.range(0, s)
    const amp = rng.range(3, 13)
    const cycles = rng.int(2, 6)
    const phase = rng.range(0, TAU)
    traceVWave(ctx, s, x, amp, cycles, phase)
    ctx.strokeStyle = `rgba(28,16,8,${rng.range(0.28, 0.55)})`
    ctx.lineWidth = rng.range(2, 6.5)
    ctx.stroke()
    traceVWave(ctx, s, x + 3, amp, cycles, phase)
    ctx.strokeStyle = 'rgba(196,150,104,0.16)'
    ctx.lineWidth = rng.range(0.8, 1.8)
    ctx.stroke()
  }
  for (let i = 0; i < 7; i++) {
    const x = rng.range(40, s - 40)
    const y = rng.range(40, s - 40)
    const r = rng.range(10, 22)
    for (const o of [{ ox: 0, oy: 0 }, ...(x < r + 6 ? [{ ox: s, oy: 0 }] : []), ...(x > s - r - 6 ? [{ ox: -s, oy: 0 }] : [])]) {
      paintKnot(ctx, x + o.ox, y, r, rng.range(-0.3, 0.3))
    }
  }
  // Moss hints in crevices.
  randomBlotches(ctx, s, rng, 14, 0.02, 0.08, [0x4f7a4a, 0x3c6340, 0x5f8a54], 0.08, 0.2)
}

const paintFoliage: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, 0x203d3a)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 46, 0.06, 0.22,
    [0x2c5148, 0x335b4f, 0x182f2e, 0x3c6757], 0.18, 0.4)
  applyGrain(ctx, s, seed + 72, 12)
  const layers: Array<{ count: number; len: [number, number]; colors: number[]; alpha: [number, number] }> = [
    { count: 950, len: [11, 23], colors: [0x2f6b4c, 0x264741, 0x356b52, 0x1f4a3c], alpha: [0.85, 1] },
    { count: 1150, len: [8, 16], colors: [0x4f8a5b, 0x3f7a52, 0x5a8f6c, 0x46805e], alpha: [0.9, 1] },
    { count: 520, len: [5, 11], colors: [0x6fb377, 0x7fbf86, 0x9ff2cf, 0x8fd0a0], alpha: [0.85, 1] },
  ]
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      const x = rng.range(0, s)
      const y = rng.range(0, s)
      const len = rng.range(layer.len[0], layer.len[1])
      const width = len * rng.range(0.42, 0.62)
      const angle = rng.range(0, TAU)
      const color = rng.pick(layer.colors)
      const alpha = rng.range(layer.alpha[0], layer.alpha[1])
      const reach = len / 2 + 2
      for (const o of [{ ox: 0, oy: 0 }, ...(x < reach ? [{ ox: s, oy: 0 }] : []), ...(x > s - reach ? [{ ox: -s, oy: 0 }] : []), ...(y < reach ? [{ ox: 0, oy: s }] : []), ...(y > s - reach ? [{ ox: 0, oy: -s }] : [])]) {
        leaf(ctx, x + o.ox, y + o.oy, len, width, angle, color, alpha)
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Emissive window strip
// ---------------------------------------------------------------------------

const paintEmissiveWindowStrip: PaintFn = (ctx, s, seed) => {
  const rng = rngFor(seed)
  // Opaque dark band panel.
  fillBase(ctx, s, 0x202637)
  const cols = 4
  const rows = 2
  const cw = s / cols
  const ch = s / rows
  // Panel seams.
  ctx.strokeStyle = 'rgba(10,13,22,0.9)'
  ctx.lineWidth = 6
  for (let k = 0; k <= cols; k++) {
    ctx.beginPath(); ctx.moveTo(k * cw, 0); ctx.lineTo(k * cw, s); ctx.stroke()
  }
  for (let k = 0; k <= rows; k++) {
    ctx.beginPath(); ctx.moveTo(0, k * ch); ctx.lineTo(s, k * ch); ctx.stroke()
  }
  const winW = cw * 0.66
  const winH = ch * 0.58
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = c * cw + cw / 2
      const cy = r * ch + ch / 2
      const lit = rng.next() > 0.22
      // Soft glow baked around the frame (also read by the emissive map).
      if (lit) {
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, winW * 0.95)
        glow.addColorStop(0, 'rgba(255,214,150,0.30)')
        glow.addColorStop(1, 'rgba(255,214,150,0)')
        ctx.fillStyle = glow
        ctx.fillRect(cx - winW, cy - winH, winW * 2, winH * 2)
      }
      // Frame.
      roundedRectPath(ctx, cx - winW / 2 - 7, cy - winH / 2 - 7, winW + 14, winH + 14, 10)
      ctx.fillStyle = '#121624'
      ctx.fill()
      // Glass.
      const gg = ctx.createLinearGradient(0, cy - winH / 2, 0, cy + winH / 2)
      if (lit) {
        const bright = rng.range(0.82, 1)
        gg.addColorStop(0, `rgba(255,246,224,${bright})`)
        gg.addColorStop(0.55, `rgba(255,222,168,${bright})`)
        gg.addColorStop(1, `rgba(244,180,110,${bright})`)
      } else {
        gg.addColorStop(0, '#22324a')
        gg.addColorStop(1, '#0e1626')
      }
      roundedRectPath(ctx, cx - winW / 2, cy - winH / 2, winW, winH, 6)
      ctx.fillStyle = gg
      ctx.fill()
      // Mullions.
      ctx.strokeStyle = 'rgba(16,20,32,0.9)'
      ctx.lineWidth = 5
      ctx.beginPath(); ctx.moveTo(cx, cy - winH / 2 + 3); ctx.lineTo(cx, cy + winH / 2 - 3); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx - winW / 2 + 3, cy); ctx.lineTo(cx + winW / 2 - 3, cy); ctx.stroke()
      // Glass highlight.
      if (lit) {
        roundedRectPath(ctx, cx - winW / 2 + 6, cy - winH / 2 + 5, winW * 0.32, winH * 0.16, 4)
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        ctx.fill()
      }
    }
  }
  // Grime grain over the band.
  applyGrain(ctx, s, seed + 81, 7)
}

// ---------------------------------------------------------------------------
// Salt flat + wet sand
// ---------------------------------------------------------------------------

const paintSaltFlat: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, 0xe6dfcf)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 38, 0.05, 0.2,
    [0xd8cbb2, 0xf2ead8, 0xcfc3ac, 0xe9d3c4], 0.06, 0.16)
  // Toroidal Voronoi crust polygons.
  const cellCount = 52
  const points: Array<{ x: number; y: number; shade: number }> = []
  for (let i = 0; i < cellCount; i++) {
    points.push({ x: rng.range(0, s), y: rng.range(0, s), shade: rng.range(-10, 12) })
  }
  const image = ctx.getImageData(0, 0, s, s)
  const d = image.data
  let p = 0
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      let best = Infinity
      let second = Infinity
      let bestShade = 0
      for (const pt of points) {
        const dist = toroidalDistance(x, y, pt.x, pt.y, s)
        if (dist < best) {
          second = best
          best = dist
          bestShade = pt.shade
        } else if (dist < second) {
          second = dist
        }
      }
      const edge = second - best
      const i = p
      if (edge < 2.4) {
        // Crack line: warm grey-brown.
        const t = Math.min(1, (2.4 - edge) / 2.4)
        d[i] = clampByte(d[i] * (1 - t * 0.55) + 120 * t * 0.55)
        d[i + 1] = clampByte(d[i + 1] * (1 - t * 0.55) + 108 * t * 0.55)
        d[i + 2] = clampByte(d[i + 2] * (1 - t * 0.55) + 92 * t * 0.55)
      } else {
        d[i] = clampByte(d[i] + bestShade)
        d[i + 1] = clampByte(d[i + 1] + bestShade)
        d[i + 2] = clampByte(d[i + 2] + bestShade * 0.8)
      }
      p += 4
    }
  }
  ctx.putImageData(image, 0, 0)
  // Crystalline sparkle grit.
  speckle(ctx, s, rng, 320, [0xffffff, 0xf6efdd, 0xd9e6e2], 0.5, 1.6, 0.25, 0.7)
}

const paintWetSand: PaintFn = (ctx, s, seed) => {
  fillBase(ctx, s, 0x7d7468)
  const rng = rngFor(seed)
  // Broad smooth damp patches.
  randomBlotches(ctx, s, rng, 32, 0.08, 0.3,
    [0x5c6670, 0x8d8577, 0x6b6258, 0x545c66], 0.12, 0.26)
  applyGrain(ctx, s, seed + 92, 7)
  // Long water-smoothed streaks.
  ctx.lineCap = 'round'
  for (let i = 0; i < 46; i++) {
    const x = rng.range(-40, s)
    const y = rng.range(0, s)
    const len = rng.range(60, 220)
    ctx.strokeStyle = rng.next() > 0.5 ? 'rgba(214,226,230,0.07)' : 'rgba(40,46,54,0.09)'
    ctx.lineWidth = rng.range(2, 7)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + rng.range(-4, 4)); ctx.stroke()
  }
  // Shell fragments + fine grit.
  speckle(ctx, s, rng, 520, [0xb8ad9c, 0x5a5348, 0xd8cfbc, 0x93a39c], 0.6, 2.2, 0.18, 0.5)
  speckle(ctx, s, rng, 90, [0xe8e0cf, 0xc9bfa9], 1.6, 3.4, 0.3, 0.6)
}

export const COLOR_PAINTERS: Record<TextureKind, PaintFn> = {
  sand: paintSand,
  duneRipple: paintDuneRipple,
  dirt: paintDirt,
  packedEarth: paintPackedEarth,
  asphalt: paintAsphalt,
  roadLine: paintRoadLine,
  concrete: paintConcrete,
  copperPanel: paintCopperPanel,
  rustedMetal: paintRustedMetal,
  darkMetal: paintDarkMetal,
  woodPlanks: paintWoodPlanks,
  roofMetal: paintRoofMetal,
  bark: paintBark,
  foliage: paintFoliage,
  emissiveWindowStrip: paintEmissiveWindowStrip,
  saltFlat: paintSaltFlat,
  wetSand: paintWetSand,
}
