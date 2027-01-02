/** W03 — Industry interiors barrel (refinery, relay). */
import * as THREE from 'three'
import type { BuiltModel, LayerDeps, ModelContext, WorldLayer } from '../../contracts'
import { roomContext } from '../shared'
import { buildRefineryInterior } from './refinery'
import { buildRelayInterior } from './relay'

export { buildRefineryInterior } from './refinery'
export { buildRelayInterior } from './relay'
export * from './kit'
export * from './props'

export type IndustryInteriorId = 'refinery' | 'relay'

export function buildIndustryInterior(id: IndustryInteriorId, ctx: ModelContext): BuiltModel {
  return id === 'refinery' ? buildRefineryInterior(ctx) : buildRelayInterior(ctx)
}

export function createIndustryInteriorsLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'interiors:industry'
  const rooms: Partial<Record<IndustryInteriorId, BuiltModel>> = {}
  for (const id of ['refinery', 'relay'] as const) {
    const room = buildIndustryInterior(id, roomContext(deps, id))
    room.root.visible = false
    rooms[id] = room
    group.add(room.root)
  }
  return {
    group,
    update: (dt, time) => {
      for (const room of Object.values(rooms)) {
        if (room?.root.visible) room.update?.(dt, time)
      }
    },
    dispose: () => {
      for (const room of Object.values(rooms)) room?.dispose?.()
      group.clear()
    },
  }
}
