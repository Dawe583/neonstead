import { afterEach, expect, it, vi } from 'vitest'
import { loadSettings, reducedMotionActive, storeSettings } from './settings'

function storage(map = new Map<string, string>()) {
  vi.stubGlobal('localStorage', { getItem: map.get.bind(map), setItem: map.set.bind(map) })
  return map
}

afterEach(() => vi.unstubAllGlobals())

it('round-trips volume and motion settings', () => {
  storage()
  expect(loadSettings()).toEqual({ volume: 80, motion: 'auto' })
  storeSettings({ volume: 35, motion: 'on' })
  expect(loadSettings()).toEqual({ volume: 35, motion: 'on' })
})

it('clamps out-of-range volume and rejects unknown motion values', () => {
  const map = storage()
  map.set('neonstead.settings.v1', JSON.stringify({ volume: 240, motion: 'wild' }))
  expect(loadSettings()).toEqual({ volume: 100, motion: 'auto' })
})

it('reloads changed stored settings after an earlier cached read', () => {
  const map = storage()
  map.set('neonstead.settings.v1', JSON.stringify({ volume: 20, motion: 'off' }))
  expect(loadSettings().volume).toBe(20)
  map.set('neonstead.settings.v1', JSON.stringify({ volume: 55, motion: 'on' }))
  expect(loadSettings()).toEqual({ volume: 55, motion: 'on' })
})

it('reduced motion follows the override before the media query', () => {
  expect(reducedMotionActive('on', { matches: false })).toBe(true)
  expect(reducedMotionActive('off', { matches: true })).toBe(false)
  expect(reducedMotionActive('auto', { matches: true })).toBe(true)
  expect(reducedMotionActive('auto', { matches: false })).toBe(false)
})
