/**
 * Photo-mode camera rig for the 2.5D Three.js client.
 *
 * The rig deliberately does NOT replace World3D's player-follow focus. It owns
 * two bounded quantities relative to that base focus:
 *   - `zoom`: orthographic camera multiplier (1 = default framing),
 *   - `pan`:  camera-relative XZ offset in tile units (1 tile = 16 sim px).
 *
 * World3D keeps calling `engine.setFocus(baseX, baseZ)` every sync. The frame
 * handler then calls `rig.applyTo(camera, engine.getFocus())` so the photo
 * offset is layered on top of the live follow focus. `getEffectiveFocus` is
 * exported for layers (e.g. effects) that need the final focus point.
 *
 * Screen pan intents from `PhotoModeOverlay.onPan(dx, dy)` are unit vectors in
 * screen space (+x right, +y down); `panIntentToWorld` converts them using the
 * same 2:1 dimetric ground basis as `coords.screenMoveToGround`.
 */
import * as THREE from 'three'
import { CAMERA_OFFSET_DIR, screenMoveToGround } from '../coords'

/** Zoom bounds; PhotoModeOverlay receives these as minZoom / maxZoom. */
export const PHOTO_RIG_ZOOM_MIN = 0.75
export const PHOTO_RIG_ZOOM_MAX = 2.5
export const PHOTO_RIG_ZOOM_STEP = 0.15
/** Default Engine3D camera distance along CAMERA_OFFSET_DIR. */
export const PHOTO_RIG_CAMERA_DISTANCE = 90
/** Matches legacy `systems/photoMode.ts`: 24 px step / 96 px limit at TILE=16. */
export const PHOTO_RIG_PAN_STEP = 1.5
export const PHOTO_RIG_PAN_LIMIT = 6
/** Exponential focus/zoom smoothing rate (matches Engine3D's dt * 9). */
export const PHOTO_RIG_SMOOTHING = 9

export interface WorldFocus {
  x: number
  z: number
}

export interface PanOffset {
  dx: number
  dz: number
}

export interface CompositionLine {
  id: 'v1' | 'v2' | 'h1' | 'h2' | 'center-v' | 'center-h'
  axis: 'vertical' | 'horizontal'
  kind: 'third' | 'center'
  /** Normalized position in [0, 1] along the perpendicular axis. */
  at: number
}

export interface FrameComposition {
  width: number
  height: number
  aspect: number
  /** Center point in normalized [0, 1] coords. */
  center: { x: number; y: number }
  /** Rule-of-thirds coordinates in normalized [0, 1] coords. */
  thirds: { x: readonly [number, number]; y: readonly [number, number] }
  /** Third + center guide lines, aligned with .n3d-m-photo__third--* CSS. */
  lines: readonly CompositionLine[]
  /** Four rule-of-thirds intersections plus center, in normalized [0, 1]. */
  points: ReadonlyArray<{ id: string; x: number; y: number }>
}

const round2 = (value: number): number => Math.round(value * 100) / 100

/** Clamp a zoom multiplier to [min, max]; non-finite input falls back to 1. */
export function clampZoom(
  value: number,
  min = PHOTO_RIG_ZOOM_MIN,
  max = PHOTO_RIG_ZOOM_MAX,
): number {
  const lo = Number.isFinite(min) ? min : PHOTO_RIG_ZOOM_MIN
  const hi = Number.isFinite(max) ? max : PHOTO_RIG_ZOOM_MAX
  const low = Math.min(lo, hi)
  const high = Math.max(lo, hi)
  if (!Number.isFinite(value)) return clampZoom(1, low, high)
  return round2(Math.max(low, Math.min(high, value)))
}

/** One discrete zoom button/key step (`direction` -1 out, +1 in). */
export function zoomStep(
  current: number,
  direction: -1 | 1,
  step = PHOTO_RIG_ZOOM_STEP,
  min = PHOTO_RIG_ZOOM_MIN,
  max = PHOTO_RIG_ZOOM_MAX,
): number {
  const base = Number.isFinite(current) ? current : 1
  const delta = Number.isFinite(step) && step > 0 ? step : PHOTO_RIG_ZOOM_STEP
  return clampZoom(base + direction * delta, min, max)
}

/**
 * Bound a camera-relative pan offset to a disc of `limit` tile units around
 * the focus. Non-finite components are treated as 0.
 */
