import * as THREE from 'three'
import { INTERIORS, ROOM_EXIT, ROOM_SIZE, ROOM_SPAWN } from '../../../data/interiors'
import type { Furnishing, InteriorId, Station } from '../../../data/interiors'
import { hash01, pxToU } from '../../coords'
import type { MaterialLibrary } from '../../core/MaterialLibrary'
import type { BuiltModel, ModelContext } from '../../contracts'

/**
 * Shared 3D interior shell + prop kit for the tech rooms (W04).
 *
 * Room coordinate convention (documented in INTEGRATION.md):
 *   the floor is ROOM_SIZE in tile units, centred on the room root (0,0,0),
 *   with y = 0 at floor level, -Z = north/back wall, +Z = south/door wall.
 *   Simulation pixel (px, py) maps to (px/16 - 8, 0, py/16 - 5.5).
 */

export const ROOM_W = pxToU(ROOM_SIZE.width)
export const ROOM_D = pxToU(ROOM_SIZE.height)
export const HALF_W = ROOM_W / 2
export const HALF_D = ROOM_D / 2
export const WALL_H = 3.35
export const LOW_WALL_H = 0.52
export const DOOR_HALF_W = 1.05
export const DOOR_H = 2.45

export interface RoomPoint {
  x: number
  y: number
  z: number
}

export interface FurnishingRect {
  x: number
  z: number
  w: number
  d: number
  cx: number
  cz: number
}

/** Simulation room pixel -> local 3D tile-unit point. */
export function roomPoint(px: number, py: number, y = 0): RoomPoint {
  return { x: pxToU(px) - HALF_W, y, z: pxToU(py) - HALF_D }
}

/** Simulation furnishing rect -> local 3D footprint. */
export function furnishingRect(f: Furnishing): FurnishingRect {
  const x = pxToU(f.x) - HALF_W
  const z = pxToU(f.y) - HALF_D
  const w = pxToU(f.w)
  const d = pxToU(f.h)
  return { x, z, w, d, cx: x + w / 2, cz: z + d / 2 }
}

/** Stable anchor id for a simulation station (action type + optional target id). */
export function stationAnchorName(station: Station): string {
  const action = station.action
  const id = 'id' in action && typeof action.id === 'string' ? `:${action.id}` : ''
  return `station:${action.type}${id}`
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

export function torus(
  radius: number,
  tube: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  radial = 8,
  tubular = 28,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, radial, tubular), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Dispose every unique geometry owned by the model (materials belong to the shared library). */
export function disposeRoomGeometries(root: THREE.Object3D): () => void {
  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    const seen = new Set<THREE.BufferGeometry>()
    root.traverse(o => {
      if (o instanceof THREE.Mesh && o.geometry && !seen.has(o.geometry)) {
        seen.add(o.geometry)
        o.geometry.dispose()
      }
    })
  }
}

export interface RoomMaterials {
  wall: THREE.MeshStandardMaterial
  wallDark: THREE.MeshStandardMaterial
  floor: THREE.MeshStandardMaterial
  trim: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  metalDark: THREE.MeshStandardMaterial
  wood: THREE.MeshStandardMaterial
  brass: THREE.MeshStandardMaterial
  dark: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  accent: THREE.MeshStandardMaterial
  accentSoft: THREE.MeshStandardMaterial
  slate: THREE.MeshStandardMaterial
  chalk: THREE.MeshStandardMaterial
  amber: THREE.MeshStandardMaterial
}

