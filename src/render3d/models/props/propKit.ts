/**
 * L05 prop toolkit: tiny geometry/material helpers shared by every prop,
 * camp, farm and decoration factory. Builds on the proven buildingKit
 * primitives (box/cyl/shadowed) and adds the organic pieces props need
 * (spheres, cones, tori, point-to-point rods, curved tubes).
 *
 * All geometry is created per factory call so BuiltModel.dispose can release
 * it. Materials always come from the shared MaterialLibrary (world-owned).
 * No canvas textures here: props must build in a plain Node test context.
 */
import * as THREE from 'three'
import type { ModelContext, PropDesc } from '../../contracts'
import { hash01 } from '../../coords'
import { box, cyl, shadowed, seedFromId } from '../buildings/buildingKit'

export { box, cyl, shadowed, seedFromId }

export type Vec3 = [number, number, number]

/** Named group with a stable debug name. */
export function group(name: string): THREE.Group {
  const g = new THREE.Group()
  g.name = name
  return g
}

/** Colored standard material with prop-friendly PBR defaults. */
export function mat(
  ctx: ModelContext,
  color: number,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return ctx.materials.colored(color, { roughness: 0.8, metalness: 0.08, ...opts })
}

/** Emissive material whose color also drives a soft glow look. */
export function glowMat(
  ctx: ModelContext,
  color: number,
  intensity = 1.8,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return ctx.materials.standard({
    color: 0x1a1420,
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity,
    roughness: 0.35,
    metalness: 0.1,
    ...opts,
  })
}

export function sphere(
  r: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  wSeg = 14,
  hSeg = 10,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, wSeg, hSeg), material)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function cone(
  r: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  seg = 12,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), material)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function torus(
  r: number,
  tube: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  radial = 8,
  tubular = 22,
  arc = Math.PI * 2,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, radial, tubular, arc), material)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

const UP = new THREE.Vector3(0, 1, 0)

/**
 * A cylinder rod stretched between two points in the parent's local space.
 * Used for tripod legs, tent poles, guy lines, chime strings and brackets.
 */
export function rod(a: Vec3, b: Vec3, radius: number, material: THREE.Material, seg = 8): THREE.Mesh {
  const start = new THREE.Vector3(a[0], a[1], a[2])
  const end = new THREE.Vector3(b[0], b[1], b[2])
  const dir = new THREE.Vector3().subVectors(end, start)
  const len = dir.length()
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, Math.max(len, 0.001), seg), material)
  m.position.copy(start).add(end).multiplyScalar(0.5)
  if (len > 1e-6) {
    m.quaternion.setFromUnitVectors(UP, dir.normalize())
  }
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** A smooth curved tube through points (sagging wires, bent pipes). */
export function curveTube(
  points: Vec3[],
  radius: number,
  material: THREE.Material,
  segments = 24,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])))
  const geo = new THREE.TubeGeometry(curve, segments, radius, 6, false)
  const m = new THREE.Mesh(geo, material)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Empty named anchor node. */
export function anchor(name: string, x = 0, y = 0, z = 0): THREE.Object3D {
  const o = new THREE.Object3D()
  o.name = name
  o.position.set(x, y, z)
  return o
}

/**
 * Deterministic variant pick. An explicit desc.variant always wins when it
 * matches one of `options`; otherwise the seed chooses.
 */
export function pickVariant(desc: PropDesc, options: readonly string[], salt = 0): string {
  if (desc.variant && options.includes(desc.variant)) return desc.variant
  const h = hash01(desc.seed + salt, options.length * 13 + salt)
  return options[Math.min(options.length - 1, Math.floor(h * options.length))]
}

/** Apply the standard prop shadow policy to a whole built root. */
export function finalize<T extends THREE.Object3D>(root: T): T {
  return shadowed(root)
}

/**
 * Release every geometry owned by a built prop. Materials are shared and
 * stay owned by the MaterialLibrary, so they are deliberately not disposed.
 */
export function disposeGeometries(root: THREE.Object3D): void {
  root.traverse(o => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh || (o as THREE.Line).isLine) {
      const g = (mesh as THREE.Mesh).geometry as THREE.BufferGeometry | undefined
      g?.dispose()
    }
  })
}

/** Count triangles across all meshes in a root (budget assertions). */
export function countTriangles(root: THREE.Object3D): number {
  let tris = 0
  root.traverse(o => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    const g = mesh.geometry
    if (g.index) tris += g.index.count / 3
    else if (g.attributes.position) tris += g.attributes.position.count / 3
  })
  return Math.round(tris)
}

/** Re-exported for factories that want a stable per-id seed. */
export { seedFromId as propSeedFromId }
