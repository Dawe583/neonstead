import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { CAMERA_OFFSET_DIR } from '../../render3d/coords'
import { layoutWorldLabels, markerWorldPosition, projectPxMarker, projectToScreen } from './projection'
import type { WorldMarker } from '../../render3d/contracts'

function makeCamera(zoom = 1): THREE.OrthographicCamera {
  const camera = new THREE.OrthographicCamera(-19.1, 19.1, 10.75, -10.75, 0.1, 400)
  camera.zoom = zoom
  camera.position.set(
    CAMERA_OFFSET_DIR.x * 90,
    CAMERA_OFFSET_DIR.y * 90,
    CAMERA_OFFSET_DIR.z * 90,
  )
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld(true)
  camera.updateProjectionMatrix()
  return camera
}

const VIEW = { width: 1280, height: 720 }

describe('projectToScreen', () => {
  it('projects the camera focus to the viewport center', () => {
    const center = projectToScreen({ x: 0, y: 0, z: 0 }, makeCamera(), VIEW)
    expect(center.visible).toBe(true)
    expect(center.x).toBeCloseTo(640, 3)
    expect(center.y).toBeCloseTo(360, 3)
    expect(center.zoom).toBe(1)
    expect(center.depth).toBeGreaterThan(-1)
    expect(center.depth).toBeLessThan(1)
  })

  it('reprojects when the camera zoom changes', () => {
    const camera = makeCamera(2)
    const point = projectToScreen({ x: 2, y: 0, z: 0 }, camera, VIEW)
    const zoomed = projectToScreen({ x: 2, y: 0, z: 0 }, makeCamera(1), VIEW)
    expect(point.zoom).toBe(2)
    expect(Math.abs(point.x - 640)).toBeCloseTo(Math.abs(zoomed.x - 640) * 2, 3)
  })

  it('marks off-screen and behind-camera points invisible', () => {
    const camera = makeCamera()
    expect(projectToScreen({ x: 200, y: 0, z: 0 }, camera, VIEW).visible).toBe(false)
    expect(projectToScreen({ x: 0, y: 500, z: 0 }, camera, VIEW).visible).toBe(false)
    expect(projectToScreen({ x: Number.NaN, y: 0, z: 0 }, camera, VIEW).visible).toBe(false)
    expect(projectToScreen({ x: 0, y: 0, z: 0 }, camera, { width: 0, height: -1 }).x).toBe(640)
  })

  it('converts simulation-pixel marker anchors to tile units before projecting', () => {
    const marker: WorldMarker = {
      id: 'm1',
      px: 8,
      py: 8,
      heightU: 2,
      kind: 'name',
      text: 'Kael Vance',
    }
    expect(markerWorldPosition(marker)).toEqual({ x: 0.5, y: 2, z: 0.5 })
    const screen = projectPxMarker(marker, makeCamera(), VIEW)
    expect(screen.visible).toBe(true)
    expect(screen.x).toBeCloseTo(640, 3) // x == z cancels on the 45° diamond
    expect(screen.y).toBeLessThan(360) // elevated anchor is higher on screen
    expect(layoutWorldLabels([marker], makeCamera(), VIEW)).toHaveLength(1)
    expect(layoutWorldLabels([marker], null, VIEW)).toEqual([])
  })
})
