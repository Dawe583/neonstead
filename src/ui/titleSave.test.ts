import { afterEach, expect, it, vi } from 'vitest'
import { GameAudio } from '../systems/audio'
import { newState, SAVE_KEY } from '../systems/state'
import { HudScene } from './HudScene'

vi.mock('phaser', () => ({ default: { Scene: class {} } }))
afterEach(() => { vi.unstubAllGlobals() })

function title(existing = true) {
  const values = new Map<string, string>()
  if (existing) values.set(SAVE_KEY, JSON.stringify({ ...newState(), day: 7 }))
  const getItem = vi.fn((key: string) => values.get(key) ?? null)
  vi.stubGlobal('localStorage', { getItem })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const audio = Object.assign(new GameAudio(), { unlock: async () => {}, play: vi.fn() })
  const ui = new HudScene(existing ? { ...newState(), day: 7 } : null, audio)
  const startPlay = vi.fn()
  Object.assign(ui, { colony: { panel: vi.fn(), startPlay }, time: { now: 0 } })
  return { values, getItem, ui, startPlay }
}

it('does not replace a save that appeared while Start was displayed', () => {
  const { values, ui, startPlay } = title(false)
  values.set(SAVE_KEY, JSON.stringify({ ...newState(), day: 11 }))
  ui['begin'](false)
  expect(startPlay).not.toHaveBeenCalled()
  expect(ui['overlay']).toBe('title')
  expect(ui['saved']?.day).toBe(11)
  ui['begin'](true)
  expect(startPlay).toHaveBeenCalledWith(expect.objectContaining({ day: 11 }), false)
})

it('continues the latest healthy generation even after same-day changes', () => {
  const { values, ui, startPlay } = title()
  const changed = { ...newState(), day: 7 }
  changed.inventory.crop = 17
  values.set(SAVE_KEY, '{interrupted')
  values.set(SAVE_KEY + '.backup', JSON.stringify(changed))
  ui['begin'](true)
  expect(startPlay).toHaveBeenCalledWith(changed, false)
})

it('requires a new replacement decision when even a same-day inventory changed', () => {
  const { values, ui, startPlay } = title()
  ui['show']('confirm')
  const changed = { ...newState(), day: 7 }
  changed.inventory.crop++
  values.set(SAVE_KEY, JSON.stringify(changed))
  ui['begin'](false)
  expect(startPlay).not.toHaveBeenCalled()
  expect(ui['overlay']).toBe('title')
  ui['show']('confirm')
  const { inventory, ...rest } = changed
  values.set(SAVE_KEY, JSON.stringify({ inventory, ...rest, savedAt: 123 }))
  ui['begin'](false)
  expect(startPlay).toHaveBeenCalledWith(newState(), true)
})

it.each([true, false])('does not start while storage denies reads (existing: %s)', existing => {
  const { ui, getItem, startPlay } = title(existing)
  getItem.mockImplementationOnce(() => { throw new DOMException('Denied', 'SecurityError') })
  ui['begin'](existing)
  expect(startPlay).not.toHaveBeenCalled()
  expect(ui['overlay']).toBe('title')
  ui['begin'](existing)
  expect(startPlay).toHaveBeenCalledTimes(1)
})

it('does not resurrect a removed autosave when Continue is stale', () => {
  const { values, ui, startPlay } = title()
  values.clear()
  ui['begin'](true)
  expect(startPlay).not.toHaveBeenCalled()
  expect(ui['saved']).toBeNull()
  expect(ui['overlay']).toBe('title')
})

it.each(['title', 'confirm'] as const)('Tab takes over a held second action on %s', overlay => {
  const { ui, startPlay } = title()
  ui['show'](overlay)
  const primary = vi.fn()
  const secondary = () => overlay === 'confirm' ? ui['begin'](false) : ui['show']('confirm')
  Object.assign(ui, { controls: [{ run: primary }, { run: secondary }] })
  const press = (key: string) => ui['key']({ key, code: key, preventDefault() {} } as KeyboardEvent)
  const pointer = ui['contact']
  pointer.down(1, 0, 0, 1, undefined, false)
  press('Tab')
  expect(ui['focus']).toBe(0)
  if (pointer.up(1, 1)) secondary()
  expect(startPlay).not.toHaveBeenCalled()
  expect(ui['overlay']).toBe(overlay)
  expect(primary).not.toHaveBeenCalled()
  press('Enter')
  expect(primary).toHaveBeenCalledOnce()

  pointer.down(1, 0, 0, 1, undefined, false)
  press('q')
  expect(pointer.up(1, 1)).toBe(true)
})
