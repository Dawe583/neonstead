import * as THREE from 'three'
import { INTERIORS, ROOM_EXIT, ROOM_SIZE, ROOM_SPAWN } from '../../../data/interiors'
import type { InteriorId } from '../../../data/interiors'
import { hash01, pxToU } from '../../coords'
import type { ModelContext } from '../../contracts'
import type { MaterialLibrary } from '../../core/MaterialLibrary'

/**
 * Shared shell + geometry kit for the W03 industry interiors (refinery, relay).
 *
 * Coordinate convention: a room root sits at (0, 0, 0); every child is placed
 * directly in pxToU(simulation px) space, so the floor covers X [0, 16],
 * Z [0, 11] with its walking surface at Y = 0. The +Z wall is a low cutaway
 * parapet with a tall framed portal and a clear doorway centred on ROOM_EXIT.x.
 * Back (-Z) and left (-X) walls are full height so the 30deg / 45deg camera
 * sees the interior without occlusion.
 */

export const ROOM_W = pxToU(ROOM_SIZE.width)
export const ROOM_D = pxToU(ROOM_SIZE.height)
export const WALL_H = 3.2
export const LOW_WALL_H = 0.46
export const DOOR_W = 1.6
export const DOOR_H = 2.35

export type IndustryRoomId = Extract<InteriorId, 'refinery' | 'relay'>

/** Deterministically tint a hex color without canvas textures. */
export function tone(hex: number, mul: number): number {
  return new THREE.Color(hex).multiplyScalar(mul).getHex()
}

