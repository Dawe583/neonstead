/**
 * L04 — pure deterministic core for the Neonstead PBR texture library.
 *
 * No DOM, no Three.js and no canvas code lives here: only the texture
 * specification table, seeded RNG/hash helpers, tileable value noise and
 * colour math. The canvas painters in `paint.ts` build on these primitives so
 * every generated surface is reproducible from its integer seed (the swarm
 * contract forbids Math.random in asset construction).
 *
 * Texture coordinate convention: painters receive a square canvas of
 * `size × size`; all low-frequency noise is evaluated on a lattice whose
 * period divides the tile, so the result wraps seamlessly under
 * RepeatWrapping. Structural grids (panels, planks, corrugation) use cell
 * counts that divide `size` exactly.
 */

export type TextureKind =
  | 'sand'
  | 'duneRipple'
  | 'dirt'
  | 'packedEarth'
  | 'asphalt'
  | 'roadLine'
  | 'concrete'
  | 'copperPanel'
  | 'rustedMetal'
  | 'darkMetal'
  | 'woodPlanks'
  | 'roofMetal'
  | 'bark'
  | 'foliage'
  | 'emissiveWindowStrip'
  | 'saltFlat'
  | 'wetSand'

/**
 * Authoring metadata for one procedural texture kind.
 *
 * `repeat` is the UV repeat baked into the cached CanvasTexture. It is tuned
 * for model-scale surfaces (a 1–6 m prop/building face with 0..1 box UVs).
 * Terrain-scale consumers (L01) should either repaint through
 * `paintColor(kind, ctx, size, seed)` with their own repeat or call
 * `TextureLibrary.tiled(kind, [rx, ry])`; see the L04 report.
 *
 * `roughness` is the tuned mean roughness in 0..1. When `roughnessMap` is
 * true the library also builds a non-color (linear) roughness canvas whose
 * values modulate around white; the material scalar stays `roughness`.
 */
export interface TextureSpec {
  kind: TextureKind
  /** Square canvas edge in pixels (all textures are 512 or 1024). */
  size: 512 | 1024
  /** Default UV repeat baked into the cached texture. */
  repeat: [number, number]
  /** Tuned mean roughness 0..1 (also the scalar for materials without a map). */
  roughness: number
  /** Whether a separate linear roughness canvas is generated. */
  roughnessMap: boolean
  /** Master deterministic seed; the roughness pass derives seed + offset. */
  seed: number
  /** Real-world width in metres one tile depicts at repeat 1 (lane guidance). */
  tileMeters: number
  /** Texture carries meaningful alpha (road dash, emissive window strip). */
  alpha?: boolean
  /** Texture is primarily an emissive mask (windows). */
  emissive?: boolean
  /** Short description for lane docs / debugging. */
  note: string
}

/** Ordered list of every texture kind shipped by L04. */
export const TEXTURE_KINDS: readonly TextureKind[] = [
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
] as const

