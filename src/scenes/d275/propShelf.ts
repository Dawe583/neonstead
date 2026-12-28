import { sunShadowOffset } from '../depth'
import { shade } from '../pixels'
import type { Ink } from '../pixels'

/**
 * Standalone 2.75D world-prop grounding helpers.
 *
 * Coordinate convention: `(x, y)` is the ground-foot anchor (horizontal center,
 * contact line), matching the prop/decoration origin used by `src/scenes/art.ts`.
 * All helpers paint through an `Ink` callback, emit clamped alpha in [0, 1],
 * finite integer pixel rectangles, and stay bounded for degenerate or huge inputs.
 */

const AO = 0x140e1e
const MAX_WIDTH = 48
const MAX_HEIGHT = 40
const NOON = 750

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const finite = (v: number | undefined, fallback = 0) => typeof v === 'number' && Number.isFinite(v) ? v : fallback
const dim = (v: number, max: number) => clamp(Math.round(finite(v)), 0, max)
const alphaOf = (a: number) => clamp(Number.isFinite(a) ? a : 0, 0, 1)
const minuteOf = (m?: number) => finite(m, NOON)

/** Single bounded ink rect: guarantees finite geometry and alpha in [0, 1]. */
function put(r: Ink, color: number, x: number, y: number, w: number, h: number, alpha = 1) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || w <= 0 || h <= 0) return
  const a = alphaOf(alpha)
  if (a <= 0) return
  r(color, Math.round(x), Math.round(y), Math.round(w), Math.round(h), a)
}

/** Foreshortened pixel ellipse, capped at 24 scanlines so rect count stays bounded. */
function ellipse(r: Ink, color: number, cx: number, cy: number, rx: number, ry: number, alpha: number) {
  const ex = clamp(finite(rx), 0, 28)
  const ey = clamp(finite(ry), 0, 11)
  if (ex < .5 || ey < .5) return
  const rows = clamp(Math.round(ey * 2 + 1), 1, 24)
  const center = (rows - 1) / 2
  for (let i = 0; i < rows; i++) {
    const dy = (i - center) / (ey + .5)
    const half = Math.round(ex * Math.sqrt(Math.max(0, 1 - dy * dy)))
    if (half > 0) put(r, color, cx - half, cy + i - center, half * 2, 1, alpha)
  }
}

/**
 * Raised contact shelf + sun-driven directional shadow beneath crates, barrels
 * and machines. Layers: cast shadow -> contact AO -> shelf body -> sunlit lip.
 */
export function propShelf(
  r: Ink,
  x: number,
  y: number,
  w: number,
  footColor: number,
  shadowColor: number,
  minutes = NOON,
) {
  const sw = dim(w, MAX_WIDTH)
  if (sw < 1 || !Number.isFinite(x) || !Number.isFinite(y)) return
  const cx = Math.round(x)
  const cy = Math.round(y)
  const left = cx - (sw >> 1)
  const sun = sunShadowOffset(minuteOf(minutes))
  const shadowAlpha = alphaOf(sun.alpha)

  // 1. Directional cast shadow, stretched and shifted away from the sun.
  ellipse(r, shadowColor, cx + sun.dx, cy + sun.dy + .5, sw * .58 * sun.scaleX, 2 + sun.dy * .45, shadowAlpha * .72)
  ellipse(r, shadowColor, cx + sun.dx * .45, cy + .6, sw * .46 * sun.scaleX, 1.4, Math.min(.45, shadowAlpha + .12))

  // 2. Ground contact AO at the foot line.
  put(r, shadowColor, left - 1, cy, sw + 2, 2, .3)

  // 3. Low raised shelf: shaded front, flat foot, sunlit north lip.
  put(r, shade(footColor, -.3), left, cy - 1, sw, 2, .92)
  put(r, footColor, left, cy - 2, sw, 1, .95)
  if (sw >= 3) put(r, shade(footColor, .28), left + 1, cy - 2, sw - 2, 1, .9)
}

/**
 * 2.75D ground light pool for a streetlamp. Layers: wide banded falloff ->
 * crisp emissive core -> optional wet-sheen highlight (strength >= .6).
 */
