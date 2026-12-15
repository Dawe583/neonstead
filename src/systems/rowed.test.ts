import { describe, expect, it } from 'vitest'
import { SITES } from '../data/expedition'
import { fieldAction } from './fieldAction'
import { epilogueNextStop, journalEntries } from './journal'
import {
  cacheLockOpen, canOccupy, currentTarget, exportPortableState, importPortableState, interact, newState, storyTarget, world, type State,
} from './state'

function shore() {
  const s = newState()
  s.crew = { kael: 50, lyra: 50, jax: 50, nova: 50 }
  s.caravan.arrived = true
  s.story = 'arkOpen'
  interact(s, { type: 'ark', id: 'arkOpen' })
  return s
}

const note = (s: State) => journalEntries(s).find(e => e.id === 'rowed')
const at = (s: State, x: number, y: number) => {
  Object.assign(s, world({ x, y }))
  expect(canOccupy(s, s.x, s.y)).toBe(true)
  return currentTarget(s)
}
function read(s: State, id: 'tide' | 'fogwhistle' | 'fleetanchorage' | 'longboat') {
  const { x, y } = SITES[id].log
  const t = at(s, x, y)
  if (t?.type !== 'site-log' || t.id !== id) throw new Error('Missing record: ' + id)
  return interact(s, t)
}
function ready(s = shore()) {
  read(s, 'tide')
  interact(s, { type: 'site-cache', id: 'tide' })
  read(s, 'fogwhistle')
  return s
}
const pad = (s: State, x: number) => {
  const target = at(s, x, 88)
  if (target?.type !== 'sled') throw new Error('No sled at ' + x)
  return target
}
const restore = (s: State) => {
  const next = importPortableState(exportPortableState(s))
  expect(next).toEqual(s)
  return next!
}

describe('Tell Them We Rowed', () => {
  it('requires the epilogue, tide tables and actual tuning card, never the locked valve', () => {
    const s = shore()
    const original = epilogueNextStop(s)
    expect(note(s)?.body).toContain('Tidemark')
    read(s, 'tide')
    s.sites.fogwhistle = 'charted'
    expect(at(s, 81, 88)).toBeUndefined()
    expect(note(s)?.body).toContain('locker')
    expect(interact(s, { type: 'site-cache', id: 'tide' })).toContain('Fogwhistle')
    expect(at(s, 85, 88)).toBeUndefined()
    expect(note(s)?.body).toContain('tuning card')
    expect(read(s, 'fogwhistle')).toContain('lamp')
    expect(cacheLockOpen(s, 'fogwhistle')).toBe(false)
    expect(pad(s, 81).id).toBe('fleetanchorage')
    expect(pad(s, 85).id).toBe('longboat')
    expect(note(s)?.body).toContain('30 min')
    expect(note(s)?.body).toContain('60 min')
    expect(epilogueNextStop(s)).toEqual(original)
    expect(storyTarget(s)).toBeUndefined()
    s.story = 'arkOpen'
    expect(note(s)).toBeUndefined()
    expect(at(s, 81, 88)).toBeUndefined()
  })

  for (const [x, id, label, minutes] of [
    [81, 'fleetanchorage', 'Anchorage', 30],
    [85, 'longboat', 'Longboat', 60],
  ] as const) {
    it('takes the ' + label + ' route without collecting the record or locker', () => {
      const s = ready()
      s.energy = 0
      const t = pad(s, x)
      const cmd = fieldAction(s, undefined, t)
      expect(cmd?.label).toContain(label)
      expect(cmd?.label).toContain(minutes + ' min')
      const expected = restore(s)
      const log = SITES[id].log
      Object.assign(expected, world({ x: log.x, y: log.y + 2 }))
      expected.time += minutes
      expect(interact(s, t)).toContain('2 tiles north')
      expect(restore(s)).toEqual(expected)
      expect(canOccupy(s, s.x, s.y)).toBe(true)
      expect(currentTarget(s)).toBeUndefined()
      interact(s, t)
      expect(s).toEqual(expected)
      expect(note(s)?.body).toContain('2 tiles north')
      read(s, id)
      expect(s.sites[id]).toBe('charted')
      const { x: cx, y: cy } = SITES[id].cache
      const cache = at(s, cx, cy)
      if (cache?.type !== 'site-cache' || cache.id !== id) throw new Error('Missing locker')
      interact(s, cache)
      expect(restore(s).sites[id]).toBe('recovered')
      if (id === 'fleetanchorage') {
        expect(fieldAction(s, undefined, currentTarget(s))?.label).toContain('Rest until')
      } else {
        expect(s.sites.fleetanchorage).toBe('charted')
        expect(s.logDays.fleetanchorage).toBeUndefined()
        expect(s.sites.mirrorbell).toBe('charted')
        expect(s.sites.fogwhistle).toBe('charted')
      }
    })

    it('rejects ' + label + ' at midnight, on another pad or from a stale day', () => {
      const s = ready()
      s.time = 1440 - minutes - .25
      const t = pad(s, x)
      const open = fieldAction(s, undefined, t)
      const late = structuredClone(s)
      interact(late, t)
      expect(late.time).toBe(1439.75)
      const deny = () => {
        const before = restore(s)
        interact(s, t)
        expect(s).toEqual(before)
      }
      s.time += .25
      expect(fieldAction(s, undefined, currentTarget(s))?.key).not.toBe(open?.key)
      expect(fieldAction(s, undefined, currentTarget(s))?.label).toContain('closed')
      deny()
      s.time = 0
      s.day++
      expect(fieldAction(s, undefined, currentTarget(s))?.key).not.toBe(open?.key)
      deny()
      s.day--
      pad(s, x === 81 ? 85 : 81)
      deny()
      pad(s, x)
      delete s.logDays.fogwhistle
      deny()
    })
  }

  it('recognizes records already read when the last piece is the whistle card', () => {
    const s = shore()
    read(s, 'fleetanchorage')
    read(s, 'longboat')
    read(s, 'tide')
    interact(s, { type: 'site-cache', id: 'tide' })
    expect(note(s)?.meta).toBe('Optional')
    expect(read(s, 'fogwhistle')).toContain('She writes it nine times')
    expect(note(restore(s))?.meta).toBe('Recorded')
  })

  it('counts both voices in either order, including v41 and a chart that was already filled in', () => {
    for (const first of ['fleetanchorage', 'longboat'] as const) {
      const other = first === 'longboat' ? 'fleetanchorage' : 'longboat'
      const s = ready()
      s.sites[first] = 'charted'
      s.sites[other] = 'recovered'
      const legacy = JSON.parse(exportPortableState(s))
      legacy.state.saveVersion = 41
      delete legacy.state.graveyardArcDay
      const back = importPortableState(JSON.stringify(legacy))!
      expect(note(back)?.body).toContain('lamp')
      expect(read(back, first)).toContain('Mira')
      const saved = restore(back)
      expect(note(saved)?.meta).toContain('Optional')
      expect(read(saved, other)).toContain('She writes it nine times')
      expect(note(saved)?.meta).toContain('Recorded')
      expect(restore(saved).sites).toEqual(s.sites)
    }
  })
})
