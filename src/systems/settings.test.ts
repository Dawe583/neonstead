import { afterEach, expect, it, vi } from 'vitest'
import { loadSettings, reducedMotionActive, storeSettings } from './settings'

function storage(map = new Map<string, string>()) {
  const api = { getItem: vi.fn(map.get.bind(map)), setItem: vi.fn(map.set.bind(map)) }
  vi.stubGlobal('localStorage', api)
  return { map, api }
}

afterEach(() => vi.unstubAllGlobals())

it('round-trips volume and motion settings', () => {
  storage()
  expect(loadSettings()).toEqual({ volume: 80, musicVolume: 80, effectsVolume: 90, motion: 'auto' })
  storeSettings({ volume: 35, musicVolume: 45, effectsVolume: 55, motion: 'on' })
  expect(loadSettings()).toEqual({ volume: 35, musicVolume: 45, effectsVolume: 55, motion: 'on' })
})

it('clamps out-of-range volume and rejects unknown motion values', () => {
  const { map } = storage()
  map.set('neonstead.settings.v1', JSON.stringify({ volume: 240, motion: 'wild' }))
  expect(loadSettings()).toEqual({ volume: 100, musicVolume: 80, effectsVolume: 90, motion: 'auto' })
})

it('clamps independent music and effects volumes', () => {
  const { map } = storage()
  map.set('neonstead.settings.v1', JSON.stringify({ volume: 50, musicVolume: 240, effectsVolume: -8, motion: 'auto' }))
  expect(loadSettings()).toEqual({ volume: 50, musicVolume: 100, effectsVolume: 0, motion: 'auto' })
})

it('reuses parsed settings without repeatedly hitting storage', () => {
  const { map, api } = storage()
  map.set('neonstead.settings.v1', JSON.stringify({ volume: 20, motion: 'off' }))
  expect(loadSettings().volume).toBe(20)
  expect(loadSettings()).toEqual({ volume: 20, musicVolume: 80, effectsVolume: 90, motion: 'off' })
  expect(api.getItem).toHaveBeenCalledTimes(1)
  storeSettings({ volume: 55, musicVolume: 80, effectsVolume: 90, motion: 'on' })
  expect(loadSettings()).toEqual({ volume: 55, musicVolume: 80, effectsVolume: 90, motion: 'on' })
})

it('reduced motion follows the override before the media query', () => {
  expect(reducedMotionActive('on', { matches: false })).toBe(true)
  expect(reducedMotionActive('off', { matches: true })).toBe(false)
  expect(reducedMotionActive('auto', { matches: true })).toBe(true)
  expect(reducedMotionActive('auto', { matches: false })).toBe(false)
})
