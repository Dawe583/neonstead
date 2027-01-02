/**
 * Pure world-to-screen projection for DOM/SVG labels over the Three.js canvas.
 *
 * Uses the camera's view + projection matrices directly (no WebGL readback),
 * matching exactly what the renderer draws. `WorldMarker` anchors live in
 * simulation pixels (TILE = 16); `projectPxMarker` converts to tile units via
 * the canonical `pxToU` helper before projecting.
 */
import * as THREE from 'three'
import { pxToU } from '../../render3d/coords'
import type { WorldMarker } from '../../render3d/contracts'

export interface CameraLike {
  matrixWorldInverse: THREE.Matrix4
  projectionMatrix: THREE.Matrix4
  zoom?: number
}

export interface ViewportSize {
  width: number
  height: number
}

export interface WorldPosition {
  x: number
  y?: number
  z: number
}

export interface ScreenPoint {
  /** CSS px from the viewport's left edge. */
  x: number
  /** CSS px from the viewport's top edge. */
  y: number
  /** NDC depth (-1 near .. +1 far). */
  depth: number
  visible: boolean
  /** Camera zoom multiplier, useful to keep DOM labels legible while zoomed. */
  zoom: number
}

export interface ProjectedLabel {
  marker: WorldMarker
  screen: ScreenPoint
}

const scratch = new THREE.Vector3()

function positive(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback
}

/**
 * Project a 3D tile-unit point onto CSS pixel coordinates of `viewport`.
 * `visible` is false when the point falls outside the clip volume or is
 * non-finite; coordinates are still returned (clamped to a sane range) for
 * deterministic rendering.
 */
export function projectToScreen(
  worldPos: WorldPosition,
  camera: CameraLike,
  viewport: ViewportSize,
): ScreenPoint {
  const width = positive(viewport?.width, 1280)
  const height = positive(viewport?.height, 720)
  const zoom = Number.isFinite(camera?.zoom) ? Math.max(0.1, camera.zoom!) : 1
  if (
    !worldPos ||
    !Number.isFinite(worldPos.x) ||
    !Number.isFinite(worldPos.y ?? 0) ||
    !Number.isFinite(worldPos.z)
  ) {
    return { x: width / 2, y: height / 2, depth: 0, visible: false, zoom }
  }

  scratch.set(worldPos.x, worldPos.y ?? 0, worldPos.z)
  scratch.applyMatrix4(camera.matrixWorldInverse)
  scratch.applyMatrix4(camera.projectionMatrix)

  const sx = (scratch.x * 0.5 + 0.5) * width
  const sy = (-scratch.y * 0.5 + 0.5) * height
  const finite = Number.isFinite(sx) && Number.isFinite(sy) && Number.isFinite(scratch.z)
  const visible = finite &&
    scratch.x >= -1 && scratch.x <= 1 &&
    scratch.y >= -1 && scratch.y <= 1 &&
    scratch.z >= -1 && scratch.z <= 1

  // Round to 1e-6 px so matrix round-off (e.g. 640.0000000000002) never leaks
  // into DOM transforms or exact-value assertions, without losing precision.
  const round6 = (v: number) => Math.round(v * 1e6) / 1e6
  return {
    x: finite ? round6(sx) : width / 2,
    y: finite ? round6(sy) : height / 2,
    depth: finite ? round6(scratch.z) : 0,
    visible,
    zoom,
  }
}

/** Convert a simulation-pixel `WorldMarker` anchor to a `WorldPosition` in tile units. */
export function markerWorldPosition(marker: WorldMarker): WorldPosition {
  return {
    x: pxToU(Number.isFinite(marker.px) ? marker.px : 0),
    y: Number.isFinite(marker.heightU) ? marker.heightU : 0,
    z: pxToU(Number.isFinite(marker.py) ? marker.py : 0),
  }
}

/** Project a `WorldMarker` onto the viewport. */
export function projectPxMarker(
  marker: WorldMarker,
  camera: CameraLike,
  viewport: ViewportSize,
): ScreenPoint {
  return projectToScreen(markerWorldPosition(marker), camera, viewport)
}

/** Project a list of markers, preserving input order. */
export function layoutWorldLabels(
  markers: readonly WorldMarker[],
  camera: CameraLike | null | undefined,
  viewport: ViewportSize,
): ProjectedLabel[] {
  if (!camera || !markers?.length) return []
  return markers.map(marker => ({
    marker,
    screen: projectPxMarker(marker, camera, viewport),
  }))
}
