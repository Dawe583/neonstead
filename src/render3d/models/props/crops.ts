/**
 * L05 farm props: individual crop plants for two species (Lumenleaf and
 * Emberroot) across the five simulation plot stages
 * (bare -> tilled -> planted -> watered -> ripe), plus the raised farm plot
 * composition placed at PLOT.
 *
 * Reference: src/scenes/isoFacilities.ts isoPlotSprite() and the crop colors
 * in src/data/colony.ts ITEMS. The layer drives setStage() from
 * WorldSnapshot.plots; the default stage is ripe for visual richness.
 */
import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuiltModel, ModelContext, ModelFactory, PropDesc } from '../../contracts'
import { box, cyl, disposeGeometries, finalize, glowMat, group, mat, sphere } from './propKit'

export const CROP_STAGES = ['bare', 'tilled', 'planted', 'watered', 'ripe'] as const
export type CropStageName = (typeof CROP_STAGES)[number]
export type CropVariant = 'lumenleaf' | 'emberroot'

export interface CropDesc extends PropDesc {
  variant?: CropVariant | string
  stage?: CropStageName | number | string
}

export interface FarmFieldDesc extends PropDesc {
  stage?: CropStageName | number | string
  crop?: CropVariant | string
}

export interface FarmFieldModel extends BuiltModel {
  setStage: (stage: CropStageName) => void
  /** Holder containing exactly the active stage's content. */
  readonly stageRoot: THREE.Group
}

/** Normalize the many stage encodings (index, Plot union string) to a name. */
export function normalizeStage(stage: CropDesc['stage']): CropStageName {
  if (typeof stage === 'number') {
    return CROP_STAGES[Math.max(0, Math.min(CROP_STAGES.length - 1, Math.floor(stage)))]
  }
  if (typeof stage === 'string' && (CROP_STAGES as readonly string[]).includes(stage)) {
    return stage as CropStageName
  }
  return 'ripe'
}

function resolveVariant(v: CropDesc['variant']): CropVariant {
  return v === 'emberroot' ? 'emberroot' : 'lumenleaf'
}

// Deterministic tiny variation per plant without Math.random.
function jitter(seed: number, i: number, salt: number): number {
  const h = Math.sin(seed * 127.1 + i * 311.7 + salt * 74.7) * 43758.5453
  return h - Math.floor(h)
}

/**
 * Build one crop plant rooted at y=0. Bare/tilled return soil-level detail
 * so every stage still yields a non-empty model.
 */
