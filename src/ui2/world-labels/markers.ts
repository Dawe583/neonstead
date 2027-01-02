/**
 * Pure derivation of floating world markers from the live HUD + State.
 *
 * Markers are expressed in simulation pixels (TILE = 16), matching the
 * `WorldMarker` contract in `src/render3d/contracts.ts`. Crew labels use the
 * canonical `crewPosition` schedule (tile coordinates) converted via `world()`.
 */
import { CREW, type CrewId } from '../../data/colony'
import { crewPosition } from '../../systems/schedules'
import {
  world,
  type Point,
  type State,
} from '../../systems/state'
import type { HudViewModel } from '../hudViewModel'
import type { WorldMarker } from '../../render3d/contracts'

export interface MarkerTarget extends Point {
  type: string
  id?: string
}

export interface MarkerInput {
  hud: HudViewModel
  state: State
  /** Nearest actionable target from `currentTarget(state)`, if any. */
  target?: MarkerTarget | null
  /** Maximum number of crew name tags shown at once (default 4). */
  maxCrewLabels?: number
}

/** Short human-readable objective label for a target action type. */
export function objectiveLabelFor(type: string): string {
  if (type.startsWith('site-')) return 'Expedition site'
  if (type.startsWith('wreck')) return 'Salvage'
  if (type.startsWith('crew')) return 'Survivor'
  if (type.startsWith('structure') || type.startsWith('build')) return 'Construction'
  return 'Objective'
}

/**
 * Derive interact, objective, crew-name and low-energy markers in priority
 * order. All coordinates are deterministic and finite.
 */
export function deriveMarkers(input: MarkerInput): WorldMarker[] {
  const { hud, state } = input
  if (hud.mode !== 'play') return []
  const markers: WorldMarker[] = []
  const player = world({ x: hud.playerTileX, y: hud.playerTileY })

  if (hud.prompt) {
    markers.push({
      id: 'interact:prompt',
      px: player.x,
      py: player.y,
      heightU: 2.6,
      kind: 'interact',
      text: hud.prompt.label,
      tone: 'mint',
    })
  }

  if (input.target) {
    const target = world(input.target)
    markers.push({
      id: `objective:${input.target.type}:${input.target.id ?? ''}`,
      px: target.x,
      py: target.y,
      heightU: 3.2,
      kind: 'objective',
      text: objectiveLabelFor(input.target.type),
      tone: 'gold',
    })
  }

  const limit = Number.isFinite(input.maxCrewLabels)
    ? Math.max(0, Math.min(8, input.maxCrewLabels!))
    : 4
  const crewIds = Object.keys(state.crew) as CrewId[]
  for (const id of crewIds.slice(0, limit)) {
    const pos = crewPosition(id, state.time, state.day, true, state.arkProjects)
    const px = world(pos)
    markers.push({
      id: `name:${id}`,
      px: px.x,
      py: px.y,
      heightU: 2.2,
      kind: 'name',
      text: CREW[id].name,
      tone: 'cyan',
    })
  }

  if (hud.energyMax > 0 && hud.energy / hud.energyMax <= 0.16) {
    markers.push({
      id: 'damage:energy',
      px: player.x,
      py: player.y,
      heightU: 3.8,
      kind: 'damage',
      text: 'Low energy',
      tone: 'pink',
    })
  }

  return markers
}
