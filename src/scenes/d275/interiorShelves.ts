import { bayer, hash, shade } from '../pixels'
import type { Ink } from '../pixels'

/** Bounded integer painter: every rect stays inside the caller's box with alpha in (0, 1]. */
function painter(r: Ink, x: number, y: number, w: number, h: number) {
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null
  const left = Math.round(x)
  const top = Math.round(y)
  const right = Math.round(x + w)
  const bottom = Math.round(y + h)
  return (color: number, dx: number, dy: number, rw: number, rh: number, alpha = 1) => {
    if (!(rw > 0) || !(rh > 0)) return
    const a = Math.max(0, Math.min(1, alpha))
    if (!(a > 0)) return
    const ax = Math.max(left, Math.min(right, left + Math.round(dx)))
    const ay = Math.max(top, Math.min(bottom, top + Math.round(dy)))
    const bx = Math.max(left, Math.min(right, left + Math.round(dx + rw)))
    const by = Math.max(top, Math.min(bottom, top + Math.round(dy + rh)))
    if (bx > ax && by > ay) r(color, ax, ay, bx - ax, by - ay, a)
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** Floor-wall joint and staggered tile-seam occlusion, kept to restrained alpha. */
export function floorJointAO(r: Ink, x: number, y: number, w: number, h: number, color: number) {
  const p = painter(r, x, y, w, h)
  if (!p) return
  const ao = shade(color, -.58)
  const lit = shade(color, .12)

  // Wall-to-floor joint along the north edge, softened by a Bayer fringe.
  p(ao, 0, 0, w, 1, .30)
  p(ao, 0, 1, w, 2, .15)
  for (let i = 0; i < w; i += 2) {
    if (bayer(i, 3) < .55) p(ao, i, 3, 1, 1, .07)
  }
  // Side wall joints and darker corners where the joints meet.
  const side = Math.min(3, Math.max(1, Math.floor(w / 12)))
  for (let i = 0; i < side; i++) {
    const a = .16 / (i + 1)
    p(ao, i, 0, 1, h, a)
    p(ao, w - 1 - i, 0, 1, h, a)
  }
  p(ao, 0, 0, Math.min(5, w), Math.min(4, h), .10)
  p(ao, Math.max(0, w - 5), 0, Math.min(5, w), Math.min(4, h), .10)

  // Staggered tile seams with a faint catch-light on the lower lip.
  const step = 12
  const span = 18
  for (let row = 0, sy = step; sy < h; row++, sy += step) {
    p(ao, 0, sy, w, 1, .13)
    p(lit, 0, sy + 1, w, 1, .05)
    const seamH = Math.min(step - 1, h - sy - 1)
    const offset = (row * 7) % span
    for (let sx = offset - span; sx < w; sx += span) {
      if (sx >= 0) p(ao, sx, sy + 1, 1, seamH, .10)
    }
  }
}

/** Slanted, dithered daylight bands cast from a window onto the floor. */
export function daylightPool(r: Ink, x: number, y: number, w: number, h: number, color: number, strength = 1) {
  const p = painter(r, x, y, w, h)
  if (!p) return
  const power = clamp(Number.isFinite(strength) ? strength : 0, 0, 1)
  if (!(power > 0)) return

  const band = 2
  for (let dy = 0; dy < h; dy += band) {
    const fade = Math.max(0, 1 - dy / Math.max(1, h) * .85)
    const slant = Math.round(dy * .25)
    const inset = Math.round(dy * .08)
    const width = w - slant - inset
    if (width <= 0) continue
    const raw = .16 * power * fade
    const level = Math.floor(raw * 8 + bayer(0, dy >> 1)) / 8
    if (!(level > 0)) continue
    const bh = Math.min(band, h - dy)
    p(color, slant, dy, width, bh, level)
    // Dithered fringe on the leading and trailing edges of the trapezoid.
    for (let i = 0; i < width; i += 3) {
      if (bayer(slant + i, dy) < .45) p(color, slant + i, dy + bh, 2, 1, level * .45)
    }
    if (slant > 0 && bayer(slant, dy + 1) < .6) p(color, slant - 1, dy, 1, 1, level * .35)
  }
}

/** 3/4 view shelf/cabinet: slanted top face, front and side faces, shelf bays, contact shadow. */
export function furnitureShelf(r: Ink, x: number, y: number, w: number, h: number, base: number, minutes?: number) {
  const p = painter(r, x, y, w, h)
  if (!p) return
  const day = .5 + .5 * Math.cos(((minutes ?? 720) - 720) / 1440 * Math.PI * 2)
  const shadow = shade(base, -.62)
  const foot = 2
  const d = clamp(Math.round(h * .22), 2, 6)
  const s = clamp(Math.round(w * .12), 2, 7)
  const bodyH = Math.max(0, h - foot)
  const frontW = Math.max(0, w - s)

  // Contact shadow along the base, inside the bounding box.
  p(shadow, 1, h - 2, Math.max(0, w - 2), 2, .26)
  p(shadow, 0, h - 3, w, 1, .12)

  // Right side face, sloping back to the top-right corner.
  for (let j = 0; j < d; j++) {
    const edge = Math.round(w - s * j / d)
    p(shade(base, -.28 - day * .08), edge, j, w - edge, 1)
  }
  p(shade(base, -.28 - day * .08), frontW, d, s, Math.max(0, bodyH - d))

  // Slanted top face with a subtle time-of-day highlight.
  for (let j = 0; j < d; j++) {
    const shift = Math.round(s * (1 - j / d))
    p(shade(base, .18 + day * .12 - j * .03), shift, j, frontW, 1)
  }
  p(shade(base, .36 + day * .12), Math.min(s, w - 1), 0, Math.max(0, frontW - 1), 1)

  // Front face, bevels and shelf bays.
  if (bodyH > d) {
    p(shade(base, -.08), 0, d, frontW, bodyH - d)
    p(shade(base, .16), 0, d, 1, bodyH - d)
    p(shade(base, .14), 0, d, frontW, 1)
    p(shade(base, -.24), 0, bodyH - 1, frontW, 1)

    const top = d + 2
    const bottom = bodyH - 2
    for (let sy = top; sy + 4 <= bottom; sy += 9) {
      const cellH = Math.min(7, bottom - sy)
      const cellW = frontW - 4
      if (cellW <= 0) break
      p(shadow, 2, sy, cellW, cellH)
      p(shade(base, -.44), 2, sy, cellW, 1)
      const count = Math.max(1, Math.floor(cellW / 7))
      for (let i = 0; i < count; i++) {
        const bx = 3 + i * 7 + (hash(i, sy, 77) > .6 ? 1 : 0)
        const bh = 2 + Math.floor(hash(sy, i, 19) * Math.max(1, cellH - 3))
        if (bx + 3 > frontW - 1) continue
        p(shade(base, .22 + (i % 2) * .10), bx, sy + cellH - bh, 3, bh)
        p(shade(base, .48), bx, sy + cellH - bh, 3, 1)
      }
      p(shade(base, .12), 1, sy + cellH, Math.max(0, frontW - 2), 1)
    }
  }
}

/** Console bevel, recessed screen, rim light and emitter bounce for active stations. */
export function consoleDepth(r: Ink, x: number, y: number, w: number, h: number, accent: number, active: boolean) {
  const p = painter(r, x, y, w, h)
  if (!p) return
  const body = shade(accent, -.60)
  const shadow = shade(accent, -.76)
  const foot = 2
  const bodyH = Math.max(0, h - foot)
  const d = clamp(Math.round(h * .14), 2, 4)
  const s = clamp(Math.round(w * .10), 2, 6)

  // Contact shadow and housing bevel.
  p(shadow, 1, h - 2, Math.max(0, w - 2), 2, .28)
  p(body, 0, d, w, Math.max(0, bodyH - d))
  for (let j = 0; j < d; j++) {
    const shift = Math.round(s * (1 - j / d))
    p(shade(body, .18 + (active ? .08 : 0)), shift, j, Math.max(0, w - s), 1)
  }
  p(shade(body, .34), s, 0, Math.max(0, w - s - 1), 1)
  p(shade(body, .22), 0, d, 1, Math.max(0, bodyH - d))
  p(shade(body, -.26), 0, bodyH - 1, w, 1)

  // Recessed screen.
  const m = clamp(Math.round(w * .10), 3, 8)
  const sw = w - 2 * m
  const sh = clamp(Math.round(h * .30), 4, Math.max(4, bodyH - d - 4))
  const sy = d + 1
  if (sw > 0 && sh > 0 && sy + sh <= bodyH) {
    p(shadow, m - 1, sy - 1, sw + 2, sh + 2)
    p(shade(accent, active ? -.36 : -.66), m, sy, sw, sh)
    p(accent, m, sy, sw, 1, active ? .68 : .16)
    p(accent, m, sy, 1, sh, active ? .55 : .14)
    p(shade(accent, .55), m + 1, sy + 1, Math.max(0, sw - 2), 1, active ? .45 : .12)
    if (active) {
      for (let i = 0; i < sw; i += 4) {
        const bar = 2 + Math.floor(hash(i, sy, 91) * Math.max(1, sh - 4))
        p(accent, m + i, sy + sh - 1 - bar, 2, bar, .78)
        p(shade(accent, .6), m + i, sy + sh - 1 - bar, 2, 1, .85)
      }
    }
  }

  // Key strip and emitter.
  const keysY = sy + sh + 2
  if (keysY < bodyH - 1) {
    for (let kx = m; kx < w - m - 2; kx += 7) {
      p(shadow, kx, keysY, 5, 3)
      p(active && kx % 2 === m % 2 ? accent : shade(body, .30), kx + 1, keysY + 1, 3, 1, active ? .72 : .35)
    }
  }
  const ex = Math.max(0, w - m - 4)
  const ey = Math.max(0, bodyH - 3)
  p(shadow, ex, ey, 4, 3)
  p(active ? accent : shade(body, .25), ex + 1, ey + 1, 2, 1, active ? .92 : .28)
  if (active) {
    // Rim light on the top lip plus warm emitter bounce onto the housing and floor.
    p(shade(accent, .55), 0, d, w, 1, .38)
    p(accent, ex - 2, ey - 1, 8, 4, .12)
    p(accent, Math.max(0, ex - 6), h - 2, Math.min(12, w), 2, .16)
    p(shade(accent, .45), m + 1, sy + sh + 1, Math.max(0, sw - 2), 1, .20)
  }
}
