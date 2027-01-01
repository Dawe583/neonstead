/**
 * W05 shared interior shell + geometry helpers for the social rooms
 * (lodge, watchroom, lantern).
 *
 * Coordinate rule: interior room data in src/data/interiors.ts is in
 * top-down simulation pixels; one tile = 16 px = 1 world unit.
 * Room root sits at (0,0,0), floor top at y=0, floor spans
 * [0..16] x [0..11] in XZ, and the +Z wall carries the door opening.
 *
 * Only shared render3d/core + contracts + data are imported; no canvas
 * textures are created so every factory runs in plain node tests.
 */
import * as THREE from 'three'
import { INTERIORS, ROOM_EXIT, ROOM_SIZE } from '../../../data/interiors'
import type { Furnishing } from '../../../data/interiors'
import { hash01, pxToU } from '../../coords'
import type { MaterialLibrary } from '../../core/MaterialLibrary'
import type { ModelContext } from '../../contracts'

export const UNIT = 16
export const ROOM_W = ROOM_SIZE.width / UNIT // 16
export const ROOM_D = ROOM_SIZE.height / UNIT // 11
export const WALL_H = 2.75
export const LOW_WALL_H = 0.55
export const DOOR_X = pxToU(ROOM_EXIT.x) // 8
export const DOOR_HALF_W = 0.65
export const SPAWN_X = 8
export const SPAWN_Z = 146 / UNIT // 9.125

export type SocialId = 'lodge' | 'watchroom' | 'lantern'
export type RoomPalette = (typeof INTERIORS)['lodge']['palette']

/** Mutable state shared by the shell and the furniture builders of one room. */
export interface SocialBuild {
  ctx: ModelContext
  mats: MaterialLibrary
  room: (typeof INTERIORS)[SocialId]
  palette: RoomPalette
  root: THREE.Group
  emissives: Array<{ mat: THREE.MeshStandardMaterial; base: number; phase: number }>
}

export interface RectU {
  /** Centre X in tile units. */
  cx: number
  /** Centre Z in tile units. */
  cz: number
  /** Width along X in tile units. */
  w: number
  /** Depth along Z in tile units. */
  d: number
  /** Minimum X / Z in tile units. */
  x: number
  z: number
}

/** Convert a data furnishing rect (px) into tile-unit geometry bounds. */
export function rectU(f: Pick<Furnishing, 'x' | 'y' | 'w' | 'h'>): RectU {
  const x = pxToU(f.x)
  const z = pxToU(f.y)
  const w = pxToU(f.w)
  const d = pxToU(f.h)
  return { x, z, w, d, cx: x + w / 2, cz: z + d / 2 }
}

