/**
 * Pure virtual-joystick math and active-pointer bookkeeping.
 *
 * Screen space: +x right, +y up (DOM clientY grows downward, so the y delta
 * is inverted once here). Returned vectors are normalized to magnitude <= 1
 * with a linear analog ramp from `deadzone` to `maxRadius`.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Vector2 {
  x: number;
  y: number;
}

export interface ActivePointerState {
  /** pointerId currently driving the joystick, or null when idle. */
  pointerId: number | null;
}

export const TOUCH_DEFAULTS = {
  /** Max thumb travel in CSS px (matches `.n3d-touch-joystick` geometry). */
  maxRadius: 44,
  /** Radius inside which the stick reports zero to avoid jitter. */
  deadzone: 9,
  /** Minimum accessible touch target size in CSS px. */
  minTargetPx: 48,
} as const;

const ZERO: Readonly<Vector2> = Object.freeze({ x: 0, y: 0 });

function finite(...values: number[]): boolean {
  return values.every(v => Number.isFinite(v));
}

/**
 * Clamp a screen-space offset `(dx, dy)` to a disc of `maxRadius`.
 * Non-finite input or a non-positive radius yields `{ x: 0, y: 0 }`.
 */
export function clampToCircle(dx: number, dy: number, maxRadius: number): Point {
  if (!finite(dx, dy, maxRadius) || maxRadius <= 0) return { x: 0, y: 0 };
  const dist = Math.hypot(dx, dy);
  if (dist <= maxRadius) return { x: dx, y: dy };
  const scale = maxRadius / dist;
  return { x: dx * scale, y: dy * scale };
}

/**
 * Convert a joystick origin (pad center) and current pointer position into a
 * normalized movement vector in screen space (right/up positive).
 *
 * Within `deadzone` (and for any non-finite input) returns `{ x: 0, y: 0 }`.
 * At `maxRadius` (or beyond, after circular clamping) magnitude is exactly 1.
 */
export function joystickVector(
  origin: Point,
  current: Point,
  maxRadius: number = TOUCH_DEFAULTS.maxRadius,
  deadzone: number = TOUCH_DEFAULTS.deadzone,
): Vector2 {
  if (
    !origin || !current ||
    !finite(origin.x, origin.y, current.x, current.y, maxRadius, deadzone) ||
    maxRadius <= 0
  ) {
    return { x: 0, y: 0 };
  }
  const dz = Math.min(Math.max(deadzone, 0), maxRadius);
  const denom = maxRadius - dz;
  if (denom <= 0) return { x: 0, y: 0 };

  const dx = current.x - origin.x;
  const dy = origin.y - current.y; // DOM y down -> screen-space y up
  const clamped = clampToCircle(dx, dy, maxRadius);
  const dist = Math.hypot(clamped.x, clamped.y);
  if (dist <= dz) return { x: 0, y: 0 };

  const strength = Math.min((dist - dz) / denom, 1);
  return { x: (clamped.x / dist) * strength, y: (clamped.y / dist) * strength };
}

/** Fresh active-pointer slot for a joystick instance. */
export function createActivePointer(): ActivePointerState {
  return { pointerId: null };
}

/** True if `pointerId` currently owns the joystick. */
export function isActivePointer(state: ActivePointerState, pointerId: number): boolean {
  return state.pointerId === pointerId;
}

/**
 * Try to claim the joystick for `pointerId`. The first finger owns it;
 * additional simultaneous touches on the pad are ignored until release.
 */
export function claimActivePointer(state: ActivePointerState, pointerId: number): boolean {
  if (!Number.isFinite(pointerId)) return false;
  if (state.pointerId !== null && state.pointerId !== pointerId) return false;
  state.pointerId = pointerId;
  return true;
}

/**
 * Release `pointerId`'s ownership. Returns true when it was the owner.
 */
export function releaseActivePointer(state: ActivePointerState, pointerId: number): boolean {
  if (!isActivePointer(state, pointerId)) return false;
  state.pointerId = null;
  return true;
}

/** Force-clear ownership (used when controls are disabled or unmounted). */
export function clearActivePointer(state: ActivePointerState): void {
  state.pointerId = null;
}

/** Zero vector helper used on release/cancel/disable. */
export function zeroVector(): Vector2 {
  return { x: ZERO.x, y: ZERO.y };
}
