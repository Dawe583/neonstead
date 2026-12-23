import { expect, it } from 'vitest'
import { defaultBindings, keyCode, normalizeKeyEvent, parseBindings, rebindAction } from './input'

it('uses the existing Neonstead controls as defaults', () => {
  expect(defaultBindings).toEqual({ up: 'W', left: 'A', down: 'S', right: 'D', jump: 'SPACE', action: 'E', food: '4', meal: '5', menu: 'ESCAPE' })
})

it('accepts supported custom bindings and maps them to browser key codes', () => {
  const parsed = parseBindings({ up: 'I', left: 'J', down: 'K', right: 'L', jump: 'SHIFT', action: 'SPACE', food: 'F', meal: 'R', menu: 'Q' })
  expect(parsed).toEqual({ up: 'I', left: 'J', down: 'K', right: 'L', jump: 'SHIFT', action: 'SPACE', food: 'F', meal: 'R', menu: 'Q' })
  expect(keyCode(parsed.up)).toBe(73)
  expect(keyCode(parsed.action)).toBe(32)
  expect(keyCode(parsed.food)).toBe(70)
})

it('falls back safely for unsupported values', () => {
  expect(parseBindings({ up: 'NOPE', action: 3 })).toMatchObject({ up: 'W', action: 'E' })
  expect(parseBindings(null)).toEqual(defaultBindings)
})

it('resolves duplicate bindings deterministically', () => {
  const parsed = parseBindings({ action: 'W', food: 'W' })
  expect(parsed.action).toBe('W')
  expect(parsed.food).not.toBe('W')
  expect(new Set(Object.values(parsed)).size).toBe(9)
})

it('moves a displaced default binding when a custom key is captured', () => {
  const rebound = rebindAction(defaultBindings, 'right', 'W')
  expect(rebound.right).toBe('W')
  expect(rebound.up).not.toBe('W')
  expect(new Set(Object.values(rebound)).size).toBe(9)
})

it('normalizes browser keyboard events into binding names', () => {
  expect(normalizeKeyEvent({ code: 'KeyQ' } as KeyboardEvent)).toBe('Q')
  expect(normalizeKeyEvent({ code: 'Digit7' } as KeyboardEvent)).toBe('7')
  expect(normalizeKeyEvent({ code: 'Space' } as KeyboardEvent)).toBe('SPACE')
  expect(normalizeKeyEvent({ code: 'Escape' } as KeyboardEvent)).toBe('ESCAPE')
  expect(normalizeKeyEvent({ code: 'F11' } as KeyboardEvent)).toBeUndefined()
})
