import { describe, expect, it } from 'vitest'
import { newState, world } from '../../systems/state'
import { START } from '../../data/colony'
import { defaultBindings } from '../../systems/input'
import {
  COACH_MARK_ORDER,
  coachMarkTitle,
  dismissCoachMark,
  isFirstRun,
  selectCoachMark,
  selectControlRows,
} from './coachMarks'

describe('coach mark view model', () => {
  it('starts on the move hint with real systems/hints copy', () => {
    const s = newState()
    expect(isFirstRun(s, [])).toBe(true)
    const mark = selectCoachMark(s, [])!
    expect(mark.id).toBe('move')
    expect(mark.title).toBe('Move through Ember Flats')
    expect(mark.step).toBe(1)
    expect(mark.total).toBe(COACH_MARK_ORDER.length)
    expect(mark.movementComplete).toBe(false)
    expect(mark.message).toMatch(/W\/A\/S\/D/)
  })

  it('uses remapped bindings and touch copy', () => {
    const s = newState()
    const bindings = { ...defaultBindings, up: 'I', left: 'J', down: 'K', right: 'L' }
    expect(selectCoachMark(s, [], { bindings })!.message).toMatch(/I\/J\/K\/L/)
    expect(selectCoachMark(s, [], { touch: true })!.message).toBe(
      'Drag on open ground to walk. Release to stop.',
    )
  })

  it('advances to the menu hint after the movement milestone and finishes on dismissal', () => {
    const s = newState()
    const moved = { ...s, ...world({ x: START.x + 3, y: START.y }) }
    expect(isFirstRun(moved, [])).toBe(false)
    const mark = selectCoachMark(moved, [])!
    expect(mark.id).toBe('menu')
    expect(mark.movementComplete).toBe(true)
    expect(selectCoachMark(moved, ['menu'])).toBeNull()
  })

  it('surfaces the interact hint when a target is nearby', () => {
    const s = newState()
    const nearKael = { ...s, ...world({ x: 40, y: 30 }) }
    const mark = selectCoachMark(nearKael, [])!
    expect(mark.id).toBe('interact')
    expect(mark.message).toMatch(/Press E to interact/)
  })

  it('dismisses immutably and deduplicates', () => {
    const dismissed = dismissCoachMark([], 'move')
    expect(dismissed).toEqual(['move'])
    expect(dismissCoachMark(dismissed, 'move')).toEqual(['move'])
    expect(dismissed).toEqual(['move'])
  })

  it('provides complete controls help rows with binding labels', () => {
    const rows = selectControlRows({ bindings: { ...defaultBindings, action: 'F', jump: 'Q' } })
    expect(rows.length).toBe(8)
    expect(rows.find(r => r.id === 'interact')?.keys).toBe('F')
    expect(rows.find(r => r.id === 'jump')?.keys).toBe('Q')
    expect(rows.find(r => r.id === 'touch')?.detail).toMatch(/Drag to walk/)
    expect(COACH_MARK_ORDER.map(coachMarkTitle).every(Boolean)).toBe(true)
  })
})
