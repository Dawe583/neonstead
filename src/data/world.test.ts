import { describe, expect, it } from 'vitest'
import { CARAVAN_SETTLERS } from './caravan'
import { CAMP, CREW, PLOT, START, STRUCTURES, SUPPLY, WRECKS } from './colony'
import { SITES } from './expedition'
import { ARCHIVES, ARK_STATIONS } from './story'
import { HEIGHT, WIDTH, blockAt, blocks, isRoad, maglevRailAt, terrain, walkable, zoneAt } from './world'

function reachable() {
  const seen = new Uint8Array(WIDTH * HEIGHT)
  const queue = [START.x + START.y * WIDTH]
  seen[queue[0]] = 1
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i] % WIDTH
    const y = Math.floor(queue[i] / WIDTH)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx
      const ny = y + dy
      const k = nx + ny * WIDTH
      if (!seen[k] && walkable(nx, ny)) {
        seen[k] = 1
        queue.push(k)
      }
    }
  }
  return seen
}

describe('building blocks', () => {

  it('expands the world east and south while preserving legacy zone placement', () => {
    expect(WIDTH).toBe(256)
    expect(HEIGHT).toBe(256)
    expect(zoneAt(21, 16)).toBe('ruins')
    expect(zoneAt(60, 25)).toBe('flats')
    expect(zoneAt(99, 13)).toBe('dunes')
    expect(zoneAt(20, 65)).toBe('canopy')
    expect(zoneAt(73, 66)).toBe('coast')
    expect(zoneAt(150, 20)).toBe('dunes')
    expect(zoneAt(30, 100)).toBe('canopy')
    expect(zoneAt(130, 90)).toBe('coast')
  })

  it('connects the new frontier with walkable road and causeway loops', () => {
    for (const [x, y] of [[150, 16], [160, 42], [150, 69], [30, 90], [100, 104], [160, 104], [200, 16], [208, 80], [200, 104], [120, 120], [100, 132], [208, 132], [232, 16], [240, 90], [232, 132], [30, 150], [120, 160], [240, 160]]) {
      expect(isRoad(x, y), `road ${x},${y}`).toBe(true)
      expect(walkable(x, y), `walkable ${x},${y}`).toBe(true)
    }
    expect(zoneAt(150, 20)).toBe('dunes')
    expect(zoneAt(30, 100)).toBe('canopy')
    expect(zoneAt(130, 90)).toBe('coast')
    expect(terrain(220, 90)).toBe('water')
  })

  it('fills every zone with many structures', () => {
    const counts: Record<string, number> = {}
    for (const b of blocks()) counts[b.zone] = (counts[b.zone] ?? 0) + 1
    expect(blocks().length).toBeGreaterThanOrEqual(100)
    for (const zone of ['flats', 'ruins', 'dunes', 'canopy', 'coast']) expect(counts[zone] ?? 0).toBeGreaterThan(3)
  })

  it('blocks only their own footprint', () => {
    for (const b of blocks()) {
      expect(blockAt(b.x, b.y)).toBe(true)
      expect(walkable(b.x + b.w - 1, b.y + b.h - 1)).toBe(false)
    }
  })

  it('keeps every interaction reachable from the start', () => {
    const seen = reachable()
    const points = [
      CAMP, PLOT, SUPPLY,
      ...WRECKS,
      ...Object.values(STRUCTURES),
      ...Object.values(CREW).flatMap(c => [c, c.work, c.rest]),
      ...Object.values(CARAVAN_SETTLERS).flatMap(s => [s, s.work]),
      ...Object.values(ARCHIVES),
      ...Object.values(ARK_STATIONS),
      ...Object.values(SITES).flatMap(s => [s.log, s.cache]),
    ]
    for (const p of points) {
      const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen[p.x + dx + (p.y + dy) * WIDTH])
      expect(near, `${p.x},${p.y}`).toBe(true)
    }
  })

  it('leaves no walkable pocket sealed off by buildings', () => {
    const seen = reachable()
    let open = 0
    let lost = 0
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
      if (!walkable(x, y)) continue
      open++
      if (!seen[x + y * WIDTH]) lost++
    }
    expect(lost / open).toBeLessThan(0.02)
  })
})

describe('maglev rail line', () => {
  it('runs continuously from the terminus platform to the colony station', () => {
    expect(maglevRailAt(5, 26)).toBe('h')
    expect(maglevRailAt(7, 28)).toBe('v')
    expect(maglevRailAt(18, 31)).toBe('h')
    expect(maglevRailAt(33, 31)).toBe('h')
    expect(maglevRailAt(34, 31)).toBe('h')
    expect(maglevRailAt(7, 31)).toBe('cross')
    expect(maglevRailAt(3, 31)).toBeNull()
    expect(maglevRailAt(20, 30)).toBeNull()
    expect(maglevRailAt(50, 31)).toBe('h')
    expect(maglevRailAt(80, 31)).toBe('h')
    expect(maglevRailAt(100, 31)).toBe('h')
    expect(maglevRailAt(103, 31)).toBeNull()
  })

  it('never crosses a building block', () => {
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
      if (maglevRailAt(x, y)) expect(blockAt(x, y), `${x},${y}`).toBe(false)
    }
  })
})
