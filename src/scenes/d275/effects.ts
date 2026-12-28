import type { Weather } from '../../systems/weather'
import { sunRimDirection, sunShadowOffset } from '../depth'
import { bayer, hash, mix, shade } from '../pixels'
import type { Ink } from '../pixels'
import { AO_COLOR, contactAO } from './ao'
import type { RimSide } from './rim'
import { bounceHalo, MAX_BOUNCE_ALPHA, MAX_HALO_RX, MAX_HALO_RY, MAX_RIM_ALPHA, MAX_SPILL_ALPHA, rimEdge } from './rim'
import { castShadow, MAX_SHADOW_ALPHA, SHADOW_COLOR } from './shadow'
import { sunState } from './sun'
import { weatherDepthProfile } from './weatherDepth'

/** Canonical bake-time sun (matches expeditionArt / landmarkBases). */
export const EFFECT_SUN_MINUTES = 900

/** Shared alpha caps from the 2.75D kit; no effect may exceed these bounds. */
export const MAX_EFFECT_ALPHA = MAX_RIM_ALPHA
export const MAX_EFFECT_GLOW_ALPHA = MAX_BOUNCE_ALPHA
export const MAX_EFFECT_SPILL_ALPHA = MAX_SPILL_ALPHA
export const MAX_EFFECT_SHADOW_ALPHA = MAX_SHADOW_ALPHA
export const MAX_EFFECT_CALLS = 160
export const MAX_CACHE_ENTRIES = 64
export const MAX_POOL_RX = MAX_HALO_RX
export const MAX_POOL_RY = MAX_HALO_RY
export const MAX_BURST_FLECKS = 18
export const MAX_WEATHER_STREAKS = 48
export const MAX_BURST_RX = 24
export const MAX_BURST_RY = 8
export const MAX_STREAK_LENGTH = 6

export type EffectCall = { color: number; x: number; y: number; w: number; h: number; alpha: number }
export type EffectBox = { left: number; top: number; right: number; bottom: number }
export type StreakMode = 'rain' | 'snow' | 'dust'

export type EffectSunVector = {
  minutes: number
  /** Shadow offset from depth.ts:sunShadowOffset; the sun lies in the opposite direction. */
  dx: number
  dy: number
  scaleX: number
  alpha: number
  edge: 'top' | 'left' | 'right' | 'bottom'
  strength: number
  elevation: number
  ambientTint: number
}

const finite = (v: number | undefined): v is number => typeof v === 'number' && Number.isFinite(v)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const quant = (v: number, places = 3) => {
  const k = 10 ** places
  return Math.round(v * k) / k
}
const sanitizeColor = (color: number | undefined) => finite(color) ? Math.trunc(color!) & 0xffffff : 0xfff4e0

/** Single sun vector shared with depth.ts, sun.ts, rim.ts and shadow.ts. */
export function effectSun(minutes = EFFECT_SUN_MINUTES): EffectSunVector {
  const m = finite(minutes) ? ((minutes! % 1440) + 1440) % 1440 : EFFECT_SUN_MINUTES
  const s = sunShadowOffset(m)
  const rim = sunRimDirection(m)
  const state = sunState(m)
  return {
    minutes: m,
    dx: s.dx,
    dy: s.dy,
    scaleX: s.scaleX,
    alpha: s.alpha,
    edge: rim.edge,
    strength: rim.strength,
    elevation: state.elevation,
    ambientTint: state.ambientTint,
  }
}

/** Maps the depth.ts sun-facing edge onto a rim.ts edge. */
export function effectRimSide(minutes = EFFECT_SUN_MINUTES): RimSide {
  const edge = effectSun(minutes).edge
  return edge === 'left' || edge === 'right' ? edge : 'top'
}

