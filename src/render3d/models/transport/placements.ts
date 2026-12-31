/**
 * Deterministic placement planning for transport props.
 *
 * Containers are placed on clear ground immediately beside the Glassline at
 * the three documented freight points (switchtower yard x14, the siding
 * tithehouse x69, Eastreach halt x95 — coordinates from
 * `data/expedition.ts` / the `SIDING_ARC` comment in `systems/maglev.ts`).
 * Footprints are validated against `data/world.ts` terrain, roads, rail,
 * blocks and expedition-site blocking (`walkable`), so props never land in
 * water, on the track or inside a site footprint.
 *
 * Boats are placed on real shoreline water tiles found by scanning the
 * terrain cache; the wrecked dinghy goes on an adjacent beach tile.
 *
 * Everything here is pure data planning (no Three.js objects) so it can be
 * unit-tested and reused by the layer.
 */
import { HEIGHT, WIDTH, isRoad, maglevRailAt, terrain, walkable } from '../../../data/world'
import { hash01 } from '../../coords'
import type { ContainerVariant } from './containers'
import type { BoatVariant } from './boats'

export interface ContainerPlacement {
  variant: ContainerVariant
  /** World-unit centre. */
  x: number
  y: number
  z: number
  yaw: number
}

export interface BoatPlacement {
  variant: BoatVariant
  x: number
  y: number
  z: number
  yaw: number
}

/**
 * Preferred container centres (integer tile coords), chosen from the
 * data-derived clearance map:
 *  - switchyard x14: south of the line (the x18 road corridor is avoided),
 *  - siding x66-69: south of the line (the x73 road is avoided),
 *  - Eastreach x92-94: NORTH of the line — the coast immediately south of
 *    the Eastreach halt is open water.
 * Each preferred spot is re-validated and nudged by `findContainerSpot`.
 */
const PREFERRED_CONTAINERS: ReadonlyArray<{
  variant: ContainerVariant
  cx: number
  cy: number
  stack?: boolean
  seed: number
}> = [
  { variant: 'cargo', cx: 14, cy: 33, stack: true, seed: 11 },
  { variant: 'tank', cx: 66, cy: 34, seed: 23 },
  { variant: 'cargo', cx: 69, cy: 34, seed: 37 },
  { variant: 'reefer', cx: 92, cy: 28, seed: 41 },
  { variant: 'reefer', cx: 94, cy: 28, seed: 53 },
]

/**
 * Check a container footprint (about 2.7 x 1.2 tiles) centred on an integer
 * tile. Requires flat walkable ground and keeps clear of road and rail.
 */
export function containerFootprintClear(cx: number, cy: number): boolean {
  const x0 = Math.floor(cx - 1.4)
  const x1 = Math.ceil(cx + 1.4)
  const y0 = Math.floor(cy - 0.65)
  const y1 = Math.ceil(cy + 0.65)
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= WIDTH || ty >= HEIGHT) return false
      if (maglevRailAt(tx, ty)) return false
      if (isRoad(tx, ty)) return false
      if (terrain(tx, ty) !== 'ground') return false
      if (!walkable(tx, ty)) return false
    }
  }
  return true
}

/**
 * Resolve a preferred centre to a clear footprint, searching an expanding
 * deterministic ring (south side first, then north). Returns world-unit
 * centre coordinates.
 */
function findContainerSpot(cx0: number, cy0: number): { x: number; z: number } | null {
  if (containerFootprintClear(cx0, cy0)) return { x: cx0 + 0.5, z: cy0 + 0.5 }
  for (let radius = 1; radius <= 5; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue
        const cx = cx0 + dx
        const cy = cy0 + dy
        if (containerFootprintClear(cx, cy)) return { x: cx + 0.5, z: cy + 0.5 }
      }
    }
  }
  return null
}

