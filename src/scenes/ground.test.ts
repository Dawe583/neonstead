import { createHash } from 'node:crypto'
import type Phaser from 'phaser'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { TILE } from '../systems/state'
import { HEIGHT, WIDTH, decoration, isRoad, maglevRailAt, roads, terrain as terrainAt, zoneAt } from '../data/world'
import { applyRelief, sunShadowOffset } from './depth'
import { PALETTES, SHORELINE_CELL, chunkInk, drawGround, isWaterPixel, shorelineCells, terrainNoise, waterMask } from './ground'
import { bayer, mix, valueNoise, type Ink } from './pixels'

function terrain() {
  const tiles = Array.from({ length: 6 }, () => vi.fn<Ink>())
  const paint = chunkInk(tiles, 3, 2, 11)
  const hits = () => tiles.flatMap((tile, i) => tile.mock.calls.map(() => i))
  return { tiles, paint, hits }
}

describe('terrain overlay routing', () => {
  it('only paints a detail on its owning canvas when its last pixel touches the seam', () => {
    const { paint, hits } = terrain()
    paint(0x9ad9d4, 2044, 2046, 4, 2)
    paint(0x9ad9d4, 2048, 2048, 1, 1)
    expect(hits()).toEqual([0, 4])
  })

  it('preserves the world coordinates, colour and alpha across a four-way seam', () => {
    const { paint, tiles, hits } = terrain()
    const tuft: Parameters<Ink> = [0x6c8f86, 2047, 2045, 3, 4, .5]
    paint(...tuft)
    expect(hits()).toEqual([0, 1, 3, 4])
    for (const i of hits()) expect(tiles[i]).toHaveBeenCalledWith(...tuft)
  })

  it('clips world edges and does not wrap across rows', () => {
    const { paint, hits } = terrain()
    paint(0x9ad9d4, -4, 80, 2, 1)
    paint(0x9ad9d4, -1, 80, 2, 1)
    paint(0x9ad9d4, 4095, 4095, 3, 3)
    paint(0x9ad9d4, 5100, 4096, 1, 1)
    expect(hits()).toEqual([0, 4, 5])
  })

  it('keeps paint order when a layer crosses a seam and a second one does not', () => {
    const { paint, tiles } = terrain()
    paint(0x241f30, 4094, 20, 6, 4, .7)
    paint(0xc8bce0, 4098, 21, 2, 1, .8)
    expect(tiles[1]).toHaveBeenCalledTimes(1)
    expect(tiles[2].mock.calls.map(call => call[0])).toEqual([0x241f30, 0xc8bce0])
  })
})

describe('terrain grain and edge jitter', () => {
  it.each([[38, 1], [11, 2], [3.5, 3], [14, 7], [14, 8]])(
    'matches valueNoise exactly at scale %s, seed %i across chunks and row changes', (size, seed) => {
      const sample = terrainNoise(size, seed)
      const edge = Math.floor(size)
      for (const y of [0, edge - 1, edge, edge + 1, 2047, 2048, HEIGHT * TILE - 1, 2, 0]) {
        for (const x of [0, 1, edge - 1, edge, edge + 1, 2047, 2048, 4095, 4096, WIDTH * TILE - 1]) {
          expect(sample(x, y)).toBe(valueNoise(x / size, y / size, seed))
        }
      }
    },
  )
})

const W_PX = WIDTH * TILE
const H_PX = HEIGHT * TILE
const CHUNK_SHIFT = 11
const CHUNK_SIZE = 1 << CHUNK_SHIFT
const CHUNK_COLS = Math.ceil(W_PX / CHUNK_SIZE)
const AO = 0x140e1e
const CYAN = 0x76d8e0
const CORE = { x1: 38, y1: 23, x2: 58, y2: 38 }
const inCore = (tx: number, ty: number) =>
  tx >= CORE.x1 && tx <= CORE.x2 && ty >= CORE.y1 && ty <= CORE.y2

type Chunk = {
  key: string
  x0: number
  y0: number
  width: number
  height: number
  data: Uint8ClampedArray
  refresh: number
}
type Call = { x: number; y: number; w: number; h: number; a: number }
type Tracked = { ao: number[]; cyan: Call[]; cracks: Call[]; lip: Call[] }
type Bake = {
  chunks: Chunk[]
  canvases: { key: string; width: number; height: number }[]
  tracked: Tracked
  refreshTotal: number
}

