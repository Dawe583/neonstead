import { describe, expect, it } from 'vitest'
import { fieldAction } from './fieldAction'
import { journalEntries } from './journal'
import {
  canOccupy, currentTarget, discover, exportPortableState, importPortableState, interact, newState,
  sheltersSecured, storyTarget, tick, world, type State,
} from './state'

function reload(s: State) {
  const restored = importPortableState(exportPortableState(s))
  expect(restored).toEqual(s)
  return restored!
}

function here(s: State, x: number, y: number) {
  Object.assign(s, world({ x, y }))
  expect(canOccupy(s, s.x, s.y)).toBe(true)
  discover(s)
  return fieldAction(s, undefined, currentTarget(s))
}

function use(s: State, x: number, y: number, label: string) {
  const field = here(s, x, y)
  if (field?.kind !== 'outside') throw new Error('No outside action at ' + [x, y])
  expect(field.label).toContain(label)
  return interact(s, field.target)
}

function dispatch() {
  const start = newState()
  use(start, 40, 30, 'Recruit Kael')
  use(start, 42, 33, 'Salvage wreck')
  use(start, 42, 26, 'Build Field Habitat')
  use(start, 45, 25, 'Recruit Nova')
  use(start, 38, 26, 'Salvage wreck')
  use(start, 50, 25, 'Build Water Condenser')
  use(start, 55, 26, 'Recruit Lyra')
  use(start, 56, 35, 'Recruit Jax')
  use(start, 57, 30, 'Salvage wreck')
  use(start, 55, 31, 'Build Signal Relay')
  use(start, 54, 30, 'Answer the signal')
  const s = reload(start)
  expect(s.story).toBe('triangulate')
  expect(use(s, 55, 29, 'Talk to Lyra')).toContain('maglev call sign')
  expect(use(s, 23, 16, 'Read the Glassline dispatch')).toContain('Ark evacuees')
  expect(s.discovered).toContain('ruins')
  return reload(s)
}

const stop = (s: State) => journalEntries(s).find(e => e.id === 'last-light')

describe('The 04:12 · Last Light Station', () => {
  it('lets the Warden skip the lead and complete the original one-Alloy delivery', () => {
    const s = dispatch()
    const before = s.inventory.alloy
    expect(storyTarget(s)).toMatchObject({ type: 'crew', id: 'kael' })
    use(s, 41, 30, 'Give 1 Alloy')
    expect(s.story).toBe('sample')
    expect(s.inventory.alloy).toBe(before - 1)
    expect(sheltersSecured(s)).toBe(false)
    expect(stop(s)).toBeUndefined()
    expect(here(s, 9, 20)).toBeUndefined()
  })

  it('tracks the optional board, gate and trolley, then secures one night at the actual Kael handoff', () => {
    let s = dispatch()
    expect(stop(s)).toMatchObject({ title: 'The 04:12 · Last Light Station', meta: 'Ch. 02 · Optional' })
    expect(stop(s)?.body).toContain('10 tiles west, 8 tiles north')
    expect(here(s, 9, 20)).toBeUndefined()
    use(s, 13, 8, 'Power the departure board')
    s = reload(s)
    expect(stop(s)?.body).toContain('5 tiles west, 1 tile south')
    expect(here(s, 9, 20)).toBeUndefined()
    const alloy = s.inventory.alloy
    expect(use(s, 8, 9, 'Recover hidden cache')).toContain('Tunnel B')
    s = reload(s)
    expect(stop(s)?.body).toContain('1 tile east, 10 tiles south')
    expect(s.inventory.alloy).toBe(alloy + 1)
    expect(here(s, 8, 9)).toBeUndefined()
    const beforeRide = structuredClone(s)
    use(s, 9, 20, 'Ride trolley to camp · 20 min')
    expect(s).toEqual({ ...beforeRide, ...world({ x: 46, y: 29 }), time: beforeRide.time + 20 })
    s = reload(s)
    expect(stop(s)?.body).toContain('1 Alloy')
    expect(stop(s)?.body).not.toContain('trolley')
    expect(sheltersSecured(s)).toBe(false)
    const control = structuredClone(s)
    delete control.sites.station
    for (const run of [control, s]) use(run, 41, 30, 'Give 1 Alloy')
    expect(s.inventory.alloy).toBe(alloy)
    expect(s.caravan.arrived).toBe(true)
    expect(s.story).toBe('sample')
    expect(sheltersSecured(reload(s))).toBe(true)
    expect(stop(s)).toBeUndefined()
    for (const run of [control, s]) use(run, 46, 31, 'Rest until morning')
    expect(s.inventory.crop).toBe(control.inventory.crop + 1)
    expect(s.xp).toBe(control.xp + 30)
    expect(sheltersSecured(s)).toBe(false)
    expect(here(s, 9, 20)).toBeUndefined()
  })

  it('keeps the gate optional even after powering the board, with no free shutters for a partial lead', () => {
    const s = dispatch()
    use(s, 13, 8, 'Power the departure board')
    expect(storyTarget(s)).toMatchObject({ type: 'crew', id: 'kael' })
    use(s, 41, 30, 'Give 1 Alloy')
    expect(sheltersSecured(s)).toBe(false)
    expect(s.story).toBe('sample')
    use(s, 8, 9, 'Recover hidden cache')
    expect(here(s, 9, 20)).toBeUndefined()
    expect(sheltersSecured(s)).toBe(false)
  })

  it('honours an old discovery, crosses midnight without energy and rejects replay from camp', () => {
    const old = JSON.parse(exportPortableState(dispatch()))
    old.state.saveVersion = 41
    delete old.state.graveyardArcDay
    old.state.sites.station = 'recovered'
    const s = importPortableState(JSON.stringify(old))!
    expect(s.graveyardArcDay).toBe(0)
    s.time = 1435
    s.energy = 0
    const ride = here(s, 9, 20)
    if (ride?.kind !== 'outside') throw new Error('Missing relief trolley')
    const clockControl = structuredClone(s)
    tick(clockControl, 20 / 6)
    interact(s, ride.target)
    expect(s).toEqual({ ...clockControl, ...world({ x: 46, y: 29 }) })
    expect(s).toMatchObject({ day: 2, time: 15, energy: 0 })
    expect(s.maglevRideDay).toBe(0)
    const after = reload(s)
    interact(s, ride.target)
    expect(s).toEqual(after)
    use(s, 41, 30, 'Give 1 Alloy')
    expect(s.story).toBe('sample')
  })
})
