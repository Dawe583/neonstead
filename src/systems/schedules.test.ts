import { describe, expect, it } from 'vitest'
import { CARAVAN_SETTLERS, caravanOrder } from '../data/caravan'
import { CREW, crewOrder } from '../data/colony'
import { ARK_PROJECTS } from '../data/story'
import { weatherAt } from './weather'
import { walkable } from '../data/world'
import { crewPosition, settlerPosition } from './schedules'

describe('settler schedules', () => {
  it('moves every settler deterministically between work and rest anchors', () => {
    const clearDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind !== 'neon-rain')!
    for (const id of caravanOrder) {
      const settler = CARAVAN_SETTLERS[id]
      expect(settlerPosition(id, 12 * 60, clearDay)).toEqual(settler.work)
      const night = settlerPosition(id, 23 * 60, clearDay)
      expect(night.x).toBeGreaterThanOrEqual(35)
      expect(night.x).toBeLessThanOrEqual(40)
      expect(night.y).toBeGreaterThanOrEqual(32)
      expect(night.y).toBeLessThanOrEqual(35)
      expect(settlerPosition(id, 12 * 60, clearDay)).toEqual(settlerPosition(id, 12 * 60, clearDay))
    }
  })

  it('rotates settlers through deterministic walkable night-watch positions near the camp', () => {
    for (const id of caravanOrder) {
      const first = settlerPosition(id, 21 * 60, 4)
      const second = settlerPosition(id, 21 * 60, 5)
      expect(first).not.toEqual(second)
      expect(settlerPosition(id, 21 * 60, 4)).toEqual(first)
      expect(first.x).toBeGreaterThanOrEqual(35)
      expect(first.x).toBeLessThanOrEqual(40)
      expect(first.y).toBeGreaterThanOrEqual(32)
      expect(first.y).toBeLessThanOrEqual(35)
      expect(walkable(Math.round(first.x), Math.round(first.y))).toBe(true)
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

  it('moves Ila to restored Ark hydroponics without breaking shelter routines', () => {
    const clearDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind !== 'neon-rain')!
    const rainyDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind === 'neon-rain')!
    expect(settlerPosition('ila', 12 * 60, clearDay)).toEqual(CARAVAN_SETTLERS.ila.work)
    expect(settlerPosition('ila', 12 * 60, clearDay, ['hydroponics'])).toEqual({ x: ARK_PROJECTS.hydroponics.x, y: ARK_PROJECTS.hydroponics.y })
    expect(settlerPosition('ila', 23 * 60, clearDay, ['hydroponics'])).toEqual(settlerPosition('ila', 23 * 60, clearDay))
    expect(settlerPosition('ila', 12 * 60, rainyDay, ['hydroponics'])).toEqual({ x: CARAVAN_SETTLERS.ila.x, y: CARAVAN_SETTLERS.ila.y })
    expect(settlerPosition('mira', 12 * 60, clearDay, ['hydroponics'])).toEqual(CARAVAN_SETTLERS.mira.work)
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


  it('moves restored Ark specialists into their project workspaces without breaking shelter routines', () => {
    const clearDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind !== 'neon-rain')!
    const rainyDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind === 'neon-rain')!
    expect(crewPosition('nova', 12 * 60, clearDay, true)).toEqual(CREW.nova.work)
    expect(crewPosition('nova', 12 * 60, clearDay, true, ['medbay'])).toEqual({ x: ARK_PROJECTS.medbay.x, y: ARK_PROJECTS.medbay.y })
    expect(crewPosition('kael', 12 * 60, clearDay, true, ['fabricator'])).toEqual({ x: ARK_PROJECTS.fabricator.x, y: ARK_PROJECTS.fabricator.y })
    expect(crewPosition('lyra', 12 * 60, clearDay, true, ['signalArchive'])).toEqual({ x: ARK_PROJECTS.signalArchive.x, y: ARK_PROJECTS.signalArchive.y })
    expect(crewPosition('jax', 12 * 60, clearDay, true, ['shuttleBay'])).toEqual({ x: ARK_PROJECTS.shuttleBay.x, y: ARK_PROJECTS.shuttleBay.y })
    expect(crewPosition('nova', 23 * 60, clearDay, true, ['medbay'])).toEqual(CREW.nova.rest)
    expect(crewPosition('nova', 12 * 60, rainyDay, true, ['medbay'])).toEqual(CREW.nova.rest)
    expect(crewPosition('nova', 12 * 60, clearDay, false, ['medbay'])).toEqual({ x: CREW.nova.x, y: CREW.nova.y })
  })

  it('shelters recruited crew during neon rain', () => {
    const rainyDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind === 'neon-rain')!
    for (const id of crewOrder) {
      expect(crewPosition(id, 12 * 60, rainyDay, true)).toEqual(CREW[id].rest)
    }
  })
})