/** Tracked PBR materials derived from the room's palette (no canvas textures in node). */
export function createRoomMaterials(mats: MaterialLibrary, id: InteriorId): RoomMaterials {
  const { wall, floor, trim, accent } = INTERIORS[id].palette
  return {
    wall: mats.colored(wall, { roughness: 0.86, metalness: 0.06 }),
    wallDark: mats.colored(new THREE.Color(wall).multiplyScalar(0.72).getHex(), { roughness: 0.9 }),
    floor: mats.colored(floor, { roughness: 0.78, metalness: 0.12 }),
    trim: mats.colored(trim, { roughness: 0.52, metalness: 0.34 }),
    metal: mats.colored(0x7f8c9e, { roughness: 0.38, metalness: 0.78 }),
    metalDark: mats.colored(0x2f3748, { roughness: 0.48, metalness: 0.68 }),
    wood: mats.colored(0x8a5b42, { roughness: 0.8, metalness: 0.04 }),
    brass: mats.colored(0xc99658, { roughness: 0.36, metalness: 0.82 }),
    dark: mats.colored(0x1c2030, { roughness: 0.72, metalness: 0.2 }),
    glass: mats.standard({
      color: id === 'maglev' ? 0x3d3568 : 0x2a5964,
      emissive: new THREE.Color(id === 'maglev' ? 0x8f7ce0 : 0x62c8c2),
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.12,
    }),
    accent: mats.standard({
      color: accent,
      emissive: new THREE.Color(accent),
      emissiveIntensity: 1.6,
      roughness: 0.24,
      metalness: 0.1,
    }),
    accentSoft: mats.standard({
      color: accent,
      emissive: new THREE.Color(accent),
      emissiveIntensity: 0.5,
      roughness: 0.4,
      metalness: 0.05,
    }),
    slate: mats.colored(0x2a3d3c, { roughness: 0.94, metalness: 0.02 }),
    chalk: mats.colored(0xdfe9dc, { roughness: 0.95 }),
    amber: mats.standard({
      color: 0xf6c477,
      emissive: new THREE.Color(0xf2b254),
      emissiveIntensity: 1.4,
      roughness: 0.3,
    }),
  }
}

/** Floor slab, deterministic inset tile grid, baseboards and door threshold. */
export function addFloor(root: THREE.Group, m: RoomMaterials, ctx: ModelContext): void {
  root.add(box(ROOM_W, 0.24, ROOM_D, m.floor, 0, -0.12, 0))

  // One instanced tile grid keeps draw calls low while giving real surface relief.
  const cols = 8
  const rows = 6
  const tileW = ROOM_W / cols - 0.06
  const tileD = ROOM_D / rows - 0.06
  const tiles = new THREE.InstancedMesh(
    new THREE.BoxGeometry(tileW, 0.035, tileD),
    m.floor,
    cols * rows,
  )
  tiles.castShadow = false
  tiles.receiveShadow = true
  const dummy = new THREE.Object3D()
  const tone = new THREE.Color()
  let i = 0
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hash = hash01(ctx.seed, r + 11, c + 23)
      dummy.position.set(
        -HALF_W + (c + 0.5) * (ROOM_W / cols),
        0.018,
        -HALF_D + (r + 0.5) * (ROOM_D / rows),
      )
      dummy.updateMatrix()
      tiles.setMatrixAt(i, dummy.matrix)
      tone.setScalar(0.92 + hash * 0.16)
      tiles.setColorAt(i, tone)
      i++
    }
  }
  tiles.instanceMatrix.needsUpdate = true
  if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true
  root.add(tiles)

  // Baseboards around the perimeter.
  root.add(box(ROOM_W, 0.28, 0.12, m.trim, 0, 0.14, -HALF_D + 0.06))
  root.add(box(0.12, 0.28, ROOM_D, m.trim, -HALF_W + 0.06, 0.14, 0))
  root.add(box(0.12, 0.28, ROOM_D, m.trim, HALF_W - 0.06, 0.14, 0))
  const sideW = HALF_W - DOOR_HALF_W - 0.2
  for (const s of [-1, 1]) {
    root.add(box(sideW, 0.28, 0.12, m.trim, s * (DOOR_HALF_W + sideW / 2 + 0.2), 0.14, HALF_D - 0.06))
  }
  // Illuminated threshold strip at the +Z door opening.
  root.add(box(DOOR_HALF_W * 2, 0.045, 0.34, m.metalDark, 0, 0.022, HALF_D - 0.18))
  root.add(box(DOOR_HALF_W * 2 - 0.18, 0.05, 0.08, m.accentSoft, 0, 0.048, HALF_D - 0.24))
  // Subtle floor guidance strips toward the spawn point.
  for (const x of [-DOOR_HALF_W - 0.12, DOOR_HALF_W + 0.12]) {
    root.add(box(0.05, 0.03, 1.5, m.trim, x, 0.025, HALF_D - 1.1))
  }
}

