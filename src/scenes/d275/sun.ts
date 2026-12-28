import { sunShadowOffset } from '../depth'
import { mix } from '../pixels'

/** Cardinal facade faces in screen space (+x east, +y south). */
export type SunFace = 'north' | 'east' | 'south' | 'west'

export type SunState = {
  /** Unit vector pointing from the object toward the sun. */
  x: number
  y: number
  /** 0 at the horizon/night, 1 at solar noon. */
  elevation: number
  sunlitSide: SunFace
  rimStrength: number
  /** Ambient color tint (hex RGB) for facades and ground. */
  ambientTint: number
}

export type ShadowDelta = {
  dx: number
  dy: number
  /** Long-axis multiplier for the projected shadow ellipse (>= 1 in daylight). */
  elongation: number
  alpha: number
}

export const DAWN = 330
export const DUSK = 1170

const DAY_LENGTH = DUSK - DAWN
const FULL_DAY = 1440
const NIGHT_LENGTH = FULL_DAY - DAY_LENGTH
const MAX_AZIMUTH = Math.atan2(4.5, 0.5 + 1.4) // matches sunShadowOffset at dawn/dusk
const NIGHT_TINT = 0x7b8fc4
const DAY_TINT = 0xfff4e0
const WARM_TINT = 0xffb878

const NORMALS: Record<SunFace, readonly [number, number]> = {
  north: [0, -1],
  east: [1, 0],
  south: [0, 1],
  west: [-1, 0],
}

const wrap = (minutes: number) => {
  const m = Number.isFinite(minutes) ? minutes : 0
  return ((m % FULL_DAY) + FULL_DAY) % FULL_DAY
}

/** 0 = noon, >0 toward dawn/dusk golden hour, 0 at night. */
export function duskBlend(minutes: number) {
  const m = wrap(minutes)
  if (m < DAWN || m >= DUSK) return 0
  const p = (m - DAWN) / DAY_LENGTH
  return 2 * Math.sin(Math.PI * p) * Math.abs(2 * p - 1)
}

/** Grazing-light highlight strength; fades smoothly to 0 at the horizon and night. */
export function rimStrength(minutes: number) {
  const m = wrap(minutes)
  if (m < DAWN || m >= DUSK) return 0
  const p = (m - DAWN) / DAY_LENGTH
  const lowSun = Math.abs(2 * p - 1)
  return Math.min(1, 1.6 * Math.sin(Math.PI * p) * (0.4 + 0.6 * lowSun))
}

/** Continuous 24h azimuth: east-northeast at dawn, north at noon, west-northwest at dusk, south at midnight. */
function azimuth(m: number) {
  if (m >= DAWN && m < DUSK) {
    const p = (m - DAWN) / DAY_LENGTH
    const angle = (p - 0.5) * 2
    return Math.atan2(-angle * 4.5, 0.5 + Math.abs(angle) * 1.4)
  }
  const sinceDusk = m >= DUSK ? m - DUSK : m + (FULL_DAY - DUSK)
  return -MAX_AZIMUTH - (sinceDusk / NIGHT_LENGTH) * (2 * Math.PI - 2 * MAX_AZIMUTH)
}

function elevationAt(m: number) {
  if (m < DAWN || m >= DUSK) return 0
  return 1 - Math.abs(2 * ((m - DAWN) / DAY_LENGTH) - 1)
}

function sunlitSideFor(x: number, y: number): SunFace {
  if (Math.abs(x) >= Math.abs(y)) return x >= 0 ? 'east' : 'west'
  return y >= 0 ? 'south' : 'north'
}

export function sunState(minutes: number): SunState {
  const m = wrap(minutes)
  const phi = azimuth(m)
  const x = Math.sin(phi)
  const y = -Math.cos(phi)
  const elevation = elevationAt(m)
  return {
    x,
    y,
    elevation,
    sunlitSide: sunlitSideFor(x, y),
    rimStrength: rimStrength(m),
    ambientTint: mix(mix(NIGHT_TINT, DAY_TINT, elevation), WARM_TINT, duskBlend(m)),
  }
}

/** Grounded contact shadow offset plus height-driven elongation for airborne/jump height in pixels. */
export function shadowDelta(minutes: number, height = 0): ShadowDelta {
  const m = wrap(minutes)
  const base = sunShadowOffset(m)
  const h = Number.isFinite(height) ? Math.max(0, height) : 0
  const phi = azimuth(m)
  const elevation = elevationAt(m)
  const envelope = Math.min(1, elevation * 4) // no height-driven pop at the horizon
  const reach = h * envelope * (0.045 + 0.075 * (1 - elevation))
  return {
    dx: base.dx - Math.sin(phi) * reach,
    dy: base.dy + Math.cos(phi) * reach,
    elongation: base.scaleX + reach * 0.04,
    alpha: base.alpha * Math.max(0.45, 1 - h * 0.006),
  }
}

/** Single coherent directional light multiplier for a cardinal facade face. */
export function faceLight(minutes: number, face: SunFace) {
  const m = wrap(minutes)
  const phi = azimuth(m)
  const elevation = elevationAt(m)
  const [nx, ny] = NORMALS[face]
  const dot = Math.sin(phi) * nx - Math.cos(phi) * ny
  return 0.42 + 0.16 * elevation + 0.34 * elevation * dot
}
