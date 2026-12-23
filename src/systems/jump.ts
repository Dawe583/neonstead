export const JUMP_GRAVITY = 760
export const JUMP_VELOCITY = 220
export const COYOTE_SECONDS = 0.09
export const JUMP_BUFFER_SECONDS = 0.11

export interface JumpState {
  z: number
  vz: number
  grounded: boolean
  coyote: number
  buffer: number
  squashX: number
  squashY: number
}

export interface JumpStepResult {
  jumped: boolean
  landed: boolean
  impactSpeed: number
}

export function createJumpState(): JumpState {
  return { z: 0, vz: 0, grounded: true, coyote: COYOTE_SECONDS, buffer: 0, squashX: 1, squashY: 1 }
}

export function resetJumpState(state: JumpState) {
  state.z = 0
  state.vz = 0
  state.grounded = true
  state.coyote = COYOTE_SECONDS
  state.buffer = 0
  state.squashX = 1
  state.squashY = 1
}

export function requestJump(state: JumpState) {
  state.buffer = JUMP_BUFFER_SECONDS
}

export function stepJump(state: JumpState, dt: number, reducedMotion = false): JumpStepResult {
  const safeDt = Math.max(0, Math.min(dt, 0.05))
  let jumped = false
  let landed = false
  let impactSpeed = 0

  if (state.grounded) {
    state.coyote = COYOTE_SECONDS
  } else {
    state.coyote = Math.max(0, state.coyote - safeDt)
  }

  if (state.buffer > 0) {
    state.buffer = Math.max(0, state.buffer - safeDt)
    if (state.coyote > 0) {
      state.vz = JUMP_VELOCITY
      state.grounded = false
      state.coyote = 0
      state.buffer = 0
      jumped = true
      if (!reducedMotion) {
        state.squashX = 0.86
        state.squashY = 1.18
      }
    }
  }

  if (!state.grounded) {
    // Slightly snappier fall than rise for crisp 2.5D arc feel.
    const gravity = state.vz < 0 ? JUMP_GRAVITY * 1.18 : JUMP_GRAVITY
    state.vz -= gravity * safeDt
    state.z += state.vz * safeDt
    if (state.z <= 0) {
      impactSpeed = Math.abs(state.vz)
      state.z = 0
      state.vz = 0
      state.grounded = true
      state.coyote = COYOTE_SECONDS
      landed = true
      if (!reducedMotion) {
        state.squashX = 1.2
        state.squashY = 0.82
      }
    }
  }

  const recover = Math.min(1, safeDt * 14)
  state.squashX += (1 - state.squashX) * recover
  state.squashY += (1 - state.squashY) * recover
  if (Math.abs(state.squashX - 1) < 0.002) state.squashX = 1
  if (Math.abs(state.squashY - 1) < 0.002) state.squashY = 1

  return { jumped, landed, impactSpeed }
}

/** Normalized height ratio (0 = ground, 1 = typical jump apex). */
export function jumpHeightRatio(z: number) {
  const apex = (JUMP_VELOCITY * JUMP_VELOCITY) / (2 * JUMP_GRAVITY)
  return Math.max(0, Math.min(1, z / apex))
}

/** Shadow transform for an elevated 2.5D actor. */
export function jumpShadow(z: number) {
  const ratio = jumpHeightRatio(z)
  return {
    scaleX: 1 - ratio * 0.42,
    scaleY: 1 - ratio * 0.36,
    alpha: 0.36 - ratio * 0.2,
  }
}