export function lampPool(r: Ink, x: number, y: number, color: number, strength: number) {
  const s = alphaOf(strength)
  if (s <= 0 || !Number.isFinite(x) || !Number.isFinite(y)) return
  const cx = Math.round(x)
  const cy = Math.round(y)
  const rx = 6 + s * 14
  const ry = 2 + s * 4.5

  // Soft banded falloff: outer first, inner last, with elliptical perspective.
  for (let band = 0; band < 4; band++) {
    const t = 1 - band * .21
    ellipse(r, color, cx, cy, rx * t, ry * t, s * (.055 + band * .035))
  }
  // Crisp core directly under the lamp head, with a slightly offset warm centre.
  ellipse(r, shade(color, .35), cx, cy, 3 + s * 2, 1.2 + s * .6, s * .42)
  put(r, shade(color, .65), cx - 1, cy, Math.max(2, Math.round(2 + s * 2)), 1, s * .58)

  // Deterministic wet-sheen highlight on the near edge of strong pools.
  if (s >= .6) {
    const wide = Math.round(4 + s * 8)
    put(r, shade(color, .55), cx - wide, cy + 2, wide * 2, 1, s * .16)
    put(r, shade(color, .72), cx - (wide >> 1), cy + 3, Math.max(2, wide), 1, s * .12)
  }
}

/**
 * Depth cues for a neon sign: sun-driven mounting bracket shadow, ground
 * bounce halo, then the sign's shaded side face and underside lip.
 * `(x, y)` is the ground-foot anchor; `w` and `h` are the panel dimensions.
 */
export function signDepth(
  r: Ink,
  x: number,
  y: number,
  w: number,
  h: number,
  frame: number,
  glow: number,
  minutes = NOON,
) {
  const sw = dim(w, MAX_WIDTH)
  const sh = dim(h, MAX_HEIGHT)
  if (sw < 1 || sh < 1 || !Number.isFinite(x) || !Number.isFinite(y)) return
  const cx = Math.round(x)
  const cy = Math.round(y)
  const px = cx - (sw >> 1)
  const py = cy - 7 - sh
  const depth = sh >= 6 ? 2 : 1
  const sun = sunShadowOffset(minuteOf(minutes))

  // 1. Mounting bracket / post shadow cast on the ground.
  ellipse(r, AO, cx + sun.dx, cy + sun.dy + .5, sw * .45 * sun.scaleX, 1.8, alphaOf(sun.alpha) * .65)
  put(r, AO, cx - 1 + Math.round(sun.dx), cy - 7 + Math.round(sun.dy), 3, 7, .22)

  // 2. Emissive bounce halo pooling beneath the sign.
  ellipse(r, glow, cx, cy, Math.min(24, sw * .7), 2.4, .12)
  ellipse(r, glow, cx, cy - 1, Math.min(14, sw * .38), 1.4, .09)

  // 3. Side face, shaded underside and sunlit top lip of the panel.
  put(r, shade(frame, -.42), px + sw, py, depth, sh, .92)
  put(r, shade(frame, -.28), px, py + sh, sw + depth, 1, .82)
  put(r, shade(frame, .26), px, py, sw, 1, .85)
  put(r, shade(glow, -.12), px + sw + depth - 1, py + 1, 1, Math.max(1, sh - 2), .35)
}

/** Optional colour fields from `DECORATION_VARIANTS` used for subtle bounce light. */
export type DecorationPalette = Partial<Record<'glow' | 'accent' | 'secondary' | 'signal' | 'highlight', number>>

/**
 * Low-profile, nonblocking grounded depth for fixed colony decorations.
 * Supports the `DecorationId` footprints from `src/data/colony.ts` and falls
 * back to a generic post for unknown kinds.
 */
export function decorationDepth(r: Ink, x: number, y: number, kind: string, palette: DecorationPalette = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return
  const cx = Math.round(x)
  const cy = Math.round(y)
  const glow = palette.glow ?? palette.signal ?? palette.accent
  const rim = palette.highlight ?? palette.secondary ?? palette.accent

  // Footprints follow the contact bands in `art.ts:decorationArt`.
  let feet: number[]
  let span: number
  switch (kind) {
    case 'waylights': feet = [-14, 14]; span = 30; break
    case 'memorialPlanter': feet = [-10, 10]; span = 24; break
    case 'memoryBench': feet = [-10, 9]; span = 26; break
    case 'arkMemoryArch': feet = [-10, 10]; span = 28; break
    case 'seedTapestry': feet = [-11, 11]; span = 28; break
    case 'tideGlassLantern': feet = [0]; span = 12; break
    case 'beaconWindchime': feet = [0]; span = 12; break
    default: feet = [0]; span = 16; break
  }

  // 1. Ground contact AO: offset east/south for the noon sun, kept subtle.
  for (const dx of feet) ellipse(r, AO, cx + dx + 1, cy + 1, 3.5, 1.2, .22)
  put(r, AO, cx - (span >> 1) + 1, cy + 1, span, 1, .16)

  // 2. Thin raised base lip on the near edge.
  put(r, rim ?? shade(0x625a80, .2), cx - (span >> 1), cy, span, 1, .18)

  // 3. Optional low bounce halo for lit decorations.
  if (glow !== undefined && Number.isFinite(glow)) {
    for (const dx of feet) ellipse(r, glow, cx + dx, cy, 5.5, 1.6, .075)
  }
}
