/**
 * createTransportLayer — the L13 transport world layer.
 *
 * Composes the Glassline rail layer, deterministic freight containers and
 * coast boats, plus the maglev capsule parked at a sensible static pose
 * (the colony station). The layer update only animates idle motion (glow
 * pulse, boat bob, capsule hover); it does NOT move the capsule from game
 * state because `WorldLayer.update` receives a `WorldSnapshot`, which lacks
 * the live `structures` / `sites` state and the render clock.
 *
 * Live capsule driving: the orchestrator calls the exported
 * `updateCapsule(capsuleRoot, state, elapsedSeconds)` each frame with the
 * real `State` (see capsule.ts). The returned handle exposes `capsuleRoot`.
 */
import * as THREE from 'three'
import { TILE } from '../../../systems/state'
import type { BuiltModel, LayerDeps, ModelContext, WorldLayer, WorldSnapshot } from '../../contracts'
import { COLONY_STATION_U } from './railPath'
import { createRailLayer, type RailLayer } from './railLayer'
import { createCapsuleModel, poseCapsule, type CapsulePoseLike } from './capsule'
import { createContainerModel } from './containers'
import { createBoatModel } from './boats'
import { planBoats, planContainers, type BoatPlacement, type ContainerPlacement } from './placements'

export interface TransportLayerOptions {
  /** Build the rail layer (default true). */
  rail?: boolean
  /** Build freight containers (default true). */
  containers?: boolean
  /** Build coast boats (default true). */
  boats?: boolean
  /** Build the static capsule (default true). */
  capsule?: boolean
  /** Pass-through to the rail layer's station edge (default true). */
  stationEdges?: boolean
}

export interface TransportLayerHandle extends WorldLayer {
  railLayer: RailLayer | null
  capsuleRoot: THREE.Group | null
  capsuleModel: BuiltModel | null
  containerPlacements: ContainerPlacement[]
  boatPlacements: BoatPlacement[]
}

/** Static preview pose: capsule at the colony station rail point, facing east. */
export const STATION_PREVIEW_POSE: CapsulePoseLike = {
  x: COLONY_STATION_U.x * TILE,
  y: COLONY_STATION_U.z * TILE,
  angle: 0,
}

function modelContext(deps: LayerDeps): ModelContext {
  return {
    quality: deps.quality,
    time: 0,
    seed: 1337,
    palette: deps.materials.palette,
    materials: deps.materials,
  }
}

/** Create the full transport layer. */
export function createTransportLayer(
  deps: LayerDeps,
  options: TransportLayerOptions = {},
): TransportLayerHandle {
  const opts = {
    rail: options.rail ?? true,
    containers: options.containers ?? true,
    boats: options.boats ?? true,
    capsule: options.capsule ?? true,
    stationEdges: options.stationEdges ?? true,
  }

  const group = new THREE.Group()
  group.name = 'transport-layer'
  const ctx = modelContext(deps)

  let railLayer: RailLayer | null = null
  if (opts.rail) {
    railLayer = createRailLayer(deps, { stationEdges: opts.stationEdges })
    group.add(railLayer.group)
  }

  // ---- Freight containers ----
  const containerPlacements = opts.containers ? planContainers() : []
  const containerModels: BuiltModel[] = []
  for (const p of containerPlacements) {
    const model = createContainerModel(ctx, p.variant)
    model.root.position.set(p.x, p.y, p.z)
    model.root.rotation.y = p.yaw
    group.add(model.root)
    containerModels.push(model)
  }

  // ---- Boats ----
  const boatPlacements = opts.boats ? planBoats() : []
  const boatModels: BuiltModel[] = []
  for (const p of boatPlacements) {
    const model = createBoatModel(ctx, p.variant)
    model.root.position.set(p.x, p.y, p.z)
    model.root.rotation.y = p.yaw
    group.add(model.root)
    boatModels.push(model)
  }

  // ---- Capsule (static until the orchestrator drives it) ----
  let capsuleModel: BuiltModel | null = null
  let capsuleRoot: THREE.Group | null = null
  if (opts.capsule) {
    capsuleModel = createCapsuleModel(ctx)
    capsuleRoot = capsuleModel.root
    poseCapsule(capsuleRoot, STATION_PREVIEW_POSE)
    capsuleRoot.visible = true
    group.add(capsuleRoot)
  }

  return {
    group,
    railLayer,
    capsuleRoot,
    capsuleModel,
    containerPlacements,
    boatPlacements,
    update: (dt: number, time: number, snap: WorldSnapshot) => {
      // The snapshot carries the built facilities: use it for the rail glow
      // power state. When no snapshot structures are present (focused tests,
      // standalone preview) the layer keeps its powered preview default.
      const maglevBuilt = snap?.structures?.some(s => s.id === 'maglev' && s.built)
      if (railLayer && maglevBuilt !== undefined) railLayer.setPowered(maglevBuilt)
      railLayer?.update?.(dt, time, snap)

      // Before the orchestrator claims the capsule via updateCapsule(root,
      // state), keep the static preview pose but honour the built state so a
      // fresh colony does not show a running capsule. Once claimed, the
      // orchestrator owns visibility and transform entirely.
      if (capsuleRoot && capsuleRoot.userData.transportDriven !== true && snap?.structures) {
        capsuleRoot.visible = maglevBuilt ?? true
      }
      capsuleModel?.update?.(dt, time)
      for (const b of boatModels) b.update?.(dt, time)
    },
    dispose: () => {
      railLayer?.dispose?.()
      capsuleModel?.dispose?.()
      for (const m of [...containerModels, ...boatModels]) m.dispose?.()
      // Safety net: release every geometry still parented under the layer.
      group.traverse(o => {
        if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) {
          o.geometry.dispose()
        }
      })
    },
  }
}
