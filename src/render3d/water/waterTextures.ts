/**
 * Deterministic procedural canvas textures for the water lane.
 *
 * Both textures are generated once per world through the tracked
 * MaterialLibrary (so they are disposed with the world). No external assets,
 * no randomness: every field is a sum of integer-frequency waves / hashed
 * lattice noise, so the result is tileable and reproducible.
 */
import type * as THREE from 'three'
import type { MaterialLibrary } from '../core/MaterialLibrary'

/**
 * Tileable ripple normal map (512²). The height field is a sum of sine waves
 * with integer frequencies in both axes, which makes it wrap seamlessly;
 * normals are recovered with central differences.
 */
export function createRippleNormalTexture(materials: MaterialLibrary): THREE.CanvasTexture {
  const size = 512
  // [frequencyX, frequencyY, amplitude, phase] — all frequencies integers so
  // every term repeats exactly across the [0,1] tile.
  const waves: ReadonlyArray<readonly [number, number, number, number]> = [
    [3, 5, 0.9, 0.4],
    [7, 2, 0.55, 2.1],
    [11, 13, 0.34, 4.2],
    [23, 7, 0.2, 1.3],
    [41, 37, 0.1, 5.0],
    [5, 19, 0.16, 3.3],
  ]
  return materials.canvasTexture(size, (ctx) => {
    const heights = new Float32Array(size * size)
    for (let py = 0; py < size; py++) {
      const v = py / size
      for (let px = 0; px < size; px++) {
        const u = px / size
        let h = 0
        for (const [fx, fy, amp, phase] of waves) {
          h += amp * Math.sin(Math.PI * 2 * (fx * u + fy * v) + phase)
        }
        heights[py * size + px] = h
      }
    }
    const image = ctx.createImageData(size, size)
    const data = image.data
    const strength = 2.4
    const sample = (x: number, y: number): number => {
      const wx = (x + size) % size
      const wy = (y + size) % size
      return heights[wy * size + wx]
    }
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const dx = (sample(px + 1, py) - sample(px - 1, py)) * strength
        const dy = (sample(px, py + 1) - sample(px, py - 1)) * strength
        const inv = 1 / Math.hypot(dx, dy, 1)
        const nx = -dx * inv
        const ny = -dy * inv
        const nz = inv
        const i = (py * size + px) * 4
        data[i] = Math.round((nx * 0.5 + 0.5) * 255)
        data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255)
        data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255)
        data[i + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  }, { srgb: false, repeat: [1, 1] })
}

/** Integer-lattice hash for the foam noise. */
function latticeHash(ix: number, iy: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/** Smooth value noise; the u lattice wraps every `cellsU` cells. */
function wrappedNoise(u: number, v: number, cellsU: number): number {
  const x = u * cellsU
  const y = v * cellsU
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const x0 = ((ix % cellsU) + cellsU) % cellsU
  const x1 = (x0 + 1) % cellsU
  const a = latticeHash(x0, iy)
  const b = latticeHash(x1, iy)
  const c = latticeHash(x0, iy + 1)
  const d = latticeHash(x1, iy + 1)
  const top = a + (b - a) * sx
  const bottom = c + (d - c) * sx
  return top + (bottom - top) * sy
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/**
 * Foam / surf band texture (256²). UV v = 0 is the shoreline edge, v = 1 the
 * outer edge of the band. The pattern tiles along u. Painted in linear-ish
 * alpha; the material tints it.
 */
export function createFoamTexture(materials: MaterialLibrary): THREE.CanvasTexture {
  const size = 256
  return materials.canvasTexture(size, (ctx) => {
    const image = ctx.createImageData(size, size)
    const data = image.data
    for (let py = 0; py < size; py++) {
      // Canvas row 0 is the top; with default flipY, UV v=0 samples the bottom.
      const v = 1 - py / (size - 1)
      for (let px = 0; px < size; px++) {
        const u = px / (size - 1)
        const n1 = wrappedNoise(u, v * 1.4, 12)
        const n2 = wrappedNoise(u + 0.37, v * 2.6 + 4, 24)
        const n = n1 * 0.62 + n2 * 0.38
        // Bright broken waterline core.
        const core = Math.exp(-((v - 0.07) * (v - 0.07)) / 0.0016) * (0.55 + 0.45 * n2)
        // Wider surf lace band, broken into blobs by noise.
        const bandEnvelope = smoothstep(0.06, 0.2, v) * (1 - smoothstep(0.42, 0.8, v))
        const lace = smoothstep(0.42, 0.8, n * 0.75 + n2 * 0.35)
        const band = bandEnvelope * lace * 0.85
        // Sparse outer bubbles.
        const bubbles = (1 - smoothstep(0.0, 0.12, Math.abs(v - 0.55 - n1 * 0.25))) *
          smoothstep(0.72, 0.95, n2) * 0.35
        const alpha = Math.min(1, core + band + bubbles)
        const i = (py * size + px) * 4
        data[i] = 232
        data[i + 1] = 250
        data[i + 2] = 246
        data[i + 3] = Math.round(alpha * 255)
      }
    }
    ctx.putImageData(image, 0, 0)
  }, { srgb: true, repeat: [1, 1] })
}
