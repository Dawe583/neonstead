import type Phaser from 'phaser'
import { CAMP, CREW, DECORATIONS, DECORATION_VARIANTS, PLOT, START, STRUCTURES, SUPPLY, WRECKS, decorationOrder, decorationVariantOrder, facilityOrder, structureOrder } from '../data/colony'
import type { DecorationId, DecorationVariantId, Structure, Tier } from '../data/colony'
import { siteGround } from '../data/expedition'
import { NIGHT_LINE } from '../data/story'
import { HEIGHT, WIDTH, blockAt, blocks, decoration, landmarks, noise, roads, terrain, zoneAt } from '../data/world'
import type { Zone } from '../data/world'
import { caravanCampVariant } from '../systems/camp'
import { TILE, caravanArrived, colonyUnlocked, sheltersSecured, structureTier, world } from '../systems/state'
import type { Plot, State } from '../systems/state'
import { blockLights, blockSprite } from './buildings'
import { disk, hash, paint, shade } from './pixels'
import type { Ink } from './pixels'

export type Light = { x: number; y: number; radius: number; color: number; intensity: number; flicker?: number; pulse?: number; daytime?: boolean }
export const RELAY_ART_KEY = 'blender-signal-relay'

function shard(r: Ink, x: number, base: number, h: number, w: number, c: number[]) {
  for (let i = 0; i < h; i++) {
    const width = i > h - w ? Math.max(1, w - (i - (h - w))) : w
    const left = x - (width >> 1)
    r(c[1], left, base - i, width, 1)
    r(c[0], left + width - 1, base - i, 1, 1)
    if (width > 2) r(c[2], left, base - i, 1, 1)
  }
  r(c[3], x - (w >> 1) + 1, base - h + 2, 1, Math.max(2, h >> 2))
}

const TREE = [
  [0x1d4640, 0x2c6853, 0x43905e, 0x79c47b, 0x8ff7d8],
  [0x213b52, 0x2a5c6e, 0x3b8789, 0x6cc5b3, 0xd7a8ff],
  [0x2a3e39, 0x3a6849, 0x589854, 0x9ed37b, 0xffd08a],
]

function tree(r: Ink, v: number) {
  const [d, m, l, h, g] = TREE[v]
  r(0x33262e, -2, -13, 5, 14)
  r(0x5c4246, -1, -13, 2, 13)
  r(0x33262e, -5, -1, 3, 2)
  r(0x33262e, 3, -1, 3, 2)
  // 2.75D grounded root ambient occlusion
  disk(r, 0x140e1e, 0, 0, 8, 2, .26)
  r(0x7a5a5a, 0, -9, 1, 3)
  disk(r, d, 0, -22, 13, 10)
  disk(r, d, -8, -17, 7, 6)
  disk(r, d, 8, -17, 7, 6)
  disk(r, d, 0, -31, 9, 7)
  disk(r, m, -2, -24, 11, 8)
  disk(r, m, 6, -19, 6, 5)
  disk(r, m, -8, -19, 5, 4)
  disk(r, m, 1, -31, 7, 5)
  disk(r, l, -4, -28, 7, 5)
  disk(r, l, 3, -24, 5, 3)
  disk(r, l, -9, -21, 3, 2)
  r(h, -7, -32, 4, 1)
  r(h, -8, -31, 2, 1)
  r(h, -2, -28, 3, 1)
  r(h, 4, -26, 2, 1)
  for (let x = -11; x < 12; x += 2) r(d, x, -13 - (x & 2 ? 1 : 0), 1, 1)
  for (const [x, y] of [[-8, -16], [7, -23], [2, -15], [-4, -34], [9, -15]]) {
    r(g, x, y, 2, 2)
    r(0xf6fff8, x, y, 1, 1)
  }
}

function scrub(r: Ink, v: number, z: Zone) {
  const c = z === 'canopy' ? [0x234a3e, 0x357055, 0x55a06d, 0x9ff2cf] : z === 'dunes'
    ? [0x5f4038, 0x8a5c43, 0xb98253, 0xf1c27e] : [0x4a3a44, 0x7b6150, 0xa88b66, 0xf0a98a]
  disk(r, c[0], 0, -4, 7, 4)
  disk(r, c[1], -1, -5, 5, 3)
  disk(r, c[2], -2, -6, 3, 2)
  r(0x140e1e, -7, 0, 14, 1, .28)
  r(c[0], -6, -1, 12, 1)
  if (v % 2) {
    r(c[3], -4, -6, 2, 2)
    r(c[3], 3, -4, 2, 2)
    r(0xfff3df, -4, -6, 1, 1)
  } else {
    r(c[2], 4, -9, 1, 5)
    r(c[2], -5, -8, 1, 4)
  }
}

const CRYSTAL = [
  [0x2c5470, 0x4b9db3, 0x8fe2e4, 0xeafffa],
  [0x463a72, 0x7a68c4, 0xb9a8f2, 0xf6efff],
  [0x2a5f5a, 0x47a98f, 0x93ecc8, 0xf0fff6],
]
function crystal(r: Ink, v: number) {
  const c = CRYSTAL[v]
  // Soft emissive bounce halo on rock base
  disk(r, c[2], 0, 0, 8, 2, .22)
  r(0x3a4552, -7, -2, 14, 3)
  r(0x55606b, -6, -3, 12, 1)
  shard(r, -3, -2, 9, 4, c)
  shard(r, 2, -2, 15, 5, c)
  shard(r, 6, -1, 7, 3, c)
}

function rock(r: Ink, v: number, z: Zone) {
  const base = z === 'coast' ? [0x3e4a58, 0x5a6876, 0x8394a0] : z === 'dunes'
    ? [0x5a3a36, 0x82574a, 0xab7a62] : z === 'canopy' ? [0x2e3c3c, 0x4a5c58, 0x6f8580] : [0x4c3a48, 0x6e5664, 0x97797e]
  disk(r, 0x140e1e, 1, 0, 8, 2, .28)
  disk(r, base[0], 0, -3, 7, 4)
  disk(r, base[1], -1, -4, 5, 3)
  r(base[2], -4, -6, 4, 1)
  r(base[2], -5, -5, 2, 1)
  if (v > 0) disk(r, base[0], 6, -1, 3, 2)
  if (v === 2 || z === 'canopy') {
    r(0x4f8c62, -4, -7, 5, 1)
    r(0x6fb377, -3, -8, 3, 1)
  }
}

function rubble(r: Ink, v: number) {
  r(0x140e1e, -9, 1, 18, 1, .3)
  r(0x3a3548, -8, -5, 15, 6)
  r(0x5d5672, -7, -6, 12, 4)
  r(0x7f77a0, -7, -6, 10, 1)
  r(0x2a2638, 2, -4, 2, 3)
  r(0x8a6f66, 4, -10, 1, 6)
  r(0x8a6f66, -2, -9, 1, 4)
  r(0x4b445e, -10, -1, 5, 2)
  if (v) {
    r(0x78e2d4, -4, -3, 3, 1)
    r(0xd9fff7, -4, -3, 1, 1)
  } else r(0x5d7f69, -6, -6, 4, 1)
}

const SCREEN = [0xd77fb8, 0x76d8e0, 0xe7b56b]
function consoleBox(r: Ink, v: number) {
  const glow = SCREEN[v]
  r(0x2b2739, -7, -19, 14, 20)
  r(0x4a4462, -6, -18, 12, 18)
  r(0x625a80, -6, -18, 12, 1)
  r(0x1b1826, -5, -16, 10, 7)
  r(glow, -4, -15, 8, 5)
  r(shade(glow, .5), -4, -15, 3, 1)
  r(shade(glow, -.35), -4, -12, 8, 1)
  r(0x2b2739, -5, -7, 10, 4)
  for (let i = 0; i < 3; i++) r(i === v ? glow : 0x8a82a8, -4 + i * 3, -6, 2, 1)
  r(0x1b1826, -3, -2, 6, 2)
  r(glow, -7, -20, 14, 1)
}

function solar(r: Ink) {
  r(0x3c2f3c, -6, -7, 2, 8)
  r(0x3c2f3c, 4, -7, 2, 8)
  r(0x2e2838, -11, -15, 22, 10)
  for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
    const x = -10 + col * 4
    const y = -14 + row * 3
    r(row === 0 ? 0x4f7ea0 : row === 1 ? 0x41698b : 0x375676, x, y, 3, 2)
    if ((row + col) % 3 === 0) r(0xa7dcea, x, y, 1, 1)
  }
  r(0x8a7a86, -11, -15, 22, 1)
  r(0xe3a86a, 7, -5, 2, 1)
}

function lamp(r: Ink, v: number) {
  const glow = v ? 0x9ff6dc : 0xffd9a0
  disk(r, 0x140e1e, 1, 0, 5, 2, .32)
  disk(r, glow, 5, 0, 7, 3, .14)
  r(0x2a2433, -1, -26, 3, 27)
  r(0x5d5163, 0, -26, 1, 26)
  r(0x2a2433, -3, -1, 7, 2)
  r(0x2a2433, -1, -27, 7, 2)
  r(0x3d3548, 3, -26, 4, 3)
  r(glow, 3, -24, 4, 1)
  r(0x3d3548, -2, -14, 2, 3)
  r(v ? 0x7fe6d0 : 0xe5ad62, -2, -13, 1, 1)
}

function flowers(r: Ink, v: number, z: Zone) {
  const petals = z === 'canopy' ? [0xd7a8ff, 0x8ff7d8, 0xf6d3ff] : [0xffb38a, 0xf0d27a, 0xe98fb0]
  for (let i = 0; i < 5; i++) {
    const x = -6 + i * 3 + (i % 2)
    const y = -2 - ((i * 7 + v) % 3)
    r(0x3f7a52, x, y, 1, 3 + (i % 2))
    r(0x5fa06a, x + 1, y + 1, 2, 1)
    r(petals[(i + v) % 3], x - 1, y - 1, 3, 1)
    r(petals[(i + v) % 3], x, y - 2, 1, 3)
    r(0xfff4e0, x, y - 1, 1, 1)
  }
}