export const TEXTURE_SPECS: Record<TextureKind, TextureSpec> = {
  sand: {
    kind: 'sand', size: 512, repeat: [1, 1], roughness: 0.97, roughnessMap: true,
    seed: 1101, tileMeters: 2, note: 'Warm wind-blown colony sand with fine grit and sparse pebbles.',
  },
  duneRipple: {
    kind: 'duneRipple', size: 512, repeat: [1, 1], roughness: 0.96, roughnessMap: true,
    seed: 1102, tileMeters: 3, note: 'Dune sand with periodic wind-ripple ridges and troughs.',
  },
  dirt: {
    kind: 'dirt', size: 512, repeat: [1, 1], roughness: 0.96, roughnessMap: true,
    seed: 2101, tileMeters: 2, note: 'Dark trodden soil with clods, grit and small stones.',
  },
  packedEarth: {
    kind: 'packedEarth', size: 512, repeat: [1, 1], roughness: 0.9, roughnessMap: true,
    seed: 2102, tileMeters: 2, note: 'Compacted earth floor / path: smoother, scraped, sparse grit.',
  },
  asphalt: {
    kind: 'asphalt', size: 1024, repeat: [1, 1], roughness: 0.94, roughnessMap: true,
    seed: 3101, tileMeters: 4, note: 'Weathered colony road asphalt with aggregate, patches and cracks.',
  },
  roadLine: {
    kind: 'roadLine', size: 512, repeat: [1, 1], roughness: 0.65, roughnessMap: false,
    seed: 3201, tileMeters: 6, alpha: true,
    note: 'Transparent tile containing one worn amber lane dash (dash + gap period).',
  },
  concrete: {
    kind: 'concrete', size: 1024, repeat: [1, 1], roughness: 0.92, roughnessMap: true,
    seed: 4101, tileMeters: 4, note: 'Warm cast concrete slabs: seams, form-tie holes, stains, cracks.',
  },
  copperPanel: {
    kind: 'copperPanel', size: 1024, repeat: [1, 1], roughness: 0.5, roughnessMap: true,
    seed: 5101, tileMeters: 4, note: 'Weathered copper wall panels: 4x4 grid, rivets, verdigris, streaks.',
  },
  rustedMetal: {
    kind: 'rustedMetal', size: 512, repeat: [1, 1], roughness: 0.86, roughnessMap: true,
    seed: 5201, tileMeters: 2, note: 'Old iron sheet with rust blooms, pits and remaining dark steel.',
  },
  darkMetal: {
    kind: 'darkMetal', size: 512, repeat: [1, 1], roughness: 0.42, roughnessMap: true,
    seed: 5301, tileMeters: 2, note: 'Blue-grey brushed structural metal for trim, frames and rails.',
  },
  woodPlanks: {
    kind: 'woodPlanks', size: 1024, repeat: [1, 1], roughness: 0.8, roughnessMap: true,
    seed: 6101, tileMeters: 2, note: 'Weathered horizontal timber siding: grain, knots, staggered joints.',
  },
  roofMetal: {
    kind: 'roofMetal', size: 1024, repeat: [1, 1], roughness: 0.5, roughnessMap: true,
    seed: 6201, tileMeters: 3, note: 'Corrugated metal roofing with rust streaks, lap seams and rivets.',
  },
  bark: {
    kind: 'bark', size: 512, repeat: [1, 1], roughness: 0.95, roughnessMap: true,
    seed: 7101, tileMeters: 2, note: 'Furrowed alien-tree bark with vertical fissures and moss hints.',
  },
  foliage: {
    kind: 'foliage', size: 512, repeat: [1, 1], roughness: 0.9, roughnessMap: true,
    seed: 7201, tileMeters: 2, note: 'Dense stylized-realistic leaf canopy tile with layered leaf clusters.',
  },
  emissiveWindowStrip: {
    kind: 'emissiveWindowStrip', size: 512, repeat: [1, 1], roughness: 0.4, roughnessMap: false,
    seed: 8101, tileMeters: 3, emissive: true,
    note: 'Opaque dark window-band panel with a 4x2 grid of warm/cool lit windows; doubles as emissive map.',
  },
  saltFlat: {
    kind: 'saltFlat', size: 512, repeat: [1, 1], roughness: 0.85, roughnessMap: true,
    seed: 9101, tileMeters: 4, note: 'Pale salt pan with toroidal Voronoi crust polygons and faint stains.',
  },
  wetSand: {
    kind: 'wetSand', size: 512, repeat: [1, 1], roughness: 0.45, roughnessMap: true,
    seed: 9201, tileMeters: 2, note: 'Damp compact shore sand with smooth wet sheen patches and shell grit.',
  },
}

// ---------------------------------------------------------------------------
// Deterministic RNG + integer hashing (no Math.random anywhere in L04)
// ---------------------------------------------------------------------------

export interface Rng {
  /** Next float in [0, 1). */
  next(): number
  /** Float in [min, max). */
  range(min: number, max: number): number
  /** Integer in [min, maxExclusive). */
  int(min: number, maxExclusive: number): number
  /** Pick one element; throws on an empty list (internal callers guarantee non-empty). */
  pick<T>(items: readonly T[]): T
}