export function clampPan(pan: PanOffset, limit = PHOTO_RIG_PAN_LIMIT): PanOffset {
  const max = Number.isFinite(limit) && limit > 0 ? limit : PHOTO_RIG_PAN_LIMIT
  const dx = Number.isFinite(pan?.dx) ? pan.dx : 0
  const dz = Number.isFinite(pan?.dz) ? pan.dz : 0
  const len = Math.hypot(dx, dz)
  if (len <= max) return { dx, dz }
  if (len < 1e-9) return { dx: 0, dz: 0 }
  const scale = max / len
  return { dx: dx * scale, dz: dz * scale }
}

/**
 * Convert a screen-space pan intent (+x right, +y down) into a world XZ
 * offset in tile units, matching the 2:1 dimetric camera basis.
 */
export function panIntentToWorld(dx: number, dy: number, step = PHOTO_RIG_PAN_STEP): PanOffset {
  const ix = Number.isFinite(dx) ? dx : 0
  const iy = Number.isFinite(dy) ? -dy : 0 // screen-up is -dy
  const distance = Number.isFinite(step) && step > 0 ? step : PHOTO_RIG_PAN_STEP
  const dir = screenMoveToGround(ix, iy)
  return { dx: dir.x * distance, dz: dir.z * distance }
}

/** Rule-of-thirds and center framing guides in normalized [0, 1] coords. */
export function frameComposition(width: number, height: number): FrameComposition {
  const w = Number.isFinite(width) && width > 0 ? width : 1
  const h = Number.isFinite(height) && height > 0 ? height : 1
  const x: readonly [number, number] = [1 / 3, 2 / 3]
  const y: readonly [number, number] = [1 / 3, 2 / 3]
  const lines: readonly CompositionLine[] = [
    { id: 'v1', axis: 'vertical', kind: 'third', at: x[0] },
    { id: 'v2', axis: 'vertical', kind: 'third', at: x[1] },
    { id: 'h1', axis: 'horizontal', kind: 'third', at: y[0] },
    { id: 'h2', axis: 'horizontal', kind: 'third', at: y[1] },
    { id: 'center-v', axis: 'vertical', kind: 'center', at: 0.5 },
    { id: 'center-h', axis: 'horizontal', kind: 'center', at: 0.5 },
  ]
  const points = [
    { id: 'tl', x: x[0], y: y[0] },
    { id: 'tr', x: x[1], y: y[0] },
    { id: 'bl', x: x[0], y: y[1] },
    { id: 'br', x: x[1], y: y[1] },
    { id: 'center', x: 0.5, y: 0.5 },
  ]
  return { width: w, height: h, aspect: w / h, center: { x: 0.5, y: 0.5 }, thirds: { x, y }, lines, points }
}

interface CameraBasis {
  dir: { x: number; y: number; z: number }
  distance: number
}

/**
 * Stateful photo framing rig. Authoritative `zoom` and `pan` update
 * immediately (so React controlled props stay exact); `tick(dt)` eases the
 * rendered values that `applyTo` writes to the Three.js camera.
 */
export class PhotoRig {
  active = false
  zoom = 1
  pan: PanOffset = { dx: 0, dz: 0 }
  /** Focus captured at `enter`; used only when `getEffectiveFocus()` has no arg. */
  focus: WorldFocus = { x: 0, z: 0 }

  private renderedZoom = 1
  private renderedPan: PanOffset = { dx: 0, dz: 0 }
  private basis: CameraBasis | null = null

  /** Enter photo mode at `focus` (tile units), resetting framing. */
  enter(focus: WorldFocus): void {
    this.active = true
    this.focus = {
      x: Number.isFinite(focus.x) ? focus.x : 0,
      z: Number.isFinite(focus.z) ? focus.z : 0,
    }
    this.zoom = 1
    this.pan = { dx: 0, dz: 0 }
    this.renderedZoom = 1
    this.renderedPan = { dx: 0, dz: 0 }
    this.basis = null
  }

  /** Leave photo mode and restore default framing. */
  exit(): void {
    this.active = false
    this.zoom = 1
    this.pan = { dx: 0, dz: 0 }
    this.renderedZoom = 1
    this.renderedPan = { dx: 0, dz: 0 }
    this.basis = null
  }

  /** Set absolute zoom (clamped to rig bounds). */
  setZoom(value: number): number {
    this.zoom = clampZoom(value)
    return this.zoom
  }

