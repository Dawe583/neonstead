import { describe, expect, it } from 'vitest'
import { sunRimDirection, sunShadowOffset } from '../depth'
import { AO_COLOR } from './ao'
import {
  bakeGroundedBurst, bakeLightPool, bakeSunRim, bakeWeatherStreaks,
  effectKey, effectRecorder, effectRimSide, effectSun, EffectCache,
  EFFECT_SUN_MINUTES, MAX_BURST_FLECKS, MAX_BURST_RX, MAX_CACHE_ENTRIES,
  MAX_EFFECT_ALPHA, MAX_EFFECT_CALLS, MAX_EFFECT_GLOW_ALPHA,
  MAX_EFFECT_SHADOW_ALPHA, MAX_POOL_RX, MAX_POOL_RY, MAX_WEATHER_STREAKS,
  streakMode,
  type EffectCall,
} from './effects'
import { MAX_HALO_RX, MAX_HALO_RY } from './rim'
import { SHADOW_COLOR } from './shadow'

const assertCallsBounded = (calls: readonly EffectCall[], box?: { left: number; top: number; right: number; bottom: number }) => {
  expect(calls.length).toBeLessThanOrEqual(MAX_EFFECT_CALLS)
  for (const c of calls) {
    expect(Number.isInteger(c.x)).toBe(true)
    expect(Number.isInteger(c.y)).toBe(true)
    expect(Number.isInteger(c.w)).toBe(true)
    expect(Number.isInteger(c.h)).toBe(true)
    expect(c.w).toBeGreaterThan(0)
    expect(c.h).toBeGreaterThan(0)
    expect(c.alpha).toBeGreaterThan(0)
    expect(c.alpha).toBeLessThanOrEqual(MAX_EFFECT_ALPHA)
    expect(c.alpha).toBeLessThanOrEqual(1)
    expect(c.color).toBeGreaterThanOrEqual(0)
    expect(c.color).toBeLessThanOrEqual(0xffffff)
    if (c.color === SHADOW_COLOR || c.color === AO_COLOR) {
      expect(c.alpha).toBeLessThanOrEqual(MAX_EFFECT_SHADOW_ALPHA)
    }
    if (box) {
      expect(c.x).toBeGreaterThanOrEqual(Math.round(box.left))
      expect(c.y).toBeGreaterThanOrEqual(Math.round(box.top))
      expect(c.x + c.w).toBeLessThanOrEqual(Math.round(box.right))
      expect(c.y + c.h).toBeLessThanOrEqual(Math.round(box.bottom))
    }
  }
}

describe('shared 2.75D effect sun vector', () => {
  it('matches depth.ts:sunShadowOffset and sunRimDirection across the day', () => {
    for (const minutes of [0, 330, 480, 720, EFFECT_SUN_MINUTES, 1170, 1440, -90]) {
      const sun = sunShadowOffset(minutes)
      const rim = sunRimDirection(minutes)
      const effect = effectSun(minutes)
      expect(effect.dx).toBe(sun.dx)
      expect(effect.dy).toBe(sun.dy)
      expect(effect.scaleX).toBe(sun.scaleX)
      expect(effect.alpha).toBe(sun.alpha)
      expect(effect.edge).toBe(rim.edge)
      expect(effect.strength).toBe(rim.strength)
    }
  })

  it('maps the depth sun edge to a rim.ts side', () => {
    expect(effectRimSide(900)).toBe('left')
    expect(effectRimSide(720)).toBe('top')
    expect(effectRimSide(0)).toBe('top')
  })
})

