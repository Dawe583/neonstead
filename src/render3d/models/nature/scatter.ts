/**
 * L06 Nature + scatter — pure deterministic placement planner.
 *
 * No THREE import here on purpose: every position/count rule is unit-testable
 * in a plain node environment. Coordinates are TILE UNITS (one tile = one 3D
 * world unit, see render3d/coords.ts and the 320x256 ground plane): an item
 * at tile (tx, ty) is centred on (tx + 0.5, ty + 0.5) plus a small hash jitter.
 *
 * Placement rules (lane contract):
 *  - zone-aware palettes/densities via zoneAt + the world noise field;
 *  - never on a road segment (exact point-to-segment distance + margin);
 *  - never inside the colony core rectangle;
 *  - respect walkable()/blockAt()/landmarks and avoid expedition site grounds
 *    (the world module does not re-export siteGround, so site-blocked tiles are
 *    reconstructed from the public walkable() contract — see buildWorldGrid);
 *  - bounded, deterministic counts: every zone/kind has an explicit spec with
 *    a target (hard cap) and a test minimum.
 */
import {
  WIDTH,
  HEIGHT,
  ZONES,
  zoneAt,
  noise,
  roads,
  terrain,
  blockAt,
  walkable,
  decoration,
  landmarks,
} from '../../../data/world'
import type { Zone } from '../../../data/world'
import { hash01 } from '../../coords'

export type { Zone }

export const ZONE_ORDER: Zone[] = ['flats', 'ruins', 'dunes', 'canopy', 'coast', 'strand']

export type HeroNatureKind =
  | 'agave'
  | 'canopy-tree'
  | 'dead-tree'
  | 'cactus'
  | 'reed'
  | 'boulder'
  | 'mushroom'

export type InstancedNatureKind = 'grass' | 'drygrass' | 'saltgrass' | 'scrub' | 'pebble'

export type NatureKind = HeroNatureKind | InstancedNatureKind

export const HERO_KINDS: HeroNatureKind[] = [
  'agave',
  'canopy-tree',
  'dead-tree',
  'cactus',
  'reed',
  'boulder',
  'mushroom',
]

export const INSTANCED_KINDS: InstancedNatureKind[] = [
  'grass',
  'drygrass',
  'saltgrass',
  'scrub',
  'pebble',
]

export const ALL_NATURE_KINDS: NatureKind[] = [...HERO_KINDS, ...INSTANCED_KINDS]

/** Default planner seed ("NAT" packed); the shipped layer uses this. */
export const DEFAULT_SCATTER_SEED = 4_927_108

/**
 * Colony core keep-clear rectangle as INCLUSIVE TILE INDICES (lane brief:
 * roughly x[32..60], y[23..38]). The corresponding continuous tile block is
 * [x0, x1 + 1) x [y0, y1 + 1); `insideCore` tests that block.
 */
export const CORE_RECT = { x0: 32, y0: 23, x1: 60, y1: 38 } as const

/** Final item-centre road clearance (tile units), enforced after jitter. */
export const HERO_ROAD_MARGIN = 1.0
export const SCATTER_ROAD_MARGIN = 0.7

/** Tile-centre gate before jitter; must exceed the final margin + jitter. */
const HERO_CENTER_GATE = 1.35
const SCATTER_CENTER_GATE = 1.05
const JITTER = 0.3

const LANDMARK_MARGIN = 1.8
/**
 * Detected site-blocked centre tiles are dilated by this radius for HERO
 * placement only, keeping trees/boulders off site structures, logs and caches
 * (which sit within a few tiles of the blocked centre). Ground-cover instancing
 * relies on walkable() alone: weeds/pebbles at the wild edges of a site are
 * intentional. The world module does not re-export siteGround; full footprint
 * exclusion is an orchestrator integration request.
 */
const HERO_SITE_DILATE_RADIUS = 6

/** Old-renderer decoration kinds owned by the props lane (barrels/crates/...). */
const PROP_DECORATIONS = new Set(['barrel', 'console', 'rubble', 'sign', 'pipe', 'crate', 'solar'])
/** Decoration kinds that themselves make walkable() false (handled explicitly). */
const WALKABLE_BLOCKER_DECORATIONS = new Set(['tree', 'console', 'solar'])

export interface ScatterItem {
  id: number
  kind: NatureKind
  hero: boolean
  zone: Zone
  /** Integer source tile. */
  tx: number
  ty: number
  /** Final world/tile-unit position. */
  x: number
  z: number
  rotation: number
  scale: number
  variant: number
  /** 0..1 deterministic per-item tone for colour/shape variation. */
  tone: number
}

export interface ScatterPlan {
  seed: number
  items: ScatterItem[]
  /** `${zone}:${kind}` -> count, plus `total`. */
  counts: Record<string, number>
}

