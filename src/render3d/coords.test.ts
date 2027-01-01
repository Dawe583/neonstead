import { describe, expect, it } from 'vitest'
import {
  CAMERA_OFFSET_DIR,
  pxToU,
  projectDimetric,
  screenMoveToGround,
  unprojectDimetric,
} from './coords'

describe('dimetric projection', () => {
  it('projects east and south to the exact 2:1 basis', () => {
    // One tile east (x=1,z=0) -> (+1, +0.5)
    expect(projectDimetric(1, 0)).toEqual({ sx: 1, sy: 0.5 })
    // One tile south (x=0,z=1) -> (-1, +0.5)
    expect(projectDimetric(0, 1)).toEqual({ sx: -1, sy: 0.5 })
  })

  it('round-trips through inverse projection', () => {
    for (const [x, z] of [[0, 0], [12.5, 34.25], [-7, 91]] as const) {
      const p = projectDimetric(x, z)
      const back = unprojectDimetric(p.sx, p.sy)
      expect(back.x).toBeCloseTo(x, 10)
      expect(back.z).toBeCloseTo(z, 10)
    }
  })

  it('converts simulation pixels to tile units', () => {
    expect(pxToU(16)).toBe(1)
    expect(pxToU(8)).toBe(0.5)
  })

  it('maps screen-up to north-west ground travel and screen-right to north-east', () => {
    const up = screenMoveToGround(0, 1)
    expect(up.x).toBeCloseTo(-1 / Math.SQRT2)
    expect(up.z).toBeCloseTo(-1 / Math.SQRT2)
    const right = screenMoveToGround(1, 0)
    expect(right.x).toBeCloseTo(1 / Math.SQRT2)
    expect(right.z).toBeCloseTo(-1 / Math.SQRT2)
  })

  it('has a unit camera offset direction', () => {
    const len = Math.hypot(CAMERA_OFFSET_DIR.x, CAMERA_OFFSET_DIR.y, CAMERA_OFFSET_DIR.z)
    expect(len).toBeCloseTo(1, 10)
    // 30° elevation -> vertical component 0.5.
    expect(CAMERA_OFFSET_DIR.y).toBeCloseTo(0.5, 10)
  })
})
