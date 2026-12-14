import { afterEach, expect, it, vi } from 'vitest'
import { GameAudio } from './audio'
import { loadSettings, storeSettings } from './settings'

const key = 'neonstead.settings.v1'
const initial = { volume: 0, musicVolume: 30, effectsVolume: 90, quality: 'fast', dismissedHints: ['move'] }

function startup(Audio = GameAudio) {
  let denied = true
  const getItem = vi.fn((name: string) => {
    if (name !== key) return null
    if (denied) throw new DOMException('Denied', 'SecurityError')
    return JSON.stringify(initial)
  })
  const setItem = vi.fn()
  vi.stubGlobal('localStorage', { getItem, setItem })
  const audio = new Audio()
  return { audio, getItem, setItem, recover() { denied = false } }
}

afterEach(() => vi.unstubAllGlobals())

it('restores a temporarily unreadable mix before the first sound and keeps it through an effects adjustment', async () => {
  const { audio, getItem, setItem, recover } = startup()
  for (let frame = 0; frame < 60; frame++) loadSettings()
  expect(getItem.mock.calls.filter(([name]) => name === key)).toHaveLength(1)
  recover()
  await audio.unlock()
  expect(audio).toMatchObject({ volume: 0, musicVolume: 30, effectsVolume: 90 })
  expect(setItem).not.toHaveBeenCalled()
  audio.setEffectsVolume(audio.effectsVolume + 10)
  expect(JSON.parse(setItem.mock.calls[0][1])).toMatchObject({ ...initial, effectsVolume: 100 })
  expect(getItem.mock.calls.filter(([name]) => name === key)).toHaveLength(2)
})

it('does not replace inaccessible preferences with defaults when writes are still possible', async () => {
  const { audio, setItem } = startup()
  await audio.unlock()
  audio.setVolume(20)
  storeSettings({ ...loadSettings(), quality: 'sharp' })
  await audio.unlock()
  expect(loadSettings()).toMatchObject({ volume: 20, quality: 'sharp' })
  expect(setItem).not.toHaveBeenCalled()
})

it('keeps edits made before recovery for the session instead of replaying the old mix', async () => {
  const { audio, setItem, recover } = startup()
  audio.setVolume(20)
  audio.setMusicVolume(15)
  storeSettings({ ...loadSettings(), quality: 'sharp' })
  recover()
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual(initial)
  await audio.unlock()
  expect(audio).toMatchObject({ volume: 20, musicVolume: 15 })
  expect(loadSettings()).toMatchObject({ volume: 20, musicVolume: 15, quality: 'sharp' })
  expect(setItem).not.toHaveBeenCalled()
})

it('keeps the most recent adjustment after a write failure on a recovered profile', async () => {
  const { audio, setItem, recover } = startup()
  recover()
  await audio.unlock()
  setItem.mockImplementationOnce(() => { throw new DOMException('Full', 'QuotaExceededError') })
  audio.setVolume(40)
  await audio.unlock()
  expect(audio.volume).toBe(40)
  audio.setEffectsVolume(25)
  expect(JSON.parse(setItem.mock.calls[1][1])).toMatchObject({ ...initial, volume: 40, effectsVolume: 25 })
})

it('does not write defaults when the storage accessor recovers between reading and saving', async () => {
  vi.resetModules()
  const settings = await import('./settings')
  const api = { getItem: () => JSON.stringify(initial), setItem: vi.fn() }
  vi.stubGlobal('localStorage', api)
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, get() { throw new DOMException('Denied', 'SecurityError') },
  })
  const edit = { ...settings.loadSettings(), quality: 'sharp' as const }
  vi.stubGlobal('localStorage', api)
  settings.storeSettings(edit)
  expect(api.setItem).not.toHaveBeenCalled()
  expect(settings.loadSettings().quality).toBe('sharp')
})

it('does not discard a blocked session edit if a storage event arrives before unlock', async () => {
  vi.resetModules()
  const target = new EventTarget()
  vi.stubGlobal('window', target)
  const { GameAudio } = await import('./audio')
  const { audio, setItem, recover } = startup(GameAudio)
  audio.setVolume(20)
  recover()
  target.dispatchEvent(Object.assign(new Event('storage'), { key }))
  await audio.unlock()
  expect(audio.volume).toBe(20)
  expect(setItem).not.toHaveBeenCalled()
})
