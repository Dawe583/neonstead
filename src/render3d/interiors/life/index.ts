/** W02 — Life interiors barrel (condenser, greenhouse). */
import * as THREE from 'three'
import type { BuiltModel, LayerDeps, ModelContext, WorldLayer } from '../../contracts'
import { roomContext } from '../shared'
import { buildCondenserInterior } from './condenser'
import { buildGreenhouseInterior } from './greenhouse'

export { buildCondenserInterior } from './condenser'
export { buildGreenhouseInterior } from './greenhouse'
export * from './lifeKit'

export type LifeInteriorId = 'condenser' | 'greenhouse'

export function buildLifeInterior(id: LifeInteriorId, ctx: ModelContext): BuiltModel {
  return id === 'condenser' ? buildCondenserInterior(ctx) : buildGreenhouseInterior(ctx)
}

export function createLifeInteriorsLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'interiors:life'
  const rooms: Partial<Record<LifeInteriorId, BuiltModel>> = {}
  for (const id of ['condenser', 'greenhouse'] as const) {
    const room = buildLifeInterior(id, roomContext(deps, id))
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