function barrel(r: Ink, v: number) {
  const body = v === 0 ? [0x7a3f3a, 0xa8584a, 0xd27a5e] : v === 1 ? [0x2f5a62, 0x3f8088, 0x6fb3b0] : [0x5a5040, 0x80704e, 0xa89470]
  disk(r, 0x140e1e, 1, 0, 6, 2, .3)
  r(body[0], -4, -11, 9, 11)
  r(body[1], -3, -11, 6, 11)
  r(body[2], -3, -11, 2, 10)
  r(0x2a2433, -4, -8, 9, 1)
  r(0x2a2433, -4, -3, 9, 1)
  r(shade(body[1], .35), -3, -12, 7, 1)
  r(0x2a2433, 0, -12, 2, 1)
  if (v === 1) r(0x9ff6dc, -1, -6, 2, 1)
  else r(0xe5ad62, -1, -6, 3, 1)
  if (v === 2) { r(0x4b445e, 5, -5, 5, 5); r(0x6f6888, 5, -5, 5, 1) }
}

function crate(r: Ink, v: number) {
  const wood = v ? [0x4a4060, 0x625a80, 0x8a82a8] : [0x6a4a3e, 0x8f6a50, 0xb48a64]
  r(0x140e1e, -7, 0, 16, 2, .3)
  r(wood[0], -7, -10, 14, 10)
  r(wood[1], -6, -9, 12, 8)
  r(wood[2], -6, -9, 12, 1)
  r(wood[0], -6, -6, 12, 1)
  r(wood[0], -1, -9, 2, 8)
  r(wood[2], -5, -8, 1, 1, .6)
  r(wood[2], 4, -8, 1, 1, .6)
  r(v ? 0x7fe6d0 : 0xe5ad62, -5, -4, 3, 1)
  if (v !== 1) {
    r(wood[0], -4, -15, 9, 5)
    r(wood[1], -3, -15, 7, 4)
    r(wood[2], -3, -15, 7, 1)
  }
}

function sign(r: Ink, v: number) {
  const neon = [0xff8fc7, 0x7fe6d0, 0xffd38a][v]
  disk(r, 0x140e1e, 1, 0, 6, 2, .28)
  disk(r, neon, 0, 0, 8, 2, .12)
  r(0x2a2433, -1, -8, 2, 8)
  r(0x1d1a2a, -8, -20, 16, 12)
  r(0x433b52, -7, -19, 14, 10)
  r(neon, -6, -18, 12, 1)
  r(neon, -6, -11, 12, 1)
  r(neon, -6, -18, 1, 8)
  r(neon, 5, -18, 1, 8)
  for (let i = 0; i < 3; i++) r(shade(neon, .3), -4 + i * 3, -15 + (i % 2), 2, 2)
  if (v === 2) r(0x1d1a2a, 2, -18, 3, 1)
}

function pipe(r: Ink, v: number) {
  const metal = [0x4a4860, 0x6a6888, 0x9a98b8]
  r(metal[0], -9, -6, 18, 5)
  r(metal[1], -9, -6, 18, 3)
  r(metal[2], -9, -6, 18, 1)
  for (const x of [-8, 0, 7]) { r(0x2a2433, x, -7, 2, 7); r(metal[2], x, -7, 1, 1) }
  if (v === 1) { r(metal[0], 4, -14, 4, 8); r(metal[1], 5, -14, 2, 8); r(0x9ff6dc, 5, -11, 2, 1) }
  if (v === 2) { r(0x7fe6d0, -5, -4, 1, 1); r(0x3a5a46, -10, -1, 6, 1) }
  r(0x241c28, -9, -1, 18, 1, .5)
}

function cactus(r: Ink, v: number) {
  const c = [0x2f5a3e, 0x4a8a5a, 0x7ab87a, 0xffb0d0]
  const h = 10 + v * 3
  r(c[0], -2, -h, 5, h)
  r(c[1], -1, -h, 3, h)
  r(c[2], -1, -h, 1, h - 1)
  r(c[0], -6, -h + 4, 3, 5)
  r(c[1], -5, -h + 4, 2, 4)
  r(c[0], -4, -h + 7, 2, 2)
  if (v) {
    r(c[0], 4, -h + 6, 3, 4)
    r(c[1], 4, -h + 6, 2, 3)
    r(c[0], 3, -h + 8, 1, 2)
  }
  r(c[3], 0, -h - 1, 2, 1)
  r(0xfff4e0, 0, -h - 1, 1, 1)
}

function fern(r: Ink, v: number) {
  const c = v === 1 ? [0x234a4a, 0x2f7068, 0x5fb3a0] : [0x234a3e, 0x357055, 0x6fb377]
  for (let i = -3; i <= 3; i++) {
    const len = 7 - Math.abs(i)
    for (let k = 0; k < len; k++) r(k < 2 ? c[0] : k < len - 1 ? c[1] : c[2], i * 2 + Math.sign(i) * (k >> 1), -1 - k, 1, 1)
  }
  r(c[0], -6, -1, 12, 1)
  if (v === 2) { r(0x8ff7d8, -3, -6, 1, 1); r(0x8ff7d8, 4, -4, 1, 1) }
}

const SHROOM = [0x8ff7d8, 0xd7a8ff, 0x7fc2ff]
function mushroom(r: Ink, v: number) {
  const glow = SHROOM[v]
  for (const [x, h, w] of [[-4, 5, 5], [2, 8, 7], [6, 3, 3]]) {
    r(0xcfd8d0, x, -h, 1, h)
    r(shade(glow, -.45), x - (w >> 1), -h - 2, w, 2)
    r(glow, x - (w >> 1) + 1, -h - 3, w - 2, 1)
    r(shade(glow, .5), x - (w >> 1) + 1, -h - 2, 1, 1)
  }
}

function reeds(r: Ink, v: number) {
  const c = [0x3e6a5e, 0x5f8b78, 0x9ac09a, 0xd9c49a]
  for (let i = 0; i < 7; i++) {
    const x = -6 + i * 2
    const h = 6 + ((i * 5 + v * 3) % 6)
    r(c[i % 3], x, -h, 1, h)
    if (i % 3 === 1) { r(c[3], x, -h - 2, 1, 3); r(0x8a6f56, x, -h - 1, 1, 1) }
  }
  if (v === 2) { r(0xe86f5a, 3, -3, 3, 2); r(0xffffff, 4, -3, 1, 1) }
}

function propSprite(scene: Phaser.Scene, kind: string, variant: number, z: Zone) {
  const key = `prop-${kind}-${variant}-${z}`
  const big = kind === 'tree'
  return paint(scene, key, big ? 40 : 28, big ? 52 : 32, big ? 20 : 14, big ? 48 : 28, r => {
    if (kind === 'tree') tree(r, variant)
    else if (kind === 'scrub') scrub(r, variant, z)
    else if (kind === 'crystal') crystal(r, variant)
    else if (kind === 'rock') rock(r, variant, z)
    else if (kind === 'rubble') rubble(r, variant)
    else if (kind === 'console') consoleBox(r, variant)
    else if (kind === 'solar') solar(r)
    else if (kind === 'lamp') lamp(r, variant)
    else if (kind === 'flowers') flowers(r, variant, z)
    else if (kind === 'barrel') barrel(r, variant)
    else if (kind === 'crate') crate(r, variant)
    else if (kind === 'sign') sign(r, variant)
    else if (kind === 'pipe') pipe(r, variant)
    else if (kind === 'cactus') cactus(r, variant)
    else if (kind === 'fern') fern(r, variant)
    else if (kind === 'mushroom') mushroom(r, variant)
    else if (kind === 'reeds') reeds(r, variant)
  }, { shadow: big ? [1, 0, 12, 3] : kind === 'lamp' ? [1, 0, 5, 2] : [0, 0, 8, 2] })
}

function tower(r: Ink, v: number) {
  r(0x29253a, -17, -54, 34, 56)
  r(0x433e5a, -16, -53, 24, 54)
  r(0x353049, 8, -53, 8, 54)
  r(0x5f5880, -16, -53, 24, 2)
  r(0x2f2a42, -18, -56, 36, 3)
  for (let row = 0; row < 6; row++) for (let col = 0; col < 3; col++) {
    const lit = hash(row, col, v) > .45
    const x = -13 + col * 7
    const y = -48 + row * 8
    r(0x1d1a2a, x, y, 5, 5)
    if (lit) {
      r(row % 2 ? 0xd77fb8 : 0x76d8e0, x + 1, y + 1, 3, 3)
      r(0xfff0fa, x + 1, y + 1, 1, 1)
    }
  }
  for (let y = -50; y < 0; y += 6) r(0x4a4462, 10, y, 4, 2)
  r(0x8a6f66, -12, -10, 1, 8)
  r(0x8a6f66, 3, -26, 1, 6)
  r(0x2a2638, -4, -6, 8, 8)
  r(0x76d8e0, -3, -5, 6, 1)
  r(0x6f6a88, -1, -72, 2, 17)
  r(0x6f6a88, -5, -64, 10, 1)
  r(0x6f6a88, -3, -68, 6, 1)
  r(0xff8fc7, -1, -74, 2, 2)
  r(0x5d7f69, -17, -2, 9, 2)
  r(0x7aa07e, -15, -3, 4, 1)
}

function dome(r: Ink) {
  r(0x26373a, -28, -6, 56, 8)
  r(0x3a5250, -27, -7, 54, 2)
  for (let y = -30; y <= -6; y++) {
    const half = Math.round(26 * Math.sqrt(Math.max(0, 1 - ((y + 6) / 25) ** 2)))
    r(0x2b4a48, -half, y, half * 2, 1)
    r(0x3d6a62, -half + 1, y, half * 2 - 2, 1, .9)
  }
  for (let x = -22; x <= 22; x += 7) r(0x6aa58a, x, -26 + Math.abs(x) / 2.5, 1, 20 - Math.abs(x) / 2.5)
  for (let y = -24; y < -6; y += 6) r(0x6aa58a, -24 + (y + 24) / 4, y, 48 - (y + 24) / 2, 1)
  disk(r, 0x4f9a6a, -10, -12, 6, 4)
  disk(r, 0x6fc07a, 8, -14, 7, 5)
  disk(r, 0x8ff7d8, 8, -16, 2, 1)
  r(0xc9f5de, -18, -24, 6, 1)
  r(0xc9f5de, -20, -22, 3, 1)
  r(0xe9fff4, -14, -27, 4, 1)
  r(0x1d2a2c, -5, -12, 10, 12)
  r(0x8ff7d8, -4, -12, 8, 1)
  r(0x2f4a46, -4, -10, 3, 10)
  r(0x5d7f69, -28, -2, 10, 2)
  r(0x4f8c62, 18, -2, 9, 2)
}

