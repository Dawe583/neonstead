/**
 * Pure actor-view builder driven by the simulation's deterministic NPC
 * schedules (W19). Uses `crewPosition`, `settlerPosition`, `caravanArrived`,
 * day/time/weather — no hidden NPC state, no State mutation.
 *
 * Output is `ActorView[]` in simulation pixels (`world(tile)`), compatible with
 * `WorldSnapshot.actors` and L14 actor rigs.
 */
import { caravanOrder } from '../../data/caravan'
import { crewOrder } from '../../data/colony'
import { zoneAt } from '../../data/world'
import { crewPosition, settlerPosition, type SchedulePoint } from '../../systems/schedules'
import { TILE, caravanArrived, world, type State } from '../../systems/state'
import { weatherAt, type Weather } from '../../systems/weather'
import type { ActorView } from '../contracts'

export type PlayerMotion = Partial<Pick<ActorView, 'facing' | 'moving' | 'airZ'>>

/** Minutes ahead used to detect commute velocity from the deterministic schedule. */
export const SCHEDULE_LOOKAHEAD_MINUTES = 1
const MOVE_EPSILON = 1e-4

function facingFromDelta(dx: number, dy: number, fallback: ActorView['facing']): ActorView['facing'] {
  if (Math.abs(dx) < MOVE_EPSILON && Math.abs(dy) < MOVE_EPSILON) return fallback
  return Math.abs(dx) > Math.abs(dy)
    ? (dx > 0 ? 'right' : 'left')
    : (dy > 0 ? 'down' : 'up')
}

function idleFacingFor(from: SchedulePoint, to: SchedulePoint): ActorView['facing'] {
  return facingFromDelta(to.x - from.x, to.y - from.y, 'down')
}

function weatherAtPlayer(s: State): Weather {
  return weatherAt(zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE)), s.day, s.time).kind
}

function scheduleActor(
  id: string,
  kind: 'crew' | 'settler',
  roleId: ActorView['roleId'],
  position: SchedulePoint,
  next: SchedulePoint,
  idleFacing: ActorView['facing'],
  speed: number,
): ActorView {
  const dx = next.x - position.x
  const dy = next.y - position.y
  const moving = Math.hypot(dx, dy) > MOVE_EPSILON
  const p = world(position)
  return {
    id,
    kind,
    roleId,
    px: p.x,
    py: p.y,
    facing: moving ? facingFromDelta(dx, dy, idleFacing) : idleFacing,
    moving,
    airZ: 0,
    visible: true,
    isPlayer: false,
    moveSpeed: moving ? speed : 0,
  }
}

/**
 * Build the player plus all recruited crew and (once the caravan has arrived)
 * all settlers. `playerView` supplies runtime motion for the warden.
 */
export function buildActorViews(s: State, playerView: PlayerMotion = {}): ActorView[] {
  const weather = weatherAtPlayer(s)
  const speed = weather === 'ember-dust' ? 0.75 : 1
  const nextTime = s.time + SCHEDULE_LOOKAHEAD_MINUTES
  const views: ActorView[] = [{
    id: 'player',
    kind: 'warden',
    px: s.x,
    py: s.y,
    facing: playerView.facing ?? 'down',
    moving: playerView.moving ?? false,
    airZ: playerView.airZ ?? 0,
    visible: true,
    isPlayer: true,
    moveSpeed: playerView.moving ? 1 : 0,
  }]

  for (const id of crewOrder) {
    if (s.crew[id] === undefined) continue
    const recruited = true
    const pos = crewPosition(id, s.time, s.day, recruited, s.arkProjects)
    const next = crewPosition(id, nextTime, s.day, recruited, s.arkProjects)
    const rest = crewPosition(id, 2 * 60, s.day, recruited, s.arkProjects)
    const work = crewPosition(id, 12 * 60, s.day, recruited, s.arkProjects)
    views.push(scheduleActor(
      `crew:${id}`, 'crew', id, pos, next,
      idleFacingFor(rest, work), speed,
    ))
  }

  if (caravanArrived(s)) {
    for (const id of caravanOrder) {
      const pos = settlerPosition(id, s.time, s.day, s.arkProjects)
      const next = settlerPosition(id, nextTime, s.day, s.arkProjects)
      const rest = settlerPosition(id, 2 * 60, s.day, s.arkProjects)
      const work = settlerPosition(id, 12 * 60, s.day, s.arkProjects)
      views.push(scheduleActor(
        `settler:${id}`, 'settler', id, pos, next,
        idleFacingFor(rest, work), speed,
      ))
    }
  }

  return views
}