function addWindow(m: RoomMaterials, w: number, h: number): THREE.Group {
  const g = new THREE.Group()
  const frame = box(w + 0.18, h + 0.18, 0.12, m.metalDark)
  const pane = box(w, h, 0.07, m.glass, 0, 0, 0.05)
  const mullionV = box(0.06, h, 0.11, m.metal, 0, 0, 0.07)
  const mullionH = box(w, 0.06, 0.11, m.metal, 0, 0, 0.07)
  const sill = box(w + 0.28, 0.09, 0.24, m.trim, 0, -h / 2 - 0.11, 0.08)
  g.add(frame, pane, mullionV, mullionH, sill)
  return g
}

function addSconce(m: RoomMaterials): THREE.Group {
  const g = new THREE.Group()
  g.add(box(0.24, 0.42, 0.1, m.metalDark, 0, 0, 0))
  g.add(box(0.3, 0.08, 0.28, m.brass, 0, -0.1, 0.14))
  g.add(box(0.16, 0.26, 0.14, m.accent, 0, 0.06, 0.14))
  g.add(box(0.34, 0.07, 0.32, m.metalDark, 0, 0.24, 0.14))
  return g
}

/**
 * Shell with full north (-Z) and west (-X) walls and low cutaway front/east
 * walls so the 2:1 dimetric camera sees the whole interior. The +Z wall has a
 * framed, fully clear door opening of width 2*DOOR_HALF_W.
 */
