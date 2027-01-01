/**
 * L04 texture tests — pure determinism/spec checks plus canvas-painter smoke
 * tests against the mock 2D context. No WebGL, no document canvas, no real
 * THREE.CanvasTexture is constructed.
 */
import { describe, expect, it } from 'vitest'
import { MaterialLibrary } from '../core/MaterialLibrary'
import {
  TEXTURE_KINDS,
  TEXTURE_SPECS,
  hash2,
  mulberry32,
  tileFbm,
  tileNoise,
  toroidalDistance,
  type TextureKind,
} from './textureCore'
import { PAINTERS, hasRoughnessMap } from './paint'
import { createTextureLibrary, getTextureLibrary } from './textureLibrary'
import { createFakeMats } from './canvasMock'

const EXPECTED_KINDS: TextureKind[] = [
  'sand',
  'duneRipple',
  'dirt',
  'packedEarth',
  'asphalt',
  'roadLine',
  'concrete',
  'copperPanel',
  'rustedMetal',
  'darkMetal',
  'woodPlanks',
  'roofMetal',
  'bark',
  'foliage',
  'emissiveWindowStrip',
  'saltFlat',
  'wetSand',
]

describe('TEXTURE_SPECS contract', () => {
  it('ships exactly the 17 required texture kinds', () => {
    expect([...TEXTURE_KINDS].sort()).toEqual([...EXPECTED_KINDS].sort())
    expect(Object.keys(TEXTURE_SPECS).sort()).toEqual([...EXPECTED_KINDS].sort())
  })

  it('every spec has a >=256 square size, finite repeat and roughness in [0,1]', () => {
    for (const kind of TEXTURE_KINDS) {
      const spec = TEXTURE_SPECS[kind]
      expect(spec.kind).toBe(kind)
      expect([512, 1024]).toContain(spec.size)
      expect(spec.size).toBeGreaterThanOrEqual(256)
      expect(spec.repeat).toHaveLength(2)
      for (const r of spec.repeat) {
        expect(Number.isFinite(r)).toBe(true)
        expect(r).toBeGreaterThan(0)
      }
      expect(Number.isFinite(spec.roughness)).toBe(true)
      expect(spec.roughness).toBeGreaterThanOrEqual(0)
      expect(spec.roughness).toBeLessThanOrEqual(1)
      expect(Number.isInteger(spec.seed)).toBe(true)
      expect(spec.tileMeters).toBeGreaterThan(0)
    }
  })

  it('marks alpha/emissive flags only on the intended tiles', () => {
    expect(TEXTURE_SPECS.roadLine.alpha).toBe(true)
    expect(TEXTURE_SPECS.emissiveWindowStrip.emissive).toBe(true)
    expect(TEXTURE_SPECS.sand.alpha).toBeUndefined()
  })
})

