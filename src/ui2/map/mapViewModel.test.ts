import { describe, expect, it } from 'vitest'
import { HEIGHT, WIDTH, ZONES, zoneAt, type Zone } from '../../data/world'
import { siteIds } from '../../data/expedition'
import { STRUCTURES } from '../../data/colony'
import { newState, TILE } from '../../systems/state'
import {
  WORLD_BOUNDS,
  ZONE_ORDER,
  createMapViewModel,
  fitBounds,
  fitMapView,
  tileToMap,
  worldToMap,
  type MapRect,
} from './mapViewModel'

const ZONE_KEYS = Object.keys(ZONES) as Zone[]

describe('createMapViewModel — player coordinates', () => {
  it('converts player simulation pixels to fractional + floor tiles', () => {
    const state = newState()
    // newState starts at world(START) = tile (47,31) centre => px (760,504).
    expect(state.x).toBe(47 * TILE + 8)
    expect(state.y).toBe(31 * TILE + 8)
    const vm = createMapViewModel(state)
    expect(vm.player.px).toBe(state.x)
    expect(vm.player.x).toBeCloseTo(47.5, 10)
    expect(vm.player.y).toBeCloseTo(31.5, 10)
    expect(vm.player.tileX).toBe(47)
    expect(vm.player.tileY).toBe(31)
    expect(vm.player.zone).toBe('flats')
  })

  it('maps player pixels through worldToMap at identity scale', () => {
    const state = newState()
    const point = worldToMap(state.x, state.y, { width: WIDTH, height: HEIGHT })
    expect(point.x).toBeCloseTo(47.5, 10)
    expect(point.y).toBeCloseTo(31.5, 10)
  })

  it('rotates the player arrow from facing and explicit heading', () => {
    const state = newState()
    expect(createMapViewModel(state).player.rotationDeg).toBe(180) // default down
    expect(createMapViewModel(state, { facing: 'up' }).player.rotationDeg).toBe(0)
    expect(createMapViewModel(state, { facing: 'right' }).player.rotationDeg).toBe(90)
    expect(createMapViewModel(state, { facing: 'left' }).player.rotationDeg).toBe(270)
    expect(createMapViewModel(state, { headingDeg: 45 }).player.rotationDeg).toBe(45)
    expect(createMapViewModel(state, { headingDeg: 400 }).player.rotationDeg).toBe(40)
    // Explicit heading wins over facing.
    expect(createMapViewModel(state, { facing: 'up', headingDeg: 120 }).player.rotationDeg).toBe(120)
  })
})

describe('createMapViewModel — markers and counts', () => {
  it('emits every site and structure with seeded statuses', () => {
    const state = newState()
    state.sites = { lantern: 'charted', station: 'recovered' }
    state.structures = ['habitat', 'relay']
    const vm = createMapViewModel(state)

    expect(vm.sites).toHaveLength(siteIds.length)
    expect(vm.structures).toHaveLength(Object.keys(STRUCTURES).length)
    expect(vm.counts.sitesTotal).toBe(83)
    expect(vm.counts.structuresTotal).toBe(8)

    const lantern = vm.sites.find(s => s.id === 'lantern')
    const station = vm.sites.find(s => s.id === 'station')
    expect(lantern?.status).toBe('charted')
    expect(station?.status).toBe('recovered')
    expect(vm.counts.sitesCharted).toBe(1)
    expect(vm.counts.sitesRecovered).toBe(1)
    expect(vm.counts.sitesKnown).toBe(2)

    const habitat = vm.structures.find(s => s.id === 'habitat')
    const relay = vm.structures.find(s => s.id === 'relay')
    const condenser = vm.structures.find(s => s.id === 'condenser')
    expect(habitat?.built).toBe(true)
    expect(habitat?.tier).toBe(1)
    expect(relay?.built).toBe(true)
    expect(condenser?.built).toBe(false)
    expect(condenser?.tier).toBe(0)
    expect(vm.counts.structuresBuilt).toBe(2)
  })

  it('marks a recovered site and leaves unlisted sites unknown', () => {
    const state = newState()
    state.sites = { solarspur: 'recovered' }
    const vm = createMapViewModel(state)
    const solarspur = vm.sites.find(s => s.id === 'solarspur')
    const other = vm.sites.find(s => s.id === 'lantern')
    expect(solarspur?.status).toBe('recovered')
    expect(other?.status).toBe('unknown')
    expect(vm.counts.sitesRecovered).toBe(1)
  })

  it('carries site tile coordinates and zone assignment from data', () => {
    const vm = createMapViewModel(newState())
    const lantern = vm.sites.find(s => s.id === 'lantern')
    expect(lantern).toMatchObject({ x: 63, y: 38, zone: 'flats' })
    const habitat = vm.structures.find(s => s.id === 'habitat')
    expect(habitat).toMatchObject({ x: 42, y: 25 })
  })
})

