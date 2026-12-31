/**
 * L18 — Pure sector-map + sector-atlas view model.
 *
 * Coordinate systems (do not mix):
 *  - Simulation state (`State.x`, `State.y`) is in TOP-DOWN PIXELS.
 *  - The world grid and every data coordinate (`data/world` roads/zones,
 *    `data/expedition` sites, `data/colony` structures) are TILE indices.
 *    One tile is `TILE` (16) pixels; a tile's centre is `tile * 16 + 8`.
 *  - The map renders the whole 320 × 256 tile world. Projection helpers below
 *    convert tile or simulation-pixel points into a chosen map pixel size.
 *
 * This module is framework-free (no React, no DOM) so it is unit-testable in
 * node. The React components in this folder are deliberately dumb.
 */
import {
  HEIGHT,
  WIDTH,
  ZONES,
  roads as WORLD_ROADS,
  terrain,
  zoneAt,
  type Zone,
} from '../../data/world'
import { SITES, siteIds, type SiteId } from '../../data/expedition'
import { STRUCTURES, type Structure } from '../../data/colony'
import {
  TILE,
  canFastTravel,
  structureTier,
  travelDestinations,
  travelRoutePreview,
  type State,
} from '../../systems/state'
import { weatherAt, type Weather, type WeatherReport } from '../../systems/weather'
// `ui/sectorMap` is framework-free at runtime: its only other import is a
// type-only `./hudLayout` import, which is erased. Reuse its exact progress
// formatting instead of duplicating the "01 / 06" rule.
import { sectorProgress } from '../../ui/sectorMap'

// ---------------------------------------------------------------------------
// World constants
// ---------------------------------------------------------------------------

export const MAP_WORLD_WIDTH = WIDTH
export const MAP_WORLD_HEIGHT = HEIGHT
export const MAP_TILE_PX = TILE

/** Canonical sector order (matches `travelOrder` in systems/state). */
export const ZONE_ORDER: readonly Zone[] = [
  'flats',
  'ruins',
  'dunes',
  'canopy',
  'coast',
  'strand',
]

/** Short beacon-style names used on compact map UI. */
export const ZONE_SHORT: Record<Zone, string> = {
  flats: 'Ember',
  ruins: 'Glassline',
  dunes: 'Copper',
  canopy: 'Verdant',
  coast: 'Ion',
  strand: 'Saltstrand',
}

// ---------------------------------------------------------------------------
// Geometry + projection
// ---------------------------------------------------------------------------

export interface MapPoint {
  x: number
  y: number
}

export interface MapSize {
  width: number
  height: number
}

/** Axis-aligned rectangle in TILE coordinates (tiles occupy [x, x+1)). */
export interface MapRect {
  x: number
  y: number
  w: number
  h: number
}

export interface MapBounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export const WORLD_BOUNDS: MapBounds = {
  minX: 0,
  minY: 0,
  maxX: WIDTH,
  maxY: HEIGHT,
}

/** A fitted projection of `bounds` into a target pixel size. */
export interface MapView {
  readonly width: number
  readonly height: number
  readonly bounds: MapBounds
  /** Target pixels per source tile. */
  readonly scale: number
  readonly offsetX: number
  readonly offsetY: number
  readonly contentWidth: number
  readonly contentHeight: number
}

/**
 * Fit arbitrary tile `bounds` (letterboxed, aspect-preserving) into `size`.
 * `padding` is reserved target pixels on every side.
 */
export function fitBounds(bounds: MapBounds, size: MapSize, padding = 0): MapView {
  const width = Math.max(1, size.width)
  const height = Math.max(1, size.height)
  const pad = Math.max(0, padding)
  const spanW = Math.max(1e-6, bounds.maxX - bounds.minX)
  const spanH = Math.max(1e-6, bounds.maxY - bounds.minY)
  const scale = Math.min((width - pad * 2) / spanW, (height - pad * 2) / spanH)
  const contentWidth = spanW * scale
  const contentHeight = spanH * scale
  return {
    width,
    height,
    bounds,
    scale,
    contentWidth,
    contentHeight,
    offsetX: (width - contentWidth) / 2,
    offsetY: (height - contentHeight) / 2,
  }
}

/** Fit the full 320 × 256 tile world into `size`. */
export function fitMapView(size: MapSize, padding = 0): MapView {
  return fitBounds(WORLD_BOUNDS, size, padding)
}

/** Project a TILE-coordinate point through a fitted view. */
export function tileToMap(tx: number, ty: number, view: MapView): MapPoint {
  return {
    x: view.offsetX + (tx - view.bounds.minX) * view.scale,
    y: view.offsetY + (ty - view.bounds.minY) * view.scale,
  }
}

/**
 * Project a SIMULATION-PIXEL point (`State.x` / `State.y`) through a fitted
 * whole-world view. Simulation pixels are divided by `TILE` first.
 */
export function worldToMap(px: number, py: number, size: MapSize, padding = 0): MapPoint {
  const view = fitMapView(size, padding)
  return tileToMap(px / TILE, py / TILE, view)
}