/** Deterministic cache key from rounded option values. */
export function effectKey(prefix: string, parts: readonly (number | string | boolean | undefined | null)[]) {
  return prefix + ':' + parts.map(part => {
    if (typeof part === 'number') return finite(part) ? String(quant(part, 2)) : 'n'
    if (typeof part === 'boolean') return part ? '1' : '0'
    if (part === undefined || part === null) return '-'
    return String(part)
  }).join('|')
}

/**
 * Snaps, clips and bounds every rect into a recorded static bake.
 * Calling the returned Ink never emits subpixel, out-of-box or over-alpha rects,
 * and never emits more than `cap` rects.
 */
export function effectRecorder(box: EffectBox, cap = MAX_EFFECT_CALLS) {
  const calls: EffectCall[] = []
  const limit = Math.max(0, Math.floor(finite(cap) ? cap : MAX_EFFECT_CALLS))
  const ink: Ink = (color, x, y, w, h, alpha = 1) => {
    if (calls.length >= limit) return
    if (!finite(x) || !finite(y) || !finite(w) || !finite(h) || w <= 0 || h <= 0) return
    const a = finite(alpha) ? clamp(alpha!, 0, MAX_EFFECT_ALPHA) : 0
    if (a <= 0) return
    const x0 = Math.max(Math.round(x!), Math.round(box.left))
    const y0 = Math.max(Math.round(y!), Math.round(box.top))
    const x1 = Math.min(Math.round(x! + w!), Math.round(box.right))
    const y1 = Math.min(Math.round(y! + h!), Math.round(box.bottom))
    if (x1 <= x0 || y1 <= y0) return
    calls.push({ color: sanitizeColor(color), x: x0, y: y0, w: x1 - x0, h: y1 - y0, alpha: quant(a, 4) })
  }
  return { calls, ink }
}

/** Bounded burst envelope; reduced motion freezes it at a calm static pose. */
export function burstEnvelope(phase = 0, reducedMotion = false) {
  if (reducedMotion) return .65
  const p = clamp(finite(phase) ? phase! : 0, 0, 1)
  return quant(Math.sin(p * Math.PI) * .85, 3)
}

export type GroundedBurstOptions = {
  x: number
  y: number
  rx?: number
  ry?: number
  color?: number
  minutes?: number
  strength?: number
  /** 0..1 burst progression, quantized to 4 static steps when animated. */
  phase?: number
  reducedMotion?: boolean
  seed?: number
  box?: EffectBox
}

/**
 * Static, sun-coherent grounded dust / landing burst.
 * Composes contact AO, a sun-offset contact shadow, and deterministic flecks
 * drifting opposite the cast-shadow vector. Reduced motion uses phase 0.
 */
export function bakeGroundedBurst(opts: GroundedBurstOptions): EffectCall[] {
  if (!finite(opts.x) || !finite(opts.y)) return []
  const x = opts.x!
  const y = opts.y!
  const rx = clamp(finite(opts.rx) ? Math.round(opts.rx!) : 10, 2, MAX_BURST_RX)
  const ry = clamp(finite(opts.ry) ? Math.round(opts.ry!) : 4, 1, MAX_BURST_RY)
  const strength = clamp(finite(opts.strength) ? opts.strength! : 1, 0, 1)
  if (strength <= 0) return []
  const sun = effectSun(opts.minutes)
  const color = sanitizeColor(opts.color)
  const seed = finite(opts.seed) ? Math.trunc(opts.seed!) : 0
  const reduced = opts.reducedMotion === true
  const phase = reduced ? 0 : Math.floor(clamp(finite(opts.phase) ? opts.phase! : 0, 0, .999) * 4)
  const envelope = reduced ? burstEnvelope(0, true) : burstEnvelope(phase / 4)
  const box: EffectBox = opts.box ?? {
    left: x - rx - 6, top: y - ry - 8, right: x + rx + 6, bottom: y + ry + 6,
  }
  const { calls, ink } = effectRecorder(box)

  contactAO(ink, x + sun.dx * .2, y + sun.dy * .2, rx, ry, AO_COLOR,
    clamp(strength * .28, 0, MAX_EFFECT_SHADOW_ALPHA))
  castShadow(ink, x, y, rx * .82, ry, sun.minutes, 0,
    { alpha: clamp(strength * .5, 0, 1) })

  // Opposite the shadow direction: airborne dust lifts toward the sun.
  const liftX = -sun.dx / 4.5
  const liftY = -sun.dy / 3
  const moteColor = shade(mix(color, sun.ambientTint, .18), .18 + .18 * sun.strength)
  for (let i = 0; i < MAX_BURST_FLECKS; i++) {
    const angle = hash(i, phase, 401 + seed) * Math.PI * 2
    const spread = .3 + hash(i, phase, 402 + seed) * .95
    const mx = x + Math.cos(angle) * rx * spread + liftX * (1 + phase * .5)
    const my = y - ry * .5 + Math.sin(angle) * ry * spread + liftY * (1 + phase * .5)
    const alpha = clamp(strength * envelope * (.1 + .14 * (1 - i / MAX_BURST_FLECKS)), 0, MAX_EFFECT_GLOW_ALPHA)
    ink(moteColor, mx, my, i % 4 === 0 ? 2 : 1, 1, alpha)
  }
  // Sun-facing lip on the leading edge of the dust ring.
  rimEdge(ink, x - rx * .6, y - ry, Math.max(2, rx * 1.2), 1,
    shade(color, .3), clamp(strength * .4 * envelope, 0, 1), 'top')
  return calls
}

