import { describe, expect, it } from 'vitest'
import { CARAVAN_SETTLERS, caravanOrder } from '../data/caravan'
import { CREW, crewOrder } from '../data/colony'
import { weatherAt } from './weather'
import { crewPosition, settlerPosition } from './schedules'

describe('settler schedules', () => {
  it('moves every settler deterministically between work and rest anchors', () => {
    const clearDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind !== 'neon-rain')!
    for (const id of caravanOrder) {
      const settler = CARAVAN_SETTLERS[id]
      expect(settlerPosition(id, 12 * 60, clearDay)).toEqual(settler.work)
      expect(settlerPosition(id, 23 * 60, clearDay)).toEqual({ x: settler.x, y: settler.y })
      expect(settlerPosition(id, 12 * 60, clearDay)).toEqual(settlerPosition(id, 12 * 60, clearDay))
    }
  })

  it('blends the morning commute and stays bounded by its anchors', () => {
    for (const id of caravanOrder) {
      const settler = CARAVAN_SETTLERS[id]
      const clearDay = Array.from({ length: 20 }, (_, i) => i + 1)
        .find(day => weatherAt('flats', day, 12 * 60).kind !== 'neon-rain')!
      const point = settlerPosition(id, 7 * 60 + 45, clearDay)
      expect(point.x).toBeGreaterThanOrEqual(Math.min(settler.x, settler.work.x))
      expect(point.x).toBeLessThanOrEqual(Math.max(settler.x, settler.work.x))
      expect(point.y).toBeGreaterThanOrEqual(Math.min(settler.y, settler.work.y))
      expect(point.y).toBeLessThanOrEqual(Math.max(settler.y, settler.work.y))
      expect(point).not.toEqual({ x: settler.x, y: settler.y })
      expect(point).not.toEqual(settler.work)
    }
  })

  it('keeps settlers sheltered at the caravan camp during neon rain', () => {
    const rainyDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind === 'neon-rain')
    expect(rainyDay).toBeDefined()
    for (const id of caravanOrder) {
      const settler = CARAVAN_SETTLERS[id]
      expect(settlerPosition(id, 12 * 60, rainyDay!)).toEqual({ x: settler.x, y: settler.y })
    }
  })
})

describe('crew schedules', () => {
  it('keeps unrecruited crew at their rescue positions', () => {
    for (const id of crewOrder) {
      expect(crewPosition(id, 12 * 60, 1, false)).toEqual({ x: CREW[id].x, y: CREW[id].y })
      expect(crewPosition(id, 23 * 60, 1, false)).toEqual({ x: CREW[id].x, y: CREW[id].y })
    }
  })

  it('moves recruited crew deterministically between work and rest anchors', () => {
    const clearDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind !== 'neon-rain')!
    for (const id of crewOrder) {
      expect(crewPosition(id, 12 * 60, clearDay, true)).toEqual(CREW[id].work)
      expect(crewPosition(id, 23 * 60, clearDay, true)).toEqual(CREW[id].rest)
      expect(crewPosition(id, 12 * 60, clearDay, true)).toEqual(crewPosition(id, 12 * 60, clearDay, true))
    }
  })

  it('shelters recruited crew during neon rain', () => {
    const rainyDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind === 'neon-rain')!
    for (const id of crewOrder) {
      expect(crewPosition(id, 12 * 60, rainyDay, true)).toEqual(CREW[id].rest)
    }
  })
})
