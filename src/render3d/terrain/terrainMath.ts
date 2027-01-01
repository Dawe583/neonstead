/**
 * Pure terrain math + deterministic color/road helpers for the L01 terrain
 * lane. No Three.js, no DOM: every function here is unit-testable in node.
 *
 * Coordinate convention (see src/render3d/coords.ts): one tile == one 3D
 * unit. Tile `(tx, ty)` covers the unit square x[tx, tx+1], z[ty, ty+1],
 * with its centre at (tx + 0.5, ty + 0.5). Data coordinates in
 * src/data/world.ts are integer tile indices.
 */
import { HEIGHT, WIDTH, noise, roads, terrain, zoneAt } from '../../data/world'
import type { Zone } from '../../data/world'
import { SEABED_RAMP, ZONE_STYLES } from './terrainPalette'

// ---------------------------------------------------------------------------
// Chunk grid
// ---------------------------------------------------------------------------

/** Edge length of one terrain chunk in tiles / 3D units. */
export const CHUNK_SIZE = 32

/** Default baked texture resolution per chunk (px). 16 px per tile. */
export const CHUNK_TEX_SIZE = 512

/** Low-resolution color-field samples per tile (smooth zone blending). */
export const CHUNK_FIELD_SAMPLES = 4

export const CHUNKS_X = Math.ceil(WIDTH / CHUNK_SIZE) // 10
export const CHUNKS_Z = Math.ceil(HEIGHT / CHUNK_SIZE) // 8
export const CHUNK_COUNT = CHUNKS_X * CHUNKS_Z // 80

export interface ChunkCoord {
  cx: number
  cz: number
}

/** Stable chunk identifier used for mesh names, texture names and tests. */
export function chunkKey(cx: number, cz: number): string {
  return `${cx}|${cz}`
}

/** Inverse of {@link chunkKey}; returns null for malformed keys. */
export function parseChunkKey(key: string): ChunkCoord | null {
  const match = /^(-?\d+)\|(-?\d+)$/.exec(key)
  if (!match) return null
  return { cx: Number(match[1]), cz: Number(match[2]) }
}

/** Chunk coordinate containing the given tile. */
export function chunkCoordAtTile(tx: number, ty: number): ChunkCoord {
  return { cx: Math.floor(tx / CHUNK_SIZE), cz: Math.floor(ty / CHUNK_SIZE) }
}

/** Chunk key containing the given tile. */
export function chunkKeyAtTile(tx: number, ty: number): string {
  const c = chunkCoordAtTile(tx, ty)
  return chunkKey(c.cx, c.cz)
}

/** World-space (tile-corner) origin of a chunk. */
export function chunkOrigin(cx: number, cz: number): { x: number; z: number } {
  return { x: cx * CHUNK_SIZE, z: cz * CHUNK_SIZE }
}

/** Inclusive tile range covered by a chunk, clamped to the world bounds. */
export function chunkTileRange(cx: number, cz: number): {
  tx0: number
  ty0: number
  tx1: number
  ty1: number
} {
  const tx0 = cx * CHUNK_SIZE
  const ty0 = cz * CHUNK_SIZE
  return {
    tx0,
    ty0,
    tx1: Math.min(WIDTH, tx0 + CHUNK_SIZE) - 1,
    ty1: Math.min(HEIGHT, ty0 + CHUNK_SIZE) - 1,
  }
}

/** Every chunk coordinate in the world, row-major (cz outer, cx inner). */
export function allChunkCoords(): ChunkCoord[] {
  const out: ChunkCoord[] = []
  for (let cz = 0; cz < CHUNKS_Z; cz++) {
    for (let cx = 0; cx < CHUNKS_X; cx++) out.push({ cx, cz })
  }
  return out
}

// ---------------------------------------------------------------------------
// Zones
// ---------------------------------------------------------------------------

/**
 * Zone at a tile coordinate. Thin, integer-tile wrapper around the
 * simulation's authoritative `zoneAt` (src/data/world.ts).
 */
