/**
 * Pure animation math for the L14 humanoid rig.
 *
 * No Three.js imports here on purpose: walk phase, facing yaw mapping and
 * frame-rate-independent damping are plain functions so they can be unit
 * tested without a WebGL/GL context. The rig (humanoid.ts) applies these
 * values to named joint groups.
 *
 * Coordinate convention (must match coords.ts / World3D):
 *   world X = east, Z = south, Y = up.
 *   A rig at rotation.y = 0 faces +Z (south, "down" on the simulation grid).
 *   rotation.y = +PI/2 faces +X (east, "right"), PI faces -Z ("up"/north),
 *   -PI/2 faces -X (west, "left").
 */

export type Facing = 'up' | 'down' | 'left' | 'right'

/** Walk-cycle angular rate (rad/s of accumulated walk time). */
export const WALK_PHASE_RATE = 10.5

/** Exponential turn speed (higher = snappier facing changes). */
export const TURN_LAMBDA = 13

/** Exponential pose blend speed (walk weight / landing recovery). */
export const POSE_LAMBDA = 12

/**
 * Jump apex in SIMULATION PIXELS, mirrored from systems/jump.ts
 * (JUMP_VELOCITY^2 / (2 * JUMP_GRAVITY) = 220^2 / 1520 ~= 31.84 px).
 * The actors lane is not allowed to import systems/*, so the constant is
 * reproduced here; keep in sync if jump.ts tuning changes.
 */
export const JUMP_APEX_PX = (220 * 220) / (2 * 760)

export const TAU = Math.PI * 2

/** Clamp a number to the 0..1 range. */
export function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0
  return v < 0 ? 0 : v > 1 ? 1 : v
}

/**
 * Normalized jump amount 0..1 from the simulation's pixel jump height.
 * Used to blend the grounded walk pose into the airborne tuck.
 */
export function jumpAirRatio(airZ: number): number {
  if (!Number.isFinite(airZ) || airZ <= 0) return 0
  return clamp01(airZ / JUMP_APEX_PX)
}

/**
 * Continuous walk phase from accumulated walk time (seconds the actor has
 * spent moving). The result is wrapped to [0, TAU) so long sessions never
 * grow floating-point phase without bound.
 */
export function walkPhase(walkTime: number): number {
  if (!Number.isFinite(walkTime) || walkTime <= 0) return 0
  const p = (walkTime * WALK_PHASE_RATE) % TAU
  return p < 0 ? p + TAU : p
}

/**
 * Sinusoidal joint swing for a phase. `amplitude` is the peak rotation in
 * radians. At phase 0 the swing is 0, at PI/2 it reaches +amplitude.
 */
export function swing(phase: number, amplitude: number): number {
  return Math.sin(phase) * amplitude
}

/**
 * Exponential damping toward a target, frame-rate independent.
 * `lambda` is the decay rate (1/s); larger values converge faster.
 */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(target)) return target
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0
  if (safeDt === 0) return current
  const k = 1 - Math.exp(-lambda * safeDt)
  return current + (target - current) * k
}

/**
 * Signed shortest angular difference `to - from` wrapped to [-PI, PI].
 * This is the arc the rig should actually turn through.
 */
export function shortestAngleDelta(from: number, to: number): number {
  let d = (to - from) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return d
}

/**
 * Smoothly turn a yaw toward a target yaw along the shortest arc.
 * The returned yaw is NOT wrapped (it can pass PI); use yawEquivalent for
 * assertions. Three.js accepts any finite rotation.y.
 */
export function turnYaw(current: number, target: number, lambda: number, dt: number): number {
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0
  if (safeDt === 0) return current
  const k = 1 - Math.exp(-lambda * safeDt)
  return current + shortestAngleDelta(current, target) * k
}

/** True when two yaw angles point the same direction (modulo 2PI). */
export function yawEquivalent(a: number, b: number, tolerance = 1e-6): boolean {
  return Math.abs(shortestAngleDelta(a, b)) <= tolerance
}

/**
 * Canonical facing -> root rotation.y.
 * down (south/+Z) = 0, right (east/+X) = +PI/2, up (north/-Z) = PI,
 * left (west/-X) = -PI/2. Matches the temporary capsule actors in World3D.
 */
export function facingYaw(facing: Facing): number {
  switch (facing) {
    case 'down':
      return 0
    case 'right':
      return Math.PI / 2
    case 'up':
      return Math.PI
    case 'left':
      return -Math.PI / 2
    default: {
      // Exhaustiveness guard: a future facing value must be handled here.
      const _never: never = facing
      return _never
    }
  }
}

/** Slow idle breathing wave in -1..1 from absolute time (seconds). */
export function breatheWave(time: number, rate = 1.9): number {
  if (!Number.isFinite(time)) return 0
  return Math.sin(time * rate)
}
