import { CARAVAN_SETTLERS } from '../data/caravan'
import { CREW } from '../data/colony'
import { ARK_PROJECTS } from '../data/story'
import type { SettlerId } from '../data/caravan'
import type { CrewId } from '../data/colony'
import type { ArkProjectId } from '../data/story'
import { weatherAt } from './weather'

export type SchedulePoint = { x: number; y: number }

const COMMUTE_MINUTES = 30
const MORNING_COMMUTE_START = 7.5 * 60
const WORKDAY_START = 8 * 60
const WORKDAY_END = 18 * 60
const EVENING_COMMUTE_END = 18.5 * 60

function blend(a: SchedulePoint, b: SchedulePoint, t: number): SchedulePoint {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

function commutePhase(time: number, day: number) {
  if (weatherAt('flats', day, time).kind === 'neon-rain') return 'rest'
  if (time < MORNING_COMMUTE_START || time >= EVENING_COMMUTE_END) return 'rest'
  if (time < WORKDAY_START) return 'outbound'
  if (time < WORKDAY_END) return 'work'
  return 'returning'
}

function commute(rest: SchedulePoint, work: SchedulePoint, time: number, day: number): SchedulePoint {
  const phase = commutePhase(time, day)
  if (phase === 'rest') return rest
  if (phase === 'outbound') return blend(rest, work, (time - MORNING_COMMUTE_START) / COMMUTE_MINUTES)
  if (phase === 'work') return work
  return blend(work, rest, (time - WORKDAY_END) / COMMUTE_MINUTES)
}

function tendsHydroponics(id: SettlerId, arkProjects: readonly ArkProjectId[]) {
  return id === 'ila' && arkProjects.includes('hydroponics')
}

export function settlerArkShift(id: SettlerId, time: number, day: number, arkProjects: readonly ArkProjectId[]) {
  return tendsHydroponics(id, arkProjects) ? commutePhase(time, day) : undefined
}

function settlerWork(id: SettlerId, arkProjects: readonly ArkProjectId[]): SchedulePoint {
  if (tendsHydroponics(id, arkProjects)) return { x: ARK_PROJECTS.hydroponics.x, y: ARK_PROJECTS.hydroponics.y }
  return CARAVAN_SETTLERS[id].work
}

const NIGHT_WATCH: Record<SettlerId, SchedulePoint[]> = {
  mira: [{ x: 37, y: 32 }, { x: 36, y: 32 }, { x: 38, y: 32 }],
  tobin: [{ x: 35, y: 34 }, { x: 36, y: 34 }, { x: 35, y: 33 }],
  ila: [{ x: 39, y: 34 }, { x: 40, y: 34 }, { x: 38, y: 35 }],
}

function settlerRest(id: SettlerId, time: number, day: number): SchedulePoint {
  const settler = CARAVAN_SETTLERS[id]
  const hours = time / 60
  if (hours < 5.5 || hours >= 19.5) {
    const watch = NIGHT_WATCH[id]
    const index = Math.abs(day + Object.keys(NIGHT_WATCH).indexOf(id)) % watch.length
    return watch[index]
  }
  return { x: settler.x, y: settler.y }
}

/** Deterministic caravan positions in tile coordinates; no hidden NPC simulation state is persisted. */
export function settlerPosition(id: SettlerId, time: number, day: number, arkProjects: readonly ArkProjectId[] = []): SchedulePoint {
  const settler = CARAVAN_SETTLERS[id]
  return commute(settlerRest(id, time, day), settlerWork(id, arkProjects), time, day)
}

function crewWork(id: CrewId, arkProjects: readonly ArkProjectId[]): SchedulePoint {
  if (id === 'nova' && arkProjects.includes('medbay')) return { x: ARK_PROJECTS.medbay.x, y: ARK_PROJECTS.medbay.y }
  if (id === 'kael' && arkProjects.includes('fabricator')) return { x: ARK_PROJECTS.fabricator.x, y: ARK_PROJECTS.fabricator.y }
  if (id === 'lyra' && arkProjects.includes('signalArchive')) return { x: ARK_PROJECTS.signalArchive.x, y: ARK_PROJECTS.signalArchive.y }
  if (id === 'jax' && arkProjects.includes('shuttleBay')) return { x: ARK_PROJECTS.shuttleBay.x, y: ARK_PROJECTS.shuttleBay.y }
  return CREW[id].work
}

/** Recruited crew follow their routines; stranded crew wait exactly where the player finds them. */
export function crewPosition(id: CrewId, time: number, day: number, recruited: boolean, arkProjects: readonly ArkProjectId[] = []): SchedulePoint {
  const crew = CREW[id]
  if (!recruited) return { x: crew.x, y: crew.y }
  return commute(crew.rest, crewWork(id, arkProjects), time, day)
}