function pylon(r: Ink, gate: boolean) {
  r(0x2b2a3b, -7, -26, 14, 28)
  r(0x4a4860, -6, -27, 12, 4)
  r(0x625e7a, -6, -27, 12, 1)
  r(0x5a5c70, -5, -22, 10, 20)
  r(0x1b2230, -3, -21, 6, 12)
  r(0x7fe6d0, -2, -20, 4, 10)
  r(0xdffff6, -1, -19, 1, 7)
  r(0x2b2a3b, -9, -2, 18, 3)
  r(0xe5ad62, -4, -5, 8, 1)
  if (!gate) {
    r(0x6f6a88, 0, -36, 1, 9)
    r(0x9ff6dc, -1, -37, 3, 2)
  }
}

function lander(r: Ink) {
  r(0x2c2533, -30, -2, 10, 3)
  r(0x2c2533, 20, -2, 10, 3)
  r(0x4a3f4c, -26, -10, 2, 9)
  r(0x4a3f4c, 24, -10, 2, 9)
  r(0x372e3f, -27, -22, 54, 16)
  r(0x6e5862, -25, -24, 50, 14)
  r(0x8d6870, -22, -28, 44, 8)
  r(0xc89984, -16, -30, 32, 4)
  r(0xe6c0a0, -12, -30, 18, 1)
  r(0x2a3140, -10, -26, 20, 6)
  r(0x6fb8c4, -9, -25, 18, 2)
  r(0xc7f0f0, -8, -25, 5, 1)
  for (let x = -22; x < 22; x += 6) r(0xd9a35f, x, -12, 3, 1)
  r(0x2a2230, -20, -18, 6, 5)
  r(0x2a2230, 14, -18, 6, 5)
  r(0xf2bb81, -19, -16, 4, 1)
  r(0xf2bb81, 15, -16, 4, 1)
  r(0x1d1826, -4, -10, 8, 9)
  r(0xffb070, -3, -9, 6, 1)
  r(0x241c28, -34, 0, 10, 2, .5)
  r(0x241c28, 26, 1, 12, 2, .5)
}

function tent(r: Ink, v: number) {
  const cloth = v ? [0x3f5a6e, 0x5a7f90, 0x84aab5] : [0x6a3f4a, 0x9a6168, 0xc58a82]
  for (let row = 0; row < 12; row++) {
    const w = 4 + row * 2
    r(cloth[0], -w / 2 - 1, -16 + row, w + 2, 1)
    r(cloth[1], -w / 2, -16 + row, w - 2, 1)
    if (row < 5) r(cloth[2], -w / 2, -16 + row, 2, 1)
  }
  r(0x1d1826, -3, -9, 7, 9)
  r(0xffc98a, -2, -6, 5, 1, .9)
  r(0x4a3a44, -14, -1, 28, 2)
  r(0x6d5e6a, -1, -20, 1, 5)
  r(0xe5ad62, -15, -4, 3, 2)
  r(0x3a2f3b, 9, -5, 6, 5)
  r(0x7a6a76, 9, -5, 6, 1)
}

function rig(r: Ink) {
  r(0x2e2a3b, -13, -14, 26, 16)
  r(0x5c5468, -12, -15, 24, 3)
  r(0x857a8c, -12, -15, 24, 1)
  r(0x433d52, -11, -11, 22, 11)
  r(0x1b1826, -9, -9, 8, 6)
  r(0xe5ad62, -8, -8, 6, 2)
  r(0xffe0a8, -8, -8, 2, 1)
  r(0x2a3a44, 1, -9, 8, 7)
  r(0x8fe2c6, 2, -8, 6, 1)
  r(0x8fe2c6, 2, -6, 3, 1)
  r(0x6f6a88, 9, -24, 1, 10)
  r(0xffd38a, 8, -25, 3, 2)
  r(0x3a2f3b, -15, -4, 3, 5)
  r(0x8a6f66, -16, -1, 5, 1)
}

function landmarkSprite(scene: Phaser.Scene, type: string, v: number) {
  const key = `landmark-${type}-${v}`
  if (type === 'tower') return paint(scene, key, 44, 84, 22, 80, r => tower(r, v), { shadow: [2, 0, 20, 4] })
  if (type === 'dome') return paint(scene, key, 64, 40, 32, 36, dome, { shadow: [0, 0, 30, 4] })
  if (type === 'lander') return paint(scene, key, 76, 40, 38, 36, lander, { shadow: [0, -2, 30, 5] })
  if (type === 'tent') return paint(scene, key, 36, 28, 18, 24, r => tent(r, v), { shadow: [0, 0, 15, 3] })
  if (type === 'rig') return paint(scene, key, 36, 32, 18, 28, rig, { shadow: [0, 1, 14, 3] })
  return paint(scene, key, 24, 44, 12, 40, r => pylon(r, type === 'gate'), { shadow: [0, 1, 9, 2] })
}

function pad(r: Ink, id: Structure) {
  r(0x3a2f3a, -20, -9, 40, 16)
  r(0x5d505a, -19, -10, 38, 15)
  r(0x7f6f74, -19, -10, 38, 1)
  for (let x = -18; x < 18; x += 4) r(0x4a3f4a, x, -6, 2, 10)
  for (const [x, y] of [[-19, -10], [15, -10], [-19, 2], [15, 2]]) {
    r(0xe5ad62, x, y, 4, 1)
    r(0x2a2230, x + 1, y, 1, 1)
    r(0x2a2230, x + 3, y, 1, 1)
  }
  r(0xe5ad62, -17, 1, 2, 2)
  r(0xe5ad62, 15, 1, 2, 2)
  const holo = 0x7fe6d0
  if (id === 'habitat') {
    r(holo, -13, -22, 26, 1, .55); r(holo, -13, -22, 1, 18, .55); r(holo, 12, -22, 1, 18, .55); r(holo, -9, -28, 18, 1, .45)
  } else if (id === 'condenser') {
    r(holo, -9, -30, 18, 1, .55); r(holo, -9, -30, 1, 24, .55); r(holo, 8, -30, 1, 24, .55); r(holo, -12, -8, 24, 1, .45)
  } else if (id === 'relay') {
    r(holo, 0, -48, 1, 40, .5); r(holo, -10, -44, 20, 1, .5); r(holo, -6, -48, 12, 1, .45)
  } else {
    r(holo, -11, -24, 22, 1, .55); r(holo, -11, -24, 1, 20, .55); r(holo, 10, -24, 1, 20, .55)
  }
  r(0x8a7a86, -21, -18, 1, 10)
  r(0xff8f6a, -22, -19, 3, 2)
}

function habitat(r: Ink) {
  r(0x2e2533, -20, -30, 40, 34)
  r(0x5d4a56, -19, -18, 38, 20)
  r(0x76606a, -19, -18, 38, 1)
  r(0x4a3a46, -19, -6, 38, 2)
  for (let i = 0; i < 11; i++) {
    const w = 22 + i * 2
    r(i < 3 ? 0xd19a7f : i < 7 ? 0xb07868 : 0x8f5d58, -w / 2, -31 + i, w, 1)
  }
  r(0xf0c4a2, -10, -31, 14, 1)
  r(0x2e2533, -21, -20, 42, 2)
  r(0x1d1a2a, -15, -14, 10, 8)
  r(0xffc074, -14, -13, 8, 6)
  r(0xffe6bd, -14, -13, 3, 2)
  r(0x2e2533, -10, -13, 1, 6)
  r(0x1d1a2a, 3, -15, 9, 15)
  r(0x4a3a46, 4, -14, 7, 14)
  r(0x7fe6d0, 4, -15, 7, 1)
  r(0xffd38a, 9, -8, 1, 1)
  r(0x5a6a80, 13, -16, 5, 4)
  r(0x8fb5c8, 13, -16, 5, 1)
  r(0x6f6a88, 14, -40, 1, 10)
  r(0x6f6a88, 11, -38, 7, 1)
  r(0xff8fc7, 13, -41, 3, 2)
  r(0x3a5a46, -18, -2, 12, 3)
  r(0x6fb377, -17, -4, 3, 2)
  r(0x9ff2cf, -13, -5, 2, 2)
  r(0xd38fe0, -10, -4, 2, 2)
}

function condenser(r: Ink) {
  r(0x2e2a3b, -16, -12, 32, 14)
  r(0x504a60, -15, -13, 30, 13)
  r(0x6c6680, -15, -13, 30, 1)
  r(0x2b2a3b, -11, -40, 22, 30)
  r(0x4b6774, -10, -39, 20, 28)
  r(0x92c6c8, -10, -39, 20, 2)
  r(0x2a3946, -8, -35, 16, 22)
  r(0x46a7b5, -7, -27, 14, 13)
  r(0x6fd0d4, -7, -27, 14, 2)
  r(0xd8fff8, -5, -26, 2, 1)
  r(0x9ff6ec, -6, -22, 1, 6, .7)
  r(0xd8f3ff, -6, -34, 1, 6, .6)
  for (let y = -38; y < -12; y += 5) r(0x2b2a3b, 8, y, 3, 1)
  r(0x6f6a88, -14, -9, 8, 2)
  r(0x6f6a88, 9, -9, 7, 2)
  r(0x7fe6d0, 4, -6, 6, 2)
  r(0x2a3946, -18, -3, 6, 3)
  r(0x46a7b5, -17, -3, 4, 1)
  r(0x8a7a86, -12, -43, 24, 3)
  r(0xbac8d0, -10, -44, 20, 1)
}