export function terrainZoneAtTile(tx: number, ty: number): Zone {
  return zoneAt(Math.floor(tx), Math.floor(ty))
}

// ---------------------------------------------------------------------------
// Deterministic hashing / RNG (never Math.random for generated content)
// ---------------------------------------------------------------------------

/** Fast 32-bit integer hash (FNV-ish finalizer chain); returns uint32. */
export function hashInt(...parts: number[]): number {
  let h = 0x811c9dc5
  for (const part of parts) {
    h = Math.imul(h ^ (part | 0), 0x01000193)
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x7feb352d)
  h ^= h >>> 15
  h = Math.imul(h, 0x846ca68b)
  h ^= h >>> 16
  return h >>> 0
}

/** Deterministic pseudo-random number in [0, 1) from integer parts. */
export function hashUnit(...parts: number[]): number {
  return hashInt(...parts) / 4294967296
}

/** Seeded small deterministic RNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------
// Color helpers
// ---------------------------------------------------------------------------

export interface RGB {
  r: number
  g: number
  b: number
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v
}

export function hexToRgb(hex: number): RGB {
  return { r: (hex >> 16) & 255, g: (hex >> 8) & 255, b: hex & 255 }
}

export function rgbToCss(c: RGB, alpha = 1): string {
  const r = Math.round(c.r)
  const g = Math.round(c.g)
  const b = Math.round(c.b)
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp01(t)
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  }
}

export function scaleRgb(c: RGB, factor: number): RGB {
  return { r: clamp255(c.r * factor), g: clamp255(c.g * factor), b: clamp255(c.b * factor) }
}

/** Interpolate a dark→light hex ramp at t ∈ [0,1]. */
export function rampColor(ramp: readonly number[], t: number): RGB {
  const f = clamp01(t) * (ramp.length - 1)
  const i = Math.floor(f)
  const j = Math.min(ramp.length - 1, i + 1)
  return mixRgb(hexToRgb(ramp[i]), hexToRgb(ramp[j]), f - i)
}

/** Representative mid-tone for a zone. */
export function zoneBaseRgb(zone: Zone): RGB {
  return hexToRgb(ZONE_STYLES[zone].base)
}

/** Ramp colour for a zone at t ∈ [0,1] (dark → light). */
export function zoneRampColor(zone: Zone, t: number): RGB {
  return rampColor(ZONE_STYLES[zone].ramp, t)
}

// ---------------------------------------------------------------------------
// Tile-scale noise (wraps the simulation's deterministic integer `noise`)
// ---------------------------------------------------------------------------

/** Simulation `noise()` normalised from 0..100 to 0..1. */
export function tileNoise01(tx: number, ty: number, seed = 0): number {
  return noise(tx | 0, ty | 0, seed) / 100
}

/**
 * Smooth (smoothstep-bilinear) value noise built from the integer `noise`
 * lattice. Coordinates are continuous tile coordinates; the result is
 * continuous across tile borders so baked zone colour fields do not facet.
 */
export function smoothTileNoise(wx: number, wz: number, seed = 0): number {
  const x0 = Math.floor(wx)
  const z0 = Math.floor(wz)
  const fx = wx - x0
  const fz = wz - z0
  const sx = fx * fx * (3 - 2 * fx)
  const sz = fz * fz * (3 - 2 * fz)
  const n00 = tileNoise01(x0, z0, seed)
  const n10 = tileNoise01(x0 + 1, z0, seed)
  const n01 = tileNoise01(x0, z0 + 1, seed)
  const n11 = tileNoise01(x0 + 1, z0 + 1, seed)
  const top = n00 + (n10 - n00) * sx
  const bottom = n01 + (n11 - n01) * sx
  return top + (bottom - top) * sz
}

// ---------------------------------------------------------------------------
// Ground colour
// ---------------------------------------------------------------------------

