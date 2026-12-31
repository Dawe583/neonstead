/**
 * L04 — cached high-resolution procedural texture library.
 *
 * `createTextureLibrary(mats)` builds the 17 PBR texture sets lazily and
 * caches them per library instance. Every texture is created through
 * `MaterialLibrary.canvasTexture`, so it is tracked and disposed with the
 * world. Roughness maps are separate non-color canvases (`srgb: false`).
 *
 * Model lanes normally do NOT call the constructor directly: use
 * `getTextureLibrary(ctx.materials)`, which is memoised per MaterialLibrary
 * via a WeakMap. That lets every lane share one set of GPU textures without
 * any change to the frozen `ModelContext` contract.
 *
 * Terrain-scale tiling: the cached textures use model-scale default repeats
 * (see TEXTURE_SPECS). For large ground surfaces use `tiled(kind, repeat)`
 * (another tracked texture with a custom repeat) or bake your own via
 * `mats.canvasTexture(size, (ctx, s) => paintColor(kind, ctx, s), { repeat })`.
 */
import type * as THREE from 'three'
import type { MaterialLibrary } from '../core/MaterialLibrary'
import {
  TEXTURE_KINDS,
  TEXTURE_SPECS,
  type TextureKind,
} from './textureCore'
import { PAINTERS } from './paint'

export interface PbrTextureSet {
  kind: TextureKind
  /** sRGB colour map (alpha included for roadLine / emissive strip). */
  map: THREE.CanvasTexture
  /** Linear roughness modulation map, when the kind defines one. */
  roughnessMap?: THREE.CanvasTexture
  size: number
  repeat: [number, number]
}

export interface TextureLibrary {
  readonly kinds: readonly TextureKind[]
  /** Return the cached default texture set for a kind (builds on first call). */
  get(kind: TextureKind): PbrTextureSet
  /**
   * Return a tracked texture set with a custom UV repeat. Results are cached
   * per `kind:rx:ry`. Use for terrain / road-scale tiling.
   */
  tiled(kind: TextureKind, repeat: [number, number]): PbrTextureSet

  sand(): PbrTextureSet
  duneRipple(): PbrTextureSet
  dirt(): PbrTextureSet
  packedEarth(): PbrTextureSet
  asphalt(): PbrTextureSet
  roadLine(): PbrTextureSet
  concrete(): PbrTextureSet
  copperPanel(): PbrTextureSet
  rustedMetal(): PbrTextureSet
  darkMetal(): PbrTextureSet
  woodPlanks(): PbrTextureSet
  roofMetal(): PbrTextureSet
  bark(): PbrTextureSet
  foliage(): PbrTextureSet
  emissiveWindowStrip(): PbrTextureSet
  saltFlat(): PbrTextureSet
  wetSand(): PbrTextureSet
}

function buildSet(
  mats: MaterialLibrary,
  kind: TextureKind,
  repeatOverride?: [number, number],
): PbrTextureSet {
  const spec = TEXTURE_SPECS[kind]
  const repeat = repeatOverride ?? spec.repeat
  const painter = PAINTERS[kind]
  const map = mats.canvasTexture(
    spec.size,
    (ctx, size) => painter.color(ctx, size, spec.seed),
    { repeat },
  )
  let roughnessMap: THREE.CanvasTexture | undefined
  if (spec.roughnessMap && painter.roughness) {
    roughnessMap = mats.canvasTexture(
      spec.size,
      (ctx, size) => painter.roughness?.(ctx, size, spec.seed + 700),
      { repeat, srgb: false },
    )
  }
  return { kind, map, roughnessMap, size: spec.size, repeat: [repeat[0], repeat[1]] }
}

/** Create a lazy, cached texture library bound to one MaterialLibrary. */
export function createTextureLibrary(mats: MaterialLibrary): TextureLibrary {
  const cache = new Map<TextureKind, PbrTextureSet>()
  const tiledCache = new Map<string, PbrTextureSet>()

  const get = (kind: TextureKind): PbrTextureSet => {
    let set = cache.get(kind)
    if (!set) {
      set = buildSet(mats, kind)
      cache.set(kind, set)
    }
    return set
  }

  const tiled = (kind: TextureKind, repeat: [number, number]): PbrTextureSet => {
    const key = `${kind}:${repeat[0]}x${repeat[1]}`
    let set = tiledCache.get(key)
    if (!set) {
      set = buildSet(mats, kind, repeat)
      tiledCache.set(key, set)
    }
    return set
  }

  return {
    kinds: TEXTURE_KINDS,
    get,
    tiled,
    sand: () => get('sand'),
    duneRipple: () => get('duneRipple'),
    dirt: () => get('dirt'),
    packedEarth: () => get('packedEarth'),
    asphalt: () => get('asphalt'),
    roadLine: () => get('roadLine'),
    concrete: () => get('concrete'),
    copperPanel: () => get('copperPanel'),
    rustedMetal: () => get('rustedMetal'),
    darkMetal: () => get('darkMetal'),
    woodPlanks: () => get('woodPlanks'),
    roofMetal: () => get('roofMetal'),
    bark: () => get('bark'),
    foliage: () => get('foliage'),
    emissiveWindowStrip: () => get('emissiveWindowStrip'),
    saltFlat: () => get('saltFlat'),
    wetSand: () => get('wetSand'),
  }
}

// One shared library per MaterialLibrary instance (WeakMap does not extend
// lifetime: when the world's MaterialLibrary is GC'd, its texture cache follows).
const libraries = new WeakMap<MaterialLibrary, TextureLibrary>()

/** Memoised accessor used by model/terrain lanes via `ctx.materials`. */
export function getTextureLibrary(mats: MaterialLibrary): TextureLibrary {
  let lib = libraries.get(mats)
  if (!lib) {
    lib = createTextureLibrary(mats)
    libraries.set(mats, lib)
  }
  return lib
}
