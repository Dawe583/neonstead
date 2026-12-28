import { sunShadowOffset } from '../depth'
import { disk, hash, shade, type Ink } from '../pixels'

export type RailAxis = 'h' | 'v'

const AO = 0x140e1e
const CYAN = 0x76d8e0
const BALLAST = 0x453a4c
const HULL_DARK = 0x3a3050
const HULL_TOP = 0x584a78
/** Cross-axis width of the raised maglev bed, in pixels. */
export const RAIL_BED = 12
/** Upper bound for every soft AO and bounce-glow alpha emitted here. */
export const MAX_DEPTH_ALPHA = 0.5

const finite = (v: number) => typeof v === 'number' && Number.isFinite(v)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

type Bounds = { x0: number; y0: number; x1: number; y1: number }

/** Emits integer pixel rects strictly clipped to `b`; skips sub-pixel or saturated output. */
function clipped(r: Ink, b: Bounds, color: number, x: number, y: number, w: number, h: number, alpha = 1) {
  if (!finite(x) || !finite(y) || !finite(w) || !finite(h) || !finite(alpha) || alpha <= 0) return
  const x0 = Math.ceil(Math.max(b.x0, x))
  const y0 = Math.ceil(Math.max(b.y0, y))
  const x1 = Math.floor(Math.min(b.x1, x + w))
  const y1 = Math.floor(Math.min(b.y1, y + h))
  if (x1 - x0 >= 1 && y1 - y0 >= 1) r(color, x0, y0, x1 - x0, y1 - y0, clamp(alpha, 0, 1))
}

function sleeperAO(put: Ink, x: number, y: number, w: number, h: number) {
  put(AO, x - 1, y + h, w + 2, Math.max(1, Math.round(h * .6)), .12)
  put(AO, x, y + h - 1, w, 2, .26)
  put(AO, x + 1, y + h, Math.max(1, w - 2), 1, .38)
}

/** Sleeper contact ambient occlusion just beneath a rail tie. */
export function railSleeperShadow(r: Ink, x: number, y: number, w: number, h: number) {
  if (!finite(x) || !finite(y) || !finite(w) || !finite(h) || w <= 0 || h <= 0) return
  const b: Bounds = { x0: x - 1, y0: y, x1: x + w + 1, y1: y + h + Math.max(1, Math.ceil(h * .6)) }
  sleeperAO((c, ax, ay, aw, ah, alpha = 1) => clipped(r, b, c, ax, ay, aw, ah, alpha), x, y, w, h)
}

/**
 * Raised 2.75D ballast bed along an axis (`'h'` or `'v'`).
 * `x, y` is the top-left of the run; `len` is its length along the axis.
 * Paints beveled curbs, sleeper joints, directional curb AO, guide rails and,
 * when powered, a cyan rim whose brightness responds to the time of day.
 */
export function railBallast(
  r: Ink,
  x: number,
  y: number,
  len: number,
  axis: RailAxis,
  powered: boolean,
  minutes = 750,
) {
  if (!finite(x) || !finite(y) || !finite(len) || !finite(minutes) || len <= 0) return
  if (axis !== 'h' && axis !== 'v') return
  const ox = Math.round(x)
  const oy = Math.round(y)
  const span = Math.max(1, Math.ceil(len))
  const pad = 3
  const b: Bounds = axis === 'h'
    ? { x0: ox - pad, y0: oy - pad, x1: ox + span + pad, y1: oy + RAIL_BED + pad }
    : { x0: ox - pad, y0: oy - pad, x1: ox + RAIL_BED + pad, y1: oy + span + pad }
  const put: Ink = (c, ax, ay, aw, ah, alpha = 1) => clipped(
    r, b, c,
    axis === 'h' ? ox + ax : ox + ay,
    axis === 'h' ? oy + ay : oy + ax,
    axis === 'h' ? aw : ah,
    axis === 'h' ? ah : aw,
    alpha,
  )
  const band = (c: number, a0: number, a1: number, c0: number, c1: number, alpha = 1) =>
    put(c, a0, c0, a1 - a0, c1 - c0, alpha)

  // Directional curb AO cast by the elevated bed.
  const sun = sunShadowOffset(minutes)
  const dx = clamp(Math.round(sun.dx * .4), -2, 2)
  const dy = clamp(Math.round(sun.dy), 1, 2)
  band(AO, dx - 1, span + dx + 1, RAIL_BED - 1, RAIL_BED + dy + 1, .12)
  band(AO, dx, span + dx, RAIL_BED, RAIL_BED + dy, .26)

  // Beveled top face and raised south curb.
  band(0x241f30, 0, span, 0, RAIL_BED, .9)
  band(shade(BALLAST, .1), 0, span, 1, RAIL_BED - 2)
  band(shade(BALLAST, .26), 0, span, 1, 3)
  band(shade(BALLAST, -.22), 0, span, RAIL_BED - 4, RAIL_BED - 2)
  band(0x2b2438, 0, span, RAIL_BED - 2, RAIL_BED)
  band(AO, 0, span, RAIL_BED - 1, RAIL_BED, .42)

  // Sleeper joints and their contact occlusion.
  for (let k = 2; k < span; k += 4) {
    band(0x322a40, k, k + 2, 2, RAIL_BED - 3, .85)
    sleeperAO(put, k, 2, 2, RAIL_BED - 5)
  }

  // Parallel guide rails.
  const metal = hash(ox, oy, 120) < .3 ? 0x8a6248 : 0x847a98
  for (const rail of [3, 8]) {
    band(metal, 0, span, rail, rail + 2)
    band(0xc8bce0, 0, span, rail, rail + 1, .8)
  }

  if (powered) {
    const m = ((minutes % 1440) + 1440) % 1440
    const night = m < 330 || m >= 1170 ? 1 : .5
    const pulse = .85 + .15 * Math.sin(m * Math.PI / 60)
    const rim = clamp((.42 + .34 * night) * pulse, .25, .9)
    band(CYAN, 0, span, 0, 1, rim)
    band(CYAN, 0, span, RAIL_BED - 1, RAIL_BED, rim * .75)
    band(CYAN, 0, span, 3, 4, rim * .9)
    band(CYAN, 0, span, 8, 9, rim * .9)
  }
}

