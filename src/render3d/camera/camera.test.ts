import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { CameraRig } from './CameraRig'
import {
  CAMERA_BASE_FRUSTUM_HEIGHT,
  CAMERA_DISTANCE,
  CAMERA_MAX_FRUSTUM_HEIGHT,
  applyFrustum,
  cameraPositionFor,
  clampCameraZoom,
  focusLead,
  followAlpha,
  responsiveFrustum,
  smoothFocus,
  smoothScalar,
} from './frustum'

describe('responsiveFrustum', () => {
  it('keeps the 21.5-unit height on 16:9 with exact 2:1 symmetric bounds', () => {
    const f = responsiveFrustum({ width: 1280, height: 720 })
    expect(f.aspect).toBeCloseTo(16 / 9, 6)
    expect(f.frustumHeight).toBe(CAMERA_BASE_FRUSTUM_HEIGHT)
    expect(f.top).toBeCloseTo(10.75, 6)
    expect(f.bottom).toBe(-f.top)
    expect(f.right).toBeCloseTo(10.75 * (16 / 9), 6)
    expect(f.left).toBe(-f.right)
    expect(f.right - f.left).toBeCloseTo((f.top - f.bottom) * (16 / 9), 6)
  })

  it('widens the frustum on tall portrait viewports to keep a playable width', () => {
    const f = responsiveFrustum({ width: 390, height: 844 })
    expect(f.aspect).toBeLessThan(0.5)
    expect(f.frustumHeight).toBeGreaterThan(CAMERA_BASE_FRUSTUM_HEIGHT)
    expect(f.frustumHeight).toBeLessThanOrEqual(CAMERA_MAX_FRUSTUM_HEIGHT)
    expect(f.right - f.left).toBeCloseTo(21.5, 4)
    expect(f.top).toBeCloseTo(f.frustumHeight / 2, 6)
  })

  it('clamps extreme portrait and invalid viewport values', () => {
    expect(responsiveFrustum({ width: 100, height: 2000 }).frustumHeight).toBe(CAMERA_MAX_FRUSTUM_HEIGHT)
    expect(responsiveFrustum({ width: 0, height: -5 })).toEqual(responsiveFrustum({ width: 1280, height: 720 }))
  })

  it('does not shrink height on ultra-wide viewports', () => {
    const f = responsiveFrustum({ width: 3440, height: 1440 })
    expect(f.frustumHeight).toBe(CAMERA_BASE_FRUSTUM_HEIGHT)
    expect(f.right / f.top).toBeCloseTo(3440 / 1440, 6)
  })
})

describe('zoom, lead and smoothing', () => {
  it('clamps zoom to gameplay bounds and falls back to 1 for NaN', () => {
    expect(clampCameraZoom(1)).toBe(1)
    expect(clampCameraZoom(0.1)).toBe(0.7)
    expect(clampCameraZoom(99)).toBe(2.4)
    expect(clampCameraZoom(Number.NaN)).toBe(1)
    expect(clampCameraZoom(1.234)).toBe(1.23)
  })

  it('produces a bounded lead vector ahead of velocity', () => {
    expect(focusLead({ x: 0, z: 0 })).toEqual({ x: 0, z: 0 })
    expect(focusLead({ x: 10, z: 0 })).toEqual({ x: 3.2, z: 0 })
    const lead = focusLead({ x: 3, z: 4 })
    expect(Math.hypot(lead.x, lead.z)).toBeLessThanOrEqual(3.2 + 1e-6)
    expect(lead.x).toBeGreaterThan(0)
    expect(lead.z).toBeGreaterThan(0)
    expect(focusLead({ x: Number.NaN, z: 2 })).toEqual({ x: 0, z: 0.64 })
  })

  it('smooths independently of frame rate and snaps near the target', () => {
    const oneBig = smoothScalar(0, 10, 0.5, 9)
    const manySmall = (() => {
      let v = 0
      for (let i = 0; i < 50; i++) v = smoothScalar(v, 10, 0.01, 9)
      return v
    })()
    expect(oneBig).toBeCloseTo(manySmall, 1)
    expect(followAlpha(0, 9)).toBe(0)
    expect(smoothScalar(9.99995, 10, 0.016, 9)).toBe(10)
    const pt = smoothFocus({ x: 0, z: 0 }, { x: 10, z: -5 }, 1, 9)
    expect(pt.x).toBeGreaterThan(9)
    expect(pt.z).toBeLessThan(-4)
  })

  it('computes the canonical dimetric camera position', () => {
    const pos = cameraPositionFor({ x: 5, z: -3 }, CAMERA_DISTANCE)
    expect(pos.y).toBeCloseTo(CAMERA_DISTANCE * 0.5, 6)
    expect(pos.x - 5).toBeCloseTo(pos.z + 3, 6)
    expect(Math.hypot(pos.x - 5, pos.y, pos.z + 3)).toBeCloseTo(CAMERA_DISTANCE, 6)
  })
})

describe('CameraRig', () => {
  it('resizes the frustum and writes it to a Three.js orthographic camera', () => {
    const rig = new CameraRig({ viewport: { width: 1280, height: 720 } })
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400)
    rig.applyToCamera(camera)
    expect(camera.top).toBeCloseTo(10.75, 6)
    expect(camera.zoom).toBe(1)
    expect(camera.position.y).toBeCloseTo(CAMERA_DISTANCE * 0.5, 6)

    rig.setViewport(390, 844)
    rig.applyToCamera(camera)
    expect(camera.top).toBeCloseTo(rig.getState().frustum.frustumHeight / 2, 6)
    expect(camera.right - camera.left).toBeCloseTo(21.5, 4)
  })

  it('eases focus and zoom, applies velocity lead, and supports immediate snaps', () => {
    const rig = new CameraRig()
    rig.setFocus(20, -10)
    rig.setLead({ x: 4, z: 0 })
    expect(rig.getState().lead.x).toBeCloseTo(1.28, 6)

    for (let i = 0; i < 60; i++) rig.update(1 / 60)
    const focus = rig.getFocus()
    expect(focus.x).toBeCloseTo(21.28, 2)
    expect(focus.z).toBeCloseTo(-10, 2)

    rig.setZoom(1.5)
    expect(rig.getState().targetZoom).toBe(1.5)
    for (let i = 0; i < 60; i++) rig.update(1 / 60)
    expect(rig.getState().zoom).toBeCloseTo(1.5, 2)

    rig.setFocus(3, 7, true)
    expect(rig.getFocus()).toEqual({ x: 4.28, z: 7 })
    rig.reset()
    expect(rig.getState()).toMatchObject({ focus: { x: 0, z: 0 }, zoom: 1, targetZoom: 1, lead: { x: 0, z: 0 } })
  })

  it('applyFrustum updates the projection matrix with clamped zoom', () => {
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400)
    applyFrustum(camera, responsiveFrustum({ width: 800, height: 600 }), 99)
    expect(camera.zoom).toBe(2.4)
    expect(camera.projectionMatrix.elements[0]).toBeGreaterThan(0)
  })
})
