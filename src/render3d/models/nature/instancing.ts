/**
 * L06 nature lane — InstancedMesh ground cover.
 *
 * Grass tufts, dry grass, salt grass, small scrub and pebbles are emitted as
 * one InstancedMesh per kind (a handful of draw calls for thousands of
 * instances). Geometry is built once per layer; the layer disposes it.
 * Per-instance colour carries the zone palette and deterministic tone.
 */
import * as THREE from 'three'
import type { MaterialLibrary } from '../../core/MaterialLibrary'
import type { Zone } from '../../../data/world'
import { hash01 } from '../../coords'
import type { InstancedNatureKind, ScatterItem } from './scatter'
import { leafGeometry, mergeGeometries, natureMaterials, rockGeometry } from './natureKit'

/** Zone base colours for the generic lush/copper grass tuft. */
const GRASS_COLOR: Record<Zone, number> = {
  flats: 0xa89058,
  ruins: 0x7d8560,
  dunes: 0xc79a5b,
  canopy: 0x4e8a5e,
  coast: 0x5f8b78,
  strand: 0xb3ac86,
}

const DRY_GRASS_COLOR: Record<Zone, number> = {
  flats: 0xc09a5e,
  ruins: 0xb09a68,
  dunes: 0xd2a05e,
  canopy: 0x9a8a52,
  coast: 0xb39a64,
  strand: 0xc9b783,
}

const SALT_GRASS_COLOR: Record<Zone, number> = {
  flats: 0xc8c09a,
  ruins: 0xb8b494,
  dunes: 0xd0c298,
  canopy: 0xa8b08a,
  coast: 0xc2c4a4,
  strand: 0xded8b8,
}

const SCRUB_COLOR: Record<Zone, number> = {
  flats: 0x7b6150,
  ruins: 0x6b6270,
  dunes: 0x8a5c43,
  canopy: 0x357055,
  coast: 0x4a6b5e,
  strand: 0x8a8570,
}

const PEBBLE_COLOR: Record<Zone, number> = {
  flats: 0x8a6f66,
  ruins: 0x6e6680,
  dunes: 0x9c6a55,
  canopy: 0x5d706b,
  coast: 0x74828e,
  strand: 0xe6e0cd,
}

interface TuftStyle {
  blades: number
  height: number
  reach: number
  width: number
  fold: number
  droop: number
}

const TUFT_STYLES: Record<'grass' | 'drygrass' | 'saltgrass', TuftStyle> = {
  grass: { blades: 9, height: 0.62, reach: 0.2, width: 0.075, fold: 0.22, droop: 0.35 },
  drygrass: { blades: 7, height: 0.85, reach: 0.42, width: 0.05, fold: 0.12, droop: 0.85 },
  saltgrass: { blades: 11, height: 0.42, reach: 0.14, width: 0.06, fold: 0.18, droop: 0.25 },
}

/** A clump of curved blades, merged into one geometry rooted at y=0. */
function buildTuftGeometry(style: TuftStyle, seedSalt: number): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = []
  for (let i = 0; i < style.blades; i++) {
    const h = style.height * (0.72 + hash01(i, seedSalt, 1) * 0.5)
    const reach = style.reach * (0.7 + hash01(i, seedSalt, 2) * 0.6)
    const g = leafGeometry({
      reach,
      height: h,
      droop: style.droop,
      width: style.width * (0.8 + hash01(i, seedSalt, 3) * 0.4),
      fold: style.fold,
      rows: 4,
    })
    g.rotateY((i / style.blades) * Math.PI * 2 + hash01(i, seedSalt, 4) * 0.6)
    blades.push(g)
  }
  return mergeGeometries(blades)
}

