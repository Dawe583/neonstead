import { expect, it } from 'vitest'
import { crittersFor, decorationLightScale, weatherAt, weatherParticleCount } from './weather'
import { ZONES, type Zone } from '../data/world'

const allZones = Object.keys(ZONES) as Zone[]

it('keeps Saltstrand and tomorrow’s Ember Flats forecast independent in either lookup order', () => {
  // Adjacent days that used to share the same cache entry after the sixth sector was added.
  expect(weatherAt('strand', 2, 12 * 60).kind).toBe('clear')
  expect(weatherAt('flats', 3, 12 * 60).kind).toBe('neon-rain')
  expect(weatherAt('flats', 2, 22 * 60).kind).toBe('neon-rain')
  expect(weatherAt('strand', 1, 22 * 60).kind).toBe('ember-dust')
  expect(weatherAt('strand', 2, 12 * 60).kind).toBe('clear')
  expect(weatherAt('flats', 2, 22 * 60).kind).toBe('neon-rain')
})

it('cycles biome weather across days with labels and intensity', () => {
  const seen = new Set<string>()
  for (let day = 1; day <= 14; day++) {
    for (const zone of allZones) {
      const report = weatherAt(zone, day, 12 * 60)
      seen.add(report.kind)
      expect(report.label.length).toBeGreaterThan(3)
      expect(report.intensity).toBeGreaterThanOrEqual(0)
      expect(report.intensity).toBeLessThanOrEqual(1)
    }
  }
  expect(seen.has('neon-rain')).toBe(true)
  expect(seen.has('ember-dust')).toBe(true)
})

it('aurora only appears at night', () => {
  for (let day = 1; day <= 30; day++) {
    for (const zone of allZones) {
      expect(weatherAt(zone, day, 12 * 60).kind).not.toBe('aurora')
    }
  }
  const nights = new Set<string>()
  for (let day = 1; day <= 30; day++) nights.add(weatherAt('coast', day, 22 * 60).kind)
  expect(nights.has('aurora')).toBe(true)
})

it('is deterministic for the same day, zone and time', () => {
  expect(weatherAt('dunes', 4, 15 * 60)).toEqual(weatherAt('dunes', 4, 15 * 60))
})

it('keeps each zone’s day-to-day weather independent when cached', () => {
  for (const zone of allZones) {
    const kinds = new Set<string>()
    for (let day = 1; day <= 14; day++) kinds.add(weatherAt(zone, day, 12 * 60).kind)
    expect(kinds.size).toBeGreaterThan(1)
  }
})

it('suppresses critters during neon rain except coast skimmers', () => {
  expect(crittersFor('flats', 'neon-rain')).toEqual([])
  expect(crittersFor('coast', 'neon-rain')).toEqual(['skimmer'])
  expect(crittersFor('canopy', 'clear')).toContain('firefly')
  expect(crittersFor('ruins', 'clear')).toContain('drone')
})

it('makes stormglass a rare deterministic night-only hybrid weather', () => {
  let stormglass = 0
  let aurora = 0
  for (let day = 1; day <= 240; day++) {
    const kind = weatherAt('coast', day, 22 * 60).kind
    if (kind === 'stormglass') stormglass++
    if (kind === 'aurora') aurora++
  }
  expect(stormglass).toBeGreaterThan(0)
  expect(stormglass).toBeLessThan(aurora)
  expect(weatherAt('coast', 1, 22 * 60)).toEqual(weatherAt('coast', 1, 22 * 60))
  for (let day = 1; day <= 60; day++) {
    for (const zone of allZones) {
      expect(weatherAt(zone, day, 12 * 60).kind).not.toBe('stormglass')
    }
  }
  const report = weatherAt('coast', Array.from({ length: 240 }, (_, i) => i + 1)
    .find(day => weatherAt('coast', day, 22 * 60).kind === 'stormglass')!, 22 * 60)
  expect(report.label).toBe('Stormglass night')
})

it('scales decoration glow subtly with deterministic weather', () => {
  expect(decorationLightScale('clear')).toEqual({ radius: 1, intensity: 1 })
  expect(decorationLightScale('aurora').intensity).toBeGreaterThan(1)
  expect(decorationLightScale('stormglass').radius).toBeGreaterThan(decorationLightScale('aurora').radius)
  expect(decorationLightScale('ember-dust').intensity).toBeLessThan(1)
  expect(decorationLightScale('neon-rain').radius).toBeLessThanOrEqual(1)
})

it('keeps weather particle density constant across camera view sizes', () => {
  expect(weatherParticleCount(90, 1, 1024, 648)).toBe(90)
  expect(weatherParticleCount(90, .7, 1024, 648)).toBe(63)
  const small = weatherParticleCount(90, 1, 640, 357)
  expect(small).toBeLessThan(35)
  expect(small / 90).toBeCloseTo((640 * 357) / (1024 * 648), 1)
  expect(weatherParticleCount(90, .1, 100, 100)).toBe(6)
})
