import { describe, expect, it } from 'vitest'
import { ROOM_EXIT } from '../data/interiors'
import { fieldAction, type RoomVisit } from './fieldAction'
import { canOccupyInterior, enteringInterior, nearbyInterior } from './interiors'
import { journalEntries } from './journal'
import { canOccupy, currentTarget, exportPortableState, importPortableState, interact, newState, world, type State } from './state'

function reader() {
  const s = newState()
  s.story = 'arkOpen'
  Object.assign(s, world({ x: 160, y: 27 }))
  return s
}

const read = (s: State, id: 'waystationnine' | 'burnedwaystation') => interact(s, { type: 'site-log', id })
const note = (s: State) => journalEntries(s).find(row => row.id === 'keep-door')
const door = (s: State) => fieldAction(s, undefined, currentTarget(s))
const enter = (s: State) => interact(s, { type: 'ark', id: 'arkOpen' })

function shift(day: number, time: number) {
  const s = reader()
  enter(s)
  read(s, 'burnedwaystation')
  read(s, 'waystationnine')
  s.day = day
  s.time = time
  s.energy = 0
  return s
}

const radio: RoomVisit = { id: 'watchroom', point: { x: 128, y: 94 } }
function post(s: State, x: number, watch?: RoomVisit['watch']) {
  const cmd = fieldAction(s, { id: 'watchroom', point: { x, y: 94 }, watch })
  if (cmd?.kind !== 'watch') throw new Error('No watch action at ' + x)
  return cmd
}

describe('Keep the Door', () => {
  it.each(['burnedwaystation', 'waystationnine'] as const)('needs both personal readings, %s first, not either cache', first => {
    const s = reader()
    read(s, first)
    expect(note(s)).toBeUndefined()
    enter(s)
    expect(note(s)).toBeDefined()
    expect(note(s)?.body).toContain(first === 'burnedwaystation' ? 'clock card' : 'scorched tally')
    expect(door(s)).toBeUndefined()
    read(s, first === 'burnedwaystation' ? 'waystationnine' : 'burnedwaystation')
    expect(note(s)?.body).toMatch(/south door.*on your tile.*radio/)
    expect(door(s)).toMatchObject({ kind: 'enter', id: 'watchroom' })
    expect(enteringInterior({ ...s, y: 433 }, s)).toBeUndefined()
    expect(nearbyInterior({ ...s, y: 432.1 })).toBe('watchroom')
    expect(fieldAction(s, { ...radio, point: ROOM_EXIT })?.kind).toBe('exit')
    for (const x of [50, 128, 206]) expect(canOccupyInterior('watchroom', x, 94)).toBe(true)
    const back = importPortableState(exportPortableState(s))!
    expect(door(back)).toEqual(door(s))
    back.story = 'arkOpen'
    expect(nearbyInterior(back)).toBeUndefined()
    expect(fieldAction(back, radio)).toBeUndefined()
  })

  it('lets old charts recover missing reading dates without paying again or moving the locker', () => {
    const s = reader()
    s.day = 3
    s.time = 1170
    read(s, 'waystationnine')
    interact(s, { type: 'site-cache', id: 'waystationnine' })
    expect(s.sites.burnedwaystation).toBe('charted')
    enter(s)
    expect(door(s)).toBeUndefined()
    const old = JSON.parse(exportPortableState(s))
    old.state.saveVersion = 30
    delete old.state.logDays
    const back = importPortableState(JSON.stringify(old))!
    const xp = back.xp
    read(back, 'burnedwaystation')
    expect(door(back)).toBeUndefined()
    read(back, 'waystationnine')
    expect(door(back)?.kind).toBe('enter')
    expect(back.xp).toBe(xp)
    expect(back.inventory).toEqual(s.inventory)
    const before = structuredClone(back)
    let possibleLosses = 0
    for (let x = 2560; x <= 2576; x++) for (let y = 433; y <= 447; y++) {
      const here = { ...back, x, y }
      if (!currentTarget(here)) continue
      expect(canOccupy(here, x, y)).toBe(true)
      expect(door(here)).toMatchObject({ kind: 'outside', target: { type: 'site-cache', id: 'waystationnine' } })
      possibleLosses++
    }
    expect(possibleLosses).toBe(32)
    const stores = { type: 'site-cache', id: 'waystationnine' } as const
    interact(back, stores)
    interact(back, stores)
    expect(back.xp).toBe(before.xp + 10)
    expect(back.inventory).toEqual({ ...before.inventory, crop: before.inventory.crop + 1, seed: before.inventory.seed + 1 })
    expect(back.stationDay).toBe(3)
  })

  it.each([
    [1, 'Neon rain', 206, 'lamp'],
    [2, 'Clear skies', 206, 'lamp'],
    [3, 'Ember dust', 50, 'pipe'],
    [7, 'Aurora night', 206, 'lamp'],
    [13, 'Stormglass night', 50, 'pipe'],
  ] as const)('previews %s without moving the clock; Pell can correct a missed signal', (day, sky, right, cue) => {
    const s = shift(day, 480)
    expect(door(s)).toMatchObject({ kind: 'enter', id: 'watchroom' })
    const before = structuredClone(s)
    const preview = post(s, 128)
    expect(preview.line).toContain(sky)
    expect(preview.wait).toBeUndefined()
    const confirm = post(s, 128, preview.next)
    expect(confirm.label).toContain('19:30')
    expect(confirm.key).not.toBe(preview.key)
    expect(confirm.wait).toBe(1170)
    expect(s).toEqual(before)
    s.time = 1170
    expect(confirm.line).toContain('Pell')
    const miss = post(s, 256 - right, confirm.next)
    expect(miss.line).toContain(cue)
    expect(miss.next).toEqual(confirm.next)
    const reply = post(s, right, miss.next)
    expect(reply.label).toContain(cue)
    expect(reply.line).toMatch(/Pell.*Mira/)
    expect(reply.next?.step).toBe('inside')
    const kept = post(s, 128, reply.next)
    expect(kept.wait).toBeUndefined()
    expect(kept.line).toContain('keeper')
    for (const x of [50, 206]) expect(post(s, x, reply.next).label).not.toMatch(/Tap|Flash/)
    expect(s).toEqual({ ...before, time: 1170 })
  })

  it('never waits across midnight or promotes an old press at dawn or dark', () => {
    const s = shift(2, 1169.9)
    expect(door(s)?.kind).toBe('enter')
    const preview = post(s, 128)
    const wait = post(s, 128, preview.next)
    s.time = 1170
    const now = post(s, 128, preview.next)
    expect(now.wait).toBeUndefined()
    expect(now.key).not.toBe(wait.key)
    s.time = 1439.99
    const lamp = post(s, 206, now.next)
    expect(lamp.next?.step).toBe('inside')
    s.day++
    s.time = 0
    expect(post(s, 206, now.next).key).not.toBe(lamp.key)
    const early = post(s, 128, now.next)
    expect(early.wait).toBeUndefined()
    s.time = 329.99
    expect(post(s, 50, early.next).next?.step).toBe('inside')
    s.time = 330
    expect(post(s, 128, early.next).wait).toBeUndefined()
    expect(post(s, 50, early.next).next?.step).not.toBe('inside')
    s.time = 1170
    expect(post(s, 50, early.next).next?.step).not.toBe('inside')
  })
})