// ---------------------------------------------------------------------------
// Static region extraction (computed once; independent of save state)
// ---------------------------------------------------------------------------

interface TaggedRect extends MapRect {
  key: string
}

/**
 * Merge per-tile classifications into maximal vertical rectangles.
 *
 * Each row is split into constant-class runs; a run extends a rectangle from
 * the previous row when its start/end columns match exactly. This reproduces
 * the exact partition produced by `zoneAt` / `terrain` without hand-copied
 * boundary constants, so it cannot drift from `data/world`.
 */
function mergeRowRuns(classify: (x: number, y: number) => string): TaggedRect[] {
  const rects: TaggedRect[] = []
  let active = new Map<string, TaggedRect>()
  for (let y = 0; y < HEIGHT; y++) {
    const next = new Map<string, TaggedRect>()
    let x = 0
    while (x < WIDTH) {
      const key = classify(x, y)
      let x2 = x
      while (x2 + 1 < WIDTH && classify(x2 + 1, y) === key) x2++
      const id = `${key}|${x}|${x2}`
      const previous = active.get(id)
      if (previous && previous.y + previous.h === y) {
        previous.h += 1
        next.set(id, previous)
      } else {
        const rect: TaggedRect = { key, x, y, w: x2 - x + 1, h: 1 }
        rects.push(rect)
        next.set(id, rect)
      }
      x = x2 + 1
    }
    active = next
  }
  return rects
}

function buildZoneRects(): Record<Zone, MapRect[]> {
  const result = {} as Record<Zone, MapRect[]>
  for (const zone of ZONE_ORDER) result[zone] = []
  for (const rect of mergeRowRuns((x, y) => zoneAt(x, y))) {
    result[rect.key as Zone].push({ x: rect.x, y: rect.y, w: rect.w, h: rect.h })
  }
  return result
}

function buildWaterRects(): MapRect[] {
  return mergeRowRuns((x, y) => (terrain(x, y) === 'water' ? 'water' : 'land'))
    .filter(rect => rect.key === 'water')
    .map(({ x, y, w, h }) => ({ x, y, w, h }))
}

const ZONE_RECTS: Record<Zone, MapRect[]> = buildZoneRects()
const WATER_RECTS: MapRect[] = buildWaterRects()

function rectsCentroid(rects: readonly MapRect[]): MapPoint {
  let area = 0
  let cx = 0
  let cy = 0
  for (const rect of rects) {
    const weight = rect.w * rect.h
    area += weight
    cx += (rect.x + rect.w / 2) * weight
    cy += (rect.y + rect.h / 2) * weight
  }
  if (area === 0) return { x: WIDTH / 2, y: HEIGHT / 2 }
  return { x: cx / area, y: cy / area }
}

// ---------------------------------------------------------------------------
// View-model types
// ---------------------------------------------------------------------------

export type MapFacing = 'up' | 'down' | 'left' | 'right'

export type MapSiteStatus = 'unknown' | 'charted' | 'recovered'

export interface MapZoneVM {
  id: Zone
  name: string
  shortName: string
  color: string
  blurb: string
  discovered: boolean
  rects: readonly MapRect[]
  /** Area-weighted centre in tile coordinates (label anchor). */
  centroid: MapPoint
  weather: WeatherReport
  forecast: WeatherReport
  siteCount: number
  recoveredCount: number
}

