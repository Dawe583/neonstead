import { describe, expect, it } from 'vitest'
import { ambientMoteDensity, waterSparkleSlots } from './effectsMath'

describe('waterSparkleSlots', () => {
  it('uses a deterministic sparse subset of water tiles for animated sparkles', () => {
    expect(waterSparkleSlots(90, 20)).toBe(waterSparkleSlots(90, 20))
    let active = 0
    let total = 0
    for (let ty = 0; ty < 40; ty++) for (let tx = 80; tx < 140; tx++) {
      total++
      active += waterSparkleSlots(tx, ty)
    }
    expect(active / total).toBeGreaterThan(.2)
    expect(active / total).toBeLessThan(.5)
    expect(active).toBeLessThan(total / 2)
  })
})

describe('ambientMoteDensity', () => {
  it('keeps ambient motes sparse enough for batched software vertex generation', () => {
    expect(ambientMoteDensity('canopy')).toBeGreaterThan(ambientMoteDensity('flats'))
    expect(ambientMoteDensity('canopy')).toBeLessThanOrEqual(.45)
    for (const zone of ['flats', 'ruins', 'dunes', 'coast'] as const) {
      expect(ambientMoteDensity(zone)).toBeLessThanOrEqual(.18)
      expect(ambientMoteDensity(zone)).toBeGreaterThan(0)
    }
  })
})