export type StreakOptions = {
  kind: Weather
  box: EffectBox
  mode?: StreakMode
  minutes?: number
  darkness?: number
  strength?: number
  /** 0..1 precipitation progression, quantized to 8 static steps when animated. */
  phase?: number
  reducedMotion?: boolean
  seed?: number
}

/** Resolves the streak mode from a Weather kind (rain/snow/dust shading). */
export function streakMode(kind: Weather, explicit?: StreakMode): StreakMode | undefined {
  if (explicit) return explicit
  if (kind === 'neon-rain' || kind === 'stormglass') return 'rain'
  if (kind === 'ember-dust') return 'dust'
  return undefined
}

/**
 * Layered near/far precipitation depth shading. Far streaks are short and dim,
 * near streaks carry a 1px grounded dark tail and a sun-tinted rim highlight.
 * Bounded by MAX_WEATHER_STREAKS rects plus near tails; reduced motion is static.
 */
export function bakeWeatherStreaks(opts: StreakOptions): EffectCall[] {
  const mode = streakMode(opts.kind, opts.mode)
  if (!mode || !opts.box) return []
  const box = opts.box
  const width = Math.round(box.right - box.left)
  const height = Math.round(box.bottom - box.top)
  if (width < 4 || height < 4) return []
  const strength = clamp(finite(opts.strength) ? opts.strength! : 1, 0, 1)
  if (strength <= 0) return []
  const darkness = clamp(finite(opts.darkness) ? opts.darkness! : .5, 0, 1)
  const sun = effectSun(opts.minutes)
  const profile = weatherDepthProfile(opts.kind)
  const seed = finite(opts.seed) ? Math.trunc(opts.seed!) : 0
  const reduced = opts.reducedMotion === true
  const phase = reduced ? 0 : Math.floor(clamp(finite(opts.phase) ? opts.phase! : 0, 0, .999) * 8)
  const count = Math.min(MAX_WEATHER_STREAKS, Math.round(MAX_WEATHER_STREAKS * strength))
  const { calls, ink } = effectRecorder(box)
  const drift = clamp(-sun.dx / 4.5, -1, 1)
  const nearColor = shade(mix(profile.rimColor, sun.ambientTint, .12), .12 + .16 * sun.strength)
  const farColor = profile.bounceColor
  const nearAlpha = clamp(profile.sheenAlpha * (1 + .5 * darkness) * (.75 + .25 * sun.strength), 0, MAX_EFFECT_SPILL_ALPHA)
  const spanX = Math.max(1, width - 4)
  const spanY = Math.max(1, height - 8)

  for (let i = 0; i < count; i++) {
    const near = (i & 1) === 1
    const u = hash(i, phase, 501 + seed)
    const v = hash(i, phase, 502 + seed)
    const shift = reduced ? 0 : (phase / 8) * (mode === 'rain' ? 6 : 2)
    const px = box.left + 2 + Math.floor(((u * spanX + shift * drift * 3 + spanX * 4) % spanX))
    const py = box.top + 2 + Math.floor(((v * spanY + shift + spanY * 4) % spanY))
    if (mode === 'dust') {
      ink(near ? nearColor : farColor, px, py, near ? 2 : 1, 1,
        clamp((near ? .18 : .1) * strength * (1 - darkness * .35), 0, MAX_EFFECT_GLOW_ALPHA))
      continue
    }
    const len = mode === 'snow'
      ? (near ? 2 : 1)
      : clamp(Math.round((near ? 5 : 2) * (1 + .25 * sun.strength)), 1, MAX_STREAK_LENGTH)
    const alpha = clamp(near ? nearAlpha : nearAlpha * .45, 0, MAX_EFFECT_SPILL_ALPHA)
    if (alpha <= 0) continue
    ink(near ? nearColor : farColor, px, py, 1, len, alpha)
    if (near) {
      // Grounded shadow tail gives the near layer depth without a full blur pass.
      ink(SHADOW_COLOR, px + Math.sign(drift), py + len, 1, 1,
        clamp(alpha * .4, 0, MAX_EFFECT_SHADOW_ALPHA))
    }
  }
  return calls
}

