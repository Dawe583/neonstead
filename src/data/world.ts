import { CAMP, CREW, PLOT, START, STRUCTURES, SUPPLY, WRECKS } from './colony'
import { SITES, siteBlocked, siteGround } from './expedition'
import { ARCHIVES, ARK } from './story'

export const WIDTH = 320
export const HEIGHT = 256

export const ZONES = {
  flats: { name: 'Ember Flats', color: '#e4a27e', text: 'The warmth of the last campfire. Home starts here.' },
  ruins: { name: 'Glassline Ruins', color: '#ac9adf', text: 'The maglev went quiet, but its vending stalls never did.' },
  dunes: { name: 'Copper Expanse', color: '#edbd7f', text: 'An old solar field hums at the edge of the dunes.' },
  canopy: { name: 'Verdant Vault', color: '#7acb98', text: 'Escaped bioluminescent trees have outgrown their dome.' },
  coast: { name: 'Ion Coast', color: '#7fc2e6', text: 'Sunken survey beacons blink through the salt haze.' },
  strand: { name: 'Saltstrand Flats', color: '#e8dcc0', text: 'The sea finished its argument here. The salt remembers.' },
} as const
export type Zone = keyof typeof ZONES

export function zoneAt(x: number, y: number): Zone {
  if (x >= 30 && x <= 65 && y >= 19 && y <= 42) return 'flats'
  if (y < 32) return x < 48 ? 'ruins' : 'dunes'
  if (y >= 176 && x >= 48) return 'strand'
  return x < 48 ? 'canopy' : 'coast'
}

export function noise(x: number, y: number, seed = 0) {
  return ((Math.imul(x + 123, 374761393) ^ Math.imul(y + 31, 668265263) ^ Math.imul(seed, 2147483647)) >>> 0) % 101
}

export const roads = [
  [7, 29, 87, 29], [46, 7, 46, 56],
  [14, 9, 14, 29], [14, 10, 46, 10],
  [78, 10, 78, 29], [46, 12, 78, 12],
  [18, 29, 18, 53], [18, 48, 73, 48],
  [73, 29, 73, 53],
  [33, 35, 59, 35], [35, 24, 60, 24], [36, 24, 36, 35], [59, 24, 59, 35],
  [9, 10, 14, 10], [78, 16, 107, 16],
  [18, 53, 18, 69], [18, 69, 73, 69], [73, 53, 73, 69],
  [59, 40, 63, 40], [59, 35, 59, 40],
  [107, 16, 160, 16], [120, 16, 120, 104], [160, 16, 160, 104],
  [73, 69, 160, 69], [18, 69, 18, 104], [73, 69, 73, 104],
  [18, 90, 73, 90], [18, 104, 208, 104],
  [160, 16, 240, 16], [208, 16, 208, 132], [240, 16, 240, 160],
  [120, 104, 120, 160], [18, 104, 18, 160], [73, 104, 73, 160],
  [18, 132, 240, 132], [18, 150, 73, 150], [18, 160, 240, 160],
  [120, 160, 120, 210], [60, 200, 180, 200], [18, 160, 18, 210], [18, 200, 60, 200],
  [120, 210, 120, 244], [60, 236, 180, 236],
  [240, 16, 296, 16], [296, 16, 296, 236], [180, 200, 296, 200], [240, 236, 296, 236],
]

function roadAt(x: number, y: number) {
  return roads.some(([x1, y1, x2, y2]) => x >= x1 - 1 && x <= x2 + 1 && y >= y1 - 1 && y <= y2 + 1)
}

const roadCache = new Uint8Array(WIDTH * HEIGHT)
for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
  roadCache[x + y * WIDTH] = roadAt(x, y) ? 1 : 0
}

// The dead Glassline maglev line leaves the terminus platform, drops south
// beside the western road and runs east below it until the colony station.
export function maglevRailAt(x: number, y: number): 'h' | 'v' | 'cross' | null {
  const h = (y === 26 && x >= 4 && x <= 7) || (y === 31 && x >= 7 && x <= 100)
  const v = x === 7 && y >= 26 && y <= 31
  if (h && v) return 'cross'
  if (h) return 'h'
  if (v) return 'v'
  return null
}

export function isRoad(x: number, y: number) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return roadAt(x, y)
  return roadCache[x + y * WIDTH] === 1
}

