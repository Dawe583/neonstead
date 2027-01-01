/**
 * Canonical coordinate conversion for the 2.5D Three.js client.
 *
 * The simulation still lives in top-down PIXEL coordinates (TILE = 16 px,
 * world is WIDTH*TILE x HEIGHT*TILE px). The 3D world uses TILE UNITS:
 * one tile = one unit, X = east, Z = south, Y = up.
 *
 * Camera convention (must match Engine3D):
 *   azimuth 45°, elevation 30° -> exact 2:1 dimetric diamond, the same
 *   projection the legacy src/scenes/iso.ts bakes in 2D:
 *     east  tile -> screen (+1, +0.5)
 *     south tile -> screen (-1, +0.5)
 *     up 1 unit  -> screen (0, -1)  (approximately; see camera basis)
 *
 * Pure helpers here are unit-tested; Engine3D owns the actual camera.
 */
import { TILE } from '../systems/state'

/** Simulation pixels -> 3D tile units. */
export const pxToU = (px: number): number => px / TILE

/** Tile coordinate (integer tile index) -> world units at tile centre. */
export const tileCenterU = (tile: number): number => tile + 0.5

/** World units -> simulation pixels. */
export const uToPx = (u: number): number => u * TILE

/** Ground-plane position in 3D units from a simulation pixel point. */
export function groundPosition(px: number, py: number, y = 0): { x: number; y: number; z: number } {
  return { x: pxToU(px), y, z: pxToU(py) }
}

/**
 * Pure 2:1 dimetric projection of a tile-unit point to abstract screen
 * units. Used by DOM labels/markers that must track 3D objects without a
 * WebGL readback. `heightU` is elevation in tile units.
 */
export function projectDimetric(x: number, z: number, heightU = 0): { sx: number; sy: number } {
  return { sx: x - z, sy: (x + z) * 0.5 - heightU }
}

/** Inverse of projectDimetric onto the ground plane (height 0). */
export function unprojectDimetric(sx: number, sy: number): { x: number; z: number } {
  return { x: (sx + sy * 2) * 0.5, z: (sy * 2 - sx) * 0.5 }
}

/**
 * Camera elevation for an exact 2:1 diamond: tan(elev) = 1/sqrt(3), i.e. 30°.
 * At this elevation the camera-space basis is:
 *   right R = ( 1/sqrt2, 0, -1/sqrt2)
 *   up    U = (-1/(2sqrt2), sqrt3/2, -1/(2sqrt2))
 *   view  F = ( sqrt(3/8), 1/2, sqrt(3/8))   (camera -> target is -F)
 */
export const CAMERA_ELEVATION_RAD = Math.PI / 6
export const CAMERA_AZIMUTH_RAD = Math.PI / 4

/** Unit offset direction from the target to the camera (F). */
export const CAMERA_OFFSET_DIR = {
  x: Math.sqrt(3 / 8),
  y: 0.5,
  z: Math.sqrt(3 / 8),
} as const

/**
 * Camera-relative ground movement from screen input.
 * `ix` is right-positive, `iy` is up-positive (both normalized).
 * Returns a normalized XZ direction in world/tile units.
 */
export function screenMoveToGround(ix: number, iy: number): { x: number; z: number } {
  // Right axis on the ground: (1, 0, -1)/sqrt2.
  // Screen-up ground axis (horizontal part of U, normalized): (-1, 0, -1)/sqrt2.
  const x = (ix - iy) / Math.SQRT2
  const z = (-ix - iy) / Math.SQRT2
  const len = Math.hypot(x, z)
  if (len < 1e-6) return { x: 0, z: 0 }
  return { x: x / len, z: z / len }
}

/** Deterministic small integer hash for procedural variation. */
export function hash01(...parts: number[]): number {
  let h = 2166136261
  for (const p of parts) {
    h ^= Math.floor(p * 1000) + 0x9e3779b9
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 100000) / 100000
}
