import { EventEmitter } from 'node:events'
import { afterEach, expect, it, vi } from 'vitest'
import { GameAudio } from '../systems/audio'
import { newState, SAVE_KEY } from '../systems/state'
import { HudScene } from './HudScene'
import { hudLayout } from './hudLayout'

vi.mock('phaser', () => ({ default: { Scene: class {}, Input: { Events: {
  POINTER_DOWN: 'down', POINTER_UP: 'up', POINTER_UP_OUTSIDE: 'outside', POINTER_MOVE: 'move', GAME_OUT: 'out',
} } } }))
afterEach(() => vi.unstubAllGlobals())

// Actual title buttons, input listeners and concurrent-save check. Stub only the platform and scene launch.
function title(touch = true, action?: string) {
  const saved = { ...newState(), day: 7 }
  const db = new Map([[SAVE_KEY, JSON.stringify(saved)]])
  if (action) db.set('neonstead.settings.v1', JSON.stringify({ bindings: { action } }))
  vi.stubGlobal('localStorage', { getItem: (key: string) => db.get(key) ?? null })
  vi.stubGlobal('window', { innerWidth: 390, matchMedia: () => ({ matches: touch }) })
  const ui = new HudScene(saved, Object.assign(new GameAudio(), { unlock: async () => {}, play() {} }))
  const input = Object.assign(new EventEmitter(), { keyboard: new EventEmitter() })
  const start = vi.fn()
  const labels: string[] = []
  const layout = hudLayout(390, 844)
  const glow = { setPosition() { return this }, setScale() { return this }, setVisible() {} }
  Object.assign(ui, {
    layout, input, game: { canvas: { style: {} } }, scale: { gameSize: { width: 390 } }, time: { now: 0 },
    lamp: glow, fire: glow, titlePlate: {}, textures: { get: () => ({ getSourceImage() {} }) },
    ctx: { save() {}, restore() {}, fillRect() {}, translate() {}, scale() {},
      fillText: (s: string) => labels.push(s), measureText: (s: string) => ({ width: s.length * 7 }) },
    colony: { panel: () => ui.cancelPointer(), startPlay: start },
    paint() {
      ui['controls'] = []
      labels.length = 0
      if (ui['onTitle']()) ui['opening'](ui['overlay'] === 'confirm')
    },
  })
  ui['bindInput']()
  ui.refresh()
  const event = (type: string, duration = type === 'down' ? 0 : 50, index = 1, id = 1) => {
    const box = ui['controls'][index]?.box
    const down = type === 'down'
    input.emit(type, { id, wasTouch: touch, primaryDown: down, isDown: down, button: 0, buttons: +down,
      x: box ? (box.x + box.w / 2) * layout.scale : 0, y: box ? (box.y + box.h / 2) * layout.scale : 0,
      downTime: 0, event: { timeStamp: duration }, wasCanceled: duration < 0, getDuration: () => duration })
  }
  const key = (key: string, repeat = false) => input.keyboard.emit('keydown', { key, code: key, repeat, preventDefault() {} })
  const tap = (duration: number, index = 1) => { event('down', 0, index); event('up', duration, index) }
  return { ui, db, start, labels, key, event, tap }
}

it.each([true, false])('requires a fresh one-second hold and matched release (touch: %s)', touch => {
  const { ui, tap, event, start, labels } = title(touch)
  tap(50)
  expect(ui['overlay']).toBe('confirm')
  for (const ms of [50, 80, 999]) tap(ms)
  expect(start).not.toHaveBeenCalled()
  expect(labels.join(' ')).toContain('Hold 1 second to replace')
  event('down')
  event('move', 950)
  expect(start).not.toHaveBeenCalled()
  event('up', 1000)
  expect(start).toHaveBeenCalledExactlyOnceWith(newState(), true)
})

it('rejects a pre-transition finger, a canceled hold and a hold that left the target', () => {
  const { event, start, tap } = title()
  event('down')
  event('down', 0, 1, 2)
  event('up')
  event('up', 1500, 1, 2)
  tap(-1)
  event('down'); event('outside', 1500); event('up', 1500)
  event('down'); event('move', 300, 0); event('up', 1500)
  event('down'); event('out'); event('up', 1500)
  expect(start).not.toHaveBeenCalled()
  tap(1200)
  expect(start).toHaveBeenCalledOnce()
})

it.each([true, false])('rejects a stale mouse hold after a missed release (blur: %s)', blur => {
  const { ui, tap, event, start } = title(false)
  tap(50)
  event('down')
  if (blur) ui.cancelPointer()
  // The next down is 2200 ms into the stale press. The new click lasts only 50 ms.
  event('down', 2200)
  event('up', 2250)
  expect(start).not.toHaveBeenCalled()
  tap(1200)
  expect(start).toHaveBeenCalledOnce()
})

it('leaves Keep, Escape and deliberate keyboard confirmation available without accepting autorepeat', () => {
  const { ui, tap, key, event, start } = title()
  tap(50); tap(50, 0)
  expect(ui['overlay']).toBe('title')
  tap(50); key('Escape')
  expect(ui['overlay']).toBe('title')
  tap(50); event('down'); key('Tab'); event('up', 1500)
  expect(ui['focus']).toBe(0)
  key('Tab')
  expect(ui['focus']).toBe(1)
  key('Enter', true)
  expect(start).not.toHaveBeenCalled()
  key('Enter')
  expect(start).toHaveBeenCalledExactlyOnceWith(newState(), true)
})

it('rechecks the saved expedition after the hold, not at press time', () => {
  const { ui, db, tap, event, start } = title()
  tap(50); event('down')
  db.set(SAVE_KEY, JSON.stringify({ ...newState(), day: 8 }))
  event('up', 1200)
  expect(start).not.toHaveBeenCalled()
  expect(ui['overlay']).toBe('title')
  expect(ui['saved']?.day).toBe(8)
})

it.each([false, true])('shows the saved Interact key only on keyboard footers (touch: %s)', touch => {
  const { ui, labels } = title(touch, 'SPACE')
  const drag = 'Drag to walk     ·     Tap the action to interact'
  expect(labels).toContainEqual(touch ? drag : expect.stringContaining('Space · interact'))
  labels.length = 0
  Object.assign(ui, { panel() {}, rect() {}, button() {} })
  ui['modal'](newState(), 'pause')
  expect(labels).toContainEqual(touch ? drag : expect.stringContaining('Space interact'))
})
