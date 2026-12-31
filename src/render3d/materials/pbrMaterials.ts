/**
 * L04 — shared PBR material presets for the Neonstead 2.5D remake.
 *
 * `createPbrMaterials(textures, mats)` returns the named MeshStandardMaterial
 * library every model lane reuses. Materials are created through
 * `MaterialLibrary.standard`, so they are tracked and disposed with the world.
 * Texture-bearing presets wire the cached colour + roughness maps from the
 * L04 TextureLibrary; parameterised presets (`paintedMetal`,
 * `emissiveWindow`, `accent`) cache per parameter.
 *
 * Like the texture library, lanes should normally call
 * `getPbrMaterials(ctx.materials)` — memoised per MaterialLibrary — instead
 * of constructing their own, so the whole colony shares one material table.
 */
import * as THREE from 'three'
import { PALETTE } from '../core/palette'
import type { MaterialLibrary } from '../core/MaterialLibrary'
import type { TextureKind } from '../textures/textureCore'
import { getTextureLibrary, type TextureLibrary } from '../textures/textureLibrary'

// ---------------------------------------------------------------------------
// Pure specification table (unit-tested without WebGL / canvas)
// ---------------------------------------------------------------------------

/** The 17 presets requested by the swarm contract. */
export const REQUIRED_MATERIAL_NAMES = [
  'weatheredCopper',
  'paintedMetal',
  'rust',
  'darkMetal',
  'wood',
  'concrete',
  'glass',
  'emissiveWindow',
  'foliage',
  'bark',
  'sand',
  'dirt',
  'asphalt',
  'roofMetal',
  'salt',
  'wetSand',
  'water',
] as const

export type RequiredMaterialName = (typeof REQUIRED_MATERIAL_NAMES)[number]

/** Extra presets shipped alongside the required set. */
export type ExtraMaterialName = 'roadLine'

export type PbrMaterialName = RequiredMaterialName | ExtraMaterialName

export interface MaterialSpec {
  name: PbrMaterialName
  /** MeshStandardMaterial roughness scalar 0..1 (map modulates it). */
  roughness: number
  /** MeshStandardMaterial metalness scalar 0..1. */
  metalness: number
  /** Colour texture kind wired into `map`. */
  map?: TextureKind
  /** Whether the kind's roughness map is wired into `roughnessMap`. */
  roughnessMap?: boolean
  color?: number
  emissive?: number
  emissiveIntensity?: number
  transparent?: boolean
  opacity?: number
  alphaTest?: number
  depthWrite?: boolean
  doubleSide?: boolean
  envMapIntensity?: number
  /** Decal render-state: push the surface slightly off its base geometry. */
  polygonOffset?: boolean
  polygonOffsetFactor?: number
  polygonOffsetUnits?: number
  note: string
}

