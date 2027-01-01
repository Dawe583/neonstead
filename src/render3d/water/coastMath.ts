/**
 * Pure coast / water / shoreline math for the L02 water + coast lane.
 *
 * No `three` import here on purpose: the whole module (and its tests) runs in
 * node without a WebGL context. The geometry builders in `index.ts` consume
 * these structures.
 *
 * The water mask is a faithful port of `computeTerrain` in `src/data/world.ts`
 * (the `terrain(x,y) === 'water'` branch), evaluated WITHOUT the road override
 * so road tiles that cross a bay are still recognised as water underneath the
 * causeway deck. Keep the formula in sync with `data/world.ts`.
 */
import { HEIGHT, WIDTH, roads, zoneAt } from '../../data/world'
import { footwayTiles } from '../../systems/shoreSurvey'

// ---------------------------------------------------------------------------
// World / y-level contract (see lane report for orchestrator integration)
// ---------------------------------------------------------------------------

/**
 * Nominal top of land / road deck in tile units (simulation ground y = 0).
 * The L01 terrain lane currently ships ONE full-coverage flat plane at y = 0
 * per 32×32 chunk, painting water tiles as a dark seabed (its smoke test
 * enforces mesh y = 0). The water layer therefore composes ON TOP of that
 * plane: the visible sea is a translucent sheet a few centimetres above it,
 * and the stratified shore is a stepped bluff rising above y = 0 (a downward
 * cliff face would be occluded by the terrain plane over the water tiles).
 *
 * If a later integration makes terrain omit/lower water-tile surfaces, the
 * sea can drop to a true negative level and `SKIRT_BOTTOM_Y` becomes the
 * visible cliff/pile depth; the support geometry already extends there.
 */
export const LAND_TOP_Y = 0
/** Visible sea surface height in the flat-terrain composition. */
export const WATER_SURFACE_Y = 0.05
/** Foam band height (above the water sheet). */
export const FOAM_Y = WATER_SURFACE_Y + 0.045
/** Sun-glint point height. */
export const GLINT_Y = WATER_SURFACE_Y + 0.085
/** Deep extent of bridge piles / future cliff drop, below the terrain plane. */
export const SKIRT_BOTTOM_Y = -2.4

/** How far the analytic shoreline curve is shifted for the outer shelf. */
export const OUTER_SHELF_OFFSET = 92
/** Eastern limit of the Ion Coast water body (data/world.ts `x < 286`). */
export const COAST_EAST_LIMIT = 286
/** Latitude where the Saltstrand zone begins (data/world.ts `y >= 176`). */
export const STRAND_START_Y = 176

// ---------------------------------------------------------------------------
// Analytic shoreline curve (port of data/world.ts)
// ---------------------------------------------------------------------------

/**
 * The curved Ion Coast shoreline at tile row `y`: the inner shore x position.
 * The outer shelf shore sits `OUTER_SHELF_OFFSET` tiles further east.
 */
export function shoreCurveX(y: number): number {
  return 81 + Math.sin(y * 0.24) * 5 + Math.max(0, y - 57) * 0.55
}

/**
 * Raw water predicate: exactly the `coast` branch of `computeTerrain`, ignoring
 * roads. Returns true for sea / bay / mere tiles even when a road crosses them.
 */
export function rawWaterTile(x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return false
  if (zoneAt(x, y) !== 'coast') return false
  const shore = shoreCurveX(y)
  return x > shore && !(x >= 112 && x < shore + OUTER_SHELF_OFFSET) && x < COAST_EAST_LIMIT
}

/**
 * Cheap analytic distance (tile units) from a point to the nearest modelled
 * shoreline curve. This is an approximation used for LOD / classification
 * fallbacks; `buildCoastGrid` provides the exact grid distance field.
 */
export function approxShoreDistance(x: number, y: number): number {
  const cy = Math.min(STRAND_START_Y - 1, Math.max(32, y))
  const inner = shoreCurveX(cy)
  const outer = inner + OUTER_SHELF_OFFSET
  return Math.min(
    Math.abs(x - inner),
    Math.abs(x - outer),
    Math.abs(x - COAST_EAST_LIMIT),
  )
}

