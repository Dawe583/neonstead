import type { Weather } from '../../systems/weather'

/** Structural match for `Ink` from `../pixels`, kept local so this module stays Phaser-free. */
export type DepthInk = (color: number, x: number, y: number, w: number, h: number, alpha?: number) => void

export type WeatherDepthProfile = {
  rimColor: number
  aoStrength: number
  sheenAlpha: number
  shadowAlpha: number
  bounceColor: number
  contactBoost: number
}

const SHADOW_INK = 0x140e1e

// Rim and bounce colors reuse the neon-rain, ember-dust, aurora, stormglass and
// daylight palette already present in ColonyScene/ground, so the depth pass
// never introduces an off-palette hue.
const PROFILES: Record<Weather, WeatherDepthProfile> = {
  clear: {
    rimColor: 0xfff4e0,
    aoStrength: .22,
    sheenAlpha: 0,
    shadowAlpha: .28,
    bounceColor: 0x8d6767,
    contactBoost: 1,
  },
  'neon-rain': {
    rimColor: 0x9fdcff,
    aoStrength: .34,
    sheenAlpha: .28,
    shadowAlpha: .38,
    bounceColor: 0x2f6e89,
    contactBoost: 1.22,
  },
  'ember-dust': {
    rimColor: 0xff9a58,
    aoStrength: .3,
    sheenAlpha: 0,
    shadowAlpha: .26,
    bounceColor: 0xd98a4f,
    contactBoost: 1.12,
  },
  aurora: {
    rimColor: 0x64ffc8,
    aoStrength: .25,
    sheenAlpha: .06,
    shadowAlpha: .32,
    bounceColor: 0x9d8cff,
    contactBoost: 1.05,
  },
  stormglass: {
    rimColor: 0x9ae8b8,
    aoStrength: .4,
    sheenAlpha: .22,
    shadowAlpha: .46,
    bounceColor: 0x6fd7ff,
    contactBoost: 1.3,
  },
}

const clamp = (value: number, low: number, high: number) =>
  Number.isFinite(value) ? Math.max(low, Math.min(high, value)) : low

function mixColor(a: number, b: number, t: number) {
  const k = clamp(t, 0, 1)
  const channel = (shift: number) =>
    Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * k)
  return (channel(16) << 16) | (channel(8) << 8) | channel(0)
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Darkness curve matching `ambient()` in `../lighting`, with a fixed 05:30..19:30 day. */
function nightDarkness(minutes: number) {
  const hours = minutes / 60
  return hours < 12 ? 1 - smoothstep(4.6, 7.6, hours) : smoothstep(16.8, 20.6, hours)
}

export function weatherDepthProfile(weather: Weather): WeatherDepthProfile {
  return { ...PROFILES[weather] }
}

/**
 * Paints a bounded horizontal specular band for wet roads and sand.
 * Only weathers with a non-zero `sheenAlpha` (neon rain, stormglass) draw anything.
 */
export function wetSheen(
  r: DepthInk,
  x: number,
  y: number,
  w: number,
  h: number,
  profile: WeatherDepthProfile,
  strength: number,
) {
  const alpha = clamp(profile.sheenAlpha * clamp(strength, 0, 1), 0, .4)
  if (alpha <= .01 || w < 4 || h < 3) return
  const x0 = Math.round(x)
  const y0 = Math.round(y)
  const width = Math.floor(w)
  const height = Math.floor(h)
  if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(width) || !Number.isFinite(height)) return

  const bandWidth = Math.max(1, Math.min(width - 2, Math.floor(width * .55)))
  const bandX = x0 + Math.min(width - bandWidth, Math.max(0, Math.floor(width * .18)))
  const primaryY = y0 + Math.min(height - 1, Math.max(0, Math.floor(height * .25)))
  r(profile.rimColor, bandX, primaryY, bandWidth, 1, alpha)

  if (height >= 5 && alpha * .45 > .01) {
    const glintWidth = Math.max(1, Math.min(width - 2, Math.floor(bandWidth * .45)))
    const glintX = bandX + Math.min(width - glintWidth, Math.floor(bandWidth * .2))
    const glintY = y0 + Math.min(height - 1, Math.floor(height * .65))
    r(profile.rimColor, glintX, glintY, glintWidth, 1, alpha * .45)
  }
}

/**
 * Grounded ember-dust accumulation cue: a dark contact seam plus warm flecks
 * along the base line `y`. All rects stay within [x, x+w] x [y-1, y+1].
 */
export function dustDriftAO(
  r: DepthInk,
  x: number,
  y: number,
  w: number,
  profile: WeatherDepthProfile,
) {
  const width = Math.floor(w)
  if (!Number.isFinite(width) || width < 2) return
  const x0 = Math.round(x)
  const y0 = Math.round(y)
  if (!Number.isFinite(x0) || !Number.isFinite(y0)) return

  const aoAlpha = clamp(profile.aoStrength * .55, 0, .45)
  const dustAlpha = clamp(profile.contactBoost * .12, 0, .22)
  if (aoAlpha <= .01 && dustAlpha <= .01) return

  r(SHADOW_INK, x0, y0 - 1, width, 1, aoAlpha)
  r(SHADOW_INK, x0, y0, width, 1, aoAlpha * .6)

  if (dustAlpha <= .01 || width < 4) return
  const flecks = Math.min(4, Math.floor(width / 4))
  for (let i = 0; i < flecks; i++) {
    const fx = x0 + ((i * 7 + Math.abs(x0) * 3 + Math.abs(y0)) % (width - 1))
    r(profile.bounceColor, fx, y0, 1, 1, dustAlpha)
  }
}

/** Composite 24-bit depth tint from time of day and weather-reactive profile. */
export function tintDepthColor(color: number, weather: Weather, minutes: number) {
  const profile = weatherDepthProfile(weather)
  const base = color & 0xffffff
  const m = Number.isFinite(minutes) ? ((minutes % 1440) + 1440) % 1440 : 0
  const darkness = nightDarkness(m)

  // Keep the combined shift under ~30% so existing zone palettes stay readable.
  let tinted = mixColor(base, SHADOW_INK, profile.shadowAlpha * (.2 + .45 * darkness))
  tinted = mixColor(tinted, profile.bounceColor, profile.aoStrength * .18)
  tinted = mixColor(tinted, profile.rimColor, profile.sheenAlpha * (.3 + .5 * darkness))
  return tinted & 0xffffff
}
