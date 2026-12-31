/**
 * L12 ARK lane barrel — Ark ship, restoration stations and world layer.
 *
 * Coordinate convention (verified against scenes/ColonyScene.ts bakeArk and
 * systems/state.ts `world`): story.ts ARK/ARK_PROJECTS/ARK_STATIONS values are
 * TILE INDICES, not pixels. `world({x,y}) = { x: x*16+8, y: y*16+8 }`, then
 * `pxToU` divides by 16, so the ARK root lands at tile centre (73.5, 52.5).
 *
 * The layer owns one ship root at the ARK point and attaches the five station
 * modules to the ship's `station:<id>` anchors. The orchestrator mounts
 * `layer.group` in World3D and forwards update/dispose.
 */
import * as THREE from 'three'
import { ARK } from '../../../data/story'
import { world } from '../../../systems/state'
import { hash01, pxToU } from '../../coords'
import { PALETTE } from '../../core/palette'
import type { LayerDeps, ModelContext, WorldLayer, WorldSnapshot } from '../../contracts'
import { ARK_SHIP_NAME, createArkShip } from './arkShip'
import { ARK_STATION_IDS, createArkStation } from './arkStations'

export { ARK_SHIP_KIND, ARK_SHIP_NAME, createArkShip } from './arkShip'
export {
  ARK_DECK_TOP,
  ARK_STATION_IDS,
  ARK_STATION_SLOTS,
  createArkStation,
} from './arkStations'
export { countTriangles, assertFinite } from './arkKit'

export const ARK_LAYER_NAME = 'ark-layer'

/** Exact 3D tile-unit position of the ARK data point (tile centre). */
export function arkWorldPosition(): { x: number; y: number; z: number } {
  const p = world(ARK)
  return { x: pxToU(p.x), y: 0, z: pxToU(p.y) }
}

/** Deterministic ModelContext for layer-built models. */
export function arkModelContext(deps: LayerDeps): ModelContext {
  return {
    quality: deps.quality,
    time: 0,
    seed: Math.floor(hash01(ARK.x, ARK.y) * 1_000_000),
    palette: PALETTE,
    materials: deps.materials,
  }
}

/** Builds the Ark hero asset plus its five attached restoration modules. */
export function createArkLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = ARK_LAYER_NAME

  const ctx = arkModelContext(deps)
  const ship = createArkShip(ctx)
  const at = arkWorldPosition()
  ship.root.position.set(at.x, at.y, at.z)
  group.add(ship.root)

  const updaters: Array<(dt: number, time: number) => void> = []
  const disposers: Array<() => void> = []
  if (ship.update) updaters.push(ship.update)
  if (ship.dispose) disposers.push(ship.dispose)

  for (const id of ARK_STATION_IDS) {
    const station = createArkStation(id, ctx)
    station.root.userData.arkProject = id
    const anchor = ship.anchors[`station:${id}`]
    if (anchor) anchor.add(station.root)
    else ship.root.add(station.root)
    if (station.update) updaters.push(station.update)
    if (station.dispose) disposers.push(station.dispose)
  }

  return {
    group,
    update: (dt: number, time: number, _snap: WorldSnapshot) => {
      for (const update of updaters) update(dt, time)
    },
    dispose: () => {
      for (const dispose of disposers) dispose()
    },
  }
}