export const landmarks = [
  { x: 23, y: 15, type: 'tower' },
  { x: 9, y: 19, type: 'tower' },
  { x: 32, y: 7, type: 'tower' },
  { x: 66, y: 14, type: 'solar' },
  { x: 84, y: 20, type: 'solar' },
  { x: 20, y: 40, type: 'dome' },
  { x: 11, y: 53, type: 'dome' },
  { x: 76, y: 37, type: 'beacon' },
  { x: 82, y: 50, type: 'beacon' },
  { x: 32, y: 28, type: 'gate' },
  { x: 63, y: 28, type: 'gate' },
  { x: 51, y: 28, type: 'gate' },
  { x: 43, y: 32, type: 'gate' },
  { x: 59, y: 36, type: 'lander' },
  { x: 43, y: 23, type: 'rig' },
  { x: 53, y: 33, type: 'rig' },
  { x: 39, y: 33, type: 'tent' },
  { x: 49, y: 24, type: 'tent' },
  { ...ARK, type: 'ark' },
] as const

const TERRAIN_KINDS = ['ground', 'road', 'water'] as const

function computeTerrain(x: number, y: number) {
  if (isRoad(x, y)) return 'road'
  const z = zoneAt(x, y)
  if (z === 'coast') {
    const shore = 81 + Math.sin(y * 0.24) * 5 + Math.max(0, y - 57) * .55
    if (x > shore && !(x >= 112 && x < shore + 92) && x < 286) return 'water'
  }
  return 'ground'
}

const terrainCache = new Uint8Array(WIDTH * HEIGHT)
let firstWaterX = WIDTH
for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
  const kind = computeTerrain(x, y)
  terrainCache[x + y * WIDTH] = kind === 'road' ? 1 : kind === 'water' ? 2 : 0
  if (kind === 'water' && x < firstWaterX) firstWaterX = x
}
export const FIRST_WATER_TILE_X = firstWaterX

export function terrain(x: number, y: number) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return computeTerrain(x, y)
  return TERRAIN_KINDS[terrainCache[x + y * WIDTH]]
}

export type Block = { x: number; y: number; w: number; h: number; zone: Zone; v: number; face: 'up' | 'down' }

const CORE = { x1: 38, y1: 23, x2: 58, y2: 38 }
const blockSizes: Record<Zone, { w: number[]; h: number[] }> = {
  flats: { w: [3, 4, 5], h: [2, 2, 3] },
  ruins: { w: [3, 4, 5, 6], h: [2, 3, 3] },
  dunes: { w: [3, 4, 5], h: [2, 3] },
  canopy: { w: [3, 4, 5], h: [2, 3] },
  coast: { w: [3, 4], h: [2, 2, 3] },
  strand: { w: [3, 4], h: [2, 2, 3] },
}

function planBlocks() {
  const keep = [CAMP, PLOT, SUPPLY, START, ...WRECKS, ...Object.values(STRUCTURES), ...Object.values(CREW), ...Object.values(ARCHIVES)]
  const blocks: Block[] = []
  const taken = new Uint8Array(WIDTH * HEIGHT)
  const fits = (bx: number, by: number, w: number, h: number) => {
    if (bx < 2 || by < 3 || bx + w > WIDTH - 2 || by + h > HEIGHT - 2) return false
    const zone = zoneAt(bx, by + h - 1)
    for (let y = by - 1; y <= by + h; y++) for (let x = bx - 1; x <= bx + w; x++) {
      if (taken[x + y * WIDTH] || terrain(x, y) !== 'ground' || siteGround(x, y)) return false
      if (zoneAt(x, y) !== zone || (x >= CORE.x1 && x <= CORE.x2 && y >= CORE.y1 && y <= CORE.y2)) return false
    }
    if (landmarks.some(p => p.x >= bx - 3 && p.x <= bx + w + 2 && p.y >= by - 2 && p.y <= by + h + 2)) return false
    return !keep.some(p => p.x >= bx - 2 && p.x <= bx + w + 1 && p.y >= by - 2 && p.y <= by + h + 1)
  }
  const place = (bx: number, by: number, w: number, h: number, face: Block['face']) => {
    if (!fits(bx, by, w, h)) return false
    for (let y = by; y < by + h; y++) for (let x = bx; x < bx + w; x++) taken[x + y * WIDTH] = 1
    blocks.push({ x: bx, y: by, w, h, zone: zoneAt(bx, by + h - 1), v: noise(bx, by, 31) % 4, face })
    return true
  }
  const pick = <T>(list: T[], x: number, y: number, seed: number) => list[noise(x, y, seed) % list.length]
  for (const [x1, y1, x2, y2] of roads) {
    const horizontal = y1 === y2
    const length = horizontal ? x2 - x1 : y2 - y1
    for (const side of [-1, 1]) {
      for (let k = 1; k < length;) {
        const ax = horizontal ? x1 + k : x1
        const ay = horizontal ? y1 : y1 + k
        const z = zoneAt(ax, ay)
        const w = pick(blockSizes[z].w, ax, ay + side, 32)
        const h = pick(blockSizes[z].h, ax + side, ay, 33)
        let ok = false
        if (horizontal) ok = place(ax, side < 0 ? ay - 3 - h + 1 : ay + 3, w, h, side < 0 ? 'down' : 'up')
        else ok = place(side < 0 ? ax - 3 - w + 1 : ax + 3, ay, w, h, 'down')
        k += ok ? (horizontal ? w + 1 : h + 1) : 1
      }
    }
  }
  for (let y = 4; y < HEIGHT - 4; y += 3) for (let x = 3; x < WIDTH - 6; x += 2) {
    if (noise(x, y, 34) < 78) continue
    const z = zoneAt(x, y)
    place(x, y, pick(blockSizes[z].w, x, y, 35), pick(blockSizes[z].h, x, y, 36), 'down')
  }
  return { blocks, taken }
}

