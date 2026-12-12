import { describe, expect, it } from 'vitest'
import { CAMP, DECORATIONS, START } from '../data/colony'
import { defaultBindings } from './input'
import { activeHint, hintMessage, movementComplete } from './hints'
import { newState, world } from './state'

describe('contextual onboarding hints', () => {
  it('starts with movement guidance and completes after the player leaves the landing point', () => {
    const s = newState()
    expect(movementComplete(s)).toBe(false)
    expect(activeHint(s, [])).toBe('move')
    s.x += 24
    expect(movementComplete(s)).toBe(true)
    expect(activeHint(s, [])).toBe('menu')
    expect(activeHint(s, ['menu'])).toBeUndefined()
  })

  it('prioritizes interaction guidance near a usable target', () => {
    const s = newState()
    Object.assign(s, world(CAMP))
    expect(activeHint(s, [])).toBe('interact')
    expect(activeHint(s, ['interact'])).toBe('menu')
  })

  it('shows quick-use guidance only when food is available and useful', () => {
    const s = newState()
    s.x += 24
    s.inventory.crop = 1
    expect(activeHint(s, [])).toBe('menu')
    s.energy = 6
    expect(activeHint(s, [])).toBe('quickUse')
    expect(activeHint(s, ['quickUse'])).toBe('menu')
  })

  it('points relay owners with multiple sectors to fast travel after basic onboarding', () => {
    const s = newState()
    s.x += 24
    s.structures.push('relay')
    s.discovered = ['flats', 'coast']
    expect(activeHint(s, ['menu'])).toBe('fastTravel')
    expect(activeHint(s, ['menu', 'fastTravel'])).toBeUndefined()
  })

  it('formats hints with remapped bindings', () => {
    const bindings = { ...defaultBindings, up: 'I', left: 'J', down: 'K', right: 'L', action: 'Q', food: '6', meal: '7', menu: 'TAB' }
    expect(hintMessage('move', 'en', bindings)).toBe('Move with I/J/K/L or the arrow keys.')
    expect(hintMessage('interact', 'en', bindings)).toBe('Press Q to interact.')
    expect(hintMessage('quickUse', 'en', bindings)).toBe('Press 6 to eat or 7 to share a meal.')
    expect(hintMessage('menu', 'en', bindings)).toBe('Press Tab for the menu and settings.')
  })

  it('prioritizes decoration guidance at unplaced plots and uses remapped bindings', () => {
    const s = newState()
    s.caravan.arrived = true
    Object.assign(s, world(DECORATIONS.waylights))
    expect(activeHint(s, [])).toBe('decorate')
    expect(activeHint(s, ['decorate'])).toBe('interact')
    const bindings = { ...defaultBindings, action: 'Q' }
    expect(hintMessage('decorate', 'en', bindings)).toBe('Press Q to place this colony decoration.')
    s.decorations.push('waylights')
    expect(activeHint(s, [])).not.toBe('decorate')
  })

})

it('teaches touch-only players how to walk, stop and use the named action', () => {
  expect(hintMessage('move', 'en', defaultBindings, true)).toMatch(/drag.*release/i)
  expect(hintMessage('interact', 'en', defaultBindings, true)).toMatch(/tap.*action/i)
  expect(hintMessage('menu', 'en', defaultBindings, true)).toMatch(/tap.*menu/i)
})