/**
 * Canonical discrete colour for one tile: zone ramp selected by the
 * simulation noise field. Used by tests and as the tile-scale component of
 * the baked continuous colour field.
 */
export function groundColorAtTile(tx: number, ty: number): RGB {
  const x = Math.floor(tx)
  const y = Math.floor(ty)
  if (terrain(x, y) === 'water') {
    return rampColor(SEABED_RAMP, 0.25 + tileNoise01(x, y, 23) * 0.55)
  }
  const zone = terrainZoneAtTile(x, y)
  const n = tileNoise01(x, y, 11)
  return zoneRampColor(zone, 0.08 + n * 0.84)
}

// Stencil used to soften zone borders: average zone base colours over a
// small kernel so a hard rectangle boundary becomes a ~1.4 tile blend.
// Offsets are chosen so every floor() jump lands at fractional tile
// positions 0.35/0.5/0.65, never on an integer chunk border: a centre tap
// would otherwise put a small colour step exactly on chunk seams.
const ZONE_STENCIL: ReadonlyArray<readonly [number, number]> = [
  [0.35, 0],
  [-0.35, 0],
  [0, 0.35],
  [0, -0.35],
  [0.65, 0],
  [-0.65, 0],
  [0, 0.65],
  [0, -0.65],
  [0.5, 0.5],
  [-0.5, 0.5],
  [0.5, -0.5],
  [-0.5, -0.5],
]

/** Smoothly blended zone base colour at continuous tile coordinates. */
export function blendedZoneRgb(wx: number, wz: number): RGB {
  let r = 0
  let g = 0
  let b = 0
  for (const [ox, oz] of ZONE_STENCIL) {
    const c = zoneBaseRgb(zoneAt(Math.floor(wx + ox), Math.floor(wz + oz)))
    r += c.r
    g += c.g
    b += c.b
  }
  const n = ZONE_STENCIL.length
  return { r: r / n, g: g / n, b: b / n }
}

/**
 * Continuous ground colour for the baked field: blended zone base modulated
 * by three octaves of tile-scale noise. Every input is a global continuous
 * function, so values match across chunk borders. Water tiles resolve to a
 * dark seabed ramp (the L02 water layer paints the actual water on top).
 */
export function groundColorContinuous(wx: number, wz: number): RGB {
  const tx = Math.floor(wx)
  const ty = Math.floor(wz)
  if (terrain(tx, ty) === 'water') {
    return rampColor(SEABED_RAMP, 0.2 + smoothTileNoise(wx, wz, 23) * 0.6)
  }
  const base = blendedZoneRgb(wx, wz)
  const fine = smoothTileNoise(wx, wz, 7)
  const broad = smoothTileNoise(wx * 0.25 + 53.7, wz * 0.25 + 91.3, 19)
  const micro = smoothTileNoise(wx * 2 + 11.1, wz * 2 + 7.7, 29)
  const shade = 0.86 + (fine * 0.55 + broad * 0.3 + micro * 0.15) * 0.3
  return scaleRgb(base, shade)
}

/**
 * Smooth 0..1 wet-sand factor at a continuous point, derived from the
 * distance to nearby water tiles. Unlike a per-tile boolean this ramps over
 * ~1.6 tiles, so the baked shoreline has no hard outer edge.
 */
export function wetnessAt(wx: number, wz: number): number {
  const tx = Math.floor(wx)
  const ty = Math.floor(wz)
  let wet = 0
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (terrain(tx + dx, ty + dy) !== 'water') continue
      // Distance from the sample point to the water tile's unit square.
      const closestX = Math.min(Math.max(wx, tx + dx), tx + dx + 1)
      const closestZ = Math.min(Math.max(wz, ty + dy), ty + dy + 1)
      const dist = Math.hypot(wx - closestX, wz - closestZ)
      wet = Math.max(wet, clamp01(1 - dist / 1.6))
    }
  }
  return wet
}