const rgbaCache = new Map<string, [number, number, number, number]>()
function parseRgba(value: string): [number, number, number, number] {
  let parsed = rgbaCache.get(value)
  if (!parsed) {
    const match = /^rgba\((\d+),(\d+),(\d+),([^)]+)\)$/.exec(value)
    if (!match) throw new Error(`unexpected fillStyle: ${value}`)
    parsed = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])]
    rgbaCache.set(value, parsed)
  }
  return parsed
}

function bake(track = false): Bake {
  const chunks: Chunk[] = []
  const canvases: { key: string; width: number; height: number }[] = []
  const tracked: Tracked = { ao: [], cyan: [], cracks: [], lip: [] }
  let refreshTotal = 0
  const record = (kind: keyof Tracked, x: number, y: number, w: number, h: number, a: number) => {
    if (kind === 'ao') tracked.ao.push(x, y, w, h, a)
    else tracked[kind].push({ x, y, w, h, a })
  }
  const scene = {
    textures: {
      createCanvas(key: string, width: number, height: number) {
        canvases.push({ key, width, height })
        const [, col, row] = key.split('-')
        const x0 = Number(col) << CHUNK_SHIFT
        const y0 = Number(row) << CHUNK_SHIFT
        const chunk: Chunk = { key, x0, y0, width, height, data: new Uint8ClampedArray(width * height * 4), refresh: 0 }
        chunks.push(chunk)
        let style: [number, number, number, number] = [0, 0, 0, 0]
        const ctx = {
          get fillStyle() { return '' },
          set fillStyle(value: string) { style = parseRgba(value) },
          createImageData(w: number, h: number) {
            return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }
          },
          putImageData(image: { data: Uint8ClampedArray }, dx: number, dy: number) {
            if (dx === 0 && dy === 0 && image.data.length === width * height * 4) {
              chunk.data = image.data
              return
            }
            throw new Error('unexpected putImageData window')
          },
          fillRect(x: number, y: number, w: number, h: number) {
            const [sr, sg, sb, sa] = style
            if (sa <= 0 || w <= 0 || h <= 0) return
            if (track) {
              const color = (sr << 16) | (sg << 8) | sb
              const wx = chunk.x0 + x
              const wy = chunk.y0 + y
              if (sa < 1 && color === AO) record('ao', wx, wy, w, h, sa)
              else if (sa < 1 && color === CYAN) record('cyan', wx, wy, w, h, sa)
              else if (color === 0x1f1b28) record('cracks', wx, wy, w, h, sa)
              else if (sa < 1 && color === 0xcbbbc4) record('lip', wx, wy, w, h, sa)
            }
            const px0 = Math.max(0, x), py0 = Math.max(0, y)
            const px1 = Math.min(width, x + w), py1 = Math.min(height, y + h)
            if (px0 >= px1 || py0 >= py1) return
            const data = chunk.data
            const inv = 1 - sa
            for (let yy = py0; yy < py1; yy++) {
              let i = (yy * width + px0) * 4
              for (let xx = px0; xx < px1; xx++, i += 4) {
                if (sa >= 1) {
                  data[i] = sr; data[i + 1] = sg; data[i + 2] = sb; data[i + 3] = 255
                } else {
                  data[i] = Math.round(data[i] * inv + sr * sa)
                  data[i + 1] = Math.round(data[i + 1] * inv + sg * sa)
                  data[i + 2] = Math.round(data[i + 2] * inv + sb * sa)
                  data[i + 3] = 255
                }
              }
            }
          },
        }
        const texture = {
          getContext: () => ctx,
          refresh() { chunk.refresh++; refreshTotal++ },
        }
        return texture
      },
    },
  } as unknown as Phaser.Scene
  drawGround(scene)
  return { chunks, canvases, tracked, refreshTotal }
}

const digestChunks = (chunks: Chunk[]) => chunks.map(chunk =>
  createHash('sha1').update(Buffer.from(chunk.data.buffer, chunk.data.byteOffset, chunk.data.byteLength)).digest('hex'),
)
const digestMask = () => createHash('sha1').update(waterMask).digest('hex')
const shoreSummary = () => JSON.stringify([...shorelineCells.entries()]
  .sort((a, b) => a[0] - b[0])
  .map(([key, points]) => [key, points.length, points[0].x, points[0].y, points[points.length - 1].x, points[points.length - 1].y]))