let plan: ReturnType<typeof planBlocks> | undefined
export const blocks = () => (plan ??= planBlocks()).blocks
export const blockAt = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT && (plan ??= planBlocks()).taken[x + y * WIDTH] === 1

type Decoration = 'scrub' | 'rock' | 'flowers' | 'barrel' | 'console' | 'rubble' | 'sign' | 'pipe' | 'crate' | 'solar' | 'cactus' | 'tree' | 'fern' | 'mushroom' | 'crystal' | 'reeds'
const DECORATION_KINDS: (Decoration | null)[] = [null, 'scrub', 'rock', 'flowers', 'barrel', 'console', 'rubble', 'sign', 'pipe', 'crate', 'solar', 'cactus', 'tree', 'fern', 'mushroom', 'crystal', 'reeds']
const decorationCache = new Uint8Array(WIDTH * HEIGHT).fill(255)

function computeDecoration(x: number, y: number): Decoration | null {
  const z = zoneAt(x, y)
  const n = noise(x, y, 9)
  if (terrain(x, y) !== 'ground') return null
  if (blockAt(x, y)) return null
  if (siteGround(x, y)) return null
  if (landmarks.some(p => Math.abs(p.x - x) <= 2 && Math.abs(p.y - y) <= 2)) return null
  if (z === 'flats') {
    if (x > 34 && x < 61 && y > 22 && y < 38) return null
    return n > 95 ? 'scrub' : n > 88 ? 'rock' : n > 82 ? 'flowers' : n > 78 ? 'barrel' : null
  }
  if (z === 'ruins') return n > 94 ? 'console' : n > 87 ? 'rubble' : n > 81 ? 'sign' : n > 76 ? 'pipe' : n > 72 ? 'crate' : null
  if (z === 'dunes') return n > 95 ? 'solar' : n > 86 ? 'scrub' : n > 81 ? 'cactus' : n > 77 ? 'barrel' : null
  if (z === 'canopy') return n > 83 ? 'tree' : n > 74 ? 'scrub' : n > 66 ? 'fern' : n > 60 ? 'mushroom' : null
  return n > 95 ? 'crystal' : n > 85 ? 'rock' : n > 79 ? 'reeds' : n > 76 ? 'crate' : null
}

export function decoration(x: number, y: number) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return computeDecoration(x, y)
  const index = x + y * WIDTH
  const cached = decorationCache[index]
  if (cached !== 255) return DECORATION_KINDS[cached]
  const computed = computeDecoration(x, y)
  decorationCache[index] = DECORATION_KINDS.indexOf(computed)
  return computed
}

const walkableCache = new Uint8Array(WIDTH * HEIGHT).fill(255)

function computeWalkable(x: number, y: number) {
  if (x < 1 || y < 1 || x >= WIDTH - 1 || y >= HEIGHT - 1 || terrain(x, y) === 'water') return false
  if (landmarks.some(p => p.x === x && p.y === y && p.type !== 'gate')) return false
  if (siteBlocked(x, y) || blockAt(x, y)) return false
  const prop = decoration(x, y)
  return prop !== 'tree' && prop !== 'console' && prop !== 'solar'
}

export function walkable(x: number, y: number) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return false
  const index = x + y * WIDTH
  const cached = walkableCache[index]
  if (cached !== 255) return cached === 1
  const computed = computeWalkable(x, y)
  walkableCache[index] = computed ? 1 : 0
  return computed
}
