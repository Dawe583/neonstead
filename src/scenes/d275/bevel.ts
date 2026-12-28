import { mix, OUTLINE, shade } from '../pixels'
import type { Ink } from '../pixels'

export type BevelColors = { base: number; light: number; dark: number; trim?: number }
export type BevelOptions = { alpha?: number; trim?: boolean }
export type StepAxis = 'x' | 'y'

const round = (n: number) => Math.round(n)
const clampInt = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, round(n)))
const finite = (...values: number[]) => values.every(Number.isFinite)
const alpha01 = (alpha = 1) => finite(alpha) ? Math.min(1, Math.max(0, alpha)) : 0

/** Paints one integer-aligned rect, skipping zero/negative sizes and zero alpha. */
function rect(r: Ink, color: number, x: number, y: number, w: number, h: number, alpha = 1) {
  const a = alpha01(alpha)
  if (a <= 0 || w <= 0 || h <= 0) return
  r(color, x, y, w, h, a)
}

/**
 * Crisp 1px pixel bevel: sunlit north/west, shaded south/east, optional
 * south cornice trim. Emitted rects are disjoint so partial alpha never
 * double-blends.
 */
export function bevelRect(r: Ink, x: number, y: number, w: number, h: number,
  colors: BevelColors, opts: BevelOptions = {}) {
  const X = round(x), Y = round(y), W = round(w), H = round(h)
  if (!finite(X, Y, W, H) || W <= 0 || H <= 0) return
  const a = alpha01(opts.alpha)
  if (a <= 0) return
  const { base, light, dark, trim } = colors
  if (W === 1 || H === 1) {
    if (W === 1 && H === 1) rect(r, base, X, Y, 1, 1, a)
    else if (H === 1) {
      rect(r, light, X, Y, W - 1, 1, a)
      rect(r, dark, X + W - 1, Y, 1, 1, a)
    } else {
      rect(r, light, X, Y, 1, H - 1, a)
      rect(r, dark, X, Y + H - 1, 1, 1, a)
    }
    return
  }
  rect(r, light, X, Y, W, 1, a)
  rect(r, dark, X, Y + H - 1, W, 1, a)
  rect(r, light, X, Y + 1, 1, H - 2, a)
  rect(r, dark, X + W - 1, Y + 1, 1, H - 2, a)
  const iw = W - 2, ih = H - 2
  if (iw <= 0 || ih <= 0) return
  const useTrim = trim !== undefined && opts.trim === true
  const baseH = useTrim ? ih - 1 : ih
  if (baseH > 0) rect(r, base, X + 1, Y + 1, iw, baseH, a)
  if (useTrim) rect(r, trim!, X + 1, Y + 1 + baseH, iw, 1, a)
}

/** Roof parapet/cornice: bright north lip, west/east coping, south cornice + overhang AO. */
export function parapet(r: Ink, x: number, y: number, w: number, h: number,
  colors: BevelColors, overhang = 2) {
  const X = round(x), Y = round(y), W = round(w), H = round(h)
  if (!finite(X, Y, W, H) || W <= 0 || H <= 0) return
  const O = finite(overhang) ? clampInt(overhang, 0, 6) : 0
  bevelRect(r, X, Y, W, H, colors, { trim: false })
  if (W >= 3 && H >= 3) {
    rect(r, colors.light, X + 1, Y + 1, W - 2, 1)
    if (W >= 5) rect(r, mix(colors.light, 0xffffff, .22), X + 2, Y + 1, W - 4, 1)
  }
  if (W >= 7 && H >= 6) {
    rect(r, mix(colors.base, colors.light, .35), X + 1, Y + 2, 2, H - 5)
    rect(r, mix(colors.base, colors.dark, .55), X + W - 4, Y + 2, 3, H - 5)
    rect(r, shade(colors.base, -.22), X + 1, Y + H - 3, W - 2, 2)
  } else if (W >= 3 && H >= 4) {
    rect(r, shade(colors.base, -.22), X + 1, Y + H - 3, W - 2, 2)
  }
  if (W >= 3 && H >= 2) rect(r, colors.trim ?? shade(colors.base, -.22), X + 1, Y + H - 2, W - 2, 1)
  if (O > 0 && W >= 3) {
    rect(r, shade(colors.base, -.38), X + 1, Y + H, W - 2, 1, .7)
    if (O > 1) rect(r, shade(colors.base, -.34), X + 1, Y + H + 1, W - 2, 1, .55)
  }
}

/** Grounded base plinth with subtle vertical joints and contact AO. */
export function plinth(r: Ink, x: number, y: number, w: number, colors: BevelColors, height = 5) {
  const X = round(x), Y = round(y), W = round(w), H = round(height)
  if (!finite(X, Y, W, H) || W <= 0 || H <= 0) return
  bevelRect(r, X, Y, W, H, colors, { trim: false })
  if (W >= 3 && H >= 2) {
    if (colors.trim !== undefined && H >= 3) rect(r, colors.trim, X + 1, Y + H - 2, W - 2, 1)
    rect(r, shade(colors.base, -.4), X + 1, Y + H - 1, W - 2, 1)
  }
  if (W >= 4 && H >= 3) {
    const joint = mix(colors.base, colors.light, .2)
    for (let jx = X + 4; jx < X + W - 1; jx += 8) rect(r, joint, jx, Y + 1, 1, H - 3, .6)
  }
}

/** Terrain/curb stepped bevel edge, horizontal ('x') or vertical ('y'). */
export function steppedEdge(r: Ink, x: number, y: number, len: number, axis: StepAxis, colors: BevelColors) {
  const X = round(x), Y = round(y), L = round(len)
  if (!finite(X, Y, L) || L <= 0) return
  const riser = shade(colors.base, -.3)
  const glint = mix(colors.light, 0xffffff, .22)
  if (axis === 'y') {
    rect(r, colors.light, X, Y, 1, L)
    rect(r, riser, X + 1, Y, 1, L)
    for (let i = 0; i < L; i += 8) {
      rect(r, glint, X, Y + i, 1, 1)
      rect(r, colors.dark, X + 1, Y + Math.min(i + 4, L - 1), 1, 1)
    }
  } else {
    rect(r, colors.light, X, Y, L, 1)
    rect(r, riser, X, Y + 1, L, 1)
    for (let i = 0; i < L; i += 8) {
      rect(r, glint, X + i, Y, 1, 1)
      rect(r, colors.dark, X + Math.min(i + 4, L - 1), Y + 1, 1, 1)
    }
  }
}

/** HUD-style raised card: OUTLINE frame, inset 1px bevel, top glint, optional trim. */
export function raisedPanel(r: Ink, x: number, y: number, w: number, h: number, colors: BevelColors) {
  const X = round(x), Y = round(y), W = round(w), H = round(h)
  if (!finite(X, Y, W, H) || W <= 0 || H <= 0) return
  if (W <= 2 || H <= 2) {
    bevelRect(r, X, Y, W, H, colors)
    return
  }
  rect(r, OUTLINE, X, Y, W, 1)
  rect(r, OUTLINE, X, Y + H - 1, W, 1)
  rect(r, OUTLINE, X, Y + 1, 1, H - 2)
  rect(r, OUTLINE, X + W - 1, Y + 1, 1, H - 2)
  bevelRect(r, X + 1, Y + 1, W - 2, H - 2, colors, { trim: true })
}
