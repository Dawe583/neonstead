/**
 * Pure sky / daylight / weather math for the Neonstead 3D environment lane (L03).
 *
 * This module deliberately does NOT import three: colors are packed 0xRRGGBB
 * integers so every formula stays unit-testable in plain node and reusable by
 * non-render code.
 *
 * Time model: simulation minutes in [0, 1439] (see systems/state.ts). The
 * daylight window 05:30..19:30 matches `isNight()` in systems/weather.ts and the
 * canonical sun curve in src/scenes/d275/sun.ts + the shadow offsets in
 * src/scenes/depth.ts, so the 3D directional-light azimuth stays coherent with
 * the baked 2.5D contact shadows (shadows always fall toward the camera-facing
 * south/east sides; NW key at noon, long warm shadows around 17:20).
 */
import type { Weather } from '../../systems/weather'

export interface Vec3Like {
  x: number
  y: number
  z: number
}

/** Packed keyframe values consumed by SkyDome + LightingRig. */
export interface SkyKeyframes {
  /** Upper-sky gradient color. */
  top: number
  /** Horizon gradient color. */
  horizon: number
  /** Scene fog color for this minute (weather may override it). */
  fog: number
  /** Key (sun/moon) light color. */
  sunColor: number
  sunIntensity: number
  hemiIntensity: number
  ambientIntensity: number
}

/** Weather-dependent light/fog/exposure multipliers. */
export interface WeatherLighting {
  /** Multiplier for the shadow-casting key light. */
  sunMul: number
  /** Multiplier for hemisphere + ambient fill. */
  ambientMul: number
  /** When present, weather owns the fog color (dust / rain / glass storms). */
  fogColor?: number
  fogNear: number
  fogFar: number
  /** Suggested renderer.toneMappingExposure (rig exposes it; World3D applies). */
  exposure: number
}

export const MINUTES_PER_DAY = 1440
/** 05:30 — same boundary as systems/weather.ts isNight(). */
export const DAWN_MINUTES = 330
/** 19:30 — same boundary as systems/weather.ts isNight(). */
export const DUSK_MINUTES = 1170
export const DAY_SPAN = DUSK_MINUTES - DAWN_MINUTES // 840
export const NIGHT_SPAN = MINUTES_PER_DAY - DAY_SPAN // 600

// --- Sky color anchors (packed sRGB hex) -----------------------------------
// Night palette stays violet/indigo so neon accents keep their contrast.
export const NIGHT_TOP = 0x080618
export const NIGHT_HORIZON = 0x2b2342 // PALETTE.fog
/** Matches Engine3D's initial `new THREE.Fog(0x241d3d, ...)` for a clean handoff. */
export const NIGHT_FOG = 0x241d3d
export const DAY_TOP = 0x6fa3d6
export const DAY_HORIZON = 0xf3cfa6
export const DAY_FOG = 0xd9b794
export const GOLD_TOP = 0x566199
export const GOLD_HORIZON = 0xff9448
export const GOLD_FOG = 0xc98a5e
export const SUN_DAY = 0xfff4e0
export const SUN_GOLD = 0xff8a3a
/** Cool moonlight key color; night readability comes mostly from fill lights. */
export const SUN_NIGHT = 0xa9c0ff

/** Stylized max solar altitude (rad) — high but never perfectly vertical. */
const ZENITH_ELEVATION = 1.08
/** Sharpens the altitude curve so 17:20 stays genuinely low-sun / long-shadow. */
const ELEVATION_CURVE = 1.8
/** Key light never sits below this altitude (avoids under-lit ground at night). */
const KEY_ELEVATION_FLOOR = 0.11
/** Night key-light (moon) altitude. */
const MOON_ELEVATION = 0.34

export const WEATHER_KINDS: readonly Weather[] = [
  'clear',
  'neon-rain',
  'ember-dust',
  'aurora',
  'stormglass',
] as const

export function isWeather(value: unknown): value is Weather {
  return typeof value === 'string' && (WEATHER_KINDS as readonly string[]).includes(value)
}

export function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0
  return v < 0 ? 0 : v > 1 ? 1 : v
}