export interface KindSpec {
  kind: NatureKind
  hero: boolean
  /** Hard cap: the planner selects at most this many. */
  target: number
  /** Test lower bound (selection normally reaches target). */
  min: number
  /** Hash salt so kinds sharing a tile pool do not rank identically. */
  salt: number
  /** Prefer tiles carrying one of these legacy decoration kinds. */
  preferDeco?: string[]
  /** Prefer tiles within 2 tiles of water (coast reeds). */
  preferNearWater?: boolean
}

function heroSpec(
  kind: HeroNatureKind,
  target: number,
  min: number,
  salt: number,
  extra: Partial<KindSpec> = {},
): KindSpec {
  return { kind, hero: true, target, min, salt, ...extra }
}

function instSpec(
  kind: InstancedNatureKind,
  target: number,
  min: number,
  salt: number,
): KindSpec {
  return { kind, hero: false, target, min, salt }
}

/**
 * Per-zone scatter budgets. Targets are caps; `min` is the test floor.
 * Numbers were sized against measured valid-tile pools (see lane report).
 */
export const ZONE_SPECS: Record<Zone, KindSpec[]> = {
  flats: [
    heroSpec('agave', 18, 12, 101, { preferDeco: ['flowers', 'scrub'] }),
    heroSpec('boulder', 8, 5, 102, { preferDeco: ['rock'] }),
    heroSpec('dead-tree', 2, 1, 103),
    instSpec('grass', 150, 110, 111),
    instSpec('scrub', 70, 45, 112),
    instSpec('pebble', 40, 25, 113),
  ],
  ruins: [
    heroSpec('dead-tree', 5, 2, 201),
    heroSpec('boulder', 6, 3, 202),
    instSpec('grass', 300, 220, 211),
    instSpec('scrub', 110, 70, 212),
    instSpec('pebble', 90, 60, 213),
  ],
  dunes: [
    heroSpec('cactus', 48, 34, 301, { preferDeco: ['cactus'] }),
    heroSpec('dead-tree', 10, 6, 302, { preferDeco: ['scrub'] }),
    heroSpec('boulder', 16, 10, 303),
    instSpec('drygrass', 850, 650, 311),
    instSpec('scrub', 260, 180, 312),
    instSpec('pebble', 220, 150, 313),
  ],
  canopy: [
    heroSpec('canopy-tree', 64, 48, 401, { preferDeco: ['tree'] }),
    heroSpec('mushroom', 44, 30, 402, { preferDeco: ['mushroom'] }),
    heroSpec('boulder', 10, 6, 403),
    instSpec('grass', 900, 700, 411),
    instSpec('scrub', 220, 150, 412),
    instSpec('pebble', 120, 80, 413),
  ],
  coast: [
    heroSpec('reed', 34, 24, 501, { preferDeco: ['reeds'], preferNearWater: true }),
    heroSpec('boulder', 24, 16, 502, { preferDeco: ['rock'] }),
    instSpec('grass', 500, 380, 511),
    instSpec('scrub', 120, 80, 512),
    instSpec('pebble', 260, 180, 513),
  ],
  strand: [
    heroSpec('boulder', 18, 12, 601, { preferDeco: ['rock'] }),
    instSpec('saltgrass', 650, 480, 611),
    instSpec('scrub', 60, 40, 612),
    instSpec('pebble', 260, 180, 613),
  ],
}

/** Flattened budget table for tests/reporting: `${zone}:${kind}` -> {min,max}. */
export const ZONE_BUDGETS: Record<string, { min: number; max: number }> = (() => {
  const out: Record<string, { min: number; max: number }> = {}
  for (const z of ZONE_ORDER) {
    for (const spec of ZONE_SPECS[z]) {
      out[`${z}:${spec.kind}`] = { min: spec.min, max: spec.target }
    }
  }
  return out
})()

// ---------------------------------------------------------------------------
// Pure geometry helpers
// ---------------------------------------------------------------------------

/** Distance from point (px,py) to segment (x1,y1)-(x2,y2), in tile units. */
export function pointSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1
  const dy = y2 - y1
  const len2 = dx * dx + dy * dy
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const cx = x1 + t * dx
  const cy = y1 + t * dy
  return Math.hypot(px - cx, py - cy)
}

/** Exact minimum distance from a point to every road segment. */
export function distanceToRoads(x: number, z: number, segments: readonly number[][] = roads): number {
  let best = Infinity
  for (const s of segments) {
    const d = pointSegmentDistance(x, z, s[0], s[1], s[2], s[3])
    if (d < best) best = d
  }
  return best
}

