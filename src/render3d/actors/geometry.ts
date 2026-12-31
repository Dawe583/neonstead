/**
 * Small geometry/color helpers for the humanoid rig.
 *
 * Every helper creates real Three.js geometry (no placeholders). Geometries
 * are instance-owned: the rig's dispose() traverses the root and disposes
 * them. Materials always come from the shared MaterialLibrary, so they are
 * disposed with the whole world.
 */
import * as THREE from 'three'

export function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  return mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z)
}

export function sphere(
  radius: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  widthSegments = 14,
  heightSegments = 10,
): THREE.Mesh {
  return mesh(new THREE.SphereGeometry(radius, widthSegments, heightSegments), material, x, y, z)
}

/** Capsule with its long axis along Y. */
export function capsule(
  radius: number,
  length: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  capSegments = 4,
  radialSegments = 10,
): THREE.Mesh {
  return mesh(
    new THREE.CapsuleGeometry(radius, length, capSegments, radialSegments),
    material,
    x,
    y,
    z,
  )
}

export function cylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  return mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material,
    x,
    y,
    z,
  )
}

/** Torus lying in the XY plane (hole axis = Z) unless rotated by caller. */
export function torus(
  radius: number,
  tube: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  radialSegments = 8,
  tubularSegments = 20,
): THREE.Mesh {
  return mesh(
    new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments),
    material,
    x,
    y,
    z,
  )
}

/** Multiply a hex color's brightness by `factor` (construction-time only). */
export function shadeHex(hex: number, factor: number): number {
  const c = new THREE.Color(hex)
  c.multiplyScalar(factor)
  return c.getHex()
}

/** Linear-ish mix between two hex colors (construction-time only). */
export function mixHex(a: number, b: number, t: number): number {
  return new THREE.Color(a).lerp(new THREE.Color(b), t).getHex()
}

/**
 * Count rendered triangles under an object. Indexed geometry uses the index
 * count; non-indexed uses the position attribute. Used by the budget test.
 */
export function countTriangles(root: THREE.Object3D): number {
  let triangles = 0
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const g = o.geometry as THREE.BufferGeometry | undefined
    if (!g) return
    if (g.index) triangles += g.index.count / 3
    else if (g.attributes.position) triangles += g.attributes.position.count / 3
  })
  return Math.round(triangles)
}

/** Mark a mesh as excluded from shadow casting (ground decals/rings). */
export function noCastShadow(m: THREE.Mesh): THREE.Mesh {
  m.castShadow = false
  return m
}