// ---------------------------------------------------------------------------
// Grid: mask, chamfer distance field, shore edges, bridge supports
// ---------------------------------------------------------------------------

export interface CoastEdge {
  /** Integer grid-corner endpoints (tile coordinates). */
  x1: number
  z1: number
  x2: number
  z2: number
  /** Unit normal pointing from land toward water. */
  nx: number
  nz: number
  /** Water tile adjacent to this edge (mask edges only; -1 for map edges). */
  wx: number
  wy: number
  /** Land tile adjacent to this edge (-1 for map edges). */
  lx: number
  ly: number
  /** True when the land side is Saltstrand (low salt scarp, not rock cliff). */
  strand: boolean
  /** True for the synthetic open-ocean edges beyond the map border. */
  outer: boolean
}

export interface BridgeSupport {
  /** World tile-unit position (tile centre). */
  x: number
  z: number
  kind: 'road' | 'footway'
  /** Source road segment index for road supports, -1 otherwise. */
  roadIndex: number
}

export interface CoastGrid {
  width: number
  height: number
  /** 1 for raw water tiles (roads ignored). */
  water: Uint8Array
  waterCount: number
  /** Chamfer distance in tile units to the nearest land tile; 0 on land. */
  landDistance: Float32Array
  edges: CoastEdge[]
  supports: BridgeSupport[]
  /** Inclusive tile bounds of the water mask. */
  minX: number
  maxX: number
  minY: number
  maxY: number
}

const SQRT2 = Math.SQRT2

/**
 * Build the deterministic coast grid: water mask, two-pass chamfer distance
 * field, every land/water boundary edge and every causeway support position.
 * Pure and allocation-heavy only at construction time (never per frame).
 */
