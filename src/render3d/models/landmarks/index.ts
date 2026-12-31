/**
 * L12 LANDMARKS lane barrel — colony silhouette factories + world layer.
 *
 * The layer places every non-ARK entry of data/world.ts `landmarks` at its
 * data tile centre (tile indices -> world() pixels -> pxToU units, i.e.
 * (x + 0.5, 0, y + 0.5)). The ARK entry is skipped: the ARK lane owns it.
 *
 * Extra archetype factories requested by the lane brief (waterTower,
 * roadBridge, railViaduct) are exported and registered but not auto-placed:
 * no matching positions exist in the old colony scene/data. See the lane
 * report for the viaduct ownership note (expedition SITES.viaduct (21,30)).
 */
import * as THREE from 'three'
import { landmarks as DATA_LANDMARKS } from '../../../data/world'
import { world } from '../../../systems/state'
import { hash01, pxToU } from '../../coords'
import { PALETTE } from '../../core/palette'
import { registerModel } from '../../core/ModelRegistry'
import type { LayerDeps, ModelContext, WorldLayer, WorldSnapshot } from '../../contracts'
import {
  createBeaconPylon,
  createBioDome,
  createCommTower,
  createGatePylon,
  createLander,
  createRailViaduct,
  createRig,
  createRoadBridge,
  createSolarArray,
  createTent,
  createWaterTower,
  type LandmarkOptions,
} from './landmarks'

export {
  createBeaconPylon,
  createBioDome,
  createCommTower,
  createGatePylon,
  createLander,
  createRailViaduct,
  createRig,
  createRoadBridge,
  createSolarArray,
  createTent,
  createWaterTower,
} from './landmarks'
export type { LandmarkOptions } from './landmarks'
export { countTriangles, assertFinite } from './landmarkKit'

export const LANDMARKS_LAYER_NAME = 'landmarks-layer'

/** Stable registry ids exposed by this lane. */
export const LANDMARK_KIND_IDS = [
  'landmark:commTower',
  'landmark:tower',
  'landmark:waterTower',
  'landmark:roadBridge',
  'landmark:railViaduct',
  'landmark:bioDome',
  'landmark:dome',
  'landmark:beaconPylon',
  'landmark:beacon',
  'landmark:gatePylon',
  'landmark:gate',
  'landmark:lander',
  'landmark:rig',
  'landmark:tent',
  'landmark:solarArray',
  'landmark:solar',
] as const

type LandmarkFactory = (ctx: ModelContext, opts?: LandmarkOptions) => ReturnType<typeof createCommTower>

/** Maps the old scene's data `type` to its 3D factory. */
const DATA_FACTORIES: Record<string, LandmarkFactory> = {
  tower: (ctx, opts) => createCommTower(ctx, opts),
  solar: ctx => createSolarArray(ctx),
  dome: ctx => createBioDome(ctx),
  beacon: (ctx, opts) => createBeaconPylon(ctx, opts),
  gate: ctx => createGatePylon(ctx),
  lander: ctx => createLander(ctx),
  rig: ctx => createRig(ctx),
  tent: (ctx, opts) => createTent(ctx, opts),
}

export interface LandmarkPlacement {
  type: string
  x: number
  y: number
  position: { x: number; y: number; z: number }
}

/** Exact tile-centre placements the layer uses (ARK excluded). */
export function landmarkPlacements(): LandmarkPlacement[] {
  return DATA_LANDMARKS.filter(p => p.type !== 'ark').map(p => {
    const w = world(p)
    return {
      type: p.type,
      x: p.x,
      y: p.y,
      position: { x: pxToU(w.x), y: 0, z: pxToU(w.y) },
    }
  })
}

/** Builds and places all data-driven colony landmarks. */
export function createLandmarksLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = LANDMARKS_LAYER_NAME

  const baseCtx: ModelContext = {
    quality: deps.quality,
    time: 0,
    seed: 0,
    palette: PALETTE,
    materials: deps.materials,
  }
  const updaters: Array<(dt: number, time: number) => void> = []
  const disposers: Array<() => void> = []

  DATA_LANDMARKS.forEach((p, index) => {
    if (p.type === 'ark') return
    const factory = DATA_FACTORIES[p.type]
    if (!factory) return
    const seed = Math.floor(hash01(p.x, p.y) * 1_000_000)
    const ctx: ModelContext = { ...baseCtx, seed }
    const built = factory(ctx, { seed, variant: index % 2 })
    const w = world(p)
    built.root.position.set(pxToU(w.x), 0, pxToU(w.y))
    built.root.name = `landmark-instance:${p.type}:${p.x}:${p.y}`
    built.root.userData.landmarkType = p.type
    group.add(built.root)
    if (built.update) updaters.push(built.update)
    if (built.dispose) disposers.push(built.dispose)
  })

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

// ---- Registry side effects (orchestrator imports this barrel) ----
function register(kind: string, factory: LandmarkFactory): void {
  registerModel(kind, (desc, ctx) => {
    const d = desc as { seed?: number; variant?: number }
    return factory(ctx, {
      seed: typeof d.seed === 'number' ? d.seed : ctx.seed,
      variant: typeof d.variant === 'number' ? d.variant : undefined,
    })
  })
}

register('landmark:commTower', createCommTower)
register('landmark:tower', createCommTower)
register('landmark:waterTower', createWaterTower)
register('landmark:roadBridge', createRoadBridge)
register('landmark:railViaduct', createRailViaduct)
register('landmark:bioDome', createBioDome)
register('landmark:dome', createBioDome)
register('landmark:beaconPylon', createBeaconPylon)
register('landmark:beacon', createBeaconPylon)
register('landmark:gatePylon', createGatePylon)
register('landmark:gate', createGatePylon)
register('landmark:lander', createLander)
register('landmark:rig', createRig)
register('landmark:tent', createTent)
register('landmark:solarArray', createSolarArray)
register('landmark:solar', createSolarArray)
