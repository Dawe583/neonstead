import * as THREE from 'three'
import type { MaterialLibrary } from '../../core/MaterialLibrary'
import type { ModelContext } from '../../contracts'

/**
 * Shared building construction helpers. Building lanes compose these so all
 * eight colony facilities share the same detail language (plinth, lit windows,
 * doors, roof trim, anchors, shadow policy). Pure geometry creation only.
 */

export function shadowed<T extends THREE.Object3D>(obj: T): T {
  obj.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  return obj
}

export function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function cyl(rt: number, rb: number, h: number, seg: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Concrete plinth + floor slab; returns the top surface Y. */
export function plinth(root: THREE.Group, mats: MaterialLibrary, w: number, d: number): number {
  root.add(box(w + 0.5, 0.5, d + 0.5, mats.colored(0x6f675c, { roughness: 0.95 }), 0, 0.25, 0))
  root.add(box(w + 0.1, 0.12, d + 0.1, mats.colored(0x8a8175, { roughness: 0.9 }), 0, 0.56, 0))
  return 0.62
}

/** A warm emissive window with a metal frame, placed on a vertical wall. */
export function windowUnit(
  mats: MaterialLibrary,
  w = 0.8,
  h = 0.62,
): { group: THREE.Group; glass: THREE.MeshStandardMaterial } {
  const group = new THREE.Group()
  const frame = box(w + 0.16, h + 0.16, 0.08, mats.colored(0x2c3346, { roughness: 0.5, metalness: 0.7 }))
  const glass = mats.standard({
    color: 0x2a2118,
    emissive: new THREE.Color(0xffb45e),
    emissiveIntensity: 1.5,
    roughness: 0.25,
  })
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), glass)
  pane.position.z = 0.03
  group.add(frame, pane)
  return { group, glass }
}

/** A framed door with a warm slit; anchor placed just outside. */
export function doorUnit(mats: MaterialLibrary, w = 1.0, h = 1.9): { group: THREE.Group; anchor: THREE.Object3D } {
  const group = new THREE.Group()
  const door = box(w, h, 0.12, mats.colored(0x2c3742, { roughness: 0.55, metalness: 0.5 }), 0, h / 2, 0)
  const slit = box(0.08, h * 0.72, 0.05, mats.standard({ color: 0x3a2c18, emissive: new THREE.Color(0xffc987), emissiveIntensity: 1.8 }), w * 0.28, h * 0.52, 0.07)
  const lintel = box(w + 0.28, 0.16, 0.2, mats.colored(0x39415a, { metalness: 0.7, roughness: 0.4 }), 0, h + 0.06, 0)
  group.add(door, slit, lintel)
  const anchor = new THREE.Object3D()
  anchor.position.set(0, 1.3, 0.5)
  group.add(anchor)
  return { group, anchor }
}

/** Flat or slightly pitched roof slab with parapet trim. */
export function roofSlab(mats: MaterialLibrary, w: number, d: number, y: number, color = 0x39415a): THREE.Group {
  const g = new THREE.Group()
  g.add(box(w + 0.35, 0.34, d + 0.35, mats.colored(color, { roughness: 0.55, metalness: 0.55 }), 0, y, 0))
  // Parapet lips.
  g.add(box(w + 0.4, 0.22, 0.16, mats.colored(0x2b3247, { metalness: 0.6, roughness: 0.5 }), 0, y + 0.24, d / 2 + 0.12))
  g.add(box(w + 0.4, 0.22, 0.16, mats.colored(0x2b3247, { metalness: 0.6, roughness: 0.5 }), 0, y + 0.24, -d / 2 - 0.12))
  return g
}

/** Blinking beacon sphere + mast; returns the beacon material for animation. */
export function beacon(mats: MaterialLibrary, color = 0xff7ab8, mastH = 1.6): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group()
  const mast = cyl(0.04, 0.06, mastH, 8, mats.colored(0x2b3247, { metalness: 0.7, roughness: 0.4 }), 0, mastH / 2, 0)
  const mat = mats.standard({ color: 0x330000, emissive: new THREE.Color(color), emissiveIntensity: 2.2 })
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), mat)
  bulb.position.y = mastH + 0.1
  group.add(mast, bulb)
  return { group, mat }
}

/** Per-instance deterministic seed from a stable id string. */
export function seedFromId(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % 1_000_000
}

export type { ModelContext }
