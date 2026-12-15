import { describe, expect, it } from 'vitest'
import { INTERIORS, ROOM_EXIT } from '../data/interiors'
import { CHAPTERS } from '../data/story'
import { blocks } from '../data/world'
import { fieldAction } from './fieldAction'
import { canOccupyInterior, exteriorDoor, nearbyInterior } from './interiors'
import { epilogueNextStop, journalEntries } from './journal'
import {
  canOccupy, currentTarget, exportPortableState, importPortableState, interact, newState, storyTarget, world, type State,
} from './state'

function shore() {
  const s = newState()
  s.crew = { kael: 50, lyra: 50, jax: 50, nova: 50 }
  s.structures.push('relay')
  s.story = 'briefing'
  interact(s, { type: 'crew', id: 'nova' })
  Object.assign(s, world({ x: 82, y: 66 }))
  return s
}

const power = (s: State) => interact(s, { type: 'ark', id: 'arkPower' })
const note = (s: State) => journalEntries(s).find(e => e.id === 'galley')
const tobin = { type: 'settler', id: 'tobin' } as const
const inside = (s: State, x: number) => {
  const point = { x, y: 94 }
  const station = fieldAction(s, { id: 'galley', point })
  if (station?.kind !== 'station') throw new Error('Station missing at ' + x)
  return station
}
const use = (s: State, x: number) => interact(s, inside(s, x).action)
const restore = (s: State) => {
  const back = importPortableState(exportPortableState(s))
  expect(back).toEqual(s)
  return back!
}