export function createCropPlant(
  ctx: ModelContext,
  variant: CropVariant,
  stage: CropStageName,
  seed: number,
): THREE.Group {
  const g = group(`crop:${variant}:${stage}`)
  const p = ctx.palette
  const soil = mat(ctx, 0x4a3328, { roughness: 1 })
  const furrow = mat(ctx, 0x42323a, { roughness: 1 })
  const wetSoil = mat(ctx, 0x2c3e42, { roughness: 0.85 })
  const stemMat = mat(ctx, 0x3f7a52, { roughness: 0.85 })
  const leafMat = mat(ctx, 0x4f8a5b, { roughness: 0.8 })
  const leafLight = mat(ctx, 0x6fc07a, { roughness: 0.75 })

  if (stage === 'bare') {
    for (let i = 0; i < 3; i++) {
      const r = 0.025 + jitter(seed, i, 1) * 0.03
      const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), soil)
      pebble.position.set((jitter(seed, i, 2) - 0.5) * 0.22, r * 0.6, (jitter(seed, i, 3) - 0.5) * 0.22)
      pebble.castShadow = true
      pebble.receiveShadow = true
      g.add(pebble)
    }
    return g
  }

  if (stage === 'tilled') {
    const ridge = box(0.32, 0.05, 0.12, furrow, 0, 0.025, 0)
    g.add(ridge)
    for (const sx of [-1, 1]) {
      const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035, 0), soil)
      clod.position.set(sx * 0.13, 0.04, (jitter(seed, sx, 4) - 0.5) * 0.08)
      clod.castShadow = true
      g.add(clod)
    }
    return g
  }

  // Planted / watered / ripe share a small soil mound.
  const mound = cyl(0.11, 0.14, 0.05, 10, stage === 'watered' ? wetSoil : soil, 0, 0.025, 0)
  g.add(mound)

  if (stage === 'planted' || stage === 'watered') {
    const scale = stage === 'watered' ? 1.25 : 1
    const h = 0.13 * scale
    g.add(cyl(0.014, 0.02, h, 6, stemMat, 0, 0.05 + h / 2, 0))
    for (const side of [-1, 1]) {
      const leaf = sphere(0.05 * scale, leafLight, side * 0.045, 0.06 + h, 0, 8, 6)
      leaf.scale.set(1.5, 0.55, 0.8)
      leaf.rotation.z = side * 0.5
      g.add(leaf)
    }
    if (stage === 'watered') {
      const drop = sphere(0.022, glowMat(ctx, p.cyan, 1.4), 0.02, 0.08 + h, 0.02, 8, 6)
      g.add(drop)
    }
    return g
  }

  // RIPE — species-specific mature plant.
  if (variant === 'lumenleaf') {
    g.add(cyl(0.028, 0.045, 0.5, 8, stemMat, 0, 0.28, 0))
    // Radiating broad leaves.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + jitter(seed, i, 5) * 0.3
      const leaf = sphere(0.1, i % 2 ? leafMat : leafLight, Math.cos(a) * 0.1, 0.22 + (i % 3) * 0.07, Math.sin(a) * 0.1, 7, 5)
      leaf.scale.set(0.55, 1.5, 0.28)
      leaf.rotation.set(0.5, -a, 0)
      g.add(leaf)
    }
    // Bioluminescent Lumenleaf crown pods.
    const glow = glowMat(ctx, p.foliageBiolume, 2.0)
    const crown = sphere(0.085, glow, 0, 0.58, 0, 9, 7)
    crown.scale.set(0.85, 1.5, 0.85)
    g.add(crown)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4
      const pod = sphere(0.06, glow, Math.cos(a) * 0.11, 0.5 + (i % 2) * 0.05, Math.sin(a) * 0.11, 7, 5)
      pod.scale.set(0.8, 1.3, 0.8)
      g.add(pod)
    }
  } else {
    // Emberroot — exposed amber root bulbs with copper-green tops.
    const bulbMat = mat(ctx, 0xe89b66, { roughness: 0.55, metalness: 0.1 })
    const bulbHi = mat(ctx, 0xf0bd78, { roughness: 0.5 })
    const emberGlow = glowMat(ctx, 0xff8a4d, 1.5)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5
      const bulb = sphere(0.11, i === 0 ? bulbHi : bulbMat, Math.cos(a) * 0.09, 0.09, Math.sin(a) * 0.09, 9, 7)
      bulb.scale.set(1, 0.85, 1)
      g.add(bulb)
      g.add(sphere(0.03, emberGlow, Math.cos(a) * 0.1, 0.13, Math.sin(a) * 0.1, 7, 5))
      const h = 0.3 + jitter(seed, i, 6) * 0.12
      g.add(cyl(0.018, 0.026, h, 7, stemMat, Math.cos(a) * 0.05, 0.12 + h / 2, Math.sin(a) * 0.05))
      const top = sphere(0.07, leafMat, Math.cos(a) * 0.06, 0.14 + h, Math.sin(a) * 0.06, 7, 5)
      top.scale.set(0.7, 1.3, 0.7)
      g.add(top)
    }
  }

  return g
}

export const cropFactory: ModelFactory<CropDesc> = (desc, ctx) => {
  const stage = normalizeStage(desc.stage)
  const variant = resolveVariant(desc.variant)
  const root = group(`prop:crop:${variant}:${stage}`)
  root.add(createCropPlant(ctx, variant, stage, desc.seed))
  finalize(root)
  return { root, anchors: {} }
}

registerModel('prop:crop', cropFactory)

export const cropEmberFactory: ModelFactory<CropDesc> = (desc, ctx) => {
  return cropFactory({ ...desc, variant: 'emberroot' }, ctx)
}
registerModel('prop:crop-ember', cropEmberFactory)

// ---------------------------------------------------------------------------
// Raised farm plot with one stage group per growth state.
// ---------------------------------------------------------------------------

const GRID_X = [-0.6, 0, 0.6]
const GRID_Z = [-0.42, 0, 0.42]
const SOIL_TOP = 0.29