describe('effectRecorder', () => {
  it('snaps, clips, bounds alpha and enforces a hard rect cap', () => {
    const box = { left: -10, top: -6, right: 10, bottom: 6 }
    const { calls, ink } = effectRecorder(box, 3)
    ink(0x123456, -10.4, -6.4, 100, 100, 4)
    ink(0x123456, 2.5, 2.5, 1, 1, Number.NaN)
    ink(0x123456, 2.5, 2.5, 1, 1, -.3)
    ink(0x123456, 2.5, 2.5, 1, 1, .25)
    expect(calls).toHaveLength(2)
    expect(calls[0]).toEqual({ color: 0x123456, x: -10, y: -6, w: 20, h: 12, alpha: MAX_EFFECT_ALPHA })
    expect(calls[1]).toEqual({ color: 0x123456, x: 3, y: 3, w: 1, h: 1, alpha: .25 })
    ink(0xabcdef, 99, 99, 4, 4, .5)
    ink(0xabcdef, 0, 0, 1, 1, .1)
    expect(calls).toHaveLength(3)
    assertCallsBounded(calls, box)
  })

  it('builds stable cache keys with rounded values', () => {
    expect(effectKey('pool', [1, 2.004, 'rain', true, undefined])).toBe(
      effectKey('pool', [1, 2.001, 'rain', true, null]),
    )
    expect(effectKey('pool', [1, 2])).not.toBe(effectKey('pool', [1, 3]))
  })
})

describe('baked 2.75D effect primitives', () => {
  const box = { left: -30, top: -20, right: 30, bottom: 20 }

  it('produces deterministic, integer, alpha-bounded grounded bursts', () => {
    const opts = { x: 0, y: 4, rx: 14, ry: 5, color: 0xffd898, minutes: 900, strength: 1, phase: .37 }
    const first = bakeGroundedBurst(opts)
    const second = bakeGroundedBurst({ ...opts })
    expect(first).toEqual(second)
    expect(first.length).toBeGreaterThan(0)
    expect(first.length).toBeLessThanOrEqual(MAX_EFFECT_CALLS)
    assertCallsBounded(first)
    // Over-strength input cannot produce unbounded glow.
    expect(bakeGroundedBurst({ ...opts, strength: 99 })).toEqual(first)
    // Airborne dust motes stay within the shared bounce-halo ceiling.
    const motes = first.filter(c => c.h === 1 && c.w <= 2 && c.color !== SHADOW_COLOR && c.color !== AO_COLOR)
    expect(motes.length).toBeGreaterThan(0)
    for (const c of motes) expect(c.alpha).toBeLessThanOrEqual(MAX_EFFECT_GLOW_ALPHA)
    expect(bakeGroundedBurst({ ...opts, rx: 999, ry: 999 }).length).toBeLessThanOrEqual(MAX_EFFECT_CALLS)
    expect(bakeGroundedBurst({ ...opts, strength: 0 })).toEqual([])
    expect(MAX_BURST_FLECKS).toBeLessThan(MAX_EFFECT_CALLS)
    expect(MAX_BURST_RX).toBeLessThanOrEqual(MAX_POOL_RX)
  })

  it('produces deterministic, box-clipped light pools with bounded radii and rim', () => {
    const opts = { x: 0, y: 2, rx: 40, ry: 30, color: 0x91c8ef, minutes: 900, strength: .9 }
    const a = bakeLightPool(opts)
    expect(a).toEqual(bakeLightPool({ ...opts }))
    expect(a.length).toBeGreaterThan(0)
    assertCallsBounded(a, { left: -42, top: -31, right: 42, bottom: 32 })
    expect(bakeLightPool({ ...opts, strength: 50 })).toEqual(bakeLightPool({ ...opts, strength: 1 }))
    for (const c of bakeLightPool({ ...opts, strength: 50 })) expect(c.alpha).toBeLessThanOrEqual(MAX_EFFECT_ALPHA)
    expect(MAX_POOL_RX).toBeLessThanOrEqual(MAX_HALO_RX)
    expect(MAX_POOL_RY).toBeLessThanOrEqual(MAX_HALO_RY)
  })

  it('uses the sun-facing edge for baked rim highlights', () => {
    const opts = { x: -10, y: -8, w: 20, h: 12, color: 0xfff4e0, minutes: 900, strength: 1 }
    const dawn = bakeSunRim(opts)
    expect(dawn.length).toBeGreaterThan(0)
    assertCallsBounded(dawn, { left: -10, top: -8, right: 10, bottom: 4 })
    // At 900 the lit edge is west (left); at noon it is the top edge.
    expect(dawn[0].x).toBe(-10)
    expect(dawn[0].w).toBe(1)
    const noon = bakeSunRim({ ...opts, minutes: 720 })
    expect(noon[0].y).toBe(-8)
    expect(noon[0].h).toBe(1)
  })

  it('bakes layered rain, snow and dust depth shading within bounded rect counts', () => {
    expect(streakMode('clear')).toBeUndefined()
    expect(streakMode('neon-rain')).toBe('rain')
    expect(streakMode('ember-dust')).toBe('dust')
    expect(bakeWeatherStreaks({ kind: 'clear', box })).toEqual([])

    for (const kind of ['neon-rain', 'stormglass', 'ember-dust'] as const) {
      const opts = { kind, box, minutes: 900, darkness: .7, strength: 1, phase: .5 }
      const calls = bakeWeatherStreaks(opts)
      expect(calls).toEqual(bakeWeatherStreaks({ ...opts }))
      expect(calls.length).toBeGreaterThan(0)
      expect(calls.length).toBeLessThanOrEqual(MAX_WEATHER_STREAKS * 2 + 1)
      assertCallsBounded(calls, box)
      expect(bakeWeatherStreaks({ ...opts, strength: 99 })).toEqual(calls)
    }
    const snow = bakeWeatherStreaks({ kind: 'stormglass', mode: 'snow', box, minutes: 900, darkness: .7 })
    expect(snow.length).toBeGreaterThan(0)
    assertCallsBounded(snow, box)
  })
})