/** Hermite smoothstep with clamped input; pure. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** Reduce any minute count to [0, 1439]. */
export function wrapMinutes(timeMinutes: number): number {
  const m = Number.isFinite(timeMinutes) ? timeMinutes : 0
  return ((m % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
}

/** 0 at dawn, 0.5 at midday, 1 at dusk; clamped to 0/1 through the night. */
export function dayProgress(timeMinutes: number): number {
  return clamp01((wrapMinutes(timeMinutes) - DAWN_MINUTES) / DAY_SPAN)
}

/** 0 at dusk, 0.5 at midnight, 1 at dawn. */
export function nightProgress(timeMinutes: number): number {
  const m = wrapMinutes(timeMinutes)
  const sinceDusk =
    m >= DUSK_MINUTES ? m - DUSK_MINUTES : m + MINUTES_PER_DAY - DUSK_MINUTES
  return clamp01(sinceDusk / NIGHT_SPAN)
}

/** Broad sine height of the sun over the daylight window; ~0 at night. */
export function solarHeight(timeMinutes: number): number {
  return Math.sin(Math.PI * dayProgress(timeMinutes))
}

/**
 * Smooth daylight factor 0 (night) .. 1 (full day). Reaches 1 well before
 * 08:00 and stays high through the golden hour; color warmth is handled
 * separately by {@link goldenWarmth}.
 */
export function dayFactor(timeMinutes: number): number {
  return smoothstep(0.04, 0.38, solarHeight(timeMinutes))
}

/**
 * True stylized solar altitude in radians (negative below the horizon at
 * night). The daylight curve is a sharpened sine so late afternoon stays low.
 */
export function sunElevation(timeMinutes: number): number {
  const m = wrapMinutes(timeMinutes)
  if (m >= DAWN_MINUTES && m < DUSK_MINUTES) {
    const h = Math.max(0, Math.sin((Math.PI * (m - DAWN_MINUTES)) / DAY_SPAN))
    return ZENITH_ELEVATION * Math.pow(h, ELEVATION_CURVE)
  }
  const q = nightProgress(m)
  return -0.1 - 0.42 * Math.sin(Math.PI * q)
}

/**
 * Golden-hour warmth 0..1 as clock-position Gaussians, matching the warmth
 * model in src/scenes/lighting.ts: strong evening peak around 17:36, weaker
 * dawn peak around 06:09. 17:20 scores ~0.97.
 */
export function goldenWarmth(timeMinutes: number): number {
  const hours = wrapMinutes(timeMinutes) / 60
  const evening = Math.exp(-(((hours - 17.6) / 1.45) ** 2))
  const morning = 0.7 * Math.exp(-(((hours - 6.15) / 0.95) ** 2))
  return clamp01(Math.max(evening, morning))
}

// --- Color helpers (packed integer space) ----------------------------------

function colorChannel(hex: number, shift: 16 | 8 | 0): number {
  return (hex >> shift) & 0xff
}

/** Linearly interpolate two packed sRGB colors. */
export function mixHex(a: number, b: number, t: number): number {
  const k = clamp01(t)
  const r = Math.round(colorChannel(a, 16) + (colorChannel(b, 16) - colorChannel(a, 16)) * k)
  const g = Math.round(colorChannel(a, 8) + (colorChannel(b, 8) - colorChannel(a, 8)) * k)
  const bl = Math.round(colorChannel(a, 0) + (colorChannel(b, 0) - colorChannel(a, 0)) * k)
  return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (bl & 0xff)
}

/** Packed hex -> normalized sRGB triple for raw ShaderMaterial uniforms. */
export function hexToRgb01(hex: number): [number, number, number] {
  return [
    colorChannel(hex, 16) / 255,
    colorChannel(hex, 8) / 255,
    colorChannel(hex, 0) / 255,
  ]
}

// --- Sky keyframes ----------------------------------------------------------

export function skyKeyframes(timeMinutes: number): SkyKeyframes {
  const day = dayFactor(timeMinutes)
  const warmth = goldenWarmth(timeMinutes)

  let top = mixHex(NIGHT_TOP, DAY_TOP, day)
  let horizon = mixHex(NIGHT_HORIZON, DAY_HORIZON, day)
  let fog = mixHex(NIGHT_FOG, DAY_FOG, day)

  // Golden-hour grade layered on top of the day/night base.
  top = mixHex(top, GOLD_TOP, warmth * 0.8)
  horizon = mixHex(horizon, GOLD_HORIZON, warmth)
  fog = mixHex(fog, GOLD_FOG, warmth * 0.65)

  const daySun = mixHex(SUN_DAY, SUN_GOLD, warmth)
  const sunMix = smoothstep(0.03, 0.4, day)
  const sunColor = mixHex(SUN_NIGHT, daySun, sunMix)

  return {
    top,
    horizon,
    fog,
    sunColor,
    // Generous night floors keep the neon colony readable after dark; the
    // directional floor is the cool moon-ish key, fill lights do the rest.
    sunIntensity: 0.42 + 2.35 * day,
    hemiIntensity: 0.55 + 0.55 * day,
    ambientIntensity: 0.5 + 0.28 * day,
  }
}

// --- Weather lighting -------------------------------------------------------

/**
 * Weather rig values. `intensity` is the systems/weather.ts report intensity
 * (roughly 0.45..1 for active weather; clear is 0). All outputs stay finite,
 * positive and inside conservative bounds so a bad report can never produce
 * inverted fog or a black scene.
 */
export function weatherLighting(kind: Weather, intensity: number): WeatherLighting {
  const i = clamp01(intensity)
  switch (kind) {
    case 'clear':
      return {
        sunMul: 1,
        ambientMul: 1,
        fogNear: 78,
        fogFar: 225,
        exposure: 1.12,
      }
    case 'neon-rain':
      return {
        sunMul: 0.62 - 0.16 * i,
        ambientMul: 1.12 + 0.1 * i,
        fogColor: 0x27305a,
        fogNear: 48 - 16 * i,
        fogFar: 150 - 45 * i,
        exposure: 1.06 + 0.02 * i,
      }
    case 'ember-dust':
      return {
        sunMul: 0.8 - 0.14 * i,
        ambientMul: 1.04 + 0.06 * i,
        fogColor: 0x8a5a38,
        fogNear: 54 - 16 * i,
        fogFar: 165 - 45 * i,
        exposure: 1.08 + 0.03 * i,
      }
    case 'aurora':
      return {
        // Aurora nights stay fairly bright; the curtains provide the spectacle.
        sunMul: 0.92 - 0.06 * i,
        ambientMul: 1.16 + 0.12 * i,
        fogNear: 62 - 10 * i,
        fogFar: 195 - 30 * i,
        exposure: 1.14 + 0.05 * i,
      }
    case 'stormglass':
      return {
        sunMul: 0.52 - 0.14 * i,
        ambientMul: 1.26 + 0.14 * i,
        fogColor: 0x1b2340,
        fogNear: 36 - 12 * i,
        fogFar: 112 - 32 * i,
        exposure: 1.16 + 0.06 * i,
      }
    default: {
      // Exhaustiveness guard for future Weather kinds.
      const _never: never = kind
      return weatherLighting('clear', i)
    }
  }
}

/**
 * Aurora curtain strength. Aurora bands exist ONLY for the two luminous night
 * weathers (aurora / stormglass); every other kind returns exactly 0.
 */
export function auroraStrength(kind: Weather, intensity: number): number {
  const i = clamp01(intensity)
  if (kind === 'aurora') return 0.55 + 0.45 * i
  if (kind === 'stormglass') return 0.3 + 0.45 * i
  return 0
}

// --- Key-light direction (canonical 2:1 iso shadow curve) -------------------

export interface ShadowScreen {
  /** Screen-x shadow offset in canonical iso units (right positive). */
  dx: number
  /** Screen-y shadow offset in canonical iso units (DOWN positive). */
  dy: number
  lowSun: number
  daylight: boolean
}

/**
 * Mirror of `sunShadowOffset()` in src/scenes/depth.ts (kept local because the
 * environment lane must not import src/scenes at runtime). Night shadows use
 * the same fixed (0.5, 0.5) fallback as the shipped game.
 */
export function shadowScreen(timeMinutes: number): ShadowScreen {
  const m = wrapMinutes(timeMinutes)
  if (m < DAWN_MINUTES || m >= DUSK_MINUTES) {
    return { dx: 0.5, dy: 0.5, lowSun: 1, daylight: false }
  }
  const p = (m - DAWN_MINUTES) / DAY_SPAN
  const angle = (p - 0.5) * 2 // -1 dawn .. +1 dusk
  const lowSun = Math.abs(angle)
  return {
    dx: angle * 4.5,
    dy: 0.5 + lowSun * 1.4,
    lowSun,
    daylight: true,
  }
}

/**
 * Convert a canonical screen shadow vector to a normalized horizontal world
 * direction. Inverse of the 2:1 projection `sx = x - z`, `sy = 0.5*(x+z)`
 * (see coords.ts projectDimetric).
 */
function shadowHorizontal(dx: number, dy: number): { x: number; z: number } {
  const x = 0.5 * dx + dy
  const z = dy - 0.5 * dx
  const len = Math.hypot(x, z) || 1
  return { x: x / len, z: z / len }
}

function lightFromShadow(sh: { x: number; z: number }, elevation: number): Vec3Like {
  const ce = Math.cos(elevation)
  return { x: -sh.x * ce, y: Math.sin(elevation), z: -sh.z * ce }
}

function normalize3(v: Vec3Like): Vec3Like {
  const len = Math.hypot(v.x, v.y, v.z) || 1
  return { x: v.x / len, y: v.y / len, z: v.z / len }
}

/**
 * Direction FROM the shadow target TOWARD the key light, normalized.
 *
 * Day azimuth follows the canonical iso shadow curve (long east/west shadows
 * at the golden hours, short SE-cast shadows at noon). Night crossfades to a
 * cool moon direction so the azimuth never snaps at the daylight boundary.
 * The y component is always > 0 (the rig clamps the sun above the horizon).
 */
export function keyLightDirection(timeMinutes: number): Vec3Like {
  const m = wrapMinutes(timeMinutes)
  const p = clamp01((m - DAWN_MINUTES) / DAY_SPAN)
  const angle = (p - 0.5) * 2
  const low = Math.abs(angle)

  const dayShadow = shadowHorizontal(angle * 4.5, 0.5 + low * 1.4)
  const nightShadow = shadowHorizontal(0.5, 0.5)

  const dayElevation = Math.max(sunElevation(m), KEY_ELEVATION_FLOOR)
  const dayDir = lightFromShadow(dayShadow, dayElevation)
  const nightDir = lightFromShadow(nightShadow, MOON_ELEVATION)

  const k = smoothstep(0.03, 0.32, dayFactor(m))
  return normalize3({
    x: nightDir.x + (dayDir.x - nightDir.x) * k,
    y: nightDir.y + (dayDir.y - nightDir.y) * k,
    z: nightDir.z + (dayDir.z - nightDir.z) * k,
  })
}

// --- Screen-space celestial path (ortho-camera friendly) --------------------

export interface CelestialScreenPath {
  /** Horizontal offset as a multiple of the ortho half-height. */
  sunH: number
  /** Vertical offset as a multiple of the ortho half-height (up positive). */
  sunV: number
  moonH: number
  moonV: number
  sunOpacity: number
  moonOpacity: number
}

/**
 * Screen arc for the sun/moon discs. The 3D camera is a 30-degree downward
 * orthographic camera: a physically-placed celestial body on the sun arc
 * projects far outside the 18.5-unit frustum, so the visible discs follow the
 * same canonical shadow curve expressed in camera-space units. The sun sits
 * opposite its cast shadow (dawn screen-right, dusk screen-left).
 */
export function celestialScreen(timeMinutes: number): CelestialScreenPath {
  const m = wrapMinutes(timeMinutes)
  const p = clamp01((m - DAWN_MINUTES) / DAY_SPAN)
  const angle = (p - 0.5) * 2
  const elevation01 = 1 - Math.abs(angle)
  const day = dayFactor(m)

  // Vertical band is the top sky strip of the 18.5-unit ortho frustum:
  // 0.56..0.76 of the half-height keeps discs clear of the top clip edge.
  const sunH = -angle * 1.12
  const sunV = 0.56 + 0.2 * clamp01(elevation01)

  const q = nightProgress(m)
  const moonH = (1 - 2 * q) * 1.0
  const moonV = 0.56 + 0.18 * Math.sin(Math.PI * q)

  return {
    sunH,
    sunV,
    moonH,
    moonV,
    sunOpacity: smoothstep(0.06, 0.4, day),
    moonOpacity: smoothstep(0.12, 0.55, 1 - day),
  }
}
