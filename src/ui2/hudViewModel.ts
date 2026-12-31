/**
 * Pure HUD view-model selection for the React client.
 *
 * The React components stay dumb: every number/string they render is derived
 * here from the live State plus transient controller view state. This keeps
 * the HUD testable in node without React or a canvas.
 */
import {
  chapter,
  colonyVitals,
  maxEnergy,
  playerLevel,
  structureTier,
  type State,
} from '../systems/state'
import { zoneAt } from '../data/world'
import { weatherAt } from '../systems/weather'

export interface HudPromptVM {
  label: string
  keyHint: string
}

export interface HudMessageVM {
  id: number
  speaker: string
  text: string
}

export interface HudViewModel {
  mode: 'title' | 'play'
  day: number
  clock: string
  zoneName: string
  weatherLabel: string
  weatherKind: string
  energy: number
  energyMax: number
  alloy: number
  circuit: number
  seed: number
  crop: number
  emberSeed: number
  emberRoot: number
  xp: number
  level: number
  xpInto: number
  xpNeed: number
  crewCount: number
  crewMax: number
  comfortLabel: string
  chapter: number
  objective: string
  prompt: HudPromptVM | null
  message: HudMessageVM | null
  toast: string | null
  playerTileX: number
  playerTileY: number
  builtCount: number
}

export interface HudTransient {
  mode: 'title' | 'play'
  prompt: HudPromptVM | null
  message: HudMessageVM | null
  toast: string | null
  /** Override objective text (the real objective selector lands in UI lane U1). */
  objective?: string
}

export function formatClock(minutes: number): string {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440
  const h24 = Math.floor(m / 60)
  const mm = m % 60
  const ampm = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${mm.toString().padStart(2, '0')} ${ampm}`
}

/** Short objective line for the vertical slice; U1 replaces with the full selector. */
export function sliceObjective(s: State): string {
  if (chapter(s) <= 1 && Object.keys(s.crew).length === 0) {
    return 'Find Kael Vance by the campfire and recruit the first survivor.'
  }
  if (s.structures.length === 0) {
    return 'Open Colony plans and raise a Scrap Foundry on a marked pad.'
  }
  return 'Keep the colony alive: follow the gold marker and the field prompt.'
}

export function selectHud(s: State, t: HudTransient): HudViewModel {
  const tileX = Math.floor(s.x / 16)
  const tileY = Math.floor(s.y / 16)
  const zone = zoneAt(tileX, tileY)
  const weather = weatherAt(zone, s.day, s.time)
  const level = playerLevel(s)
  const vitals = colonyVitals(s)
  const energyMax = maxEnergy(s)
  return {
    mode: t.mode,
    day: s.day,
    clock: formatClock(s.time),
    zoneName: zone === 'flats' ? 'Ember Flats' : zone[0].toUpperCase() + zone.slice(1),
    weatherLabel: weather.label,
    weatherKind: weather.kind,
    energy: Math.max(0, Math.round(s.energy)),
    energyMax,
    alloy: s.inventory.alloy ?? 0,
    circuit: s.inventory.circuit ?? 0,
    seed: s.inventory.seed ?? 0,
    crop: s.inventory.crop ?? 0,
    emberSeed: s.inventory.emberSeed ?? 0,
    emberRoot: s.inventory.emberRoot ?? 0,
    xp: s.xp,
    level,
    xpInto: s.xp % 100,
    xpNeed: 100,
    crewCount: Object.keys(s.crew).length,
    crewMax: 4,
    comfortLabel: vitals.label,
    chapter: chapter(s),
    objective: t.objective ?? sliceObjective(s),
    prompt: t.prompt,
    message: t.message,
    toast: t.toast,
    playerTileX: tileX,
    playerTileY: tileY,
    builtCount: s.structures.filter(id => structureTier(s, id) >= 1).length,
  }
}