  /** Step zoom by `direction` (-1 out, +1 in); returns the new zoom. */
  stepZoom(direction: -1 | 1): number {
    return this.setZoom(zoomStep(this.zoom, direction))
  }

  /**
   * Apply a screen-space pan intent (+x right, +y down) from PhotoModeOverlay.
   * Returns the clamped world offset.
   */
  panBy(dx: number, dy: number): PanOffset {
    const step = panIntentToWorld(dx, dy)
    return this.setPan({
      dx: this.pan.dx + step.dx,
      dz: this.pan.dz + step.dz,
    })
  }

  /** Set a world XZ pan offset directly (tile units), bounded around focus. */
  setPan(offset: PanOffset): PanOffset {
    this.pan = clampPan(offset)
    return { ...this.pan }
  }

  /** Reset zoom and pan while staying in photo mode. */
  reset(): void {
    this.zoom = 1
    this.pan = { dx: 0, dz: 0 }
    this.basis = null
  }

  /** Ease rendered zoom/pan toward authoritative state. */
  tick(dt: number): void {
    if (!this.active) {
      this.renderedZoom = 1
      this.renderedPan = { dx: 0, dz: 0 }
      return
    }
    const alpha = Number.isFinite(dt) ? Math.max(0, Math.min(1, dt * PHOTO_RIG_SMOOTHING)) : 1
    const approach = (from: number, to: number): number =>
      Math.abs(to - from) < 1e-4 ? to : from + (to - from) * alpha
    // Keep smoothing unrounded so small deltas can converge; only authoritative
    // zoom and the final camera assignment snap to 2 decimals.
    this.renderedZoom = Math.max(
      PHOTO_RIG_ZOOM_MIN,
      Math.min(PHOTO_RIG_ZOOM_MAX, approach(this.renderedZoom, this.zoom)),
    )
    this.renderedPan = {
      dx: approach(this.renderedPan.dx, this.pan.dx),
      dz: approach(this.renderedPan.dz, this.pan.dz),
    }
  }

  /**
   * Effective camera focus = live base focus + smooth photo pan offset.
   * Pass World3D/Engine3D's base focus to keep following the player; omit it
   * to use the anchor captured by `enter(focus)`.
   */
  getEffectiveFocus(baseFocus: WorldFocus = this.focus): WorldFocus {
    const bx = Number.isFinite(baseFocus.x) ? baseFocus.x : 0
    const bz = Number.isFinite(baseFocus.z) ? baseFocus.z : 0
    if (!this.active) return { x: bx, z: bz }
    return {
      x: bx + clampPan(this.renderedPan).dx,
      z: bz + clampPan(this.renderedPan).dz,
    }
  }

  /**
   * Apply zoom and pan offset to an orthographic camera. Call AFTER Engine3D
   * has positioned the camera for its base focus in the frame loop.
   */
  applyTo(camera: THREE.OrthographicCamera, baseFocus?: WorldFocus): WorldFocus {
    const effective = this.getEffectiveFocus(baseFocus)
    if (!this.active) {
      if (Math.abs(camera.zoom - 1) > 1e-6) {
        camera.zoom = 1
        camera.updateProjectionMatrix()
      }
      return effective
    }

    camera.zoom = clampZoom(this.renderedZoom)
    camera.updateProjectionMatrix()

    const origin = baseFocus ?? this.focus
    if (!this.basis) {
      const vx = camera.position.x - origin.x
      const vy = camera.position.y
      const vz = camera.position.z - origin.z
      const len = Math.hypot(vx, vy, vz)
      this.basis =
        len > 1e-6 && Number.isFinite(len)
          ? { dir: { x: vx / len, y: vy / len, z: vz / len }, distance: len }
          : { dir: { ...CAMERA_OFFSET_DIR }, distance: PHOTO_RIG_CAMERA_DISTANCE }
    }

    const { dir, distance } = this.basis
    camera.position.set(
      effective.x + dir.x * distance,
      dir.y * distance,
      effective.z + dir.z * distance,
    )
    camera.lookAt(effective.x, 0, effective.z)
    return effective
  }

  /** Alias matching the lane contract name; delegates to `applyTo`. */
  applyToCamera(camera: THREE.OrthographicCamera, baseFocus?: WorldFocus): WorldFocus {
    return this.applyTo(camera, baseFocus)
  }

  /** Rule-of-thirds and center guides in normalized [0, 1] coords. */
  frameComposition(width: number, height: number): FrameComposition {
    return frameComposition(width, height)
  }
}
