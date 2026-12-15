import { describe, expect, it } from 'vitest'
import { INTERIORS, ROOM_EXIT } from '../data/interiors'
import { fieldAction, type RoomVisit } from './fieldAction'
import { canOccupyInterior } from './interiors'
import { journalEntries } from './journal'
import { exportPortableState, importPortableState, interact, newState, type State } from './state'

function supper() {
  const s = newState()
  s.story = 'arkOpen'
  s.caravan.arrived = true
  s.crew = { jax: 1, nova: 1, kael: 1, lyra: 1 }
  s.inventory.circuit = 1
  interact(s, { type: 'settler', id: 'tobin' })
  interact(s, { type: 'settler', id: 'tobin' })
  interact(s, { type: 'ark', id: 'arkOpen' })
  return s
}

function ledger(s: State) {
  interact(s, { type: 'site-log', id: 'tide' })
  interact(s, { type: 'site-cache', id: 'tide' })
  for (const id of ['fogwhistle', 'longboat', 'fleetanchorage'] as const) interact(s, { type: 'site-log', id })
}

const seat = { x: 190, y: 154 }
const invited: RoomVisit = { id: 'galley', point: seat, supper: 'join' }
const card = (s: State) => journalEntries(s).find(e => e.id === 'galley')!.body
const line = (s: State, room = invited) => {
  const action = fieldAction(s, room)
  if (action?.kind !== 'supper') throw new Error('Missing table response')
  return action
}

describe('Sit with me', () => {
  it('needs the guests for this visit, without taking another station or the exit', () => {
    const s = supper()
    expect(canOccupyInterior('galley', seat.x, seat.y)).toBe(true)
    expect(fieldAction(s, { id: 'galley', point: seat })).toBeUndefined()
    expect(line(s).label).toBe('Join Nova')
    expect(line(s).line).not.toMatch(/nine|Mirrorbell|Ila/)
    expect(line(s).next).toBeUndefined()
    expect(card(s)).toContain('table')
    for (const point of [...INTERIORS.galley.stations, ROOM_EXIT]) {
      expect(fieldAction(s, { ...invited, point })).toEqual(fieldAction(s, { id: 'galley', point }))
    }
    expect(fieldAction(s, { ...invited, point: { x: 172, y: 154 } })).toBeUndefined()
    expect(fieldAction(s, { ...invited, id: 'habitat' })).toBeUndefined()
    s.caravan.requests.tobin = 'accepted'
    expect(fieldAction(s, invited)).toBeUndefined()
  })

  it('distinguishes the ringing card from the cache without changing time or paying for a clue', () => {
    const s = supper()
    ledger(s)
    const before = structuredClone(s)
    expect(line(s).line).toContain('Mirrorbell')
    expect(line(s).next).toBeUndefined()
    expect(card(s)).toContain('Mirrorbell card')
    expect(s).toEqual(before)
    interact(s, { type: 'site-cache', id: 'longboat' })
    expect(s.sites.mirrorbell).toBe('charted')
    expect(s.logDays.mirrorbell).toBeUndefined()
    expect(card(s)).toContain('Mirrorbell cache')
    expect(card(s)).toMatch(/Jax.*1 Lumenleaf.*17:00.*19:30/)
    expect(line(s).next).toBeUndefined()
    s.time = 1170
    interact(s, { type: 'site-cache', id: 'mirrorbell' })
    expect(s.sites.mirrorbell).toBe('charted')
    expect(line(s).next).toBeUndefined()
  })

  it('invites a separate sixth beat only after both records and a real ringing, including a v41 return', () => {
    const s = supper()
    interact(s, { type: 'site-log', id: 'mirrorbell' })
    s.time = 1020
    s.inventory.crop = 1
    interact(s, { type: 'site-cache', id: 'mirrorbell' })
    expect(s.sites.mirrorbell).toBe('recovered')
    expect(line(s).line).not.toContain('Ila')
    ledger(s)
    const old = JSON.parse(exportPortableState(s))
    old.state.saveVersion = 41
    delete old.state.graveyardArcDay
    const back = importPortableState(JSON.stringify(old))!
    back.energy = 0
    const keep = structuredClone(back)
    const join = line(back)
    expect(join.line).toContain('five')
    expect(join.next).toBe('six')
    const answer = line(back, { ...invited, supper: join.next })
    expect(answer.key).not.toBe(join.key)
    expect(answer.label).toContain('Six')
    expect(answer.line).toContain('Nine')
    expect(answer.next).toBeUndefined()
    expect(back).toEqual(keep)
    delete back.logDays.fleetanchorage
    expect(line(back).line).not.toContain('Ila')
    expect(fieldAction(back, { ...invited, supper: 'six' })).toBeUndefined()
  })
})
