import { describe, expect, it } from 'vitest'
import { isRoad, roads, terrain } from '../../data/world'
import { footwayTiles } from '../../systems/shoreSurvey'
import {
  FOAM_PERIOD,
  WAVE_PERIOD,
  buildCoastGrid,
  buildSupports,
  classifyCoastTile,
  cornerDepth,
  foamAlpha,
  foamPulse,
  rawWaterTile,
  shoreCurveX,
  approxShoreDistance,
  shoreBluffProfile,
  bluffCrestHeight,
  WATER_SURFACE_Y,
  waveValue,
  type CoastGrid,
} from './coastMath'

const GRID: CoastGrid = buildCoastGrid()

describe('raw water mask matches data/world terrain', () => {
  it('agrees with terrain() on every non-road tile and never contradicts water terrain', () => {
    for (let y = 0; y < GRID.height; y++) {
      for (let x = 0; x < GRID.width; x++) {
        const t = terrain(x, y)
        const raw = rawWaterTile(x, y)
        if (t === 'water') expect(raw).toBe(true)
        if (raw && !isRoad(x, y)) expect(t).toBe('water')
        if (!raw && t === 'water') throw new Error(`mask drift at ${x},${y}`)
      }
    }
  })

  it('exposes the known Ion Coast / Saltstrand geography', () => {
    // Bounds of the surveyed sea.
    expect(GRID.minX).toBeGreaterThanOrEqual(70)
    expect(GRID.maxX).toBeLessThan(286)
    expect(GRID.minY).toBeGreaterThanOrEqual(30)
    expect(GRID.maxY).toBeLessThan(176)
    expect(GRID.waterCount).toBeGreaterThan(10000)
    // The central shelf is land (the big exclusion in computeTerrain).
    expect(rawWaterTile(120, 120)).toBe(false)
    // The Saltstrand itself is dry; the outer sea reaches y=175 but the
    // strand zone (y>=176) is salt flat, not water.
    expect(rawWaterTile(150, 200)).toBe(false)
    expect(rawWaterTile(250, 175)).toBe(true)
    expect(rawWaterTile(250, 176)).toBe(false)
  })
})

describe('coast classification', () => {
  const cls = (x: number, y: number) => classifyCoastTile(x, y, GRID)

  it('classifies probed sample tiles', () => {
    expect(cls(250, 100)).toBe('deep')
    expect(cls(240, 120)).toBe('deep')
    expect(cls(200, 60)).toBe('deep')
    expect(cls(108, 104)).toBe('foam')
    expect(cls(111, 104)).toBe('foam')
    expect(cls(199, 104)).toBe('foam')
    expect(cls(109, 104)).toBe('shallows')
    expect(cls(205, 104)).toBe('shallows')
    expect(cls(284, 103)).toBe('shallows')
    expect(cls(170, 48)).toBe('foam') // Mirrormere sits at the shelf edge
    expect(cls(100, 104)).toBe('land')
    expect(cls(120, 120)).toBe('land')
    expect(cls(150, 200)).toBe('land')
  })

  it('returns land outside the map and never yields NaN distances', () => {
    expect(cls(-1, 0)).toBe('land')
    expect(cls(0, 9999)).toBe('land')
    for (let i = 0; i < GRID.landDistance.length; i++) {
      const d = GRID.landDistance[i]
      expect(Number.isFinite(d)).toBe(true)
      if (GRID.water[i]) expect(d).toBeGreaterThan(0)
      else expect(d).toBe(0)
    }
  })

  it('corner depth is zero on land corners and positive in the deep basin', () => {
    expect(cornerDepth(120, 120, GRID)).toBe(0)
    expect(cornerDepth(250, 100, GRID)).toBeGreaterThan(10)
    expect(Number.isFinite(cornerDepth(0, 0, GRID))).toBe(true)
  })
})

