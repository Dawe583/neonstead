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
