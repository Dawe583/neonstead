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
