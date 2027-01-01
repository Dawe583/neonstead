/**
 * W02 — shared geometry/material kit for the life interiors (condenser,
 * greenhouse). Everything is real 3D geometry with PBR materials from
 * ModelContext; no canvas textures or DOM access, so the rooms build in node.
 *
 * Coordinate rule: sim pixels / TILE = tile units. Rooms are ROOM_SIZE in
 * tile units (16 x 11), root at (0, 0, 0), floor top at y = 0, +Z is the door.
 */
import * as THREE from 'three'
import { INTERIORS, ROOM_EXIT, ROOM_SIZE, ROOM_SPAWN } from '../../../data/interiors'
import type { Furnishing, InteriorId } from '../../../data/interiors'
import type { ModelContext } from '../../contracts'
import { hash01, pxToU } from '../../coords'

export type LifeInteriorId = Extract<InteriorId, 'condenser' | 'greenhouse'>

export const ROOM_W = pxToU(ROOM_SIZE.width)
export const ROOM_D = pxToU(ROOM_SIZE.height)
export const WALL_H = 4.2
export const LOW_WALL_H = 1.25
export const DOOR_X = pxToU(ROOM_EXIT.x)
export const DOOR_HALF_W = 1.0

/** PBR materials shared by the shell and props of one built room. */
export interface LifeMaterials {
  wall: THREE.MeshStandardMaterial
  wallDark: THREE.MeshStandardMaterial
  floor: THREE.MeshStandardMaterial
  floorAlt: THREE.MeshStandardMaterial
  trim: THREE.MeshStandardMaterial
  accent: THREE.MeshStandardMaterial
  darkMetal: THREE.MeshStandardMaterial
  copper: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  glow: THREE.MeshStandardMaterial
  soil: THREE.MeshStandardMaterial
  wood: THREE.MeshStandardMaterial
  ivory: THREE.MeshStandardMaterial
}

export interface RoomShell {
  root: THREE.Group
  anchors: Record<string, THREE.Object3D>
  mat: LifeMaterials
}

/** Create all room materials through MaterialLibrary (tracked, no textures). */
export function createLifeMaterials(id: LifeInteriorId, ctx: ModelContext): LifeMaterials {
  const p = INTERIORS[id].palette
  const m = ctx.materials
  return {
    wall: m.colored(p.wall, { roughness: 0.86, metalness: 0.08 }),
    wallDark: m.colored(new THREE.Color(p.wall).multiplyScalar(0.72).getHex(), { roughness: 0.94, metalness: 0.04 }),
    floor: m.colored(p.floor, { roughness: 0.78, metalness: 0.12 }),
    floorAlt: m.colored(p.floor, { roughness: 0.88, metalness: 0.06 }),
    trim: m.colored(p.trim, { roughness: 0.52, metalness: 0.45 }),
    accent: m.colored(p.accent, { roughness: 0.45, metalness: 0.25 }),
    darkMetal: m.colored(0x2f3c46, { roughness: 0.45, metalness: 0.78 }),
    copper: m.colored(0xc98a56, { roughness: 0.42, metalness: 0.76 }),
    glass: m.standard({
      color: id === 'greenhouse' ? 0xa9e0c2 : 0x9ed8e4,
      emissive: id === 'greenhouse' ? 0x2c5c42 : 0x1b4f5c,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    glow: m.standard({
      color: 0x1b2b2d,
      emissive: p.accent,
      emissiveIntensity: 1.55,
      roughness: 0.32,
      metalness: 0.05,
    }),
    soil: m.colored(0x3c3330, { roughness: 0.98, metalness: 0 }),
    wood: m.colored(0x8a5a3b, { roughness: 0.8, metalness: 0.02 }),
    ivory: m.colored(0xe9dfc8, { roughness: 0.65, metalness: 0.05 }),
  }
}

export function box(
  w: number, h: number, d: number,
  mat: THREE.Material, x = 0, y = 0, z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  return m
}

export function cyl(
  rTop: number, rBottom: number, h: number, seg: number,
  mat: THREE.Material, x = 0, y = 0, z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat)
  m.position.set(x, y, z)
  return m
}

export function sphere(
  r: number, wSeg: number, hSeg: number,
  mat: THREE.Material, x = 0, y = 0, z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, wSeg, hSeg), mat)
  m.position.set(x, y, z)
  return m
}

