/**
 * L04 material tests — the pure spec/table + accent data, and a full factory
 * wiring smoke test against the mock canvas / fake MaterialLibrary. No
 * WebGL and no real CanvasTexture; material params are captured by the fake.
 */
import { describe, expect, it } from 'vitest'
import { MaterialLibrary } from '../core/MaterialLibrary'
import { TEXTURE_SPECS } from '../textures/textureCore'
import { createTextureLibrary } from '../textures/textureLibrary'
import { createFakeMats, paramsOf } from '../textures/canvasMock'
import {
  ACCENT_VARIANTS,
  ACCENT_VARIANT_IDS,
  MATERIAL_SPECS,
  REQUIRED_MATERIAL_NAMES,
  accentPalette,
  createPbrMaterials,
  getPbrMaterials,
  type PbrMaterialName,
} from './pbrMaterials'
import * as materialsBarrel from './index'
import * as texturesBarrel from '../textures/index'

describe('MATERIAL_SPECS table', () => {
  it('has a valid entry for every one of the 17 required presets', () => {
    expect(REQUIRED_MATERIAL_NAMES).toHaveLength(17)
    for (const name of REQUIRED_MATERIAL_NAMES) {
      const spec = MATERIAL_SPECS[name]
      expect(spec, `missing spec for ${name}`).toBeTruthy()
      expect(spec.name).toBe(name)
      expect(Number.isFinite(spec.roughness)).toBe(true)
      expect(spec.roughness).toBeGreaterThanOrEqual(0)
      expect(spec.roughness).toBeLessThanOrEqual(1)
      expect(Number.isFinite(spec.metalness)).toBe(true)
      expect(spec.metalness).toBeGreaterThanOrEqual(0)
      expect(spec.metalness).toBeLessThanOrEqual(1)
    }
  })

  it('keeps every spec (including extras) in range and maps only existing textures', () => {
    for (const [name, spec] of Object.entries(MATERIAL_SPECS)) {
      expect(spec.name).toBe(name as PbrMaterialName)
      expect(spec.roughness).toBeGreaterThanOrEqual(0)
      expect(spec.roughness).toBeLessThanOrEqual(1)
      expect(spec.metalness).toBeGreaterThanOrEqual(0)
      expect(spec.metalness).toBeLessThanOrEqual(1)
      if (spec.map) {
        const tex = TEXTURE_SPECS[spec.map]
        expect(tex, `${name} maps unknown texture ${spec.map}`).toBeTruthy()
        if (spec.roughnessMap) {
          expect(tex.roughnessMap, `${name} expects a roughness map for ${spec.map}`).toBe(true)
        }
      }
    }
    // The extra road-line decal is present, transparent and offset-safe.
    expect(MATERIAL_SPECS.roadLine.transparent).toBe(true)
    expect(MATERIAL_SPECS.roadLine.map).toBe('roadLine')
    expect(MATERIAL_SPECS.roadLine.polygonOffset).toBe(true)
  })
})

describe('accent variants', () => {
  it('defines ember, tide and bloom with finite colours', () => {
    expect([...ACCENT_VARIANT_IDS]).toEqual(['ember', 'tide', 'bloom'])
    for (const id of ACCENT_VARIANT_IDS) {
      const p = ACCENT_VARIANTS[id]
      expect(p.id).toBe(id)
      for (const key of ['primary', 'secondary', 'window', 'glow', 'trim'] as const) {
        expect(Number.isInteger(p[key])).toBe(true)
        expect(p[key]).toBeGreaterThanOrEqual(0)
        expect(p[key]).toBeLessThanOrEqual(0xffffff)
      }
      expect(p.emissiveIntensity).toBeGreaterThan(0)
      expect(accentPalette(id)).toBe(p)
    }
    // Variants are visually distinct (no accidental copy-paste).
    expect(ACCENT_VARIANTS.ember.glow).not.toBe(ACCENT_VARIANTS.tide.glow)
    expect(ACCENT_VARIANTS.tide.primary).not.toBe(ACCENT_VARIANTS.bloom.primary)
  })
})

