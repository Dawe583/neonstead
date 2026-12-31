import { describe, expect, it } from 'vitest'
import {
  BURST_COLORS,
  PARTICLE_CAPS,
  ParticlePool,
  createAmbientMotes,
  createDriftMotes,
  createRainDrops,
  daylightFactor,
  defaultIntensityFor,
  isWeatherKind,
  jitterColor,
  moteAlpha,
  mulberry32,
  rainVelocity,
  resetAmbientMote,
  resetDriftMote,
  resetRainDrop,
  spawnBurst,
  spawnLandingDust,
  stepAmbientMote,
  stepDriftMote,
  stepRainDrop,
  weatherCounts,
  weatherMode,
  wrapRange,
  burstColor,
  type Weather,
} from './particleMath'

const ALL_WEATHER: Weather[] = ['clear', 'neon-rain', 'ember-dust', 'aurora', 'stormglass']
const ALL_QUALITIES = [undefined, 'high', 'balanced', 'low'] as const

describe('ParticlePool cap + recycling', () => {
  it('never grows beyond its fixed cap after many spawns', () => {
    const pool = new ParticlePool(32)
    for (let i = 0; i < 1000; i++) {
      pool.spawn({ x: i, y: 0, z: 0, life: 1, size: 0.2, color: 0xffffff })
    }
    expect(pool.particles).toHaveLength(32)
    expect(pool.aliveCount).toBe(32)
    expect(pool.aliveCount).toBeLessThanOrEqual(PARTICLE_CAPS.spark)
    for (const p of pool.particles) {
      expect(Number.isFinite(p.x)).toBe(true)
      expect(p.alive).toBe(true)
    }
  })

  it('reuses a dead slot before allocating nothing new', () => {
    const pool = new ParticlePool(1)
    const first = pool.spawn({ x: 1, y: 0, z: 0, life: 0.01, size: 0.2, color: 0x111111 })
    expect(pool.particles).toHaveLength(1)
    pool.update(0.05)
    expect(first.alive).toBe(false)
    const reused = pool.spawn({ x: 9, y: 0, z: 0, life: 1, size: 0.2, color: 0x333333 })
    expect(reused).toBe(first)
    expect(reused.x).toBe(9)
    expect(pool.particles).toHaveLength(1)
  })

  it('fills dead slots in cursor order without growing', () => {
    const pool = new ParticlePool(4)
    const first = pool.spawn({ x: 1, y: 0, z: 0, life: 0.01, size: 0.2, color: 0x111111 })
    pool.spawn({ x: 2, y: 0, z: 0, life: 1, size: 0.2, color: 0x222222 })
    pool.update(0.05)
    expect(first.alive).toBe(false)
    // Fill the two untouched slots, then the cursor wraps to the dead slot 0.
    pool.spawn({ x: 3, y: 0, z: 0, life: 1, size: 0.2, color: 0x333333 })
    pool.spawn({ x: 4, y: 0, z: 0, life: 1, size: 0.2, color: 0x444444 })
    const wrapped = pool.spawn({ x: 5, y: 0, z: 0, life: 1, size: 0.2, color: 0x555555 })
    expect(wrapped).toBe(first)
    expect(pool.particles).toHaveLength(4)
    expect(pool.aliveCount).toBe(4)
  })

  it('ring-recycles the oldest slot when every particle is alive', () => {
    const pool = new ParticlePool(3)
    pool.spawn({ x: 0, y: 0, z: 0, life: 10, size: 0.2, color: 0xaaaaaa })
    pool.spawn({ x: 1, y: 0, z: 0, life: 10, size: 0.2, color: 0xbbbbbb })
    pool.spawn({ x: 2, y: 0, z: 0, life: 10, size: 0.2, color: 0xcccccc })
    expect(pool.aliveCount).toBe(3)
    pool.spawn({ x: 3, y: 0, z: 0, life: 10, size: 0.2, color: 0xdddddd })
    expect(pool.particles).toHaveLength(3)
    expect(pool.aliveCount).toBe(3)
    // Cursor started at slot 0, so the 4th spawn overwrites slot 0.
    expect(pool.particles[0].color).toBe(0xdddddd)
    expect(pool.particles[0].x).toBe(3)
  })

  it('clear() kills every particle without shrinking the pool', () => {
    const pool = new ParticlePool(8)
    for (let i = 0; i < 8; i++) pool.spawn({ x: i, y: 0, z: 0, life: 1, size: 0.2, color: 0xffffff })
    pool.clear()
    expect(pool.aliveCount).toBe(0)
    expect(pool.particles).toHaveLength(8)
  })
})