export function torus(
  r: number, tube: number, radSeg: number, tubSeg: number,
  mat: THREE.Material, x = 0, y = 0, z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, tubSeg, radSeg), mat)
  m.position.set(x, y, z)
  return m
}

/** Glass/marker meshes skip shadow casting so they never darken the room. */
export function noShadow<T extends THREE.Object3D>(obj: T): T {
  obj.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.userData.noShadow = true
      o.castShadow = false
      o.receiveShadow = false
    }
  })
  return obj
}

export function shadowed(root: THREE.Object3D): void {
  root.traverse(o => {
    if (o instanceof THREE.Mesh && !o.userData.noShadow) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
}

/** Dispose per-instance geometries; materials belong to MaterialLibrary. */
export function disposeRoom(root: THREE.Object3D): void {
  root.traverse(o => {
    if (o instanceof THREE.Mesh) o.geometry.dispose()
  })
  root.clear()
}

export function addAnchor(
  parent: THREE.Object3D,
  anchors: Record<string, THREE.Object3D>,
  name: string,
  x: number, y: number, z: number,
): THREE.Object3D {
  const a = new THREE.Object3D()
  a.name = name
  a.position.set(x, y, z)
  parent.add(a)
  anchors[name] = a
  return a
}

/** Furnishing rect in tile units, converted from simulation pixels. */
export function furnishingRect(f: Furnishing) {
  return {
    x: pxToU(f.x),
    z: pxToU(f.y),
    w: pxToU(f.w),
    d: pxToU(f.h),
    cx: pxToU(f.x + f.w / 2),
    cz: pxToU(f.y + f.h / 2),
  }
}

/** Cylinder segment between two 3D points, plus joint balls at the bends. */
export function addPipe(
  parent: THREE.Object3D,
  points: Array<[number, number, number]>,
  radius: number,
  mat: THREE.Material,
  jointMat = mat,
): void {
  const up = new THREE.Vector3(0, 1, 0)
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const dir = new THREE.Vector3()
  for (let i = 0; i < points.length - 1; i++) {
    a.set(...points[i])
    b.set(...points[i + 1])
    dir.subVectors(b, a)
    const len = dir.length()
    if (len < 1e-4) continue
    const seg = cyl(radius, radius, len, 10, mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    seg.quaternion.setFromUnitVectors(up, dir.normalize())
    parent.add(seg)
    if (i > 0) parent.add(sphere(radius * 1.22, 10, 7, jointMat, a.x, a.y, a.z))
  }
}

/** Circular analog pressure gauge with bezel, dial face and needle. */
export function addGauge(
  parent: THREE.Object3D,
  x: number, y: number, z: number,
  r: number,
  angle: number,
  mat: LifeMaterials,
  faceZ = 0.03,
): void {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.add(cyl(r, r, 0.06, 16, mat.darkMetal, 0, 0, 0).rotateX(Math.PI / 2))
  g.add(cyl(r * 0.82, r * 0.82, 0.02, 16, mat.ivory, 0, 0, faceZ).rotateX(Math.PI / 2))
  g.add(torus(r * 0.92, r * 0.1, 18, 6, mat.copper, 0, 0, faceZ))
  const needle = box(r * 0.08, r * 0.72, 0.015, mat.darkMetal, 0, r * 0.28, faceZ + 0.018)
  needle.rotation.z = angle
  g.add(needle)
  g.add(sphere(r * 0.1, 8, 6, mat.copper, 0, 0, faceZ + 0.025))
  parent.add(g)
}

/** Hand-wheel valve on a pipe or panel. */
export function addValve(
  parent: THREE.Object3D,
  x: number, y: number, z: number,
  r: number,
  mat: LifeMaterials,
): void {
  const v = new THREE.Group()
  v.position.set(x, y, z)
  v.add(torus(r, r * 0.16, 16, 6, mat.accent))
  v.add(box(r * 1.8, r * 0.16, r * 0.16, mat.accent))
  v.add(box(r * 0.16, r * 1.8, r * 0.16, mat.accent))
  v.add(cyl(r * 0.26, r * 0.26, 0.14, 10, mat.copper).rotateX(Math.PI / 2))
  parent.add(v)
}

/** Glazed window with frame, mullion, sill and emissive light bar. */
export function addWindow(
  parent: THREE.Object3D,
  x: number, y: number, z: number,
  w: number, h: number,
  mat: LifeMaterials,
  seed: number,
): void {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  const frameT = 0.11
  g.add(box(w + frameT * 2, frameT, 0.16, mat.darkMetal, 0, h / 2, 0.02))
  g.add(box(w + frameT * 2, frameT, 0.16, mat.darkMetal, 0, -h / 2, 0.02))
  g.add(box(frameT, h, 0.16, mat.darkMetal, -w / 2, 0, 0.02))
  g.add(box(frameT, h, 0.16, mat.darkMetal, w / 2, 0, 0.02))
  g.add(box(0.07, h, 0.1, mat.trim, 0, 0, 0.04))
  g.add(box(w, 0.06, 0.1, mat.trim, 0, -h * 0.12, 0.04))
  // Beveled sill + interior light spill bar.
  g.add(box(w + 0.34, 0.1, 0.34, mat.trim, 0, -h / 2 - 0.08, 0.12))
  const pane = noShadow(box(w - 0.04, h - 0.04, 0.04, mat.glass, 0, 0, -0.01))
  g.add(pane)
  const glint = noShadow(box(0.08, h * 0.82, 0.015, mat.ivory, -w * 0.26 + hash01(seed, 3) * 0.2, 0, 0.03))
  g.add(glint)
  parent.add(g)
}

/** Wall sconce with brass bracket and emissive lens. */
export function addWallLamp(
  parent: THREE.Object3D,
  x: number, y: number, z: number,
  mat: LifeMaterials,
  faceZ = 1,
): void {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.add(box(0.34, 0.1, 0.14, mat.copper, 0, 0.2, 0.06 * faceZ))
  g.add(box(0.26, 0.36, 0.12, mat.darkMetal, 0, 0, 0.1 * faceZ))
  g.add(box(0.2, 0.28, 0.06, mat.glow, 0, 0, 0.18 * faceZ))
  g.add(box(0.3, 0.06, 0.16, mat.copper, 0, -0.21, 0.1 * faceZ))
  parent.add(g)
}

/** Shared crate: timber body, recessed panel, slats and metal corner brackets. */
export function addCrate(
  parent: THREE.Object3D,
  f: Furnishing,
  mat: LifeMaterials,
): void {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = Math.min(0.95, r.d * 0.78)
  g.add(box(r.w, h, r.d, mat.wood, 0, h / 2, 0))
  g.add(box(r.w + 0.04, 0.08, r.d + 0.04, mat.trim, 0, h + 0.02, 0))
  const slatCount = 3
  for (let i = 0; i < slatCount; i++) {
    const x = -r.w / 2 + (i + 0.5) * (r.w / slatCount)
    g.add(box(r.w / slatCount - 0.08, h * 0.62, 0.04, mat.wood, x, h * 0.5, r.d / 2 + 0.025))
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.09, h, 0.09, mat.darkMetal, sx * (r.w / 2 - 0.05), h / 2, sz * (r.d / 2 - 0.05)))
  }
  parent.add(g)
}

/** Shared staved barrel with hoops and bung cap. */
export function addBarrel(
  parent: THREE.Object3D,
  f: Furnishing,
  mat: LifeMaterials,
  tint?: number,
): void {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const rad = Math.min(r.w, r.d) * 0.46
  const h = Math.min(1.45, r.d * 0.9)
  const body = tint !== undefined
    ? mat.accent
    : mat.wood
  g.add(cyl(rad * 0.9, rad * 0.9, h, 16, body, 0, h / 2 + 0.04, 0))
  g.add(cyl(rad, rad, 0.08, 16, mat.trim, 0, h + 0.06, 0))
  for (const y of [h * 0.22, h * 0.75]) {
    g.add(torus(rad * 0.94, 0.035, 18, 6, mat.darkMetal, 0, y + 0.04, 0).rotateX(Math.PI / 2))
  }
  g.add(cyl(rad * 0.12, rad * 0.12, 0.05, 8, mat.copper, rad * 0.45, h + 0.11, 0))
  parent.add(g)
}

/** Shared stocked shelf with uprights, decks, canisters and containers. */
export function addShelf(
  parent: THREE.Object3D,
  f: Furnishing,
  mat: LifeMaterials,
  seed: number,
): void {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = Math.min(2.05, 0.9 + r.d * 0.55)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.09, h, 0.09, mat.darkMetal, sx * (r.w / 2 - 0.06), h / 2, sz * (r.d / 2 - 0.06)))
  }
  const decks = [0.24, h * 0.54, h - 0.06]
  for (const y of decks) {
    g.add(box(r.w, 0.08, r.d, mat.trim, 0, y, 0))
  }
  const slots = Math.max(3, Math.floor(r.w / 0.42))
  for (let i = 0; i < slots; i++) {
    const x = -r.w / 2 + 0.28 + (i * (r.w - 0.56)) / Math.max(1, slots - 1)
    const h1 = 0.22 + hash01(seed, i, 11) * 0.18
    const y = decks[i % 2] + 0.04
    const z = (hash01(seed, i, 19) - 0.5) * (r.d * 0.35)
    const jarMat = i % 4 === 0 ? mat.accent : i % 3 === 0 ? mat.copper : mat.ivory
    g.add(cyl(0.11, 0.12, h1, 10, jarMat, x, y + h1 / 2, z))
    g.add(cyl(0.12, 0.12, 0.035, 10, mat.darkMetal, x, y + h1 + 0.02, z))
  }
  g.add(box(r.w * 0.85, 0.05, 0.05, mat.glow, 0, h - 0.22, r.d / 2 + 0.03))
  parent.add(g)
}