export function addShell(root: THREE.Group, m: RoomMaterials, id: InteriorId): THREE.Group {
  const shell = new THREE.Group()
  shell.name = 'room-shell'

  // North (-Z) back wall + pilasters + chair rail + crown.
  shell.add(box(ROOM_W + 0.28, WALL_H, 0.28, m.wall, 0, WALL_H / 2, -HALF_D))
  shell.add(box(0.28, WALL_H, ROOM_D + 0.28, m.wall, -HALF_W, WALL_H / 2, 0))
  for (let x = -HALF_W + 1.6; x <= HALF_W - 1.4; x += 2.4) {
    shell.add(box(0.18, WALL_H - 0.4, 0.16, m.wallDark, x, WALL_H / 2, -HALF_D + 0.19))
  }
  for (let z = -HALF_D + 1.6; z <= HALF_D - 1.4; z += 2.3) {
    shell.add(box(0.16, WALL_H - 0.4, 0.18, m.wallDark, -HALF_W + 0.19, WALL_H / 2, z))
  }
  shell.add(box(ROOM_W, 0.12, 0.18, m.trim, 0, 1.2, -HALF_D + 0.2))
  shell.add(box(0.18, 0.12, ROOM_D, m.trim, -HALF_W + 0.2, 1.2, 0))
  shell.add(box(ROOM_W + 0.36, 0.24, 0.4, m.trim, 0, WALL_H + 0.08, -HALF_D))
  shell.add(box(0.4, 0.24, ROOM_D + 0.36, m.trim, -HALF_W, WALL_H + 0.08, 0))
  shell.add(box(ROOM_W + 0.2, 0.1, 0.18, m.metalDark, 0, WALL_H - 0.2, -HALF_D + 0.2))
  shell.add(box(0.18, 0.1, ROOM_D + 0.2, m.metalDark, -HALF_W + 0.2, WALL_H - 0.2, 0))

  // Back-wall recessed windows (observatory/maglev tinted glass).
  for (const x of [-5.2, 0, 5.2]) {
    const win = addWindow(m, 2.15, 1.0)
    win.position.set(x, 2.25, -HALF_D + 0.17)
    shell.add(win)
  }
  for (const z of [-2.4, 1.6]) {
    const win = addWindow(m, 1.75, 0.92)
    win.rotation.y = Math.PI / 2
    win.position.set(-HALF_W + 0.17, 2.25, z)
    shell.add(win)
  }

  // Sconces with soft emissive shades.
  for (const x of [-2.6, 2.6]) {
    const s = addSconce(m)
    s.position.set(x, 1.85, -HALF_D + 0.2)
    shell.add(s)
  }
  for (const z of [-0.4, 3.4]) {
    const s = addSconce(m)
    s.rotation.y = Math.PI / 2
    s.position.set(-HALF_W + 0.2, 1.85, z)
    shell.add(s)
  }
  // Overhead linear light bars along the back cornice.
  for (const x of [-4.8, 0, 4.8]) {
    shell.add(box(2.4, 0.07, 0.14, m.accentSoft, x, WALL_H - 0.32, -HALF_D + 0.52))
  }

  // Cutaway low front (+Z) and east (+X) walls.
  const frontSegW = HALF_W - DOOR_HALF_W
  shell.add(box(frontSegW, LOW_WALL_H, 0.22, m.wallDark, -(DOOR_HALF_W + frontSegW / 2), LOW_WALL_H / 2, HALF_D))
  shell.add(box(frontSegW, LOW_WALL_H, 0.22, m.wallDark, DOOR_HALF_W + frontSegW / 2, LOW_WALL_H / 2, HALF_D))
  shell.add(box(frontSegW, 0.08, 0.28, m.trim, -(DOOR_HALF_W + frontSegW / 2), LOW_WALL_H + 0.03, HALF_D))
  shell.add(box(frontSegW, 0.08, 0.28, m.trim, DOOR_HALF_W + frontSegW / 2, LOW_WALL_H + 0.03, HALF_D))
  shell.add(box(0.22, LOW_WALL_H, ROOM_D, m.wallDark, HALF_W, LOW_WALL_H / 2, 0))
  shell.add(box(0.28, 0.08, ROOM_D, m.trim, HALF_W, LOW_WALL_H + 0.03, 0))

  // Door jambs + lintel framing a clear +Z opening.
  for (const s of [-1, 1]) {
    shell.add(box(0.22, DOOR_H, 0.34, m.metalDark, s * (DOOR_HALF_W + 0.11), DOOR_H / 2, HALF_D))
    shell.add(box(0.07, DOOR_H - 0.2, 0.05, m.accentSoft, s * (DOOR_HALF_W + 0.01), DOOR_H / 2, HALF_D + 0.16))
  }
  shell.add(box(DOOR_HALF_W * 2 + 0.44, 0.24, 0.36, m.trim, 0, DOOR_H + 0.1, HALF_D))
  shell.add(box(DOOR_HALF_W * 2 - 0.1, 0.06, 0.08, m.accent, 0, DOOR_H - 0.05, HALF_D + 0.18))
  // Corner posts tie the tall back walls to the cutaway front.
  for (const s of [-1, 1]) {
    shell.add(box(0.34, WALL_H, 0.34, m.trim, s * (HALF_W - 0.06), WALL_H / 2, -HALF_D + 0.06))
  }
  // Themed header medallion (abstract instrument / transit crest).
  const crest = torus(0.36, 0.05, m.brass, 0, DOOR_H + 0.1, HALF_D + 0.2)
  crest.scale.set(1.5, 0.55, 1)
  shell.add(crest)
  if (id === 'observatory') {
    shell.add(box(0.1, 0.46, 0.06, m.accent, 0, DOOR_H + 0.1, HALF_D + 0.22))
  }

  root.add(shell)
  return shell
}

/** Place canonical anchors at exact simulation coordinates. */
export function addAnchors(root: THREE.Group, id: InteriorId): Record<string, THREE.Object3D> {
  const anchors: Record<string, THREE.Object3D> = {}
  const door = new THREE.Object3D()
  door.name = 'anchor:door'
  door.position.set(0, 0.9, HALF_D - 0.05)
  root.add(door)
  anchors.door = door

  const spawn = new THREE.Object3D()
  spawn.name = 'anchor:spawn'
  const sp = roomPoint(ROOM_SPAWN.x, ROOM_SPAWN.y)
  spawn.position.set(sp.x, 0, sp.z)
  root.add(spawn)
  anchors.spawn = spawn

  const label = new THREE.Object3D()
  label.name = 'anchor:label'
  const exit = roomPoint(ROOM_EXIT.x, 0)
  label.position.set(exit.x, WALL_H + 0.65, -HALF_D + 0.1)
  root.add(label)
  anchors.label = label

  for (const station of INTERIORS[id].stations) {
    const a = new THREE.Object3D()
    a.name = `anchor:${stationAnchorName(station)}`
    const p = roomPoint(station.x, station.y, 1.25)
    a.position.set(p.x, p.y, p.z)
    root.add(a)
    anchors[stationAnchorName(station)] = a
  }
  return anchors
}

