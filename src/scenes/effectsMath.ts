import type Phaser from 'phaser'
import { FIRST_WATER_TILE_X, HEIGHT, WIDTH, terrain } from '../data/world'
import type { Weather } from '../systems/weather'
import { TILE } from '../systems/state'
import { sunRimDirection, sunShadowOffset } from './depth'
import { MAX_BOUNCE_ALPHA, MAX_SPILL_ALPHA } from './d275/rim'
import { sunState } from './d275/sun'
import { weatherDepthProfile } from './d275/weatherDepth'
import { clampAlpha, hash, mix, shade } from './pixels'

/** Canonical bake-time sun, shared with lighting.ts and d275/effects.ts. */
export const EFFECT_SUN_MINUTES = 900
/** Bounded alpha ceilings for sparkle and precipitation depth cues. */
export const MAX_SPARKLE_ALPHA = .75
export const MAX_SPARKLE_GLOW_ALPHA = MAX_BOUNCE_ALPHA
export const MAX_WEATHER_DEPTH_ALPHA = MAX_SPILL_ALPHA

export function waterSparkleSlots(tx: number, ty: number) {
  return hash(tx, ty, 19) < .35 ? 1 : 0
}

// Cache static water slots in one scene-local, row-major window.
// Phaser mutates worldView in place, so key it by all four inclusive tile edges.
// Reuse the high-water pool: only the returned prefix belongs to this view.
export class WaterSparkleWindow {
  readonly points: { tx: number; ty: number; slot: number; offset: number }[] = []
  private x0 = -1
  private y0 = -1
  private x1 = -1
  private y1 = -1
  private count = 0

  update(view: Pick<Phaser.Geom.Rectangle, 'left' | 'top' | 'right' | 'bottom'>) {
    const x1 = Math.min(WIDTH - 1, Math.ceil(view.right / TILE))
    if (x1 < FIRST_WATER_TILE_X) return 0
    const x0 = Math.max(FIRST_WATER_TILE_X, Math.floor(view.left / TILE))
    const y0 = Math.max(0, Math.floor(view.top / TILE))
    const y1 = Math.min(HEIGHT - 1, Math.ceil(view.bottom / TILE))
    if (x0 === this.x0 && y0 === this.y0 && x1 === this.x1 && y1 === this.y1) return this.count
    this.x0 = x0
    this.y0 = y0
    this.x1 = x1
    this.y1 = y1
    this.count = 0
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (terrain(tx, ty) !== 'water') continue
      const slots = waterSparkleSlots(tx, ty)
      for (let k = 0; k < slots; k++) {
        const point = this.points[this.count] ??= { tx, ty, slot: k, offset: 0 }
        point.tx = tx
        point.ty = ty
        point.slot = k
        point.offset = hash(tx, ty, 20 + k) * 7
        this.count++
      }
    }
    return this.count
  }
}

export function cloudVisible(darkness: number) {
  return .45 * (1 - darkness) > .015
}

/** Sun vector and rim cues shared with the 2.75D shadow/rim primitives. */
export function sparkleSun(minutes = EFFECT_SUN_MINUTES) {
  const m = Number.isFinite(minutes) ? ((minutes % 1440) + 1440) % 1440 : EFFECT_SUN_MINUTES
  const sun = sunShadowOffset(m)
  const rim = sunRimDirection(m)
  const ambientTint = sunState(m).ambientTint
  return {
    dx: sun.dx,
    dy: sun.dy,
    edge: rim.edge,
    strength: rim.strength,
    ambientTint,
    rimColor: shade(mix(0xe8fff8, ambientTint, .18), .1 + .15 * rim.strength),
  }
}

/** Static sparkle envelope; reduced motion freezes at a calm visible phase. */
export function sparkleEnvelope(phase = 0, reducedMotion = false) {
  if (reducedMotion) return 1
  const p = Number.isFinite(phase) ? Math.max(0, Math.min(1, phase)) : 0
  return p > .18 ? 0 : Math.sin(p / .18 * Math.PI)
}

/** Bounded water sparkle alpha, modulated by the shared sun rim strength. */
export function sparkleAlpha(phase = 0, minutes = EFFECT_SUN_MINUTES, reducedMotion = false) {
  const sun = sparkleSun(minutes)
  return clampAlpha(MAX_SPARKLE_ALPHA * sparkleEnvelope(phase, reducedMotion) * (.78 + .22 * sun.strength))
}

/** Bounded emissive bounce glow for night water sparkles. */
export function sparkleGlowAlpha(phase = 0, darkness = 0, reducedMotion = false) {
  const d = Number.isFinite(darkness) ? Math.max(0, Math.min(1, darkness)) : 0
  return clampAlpha(MAX_SPARKLE_GLOW_ALPHA * d * sparkleEnvelope(phase, reducedMotion))
}

export type WeatherDepthLayer = {
  color: number
  alpha: number
  /** Vertical streak length in whole pixels. */
  length: number
  /** Horizontal drift sign taken from the canonical sun vector. */
  driftX: number
  /** Static phase offset (0 when reduced motion is active). */
  offset: number
  static: boolean
}

/**
 * Two bounded near/far depth layers for rain and snow shading.
 * Colors come from the weather depth profile, drift follows the sun vector,
 * and reduced motion freezes the phase offset at 0.
 */
export function weatherDepthLayers(kind: Weather, minutes = EFFECT_SUN_MINUTES, darkness = .5, reducedMotion = false): WeatherDepthLayer[] {
  const profile = weatherDepthProfile(kind)
  const sun = sparkleSun(minutes)
  const d = Number.isFinite(darkness) ? Math.max(0, Math.min(1, darkness)) : 0
  const nearAlpha = clampAlpha(profile.sheenAlpha * (1 + .5 * d) * (.75 + .25 * sun.strength))
  if (nearAlpha <= .01) return []
  const driftX = sun.dx > .5 ? -1 : sun.dx < -.5 ? 1 : 0
  return [
    {
      color: profile.bounceColor,
      alpha: Math.min(MAX_WEATHER_DEPTH_ALPHA, clampAlpha(nearAlpha * .45)),
      length: 2,
      driftX,
      offset: reducedMotion ? 0 : 2,
      static: reducedMotion,
    },
    {
      color: shade(mix(profile.rimColor, sun.ambientTint, .12), .16 + .16 * sun.strength),
      alpha: Math.min(MAX_WEATHER_DEPTH_ALPHA, clampAlpha(nearAlpha)),
      length: 5,
      driftX,
      offset: reducedMotion ? 0 : 5,
      static: reducedMotion,
    },
  ]
}
