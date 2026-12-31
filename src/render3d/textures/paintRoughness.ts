/**
 * L04 — roughness painters (linear / non-color canvases).
 *
 * The roughness map modulates the material's tuned scalar: mid-grey ~235
 * means "as authored", darker regions are polished/wet, brighter regions are
 * rougher (rust, cracks, seams). Values are intentionally subtle for most
 * surfaces so the scalar in TEXTURE_SPECS stays the primary control.
 */
import {
  TAU,
  applyGrain,
  fillBase,
  randomBlotches,
  speckle,
  traceHWave,
  traceVWave,
  type PaintFn,
  rngFor,
} from './paintHelpers'
import type { TextureKind } from './textureCore'

/** Fill a greyscale base (r=g=b=gray). */
function roughBase(ctx: Parameters<PaintFn>[0], size: number, gray: number, seed: number, grain: number): void {
  fillBase(ctx, size, (gray << 16) | (gray << 8) | gray)
  applyGrain(ctx, size, seed, grain)
}

const roughSand: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 238, seed, 14)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 26, 0.04, 0.16, [0xd2d2d2, 0xf4f4f4], 0.25, 0.5)
  speckle(ctx, s, rng, 900, [0xffffff, 0xc8c8c8], 0.5, 1.8, 0.2, 0.5)
}

const roughDuneRipple: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 236, seed, 10)
  const spacing = 16
  const bands = Math.round(s / spacing)
  ctx.lineCap = 'round'
  for (let k = 0; k < bands; k++) {
    const y = spacing / 2 + k * spacing
    traceHWave(ctx, s, y, 2, 3, (k * 1.731) % TAU)
    ctx.strokeStyle = 'rgba(196,196,196,0.55)'
    ctx.lineWidth = 3
    ctx.stroke()
  }
}

const roughDirt: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 242, seed, 18)
  const rng = rngFor(seed)
  speckle(ctx, s, rng, 900, [0xffffff, 0xd0d0d0, 0xb8b8b8], 1, 3, 0.25, 0.6)
  randomBlotches(ctx, s, rng, 20, 0.04, 0.14, [0xffffff, 0xcacaca], 0.2, 0.4)
}

const roughPackedEarth: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 224, seed, 10)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 24, 0.06, 0.2, [0xbebebe, 0xe6e6e6], 0.25, 0.5)
}

const roughAsphalt: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 232, seed, 16)
  const rng = rngFor(seed)
  speckle(ctx, s, rng, 6000, [0xffffff, 0xc4c4c4, 0xe0e0e0], 0.5, 1.8, 0.2, 0.55)
  randomBlotches(ctx, s, rng, 18, 0.05, 0.18, [0xb4b4b4, 0xffffff], 0.18, 0.4)
}

const roughConcrete: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 228, seed, 10)
  const cell = s / 2
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 8
  for (let k = 0; k <= 2; k++) {
    const p = k * cell
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke()
  }
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 22, 0.05, 0.16, [0xf6f6f6, 0xc0c0c0], 0.2, 0.45)
}

const roughCopperPanel: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 206, seed, 12)
  const rng = rngFor(seed)
  // Oxidation is rougher.
  randomBlotches(ctx, s, rng, 28, 0.03, 0.12, [0xf2f2f2, 0xffffff], 0.3, 0.6)
  // Polished rain streaks are smoother.
  ctx.lineCap = 'round'
  for (let i = 0; i < 40; i++) {
    const x = rng.range(0, s)
    const y = rng.range(0, s)
    ctx.strokeStyle = 'rgba(120,120,120,0.35)'
    ctx.lineWidth = rng.range(1.5, 4)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng.range(-4, 4), y + rng.range(50, 220)); ctx.stroke()
  }
  // Seams stay rough.
  const cell = s / 4
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 6
  for (let k = 0; k <= 4; k++) {
    const p = k * cell
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke()
  }
}

const roughRustedMetal: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 240, seed, 16)
  const rng = rngFor(seed)
  speckle(ctx, s, rng, 1400, [0xffffff, 0xd8d8d8], 0.5, 2, 0.3, 0.7)
  // Remaining solid steel is smoother.
  randomBlotches(ctx, s, rng, 18, 0.03, 0.12, [0xa8a8a8, 0xc0c0c0], 0.3, 0.55)
}