export const MATERIAL_SPECS: Record<PbrMaterialName, MaterialSpec> = {
  weatheredCopper: {
    name: 'weatheredCopper', roughness: 0.5, metalness: 0.78,
    map: 'copperPanel', roughnessMap: true,
    note: 'Seamed/riveted weathered copper cladding with verdigris.',
  },
  paintedMetal: {
    name: 'paintedMetal', roughness: 0.42, metalness: 0.55,
    note: 'Parameterised painted sheet metal; colour supplied per call.',
  },
  rust: {
    name: 'rust', roughness: 0.86, metalness: 0.22,
    map: 'rustedMetal', roughnessMap: true,
    note: 'Rusted iron with pits and rust blooms.',
  },
  darkMetal: {
    name: 'darkMetal', roughness: 0.42, metalness: 0.82,
    map: 'darkMetal', roughnessMap: true,
    note: 'Brushed blue-grey structural metal for frames and rails.',
  },
  wood: {
    name: 'wood', roughness: 0.8, metalness: 0,
    map: 'woodPlanks', roughnessMap: true,
    note: 'Weathered timber planks.',
  },
  concrete: {
    name: 'concrete', roughness: 0.92, metalness: 0,
    map: 'concrete', roughnessMap: true,
    note: 'Cast concrete slabs with form-tie holes and stains.',
  },
  glass: {
    name: 'glass', roughness: 0.08, metalness: 0,
    color: 0xbfe4ee, transparent: true, opacity: 0.34, envMapIntensity: 1.2,
    note: 'Cool transparent glass; windows usually use emissiveWindow instead.',
  },
  emissiveWindow: {
    name: 'emissiveWindow', roughness: 0.35, metalness: 0.1,
    map: 'emissiveWindowStrip',
    emissive: 0xffc987, emissiveIntensity: 1.7,
    note: 'Parameterised lit window band; strip texture is both map and emissiveMap.',
  },
  foliage: {
    name: 'foliage', roughness: 0.9, metalness: 0,
    map: 'foliage', roughnessMap: true, doubleSide: true,
    note: 'Dense leaf canopy / foliage cards.',
  },
  bark: {
    name: 'bark', roughness: 0.95, metalness: 0,
    map: 'bark', roughnessMap: true,
    note: 'Furrowed tree bark.',
  },
  sand: {
    name: 'sand', roughness: 0.97, metalness: 0,
    map: 'sand', roughnessMap: true,
    note: 'Loose colony sand.',
  },
  dirt: {
    name: 'dirt', roughness: 0.96, metalness: 0,
    map: 'dirt', roughnessMap: true,
    note: 'Trodden soil / farm plots.',
  },
  asphalt: {
    name: 'asphalt', roughness: 0.94, metalness: 0,
    map: 'asphalt', roughnessMap: true,
    note: 'Weathered road asphalt with aggregate.',
  },
  roofMetal: {
    name: 'roofMetal', roughness: 0.5, metalness: 0.62,
    map: 'roofMetal', roughnessMap: true,
    note: 'Corrugated metal roofing.',
  },
  salt: {
    name: 'salt', roughness: 0.85, metalness: 0,
    map: 'saltFlat', roughnessMap: true,
    note: 'Pale salt-pan crust.',
  },
  wetSand: {
    name: 'wetSand', roughness: 0.45, metalness: 0,
    map: 'wetSand', roughnessMap: true,
    note: 'Damp shore sand with wet sheen patches.',
  },
  water: {
    name: 'water', roughness: 0.12, metalness: 0,
    color: PALETTE.water, transparent: true, opacity: 0.86, envMapIntensity: 1.1,
    note: 'Simple reusable water surface; L02 may substitute its custom shader.',
  },
  roadLine: {
    name: 'roadLine', roughness: 0.65, metalness: 0,
    map: 'roadLine', transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    note: 'Transparent worn amber dash decal for road geometry.',
  },
}

// ---------------------------------------------------------------------------
// Accent palettes (ember / tide / bloom)
// ---------------------------------------------------------------------------

export type AccentVariantId = 'ember' | 'tide' | 'bloom'

export interface AccentPalette {
  id: AccentVariantId
  label: string
  /** Primary structural accent (trim / panels). */
  primary: number
  /** Secondary accent (signage / highlights). */
  secondary: number
  /** Emissive window tint. */
  window: number
  /** Emissive glow / beacon tint. */
  glow: number
  /** Painted-metal trim colour. */
  trim: number
  /** Base emissive intensity for glow materials. */
  emissiveIntensity: number
}

export const ACCENT_VARIANTS: Record<AccentVariantId, AccentPalette> = {
  ember: {
    id: 'ember',
    label: 'Ember',
    primary: PALETTE.gold,
    secondary: PALETTE.neonPink,
    window: 0xffc987,
    glow: 0xff8a3d,
    trim: PALETTE.copper,
    emissiveIntensity: 1.9,
  },
  tide: {
    id: 'tide',
    label: 'Tide',
    primary: PALETTE.teal,
    secondary: PALETTE.cyan,
    window: 0xa8ecff,
    glow: PALETTE.cyan,
    trim: PALETTE.teal,
    emissiveIntensity: 1.8,
  },
  bloom: {
    id: 'bloom',
    label: 'Bloom',
    primary: PALETTE.mint,
    secondary: 0xd38fe0,
    window: 0xc8ffe9,
    glow: PALETTE.foliageBiolume,
    trim: PALETTE.foliage,
    emissiveIntensity: 1.7,
  },
}