export type LightPoolOptions = {
  x: number
  y: number
  rx?: number
  ry?: number
  color: number
  minutes?: number
  strength?: number
  box?: EffectBox
}

/**
 * Bounded ground light pool: sun-biased contact AO, nested emissive bounce
 * bands and a directional sun-facing rim lip. All alpha is bounded by the
 * shared MAX_BOUNCE_ALPHA / MAX_RIM_ALPHA / MAX_SHADOW_ALPHA caps.
 */
export function bakeLightPool(opts: LightPoolOptions): EffectCall[] {
  if (!finite(opts.x) || !finite(opts.y)) return []
  const x = opts.x!
  const y = opts.y!
  const rx = clamp(finite(opts.rx) ? Math.round(opts.rx!) : 12, 2, MAX_POOL_RX)
  const ry = clamp(finite(opts.ry) ? Math.round(opts.ry!) : 4, 1, MAX_POOL_RY)
  const strength = clamp(finite(opts.strength) ? opts.strength! : 1, 0, 1)
  if (strength <= 0) return []
  const sun = effectSun(opts.minutes)
  const color = sanitizeColor(opts.color)
  const box: EffectBox = opts.box ?? {
    left: x - rx - 2, top: y - ry - 3, right: x + rx + 2, bottom: y + ry + 2,
  }
  const { calls, ink } = effectRecorder(box)

  contactAO(ink, x + sun.dx * .25, y + sun.dy * .25, rx, ry, AO_COLOR,
    clamp(strength * .24, 0, MAX_EFFECT_SHADOW_ALPHA))
  bounceHalo(ink, x, y, rx, ry, color, strength)
  rimEdge(ink, x - rx * .7, y - ry * .6, Math.max(2, rx * 1.4), 1,
    shade(color, .32), clamp(strength * .55 * (.4 + .6 * sun.strength), 0, 1),
    effectRimSide(sun.minutes) === 'right' ? 'right' : 'top')
  return calls
}

export type RimEffectOptions = {
  x: number
  y: number
  w: number
  h: number
  color: number
  minutes?: number
  strength?: number
  side?: RimSide
  box?: EffectBox
}