export function buildCoastGrid(): CoastGrid {
  const water = new Uint8Array(WIDTH * HEIGHT)
  let waterCount = 0
  let minX = WIDTH
  let maxX = -1
  let minY = HEIGHT
  let maxY = -1
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (!rawWaterTile(x, y)) continue
      water[y * WIDTH + x] = 1
      waterCount++
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }

  // Chamfer distance to land: land cells seed 0, water cells start INF.
  const INF = 1e6
  const dist = new Float32Array(WIDTH * HEIGHT)
  for (let i = 0; i < dist.length; i++) dist[i] = water[i] ? INF : 0
  const at = (x: number, y: number): number => dist[y * WIDTH + x]
  const relax = (x: number, y: number, nx: number, ny: number, w: number) => {
    if (nx < 0 || ny < 0 || nx >= WIDTH || ny >= HEIGHT) return
    const candidate = at(nx, ny) + w
    const i = y * WIDTH + x
    if (candidate < dist[i]) dist[i] = candidate
  }
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (!water[y * WIDTH + x]) continue
      relax(x, y, x - 1, y, 1)
      relax(x, y, x, y - 1, 1)
      relax(x, y, x - 1, y - 1, SQRT2)
      relax(x, y, x + 1, y - 1, SQRT2)
    }
  }
  for (let y = HEIGHT - 1; y >= 0; y--) {
    for (let x = WIDTH - 1; x >= 0; x--) {
      if (!water[y * WIDTH + x]) continue
      relax(x, y, x + 1, y, 1)
      relax(x, y, x, y + 1, 1)
      relax(x, y, x + 1, y + 1, SQRT2)
      relax(x, y, x - 1, y + 1, SQRT2)
    }
  }

  const edges: CoastEdge[] = []
  const pushEdge = (e: CoastEdge) => edges.push(e)
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (!water[y * WIDTH + x]) continue
      // North neighbour (land at y-1): border z = y, land -> water normal +z.
      if (y > 0 && !water[(y - 1) * WIDTH + x]) {
        pushEdge({ x1: x, z1: y, x2: x + 1, z2: y, nx: 0, nz: 1, wx: x, wy: y, lx: x, ly: y - 1, strand: zoneAt(x, y - 1) === 'strand', outer: false })
      }
      // South neighbour: border z = y+1, normal -z.
      if (y < HEIGHT - 1 && !water[(y + 1) * WIDTH + x]) {
        pushEdge({ x1: x, z1: y + 1, x2: x + 1, z2: y + 1, nx: 0, nz: -1, wx: x, wy: y, lx: x, ly: y + 1, strand: zoneAt(x, y + 1) === 'strand', outer: false })
      }
      // West neighbour: border x = x, normal +x.
      if (x > 0 && !water[y * WIDTH + (x - 1)]) {
        pushEdge({ x1: x, z1: y, x2: x, z2: y + 1, nx: 1, nz: 0, wx: x, wy: y, lx: x - 1, ly: y, strand: zoneAt(x - 1, y) === 'strand', outer: false })
      }
      // East neighbour: border x = x+1, normal -x.
      if (x < WIDTH - 1 && !water[y * WIDTH + (x + 1)]) {
        pushEdge({ x1: x + 1, z1: y, x2: x + 1, z2: y + 1, nx: -1, nz: 0, wx: x, wy: y, lx: x + 1, ly: y, strand: zoneAt(x + 1, y) === 'strand', outer: false })
      }
    }
  }

  // Open ocean beyond the Saltstrand / Ion Coast map borders. The legacy
  // renderer only paints inside the tile map; these synthetic edges let the
  // 3D coast continue to the horizon instead of ending in a void.
  // South map border (z = HEIGHT), strand side from x = 48 eastwards.
  pushEdge({ x1: 48, z1: HEIGHT, x2: WIDTH, z2: HEIGHT, nx: 0, nz: 1, wx: -1, wy: -1, lx: -1, ly: -1, strand: true, outer: true })
  // East map border (x = WIDTH): coast rock from y=32..176, strand scarp south.
  pushEdge({ x1: WIDTH, z1: 32, x2: WIDTH, z2: STRAND_START_Y, nx: 1, nz: 0, wx: -1, wy: -1, lx: -1, ly: -1, strand: false, outer: true })
  pushEdge({ x1: WIDTH, z1: STRAND_START_Y, x2: WIDTH, z2: HEIGHT, nx: 1, nz: 0, wx: -1, wy: -1, lx: -1, ly: -1, strand: true, outer: true })

  const supports = buildSupports(water)

  return { width: WIDTH, height: HEIGHT, water, waterCount, landDistance: dist, edges, supports, minX, maxX, minY, maxY }
}

// ---------------------------------------------------------------------------
// Causeway / footway supports
// ---------------------------------------------------------------------------

/** Pillar spacing along a road centreline, in tile units. */
export const CAUSEWAY_SPACING = 2.6
/** Footway pile spacing (the shoreSurvey boardwalk is narrower). */
export const FOOTWAY_PILE_SPACING = 1.0

function supportKey(x: number, z: number): string {
  return `${Math.round(x * 2)}:${Math.round(z * 2)}`
}

/**
 * Find road centreline points that cross raw water and turn them into pillar
 * positions. Roads are axis-aligned segments in data/world.ts. Overlapping
 * segments (junctions) are de-duplicated on a half-tile key.
 */
