/**
 * Stateful responsive camera rig for Engine3D.
 *
 * The rig owns a smoothed focus (base target + velocity lead), a smoothed zoom,
 * and an aspect-responsive orthographic frustum. It writes directly to a
 * `THREE.OrthographicCamera` via `applyToCamera`; no renderer or DOM is needed
 * for construction or pure stepping, so it is unit-testable in node.
 */
import type * as THREE from 'three'
import {
  CAMERA_DISTANCE,
  CAMERA_FOLLOW_RATE,
  applyFrustum,
  cameraPositionFor,
  clampCameraZoom,
  focusLead,
  responsiveFrustum,
  smoothFocus,
  smoothScalar,
  type ResponsiveFrustum,
  type VelocityXZ,
  type ViewportSize,
  type WorldFocus,
} from './frustum'

export interface CameraRigState {
  focus: WorldFocus
  target: WorldFocus
  lead: WorldFocus
  zoom: number
  targetZoom: number
  frustum: ResponsiveFrustum
}

export interface CameraRigOptions {
  viewport?: ViewportSize
  distance?: number
  followRate?: number
  maxLead?: number
}

export class CameraRig {
  private focus: WorldFocus = { x: 0, z: 0 }
  private target: WorldFocus = { x: 0, z: 0 }
  private lead: WorldFocus = { x: 0, z: 0 }
  private zoom = 1
  private targetZoom = 1
  private frustum: ResponsiveFrustum
  private readonly distance: number
  private readonly followRate: number
  private readonly maxLead: number

  constructor(options: CameraRigOptions = {}) {
    this.frustum = responsiveFrustum(options.viewport ?? { width: 1280, height: 720 })
    this.distance = typeof options.distance === 'number' && Number.isFinite(options.distance) && options.distance > 0
      ? options.distance
      : CAMERA_DISTANCE
    this.followRate = typeof options.followRate === 'number' && Number.isFinite(options.followRate) && options.followRate > 0
      ? options.followRate
      : CAMERA_FOLLOW_RATE
    this.maxLead = typeof options.maxLead === 'number' && Number.isFinite(options.maxLead) && options.maxLead > 0
      ? options.maxLead
      : 3.2
  }

  /** Update the viewport on resize and recompute the frustum immediately. */
  setViewport(width: number, height: number): ResponsiveFrustum {
    this.frustum = responsiveFrustum({ width, height })
    return this.frustum
  }

  /** Request a new base focus (tile units); `immediate` snaps instead of easing. */
  setFocus(x: number, z: number, immediate = false): void {
    this.target = {
      x: Number.isFinite(x) ? x : 0,
      z: Number.isFinite(z) ? z : 0,
    }
    if (immediate) this.focus = this.effectiveTarget()
  }

  /** Request a zoom multiplier; `immediate` snaps instead of easing. */
  setZoom(value: number, immediate = false): number {
    this.targetZoom = clampCameraZoom(value)
    if (immediate) this.zoom = this.targetZoom
    return this.targetZoom
  }

  /** Set lead from velocity in tile units/second (e.g. player movement). */
  setLead(velocity: VelocityXZ): WorldFocus {
    this.lead = focusLead(velocity, this.maxLead)
    return this.lead
  }

  /** Step smoothing for `dt` seconds; returns the resulting public state. */
  update(dt: number): CameraRigState {
    const goal = this.effectiveTarget()
    this.focus = smoothFocus(this.focus, goal, dt, this.followRate)
    this.zoom = smoothScalar(this.zoom, this.targetZoom, dt, this.followRate)
    return this.getState()
  }

  /** Current smoothed focus (target + lead) in tile units. */
  getFocus(): WorldFocus {
    return { x: this.focus.x, z: this.focus.z }
  }

  getState(): CameraRigState {
    return {
      focus: this.getFocus(),
      target: { ...this.target },
      lead: { ...this.lead },
      zoom: this.zoom,
      targetZoom: this.targetZoom,
      frustum: this.frustum,
    }
  }

  /** Reset zoom, lead and focus to (0, 0) at 1x. */
  reset(): void {
    this.focus = { x: 0, z: 0 }
    this.target = { x: 0, z: 0 }
    this.lead = { x: 0, z: 0 }
    this.zoom = 1
    this.targetZoom = 1
  }

  /** Write frustum, zoom and camera transform to an orthographic camera. */
  applyToCamera(camera: THREE.OrthographicCamera): WorldFocus {
    applyFrustum(camera, this.frustum, this.zoom)
    const position = cameraPositionFor(this.focus, this.distance)
    camera.position.set(position.x, position.y, position.z)
    camera.lookAt(this.focus.x, 0, this.focus.z)
    return this.getFocus()
  }

  private effectiveTarget(): WorldFocus {
    return {
      x: this.target.x + this.lead.x,
      z: this.target.z + this.lead.z,
    }
  }
}
