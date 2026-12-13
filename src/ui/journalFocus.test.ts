import { afterEach, expect, it, vi } from 'vitest'
import { GameAudio } from '../systems/audio'
import { newState } from '../systems/state'
import { HudScene } from './HudScene'

vi.mock('phaser', () => ({ default: { Scene: class {} } }))
afterEach(() => { vi.unstubAllGlobals() })

// Exercise the real key handler, control registration and repaint, without a renderer.
function journal() {
  vi.stubGlobal('localStorage', { getItem: () => null })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const noop = () => {}
  const hidden = { setVisible: noop }
  const state = newState()
  state.discovered = ['flats', 'ruins', 'dunes', 'canopy', 'coast']
  const ui = new HudScene(null, Object.assign(new GameAudio(), { unlock: async () => {}, play: noop }))
  Object.assign(ui, {
    overlay: 'journal', state, layout: { w: 1280, h: 720 },
    texture: { refresh: noop }, lamp: hidden, fire: hidden, clockText: hidden, messageText: hidden,
    ctx: { setTransform: noop, clearRect: noop, drawImage: noop, save: noop, restore: noop, clip: noop, fillRect: noop },
    hud: noop, rect: noop, embers: noop, panel: noop, text: noop, fitText: noop, accentDiamond: noop, lines: () => [],
    fillChamfer: noop, strokeChamfer: noop, chamferPath: noop, pattern: noop,
    updateCellVisibility: noop, syncPlayerMarker: noop,
  })
  ui.refresh()
  const press = (key: string, shiftKey = false) => ui['key']({
    key, code: key === ' ' ? 'Space' : key, shiftKey, preventDefault: noop,
  } as KeyboardEvent)
  const focused = () => ui['controls'][ui['focus']]
  return { ui, press, focused }
}

it.each(['Enter', ' '])('keeps Next focused when %j enables Previous ahead of it', key => {
  const { ui, press, focused } = journal()
  press('Tab', true)
  const next = focused().box
  press(key)
  expect(ui['journalPage']).toBe(1)
  expect(focused().box).toEqual(next)
  ui.refresh()
  expect(focused().box).toEqual(next)
  press('Tab', true)
  const previous = focused().box
  expect(previous.x).toBeLessThan(next.x)
  press('Tab')
  press(key)
  expect(ui['journalPage']).toBe(2)
  expect(focused().box).toEqual(previous)
  press(key)
  expect(ui['journalPage']).toBe(1)
  expect(focused().box).toEqual(previous)
  press(key)
  expect(ui['journalPage']).toBe(0)
  expect(focused().box).toEqual(next)
})

it('leaves pointer focus unset and a single-page filter focused after paging', () => {
  const { ui, press, focused } = journal()
  ui['controls'].at(-1)!.run()
  expect(ui['journalPage']).toBe(1)
  expect(focused()).toBeUndefined()
  for (let i = 0; i < 3; i++) press('Tab')
  const filter = focused().box
  press('Enter')
  expect(ui['journalFilter']).toBe('journal')
  expect(ui['journalPage']).toBe(0)
  expect(focused().box).toEqual(filter)
  press('Tab', true)
  expect(focused().box.x).toBeLessThan(filter.x)
})

it.each(['Enter', ' '])('turns only one page when %j takes over a held Next press', key => {
  const { ui, press, focused } = journal()
  // Four pages leave Next at the same Tab index on pages two and three.
  ui['state']!.discovered.push('strand')
  ui.refresh()
  ui['controls'].at(-1)!.run()
  const next = ui['controls'].length - 1
  const pointer = ui['contact']
  const hold = () => pointer.down(1, 0, 0, next, 'journal:next', false)
  const release = () => {
    const button = ui['controls'][next]
    if (pointer.up(1, next, button.key)) button.run()
  }
  hold()
  press('Tab', true)
  press(key)
  expect(ui['journalPage']).toBe(2)
  release()
  expect(ui['journalPage']).toBe(2)
  expect(focused().key).toBe('journal:next')

  hold()
  press('q')
  release()
  expect(ui['journalPage']).toBe(3)
})
