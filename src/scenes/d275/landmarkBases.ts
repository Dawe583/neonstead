import { OUTLINE, disk, mix, shade } from '../pixels'
import type { Ink } from '../pixels'
import { sunShadowOffset } from '../depth'

const SHADOW = 0x140e1e
const STONE = 0x595269
const LIGHT = 0xfff4e0

type Box = { left: number; top: number; right: number; bottom: number }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const finite = (...values: number[]) => values.every(Number.isFinite)

/**
 * Wraps an Ink so every rectangle is clipped to `box`, snapped to whole pixels,
 * and has a finite alpha in [0, 1]. Keeps cached sprite bakes inside their atlas cell.
 */
function bounded(r: Ink, box: Box): Ink {
  return (color, x, y, w, h, alpha = 1) => {
    if (!finite(x, y, w, h) || w <= 0 || h <= 0) return
    const x0 = Math.max(Math.round(x), Math.round(box.left))
    const y0 = Math.max(Math.round(y), Math.round(box.top))
    const x1 = Math.min(Math.round(x + w), Math.round(box.right))
    const y1 = Math.min(Math.round(y + h), Math.round(box.bottom))
    if (x1 <= x0 || y1 <= y0) return
    const a = finite(alpha) ? clamp(alpha, 0, 1) : 1
    r(color & 0xffffff, x0, y0, x1 - x0, y1 - y0, a)
  }
}

export type LandmarkBaseOptions = {
  /** Number of stacked plinth tiers (1..3), default 2. */
  tiers?: number
  /** Game minute for directional sun shadow, default 720 (noon). */
  minutes?: number
  /** Stone body tone, default 0x595269. */
  stone?: number
}

/**
 * Grounds an expedition landmark on a tiered stone/metal plinth.
 * `cx, cy` is the ground contact center; `rx, ry` are the footprint radii.
 *
 * Strictly bounded to [cx-rx, cx+rx] x [cy-rise, cy+ry], where
 * `tierH = max(2, round(ry * 0.55))`, `tiers = clamp(opts.tiers ?? 2, 1, 3)`,
 * `rise = tierH * tiers + ceil(ry * 0.72) + 2`.
 * Draw order: directional ground AO -> contact shadow -> plinth tiers -> beveled lip -> accent rim.
 */
export function landmarkBase(
  r: Ink,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  accent: number,
  opts: LandmarkBaseOptions = {},
) {
  if (!finite(cx, cy, rx, ry, accent) || rx < 2 || ry < 1) return
  const tiers = clamp(Math.round(opts.tiers ?? 2), 1, 3)
  const stone = finite(opts.stone ?? STONE) ? (opts.stone ?? STONE) & 0xffffff : STONE
  const minutes = finite(opts.minutes ?? 720) ? (opts.minutes ?? 720) : 720
  const sun = sunShadowOffset(minutes)
  const tierH = Math.max(2, Math.round(ry * 0.55))
  const rise = tierH * tiers + Math.ceil(ry * 0.72) + 2
  const ink = bounded(r, {
    left: cx - rx,
    top: cy - rise,
    right: cx + rx,
    bottom: cy + ry,
  })

  // Directional ground AO, biased away from the sun.
  const shift = clamp(sun.dx / 4.5, -1, 1) * Math.min(3, rx * 0.14)
  disk(ink, SHADOW, cx - shift, cy + 1, Math.max(1, rx - Math.abs(shift)), Math.max(1, ry * 0.62),
    clamp(sun.alpha * 0.55, 0, 0.5))
  // Tight contact shadow under the plinth, biased toward the cast direction.
  disk(ink, OUTLINE, cx + shift * 0.6, cy, Math.max(1, rx * 0.84), Math.max(1, ry * 0.62),
    clamp(sun.alpha, 0, 0.6))
  disk(ink, SHADOW, cx + shift * 0.3, cy - 1, Math.max(1, rx * 0.68), Math.max(1, ry * 0.48),
    clamp(sun.alpha * 0.85, 0, 0.6))

  const accentTone = mix(stone, accent, 0.45)
  for (let i = 0; i < tiers; i++) {
    const shrink = 1 - i * 0.14
    const trx = Math.max(2, Math.round(rx * shrink))
    const try_ = Math.max(1, Math.round(ry * 0.72 * shrink))
    const sy = cy - 1 - tierH * i

    // Extruded dark front skirt, dark outline, then stone top surface.
    disk(ink, shade(stone, -0.48), cx, sy + Math.max(1, Math.round(tierH * 0.55)), trx, try_, 1)
    disk(ink, OUTLINE, cx, sy, trx, try_, 1)
    disk(ink, shade(stone, i === 0 ? -0.06 : 0.05), cx, sy - 1, Math.max(1, trx - 1), Math.max(1, try_ - 1), 1)

    // Sunlit north bevel lip (top 2 scanlines of the ellipse).
    for (let dy = -try_; dy <= -try_ + 1; dy++) {
      const half = Math.round((trx - 1) * Math.sqrt(Math.max(0, 1 - (dy / (try_ + 0.5)) ** 2)))
      if (half > 0) ink(shade(stone, 0.4), cx - half, sy + dy, half * 2, 1, 0.9)
    }

    // Accent inlay and rim on the top tier.
    if (i === tiers - 1) {
      ink(accentTone, Math.round(cx - trx * 0.5), Math.round(sy + try_ - 2), Math.max(1, trx), 1, 0.7)
      ink(shade(accentTone, 0.45), Math.round(cx - trx * 0.45), Math.round(sy - try_ + 1),
        Math.max(1, Math.round(trx * 0.9)), 1, 0.75)
      for (const side of [-1, 1]) {
        const px = Math.round(cx + side * (trx - 3))
        ink(OUTLINE, px, Math.round(sy + try_ - 2), 1, 2, 0.85)
        ink(shade(accentTone, 0.35), px, Math.round(sy + try_ - 3), 1, 1, 0.8)
      }
    }
  }
}

