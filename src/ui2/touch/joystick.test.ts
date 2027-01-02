import { describe, expect, it } from 'vitest'
import {
  TOUCH_DEFAULTS,
  claimActivePointer,
  clampToCircle,
  clearActivePointer,
  createActivePointer,
  isActivePointer,
  joystickVector,
  releaseActivePointer,
  zeroVector,
} from './joystick'

describe('joystick geometry', () => {
  it('clamps offsets to a disc and tolerates invalid inputs', () => {
    expect(clampToCircle(3, 4, 44)).toEqual({ x: 3, y: 4 })
    const clamped = clampToCircle(100, 0, 44)
    expect(clamped.x).toBeCloseTo(44, 6)
    expect(clamped.y).toBeCloseTo(0, 6)
    expect(clampToCircle(1, 1, 0)).toEqual({ x: 0, y: 0 })
    expect(clampToCircle(Number.NaN, 1, 44)).toEqual({ x: 0, y: 0 })
  })

  it('applies a deadzone and linear analog ramp, inverting DOM y', () => {
    const origin = { x: 100, y: 100 }
    expect(joystickVector(origin, { x: 105, y: 105 })).toEqual({ x: 0, y: 0 })
    const right = joystickVector(origin, { x: 144, y: 100 })
    expect(right.x).toBeCloseTo(1, 6)
    expect(right.y).toBeCloseTo(0, 6)
    const up = joystickVector(origin, { x: 100, y: 56 })
    expect(up.x).toBeCloseTo(0, 6)
    expect(up.y).toBeCloseTo(1, 6) // DOM up (smaller y) -> +screen y
    const half = joystickVector(origin, { x: 100 + 9 + 17.5, y: 100 })
    expect(half.x).toBeCloseTo(0.5, 4)
    // Beyond maxRadius stays normalized to 1.
    const far = joystickVector(origin, { x: 300, y: 100 })
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(1, 6)
  })

  it('returns zero for non-finite input or degenerate radii', () => {
    expect(joystickVector({ x: Number.NaN, y: 0 }, { x: 1, y: 1 })).toEqual({ x: 0, y: 0 })
    expect(joystickVector({ x: 0, y: 0 }, { x: 1, y: 1 }, 10, 10)).toEqual({ x: 0, y: 0 })
    expect(TOUCH_DEFAULTS.minTargetPx).toBeGreaterThanOrEqual(44)
    expect(zeroVector()).toEqual({ x: 0, y: 0 })
  })
})

describe('multi-touch pointer ownership', () => {
  it('lets the first pointer own the pad and ignores competing touches', () => {
    const state = createActivePointer()
    expect(claimActivePointer(state, 1)).toBe(true)
    expect(isActivePointer(state, 1)).toBe(true)
    expect(claimActivePointer(state, 2)).toBe(false)
    expect(state.pointerId).toBe(1)
    expect(releaseActivePointer(state, 2)).toBe(false)
    expect(releaseActivePointer(state, 1)).toBe(true)
    expect(state.pointerId).toBeNull()
    expect(claimActivePointer(state, Number.NaN)).toBe(false)
    expect(claimActivePointer(state, 3)).toBe(true)
    clearActivePointer(state)
    expect(isActivePointer(state, 3)).toBe(false)
  })
})
