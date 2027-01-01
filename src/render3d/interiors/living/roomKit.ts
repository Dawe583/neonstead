/**
 * W01 Interiors: Living — shared room geometry / material kit.
 *
 * Coordinate frame (room-local tile units, root at (0,0,0)):
 *   floor top surface at y = 0, footprint x in [-ROOM_W/2, ROOM_W/2],
 *   z in [-ROOM_D/2, ROOM_D/2] where ROOM_W/D come from ROOM_SIZE / TILE.
 *   Simulation interior pixels map via roomPoint(px, py): px/TILE - ROOM_W/2,
 *   py/TILE - ROOM_D/2. +Z is the door wall (ROOM_EXIT).
 *
 * All procedural variation uses hash01(ctx.seed, ...), never Math.random.
 * Materials are created through MaterialLibrary (tracked + disposed globally);
 * geometries created here are owned by the room and freed by disposeGeometries.
 */
import * as THREE from 'three'
import { ROOM_SIZE } from '../../../data/interiors'
import { TILE } from '../../../systems/state'
import { hash01 } from '../../coords'
import type { ModelContext } from '../../contracts'
import type { MaterialLibrary } from '../../core/MaterialLibrary'

export const PX_PER_TILE = TILE
export const ROOM_W = ROOM_SIZE.width / TILE // 16
export const ROOM_D = ROOM_SIZE.height / TILE // 11
export const ROOM_HALF_W = ROOM_W / 2 // 8
export const ROOM_HALF_D = ROOM_D / 2 // 5.5
export const WALL_H = 3.6

/** Simulation interior pixel point -> room-local tile-unit point. */
export function roomPoint(px: number, py: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(px / PX_PER_TILE - ROOM_HALF_W, y, py / PX_PER_TILE - ROOM_HALF_D)
}

/** Scale a hex RGB colour by `factor` (positive lightens, negative darkens). */
export function shadeHex(hex: number, factor: number): number {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
  const r = clamp(((hex >> 16) & 255) * (1 + factor))
  const g = clamp(((hex >> 8) & 255) * (1 + factor))
  const b = clamp((hex & 255) * (1 + factor))
  return (r << 16) | (g << 8) | b
}

/** Deterministic 0..1 jitter seeded by instance seed + integer salt. */
export function jitter(seed: number, salt: number): number {
  return hash01(seed, salt)
}

export function box(
  w: number, h: number, d: number,
  mat: THREE.Material,
  x = 0, y = 0, z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  mesh.position.set(x, y, z)
  return mesh
}

export function cyl(
  rTop: number, rBottom: number, h: number,
  mat: THREE.Material,
  x = 0, y = 0, z = 0,
  segments = 12,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), mat)
  mesh.position.set(x, y, z)
  return mesh
}

export function sphere(
  r: number, mat: THREE.Material,
  x = 0, y = 0, z = 0,
  widthSeg = 12, heightSeg = 8,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, widthSeg, heightSeg), mat)
  mesh.position.set(x, y, z)
  return mesh
}

export function torus(
  r: number, tube: number, mat: THREE.Material,
  x = 0, y = 0, z = 0,
  radialSeg = 8, tubularSeg = 20, arc = Math.PI * 2,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg, arc), mat)
  mesh.position.set(x, y, z)
  return mesh
}

/** Create a named anchor attached to `parent`. */
export function anchor(
  parent: THREE.Object3D,
  name: string,
  x: number, y: number, z: number,
): THREE.Object3D {
  const node = new THREE.Object3D()
  node.name = name
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

/** Shadow contract for every solid mesh; light-pool planes opt out of casting. */
export function shadowed(root: THREE.Object3D): void {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    o.castShadow = o.userData.noCastShadow !== true
    o.receiveShadow = true
  })
}

/** Free every unique geometry below `root` (materials belong to MaterialLibrary). */
export function disposeGeometries(root: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>()
  root.traverse(o => {
    if (o instanceof THREE.Mesh) seen.add(o.geometry)
  })
  for (const g of seen) g.dispose()
}

