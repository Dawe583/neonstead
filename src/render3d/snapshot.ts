/**
 * Pure projection of the live game State into the WorldSnapshot the Three
 * renderer syncs from. No Three objects here — only plain data — so the
 * mapping stays unit-testable and the renderer can stay declarative.
 */
import { caravanOrder } from '../data/caravan'
import { CAMP, PLOT, STRUCTURES, crewOrder, facilityOrder } from '../data/colony'
import { crewPosition, settlerPosition } from '../systems/schedules'
import { zoneAt } from '../data/world'
import { weatherAt } from '../systems/weather'
import { caravanArrived, sheltersSecured, structureTier, world, type State } from '../systems/state'
import type { ActorView, StructureView, WorldSnapshot } from './contracts'

export interface PlayerViewState {
  facing: ActorView['facing']
  moving: boolean
  airZ: number
}

function tilePoint(t: { x: number; y: number }) {
  return world(t)
}

export function buildWorldSnapshot(s: State, view: PlayerViewState, revision: number): WorldSnapshot {
  const player: ActorView = {
    id: 'player',
    kind: 'warden',
    px: s.x,
    py: s.y,
    facing: view.facing,
    moving: view.moving,
    airZ: view.airZ,
    visible: true,
    isPlayer: true,
    moveSpeed: view.moving ? 1 : 0,
  }

  const actors: ActorView[] = []

  for (const id of crewOrder) {
    const p = tilePoint(crewPosition(id, s.time, s.day, s.crew[id] !== undefined, s.arkProjects))
    actors.push({
      id: `crew:${id}`,
      kind: 'crew',
      roleId: id,
      px: p.x,
      py: p.y,
      facing: 'down',
      moving: false,
      airZ: 0,
      visible: true,
      isPlayer: false,
      moveSpeed: 0,
    })
  }

  if (caravanArrived(s)) {
    for (const id of caravanOrder) {
      const p = tilePoint(settlerPosition(id, s.time, s.day, s.arkProjects))
      actors.push({
        id: `settler:${id}`,
        kind: 'settler',
        roleId: id,
        px: p.x,
        py: p.y,
        facing: 'down',
        moving: false,
        airZ: 0,
        visible: true,
        isPlayer: false,
        moveSpeed: 0,
      })
    }
  }

  const structures: StructureView[] = facilityOrder.map(id => {
    const p = tilePoint(STRUCTURES[id])
    const built = s.structures.includes(id)
    const constructionDay = s.construction[id]
    return {
      id,
      x: p.x,
      y: p.y,
      tier: structureTier(s, id) as 1 | 2 | 3,
      built,
      // Construction completes at the next dawn; while the completion day is
      // still ahead the scaffold overlay is shown by World3D.
      progress: built ? 1 : constructionDay !== undefined ? 0.5 : 0,
      constructionDay,
      underConstruction: constructionDay !== undefined,
    }
  })

  const camp = tilePoint(CAMP)
  const plot = tilePoint(PLOT)

  const tileX = Math.floor(s.x / 16)
  const tileY = Math.floor(s.y / 16)
  const weather = weatherAt(zoneAt(tileX, tileY), s.day, s.time)

  return {
    player,
    actors,
    structures,
    plots: [{ x: plot.x, y: plot.y, plot: s.plot }],
    camp: { x: camp.x, y: camp.y },
    timeMinutes: s.time,
    day: s.day,
    weather: weather.kind,
    intensity: weather.intensity,
    secured: sheltersSecured(s),
    revision,
  }
}
