import { describe, expect, it } from 'vitest'
import { CREW, crewOrder, facilityOrder } from '../data/colony'
import { newState, world } from '../systems/state'
import { buildWorldSnapshot } from './snapshot'

const view = { facing: 'down' as const, moving: false, airZ: 0 }

describe('buildWorldSnapshot', () => {
  it('maps all eight facilities, not just the starting three', () => {
    const snap = buildWorldSnapshot(newState(), view, 0)
    expect(snap.structures).toHaveLength(facilityOrder.length)
    expect(snap.structures.map(s => s.id)).toEqual([...facilityOrder])
    for (const s of snap.structures) {
      expect(s.built).toBe(false)
      expect(s.underConstruction).toBe(false)
      expect(Number.isFinite(s.x) && Number.isFinite(s.y)).toBe(true)
    }
  })

  it('reports built, active construction day and secured shutters', () => {
    const s = newState()
    s.structures.push('refinery')
    s.construction.relay = s.day + 1
    s.securedDay = s.day
    const snap = buildWorldSnapshot(s, view, 7)
    const refinery = snap.structures.find(x => x.id === 'refinery')!
    const relay = snap.structures.find(x => x.id === 'relay')!
    expect(refinery.built).toBe(true)
    expect(relay.underConstruction).toBe(true)
    expect(relay.constructionDay).toBe(s.day + 1)
    expect(snap.secured).toBe(true)
    expect(snap.revision).toBe(7)
  })

  it('always includes the player and stranded crew at their recruitment locations', () => {
    const snap = buildWorldSnapshot(newState(), view, 0)
    expect(snap.player.isPlayer).toBe(true)
    expect(snap.actors).toHaveLength(crewOrder.length)
    for (const id of crewOrder) {
      const { x, y } = world(CREW[id])
      expect(snap.actors.find(a => a.roleId === id)).toMatchObject({ px: x, py: y })
    }
  })
})
