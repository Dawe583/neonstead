import { mix, valueNoise } from './pixels'

const reliefSample = (x: number, y: number) => valueNoise(x / 96, y / 96, 70)

export function reliefLight(px: number, py: number) {
  const east = reliefSample(px + 6, py) - reliefSample(px - 6, py)
  const south = reliefSample(px, py + 6) - reliefSample(px, py - 6)
  return east * .65 + south * .85
}

export function applyRelief(color: number, light: number, dark: number, px: number, py: number, dither: number) {
  const relief = reliefLight(px, py)
  const amount = Math.min(.18, Math.abs(relief) * 1.4) * (.75 + dither * .25)
  if (relief > .015) return mix(color, light, amount)
  if (relief < -.015) return mix(color, dark, amount)
  return color
}

export function shoreEdge(px: number, py: number) {
  const tileX = px / 16
  const tileY = Math.floor(py / 16)
  const shore = 81 + Math.sin(tileY * .24) * 5 + Math.max(0, tileY - 57) * .55
  const shelf = tileX >= 112 ? 92 : 0
  return shore + shelf + .6 + valueNoise(px / 9, py / 9, 12) * .35
}

/** Vertical wall ambient-occlusion factor (0 = grounded base, 1 = sunlit roof lip). */
export function wallElevationShade(yFromTop: number, wallHeight: number) {
  const h = Math.max(1, wallHeight)
  const t = Math.max(0, Math.min(1, yFromTop / h))
  return 1 - t * t * 0.28
}

/** Subtle 2.75D directional overhang shadow depth in pixels for a given facade height. */
export function facadeOverhangDepth(wallHeight: number) {
  return Math.max(2, Math.min(6, Math.round(wallHeight * 0.08)))
}

/** Sun-driven 2.5D ground contact shadow offset & density for a game minute (0..1439). */
export function sunShadowOffset(minutes: number) {
  const m = ((minutes % 1440) + 1440) % 1440
  // Daylight window matches ColonyScene: 330 (05:30) .. 1170 (19:30)
  if (m < 330 || m >= 1170) {
    return { dx: 0.5, dy: 0.5, scaleX: 0.96, alpha: 0.22 }
  }
  const progress = (m - 330) / (1170 - 330) // 0 = dawn, 0.5 = noon, 1 = dusk
  const angle = (progress - 0.5) * 2 // -1 .. +1
  const lowSun = Math.abs(angle)
  return {
    dx: Math.round(angle * 4.5 * 10) / 10,
    dy: Math.round((0.5 + lowSun * 1.4) * 10) / 10,
    scaleX: 1 + lowSun * 0.32,
    alpha: 0.36 - lowSun * 0.08,
  }
}

// --- Shared 2.75D depth helpers -------------------------------------------
// All helpers below derive their lighting from sunShadowOffset so sunlit edges,
// facade bevels and cast shadows stay coherent across scenes. Minutes wrap on a
// 1440-minute day; non-finite inputs fall back to minute 0 (night).

const safeMinutes = (minutes: number) => Number.isFinite(minutes) ? minutes : 0
const round = (v: number, places: number) => {
  const scale = 10 ** places
  return Math.round(v * scale) / scale
}

export type RimEdge = 'top' | 'left' | 'right' | 'bottom'
export type SunRim = { edge: RimEdge; strength: number }

/**
 * Dominant sunlit edge and rim strength (0 = night, 1 = noon) for a game minute.
 * Shadows are always cast southward (dy > 0), so the bottom edge is never sunlit;
 * near noon the sun is overhead and lights the top edge instead of a side.
 */
export function sunRimDirection(minutes: number): SunRim {
  const s = sunShadowOffset(safeMinutes(minutes))
  if (s.alpha <= 0.22 && s.scaleX < 1) return { edge: 'top', strength: 0 }
  const edge: RimEdge = Math.abs(s.dx) <= 1.5 ? 'top' : s.dx < 0 ? 'right' : 'left'
  const strength = Math.max(0, Math.min(1, (s.alpha - 0.22) / 0.14))
  return { edge, strength: round(strength, 3) }
}

export type GroundShadowShape = { dx: number; dy: number; rx: number; ry: number; alpha: number }

/**
 * Ground-contact shadow ellipse for a prop or actor at elevation `height` (px).
 * At height 0 this matches sunShadowOffset exactly (with the caller's base radii);
 * lifting off the ground spreads the ellipse southward along the cast-shadow
 * direction and softly fades it.
 */
export function groundShadowShape(minutes: number, height: number, rx: number, ry: number): GroundShadowShape {
  const s = sunShadowOffset(safeMinutes(minutes))
  const h = Math.min(512, Math.max(0, Number.isFinite(height) ? height : 0))
  const baseRx = Math.max(0, Number.isFinite(rx) ? rx : 0)
  const baseRy = Math.max(0, Number.isFinite(ry) ? ry : 0)
  const tilt = s.dx / (s.dy + 1)
  return {
    dx: round(s.dx + h * tilt * 0.5, 2),
    dy: round(s.dy + h * 0.35, 2),
    rx: round(Math.max(1, baseRx * s.scaleX + h * 0.12), 2),
    ry: round(Math.max(1, baseRy + h * 0.06), 2),
    alpha: round(s.alpha / (1 + h * 0.015), 3),
  }
}

export type BevelWeights = { top: number; left: number; bottom: number; right: number }

/**
 * Facade bevel shading multipliers (roughly 0.8..1.2) for one game minute.
 * The top catches overhead sunlight, the underside stays in ambient-occlusion
 * shadow, and the horizontal sides brighten on the sunlit edge from sunRimDirection.
 */
export function bevelWeights(minutes: number): BevelWeights {
  const rim = sunRimDirection(minutes)
  const dx = sunShadowOffset(safeMinutes(minutes)).dx
  const k = rim.strength
  const oblique = Math.min(1, Math.abs(dx) / 4.5)
  const base = 0.86 + k * 0.04
  const lit = base + oblique * k * 0.16
  const dark = base - oblique * k * 0.04
  // Shadow cast east means the sun is to the west (left edge lit), and vice versa.
  const fromLeft = dx > 0
  return {
    top: round(0.90 + k * 0.22, 3),
    left: round(fromLeft ? lit : dark, 3),
    bottom: round(0.84 + k * 0.02, 3),
    right: round(fromLeft ? dark : lit, 3),
  }
}

/**
 * Deterministic painter's depth-sort key for a footprint at ground `y` and
 * elevation `z` (px, clamped to >= 0). Ascending order draws far-to-near:
 * a larger key is nearer to the viewer, and elevation breaks same-row ties.
 */
export function depthSortY(y: number, z = 0) {
  const gy = Number.isFinite(y) ? y : 0
  const gz = Number.isFinite(z) ? Math.max(0, z) : 0
  return round(gy + gz * 0.5, 2)
}

/**
 * Bounded ambient-occlusion strength (1 = full contact shadow at distance 0,
 * 0 = unoccluded at or beyond maxDistance) with a quadratic falloff.
 */
export function aoFalloff(distance: number, maxDistance: number) {
  if (!Number.isFinite(distance) || !Number.isFinite(maxDistance) || maxDistance <= 0) return 0
  const t = Math.max(0, Math.min(1, distance / maxDistance))
  return (1 - t) * (1 - t)
}
