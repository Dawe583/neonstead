import { describe, expect, it } from 'vitest'
import { HEIGHT, WIDTH, isRoad, roads, terrain, zoneAt } from '../../data/world'
import * as terrainIndex from './index'
import {
  CHUNK_COUNT,
  CHUNK_SIZE,
  CHUNKS_X,
  CHUNKS_Z,
  allChunkCoords,
  blendedZoneRgb,
  chunkCoordAtTile,
  chunkKey,
  chunkKeyAtTile,
  chunkTileRange,
  dashBlockedByCrossing,
  groundColorAtTile,
  groundColorContinuous,
  hashUnit,
  mulberry32,
  parseChunkKey,
  roadCrossings,
  roadSegments,
  smoothTileNoise,
  terrainZoneAtTile,
  wetnessAt,
  zoneBaseRgb,
} from './terrainMath'

describe('terrain zone mapping', () => {
  it('maps the known colony coordinates to Ember Flats', () => {
    expect(terrainZoneAtTile(47, 31)).toBe('flats')
    expect(terrainZoneAtTile(40, 30)).toBe('flats')
    expect(terrainZoneAtTile(30, 19)).toBe('flats')
    expect(terrainZoneAtTile(47, 40)).toBe('flats')
  })

  it('maps the surrounding biomes with the authoritative zoneAt rules', () => {
    // The flats rectangle (x 30..65, y 19..42) overrides the y<32 split, so
    // the Copper Expanse starts east of x=65 in the northern band.
    expect(terrainZoneAtTile(29, 19)).toBe('ruins')
    expect(terrainZoneAtTile(10, 10)).toBe('ruins')
    expect(terrainZoneAtTile(70, 20)).toBe('dunes')
    expect(terrainZoneAtTile(100, 10)).toBe('dunes')
    expect(terrainZoneAtTile(20, 100)).toBe('canopy')
    expect(terrainZoneAtTile(100, 100)).toBe('coast')
    expect(terrainZoneAtTile(100, 200)).toBe('strand')
    // East edge of the flats rectangle at mid latitude borders Ion Coast.
    expect(terrainZoneAtTile(66, 40)).toBe('coast')
  })

  it('matches data/world zoneAt across a deterministic world grid', () => {
    for (let ty = 0; ty < HEIGHT; ty += 5) {
      for (let tx = 0; tx < WIDTH; tx += 7) {
        expect(terrainZoneAtTile(tx, ty)).toBe(zoneAt(tx, ty))
      }
    }
  })
})