/* -------------------------------------------------------------------------- */
/* Shared prop builders — all placed from real INTERIORS[id].furnishing rects.  */
/* -------------------------------------------------------------------------- */

export function addCrate(root: THREE.Group, m: RoomMaterials, f: Furnishing, seed: number): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 1.05
  g.add(box(r.w, h, r.d, m.wood, 0, h / 2, 0))
  g.add(box(r.w - 0.16, h - 0.16, r.d + 0.02, m.wallDark, 0, h / 2, 0))
  // Planked faces, battens and diagonal brace.
  for (let i = 1; i < 4; i++) {
    g.add(box(0.04, h - 0.18, r.d + 0.04, m.wood, -r.w / 2 + (r.w * i) / 4, h / 2, 0))
  }
  for (const s of [-1, 1]) {
    g.add(box(r.w + 0.04, 0.1, 0.06, m.brass, 0, h - 0.08, s * (r.d / 2 + 0.02)))
    g.add(box(r.w + 0.04, 0.1, 0.06, m.brass, 0, 0.08, s * (r.d / 2 + 0.02)))
    for (const sx of [-1, 1]) {
      g.add(box(0.08, h, 0.08, m.metalDark, sx * (r.w / 2 - 0.04), h / 2, s * (r.d / 2 + 0.02)))
    }
  }
  const brace = box(Math.hypot(r.w - 0.3, h - 0.3), 0.08, 0.04, m.wood, 0, h / 2, r.d / 2 + 0.04)
  brace.rotation.z = Math.atan2(h - 0.3, r.w - 0.3)
  g.add(brace)
  if (hash01(seed, r.cx) > 0.45) {
    g.add(box(0.34, 0.16, 0.02, m.chalk, -0.15, h * 0.5, r.d / 2 + 0.06))
  }
  root.add(g)
  return g
}

export function addBarrel(root: THREE.Group, m: RoomMaterials, f: Furnishing): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const rad = Math.min(r.w, r.d) * 0.46
  const h = 1.22
  g.add(cyl(rad * 0.86, rad * 0.86, h, 14, m.wood, 0, h / 2, 0))
  g.add(cyl(rad, rad * 0.9, h * 0.28, 14, m.wood, 0, h * 0.72, 0))
  g.add(cyl(rad * 0.9, rad, h * 0.28, 14, m.wood, 0, h * 0.28, 0))
  for (const y of [0.22, h - 0.22]) {
    g.add(cyl(rad * 1.02, rad * 1.02, 0.09, 14, m.metalDark, 0, y, 0))
  }
  g.add(cyl(rad * 0.78, rad * 0.78, 0.04, 14, m.metal, 0, h + 0.02, 0))
  g.add(cyl(0.07, 0.07, 0.05, 8, m.brass, rad * 0.4, h + 0.05, 0))
  root.add(g)
  return g
}