function relay(r: Ink) {
  r(0x2e2a3b, -15, -12, 30, 14)
  r(0x5a4e66, -14, -13, 28, 12)
  r(0x7a6c8a, -14, -13, 28, 1)
  r(0x1d1a2a, -11, -10, 6, 4)
  r(0x7fe6d0, -10, -9, 4, 2)
  r(0x1d1a2a, 5, -10, 6, 4)
  r(0xff8fc7, 6, -9, 4, 2)
  for (let y = -50; y < -12; y++) {
    const w = Math.round(3 + (y + 50) / 9)
    r(0x3d4458, -w, y, 1, 1)
    r(0x3d4458, w, y, 1, 1)
    if (y % 6 === 0) r(0x6a7890, -w, y, w * 2 + 1, 1)
  }
  r(0x8e9fb2, 0, -52, 1, 40)
  for (let x = -14; x <= 14; x++) {
    const y = -54 + Math.round((x * x) / 24)
    r(0x8a8ca8, x, y, 1, 2)
    r(0xc8d2e4, x, y, 1, 1)
  }
  r(0x5a5e7a, -12, -51, 24, 2, .9)
  r(0xbba6d9, -2, -58, 5, 3)
  r(0xffd6f0, -1, -59, 3, 2)
  r(0xff8fc7, 0, -62, 1, 3)
}

function wreck(r: Ink, v: number, looted: boolean) {
  const hull = v % 2 ? [0x3d3a52, 0x5f5a7e, 0x8a82a8] : [0x4a3a44, 0x7a6070, 0xa88690]
  r(0x2b2433, -14, -4, 28, 6)
  r(hull[0], -12, -9, 18, 9)
  r(hull[1], -11, -11, 14, 8)
  r(hull[2], -10, -11, 11, 1)
  r(hull[0], 5, -6, 9, 6)
  r(hull[1], 6, -7, 6, 4)
  r(0x1d1826, -7, -8, 7, 4)
  r(0x8a6f66, 9, -13, 1, 6)
  r(0x8a6f66, -13, -6, 3, 1)
  r(0x241c28, -16, 1, 6, 2, .6)
  if (!looted) {
    r(0xe59c5f, -6, -7, 5, 2)
    r(0x7fe6d0, 7, -5, 3, 2)
    r(0xdffff6, 7, -5, 1, 1)
    r(0xffd9a0, -6, -7, 2, 1)
  } else {
    r(0x2a2230, -7, -8, 7, 4)
    r(0x5a4e58, 6, -6, 6, 3)
  }
}

function supplyCrate(r: Ink, empty: boolean) {
  r(0x2e2533, -8, -11, 16, 12)
  r(0x7a5e58, -7, -10, 14, 10)
  r(0xa07e6a, -7, -10, 14, 1)
  r(0x4a3a40, -7, -6, 14, 1)
  r(0x4a3a40, -1, -10, 2, 10)
  if (empty) {
    r(0x2a2230, -6, -13, 12, 3)
    r(0x5a4a4e, -7, -14, 14, 1)
  } else {
    r(0xc7af88, -7, -12, 14, 2)
    r(0x9ff2cf, -1, -7, 2, 2)
  }
}

function camp(r: Ink) {
  // A low rescue tarp, open towards the fire. Leave the flame and lamp on their light anchors.
  r(0x332635, -20, -3, 21, 5)
  r(0x795057, -19, -2, 19, 2)
  for (let row = 0; row < 15; row++) {
    const span = 1 + Math.floor(row * .65)
    const left = -10 - span
    r(0x73434b, left, -18 + row, 2 * span + 1, 1)
    r(0xd66a48, left, -18 + row, span, 1)
    r(0xffaf68, left, -18 + row, 2, 1)
    r(0xa34b42, -10 + span - 1, -18 + row, 2, 1)
    if (row > 4) {
      const door = Math.floor((row - 3) / 2)
      r(0x302336, -10 - door, -18 + row, 2 * door + 1, 1)
      r(0xf38952, -10 + door + 1, -18 + row, 1, 1)
    }
  }
  r(0xf8dba4, -11, -19, 3, 2)
  r(0x694454, -11, -20, 1, 1)
  r(0xffdfac, -15, -12, 3, 1)
  r(0xffdfac, -17, -9, 3, 1)
  r(0x405263, -18, -5, 16, 5)
  r(0x528883, -17, -5, 14, 3)
  r(0x9dd8ac, -13, -5, 10, 1)
  r(0xf2d6ae, -17, -6, 4, 3)
  r(0x316363, -6, -5, 1, 4)
  r(0xffe6b6, -17, -6, 3, 1)
  disk(r, 0x2a2230, 6, -1, 7, 3)
  for (let a = 0; a < 8; a++) {
    const x = Math.round(6 + Math.cos(a / 8 * Math.PI * 2) * 6)
    const y = Math.round(-1 + Math.sin(a / 8 * Math.PI * 2) * 2.5)
    r(0x6a6070, x - 1, y - 1, 2, 2)
  }
  r(0x5c3a32, 2, -3, 9, 2)
  r(0x7a4e3a, 3, -4, 7, 2)
  r(0xff8a4a, 4, -3, 5, 1)
  r(0xffd06a, 5, -4, 3, 1)
  r(0x483344, 16, -18, 3, 19)
  r(0x94746e, 16, -16, 1, 15)
  r(0x56434f, 14, -2, 7, 3)
  r(0x271e30, 14, -14, 7, 8)
  r(0xad7360, 15, -15, 5, 2)
  r(0xed9354, 15, -12, 5, 5)
  r(0xffd376, 16, -12, 3, 4)
  r(0xfff4cc, 16, -11, 2, 3)
  r(0xffd498, 16, -18, 3, 1)
}

function plotSprite(r: Ink, plot: Plot) {
  r(0x3a2f3b, -15, -10, 30, 19)
  r(0x8d7872, -14, -10, 28, 2)
  r(0x5e5a66, -14, -8, 28, 1)
  r(plot === 'watered' || plot === 'ripe' ? 0x3a4a4c : 0x5c4648, -13, -7, 26, 14)
  for (let i = -10; i < 11; i += 6) {
    if (plot !== 'bare') {
      r(plot === 'watered' || plot === 'ripe' ? 0x283638 : 0x40323a, i, -6, 4, 12)
      r(plot === 'watered' || plot === 'ripe' ? 0x55787a : 0x7a6060, i, -6, 4, 1)
    }
    if (plot === 'planted' || plot === 'watered') {
      r(0x5fa06a, i + 1, -2, 2, 3)
      r(0x9ed38c, i, -3, 2, 1)
      r(0x9ed38c, i + 2, -4, 2, 1)
    }
    if (plot === 'ripe') {
      r(0x4f8a62, i + 1, -9, 2, 12)
      disk(r, 0x6fc07a, i + 2, -8, 3, 2)
      r(0xc6eda3, i, -10, 2, 2)
      r(0xe8fff0, i + 3, -7, 2, 2)
      r(0x9ff6dc, i + 1, -12, 2, 2)
    }
  }
  r(0x6f6a88, 14, -16, 1, 8)
  r(plot === 'watered' ? 0x7fe6d0 : 0xe5ad62, 13, -17, 3, 2)
}