describe('chunk grid math', () => {
  it('uses 32-unit chunks covering the 320x256 world exactly', () => {
    expect(CHUNK_SIZE).toBe(32)
    expect(CHUNKS_X).toBe(10)
    expect(CHUNKS_Z).toBe(8)
    expect(CHUNK_COUNT).toBe(80)
    expect(CHUNK_SIZE * CHUNKS_X).toBe(WIDTH)
    expect(CHUNK_SIZE * CHUNKS_Z).toBe(HEIGHT)
  })

  it('formats and parses chunk keys', () => {
    expect(chunkKey(0, 0)).toBe('0|0')
    expect(chunkKey(9, 7)).toBe('9|7')
    expect(parseChunkKey('3|5')).toEqual({ cx: 3, cz: 5 })
    expect(parseChunkKey('-1|2')).toEqual({ cx: -1, cz: 2 })
    expect(parseChunkKey('nope')).toBeNull()
  })

  it('maps tiles to chunks and reports clamped inclusive ranges', () => {
    expect(chunkCoordAtTile(33, 40)).toEqual({ cx: 1, cz: 1 })
    expect(chunkKeyAtTile(33, 40)).toBe('1|1')
    expect(chunkTileRange(0, 0)).toEqual({ tx0: 0, ty0: 0, tx1: 31, ty1: 31 })
    expect(chunkTileRange(9, 7)).toEqual({ tx0: 288, ty0: 224, tx1: 319, ty1: 255 })
  })

  it('enumerates 80 unique chunks', () => {
    const all = allChunkCoords()
    expect(all).toHaveLength(CHUNK_COUNT)
    const keys = new Set(all.map(c => chunkKey(c.cx, c.cz)))
    expect(keys.size).toBe(CHUNK_COUNT)
  })

  it('partitions every world tile into exactly one chunk range', () => {
    const chunks = allChunkCoords()
    const keys = new Set(chunks.map(c => chunkKey(c.cx, c.cz)))
    const counts = new Map<string, number>()
    for (let ty = 0; ty < HEIGHT; ty++) {
      for (let tx = 0; tx < WIDTH; tx++) {
        const coord = chunkCoordAtTile(tx, ty)
        const key = chunkKey(coord.cx, coord.cz)
        expect(keys.has(key)).toBe(true)
        const range = chunkTileRange(coord.cx, coord.cz)
        expect(tx).toBeGreaterThanOrEqual(range.tx0)
        expect(tx).toBeLessThanOrEqual(range.tx1)
        expect(ty).toBeGreaterThanOrEqual(range.ty0)
        expect(ty).toBeLessThanOrEqual(range.ty1)
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
    }
    // World dimensions divide evenly by CHUNK_SIZE.
    expect(counts.size).toBe(CHUNK_COUNT)
    for (const count of counts.values()) expect(count).toBe(CHUNK_SIZE * CHUNK_SIZE)
  })
})

describe('road segment parsing', () => {
  const segments = roadSegments()

  it('parses every data road row into a segment', () => {
    expect(segments).toHaveLength(roads.length)
    expect(segments.length).toBeGreaterThan(40)
  })

  it('converts the known east-west colony road to a centred corner span', () => {
    const main = segments.find(s => s.tx1 === 7 && s.ty1 === 29 && s.tx2 === 87 && s.ty2 === 29)
    expect(main).toBeDefined()
    expect(main?.axis).toBe('h')
    expect(main?.ax).toBe(7)
    expect(main?.az).toBe(29.5)
    expect(main?.bx).toBe(88)
    expect(main?.bz).toBe(29.5)
    expect(main?.length).toBe(81)
  })

  it('produces finite in-world centre-lines for every segment', () => {
    for (const s of segments) {
      expect(Number.isFinite(s.ax)).toBe(true)
      expect(Number.isFinite(s.az)).toBe(true)
      expect(Number.isFinite(s.bx)).toBe(true)
      expect(Number.isFinite(s.bz)).toBe(true)
      expect(s.length).toBeGreaterThan(0)
      expect(['h', 'v']).toContain(s.axis)
      expect(s.minX).toBeGreaterThanOrEqual(0)
      expect(s.maxX).toBeLessThanOrEqual(WIDTH + 1)
      expect(s.minZ).toBeGreaterThanOrEqual(0)
      expect(s.maxZ).toBeLessThanOrEqual(HEIGHT + 1)
    }
  })

  it('finds the colony road crossings and supports dash suppression', () => {
    const crossings = roadCrossings()
    expect(crossings.length).toBeGreaterThan(20)
    expect(crossings.some(c => c.x === 46.5 && c.z === 29.5)).toBe(true)
    for (const c of crossings) {
      expect(Number.isFinite(c.x)).toBe(true)
      expect(Number.isFinite(c.z)).toBe(true)
    }
    const main = segments.find(s => s.tx1 === 7 && s.ty1 === 29 && s.tx2 === 87 && s.ty2 === 29)
    expect(main).toBeDefined()
    // Dash centred at tile 46 sits inside the x=46 vertical crossing box.
    expect(dashBlockedByCrossing(main!, 46.28)).toBe(true)
    // A dash well away from any crossing is kept.
    expect(dashBlockedByCrossing(main!, 10.28)).toBe(false)
  })
})

describe('deterministic color + noise helpers', () => {
  it('returns stable, in-range tile colours with no NaN', () => {
    const a = groundColorAtTile(47, 31)
    const b = groundColorAtTile(47, 31)
    expect(a).toEqual(b)
    for (const c of [a, groundColorAtTile(100, 10), groundColorAtTile(20, 100), groundColorAtTile(100, 200)]) {
      for (const channel of [c.r, c.g, c.b]) {
        expect(Number.isFinite(channel)).toBe(true)
        expect(channel).toBeGreaterThanOrEqual(0)
        expect(channel).toBeLessThanOrEqual(255)
      }
    }
    // Ember Flats reads warm: red channel dominates blue.
    const flats = groundColorAtTile(47, 31)
    expect(flats.r).toBeGreaterThan(flats.b)
  })

  it('gives each zone a distinct base colour', () => {
    const zones = ['flats', 'ruins', 'dunes', 'canopy', 'coast', 'strand'] as const
    const hexes = new Set(zones.map(z => zoneBaseRgb(z).r * 65536 + zoneBaseRgb(z).g * 256 + zoneBaseRgb(z).b))
    expect(hexes.size).toBe(zones.length)
  })

  it('keeps smooth tile noise deterministic and bounded', () => {
    expect(smoothTileNoise(12.3, 45.6, 7)).toBe(smoothTileNoise(12.3, 45.6, 7))
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const n = smoothTileNoise(x * 0.7, y * 1.3, 11)
        expect(n).toBeGreaterThanOrEqual(0)
        expect(n).toBeLessThanOrEqual(1)
      }
    }
  })

  it('hashes into [0,1) and runs a repeatable seeded RNG', () => {
    for (let i = 0; i < 1000; i++) {
      const h = hashUnit(i, i * 7, 3)
      expect(h).toBeGreaterThanOrEqual(0)
      expect(h).toBeLessThan(1)
    }
    const a = mulberry32(1234)
    const b = mulberry32(1234)
    for (let i = 0; i < 32; i++) expect(a()).toBe(b())
    const rng = mulberry32(99)
    for (let i = 0; i < 100; i++) {
      const v = rng()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('produces finite continuous colours across the whole world grid', () => {
    for (let ty = 0; ty < HEIGHT; ty += 8) {
      for (let tx = 0; tx < WIDTH; tx += 8) {
        const blended = blendedZoneRgb(tx + 0.5, ty + 0.5)
        const tile = groundColorAtTile(tx, ty)
        for (const c of [blended, tile]) {
          expect(Number.isNaN(c.r)).toBe(false)
          expect(Number.isNaN(c.g)).toBe(false)
          expect(Number.isNaN(c.b)).toBe(false)
        }
      }
    }
  })
})

describe('road centre-lines match the simulation road mask', () => {
  it('every sampled centre-line point lies on a road tile', () => {
    for (const seg of roadSegments()) {
      const steps = Math.max(1, Math.round(seg.length * 2))
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const wx = seg.ax + (seg.bx - seg.ax) * t
        const wz = seg.az + (seg.bz - seg.az) * t
        // Sample slightly off the exact corner lines so floor() picks the
        // road tile on either side of the centre row.
        const tx = Math.floor(wx)
        const ty = Math.floor(wz)
        expect(isRoad(tx, ty)).toBe(true)
      }
    }
  })
})

describe('shore wetness field', () => {
  it('is zero inland and one inside water tiles, bounded everywhere', () => {
    expect(wetnessAt(47.5, 31.5)).toBe(0)
    let waterX = -1
    let waterY = -1
    for (let y = 0; y < HEIGHT && waterX < 0; y++) {
      for (let x = 0; x < WIDTH; x++) {
        if (terrain(x, y) === 'water') {
          waterX = x
          waterY = y
          break
        }
      }
    }
    expect(waterX).toBeGreaterThan(0)
    expect(wetnessAt(waterX + 0.5, waterY + 0.5)).toBeGreaterThan(0.9)
    for (let y = 0; y < HEIGHT; y += 16) {
      for (let x = 0; x < WIDTH; x += 16) {
        const w = wetnessAt(x + 0.5, y + 0.5)
        expect(w).toBeGreaterThanOrEqual(0)
        expect(w).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('chunk seam colour continuity', () => {
  // The painter samples the colour field at quarter-tile offsets; the two
  // samples adjacent to a chunk border are 0.25 apart. A seam is only
  // visible if the colour step ACROSS a border is larger than the normal
  // step between adjacent field samples inside a chunk. Water/land edges
  // are excluded: the simulation shoreline is tile-sharp by design and the
  // L02 water layer owns that transition.
  const landDelta = (x0: number, z0: number, x1: number, z1: number): number | null => {
    const t0 = terrain(Math.floor(x0), Math.floor(z0))
    const t1 = terrain(Math.floor(x1), Math.floor(z1))
    if (t0 === 'water' || t1 === 'water' || t0 !== t1) return null
    const a = groundColorContinuous(x0, z0)
    const b = groundColorContinuous(x1, z1)
    return Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b))
  }

  it('cross-border colour steps never exceed interior field steps', () => {
    let seamMax = 0
    let interiorMax = 0
    let seamSamples = 0
    let interiorSamples = 0

    // Pairs centred exactly on vertical/horizontal chunk borders.
    for (let k = 1; k < CHUNKS_X; k++) {
      const bx = k * CHUNK_SIZE
      for (let z = 0.5; z < HEIGHT; z += 1.1) {
        const d = landDelta(bx - 0.125, z, bx + 0.125, z)
        if (d !== null) {
          seamMax = Math.max(seamMax, d)
          seamSamples++
        }
      }
    }
    for (let k = 1; k < CHUNKS_Z; k++) {
      const bz = k * CHUNK_SIZE
      for (let x = 0.5; x < WIDTH; x += 1.1) {
        const d = landDelta(x, bz - 0.125, x, bz + 0.125)
        if (d !== null) {
          seamMax = Math.max(seamMax, d)
          seamSamples++
        }
      }
    }

    // Same 0.25-spaced pairs centred away from all chunk borders.
    for (let z = 1; z < HEIGHT - 1; z += 2.3) {
      for (let x = 1; x < WIDTH - 1; x += 0.5) {
        const nearBorderX = Math.abs((x % CHUNK_SIZE) - 0) < 0.4 || CHUNK_SIZE - (x % CHUNK_SIZE) < 0.4
        if (nearBorderX) continue
        const d = landDelta(x - 0.125, z, x + 0.125, z)
        if (d !== null) {
          interiorMax = Math.max(interiorMax, d)
          interiorSamples++
        }
      }
    }
    for (let x = 1; x < WIDTH - 1; x += 2.3) {
      for (let z = 1; z < HEIGHT - 1; z += 0.5) {
        const nearBorderZ = Math.abs((z % CHUNK_SIZE) - 0) < 0.4 || CHUNK_SIZE - (z % CHUNK_SIZE) < 0.4
        if (nearBorderZ) continue
        const d = landDelta(x, z - 0.125, x, z + 0.125)
        if (d !== null) {
          interiorMax = Math.max(interiorMax, d)
          interiorSamples++
        }
      }
    }

    expect(seamSamples).toBeGreaterThan(400)
    expect(interiorSamples).toBeGreaterThan(400)
    console.log(
      `seam max=${seamMax.toFixed(2)} (n=${seamSamples}) vs interior max=${interiorMax.toFixed(2)} (n=${interiorSamples})`,
    )
    expect(seamMax).toBeLessThanOrEqual(interiorMax + 3)
  })
})

describe('terrain barrel (index)', () => {
  it('exports the layer factory and re-exports pure helpers without DOM side effects', () => {
    expect(typeof terrainIndex.createTerrainLayer).toBe('function')
    expect(typeof terrainIndex.paintChunk).toBe('function')
    expect(terrainIndex.CHUNK_SIZE).toBe(32)
    expect(terrainIndex.chunkKey(2, 3)).toBe('2|3')
    expect(terrainIndex.roadSegments()).toHaveLength(roads.length)
  })
})