const roughDarkMetal: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 190, seed, 10)
  const rng = rngFor(seed)
  ctx.lineCap = 'butt'
  for (let i = 0; i < 700; i++) {
    const y = rng.range(0, s)
    ctx.strokeStyle = rng.next() > 0.5 ? 'rgba(230,230,230,0.10)' : 'rgba(90,90,90,0.12)'
    ctx.lineWidth = rng.range(0.6, 1.6)
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke()
  }
}

const roughWoodPlanks: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 220, seed, 12)
  const rows = 8
  const ph = s / rows
  const rng = rngFor(seed)
  ctx.lineCap = 'round'
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < 18; i++) {
      const y = r * ph + rng.range(8, ph - 8)
      traceHWave(ctx, s, y, rng.range(1.5, 4), rng.int(2, 7), rng.range(0, TAU))
      ctx.strokeStyle = 'rgba(170,170,170,0.4)'
      ctx.lineWidth = rng.range(0.8, 2)
      ctx.stroke()
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 5
  for (let k = 0; k <= rows; k++) {
    const y = k * ph
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke()
  }
}

const roughRoofMetal: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 200, seed, 10)
  // Corrugation modulation.
  const period = 32
  for (let x = 0; x < s; x++) {
    const t = (Math.cos((x / period) * TAU) + 1) / 2
    const g = Math.round(180 + t * 45)
    ctx.fillStyle = `rgb(${g},${g},${g})`
    ctx.fillRect(x, 0, 1, s)
  }
  applyGrain(ctx, s, seed + 620, 8)
  const rng = rngFor(seed)
  // Rust bands are rough.
  for (let i = 0; i < 40; i++) {
    const x = rng.range(0, s)
    const y = rng.range(0, s)
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.lineWidth = rng.range(2, 6)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng.range(-3, 3), y + rng.range(60, 260)); ctx.stroke()
  }
}

const roughBark: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 244, seed, 14)
  const rng = rngFor(seed)
  ctx.lineCap = 'round'
  for (let i = 0; i < 80; i++) {
    const x = rng.range(0, s)
    traceVWave(ctx, s, x, rng.range(3, 12), rng.int(2, 6), rng.range(0, TAU))
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
    ctx.lineWidth = rng.range(2, 6)
    ctx.stroke()
  }
}

const roughFoliage: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 234, seed, 16)
  const rng = rngFor(seed)
  speckle(ctx, s, rng, 1800, [0xffffff, 0xc8c8c8, 0xe8e8e8], 2, 7, 0.2, 0.5)
}

const roughSaltFlat: PaintFn = (ctx, s, seed) => {
  roughBase(ctx, s, 236, seed, 8)
  const rng = rngFor(seed)
  // Damp patches are smoother.
  randomBlotches(ctx, s, rng, 16, 0.06, 0.2, [0xa8a8a8, 0xc0c0c0], 0.35, 0.6)
  // Crack network reads rough.
  speckle(ctx, s, rng, 500, [0xffffff], 0.6, 2, 0.3, 0.6)
}

const roughWetSand: PaintFn = (ctx, s, seed) => {
  // Overall damp surface: low modulation base, with strong wet/dry variation.
  roughBase(ctx, s, 150, seed, 8)
  const rng = rngFor(seed)
  randomBlotches(ctx, s, rng, 26, 0.08, 0.28, [0x464646, 0x6a6a6a], 0.4, 0.75)
  randomBlotches(ctx, s, rng, 14, 0.04, 0.12, [0xe0e0e0, 0xc8c8c8], 0.25, 0.5)
  speckle(ctx, s, rng, 400, [0xf0f0f0, 0x909090], 0.6, 2, 0.2, 0.45)
}

export const ROUGHNESS_PAINTERS: Partial<Record<TextureKind, PaintFn>> = {
  sand: roughSand,
  duneRipple: roughDuneRipple,
  dirt: roughDirt,
  packedEarth: roughPackedEarth,
  asphalt: roughAsphalt,
  concrete: roughConcrete,
  copperPanel: roughCopperPanel,
  rustedMetal: roughRustedMetal,
  darkMetal: roughDarkMetal,
  woodPlanks: roughWoodPlanks,
  roofMetal: roughRoofMetal,
  bark: roughBark,
  foliage: roughFoliage,
  saltFlat: roughSaltFlat,
  wetSand: roughWetSand,
}