/** True when a continuous tile-unit point lies in the inclusive core tile block. */
export function insideCore(x: number, z: number, pad = 0): boolean {
  return (
    x >= CORE_RECT.x0 - pad &&
    x <= CORE_RECT.x1 + 1 + pad &&
    z >= CORE_RECT.y0 - pad &&
    z <= CORE_RECT.y1 + 1 + pad
  )
}

/** True when an integer source tile is one of the core rectangle tiles. */
export function isCoreTile(tx: number, ty: number): boolean {
  return (
    tx >= CORE_RECT.x0 &&
    tx <= CORE_RECT.x1 &&
    ty >= CORE_RECT.y0 &&
    ty <= CORE_RECT.y1
  )
}

// ---------------------------------------------------------------------------
// Static world grid (immutable after first build; safe to share across plans)
// ---------------------------------------------------------------------------

interface TileInfo {
  x: number
  y: number
  zone: Zone
  deco: string | null
  nearWater: boolean
  roadD: number
  heroValid: boolean
  scatterValid: boolean
}

interface WorldGrid {
  tiles: TileInfo[]
  byZone: Record<Zone, TileInfo[]>
}

let gridCache: WorldGrid | null = null

function buildWorldGrid(): WorldGrid {
  if (gridCache) return gridCache

  // 1) Exact road-distance grid at tile centres.
  const roadD = new Float32Array(WIDTH * HEIGHT)
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      roadD[x + y * WIDTH] = distanceToRoads(x + 0.5, y + 0.5)
    }
  }

  // 2) Reconstruct expedition site-blocked centres from the public walkable()
  //    contract: away from the map border, the only walkable=false open-ground
  //    tiles not explained by blocks/landmarks/tree|console|solar decorations
  //    are siteBlocked (water/road terrain is excluded by the ground test).
  const siteBlocked = new Uint8Array(WIDTH * HEIGHT)
  for (let y = 2; y < HEIGHT - 2; y++) {
    for (let x = 2; x < WIDTH - 2; x++) {
      if (terrain(x, y) !== 'ground' || blockAt(x, y)) continue
      if (landmarks.some(p => p.x === x && p.y === y)) continue
      const deco = decoration(x, y)
      if (deco && WALKABLE_BLOCKER_DECORATIONS.has(deco)) continue
      if (!walkable(x, y)) siteBlocked[x + y * WIDTH] = 1
    }
  }
  // Dilate the blocked centre tiles to protect each site's core structures.
  const siteCore = new Uint8Array(WIDTH * HEIGHT)
  const r = HERO_SITE_DILATE_RADIUS
  for (let cy = 0; cy < HEIGHT; cy++) {
    for (let cx = 0; cx < WIDTH; cx++) {
      if (!siteBlocked[cx + cy * WIDTH]) continue
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue
          const x = cx + dx
          const y = cy + dy
          if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) continue
          siteCore[x + y * WIDTH] = 1
        }
      }
    }
  }

  // 3) Per-tile static info + validity.
  const tiles: TileInfo[] = []
  const byZone = {
    flats: [],
    ruins: [],
    dunes: [],
    canopy: [],
    coast: [],
    strand: [],
  } as Record<Zone, TileInfo[]>

  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const zone = zoneAt(x, y)
      const deco = decoration(x, y)
      const idx = x + y * WIDTH
      const rd = roadD[idx]

      let nearWater = false
      if (zone === 'coast') {
        for (let dy = -2; dy <= 2 && !nearWater; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (terrain(x + dx, y + dy) === 'water') {
              nearWater = true
              break
            }
          }
        }
      }

      const landmarkNear = landmarks.some(
        p => Math.hypot(p.x - x, p.y - y) < LANDMARK_MARGIN,
      )
      const propDeco = deco !== null && PROP_DECORATIONS.has(deco)
      const nearSiteCore = siteCore[idx] === 1
      const core = isCoreTile(x, y)

      const baseOpen =
        terrain(x, y) === 'ground' &&
        !blockAt(x, y) &&
        !landmarkNear &&
        !propDeco &&
        !core

      // walkable() additionally covers siteBlocked + tree/console/solar decor.
      // Canopy trees are the one kind allowed onto legacy 'tree' tiles.
      const walkOk = walkable(x, y)

      // Ground cover may fringe expedition sites; heroes keep the site core clear.
      const scatterValid = baseOpen && walkOk && rd >= SCATTER_CENTER_GATE
      const heroValid =
        baseOpen &&
        !nearSiteCore &&
        rd >= HERO_CENTER_GATE &&
        (walkOk || deco === 'tree')

      const info: TileInfo = {
        x,
        y,
        zone,
        deco,
        nearWater,
        roadD: rd,
        heroValid,
        scatterValid,
      }
      tiles.push(info)
      byZone[zone].push(info)
    }
  }

  gridCache = { tiles, byZone }
  return gridCache
}