describe('burst integration', () => {
  it('spawns the legacy build count and default cue count', () => {
    const pool = new ParticlePool(64)
    expect(spawnBurst(pool, 0, 0, 0, 'build', { rng: mulberry32(1) })).toBe(19)
    expect(spawnBurst(pool, 0, 0, 0, 'recruit', { rng: mulberry32(2) })).toBe(14)
    expect(spawnBurst(pool, 0, 0, 0, 'click', { rng: mulberry32(3) })).toBe(9)
    expect(pool.aliveCount).toBe(42)
  })

  it('gravity reduces vy and expired particles die', () => {
    const pool = new ParticlePool(64)
    spawnBurst(pool, 10, 0, 5, 'build', { rng: mulberry32(99) })
    const p = pool.particles.find((q) => q.alive)
    expect(p).toBeDefined()
    if (!p) return
    const vy0 = p.vy
    const y0 = p.y
    // A burst launches upward; gravity must bend velocity downward.
    expect(vy0).toBeGreaterThan(0)
    pool.update(0.016)
    expect(p.vy).toBeLessThan(vy0)
    expect(p.y).toBeGreaterThanOrEqual(y0 - 0.001)

    // Step well past the maximum burst life (0.7s + margin).
    for (let i = 0; i < 80; i++) pool.update(0.05)
    expect(pool.aliveCount).toBe(0)
    for (const q of pool.particles) expect(q.alive).toBe(false)
  })

  it('landing dust stays inside its pool and uses low gravity', () => {
    const pool = new ParticlePool(24)
    const n = spawnLandingDust(pool, 4, 0, 4, 1.4, mulberry32(5))
    expect(n).toBeGreaterThan(0)
    expect(n).toBeLessThanOrEqual(24)
    for (let i = 0; i < 50; i++) pool.update(0.05)
    expect(pool.aliveCount).toBe(0)
  })

  it('never spawns more than the pool cap even for huge requested counts', () => {
    const pool = new ParticlePool(10)
    const n = spawnBurst(pool, 0, 0, 0, 'build', { count: 500, rng: mulberry32(7) })
    expect(n).toBe(10)
    expect(pool.aliveCount).toBe(10)
  })
})

describe('color selection', () => {
  it('maps known cues and falls back for unknown kinds', () => {
    expect(burstColor('build')).toBe(BURST_COLORS.build)
    expect(burstColor('recruit')).toBe(BURST_COLORS.recruit)
    expect(burstColor('landing')).toBe(BURST_COLORS.landing)
    expect(burstColor('not-a-cue')).toBe(BURST_COLORS.spark)
    expect(burstColor(undefined)).toBe(BURST_COLORS.spark)
    expect(burstColor(null)).toBe(BURST_COLORS.spark)
  })

  it('jitterColor stays a valid packed RGB', () => {
    const c = jitterColor(0x67e8f9, mulberry32(42), 0.2)
    expect(c).toBeGreaterThanOrEqual(0)
    expect(c).toBeLessThanOrEqual(0xffffff)
    expect(Number.isInteger(c)).toBe(true)
  })
})

describe('weather mapping + counts', () => {
  it('recognizes all five weather kinds and maps modes', () => {
    for (const w of ALL_WEATHER) expect(isWeatherKind(w)).toBe(true)
    expect(isWeatherKind('snow')).toBe(false)
    expect(isWeatherKind(undefined)).toBe(false)
    expect(weatherMode('neon-rain')).toBe('rain')
    expect(weatherMode('ember-dust')).toBe('ember')
    expect(weatherMode('stormglass')).toBe('storm')
    expect(weatherMode('aurora')).toBe('aurora')
    expect(weatherMode('clear')).toBe('clear')
    expect(weatherMode(undefined)).toBe('clear')
    expect(defaultIntensityFor('neon-rain')).toBeGreaterThan(0)
  })

  it('returns finite, in-cap counts for every kind/intensity/quality', () => {
    const intensities = [0, 0.45, 0.7, 1, 1.5, -2, Number.NaN, Number.POSITIVE_INFINITY]
    for (const kind of ALL_WEATHER) {
      for (const intensity of intensities) {
        for (const quality of ALL_QUALITIES) {
          const c = weatherCounts(kind, intensity, quality)
          for (const value of [c.rain, c.drift, c.mote]) {
            expect(Number.isFinite(value), `${kind}/${intensity}/${quality} -> ${value}`).toBe(true)
            expect(value).toBeGreaterThanOrEqual(0)
          }
          expect(c.rain).toBeLessThanOrEqual(PARTICLE_CAPS.rain)
          expect(c.drift).toBeLessThanOrEqual(PARTICLE_CAPS.drift)
          expect(c.mote).toBeLessThanOrEqual(PARTICLE_CAPS.mote)
        }
      }
    }
  })

  it('routes precipitation to the correct system', () => {
    const clear = weatherCounts('clear', 1, 'high')
    expect(clear.rain).toBe(0)
    expect(clear.drift).toBe(0)
    expect(clear.mote).toBeGreaterThan(0) // ambient motes survive clear skies

    const rain = weatherCounts('neon-rain', 0.9, 'high')
    expect(rain.rain).toBeGreaterThan(0)
    expect(rain.drift).toBe(0)

    const ember = weatherCounts('ember-dust', 0.9, 'high')
    expect(ember.drift).toBeGreaterThan(0)
    expect(ember.rain).toBe(0)

    const storm = weatherCounts('stormglass', 0.9, 'high')
    expect(storm.drift).toBeGreaterThan(0)
    expect(storm.rain).toBe(0)

    const aurora = weatherCounts('aurora', 0.9, 'high')
    expect(aurora.rain).toBe(0)
    expect(aurora.drift).toBe(0)
    expect(aurora.mote).toBeGreaterThan(0)
  })

  it('scales counts down for lower quality without exceeding high quality', () => {
    const high = weatherCounts('neon-rain', 1, 'high').rain
    const balanced = weatherCounts('neon-rain', 1, 'balanced').rain
    const low = weatherCounts('neon-rain', 1, 'low').rain
    expect(low).toBeLessThanOrEqual(balanced)
    expect(balanced).toBeLessThanOrEqual(high)
    expect(low).toBeGreaterThan(0) // weatherParticleCount keeps a 6 floor pre-scale
  })
})