/** Small fast seeded PRNG (mulberry32). Same seed -> identical sequence. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  const next = (): number => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const rng: Rng = {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (min, maxExclusive) => min + Math.floor(next() * (maxExclusive - min)),
    pick<T>(items: readonly T[]): T {
      return items[Math.floor(next() * items.length)] as T
    },
  }
  return rng
}

/**
 * Deterministic 2D integer hash -> [0,1). Uses the same proven integer-mix
 * family as the shipped pixel renderer (src/scenes/pixels.ts hash()).
 */
export function hash2(x: number, y: number, seed = 0): number {
  let h =
    Math.imul(x | 0, 374761393) ^
    Math.imul(y | 0, 668265263) ^
    Math.imul((seed + 1) | 0, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// ---------------------------------------------------------------------------
// Colour math (hex numbers are 0xRRGGBB, matching core/palette.ts)
// ---------------------------------------------------------------------------

export interface RGB {
  r: number
  g: number
  b: number
}

export function hexRgb(hex: number): RGB {
  return { r: (hex >> 16) & 255, g: (hex >> 8) & 255, b: hex & 255 }
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

export function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp01(t)
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  }
}

/** Mix two 0xRRGGBB colours and return the packed result. */
export function mixHex(a: number, b: number, t: number): number {
  const c = mixRgb(hexRgb(a), hexRgb(b), t)
  return (Math.round(c.r) << 16) | (Math.round(c.g) << 8) | Math.round(c.b)
}

export function rgbaCss(c: RGB, alpha = 1): string {
  return `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${clamp01(alpha)})`
}

export function hexCss(hex: number, alpha = 1): string {
  return rgbaCss(hexRgb(hex), alpha)
}

// ---------------------------------------------------------------------------
// Seamless tileable value noise
// ---------------------------------------------------------------------------

function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t)
}

/**
 * Value noise on a `cells × cells` periodic lattice evaluated over a
 * `size × size` tile. The lattice wraps, so noise at px=size equals px=0:
 * textures built from this tile seamlessly under RepeatWrapping.
 */
export function tileNoise(
  px: number,
  py: number,
  size: number,
  cells: number,
  seed: number,
): number {
  const gx = (px / size) * cells
  const gy = (py / size) * cells
  const ix = Math.floor(gx)
  const iy = Math.floor(gy)
  const fx = smoothstep(gx - ix)
  const fy = smoothstep(gy - iy)
  const x0 = mod(ix, cells)
  const y0 = mod(iy, cells)
  const x1 = (x0 + 1) % cells
  const y1 = (y0 + 1) % cells
  const a = hash2(x0, y0, seed)
  const b = hash2(x1, y0, seed)
  const c = hash2(x0, y1, seed)
  const d = hash2(x1, y1, seed)
  const top = a + (b - a) * fx
  const bottom = c + (d - c) * fx
  return top + (bottom - top) * fy
}

/**
 * Fractal sum of periodic value-noise octaves. `cells` is the base lattice
 * count; each octave doubles it (still an integer period, still tileable).
 * Returns roughly 0..1.
 */
export function tileFbm(
  px: number,
  py: number,
  size: number,
  cells: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0
  let amplitude = 0.5
  let norm = 0
  let lattice = cells
  for (let o = 0; o < octaves; o++) {
    sum += amplitude * tileNoise(px, py, size, lattice, seed + o * 131)
    norm += amplitude
    amplitude *= 0.5
    lattice *= 2
  }
  return sum / norm
}

/**
 * Toroidal (wrap-around) distance between two points in a square tile.
 * Used by the salt-flat Voronoi cracks so polygon edges cross tile seams.
 */
export function toroidalDistance(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  size: number,
): number {
  let dx = Math.abs(x1 - x2)
  let dy = Math.abs(y1 - y2)
  if (dx > size / 2) dx = size - dx
  if (dy > size / 2) dy = size - dy
  return Math.sqrt(dx * dx + dy * dy)
}
