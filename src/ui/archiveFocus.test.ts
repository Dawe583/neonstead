import { afterEach, expect, it, vi } from 'vitest'
import { GameAudio } from '../systems/audio'
import { loadSlot, newState, saveSlot, slotKey } from '../systems/state'
import { HudScene } from './HudScene'

vi.mock('phaser', () => ({ default: { Scene: class {} } }))
afterEach(() => { vi.unstubAllGlobals() })

// Keep the real Archive controls, key handling, repaint and save callbacks.
// Only drawing, audio and storage are isolated from the browser.
function archive() {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const noop = () => {}
  const hidden = { setVisible: noop }
  const audio = Object.assign(new GameAudio(), { unlock: async () => {}, play: noop })
  const ui = new HudScene(null, audio)
  Object.assign(ui, {
    overlay: 'saves', state: { ...newState(), day: 7 }, layout: { w: 1280, h: 720 },
    texture: { refresh: noop }, lamp: hidden, fire: hidden, clockText: hidden, messageText: hidden,
    ctx: { setTransform: noop, clearRect: noop, drawImage: noop, save: noop, restore: noop, clip: noop, fillRect: noop },
    hud: noop, rect: noop, embers: noop, panel: noop, text: noop, fitText: noop,
    fillChamfer: noop, strokeChamfer: noop, chamferPath: noop, pattern: noop,
    updateCellVisibility: noop, syncPlayerMarker: noop,
  })
  const press = (key: string, shiftKey = false) => ui['key']({
    key, code: key === ' ' ? 'Space' : key, shiftKey, preventDefault: noop,
  } as KeyboardEvent)
  const focused = () => ui['controls'][ui['focus']]
  return { ui, press, focused }
}

it.each(['Enter', ' '])('keeps Save focused after %j enables Backup ahead of it', key => {
  const { ui, press, focused } = archive()
  saveSlot({ ...newState(), day: 3 }, 1)
  ui.refresh()
  press('Tab')
  press('Tab')
  const save = focused().box
  press(key)
  expect(loadSlot(1)?.day).toBe(7)
  expect(focused().box).toEqual(save)
  press('Tab', true)
  expect(focused().key).toBe('archive:1:backup')
  press('Tab')
  press(key)
  expect(loadSlot(1)?.day).toBe(7)
  expect(ui['overlay']).toBe('saves')
})

it('preserves a later slot on repaint when an earlier row gains controls', () => {
  const { ui, press, focused } = archive()
  ui.refresh()
  expect(focused()).toBeUndefined()
  for (let i = 0; i < 4; i++) press('Tab')
  const secondSave = focused().box
  saveSlot(newState(), 1)
  ui.refresh()
  expect(focused().box).toEqual(secondSave)
  press('Enter')
  expect(loadSlot(1)?.day).toBe(1)
  expect(loadSlot(2)?.day).toBe(7)
})

it('falls back to Close, not a write, when the focused backup disappears', () => {
  const { ui, press, focused } = archive()
  saveSlot({ ...newState(), day: 3 }, 1)
  saveSlot({ ...newState(), day: 5 }, 1)
  ui.refresh()
  press('Tab')
  const close = focused().box
  press('Tab')
  localStorage.removeItem(`${slotKey(1)}.backup`)
  ui.refresh()
  expect(focused().box).toEqual(close)
  expect(loadSlot(1)?.day).toBe(5)
})

it.each([
  [false, 'Enter'],
  [true, ' '],
] as const)('retires a held Archive edit after keyboard navigation (reverse: %s)', (reverse, confirm) => {
  const { ui, press, focused } = archive()
  saveSlot({ ...newState(), day: 3 }, 1)
  saveSlot({ ...newState(), day: 5 }, 1)
  ui.refresh()
  const held = ui['controls'].findIndex(control => control.key === 'archive:1:save')
  const pointer = ui['contact']
  pointer.down(1, 0, 0, held, 'archive:1:save', false)
  for (let i = 0; i < ui['controls'].length && focused()?.key !== 'archive:2:save'; i++) press('Tab', reverse)
  expect(focused().key).toBe('archive:2:save')
  press(confirm)
  const release = ui['controls'][held]
  if (pointer.up(1, held, release.key)) release.run()
  expect(loadSlot(1)?.day).toBe(5)
  expect(loadSlot(2)?.day).toBe(7)
  expect(focused().key).toBe('archive:2:save')
})

it('preserves a held Archive action for unrelated keys but not a focused confirmation', () => {
  const { ui, press } = archive()
  ui.refresh()
  const pointer = ui['contact']
  const save = ui['controls'].findIndex(control => control.key === 'archive:1:save')
  pointer.down(1, 0, 0, save, 'archive:1:save', false)
  press('q')
  expect(pointer.up(1, save, 'archive:1:save')).toBe(true)
  pointer.down(1, 0, 0, save, 'archive:1:save', false)
  ui['focus'] = save
  press('Enter')
  expect(pointer.up(1, save, 'archive:1:save')).toBe(false)
  expect(loadSlot(1)?.day).toBe(7)
})