describe('createPbrMaterials wiring (fake library, mock canvas)', () => {
  function harness() {
    const fake = createFakeMats()
    const textures = createTextureLibrary(fake.mats)
    const pbr = createPbrMaterials(textures, fake.mats)
    return { ...fake, textures, pbr }
  }

  it('builds every static preset with tuned params and wired maps', () => {
    const { pbr } = harness()
    const staticNames = [
      'weatheredCopper', 'rust', 'darkMetal', 'wood', 'concrete', 'glass',
      'foliage', 'bark', 'sand', 'dirt', 'asphalt', 'roofMetal', 'salt',
      'wetSand', 'water', 'roadLine',
    ] as const

    for (const name of staticNames) {
      const mat = pbr[name]
      expect(mat, `missing material ${name}`).toBeTruthy()
      const params = paramsOf(mat)
      const spec = MATERIAL_SPECS[name]
      expect(params.roughness).toBe(spec.roughness)
      expect(params.metalness).toBe(spec.metalness)
      if (spec.map) {
        expect(params.map, `${name} should wire a colour map`).toBeTruthy()
        if (spec.roughnessMap) {
          expect(params.roughnessMap, `${name} should wire a roughness map`).toBeTruthy()
        }
      }
      if (spec.transparent) expect(params.transparent).toBe(true)
      if (spec.doubleSide) expect(params.side).toBe(2) // THREE.DoubleSide
      if (spec.polygonOffset) {
        expect(params.polygonOffset).toBe(true)
        expect(params.polygonOffsetFactor).toBe(spec.polygonOffsetFactor)
      }
    }
  }, 30000)

  it('caches static presets across accesses', () => {
    const { pbr } = harness()
    expect(pbr.sand).toBe(pbr.sand)
    expect(pbr.weatheredCopper).toBe(pbr.weatheredCopper)
  })

  it('paintedMetal caches per hex/options and applies colour', () => {
    const { pbr } = harness()
    const a = pbr.paintedMetal(0xff0000)
    const b = pbr.paintedMetal(0xff0000)
    const c = pbr.paintedMetal(0x00ff00)
    expect(a).toBe(b)
    expect(a).not.toBe(c)
    expect(paramsOf(a).color).toBe(0xff0000)
    const rough = pbr.paintedMetal(0x112233, { roughness: 0.9, metalness: 0.1 })
    expect(paramsOf(rough).roughness).toBe(0.9)
    expect(paramsOf(rough).metalness).toBe(0.1)
  })

  it('emissiveWindow wires the strip as map + emissiveMap and caches per hex', () => {
    const { pbr } = harness()
    const warm = pbr.emissiveWindow()
    const warm2 = pbr.emissiveWindow(0xffc987)
    const cool = pbr.emissiveWindow(0x67e8f9)
    expect(warm).toBe(warm2)
    expect(warm).not.toBe(cool)
    const params = paramsOf(warm)
    expect(params.map).toBeTruthy()
    expect(params.emissiveMap).toBe(params.map)
    expect(params.emissive).toBe(0xffc987)
    expect(params.emissiveIntensity).toBeGreaterThan(0)
    expect(paramsOf(cool).emissive).toBe(0x67e8f9)
  })

  it('accent() returns a coordinated cached set for each variant', () => {
    const { pbr } = harness()
    for (const id of ACCENT_VARIANT_IDS) {
      const set = pbr.accent(id)
      expect(set.palette.id).toBe(id)
      expect(set.window).toBeTruthy()
      expect(set.glow).toBeTruthy()
      expect(set.trim).toBeTruthy()
      expect(pbr.accent(id)).toBe(set)
      const glowParams = paramsOf(set.glow)
      expect(glowParams.emissive).toBe(ACCENT_VARIANTS[id].glow)
      const trimParams = paramsOf(set.trim)
      expect(trimParams.color).toBe(ACCENT_VARIANTS[id].trim)
    }
  }, 20000)

  it('barrels re-export the full surface kit from one import path', () => {
    expect(typeof materialsBarrel.getPbrMaterials).toBe('function')
    expect(typeof materialsBarrel.createPbrMaterials).toBe('function')
    expect(typeof materialsBarrel.getTextureLibrary).toBe('function')
    expect(materialsBarrel.TEXTURE_SPECS).toBe(texturesBarrel.TEXTURE_SPECS)
    expect(texturesBarrel.TEXTURE_KINDS).toHaveLength(17)
  })

  it('getPbrMaterials is memoised per MaterialLibrary and shares textures', () => {
    const real = new MaterialLibrary()
    const a = getPbrMaterials(real)
    const b = getPbrMaterials(real)
    expect(a).toBe(b)
    // Lazy: obtaining the library must not have built any GPU resources.
    // (No throw and specs are available without touching a canvas.)
    expect(a.specs).toBe(MATERIAL_SPECS)
  })
})
