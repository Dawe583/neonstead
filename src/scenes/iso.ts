import { HEIGHT, WIDTH } from '../data/world'
import { TILE } from '../systems/state'

/**
 * Exact 2:1 dimetric (pixel-art isometric) world projection.
 *
 * Simulation stays in canonical top-down world pixels (wx, wy) in
 * [0..WIDTH*TILE] x [0..HEIGHT*TILE]. Only rendering, camera tracking,
 * pointer picking, and depth sorting pass through this module.
 *
 * Basis vectors for one 16x16 world tile:
 *   east  (+16,  0) -> (+16, +8)
 *   south (  0, +16) -> (-16, +8)
 *   up    (  0,  0, +1) -> (0, -1)
 */
export const ISO_ORIGIN_X = HEIGHT * TILE
export const ISO_ORIGIN_Y = 0
export const ISO_WIDTH = (WIDTH + HEIGHT) * TILE
export const ISO_HEIGHT = (WIDTH + HEIGHT) * TILE * 0.5
export const ISO_TILE_W = TILE * 2
export const ISO_TILE_H = TILE

/** Ground depth base sits strictly behind every isometric depth-sorted object. */
export const ISO_GROUND_DEPTH = -10000
/** Maximum isometric world depth (wx + wy) used for overlays/weather/FX layers. */
export const ISO_MAX_DEPTH = (WIDTH + HEIGHT) * TILE
/** Overlay depths strictly above the southern-most isometric world object. */
export const ISO_FX_DEPTH = 10000
export const ISO_AMBIENT_DEPTH = 10100
export const ISO_GLOW_DEPTH = 10700
export const ISO_MARKER_DEPTH = 10800
export const ISO_FLOATER_DEPTH = 11000

export type IsoPoint = { x: number; y: number }

/** Project world coordinates (wx, wy) and elevation wz (px) into isometric screen space. */
export function toIso(wx: number, wy: number, wz = 0): IsoPoint {
  return {
    x: wx - wy + ISO_ORIGIN_X,
    y: (wx + wy) * 0.5 - wz + ISO_ORIGIN_Y,
  }
}

/** Inverse-project isometric screen coordinates (sx, sy) back onto the ground plane wz = 0. */
export function fromIso(sx: number, sy: number, wz = 0): IsoPoint {
  const dx = sx - ISO_ORIGIN_X
  const dy = sy - ISO_ORIGIN_Y + wz
  return {
    x: (dx + dy * 2) * 0.5,
    y: (dy * 2 - dx) * 0.5,
  }
}

/**
 * Rotate a desired screen-space movement vector (vx, vy) into world (wx, wy)
 * velocity so pressing W/Up moves straight up on screen and D/Right moves right.
 * Magnitude is preserved (normalized to match top-down walk speed).
 */
export function isoInputToWorld(screenX: number, screenY: number): IsoPoint {
  if (screenX === 0 && screenY === 0) return { x: 0, y: 0 }
  // Inverse of dx = wx - wy, dy = (wx + wy) * 0.5 is:
  //   wx = dx + 2*dy, wy = 2*dy - dx (up to positive scale)
  const wx = screenX + screenY * 2
  const wy = screenY * 2 - screenX
  const len = Math.hypot(wx, wy) || 1
  const inputLen = Math.min(1, Math.hypot(screenX, screenY))
  return {
    x: (wx / len) * inputLen,
    y: (wy / len) * inputLen,
  }
}

/**
 * Deterministic painter's depth key in isometric space.
 * Objects with larger (wx + wy) are closer to the viewer and draw later.
 * Elevation `wz` breaks same-tile ties cleanly.
 */
export function isoDepth(wx: number, wy: number, wz = 0): number {
  return wx + wy + wz * 0.01
}

/**
 * Transform an axis-aligned isometric viewport rect (camera.worldView) into a
 * conservative world-space AABB so existing scenery cullers work unchanged.
 */
export function isoViewToWorldBounds(view: { left: number; top: number; right: number; bottom: number }, pad = 64) {
  const c1 = fromIso(view.left, view.top)
  const c2 = fromIso(view.right, view.top)
  const c3 = fromIso(view.left, view.bottom)
  const c4 = fromIso(view.right, view.bottom)
  return {
    left: Math.min(c1.x, c2.x, c3.x, c4.x) - pad,
    top: Math.min(c1.y, c2.y, c3.y, c4.y) - pad,
    right: Math.max(c1.x, c2.x, c3.x, c4.x) + pad,
    bottom: Math.max(c1.y, c2.y, c3.y, c4.y) + pad,
  }
}

/**
 * Compute the 2:1 isometric footprint corners of a world-space rectangle
 * [x, x+w] x [y, y+h] on ground elevation z.
 */
export function isoRectCorners(x: number, y: number, w: number, h: number, z = 0) {
  return {
    n: toIso(x, y, z),
    e: toIso(x + w, y, z),
    s: toIso(x + w, y + h, z),
    w: toIso(x, y + h, z),
  }
}