export function addShelf(
  root: THREE.Group,
  m: RoomMaterials,
  f: Furnishing,
  seed: number,
  kind: 'star' | 'ticket',
): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 1.85
  g.add(box(r.w, 0.12, r.d, m.wood, 0, 0.06, 0))
  g.add(box(r.w, 0.12, r.d, m.trim, 0, h, 0))
  for (const sx of [-1, 1]) {
    g.add(box(0.1, h, r.d, m.wood, sx * (r.w / 2 - 0.05), h / 2, 0))
  }
  g.add(box(r.w, h, 0.08, m.wallDark, 0, h / 2, -r.d / 2 + 0.04))
  for (let row = 0; row < 2; row++) {
    const sy = 0.62 + row * 0.62
    g.add(box(r.w - 0.12, 0.07, r.d - 0.08, m.wood, 0, sy, 0))
    let x = -r.w / 2 + 0.22
    let i = 0
    while (x < r.w / 2 - 0.22) {
      const t = hash01(seed, row * 31 + i, r.cx * 7)
      const bw = 0.13 + t * 0.13
      const bh = 0.26 + hash01(seed, i * 13 + row, r.cz * 5) * 0.2
      const mat = kind === 'star'
        ? [m.metalDark, m.brass, m.slate, m.wood][i % 4]
        : [m.brass, m.trim, m.amber, m.metalDark][i % 4]
      g.add(box(bw, bh, r.d * 0.65, mat, x + bw / 2, sy + 0.035 + bh / 2, 0.04))
      x += bw + 0.05 + t * 0.04
      i++
    }
  }
  // Small glowing instrument / ticket case on top.
  if (kind === 'star') {
    g.add(cyl(0.14, 0.17, 0.26, 12, m.brass, -r.w * 0.28, h + 0.2, 0))
    g.add(cyl(0.1, 0.1, 0.18, 12, m.accent, -r.w * 0.28, h + 0.42, 0))
    g.add(torus(0.16, 0.025, m.metal, r.w * 0.22, h + 0.28, 0))
  } else {
    g.add(box(0.55, 0.24, 0.34, m.metalDark, r.w * 0.2, h + 0.18, 0))
    g.add(box(0.42, 0.07, 0.05, m.amber, r.w * 0.2, h + 0.2, 0.19))
  }
  root.add(g)
  return g
}

export function addPlant(root: THREE.Group, m: RoomMaterials, f: Furnishing, seed: number): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const potH = 0.44
  const rad = Math.min(r.w, r.d) * 0.42
  g.add(cyl(rad * 0.78, rad * 0.62, potH, 12, m.trim, 0, potH / 2, 0))
  g.add(cyl(rad * 0.82, rad * 0.82, 0.07, 12, m.brass, 0, potH, 0))
  g.add(cyl(rad * 0.72, rad * 0.72, 0.04, 12, m.dark, 0, potH + 0.04, 0))
  const leafMat = m.floor
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + hash01(seed, i) * 0.3
    const len = 0.36 + hash01(seed, i + 9) * 0.28
    const frond = cyl(0.015, 0.055, len, 5, leafMat, Math.cos(a) * 0.12, potH + len / 2, Math.sin(a) * 0.12)
    frond.rotation.z = -Math.cos(a) * 0.45
    frond.rotation.x = Math.sin(a) * 0.45
    g.add(frond)
    const tip = box(0.09, 0.045, 0.2, m.accentSoft, Math.cos(a) * 0.24, potH + len * 0.85, Math.sin(a) * 0.24)
    tip.rotation.y = -a
    g.add(tip)
  }
  root.add(g)
  return g
}

export function addBench(root: THREE.Group, m: RoomMaterials, f: Furnishing): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const seatH = 0.58
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(box(0.11, seatH, 0.11, m.metalDark, sx * (r.w / 2 - 0.16), seatH / 2, sz * (r.d / 2 - 0.14)))
    }
    g.add(box(0.1, 0.22, r.d - 0.1, m.metal, sx * (r.w / 2 - 0.12), seatH + 0.11, 0))
  }
  for (let i = 0; i < 3; i++) {
    g.add(box(r.w - 0.14, 0.075, r.d / 3 - 0.06, m.wood, 0, seatH + 0.04, -r.d / 2 + (i + 0.5) * (r.d / 3)))
  }
  g.add(box(r.w - 0.1, 0.46, 0.09, m.wood, 0, seatH + 0.32, -r.d / 2 + 0.1))
  g.add(box(r.w - 0.1, 0.06, 0.12, m.brass, 0, seatH + 0.56, -r.d / 2 + 0.1))
  root.add(g)
  return g
}