/**
 * Raised panel/frame with a sunlit north lip, dark east/south edge, and rivet/seam detail.
 * Strictly bounded to [x, x+w] x [y, y+h]. `minutes` shifts shadow thickness with the sun.
 */
export function landmarkRelief(
  r: Ink,
  x: number,
  y: number,
  w: number,
  h: number,
  base: number,
  accent: number,
  minutes = 720,
) {
  if (!finite(x, y, w, h, base, accent) || w < 1 || h < 1) return
  const ink = bounded(r, { left: x, top: y, right: x + w, bottom: y + h })
  const sun = sunShadowOffset(finite(minutes) ? minutes : 720)
  const east = sun.dx < -0.5 ? 2 : 1
  const south = sun.dy > 1.2 ? 2 : 1
  const innerW = Math.max(1, w - east - 1)
  const innerH = Math.max(1, h - south - 1)
  const face = mix(base, accent, 0.08)

  // Drop shadow / recessed backing.
  ink(OUTLINE, x, y, w, h, 0.45)
  // Dark east and south edges give the panel its raised thickness.
  ink(shade(base, -0.5), x + w - east, y + 1, east, Math.max(1, h - 1), 1)
  ink(shade(base, -0.55), x + 1, y + h - south, Math.max(1, w - 1), south, 1)
  // Raised face and sunlit north lip.
  ink(face, x + 1, y + 1, innerW, innerH, 1)
  ink(shade(face, 0.38), x + 1, y + 1, innerW, 1, 0.95)
  if (w >= 8 && h >= 5) {
    ink(mix(face, accent, 0.55), x + 2, y + 2, Math.max(1, innerW - 1), 1, 0.7)
  }
  // Seam and rivet micro-detail on larger panels.
  if (w >= 10 && h >= 6) {
    const seamY = y + Math.floor(h / 2)
    ink(shade(base, -0.35), x + 2, seamY, Math.max(1, innerW - 1), 1, 0.55)
    ink(shade(face, 0.28), x + 2, seamY + 1, Math.max(1, innerW - 1), 1, 0.35)
    for (let px = x + 3; px <= x + w - east - 3; px += 6) {
      ink(OUTLINE, px, y + 3, 1, 1, 0.85)
      ink(shade(accent, 0.35), px, y + 2, 1, 1, 0.75)
      if (h >= 10) {
        ink(OUTLINE, px, y + h - south - 3, 1, 1, 0.85)
        ink(shade(accent, 0.35), px, y + h - south - 4, 1, 1, 0.75)
      }
    }
  }
}

/**
 * Bounded emissive bounce under active expedition tech.
 * Strictly bounded to [cx-rx, cx+rx] x [cy-ry, cy+ry]; strength is clamped to [0, 1].
 */
export function landmarkGlowPool(
  r: Ink,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: number,
  strength: number,
) {
  if (!finite(cx, cy, rx, ry, color, strength) || rx < 1 || ry < 1 || strength <= 0) return
  const ink = bounded(r, { left: cx - rx, top: cy - ry, right: cx + rx, bottom: cy + ry })
  const s = clamp(strength, 0, 1)
  for (const [scale, weight] of [[1, 0.08], [0.78, 0.12], [0.56, 0.18], [0.34, 0.26]] as const) {
    disk(ink, color, cx, cy, Math.max(1, rx * scale), Math.max(1, ry * scale), clamp(s * weight, 0, 0.6))
  }
  disk(ink, mix(color, LIGHT, 0.4), cx, cy - Math.max(1, Math.round(ry * 0.12)),
    Math.max(1, rx * 0.16), Math.max(1, ry * 0.16), clamp(s * 0.32, 0, 0.6))
}

/**
 * Vertical beacon rim + halo. `cx, cy` is the base of the beacon post.
 * Strictly bounded to [cx-8, cx+8] x [cy-24, cy]; strength is clamped to [0, 1].
 */
export function landmarkBeaconDepth(r: Ink, cx: number, cy: number, color: number, strength: number) {
  if (!finite(cx, cy, color, strength)) return
  const ink = bounded(r, { left: cx - 8, top: cy - 24, right: cx + 8, bottom: cy })
  const s = clamp(strength, 0, 1)
  const tipY = cy - 18

  if (s > 0) {
    disk(ink, color, cx, tipY, 7, 6, clamp(s * 0.14, 0, 0.4))
    disk(ink, color, cx, tipY, 4, 4, clamp(s * 0.22, 0, 0.5))
    for (let i = 0; i < 12; i++) {
      ink(color, cx - 1, tipY + 3 + i, 3, 1, clamp(s * (0.16 - i * 0.011), 0, 0.4))
    }
  }

  // Dark post silhouette, lit west rim, then emissive core.
  ink(OUTLINE, cx - 2, tipY - 2, 5, cy - tipY + 2, 1)
  ink(shade(color, -0.45), cx - 1, tipY - 1, 3, cy - tipY + 1, 1)
  ink(shade(color, 0.45), cx - 2, tipY - 1, 1, cy - tipY, 0.9)
  if (s > 0) {
    ink(mix(color, LIGHT, 0.5), cx, tipY - 2, 1, Math.max(1, Math.round(10 * s)), clamp(0.35 + s * 0.6, 0, 1))
    disk(ink, mix(color, LIGHT, 0.6), cx, tipY - 2, Math.max(1, Math.round(2 * s)), 1,
      clamp(0.4 + s * 0.5, 0, 1))
  }
}