describe('reduced motion and static baking', () => {
  it('freezes burst and weather cues when reduced motion is enabled', () => {
    const burst = { x: 0, y: 4, rx: 12, ry: 4, color: 0xffd898, minutes: 900, strength: .8, reducedMotion: true }
    expect(bakeGroundedBurst({ ...burst, phase: 0 })).toEqual(bakeGroundedBurst({ ...burst, phase: .9 }))
    expect(bakeGroundedBurst({ ...burst, phase: 0, reducedMotion: false })).not.toEqual(
      bakeGroundedBurst({ ...burst, phase: .9, reducedMotion: false }),
    )

    const weather = { kind: 'neon-rain' as const, box: { left: -20, top: -20, right: 20, bottom: 20 }, minutes: 900, darkness: .6, reducedMotion: true }
    expect(bakeWeatherStreaks({ ...weather, phase: .1 })).toEqual(bakeWeatherStreaks({ ...weather, phase: .9 }))
    expect(bakeWeatherStreaks({ ...weather, phase: .1, reducedMotion: false })).not.toEqual(
      bakeWeatherStreaks({ ...weather, phase: .9, reducedMotion: false }),
    )
  })

  it('caches baked rects by key with bounded FIFO eviction and replays them verbatim', () => {
    const cache = new EffectCache(2)
    let bakes = 0
    const bake = () => { bakes++; return [{ color: 0x112233, x: 1, y: 2, w: 3, h: 1, alpha: .5 }] }
    const first = cache.get('a', bake)
    expect(cache.get('a', bake)).toBe(first)
    expect(bakes).toBe(1)
    cache.get('b', bake)
    cache.get('c', bake)
    expect(cache.size).toBe(2)
    cache.get('a', bake)
    expect(bakes).toBe(4)
    expect(MAX_CACHE_ENTRIES).toBeGreaterThanOrEqual(2)

    const seen: EffectCall[] = []
    cache.replay((color, x, y, w, h, alpha = 1) => seen.push({ color, x, y, w, h, alpha }), first)
    expect(seen).toEqual([...first])
    cache.clear()
    expect(cache.size).toBe(0)

    const pool = { x: 0, y: 0, rx: 12, ry: 4, color: 0x91c8ef, minutes: 900, strength: .7 }
    expect(cache.lightPool(pool)).toBe(cache.lightPool({ ...pool }))
    expect(cache.sunRim({ x: 0, y: 0, w: 10, h: 8, color: 0xfff4e0, minutes: 900 }))
      .toBe(cache.sunRim({ x: 0, y: 0, w: 10, h: 8, color: 0xfff4e0, minutes: 900 }))
  })
})