/** Shared potted bioluminescent plant. */
export function addPotPlant(
  parent: THREE.Object3D,
  f: Furnishing,
  mat: LifeMaterials,
  seed: number,
): void {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const rad = Math.min(r.w, r.d) * 0.4
  g.add(cyl(rad * 0.74, rad * 0.58, 0.48, 12, mat.wood, 0, 0.24, 0))
  g.add(torus(rad * 0.78, 0.04, 14, 6, mat.trim, 0, 0.48, 0).rotateX(Math.PI / 2))
  g.add(cyl(rad * 0.68, rad * 0.68, 0.04, 12, mat.soil, 0, 0.47, 0))
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + hash01(seed, i, 23) * 0.4
    const lean = 0.16 + hash01(seed, i, 29) * 0.14
    const len = 0.42 + hash01(seed, i, 31) * 0.28
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, len, 5), i % 2 ? mat.accent : mat.trim)
    leaf.position.set(Math.cos(a) * lean, 0.52 + len * 0.42, Math.sin(a) * lean)
    leaf.rotation.z = -Math.cos(a) * 0.42
    leaf.rotation.x = Math.sin(a) * 0.42
    g.add(leaf)
  }
  parent.add(g)
}

/** Floor drain / condensation grate with recessed channel and cross-bars. */
export function addFloorGrate(
  parent: THREE.Object3D,
  x: number, z: number,
  w: number, d: number,
  mat: LifeMaterials,
): void {
  const g = new THREE.Group()
  g.position.set(x, 0.015, z)
  g.add(box(w, 0.025, d, mat.darkMetal, 0, 0, 0))
  const bars = Math.max(3, Math.floor(w / 0.24))
  for (let i = 0; i < bars; i++) {
    const bx = -w / 2 + (i + 0.5) * (w / bars)
    g.add(box(0.055, 0.03, d * 0.88, mat.trim, bx, 0.02, 0))
  }
  g.add(box(w, 0.03, 0.05, mat.trim, 0, 0.02, -d / 2))
  g.add(box(w, 0.03, 0.05, mat.trim, 0, 0.02, d / 2))
  parent.add(g)
}

