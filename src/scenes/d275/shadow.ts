import { jumpHeightRatio, jumpShadow } from '../../systems/jump'
import { sunShadowOffset } from '../depth'
import { disk, type Ink } from '../pixels'

/** Shared ground-contact shadow ink color (matches ColonyScene actor shadows). */
export const SHADOW_COLOR = 0x140e1e
/** Upper bound for every alpha emitted by the shadow helpers. */
export const MAX_SHADOW_ALPHA = 0.5

export interface AirborneShadow {
  dx: number
  dy: number
  scaleX: number
  scaleY: number
  alpha: number
}

export interface CastShadowOptions {
  /** Shadow ink color; defaults to SHADOW_COLOR. */
  color?: number
  /** Multiplier (0..1) on the sun/airborne density. */
  alpha?: number
  /** Extra penumbra softening (0..1) on top of the airborne height ratio. */
  softness?: number
}

const finite = (v: number | undefined): v is number => typeof v === 'number' && Number.isFinite(v)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/**
 * Pure sun + jump-height transform for a grounded shadow.
 * Higher actors push the shadow further along the sun vector, flatten it, and fade it.
 */
export function airborneShadow(minutes: number, height = 0): AirborneShadow {
  const sun = sunShadowOffset(minutes)
  const z = finite(height) ? Math.max(0, height) : 0
  const ratio = jumpHeightRatio(z)
  return {
    dx: sun.dx * (1 + ratio * 1.4),
    dy: sun.dy + ratio * 2.2,
    scaleX: sun.scaleX * (1 - ratio * 0.42),
    scaleY: 1 - ratio * 0.36,
    // Scale sun density by jumpShadow's height fade so alpha drops at every sun angle.
    alpha: clamp(sun.alpha * (jumpShadow(z).alpha / .36), 0, MAX_SHADOW_ALPHA),
  }
}

/**
 * Deterministic depth-sort key: ground y plus a small bounded elevation bias.
 * Elevated actors stay in front of equals behind them, without leaping over distant foreground.
 */
export function shadowSortKey(y: number, height = 0): number {
  if (!finite(y)) return 0
  const z = finite(height) ? Math.max(0, height) : 0
  return y + Math.min(z, 96) * 0.125
}

/**
 * Bakes a layered, sun-driven contact shadow on an Ink surface.
 * Uses a fixed number of disk scanlines — no per-frame vector tessellation.
 */
export function castShadow(
  r: Ink,
  x: number,
  y: number,
  rx: number,
  ry: number,
  minutes: number,
  height = 0,
  opts: CastShadowOptions = {},
) {
  if (!finite(x) || !finite(y) || !finite(rx) || !finite(ry) || rx <= 0 || ry <= 0) return
  const multiplier = finite(opts.alpha) ? clamp(opts.alpha!, 0, 1) : 1
  if (multiplier <= 0) return
  const air = airborneShadow(minutes, height)
  const z = finite(height) ? Math.max(0, height) : 0
  const soft = clamp(
    jumpHeightRatio(z) + (finite(opts.softness) ? clamp(opts.softness!, 0, 1) : 0),
    0,
    1,
  )
  const sx = Math.max(1, rx * air.scaleX)
  const sy = Math.max(1, ry * air.scaleY)
  const density = air.alpha * multiplier
  const color = opts.color ?? SHADOW_COLOR

  // Outer penumbra widens as the actor rises; mid layer carries the sun offset; core anchors the contact.
  disk(r, color, x + air.dx * .5, y + air.dy * .5,
    sx * (1.08 + soft * .25), sy * (1.06 + soft * .15),
    clamp(density * (.3 + soft * .2), 0, MAX_SHADOW_ALPHA))
  disk(r, color, x + air.dx, y + air.dy, sx, sy,
    clamp(density * (1 - soft * .15), 0, MAX_SHADOW_ALPHA))
  disk(r, color, x + air.dx * .25, y + air.dy * .25,
    Math.max(1, sx * .7), Math.max(1, sy * .7),
    clamp(density * (1 - soft * .35), 0, MAX_SHADOW_ALPHA))
}

/**
 * Bakes an elongated directional ground shadow from a building/prop base.
 * x is the base center, y the ground contact line, w the base width, h the facade height.
 */
export function facadeCastShadow(
  r: Ink,
  x: number,
  y: number,
  w: number,
  h: number,
  minutes: number,
  alpha?: number,
) {
  if (!finite(x) || !finite(y) || !finite(w) || !finite(h) || w <= 0 || h <= 0) return
  const sun = sunShadowOffset(minutes)
  const density = clamp(alpha ?? sun.alpha * .9, 0, MAX_SHADOW_ALPHA)
  if (density <= 0) return
  const dirX = sun.dx
  const dirY = sun.dy * 2.2
  const len = Math.hypot(dirX, dirY) || 1
  const ux = dirX / len
  const uy = dirY / len
  const reach = Math.min(44, Math.max(4, h * .45)) * sun.scaleX
  const baseRx = Math.max(1, w * .5)
  const slices = 4
  for (let i = 0; i < slices; i++) {
    const t = i / (slices - 1)
    disk(r, SHADOW_COLOR,
      x + ux * reach * t,
      y + uy * reach * t,
      Math.max(1, baseRx * (1 + t * .35 - t * .45)),
      Math.max(1, (1.5 + h * .06) * (1 - t * .5)),
      density * (1 - t * .65))
  }
}
