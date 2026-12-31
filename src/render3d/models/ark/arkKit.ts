/**
 * L12 ARK lane — small geometry/material helpers.
 *
 * Mirrors the house style of models/buildings/habitat.ts + buildingKit.ts:
 * real geometry, PBR materials from the shared MaterialLibrary, shadows on
 * every mesh, deterministic construction. No canvas textures are created here
 * so the factories stay usable in a headless node test environment.
 */
import * as THREE from 'three'
import type { MaterialLibrary } from '../../core/MaterialLibrary'

export type { MaterialLibrary }

export interface ArkMaterialSet {
  hull: THREE.MeshStandardMaterial
  hullLight: THREE.MeshStandardMaterial
  hullDark: THREE.MeshStandardMaterial
  keel: THREE.MeshStandardMaterial
  trim: THREE.MeshStandardMaterial
  trimLight: THREE.MeshStandardMaterial
  deck: THREE.MeshStandardMaterial
  deckDark: THREE.MeshStandardMaterial
  door: THREE.MeshStandardMaterial
  doorFrame: THREE.MeshStandardMaterial
  glassWarm: THREE.MeshStandardMaterial
  glassCyan: THREE.MeshStandardMaterial
  glassDark: THREE.MeshStandardMaterial
  engine: THREE.MeshStandardMaterial
  engineGlow: THREE.MeshStandardMaterial
  beaconPink: THREE.MeshStandardMaterial
  navRed: THREE.MeshStandardMaterial
  navGreen: THREE.MeshStandardMaterial
  concrete: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  black: THREE.MeshStandardMaterial
}

/** Shared material palette for the Ark hero asset (tracked by the library). */
export function createArkMaterials(mats: MaterialLibrary): ArkMaterialSet {
  return {
    hull: mats.colored(0x4a5168, { roughness: 0.58, metalness: 0.55 }),
    hullLight: mats.colored(0x69758c, { roughness: 0.5, metalness: 0.55 }),
    hullDark: mats.colored(0x2c3145, { roughness: 0.66, metalness: 0.5 }),
    keel: mats.colored(0x232737, { roughness: 0.72, metalness: 0.45 }),
    trim: mats.colored(0x8b8296, { roughness: 0.42, metalness: 0.72 }),
    trimLight: mats.colored(0xb9c2c4, { roughness: 0.34, metalness: 0.78 }),
    deck: mats.colored(0x5d6478, { roughness: 0.62, metalness: 0.5 }),
    deckDark: mats.colored(0x3c4258, { roughness: 0.7, metalness: 0.45 }),
    door: mats.colored(0x27303f, { roughness: 0.5, metalness: 0.62 }),
    doorFrame: mats.colored(0x77808e, { roughness: 0.4, metalness: 0.75 }),
    glassWarm: mats.standard({
      color: 0x3a2a18,
      emissive: new THREE.Color(0xffc074),
      emissiveIntensity: 1.7,
      roughness: 0.22,
      metalness: 0.1,
    }),
    glassCyan: mats.standard({
      color: 0x16323a,
      emissive: new THREE.Color(0x7fe0e6),
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.15,
    }),
    glassDark: mats.colored(0x1d2434, { roughness: 0.3, metalness: 0.55 }),
    engine: mats.colored(0x333a4e, { roughness: 0.46, metalness: 0.72 }),
    engineGlow: mats.standard({
      color: 0x0e2a30,
      emissive: new THREE.Color(0x67e8f0),
      emissiveIntensity: 2.4,
      roughness: 0.3,
    }),
    beaconPink: mats.standard({
      color: 0x3a0f24,
      emissive: new THREE.Color(0xff7ab8),
      emissiveIntensity: 2.6,
      roughness: 0.3,
    }),
    navRed: mats.standard({
      color: 0x330a12,
      emissive: new THREE.Color(0xff4d5e),
      emissiveIntensity: 2.2,
    }),
    navGreen: mats.standard({
      color: 0x0a3324,
      emissive: new THREE.Color(0x54ffb0),
      emissiveIntensity: 2.2,
    }),
    concrete: mats.colored(0x6f675c, { roughness: 0.95, metalness: 0.02 }),
    metal: mats.colored(0x718096, { roughness: 0.5, metalness: 0.65 }),
    black: mats.colored(0x141722, { roughness: 0.8, metalness: 0.3 }),
  }
}

export function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function cyl(
  rt: number,
  rb: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function sphere(
  r: number,
  ws: number,
  hs: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Cylinder strut stretched between two points. */
export function beam(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  seg = 6,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, seg), mat)
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  m.castShadow = true
  m.receiveShadow = true
  parent.add(m)
  return m
}

/** Creates a named anchor Object3D at a local transform and registers it. */
export function addAnchor(
  anchors: Record<string, THREE.Object3D>,
  parent: THREE.Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
  rotY = 0,
): THREE.Object3D {
  const a = new THREE.Object3D()
  a.name = name
  a.position.set(x, y, z)
  if (rotY) a.rotation.y = rotY
  parent.add(a)
  anchors[name] = a
  return a
}

/** Enables shadows on every mesh (transparent glass can opt out afterwards). */
export function shadowed<T extends THREE.Object3D>(obj: T): T {
  obj.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  return obj
}

/** Total triangle count across all meshes (indexed or not, instanced-aware). */
export function countTriangles(root: THREE.Object3D): number {
  let tris = 0
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const g = o.geometry
    if (!g) return
    const per = g.index ? g.index.count / 3 : g.attributes.position ? g.attributes.position.count / 3 : 0
    const instances = o instanceof THREE.InstancedMesh ? o.count : 1
    tris += per * instances
  })
  return Math.round(tris)
}

/** True when every object transform and every geometry position is finite. */
export function assertFinite(root: THREE.Object3D): boolean {
  let ok = true
  root.updateMatrixWorld(true)
  root.traverse(o => {
    const p = o.position
    const q = o.quaternion
    const s = o.scale
    if (![p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z].every(Number.isFinite)) ok = false
    if (o instanceof THREE.Mesh && o.geometry) {
      const attr = o.geometry.attributes.position as THREE.BufferAttribute | undefined
      if (attr) {
        const arr = attr.array as ArrayLike<number>
        for (let i = 0; i < arr.length; i++) {
          if (!Number.isFinite(arr[i] as number)) {
            ok = false
            break
          }
        }
      }
    }
  })
  return ok
}

/** Disposes geometries owned by a model; shared materials are left intact. */
export function disposeGeometries(root: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>()
  root.traverse(o => {
    if (o instanceof THREE.Mesh && o.geometry && !seen.has(o.geometry)) {
      seen.add(o.geometry)
      o.geometry.dispose()
    }
  })
}

/**
 * Deterministic 0..1 variation for a named detail slot. Wraps the shared
 * hash01 so call sites stay terse and no Math.random is used.
 */
export function slotHash(seed: number, slot: number): number {
  // Local FNV-ish mix; hash01 itself lives in coords and is also available.
  let h = 2166136261
  const mix = (n: number) => {
    h ^= Math.floor(n * 1000) + 0x9e3779b9
    h = Math.imul(h, 16777619)
  }
  mix(seed)
  mix(slot)
  return ((h >>> 0) % 100000) / 100000
}