/** Build the shared room shell: floor, walls, windows, cutaway parapets, door, anchors. */
export function createRoomShell(id: LifeInteriorId, ctx: ModelContext): RoomShell {
  const root = new THREE.Group()
  root.name = `room:${id}`
  const anchors: Record<string, THREE.Object3D> = {}
  const mat = createLifeMaterials(id, ctx)
  const seed = ctx.seed

  // Floor slab (top at y = 0) + tile grid with deterministic tonal variation.
  root.add(box(ROOM_W, 0.22, ROOM_D, mat.floor, ROOM_W / 2, -0.11, ROOM_D / 2))
  const cols = 8
  const rows = 6
  const tw = ROOM_W / cols
  const td = ROOM_D / rows
  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      const h = hash01(seed, ix, iz, 71)
      const tileMat = h > 0.62 ? mat.trim : h < 0.28 ? mat.floorAlt : mat.floor
      const tile = box(tw - 0.055, 0.018, td - 0.055, tileMat,
        (ix + 0.5) * tw, 0.009, (iz + 0.5) * td)
      root.add(tile)
    }
  }
  // Wall-to-floor ambient occlusion bands.
  root.add(box(ROOM_W, 0.014, 0.26, mat.darkMetal, ROOM_W / 2, 0.02, 0.16))
  root.add(box(0.26, 0.014, ROOM_D, mat.darkMetal, 0.16, 0.02, ROOM_D / 2))
  root.add(box(ROOM_W, 0.014, 0.14, mat.darkMetal, ROOM_W / 2, 0.02, ROOM_D - 0.09))
  root.add(box(0.14, 0.014, ROOM_D, mat.darkMetal, ROOM_W - 0.09, 0.02, ROOM_D / 2))

  // Tall north wall with wainscot, chair rail, pilasters and cornice.
  root.add(box(ROOM_W, WALL_H, 0.34, mat.wall, ROOM_W / 2, WALL_H / 2, -0.17))
  root.add(box(ROOM_W, 1.14, 0.07, mat.trim, ROOM_W / 2, 0.57, 0.035))
  root.add(box(ROOM_W, 0.12, 0.14, mat.trim, ROOM_W / 2, 1.22, 0.07))
  root.add(box(ROOM_W, 0.2, 0.5, mat.trim, ROOM_W / 2, WALL_H - 0.1, 0.05))
  for (let x = 0.6; x < ROOM_W; x += 2.4) {
    root.add(box(0.12, WALL_H - 1.2, 0.1, mat.wallDark, x, 1.2 + (WALL_H - 1.2) / 2, 0.05))
  }
  // Tall west wall (same architectural language).
  root.add(box(0.34, WALL_H, ROOM_D, mat.wall, -0.17, WALL_H / 2, ROOM_D / 2))
  root.add(box(0.07, 1.14, ROOM_D, mat.trim, 0.035, 0.57, ROOM_D / 2))
  root.add(box(0.14, 0.12, ROOM_D, mat.trim, 0.07, 1.22, ROOM_D / 2))
  root.add(box(0.5, 0.2, ROOM_D, mat.trim, 0.05, WALL_H - 0.1, ROOM_D / 2))
  for (let z = 1.4; z < ROOM_D; z += 2.4) {
    root.add(box(0.1, WALL_H - 1.2, 0.12, mat.wallDark, 0.05, 1.2 + (WALL_H - 1.2) / 2, z))
  }

  // North wall glazing — greenhouse gets tall greenhouse panels; condenser smaller windows.
  const winX = id === 'greenhouse' ? [2.65, 8.0, 13.35] : [2.75, 8.0, 13.25]
  const winW = id === 'greenhouse' ? 4.15 : 3.15
  const winH = id === 'greenhouse' ? 2.15 : 1.45
  const winY = id === 'greenhouse' ? 2.55 : 2.7
  for (let i = 0; i < winX.length; i++) {
    addWindow(root, winX[i], winY, 0.06, winW, winH, mat, seed + i * 17)
  }

  // Low east parapet (cutaway view from the 2:1 dimetric camera).
  root.add(box(0.34, LOW_WALL_H, ROOM_D, mat.wall, ROOM_W + 0.17, LOW_WALL_H / 2, ROOM_D / 2))
  root.add(box(0.07, 0.85, ROOM_D, mat.trim, ROOM_W - 0.035, 0.42, ROOM_D / 2))
  root.add(box(0.48, 0.12, ROOM_D, mat.trim, ROOM_W + 0.12, LOW_WALL_H + 0.06, ROOM_D / 2))
  for (let z = 1.2; z < ROOM_D; z += 2.6) {
    root.add(box(0.1, LOW_WALL_H, 0.1, mat.darkMetal, ROOM_W - 0.05, LOW_WALL_H / 2, z))
  }

  // Low south parapet with a clear +Z door opening centered on ROOM_EXIT.x.
  const leftW = DOOR_X - DOOR_HALF_W
  const rightW = ROOM_W - (DOOR_X + DOOR_HALF_W)
  root.add(box(leftW, LOW_WALL_H, 0.34, mat.wall, leftW / 2, LOW_WALL_H / 2, ROOM_D + 0.17))
  root.add(box(rightW, LOW_WALL_H, 0.34, mat.wall, ROOM_W - rightW / 2, LOW_WALL_H / 2, ROOM_D + 0.17))
  root.add(box(leftW, 0.12, 0.48, mat.trim, leftW / 2, LOW_WALL_H + 0.06, ROOM_D + 0.12))
  root.add(box(rightW, 0.12, 0.48, mat.trim, ROOM_W - rightW / 2, LOW_WALL_H + 0.06, ROOM_D + 0.12))
  // Door frame: jambs + lintel, no geometry across the walkable gap below y = 3.05.
  const doorH = 3.15
  root.add(box(0.24, doorH, 0.46, mat.trim, DOOR_X - DOOR_HALF_W - 0.12, doorH / 2, ROOM_D + 0.12))
  root.add(box(0.24, doorH, 0.46, mat.trim, DOOR_X + DOOR_HALF_W + 0.12, doorH / 2, ROOM_D + 0.12))
  root.add(box(DOOR_HALF_W * 2 + 0.5, 0.22, 0.5, mat.trim, DOOR_X, doorH + 0.05, ROOM_D + 0.12))
  root.add(box(DOOR_HALF_W * 2 - 0.2, 0.08, 0.12, mat.glow, DOOR_X, doorH - 0.15, ROOM_D - 0.08))
  root.add(box(DOOR_HALF_W * 2 + 0.24, 0.05, 0.55, mat.accent, DOOR_X, 0.025, ROOM_D + 0.12))

  // Wall sconces along the tall north wall.
  for (const x of [5.35, 10.65]) addWallLamp(root, x, 3.55, 0.06, mat)
  // Warm/teal interior fill lights (2 per room, deterministic, no shadow maps).
  for (const x of [5.35, 10.65]) {
    const light = new THREE.PointLight(id === 'greenhouse' ? 0xc8f2b0 : 0x9fe7e0, 1.15, 13, 2)
    light.position.set(x, 3.35, 1.5)
    root.add(light)
  }

  // Canonical anchors.
  addAnchor(root, anchors, 'door', DOOR_X, 0.08, ROOM_D + 0.08)
  addAnchor(root, anchors, 'spawn', pxToU(ROOM_SPAWN.x), 0.08, pxToU(ROOM_SPAWN.y))
  addAnchor(root, anchors, 'label', ROOM_W / 2, WALL_H + 0.45, 0.2)
  for (const st of INTERIORS[id].stations) {
    addAnchor(root, anchors, `station:${st.action.type}`, pxToU(st.x), 1.0, pxToU(st.y))
  }

  return { root, anchors, mat }
}
