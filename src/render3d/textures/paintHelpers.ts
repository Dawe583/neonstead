/**
 * L04 — canvas painting helpers shared by the procedural texture painters.
 *
 * Everything here is deterministic: callers supply a seeded `Rng` or integer
 * seeds. Tileability is a first-class concern — low-frequency structure uses
 * periodic noise (textureCore) and vector features near an edge are drawn
 * again at the wrapped offset (`wrapOffsets`), so seams disappear under
 * RepeatWrapping.
 */
import {
  clampByte,
  hash2,
  hexCss,
  mulberry32,
  type Rng,
} from './textureCore'

export type Ctx = CanvasRenderingContext2D
export type PaintFn = (ctx: Ctx, size: number, seed: number) => void

export const TAU = Math.PI * 2

export function rngFor(seed: number): Rng {
  return mulberry32(seed)
}

export function fillBase(ctx: Ctx, size: number, hex: number): void {
  ctx.fillStyle = hexCss(hex)
  ctx.fillRect(0, 0, size, size)
}

/** Replace every pixel from a callback. Returned alpha defaults to 255. */
export function pixelPass(
  ctx: Ctx,
  size: number,
  fn: (x: number, y: number) => [number, number, number, number?],
): void {
  const image = ctx.createImageData(size, size)
  const d = image.data
  let p = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = fn(x, y)
      d[p++] = clampByte(c[0])
      d[p++] = clampByte(c[1])
      d[p++] = clampByte(c[2])
      d[p++] = c[3] === undefined ? 255 : clampByte(c[3])
    }
  }
  ctx.putImageData(image, 0, 0)
}

/** Add deterministic per-pixel luminance grain over the current image. */
export function applyGrain(ctx: Ctx, size: number, seed: number, amount: number): void {
  const image = ctx.getImageData(0, 0, size, size)
  const d = image.data
  let p = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = (hash2(x, y, seed) - 0.5) * 2 * amount
      d[p] = clampByte(d[p] + n)
      d[p + 1] = clampByte(d[p + 1] + n)
      d[p + 2] = clampByte(d[p + 2] + n)
      p += 4
    }
  }
  ctx.putImageData(image, 0, 0)
}

export interface Offset {
  ox: number
  oy: number
}

/**
 * Offsets at which a feature centred at (x,y) with `reach` must be drawn so
 * its clipped edge portion wraps to the opposite side of the tile. The base
 * offset (0,0) is always first.
 */
export function wrapOffsets(x: number, y: number, reach: number, size: number): Offset[] {
  const xs = [0]
  if (x - reach < 0) xs.push(size)
  if (x + reach > size) xs.push(-size)
  const ys = [0]
  if (y - reach < 0) ys.push(size)
  if (y + reach > size) ys.push(-size)
  const out: Offset[] = []
  for (const ox of xs) for (const oy of ys) out.push({ ox, oy })
  return out
}

/** Filled circle speckles in a palette of colours, with wrapped edges. */
export function speckle(
  ctx: Ctx,
  size: number,
  rng: Rng,
  count: number,
  colors: readonly number[],
  rMin: number,
  rMax: number,
  aMin: number,
  aMax: number,
): void {
  for (let i = 0; i < count; i++) {
    const x = rng.range(0, size)
    const y = rng.range(0, size)
    const r = rng.range(rMin, rMax)
    const color = rng.pick(colors)
    const alpha = rng.range(aMin, aMax)
    ctx.fillStyle = hexCss(color, alpha)
    for (const o of wrapOffsets(x, y, r + 1, size)) {
      ctx.beginPath()
      ctx.arc(x + o.ox, y + o.oy, r, 0, TAU)
      ctx.fill()
    }
  }
}

