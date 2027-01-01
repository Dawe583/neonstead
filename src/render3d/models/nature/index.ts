/**
 * L06 Nature + scatter layer.
 *
 * `createNatureLayer(deps)` builds the complete deterministic nature pass for
 * the 320x256 tile map: grouped hero flora/rocks (registered `nature:*`
 * factories) at moderate density plus InstancedMesh ground cover
 * (grass / dry grass / salt grass / scrub / pebbles) at thousands of instances.
 *
 * Coordinates are tile units (x: 0..320, z: 0..256), matching the terrain
 * ground plane; no pixel conversion is needed. The orchestrator mounts
 * `layer.group` in World3D and forwards per-frame updates.
 */
import * as THREE from 'three'
import { createModel } from '../../core/ModelRegistry'
import type { BuiltModel, LayerDeps, WorldLayer } from '../../contracts'
import {
  DEFAULT_SCATTER_SEED,
  INSTANCED_KINDS,
  planScatter,
  type ScatterPlan,
} from './scatter'
import { buildInstancedKind, type BuiltInstances } from './instancing'
import { natureMaterials } from './natureKit'

// Side-effect registration of every `nature:*` hero factory.
import './heroes'

export {
  planScatter,
  DEFAULT_SCATTER_SEED,
  CORE_RECT,
  HERO_ROAD_MARGIN,
  SCATTER_ROAD_MARGIN,
  ZONE_SPECS,
  ZONE_BUDGETS,
  ZONE_ORDER,
  HERO_KINDS,
  INSTANCED_KINDS,
  pointSegmentDistance,
  distanceToRoads,
  insideCore,
  isCoreTile,
} from './scatter'
export type {
  ScatterItem,
  ScatterPlan,
  NatureKind,
  HeroNatureKind,
  InstancedNatureKind,
  KindSpec,
} from './scatter'
export { NATURE_HERO_FACTORIES } from './heroes'
export { natureMaterials } from './natureKit'

export interface NatureLayerOptions {
  /** Override the deterministic scatter seed (tests/previews). */
  seed?: number
}

/**
 * Build the nature world layer. Pure construction: no renderer, canvas,
 * network or timers. Safe to call in node with a MaterialLibrary.
 */
export function createNatureLayer(deps: LayerDeps, options: NatureLayerOptions = {}): WorldLayer {
  const seed = options.seed ?? DEFAULT_SCATTER_SEED
  const plan: ScatterPlan = planScatter(seed)
  const materials = natureMaterials(deps.materials)

  const group = new THREE.Group()
  group.name = 'nature-scatter-layer'
  group.userData.natureCounts = plan.counts

  const models: BuiltModel[] = []
  const instances: BuiltInstances[] = []

  // ---- Hero plants / trees / rocks (grouped, lower density) ----
  for (const item of plan.items) {
    if (!item.hero) continue
    const itemSeed = (seed ^ Math.imul(item.id + 1, 0x9e3779b1)) >>> 0
    const model = createModel(
      `nature:${item.kind}`,
      {
        kind: item.kind,
        seed: itemSeed,
        variant: `${item.zone}:${item.variant}`,
        scale: item.scale,
      },
      {
        quality: deps.quality,
        time: 0,
        seed: itemSeed,
        palette: deps.materials.palette,
        materials: deps.materials,
      },
    )
    if (!model) continue
    model.root.position.set(item.x, 0, item.z)
    model.root.rotation.y = item.rotation
    model.root.scale.setScalar(item.scale)
    group.add(model.root)
    models.push(model)
  }

  // ---- Instanced ground cover (one draw call per kind) ----
  for (const kind of INSTANCED_KINDS) {
    const items = plan.items.filter(i => i.kind === kind)
    if (items.length === 0) continue
    const built = buildInstancedKind(kind, items, deps.materials)
    instances.push(built)
    group.add(built.mesh)
  }

  return {
    group,
    update: (_dt: number, time: number) => {
      // Shared emissive materials pulse together; no per-instance material work.
      materials.biolumeMint.emissiveIntensity = 2.1 + Math.sin(time * 2.1) * 0.55
      materials.biolumeViolet.emissiveIntensity = 1.9 + Math.sin(time * 1.7 + 1.3) * 0.5
      materials.biolumeBlue.emissiveIntensity = 1.9 + Math.sin(time * 1.9 + 2.1) * 0.5
      materials.capMint.emissiveIntensity = 1.35 + Math.sin(time * 1.6 + 0.4) * 0.4
      materials.capViolet.emissiveIntensity = 1.35 + Math.sin(time * 1.5 + 1.7) * 0.4
      materials.capBlue.emissiveIntensity = 1.35 + Math.sin(time * 1.7 + 2.6) * 0.4
      materials.mushroomSpot.emissiveIntensity = 1.6 + Math.sin(time * 2.4) * 0.35
    },
    dispose: () => {
      for (const model of models) model.dispose?.()
      for (const inst of instances) inst.geometry.dispose()
      group.clear()
    },
  }
}
