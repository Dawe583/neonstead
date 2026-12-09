import { CARAVAN_SETTLERS } from '../data/caravan'
import type { SettlerId } from '../data/caravan'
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

/** Deterministic caravan positions in tile coordinates; no hidden NPC simulation state is persisted. */
export function settlerPosition(id: SettlerId, time: number, day: number): SchedulePoint {
  const settler = CARAVAN_SETTLERS[id]
  const rest = { x: settler.x, y: settler.y }
  if (weatherAt('flats', day, time).kind === 'neon-rain') return rest
  if (time < MORNING_COMMUTE_START || time >= EVENING_COMMUTE_END) return rest
  if (time < WORKDAY_START) return blend(rest, settler.work, (time - MORNING_COMMUTE_START) / COMMUTE_MINUTES)
  if (time < WORKDAY_END) return settler.work
  return blend(settler.work, rest, (time - WORKDAY_END) / COMMUTE_MINUTES)
}
