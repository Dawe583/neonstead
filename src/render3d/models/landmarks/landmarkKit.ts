/**
 * L12 LANDMARKS lane — small geometry helpers (same house style as the ARK
 * kit and models/buildings/buildingKit.ts). Kept local so the landmark lane
 * stays self-contained. No canvas textures; headless-test safe.
 */
import * as THREE from 'three'
import type { MaterialLibrary } from '../../core/MaterialLibrary'

export type { MaterialLibrary }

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

export function shadowed<T extends THREE.Object3D>(obj: T): T {
  obj.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  return obj
}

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

/** True when every transform and every geometry position is finite. */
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

export function disposeGeometries(root: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>()
  root.traverse(o => {
    if (o instanceof THREE.Mesh && o.geometry && !seen.has(o.geometry)) {
      seen.add(o.geometry)
      o.geometry.dispose()
    }
  })
}

/** Standard emissive beacon material (animated by the factory update). */
export function beaconMaterial(mats: MaterialLibrary, color: number): THREE.MeshStandardMaterial {
  return mats.standard({
    color: 0x2a1a20,
    emissive: new THREE.Color(color),
    emissiveIntensity: 2.4,
    roughness: 0.3,
  })
}