/** Baked directional rim highlight using the shared sun-facing edge. */
export function bakeSunRim(opts: RimEffectOptions): EffectCall[] {
  if (!finite(opts.x) || !finite(opts.y) || !finite(opts.w) || !finite(opts.h)) return []
  const x = opts.x!
  const y = opts.y!
  const w = opts.w!
  const h = opts.h!
  const sun = effectSun(opts.minutes)
  const strength = clamp(finite(opts.strength) ? opts.strength! : 1, 0, 1)
  if (strength <= 0 || w <= 0 || h <= 0) return []
  const box: EffectBox = opts.box ?? { left: x, top: y, right: x + w, bottom: y + h }
  const { calls, ink } = effectRecorder(box)
  rimEdge(ink, x, y, w, h, sanitizeColor(opts.color),
    clamp(strength * (opts.side ? 1 : .35 + .65 * sun.strength), 0, 1),
    opts.side ?? effectRimSide(sun.minutes))
  return calls
}

/**
 * Bounded static-bake cache. Identical quantized options return the exact same
 * rect list without recomputing; FIFO eviction keeps the cache bounded.
 */
export class EffectCache {
  private readonly entries = new Map<string, readonly EffectCall[]>()

  constructor(private readonly maxEntries = MAX_CACHE_ENTRIES) {}

  get size() {
    return this.entries.size
  }

  get(key: string, bake: () => readonly EffectCall[]): readonly EffectCall[] {
    const hit = this.entries.get(key)
    if (hit) return hit
    const calls = bake()
    const limit = Math.max(1, Math.floor(finite(this.maxEntries) ? this.maxEntries : MAX_CACHE_ENTRIES))
    if (this.entries.size >= limit) {
      const oldest = this.entries.keys().next().value
      if (oldest !== undefined) this.entries.delete(oldest)
    }
    this.entries.set(key, calls)
    return calls
  }

  clear() {
    this.entries.clear()
  }

  replay(r: Ink, calls: readonly EffectCall[]) {
    for (let i = 0; i < calls.length; i++) {
      const c = calls[i]
      r(c.color, c.x, c.y, c.w, c.h, c.alpha)
    }
  }

  groundedBurst(opts: GroundedBurstOptions): readonly EffectCall[] {
    const phase = opts.reducedMotion ? 0 : Math.floor(clamp(finite(opts.phase) ? opts.phase! : 0, 0, .999) * 4)
    const key = effectKey('burst', [
      opts.x, opts.y, opts.rx, opts.ry, opts.color, opts.minutes, opts.strength,
      phase, opts.reducedMotion, opts.seed,
      opts.box?.left, opts.box?.top, opts.box?.right, opts.box?.bottom,
    ])
    return this.get(key, () => bakeGroundedBurst(opts))
  }

  weatherStreaks(opts: StreakOptions): readonly EffectCall[] {
    const phase = opts.reducedMotion ? 0 : Math.floor(clamp(finite(opts.phase) ? opts.phase! : 0, 0, .999) * 8)
    const key = effectKey('weather', [
      opts.kind, opts.mode, opts.minutes, opts.darkness, opts.strength, phase,
      opts.reducedMotion, opts.seed,
      opts.box.left, opts.box.top, opts.box.right, opts.box.bottom,
    ])
    return this.get(key, () => bakeWeatherStreaks(opts))
  }

  lightPool(opts: LightPoolOptions): readonly EffectCall[] {
    const key = effectKey('pool', [
      opts.x, opts.y, opts.rx, opts.ry, opts.color, opts.minutes, opts.strength,
      opts.box?.left, opts.box?.top, opts.box?.right, opts.box?.bottom,
    ])
    return this.get(key, () => bakeLightPool(opts))
  }

  sunRim(opts: RimEffectOptions): readonly EffectCall[] {
    const key = effectKey('rim', [
      opts.x, opts.y, opts.w, opts.h, opts.color, opts.minutes, opts.strength,
      opts.side, opts.box?.left, opts.box?.top, opts.box?.right, opts.box?.bottom,
    ])
    return this.get(key, () => bakeSunRim(opts))
  }
}