export function farmFieldFactory(desc: FarmFieldDesc, ctx: ModelContext): FarmFieldModel {
  const root = group('prop:farm-field')
  const p = ctx.palette
  const variant = resolveVariant(desc.crop ?? desc.variant)
  const woodMat = mat(ctx, 0x6e4a36, { roughness: 0.92 })
  const rimMat = mat(ctx, 0x8a5a3b, { roughness: 0.88 })
  const soilMat = mat(ctx, 0x5c4648, { roughness: 1 })
  const furrowMat = mat(ctx, 0x42323a, { roughness: 1 })
  const wetFurrowMat = mat(ctx, 0x263537, { roughness: 0.9 })
  const sensorMat = mat(ctx, 0x6f6a88, { roughness: 0.5, metalness: 0.6 })
  const sensorTip = glowMat(ctx, 0xd8a878, 1.4)

  const W = 2.1
  const D = 1.7
  // Base + rim + soil.
  root.add(box(W, 0.22, D, woodMat, 0, 0.11, 0))
  root.add(box(W + 0.12, 0.12, 0.1, rimMat, 0, 0.26, D / 2))
  root.add(box(W + 0.12, 0.12, 0.1, rimMat, 0, 0.26, -D / 2))
  root.add(box(0.1, 0.12, D + 0.12, rimMat, W / 2, 0.26, 0))
  root.add(box(0.1, 0.12, D + 0.12, rimMat, -W / 2, 0.26, 0))
  root.add(box(W - 0.24, 0.1, D - 0.24, soilMat, 0, 0.24, 0))
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      root.add(box(0.12, 0.42, 0.12, rimMat, sx * W / 2, 0.21, sz * D / 2))
    }
  }

  // Moisture sensor post at the east corner.
  root.add(cyl(0.025, 0.03, 0.62, 8, sensorMat, 0.82, SOIL_TOP + 0.31, -0.62))
  const tip = box(0.13, 0.09, 0.13, sensorTip, 0.82, SOIL_TOP + 0.66, -0.62)
  root.add(tip)

  // Only the active stage exists as geometry (budget + draw-call discipline);
  // stage transitions dispose the old holder and rebuild the new one.
  const stageRoot = group('stage-root')
  root.add(stageRoot)

  const sensorColor: Record<CropStageName, number> = {
    bare: 0xd8a878,
    tilled: 0xf2c14e,
    planted: 0x9ed38c,
    watered: 0x7fe6d0,
    ripe: 0x9ff6dc,
  }

  const buildStage = (stage: CropStageName): THREE.Group => {
    const g = group(`stage:${stage}`)

    if (stage === 'bare') {
      // Bare soil: a few scattered pebbles.
      for (let i = 0; i < 7; i++) {
        const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + (i % 3) * 0.012, 0), soilMat)
        pebble.position.set(-0.8 + (i * 0.27) % 1.6, SOIL_TOP + 0.02, -0.55 + ((i * 0.41) % 1.1))
        pebble.castShadow = true
        pebble.receiveShadow = true
        g.add(pebble)
      }
      return g
    }

    if (stage === 'tilled') {
      for (const z of GRID_Z) g.add(box(1.62, 0.05, 0.13, furrowMat, 0, SOIL_TOP + 0.02, z))
      for (let i = 0; i < 8; i++) {
        const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035, 0), furrowMat)
        clod.position.set(-0.75 + (i * 0.23) % 1.5, SOIL_TOP + 0.03, -0.55 + ((i * 0.37) % 1.1))
        clod.castShadow = true
        g.add(clod)
      }
      return g
    }

    // Planted / watered / ripe: furrows + a 3x3 crop grid.
    const furrowMaterial = stage === 'watered' ? wetFurrowMat : furrowMat
    for (const z of GRID_Z) {
      g.add(box(1.62, 0.04, 0.12, furrowMaterial, 0, SOIL_TOP + 0.015, z))
    }
    for (let ix = 0; ix < GRID_X.length; ix++) {
      for (let iz = 0; iz < GRID_Z.length; iz++) {
        const plant = createCropPlant(ctx, variant, stage, desc.seed + ix * 17 + iz * 31)
        plant.position.set(GRID_X[ix], SOIL_TOP, GRID_Z[iz])
        g.add(plant)
      }
    }
    if (stage === 'watered') {
      for (let i = 0; i < 3; i++) {
        const puddle = new THREE.Mesh(
          new THREE.CircleGeometry(0.11 + i * 0.02, 16),
          mat(ctx, p.water, { roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.7 }),
        )
        puddle.rotation.x = -Math.PI / 2
        puddle.position.set(-0.4 + i * 0.4, SOIL_TOP + 0.012, GRID_Z[i % GRID_Z.length] + 0.12)
        g.add(puddle)
      }
    }
    return g
  }

  let current: CropStageName | null = null
  const setStage = (stage: CropStageName): void => {
    if (stage === current) return
    disposeGeometries(stageRoot)
    stageRoot.clear()
    stageRoot.add(buildStage(stage))
    current = stage
    const c = sensorColor[stage]
    sensorTip.color.setHex(c)
    sensorTip.emissive.setHex(c)
  }
  setStage(normalizeStage(desc.stage))

  finalize(root)
  return {
    root,
    anchors: { stage: stageRoot, sensor: tip },
    setStage,
    stageRoot,
  }
}

registerModel<FarmFieldDesc>('prop:farm-field', farmFieldFactory)
