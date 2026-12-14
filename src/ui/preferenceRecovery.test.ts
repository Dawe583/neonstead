import { EventEmitter } from 'node:events'
import { afterEach, expect, it, vi } from 'vitest'
import { GameAudio } from '../systems/audio'
import { loadSettings, storeSettings } from '../systems/settings'
import { HudScene } from './HudScene'

vi.mock('phaser', () => ({ default: {
  Scene: class {},
  Core: { Events: { POST_STEP: 'step', POST_RENDER: 'render', BLUR: 'blur', HIDDEN: 'hidden' } },
  Scenes: { Events: { SHUTDOWN: 'shutdown' } },
} }))
afterEach(() => vi.unstubAllGlobals())

// The real audio unlock retries a denied settings read before creating Web Audio.
// Drive the real HUD command and Phaser event order without a renderer or speakers.
function startup(action = 'F', denied = true, hudScale = 120) {
  const saved = JSON.stringify({ bindings: { action }, hudScale, quality: 'fast' })
  const read = vi.fn(() => {
    if (denied) throw new DOMException('Denied', 'SecurityError')
    return saved
  })
  const write = vi.fn()
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'neonstead.settings.v1' ? read() : null, setItem: write })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const ui = new HudScene(null, new GameAudio())
  const game = new EventEmitter(), scene = new EventEmitter(), keyboard = new EventEmitter()
  const resize = vi.fn(() => { Object.assign(ui, { layout: { scale: loadSettings().hudScale } }) })
  const bind = vi.fn(() => loadSettings().bindings.action)
  Object.assign(ui, {
    events: scene, game: { events: game }, input: { keyboard }, colony: { rebindInput: bind },
    layout: {}, texture: {}, resize, paint: vi.fn(),
  })
  ui['registerButton']({ x: 0, y: 0, w: 1, h: 1 }, vi.fn())
  const press = (key = 'Enter', code = 'Enter', keyCode = 13) =>
    ui['key']({ key, code, keyCode, timeStamp: 10, preventDefault() {} } as KeyboardEvent)
  const frame = () => { game.emit('step'); game.emit('render') }
  return { ui, game, scene, keyboard, resize, bind, read, write, press, frame, recover() { denied = false } }
}

it('restores input and HUD scale after a transient read failure without waiting for a display resize', () => {
  const s = startup()
  s.recover()
  s.press()
  expect(s.bind).not.toHaveBeenCalled()
  s.frame()
  expect(s.bind).toHaveReturnedWith('F')
  expect(s.ui['layout'].scale).toBe(120)
  s.press()
  s.frame()
  expect(s.bind).toHaveBeenCalledOnce()
  expect(s.resize).toHaveBeenCalledOnce()
  expect(s.read).toHaveBeenCalledTimes(2)
  expect(s.write).not.toHaveBeenCalled()
})

it('restores a scale-only change without resetting the keyboard', () => {
  const s = startup('E')
  s.recover()
  s.press()
  s.frame()
  expect(s.ui['layout'].scale).toBe(120)
  expect(s.bind).not.toHaveBeenCalled()
})

it('restores a binding-only change without repainting the HUD', () => {
  const s = startup('F', true, 100)
  s.recover()
  s.press()
  s.frame()
  expect(s.bind).toHaveReturnedWith('F')
  expect(s.resize).not.toHaveBeenCalled()
})

it('does not repeat a HUD layout already rebuilt by the display during a pointer unlock', () => {
  const s = startup()
  s.recover()
  s.ui['controls'][0].run()
  s.resize()
  s.frame()
  expect(s.bind).toHaveReturnedWith('F')
  expect(s.resize).toHaveBeenCalledOnce()
})

it.each(['stored', 'session', 'denied'])('does not disturb a %s profile without a restored layout or binding', mode => {
  const s = startup('F', mode !== 'stored')
  if (mode === 'session') storeSettings({ ...loadSettings(), hudScale: 80, bindings: { ...loadSettings().bindings, action: 'X' } })
  if (mode !== 'denied') s.recover()
  s.press()
  s.frame()
  expect(loadSettings().bindings.action).toBe(mode === 'stored' ? 'F' : mode === 'session' ? 'X' : 'E')
  expect(s.bind).not.toHaveBeenCalled()
  expect(s.resize).not.toHaveBeenCalled()
  expect(s.write).not.toHaveBeenCalled()
})

it.each([['Enter', 'Enter', 13, 'ENTER'], [' ', 'Space', 32, 'SPACE'], ['m', 'KeyM', 77, 'M']] as const)(
  'does not turn a held %s unlock into the newly restored field action', (key, code, keyCode, action) => {
    const s = startup(action)
    s.recover()
    s.press(key, code, keyCode)
    s.keyboard.emit('keyup', { keyCode: 81, timeStamp: 12 })
    s.keyboard.emit('keyup', { keyCode, timeStamp: 8 })
    s.frame()
    expect(s.bind).not.toHaveBeenCalled()
    s.keyboard.emit('keyup', { keyCode, timeStamp: 15 })
    expect(s.bind).not.toHaveBeenCalled()
    s.frame()
    expect(s.bind).toHaveReturnedWith(action)
    expect(s.keyboard.listenerCount('keyup')).toBe(0)
    s.game.emit('blur')
    s.frame()
    expect(s.bind).toHaveBeenCalledOnce()
  },
)

it.each(['blur', 'hidden', 'shutdown'])('settles a missing key release on %s and removes transient listeners', name => {
  const s = startup('ENTER')
  s.recover()
  s.press()
  const emitter = name === 'shutdown' ? s.scene : s.game
  emitter.emit(name)
  s.keyboard.emit('keyup', { keyCode: 13, timeStamp: 20 })
  s.frame()
  expect(s.bind).toHaveBeenCalledTimes(name === 'shutdown' ? 0 : 1)
  expect(s.keyboard.listenerCount('keyup')).toBe(0)
  expect(s.game.eventNames()).toEqual([])
  expect(s.scene.eventNames()).toEqual([])
})

it.each(['F', 'ENTER'])('cancels both queued frame callbacks on shutdown before a restart (%s)', action => {
  const s = startup(action)
  s.recover()
  s.press()
  if (action === 'ENTER') s.keyboard.emit('keyup', { keyCode: 13, timeStamp: 15 })
  expect(s.game.listenerCount('step')).toBe(1)
  expect(s.game.listenerCount('render')).toBe(1)
  s.scene.emit('shutdown')
  expect(s.game.eventNames()).toEqual([])
  Object.assign(s.ui, { texture: {}, layout: {} })
  s.frame()
  expect(s.bind).not.toHaveBeenCalled()
  expect(s.resize).not.toHaveBeenCalled()
})