/** Framed chalkboard / planning board on a stand, facing +Z toward the camera. */
export function addChalkboard(
  root: THREE.Group,
  m: RoomMaterials,
  f: Furnishing,
  theme: 'forecast' | 'timetable',
  seed: number,
): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const boardH = 1.9
  const baseY = 0.65
  for (const sx of [-1, 1]) {
    g.add(box(0.12, baseY + boardH / 2, 0.12, m.metalDark, sx * (r.w / 2 - 0.18), (baseY + boardH / 2) / 2, -0.06))
    g.add(box(0.34, 0.07, r.d * 0.72, m.metal, sx * (r.w / 2 - 0.18), 0.035, 0))
  }
  g.add(box(r.w, boardH, 0.14, m.wood, 0, baseY + boardH / 2, 0))
  g.add(box(r.w - 0.22, boardH - 0.22, 0.05, m.slate, 0, baseY + boardH / 2, 0.08))
  g.add(box(r.w - 0.1, 0.09, 0.22, m.brass, 0, baseY + 0.02, 0.14))

  // Chalk rows: forecast curves for the observatory, departure rows for maglev.
  for (let i = 0; i < 5; i++) {
    const y = baseY + boardH - 0.32 - i * 0.27
    const len = (r.w - 0.55) * (0.45 + hash01(seed, i, r.cx) * 0.52)
    const x = -r.w / 2 + 0.28
    const stroke = box(len, 0.035, 0.02, i % 3 === 0 ? m.accent : m.chalk, x + len / 2, y, 0.115)
    if (theme === 'forecast' && i % 2 === 1) stroke.rotation.z = (hash01(seed, i + 5) - 0.5) * 0.16
    g.add(stroke)
    if (theme === 'timetable') {
      g.add(box(0.22, 0.04, 0.02, m.amber, r.w / 2 - 0.33, y, 0.115))
    }
  }
  if (theme === 'forecast') {
    // Pinned star chart + chalk compass arc.
    g.add(box(0.52, 0.42, 0.02, m.chalk, r.w / 2 - 0.42, baseY + boardH - 0.36, 0.12))
    const arc = torus(0.24, 0.02, m.accentSoft, -r.w / 2 + 0.62, baseY + 0.62, 0.12)
    g.add(arc)
  } else {
    // Route diagram across the timetable header.
    g.add(box(r.w - 0.42, 0.04, 0.02, m.accent, 0, baseY + boardH - 0.18, 0.115))
  }
  root.add(g)
  return g
}

/** Sloped console housing with screen bars, button grid and indicator lamps. */
export function addConsole(
  root: THREE.Group,
  m: RoomMaterials,
  f: Furnishing,
  theme: 'scanner' | 'signal',
  seed: number,
): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 1.05
  g.add(box(r.w, h, r.d, m.metalDark, 0, h / 2, 0))
  g.add(box(r.w - 0.14, 0.06, r.d - 0.12, m.trim, 0, h + 0.03, 0))
  // Sloped upper monitor hood at the back of the desk.
  const hood = box(r.w - 0.18, 0.78, 0.22, m.metalDark, 0, h + 0.42, -r.d / 2 + 0.2)
  hood.rotation.x = -0.2
  g.add(hood)
  const screen = box(r.w - 0.34, 0.58, 0.05, m.slate, 0, h + 0.42, -r.d / 2 + 0.33)
  screen.rotation.x = -0.2
  g.add(screen)
  const barCount = Math.max(4, Math.floor((r.w - 0.4) / 0.22))
  for (let i = 0; i < barCount; i++) {
    const bh = 0.08 + hash01(seed, i, r.cx) * 0.32
    const x = -r.w / 2 + 0.28 + i * ((r.w - 0.56) / Math.max(1, barCount - 1))
    const b = box(0.08, bh, 0.03, i % 3 ? m.accent : m.amber, x, h + 0.2 + bh / 2, -r.d / 2 + 0.37)
    b.rotation.x = -0.2
    g.add(b)
  }
  // Desk keypad + status lamps.
  g.add(box(r.w - 0.4, 0.05, 0.42, m.metal, 0, h + 0.08, 0.18))
  for (let i = 0; i < 4; i++) {
    g.add(box(0.14, 0.035, 0.11, m.brass, -r.w / 2 + 0.36 + i * 0.28, h + 0.12, 0.16))
  }
  g.add(cyl(0.06, 0.06, 0.16, 8, m.accent, r.w / 2 - 0.28, h + 0.14, -0.1))
  if (theme === 'signal') {
    // Signal levers + track indicator strip.
    for (let i = 0; i < 3; i++) {
      const lever = cyl(0.025, 0.03, 0.36, 6, m.brass, -r.w / 2 + 0.38 + i * 0.3, h + 0.26, -0.18)
      lever.rotation.z = (i - 1) * 0.22
      g.add(lever)
      g.add(box(0.1, 0.07, 0.04, m.amber, -r.w / 2 + 0.38 + i * 0.3, h + 0.46, -0.18))
    }
  } else {
    // Scanner calibration dial.
    g.add(torus(0.16, 0.03, m.brass, r.w / 2 - 0.34, h + 0.42, -r.d / 2 + 0.36))
  }
  root.add(g)
  return g
}

