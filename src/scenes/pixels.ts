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
    const offset = (y * w + x) * 4
    if (solid(x, y)) {
      // Bake a warm key and violet bounce into exposed edges before outlining.
      const sun = !solid(x, y - 1) && !solid(x - 1, y)
      const rim = !solid(x - 1, y) || !solid(x, y - 1)
      if (rim || !solid(x + 1, y)) {
        const rgb = d[offset] << 16 | d[offset + 1] << 8 | d[offset + 2]
        const lit = mix(rgb, rim ? 0xffd69a : 0x645396, sun ? .34 : rim ? .16 : .19)
        d[offset] = lit >> 16
        d[offset + 1] = lit >> 8 & 255
        d[offset + 2] = lit & 255
      }
      continue
    }
    if (d[offset + 3] > 0) continue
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
  disk(r, 0x140e1e, x, y, rx, ry, .18)
  disk(r, 0x140e1e, x + 2, y + 1, Math.max(1, rx - 3), Math.max(1, ry - 1), .22)
  disk(r, 0x140e1e, x + 5, y + 2, Math.max(1, rx - 6), Math.max(1, ry - 2), .12)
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