export function buildSupports(water?: Uint8Array): BridgeSupport[] {
  const mask = water ?? buildCoastGrid().water
  const out: BridgeSupport[] = []
  const seen = new Set<string>()
  const add = (x: number, z: number, kind: BridgeSupport['kind'], roadIndex: number) => {
    const key = supportKey(x, z)
    if (seen.has(key)) return
    seen.add(key)
    out.push({ x, z, kind, roadIndex })
  }
  const isWaterAt = (tx: number, ty: number): boolean =>
    tx >= 0 && ty >= 0 && tx < WIDTH && ty < HEIGHT && mask[ty * WIDTH + tx] === 1

  roads.forEach((seg, roadIndex) => {
    const [x1, y1, x2, y2] = seg
    const horizontal = y1 === y2
    const length = horizontal ? Math.abs(x2 - x1) : Math.abs(y2 - y1)
    if (length === 0) return
    const steps = Math.max(1, Math.round(length / CAUSEWAY_SPACING))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      // Tile-centre coordinates: tile index + 0.5 (see coords.ts).
      const tx = horizontal ? x1 + (x2 - x1) * t + 0.5 : x1 + 0.5
      const ty = horizontal ? y1 + 0.5 : y1 + (y2 - y1) * t + 0.5
      if (isWaterAt(Math.floor(tx), Math.floor(ty))) add(tx, ty, 'road', roadIndex)
    }
    // Always consider the exact segment ends (short crossings can be missed by
    // the regular spacing when both ends sit just inside the water).
    for (const [ex, ey] of [[x1, y1], [x2, y2]] as const) {
      if (isWaterAt(ex, ey)) add(ex + 0.5, ey + 0.5, 'road', roadIndex)
    }
  })

  // The Public Footway boardwalk (systems/shoreSurvey) runs over the eastern
  // bay; provide slender piles even though its deck is owned elsewhere.
  for (const p of footwayTiles) {
    if (isWaterAt(p.x, p.y)) add(p.x + 0.5, p.y + 0.5, 'footway', -1)
  }
  return out
}

// ---------------------------------------------------------------------------
// Wave / foam math (all pure, bounded, periodic)
// ---------------------------------------------------------------------------

/** Time coefficient of the primary wave phase (radians / second). */
export const WAVE_TIME_SPEED = 1.7
/** Time coefficient of the foam pulse. */
export const FOAM_TIME_SPEED = 1.9

/**
 * Deterministic travelling wave phase at world tile point (x, z). Spatial
 * distortion is static so the whole function is exactly periodic in time with
 * `WAVE_PERIOD`.
 */
export function wavePhase(x: number, z: number, time: number): number {
  const warp = Math.sin(x * 0.13 + z * 0.07) * 1.2 + Math.cos(z * 0.11 - x * 0.05) * 0.8
  return x * 0.55 + z * 0.31 + warp + time * WAVE_TIME_SPEED
}

/** Normalised wave value in [-1, 1]. */
export function waveValue(x: number, z: number, time: number): number {
  return Math.sin(wavePhase(x, z, time))
}

/** Wave height in tile units (small ripple amplitude). */
export function waveHeight(x: number, z: number, time: number, amplitude = 0.045): number {
  return waveValue(x, z, time) * amplitude
}

export const WAVE_PERIOD = (Math.PI * 2) / WAVE_TIME_SPEED
export const FOAM_PERIOD = (Math.PI * 2) / FOAM_TIME_SPEED

/** Gentle global foam pulse in [0, 1], periodic with `FOAM_PERIOD`. */
export function foamPulse(time: number, phase = 0): number {
  return 0.5 + 0.5 * Math.sin(time * FOAM_TIME_SPEED + phase)
}

export function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0
  return v < 0 ? 0 : v > 1 ? 1 : v
}

/**
 * Foam band alpha. `edge01` is the across-band position / shore proximity in
 * [0,1] (1 = brightest at the waterline). The result is bounded [0,1] and
 * exactly periodic in time with `FOAM_PERIOD`.
 */
export function foamAlpha(time: number, edge01: number, phase = 0): number {
  const edge = clamp01(edge01)
  const pulse = 0.68 + 0.32 * foamPulse(time, phase)
  return clamp01(edge * pulse)
}

// ---------------------------------------------------------------------------
// Stratified shore bluff profile (the real-3D successor of the iso cliff skirt)
// ---------------------------------------------------------------------------

/**
 * One straight segment of the shore cross-section. `d` is the landward
 * distance from the waterline tile border (tiles); the profile is swept along
 * every shore edge. `band` selects the deterministic rock/earth colour band.
 */
export interface BluffSegment {
  d0: number
  y0: number
  d1: number
  y1: number
  band: number
}

export const BLUFF_BAND_COUNT = 5