// ---------------------------------------------------------------------------
// Roads (data/world.ts `roads`: inclusive tile-coordinate line segments)
// ---------------------------------------------------------------------------

export type RoadAxis = 'h' | 'v' | 'free'

export interface RoadSegment {
  index: number
  axis: RoadAxis
  /** Original inclusive tile bounds. */
  tx1: number
  ty1: number
  tx2: number
  ty2: number
  /**
   * Centreline endpoints in tile-corner world units. An inclusive tile
   * range [x1, x2] becomes a corner span [x1, x2 + 1]; the centre row of a
   * horizontal road at tile y is y + 0.5.
   */
  ax: number
  az: number
  bx: number
  bz: number
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  length: number
}

let segmentCache: RoadSegment[] | null = null

/** Parsed, normalised road centre-lines (cached; data is static). */
export function roadSegments(): RoadSegment[] {
  if (segmentCache) return segmentCache
  segmentCache = roads.map((row, index) => {
    const [rawX1, rawY1, rawX2, rawY2] = row
    const tx1 = Math.min(rawX1, rawX2)
    const tx2 = Math.max(rawX1, rawX2)
    const ty1 = Math.min(rawY1, rawY2)
    const ty2 = Math.max(rawY1, rawY2)
    const horizontal = rawY1 === rawY2
    const vertical = rawX1 === rawX2

    let ax: number
    let az: number
    let bx: number
    let bz: number
    let axis: RoadAxis
    if (horizontal) {
      axis = 'h'
      ax = tx1
      az = rawY1 + 0.5
      bx = tx2 + 1
      bz = rawY1 + 0.5
    } else if (vertical) {
      axis = 'v'
      ax = rawX1 + 0.5
      az = ty1
      bx = rawX1 + 0.5
      bz = ty2 + 1
    } else {
      axis = 'free'
      ax = rawX1 + 0.5
      az = rawY1 + 0.5
      bx = rawX2 + 0.5
      bz = rawY2 + 0.5
    }

    return {
      index,
      axis,
      tx1,
      ty1,
      tx2,
      ty2,
      ax,
      az,
      bx,
      bz,
      minX: Math.min(ax, bx),
      maxX: Math.max(ax, bx),
      minZ: Math.min(az, bz),
      maxZ: Math.max(az, bz),
      length: Math.hypot(bx - ax, bz - az),
    }
  })
  return segmentCache
}

export interface RoadCrossing {
  x: number
  z: number
}

let crossingCache: RoadCrossing[] | null = null

/** Unique horizontal/vertical road centre-line crossings in world units. */
export function roadCrossings(): RoadCrossing[] {
  if (crossingCache) return crossingCache
  const segs = roadSegments()
  const horizontal = segs.filter(s => s.axis === 'h')
  const vertical = segs.filter(s => s.axis === 'v')
  const seen = new Set<string>()
  const out: RoadCrossing[] = []
  for (const h of horizontal) {
    for (const v of vertical) {
      if (v.ax >= h.minX && v.ax <= h.maxX && h.az >= v.minZ && h.az <= v.maxZ) {
        const key = `${v.ax.toFixed(2)}|${h.az.toFixed(2)}`
        if (seen.has(key)) continue
        seen.add(key)
        out.push({ x: v.ax, z: h.az })
      }
    }
  }
  crossingCache = out
  return out
}

/**
 * Whether a centre-dash at `along` (world coordinate along the segment
 * axis) would sit inside an intersection box and should be skipped.
 */
export function dashBlockedByCrossing(seg: RoadSegment, along: number): boolean {
  for (const c of roadCrossings()) {
    if (seg.axis === 'h') {
      if (Math.abs(c.z - seg.az) < 0.01 && Math.abs(c.x - along) < 1.05) return true
    } else if (seg.axis === 'v') {
      if (Math.abs(c.x - seg.ax) < 0.01 && Math.abs(c.z - along) < 1.05) return true
    }
  }
  return false
}
