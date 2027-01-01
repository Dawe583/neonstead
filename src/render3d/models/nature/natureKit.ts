/**
 * L06 nature lane — shared PBR material cache and procedural geometry helpers.
 *
 * Materials are cached per MaterialLibrary (one library per world, tracked and
 * disposed by it). Geometries are created per hero instance and disposed by the
 * factory's returned `dispose`; the merge helper keeps hero draw-call counts low
 * by baking same-material parts into a single geometry.
 *
 * No canvas/document access: colours and geometry only, so the whole lane
 * builds under the plain-node vitest environment.
 */
import * as THREE from 'three'
import type { MaterialLibrary } from '../../core/MaterialLibrary'
import type { Zone } from '../../../data/world'
import { hash01 } from '../../coords'

export interface NatureMaterials {
  bark: THREE.MeshStandardMaterial
  barkDead: THREE.MeshStandardMaterial
  leafOuter: THREE.MeshStandardMaterial
  leafInner: THREE.MeshStandardMaterial
  /** Three foliage palettes (variant) x three depth layers (dark/mid/light). */
  foliage: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial][]
  biolumeMint: THREE.MeshStandardMaterial
  biolumeViolet: THREE.MeshStandardMaterial
  biolumeBlue: THREE.MeshStandardMaterial
  cactus: THREE.MeshStandardMaterial
  spine: THREE.MeshStandardMaterial
  flowerPink: THREE.MeshStandardMaterial
  reedStem: THREE.MeshStandardMaterial
  reedLeaf: THREE.MeshStandardMaterial
  reedHead: THREE.MeshStandardMaterial
  reedHeadGold: THREE.MeshStandardMaterial
  rock: Record<Zone, THREE.MeshStandardMaterial>
  mushroomStem: THREE.MeshStandardMaterial
  capMint: THREE.MeshStandardMaterial
  capViolet: THREE.MeshStandardMaterial
  capBlue: THREE.MeshStandardMaterial
  mushroomSpot: THREE.MeshStandardMaterial
  soil: THREE.MeshStandardMaterial
  /** White base material; instanced colours supply the zone tint. */
  blade: THREE.MeshStandardMaterial
  scrub: THREE.MeshStandardMaterial
  pebble: THREE.MeshStandardMaterial
}

const materialCache = new WeakMap<MaterialLibrary, NatureMaterials>()

export function natureMaterials(lib: MaterialLibrary): NatureMaterials {
  const cached = materialCache.get(lib)
  if (cached) return cached

  const std = (color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    lib.colored(color, opts)

  const foliagePalettes: [number, number, number][] = [
    [0x1d4640, 0x2c6853, 0x43905e], // emerald (legacy tree variant 0)
    [0x213b52, 0x2a5c6e, 0x3b8789], // blue-teal (variant 1)
    [0x2a3e39, 0x3a6849, 0x589854], // olive (variant 2)
  ]
  const foliage = foliagePalettes.map(([d, m, l]) => [
    std(d, { roughness: 0.92, flatShading: true, emissive: 0x0a2018, emissiveIntensity: 0.5 }),
    std(m, { roughness: 0.9, flatShading: true, emissive: 0x0c2a1e, emissiveIntensity: 0.45 }),
    std(l, { roughness: 0.88, flatShading: true, emissive: 0x123524, emissiveIntensity: 0.4 }),
  ]) as NatureMaterials['foliage']

  const rockColors: Record<Zone, number> = {
    flats: 0x6e5664,
    ruins: 0x665e78,
    dunes: 0x82574a,
    canopy: 0x4a5c58,
    coast: 0x5a6876,
    strand: 0xd2ccb8,
  }
  const rockRoughness: Record<Zone, number> = {
    flats: 0.95,
    ruins: 0.95,
    dunes: 0.96,
    canopy: 0.92,
    coast: 0.42, // wet sea rock
    strand: 0.82,
  }
  const rock = {} as Record<Zone, THREE.MeshStandardMaterial>
  for (const z of Object.keys(rockColors) as Zone[]) {
    rock[z] = std(rockColors[z], { roughness: rockRoughness[z], flatShading: true })
  }

  const mats: NatureMaterials = {
    bark: std(0x4a3340, { roughness: 0.95 }),
    barkDead: std(0x5c514c, { roughness: 1 }),
    leafOuter: std(0x2f6b57, { roughness: 0.58, side: THREE.DoubleSide }),
    leafInner: std(0x5fae8b, { roughness: 0.55, side: THREE.DoubleSide }),
    foliage,
    biolumeMint: std(0x0b2b24, {
      roughness: 0.4,
      emissive: new THREE.Color(0x8ff7d8),
      emissiveIntensity: 2.3,
    }),
    biolumeViolet: std(0x241a33, {
      roughness: 0.4,
      emissive: new THREE.Color(0xd7a8ff),
      emissiveIntensity: 2.1,
    }),
    biolumeBlue: std(0x122633, {
      roughness: 0.4,
      emissive: new THREE.Color(0x7fc2ff),
      emissiveIntensity: 2.1,
    }),
    cactus: std(0x4a8a5a, { roughness: 0.72 }),
    spine: std(0xe8e0c8, { roughness: 0.9 }),
    flowerPink: std(0xffb0d0, { roughness: 0.6, emissive: new THREE.Color(0x551133), emissiveIntensity: 0.5 }),
    reedStem: std(0x5f8b78, { roughness: 0.85 }),
    reedLeaf: std(0x46755f, { roughness: 0.85, side: THREE.DoubleSide }),
    reedHead: std(0x8a6f56, { roughness: 0.95 }),
    reedHeadGold: std(0xd9c49a, { roughness: 0.9 }),
    rock,
    mushroomStem: std(0xcfd8d0, { roughness: 0.8 }),
    capMint: std(0x2c6b58, {
      roughness: 0.38,
      emissive: new THREE.Color(0x8ff7d8),
      emissiveIntensity: 1.5,
    }),
    capViolet: std(0x4a3568, {
      roughness: 0.38,
      emissive: new THREE.Color(0xd7a8ff),
      emissiveIntensity: 1.5,
    }),
    capBlue: std(0x274a66, {
      roughness: 0.38,
      emissive: new THREE.Color(0x7fc2ff),
      emissiveIntensity: 1.5,
    }),
    mushroomSpot: std(0xf2fff8, {
      roughness: 0.3,
      emissive: new THREE.Color(0xdffff2),
      emissiveIntensity: 1.8,
    }),
    soil: std(0x3a2c22, { roughness: 1 }),
    blade: std(0xffffff, { roughness: 0.88, side: THREE.DoubleSide }),
    scrub: std(0xffffff, { roughness: 1, flatShading: true }),
    pebble: std(0xffffff, { roughness: 0.92, flatShading: true }),
  }
  materialCache.set(lib, mats)
  return mats
}

/** Enable shadows on every mesh (instanced meshes included). */
export function shadowAll(root: THREE.Object3D): void {
  root.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
}

/**
 * Bake several same-material geometries into one non-indexed geometry so a
 * hero can render many detailed parts with a single draw call. All inputs are
 * expected to carry position/normal/uv; missing normal/uv get safe defaults.
 */
export function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  for (const source of geos) {
    const g = source.index ? source.toNonIndexed() : source
    const p = g.getAttribute('position') as THREE.BufferAttribute
    const n = g.getAttribute('normal') as THREE.BufferAttribute | undefined
    const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i))
      if (n) normals.push(n.getX(i), n.getY(i), n.getZ(i))
      else normals.push(0, 1, 0)
      if (uv) uvs.push(uv.getX(i), uv.getY(i))
      else uvs.push(0, 0)
    }
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  return out
}

