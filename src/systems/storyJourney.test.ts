import { describe, expect, it } from 'vitest'
import { epilogueNextStop, journalEntries } from './journal'
import { inspectPortableSave } from './saveFiles'
import {
  canOccupy,
  caravanArrived,
  chapter,
  currentTarget,
  exportPortableState,
  interact,
  newState,
  objective,
  storyTarget,
  world,
} from './state'
import type { State } from './state'

function reloadViaPortableSave(s: State): State {
  const inspected = inspectPortableSave(exportPortableState(s))
  expect(inspected.ok).toBe(true)
  if (!inspected.ok) throw new Error(`Save round-trip failed: ${inspected.reason}`)
  expect(inspected.preview.day).toBe(s.day)
  expect(inspected.preview.chapter).toBe(chapter(s))
  expect(inspected.preview.story).toBe(s.story)
  return inspected.state
}

function advanceAtStoryTarget(s: State, expectedFragment: string) {
  const target = storyTarget(s)
  expect(target).toBeDefined()
  const point = [target!, { x: target!.x, y: target!.y + 1 }, { x: target!.x, y: target!.y - 1 }]
    .map(world)
    .find(p => canOccupy(s, p.x, p.y))
  expect(point).toBeDefined()
  Object.assign(s, point)
  expect(currentTarget(s)).toEqual(target)
  const text = interact(s, currentTarget(s)!)
  expect(text).toContain(expectedFragment)
  return text
}

describe('deterministic 5-chapter story journey', () => {
  it('completes Chapters 1 through 5 into free-play epilogue using real interactions and save round-trips', () => {
    let s = newState()

    // Chapter 1: recruit crew, salvage wrecks, build Habitat, Condenser, Relay, answer first signal
    interact(s, { type: 'crew', id: 'kael' })
    interact(s, { type: 'salvage', id: 0 })
    interact(s, { type: 'build', id: 'habitat' })
    interact(s, { type: 'crew', id: 'nova' })
    interact(s, { type: 'salvage', id: 1 })
    interact(s, { type: 'build', id: 'condenser' })
    interact(s, { type: 'crew', id: 'lyra' })
    interact(s, { type: 'crew', id: 'jax' })
    interact(s, { type: 'salvage', id: 2 })
    interact(s, { type: 'build', id: 'relay' })
    expect(chapter(s)).toBe(1)
    expect(interact(s, { type: 'activate' })).toMatch(/we saw your light/i)
    expect(chapter(s)).toBe(2)
    expect(Object.keys(s.crew).sort()).toEqual(['jax', 'kael', 'lyra', 'nova'])

    s = reloadViaPortableSave(s)
    expect(journalEntries(s).filter(e => e.kind === 'chapter').map(e => e.id)).toEqual(['chapter-1'])

    // Chapter 2: triangulate with Lyra, read Glassline archive, shelter caravan with Kael
    expect(interact(s, { type: 'crew', id: 'lyra' })).toContain('maglev call sign')
    advanceAtStoryTarget(s, 'Ark evacuees')
    interact(s, { type: 'salvage', id: 3 })
    interact(s, { type: 'crew', id: 'kael' })
    expect(chapter(s)).toBe(3)
    expect(caravanArrived(s)).toBe(true)

    s = reloadViaPortableSave(s)
    expect(caravanArrived(s)).toBe(true)
    expect(journalEntries(s).filter(e => e.kind === 'chapter').map(e => e.id)).toEqual(['chapter-1', 'chapter-2'])

    // Chapter 3: grow Lumenleaf sample, calibrate with Nova, read Verdant Vault archive, send roll call
    interact(s, { type: 'crew', id: 'nova' })
    interact(s, { type: 'camp' })
    interact(s, { type: 'crop' }) // till
    interact(s, { type: 'crop' }) // plant
    interact(s, { type: 'crop' }) // water
    interact(s, { type: 'camp' }) // advance dawn
    interact(s, { type: 'crop' }) // harvest
    expect(interact(s, { type: 'crew', id: 'nova' })).toContain('calibration')
    advanceAtStoryTarget(s, 'I cut the main aerial')
    expect(interact(s, { type: 'activate' })).toContain('forty-seven cabin lights')
    expect(chapter(s)).toBe(4)

    s = reloadViaPortableSave(s)
    expect(journalEntries(s).filter(e => e.kind === 'chapter').map(e => e.id)).toEqual(['chapter-1', 'chapter-2', 'chapter-3'])

    // Chapter 4: trace second signal across Ion Coast and Copper Expanse
    advanceAtStoryTarget(s, 'three-breath gap')
    advanceAtStoryTarget(s, 'wiring map')
    advanceAtStoryTarget(s, 'Sunspoke regulator')
    advanceAtStoryTarget(s, 'crooked arrow')
    advanceAtStoryTarget(s, 'She left us a way in')
    expect(chapter(s)).toBe(5)

    s = reloadViaPortableSave(s)
    expect(journalEntries(s).filter(e => e.kind === 'chapter').map(e => e.id)).toEqual([
      'chapter-1',
      'chapter-2',
      'chapter-3',
      'chapter-4',
    ])

    // Chapter 5: board the Ark — power, manifest, gangway → freeplay epilogue
    advanceAtStoryTarget(s, 'Power first, names second, hatch last')
    advanceAtStoryTarget(s, '47 PASSENGERS MARKED ABSENT')
    advanceAtStoryTarget(s, 'ALL PASSENGERS ACCOUNTED FOR')
    advanceAtStoryTarget(s, 'the ship’s lights')
    expect(s.story).toBe('epilogue')
    expect(objective(s)).toContain('Epilogue:')
    expect(storyTarget(s)).toBeUndefined()

    // Reload in epilogue and verify all 5 chapter endings + actionable next stop
    s = reloadViaPortableSave(s)
    const entries = journalEntries(s)
    expect(entries.filter(e => e.kind === 'chapter').map(e => e.id)).toEqual([
      'chapter-1',
      'chapter-2',
      'chapter-3',
      'chapter-4',
      'chapter-5',
    ])
    expect(epilogueNextStop(s)).toMatchObject({ category: 'ark', meta: 'Epilogue · Ark restoration' })
    expect(entries.some(e => e.id === 'epilogue-next-stop')).toBe(true)
  })
})
