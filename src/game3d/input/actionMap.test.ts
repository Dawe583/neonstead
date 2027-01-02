import { describe, expect, it } from 'vitest'
import { defaultBindings, inputActions, parseBindings, type InputBindings } from '../../systems/input'
import { loadSettings } from '../../systems/settings'
import {
  ARROW_AXES,
  RESERVED_KEYS,
  TOUCH_ACTION_FALLBACKS,
  arrowDirection,
  buildActionMap,
  captureBinding,
  codeToKeyName,
  codesForKey,
  defaultBindingsSafe,
  inputAxes,
  resolveInput,
} from './actionMap'

describe('keybinding runtime (W11)', () => {
  it('maps shipped defaults plus unclaimed arrow keys', () => {
    const map = buildActionMap(defaultBindings)
    expect(map.get('KeyW')).toBe('up')
    expect(map.get('KeyA')).toBe('left')
    expect(map.get('KeyS')).toBe('down')
    expect(map.get('KeyD')).toBe('right')
    expect(map.get('Space')).toBe('jump')
    expect(map.get('KeyE')).toBe('action')
    expect(map.get('Digit4')).toBe('food')
    expect(map.get('Digit5')).toBe('meal')
    expect(map.get('Escape')).toBe('menu')
    expect(map.get('ArrowUp')).toBe('arrowY')
    expect(map.get('ArrowDown')).toBe('arrowY')
    expect(map.get('ArrowLeft')).toBe('arrowX')
    expect(map.get('ArrowRight')).toBe('arrowX')
    for (const code of Object.keys(ARROW_AXES)) expect(map.has(code)).toBe(true)
  })

  it('accepts a Settings object as well as a bindings record', () => {
    const settings = { ...loadSettings(), bindings: { ...defaultBindings, jump: 'J' } }
    expect(buildActionMap(settings).get('KeyJ')).toBe('jump')
    expect(resolveInput('Space', settings)).toBeUndefined()
  })

  it('claims custom bindings and disables an arrow claimed by an action', () => {
    const custom: InputBindings = { ...defaultBindings, up: 'UP', jump: 'J' }
    const map = buildActionMap(custom)
    expect(map.get('ArrowUp')).toBe('up')
    expect(map.get('KeyW')).toBeUndefined()
    expect(map.get('KeyJ')).toBe('jump')
    expect(map.get('ArrowLeft')).toBe('arrowX')
  })

  it('falls back safely for invalid, duplicate, missing or non-object bindings', () => {
    expect(defaultBindingsSafe(null)).toEqual(defaultBindings)
    expect(defaultBindingsSafe({ up: 'NOT_A_KEY' })).toEqual(defaultBindings)
    const duplicate = parseBindings({ up: 'W', left: 'W' })
    expect(duplicate.up).toBe('W')
    expect(duplicate.left).not.toBe('W')
    expect(buildActionMap({ ...defaultBindings, up: '???' } as InputBindings).get('KeyW')).toBe('up')
    for (const action of inputActions) expect(defaultBindingsSafe({})[action]).toBe(defaultBindings[action])
  })

  it('translates binding names and KeyboardEvent.code in both directions', () => {
    expect(codesForKey('W')).toEqual(['KeyW'])
    expect(codesForKey('4')).toEqual(['Digit4'])
    expect(codesForKey('SPACE')).toEqual(['Space'])
    expect(codesForKey('SHIFT')).toEqual(['ShiftLeft', 'ShiftRight'])
    expect(codesForKey('BOGUS')).toEqual([])
    expect(codeToKeyName('KeyQ')).toBe('Q')
    expect(codeToKeyName('Digit9')).toBe('9')
    expect(codeToKeyName('Numpad3')).toBe('3')
    expect(codeToKeyName('ArrowDown')).toBe('DOWN')
    expect(codeToKeyName('F12')).toBeUndefined()
    expect(codeToKeyName('')).toBeUndefined()
  })

  it('reduces held codes to clamped movement axes', () => {
    const b = defaultBindings
    expect(inputAxes(['KeyW', 'KeyD'], b)).toEqual({ ix: 1, iy: 1 })
    expect(inputAxes(['KeyW', 'KeyA', 'ArrowUp', 'ArrowLeft'], b)).toEqual({ ix: -1, iy: 1 })
    expect(inputAxes(['KeyS', 'ArrowDown', 'ArrowRight'], b)).toEqual({ ix: 1, iy: -1 })
    expect(inputAxes(['KeyE', 'Space'], b)).toEqual({ ix: 0, iy: 0 })
    expect(arrowDirection('ArrowRight')).toEqual({ axis: 'arrowX', sign: 1 })
    expect(arrowDirection('ArrowDown')).toEqual({ axis: 'arrowY', sign: -1 })
    expect(arrowDirection('KeyW')).toBeUndefined()
  })

  it('rebinds safely on collision and rejects invalid/reserved/unchanged captures', () => {
    expect(RESERVED_KEYS.has('ESCAPE')).toBe(true)
    expect(RESERVED_KEYS.has('TAB')).toBe(true)
    const captured = captureBinding(defaultBindings, 'jump', 'KeyW')
    expect(captured.ok).toBe(true)
    expect(captured.conflict).toBe('up')
    expect(captured.bindings.jump).toBe('W')
    expect(new Set(Object.values(captured.bindings)).size).toBe(inputActions.length)

    expect(captureBinding(defaultBindings, 'jump', 'F12')).toMatchObject({ ok: false, reason: 'invalid' })
    expect(captureBinding(defaultBindings, 'jump', 'Escape')).toMatchObject({ ok: false, reason: 'reserved' })
    expect(captureBinding(defaultBindings, 'jump', 'Space')).toMatchObject({ ok: false, reason: 'unchanged' })
    expect(captureBinding(defaultBindings, 'jump', 'KeyQ')).toEqual({
      ok: true, bindings: { ...defaultBindings, jump: 'Q' },
    })
    expect(defaultBindings.jump).toBe('SPACE')
  })

  it('exposes virtual touch control fallbacks', () => {
    expect(TOUCH_ACTION_FALLBACKS).toEqual({ move: 'arrows', interact: 'action', jump: 'jump' })
  })
})
