import { describe, expect, it } from 'vitest'
import { COYOTE_SECONDS, jumpHeightRatio, JUMP_BUFFER_SECONDS } from '../../systems/jump'
import { JUMP_APEX_PX, jumpAirRatio } from '../../render3d/actors/animMath'
import { createLocomotion, REDUCED_MOTION_JUMP_SCALE } from './index'

describe('createLocomotion', () => {
  it('stays grounded and idle without a jump request, reusing the result object', () => {
    const loco = createLocomotion()
    let first: ReturnType<typeof loco.step> | null = null
    for (let i = 0; i < 120; i++) {
      const out = loco.step(1 / 60, false, false)
      expect(out.airZ).toBe(0)
      expect(out.squashX).toBe(1)
      expect(out.squashY).toBe(1)
      expect(out.jumped).toBe(false)
      expect(out.landed).toBe(false)
      expect(out.grounded).toBe(true)
      if (first === null) first = out
      else expect(out).toBe(first)
    }
  })

  it('runs request -> ascent -> apex -> descent -> land in simulation pixels', () => {
    const loco = createLocomotion()
    loco.request()
    const start = loco.step(1 / 60, false, false)
    expect(start.jumped).toBe(true)
    expect(start.landed).toBe(false)
    expect(start.grounded).toBe(false)
    expect(start.airZ).toBeGreaterThan(0)
    expect(start.squashX).toBeLessThan(1)
    expect(start.squashY).toBeGreaterThan(1)

    let peak = start.airZ
    let peakRatio = 0
    let ascentFrames = 0
    let descentFrames = 0
    let rising = true
    let landedFrame = -1
    let landingSquashX = 1
    let landingSquashY = 1

    for (let i = 1; i < 120; i++) {
      const out = loco.step(1 / 60, false, false)
      if (out.airZ > peak) {
        peak = out.airZ
        peakRatio = jumpAirRatio(out.airZ)
        if (rising) ascentFrames++
      } else {
        rising = false
        if (!out.landed) descentFrames++
      }
      if (out.landed) {
        landedFrame = i
        landingSquashX = out.squashX
        landingSquashY = out.squashY
        expect(out.airZ).toBe(0)
        expect(out.grounded).toBe(true)
        break
      }
    }

    // Euler integration at 60 Hz peaks slightly below the analytic apex (31.84 px).
    expect(peak).toBeGreaterThan(28)
    expect(peak).toBeLessThanOrEqual(JUMP_APEX_PX)
    expect(peakRatio).toBeGreaterThan(0.93)
    expect(jumpHeightRatio(peak)).toBeGreaterThan(0.93)
    expect(ascentFrames).toBeGreaterThan(10)
    expect(descentFrames).toBeGreaterThan(10)
    expect(landedFrame).toBeGreaterThan(25)
    expect(landedFrame).toBeLessThan(45)
    expect(landingSquashX).toBeGreaterThan(1.05)
    expect(landingSquashY).toBeLessThan(0.95)
  })

  it('accepts wantsJump from step() as an implicit request', () => {
    const loco = createLocomotion()
    const out = loco.step(1 / 60, true, false)
    expect(out.jumped).toBe(true)
    expect(out.airZ).toBeGreaterThan(0)
  })

  it('honours the coyote window after leaving a ledge, then stops granting jumps', () => {
    const within = createLocomotion()
    within.step(1 / 60, false, false)
    within.state.grounded = false
    within.state.z = 8
    within.state.vz = 0
    within.request()
    const coyoteJump = within.step(1 / 60, false, false)
    expect(coyoteJump.jumped).toBe(true)
    expect(coyoteJump.airZ).toBeGreaterThan(8)
    expect(within.state.coyote).toBe(0)

    const expired = createLocomotion()
    expired.step(1 / 60, false, false)
    expired.state.grounded = false
    expired.state.z = 8
    expired.state.vz = 0
    for (let i = 0; i < 7; i++) {
      const idle = expired.step(1 / 60, false, false)
      expect(idle.jumped).toBe(false)
    }
    expect(expired.state.coyote).toBe(0)
    expect(expired.state.grounded).toBe(false)
    expect(expired.state.z).toBeGreaterThan(0)
    expired.request()
    const late = expired.step(1 / 60, false, false)
    expect(late.jumped).toBe(false)
    expect(late.landed).toBe(true)
    expect(COYOTE_SECONDS).toBeLessThan(7 / 60)
  })

  it('buffers a jump requested shortly before landing', () => {
    const loco = createLocomotion()
    loco.request()
    let buffered = false
    let landed = false
    let requested = false
    for (let i = 0; i < 120; i++) {
      if (!requested && loco.state.vz < -100 && loco.state.z < 6) {
        loco.request()
        requested = true
        expect(loco.state.buffer).toBeCloseTo(JUMP_BUFFER_SECONDS, 6)
      }
      const out = loco.step(1 / 60, false, false)
      if (out.landed) landed = true
      else if (landed && out.jumped) {
        buffered = true
        break
      }
    }
    expect(requested).toBe(true)
    expect(landed).toBe(true)
    expect(buffered).toBe(true)
  })

  it('recovers squash and stretch back to neutral after takeoff and landing', () => {
    const loco = createLocomotion()
    loco.request()
    const takeoff = loco.step(1 / 60, false, false)
    expect(takeoff.squashX).toBeLessThan(1)
    expect(takeoff.squashY).toBeGreaterThan(1)

    let landed = false
    let recovered = false
    for (let i = 0; i < 120; i++) {
      const out = loco.step(1 / 60, false, false)
      if (out.landed) {
        landed = true
        expect(out.squashX).toBeGreaterThan(1)
        expect(out.squashY).toBeLessThan(1)
      } else if (landed && out.squashX === 1 && out.squashY === 1) {
        expect(out.grounded).toBe(true)
        recovered = true
        break
      }
    }
    expect(landed).toBe(true)
    expect(recovered).toBe(true)
  })

  it('dampens jump height and suppresses squash under reduced motion', () => {
    const normal = createLocomotion()
    normal.request()
    let normalPeak = 0
    for (let i = 0; i < 120; i++) {
      const out = normal.step(1 / 60, false, false)
      normalPeak = Math.max(normalPeak, out.airZ)
      if (out.landed) break
    }

    const reduced = createLocomotion()
    reduced.request()
    const start = reduced.step(1 / 60, false, true)
    expect(start.jumped).toBe(true)
    expect(start.squashX).toBe(1)
    expect(start.squashY).toBe(1)

    let reducedPeak = start.airZ
    let landed = false
    for (let i = 0; i < 120; i++) {
      const out = reduced.step(1 / 60, false, true)
      expect(out.squashX).toBe(1)
      expect(out.squashY).toBe(1)
      reducedPeak = Math.max(reducedPeak, out.airZ)
      if (out.landed) {
        landed = true
        break
      }
    }
    expect(landed).toBe(true)
    expect(reducedPeak).toBeCloseTo(normalPeak * REDUCED_MOTION_JUMP_SCALE, 4)
    // Discrete 1/60 sampling peaks slightly below the analytic apex constant,
    // so compare against the sampled normal arc rather than the ideal apex.
    expect(jumpAirRatio(reducedPeak)).toBeCloseTo(jumpAirRatio(normalPeak) * REDUCED_MOTION_JUMP_SCALE, 2)
    expect(reducedPeak).toBeLessThan(normalPeak * 0.5)
  })

  it('resets mid-air state and allows a fresh jump', () => {
    const loco = createLocomotion()
    loco.request()
    loco.step(1 / 60, false, false)
    expect(loco.state.grounded).toBe(false)
    expect(loco.state.z).toBeGreaterThan(0)

    loco.reset()
    expect(loco.state.z).toBe(0)
    expect(loco.state.vz).toBe(0)
    expect(loco.state.grounded).toBe(true)
    expect(loco.state.coyote).toBeCloseTo(COYOTE_SECONDS, 6)
    expect(loco.state.buffer).toBe(0)
    expect(loco.state.squashX).toBe(1)
    expect(loco.state.squashY).toBe(1)

    const idle = loco.step(1 / 60, false, false)
    expect(idle.airZ).toBe(0)
    expect(idle.jumped).toBe(false)
    expect(idle.landed).toBe(false)
    expect(idle.grounded).toBe(true)

    const again = loco.step(1 / 60, true, false)
    expect(again.jumped).toBe(true)
  })

  it('produces finite, in-range outputs over a 10s simulation with mixed dt and motion', () => {
    const loco = createLocomotion()
    for (let i = 0; i < 600; i++) {
      const dt = i % 97 === 0 ? NaN : i % 89 === 0 ? 0 : i % 53 === 0 ? 0.05 : 1 / 60
      const reducedMotion = i % 120 < 60
      const out = loco.step(dt, i % 47 === 0, reducedMotion)
      expect(Number.isFinite(out.airZ)).toBe(true)
      expect(Number.isFinite(out.squashX)).toBe(true)
      expect(Number.isFinite(out.squashY)).toBe(true)
      expect(out.airZ).toBeGreaterThanOrEqual(0)
      expect(out.airZ).toBeLessThanOrEqual(JUMP_APEX_PX + 0.01)
      expect(out.squashX).toBeGreaterThan(0.75)
      expect(out.squashX).toBeLessThan(1.3)
      expect(out.squashY).toBeGreaterThan(0.75)
      expect(out.squashY).toBeLessThan(1.3)
      expect(typeof out.jumped).toBe('boolean')
      expect(typeof out.landed).toBe('boolean')
      expect(typeof out.grounded).toBe('boolean')
      if (out.grounded) expect(out.airZ).toBe(0)
      if (reducedMotion) {
        expect(out.squashX).toBe(1)
        expect(out.squashY).toBe(1)
      }
    }
  })
})