describe('deterministic primitives', () => {
  it('mulberry32 produces identical sequences for the same seed', () => {
    const a = mulberry32(1234)
    const b = mulberry32(1234)
    const seqA = Array.from({ length: 64 }, () => a.next())
    const seqB = Array.from({ length: 64 }, () => b.next())
    expect(seqA).toEqual(seqB)
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('different seeds diverge and range/int helpers stay in bounds', () => {
    const a = mulberry32(1)
    const b = mulberry32(2)
    const seqA = Array.from({ length: 32 }, () => a.next())
    const seqB = Array.from({ length: 32 }, () => b.next())
    expect(seqA).not.toEqual(seqB)
    const rng = mulberry32(7)
    for (let i = 0; i < 200; i++) {
      const f = rng.range(4, 9)
      expect(f).toBeGreaterThanOrEqual(4)
      expect(f).toBeLessThan(9)
      const n = rng.int(2, 5)
      expect(Number.isInteger(n)).toBe(true)
      expect(n).toBeGreaterThanOrEqual(2)
      expect(n).toBeLessThan(5)
    }
  })

  it('hash2 is deterministic and bounded', () => {
    expect(hash2(17, 91, 5)).toBe(hash2(17, 91, 5))
    expect(hash2(17, 91, 5)).not.toBe(hash2(18, 91, 5))
    for (let i = 0; i < 500; i++) {
      const h = hash2(i, i * 3, 9)
      expect(h).toBeGreaterThanOrEqual(0)
      expect(h).toBeLessThan(1)
    }
  })

  it('periodic noise wraps exactly at the tile boundary', () => {
    const size = 512
    for (const [x, y] of [[0, 0], [137, 251], [511, 511]] as const) {
      const n = tileNoise(x, y, size, 8, 42)
      expect(tileNoise(x + size, y, size, 8, 42)).toBeCloseTo(n, 10)
      expect(tileNoise(x, y + size, size, 8, 42)).toBeCloseTo(n, 10)
      expect(tileNoise(x + size, y + size, size, 8, 42)).toBeCloseTo(n, 10)
    }
    const f = tileFbm(120, 300, size, 8, 3, 7)
    expect(tileFbm(120 + size, 300 + size, size, 8, 3, 7)).toBeCloseTo(f, 10)
  })

  it('toroidal distance wraps across edges', () => {
    expect(toroidalDistance(2, 256, 510, 256, 512)).toBeCloseTo(4, 6)
    expect(toroidalDistance(256, 2, 256, 510, 512)).toBeCloseTo(4, 6)
  })
})

describe('painter registry', () => {
  it('has a colour painter for every kind and roughness exactly where specified', () => {
    for (const kind of TEXTURE_KINDS) {
      expect(typeof PAINTERS[kind].color).toBe('function')
      expect(hasRoughnessMap(kind)).toBe(TEXTURE_SPECS[kind].roughnessMap)
      if (TEXTURE_SPECS[kind].roughnessMap) {
        expect(typeof PAINTERS[kind].roughness).toBe('function')
      } else {
        expect(PAINTERS[kind].roughness).toBeUndefined()
      }
    }
  })
})

describe('createTextureLibrary (mock canvas, no CanvasTexture)', () => {
  it('exposes a cached generator method for every kind', () => {
    const { mats } = createFakeMats()
    const lib = createTextureLibrary(mats)
    expect(lib.kinds).toBe(TEXTURE_KINDS)
    for (const kind of TEXTURE_KINDS) {
      expect(typeof lib[kind]).toBe('function')
    }
  })

  it.each([...TEXTURE_KINDS])(
    'builds %s at the spec size with correct color/roughness targets',
    (kind) => {
      const { mats, textureCalls } = createFakeMats()
      const lib = createTextureLibrary(mats)
      const set = lib.get(kind)
      const spec = TEXTURE_SPECS[kind]

      expect(set.kind).toBe(kind)
      expect(set.size).toBe(spec.size)
      expect(set.repeat).toEqual(spec.repeat)
      expect(textureCalls[0].size).toBe(spec.size)
      expect(textureCalls[0].srgb).toBe(true)

      if (spec.roughnessMap) {
        expect(set.roughnessMap).toBeTruthy()
        const roughCall = textureCalls.find((c) => c.srgb === false)
        expect(roughCall).toBeDefined()
        expect(roughCall?.size).toBe(spec.size)
      } else {
        expect(set.roughnessMap).toBeUndefined()
        expect(textureCalls.some((c) => c.srgb === false)).toBe(false)
      }
    },
    20000,
  )

  it('caches default sets and builds independent tiled() variants', () => {
    const { mats, textureCalls } = createFakeMats()
    const lib = createTextureLibrary(mats)
    const a = lib.sand()
    const b = lib.sand()
    expect(a).toBe(b)
    const callsAfterDefault = textureCalls.length // color + roughness

    const t1 = lib.tiled('sand', [8, 8])
    const t2 = lib.tiled('sand', [8, 8])
    expect(t1).toBe(t2)
    expect(t1).not.toBe(a)
    expect(t1.repeat).toEqual([8, 8])
    expect(textureCalls.length).toBe(callsAfterDefault + 2)

    const t3 = lib.tiled('sand', [4, 4])
    expect(t3).not.toBe(t1)
    expect(t3.repeat).toEqual([4, 4])
  })

  it('getTextureLibrary is memoised per MaterialLibrary', () => {
    const real = new MaterialLibrary()
    const a = getTextureLibrary(real)
    const b = getTextureLibrary(real)
    expect(a).toBe(b)
    const other = new MaterialLibrary()
    expect(getTextureLibrary(other)).not.toBe(a)
  })
})