function facility(r: Ink, id: Structure, tier: Tier, base = true) {
  if (!base) {
    // annexes only
  } else if (id === 'habitat') {
    r(0x3f3441, -14, -22, 28, 24)
    r(0x6d5960, -13, -21, 26, 10)
    r(0xa67669, -11, -24, 22, 8)
    r(0xc89981, -9, -23, 18, 2)
    r(0x53505e, -12, -13, 25, 13)
    r(0x2f3646, -9, -10, 8, 7)
    r(0xe9ae76, -8, -9, 6, 4)
    r(0x4b3a45, 3, -11, 7, 12)
    r(0x86d5bc, 4, -11, 5, 1)
    r(0xbaa08a, -12, -14, 25, 1)
  } else if (id === 'condenser') {
    r(0x474250, -14, -13, 28, 15)
    r(0x605768, -15, -15, 30, 4)
    r(0x546c76, -10, -23, 20, 18)
    r(0x86a2a2, -8, -25, 16, 2)
    r(0x9bd3c5, -7, -22, 14, 12)
    r(0x66aead, -7, -17, 14, 8)
    r(0xccf3cf, -5, -20, 2, 7)
    r(0x524b55, -10, -11, 20, 2)
    r(0x7fc7bc, 4, -5, 5, 2)
  } else if (id === 'relay') {
    r(0x4d4354, -13, -10, 26, 12)
    r(0x77667b, -11, -12, 22, 5)
    r(0x475367, -2, -33, 4, 25)
    r(0x8e9fb2, -1, -35, 2, 22)
    r(0x85839c, -11, -34, 22, 4)
    r(0xa5b4c3, -9, -36, 18, 2)
    r(0xbba6d9, -6, -38, 12, 2)
    r(0xeec8e7, -2, -42, 4, 4)
    r(0xa6e4cd, -8, -6, 4, 2)
    r(0xe3a0c3, 4, -6, 4, 2)
  } else if (id === 'refinery') {
    r(0x443548, -15, -14, 30, 16)
    r(0x9d6f65, -15, -16, 30, 5)
    r(0xe8ae7e, -13, -16, 26, 1)
    r(0x65536b, -13, -29, 7, 15)
    r(0xb18482, -14, -30, 9, 4)
    r(0x7c5863, -13, -10, 8, 10)
    r(0x35293b, -3, -11, 15, 10)
    r(0xdb825f, -1, -9, 11, 6)
    r(0xffce86, 0, -8, 8, 3)
    r(0x614254, 3, -11, 2, 10)
  } else if (id === 'observatory') {
    r(0x504358, -13, -9, 26, 11)
    r(0x887887, -12, -11, 24, 4)
    r(0x637d91, -4, -22, 8, 14)
    r(0x55708b, -15, -30, 26, 7)
    r(0x8da9ba, -14, -28, 22, 7)
    r(0x6587a2, -10, -22, 13, 4)
    r(0xd0e7db, -13, -29, 22, 2)
    r(0xe5bdab, -3, -5, 6, 2)
  } else if (id === 'maglev') {
    r(0x3c3548, -17, -8, 34, 10)
    r(0x57496a, -17, -10, 34, 3)
    r(0x8a83a8, -16, -9, 32, 1)
    r(0x2a2438, -17, -3, 34, 2)
    r(0x76d8e0, -16, -2, 32, 1)
    r(0x2a2438, -17, 0, 34, 1)
    for (const x of [-13, -5, 3]) r(0xff8fc7, x, -6, 2, 1)
    r(0x4a4462, 5, -24, 11, 16)
    r(0x5f5880, 4, -26, 13, 4)
    r(0x353049, 6, -21, 9, 12)
    r(0xff8fc7, 7, -19, 3, 3)
    r(0x76d8e0, 11, -19, 3, 3)
    r(0xd77fb8, 7, -14, 7, 1)
    r(0x241f33, 8, -11, 5, 9)
    r(0xb9a6ff, 4, -28, 3, 2)
  } else if (id === 'lodge') {
    r(0x4a3c30, -15, -16, 30, 18)
    r(0x6a5540, -14, -18, 28, 18)
    r(0x8a7256, -14, -17, 28, 2)
    for (const x of [-11, -4, 3]) r(0x554433, x, -14, 2, 14)
    r(0x382c22, -15, -20, 30, 4)
    r(0x5c4a38, -14, -21, 28, 2)
    r(0x2a3038, -9, -13, 7, 6)
    r(0xffd88a, -8, -12, 5, 4)
    r(0xfff2c8, -7, -11, 3, 1)
    r(0x2a3038, 3, -13, 7, 6)
    r(0xffd88a, 4, -12, 5, 4)
    r(0x241f33, -2, -8, 5, 10)
    r(0xc9a06a, -1, -7, 3, 2)
    r(0x6a5a44, 8, -26, 3, 8)
    r(0xd8b8f2, 7, -27, 5, 2)
  } else {
    r(0x4d4053, -16, -12, 32, 15)
    r(0x546d67, -15, -18, 30, 16)
    r(0x75a48a, -12, -22, 24, 10)
    r(0xbccdb0, -10, -23, 20, 2)
    r(0x8fbaa0, -14, -16, 28, 10)
    for (const x of [-10, -3, 4]) {
      r(0x4c7861, x, -10, 5, 5)
      r(0xb2d789, x + 1, -13, 3, 4)
    }
    r(0x4c716d, -13, -16, 26, 2)
    r(0xb4c6a1, -1, -21, 2, 20)
  }
  if (tier === 1) return
  if (id === 'habitat') {
    r(0x503a46, -23, -15, 12, 17)
    r(0xb38a71, -24, -18, 14, 5)
    r(0xf1ba85, -20, -11, 5, 5)
    r(0x5d4d5f, 11, -21, 10, 22)
    r(0xb48976, 11, -22, 11, 5)
    r(0xf1ba85, 14, -15, 5, 5)
    if (tier === 3) {
      r(0x534455, -14, -36, 28, 15)
      r(0xbd856f, -15, -38, 30, 5)
      r(0xe1ad86, -12, -39, 24, 2)
      r(0xf3bb7f, -10, -31, 20, 5)
      r(0x826966, -1, -33, 2, 10)
    }
  } else if (id === 'condenser') {
    const tank = (x: number, y: number, w: number, h: number) => {
      r(0x455968, x, y, w, h)
      r(0x70a7a7, x + 1, y + 2, w - 2, h - 5)
      r(0xb8dfc1, x + 2, y + 3, 2, h - 8)
      r(0xaaa8a1, x - 1, y, w + 2, 2)
    }
    tank(10, -21, 11, 22)
    if (tier === 3) {
      tank(-21, -21, 11, 22)
      tank(-7, -37, 14, 23)
      r(0xb2a5a2, -20, -5, 40, 2)
      r(0x94d8ca, -4, -31, 8, 8)
    }
  } else if (id === 'relay') {
    for (const x of [-17, 13]) {
      r(0x605772, x, -21, 4, 21)
      r(0xc5a2ce, x - 2, -24, 8, 4)
      r(0xf1c7de, x, -26, 4, 2)
    }
    if (tier === 3) {
      r(0x817389, -16, -40, 32, 3)
      r(0xc8accc, -13, -43, 26, 4)
      r(0xead8ec, -10, -45, 20, 2)
      r(0xa7aec4, -2, -51, 4, 10)
    }
  } else if (id === 'refinery') {
    r(0x664f5e, 12, -35, 7, 34)
    r(0xa97977, 11, -37, 9, 4)
    r(0xea986d, 13, -21, 5, 5)
    r(0xb07c6c, -17, -6, 11, 3)
    if (tier === 3) {
      r(0x6f565c, -21, -24, 11, 23)
      r(0xcf8d69, -22, -25, 13, 4)
      r(0xe6a66e, -19, -19, 7, 5)
      r(0xa47e7a, -18, -11, 36, 2)
    }
  } else if (id === 'observatory') {
    r(0x655b76, 11, -26, 5, 27)
    r(0x839ab7, 8, -32, 14, 7)
    r(0xb6d3dd, 9, -33, 12, 2)
    if (tier === 3) {
      r(0x7b8499, -18, -37, 4, 34)
      r(0xa8b6cf, -20, -38, 39, 3)
      r(0x746e8c, -6, -44, 12, 10)
      r(0xc6daf0, -4, -45, 8, 4)
    }
  } else if (id === 'maglev') {
    for (const x of [-15, -2]) {
      r(0x605772, x, -27, 2, 19)
      r(0x8a83a8, x, -27, 2, 1)
    }
    r(0x4a4462, -17, -30, 24, 4)
    r(0x5f5880, -16, -31, 22, 2)
    r(0x76d8e0, -15, -27, 20, 1)
    r(0x2a2438, -10, -24, 8, 5)
    r(0xffe4b2, -9, -23, 6, 3)
    if (tier === 3) {
      r(0x4a4462, 5, -33, 11, 3)
      r(0x5f5880, 4, -34, 13, 2)
      r(0xff8fc7, 6, -32, 9, 1)
      r(0x6f6a88, 15, -38, 1, 12)
      r(0xb9a6ff, 14, -39, 3, 2)
      for (const x of [-13, -8, -3, 2]) r(0x76d8e0, x, -30, 2, 1)
    }
  } else if (id === 'lodge') {
    r(0x4a3c30, -18, -24, 6, 26)
    r(0x6a5540, -17, -26, 5, 24)
    r(0x8a7256, -17, -25, 5, 1)
    r(0x382c22, -20, -28, 10, 3)
    r(0xffd88a, -16, -20, 3, 3)
    r(0x6a5a44, 8, -30, 2, 5)
    if (tier === 3) {
      r(0x382c22, 2, -30, 12, 3)
      r(0x6a5a44, 3, -33, 3, 4)
      r(0xd8b8f2, 8, -32, 6, 2)
      r(0xfff2c8, 9, -31, 4, 1)
      for (const x of [-10, -2, 6]) r(0xc9a06a, x, -22, 2, 1)
    }
  } else {
    r(0x55766e, 13, -16, 9, 16)
    r(0x87ac8e, 12, -18, 11, 5)
    r(0xb9d58a, 15, -11, 5, 5)
    if (tier === 3) {
      r(0x587e76, -10, -32, 20, 15)
      r(0x92b49a, -8, -35, 16, 14)
      r(0xccd6ad, -7, -36, 14, 2)
      r(0xb7de8b, -6, -31, 12, 5)
      r(0x658f79, -1, -34, 2, 14)
    }
  }
}

const MAIN: Partial<Record<Structure, (r: Ink) => void>> = { habitat, condenser, relay }

function facilityDoor(r: Ink, x: number, accent: number) {
  r(0x292132, x - 6, -12, 13, 14)
  r(0x564556, x - 4, -9, 9, 11)
  r(0x382b40, x - 1, -9, 3, 11)
  r(accent, x - 4, -11, 9, 2)
  r(0xffe4b2, x + 2, -4, 2, 1)
}

export function buildingSprite(scene: Phaser.Scene, id: Structure, tier: Tier) {
  const main = MAIN[id]
  return paint(scene, `building-${id}-${tier}`, 64, 84, 32, 74, (r, ctx) => {
    if (main) {
      if (tier > 1) facility(r, id, tier, false)
      const source = id === 'relay' && scene.textures.exists(RELAY_ART_KEY)
        ? scene.textures.get(RELAY_ART_KEY).getSourceImage() : undefined
      // The baked object has the same origin as the original and uses the
      // same outline, tier marks and shadows. Keep the procedural fallback.
      if (source instanceof HTMLImageElement && source.naturalWidth === 64 && source.naturalHeight === 84) {
        ctx.drawImage(source, 0, 0)
      } else main(r)
    } else facility(r, id, tier)
    if (id === 'refinery') facilityDoor(r, 8, 0xfaae68)
    if (id === 'greenhouse') facilityDoor(r, 0, 0xb7e296)
    for (let i = 0; i < tier; i++) {
      r(0x1d1826, i * 5 - tier * 2.5 - 1 | 0, 3, 4, 4)
      r(0xf8d296, i * 5 - tier * 2.5 | 0, 4, 2, 2)
    }
  }, { shadow: [0, 1, 22, 4] })
}

export function lampSpots() {
  const spots: Array<{ x: number; y: number; v: number }> = []
  const avoid = [CAMP, PLOT, SUPPLY, ...WRECKS, ...Object.values(STRUCTURES), ...Object.values(CREW), ...landmarks]
  for (const [x1, y1, x2, y2] of roads) {
    const horizontal = y1 === y2
    const length = horizontal ? x2 - x1 : y2 - y1
    for (let k = 2; k < length; k += 7) {
      const x = horizontal ? x1 + k : x1 + 2
      const y = horizontal ? y1 + 2 : y1 + k
      if (terrain(x, y) !== 'ground' || decoration(x, y) || siteGround(x, y) || blockAt(x, y)) continue
      if (avoid.some(p => Math.abs(p.x - x) <= 1 && Math.abs(p.y - y) <= 1)) continue
      if (spots.some(p => Math.abs(p.x - x) + Math.abs(p.y - y) < 4)) continue
      spots.push({ x, y, v: zoneAt(x, y) === 'flats' || zoneAt(x, y) === 'dunes' ? 0 : 1 })
    }
  }
  return spots
}