/**
 * Stepped stratified profile for an Ion Coast cliff: a wet toe at the
 * waterline, three exposed rock risers with treads, a soil cap and a closed
 * back slope meeting the flat land. All heights are >= the terrain plane so
 * the geometry stays visible over the full-coverage y=0 terrain.
 */
const COAST_BLUFF: ReadonlyArray<readonly [number, number, number, number, number]> = [
  // d0, y0, d1, y1, band
  [0.0, WATER_SURFACE_Y - 0.01, 0.12, 0.12, 0], // wet toe
  [0.12, 0.12, 0.12, 0.34, 1],                  // lower rock riser
  [0.12, 0.34, 0.34, 0.34, 1],                  // lower tread
  [0.34, 0.34, 0.34, 0.56, 2],                  // middle riser
  [0.34, 0.56, 0.56, 0.56, 2],                  // middle tread
  [0.56, 0.56, 0.56, 0.78, 3],                  // upper riser
  [0.56, 0.78, 0.86, 0.78, 4],                  // soil cap
  [0.86, 0.78, 0.98, 0.02, 3],                  // closed back slope
  [0.98, 0.02, 1.12, 0.015, 0],                 // tail onto land (above y=0)
]

/**
 * Low, wide salt-crust scarp for Saltstrand edges (the sea retreated here):
 * gentle risers and broad treads instead of the tall coast cliff.
 */
const STRAND_BLUFF: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0.0, WATER_SURFACE_Y - 0.01, 0.2, 0.08, 0],
  [0.2, 0.08, 0.2, 0.18, 1],
  [0.2, 0.18, 0.55, 0.18, 1],
  [0.55, 0.18, 0.55, 0.3, 2],
  [0.55, 0.3, 0.95, 0.3, 2],
  [0.95, 0.3, 1.15, 0.02, 3],
  [1.15, 0.02, 1.3, 0.015, 0],
]

/** Return the deterministic swept profile for a shore kind. */
export function shoreBluffProfile(kind: 'coast' | 'strand'): BluffSegment[] {
  const table = kind === 'strand' ? STRAND_BLUFF : COAST_BLUFF
  return table.map(([d0, y0, d1, y1, band]) => ({ d0, y0, d1, y1, band }))
}

/** Maximum height of a profile (the cliff / scarp crest). */
export function bluffCrestHeight(profile: readonly BluffSegment[]): number {
  return profile.reduce((max, s) => Math.max(max, s.y0, s.y1), 0)
}

// ---------------------------------------------------------------------------
// Coast classification
// ---------------------------------------------------------------------------

export type CoastClass = 'land' | 'foam' | 'shallows' | 'shelf' | 'deep'

/** Distance thresholds (tile units) for the depth colour ramp. */
export const COAST_DEPTH = {
  foam: 1.8,
  shallows: 4.5,
  shelf: 11,
} as const

/**
 * Classify a tile from the exact grid distance field. Land tiles (including
 * roads) classify as `land`; water tiles ramp from foam edge to deep sea.
 */
export function classifyCoastTile(x: number, y: number, grid: CoastGrid): CoastClass {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return 'land'
  if (!grid.water[y * grid.width + x]) return 'land'
  const d = grid.landDistance[y * grid.width + x]
  if (d < COAST_DEPTH.foam) return 'foam'
  if (d < COAST_DEPTH.shallows) return 'shallows'
  if (d < COAST_DEPTH.shelf) return 'shelf'
  return 'deep'
}

/**
 * Corner depth for smooth vertex colours: minimum distance among the up to
 * four tiles meeting at grid corner (gx, gz). Land corners resolve to 0 so the
 * shallow ramp always hugs the shoreline.
 */
export function cornerDepth(gx: number, gz: number, grid: CoastGrid): number {
  let min = Infinity
  for (let y = gz - 1; y <= gz; y++) {
    for (let x = gx - 1; x <= gx; x++) {
      if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) continue
      const d = grid.landDistance[y * grid.width + x]
      if (d < min) min = d
    }
  }
  return Number.isFinite(min) ? min : 0
}