function pixelAt(px: number, py: number): readonly [number, number, number, number] {
  const chunk = shared.chunks[(py >> CHUNK_SHIFT) * CHUNK_COLS + (px >> CHUNK_SHIFT)]
  const lx = px & (CHUNK_SIZE - 1)
  const ly = py & (CHUNK_SIZE - 1)
  const i = (ly * chunk.width + lx) * 4
  return [chunk.data[i], chunk.data[i + 1], chunk.data[i + 2], chunk.data[i + 3]]
}
const lumOf = (r: number, g: number, b: number) => (r * 299 + g * 587 + b * 114) / 1000
const lumAt = (px: number, py: number) => {
  const [r, g, b] = pixelAt(px, py)
  return lumOf(r, g, b)
}
const avgLum = (px0: number, py0: number, w: number, h: number) => {
  let sum = 0
  for (let y = py0; y < py0 + h; y++) for (let x = px0; x < px0 + w; x++) sum += lumAt(x, y)
  return sum / (w * h)
}

type BaseNoise = ReturnType<typeof makeBaseNoise>
function makeBaseNoise() {
  return {
    broad: terrainNoise(38, 1), grain: terrainNoise(11, 2), speck: terrainNoise(3.5, 3),
    jitterX: terrainNoise(14, 7), jitterY: terrainNoise(14, 8),
  }
}

function landColor(px: number, py: number, nz: BaseNoise, relief: boolean) {
  const jx = (nz.jitterX(px, py) - .5) * 24
  const jy = (nz.jitterY(px, py) - .5) * 24
  const zx = Math.max(0, Math.min(WIDTH - 1, Math.floor((px + jx) / TILE)))
  const zy = Math.max(0, Math.min(HEIGHT - 1, Math.floor((py + jy) / TILE)))
  const z = zoneAt(zx, zy)
  const n = nz.broad(px, py) * .58 + nz.grain(px, py) * .3 + nz.speck(px, py) * .12
  const p = PALETTES[z]
  const dither = bayer(px, py)
  const idx = Math.max(0, Math.min(4, Math.floor(n * 6.2 - .9 + dither - .5)))
  let color = p.base[idx]
  if (z === 'dunes') {
    const ripple = Math.sin(px * .19 + py * .62 + valueNoise(px / 30, py / 30, 4) * 7)
    if (ripple > .93) color = mix(color, p.light, .55)
    else if (ripple < -.96) color = mix(color, p.dark, .6)
  } else if (z === 'ruins') {
    const sx = (px + 3) % 24
    const sy = (py + 5) % 24
    if ((sx === 0 || sy === 0) && valueNoise(px / 20, py / 20, 9) > .35) color = valueNoise(px / 6, py / 6, 10) > .7 ? p.detail[0] : p.detail[3]
    else if ((sx === 1 || sy === 1) && valueNoise(px / 20, py / 20, 9) > .35) color = mix(color, p.light, .25)
  } else if (z === 'canopy') {
    if (valueNoise(px / 7, py / 7, 16) > .82) color = mix(color, 0x46805e, .5)
  }
  return relief ? applyRelief(color, p.light, p.dark, px, py, dither) : color
}

const hasAO = (x: number, y: number, w: number, h: number, a: number) => {
  const calls = shared.tracked.ao
  for (let i = 0; i < calls.length; i += 5) {
    if (calls[i] === x && calls[i + 1] === y && calls[i + 2] === w && calls[i + 3] === h && Math.abs(calls[i + 4] - a) < 1e-9) return true
  }
  return false
}
const hasCall = (calls: Call[], x: number, y: number, w: number, h: number, a: number) =>
  calls.some(c => c.x === x && c.y === y && c.w === w && c.h === h && Math.abs(c.a - a) < 1e-9)

function firstWaterFrom(py: number, start: number, end: number, step: number) {
  for (let x = start; x !== end; x += step) if (isWaterPixel(x, py)) return x
  return -1
}

let shared: Bake
let digests: {
  chunks: string[]
  repeatChunks: string[]
  mask: string
  repeatMask: string
  shore: string
  repeatShore: string
}

