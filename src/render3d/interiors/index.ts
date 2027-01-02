/**
 * Neonstead 3D interiors barrel — all 11 rooms from INTERIORS.
 *
 * Canonical frame for every room:
 *   root named `room:<id>` at (0,0,0), floor top at y = 0 spanning
 *   [0..16] x [0..11] tile units (ROOM_SIZE / TILE), +Z door opening at
 *   ROOM_EXIT, anchors `door`, `spawn`, `label`, `station:<...>` matching
 *   INTERIORS[id].stations. Sim pixel (px, py) maps to (px/16, 0, py/16).
 *
 * Deterministic, node-safe (no canvasTexture/DOM), shadows on all solids,
 * ≤50k triangles per room, disposal through unique geometry tracking.
 */
import * as THREE from 'three'
import { interiorIds } from '../../data/interiors'
import type { InteriorId } from '../../data/interiors'
import type { BuiltModel, LayerDeps, ModelContext, WorldLayer } from '../contracts'
import { buildIndustryInterior } from './industry'
import type { IndustryInteriorId } from './industry'
import { buildLifeInterior } from './life'
import type { LifeInteriorId } from './life'
import { buildLivingInterior } from './living'
import type { LivingInteriorId } from './living'
import { roomContext } from './shared'
import { buildSocialInterior } from './social'
import type { SocialInteriorId } from './social'
import { buildTechInterior } from './tech'
import type { TechInteriorId } from './tech'

export * from './shared'
export {
  buildHabitatInterior, buildGalleyInterior, buildLivingInterior, createLivingInteriorsLayer,
} from './living'
export {
  buildCondenserInterior, buildGreenhouseInterior, buildLifeInterior, createLifeInteriorsLayer,
} from './life'
export {
  buildRefineryInterior, buildRelayInterior, buildIndustryInterior, createIndustryInteriorsLayer,
} from './industry'
export {
  buildObservatoryInterior, buildMaglevInterior, buildTechInterior, createTechInteriorsLayer,
} from './tech'
export {
  buildLodgeInterior, buildWatchroomInterior, buildLanternInterior,
  buildSocialInterior, createSocialInteriorsLayer,
} from './social'

/** Build any of the 11 INTERIORS rooms by id. */
export function buildInteriorRoom(id: InteriorId, ctx: ModelContext): BuiltModel {
  switch (id) {
    case 'habitat':
    case 'galley':
      return buildLivingInterior(id as LivingInteriorId, ctx)
    case 'condenser':
    case 'greenhouse':
      return buildLifeInterior(id as LifeInteriorId, ctx)
    case 'refinery':
    case 'relay':
      return buildIndustryInterior(id as IndustryInteriorId, ctx)
    case 'observatory':
    case 'maglev':
      return buildTechInterior(id as TechInteriorId, ctx)
    case 'lodge':
    case 'watchroom':
    case 'lantern':
      return buildSocialInterior(id as SocialInteriorId, ctx)
    default: {
      const exhaustive: never = id
      throw new Error(`Unknown interior: ${String(exhaustive)}`)
    }
  }
}

export interface InteriorsLayer extends WorldLayer {
  /** All 11 canonical room models, keyed by InteriorId. */
  rooms: Record<InteriorId, BuiltModel>
  /** Show one room (and hide the other 10), or pass null to hide all. */
  show: (id: InteriorId | null) => void
}

/**
 * Self-contained layer holding all 11 rooms (initially hidden). World3D mounts
 * `group`, calls `show(activeId)` on interior entry/exit, and positions
 * `rooms[activeId].root` at the desired world offset (door anchor aligns with
 * the exterior door).
 */
export function createInteriorsLayer(deps: LayerDeps): InteriorsLayer {
  const group = new THREE.Group()
  group.name = 'interiors'
  const rooms = {} as Record<InteriorId, BuiltModel>
  for (const id of interiorIds) {
    const room = buildInteriorRoom(id, roomContext(deps, id))
    room.root.visible = false
    rooms[id] = room
    group.add(room.root)
  }
  const show = (id: InteriorId | null) => {
    for (const key of interiorIds) rooms[key].root.visible = key === id
  }
  return {
    group,
    rooms,
    show,
    update: (dt, time) => {
      for (const id of interiorIds) {
        if (rooms[id].root.visible) rooms[id].update?.(dt, time)
      }
    },
    dispose: () => {
      for (const id of interiorIds) rooms[id].dispose?.()
      group.clear()
    },
  }
}