describe('The Ringer Eats First', () => {
  it('lights the existing shore building after power, without moving the Ark or using the road', () => {
    const s = shore()
    expect(note(s)).toBeUndefined()
    expect(nearbyInterior(s)).toBeUndefined()
    expect(power(s)).toContain('Tobin')
    expect(blocks()).toContainEqual(expect.objectContaining({ x: 81, y: 64, w: 3, h: 2, face: 'down' }))
    expect(canOccupy(s, s.x, s.y)).toBe(true)
    expect(nearbyInterior(s)).toBe('galley')
    expect(currentTarget(s)).toBeUndefined()
    expect(fieldAction(s)?.label).toBe('Enter Tobin’s Galley')
    expect(note(s)?.body).toContain('Tidemark')
    expect(note(s)?.body).toContain('on your tile')
    expect(storyTarget(s)).toMatchObject({ type: 'ark', id: 'arkManifest' })
    const door = exteriorDoor('galley')
    expect(nearbyInterior({ ...s, ...door, y: door.y + 32 })).toBeUndefined()
    expect(fieldAction(s, { id: 'galley', point: ROOM_EXIT })?.kind).toBe('exit')
    for (const p of INTERIORS.galley.stations) expect(canOccupyInterior('galley', p.x, p.y)).toBe(true)
  })

  it('accepts by radio, not by inspecting the box, and fits one Circuit only on a separate action', () => {
    const s = shore()
    power(s)
    s.inventory.circuit = 1
    const base = structuredClone(s)
    const radio = inside(s, 128)
    const cold = inside(s, 56)
    expect(radio.label).toContain('Accept')
    expect(cold.label).not.toContain('Fit')
    interact(s, cold.action)
    expect(s).toEqual(base)
    expect(interact(s, radio.action)).toContain('Nova')
    expect(s.caravan.requests.tobin).toBe('accepted')
    const accepted = restore(s)
    interact(s, radio.action)
    interact(s, cold.action)
    use(s, 200)
    expect(s).toEqual(accepted)
    const fit = inside(s, 56)
    expect(fit.label).toContain('Fit 1 Circuit')
    expect(fit.key).not.toBe(cold.key)
    expect(interact(s, fit.action)).toContain('+40 XP')
    expect(s.caravan.requests.tobin).toBe('done')
    expect(s.inventory.circuit).toBe(0)
    expect(s.xp).toBe(base.xp + 40)
    interact(base, tobin)
    interact(base, tobin)
    expect(restore(s)).toEqual(base)
  })

  it('can use the real Tidemark locker for a camp order at zero energy and then return to the Ark', () => {
    const s = shore()
    power(s)
    interact(s, tobin)
    s.energy = 0
    const empty = inside(s, 56)
    expect(empty.label).toContain('Find 1 Circuit')
    expect(use(s, 56)).toContain('Tidemark')
    expect(use(s, 200)).not.toContain('Five minutes')
    expect(s.caravan.requests.tobin).toBe('accepted')
    interact(s, { type: 'site-log', id: 'tide' })
    expect(note(s)?.body).toContain('locker')
    interact(s, { type: 'site-cache', id: 'tide' })
    expect(s.inventory.circuit).toBe(2)
    expect(inside(s, 56).key).not.toBe(empty.key)
    interact(s, empty.action)
    expect(s.inventory.circuit).toBe(2)
    use(s, 56)
    expect(s.inventory.circuit).toBe(1)
    expect(s.energy).toBe(0)
    expect(note(s)?.body).toContain('bell')
    const complete = restore(s)
    expect(use(s, 200)).toContain('Five minutes')
    expect(s).toEqual(complete)
    expect(interact(s, { type: 'ark', id: 'arkManifest' })).toContain('ALL PASSENGERS ACCOUNTED FOR')
    expect(interact(s, { type: 'ark', id: 'arkOpen' })).toBe(CHAPTERS[5].ending)
    expect(restore(s).story).toBe('epilogue')
    expect(epilogueNextStop(s)?.category).toBe('ark')
  })

  it('does not re-open the initial job or accept, pay, or erase recurring orders in a v41 epilogue', () => {
    const s = shore()
    s.inventory.circuit = 2
    interact(s, tobin)
    interact(s, tobin)
    power(s)
    interact(s, { type: 'ark', id: 'arkManifest' })
    interact(s, { type: 'ark', id: 'arkOpen' })
    s.day += 3
    s.inventory.alloy = 2
    const old = JSON.parse(exportPortableState(s))
    old.state.saveVersion = 41
    delete old.state.graveyardArcDay
    const back = importPortableState(JSON.stringify(old))!
    expect(nearbyInterior(back)).toBe('galley')
    for (const accepted of [false, true]) {
      back.caravan.supplies.tobin!.accepted = accepted
      const kept = structuredClone(back)
      for (const x of [128, 56, 200, 200]) use(back, x)
      expect(back).toEqual(kept)
      expect(use(back, 200)).toContain('Nova')
    }
    interact(back, tobin)
    expect(back.inventory.alloy).toBe(1)
    expect(back.caravan.supplies.tobin?.count).toBe(1)
  })

  it('can finish either end of the job at camp while skipping the room and keeps the original gangway', () => {
    const s = shore()
    power(s)
    s.inventory.circuit = 1
    use(s, 128)
    const offered = inside(s, 56)
    interact(s, tobin)
    const done = structuredClone(s)
    interact(s, offered.action)
    expect(s).toEqual(done)
    const direct = shore()
    power(direct)
    interact(direct, { type: 'ark', id: 'arkManifest' })
    expect(interact(direct, { type: 'ark', id: 'arkOpen' })).toBe(CHAPTERS[5].ending)
    expect(restore(direct).caravan.requests).toEqual({})
    expect(storyTarget(direct)).toBeUndefined()
  })

  it('does not spend a Circuit on a stale visit, lost power or a payment outside save limits', () => {
    for (const reason of ['before', 'away', 'day', 'xp', 'crew', 'empty']) {
      const s = shore()
      power(s)
      s.inventory.circuit = 1
      use(s, 128)
      const fit = inside(s, 56)
      if (reason === 'before') s.story = 'arkPower'
      if (reason === 'away') Object.assign(s, world({ x: 78, y: 69 }))
      if (reason === 'day') s.day = 99999
      if (reason === 'xp') s.xp = 999990
      if (reason === 'crew') s.crew.jax = 999980
      if (reason === 'empty') s.inventory.circuit = 0
      const keep = restore(s)
      interact(s, fit.action)
      expect(restore(s)).toEqual(keep)
    }
  })
})
