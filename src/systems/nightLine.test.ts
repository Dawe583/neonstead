import { describe, expect, it } from 'vitest'
import { CHAPTERS } from '../data/story'
import { terrain } from '../data/world'
import { fieldAction } from './fieldAction'
import { journalEntries } from './journal'
import {
  canOccupy, currentTarget, exportPortableState, importPortableState, interact, newState,
  storyTarget, tick, world, type State,
} from './state'

function shore() {
  const s = newState()
  s.structures.push('relay')
  s.crew = { kael: 100, lyra: 100, jax: 100, nova: 100 }
  s.story = 'secondSignal'
  interact(s, { type: 'crew', id: 'lyra' })
  return s
}

function restore(s: State) {
  const back = importPortableState(exportPortableState(s))
  expect(back).toEqual(s)
  return back!
}

function here(s: State, x: number, y: number) {
  Object.assign(s, world({ x, y }))
  expect(canOccupy(s, s.x, s.y)).toBe(true)
  return fieldAction(s, undefined, currentTarget(s))
}

function stop(s: State, x: number, y: number) {
  const action = here(s, x, y)
  if (action?.kind !== 'outside') throw new Error('No dry contact at ' + [x, y])
  return action
}

const note = (s: State) => journalEntries(s).find(e => e.id === 'night-line')
const station = (s: State) => fieldAction(s, { id: 'relay', point: { x: 128, y: 101 } })!
const decode = (s: State) => interact(s, stop(s, 75, 36).target)

describe('The Night Line', () => {
  it('points to dry land, not the drowned beacon, and leaves Jax and both endings unchanged', () => {
    const s = shore()
    expect(note(s)).toBeUndefined()
    expect(here(s, 78, 50)).toBeUndefined()
    expect(terrain(82, 50)).toBe('water')
    expect(decode(s)).toContain('Ila')
    expect(note(s)?.body).toContain('3 tiles east, 14 tiles south')
    expect(note(s)?.body).toContain('4 south')
    expect(note(s)?.body).toContain('4 east')
    for (let i = 0; i <= 4; i++) {
      here(s, 78, 50 + i)
      here(s, 78 + i, 54)
    }
    expect(stop(s, 75, 47).target).toMatchObject({ type: 'salvage', id: 7 })
    expect(storyTarget(s)).toMatchObject({ type: 'crew', id: 'jax' })
    expect(s.inventory.circuit).toBe(0)
    interact(s, { type: 'crew', id: 'jax' })
    expect(note(s)).toBeUndefined()
    expect(here(s, 82, 54)).toBeUndefined()
    expect(s.tunedDay).toBe(0)
    interact(s, { type: 'archive', id: 'sunspoke' })
    expect(interact(s, { type: 'crew', id: 'kael' })).toBe(CHAPTERS[4].ending)
    interact(s, { type: 'crew', id: 'nova' })
    interact(s, { type: 'ark', id: 'arkPower' })
    interact(s, { type: 'ark', id: 'arkManifest' })
    expect(interact(s, { type: 'ark', id: 'arkOpen' })).toBe(CHAPTERS[5].ending)
    expect(restore(s).story).toBe('epilogue')
  })

  it('can haul a coil for exactly the normal daily tune, including the shared cooldown', () => {
    const s = shore()
    decode(s)
    const reel = stop(s, 78, 50)
    expect(reel.label).toContain('1 Circuit')
    expect(station(s).label).toMatch(/daily tune/i)
    const camp = structuredClone(s)
    interact(camp, { type: 'tune' })
    expect(interact(s, reel.target)).toContain('mittens')
    expect(s).toEqual(camp)
    expect(station(s).label).toContain('already tuned')
    const used = restore(s)
    expect(note(used)?.body).toContain('tomorrow')
    expect(stop(used, 82, 54).label).toContain('already tuned')
    const before = structuredClone(used)
    interact(used, currentTarget(used)!)
    interact(used, { type: 'tune' })
    expect(used).toEqual(before)
  })

  it('can spend the same tune listening with Ila instead of taking a Circuit', () => {
    const s = shore()
    decode(s)
    s.energy = 0
    const horn = stop(s, 82, 54)
    expect(horn.label).toContain('30 XP')
    expect(horn.label).toMatch(/daily tune/i)
    const normal = structuredClone(s)
    interact(normal, { type: 'tune' })
    const before = structuredClone(s)
    expect(interact(s, horn.target)).toContain('Six!')
    expect(s).toEqual({
      ...before, tunedDay: s.day, xp: before.xp + 30,
      crew: { kael: 170, nova: 170, jax: 170, lyra: 175 },
    })
    expect(restore(s).inventory.circuit).toBe(0)
    expect(storyTarget(s)).toEqual(storyTarget(normal))
    const after = structuredClone(s)
    interact(s, horn.target)
    interact(s, { type: 'tune' })
    expect(s).toEqual(after)
  })

  it('honours a tune from an earlier save, and requires a fresh choice on a new day', () => {
    const s = shore()
    interact(s, { type: 'tune' })
    expect(decode(s)).toContain('tomorrow')
    s.time = 1439
    const old = JSON.parse(exportPortableState(s))
    old.state.saveVersion = 41
    delete old.state.graveyardArcDay
    const back = importPortableState(JSON.stringify(old))!
    const spent = stop(back, 82, 54)
    expect(spent.label).toContain('already tuned')
    tick(back, 1)
    const fresh = stop(back, 82, 54)
    expect(fresh.key).not.toBe(spent.key)
    const before = structuredClone(back)
    interact(back, spent.target)
    expect(back).toEqual(before)
    interact(back, fresh.target)
    expect(restore(back)).toMatchObject({ day: 2, time: 5, xp: before.xp + 30, tunedDay: 2 })
    expect(back.inventory.circuit).toBe(before.inventory.circuit)
  })

  it('rejects a stale choice at another stop, after Jax, or without a relay', () => {
    const s = shore()
    decode(s)
    const horn = stop(s, 82, 54)
    const reel = stop(s, 78, 50)
    expect(reel.key).not.toBe(horn.key)
    const before = structuredClone(s)
    interact(s, horn.target)
    expect(s).toEqual(before)
    s.structures = []
    expect(here(s, 78, 50)).toBeUndefined()
    expect(note(s)).toBeUndefined()
    const offline = structuredClone(s)
    interact(s, reel.target)
    expect(s).toEqual(offline)
    s.structures.push('relay')
    interact(s, { type: 'crew', id: 'jax' })
    const closed = structuredClone(s)
    interact(s, reel.target)
    expect(s).toEqual(closed)
  })

  it('does not turn a valid near-cap save into an unreadable one or spend its tune', () => {
    for (const limit of ['inventory', 'player', 'crew']) {
      const s = shore()
      decode(s)
      if (limit === 'inventory') s.inventory.circuit = 9999
      if (limit === 'player') s.xp = 999980
      if (limit === 'crew') s.crew.lyra = 999970
      const choice = limit === 'inventory' ? stop(s, 78, 50) : stop(s, 82, 54)
      const before = restore(s)
      interact(s, choice.target)
      expect(restore(s)).toEqual(before)
    }
  })
})