export const ACCENT_VARIANT_IDS: readonly AccentVariantId[] = ['ember', 'tide', 'bloom'] as const

export function accentPalette(id: AccentVariantId): AccentPalette {
  return ACCENT_VARIANTS[id]
}

// ---------------------------------------------------------------------------
// Material library
// ---------------------------------------------------------------------------

export interface PaintedMetalOptions {
  roughness?: number
  metalness?: number
}

export interface AccentMaterialSet {
  palette: AccentPalette
  /** Lit windows in the accent tint (shared emissive-window material). */
  window: THREE.MeshStandardMaterial
  /** Pure emissive glow / beacon strip material. */
  glow: THREE.MeshStandardMaterial
  /** Painted metal trim in the accent colour. */
  trim: THREE.MeshStandardMaterial
}

export interface PbrMaterialLibrary {
  readonly specs: Record<PbrMaterialName, MaterialSpec>
  weatheredCopper: THREE.MeshStandardMaterial
  rust: THREE.MeshStandardMaterial
  darkMetal: THREE.MeshStandardMaterial
  wood: THREE.MeshStandardMaterial
  concrete: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  foliage: THREE.MeshStandardMaterial
  bark: THREE.MeshStandardMaterial
  sand: THREE.MeshStandardMaterial
  dirt: THREE.MeshStandardMaterial
  asphalt: THREE.MeshStandardMaterial
  roofMetal: THREE.MeshStandardMaterial
  salt: THREE.MeshStandardMaterial
  wetSand: THREE.MeshStandardMaterial
  water: THREE.MeshStandardMaterial
  roadLine: THREE.MeshStandardMaterial
  /** Painted metal in any hex; cached per hex + roughness/metalness. */
  paintedMetal(hex: number, opts?: PaintedMetalOptions): THREE.MeshStandardMaterial
  /** Lit window-band material tinted by `hex`; cached per hex. */
  emissiveWindow(hex?: number): THREE.MeshStandardMaterial
  /** Coordinated window/glow/trim set for an accent palette. */
  accent(id: AccentVariantId): AccentMaterialSet
}

const DEFAULT_WINDOW_HEX = 0xffc987