describe('createMapViewModel — zones, roads, discovery', () => {
  it('exposes all six zones with weather, rects and progress', () => {
    const vm = createMapViewModel(newState())
    expect(vm.zoneOrder).toEqual(ZONE_ORDER)
    expect(vm.zones).toHaveLength(6)
    expect(vm.progress).toBe('01 / 06')
    expect(vm.counts.zonesTotal).toBe(6)
    expect(vm.counts.zonesDiscovered).toBe(1)
    for (const zone of vm.zones) {
      expect(zone.rects.length).toBeGreaterThan(0)
      expect(zone.weather.label.length).toBeGreaterThan(0)
      expect(zone.forecast.label.length).toBeGreaterThan(0)
      expect(zone.siteCount).toBeGreaterThan(0)
    }
    const flats = vm.zones.find(z => z.id === 'flats')
    expect(flats?.discovered).toBe(true)
    expect(flats?.recoveredCount).toBe(0)
  })

  it('formats full discovery progress and copies the discovered list', () => {
    const state = newState()
    state.discovered = ZONE_KEYS.slice()
    const vm = createMapViewModel(state)
    expect(vm.progress).toBe('06 / 06')
    expect(vm.counts.zonesDiscovered).toBe(6)
    expect([...vm.discovered]).toEqual(ZONE_KEYS)
    // View model must not alias the mutable state array.
    expect(vm.discovered).not.toBe(state.discovered)
  })

  it('emits one road segment per data road with tile endpoints', () => {
    const vm = createMapViewModel(newState())
    // data/world roads count is stable; assert against the imported table shape.
    expect(vm.roads.length).toBeGreaterThan(40)
    for (const road of vm.roads) {
      expect(road.x2).toBeGreaterThanOrEqual(road.x1)
      expect(road.y2).toBeGreaterThanOrEqual(road.y1)
    }
    expect(vm.roads[0]).toMatchObject({ id: 'road-0', x1: 7, y1: 29, x2: 87, y2: 29 })
  })

  it('builds zone rectangles that partition the whole world exactly once', () => {
    const vm = createMapViewModel(newState())
    const covered = new Uint8Array(WIDTH * HEIGHT)
    let area = 0
    const paint = (rects: readonly MapRect[], zone?: Zone) => {
      for (const r of rects) {
        expect(r.x).toBeGreaterThanOrEqual(0)
        expect(r.y).toBeGreaterThanOrEqual(0)
        expect(r.x + r.w).toBeLessThanOrEqual(WIDTH)
        expect(r.y + r.h).toBeLessThanOrEqual(HEIGHT)
        for (let y = r.y; y < r.y + r.h; y++) {
          for (let x = r.x; x < r.x + r.w; x++) {
            const index = x + y * WIDTH
            expect(covered[index]).toBe(0) // no overlap
            covered[index] = 1
            area++
            if (zone) expect(zoneAt(x, y)).toBe(zone)
          }
        }
      }
    }
    for (const zone of vm.zones) paint(zone.rects, zone.id)
    expect(area).toBe(WIDTH * HEIGHT)
    expect(covered.every(value => value === 1)).toBe(true)
  })

  it('includes deterministic water rectangles inside the world', () => {
    const vm = createMapViewModel(newState())
    expect(vm.water.length).toBeGreaterThan(0)
    for (const r of vm.water) {
      expect(r.x + r.w).toBeLessThanOrEqual(WIDTH)
      expect(r.y + r.h).toBeLessThanOrEqual(HEIGHT)
    }
  })
})

