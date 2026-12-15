import { describe, expect, it } from 'vitest'
import { fieldAction } from './fieldAction'
import { epilogueNextStop, journalEntries } from './journal'
import { footwayOpen, shoreProgress } from './shoreSurvey'
import {
  canOccupy, currentTarget, exportPortableState, importPortableState, interact, newState, storyTarget, world,
  type Point, type State,
} from './state'

const south = { x: 286, y: 107 }, bench = { x: 293, y: 109 }
const standard = { x: 301, y: 107 }, east = { x: 305, y: 108 }
const northPath = [bench, { x: 295, y: 109 }, { x: 295, y: 107 }, standard, { x: 305, y: 107 }, east]
const southPath = [east, { x: 305, y: 114 }, { x: 295, y: 114 }, { x: 295, y: 109 }, bench]
const approach = [south, { x: 293, y: 107 }, bench]
const toStandard = northPath.slice(0, 4)
const between = northPath.slice(3)
const found = (s: State) => journalEntries(s).find(e => e.id === 'wall-copy')
const prompt = (s: State) => fieldAction(s, undefined, currentTarget(s))
const place = (s: State, p: Point) => Object.assign(s, world(p))
const omitCopy = ({ shoreSurvey: _, ...s }: State) => s

function fixture(): State {
  const s = newState()
  s.story = 'epilogue'
  s.crew = { kael: 65, nova: 65, lyra: 65, jax: 65 }
  s.sites = { verdantwall: 'recovered', countinghouse: 'recovered', pumphouse: 'recovered', caravanrest: 'recovered' }
  s.discovered = ['flats', 'coast', 'strand']
  s.logDays.verdantwall = 9
  s.day = 10
  s.time = 18 * 60 + 47
  s.shoreSurvey = { v: 1, stage: 'done', marks: 7 }
  return place(s, south)
}

function portable(s: State) {
  const restored = importPortableState(exportPortableState(s))
  expect(restored).toEqual(s)
  return restored!
}

function walk(s: State, route: readonly Point[]) {
  let [{ x, y }] = route
  expect({ x: s.x, y: s.y }).toEqual(world({ x, y }))
  for (const p of route.slice(1)) {
    expect(x === p.x || y === p.y).toBe(true)
    while (x !== p.x || y !== p.y) {
      x += Math.sign(p.x - x)
      y += Math.sign(p.y - y)
      const position = world({ x, y })
      expect(canOccupy(s, position.x, position.y), `${x},${y}`).toBe(true)
      Object.assign(s, position)
    }
  }
}

function action(s: State, label: string) {
  const a = prompt(s)
  expect(a?.kind).toBe('outside')
  expect(a?.label).toBe(label)
  if (a?.kind !== 'outside') throw new Error(`No outside action: ${label}`)
  expect(a.target.type).toBe('shore-survey')
  return a.target
}

function act(s: State, label: string) {
  const before = structuredClone(s)
  const nextStop = epilogueNextStop(s), story = storyTarget(s)
  const letters: string[] = []
  const line = interact(s, action(s, label), cue => letters.push(cue))
  expect(letters).toEqual(['talk'])
  expect(omitCopy(s)).toEqual(omitCopy(before))
  expect(shoreProgress(s)).toEqual({ v: 1, stage: 'done', marks: 7 })
  expect(epilogueNextStop(s)).toEqual(nextStop)
  expect(storyTarget(s)).toEqual(story)
  return line
}