export interface RoomMaterials {
  wall: THREE.MeshStandardMaterial
  wallLight: THREE.MeshStandardMaterial
  wallDark: THREE.MeshStandardMaterial
  floor: THREE.MeshStandardMaterial
  floorLight: THREE.MeshStandardMaterial
  floorDark: THREE.MeshStandardMaterial
  trim: THREE.MeshStandardMaterial
  trimLight: THREE.MeshStandardMaterial
  brass: THREE.MeshStandardMaterial
  wood: THREE.MeshStandardMaterial
  woodDark: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  metalDark: THREE.MeshStandardMaterial
  ivory: THREE.MeshStandardMaterial
  accent: THREE.MeshStandardMaterial
  glow: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  dark: THREE.MeshStandardMaterial
  fabric: THREE.MeshStandardMaterial
  /** Tinted translucent floor bounce under lamps / windows. */
  lightPool: THREE.MeshStandardMaterial
}

const roomMaterialCaches = new WeakMap<MaterialLibrary, Map<string, RoomMaterials>>()

/**
 * Material set derived from an INTERIORS[id].palette. Cached per
 * MaterialLibrary + palette key so both living rooms share one table in runtime.
 */
export function roomMaterials(ctx: ModelContext, palette: {
  wall: number; floor: number; trim: number; accent: number
}): RoomMaterials {
  let byKey = roomMaterialCaches.get(ctx.materials)
  if (!byKey) {
    byKey = new Map()
    roomMaterialCaches.set(ctx.materials, byKey)
  }
  const key = `${palette.wall}:${palette.floor}:${palette.trim}:${palette.accent}`
  const cached = byKey.get(key)
  if (cached) return cached

  const m = ctx.materials
  const set: RoomMaterials = {
    wall: m.colored(palette.wall, { roughness: 0.88, metalness: 0.04 }),
    wallLight: m.colored(shadeHex(palette.wall, 0.14), { roughness: 0.82 }),
    wallDark: m.colored(shadeHex(palette.wall, -0.24), { roughness: 0.92 }),
    floor: m.colored(palette.floor, { roughness: 0.84, metalness: 0.02 }),
    floorLight: m.colored(shadeHex(palette.floor, 0.12), { roughness: 0.8 }),
    floorDark: m.colored(shadeHex(palette.floor, -0.22), { roughness: 0.9 }),
    trim: m.colored(palette.trim, { roughness: 0.62, metalness: 0.2 }),
    trimLight: m.colored(shadeHex(palette.trim, 0.22), { roughness: 0.52, metalness: 0.25 }),
    brass: m.colored(0xce9763, { roughness: 0.36, metalness: 0.78 }),
    wood: m.colored(0x925f50, { roughness: 0.78, metalness: 0.02 }),
    woodDark: m.colored(0x5c3e3c, { roughness: 0.86 }),
    metal: m.colored(0x718096, { roughness: 0.44, metalness: 0.72 }),
    metalDark: m.colored(0x39415a, { roughness: 0.48, metalness: 0.68 }),
    ivory: m.colored(0xffdfab, { roughness: 0.72 }),
    accent: m.colored(palette.accent, { roughness: 0.55, metalness: 0.18 }),
    glow: m.standard({
      color: shadeHex(palette.accent, -0.55),
      emissive: new THREE.Color(palette.accent),
      emissiveIntensity: 1.55,
      roughness: 0.28,
      metalness: 0.05,
    }),
    glass: m.standard({
      color: 0x2a2118,
      emissive: new THREE.Color(palette.accent),
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.08,
    }),
    dark: m.colored(0x291e30, { roughness: 0.95 }),
    fabric: m.colored(0xb55b67, { roughness: 0.96 }),
    lightPool: m.standard({
      color: palette.accent,
      emissive: new THREE.Color(palette.accent),
      emissiveIntensity: 0.35,
      roughness: 1,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  }
  byKey.set(key, set)
  return set
}

/** Add a translucent, non-shadow-casting floor glow disc / rectangle. */
export function lightPool(
  parent: THREE.Object3D,
  mat: THREE.Material,
  x: number, z: number,
  w: number, d: number,
): THREE.Mesh {
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
  pool.name = 'light-pool'
  pool.rotation.x = -Math.PI / 2
  pool.position.set(x, 0.012, z)
  pool.userData.noCastShadow = true
  parent.add(pool)
  return pool
}
