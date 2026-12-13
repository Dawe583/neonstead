import { afterEach, expect, it, vi } from 'vitest'
import { GameAudio } from '../systems/audio'
import { loadSettings } from '../systems/settings'
import { HudScene } from './HudScene'

vi.mock('phaser', () => ({ default: { Scene: class {} } }))
afterEach(() => { vi.unstubAllGlobals() })

it('allows Tab as the field menu binding without trapping keyboard users in an overlay', () => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const ui = new HudScene(null, new GameAudio())
  const activate = vi.fn()
  // No renderer: leave two selectable actions in each overlay and use the real key handler.
  Object.assign(ui, {
    colony: { panel: vi.fn(), rebindInput: vi.fn() },
    overlay: 'settings', capturingBinding: 'menu',
    controls: [{ run: vi.fn() }, { run: activate }],
  })
  const press = (key: string, shiftKey = false) => ui['key']({
    key, code: key, shiftKey, preventDefault() {},
  } as KeyboardEvent)
  press('Tab')
  expect(loadSettings().bindings.menu).toBe('TAB')
  press('Escape')
  press('Escape')
  expect(ui['overlay']).toBeUndefined()
  press('Tab')
  expect(ui['overlay']).toBe('pause')
  for (const overlay of ['pause', 'settings', 'title', 'confirm'] as const) {
    ui['show'](overlay)
    press('Tab')
    expect(ui['overlay']).toBe(overlay)
    expect(ui['focus']).toBe(0)
    press('Tab', true)
    expect(ui['focus']).toBe(1)
    press('Enter')
  }
  expect(activate).toHaveBeenCalledTimes(4)
})

it.each([
  { exit: '×', destination: undefined, key: 'w', code: 'KeyW' },
  { exit: 'Back', destination: 'pause', key: 'Enter', code: 'Enter' },
] as const)('cancels binding capture on $exit so the next key belongs to the destination', ({ destination, key, code }) => {
  const values = new Map<string, string>([['neonstead.settings.v1', JSON.stringify({ bindings: { menu: 'TAB' } })]])
  const setItem = vi.fn((name: string, value: string) => values.set(name, value))
  vi.stubGlobal('localStorage', { getItem: (name: string) => values.get(name) ?? null, setItem })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const ui = new HudScene(null, new GameAudio())
  const rebindInput = vi.fn(), resume = vi.fn()
  Object.assign(ui, {
    colony: { panel: vi.fn(), rebindInput },
    overlay: 'settings', capturingBinding: 'menu', focus: 19, controls: [{ run: resume }],
  })
  // These are the destinations of the Settings close and Back buttons.
  ui['show'](destination)
  expect(ui['focus']).toBe(-1)
  ui['key']({ key, code, preventDefault() {} } as KeyboardEvent)
  expect(setItem).not.toHaveBeenCalled()
  expect(rebindInput).not.toHaveBeenCalled()
  expect(loadSettings().bindings).toMatchObject({ menu: 'TAB', up: 'W' })
  expect(resume).toHaveBeenCalledTimes(destination === 'pause' ? 1 : 0)
})
