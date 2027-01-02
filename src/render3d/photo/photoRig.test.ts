import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  PhotoRig,
  PHOTO_RIG_CAMERA_DISTANCE,
  PHOTO_RIG_PAN_LIMIT,
  PHOTO_RIG_PAN_STEP,
  PHOTO_RIG_ZOOM_MAX,
  PHOTO_RIG_ZOOM_MIN,
  clampPan,
  clampZoom,
  frameComposition,
  panIntentToWorld,
  zoomStep,
} from './index'

describe('photo rig pure helpers', () => {
  it('clamps zoom and steps discretely within bounds', () => {
    expect(clampZoom(1)).toBe(1)
    expect(clampZoom(0.1)).toBe(PHOTO_RIG_ZOOM_MIN)
    expect(clampZoom(10)).toBe(PHOTO_RIG_ZOOM_MAX)
    expect(clampZoom(Number.NaN)).toBe(1)
    expect(zoomStep(1, 1)).toBe(1.15)
    expect(zoomStep(1, -1)).toBe(0.85)
    expect(zoomStep(PHOTO_RIG_ZOOM_MAX, 1)).toBe(PHOTO_RIG_ZOOM_MAX)
    expect(zoomStep(PHOTO_RIG_ZOOM_MIN, -1)).toBe(PHOTO_RIG_ZOOM_MIN)
  })

  it('bounds pan to a disc and tolerates non-finite offsets', () => {
    expect(clampPan({ dx: 2, dz: 2 })).toEqual({ dx: 2, dz: 2 })
    const clamped = clampPan({ dx: 100, dz: 0 })
    expect(Math.hypot(clamped.dx, clamped.dz)).toBeCloseTo(PHOTO_RIG_PAN_LIMIT, 6)
    expect(clampPan({ dx: Number.NaN, dz: Number.POSITIVE_INFINITY })).toEqual({ dx: 0, dz: 0 })
  })

  it('converts screen pan intents using the dimetric ground basis', () => {
    const right = panIntentToWorld(1, 0)
    const up = panIntentToWorld(0, -1)
    expect(Math.hypot(right.dx, right.dz)).toBeCloseTo(PHOTO_RIG_PAN_STEP, 6)
    expect(Math.hypot(up.dx, up.dz)).toBeCloseTo(PHOTO_RIG_PAN_STEP, 6)
    expect(right.dx).toBeCloseTo(PHOTO_RIG_PAN_STEP / Math.SQRT2, 6)
    expect(right.dz).toBeCloseTo(-PHOTO_RIG_PAN_STEP / Math.SQRT2, 6)
    // Screen up moves toward -X and -Z on the ground (camera looks NE->SW).
    expect(up.dx).toBeLessThan(0)
    expect(up.dz).toBeLessThan(0)
    expect(panIntentToWorld(Number.NaN, Number.NaN)).toEqual({ dx: 0, dz: 0 })
  })

  it('builds rule-of-thirds and center guides', () => {
    const c = frameComposition(1600, 900)
    expect(c.aspect).toBeCloseTo(16 / 9, 6)
    expect(c.center).toEqual({ x: 0.5, y: 0.5 })
    expect(c.thirds.x).toEqual([1 / 3, 2 / 3])
    expect(c.thirds.y).toEqual([1 / 3, 2 / 3])
    expect(c.lines.map(l => l.id)).toEqual(['v1', 'v2', 'h1', 'h2', 'center-v', 'center-h'])
    expect(c.points.map(p => p.id)).toEqual(['tl', 'tr', 'bl', 'br', 'center'])
  })
})

describe('PhotoRig', () => {
  it('enters, steps zoom/pan, eases rendered state and applies to a camera', () => {
    const rig = new PhotoRig()
    const camera = new THREE.OrthographicCamera(-10, 10, 10.75, -10.75, 0.1, 400)
    rig.enter({ x: 12, z: -4 })
    expect(rig.active).toBe(true)
    expect(rig.zoom).toBe(1)
    expect(rig.pan).toEqual({ dx: 0, dz: 0 })

    expect(rig.stepZoom(1)).toBe(1.15)
    const pan = rig.panBy(1, 0)
    expect(Math.hypot(pan.dx, pan.dz)).toBeCloseTo(PHOTO_RIG_PAN_STEP, 6)

    for (let i = 0; i < 60; i++) rig.tick(1 / 60)
    const effective = rig.applyToCamera(camera)
    expect(camera.zoom).toBeCloseTo(1.15, 3)
    expect(effective.x).toBeCloseTo(12 + pan.dx, 3)
    expect(effective.z).toBeCloseTo(-4 + pan.dz, 3)
    expect(rig.getEffectiveFocus({ x: 12, z: -4 })).toEqual(effective)
    expect(rig.frameComposition(1280, 720).aspect).toBeCloseTo(16 / 9, 6)
  })

  it('resets framing and restores camera zoom on exit', () => {
    const rig = new PhotoRig()
    const camera = new THREE.OrthographicCamera(-10, 10, 10.75, -10.75, 0.1, 400)
    rig.enter({ x: 3, z: 5 })
    rig.setZoom(2)
    rig.setPan({ dx: 4, dz: -2 })
    rig.tick(1)
    rig.applyTo(camera, { x: 3, z: 5 })
    expect(camera.zoom).toBe(2)

    rig.reset()
    expect(rig.zoom).toBe(1)
    expect(rig.pan).toEqual({ dx: 0, dz: 0 })
    rig.tick(1)
    rig.applyTo(camera, { x: 3, z: 5 })
    expect(camera.zoom).toBe(1)
    expect(rig.getEffectiveFocus({ x: 3, z: 5 })).toEqual({ x: 3, z: 5 })

    rig.setZoom(1.8)
    rig.exit()
    expect(rig.active).toBe(false)
    expect(rig.zoom).toBe(1)
    expect(rig.getEffectiveFocus({ x: 9, z: 9 })).toEqual({ x: 9, z: 9 })
  })

  it('falls back to canonical camera distance when applied without a positioned camera', () => {
    const rig = new PhotoRig()
    const camera = new THREE.OrthographicCamera(-10, 10, 10.75, -10.75, 0.1, 400)
    rig.enter({ x: 0, z: 0 })
    rig.tick(1)
    rig.applyTo(camera)
    expect(camera.position.y).toBeCloseTo(PHOTO_RIG_CAMERA_DISTANCE * 0.5, 6)
  })
})