describe('shore curve and analytic distance', () => {
  it('matches the data/world shore formula at sample rows', () => {
    expect(shoreCurveX(104)).toBeCloseTo(105.99, 1)
    expect(shoreCurveX(132)).toBeCloseTo(123.56, 1)
    expect(shoreCurveX(160)).toBeCloseTo(140.87, 1)
    expect(shoreCurveX(32)).toBeGreaterThan(84)
    expect(shoreCurveX(32)).toBeLessThan(88)
  })

  it('approxShoreDistance is finite, non-negative and zero on the curve', () => {
    for (const [x, y] of [[100, 100], [200, 120], [285, 170], [170, 48]] as const) {
      const d = approxShoreDistance(x, y)
      expect(Number.isFinite(d)).toBe(true)
      expect(d).toBeGreaterThanOrEqual(0)
    }
    const y = 90
    expect(approxShoreDistance(shoreCurveX(y), y)).toBeLessThan(0.001)
  })
})

describe('wave and foam math', () => {
  it('waveValue stays in [-1, 1] across a sample grid', () => {
    for (let t = 0; t < 12; t++) {
      for (let x = 0; x < 40; x += 3) {
        for (let z = 0; z < 40; z += 3) {
          const w = waveValue(x * 1.7, z * 2.3, t * 0.37)
          expect(w).toBeGreaterThanOrEqual(-1)
          expect(w).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('wave is exactly periodic in time', () => {
    for (const [x, z] of [[12.3, 45.6], [0, 0], [200, 130]] as const) {
      for (const t of [0, 0.7, 3.1]) {
        expect(waveValue(x, z, t + WAVE_PERIOD)).toBeCloseTo(waveValue(x, z, t), 10)
      }
    }
  })

  it('foamPulse and foamAlpha stay bounded [0,1]', () => {
    for (let t = 0; t < 20; t += 0.4) {
      expect(foamPulse(t)).toBeGreaterThanOrEqual(0)
      expect(foamPulse(t)).toBeLessThanOrEqual(1)
      for (const e of [0, 0.1, 0.5, 1, -3, 4]) {
        const a = foamAlpha(t, e)
        expect(a).toBeGreaterThanOrEqual(0)
        expect(a).toBeLessThanOrEqual(1)
      }
    }
    // The shoreline core is never fully transparent at peak pulse.
    expect(foamAlpha(FOAM_PERIOD * 0.25, 1)).toBeGreaterThan(0.9)
    // Edge zero means no foam regardless of pulse.
    expect(foamAlpha(1.234, 0)).toBe(0)
  })

  it('foamAlpha is exactly periodic with FOAM_PERIOD', () => {
    for (const t of [0, 0.4, 2.2]) {
      for (const e of [0.2, 0.7, 1]) {
        expect(foamAlpha(t + FOAM_PERIOD, e, 1.3)).toBeCloseTo(foamAlpha(t, e, 1.3), 10)
      }
    }
  })
})

describe('stratified shore bluff profile', () => {
  it('sweeps a monotonic rising water face for the coast cliff', () => {
    const profile = shoreBluffProfile('coast')
    expect(profile.length).toBeGreaterThanOrEqual(7)
    // Every segment carries a valid strata band.
    for (const s of profile) {
      expect(s.band).toBeGreaterThanOrEqual(0)
      expect(s.band).toBeLessThan(5)
      expect(Number.isFinite(s.d0 + s.y0 + s.d1 + s.y1)).toBe(true)
    }
    // The water-facing half (before the cap) never descends: the cliff rises
    // from the waterline toe to its crest.
    const crest = bluffCrestHeight(profile)
    let maxY = -Infinity
    for (const s of profile) {
      if (s.d1 <= 0.86) {
        expect(s.y1).toBeGreaterThanOrEqual(s.y0 - 1e-9)
      }
      maxY = Math.max(maxY, s.y0, s.y1)
    }
    expect(maxY).toBeCloseTo(crest, 10)
    expect(crest).toBeGreaterThan(0.6)
    // All visible geometry stays at/above the flat terrain plane, and the
    // waterline toe starts just under the water sheet so it laps the rock.
    expect(profile[0].y0).toBeCloseTo(WATER_SURFACE_Y - 0.01, 5)
    for (const s of profile) {
      expect(s.y0).toBeGreaterThanOrEqual(0)
      expect(s.y1).toBeGreaterThanOrEqual(0)
    }
  })

  it('uses a lower, wider profile for the Saltstrand scarp', () => {
    const coast = shoreBluffProfile('coast')
    const strand = shoreBluffProfile('strand')
    expect(bluffCrestHeight(strand)).toBeLessThan(bluffCrestHeight(coast))
    expect(bluffCrestHeight(strand)).toBeLessThan(0.4)
    const strandReach = Math.max(...strand.map((s) => s.d1))
    const coastReach = Math.max(...coast.map((s) => s.d1))
    expect(strandReach).toBeGreaterThan(coastReach)
  })
})

describe('shore edges', () => {
  it('emits unit mask edges plus three long outer-ocean edges with unit normals', () => {
    const maskEdges = GRID.edges.filter((e) => !e.outer)
    const outer = GRID.edges.filter((e) => e.outer)
    expect(maskEdges.length).toBeGreaterThan(700)
    expect(outer.length).toBe(3)
    expect(GRID.edges.filter((e) => e.strand && !e.outer).length).toBeGreaterThan(40)
    for (const e of GRID.edges) {
      const len = Math.hypot(e.x2 - e.x1, e.z2 - e.z1)
      expect(len).toBeGreaterThan(0)
      expect(Math.hypot(e.nx, e.nz)).toBeCloseTo(1, 10)
      if (!e.outer) expect(len).toBeCloseTo(1, 10)
      expect(Number.isFinite(e.x1 + e.z1 + e.x2 + e.z2)).toBe(true)
    }
  })
})

describe('causeway supports', () => {
  it('places road pillars and footway piles only on raw water', () => {
    expect(GRID.supports.length).toBeGreaterThan(100)
    const road = GRID.supports.filter((s) => s.kind === 'road')
    const piles = GRID.supports.filter((s) => s.kind === 'footway')
    expect(road.length).toBeGreaterThan(100)
    expect(piles.length).toBe(footwayTiles.length)
    for (const s of GRID.supports) {
      expect(rawWaterTile(Math.floor(s.x), Math.floor(s.z))).toBe(true)
      expect(Number.isFinite(s.x) && Number.isFinite(s.z)).toBe(true)
    }
  })

  it('keeps every road support on a road centreline segment', () => {
    const road = GRID.supports.filter((s) => s.kind === 'road')
    for (const s of road) {
      const hit = roads.some(([x1, y1, x2, y2]: number[]) => {
        if (y1 === y2) {
          return Math.abs(s.z - (y1 + 0.5)) < 1e-6 &&
            s.x >= Math.min(x1, x2) + 0.5 - 1e-6 &&
            s.x <= Math.max(x1, x2) + 0.5 + 1e-6
        }
        return Math.abs(s.x - (x1 + 0.5)) < 1e-6 &&
          s.z >= Math.min(y1, y2) + 0.5 - 1e-6 &&
          s.z <= Math.max(y1, y2) + 0.5 + 1e-6
      })
      expect(hit).toBe(true)
    }
  })

  it('buildSupports() without a grid returns the same set', () => {
    const standalone = buildSupports()
    expect(standalone.length).toBe(GRID.supports.length)
  })
})

describe('determinism', () => {
  it('rebuilds an identical grid', () => {
    const again = buildCoastGrid()
    expect(again.waterCount).toBe(GRID.waterCount)
    expect(again.edges.length).toBe(GRID.edges.length)
    expect(again.supports.length).toBe(GRID.supports.length)
    expect(Array.from(again.water)).toEqual(Array.from(GRID.water))
    expect(again.edges[0]).toEqual(GRID.edges[0])
    expect(again.supports[0]).toEqual(GRID.supports[0])
  })
})