/** Low woody scrub: several displaced faceted blobs merged together. */
function buildScrubGeometry(): THREE.BufferGeometry {
  const blobs: THREE.BufferGeometry[] = []
  const layout: Array<[number, number, number, number]> = [
    [0, 0.3, 0, 0.42],
    [0.3, 0.24, 0.12, 0.3],
    [-0.28, 0.22, -0.1, 0.28],
    [0.06, 0.4, -0.24, 0.26],
    [-0.08, 0.34, 0.26, 0.24],
  ]
  layout.forEach(([x, y, z, r], i) => {
    const g = rockGeometry(r, 1, 700 + i * 13, 0.66, 0.3)
    g.translate(x, y, z)
    blobs.push(g)
  })
  return mergeGeometries(blobs)
}

function buildPebbleGeometry(): THREE.BufferGeometry {
  return rockGeometry(1, 0, 901, 0.55, 0.35)
}

function baseColor(kind: InstancedNatureKind, zone: Zone): number {
  switch (kind) {
    case 'grass':
      return GRASS_COLOR[zone]
    case 'drygrass':
      return DRY_GRASS_COLOR[zone]
    case 'saltgrass':
      return SALT_GRASS_COLOR[zone]
    case 'scrub':
      return SCRUB_COLOR[zone]
    case 'pebble':
      return PEBBLE_COLOR[zone]
  }
}

/** Per-instance base scale (geometry is authored at a canonical ~1 unit). */
const KIND_SCALE: Record<InstancedNatureKind, number> = {
  grass: 0.85,
  drygrass: 0.8,
  saltgrass: 0.9,
  scrub: 0.85,
  pebble: 0.16,
}

/** Vertical stretch factor by kind for natural variation. */
const KIND_Y_STRETCH: Record<InstancedNatureKind, [number, number]> = {
  grass: [0.85, 1.4],
  drygrass: [0.9, 1.5],
  saltgrass: [0.8, 1.25],
  scrub: [0.7, 1.1],
  pebble: [0.7, 1.0],
}

export interface BuiltInstances {
  mesh: THREE.InstancedMesh
  geometry: THREE.BufferGeometry
}

/**
 * Build the InstancedMesh for one scatter kind. The caller (nature layer)
 * owns disposal of the returned geometry; the material comes from the shared
 * nature cache and is disposed with the MaterialLibrary.
 */
export function buildInstancedKind(
  kind: InstancedNatureKind,
  items: ScatterItem[],
  materials: MaterialLibrary,
): BuiltInstances {
  const mats = natureMaterials(materials)

  let geometry: THREE.BufferGeometry
  let material: THREE.MeshStandardMaterial
  if (kind === 'grass') {
    geometry = buildTuftGeometry(TUFT_STYLES.grass, 11)
    material = mats.blade
  } else if (kind === 'drygrass') {
    geometry = buildTuftGeometry(TUFT_STYLES.drygrass, 23)
    material = mats.blade
  } else if (kind === 'saltgrass') {
    geometry = buildTuftGeometry(TUFT_STYLES.saltgrass, 37)
    material = mats.blade
  } else if (kind === 'scrub') {
    geometry = buildScrubGeometry()
    material = mats.scrub
  } else {
    geometry = buildPebbleGeometry()
    material = mats.pebble
  }

  const mesh = new THREE.InstancedMesh(geometry, material, items.length)
  mesh.name = `nature-instanced-${kind}`
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  const [syMin, syMax] = KIND_Y_STRETCH[kind]

  items.forEach((item, i) => {
    const s = KIND_SCALE[kind] * item.scale * (0.85 + item.tone * 0.3)
    const sy = s * (syMin + item.tone * (syMax - syMin))
    dummy.position.set(item.x, 0, item.z)
    dummy.rotation.set(0, item.rotation, 0)
    dummy.scale.set(s, sy, s)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)

    color.setHex(baseColor(kind, item.zone))
    color.offsetHSL(0, (item.tone - 0.5) * 0.06, (item.tone - 0.5) * 0.14)
    mesh.setColorAt(i, color)
  })

  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.computeBoundingSphere()

  return { mesh, geometry }
}
