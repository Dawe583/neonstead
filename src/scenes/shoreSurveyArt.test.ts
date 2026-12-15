import { describe, expect, it } from 'vitest'
import { currentTarget, interact, newState, world } from '../systems/state'
import { journalEntries } from '../systems/journal'
import { drawShoreSurvey } from './shoreSurveyArt'

function state(stage?: string, marks = 7) {
  const s = newState()
  s.sites.verdantwall = 'recovered'
  if (stage) s.shoreSurvey = { v: 1, stage, marks }
  return s
}

function record(s: ReturnType<typeof state>) {
  const calls: number[][] = []
  drawShoreSurvey((color, x, y, w, h, opacity = 1) => calls.push([x, y, w, h, color, opacity]), s)
  return calls
}

const deck = (s: ReturnType<typeof state>) => record(s).filter(([x, y, w, h])=>w===16&&h===16&&x%16===0&&y%16===0&&x>=283*16&&x<286*16&&y>=100*16&&y<108*16)

it('paints the boards only for the commissioned route and never paints through the old log notch', () => {
  expect(deck(state())).toHaveLength(0)
  expect(deck(state('aligned'))).toHaveLength(0)
  expect(deck(state('open', 6))).toHaveLength(0)
  const boards = deck(state('open'))
  expect(new Set(boards.map(([x, y])=>`${x/16},${y/16}`)).size).toBe(21)
  expect(boards).toHaveLength(21)
  expect(boards.some(([x, y])=>x===285*16&&y>=101*16&&y<=103*16)).toBe(false)
  expect(deck(state('done'))).toEqual(boards)
})

it('shows a real physical sight arm that turns when operating the land handle', () => {
  const s = state('survey')
  Object.assign(s, world({ x: 290, y: 111 }))
  const pivot = world({ x: 290, y: 111 })
  const station = () => record(s).filter(([x, y])=>Math.abs(x-pivot.x)<12&&Math.abs(y-pivot.y)<24)
  const lower = station()
  const act = () => { const target = currentTarget(s); expect(target?.type).toBe('shore-survey'); interact(s,target!) }
  act(); const middle = station()
  act(); const upper = station()
  expect(lower.length).toBeGreaterThan(8)
  expect(lower).not.toEqual(middle)
  expect(middle).not.toEqual(upper)
  expect(lower).not.toEqual(upper)
})

it('clarifies each local step in the casebook without replacing the main next-stop or increasing cache counts', () => {
  const note = (s: ReturnType<typeof state>) => journalEntries(s).find(row=>row.id==='honest-marker')
  expect(note(state())).toBeUndefined()
  expect(note(state('survey',0))?.body).toContain('0 of 3 marks')
  expect(note(state('survey'))?.body).toContain('turn handle')
  expect(note(state('aligned'))?.body).toContain('old route stays open')
  expect(note(state('open'))?.body).toContain('Plant the through sign')
  expect(note(state('signed'))?.body).toContain('south landing')
  expect(note(state('done'))?.body).toContain('both directions')
  expect(journalEntries(state('done')).filter(e=>e.id!=='honest-marker')).toEqual(journalEntries(state()))
})
