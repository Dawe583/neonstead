/** W05 — Social interiors barrel (lodge, watchroom, lantern). */
import * as THREE from 'three'
import type { BuiltModel, LayerDeps, ModelContext, WorldLayer } from '../../contracts'
import { roomContext } from '../shared'
import { buildLanternInterior } from './lantern'
import { buildLodgeInterior } from './lodge'
import { buildWatchroomInterior } from './watchroom'

export { buildLodgeInterior } from './lodge'
export { buildWatchroomInterior } from './watchroom'
export { buildLanternInterior } from './lantern'
export * from './roomKit'
export * from './furnitureKit'

export type SocialInteriorId = 'lodge' | 'watchroom' | 'lantern'

export function buildSocialInterior(id: SocialInteriorId, ctx: ModelContext): BuiltModel {
  return id === 'lodge'
    ? buildLodgeInterior(id, ctx)
    : id === 'watchroom' ? buildWatchroomInterior(id, ctx) : buildLanternInterior(id, ctx)
}

export function createSocialInteriorsLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'interiors:social'
  const rooms: Partial<Record<SocialInteriorId, BuiltModel>> = {}
  for (const id of ['lodge', 'watchroom', 'lantern'] as const) {
    const room = buildSocialInterior(id, roomContext(deps, id))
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
