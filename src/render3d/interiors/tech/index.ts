/** W04 — Tech interiors barrel (observatory, maglev). */
import * as THREE from 'three'
import type { BuiltModel, LayerDeps, ModelContext, WorldLayer } from '../../contracts'
import { roomContext } from '../shared'
import { buildMaglevInterior } from './maglev'
import { buildObservatoryInterior } from './observatory'

export { buildObservatoryInterior } from './observatory'
export { buildMaglevInterior } from './maglev'
export * from './roomKit'

export type TechInteriorId = 'observatory' | 'maglev'

export function buildTechInterior(id: TechInteriorId, ctx: ModelContext): BuiltModel {
  return id === 'observatory' ? buildObservatoryInterior(ctx) : buildMaglevInterior(ctx)
}

export function createTechInteriorsLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'interiors:tech'
  const rooms: Partial<Record<TechInteriorId, BuiltModel>> = {}
  for (const id of ['observatory', 'maglev'] as const) {
    const room = buildTechInterior(id, roomContext(deps, id))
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
