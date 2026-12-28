import { bayer } from '../pixels'
import type { Ink } from '../pixels'

/** Deep shadow tint matching the dark end of `shade` in pixels.ts. */
export const AO_COLOR = 0x140f1e

export type AoBand = { alpha: number; offset: number }

const ALPHA_LEVELS = 7
const MAX_STEPS = 16
const MAX_RADIUS = 128
const MAX_SPAN = 1024
const MAX_OVERHANG_DEPTH = 16

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const finite = (v: number, fallback = 0) => Number.isFinite(v) ? v : fallback
const quant = (v: number) => Math.round(v * 10000) / 10000

/** Bounded, monotonically softening alpha/offset pairs, strongest at offset 0. */
export function aoRamp(strength = .4, steps = 4): AoBand[] {
  const s = Math.min(1, Math.max(0, Number.isNaN(strength) ? .4 : strength))
  const n = clamp(Math.round(finite(steps, 1)), 1, MAX_STEPS)
  const ramp: AoBand[] = []
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1)
    ramp.push({ offset: i, alpha: quant(s * (1 - .75 * t)) })
  }
  return ramp
}

/** Layered soft elliptical ground AO for props, actors and structures. */
export function contactAO(
  r: Ink, x: number, y: number, rx: number, ry: number,
  color = AO_COLOR, strength = .34,
) {
  const s = clamp(finite(strength), 0, 1)
  const ax = clamp(Math.round(finite(rx)), 0, MAX_RADIUS)
  const ay = clamp(Math.round(finite(ry)), 0, MAX_RADIUS)
  if (s <= 0 || ax <= 0 || ay <= 0) return
  const cx = Math.round(finite(x))
  const cy = Math.round(finite(y))
  const ramp = aoRamp(s, 3)
  // Outside-in: wide faint edge, mid, tight dark core under contact point.
  const bands = [
    { alpha: ramp[2].alpha, width: 1 },
    { alpha: ramp[1].alpha, width: .76 },
    { alpha: ramp[0].alpha, width: .48 },
  ]
  for (let dy = -ay; dy < ay; dy++) {
    const ny = dy / (ay + .5)
    const span = Math.sqrt(Math.max(0, 1 - ny * ny))
    const fade = 1 - Math.abs(dy) / (ay + 1)
    if (fade <= 0) continue
    for (const band of bands) {
      const half = Math.round(ax * span * band.width)
      if (half <= 0) continue
      const alpha = quant(band.alpha * fade)
      if (alpha > 0) r(color, cx - half, cy + dy, half * 2, 1, alpha)
    }
  }
}

/** Interior corner AO along the adjacent top and left walls of a room corner. */
export function cornerAO(
  r: Ink, x: number, y: number, w: number, h: number,
  color = AO_COLOR, strength = .32,
) {
  const s = clamp(finite(strength), 0, 1)
  const width = clamp(Math.round(finite(w)), 0, MAX_SPAN)
  const height = clamp(Math.round(finite(h)), 0, MAX_SPAN)
  if (s <= 0 || width <= 0 || height <= 0) return
  const x0 = Math.round(finite(x))
  const y0 = Math.round(finite(y))
  for (const band of aoRamp(s, 3)) {
    const alpha = quant(band.alpha)
    if (alpha <= 0) continue
    r(color, x0, y0 + band.offset, width, 1, alpha)
    r(color, x0 + band.offset, y0, 1, height, alpha)
  }
}

/** Dark grounded band fading away from a wall/floor seam. */
export function wallFloorAO(
  r: Ink, x: number, y: number, w: number,
  color = AO_COLOR, strength = .36,
) {
  const s = clamp(finite(strength), 0, 1)
  const width = clamp(Math.round(finite(w)), 0, MAX_SPAN)
  if (s <= 0 || width <= 0) return
  const x0 = Math.round(finite(x))
  const y0 = Math.round(finite(y))
  for (const band of aoRamp(s, 4)) {
    const alpha = quant(band.alpha)
    if (alpha > 0) r(color, x0, y0 + band.offset, width, 1, alpha)
  }
}

/** Roof overhang AO band with Bayer-dithered falloff down the facade. */
export function overhangAO(
  r: Ink, x: number, y: number, w: number, depth: number,
  color = AO_COLOR, strength = .4,
) {
  const s = clamp(finite(strength), 0, 1)
  const width = clamp(Math.round(finite(w)), 0, MAX_SPAN)
  const d = clamp(Math.round(finite(depth)), 0, MAX_OVERHANG_DEPTH)
  if (s <= 0 || width <= 0 || d <= 0) return
  const x0 = Math.round(finite(x))
  const y0 = Math.round(finite(y))
  for (let dy = 0; dy < d; dy++) {
    const level = 1 - dy / d
    for (let dx = 0; dx < width; dx++) {
      const dither = Math.floor(level * ALPHA_LEVELS + bayer(x0 + dx, y0 + dy)) / ALPHA_LEVELS
      const alpha = quant(dither * s)
      if (alpha > 0) r(color, x0 + dx, y0 + dy, 1, 1, alpha)
    }
  }
}
