import { defaultBindings, parseBindings } from './input'
import type { InputBindings } from './input'
import type { Language } from './i18n'
import type { HintId } from './hints'

const SETTINGS_KEY = 'neonstead.settings.v1'

// Check every Field Guide ID at compile time without pulling game state into settings.
const knownHints: Record<HintId, true> = {
  move: true, interact: true, quickUse: true, menu: true, fastTravel: true, decorate: true,
}

export type MotionSetting = 'auto' | 'on' | 'off'
export type QualitySetting = 'auto' | 'sharp' | 'fast'
export type Settings = {
  volume: number
  musicVolume: number
  effectsVolume: number
  hudScale: 80 | 100 | 120
  motion: MotionSetting
  quality: QualitySetting
  language: Language
  bindings: InputBindings
  dismissedHints: string[]
}

const defaults: Settings = { volume: 80, musicVolume: 80, effectsVolume: 90, hudScale: 100, motion: 'auto', quality: 'auto', language: 'en', bindings: defaultBindings, dismissedHints: [] }

let cachedStorage: unknown
let cachedSettings: Settings | undefined

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === SETTINGS_KEY) cachedSettings = undefined
  })
}

function parseSettings(raw: string | null | undefined): Settings {
  try {
    const data = JSON.parse(raw ?? 'null')
    if (!data || typeof data !== 'object') return { ...defaults }
    const volume = (value: unknown, fallback: number) => typeof value === 'number' ? Math.max(0, Math.min(100, Math.round(value))) : fallback
    return {
      volume: volume(data.volume, defaults.volume),
      musicVolume: volume(data.musicVolume, defaults.musicVolume),
      effectsVolume: volume(data.effectsVolume, defaults.effectsVolume),
      hudScale: [80, 100, 120].includes(data.hudScale) ? data.hudScale : defaults.hudScale,
      motion: ['auto', 'on', 'off'].includes(data.motion) ? data.motion : defaults.motion,
      quality: ['auto', 'sharp', 'fast'].includes(data.quality) ? data.quality : defaults.quality,
      language: defaults.language,
      bindings: parseBindings(data.bindings),
      dismissedHints: Array.isArray(data.dismissedHints)
        ? data.dismissedHints.filter((id: unknown) => typeof id === 'string' && Object.hasOwn(knownHints, id))
        : [],
    }
  } catch {
    return { ...defaults }
  }
}

export function loadSettings(): Settings {
  let storage: Storage | undefined
  try {
    storage = localStorage
  } catch {
    storage = undefined
  }
  if (!storage) return { ...defaults }
  if (cachedSettings && storage === cachedStorage) return cachedSettings
  let raw: string | null
  try {
    raw = storage.getItem(SETTINGS_KEY)
  } catch {
    raw = null
  }
  cachedStorage = storage
  cachedSettings = parseSettings(raw)
  return cachedSettings
}

export function storeSettings(settings: Settings) {
  const serialized = JSON.stringify(settings)
  cachedSettings = parseSettings(serialized)
  try {
    localStorage.setItem(SETTINGS_KEY, serialized)
    cachedStorage = localStorage
  } catch { /* storage unavailable */ }
}

export function reducedMotionActive(motion: MotionSetting, media?: { matches: boolean }) {
  if (motion === 'on') return true
  if (motion === 'off') return false
  return Boolean(media?.matches)
}