/** One soft radial blotch. */
export function blotch(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  color: number,
  alpha: number,
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, hexCss(color, alpha))
  g.addColorStop(1, hexCss(color, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
}

/** Many soft blotches with wrapped edges (broad tonal variation). */
export function randomBlotches(
  ctx: Ctx,
  size: number,
  rng: Rng,
  count: number,
  rMinFrac: number,
  rMaxFrac: number,
  colors: readonly number[],
  aMin: number,
  aMax: number,
): void {
  for (let i = 0; i < count; i++) {
    const x = rng.range(0, size)
    const y = rng.range(0, size)
    const r = size * rng.range(rMinFrac, rMaxFrac)
    const color = rng.pick(colors)
    const alpha = rng.range(aMin, aMax)
    for (const o of wrapOffsets(x, y, r, size)) {
      blotch(ctx, x + o.ox, y + o.oy, r, color, alpha)
    }
  }
}

/** Trace a horizontally-running periodic wavy line (integer cycles wrap in x). */
export function traceHWave(
  ctx: Ctx,
  size: number,
  y: number,
  amp: number,
  cycles: number,
  phase: number,
  segments = 96,
): void {
  ctx.beginPath()
  for (let i = 0; i <= segments; i++) {
    const x = (i / segments) * size
    const yy =
      y +
      Math.sin((x / size) * TAU * cycles + phase) * amp +
      Math.sin((x / size) * TAU * cycles * 2 + phase * 1.7) * amp * 0.28
    if (i === 0) ctx.moveTo(x, yy)
    else ctx.lineTo(x, yy)
  }
}

/** Trace a vertically-running periodic wavy line (integer cycles wrap in y). */
export function traceVWave(
  ctx: Ctx,
  size: number,
  x: number,
  amp: number,
  cycles: number,
  phase: number,
  segments = 96,
): void {
  ctx.beginPath()
  for (let i = 0; i <= segments; i++) {
    const y = (i / segments) * size
    const xx =
      x +
      Math.sin((y / size) * TAU * cycles + phase) * amp +
      Math.sin((y / size) * TAU * cycles * 3 + phase * 0.6) * amp * 0.22
    if (i === 0) ctx.moveTo(xx, y)
    else ctx.lineTo(xx, y)
  }
}

/** Draw a small metal rivet with a lit upper-left rim. */
export function rivet(ctx: Ctx, x: number, y: number, r: number): void {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r)
  g.addColorStop(0, 'rgba(255,238,214,0.95)')
  g.addColorStop(0.45, 'rgba(168,120,84,0.9)')
  g.addColorStop(1, 'rgba(46,28,18,0.95)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
}

export function rivetWrapped(ctx: Ctx, size: number, x: number, y: number, r: number): void {
  for (const o of wrapOffsets(x, y, r + 1, size)) rivet(ctx, x + o.ox, y + o.oy, r)
}

/** Rounded-rectangle path (works on every canvas implementation). */
export function roundedRectPath(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

/** A single stylized leaf (filled ellipse + faint vein). */
export function leaf(
  ctx: Ctx,
  x: number,
  y: number,
  len: number,
  width: number,
  angle: number,
  color: number,
  alpha = 1,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = hexCss(color, alpha)
  ctx.beginPath()
  ctx.ellipse(0, 0, len / 2, width / 2, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = 'rgba(18,38,26,0.28)'
  ctx.lineWidth = Math.max(0.75, width * 0.1)
  ctx.beginPath()
  ctx.moveTo(-len * 0.32, 0)
  ctx.lineTo(len * 0.34, 0)
  ctx.stroke()
  ctx.restore()
}

export interface CrackOptions {
  segments?: number
  step?: number
  width?: number
  color?: string
  angle?: number
}

/** Jagged random-walk crack, wrapped at tile edges. */
export function paintCrack(
  ctx: Ctx,
  size: number,
  rng: Rng,
  x: number,
  y: number,
  opts: CrackOptions = {},
): void {
  const segments = opts.segments ?? 7
  const step = opts.step ?? 14
  const width = opts.width ?? 1.6
  const color = opts.color ?? 'rgba(26,20,30,0.55)'
  const pts: Array<[number, number]> = [[x, y]]
  let cx = x
  let cy = y
  let angle = opts.angle ?? rng.range(0, TAU)
  for (let i = 0; i < segments; i++) {
    angle += rng.range(-0.8, 0.8)
    cx += Math.cos(angle) * step * rng.range(0.6, 1.3)
    cy += Math.sin(angle) * step * rng.range(0.6, 1.3)
    pts.push([cx, cy])
  }
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [px, py] of pts) {
    minX = Math.min(minX, px)
    maxX = Math.max(maxX, px)
    minY = Math.min(minY, py)
    maxY = Math.max(maxY, py)
  }
  const mx = (minX + maxX) / 2
  const my = (minY + maxY) / 2
  const reach = Math.max(maxX - minX, maxY - minY) / 2 + 8
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const o of wrapOffsets(mx, my, reach, size)) {
    ctx.beginPath()
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px + o.ox, py + o.oy)
      else ctx.lineTo(px + o.ox, py + o.oy)
    })
    ctx.stroke()
  }
}

/** Vertical soft streak (rain/grime), wrapped on both axes. */
export function verticalStreak(
  ctx: Ctx,
  size: number,
  x: number,
  y: number,
  len: number,
  width: number,
  color: number,
  alpha: number,
): void {
  // Reach covers the whole segment so streaks crossing any edge get a
  // translated wrapped copy; the gradient is built inside the transform.
  for (const o of wrapOffsets(x, y + len / 2, len / 2 + width + 4, size)) {
    ctx.save()
    ctx.translate(o.ox, o.oy)
    const g = ctx.createLinearGradient(0, y, 0, y + len)
    g.addColorStop(0, hexCss(color, 0))
    g.addColorStop(0.25, hexCss(color, alpha))
    g.addColorStop(1, hexCss(color, 0))
    ctx.strokeStyle = g
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x, y + len)
    ctx.stroke()
    ctx.restore()
  }
}
