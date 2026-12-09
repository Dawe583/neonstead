import { siteBlocked, siteGround } from './expedition'

export const WIDTH = 112
export const HEIGHT = 80

export const ZONES = {
  flats: { name: 'Ember Flats', color: '#e4a27e', text: 'The warmth of the last campfire. Home starts here.' },
  ruins: { name: 'Glassline Ruins', color: '#ac9adf', text: 'The maglev went quiet, but its vending stalls never did.' },
  dunes: { name: 'Copper Expanse', color: '#edbd7f', text: 'An old solar field hums at the edge of the dunes.' },
  canopy: { name: 'Verdant Vault', color: '#7acb98', text: 'Escaped bioluminescent trees have outgrown their dome.' },
  coast: { name: 'Ion Coast', color: '#7fc2e6', text: 'Sunken survey beacons blink through the salt haze.' },
} as const
export type Zone = keyof typeof ZONES

export function zoneAt(x: number, y: number): Zone {
  if (x >= 30 && x <= 65 && y >= 19 && y <= 42) return 'flats'
  if (y < 32) return x < 48 ? 'ruins' : 'dunes'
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
]

export function isRoad(x: number, y: number) {
  return roads.some(([x1, y1, x2, y2]) => x >= x1 - 1 && x <= x2 + 1 && y >= y1 - 1 && y <= y2 + 1)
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
] as const

export function terrain(x: number, y: number) {
  if (isRoad(x, y)) return 'road'
  const z = zoneAt(x, y)
  if (z === 'coast' && x > 81 + Math.sin(y * 0.24) * 5 + Math.max(0, y - 57) * .55) return 'water'
  return 'ground'
}

export function decoration(x: number, y: number) {
  const z = zoneAt(x, y)
  const n = noise(x, y, 9)
  if (terrain(x, y) !== 'ground') return null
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

export function walkable(x: number, y: number) {
  if (x < 1 || y < 1 || x >= WIDTH - 1 || y >= HEIGHT - 1 || terrain(x, y) === 'water') return false
  if (landmarks.some(p => p.x === x && p.y === y && p.type !== 'gate')) return false
  if (siteBlocked(x, y)) return false
  const prop = decoration(x, y)
  return prop !== 'tree' && prop !== 'console' && prop !== 'solar'
}
