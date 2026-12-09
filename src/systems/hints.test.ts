import { describe, expect, it } from 'vitest'
import { CAMP, START } from '../data/colony'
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

  it('formats hints with remapped bindings and Czech translations', () => {
    const bindings = { ...defaultBindings, up: 'I', left: 'J', down: 'K', right: 'L', action: 'Q', food: '6', meal: '7', menu: 'TAB' }
    expect(hintMessage('move', 'cs', bindings)).toBe('Pohybuj se pomocí I/J/K/L nebo šipek.')
    expect(hintMessage('interact', 'cs', bindings)).toBe('Stiskni Q pro interakci.')
    expect(hintMessage('quickUse', 'cs', bindings)).toBe('Stiskni 6 pro jídlo nebo 7 pro sdílené jídlo.')
    expect(hintMessage('menu', 'cs', bindings)).toBe('Stiskni Tab pro menu a nastavení.')
  })
})
