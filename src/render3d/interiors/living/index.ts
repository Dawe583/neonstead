/** W01 — Living interiors barrel (habitat, galley). */
import * as THREE from 'three'
import type { BuiltModel, LayerDeps, ModelContext, WorldLayer } from '../../contracts'
import { roomContext } from '../shared'
import { buildGalleyInterior } from './galley'
import { buildHabitatInterior } from './habitat'

export { buildHabitatInterior } from './habitat'
export { buildGalleyInterior } from './galley'
export * from './roomKit'
export * from './roomShell'
export * from './furniture'

export type LivingInteriorId = 'habitat' | 'galley'

export function buildLivingInterior(id: LivingInteriorId, ctx: ModelContext): BuiltModel {
  return id === 'habitat' ? buildHabitatInterior(id, ctx) : buildGalleyInterior(id, ctx)
}

export function createLivingInteriorsLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'interiors:living'
  const rooms: Partial<Record<LivingInteriorId, BuiltModel>> = {}
  for (const id of ['habitat', 'galley'] as const) {
    const room = buildLivingInterior(id, roomContext(deps, id))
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
