import { afterEach, expect, it, vi } from 'vitest'
import { GameAudio } from '../systems/audio'
import { HudScene } from './HudScene'

vi.mock('phaser', () => ({ default: { Scene: class {} } }))
afterEach(() => { vi.unstubAllGlobals() })

// Use the Atlas control order and real keyboard/FieldPointer handoff, without a renderer.
function holdRoute() {
  vi.stubGlobal('localStorage', { getItem: () => null })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const ui = new HudScene(null, new GameAudio())
  const close = vi.fn(), first = vi.fn(), last = vi.fn()
  Object.assign(ui, { overlay: 'atlas', controls: [close, first, last].map(run => ({ run })) })
  const pointer = ui['contact']
  pointer.down(1, 0, 0, 1, undefined, false)
  const release = () => { if (pointer.up(1, 1)) first() }
  const press = (key: string, shiftKey = false) => ui['key']({
    key, code: key === ' ' ? 'Space' : key, shiftKey, preventDefault() {},
  } as KeyboardEvent)
  return { close, first, last, release, press }
}

it.each([false, true])('retires a held route when Tab moves Atlas focus (reverse: %s)', reverse => {
  const { close, first, last, press, release } = holdRoute()
  press('Tab', reverse)
  release()
  expect(first).not.toHaveBeenCalled()
  expect(close).not.toHaveBeenCalled()
  expect(last).not.toHaveBeenCalled()
  press(reverse ? ' ' : 'Enter')
  expect(reverse ? last : close).toHaveBeenCalledOnce()
  expect(reverse ? close : last).not.toHaveBeenCalled()
})

it('preserves a normal route press through an unrelated key', () => {
  const { first, press, release } = holdRoute()
  press('q')
  release()
  expect(first).toHaveBeenCalledOnce()
})