/** Service counter with drawers, top slab and themed tabletop instrument. */
export function addCounter(
  root: THREE.Group,
  m: RoomMaterials,
  f: Furnishing,
  theme: 'scanner' | 'ticket',
): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 0.95
  g.add(box(r.w, h, r.d, m.wood, 0, h / 2, 0))
  g.add(box(r.w + 0.12, 0.1, r.d + 0.12, m.trim, 0, h + 0.05, 0))
  const drawers = Math.max(2, Math.floor(r.w / 0.8))
  for (let i = 0; i < drawers; i++) {
    const x = -r.w / 2 + 0.12 + (i + 0.5) * ((r.w - 0.24) / drawers)
    g.add(box((r.w - 0.24) / drawers - 0.1, 0.28, 0.04, m.wallDark, x, h * 0.55, r.d / 2 + 0.02))
    g.add(box(0.14, 0.04, 0.04, m.brass, x, h * 0.55, r.d / 2 + 0.05))
  }
  if (theme === 'scanner') {
    // Compact sky-scanner terminal on the counter.
    g.add(box(0.92, 0.52, 0.48, m.metalDark, -r.w * 0.2, h + 0.36, -0.1))
    const face = box(0.74, 0.34, 0.04, m.glass, -r.w * 0.2, h + 0.42, 0.15)
    face.rotation.x = 0.24
    g.add(face)
    for (let i = 0; i < 5; i++) {
      g.add(box(0.07, 0.06 + (i % 3) * 0.05, 0.03, m.accent, -r.w * 0.2 - 0.26 + i * 0.13, h + 0.25, 0.17))
    }
    g.add(cyl(0.1, 0.12, 0.22, 12, m.brass, r.w * 0.26, h + 0.21, -0.05))
    g.add(cyl(0.09, 0.09, 0.06, 12, m.accent, r.w * 0.26, h + 0.34, -0.05))
  } else {
    // Ticket dispenser + fare slate.
    g.add(box(0.56, 0.36, 0.4, m.metalDark, -r.w * 0.24, h + 0.28, 0))
    g.add(box(0.32, 0.07, 0.05, m.amber, -r.w * 0.24, h + 0.34, 0.21))
    g.add(box(0.75, 0.42, 0.06, m.slate, r.w * 0.22, h + 0.34, -0.1))
    for (let i = 0; i < 3; i++) {
      g.add(box(0.52 - i * 0.1, 0.035, 0.02, m.chalk, r.w * 0.22, h + 0.46 - i * 0.1, -0.06))
    }
  }
  root.add(g)
  return g
}

export interface RoomBuildResult extends BuiltModel {
  materials: RoomMaterials
}

/** Common assembly: shell + floor + canonical anchors + themed props. */
export function assembleRoom(
  id: InteriorId,
  ctx: ModelContext,
  addProps: (root: THREE.Group, m: RoomMaterials) => void,
): RoomBuildResult {
  const root = new THREE.Group()
  root.name = `room:${id}`
  const materials = createRoomMaterials(ctx.materials, id)
  addFloor(root, materials, ctx)
  addShell(root, materials, id)
  addProps(root, materials)
  const anchors = addAnchors(root, id)
  return {
    root,
    anchors,
    materials,
    dispose: disposeRoomGeometries(root),
  }
}
