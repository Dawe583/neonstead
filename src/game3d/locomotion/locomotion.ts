/**
 * 3D client locomotion wrapper around the shared 2.5D jump system.
 *
 * The simulation stays in top-down pixels (TILE = 16); `airZ` is the raw
 * `JumpState.z`, so it matches `jumpHeightRatio` (systems/jump.ts) and
 * `jumpAirRatio` (render3d/actors/animMath.ts, JUMP_APEX_PX ≈ 31.84 px).
 * World3D rigs convert it to tile units with `pxToU(airZ)` for the Y lift.
 *
 * Pure and deterministic: no Three.js, no DOM, no timers, no per-frame
 * allocations of its own (the returned step object is reused every frame).
 */
import {
  createJumpState,
  requestJump,
  resetJumpState,
  stepJump,
  type JumpState,
} from '../../systems/jump'

/** Fraction of the normal arc height used when reduced motion is active. */
export const REDUCED_MOTION_JUMP_SCALE = 0.35

export interface LocomotionStep {
  /** Airborne height in simulation pixels (0 on the ground). */
  airZ: number
  squashX: number
  squashY: number
  jumped: boolean
  landed: boolean
  grounded: boolean
}

export interface Locomotion {
  /** Live shared-system state; exposed for inspection and ledge transitions. */
  readonly state: JumpState
  step(dt: number, wantsJump: boolean, reducedMotion: boolean): LocomotionStep
  /** Buffer a jump for the next step (edge-triggered input / touch button). */
  request(): void
  reset(): void
}

export function createLocomotion(): Locomotion {
  const state: JumpState = createJumpState()
  const result: LocomotionStep = {
    airZ: 0,
    squashX: 1,
    squashY: 1,
    jumped: false,
    landed: false,
    grounded: true,
  }

  const request = (): void => {
    requestJump(state)
  }

  const reset = (): void => {
    resetJumpState(state)
    result.airZ = 0
    result.squashX = 1
    result.squashY = 1
    result.jumped = false
    result.landed = false
    result.grounded = true
  }

  const step = (dt: number, wantsJump: boolean, reducedMotion: boolean): LocomotionStep => {
    if (wantsJump) requestJump(state)
    // stepJump clamps dt to 0.05 internally, but NaN/Infinity would leak through
    // Math.min/Math.max; sanitize before delegating so outputs stay finite.
    const raw = stepJump(state, Number.isFinite(dt) ? dt : 0, reducedMotion)
    result.airZ = reducedMotion ? state.z * REDUCED_MOTION_JUMP_SCALE : state.z
    result.squashX = reducedMotion ? 1 : state.squashX
    result.squashY = reducedMotion ? 1 : state.squashY
    result.jumped = raw.jumped
    result.landed = raw.landed
    result.grounded = state.grounded
    return result
  }

  return { state, step, request, reset }
}
