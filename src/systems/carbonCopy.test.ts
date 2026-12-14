import { describe, expect, it } from 'vitest'
import { CHAPTERS } from '../data/story'
import { fieldAction } from './fieldAction'
import { journalEntries } from './journal'
import {
  canOccupy, currentTarget, discover, exportPortableState, importPortableState, interact, newState,
  storyTarget, tick, world, type Action, type State,
} from './state'

function restore(s: State) {
  const back = importPortableState(exportPortableState(s))
  expect(back).toEqual(s)
  return back!
}

function here(s: State, x: number, y: number) {
  Object.assign(s, world({ x, y }))
  expect(canOccupy(s, s.x, s.y)).toBe(true)
  discover(s)
  return fieldAction(s, undefined, currentTarget(s))
}

function use(s: State, x: number, y: number, label: string) {
  const f = here(s, x, y)
  if (f?.kind !== 'outside') throw new Error('Missing field action at ' + [x, y])
  expect(f.label).toContain(label)
  return interact(s, f.target)
}

function atVault() {
  const s = newState()
  const run: Action[] = [
    { type: 'crew', id: 'kael' }, { type: 'salvage', id: 0 }, { type: 'build', id: 'habitat' },
    { type: 'crew', id: 'nova' }, { type: 'salvage', id: 1 }, { type: 'build', id: 'condenser' },
    { type: 'crew', id: 'lyra' }, { type: 'crew', id: 'jax' }, { type: 'salvage', id: 2 },
    { type: 'build', id: 'relay' }, { type: 'activate' }, { type: 'crew', id: 'lyra' },
    { type: 'archive', id: 'glassline' }, { type: 'salvage', id: 3 }, { type: 'crew', id: 'kael' },
    { type: 'camp' }, { type: 'crop' }, { type: 'crop' }, { type: 'crop' }, { type: 'camp' },
    { type: 'crop' }, { type: 'crew', id: 'nova' },
  ]
  for (const action of run) interact(s, action)
  expect(s.story).toBe('vault')
  return restore(s)
}

const note = (s: State) => journalEntries(s).find(e => e.id === 'carbon-copy')

describe('The Carbon Copy', () => {
  it('keeps the original roll call and crew objective without visiting Fernwake', () => {
    const s = atVault()
    expect(note(s)).toBeUndefined()
    use(s, 21, 39, 'Read the Vault recorder')
    expect(storyTarget(s)).toMatchObject({ type: 'activate', x: 55, y: 30 })
    expect(here(s, 11, 54)).toBeUndefined()
    expect(use(s, 54, 31, 'Send the Ark’s roll call')).toBe(CHAPTERS[3].ending)
    expect(note(s)).toBeUndefined()
    expect(storyTarget(restore(s))).toMatchObject({ type: 'crew', id: 'lyra' })
  })

  it('finds Pip’s chosen name in two steps and sends from the west dome only once', () => {
    let s = atVault()
    expect(use(s, 21, 39, 'Read the Vault recorder')).toContain('Philippa')
    s = restore(s)
    expect(note(s)?.body).toContain('1 tile west, 27 tiles south')
    expect(note(s)?.body).not.toContain('Pip')
    expect(use(s, 20, 66, 'Cycle the nursery airlock')).toContain('Nova')
    expect(here(s, 11, 54)).toBeUndefined()
    s = restore(s)
    here(s, 20, 66)
    expect(note(s)?.body).toContain('5 tiles west, 2 tiles south')
    expect(note(s)?.body).not.toContain('Pip')
    const before = structuredClone(s.inventory)
    expect(use(s, 15, 68, 'Recover hidden cache')).toContain('Pip')
    expect(s.inventory).toEqual({ ...before, crop: before.crop + 2, seed: before.seed + 2 })
    expect(note(s)?.body).toContain('4 tiles west, 15 tiles north')
    expect(here(s, 15, 68)).toBeUndefined()
    s = restore(s)
    const field = here(s, 11, 54)
    if (field?.kind !== 'outside') throw new Error('No ward desk')
    expect(field.label).toContain('Send roll call')
    const normal = structuredClone(s)
    expect(use(normal, 54, 31, 'Send the Ark’s roll call')).toBe(CHAPTERS[3].ending)
    const result = interact(s, field.target)
    expect(result).toContain('PIP!')
    expect(result).toContain('WE COUNTED THEM TOO')
    expect(s).toEqual({ ...normal, ...world({ x: 11, y: 54 }) })
    expect(s.story).toBe('secondSignal')
    expect(note(s)).toBeUndefined()
    const done = restore(s)
    interact(s, field.target)
    expect(s).toEqual(done)
    expect(here(s, 11, 54)).toBeUndefined()
  })

  it('resumes pre-charted and recovered sites, rejecting stale sends and missing relay', () => {
    const s = atVault()
    use(s, 20, 66, 'Cycle the nursery airlock')
    expect(note(s)).toBeUndefined()
    const early = restore(s)
    use(early, 21, 39, 'Read the Vault recorder')
    expect(note(early)?.body).toContain('planter')
    use(s, 15, 68, 'Recover hidden cache')
    expect(here(s, 11, 54)).toBeUndefined()
    const old = JSON.parse(exportPortableState(s))
    old.state.saveVersion = 41
    delete old.state.graveyardArcDay
    const back = importPortableState(JSON.stringify(old))!
    expect(use(back, 21, 39, 'Read the Vault recorder')).toContain('Pip')
    expect(note(back)?.body).toContain('west dome')
    const field = here(back, 11, 54)
    if (field?.kind !== 'outside') throw new Error('No ward desk after migration')
    here(back, 54, 31)
    const safe = structuredClone(back)
    interact(back, field.target)
    expect(back).toEqual(safe)
    back.structures = back.structures.filter(id => id !== 'relay')
    expect(here(back, 11, 54)).toBeUndefined()
    const offline = structuredClone(back)
    interact(back, field.target)
    expect(back).toEqual(offline)
  })

  it('uses the same energy rule as the relay, including midnight and Jax’s perk', () => {
    const s = atVault()
    use(s, 21, 39, 'Read the Vault recorder')
    use(s, 20, 66, 'Cycle the nursery airlock')
    use(s, 15, 68, 'Recover hidden cache')
    s.time = 1439
    s.energy = 0
    s.crew.jax = 0
    tick(s, 1)
    const exhausted = restore(s)
    const field = here(exhausted, 11, 54)
    if (field?.kind !== 'outside') throw new Error('Missing desk status')
    expect(field.label).toContain('1 energy')
    const unchanged = structuredClone(exhausted)
    expect(interact(exhausted, field.target)).toContain('energy')
    expect(exhausted).toEqual(unchanged)
    for (const [jax, energy] of [[0, 1], [60, 0]]) {
      const z = restore(exhausted)
      z.crew.jax = jax
      z.energy = energy
      const clock = z.time
      const xp = z.xp
      expect(use(z, 11, 54, 'Send roll call')).toContain('PIP!')
      expect(z.time).toBe(clock)
      expect(z.energy).toBe(0)
      expect(z.xp).toBe(xp + 100)
    }
  })
})
