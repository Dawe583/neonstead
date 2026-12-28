import { sunShadowOffset } from '../scenes/depth'

export type RGBA = readonly [number, number, number, number]

/**
 * Canonical game minute (13:30) used for baked actor/portrait shading.
 * It shares the single sun vector from depth.ts:sunShadowOffset: shadows fall
 * south-east, so the north-west sun lights top-left edges consistently with
 * the dynamic lights in ColonyScene.
 */
export const BAKED_LIGHT_MINUTE = 810
const bakedSun = sunShadowOffset(BAKED_LIGHT_MINUTE)
export const BAKED_SUN_VECTOR = { x: -bakedSun.dx, y: -bakedSun.dy } as const
export const BAKED_SHADOW_OFFSET = { dx: bakedSun.dx, dy: bakedSun.dy } as const
/** Upper bound on every baked contact-shadow alpha (matches d275/shadow.ts). */
export const MAX_BAKED_SHADOW_ALPHA = 0.5

const sunLength = Math.hypot(BAKED_SUN_VECTOR.x, BAKED_SUN_VECTOR.y) || 1
const SUN_X = BAKED_SUN_VECTOR.x / sunLength // negative: sun is to the west
const SUN_Y = BAKED_SUN_VECTOR.y / sunLength // negative: sun is to the north
const RIM_TINT: RGBA = [255, 244, 224, 255]
const AO_TINT: RGBA = [20, 15, 30, 255]

export function hexToRgba(hex: string, alpha = 255): RGBA {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex
  const n = parseInt(clean, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha]
}

export function mixRgba(a: RGBA, b: RGBA, t: number): RGBA {
  const u = 1 - t
  return [
    Math.round(a[0] * u + b[0] * t),
    Math.round(a[1] * u + b[1] * t),
    Math.round(a[2] * u + b[2] * t),
    Math.round(a[3] * u + b[3] * t),
  ]
}

export interface ColorRamp {
  dark: string
  shadow: string
  mid: string
  light: string
  spec: string
}

const OUTLINE_TINT: RGBA = [26, 20, 36, 255]

/**
 * Integer pixel buffer with selective colored outlines and crisp primitives.
 * Renders deterministically to a 2D canvas without subpixel blur.
 */
export class PixelCanvas {
  readonly data: Uint8ClampedArray

  constructor(readonly width: number, readonly height: number) {
    this.data = new Uint8ClampedArray(width * height * 4)
  }

  private idx(x: number, y: number) {
    return (y * this.width + x) * 4
  }

  inBounds(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height
  }