/** Build the lazy PBR material library. */
export function createPbrMaterials(
  textures: TextureLibrary,
  mats: MaterialLibrary,
): PbrMaterialLibrary {
  const staticCache = new Map<PbrMaterialName, THREE.MeshStandardMaterial>()

  function buildStatic(name: PbrMaterialName): THREE.MeshStandardMaterial {
    const spec = MATERIAL_SPECS[name]
    const params: THREE.MeshStandardMaterialParameters = {
      roughness: spec.roughness,
      metalness: spec.metalness,
    }
    if (spec.color !== undefined) params.color = spec.color
    if (spec.map) {
      const set = textures.get(spec.map)
      params.map = set.map
      if (spec.roughnessMap && set.roughnessMap) {
        params.roughnessMap = set.roughnessMap
      }
    }
    if (spec.emissive !== undefined) {
      params.emissive = spec.emissive
      params.emissiveIntensity = spec.emissiveIntensity ?? 1
    }
    if (spec.transparent) {
      params.transparent = true
      params.opacity = spec.opacity ?? 1
    }
    if (spec.alphaTest !== undefined) params.alphaTest = spec.alphaTest
    if (spec.depthWrite === false) params.depthWrite = false
    if (spec.doubleSide) params.side = THREE.DoubleSide
    if (spec.envMapIntensity !== undefined) params.envMapIntensity = spec.envMapIntensity
    if (spec.polygonOffset) {
      params.polygonOffset = true
      params.polygonOffsetFactor = spec.polygonOffsetFactor ?? -1
      params.polygonOffsetUnits = spec.polygonOffsetUnits ?? -1
    }
    return mats.standard(params)
  }

  function staticMat(name: PbrMaterialName): THREE.MeshStandardMaterial {
    let mat = staticCache.get(name)
    if (!mat) {
      mat = buildStatic(name)
      staticCache.set(name, mat)
    }
    return mat
  }

  const paintedCache = new Map<string, THREE.MeshStandardMaterial>()
  function paintedMetal(hex: number, opts: PaintedMetalOptions = {}): THREE.MeshStandardMaterial {
    const roughness = opts.roughness ?? MATERIAL_SPECS.paintedMetal.roughness
    const metalness = opts.metalness ?? MATERIAL_SPECS.paintedMetal.metalness
    const key = `${hex >>> 0}:${roughness.toFixed(3)}:${metalness.toFixed(3)}`
    const cached = paintedCache.get(key)
    if (cached) return cached
    const mat = mats.standard({
      color: hex,
      roughness,
      metalness,
      envMapIntensity: 0.9,
    })
    paintedCache.set(key, mat)
    return mat
  }

  const windowCache = new Map<number, THREE.MeshStandardMaterial>()
  function emissiveWindow(hex: number = DEFAULT_WINDOW_HEX): THREE.MeshStandardMaterial {
    const key = hex >>> 0
    const cached = windowCache.get(key)
    if (cached) return cached
    const spec = MATERIAL_SPECS.emissiveWindow
    const set = textures.get('emissiveWindowStrip')
    const mat = mats.standard({
      map: set.map,
      emissiveMap: set.map,
      emissive: key,
      emissiveIntensity: spec.emissiveIntensity ?? 1.7,
      roughness: spec.roughness,
      metalness: spec.metalness,
    })
    windowCache.set(key, mat)
    return mat
  }

  const accentCache = new Map<AccentVariantId, AccentMaterialSet>()
  function accent(id: AccentVariantId): AccentMaterialSet {
    const cached = accentCache.get(id)
    if (cached) return cached
    const palette = ACCENT_VARIANTS[id]
    const set: AccentMaterialSet = {
      palette,
      window: emissiveWindow(palette.window),
      glow: mats.standard({
        color: 0x160d06,
        emissive: palette.glow,
        emissiveIntensity: palette.emissiveIntensity + 0.4,
        roughness: 0.4,
        metalness: 0,
      }),
      trim: paintedMetal(palette.trim, { roughness: 0.38, metalness: 0.62 }),
    }
    accentCache.set(id, set)
    return set
  }

  return {
    specs: MATERIAL_SPECS,
    get weatheredCopper() { return staticMat('weatheredCopper') },
    get rust() { return staticMat('rust') },
    get darkMetal() { return staticMat('darkMetal') },
    get wood() { return staticMat('wood') },
    get concrete() { return staticMat('concrete') },
    get glass() { return staticMat('glass') },
    get foliage() { return staticMat('foliage') },
    get bark() { return staticMat('bark') },
    get sand() { return staticMat('sand') },
    get dirt() { return staticMat('dirt') },
    get asphalt() { return staticMat('asphalt') },
    get roofMetal() { return staticMat('roofMetal') },
    get salt() { return staticMat('salt') },
    get wetSand() { return staticMat('wetSand') },
    get water() { return staticMat('water') },
    get roadLine() { return staticMat('roadLine') },
    paintedMetal,
    emissiveWindow,
    accent,
  }
}

// One PBR library per MaterialLibrary (shares its memoised texture library).
const pbrLibraries = new WeakMap<MaterialLibrary, PbrMaterialLibrary>()

/** Memoised accessor used by model/terrain lanes via `ctx.materials`. */
export function getPbrMaterials(mats: MaterialLibrary): PbrMaterialLibrary {
  let lib = pbrLibraries.get(mats)
  if (!lib) {
    lib = createPbrMaterials(getTextureLibrary(mats), mats)
    pbrLibraries.set(mats, lib)
  }
  return lib
}