describe('ground baking', () => {
  beforeAll(() => {
    shared = bake(true)
    const firstChunks = digestChunks(shared.chunks)
    const firstMask = digestMask()
    const firstShore = shoreSummary()
    const repeat = bake()
    digests = {
      chunks: firstChunks,
      repeatChunks: digestChunks(repeat.chunks),
      mask: firstMask,
      repeatMask: digestMask(),
      shore: firstShore,
      repeatShore: shoreSummary(),
    }
  }, 60000)

  it('creates six chunk canvases covering the map and refreshes each once', () => {
    expect(shared.canvases.map(c => c.key)).toEqual([
      'ground-0-0', 'ground-1-0', 'ground-2-0', 'ground-0-1', 'ground-1-1', 'ground-2-1',
    ])
    expect(shared.canvases.map(c => [c.width, c.height])).toEqual([
      [2048, 2048], [2048, 2048], [1024, 2048], [2048, 2048], [2048, 2048], [1024, 2048],
    ])
    expect(shared.chunks.map(c => c.refresh)).toEqual([1, 1, 1, 1, 1, 1])
    expect(shared.refreshTotal).toBe(6)
  })

  it('bakes deterministic pixels, water mask and shoreline cells on a repeat run', () => {
    expect(digests.chunks).toHaveLength(6)
    expect(digests.repeatChunks).toEqual(digests.chunks)
    expect(digests.repeatMask).toBe(digests.mask)
    expect(digests.repeatShore).toBe(digests.shore)
    expect(digests.shore.length).toBeGreaterThan(100)
  })

  it('keeps applyRelief baked into land pixels across biomes', () => {
    const tiles: [number, number][] = [[5, 5], [40, 20], [60, 10], [10, 50]]
    const nz = makeBaseNoise()
    let matched = 0
    let reliefChanged = 0
    for (const [tx, ty] of tiles) {
      expect(terrainAt(tx, ty)).toBe('ground')
      for (let py = ty * TILE; py < ty * TILE + TILE; py++) {
        for (let px = tx * TILE; px < tx * TILE + TILE; px++) {
          const expected = landColor(px, py, nz, true)
          const [r, g, b] = pixelAt(px, py)
          if (((r << 16) | (g << 8) | b) !== expected) continue
          matched++
          if (expected !== landColor(px, py, nz, false)) reliefChanged++
        }
      }
    }
    expect(matched).toBeGreaterThan(400)
    expect(reliefChanged).toBeGreaterThan(20)
  })

  it('bakes waterline lip, shallow shelf, step, deep relief/glint and wet sand', () => {
    // Skip tile rows 68-70 where the east-west road crosses the western water band.
    const rowTiles = [...Array.from({ length: 11 }, (_, i) => 57 + i), 71, 72, 73, 74]
    const rows = rowTiles.map(ty => ty * TILE + 8)
    const lip: number[] = [], shallow: number[] = [], shelf: number[] = [], step: number[] = [], deep: number[] = []
    const wetLum: number[] = [], dryLum: number[] = [], wetCool: number[] = [], dryCool: number[] = []
    for (const py of rows) {
      const x0 = firstWaterFrom(py, 0, 112 * TILE, 1)
      expect(x0).toBeGreaterThan(0)
      for (let k = 0; k <= 1; k++) lip.push(lumAt(x0 + k, py))
      for (let k = 2; k <= 3; k++) shallow.push(lumAt(x0 + k, py))
      for (let k = 5; k <= 8; k++) shelf.push(lumAt(x0 + k, py))
      for (let k = 10; k <= 11; k++) step.push(lumAt(x0 + k, py))
      for (let k = 18; k <= 48; k += 3) deep.push(lumAt(x0 + k, py))
      for (let k = 2; k <= 7; k++) {
        const [r, g, b] = pixelAt(x0 - k, py)
        wetLum.push(lumOf(r, g, b)); wetCool.push(b - r)
      }
      for (let k = 12; k <= 18; k++) {
        const [r, g, b] = pixelAt(x0 - k, py)
        dryLum.push(lumOf(r, g, b)); dryCool.push(b - r)
      }
    }
    const avg = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
    const lipMean = avg(lip), shallowMean = avg(shallow), shelfMean = avg(shelf), deepest = avg(deep)
    expect(lipMean).toBeGreaterThan(shallowMean + 10)
    expect(lipMean).toBeGreaterThan(shelfMean + 20)
    expect(shallowMean).toBeGreaterThan(deepest)
    expect(shelfMean).toBeGreaterThan(deepest)
    expect(avg(wetCool)).toBeGreaterThan(avg(dryCool) + 8)
    expect(avg(wetLum)).toBeLessThan(avg(dryLum) - 20)

    // West shore water deepens east (sun-facing), east shore deepens west (shaded).
    let westStep = 0, eastStep = 0, stepCount = 0
    const deepSamples: number[] = []
    for (const py of rows) {
      const west = firstWaterFrom(py, 112 * TILE, 286 * TILE, 1)
      const east = firstWaterFrom(py, 286 * TILE - 1, 112 * TILE, -1)
      expect(west).toBeGreaterThan(112 * TILE)
      expect(east).toBeGreaterThan(west)
      for (const k of [10, 11]) {
        westStep += lumAt(west + k, py)
        eastStep += lumAt(east - k, py)
        stepCount++
      }
      for (let k = 15; k <= 75; k += 2) deepSamples.push(lumAt(west + k, py))
    }
    expect(westStep / stepCount).toBeGreaterThan(eastStep / stepCount + 8)
    const deepMean = avg(deepSamples)
    const highlights = deepSamples.filter(l => l > deepMean + 18).length
    expect(highlights).toBeGreaterThan(0)
    expect(Math.max(...deepSamples) - Math.min(...deepSamples)).toBeGreaterThan(15)
    expect(step.length + deep.length).toBeGreaterThan(0)
  })

  it('keeps waterMask and shorelineCells aligned with baked water', () => {
    expect(waterMask.length).toBe(W_PX * H_PX)
    let waterCount = 0, badMask = 0
    for (let i = 0; i < waterMask.length; i++) {
      const value = waterMask[i]
      if (value === 1) waterCount++
      else if (value !== 0) badMask++
    }
    expect(badMask).toBe(0)
    expect(waterCount).toBeGreaterThan(1_000_000)
    expect(isWaterPixel(-1, 0)).toBe(false)
    expect(isWaterPixel(0, -1)).toBe(false)
    expect(isWaterPixel(W_PX, 0)).toBe(false)
    expect(isWaterPixel(0, H_PX)).toBe(false)

    expect(SHORELINE_CELL).toBe(64)
    expect(shorelineCells.size).toBeGreaterThan(0)
    let points = 0, badKey = 0, badWater = 0, badSample = 0, farFromLand = 0
    let sample: { x: number; y: number } | undefined
    for (const [key, list] of shorelineCells) {
      for (const p of list) {
        points++
        sample ??= p
        if (Math.floor(p.x / SHORELINE_CELL) + Math.floor(p.y / SHORELINE_CELL) * 64 !== key) badKey++
        if (!isWaterPixel(p.x, p.y)) badWater++
        if (p.x % 2 !== 0 || p.y % 3 !== 0) badSample++
        let nearLand = false
        for (let dy = -3; dy <= 3 && !nearLand; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const nx = p.x + dx, ny = p.y + dy
            if (nx >= 0 && ny >= 0 && nx < W_PX && ny < H_PX && waterMask[ny * W_PX + nx] === 0) {
              nearLand = true
              break
            }
          }
        }
        if (!nearLand) farFromLand++
      }
    }
    expect(points).toBeGreaterThan(1000)
    expect(badKey).toBe(0)
    expect(badWater).toBe(0)
    expect(badSample).toBe(0)
    expect(farFromLand).toBe(0)
    expect(sample).toBeDefined()
    if (sample) {
      expect(isWaterPixel(sample.x + .9, sample.y + .9)).toBe(true)
      const alpha = pixelAt(sample.x - sample.x % 2, sample.y - sample.y % 3)[3]
      expect(alpha).toBe(255)
    }
  })

  it('bakes opaque roads with crown, directional bevel, ruts, curb lips and junction continuity', () => {
    let nonOpaque = 0
    for (const chunk of shared.chunks) {
      for (let i = 3; i < chunk.data.length; i += 4) if (chunk.data[i] !== 255) nonOpaque++
    }
    expect(nonOpaque).toBe(0)

    // Straight horizontal road tile at (25, 29): center y = 472.
    const rx = 25 * TILE, cy = 29 * TILE + 8
    expect(isRoad(25, 29)).toBe(true)
    expect(isRoad(25, 28)).toBe(true)
    expect(isRoad(25, 30)).toBe(true)
    const centerNorth = avgLum(rx, cy - 2, 16, 1) // hy = -2, crown + directional lit
    const centerSouth = avgLum(rx, cy + 2, 16, 1) // hy = +2, crown + shaded
    const outerNorth = avgLum(rx, 28 * TILE + 4, 16, 1) // hy = -20, crown falloff
    expect(centerNorth).toBeGreaterThan(centerSouth + 2)
    expect(centerNorth).toBeGreaterThan(outerNorth + 6)

    // Recessed wheel ruts (hy = -4, 3) and sunlit south walls (hy = -3, 4).
    const rutNorth = avgLum(rx, cy - 4, 16, 1)
    const cleanNorth = avgLum(rx, cy - 5, 16, 1)
    const wallNorth = avgLum(rx, cy - 3, 16, 1)
    const rutSouth = avgLum(rx, cy + 3, 16, 1)
    const cleanSouth = avgLum(rx, cy + 2, 16, 1)
    expect(rutNorth).toBeLessThan(cleanNorth - 3)
    expect(wallNorth).toBeGreaterThan(cleanNorth + 2)
    expect(rutSouth).toBeLessThan(cleanSouth - 3)

    // North/west curb lips catch sun; south/east lips shade with contact AO.
    const northLip = avgLum(rx, 28 * TILE, 16, 1)
    const northInner = avgLum(rx, 28 * TILE + 1, 16, 1)
    const southLip = avgLum(rx, 30 * TILE + 15, 16, 1)
    const southInner = avgLum(rx, 30 * TILE + 14, 16, 1)
    expect(northLip).toBeGreaterThan(southLip + 20)
    expect(northLip).toBeGreaterThan(northInner + 10)
    expect(southLip).toBeLessThan(southInner)

    // Straight vertical road (18,29..53): west lip at tile 17 lx=0, east lip tile 19 lx=15.
    expect(isRoad(17, 38)).toBe(true)
    const westLip = avgLum(17 * TILE, 38 * TILE, 1, 16)
    const eastLip = avgLum(19 * TILE + 15, 38 * TILE, 1, 16)
    expect(westLip).toBeGreaterThan(eastLip + 20)

    // Junction tile (18, 29): vertical ruts carry through x = 296 - 4 = 292.
    const junctionRows = [1, 2, 3, 6, 9, 10]
    let junctionRut = 0, junctionClean = 0
    for (const ly of junctionRows) {
      junctionRut += lumAt(18 * TILE + 4, 29 * TILE + ly)
      junctionClean += lumAt(18 * TILE + 2, 29 * TILE + ly)
    }
    expect(junctionRut / junctionRows.length).toBeLessThan(junctionClean / junctionRows.length - 3)
    // Horizontal rut at ly=4 (py=468) continues across the junction at lx=2.
    expect(lumAt(18 * TILE + 2, 29 * TILE + 4)).toBeLessThan(lumAt(18 * TILE + 2, 29 * TILE + 3) - 3)
  })

  it('grounds road cracks inside lanes and keeps them clear of curbs and markings', () => {
    const main = shared.tracked.cracks.filter(c => Math.abs(c.a - .62) < 1e-9)
    const branches = shared.tracked.cracks.filter(c => Math.abs(c.a - .52) < 1e-9)
    expect(main.length).toBeGreaterThan(20)
    expect(branches.length).toBe(main.length)
    for (const crack of main) {
      const tx = Math.floor(crack.x / TILE), ty = Math.floor(crack.y / TILE)
      expect(isRoad(tx, ty)).toBe(true)
      expect(roads.length).toBeGreaterThan(0)
      const lx = crack.x - tx * TILE, ly = crack.y - ty * TILE
      const horizontal = crack.w > crack.h
      if (horizontal) {
        expect(crack.h).toBe(1)
        expect(crack.w).toBeGreaterThanOrEqual(3)
        expect(crack.w).toBeLessThanOrEqual(4)
        expect(ly).toBeGreaterThanOrEqual(2)
        expect(ly + crack.h - 1).toBeLessThanOrEqual(12)
        expect(ly !== 7 && ly !== 8).toBe(true)
        expect(lx).toBeGreaterThanOrEqual(2)
        expect(lx + crack.w - 1).toBeLessThanOrEqual(13)
      } else {
        expect(crack.w).toBe(1)
        expect(crack.h).toBeGreaterThanOrEqual(3)
        expect(crack.h).toBeLessThanOrEqual(4)
        expect(lx).toBeGreaterThanOrEqual(2)
        expect(lx + crack.w - 1).toBeLessThanOrEqual(12)
        expect(lx !== 7 && lx !== 8).toBe(true)
        expect(ly).toBeGreaterThanOrEqual(2)
        expect(ly + crack.h - 1).toBeLessThanOrEqual(13)
      }
      // Grounded: AO offset south-east under the main recess and a sunlit south lip.
      expect(hasAO(crack.x + 1, crack.y + 1, crack.w, crack.h, .2)).toBe(true)
      if (horizontal) {
        expect(hasCall(shared.tracked.lip, crack.x, crack.y + 1, crack.w - 1, 1, .12)).toBe(true)
        expect(hasCall(shared.tracked.cracks, crack.x + crack.w - 1, crack.y + 1, 2, 1, .52)).toBe(true)
      } else {
        expect(hasCall(shared.tracked.lip, crack.x + 1, crack.y, 1, crack.h - 1, .12)).toBe(true)
        expect(hasCall(shared.tracked.cracks, crack.x + 1, crack.y + crack.h - 1, 1, 2, .52)).toBe(true)
      }
    }
  })

  it('grounds landmark footprints and decoration clusters with contact AO pixels', () => {
    const tower = { x: 23, y: 15 }
    const cx = tower.x * TILE + 8
    const cy = tower.y * TILE + 14
    const nz = makeBaseNoise()
    let total = 0, darker = 0, deltaSum = 0
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -12; dx <= 12; dx++) {
        if ((dx / 12.5) ** 2 + (dy / 4.5) ** 2 > .81) continue
        const px = cx + dx, py = cy + dy
        const base = landColor(px, py, nz, true)
        const bareLum = lumOf(base >> 16 & 255, base >> 8 & 255, base & 255)
        const finalLum = lumAt(px, py)
        total++
        deltaSum += finalLum - bareLum
        if (finalLum < bareLum - .5) darker++
      }
    }
    expect(total).toBeGreaterThan(40)
    expect(darker / total).toBeGreaterThan(.65)
    expect(deltaSum / total).toBeLessThan(-2)

    // A decoration cluster outside the colony core gets its own AO ellipse.
    let deco: { x: number; y: number; kind: string } | undefined
    for (let y = 6; y < 50 && !deco; y++) {
      for (let x = 4; x < 75 && !deco; x++) {
        const kind = decoration(x, y)
        if (!kind || terrainAt(x, y) !== 'ground' || maglevRailAt(x, y) || inCore(x, y) || isRoad(x, y)) continue
        deco = { x, y, kind }
      }
    }
    expect(deco).toBeDefined()
    if (deco) {
      const px = deco.x * TILE + 8, py = deco.y * TILE + 12
      let found = false
      const calls = shared.tracked.ao
      for (let i = 0; i < calls.length; i += 5) {
        if (Math.abs(calls[i + 4] - .18) > 1e-9) continue
        if (px >= calls[i] && px < calls[i] + calls[i + 2] && py >= calls[i + 1] && py < calls[i + 1] + calls[i + 3]) {
          found = true
          break
        }
      }
      expect(found).toBe(true)
    }
  })

  it('adds micro-shadow AO under details outside the colony core and keeps the core calm', () => {
    const microAlphas = [.1, .14, .16, .18, .2, .22]
    const isMicro = (a: number) => microAlphas.some(v => Math.abs(a - v) < 1e-9)
    const seen = new Set<number>()
    const calls = shared.tracked.ao
    let nonCoreMicro = 0, coreMicro = 0
    for (let i = 0; i < calls.length; i += 5) {
      const x = calls[i], y = calls[i + 1], w = calls[i + 2], h = calls[i + 3], a = calls[i + 4]
      if (!isMicro(a)) continue
      const tx = Math.floor((x + w / 2) / TILE), ty = Math.floor((y + h / 2) / TILE)
      if (inCore(tx, ty) && terrainAt(tx, ty) === 'ground' && maglevRailAt(tx, ty) === null) coreMicro++
      else {
        nonCoreMicro++
        seen.add(Math.round(a * 100) / 100)
      }
    }
    expect(coreMicro).toBe(0)
    expect(nonCoreMicro).toBeGreaterThan(1000)
    for (const alpha of [.1, .14, .16, .18, .2, .22]) expect(seen.has(alpha)).toBe(true)
  })

  it('bakes maglev rail ballast depth, grounded cast shadows and powered rim glow', () => {
    expect(maglevRailAt(50, 31)).toBe('h')
    expect(maglevRailAt(7, 28)).toBe('v')
    expect(maglevRailAt(7, 26)).toBe('cross')
    expect(maglevRailAt(50, 32)).toBeNull()

    const sun = sunShadowOffset(900)
    expect(sun.dx).toBeGreaterThan(0)
    expect(sun.dy).toBeGreaterThan(0)
    const castX = Math.round(sun.dx), castY = Math.round(sun.dy)
    expect(castX).toBeGreaterThanOrEqual(1)
    expect(castY).toBeGreaterThanOrEqual(1)

    // Horizontal rail tile (50, 31), world (800, 496).
    const hx = 50 * TILE, hy = 31 * TILE
    expect(hasAO(hx, hy + 13, 16, 2, .26)).toBe(true)
    expect(hasAO(hx + castX, hy + 15, 16, 1, .14)).toBe(true)
    expect(hasCall(shared.tracked.cyan, hx, hy + 4, 16, 1, .22)).toBe(true)
    expect(hasCall(shared.tracked.cyan, hx, hy + 11, 16, 1, .16)).toBe(true)
    expect(hasCall(shared.tracked.cyan, hx, hy + 8, 16, 1, .1)).toBe(true)

    // Vertical rail tile (7, 28), world (112, 448).
    const vx = 7 * TILE, vy = 28 * TILE
    expect(hasAO(vx + 13, vy, 2, 16, .26)).toBe(true)
    expect(hasAO(vx + 15, vy + castY, 1, 16, .14)).toBe(true)
    expect(hasCall(shared.tracked.cyan, vx + 4, vy, 1, 16, .22)).toBe(true)
    expect(hasCall(shared.tracked.cyan, vx + 11, vy, 1, 16, .16)).toBe(true)
    expect(hasCall(shared.tracked.cyan, vx + 8, vy, 1, 16, .1)).toBe(true)

    // Cross tile (7, 26) carries both horizontal and vertical beds and shadows.
    const cx = 7 * TILE, cy = 26 * TILE
    expect(hasAO(cx, cy + 13, 16, 2, .26)).toBe(true)
    expect(hasAO(cx + 13, cy, 2, 16, .26)).toBe(true)

    // No rail rim glow leaks onto the neighbouring non-rail tile (50, 32).
    for (const call of shared.tracked.cyan) {
      const overlaps = call.x < hx + 16 && call.x + call.w > hx && call.y < 32 * TILE + 16 && call.y + call.h > 32 * TILE
      expect(overlaps).toBe(false)
    }

    // Baked rail pixels: raised rail catches light, ballast has powered cyan rim,
    // and the south cast shadow darkens the ground relative to bare land.
    const railLum = lumAt(hx + 8, hy + 5)
    const ballastLum = lumAt(hx + 8, hy + 8)
    expect(railLum).toBeGreaterThan(ballastLum + 10)
    const [gr, gg, gb] = pixelAt(hx + 6, hy + 4)
    expect(gb).toBeGreaterThan(gr)
    expect(gg).toBeGreaterThan(gr)

    const nz = makeBaseNoise()
    let shadowFinal = 0, shadowBare = 0, shadowN = 0
    for (let dx = 0; dx < 16; dx++) {
      for (let dy = 13; dy <= 14; dy++) {
        const px = hx + dx, py = hy + dy
        const base = landColor(px, py, nz, true)
        shadowFinal += lumAt(px, py)
        shadowBare += lumOf(base >> 16 & 255, base >> 8 & 255, base & 255)
        shadowN++
      }
    }
    expect(shadowFinal / shadowN).toBeLessThan(shadowBare / shadowN - 8)
    let farFinal = 0, farBare = 0
    for (let dx = 0; dx < 16; dx++) {
      const px = hx + castX + dx, py = hy + 15
      const base = landColor(px, py, nz, true)
      farFinal += lumAt(px, py)
      farBare += lumOf(base >> 16 & 255, base >> 8 & 255, base & 255)
    }
    expect(farFinal / 16).toBeLessThan(farBare / 16 - 3)
  })
})
