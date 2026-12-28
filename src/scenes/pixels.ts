import type Phaser from 'phaser'

export type Ink = (color: number, x: number, y: number, w: number, h: number, alpha?: number) => void

export const OUTLINE = 0x1d1826

export function rgba(color: number, alpha = 1) {
  return `rgba(${color >> 16 & 255},${color >> 8 & 255},${color & 255},${alpha})`
}

export function mix(a: number, b: number, t: number) {
  const c = (shift: number) => Math.round((a >> shift & 255) + ((b >> shift & 255) - (a >> shift & 255)) * t)
  return c(16) << 16 | c(8) << 8 | c(0)
}

export const shade = (color: number, t: number) => t < 0 ? mix(color, 0x140f1e, -t) : mix(color, 0xfff4e0, t)

export function canvasInk(ctx: CanvasRenderingContext2D, ox: number, oy: number): Ink {
  return (color, x, y, w, h, alpha = 1) => {
    ctx.fillStyle = rgba(color, alpha)
    ctx.fillRect(ox + x, oy + y, w, h)
  }
}

export function disk(r: Ink, color: number, cx: number, cy: number, rx: number, ry = rx, alpha = 1) {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + .5)) ** 2)))
    if (half > 0) r(color, cx - half, cy + y, half * 2, 1, alpha)
  }
}

export function hash(x: number, y: number, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed + 1, 1274126177)
  h = Math.imul(h ^ h >>> 13, 1103515245)
  return ((h ^ h >>> 16) >>> 0) / 4294967296
}

export function valueNoise(x: number, y: number, seed = 0) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy, seed)
  const b = hash(ix + 1, iy, seed)
  const c = hash(ix, iy + 1, seed)
  const d = hash(ix + 1, iy + 1, seed)
  return a + (b - a) * sx + (c - a + (d - c - b + a) * sx) * sy
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16

function addOutline(ctx: CanvasRenderingContext2D, w: number, h: number, color: number) {
  const image = ctx.getImageData(0, 0, w, h)
  const d = image.data
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 170
  const marks: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 0) continue
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) marks.push(y * w + x)
  }
  for (const i of marks) {
    d[i * 4] = color >> 16 & 255
    d[i * 4 + 1] = color >> 8 & 255
    d[i * 4 + 2] = color & 255
    d[i * 4 + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
}


export function directionalShadow(r: Ink, x: number, y: number, rx: number, ry: number) {
  // Snap to whole pixels so sprites with odd widths keep a crisp, unblurred shadow.
  const cx = Math.round(x), cy = Math.round(y)
  disk(r, 0x140e1e, cx, cy, rx, ry, .18)
  disk(r, 0x140e1e, cx + 2, cy + 1, Math.max(1, rx - 3), Math.max(1, ry - 1), .22)
  disk(r, 0x140e1e, cx + 5, cy + 2, Math.max(1, rx - 6), Math.max(1, ry - 2), .12)
}

export type SpriteOptions = { outline?: boolean; shadow?: [number, number, number, number] }

/** Paints a canvas texture once. Drawing coordinates are relative to the anchor (ax, ay). */
export function paint(scene: Phaser.Scene, key: string, w: number, h: number, ax: number, ay: number,
  draw: (r: Ink, ctx: CanvasRenderingContext2D) => void, options: SpriteOptions = {}) {
  if (scene.textures.exists(key)) return key
  const texture = scene.textures.createCanvas(key, w, h)!
  const ctx = texture.getContext()
  draw(canvasInk(ctx, ax, ay), ctx)
  if (options.outline !== false) addOutline(ctx, w, h, OUTLINE)
  if (options.shadow) {
    const [x, y, rx, ry] = options.shadow
    ctx.globalCompositeOperation = 'destination-over'
    directionalShadow(canvasInk(ctx, ax, ay), x, y, rx, ry)
    ctx.globalCompositeOperation = 'source-over'
  }
  texture.refresh()
  return key
}

/** Bounded alpha for rgba(); non-finite values collapse to 0. */
export function clampAlpha(a: number) {
  return Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 0
}

function intRect(x: number, y: number, w: number, h: number): [number, number, number, number] {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) return [0, 0, 0, 0]
  const x0 = Math.round(x)
  const y0 = Math.round(y)
  return [x0, y0, Math.round(x + w) - x0, Math.round(y + h) - y0]
}

/** Integer, clamped-alpha rect; skips subpixel, non-positive, and fully transparent rects. */
export function pixelRect(r: Ink, color: number, x: number, y: number, w: number, h: number, alpha = 1) {
  const [x0, y0, w0, h0] = intRect(x, y, w, h)
  const a = clampAlpha(alpha)
  if (w0 <= 0 || h0 <= 0 || a <= 0) return
  r(color, x0, y0, w0, h0, a)
}