describe('createMapViewModel — travel routes', () => {
  it('has no routes on a fresh state (no relay)', () => {
    const vm = createMapViewModel(newState())
    expect(vm.canTravel).toBe(false)
    expect(vm.routes).toEqual([])
    expect(vm.counts.routes).toBe(0)
  })

  it('lists the five other discovered sectors once a relay exists', () => {
    const state = newState()
    state.structures.push('relay')
    state.discovered = ZONE_KEYS.slice()
    const vm = createMapViewModel(state)
    expect(vm.canTravel).toBe(true)
    expect(vm.routes).toHaveLength(5)
    expect(vm.routes[4]?.zone).toBe('strand')
    for (const route of vm.routes) {
      expect(route.minutes).toBeGreaterThan(0)
      expect(route.weatherLabel.length).toBeGreaterThan(0)
      expect(['clear', 'neon-rain', 'ember-dust', 'aurora', 'stormglass']).toContain(route.weatherKind)
    }
  })
})

describe('createMapViewModel — determinism', () => {
  it('returns an equivalent view model for the same state', () => {
    const state = newState()
    state.sites = { tide: 'charted' }
    state.structures = ['habitat']
    state.discovered = ZONE_KEYS.slice(0, 3)
    const a = createMapViewModel(state)
    const b = createMapViewModel(state)
    expect(JSON.stringify(b)).toBe(JSON.stringify(a))
  })

  it('does not mutate the input state', () => {
    const state = newState()
    const snapshot = JSON.stringify(state)
    createMapViewModel(state)
    expect(JSON.stringify(state)).toBe(snapshot)
  })
})

describe('projection helpers', () => {
  it('fits the world at identity scale', () => {
    const view = fitMapView({ width: WIDTH, height: HEIGHT })
    expect(view.scale).toBeCloseTo(1, 10)
    expect(view.offsetX).toBeCloseTo(0, 10)
    expect(view.offsetY).toBeCloseTo(0, 10)
    expect(view.contentWidth).toBeCloseTo(WIDTH, 10)
    expect(view.contentHeight).toBeCloseTo(HEIGHT, 10)
    expect(tileToMap(47.5, 31.5, view)).toEqual({ x: 47.5, y: 31.5 })
  })

  it('letterboxes a non-matching aspect ratio and keeps content inside', () => {
    const view = fitMapView({ width: 200, height: 200 })
    expect(view.scale).toBeCloseTo(0.625, 10)
    expect(view.contentWidth).toBeCloseTo(200, 10)
    expect(view.contentHeight).toBeCloseTo(160, 10)
    expect(view.offsetX).toBeCloseTo(0, 10)
    expect(view.offsetY).toBeCloseTo(20, 10)
    // World corners map inside the target box.
    const topLeft = tileToMap(0, 0, view)
    const bottomRight = tileToMap(WIDTH, HEIGHT, view)
    expect(topLeft).toEqual({ x: 0, y: 20 })
    expect(bottomRight).toEqual({ x: 200, y: 180 })
    for (const p of [topLeft, bottomRight]) {
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x).toBeLessThanOrEqual(200)
      expect(p.y).toBeGreaterThanOrEqual(0)
      expect(p.y).toBeLessThanOrEqual(200)
    }
  })

  it('worldToMap matches tileToMap after dividing pixels by TILE', () => {
    const size = { width: 240, height: 192 }
    const view = fitMapView(size)
    const px = 1234
    const py = 987
    expect(worldToMap(px, py, size)).toEqual(tileToMap(px / TILE, py / TILE, view))
  })

  it('fits arbitrary bounds with fitBounds', () => {
    const half = { minX: 0, minY: 0, maxX: WIDTH / 2, maxY: HEIGHT / 2 }
    const view = fitBounds(half, { width: WIDTH, height: HEIGHT })
    expect(view.scale).toBeCloseTo(2, 10)
    expect(tileToMap(WIDTH / 2, HEIGHT / 2, view)).toEqual({ x: WIDTH, y: HEIGHT })

    const square = fitBounds({ minX: 0, minY: 0, maxX: 100, maxY: 100 }, { width: 200, height: 200 })
    expect(square.scale).toBeCloseTo(2, 10)
    expect(square.offsetX).toBeCloseTo(0, 10)
    expect(square.offsetY).toBeCloseTo(0, 10)
  })

  it('exposes the static world bounds', () => {
    expect(WORLD_BOUNDS).toEqual({ minX: 0, minY: 0, maxX: WIDTH, maxY: HEIGHT })
  })
})