// ---------------------------------------------------------------------------
// Selection
// ---------------------------------------------------------------------------

function rankScore(t: TileInfo, seed: number, salt: number): number {
  // Hash gives uniform variation; the world noise field adds natural clustering.
  const h = hash01(seed, t.x, t.y, salt)
  const n = noise(t.x, t.y, salt % 97) / 100
  return h * 0.72 + n * 0.28
}

function takeRanked(
  candidates: TileInfo[],
  count: number,
  seed: number,
  salt: number,
  blocked: Set<number>,
): TileInfo[] {
  if (count <= 0) return []
  const ranked = candidates
    .map((t, i) => ({ t, i, score: rankScore(t, seed, salt) }))
    .sort((a, b) => a.score - b.score || a.i - b.i)
  const out: TileInfo[] = []
  for (const { t } of ranked) {
    if (out.length >= count) break
    const key = t.y * WIDTH + t.x
    if (blocked.has(key)) continue
    blocked.add(key)
    out.push(t)
  }
  return out
}

function selectForSpec(
  pool: TileInfo[],
  spec: KindSpec,
  seed: number,
  heroTiles: Set<number>,
): TileInfo[] {
  const blocked = new Set<number>()
  // Heroes share one global tile lock so two hero plants never occupy one tile.
  if (spec.hero) for (const k of heroTiles) blocked.add(k)

  const chosen: TileInfo[] = []
  const remaining = () => spec.target - chosen.length

  const absorb = (cands: TileInfo[], n: number) => {
    const picked = takeRanked(cands, n, seed, spec.salt + chosen.length * 17, blocked)
    for (const t of picked) chosen.push(t)
  }

  if (spec.preferDeco && remaining() > 0) {
    const wanted = new Set(spec.preferDeco)
    absorb(pool.filter(t => t.deco !== null && wanted.has(t.deco)), remaining())
  }
  if (spec.preferNearWater && remaining() > 0) {
    absorb(pool.filter(t => t.nearWater), remaining())
  }
  if (remaining() > 0) {
    absorb(pool, remaining())
  }

  if (spec.hero) for (const t of chosen) heroTiles.add(t.y * WIDTH + t.x)
  return chosen
}

function makeItem(
  t: TileInfo,
  spec: KindSpec,
  id: number,
  seed: number,
): ScatterItem {
  const jx = (hash01(seed, t.x, t.y, spec.salt + 11) - 0.5) * 2 * JITTER
  const jz = (hash01(seed, t.x, t.y, spec.salt + 23) - 0.5) * 2 * JITTER
  let x = t.x + 0.5 + jx
  let z = t.y + 0.5 + jz

  // Defence in depth: never emit an item whose final point breaches a road
  // margin or the core rectangle. Falling back to the tile centre is safe
  // because the grid gates already cleared it.
  const margin = spec.hero ? HERO_ROAD_MARGIN : SCATTER_ROAD_MARGIN
  if (distanceToRoads(x, z) < margin || insideCore(x, z)) {
    x = t.x + 0.5
    z = t.y + 0.5
  }

  const rotation = hash01(seed, t.x, t.y, spec.salt + 37) * Math.PI * 2
  const scale = 0.85 + hash01(seed, t.x, t.y, spec.salt + 41) * 0.4
  const variant = Math.floor(hash01(seed, t.x, t.y, spec.salt + 53) * 3)
  const tone = hash01(seed, t.x, t.y, spec.salt + 67)

  return {
    id,
    kind: spec.kind,
    hero: spec.hero,
    zone: t.zone,
    tx: t.x,
    ty: t.y,
    x,
    z,
    rotation,
    scale,
    variant,
    tone,
  }
}

/**
 * Plan the full nature scatter for one seed. The default seed produces the
 * shipped layout; any seed yields the same bounded, deterministic structure.
 */
export function planScatter(seed: number = DEFAULT_SCATTER_SEED): ScatterPlan {
  const grid = buildWorldGrid()
  const items: ScatterItem[] = []
  const counts: Record<string, number> = { total: 0 }
  const heroTiles = new Set<number>()
  let id = 0

  for (const zone of ZONE_ORDER) {
    const zoneTiles = grid.byZone[zone]
    for (const spec of ZONE_SPECS[zone]) {
      const pool = zoneTiles.filter(t => (spec.hero ? t.heroValid : t.scatterValid))
      const selected = selectForSpec(pool, spec, seed, heroTiles)
      const key = `${zone}:${spec.kind}`
      counts[key] = selected.length
      for (const t of selected) {
        items.push(makeItem(t, spec, id++, seed))
      }
    }
  }

  counts.total = items.length
  return { seed, items, counts }
}

/** Test/helper: all zone ids (re-exported for convenience). */
export { ZONES }