describe('The Other Side of the Line · field route and lasting choice', () => {
  it.each([
    { order: 'standard', outcome: 'survey' },
    { order: 'standard', outcome: 'keeper' },
    { order: 'east', outcome: 'survey' },
    { order: 'east', outcome: 'keeper' },
  ] as const)('compares in $order order, switches drafts and files the $outcome copy', ({ order, outcome }) => {
    const starting = fixture()
    starting.time = order === 'standard' ? 329 : 1439
    let s = portable(starting)
    expect(found(s)?.body).toEqual(expect.stringMatching(/Renn.*bench/))
    const honest = journalEntries(s).find(e => e.id === 'honest-marker')
    const atStandard = order === 'standard'
    const survey = outcome === 'survey'
    const name = survey ? 'Survey Copy' : 'Keeper’s Note'
    const alternateName = survey ? 'Keeper’s Note' : 'Survey Copy'
    const placeOfChoice = survey ? standard : east
    walk(s, approach)
    expect(act(s, 'Ask about the blank')).toMatch(/not counted/)
    s = portable(s)
    walk(s, atStandard ? toStandard : [...southPath].reverse())
    expect(act(s, atStandard ? 'Read the green standard' : 'Inspect the east edge')).toMatch(atStandard ? /last planted row/ : /past the last/)
    expect(found(s)?.meta).not.toContain('Recorded')
    expect(prompt(s)).toBeUndefined()
    s = portable(s)
    walk(s, atStandard ? between : [...between].reverse())
    expect(act(s, atStandard ? 'Inspect the east edge' : 'Read the green standard')).toMatch(/two drafts/)
    s = portable(s)

    // Start by selecting the opposite edition, preview it at the bench, and
    // change your mind. The second draft must get its own preview and seal.
    if (atStandard === !survey) walk(s, atStandard ? [...between].reverse() : between)
    const alternateAtStandard = !survey
    expect(act(s, 'Draft ' + alternateName)).toMatch(/Not filed/)
    expect(found(s)?.body).toContain(alternateName)
    s = portable(s)
    walk(s, alternateAtStandard ? [...toStandard].reverse() : southPath)
    expect(act(s, 'Preview ' + alternateName)).toMatch(/public sheet/)
    s = portable(s)
    const stale = action(s, 'File ' + alternateName)
    walk(s, survey ? toStandard : [...southPath].reverse())
    expect({ x: s.x, y: s.y }).toEqual(world(placeOfChoice))
    expect(act(s, 'Draft ' + name)).toMatch(/Not filed/)
    s = portable(s)
    walk(s, survey ? [...toStandard].reverse() : southPath)
    const before = structuredClone(s)
    expect(interact(s, stale)).toMatch(/has changed/)
    expect(s).toEqual(before)
    expect(act(s, 'Preview ' + name)).toMatch(survey ? /repeat the count/ : /leave the edge clear/i)
    s = portable(s)
    const file = action(s, 'File ' + name)
    expect(act(s, 'File ' + name)).toContain('Filed: ' + name)
    s = portable(s)
    expect(interact(s, file)).toMatch(/has changed/)
    expect(found(s)).toMatchObject({ meta: 'Recorded · Ion Coast' })
    expect(found(s)?.body).toContain(name)
    expect(journalEntries(s).find(e => e.id === 'honest-marker')).toEqual(honest)

    const filed = structuredClone(s.shoreSurvey)
    expect(act(s, 'Ask Renn about the filed copy')).toMatch(survey ? /where they stood/ : /coordinates off/)
    walk(s, survey ? toStandard : [...southPath].reverse())
    const followup = survey ? 'Recheck the survey line' : 'Read the keeper’s margin'
    expect(act(s, followup)).toMatch(survey ? /align the pennant/ : /leave the pale tips/)
    s = portable(s)
    expect(act(s, followup)).toMatch(survey ? /unchecked/ : /let the next keeper/i)
    expect(s.shoreSurvey).toEqual(filed)
    walk(s, survey ? between : [...between].reverse())
    expect(prompt(s)).toBeUndefined()
    walk(s, survey ? southPath : [...toStandard].reverse())
    walk(s, [...approach].reverse())
    expect({ x: s.x, y: s.y }).toEqual(world(south))
    expect(footwayOpen(s)).toBe(true)
  })

  it('offers the new story only after walking the original Wall and Renn route to the signed-off landing', () => {
    let s = fixture()
    delete s.sites.verdantwall
    delete s.logDays.verdantwall
    delete s.shoreSurvey
    const wallLog = { x: 297, y: 108 }, wallCache = { x: 303, y: 112 }
    const point = (x: number, y: number) => ({ x, y })
    const step = (label: string) => {
      const target = prompt(s)
      expect(target?.label).toBe(label)
      if (target?.kind !== 'outside') throw new Error(`No field action: ${label}`)
      return interact(s, target.target)
    }
    place(s, wallLog)
    step("Read the warden-general's seal")
    walk(s, [wallLog, point(303, 108), wallCache])
    expect(found(s)).toBeUndefined()
    for (const proof of ['countinghouse', 'pumphouse', 'caravanrest'] as const) {
      const failed = structuredClone(s)
      failed.sites[proof] = 'charted'
      const cache = currentTarget(failed)!
      expect(cache.type).toBe('site-cache')
      interact(failed, cache)
      expect(failed.sites.verdantwall).toBe('charted')
      expect(found(failed)).toBeUndefined()
    }
    expect(step('Recover hidden cache')).toContain('seed vault')
    walk(s, [wallCache, point(293, 112), bench])
    step('Take the survey slate')
    walk(s, [bench, point(293, 112), point(286, 112)])
    step('Compare the lower gauge')
    walk(s, [point(286, 112), south])
    step('Check the witness nail')
    walk(s, [south, point(286, 105), point(291, 105), point(291, 100), point(286, 100), point(286, 98)])
    step('Sight the stone cut')
    walk(s, [point(286, 98), point(286, 100), point(291, 100), point(291, 111), point(290, 111)])
    step('Turn sight: Lower to Middle')
    step('Turn sight: Middle to Upper')
    walk(s, [point(290, 111), point(293, 111), bench])
    step('Check sight: Upper')
    step('Open Public Footway')
    walk(s, [bench, point(291, 109), point(291, 100), point(284, 100), point(284, 104)])
    step('Plant the through sign')
    walk(s, [point(284, 104), point(284, 107), south])
    s = portable(s)
    expect(found(s)).toBeUndefined()
    step('Sign off at the south landing')
    s = portable(s)
    expect(found(s)?.body).toContain('Renn’s bench')
    walk(s, approach)
    expect(prompt(s)?.label).toBe('Ask about the blank')
  })

  it('keeps a save without Nova readable and preserves a sibling extension field through filing', () => {
    const s = fixture()
    delete s.crew.nova
    s.shoreSurvey = { v: 1, stage: 'done', marks: 7, wallCopy: 'keeper-preview', futureField: 'keep' }
    const restore = portable(place(s, bench))
    expect(act(restore, 'File Keeper’s Note')).toContain('Filed: Keeper’s Note')
    expect(restore.shoreSurvey).toEqual({ v: 1, stage: 'done', marks: 7, wallCopy: 'keeper-filed', futureField: 'keep' })
    walk(restore, [...southPath].reverse())
    expect(act(portable(restore), 'Read the keeper’s margin')).toMatch(/^The keeper’s margin/)
  })

  it('starts on an old completed v42 save without changing the old proof or counts on load', () => {
    const s = portable(fixture())
    expect(s.shoreSurvey).toEqual({ v: 1, stage: 'done', marks: 7 })
    expect(found(s)?.meta).toBe('Optional · Ion Coast')
    expect(prompt(place(s, bench))?.label).toBe('Ask about the blank')
  })

  it('leaves v41 migration and v42 saves without the optional marker in the original survey', () => {
    for (const version of [41, 42]) {
      const s = fixture()
      delete s.shoreSurvey
      const { graveyardArcDay: _, ...v41 } = s
      const older = version === 41 ? { ...v41, saveVersion: 41 } as State : s
      const restored = importPortableState(exportPortableState(older))!
      expect(restored.saveVersion).toBe(42)
      expect(Object.hasOwn(restored, 'shoreSurvey')).toBe(false)
      expect(found(restored)).toBeUndefined()
      expect(prompt(place(restored, bench))?.label).toBe('Take the survey slate')
      expect(footwayOpen(restored)).toBe(false)
    }
  })

  it.each([
    { stage: { v: 1, stage: 'survey', marks: 1 }, deck: false },
    { stage: { v: 1, stage: 'aligned', marks: 7 }, deck: false },
    { stage: { v: 1, stage: 'open', marks: 7 }, deck: true },
    { stage: { v: 1, stage: 'signed', marks: 7 }, deck: true },
    { stage: { v: 1, stage: 'done', marks: 6 }, deck: false },
    { stage: { v: 2, stage: 'done', marks: 7 }, deck: false },
    { stage: { v: 1, stage: 'done', marks: 7, wallCopy: 'unstarted' }, deck: true },
    { stage: { v: 1, stage: 'done', marks: 7, wallCopy: { phase: 'survey-filed' } }, deck: true },
    { stage: { v: 1, stage: 'done', marks: 7, wallCopy: '__proto__' }, deck: true },
    { stage: { v: 1, stage: 'done', marks: 7, wallCopy: null }, deck: true },
  ])('does not disclose the copy on invalid or incomplete saves ($stage.stage / $deck)', ({ stage, deck }) => {
    let s = fixture()
    s.shoreSurvey = stage
    s = portable(s)
    expect(found(s)).toBeUndefined()
    expect(footwayOpen(s)).toBe(deck)
    for (const p of [standard, east]) expect(prompt(place(s, p))).toBeUndefined()
  })

  it('never reveals the story before epilogue or before the Wall is recovered, even with a filed addon', () => {
    for (const reason of ['chapter', 'wall']) {
      const s = fixture()
      s.shoreSurvey = { v: 1, stage: 'done', marks: 7, wallCopy: 'survey-filed' }
      if (reason === 'chapter') s.story = 'arkOpen'
      else s.sites.verdantwall = 'charted'
      const restored = portable(s)
      expect(found(restored)).toBeUndefined()
      expect(prompt(place(restored, bench))).toBeUndefined()
      expect(footwayOpen(restored)).toBe(reason === 'chapter')
    }
  })
})