export function box(
  w: number, h: number, d: number, mat: THREE.Material,
  x = 0, y = 0, z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function cyl(
  rt: number, rb: number, h: number, seg: number, mat: THREE.Material,
  x = 0, y = 0, z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function sphere(r: number, seg: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)), mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function cone(r: number, h: number, seg: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function torus(r: number, tube: number, seg: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, seg), mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function shade(color: number, factor: number): number {
  const r = Math.min(255, Math.max(0, Math.round(((color >> 16) & 255) * factor)))
  const g = Math.min(255, Math.max(0, Math.round(((color >> 8) & 255) * factor)))
  const b = Math.min(255, Math.max(0, Math.round((color & 255) * factor)))
  return (r << 16) | (g << 8) | b
}

/** Materials are owned by the shared MaterialLibrary, never disposed per room. */
export function mat(b: SocialBuild, color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return b.mats.colored(color, { roughness: 0.78, metalness: 0.08, ...opts })
}

export function glowMat(b: SocialBuild, color: number, intensity = 1.5): THREE.MeshStandardMaterial {
  const emissive = new THREE.Color(color)
  const m = b.mats.standard({
    color: shade(color, 0.55),
    emissive,
    emissiveIntensity: intensity,
    roughness: 0.3,
    metalness: 0.05,
  })
  b.emissives.push({ mat: m, base: intensity, phase: hash01(color, b.emissives.length) * Math.PI * 2 })
  return m
}

export function anchor(b: SocialBuild, name: string, x: number, y: number, z: number): THREE.Object3D {
  const obj = new THREE.Object3D()
  obj.name = name
  obj.position.set(x, y, z)
  b.root.add(obj)
  return obj
}

/** Attach every anchor spelling a station may be looked up by. */
export function stationAnchors(
  b: SocialBuild,
  stationIndex: number,
  x: number,
  z: number,
  actionType: string,
  actionId?: string,
): void {
  const y = 0.9
  const names = new Set<string>([
    `station:${actionType}`,
    `station:${stationIndex}`,
  ])
  if (actionId) {
    names.add(`station:${actionType}:${actionId}`)
    names.add(`station:${actionId}`)
  }
  for (const name of names) {
    if (!b.root.getObjectByName(name)) anchor(b, name, x, y, z)
  }
}

/** Shared material set used by the shell and furniture. */
export interface SocialMats {
  floor: THREE.MeshStandardMaterial
  floorAlt: THREE.MeshStandardMaterial
  seam: THREE.MeshStandardMaterial
  wall: THREE.MeshStandardMaterial
  wallShade: THREE.MeshStandardMaterial
  wainscot: THREE.MeshStandardMaterial
  trim: THREE.MeshStandardMaterial
  brass: THREE.MeshStandardMaterial
  darkMetal: THREE.MeshStandardMaterial
  wood: THREE.MeshStandardMaterial
  woodDark: THREE.MeshStandardMaterial
  stone: THREE.MeshStandardMaterial
  ivory: THREE.MeshStandardMaterial
  accent: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  rug: THREE.MeshStandardMaterial
  rugTrim: THREE.MeshStandardMaterial
  glow: THREE.MeshStandardMaterial
}

export function makeSocialMats(b: SocialBuild): SocialMats {
  const p = b.palette
  const pal = b.ctx.palette
  return {
    floor: mat(b, p.floor, { roughness: 0.9 }),
    floorAlt: mat(b, shade(p.floor, 1.07), { roughness: 0.92 }),
    seam: mat(b, shade(p.floor, 0.68), { roughness: 0.95 }),
    wall: mat(b, p.wall, { roughness: 0.9 }),
    wallShade: mat(b, shade(p.wall, 0.86), { roughness: 0.92 }),
    wainscot: mat(b, shade(p.wall, 0.74), { roughness: 0.84 }),
    trim: mat(b, p.trim, { roughness: 0.62, metalness: 0.22 }),
    brass: mat(b, 0xce9763, { roughness: 0.36, metalness: 0.82 }),
    darkMetal: mat(b, pal.metalDark, { roughness: 0.48, metalness: 0.72 }),
    wood: mat(b, pal.wood, { roughness: 0.8 }),
    woodDark: mat(b, pal.woodDark, { roughness: 0.86 }),
    stone: mat(b, 0x7d6f69, { roughness: 0.95 }),
    ivory: mat(b, 0xffe1b6, { roughness: 0.72 }),
    accent: mat(b, p.accent, { roughness: 0.5, metalness: 0.18 }),
    glass: glowMat(b, shade(p.accent, 0.9), 0.85),
    rug: mat(b, shade(p.accent, 0.55), { roughness: 0.96 }),
    rugTrim: mat(b, shade(p.trim, 0.92), { roughness: 0.92 }),
    glow: glowMat(b, p.accent, 1.5),
  }
}

/** Framed, mullioned window with a warm glass pane and lit sconce-style halo. */
function windowUnit(b: SocialBuild, m: SocialMats, w: number, h: number): THREE.Group {
  const g = new THREE.Group()
  g.add(box(w + 0.18, h + 0.18, 0.1, m.woodDark, 0, 0, 0))
  g.add(box(w, h, 0.08, m.glass, 0, 0, 0.05))
  g.add(box(0.06, h, 0.12, m.trim, 0, 0, 0.08))
  g.add(box(w, 0.05, 0.12, m.trim, 0, 0, 0.08))
  g.add(box(w + 0.32, 0.09, 0.28, m.trim, 0, -h / 2 - 0.11, 0.09))
  return g
}

/** Wall sconce with brass bracket, emissive bulb and real interior point light. */
function sconce(b: SocialBuild, m: SocialMats, x: number, y: number, z: number, face: 'north' | 'west'): void {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.rotation.y = face === 'west' ? Math.PI / 2 : 0
  g.add(box(0.22, 0.34, 0.08, m.brass, 0, 0, 0.05))
  g.add(box(0.26, 0.06, 0.2, m.brass, 0, 0.12, 0.15))
  g.add(cyl(0.1, 0.13, 0.2, 10, m.glow, 0, 0.01, 0.18))
  g.add(cone(0.18, 0.12, 10, m.brass, 0, 0.17, 0.18))
  b.root.add(g)
  if (b.ctx.quality !== 'low') {
    const light = new THREE.PointLight(b.palette.accent, 6, 8, 2)
    light.position.set(x, y, z + (face === 'north' ? 0.45 : 0))
    if (face === 'west') light.position.set(x + 0.45, y, z)
    b.root.add(light)
  }
}

/** Floor rug with woven border stripes. */
export function addRug(b: SocialBuild, m: SocialMats, cx: number, cz: number, w: number, d: number): void {
  b.root.add(box(w, 0.025, d, m.rug, cx, 0.013, cz))
  b.root.add(box(w - 0.22, 0.028, d - 0.22, m.rugTrim, cx, 0.015, cz))
  b.root.add(box(w - 0.36, 0.031, d - 0.36, m.rug, cx, 0.017, cz))
  for (let i = 0; i < 4; i++) {
    const dz = -d / 2 + 0.45 + i * ((d - 0.9) / 3)
    b.root.add(box(w - 0.55, 0.034, 0.07, m.rugTrim, cx, 0.019, cz + dz))
  }
}

/**
 * Build the standard room shell: planked floor, tall north/west walls with
 * windows and sconces, low camera-facing south/east parapets, and an open
 * +Z doorway at ROOM_EXIT.x.
 */
export function buildRoomShell(b: SocialBuild): SocialMats {
  const m = makeSocialMats(b)
  const r = b.root
  const seg = b.ctx.quality === 'low' ? 8 : 12

  // Floor top at exactly y=0; stone sub-slab beneath.
  r.add(box(ROOM_W + 0.36, 0.2, ROOM_D + 0.36, m.stone, ROOM_W / 2, -0.14, ROOM_D / 2))
  r.add(box(ROOM_W, 0.08, ROOM_D, m.floor, ROOM_W / 2, -0.04, ROOM_D / 2))
  // Plank seams and occasional lighter boards (deterministic, no randomness).
  const planks = 18
  for (let i = 1; i < planks; i++) {
    const z = (i * ROOM_D) / planks
    r.add(box(ROOM_W - 0.32, 0.008, 0.025, m.seam, ROOM_W / 2, 0.004, z))
    if (hash01(i, 17) > 0.52) {
      const x0 = 0.2 + hash01(i, 31) * 8
      const pw = 3 + hash01(i, 53) * 4
      r.add(box(pw, 0.006, ROOM_D / planks - 0.05, m.floorAlt, Math.min(ROOM_W - pw / 2 - 0.2, x0 + pw / 2), 0.003, z - ROOM_D / (planks * 2)))
    }
  }
  for (let i = 1; i < 8; i++) {
    r.add(box(0.025, 0.008, ROOM_D - 0.32, m.seam, (i * ROOM_W) / 8, 0.004, ROOM_D / 2))
  }
  // Baseboard trim around the interior perimeter.
  r.add(box(ROOM_W, 0.12, 0.14, m.trim, ROOM_W / 2, 0.06, 0.12))
  r.add(box(0.14, 0.12, ROOM_D, m.trim, 0.12, 0.06, ROOM_D / 2))

  // Tall north wall (-Z): paneled wainscot, chair rail, crown, three windows.
  r.add(box(ROOM_W + 0.24, WALL_H, 0.24, m.wall, ROOM_W / 2, WALL_H / 2, 0.12))
  r.add(box(ROOM_W, 0.92, 0.06, m.wainscot, ROOM_W / 2, 0.52, 0.27))
  r.add(box(ROOM_W, 0.09, 0.12, m.trim, ROOM_W / 2, 1.0, 0.29))
  r.add(box(ROOM_W + 0.3, 0.16, 0.34, m.trim, ROOM_W / 2, WALL_H - 0.08, 0.16))
  r.add(box(ROOM_W, 0.05, 0.24, m.wallShade, ROOM_W / 2, WALL_H - 0.22, 0.26))
  for (let x = 1.2; x < ROOM_W - 0.8; x += 2.4) {
    r.add(box(0.05, 0.58, 0.04, m.trim, x, 0.54, 0.31))
  }
  for (const wx of [2.9, 8, 13.1]) {
    const win = windowUnit(b, m, 2.35, 0.92)
    win.position.set(wx, 1.92, 0.29)
    r.add(win)
    // Slanted daylight wash across the floor (thin, no transparent blending).
    r.add(box(2.2, 0.005, 1.45, m.glass, wx + 0.35, 0.006, 1.2))
  }
  sconce(b, m, 5.45, 2.05, 0.32, 'north')
  sconce(b, m, 10.55, 2.05, 0.32, 'north')

  // Tall west wall (-X): same architectural language, two windows.
  r.add(box(0.24, WALL_H, ROOM_D + 0.24, m.wall, 0.12, WALL_H / 2, ROOM_D / 2))
  r.add(box(0.06, 0.92, ROOM_D, m.wainscot, 0.27, 0.52, ROOM_D / 2))
  r.add(box(0.12, 0.09, ROOM_D, m.trim, 0.29, 1.0, ROOM_D / 2))
  r.add(box(0.34, 0.16, ROOM_D + 0.3, m.trim, 0.16, WALL_H - 0.08, ROOM_D / 2))
  for (const wz of [3.1, 7.7]) {
    const win = windowUnit(b, m, 2.2, 0.9)
    win.rotation.y = Math.PI / 2
    win.position.set(0.29, 1.92, wz)
    r.add(win)
    r.add(box(1.3, 0.005, 2.05, m.glass, 1.15, 0.006, wz + 0.3))
  }
  sconce(b, m, 0.32, 2.05, 5.4, 'west')

  // Corner pilasters framing the tall walls.
  for (const [cx, cz] of [[0.2, 0.2], [ROOM_W - 0.2, 0.2], [0.2, ROOM_D - 0.2], [ROOM_W - 0.2, ROOM_D - 0.2]] as const) {
    r.add(box(0.34, WALL_H + 0.12, 0.34, m.trim, cx, (WALL_H + 0.12) / 2, cz))
    r.add(box(0.42, 0.09, 0.42, m.brass, cx, WALL_H + 0.14, cz))
  }

  // Low east parapet (+X) keeps the dimetric view unobstructed.
  r.add(box(0.22, LOW_WALL_H, ROOM_D - 0.2, m.wall, ROOM_W - 0.11, LOW_WALL_H / 2, ROOM_D / 2))
  r.add(box(0.3, 0.08, ROOM_D - 0.1, m.trim, ROOM_W - 0.11, LOW_WALL_H + 0.04, ROOM_D / 2))

  // Low south wall (+Z) split around a clear doorway centered at DOOR_X.
  const leftW = DOOR_X - DOOR_HALF_W
  const rightW = ROOM_W - (DOOR_X + DOOR_HALF_W)
  r.add(box(leftW, LOW_WALL_H, 0.22, m.wall, leftW / 2, LOW_WALL_H / 2, ROOM_D - 0.11))
  r.add(box(rightW, LOW_WALL_H, 0.22, m.wall, DOOR_X + DOOR_HALF_W + rightW / 2, LOW_WALL_H / 2, ROOM_D - 0.11))
  r.add(box(leftW + 0.08, 0.08, 0.3, m.trim, leftW / 2, LOW_WALL_H + 0.04, ROOM_D - 0.11))
  r.add(box(rightW + 0.08, 0.08, 0.3, m.trim, DOOR_X + DOOR_HALF_W + rightW / 2, LOW_WALL_H + 0.04, ROOM_D - 0.11))
  // Door jambs, lintel glow strip, and threshold step (opening stays walkable).
  for (const jx of [DOOR_X - DOOR_HALF_W, DOOR_X + DOOR_HALF_W]) {
    r.add(box(0.16, 1.35, 0.3, m.trim, jx, 0.675, ROOM_D - 0.11))
    r.add(box(0.2, 0.08, 0.34, m.brass, jx, 1.38, ROOM_D - 0.11))
  }
  r.add(box(DOOR_HALF_W * 2 + 0.4, 0.07, 0.42, m.stone, DOOR_X, 0.035, ROOM_D + 0.06))
  r.add(box(DOOR_HALF_W * 2 - 0.1, 0.012, 0.08, m.glow, DOOR_X, 0.075, ROOM_D - 0.18))
  // Short north-wall rafters for ceiling depth without blocking the camera.
  for (const rx of [3, 8, 13]) {
    r.add(box(0.14, 0.12, 1.05, m.woodDark, rx, WALL_H - 0.24, 0.72))
    r.add(box(0.18, 0.06, 0.12, m.brass, rx, WALL_H - 0.29, 1.2))
  }
  // Deterministic floor studs near the front threshold.
  for (let i = 0; i < 10; i++) {
    const sx = 0.8 + i * 1.55
    r.add(box(0.3, 0.014, 0.05, m.brass, sx, 0.008, ROOM_D - 0.55))
  }
  void seg
  return m
}

/** Dispose geometries created by this room; shared materials stay alive. */
export function disposeSocialGeometries(root: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>()
  root.traverse(obj => {
    if (obj instanceof THREE.Mesh && !seen.has(obj.geometry)) {
      seen.add(obj.geometry)
      obj.geometry.dispose()
    }
  })
}

/** Triangle count over a root (handles indexed and non-indexed geometry). */
export function countTriangles(root: THREE.Object3D): number {
  let tris = 0
  root.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return
    const g = obj.geometry
    tris += g.index ? g.index.count / 3 : (g.getAttribute('position')?.count ?? 0) / 3
  })
  return Math.round(tris)
}

/** Validate all transforms/materials are finite (no NaN/Infinity). */
export function assertFinite(root: THREE.Object3D): boolean {
  let ok = true
  root.traverse(obj => {
    const p = obj.position
    const s = obj.scale
    const q = obj.quaternion
    if (![p.x, p.y, p.z, s.x, s.y, s.z, q.x, q.y, q.z, q.w].every(Number.isFinite)) ok = false
    if (obj instanceof THREE.Mesh) {
      const pos = obj.geometry.getAttribute('position')
      if (!pos) { ok = false; return }
      for (let i = 0; i < pos.count; i++) {
        if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) {
          ok = false
          break
        }
      }
    }
  })
  return ok
}