const CLUTTER: Record<Zone, string[]> = {
  flats: ['crate', 'barrel', 'flowers', 'pipe', 'barrel'],
  ruins: ['crate', 'sign', 'pipe', 'barrel', 'rubble'],
  dunes: ['barrel', 'crate', 'cactus', 'pipe', 'cactus'],
  canopy: ['fern', 'mushroom', 'flowers', 'crate', 'fern'],
  coast: ['reeds', 'crate', 'barrel', 'reeds', 'pipe'],
  strand: ['reeds', 'rock', 'crystal', 'crate', 'reeds'],
}

export function clutterSpots() {
  const spots: Array<{ x: number; y: number; kind: string }> = []
  const keep = [CAMP, PLOT, SUPPLY, START, ...WRECKS, ...Object.values(STRUCTURES), ...Object.values(CREW)]
  const lamps = lampSpots()
  const cheb = (a: { x: number; y: number }, x: number, y: number) => Math.max(Math.abs(a.x - x), Math.abs(a.y - y))
  for (let y = 1; y < HEIGHT - 1; y++) for (let x = 1; x < WIDTH - 1; x++) {
    if (terrain(x, y) !== 'ground' || decoration(x, y) || siteGround(x, y) || blockAt(x, y)) continue
    if (keep.some(p => Math.abs(p.x - x) + Math.abs(p.y - y) <= 1)) continue
    if (lamps.some(p => p.x === x && p.y === y)) continue
    if (x === NIGHT_LINE.horn.x && y === NIGHT_LINE.horn.y) continue
    let chance = .05
    let builtUp = false
    for (const l of landmarks) {
      const size = l.type === 'dome' || l.type === 'lander' || l.type === 'solar' ? 3 : 2
      const d = cheb(l, x, y)
      if (d <= size) { chance = -1; break }
      if (d <= size + 2) { chance = Math.max(chance, .42); builtUp = true }
    }
    if (chance < 0) continue
    for (const p of Object.values(STRUCTURES)) {
      const d = cheb(p, x, y)
      if (d <= 1) chance = -1
      else if (d <= 3) { chance = Math.max(chance, .5); builtUp = true }
    }
    if (chance < 0) continue
    if (!builtUp && [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => blockAt(x + dx, y + dy))) {
      chance = Math.max(chance, .34)
      builtUp = true
    }
    if (x > 34 && x < 61 && y > 22 && y < 38) chance = Math.max(chance, .14)
    if (hash(x, y, 101) > chance) continue
    const z = zoneAt(x, y)
    const pool = builtUp && z !== 'canopy' ? ['crate', 'barrel', 'pipe', 'crate', CLUTTER[z][2]] : CLUTTER[z]
    spots.push({ x, y, kind: pool[Math.floor(hash(x, y, 102) * pool.length)] })
  }
  return spots
}

// The west reel and speaking horn share a cable, not a walkable bridge.
// Bake each end once so the shore uses the normal scenery culler and depth.
function lineSprite(scene: Phaser.Scene, end: keyof typeof NIGHT_LINE) {
  const reel = end === 'reel'
  const span = (reel ? NIGHT_LINE.horn.x - NIGHT_LINE.reel.x : NIGHT_LINE.horn.y - NIGHT_LINE.reel.y) * TILE
  const w = reel ? span + 16 : 28, h = reel ? 32 : span + 8
  const key = paint(scene, 'night-line-' + end, w, h, 14, h - 6, r => {
    const iron = 0x3c3547, copper = 0xec9361, rim = 0xffd49b
    if (reel) r(0xb4755a, 0, 0, span, 1)
    else r(0xb4755a, 0, -span, 1, span)
    for (let i = 13; i < span; i += 15) {
      r(rim, reel ? i : -1, reel ? -1 : -i, 3, 3)
    }
    r(iron, -10, -2, 20, 5)
    r(0x80707b, -10, -2, 20, 1)
    r(0xb69b87, -7, -13, 3, 12)
    if (reel) {
      r(0xb69b87, -8, -23, 1, 21)
      r(0x9ff6dc, -7, -23, 9, 5)
      disk(r, iron, 0, -8, 8)
      disk(r, copper, 0, -8, 6)
      disk(r, iron, 0, -8, 4)
      disk(r, rim, 0, -8, 2)
      r(rim, -4, -13, 6, 1)
      r(iron, 1, -8, 10, 2)
      r(copper, 9, -9, 3, 4)
    } else {
      r(iron, -8, -14, 8, 10)
      for (let i = 0; i < 10; i++) r(copper, i - 3, -13 - (i >> 1), 1, 5 + (i >> 1) * 2)
      disk(r, rim, 7, -11, 4, 8)
      disk(r, iron, 8, -11, 3, 6)
      r(0x9ff6dc, -6, -8, 5, 2)
    }
  })
  return { key, ox: 14 / w, oy: (h - 6) / h }
}

export function drawScenery(scene: Phaser.Scene, lights: Light[]) {
  const placed: Phaser.GameObjects.Image[] = []
  const add = (x: number, y: number, key: string) => {
    const image = scene.add.image(x, y, key)
    placed.push(image)
    return image
  }
  for (const { x, y, kind } of clutterSpots()) {
    const z = zoneAt(x, y)
    const v = Math.floor(hash(x, y, 103) * 3)
    const px = x * TILE + 8 + Math.floor(hash(x, y, 104) * 7) - 3
    const py = y * TILE + 10 + Math.floor(hash(x, y, 105) * 5)
    add(px, py, propSprite(scene, kind, v, z)).setOrigin(.5, 28 / 32).setDepth(py)
    if (kind === 'mushroom') lights.push({ x: px, y: py - 6, radius: 18, color: SHROOM[v], intensity: .6, pulse: hash(x, y, 106) * 6 })
    if (kind === 'sign') lights.push({ x: px, y: py - 14, radius: 22, color: [0xff8fc7, 0x7fe6d0, 0xffd38a][v], intensity: .7, flicker: .6 })
  }
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const kind = decoration(x, y)
    if (!kind) continue
    const z = zoneAt(x, y)
    const variants = kind === 'solar' ? 1 : 3
    const v = noise(x, y, 3) % variants
    const px = x * TILE + 8 + (kind === 'tree' ? noise(x, y, 4) % 5 - 2 : 0)
    const py = y * TILE + 12
    add(px, py, propSprite(scene, kind, v, z)).setOrigin(kind === 'tree' ? 20 / 40 : .5, kind === 'tree' ? 48 / 52 : 28 / 32).setDepth(py)
    const glow = kind === 'console' ? SCREEN[v] : kind === 'crystal' ? CRYSTAL[v][2] : kind === 'tree' ? TREE[v][4]
      : kind === 'mushroom' ? SHROOM[v] : kind === 'sign' ? [0xff8fc7, 0x7fe6d0, 0xffd38a][v] : undefined
    if (glow && (kind !== 'tree' || hash(x, y, 5) > .55)) {
      lights.push({ x: px, y: py - (kind === 'tree' ? 20 : 10), radius: kind === 'tree' ? 30 : 22, color: glow, intensity: kind === 'tree' ? .45 : .7, pulse: hash(x, y, 6) * 6 })
    }
  }
  for (const spot of lampSpots()) {
    const p = world(spot)
    const py = p.y + 4
    add(p.x, py, propSprite(scene, 'lamp', spot.v, 'flats')).setOrigin(.5, 28 / 32).setDepth(py)
    lights.push({ x: p.x + 5, y: py - 24, radius: 54, color: spot.v ? 0x9ff6dc : 0xffc98a, intensity: 1, flicker: hash(spot.x, spot.y, 7) > .9 ? 1 : 0 })
  }
  for (const b of blocks()) {
    const px = (b.x + b.w / 2) * TILE
    const py = (b.y + b.h) * TILE
    const sprite = blockSprite(scene, b)
    add(px, py, sprite.key).setOrigin(sprite.originX, sprite.originY).setDepth(py - 2)
    lights.push(...blockLights(b, px, py, sprite.height))
  }
  for (const end of ['reel', 'horn'] as const) {
    const p = world(NIGHT_LINE[end])
    const sprite = lineSprite(scene, end)
    add(p.x, p.y, sprite.key).setOrigin(sprite.ox, sprite.oy).setDepth(p.y - 2)
  }
  for (const [i, point] of landmarks.entries()) {
    if (point.type === 'ark') continue
    const p = world(point)
    const py = p.y + 6
    if (point.type === 'solar') {
      for (const [dx, dy] of [[-13, -10], [11, -10], [-9, 3], [15, 3]]) {
        add(p.x + dx, py + dy, propSprite(scene, 'solar', 0, 'dunes')).setOrigin(.5, 28 / 32).setDepth(py + dy)
      }
      continue
    }
    const v = i % 2
    add(p.x, py, landmarkSprite(scene, point.type, v)).setOrigin(.5, 1).setDepth(py)
    if (point.type === 'tower') {
      lights.push({ x: p.x - 4, y: py - 40, radius: 64, color: 0xd77fb8, intensity: .8, pulse: i })
      lights.push({ x: p.x, y: py - 78, radius: 22, color: 0xff8fc7, intensity: 1, pulse: i * 2 })
    } else if (point.type === 'dome') lights.push({ x: p.x, y: py - 14, radius: 70, color: 0x8ff7d8, intensity: .8 })
    else if (point.type === 'lander') lights.push({ x: p.x, y: py - 12, radius: 52, color: 0xffb070, intensity: .9, flicker: .5 })
    else if (point.type === 'tent') lights.push({ x: p.x, y: py - 6, radius: 30, color: 0xffc98a, intensity: .8 })
    else if (point.type === 'rig') lights.push({ x: p.x - 4, y: py - 10, radius: 34, color: 0xffc074, intensity: .8 })
    else lights.push({ x: p.x, y: py - 22, radius: 50, color: 0x9ff6dc, intensity: 1, pulse: i })
  }
  return placed
}