export interface LeafOptions {
  /** Total length along the ground direction. */
  reach?: number
  /** Vertical rise of the centreline. */
  height?: number
  /** Downward arch at the tip (0 = straight rise, 1 = strong arch). */
  droop?: number
  /** Maximum half-width. */
  width?: number
  /** V-fold ridge height as a fraction of width. */
  fold?: number
  rows?: number
}

/**
 * A tapered, curved, V-folded succulent/grass leaf rooted at the origin,
 * extending along +Z. Normals are computed; material should be DoubleSide.
 */
export function leafGeometry(opts: LeafOptions = {}): THREE.BufferGeometry {
  const reach = opts.reach ?? 1
  const height = opts.height ?? 0.6
  const droop = opts.droop ?? 0.4
  const width = opts.width ?? 0.16
  const fold = opts.fold ?? 0.32
  const rows = opts.rows ?? 7

  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const z = reach * t
    const y = height * Math.sin(t * Math.PI * 0.5) - droop * reach * 0.32 * t * t
    const w = width * Math.pow(1 - t, 0.65) + 0.004
    const ridge = fold * w
    // L, C(ridge), R
    positions.push(-w, y, z, 0, y + ridge, z, w, y, z)
    uvs.push(0, t, 0.5, t, 1, t)
  }
  for (let i = 0; i < rows; i++) {
    const a = i * 3
    const b = (i + 1) * 3
    // Left strip.
    indices.push(a, b, a + 1, a + 1, b, b + 1)
    // Right strip.
    indices.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2)
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

/** Deterministically displaced faceted rock/blob. Position-hashed so shared vertices stay welded. */
export function rockGeometry(
  radius: number,
  detail: number,
  seed: number,
  squashY = 0.78,
  roughness = 0.32,
): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(radius, detail)
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const h = hash01(seed, Math.round(v.x * 40), Math.round(v.y * 40), Math.round(v.z * 40))
    const s = 1 + (h - 0.5) * roughness * 2
    v.multiplyScalar(s)
    v.y *= squashY
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  pos.needsUpdate = true
  g.computeVertexNormals()
  return g
}

/** Cylinder with radial ribs (cactus columns). */
export function ribbedColumnGeometry(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  ribs: number,
  radialSegments: number,
  heightSegments = 3,
  amp = 0.055,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    radialSegments,
    heightSegments,
  )
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const theta = Math.atan2(z, x)
    const f = 1 + amp * Math.cos(theta * ribs)
    pos.setX(i, x * f)
    pos.setZ(i, z * f)
  }
  pos.needsUpdate = true
  g.computeVertexNormals()
  return g
}

/** Cylinder segment spanning two points (branches, arms, roots). */
export function branchGeometry(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radiusFrom: number,
  radiusTo: number,
  radialSegments = 7,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(to, from)
  const length = Math.max(0.001, dir.length())
  const g = new THREE.CylinderGeometry(radiusTo, radiusFrom, length, radialSegments, 1)
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize(),
  )
  g.applyQuaternion(q)
  const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5)
  g.translate(mid.x, mid.y, mid.z)
  return g
}

/** Parse the `${zone}:${variant}` descriptor variant used by the nature layer. */
export function parseVariant(
  variant: string | undefined,
  seed: number,
): { zone: Zone | null; variant: number } {
  if (variant) {
    const [z, v] = variant.split(':')
    if (z && v !== undefined) {
      const n = Number(v)
      if (Number.isFinite(n)) return { zone: z as Zone, variant: Math.floor(n) % 3 }
    }
  }
  return { zone: null, variant: Math.abs(Math.floor(seed)) % 3 }
}
