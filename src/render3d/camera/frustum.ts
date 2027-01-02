/**
 * Pure responsive orthographic framing math for the 2:1 dimetric camera.
 *
 * Engine3D uses a fixed 21.5-unit frustum height at 16:9. On tall/portrait
 * screens a fixed height collapses the visible horizontal span (21.5 * 0.46 ≈
 * 10 tiles), so the frustum grows to keep a playable world width while staying
 * bounded so phones do not zoom out to the whole map.
 *
 * All helpers are deterministic and framework-free (three.js camera objects
 * are only touched by the thin `applyFrustum` adapter).
 */
import { CAMERA_OFFSET_DIR } from '../coords'

/** Orthographic frustum height at a standard widescreen aspect. */
export const CAMERA_BASE_FRUSTUM_HEIGHT = 21.5
/** Minimum horizontal world span in tile units on tall viewports. */
export const CAMERA_MIN_WORLD_WIDTH = 21.5
/** Bounds on the computed frustum height (tile units). */
export const CAMERA_MIN_FRUSTUM_HEIGHT = 21.5
export const CAMERA_MAX_FRUSTUM_HEIGHT = 47
/** Camera distance along CAMERA_OFFSET_DIR (matches Engine3D). */
export const CAMERA_DISTANCE = 90
/** Exponential follow rate (1/s). */
export const CAMERA_FOLLOW_RATE = 9
/** Zoom bounds for gameplay framing (photo mode has its own wider bounds). */
export const CAMERA_ZOOM_MIN = 0.7
export const CAMERA_ZOOM_MAX = 2.4
/** Maximum camera lead ahead of the player (tile units). */
export const CAMERA_LEAD_MAX = 3.2
/** Lead distance per unit of player velocity (tile units per tile/s). */
export const CAMERA_LEAD_GAIN = 0.32

export interface ViewportSize {
  width: number
  height: number
}

export interface WorldFocus {
  x: number
  z: number
}

export interface VelocityXZ {
  x: number
  z: number
}

export interface ResponsiveFrustum {
  width: number
  height: number
  aspect: number
  frustumHeight: number
  left: number
  right: number
  top: number
  bottom: number
}

const round2 = (value: number): number => Math.round(value * 100) / 100

function positive(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value))
}

/**
 * Compute an orthographic frustum from a CSS pixel viewport.
 * Height stays at `CAMERA_BASE_FRUSTUM_HEIGHT` for 16:9 and wider aspects;
 * narrower/taller viewports increase height so the horizontal span approaches
 * `CAMERA_MIN_WORLD_WIDTH`, clamped at `CAMERA_MAX_FRUSTUM_HEIGHT`.
 */
export function responsiveFrustum(viewport: ViewportSize): ResponsiveFrustum {
  const width = positive(viewport?.width, 1280)
  const height = positive(viewport?.height, 720)
  const aspect = width / height
  const desiredHeight = Math.max(
    CAMERA_BASE_FRUSTUM_HEIGHT,
    CAMERA_MIN_WORLD_WIDTH / aspect,
  )
  const frustumHeight = clamp(
    desiredHeight,
    CAMERA_MIN_FRUSTUM_HEIGHT,
    CAMERA_MAX_FRUSTUM_HEIGHT,
  )
  const halfH = frustumHeight / 2
  const halfW = halfH * aspect
  return {
    width,
    height,
    aspect,
    frustumHeight,
    left: -halfW,
    right: halfW,
    top: halfH,
    bottom: -halfH,
  }
}

/** Clamp an orthographic zoom multiplier to gameplay bounds. */
export function clampCameraZoom(
  value: number,
  min = CAMERA_ZOOM_MIN,
  max = CAMERA_ZOOM_MAX,
): number {
  const lo = Number.isFinite(min) ? min : CAMERA_ZOOM_MIN
  const hi = Number.isFinite(max) ? max : CAMERA_ZOOM_MAX
  const low = Math.min(lo, hi)
  const high = Math.max(lo, hi)
  if (!Number.isFinite(value)) return 1
  return round2(clamp(value, low, high))
}

/**
 * Lead offset ahead of the player's velocity in world XZ (tile units).
 * Bounded to a disc of `maxLead` so fast movement never throws the player
 * off-screen. Non-finite velocity components are treated as zero.
 */
export function focusLead(
  velocity: VelocityXZ,
  maxLead = CAMERA_LEAD_MAX,
  gain = CAMERA_LEAD_GAIN,
): WorldFocus {
  const limit = Number.isFinite(maxLead) && maxLead > 0 ? maxLead : CAMERA_LEAD_MAX
  const g = Number.isFinite(gain) && gain > 0 ? gain : CAMERA_LEAD_GAIN
  const vx = Number.isFinite(velocity?.x) ? velocity.x : 0
  const vz = Number.isFinite(velocity?.z) ? velocity.z : 0
  const dx = vx * g
  const dz = vz * g
  const len = Math.hypot(dx, dz)
  if (len <= limit) return { x: dx, z: dz }
  if (len < 1e-9) return { x: 0, z: 0 }
  return { x: (dx / len) * limit, z: (dz / len) * limit }
}

/** Frame-rate-independent exponential smoothing factor for `dt` seconds. */
export function followAlpha(dt: number, rate = CAMERA_FOLLOW_RATE): number {
  const d = Number.isFinite(dt) ? Math.max(0, dt) : 0
  const r = Number.isFinite(rate) && rate > 0 ? rate : CAMERA_FOLLOW_RATE
  return 1 - Math.exp(-r * d)
}

/** Smooth a scalar toward `to`; snaps within 1e-4 to avoid endless tiny steps. */
export function smoothScalar(from: number, to: number, dt: number, rate = CAMERA_FOLLOW_RATE): number {
  const a = Number.isFinite(from) ? from : to
  const b = Number.isFinite(to) ? to : a
  const next = a + (b - a) * followAlpha(dt, rate)
  return Math.abs(b - next) < 1e-4 ? b : next
}

/** Smooth a 2D focus point toward `to` (component-wise, frame-rate independent). */
export function smoothFocus(from: WorldFocus, to: WorldFocus, dt: number, rate = CAMERA_FOLLOW_RATE): WorldFocus {
  return {
    x: smoothScalar(from?.x ?? 0, to?.x ?? 0, dt, rate),
    z: smoothScalar(from?.z ?? 0, to?.z ?? 0, dt, rate),
  }
}

/** Dimetric camera position for a focus point in tile units. */
export function cameraPositionFor(focus: WorldFocus, distance = CAMERA_DISTANCE): WorldFocus & { y: number } {
  const d = Number.isFinite(distance) && distance > 0 ? distance : CAMERA_DISTANCE
  const fx = Number.isFinite(focus?.x) ? focus.x : 0
  const fz = Number.isFinite(focus?.z) ? focus.z : 0
  return {
    x: fx + CAMERA_OFFSET_DIR.x * d,
    y: CAMERA_OFFSET_DIR.y * d,
    z: fz + CAMERA_OFFSET_DIR.z * d,
  }
}

interface FrustumCamera {
  left: number
  right: number
  top: number
  bottom: number
  zoom: number
  updateProjectionMatrix(): void
}

/** Apply a computed frustum and zoom to an orthographic camera. */
export function applyFrustum(camera: FrustumCamera, frustum: ResponsiveFrustum, zoom = 1): void {
  camera.left = frustum.left
  camera.right = frustum.right
  camera.top = frustum.top
  camera.bottom = frustum.bottom
  camera.zoom = clampCameraZoom(zoom)
  camera.updateProjectionMatrix()
}