  get(x: number, y: number): RGBA {
    if (!this.inBounds(x, y)) return [0, 0, 0, 0]
    const i = this.idx(x, y)
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]]
  }

  px(x: number, y: number, color: string | RGBA, alpha = 255) {
    const xi = Math.round(x)
    const yi = Math.round(y)
    if (!this.inBounds(xi, yi)) return
    const c = typeof color === 'string' ? hexToRgba(color, alpha) : color
    const i = this.idx(xi, yi)
    if (c[3] >= 255) {
      this.data[i] = c[0]
      this.data[i + 1] = c[1]
      this.data[i + 2] = c[2]
      this.data[i + 3] = 255
      return
    }
    if (c[3] <= 0) return
    const sa = c[3] / 255
    const da = this.data[i + 3] / 255
    const outA = sa + da * (1 - sa)
    if (outA <= 0) return
    this.data[i] = Math.round((c[0] * sa + this.data[i] * da * (1 - sa)) / outA)
    this.data[i + 1] = Math.round((c[1] * sa + this.data[i + 1] * da * (1 - sa)) / outA)
    this.data[i + 2] = Math.round((c[2] * sa + this.data[i + 2] * da * (1 - sa)) / outA)
    this.data[i + 3] = Math.round(outA * 255)
  }

  rect(x: number, y: number, w: number, h: number, color: string | RGBA, alpha = 255) {
    const c = typeof color === 'string' ? hexToRgba(color, alpha) : color
    const x0 = Math.round(x)
    const y0 = Math.round(y)
    const x1 = x0 + Math.round(w)
    const y1 = y0 + Math.round(h)
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) this.px(px, py, c)
    }
  }

  /** Beveled shaded band: north-west key light on top/left, ambient occlusion on bottom/right. */
  shadedRect(x: number, y: number, w: number, h: number, ramp: Pick<ColorRamp, 'shadow' | 'mid' | 'light'>) {
    const x0 = Math.round(x)
    const y0 = Math.round(y)
    const rw = Math.round(w)
    const rh = Math.round(h)
    if (rw <= 0 || rh <= 0) return
    this.rect(x0, y0, rw, rh, ramp.mid)
    if (rw >= 3 && rh >= 3) {
      // Subtle top-lip rim light from the same north-west sun vector
      this.rect(x0, y0, rw, 1, ramp.light, 120)
    }
    if (rw >= 3) {
      this.rect(x0, y0, 1, rh, ramp.light)
      this.rect(x0 + rw - 1, y0, 1, rh, ramp.shadow)
    }
    if (rh >= 3) {
      this.rect(x0, y0 + rh - 1, rw, 1, ramp.shadow)
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: string | RGBA, alpha = 255) {
    const c = typeof color === 'string' ? hexToRgba(color, alpha) : color
    const minX = Math.floor(cx - rx)
    const maxX = Math.ceil(cx + rx)
    const minY = Math.floor(cy - ry)
    const maxY = Math.ceil(cy + ry)
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = (px - cx) / rx
        const dy = (py - cy) / ry
        if (dx * dx + dy * dy <= 1) this.px(px, py, c)
      }
    }
  }

  /** Shaded sphere/oval lit from the canonical north-west sun vector. */
  shadedEllipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    ramp: Pick<ColorRamp, 'dark' | 'shadow' | 'mid' | 'light'>,
  ) {
    const dark = hexToRgba(ramp.dark)
    const shadow = hexToRgba(ramp.shadow)
    const mid = hexToRgba(ramp.mid)
    const light = hexToRgba(ramp.light)
    const minX = Math.floor(cx - rx)
    const maxX = Math.ceil(cx + rx)
    const minY = Math.floor(cy - ry)
    const maxY = Math.ceil(cy + ry)
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = (px - cx) / rx
        const dy = (py - cy) / ry
        if (dx * dx + dy * dy > 1) continue
        // Distance away from the sun: negative is sunlit (top-left), positive shadowed.
        const n = -dx * SUN_X - dy * SUN_Y
        if (n < -0.35) this.px(px, py, light)
        else if (n < 0.35) this.px(px, py, mid)
        else if (n < 0.72) this.px(px, py, shadow)
        else this.px(px, py, dark)
      }
    }
  }

  /**
   * Baked elliptical contact shadow: layered penumbra offset along the sun
   * vector, with alpha bounded to MAX_BAKED_SHADOW_ALPHA. Fixed scanlines only.
   */
  contactShadow(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color = '#140e1e',
    alpha = 0.3,
    offset: { dx: number; dy: number } = BAKED_SHADOW_OFFSET,
  ) {
    const a = Math.min(MAX_BAKED_SHADOW_ALPHA, Math.max(0, Number.isFinite(alpha) ? alpha : 0))
    const arx = Math.max(1, Number.isFinite(rx) ? rx : 0)
    const ary = Math.max(1, Number.isFinite(ry) ? ry : 0)
    if (a <= 0 || !Number.isFinite(cx) || !Number.isFinite(cy)) return
    const dx = Number.isFinite(offset.dx) ? offset.dx : 0
    const dy = Number.isFinite(offset.dy) ? offset.dy : 0
    const byte = a * 255
    // Soft outer penumbra -> sun-offset mid cast -> tight contact core.
    // Weights keep the stacked composite within MAX_BAKED_SHADOW_ALPHA even at a = 0.5.
    this.ellipse(cx + dx * 0.5, cy + dy * 0.5, arx * 1.18, ary * 1.12, color, byte * 0.18)
    this.ellipse(cx + dx, cy + dy, arx, ary, color, byte * 0.45)
    this.ellipse(cx + dx * 0.25, cy + dy * 0.25, Math.max(1, arx * 0.62), Math.max(1, ary * 0.62), color, byte * 0.58)
  }

  /**
   * Baked 2.75D directional rim light and lower-edge ambient occlusion.
   * Sun-facing silhouette pixels brighten toward RIM_TINT; the shaded underside
   * darkens toward AO_TINT. Alpha is never changed; work is bounded by maxPixels.
   */
  applyDirectionalRim(options: {
    rimStrength?: number
    aoStrength?: number
    skipBelowY?: number
    maxPixels?: number
  } = {}) {
    const rim = Math.min(0.85, Math.max(0, Number.isFinite(options.rimStrength) ? options.rimStrength! : 0.16))
    const ao = Math.min(0.5, Math.max(0, Number.isFinite(options.aoStrength) ? options.aoStrength! : 0.2))
    if (rim <= 0 && ao <= 0) return
    const limit = Math.min(2048, Math.max(0, Math.floor(Number.isFinite(options.maxPixels) ? options.maxPixels! : 512)))
    const skipY = Math.min(this.height, Math.max(0, Math.floor(options.skipBelowY ?? this.height)))
    const snapshot = new Uint8ClampedArray(this.data)
    const alphaAt = (x: number, y: number) =>
      this.inBounds(x, y) ? snapshot[this.idx(x, y) + 3] : 0
    let painted = 0
    for (let y = 1; y < Math.min(this.height - 1, skipY) && painted < limit; y++) {
      for (let x = 1; x < this.width - 1 && painted < limit; x++) {
        const i = this.idx(x, y)
        if (snapshot[i + 3] < 200) continue
        const c: RGBA = [snapshot[i], snapshot[i + 1], snapshot[i + 2], snapshot[i + 3]]
        // North-west rim: top or left neighbor is empty.
        if (rim > 0 && (alphaAt(x, y - 1) === 0 || (alphaAt(x - 1, y) === 0 && y < skipY * 0.6))) {
          this.px(x, y, mixRgba(c, RIM_TINT, rim))
          painted++
          continue
        }
        // Grounding AO on the opposite lower-right silhouette edge.
        if (ao > 0 && y > skipY * 0.5 && (alphaAt(x, y + 1) === 0 || alphaAt(x + 1, y) === 0)) {
          this.px(x, y, mixRgba(c, AO_TINT, ao))
          painted++
        }
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string | RGBA, alpha = 255) {
    const c = typeof color === 'string' ? hexToRgba(color, alpha) : color
    let ax = Math.round(x0)
    let ay = Math.round(y0)
    const bx = Math.round(x1)
    const by = Math.round(y1)
    const dx = Math.abs(bx - ax)
    const dy = Math.abs(by - ay)
    const sx = ax < bx ? 1 : -1
    const sy = ay < by ? 1 : -1
    let err = dx - dy
    while (true) {
      this.px(ax, ay, c)
      if (ax === bx && ay === by) break
      const e2 = 2 * err
      if (e2 > -dy) {
        err -= dy
        ax += sx
      }
      if (e2 < dx) {
        err += dx
        ay += sy
      }
    }
  }

  /**
   * Selective colored outline: wraps any transparent pixel adjacent (4-way)
   * to an opaque pixel with a darkened, plum-tinted version of that neighbor.
   * Rows >= skipBelowY are left un-outlined (useful for soft ground shadows).
   */
  applySelectiveOutline(strength = 0.68, skipBelowY = this.height) {
    const snapshot = new Uint8ClampedArray(this.data)
    const dirs = [
      [0, -1],
      [-1, 0],
      [1, 0],
      [0, 1],
    ] as const
    for (let y = 0; y < Math.min(this.height, skipBelowY); y++) {
      for (let x = 0; x < this.width; x++) {
        const i = this.idx(x, y)
        if (snapshot[i + 3] > 0) continue
        let r = 0, g = 0, b = 0, count = 0
        for (const [dx, dy] of dirs) {
          const nx = x + dx
          const ny = y + dy
          if (!this.inBounds(nx, ny) || ny >= skipBelowY) continue
          const ni = this.idx(nx, ny)
          if (snapshot[ni + 3] >= 200) {
            r += snapshot[ni]
            g += snapshot[ni + 1]
            b += snapshot[ni + 2]
            count++
          }
        }
        if (count > 0) {
          const avg: RGBA = [Math.round(r / count), Math.round(g / count), Math.round(b / count), 255]
          const outline = mixRgba(avg, OUTLINE_TINT, strength)
          this.data[i] = outline[0]
          this.data[i + 1] = outline[1]
          this.data[i + 2] = outline[2]
          this.data[i + 3] = 255
        }
      }
    }
  }

  blitTo(ctx: CanvasRenderingContext2D) {
    const img = ctx.createImageData(this.width, this.height)
    img.data.set(this.data)
    ctx.putImageData(img, 0, 0)
  }
}

export interface CharacterPalette {
  skin: ColorRamp
  hair: ColorRamp
  coat: ColorRamp
  under: ColorRamp
  pants: ColorRamp
  boots: ColorRamp
  accent: ColorRamp
  eye: string
  bgDark: string
  bgMid: string
  bgLight: string
}

export const CHARACTER_PALETTES = {
  warden: {
    skin: { dark: '#8d5342', shadow: '#c48160', mid: '#e8aa82', light: '#f6c8a6', spec: '#ffe3ca' },
    hair: { dark: '#1e1629', shadow: '#2d233d', mid: '#413456', light: '#5f4d78', spec: '#8570a1' },
    coat: { dark: '#1b383c', shadow: '#2b5959', mid: '#48847d', light: '#6ba89e', spec: '#9cd2c6' },
    under: { dark: '#231e2c', shadow: '#352e41', mid: '#4b4359', light: '#69607a', spec: '#8c839e' },
    pants: { dark: '#1c1926', shadow: '#2d293b', mid: '#403b52', light: '#59536e', spec: '#76708c' },
    boots: { dark: '#241a20', shadow: '#3f2c30', mid: '#5e4242', light: '#825f58', spec: '#a68276' },
    accent: { dark: '#296b64', shadow: '#44a395', mid: '#79dec3', light: '#b5f7e2', spec: '#e6fff7' },
    eye: '#263845',
    bgDark: '#26333e',
    bgMid: '#374c57',
    bgLight: '#4c6a73',
  },
  kael: {
    skin: { dark: '#6b3b30', shadow: '#965745', mid: '#bf795d', light: '#dda07e', spec: '#f2c1a0' },
    hair: { dark: '#21161d', shadow: '#35232b', mid: '#4c343d', light: '#6c4f57', spec: '#9b8286' },
    coat: { dark: '#4a2124', shadow: '#753735', mid: '#a85749', light: '#cc7962', spec: '#e8a285' },
    under: { dark: '#211e29', shadow: '#332f3d', mid: '#484354', light: '#655f73', spec: '#878196' },
    pants: { dark: '#1e1c28', shadow: '#312f40', mid: '#464459', light: '#605e75', spec: '#7c7a94' },
    boots: { dark: '#241819', shadow: '#402926', mid: '#614138', light: '#856050', spec: '#aa8570' },
    accent: { dark: '#8c5527', shadow: '#c47f3d', mid: '#f2b568', light: '#ffd899', spec: '#fff0cc' },
    eye: '#332428',
    bgDark: '#3b242c',
    bgMid: '#59373f',
    bgLight: '#7a4d50',
  },
  nova: {
    skin: { dark: '#355c61', shadow: '#548b8d', mid: '#84c4bc', light: '#b6e0d8', spec: '#e2f5f0' },
    hair: { dark: '#54666e', shadow: '#7d9299', mid: '#b5c7c4', light: '#d7e6e0', spec: '#f2faf7' },
    coat: { dark: '#1d3642', shadow: '#2d5361', mid: '#447685', light: '#689eab', spec: '#9bcad4' },
    under: { dark: '#1c2430', shadow: '#2c394a', mid: '#425369', light: '#5d738c', spec: '#839bb5' },
    pants: { dark: '#1c2633', shadow: '#2b3b4d', mid: '#3f556b', light: '#59748c', spec: '#7a98b0' },
    boots: { dark: '#1e2833', shadow: '#324252', mid: '#4f6578', light: '#758fa3', spec: '#a6bfd1' },
    accent: { dark: '#26786b', shadow: '#44b8a0', mid: '#86f2d4', light: '#c4ffed', spec: '#ebfff8' },
    eye: '#a2ffde',
    bgDark: '#1f333d',
    bgMid: '#2e4d59',
    bgLight: '#426d7a',
  },
  lyra: {
    skin: { dark: '#805249', shadow: '#b37d6d', mid: '#daa890', light: '#efd0ba', spec: '#fce7d7' },
    hair: { dark: '#2a1a3d', shadow: '#422a5c', mid: '#614180', light: '#8560a6', spec: '#b08ccf' },
    coat: { dark: '#362147', shadow: '#54356b', mid: '#785091', light: '#9d74b5', spec: '#c49ed9' },
    under: { dark: '#241d33', shadow: '#392e4f', mid: '#53456e', light: '#72628f', spec: '#9687b3' },
    pants: { dark: '#221c30', shadow: '#352c4a', mid: '#4b4066', light: '#655885', spec: '#8578a6' },
    boots: { dark: '#261c2e', shadow: '#402f4a', mid: '#5e476b', light: '#80658f', spec: '#a68ab5' },
    accent: { dark: '#8a408c', shadow: '#c26bc2', mid: '#f0a3eb', light: '#ffd1fa', spec: '#ffedfd' },
    eye: '#38254a',
    bgDark: '#302342',
    bgMid: '#493661',
    bgLight: '#664d82',
  },
  jax: {
    skin: { dark: '#5e342f', shadow: '#854e45', mid: '#ad6d5c', light: '#cf937c', spec: '#e8b9a2' },
    hair: { dark: '#241724', shadow: '#3d263a', mid: '#5b3952', light: '#7d5470', spec: '#a37894' },
    coat: { dark: '#3b2e1e', shadow: '#5c482e', mid: '#826843', light: '#ab8d5e', spec: '#d1b584' },
    under: { dark: '#4a3d33', shadow: '#756252', mid: '#a89079', light: '#d6bfa6', spec: '#f2e2cf' },
    pants: { dark: '#21222b', shadow: '#343645', mid: '#4b4e61', light: '#676b80', spec: '#888da3' },
    boots: { dark: '#261b18', shadow: '#422f28', mid: '#63483b', light: '#876856', spec: '#ad8e79' },
    accent: { dark: '#8c6b23', shadow: '#c79e3c', mid: '#f7d472', light: '#ffeaab', spec: '#fff8db' },
    eye: '#2d2029',
    bgDark: '#3b3025',
    bgMid: '#594937',
    bgLight: '#7a654b',
  },
  mira: {
    skin: { dark: '#704238', shadow: '#9d6452', mid: '#c88a6d', light: '#e4af8d', spec: '#f5cfae' },
    hair: { dark: '#2a181b', shadow: '#47292a', mid: '#693d3a', light: '#8e5a51', spec: '#b98573' },
    coat: { dark: '#4a2b23', shadow: '#704333', mid: '#986047', light: '#bd8262', spec: '#dda987' },
    under: { dark: '#2a2430', shadow: '#423947', mid: '#594f62', light: '#766b80', spec: '#998da2' },
    pants: { dark: '#252430', shadow: '#393747', mid: '#4f4d61', light: '#69677b', spec: '#878496' },
    boots: { dark: '#2a1b1b', shadow: '#472e2a', mid: '#67463d', light: '#8a6354', spec: '#ad8571' },
    accent: { dark: '#8f4f26', shadow: '#c67b3c', mid: '#f2aa62', light: '#ffce92', spec: '#ffe9c6' },
    eye: '#302128',
    bgDark: '#3b2927',
    bgMid: '#583d36',
    bgLight: '#795549',
  },
  tobin: {
    skin: { dark: '#5f3b32', shadow: '#875848', mid: '#ad7560', light: '#ce997e', spec: '#e8bda0' },
    hair: { dark: '#1f1a20', shadow: '#352d35', mid: '#514450', light: '#6f6070', spec: '#948695' },
    coat: { dark: '#3c3222', shadow: '#5a4c33', mid: '#7b6847', light: '#9e8964', spec: '#c5ae86' },
    under: { dark: '#292521', shadow: '#443c34', mid: '#605548', light: '#827363', spec: '#a69280' },
    pants: { dark: '#20242a', shadow: '#343a42', mid: '#4a525c', light: '#646c78', spec: '#858d99' },
    boots: { dark: '#261c18', shadow: '#412e27', mid: '#5f4538', light: '#816252', spec: '#a68570' },
    accent: { dark: '#83611f', shadow: '#b78a34', mid: '#e5b454', light: '#ffd984', spec: '#fff0bd' },
    eye: '#2a2229',
    bgDark: '#352e25',
    bgMid: '#504632',
    bgLight: '#6f6145',
  },
  ila: {
    skin: { dark: '#835044', shadow: '#b47762', mid: '#d99d80', light: '#eec2a5', spec: '#faddc5' },
    hair: { dark: '#27351f', shadow: '#3d5530', mid: '#5b7944', light: '#7fa15f', spec: '#abc987' },
    coat: { dark: '#2f3d2a', shadow: '#4a5f3f', mid: '#688458', light: '#8daa74', spec: '#b8d099' },
    under: { dark: '#292431', shadow: '#413a4d', mid: '#595166', light: '#776d84', spec: '#998fa5' },
    pants: { dark: '#252230', shadow: '#39364a', mid: '#504c63', light: '#6a667f', spec: '#89849c' },
    boots: { dark: '#291e1d', shadow: '#46322e', mid: '#664a43', light: '#89685a', spec: '#ad8b76' },
    accent: { dark: '#47742e', shadow: '#69a742', mid: '#9ad464', light: '#c9f28f', spec: '#ecffc2' },
    eye: '#293327',
    bgDark: '#30382a',
    bgMid: '#48543b',
    bgLight: '#647452',
  },
} as const satisfies Record<string, CharacterPalette>

export type ActorId = keyof typeof CHARACTER_PALETTES
