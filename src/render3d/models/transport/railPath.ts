/**
 * Glassline maglev rail path — pure data extraction.
 *
 * The simulation owns the canonical rail coverage in `data/world.ts`
 * (`maglevRailAt`, tile grid) and the capsule timeline in
 * `systems/maglev.ts` (private waypoints). This module reconstructs the
 * straight centre-line runs directly from the exported tile data so the
 * 3D track can never drift from the baked 2D rail map:
 *
 *   tile (4,26) -> (7,26) -> (7,31) -> (100,31)
 *
 * The two corner tiles (7,26) and (7,31) are reported as `'cross'` by
 * `maglevRailAt` and therefore belong to both the horizontal and vertical
 * runs; the resulting segments meet exactly at tile centres.
 *
 * Coordinate rule (see render3d/coords.ts): simulation pixels are
 * `tile*16 + 8` (tile centres); 3D units are pixels / 16, so a tile centre
 * is `tile + 0.5`. X = east, Z = south, Y = up.
 */
import { HEIGHT, WIDTH, maglevRailAt } from '../../../data/world'
import { TILE } from '../../../systems/state'
import { pxToU } from '../../coords'

/** A maximal contiguous run of rail tiles on one grid line. */
export interface RailRun {
  axis: 'h' | 'v'
  /** Fixed tile coordinate: y for horizontal runs, x for vertical runs. */
  fixed: number
  /** Inclusive start tile along the run (x for h, y for v). */
  from: number
  /** Inclusive end tile along the run. */
  to: number
}

/** A straight centre-line segment between two tile-centre endpoints. */
export interface RailSegment {
  id: string
  axis: 'h' | 'v'
  /** Endpoint 0 in simulation pixels. */
  x0: number
  y0: number
  /** Endpoint 1 in simulation pixels. */
  x1: number
  y1: number
  /** Endpoint 0 in 3D tile units. */
  ux0: number
  uz0: number
  /** Endpoint 1 in 3D tile units. */
  ux1: number
  uz1: number
  lengthPx: number
  lengthU: number
  midU: { x: number; z: number }
  /** atan2(dyPx, dxPx), radians. World rotation.y = -heading for +X forward. */
  heading: number
}

export interface RailPath {
  runs: RailRun[]
  segments: RailSegment[]
  /** Total centre-line length in simulation pixels. */
  totalPx: number
  /** Total centre-line length in 3D units. */
  totalU: number
}

const tileCenterPx = (tile: number): number => tile * TILE + TILE / 2

const isHorizontalRail = (x: number, y: number): boolean => {
  const kind = maglevRailAt(x, y)
  return kind === 'h' || kind === 'cross'
}

const isVerticalRail = (x: number, y: number): boolean => {
  const kind = maglevRailAt(x, y)
  return kind === 'v' || kind === 'cross'
}

/**
 * Scan the rail tile grid and merge contiguous rail cells into maximal
 * horizontal / vertical runs. The scan is row/column major and fully
 * deterministic.
 */
export function extractRailRuns(): RailRun[] {
  const runs: RailRun[] = []

  // Horizontal runs (one per grid row).
  for (let y = 0; y < HEIGHT; y++) {
    let start = -1
    for (let x = 0; x <= WIDTH; x++) {
      const on = x < WIDTH && isHorizontalRail(x, y)
      if (on && start < 0) start = x
      if (!on && start >= 0) {
        runs.push({ axis: 'h', fixed: y, from: start, to: x - 1 })
        start = -1
      }
    }
  }

  // Vertical runs (one per grid column).
  for (let x = 0; x < WIDTH; x++) {
    let start = -1
    for (let y = 0; y <= HEIGHT; y++) {
      const on = y < HEIGHT && isVerticalRail(x, y)
      if (on && start < 0) start = y
      if (!on && start >= 0) {
        runs.push({ axis: 'v', fixed: x, from: start, to: y - 1 })
        start = -1
      }
    }
  }

  return runs
}

