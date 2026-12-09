const SETTINGS_KEY = 'neonstead.settings.v1'

export type MotionSetting = 'auto' | 'on' | 'off'
export type Settings = {
  volume: number
  motion: MotionSetting
}

const defaults: Settings = { volume: 80, motion: 'auto' }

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
    return {
      volume: typeof data.volume === 'number' ? Math.max(0, Math.min(100, Math.round(data.volume))) : defaults.volume,
      motion: ['auto', 'on', 'off'].includes(data.motion) ? data.motion : defaults.motion,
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
