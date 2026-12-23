import { describe, expect, it } from 'vitest'
import { createJumpState, jumpHeightRatio, jumpShadow, requestJump, resetJumpState, stepJump } from './jump'

describe('2.5D jump physics', () => {
  it('lifts the actor off the ground and lands cleanly with dust impact', () => {
    const state = createJumpState()
    requestJump(state)
    const start = stepJump(state, 1 / 60)
    expect(start.jumped).toBe(true)
    expect(state.grounded).toBe(false)
    expect(state.z).toBeGreaterThan(0)

    let peak = state.z
    let landed = false
    let impactSpeed = 0
    for (let i = 0; i < 120; i++) {
      const result = stepJump(state, 1 / 60)
      peak = Math.max(peak, state.z)
      if (result.landed) {
        landed = true
        impactSpeed = result.impactSpeed
        break
      }
    }
    expect(peak).toBeGreaterThan(25)
    expect(peak).toBeLessThan(40)
    expect(landed).toBe(true)
    expect(impactSpeed).toBeGreaterThan(150)
    expect(state.grounded).toBe(true)
    expect(state.z).toBe(0)
  })

  it('buffers a jump pressed just before landing', () => {
    const state = createJumpState()
    state.grounded = false
    state.coyote = 0
    state.z = 1
    state.vz = -180
    requestJump(state)
    const landing = stepJump(state, 1 / 60)
    expect(landing.landed).toBe(true)
    const buffered = stepJump(state, 1 / 60)
    expect(buffered.jumped).toBe(true)
    expect(state.grounded).toBe(false)
  })

  it('shrinks and softens ground shadow with height', () => {
    const ground = jumpShadow(0)
    const airborne = jumpShadow(30)
    expect(airborne.scaleX).toBeLessThan(ground.scaleX)
    expect(airborne.alpha).toBeLessThan(ground.alpha)
    expect(jumpHeightRatio(0)).toBe(0)
    expect(jumpHeightRatio(50)).toBe(1)
  })

  it('skips squash and stretch when reduced motion is enabled', () => {
    const state = createJumpState()
    requestJump(state)
    stepJump(state, 1 / 60, true)
    expect(state.squashX).toBe(1)
    expect(state.squashY).toBe(1)
    resetJumpState(state)
    expect(state.grounded).toBe(true)
    expect(state.z).toBe(0)
  })
})
