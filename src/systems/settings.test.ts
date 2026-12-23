import { afterEach, expect, it, vi } from 'vitest'
import { DECORATIONS } from '../data/colony'
import { activeHint, hintIds } from './hints'
import { loadSettings, reducedMotionActive, storeSettings } from './settings'
import { newState, world } from './state'

function storage(map = new Map<string, string>()) {
  const api = { getItem: vi.fn(map.get.bind(map)), setItem: vi.fn(map.set.bind(map)) }
  vi.stubGlobal('localStorage', api)
  return { map, api }
}

afterEach(() => vi.unstubAllGlobals())

it('round-trips volume and motion settings', () => {
  storage()
  expect(loadSettings()).toEqual({ volume: 80, musicVolume: 80, effectsVolume: 90, hudScale: 100, motion: 'auto', quality: 'auto', language: 'en', bindings: { up: 'W', left: 'A', down: 'S', right: 'D', jump: 'SPACE', action: 'E', food: '4', meal: '5', menu: 'ESCAPE' }, dismissedHints: [] })
  storeSettings({ volume: 35, musicVolume: 45, effectsVolume: 55, hudScale: 120, motion: 'on', quality: 'auto', language: 'en', bindings: { up: 'I', left: 'J', down: 'K', right: 'L', jump: 'SHIFT', action: 'SPACE', food: 'F', meal: 'R', menu: 'Q' }, dismissedHints: [] })
  expect(loadSettings()).toEqual({ volume: 35, musicVolume: 45, effectsVolume: 55, hudScale: 120, motion: 'on', quality: 'auto', language: 'en', bindings: { up: 'I', left: 'J', down: 'K', right: 'L', jump: 'SHIFT', action: 'SPACE', food: 'F', meal: 'R', menu: 'Q' }, dismissedHints: [] })
})

it('clamps out-of-range volume and rejects unknown motion values', () => {
  const { map } = storage()
  map.set('neonstead.settings.v1', JSON.stringify({ volume: 240, motion: 'wild' }))
  expect(loadSettings()).toEqual({ volume: 100, musicVolume: 80, effectsVolume: 90, hudScale: 100, motion: 'auto', quality: 'auto', language: 'en', bindings: { up: 'W', left: 'A', down: 'S', right: 'D', jump: 'SPACE', action: 'E', food: '4', meal: '5', menu: 'ESCAPE' }, dismissedHints: [] })
})

it('clamps independent music and effects volumes', () => {
  const { map } = storage()
  map.set('neonstead.settings.v1', JSON.stringify({ volume: 50, musicVolume: 240, effectsVolume: -8, motion: 'auto', quality: 'auto' }))
  expect(loadSettings()).toEqual({ volume: 50, musicVolume: 100, effectsVolume: 0, hudScale: 100, motion: 'auto', quality: 'auto', language: 'en', bindings: { up: 'W', left: 'A', down: 'S', right: 'D', jump: 'SPACE', action: 'E', food: '4', meal: '5', menu: 'ESCAPE' }, dismissedHints: [] })
})

it('reuses parsed settings without repeatedly hitting storage', () => {
  const { map, api } = storage()
  map.set('neonstead.settings.v1', JSON.stringify({ volume: 20, motion: 'off', quality: 'auto' }))
  expect(loadSettings().volume).toBe(20)
  expect(loadSettings()).toEqual({ volume: 20, musicVolume: 80, effectsVolume: 90, hudScale: 100, motion: 'off', quality: 'auto', language: 'en', bindings: { up: 'W', left: 'A', down: 'S', right: 'D', jump: 'SPACE', action: 'E', food: '4', meal: '5', menu: 'ESCAPE' }, dismissedHints: [] })
  expect(api.getItem).toHaveBeenCalledTimes(1)
  storeSettings({ volume: 55, musicVolume: 80, effectsVolume: 90, hudScale: 100, motion: 'on', quality: 'auto', language: 'en', bindings: { up: 'W', left: 'A', down: 'S', right: 'D', jump: 'SPACE', action: 'E', food: '4', meal: '5', menu: 'ESCAPE' }, dismissedHints: [] })
  expect(loadSettings()).toEqual({ volume: 55, musicVolume: 80, effectsVolume: 90, hudScale: 100, motion: 'on', quality: 'auto', language: 'en', bindings: { up: 'W', left: 'A', down: 'S', right: 'D', jump: 'SPACE', action: 'E', food: '4', meal: '5', menu: 'ESCAPE' }, dismissedHints: [] })
})

it('accepts only supported HUD scale presets', () => {
  storage(new Map([['neonstead.settings.v1', JSON.stringify({ hudScale: 120 })]]))
  expect(loadSettings().hudScale).toBe(120)
  storage(new Map([['neonstead.settings.v1', JSON.stringify({ hudScale: 143 })]]))
  expect(loadSettings().hudScale).toBe(100)
})

it('reduced motion follows the override before the media query', () => {
  expect(reducedMotionActive('on', { matches: false })).toBe(true)
  expect(reducedMotionActive('off', { matches: true })).toBe(false)
  expect(reducedMotionActive('auto', { matches: true })).toBe(true)
  expect(reducedMotionActive('auto', { matches: false })).toBe(false)
})


it('forces the English-only UI even for stored Czech settings', () => {
  storage(new Map([['neonstead.settings.v1', JSON.stringify({ language: 'cs' })]]))
  expect(loadSettings().language).toBe('en')
  storage(new Map([['neonstead.settings.v1', JSON.stringify({ language: 'xx' })]]))
  expect(loadSettings().language).toBe('en')
})


it('round-trips dismissed onboarding hints and rejects unknown hint ids', () => {
  const { map } = storage()
  map.set('neonstead.settings.v1', JSON.stringify({ dismissedHints: ['move', 'unknown', 'menu'] }))
  expect(loadSettings().dismissedHints).toEqual(['move', 'menu'])
})

it.each(['fastTravel', 'decorate'] as const)('keeps %s dismissed immediately and on reload', id => {
  const { map } = storage()
  const s = newState()
  if (id === 'fastTravel') {
    s.x += 24
    s.structures.push('relay')
    s.discovered.push('coast')
  } else {
    s.caravan.arrived = true
    Object.assign(s, world(DECORATIONS.waylights))
  }
  const earlier = ['move', 'interact', 'quickUse', 'menu']
  expect(activeHint(s, earlier)).toBe(id)
  const dismissedHints = [...earlier, id]
  storeSettings({ ...loadSettings(), dismissedHints })
  expect(activeHint(s, loadSettings().dismissedHints)).toBeUndefined()
  storage(map) // fresh storage handle forces a read, not the in-memory cache
  expect(loadSettings().dismissedHints).toEqual(dismissedHints)
  expect(activeHint(s, loadSettings().dismissedHints)).toBeUndefined()
})

it('recovers all supported IDs from existing v1 settings without accepting lookalikes or rewriting storage', () => {
  const dismissedHints = [...hintIds, 'other', 'fasttravel', '__proto__', 'constructor', ['decorate'], null, 1]
  const { api } = storage(new Map([['neonstead.settings.v1', JSON.stringify({ dismissedHints })]]))
  expect(loadSettings().dismissedHints).toEqual(hintIds)
  expect(api.setItem).not.toHaveBeenCalled()
})
