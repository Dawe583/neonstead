const SETTINGS_KEY = 'neonstead.settings.v1'

export type MotionSetting = 'auto' | 'on' | 'off'
export type Settings = {
  volume: number
  motion: MotionSetting
}

const defaults: Settings = { volume: 80, motion: 'auto' }

let cachedRaw: string | null | undefined
let cachedSettings: Settings | undefined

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
  let raw: string | null | undefined
  try {
    raw = localStorage.getItem(SETTINGS_KEY)
  } catch {
    raw = null
  }
  if (cachedSettings && raw === cachedRaw) return cachedSettings
  cachedRaw = raw
  cachedSettings = parseSettings(raw)
  return cachedSettings
}

export function storeSettings(settings: Settings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) } catch { /* storage unavailable */ }
}

export function reducedMotionActive(motion: MotionSetting, media?: { matches: boolean }) {
  if (motion === 'on') return true
  if (motion === 'off') return false
  return Boolean(media?.matches)
}