export interface MapRoadSegment {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface MapSiteMarker {
  id: SiteId
  name: string
  zone: Zone
  x: number
  y: number
  status: MapSiteStatus
}

export interface MapStructureMarker {
  id: Structure
  name: string
  x: number
  y: number
  built: boolean
  tier: 0 | 1 | 2 | 3
}

export interface MapPlayerMarker {
  /** Fractional tile position (`State.x / TILE`). */
  x: number
  y: number
  /** Floor tile the player stands on. */
  tileX: number
  tileY: number
  /** Original simulation pixels. */
  px: number
  py: number
  facing: MapFacing
  /** Arrow rotation in degrees, 0 = north (-y), clockwise. */
  rotationDeg: number
  zone: Zone
}

export interface MapRouteStop {
  zone: Zone
  name: string
  shortName: string
  minutes: number
  weatherKind: Weather
  weatherLabel: string
  careReady: number
  careActive: number
  cacheOpen: number
}

export interface MapCounts {
  zonesTotal: number
  zonesDiscovered: number
  sitesTotal: number
  sitesKnown: number
  sitesCharted: number
  sitesRecovered: number
  structuresTotal: number
  structuresBuilt: number
  routes: number
}

export interface MapViewModel {
  readonly kind: 'neonstead-map-v1'
  readonly world: { width: number; height: number; tile: number }
  /** "01 / 06" style sector discovery progress. */
  readonly progress: string
  readonly zones: readonly MapZoneVM[]
  readonly zoneOrder: readonly Zone[]
  readonly water: readonly MapRect[]
  readonly roads: readonly MapRoadSegment[]
  readonly sites: readonly MapSiteMarker[]
  readonly structures: readonly MapStructureMarker[]
  readonly player: MapPlayerMarker
  readonly discovered: readonly Zone[]
  readonly canTravel: boolean
  readonly routes: readonly MapRouteStop[]
  readonly counts: MapCounts
}

export interface MapViewModelOptions {
  /** Cardinal facing for the player arrow. Defaults to the controller default. */
  facing?: MapFacing
  /**
   * Explicit top-down heading in degrees (0 = north / -y, clockwise). When
   * finite it overrides `facing`. Wave 2 can feed a true sim-space heading;
   * the current controller facing is screen-relative to the iso camera.
   */
  headingDeg?: number
}

const FACING_ROTATION: Record<MapFacing, number> = {
  up: 0,
  right: 90,
  down: 180,
  left: 270,
}

function resolveRotation(options: MapViewModelOptions): number {
  const heading = options.headingDeg
  if (typeof heading === 'number' && Number.isFinite(heading)) {
    return ((heading % 360) + 360) % 360
  }
  return FACING_ROTATION[options.facing ?? 'down']
}

// ---------------------------------------------------------------------------
// Selector
// ---------------------------------------------------------------------------

/**
 * Derive the complete map/atlas view model from a live save `State`.
 * Pure and deterministic: the same state + options always yields an
 * equivalent view model and no input is mutated.
 */
export function createMapViewModel(state: State, options: MapViewModelOptions = {}): MapViewModel {
  const facing: MapFacing = options.facing ?? 'down'
  const tileX = state.x / TILE
  const tileY = state.y / TILE
  const tileFloorX = Math.floor(tileX)
  const tileFloorY = Math.floor(tileY)
  const playerZone = zoneAt(tileFloorX, tileFloorY)
  const rotationDeg = resolveRotation(options)

  const sites: MapSiteMarker[] = siteIds.map((id) => {
    const point = SITES[id]
    return {
      id,
      name: point.name,
      zone: point.zone,
      x: point.x,
      y: point.y,
      status: state.sites[id] ?? 'unknown',
    }
  })

  const structures: MapStructureMarker[] = (Object.keys(STRUCTURES) as Structure[]).map((id) => {
    const point = STRUCTURES[id]
    return {
      id,
      name: point.name,
      x: point.x,
      y: point.y,
      built: state.structures.includes(id),
      tier: structureTier(state, id),
    }
  })

  const roads: MapRoadSegment[] = WORLD_ROADS.map((segment, index) => {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = segment
    return { id: `road-${index}`, x1, y1, x2, y2 }
  })

  const discovered: Zone[] = [...state.discovered]

  const zones: MapZoneVM[] = ZONE_ORDER.map((id) => {
    const meta = ZONES[id]
    const rects = ZONE_RECTS[id]
    const zoneSites = sites.filter(site => site.zone === id)
    return {
      id,
      name: meta.name,
      shortName: ZONE_SHORT[id],
      color: meta.color,
      blurb: meta.text,
      discovered: discovered.includes(id),
      rects,
      centroid: rectsCentroid(rects),
      weather: weatherAt(id, state.day, state.time),
      // The route preview forecasts tomorrow night (22:00); mirror it so the
      // atlas list and the travel cards never disagree.
      forecast: weatherAt(id, state.day + 1, 22 * 60),
      siteCount: zoneSites.length,
      recoveredCount: zoneSites.filter(site => site.status === 'recovered').length,
    }
  })

  const canTravel = canFastTravel(state)
  const destinations = travelDestinations(state)
  const routes: MapRouteStop[] = destinations.flatMap((zone) => {
    const preview = travelRoutePreview(state, zone)
    if (!preview) return []
    return [{
      zone,
      name: ZONES[zone].name,
      shortName: ZONE_SHORT[zone],
      minutes: preview.minutes,
      weatherKind: preview.weather,
      weatherLabel: preview.label,
      careReady: preview.careReady,
      careActive: preview.careActive,
      cacheOpen: preview.cacheOpen,
    }]
  })

  const sitesCharted = sites.filter(site => site.status === 'charted').length
  const sitesRecovered = sites.filter(site => site.status === 'recovered').length
  const structuresBuilt = structures.filter(structure => structure.built).length

  return {
    kind: 'neonstead-map-v1',
    world: { width: WIDTH, height: HEIGHT, tile: TILE },
    progress: sectorProgress(state.discovered),
    zones,
    zoneOrder: ZONE_ORDER,
    water: WATER_RECTS,
    roads,
    sites,
    structures,
    player: {
      x: tileX,
      y: tileY,
      tileX: tileFloorX,
      tileY: tileFloorY,
      px: state.x,
      py: state.y,
      facing,
      rotationDeg,
      zone: playerZone,
    },
    discovered,
    canTravel,
    routes,
    counts: {
      zonesTotal: ZONE_ORDER.length,
      zonesDiscovered: discovered.length,
      sitesTotal: sites.length,
      sitesKnown: sitesCharted + sitesRecovered,
      sitesCharted,
      sitesRecovered,
      structuresTotal: structures.length,
      structuresBuilt,
      routes: routes.length,
    },
  }
}
