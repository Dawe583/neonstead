import { describe, expect, it } from 'vitest'
import { caravanCampVariant } from './camp'
import { newState } from './state'
import { weatherAt } from './weather'

describe('caravan camp ambience', () => {
  it('uses the day variant in clear daylight', () => {
    const s = newState()
    s.day = Array.from({ length: 60 }, (_, i) => i + 1).find(day => weatherAt('flats', day, s.time).kind === 'clear')!
    expect(caravanCampVariant(s)).toBe('day')
  })

  it('uses lantern-lit details on clear nights', () => {
    const s = newState()
    s.time = 22 * 60
    s.day = Array.from({ length: 60 }, (_, i) => i + 1).find(day => weatherAt('flats', day, s.time).kind === 'clear')!
    expect(caravanCampVariant(s)).toBe('night')
  })

  it('uses weatherproofed details during neon rain or ember dust', () => {
    for (const kind of ['neon-rain', 'ember-dust'] as const) {
      const s = newState()
      s.time = 12 * 60
      s.day = Array.from({ length: 60 }, (_, i) => i + 1).find(day => weatherAt('flats', day, s.time).kind === kind)!
      expect(weatherAt('flats', s.day, s.time).kind).toBe(kind)
      expect(caravanCampVariant(s)).toBe('weather')
    }
  })
})
