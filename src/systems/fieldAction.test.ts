import { describe, expect, it } from 'vitest'
import { CREW, PLOT } from '../data/colony'
import { INTERIORS, ROOM_EXIT, ROOM_SPAWN, interiorIds } from '../data/interiors'
import { exteriorDoor } from './interiors'
import { currentTarget, eatCrop, interact, newState, tick, world } from './state'
import { fieldAction } from './fieldAction'

describe('the named action matches the actual interaction', () => {
  it('distinguishes equally labelled wrecks and successive actions for a recruit', () => {
    const s = newState()
    const first = fieldAction(s, undefined, { type: 'salvage', id: 0, x: 37, y: 26 })!
    const second = fieldAction(s, undefined, { type: 'salvage', id: 1, x: 42, y: 34 })!
    expect(first.label).toBe(second.label)
    expect(first.key).not.toBe(second.key)
    Object.assign(s, world(CREW.kael))
    const kael = currentTarget(s)!
    const recruit = fieldAction(s, undefined, kael)!
    expect(recruit.label).toBe('Recruit Kael Vance')
    interact(s, kael)
    expect(fieldAction(s, undefined, kael)?.key).not.toBe(recruit.key)
  })

  it.each([false, true])('points back to the bed after planting (condenser online: %s)', online => {
    const s = newState()
    const build = () => {
      interact(s, { type: 'crew', id: 'kael' })
      interact(s, { type: 'salvage', id: 0 })
      interact(s, { type: 'build', id: 'habitat' })
      interact(s, { type: 'crew', id: 'nova' })
      interact(s, { type: 'salvage', id: 1 })
      interact(s, { type: 'build', id: 'condenser' })
    }
    if (online) build()
    Object.assign(s, world(PLOT))
    const prompt = () => fieldAction(s, undefined, currentTarget(s))!
    const bed = currentTarget(s)!
    expect(bed.type).toBe('crop')
    const energy = s.energy
    interact(s, bed)
    expect(prompt().label).toBe('Plant Glowseed')
    expect(interact(s, bed)).toBe(online
      ? 'Glowseed planted. Water this bed.'
      : 'Planted. Build the Water Condenser, then water here.')
    expect(s.energy).toBe(energy - 2)
    expect(s.inventory.seed).toBe(0)
    if (!online) {
      const locked = prompt()
      expect(locked.label).toBe('Needs condenser')
      const untouched = structuredClone(s)
      expect(interact(s, bed)).toContain('Build the Water Condenser')
      expect(s).toEqual(untouched)
      build()
      expect(prompt().key).not.toBe(locked.key)
    }
    expect(prompt().label).toBe('Water Glowseed')
    const before = s.energy
    expect(interact(s, bed)).toContain('Seedling watered')
    expect(s.plot).toBe('watered')
    expect(s.energy).toBe(before - 1)
  })

  it('does not turn a held conversation into a handoff when the Scrap Foundry ships Alloy', () => {
    const s = newState()
    s.story = 'shelter'
    s.crew.kael = 0
    s.structures.push('refinery')
    Object.assign(s, world(CREW.kael.rest), { time: 1439 })
    const prompt = () => fieldAction(s, undefined, currentTarget(s))!
    const talk = prompt()
    expect(talk.label).toBe('Talk to Kael Vance')
    expect(interact(s, currentTarget(s)!)).toContain('One strip of alloy')
    tick(s, .2)
    expect(s.inventory.alloy).toBe(1)
    const give = prompt()
    expect(give.key).not.toBe(talk.key)
    expect(give.label).toBe('Give 1 Alloy')
    expect(interact(s, currentTarget(s)!)).toContain('make room')
    expect(s.caravan.arrived).toBe(true)
    expect(s.inventory.alloy).toBe(0)
    expect(s.story).toBe('sample')
    expect(prompt()).toEqual(talk)
  })

  it('only offers Alloy for the caravan and spends one even with a spare', () => {
    const s = newState()
    const kael = { type: 'crew', id: 'kael', ...CREW.kael.work } as const
    const prompt = () => fieldAction(s, undefined, kael)!.label
    s.inventory.alloy = 2
    expect(prompt()).toBe('Recruit Kael Vance')
    interact(s, kael)
    expect(prompt()).toBe('Talk to Kael Vance')
    s.story = 'shelter'
    expect(prompt()).toBe('Give 1 Alloy')
    interact(s, kael)
    expect(s.inventory.alloy).toBe(1)
    expect(prompt()).toBe('Talk to Kael Vance')
    interact(s, kael)
    expect(s.inventory.alloy).toBe(1)
  })

  it('does not turn a held conversation into a handoff when the rain shutters yield a sample', () => {
    const s = newState()
    s.story = 'sample'
    s.crew.nova = 0
    s.structures.push('habitat')
    s.inventory.alloy = 1
    interact(s, { type: 'secure' })
    Object.assign(s, world(CREW.nova.rest), { time: 1439 })
    const prompt = () => fieldAction(s, undefined, currentTarget(s))!
    const talk = prompt()
    expect(talk.label).toBe('Talk to Nova 7')
    tick(s, .2)
    expect(s.inventory.crop).toBe(1)
    const give = prompt()
    expect(give.key).not.toBe(talk.key)
    expect(give.label).toBe('Give 1 Lumenleaf')
    expect(interact(s, currentTarget(s)!)).toContain('calibration')
    expect(s.story).toBe('vault')
    expect(s.inventory.crop).toBe(0)
    expect(prompt()).toEqual(talk)
  })

  it('keeps Nova’s handoff available until the last Lumenleaf is eaten', () => {
    const s = newState()
    s.story = 'sample'
    s.crew.nova = 0
    s.inventory.crop = 2
    s.energy = 1
    const nova = { type: 'crew', id: 'nova', ...CREW.nova.rest } as const
    const give = fieldAction(s, undefined, nova)!
    expect(give.label).toBe('Give 1 Lumenleaf')
    eatCrop(s)
    expect(fieldAction(s, undefined, nova)).toEqual(give)
    eatCrop(s)
    expect(fieldAction(s, undefined, nova)?.label).toBe('Talk to Nova 7')
    expect(interact(s, nova)).toContain('prescribe gardening')
    expect(s.story).toBe('sample')
  })

  it.each(interiorIds)('resolves %s doors, indoor stations and the exit before any outdoor target', id => {
    const s = newState()
    if (id === 'watchroom') {
      s.story = 'epilogue'
      s.sites = { waystationnine: 'charted', burnedwaystation: 'charted' }
      s.logDays = { waystationnine: 1, burnedwaystation: 1 }
    } else if (id === 'galley') s.story = 'arkManifest'
    else if (id !== 'lantern') s.structures.push(id)
    Object.assign(s, exteriorDoor(id))
    const target = currentTarget(s)
    expect(fieldAction(s, undefined, target)).toMatchObject({ kind: 'enter', id, label: 'Enter ' + INTERIORS[id].name })
    expect(fieldAction(s, { id, point: ROOM_SPAWN }, target)).toBeUndefined()
    expect(fieldAction(s, { id, point: ROOM_EXIT }, target)).toMatchObject({ kind: 'exit' })
    for (const station of INTERIORS[id].stations) {
      const current = fieldAction(s, { id, point: station }, target)
      if (station.action.type === 'watch') expect(current?.kind).toBe('watch')
      else expect(current).toMatchObject({ kind: 'station', action: station.action })
      expect(current?.label).toBeTruthy()
    }
  })
})