/** Scanline ellipse with optional discrete radial alpha bands (bands = 1 is solid). */
export function ellipseInk(r: Ink, color: number, cx: number, cy: number, rx: number, ry: number,
  alpha = 1, bands = 1) {
  const ax = Math.floor(rx + .5)
  const ay = Math.floor(ry + .5)
  const a = clampAlpha(alpha)
  const n = Math.max(1, Math.floor(Number.isFinite(bands) ? bands : 1))
  if (ax <= 0 || ay <= 0 || a <= 0 || !Number.isFinite(rx) || !Number.isFinite(ry)
    || !Number.isFinite(cx) || !Number.isFinite(cy)) return
  const x0 = Math.round(cx)
  const y0 = Math.round(cy)
  for (let dy = -ay; dy <= ay; dy++) {
    const ny = dy / (ay + .5)
    const y2 = ny * ny
    if (y2 >= 1) continue
    const half = Math.floor((ax + .5) * Math.sqrt(1 - y2))
    let runStart = -half
    let runAlpha = -1
    const flush = (end: number) => {
      if (runStart <= end && runAlpha > 0) pixelRect(r, color, x0 + runStart, y0 + dy, end - runStart + 1, 1, runAlpha)
    }
    for (let dx = -half; dx <= half; dx++) {
      const q = Math.sqrt((dx / (ax + .5)) ** 2 + y2)
      const band = Math.min(n - 1, Math.floor((1 - q) * n))
      const bandAlpha = a * (band + 1) / n
      if (bandAlpha !== runAlpha) {
        flush(dx - 1)
        runStart = dx
        runAlpha = bandAlpha
      }
    }
    flush(half)
  }
}

/** Ordered 4x4 Bayer dither inside an ellipse; seed shifts the pattern phase deterministically. */
export function ditheredEllipse(r: Ink, color: number, cx: number, cy: number, rx: number, ry: number,
  density = .5, seed = 0) {
  const ax = Math.floor(rx + .5)
  const ay = Math.floor(ry + .5)
  const d = clampAlpha(density)
  if (ax <= 0 || ay <= 0 || d <= 0 || !Number.isFinite(rx) || !Number.isFinite(ry)
    || !Number.isFinite(cx) || !Number.isFinite(cy)) return
  const x0 = Math.round(cx)
  const y0 = Math.round(cy)
  const ox = Math.imul(seed | 0, 3)
  const oy = Math.imul(seed | 0, 5)
  for (let dy = -ay; dy <= ay; dy++) {
    const ny = dy / (ay + .5)
    const y2 = ny * ny
    if (y2 >= 1) continue
    const half = Math.floor((ax + .5) * Math.sqrt(1 - y2))
    for (let dx = -half; dx <= half; dx++) {
      if (bayer(dx + ox, dy + oy) >= d) continue
      pixelRect(r, color, x0 + dx, y0 + dy, 1, 1, 1)
    }
  }
}

/** Non-overlapping 1px rectangular border. */
export function rectOutline(r: Ink, color: number, x: number, y: number, w: number, h: number, alpha = 1) {
  const [x0, y0, w0, h0] = intRect(x, y, w, h)
  if (w0 <= 0 || h0 <= 0) return
  if (w0 === 1 || h0 === 1) {
    pixelRect(r, color, x0, y0, w0, h0, alpha)
    return
  }
  pixelRect(r, color, x0, y0, w0, 1, alpha)
  pixelRect(r, color, x0, y0 + h0 - 1, w0, 1, alpha)
  pixelRect(r, color, x0, y0 + 1, 1, h0 - 2, alpha)
  pixelRect(r, color, x0 + w0 - 1, y0 + 1, 1, h0 - 2, alpha)
}

/** Crisp 1px pixel bevel: light top/left, dark bottom/right, base interior; no overlapping draws. */
export function bevelBox(r: Ink, x: number, y: number, w: number, h: number,
  base: number, light: number, dark: number, alpha = 1) {
  const [x0, y0, w0, h0] = intRect(x, y, w, h)
  if (w0 <= 0 || h0 <= 0) return
  if (w0 === 1 || h0 === 1) {
    pixelRect(r, base, x0, y0, w0, h0, alpha)
    return
  }
  pixelRect(r, base, x0 + 1, y0 + 1, w0 - 2, h0 - 2, alpha)
  pixelRect(r, light, x0, y0, w0, 1, alpha)
  pixelRect(r, light, x0, y0 + 1, 1, h0 - 2, alpha)
  pixelRect(r, dark, x0, y0 + h0 - 1, w0, 1, alpha)
  pixelRect(r, dark, x0 + w0 - 1, y0 + 1, 1, h0 - 2, alpha)
}

/** Grounded rectangular shadow: banded rows taper inward and fade away from the caster. */
export function capShadowRect(r: Ink, x: number, y: number, w: number, h: number, alpha = .18, color = 0x140e1e) {
  const [x0, y0, w0, h0] = intRect(x, y, w, h)
  const a = clampAlpha(alpha)
  if (w0 <= 0 || h0 <= 0 || a <= 0) return
  for (let i = 0; i < h0; i++) {
    const t = (i + 1) / h0
    const inset = Math.floor(t * Math.min(w0 / 2, h0))
    const rw = w0 - inset * 2
    if (rw <= 0) continue
    pixelRect(r, color, x0 + inset, y0 + i, rw, 1, a * (1 - t * .75))
  }
}
