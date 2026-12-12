import { describe, expect, it } from 'vitest'
import { CREW } from '../data/colony'
import { INTERIORS, ROOM_EXIT, ROOM_SPAWN, interiorIds } from '../data/interiors'
import { exteriorDoor } from './interiors'
import { currentTarget, interact, newState, world } from './state'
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

  it.each(interiorIds)('resolves %s doors, indoor stations and the exit before any outdoor target', id => {
    const s = newState()
    if (id !== 'lantern') s.structures.push(id)
    Object.assign(s, exteriorDoor(id))
    const target = currentTarget(s)
    expect(fieldAction(s, undefined, target)).toMatchObject({ kind: 'enter', id, label: 'Enter ' + INTERIORS[id].name })
    expect(fieldAction(s, { id, point: ROOM_SPAWN }, target)).toBeUndefined()
    expect(fieldAction(s, { id, point: ROOM_EXIT }, target)).toMatchObject({ kind: 'exit' })
    for (const station of INTERIORS[id].stations) {
      const current = fieldAction(s, { id, point: station }, target)
      expect(current).toMatchObject({ kind: 'station', action: station.action })
      expect(current?.label).toBeTruthy()
    }
  })
})