/** Grounded elliptical shadow under the moving capsule, with a cyan bounce halo when powered. */
export function capsuleShadow(r: Ink, cx: number, cy: number, rx: number, ry: number, powered: boolean) {
  if (!finite(cx) || !finite(cy) || !finite(rx) || !finite(ry) || rx <= 0 || ry <= 0) return
  const x = Math.round(cx)
  const y = Math.round(cy)
  const a = Math.max(1, Math.round(rx))
  const b = Math.max(1, Math.round(ry))
  if (powered) {
    disk(r, CYAN, x, y + 1, Math.round(a * 1.3), Math.round(b * 1.5), .1)
    disk(r, CYAN, x, y + 1, Math.round(a * 1.15), Math.round(b * 1.3), .14)
  }
  disk(r, AO, x, y, a, b, .32)
  disk(r, AO, x + 1, y + 1, Math.max(1, Math.round(a * .72)), Math.max(1, Math.round(b * .7)), .28)
}

/** 3/4 capsule hull: lit top face, shaded side face, windshield rim and undercarriage AO. */
export function capsuleHullDepth(r: Ink, x: number, y: number, w: number, h: number, powered: boolean) {
  if (!finite(x) || !finite(y) || !finite(w) || !finite(h) || w <= 0 || h <= 0) return
  const ox = Math.round(x)
  const oy = Math.round(y)
  const W = Math.max(1, Math.round(w))
  const H = Math.max(1, Math.round(h))
  const b: Bounds = { x0: ox - 1, y0: oy - 1, x1: ox + W + 1, y1: oy + H + 1 }
  const put: Ink = (c, ax, ay, aw, ah, alpha = 1) => clipped(r, b, c, ax, ay, aw, ah, alpha)
  const split = Math.max(1, Math.floor(H * .5))

  // Undercarriage AO and south-facing side face.
  put(AO, ox + 1, oy + H - 1, W - 2, 2, .42)
  put(AO, ox, oy + H, W, 1, .22)
  put(HULL_DARK, ox + 1, oy + split, W - 2, H - split)
  put(shade(HULL_DARK, -.25), ox + 1, oy + H - 2, W - 2, 1, .7)

  // Lit 3/4 top face plus a roof lip highlight.
  put(HULL_TOP, ox + 1, oy, Math.max(1, W - 3), split)
  put(0x8b7ab5, ox + 2, oy, Math.max(1, W - 5), 1, .85)
  put(shade(HULL_DARK, -.15), ox + W - 2, oy + 1, 1, Math.max(1, H - 2), .8)

  // Windshield rim around a recessed glass pane.
  const wx = ox + Math.max(1, Math.floor(W * .2))
  const wy = oy + Math.max(1, Math.floor(split * .3))
  const ww = Math.max(2, Math.round(W * .45))
  const wh = Math.max(2, Math.round(split * .55))
  put(powered ? CYAN : 0x6a5f82, wx, wy, ww, wh, powered ? 1 : .8)
  put(powered ? 0x2c6b7c : 0x2b2438, wx + 1, wy + 1, ww - 2, wh - 2, .9)

  // Tail lamp and powered floor bounce.
  put(powered ? 0xff8fb0 : 0x6a5a80, ox + W - 3, oy + Math.max(1, Math.floor(split * .4)),
    2, Math.max(1, Math.floor(split * .35)), powered ? .95 : .55)
  if (powered) put(CYAN, ox + 2, oy + H, Math.max(1, W - 4), 1, .32)
}