function caravanCampArt(r: Ink, variant: 'day' | 'night' | 'weather') {
  // Covered wagon, its cold-box and a low campfire triangulated around two small tents.
  disk(r, 0x2a1c24, -22, -5, 5, 5)
  disk(r, 0x2a1c24, -7, -5, 5, 5)
  disk(r, 0x6e4939, -22, -5, 3, 3)
  disk(r, 0x6e4939, -7, -5, 3, 3)
  r(0x4b3030, -29, -20, 29, 13)
  r(0x805544, -27, -18, 25, 8)
  r(0x2a1c24, -29, -9, 29, 2)
  for (let i = 0; i < 9; i++) {
    const width = 25 - Math.abs(i - 4) * 3
    r(i < 4 ? 0xd8b786 : 0xb99069, -14 - width / 2, -31 + i, width, 1)
  }
  r(0x4b3030, -16, -22, 2, 4)
  r(0x4b3030, -2, -22, 2, 4)
  r(0x3a2830, 7, -16, 12, 9)
  r(0x6c4a3d, 8, -15, 10, 6)
  r(0x95e8df, 10, -14, 3, 2)
  r(0x35232b, 13, -12, 5, 2)
  for (const [tx, tone] of [[19, 0x8d6851], [30, 0x6f5148]] as const) {
    for (let row = 0; row < 12; row++) {
      const width = 4 + row
      r(row < 5 ? tone : 0x503a3a, tx - width / 2, -18 + row, width, 1)
    }
    r(0x2a1c24, tx - 8, -7, 16, 2)
  }
  disk(r, 0xff9f6d, 2, -3, 3, 2)
  disk(r, 0xffdf9a, 2, -4, 1, 1)
  r(0x3b2a2c, -1, -1, 7, 1)
  r(0x3b2a2c, 0, -2, 5, 1)
  r(0x59413d, 24, -5, 8, 5)
  r(0x7d5a47, 25, -6, 6, 2)

  r(0x2a1c24, 12, -25, 1, 15)
  r(0x2a1c24, 34, -23, 1, 13)
  r(0x4a3940, 12, -25, 23, 1)
  if (variant === 'day') {
    for (const [x, color] of [[15, 0x95e8df], [21, 0xd8b786], [28, 0xb990c9]] as const) {
      r(0x2a1c24, x - 1, -24, 6, 1)
      r(color, x, -23, 4, 6)
      r(shade(color, -.28), x + 3, -23, 1, 6)
    }
    r(0xcde992, 25, -8, 2, 1)
    r(0x95e8df, 28, -8, 2, 1)
  } else if (variant === 'night') {
    disk(r, 0xffc074, 13, -24, 5, 5, .18)
    disk(r, 0xffc074, 34, -22, 5, 5, .16)
    r(0x2a1c24, 12, -26, 3, 5)
    r(0xffdf9a, 13, -25, 1, 2)
    r(0x2a1c24, 33, -24, 3, 5)
    r(0xffdf9a, 34, -23, 1, 2)
    disk(r, 0xff9f6d, 2, -3, 6, 4, .2)
    r(0xffdf9a, 1, -7, 2, 3)
    r(0xff9f6d, 3, -6, 2, 2)
  } else {
    for (let row = 0; row < 6; row++) r(row < 2 ? 0x536171 : 0x303844, 21 - row, -11 + row, 12 + row * 2, 1)
    r(0x95e8df, 22, -11, 9, 1, .55)
    for (let i = 0; i < 8; i++) r(0x8ce9ff, -29 + i * 8, -30 + (i % 4) * 6, 1, 3, .42)
    r(0x4a3940, 15, -24, 4, 2)
    r(0x4a3940, 27, -24, 4, 2)
  }
}

function constructionFrame(r: Ink) {
  const wood = 0x8f6847
  const light = 0xc69462
  const dark = 0x4c372f
  for (const x of [-27, 25]) {
    r(dark, x - 1, -61, 5, 65)
    r(wood, x, -62, 3, 65)
    r(light, x, -62, 1, 65)
  }
  for (const y of [-54, -34, -14]) {
    r(dark, -29, y + 1, 58, 4)
    r(wood, -28, y, 56, 2)
    r(light, -28, y, 56, 1)
  }
  for (let i = 0; i < 30; i++) {
    r(wood, -25 + i, -50 + i, 2, 2)
    r(wood, 25 - i, -50 + i, 2, 2)
  }
  r(0xc7a15f, -22, -67, 44, 10)
  r(0xe0bd76, -20, -66, 40, 2)
  for (let x = -20; x < 22; x += 7) r(0x947049, x, -62, 2, 5)
  for (const x of [-27, 25]) {
    r(0x2a1c24, x - 1, -66, 5, 4)
    r(0xffc074, x, -65, 3, 2)
  }
}


function shelterShutterArt(r: Ink) {
  const metal = 0x69717f
  const brace = 0x9b8265
  const seal = 0x79e6dc
  r(0x2a2433, -24, -39, 48, 4, .82)
  r(brace, -23, -38, 46, 2, .92)
  for (const x of [-20, -8, 6, 18]) {
    r(0x2a2433, x - 1, -37, 4, 31, .78)
    r(metal, x, -36, 2, 30, .9)
    r(brace, x - 1, -19, 4, 2, .9)
  }
  r(0x2a2433, -9, -16, 18, 13, .84)
  r(metal, -8, -15, 16, 11, .9)
  for (let y = -14; y <= -7; y += 3) r(0x4b5267, -8, y, 16, 1, .9)
  r(seal, -6, -5, 12, 1, .65)
  r(0xffd071, -10, -18, 2, 2, .75)
  r(0xffd071, 8, -18, 2, 2, .75)
}

function decorationArt(r: Ink, id: DecorationId, placed: boolean, variant: DecorationVariantId = 'ember') {
  const palette = DECORATION_VARIANTS[variant]
  const alpha = placed ? 1 : .5
  const wood = placed ? 0x8f6a50 : 0x625a80
  const trim = placed ? 0xe5ad62 : 0x7fe6d0
  r(0x2a2433, -15, -1, 30, 2, alpha)
  if (!placed) {
    r(trim, -13, -2, 4, 1, .58)
    r(trim, -2, -2, 4, 1, .58)
    r(trim, 9, -2, 4, 1, .58)
  }
  if (id === 'waylights') {
    for (const x of [-14, 14]) {
      r(0x2a2433, x - 1, -23, 4, 24, alpha)
      r(wood, x, -23, 2, 23, alpha)
      r(trim, x - 2, -24, 6, 1, alpha)
    }
    for (let x = -12; x <= 12; x++) {
      const sag = -20 + Math.round((12 - Math.abs(x)) / 4)
      r(0x2a2433, x, sag, 1, 1, alpha)
    }
    for (const x of [-8, 0, 8]) {
      const sag = -20 + Math.round((12 - Math.abs(x)) / 4)
      r(0x2a2433, x, sag + 1, 1, 2, alpha)
      r(0x2a2433, x - 2, sag + 2, 5, 1, alpha)
      r(placed ? palette.lantern : 0x625a80, x - 2, sag + 3, 5, 4, alpha)
      r(placed ? shade(palette.lantern, -.25) : 0x4a4462, x - 1, sag + 6, 3, 1, alpha)
      if (placed) {
        r(palette.highlight, x - 1, sag + 4, 3, 2)
        r(palette.glow, x - 4, sag + 4, 9, 2, .16)
      }
    }
  } else if (id === 'memorialPlanter') {
    r(0x2a2433, -12, -9, 24, 9, alpha)
    r(wood, -11, -8, 22, 7, alpha)
    r(shade(wood, .22), -11, -8, 22, 1, alpha)
    r(shade(wood, -.24), -11, -3, 22, 1, alpha)
    r(0x392632, -9, -7, 18, 4, alpha)
    const petals = placed ? [palette.accent, palette.secondary, palette.signal, palette.violet] : [0x625a80, 0x625a80, 0x625a80, 0x625a80]
    for (let i = 0; i < 6; i++) {
      const x = -8 + i * 3
      const h = 4 + (i % 2)
      r(0x4f8c62, x, -8 - h, 1, h, alpha)
      r(0x6fb377, x + 1, -6 - h, 2, 1, alpha)
      const color = petals[i % petals.length]
      r(color, x - 1, -9 - h, 3, 1, alpha)
      r(color, x, -10 - h, 1, 3, alpha)
      if (placed) r(palette.highlight, x, -9 - h, 1, 1)
    }
  } else if (id === 'memoryBench') {
    for (const x of [-11, 8]) {
      r(0x2a2433, x, -11, 4, 11, alpha)
      r(wood, x + 1, -10, 2, 10, alpha)
    }
    r(0x2a2433, -13, -13, 26, 4, alpha)
    r(wood, -12, -12, 24, 2, alpha)
    r(shade(wood, .2), -12, -12, 24, 1, alpha)
    r(0x2a2433, -13, -20, 4, 10, alpha)
    r(wood, -12, -19, 2, 9, alpha)
    for (let row = 0; row < 3; row++) {
      r(row === 1 ? shade(wood, .18) : wood, -10, -19 + row * 4, 20, 2, alpha)
    }
    if (placed) {
      r(palette.accent, -5, -15, 8, 2)
      r(palette.violet, -4, -16, 5, 1)
      r(palette.leaf, 6, -14, 2, 2)
    }
  } else if (id === 'arkMemoryArch') {
    for (const x of [-13, 9]) {
      r(0x2a2433, x, -24, 5, 25, alpha)
      r(wood, x + 1, -23, 3, 24, alpha)
      r(trim, x, -25, 5, 1, alpha)
    }
    for (let step = 0; step < 7; step++) {
      const x = -11 + step * 3
      const y = -26 + Math.abs(3 - step)
      r(0x2a2433, x - 1, y - 1, 5, 2, alpha)
      r(placed ? palette.signal : 0x625a80, x, y, 3, 1, alpha)
    }
    r(0x2a2433, -5, -19, 11, 5, alpha)
    r(placed ? palette.violet : 0x4a4462, -4, -18, 9, 3, alpha)
    if (placed) {
      r(palette.highlight, -2, -17, 2, 1)
      r(palette.highlight, 2, -17, 2, 1)
      r(palette.glow, -8, -15, 17, 2, .14)
      r(palette.secondary, -12, -10, 2, 2)
      r(palette.secondary, 10, -10, 2, 2)
    }
  } else if (id === 'seedTapestry') {
    for (const x of [-13, 11]) {
      r(0x2a2433, x, -22, 4, 23, alpha)
      r(wood, x + 1, -21, 2, 22, alpha)
    }
    r(0x2a2433, -14, -24, 30, 3, alpha)
    r(trim, -13, -23, 28, 1, alpha)
    const cloth = placed ? palette.accent : 0x625a80
    r(0x2a2433, -10, -21, 22, 15, alpha)
    r(cloth, -9, -20, 20, 13, alpha)
    r(shade(cloth, -.28), -9, -8, 20, 1, alpha)
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        const x = -6 + col * 4
        const y = -17 + row * 4
        r(placed ? (row === 1 ? palette.leaf : palette.secondary) : 0x4a4462, x, y, 2, 1, alpha)
        if (row !== 1) r(placed ? palette.highlight : 0x4a4462, x, y - 1, 1, 1, alpha)
      }
    }
    if (placed) r(palette.leaf, 7, -19, 2, 10, .45)
  } else if (id === 'tideGlassLantern') {
    r(0x2a2433, -2, -25, 5, 26, alpha)
    r(wood, -1, -25, 3, 25, alpha)
    r(0x2a2433, -8, -27, 17, 3, alpha)
    r(trim, -7, -26, 15, 1, alpha)
    r(0x2a2433, -6, -24, 1, 4, alpha)
    r(0x2a2433, 6, -24, 1, 4, alpha)
    const glass = placed ? palette.signal : 0x625a80
    r(0x2a2433, -5, -21, 11, 10, alpha)
    r(glass, -4, -20, 9, 8, alpha)
    r(shade(glass, -.3), 3, -20, 2, 8, alpha)
    if (placed) {
      r(palette.highlight, -2, -18, 3, 4)
      r(palette.glow, -7, -17, 15, 3, .16)
      r(palette.accent, -4, -11, 9, 1, .6)
      r(palette.secondary, -2, -9, 5, 1, .5)
    }
  } else if (id === 'beaconWindchime') {
    r(0x2a2433, -1, -28, 4, 29, alpha)
    r(wood, 0, -28, 2, 28, alpha)
    r(0x2a2433, -10, -29, 22, 3, alpha)
    r(trim, -9, -28, 20, 1, alpha)
    const chimes = placed ? [palette.signal, palette.secondary, palette.violet] : [0x625a80, 0x625a80, 0x625a80]
    for (const [index, x] of [-7, 0, 7].entries()) {
      r(0x2a2433, x, -27, 1, 5 + index, alpha)
      r(chimes[index], x - 1, -22 + index, 3, 8 - index, alpha)
      r(shade(chimes[index], -.25), x + 1, -22 + index, 1, 8 - index, alpha)
      if (placed) r(palette.highlight, x, -20 + index, 1, 2)
    }
    if (placed) {
      r(palette.signal, -5, -12, 3, 1, .5)
      r(palette.violet, 4, -13, 3, 1, .45)
    }
  } else {
    r(0x2a2433, -1, -27, 4, 28, alpha)
    r(wood, 0, -27, 2, 27, alpha)
    r(trim, -2, -28, 6, 1, alpha)
    const cloth = placed ? palette.signal : 0x625a80
    const shadeCloth = placed ? shade(palette.signal, -.35) : 0x4a4462
    for (let row = 0; row < 9; row++) {
      const width = 15 - row
      r(row < 6 ? cloth : shadeCloth, 3, -26 + row, width, 1, alpha)
    }
    r(palette.secondary, 4, -24, 4, 1, alpha)
    r(palette.secondary, 4, -21, 6, 1, alpha)
    r(palette.secondary, 4, -18, 4, 1, alpha)
    if (placed) {
      r(palette.highlight, 3, -26, 1, 9, .35)
      r(palette.signal, 7, -16, 3, 1, .45)
    }
  }
}