/** Plan the freight container set (includes one stacked pair). */
export function planContainers(): ContainerPlacement[] {
  const out: ContainerPlacement[] = []
  for (const pref of PREFERRED_CONTAINERS) {
    const spot = findContainerSpot(pref.cx, pref.cy)
    if (!spot) continue
    const yaw = (hash01(pref.seed, 7) - 0.5) * 0.1
    out.push({ variant: pref.variant, x: spot.x, y: 0, z: spot.z, yaw })
    if (pref.stack) {
      out.push({ variant: pref.variant, x: spot.x, y: 1.18, z: spot.z, yaw })
    }
  }
  return out
}

interface ShoreTile {
  tx: number
  ty: number
}

function isWater(tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= WIDTH || ty >= HEIGHT) return false
  return terrain(tx, ty) === 'water'
}

function isGround(tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= WIDTH || ty >= HEIGHT) return false
  return terrain(tx, ty) === 'ground'
}

function hasNeighbor(tx: number, ty: number, pred: (x: number, y: number) => boolean): boolean {
  return pred(tx + 1, ty) || pred(tx - 1, ty) || pred(tx, ty + 1) || pred(tx, ty - 1)
}

/** Greedily pick spread-out tiles from a row-major candidate list. */
function spreadPick(candidates: ShoreTile[], count: number, minDistTiles: number): ShoreTile[] {
  const picked: ShoreTile[] = []
  for (const c of candidates) {
    if (picked.length >= count) break
    if (picked.every(p => Math.hypot(p.tx - c.tx, p.ty - c.ty) >= minDistTiles)) {
      picked.push(c)
    }
  }
  return picked
}

/** Plan moored boats on the coast plus one beached wreck dinghy. */
export function planBoats(): BoatPlacement[] {
  const shoreWater: ShoreTile[] = []
  const beach: ShoreTile[] = []

  for (let ty = 0; ty < HEIGHT; ty++) {
    for (let tx = 0; tx < WIDTH; tx++) {
      if (isWater(tx, ty) && hasNeighbor(tx, ty, (x, y) => !isWater(x, y))) {
        shoreWater.push({ tx, ty })
      } else if (isGround(tx, ty) && hasNeighbor(tx, ty, isWater)) {
        beach.push({ tx, ty })
      }
    }
  }

  const afloat = spreadPick(shoreWater, 2, 20)
  const placements: BoatPlacement[] = []
  const afloatVariants: BoatVariant[] = ['dinghy', 'rowboat']
  afloat.forEach((t, i) => {
    placements.push({
      variant: afloatVariants[i] ?? 'dinghy',
      x: t.tx + 0.5,
      y: 0.02,
      z: t.ty + 0.5,
      yaw: hash01(t.tx, t.ty, 21) * Math.PI * 2,
    })
  })

  // Wreck: a beach tile near the first boat but far enough not to overlap
  // it (boats are ~2 tiles long), else any spread-out beach tile.
  const WRECK_MIN_BOAT_DIST = 4
  let wreckTile: ShoreTile | null = null
  if (afloat[0]) {
    const near = beach
      .filter(b => afloat.every(t => Math.hypot(b.tx - t.tx, b.ty - t.ty) >= WRECK_MIN_BOAT_DIST))
      .sort((a, b) =>
        Math.hypot(a.tx - afloat[0]!.tx, a.ty - afloat[0]!.ty) -
        Math.hypot(b.tx - afloat[0]!.tx, b.ty - afloat[0]!.ty))
    wreckTile = near[0] ?? null
  }
  if (!wreckTile) {
    wreckTile = spreadPick(
      beach.filter(b => afloat.every(t => Math.hypot(b.tx - t.tx, b.ty - t.ty) >= WRECK_MIN_BOAT_DIST)),
      1,
      8,
    )[0] ?? null
  }

  if (wreckTile) {
    placements.push({
      variant: 'wreck',
      x: wreckTile.tx + 0.5,
      y: 0,
      z: wreckTile.ty + 0.5,
      yaw: hash01(wreckTile.tx, wreckTile.ty, 44) * Math.PI * 2,
    })
  }

  return placements
}