describe('rain motion + recycling', () => {
  it('has finite, downward, slanted velocity', () => {
    const v = rainVelocity(1234, 0.85)
    expect([v.x, v.y, v.z].every(Number.isFinite)).toBe(true)
    expect(v.y).toBeLessThan(0)
    expect(Math.abs(v.x) + Math.abs(v.z)).toBeGreaterThan(0)
  })

  it('wraps ranges correctly', () => {
    expect(wrapRange(11, 0, 10)).toBeCloseTo(1, 6)
    expect(wrapRange(-1, 0, 10)).toBeCloseTo(9, 6)
    expect(wrapRange(25, -5, 5)).toBeCloseTo(-5, 6)
    expect(wrapRange(5, 0, 0)).toBe(0)
  })

  it('recycles every drop around a moving focus with no NaN after many frames', () => {
    const drops = createRainDrops(PARTICLE_CAPS.rain)
    const focus = { x: 47.5, z: 32 }
    for (const d of drops) resetRainDrop(d, focus, 0.85, true)

    let recycled = 0
    for (let frame = 0; frame < 600; frame++) {
      const moving = {
        x: 47.5 + Math.sin(frame * 0.01) * 9,
        z: 32 + Math.cos(frame * 0.013) * 9,
      }
      for (const d of drops) {
        const before = d.cycle
        stepRainDrop(d, 1 / 60, moving, 0.85)
        if (d.cycle > before) recycled++
      }
    }
    expect(recycled).toBeGreaterThan(0)
    for (const d of drops) {
      expect([d.x, d.y, d.z, d.vx, d.vy, d.vz, d.len, d.tint].every(Number.isFinite)).toBe(true)
      expect(d.y).toBeGreaterThan(-2)
    }
  })
})

describe('drift + ambient mote stepping', () => {
  it('keeps ember and storm motes finite and inside the wrap volume', () => {
    for (const mode of ['ember', 'storm'] as const) {
      const motes = createDriftMotes(PARTICLE_CAPS.drift)
      const focus = { x: 100, z: 80 }
      for (const m of motes) resetDriftMote(m, focus, mode, true)
      for (let frame = 0; frame < 600; frame++) {
        const moving = { x: 100 + Math.sin(frame * 0.02) * 6, z: 80 + Math.cos(frame * 0.017) * 6 }
        for (const m of motes) stepDriftMote(m, 1 / 60, frame / 60, moving, mode)
        for (const m of motes) {
          expect([m.x, m.y, m.z, m.baseY, m.size, m.tint].every(Number.isFinite)).toBe(true)
        }
      }
    }
  })

  it('keeps ambient motes finite with bounded alpha', () => {
    const motes = createAmbientMotes(PARTICLE_CAPS.mote)
    const focus = { x: 12, z: 9 }
    for (const m of motes) resetAmbientMote(m, focus)
    for (let frame = 0; frame < 600; frame++) {
      for (const m of motes) stepAmbientMote(m, 1 / 60, frame / 60, focus)
    }
    for (const m of motes) {
      expect([m.x, m.y, m.z, m.baseY, m.size, m.tint].every(Number.isFinite)).toBe(true)
      for (const darkness of [0, 0.5, 1]) {
        const a = moteAlpha(m, 12, darkness, false)
        expect(a).toBeGreaterThanOrEqual(0)
        expect(a).toBeLessThanOrEqual(1)
      }
    }
  })

  it('splits ambient motes into day dust and night bioluminescence', () => {
    const motes = createAmbientMotes(100)
    const biolum = motes.filter((m) => m.biolum).length
    expect(biolum).toBeGreaterThan(20)
    expect(biolum).toBeLessThan(60)
  })
})

describe('daylight curve', () => {
  it('is full at noon, zero in deep night, finite for garbage input', () => {
    expect(daylightFactor(12 * 60)).toBeCloseTo(1, 5)
    expect(daylightFactor(3 * 60)).toBe(0)
    expect(daylightFactor(22 * 60)).toBe(0)
    expect(Number.isFinite(daylightFactor(Number.NaN))).toBe(true)
  })
})