export class ObjectLayer {

  private supply: Phaser.GameObjects.Image
  private caravanCamp: Phaser.GameObjects.Image
  private campVariant?: ReturnType<typeof caravanCampVariant>
  private wrecks: Phaser.GameObjects.Image[]
  private pads: Record<Structure, Phaser.GameObjects.Image>
  private buildings: Record<Structure, Phaser.GameObjects.Image>
  private scaffolding: Record<Structure, Phaser.GameObjects.Image>
  private shutters: Record<Structure, Phaser.GameObjects.Image>
  private plot: Phaser.GameObjects.Image
  private decorations: Record<DecorationId, Phaser.GameObjects.Image>

  constructor(private scene: Phaser.Scene) {
    const at = (p: { x: number; y: number }, dy = 4) => {
      const w = world(p)
      return [w.x, w.y + dy] as const
    }
    paint(scene, 'supply-full', 20, 20, 10, 16, r => supplyCrate(r, false), { shadow: [0, 0, 8, 2] })
    paint(scene, 'supply-empty', 20, 20, 10, 16, r => supplyCrate(r, true), { shadow: [0, 0, 8, 2] })
    this.supply = this.image(...at(SUPPLY), 'supply-full', 16 / 20)
    this.wrecks = WRECKS.map((p, i) => {
      for (const looted of [false, true]) paint(scene, `wreck-${i % 2}-${looted}`, 36, 20, 18, 16, r => wreck(r, i, looted), { shadow: [0, 0, 14, 3] })
      return this.image(...at(p), `wreck-${i % 2}-false`, 16 / 20)
    })
    const pads = {} as Record<Structure, Phaser.GameObjects.Image>
    const buildings = {} as Record<Structure, Phaser.GameObjects.Image>
    const scaffolding = {} as Record<Structure, Phaser.GameObjects.Image>
    const shutters = {} as Record<Structure, Phaser.GameObjects.Image>
    const scaffoldKey = paint(scene, 'construction-frame', 64, 84, 32, 74, constructionFrame, { outline: false })
    const shutterKey = paint(scene, 'shelter-shutters', 64, 84, 32, 74, shelterShutterArt, { outline: false })
    for (const id of facilityOrder) {
      const key = paint(scene, `pad-${id}`, 48, 70, 24, 60, r => pad(r, id), { outline: false })
      const [x, y] = at(STRUCTURES[id])
      pads[id] = scene.add.image(x, y, key).setOrigin(.5, 60 / 70).setDepth(y - 12)
      for (const tier of [1, 2, 3] as Tier[]) buildingSprite(scene, id, tier)
      buildings[id] = scene.add.image(x, y, `building-${id}-1`).setOrigin(.5, 74 / 84).setDepth(y)
      scaffolding[id] = scene.add.image(x, y, scaffoldKey).setOrigin(.5, 74 / 84).setDepth(y + 1).setVisible(false)
      shutters[id] = scene.add.image(x, y, shutterKey).setOrigin(.5, 74 / 84).setDepth(y + 2).setVisible(false)
    }
    this.pads = pads
    this.buildings = buildings
    this.scaffolding = scaffolding
    this.shutters = shutters
    const campKey = paint(scene, 'camp', 44, 28, 22, 22, camp, { shadow: [0, 0, 18, 3] })
    this.image(...at(CAMP), campKey, 22 / 28)
    for (const variant of ['day', 'night', 'weather'] as const) {
      paint(scene, `caravan-camp-${variant}`, 78, 42, 39, 36, r => caravanCampArt(r, variant), { shadow: [0, 0, 31, 4] })
    }
    this.caravanCamp = this.image(...at({ x: 37, y: 33 }), 'caravan-camp-day', 36 / 42).setVisible(false)
    const decorations = {} as Record<DecorationId, Phaser.GameObjects.Image>
    for (const id of decorationOrder) {
      paint(scene, `decoration-${id}-false`, 44, 34, 22, 28, r => decorationArt(r, id, false), { shadow: [0, 0, 13, 2] })
      for (const variant of decorationVariantOrder) {
        paint(scene, `decoration-${id}-true-${variant}`, 44, 34, 22, 28, r => decorationArt(r, id, true, variant), { shadow: [0, 0, 13, 2] })
      }
      decorations[id] = this.image(...at(DECORATIONS[id]), `decoration-${id}-false`, 28 / 34).setVisible(false)
    }
    this.decorations = decorations
    for (const state of ['bare', 'tilled', 'planted', 'watered', 'ripe'] as Plot[]) {
      paint(scene, `plot-${state}`, 36, 32, 18, 22, r => plotSprite(r, state), { shadow: [0, 2, 15, 3] })
    }
    this.plot = this.image(...at(PLOT), 'plot-bare', 22 / 32)
  }

  private image(x: number, y: number, key: string, originY: number) {
    return this.scene.add.image(x, y, key).setOrigin(.5, originY).setDepth(y)
  }

  syncCampAmbience(s: State) {
    const variant = caravanCampVariant(s)
    if (variant === this.campVariant) return
    this.campVariant = variant
    this.caravanCamp.setTexture(`caravan-camp-${variant}`)
  }

  sync(s: State) {
    this.supply.setTexture(s.supply ? 'supply-empty' : 'supply-full')
    this.wrecks.forEach((image, i) => image.setTexture(`wreck-${i % 2}-${s.wrecks.includes(i)}`))
    const shown = colonyUnlocked(s) ? facilityOrder : structureOrder
    for (const id of facilityOrder) {
      const tier = shown.includes(id) ? structureTier(s, id) : 0
      if (tier) this.buildings[id].setTexture(`building-${id}-${tier}`)
      this.buildings[id].setVisible(tier > 0)
      this.scaffolding[id].setVisible(tier > 0 && s.construction[id] !== undefined)
      this.shutters[id].setVisible(tier > 0 && sheltersSecured(s))
      this.pads[id].setVisible(shown.includes(id) && !tier)
    }
    this.plot.setTexture(`plot-${s.plot}`)
    const decorated = caravanArrived(s)
    for (const id of decorationOrder) {
      const placed = s.decorations.includes(id)
      this.decorations[id].setTexture(placed ? `decoration-${id}-true-${s.decorationVariants[id] ?? 'ember'}` : `decoration-${id}-false`)
      this.decorations[id].setVisible(decorated)
    }
    this.syncCampAmbience(s)
    this.caravanCamp.setVisible(caravanArrived(s))
  }
}
