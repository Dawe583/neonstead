import { expect, it } from 'vitest'
import { SITES } from '../data/expedition'
import { fieldAction } from '../systems/fieldAction'
import { currentTarget, interact, newState, tick, world } from '../systems/state'
import { FieldPointer } from './fieldPointer'

it.each([
  { id: 'tidemill', day: 1, time: 16 * 60 + 59, opens: true },
  { id: 'tidemill', day: 1, time: 19 * 60 + 29, opens: false },
  { id: 'fogwhistle', day: 2, time: 23 * 60 + 59, opens: true },
] as const)('cancels a held $id action as its lock changes after minute $time', ({ id, day, time, opens }) => {
  const s = newState()
  Object.assign(s, world(SITES[id].cache), { day, time })
  s.sites[id] = 'charted'
  s.inventory.alloy = 1
  s.crew.kael = 0
  const prompt = () => fieldAction(s, undefined, currentTarget(s))!
  const field = new FieldPointer()
  const before = prompt()
  field.down(1, 100, 100, 2, before.key, false)
  tick(s, 1 / 6) // one in-game minute
  const after = prompt()
  expect(field.up(1, 2, after.key)).toBe(false)
  expect(opens ? before.label : after.label).toMatch(/locked/i)
  expect(opens ? after.label : before.label).toMatch(/recover/i)

  field.down(1, 100, 100, 2, after.key, false)
  expect(field.up(1, 2, prompt().key)).toBe(true)
  interact(s, currentTarget(s)!)
  expect(s.sites[id]).toBe(opens ? 'recovered' : 'charted')
})
