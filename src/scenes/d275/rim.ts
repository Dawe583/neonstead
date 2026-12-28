import { sunShadowOffset } from '../depth'
import { disk, shade, type Ink } from '../pixels'

/** Upper bounds on emitted alpha so stacked bands never saturate a surface. */
export const MAX_RIM_ALPHA = 0.85
export const MAX_BOUNCE_ALPHA = 0.5
export const MAX_SPILL_ALPHA = 0.5

/** Bounded work budgets: no unbounded per-pixel blur or scanline loops. */
export const MAX_RIM_PIXELS = 128
export const MAX_HALO_RX = 40
export const MAX_HALO_RY = 12

export type RimSide = 'sun' | 'top' | 'left' | 'right' | 'bottom'

/** Coarse silhouette rows: '#' or '1' is solid, '.' / '0' / space is empty. */
export type Silhouette = readonly string[]

const finite = (v: number) => typeof v === 'number' && Number.isFinite(v)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const tint = (color: number) => shade(finite(color) ? Math.trunc(color) & 0xffffff : 0xfff4e0, .32)
const strengthOf = (strength: number) => finite(strength) ? clamp(strength, 0, 1) : 0

/**
 * Paints a 1px sun-facing rim highlight along a block or sprite edge.
 * 'sun' (default) lights the top-left corner used by 2.75D sprites; an explicit
 * side lights only that edge. Emits at most two rects.
 */
export function rimEdge(
  r: Ink,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  strength: number,
  side: RimSide = 'sun',
) {
  const alpha = strengthOf(strength) * MAX_RIM_ALPHA
  if (!finite(x) || !finite(y) || !finite(w) || !finite(h) || alpha <= 0) return
  const ix = Math.round(x)
  const iy = Math.round(y)
  const iw = Math.round(w)
  const ih = Math.round(h)
  if (iw <= 0 || ih <= 0) return
  const c = tint(color)

  if (side === 'top' || side === 'sun') r(c, ix, iy, iw, 1, alpha)
  if (side === 'bottom') r(c, ix, iy + ih - 1, iw, 1, alpha)
  if (side === 'left' || side === 'sun') {
    // Skip the shared corner so the top-left highlight is painted exactly once.
    const startY = side === 'sun' ? iy + 1 : iy
    const length = side === 'sun' ? ih - 1 : ih
    if (length > 0) r(c, ix, startY, 1, length, alpha * .7)
  }
  if (side === 'right') r(c, ix + iw - 1, iy, 1, ih, alpha)
}

/**
 * Highlights only the sun-facing edge pixels of a coarse silhouette mask.
 * The sun vector comes from sunShadowOffset(minutes), so dawn lights right-facing
 * edges, dusk lights left-facing edges, and high sun lights top-facing edges.
 * Pure and capped at MAX_RIM_PIXELS rects.
 */
export function rimPixels(
  r: Ink,
  silhouette: Silhouette,
  color: number,
  strength: number,
  minutes: number,
) {
  const alpha = strengthOf(strength) * MAX_RIM_ALPHA
  if (!Array.isArray(silhouette) || silhouette.length === 0 || alpha <= 0) return
  const sun = sunShadowOffset(finite(minutes) ? minutes : 750)
  // Shadow points away from the sun; low sun lights the opposite vertical silhouette edge.
  const horizontal = Math.abs(sun.dx) > 1.5 ? -Math.sign(sun.dx) : 0
  const c = tint(color)
  let painted = 0

  for (let y = 0; y < silhouette.length && painted < MAX_RIM_PIXELS; y++) {
    const row = silhouette[y]
    if (!row) continue
    for (let x = 0; x < row.length && painted < MAX_RIM_PIXELS; x++) {
      if (row[x] !== '#' && row[x] !== '1') continue
      const above = y === 0 ? undefined : silhouette[y - 1]?.[x]
      if (above !== '#' && above !== '1') {
        r(c, x, y, 1, 1, alpha)
        painted++
        continue
      }
      if (horizontal !== 0) {
        const nx = x + horizontal
        const side = nx < 0 || nx >= row.length ? undefined : row[nx]
        if (side !== '#' && side !== '1') {
          r(c, x, y, 1, 1, alpha * .7)
          painted++
        }
      }
    }
  }
}

/**
 * Paints a banded elliptical emissive bounce pool on the ground under a light.
 * Three nested disk bands stay inside the clamped ellipse bounds and emit at
 * most 3 * (2 * MAX_HALO_RY + 1) rects.
 */
export function bounceHalo(
  r: Ink,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: number,
  strength: number,
) {
  const alpha = strengthOf(strength)
  if (!finite(x) || !finite(y) || !finite(rx) || !finite(ry) || rx <= 0 || ry <= 0 || alpha <= 0) return
  const cx = Math.round(x)
  const cy = Math.round(y)
  const crx = Math.min(MAX_HALO_RX, Math.max(1, rx))
  const cry = Math.min(MAX_HALO_RY, Math.max(1, ry))
  const base = finite(color) ? Math.trunc(color) & 0xffffff : 0xfff4e0
  const bands: readonly [number, number][] = [[1, .12], [.72, .16], [.44, .22]]

  for (let i = 0; i < bands.length; i++) {
    const [scale, weight] = bands[i]
    disk(r, shade(base, i * .14), cx, cy,
      Math.max(1, Math.round(crx * scale)), Math.max(1, Math.round(cry * scale)),
      clamp(alpha * weight, 0, MAX_BOUNCE_ALPHA))
  }
}

/**
 * Paints a banded directional light spill rectangle just outside a lit window.
 * Bands are anchored on the window edge (top) and fade outward along +y;
 * every rect stays within (x, y, w, h) and at most 4 rects are emitted.
 */
export function windowSpill(
  r: Ink,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  strength: number,
) {
  const alpha = strengthOf(strength)
  if (!finite(x) || !finite(y) || !finite(w) || !finite(h) || alpha <= 0) return
  const ix = Math.round(x)
  const iy = Math.round(y)
  const iw = Math.round(w)
  const ih = Math.round(h)
  if (iw <= 0 || ih <= 0) return
  const base = finite(color) ? Math.trunc(color) & 0xffffff : 0xfff4e0

  for (let i = 0; i < 3; i++) {
    const t = i / 3
    const inset = Math.round(Math.min(iw * .2, 3) * t)
    const bw = Math.max(1, iw - inset * 2)
    const bh = Math.max(1, Math.round(ih * (1 - t * .55)))
    r(shade(base, i * .12), ix + inset, iy, bw, bh,
      clamp(alpha * (.12 + i * .07), 0, MAX_SPILL_ALPHA))
  }
  r(shade(base, .4), ix, iy, iw, 1, clamp(alpha * .28, 0, MAX_SPILL_ALPHA))
}