export function box(
  w: number, h: number, d: number,
  mat: THREE.Material, x = 0, y = 0, z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function cyl(
  rt: number, rb: number, h: number, seg: number,
  mat: THREE.Material, x = 0, y = 0, z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function ball(
  r: number, ws: number, hs: number,
  mat: THREE.Material, x = 0, y = 0, z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function ring(
  r: number, tube: number, radSeg: number, tubSeg: number,
  mat: THREE.Material, x = 0, y = 0, z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, tubSeg, radSeg), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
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

/** Add a named Object3D anchor and register it in the anchors map. */
export function anchor(
  parent: THREE.Object3D,
  anchors: Record<string, THREE.Object3D>,
  name: string,
  x: number, y: number, z: number,
): THREE.Object3D {
  const node = new THREE.Object3D()
  node.name = name
  node.position.set(x, y, z)
  parent.add(node)
  anchors[name] = node
  return node
}

/** Release every unique geometry owned by this model; materials stay with the shared library. */
export function disposeGeometries(root: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>()
  root.traverse(o => {
    if (o instanceof THREE.Mesh) seen.add(o.geometry)
  })
  for (const geo of seen) geo.dispose()
}

export interface ShellParts {
  anchors: Record<string, THREE.Object3D>
  /** Shared PBR material set for shell and furniture of this room. */
  materials: ShellMaterials
  /** Emissive lamp / screen materials animated by the room's update(). */
  pulseMats: Array<{ mat: THREE.MeshStandardMaterial; base: number; amp: number; speed: number; phase: number }>
  /** Rotating fan/rotor groups. */
  rotors: Array<{ obj: THREE.Object3D; speed: number }>
}

export interface ShellMaterials {
  wall: THREE.MeshStandardMaterial
  panel: THREE.MeshStandardMaterial
  trim: THREE.MeshStandardMaterial
  frame: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  lamp: THREE.MeshStandardMaterial
  brass: THREE.MeshStandardMaterial
  floorTiles: THREE.MeshStandardMaterial[]
  floorBase: THREE.MeshStandardMaterial
}

/** Build the shared architectural shell, floor tiles, windows, trim, sconces and door. */
export function buildShell(
  root: THREE.Group,
  mats: MaterialLibrary,
  id: IndustryRoomId,
  ctx: ModelContext,
): ShellParts {
  const pal = INTERIORS[id].palette
  const seed = ctx.seed
  const anchors: Record<string, THREE.Object3D> = {}
  const pulseMats: ShellParts['pulseMats'] = []
  const rotors: ShellParts['rotors'] = []

  const m: ShellMaterials = {
    wall: mats.colored(pal.wall, { roughness: 0.86, metalness: 0.12 }),
    panel: mats.colored(tone(pal.wall, 1.14), { roughness: 0.78, metalness: 0.18 }),
    trim: mats.colored(pal.trim, { roughness: 0.5, metalness: 0.42 }),
    frame: mats.colored(0x25202e, { roughness: 0.55, metalness: 0.62 }),
    glass: mats.standard({
      color: tone(pal.accent, 0.35),
      emissive: new THREE.Color(pal.accent),
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.22,
    }),
    lamp: mats.standard({
      color: 0x30251c,
      emissive: new THREE.Color(pal.accent),
      emissiveIntensity: 2.1,
      roughness: 0.28,
    }),
    brass: mats.colored(0xc9935a, { roughness: 0.42, metalness: 0.72 }),
    floorBase: mats.colored(tone(pal.floor, 0.62), { roughness: 0.96 }),
    floorTiles: [0.88, 1.0, 1.09].map(v => mats.colored(tone(pal.floor, v), { roughness: 0.9, metalness: 0.08 })),
  }
  pulseMats.push({ mat: m.lamp, base: 2.1, amp: 0.35, speed: 2.3, phase: hash01(seed, 11) * 6.28 })

  // ---- Floor: dark sub-slab + beveled tile grid, walking surface Y = 0 ----
  const slab = box(ROOM_W, 0.24, ROOM_D, m.floorBase, ROOM_W / 2, -0.14, ROOM_D / 2)
  slab.name = 'floor-slab'
  root.add(slab)
  const tileGeoCache = [new THREE.BoxGeometry(0.96, 0.025, 0.96)]
  for (let ix = 0; ix < ROOM_W; ix++) {
    for (let iz = 0; iz < ROOM_D; iz++) {
      const pick = Math.floor(hash01(seed, ix, iz, 7) * m.floorTiles.length) % m.floorTiles.length
      const tile = new THREE.Mesh(tileGeoCache[0], m.floorTiles[pick])
      tile.position.set(ix + 0.5, -0.0125, iz + 0.5)
      tile.receiveShadow = true
      if (ix === 0 && iz === 0) tile.name = 'floor-surface'
      root.add(tile)
    }
  }

  // ---- Full-height back (-Z) and left (-X) walls ------------------------
  root.add(box(ROOM_W, WALL_H, 0.36, m.wall, ROOM_W / 2, WALL_H / 2, 0.18))
  root.add(box(0.36, WALL_H, ROOM_D, m.wall, 0.18, WALL_H / 2, ROOM_D / 2))
  // Corner pilasters + horizontal chair rail & cornice.
  for (const x of [0.36, ROOM_W - 0.22]) {
    root.add(box(0.26, WALL_H, 0.28, m.trim, x, WALL_H / 2, 0.42))
  }
  root.add(box(ROOM_W - 0.4, 0.09, 0.12, m.trim, ROOM_W / 2, 1.02, 0.4))
  root.add(box(ROOM_W + 0.08, 0.16, 0.46, m.frame, ROOM_W / 2, WALL_H - 0.08, 0.22))
  root.add(box(0.46, 0.16, ROOM_D + 0.08, m.frame, 0.22, WALL_H - 0.08, ROOM_D / 2))
  root.add(box(0.12, 0.09, ROOM_D - 0.4, m.trim, 0.4, 1.02, ROOM_D / 2))
  // Back-wall recessed panels below the windows.
  for (let x = 0.8; x < ROOM_W - 0.8; x += 2.1) {
    root.add(box(1.68, 0.56, 0.06, m.panel, x + 0.84, 0.58, 0.39))
    root.add(box(0.05, 0.56, 0.07, m.trim, x, 0.58, 0.4))
  }
  // Left-wall panels.
  for (let z = 1.0; z < ROOM_D - 0.9; z += 2.1) {
    root.add(box(0.06, 0.56, 1.68, m.panel, 0.39, 0.58, z + 0.84))
    root.add(box(0.07, 0.56, 0.05, m.trim, 0.4, 0.58, z))
  }

  // ---- Three tall windows with mullions and sills on the back wall ------
  const winXs = [2.75, 7.9375, 13.1875]
  for (const wx of winXs) {
    root.add(box(3.2, 1.5, 0.14, m.frame, wx, 1.65, 0.42))
    root.add(box(2.94, 1.24, 0.06, m.glass, wx, 1.65, 0.49))
    root.add(box(0.08, 1.3, 0.12, m.trim, wx, 1.65, 0.52))
    root.add(box(2.98, 0.07, 0.12, m.trim, wx, 1.65, 0.52))
    root.add(box(3.4, 0.1, 0.34, m.trim, wx, 0.88, 0.5))
    root.add(box(3.4, 0.04, 0.36, m.brass, wx, 0.95, 0.5))
    root.add(box(3.3, 0.09, 0.16, m.frame, wx, 2.44, 0.45))
  }
  // Left-wall clerestory window.
  root.add(box(0.14, 1.35, 2.2, m.frame, 0.42, 1.85, 4.6))
  root.add(box(0.06, 1.1, 1.96, m.glass, 0.49, 1.85, 4.6))
  root.add(box(0.12, 1.14, 0.07, m.trim, 0.52, 1.85, 4.6))
  root.add(box(0.34, 0.1, 2.36, m.trim, 0.5, 1.16, 4.6))

  // ---- Low cutaway right (+X) and front (+Z) perimeter walls ------------
  root.add(box(0.34, LOW_WALL_H, ROOM_D, m.wall, ROOM_W - 0.17, LOW_WALL_H / 2, ROOM_D / 2))
  root.add(box(0.42, 0.08, ROOM_D + 0.06, m.trim, ROOM_W - 0.17, LOW_WALL_H + 0.03, ROOM_D / 2))
  const doorX = pxToU(ROOM_EXIT.x)
  const leftLen = doorX - DOOR_W / 2
  const rightLen = ROOM_W - (doorX + DOOR_W / 2)
  root.add(box(leftLen, LOW_WALL_H, 0.34, m.wall, leftLen / 2, LOW_WALL_H / 2, ROOM_D - 0.17))
  root.add(box(rightLen, LOW_WALL_H, 0.34, m.wall, doorX + DOOR_W / 2 + rightLen / 2, LOW_WALL_H / 2, ROOM_D - 0.17))
  root.add(box(leftLen, 0.08, 0.42, m.trim, leftLen / 2, LOW_WALL_H + 0.03, ROOM_D - 0.17))
  root.add(box(rightLen, 0.08, 0.42, m.trim, doorX + DOOR_W / 2 + rightLen / 2, LOW_WALL_H + 0.03, ROOM_D - 0.17))

  // ---- +Z doorway portal (clear opening x [7.2, 8.8], y [0, 2.25]) -----
  for (const jx of [doorX - DOOR_W / 2 - 0.1, doorX + DOOR_W / 2 + 0.1]) {
    root.add(box(0.2, DOOR_H, 0.42, m.trim, jx, DOOR_H / 2, ROOM_D - 0.17))
    root.add(box(0.24, 0.14, 0.48, m.brass, jx, DOOR_H - 0.04, ROOM_D - 0.17))
  }
  root.add(box(DOOR_W + 0.52, 0.2, 0.48, m.frame, doorX, DOOR_H + 0.08, ROOM_D - 0.17))
  root.add(box(DOOR_W + 0.32, 0.06, 0.5, m.brass, doorX, DOOR_H + 0.2, ROOM_D - 0.17))
  root.add(box(DOOR_W, 0.04, 0.2, m.lamp, doorX, DOOR_H - 0.06, ROOM_D - 0.38))
  // Threshold plate + accent guide strips (thin, below anchor height).
  root.add(box(DOOR_W + 0.1, 0.025, 0.34, m.brass, doorX, 0.0125, ROOM_D - 0.38))
  root.add(box(0.85, 0.02, 0.06, m.lamp, doorX, 0.028, ROOM_D - 0.85))

  // ---- Wall sconces + short cantilever ceiling beams --------------------
  for (const sx of [5.125, 10.75]) {
    root.add(box(0.36, 0.1, 0.24, m.brass, sx, 2.42, 0.54))
    root.add(box(0.3, 0.36, 0.22, m.lamp, sx, 2.2, 0.58))
    root.add(box(0.34, 0.06, 0.24, m.frame, sx, 1.98, 0.58))
    root.add(box(0.16, 0.04, 0.14, m.brass, sx, 2.6, 0.52))
  }
  for (const bz of [2.8, 6.2, 9.2]) {
    root.add(box(0.18, 0.18, 1.5, m.frame, 0.55, WALL_H - 0.26, bz))
    root.add(box(0.14, 0.14, 1.5, m.frame, ROOM_W - 0.55, LOW_WALL_H - 0.1, bz))
  }

  // ---- Contract anchors ------------------------------------------------
  anchor(root, anchors, 'door', pxToU(ROOM_EXIT.x), 0.02, pxToU(ROOM_EXIT.y))
  anchor(root, anchors, 'spawn', pxToU(ROOM_SPAWN.x), 0.02, pxToU(ROOM_SPAWN.y))
  anchor(root, anchors, 'label', ROOM_W / 2, 3.7, ROOM_D / 2)

  return { anchors, materials: m, pulseMats, rotors }
}

/** Station anchor key derived from the simulation action. */
export function stationKey(action: { type: string; id?: string }): string {
  return action.id ? `station:${action.type}:${action.id}` : `station:${action.type}`
}

/** Deterministic per-instance PRNG value in [0, 1) from a build seed and salt. */
export function rnd(seed: number, ...parts: number[]): number {
  return hash01(seed, ...parts)
}