function runToSegment(run: RailRun, index: number): RailSegment {
  const a = tileCenterPx(run.from)
  const b = tileCenterPx(run.to)
  const fixed = tileCenterPx(run.fixed)
  const x0 = run.axis === 'h' ? a : fixed
  const y0 = run.axis === 'h' ? fixed : a
  const x1 = run.axis === 'h' ? b : fixed
  const y1 = run.axis === 'h' ? fixed : b
  const lengthPx = Math.hypot(x1 - x0, y1 - y0)
  return {
    id: `rail-${run.axis}-${index}-${run.fixed}-${run.from}-${run.to}`,
    axis: run.axis,
    x0,
    y0,
    x1,
    y1,
    ux0: pxToU(x0),
    uz0: pxToU(y0),
    ux1: pxToU(x1),
    uz1: pxToU(y1),
    lengthPx,
    lengthU: pxToU(lengthPx),
    midU: { x: pxToU((x0 + x1) / 2), z: pxToU((y0 + y1) / 2) },
    heading: Math.atan2(y1 - y0, x1 - x0),
  }
}

/** Build the ordered rail centre-line path from the live tile data. */
export function buildRailPath(): RailPath {
  const runs = extractRailRuns()
  // Stable, meaningful order: west terminus -> eastreach via the south leg.
  // Scan order already yields h(y26), h(y31), v(x7); reorder so the vertical
  // connector sits between the two horizontals.
  const hRuns = runs.filter(r => r.axis === 'h').sort((a, b) => a.fixed - b.fixed)
  const vRuns = runs.filter(r => r.axis === 'v').sort((a, b) => a.fixed - b.fixed)
  const ordered: RailRun[] = []
  if (hRuns[0]) ordered.push(hRuns[0])
  if (vRuns[0]) ordered.push(vRuns[0])
  if (hRuns[1]) ordered.push(hRuns[1])
  for (const extra of [...hRuns.slice(2), ...vRuns.slice(1)]) ordered.push(extra)

  const segments = ordered.map(runToSegment)
  const totalPx = segments.reduce((sum, s) => sum + s.lengthPx, 0)
  return { runs: ordered, segments, totalPx, totalU: pxToU(totalPx) }
}

/**
 * Track vertical profile (tile units). The old 2.5D art paints a raised
 * ballast bed (`RAIL_BED = 12` px in the iso bake) with sleepers and twin
 * guide rails; these constants are the 3D real-geometry equivalent.
 */
export const TRACK = {
  /** Raised embankment / ballast prism height. */
  embankmentH: 0.4,
  bedBottomW: 1.78,
  bedTopW: 1.22,
  /** Ballast cap slab. */
  capH: 0.1,
  capW: 1.26,
  /** Sleepers (ties). */
  sleeperH: 0.1,
  sleeperW: 1.52,
  sleeperD: 0.2,
  sleeperSpacing: 0.56,
  /** Twin steel guide rails. */
  railH: 0.12,
  railW: 0.09,
  gauge: 0.66,
  /** Cyan powered guide strip between the rails. */
  guideW: 0.07,
  guideH: 0.03,
} as const

/** Top surface Y of the ballast cap. */
export const CAP_TOP_Y = TRACK.embankmentH + TRACK.capH
/** Sleeper centre Y. */
export const SLEEPER_Y = CAP_TOP_Y + TRACK.sleeperH / 2
/** Rail centre Y. */
export const RAIL_CENTER_Y = CAP_TOP_Y + TRACK.sleeperH + TRACK.railH / 2
/** Rail head top Y — the height the capsule root sits at. */
export const RAIL_TOP_Y = CAP_TOP_Y + TRACK.sleeperH + TRACK.railH

/**
 * Colony station rail-side position. `STRUCTURES.maglev` lives at tile
 * (34, 32) in `data/colony.ts`; the Glassline runs along tile row 31
 * directly north of it (the maglev timeline also keeps a collinear node at
 * (34, 31)). Only the track-side platform EDGE is built by the transport
 * lane; L08 owns the station building and full platform.
 */
export const COLONY_STATION_RAIL = { tileX: 34, tileY: 31 } as const

/** World-unit centre of the colony station rail point. */
export const COLONY_STATION_U = {
  x: COLONY_STATION_RAIL.tileX + 0.5,
  z: COLONY_STATION_RAIL.tileY + 0.5,
} as const
