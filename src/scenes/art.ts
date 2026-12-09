import type Phaser from 'phaser'
import { CAMP, PLOT, STRUCTURES, SUPPLY, WRECKS, facilityOrder, structureOrder } from '../data/colony'
import type { Structure, Tier } from '../data/colony'
import { decoration, landmarks, noise, terrain, zoneAt } from '../data/world'
import type { Zone } from '../data/world'
import { TILE, colonyUnlocked, structureTier, world } from '../systems/state'
import type { State } from '../systems/state'

type Ink = (color: number, x: number, y: number, w: number, h: number, alpha?: number) => void
function ink(g: Phaser.GameObjects.Graphics, ox: number, oy: number): Ink {
  return (color, x, y, w, h, alpha = 1) => g.fillStyle(color, alpha).fillRect(ox + x, oy + y, w, h)
}

const colors: Record<Zone, number[]> = {
  flats: [0x624d53, 0x674e54, 0x6a5359, 0x72595d, 0x4c444d, 0x98746d, 0x53454f, 0xbb8f79],
  ruins: [0x464454, 0x4d475a, 0x514c60, 0x555168, 0x3b394a, 0x7b7088, 0x464458, 0xaf94c2],
  dunes: [0x795753, 0x805d52, 0x836052, 0x8c6557, 0x654b4b, 0xb28566, 0x654e52, 0xd2a374],
  canopy: [0x304d49, 0x35534c, 0x39584e, 0x3f5e53, 0x2c423e, 0x629570, 0x3c4e48, 0x90b779],
  coast: [0x495864, 0x4c5b65, 0x50616b, 0x546470, 0x3d5059, 0x759096, 0x475460, 0x90b8b7],
}

export function tile(g: Phaser.GameObjects.Graphics, x: number, y: number, ox: number, oy: number) {
  const t = terrain(x, y)
  const z = zoneAt(x, y)
  const pal = colors[z]
  const r = ink(g, (x - ox) * TILE, (y - oy) * TILE)
  const n = noise(x, y)
  const dx = noise(x, y, 1) % 12
  const dy = noise(x, y, 2) % 12
  if (t === 'water') {
    r(n > 50 ? 0x335463 : 0x345663, 0, 0, 16, 16)
    r(0x416b77, dx, dy, 4, 1)
    if (n > 82) r(0x76a0a2, dx, dy + 1, 3, 1)
    if (terrain(x - 1, y) !== 'water') {
      r(0x718385, 0, 0, 3, 16)
      r(0x9cb4af, 3, dy, 1, 5)
    }
  } else if (t === 'road') {
    r(pal[6], 0, 0, 16, 16)
    r(pal[4], 0, 15, 16, 1, .6)
    r(pal[4], 15, 0, 1, 15, .6)
    r(pal[5], dx, dy, 2 + n % 3, 1, .52)
    if (terrain(x, y - 1) !== 'road') r(pal[7], 1, 1, n > 50 ? 8 : 5, 1, .75)
    if (terrain(x - 1, y) !== 'road') r(pal[7], 1, 3, 1, n > 50 ? 7 : 4, .7)
  } else {
    r(pal[n % 4], 0, 0, 16, 16)
    r(pal[4], dx, dy, 1 + n % 4, 1, .8)
    r(pal[5], dx + 1, dy + 2, 1 + n % 3, 1, .66)
    if (n > 40) r(pal[5], (dx + 7) % 14, (dy + 8) % 14, 1, 1, .7)
    if (n > 56) {
      if (z === 'dunes') r(pal[5], 0, 12 + n % 3, 8, 1, .4)
      if (z === 'canopy') {
        r(pal[4], 11, 4, 4, 2)
        r(pal[5], 12, 3, 1, 3)
      }
      if (z === 'ruins') {
        r(pal[4], 2, 11, 7, 1)
        r(pal[4], 8, 12, 4, 1)
      }
    }
  }
}

function shadow(r: Ink, x: number, y: number, w: number) {
  r(0x211e2b, x, y, w, 3, .42)
  r(0x211e2b, x + 2, y + 3, w - 4, 2, .28)
}

export function prop(g: Phaser.GameObjects.Graphics, x: number, y: number, kind: string, variant: number) {
  const r = ink(g, x, y)
  if (kind === 'tree') {
    shadow(r, -10, 1, 21)
    r(0x2e3138, -2, -10, 5, 12)
    r(0x7e6051, 0, -10, 2, 12)
    r(0x28413f, -10, -21, 20, 17)
    r(0x28413f, -7, -25, 14, 24)
    r(0x3e735b, -8, -21, 16, 13)
    r(0x4b8966, -5, -24, 11, 13)
    r(0x62a071, -5, -22, 5, 2)
    r(0x74b785, 5, -17, 3, 2)
    r(0xa7dfae, -4, -14, 2, 2)
    r(0x7fc7ad, 3, -10, 2, 2)
  } else if (kind === 'scrub') {
    r(0x473b49, -5, 1, 10, 2)
    r(0x84725c, -3, -4, 2, 5)
    r(0xa78f6b, 0, -6, 1, 7)
    r(0x997967, 2, -3, 2, 4)
    if (variant > 57) r(0xf0ac8a, -4, -5, 2, 2)
  } else if (kind === 'crystal') {
    shadow(r, -7, 3, 14)
    r(0x485b71, -5, -5, 4, 9)
    r(0x6495a1, -2, -10, 6, 14)
    r(0x83c9cc, -1, -9, 2, 8)
    r(0xc3e9d8, 0, -8, 1, 4)
    r(0x667894, 4, -2, 4, 6)
  } else if (kind === 'rock' || kind === 'rubble') {
    shadow(r, -7, 2, 14)
    r(0x584957, -6, -2, 12, 6)
    r(0x776272, -4, -4, 8, 5)
    r(0x9c7f84, -3, -4, 5, 1)
    if (kind === 'rubble') r(0x78bdb4, 1, -2, 3, 1, .8)
  } else if (kind === 'console') {
    shadow(r, -8, 3, 16)
    r(0x312d40, -6, -14, 12, 18)
    r(0x665979, -5, -12, 10, 6)
    r(0xbe73a5, -4, -11, 8, 3)
    r(0xedd0ce, -3, -10, 4, 1)
    r(0x729999, -4, -4, 3, 2)
  } else if (kind === 'solar') {
    shadow(r, -10, 2, 20)
    r(0x4c3d48, -6, -6, 3, 9)
    r(0x4c3d48, 3, -6, 3, 9)
    r(0x514752, -10, -13, 20, 9)
    r(0x5c7286, -9, -12, 18, 6)
    for (let u = -8; u < 9; u += 4) r(0x8ab5b5, u, -11, 3, 4)
    r(0xdca976, 6, -6, 2, 1)
  }
}

export function drawProps(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number) {
  for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) {
    const d = decoration(i, j)
    if (d) prop(g, i * TILE + 8, j * TILE + 8, d, noise(i, j))
  }
}

export function drawLandmarks(g: Phaser.GameObjects.Graphics) {
  for (const point of landmarks) {
    const p = world(point)
    const r = ink(g, p.x, p.y)
    if (point.type === 'tower') {
      shadow(r, -21, 5, 42)
      r(0x343041, -16, -40, 32, 48)
      r(0x555067, -15, -42, 28, 9)
      r(0x77718c, -14, -41, 24, 2)
      r(0x434252, -12, -33, 26, 37)
      r(0x292d42, -9, -31, 6, 34)
      for (let j = -30; j < 3; j += 7) {
        r(0x695a83, 2, j, 9, 3)
        r(0xd887b0, 3, j, 6, 1)
      }
      r(0x66b4af, -13, -16, 3, 16)
      r(0xd9aece, -5, -51, 2, 8)
      r(0xe599b7, -6, -51, 4, 2)
    } else if (point.type === 'dome') {
      shadow(r, -25, 4, 50)
      r(0x2c4145, -23, -15, 46, 20)
      r(0x49685d, -19, -25, 38, 25)
      r(0x57836e, -13, -30, 26, 12)
      r(0x82aa82, -12, -28, 24, 2)
      r(0x42695e, -20, -17, 40, 14)
      for (let i = -18; i < 18; i += 9) {
        r(0x649b79, i, -20, 6, 17)
        r(0xa2c79c, i, -20, 1, 11)
      }
      r(0x303f42, -6, -5, 12, 10)
      r(0xa2d9a5, -5, -6, 10, 1)
    } else if (point.type === 'beacon' || point.type === 'gate') {
      shadow(r, -9, 4, 18)
      r(0x393b4b, -6, -22, 12, 28)
      r(0x645a66, -5, -24, 10, 5)
      r(0x696b75, -4, -17, 8, 18)
      r(0x9ae4db, -2, -17, 4, 8)
      r(0xdfecce, -1, -17, 1, 6)
      r(0xe6aa74, -3, 0, 6, 2)
    } else if (point.type === 'lander') {
      r(0x3d3b4a, -24, -15, 48, 30)
      r(0x5c535e, -22, -13, 44, 26)
      for (let x = -20; x < 20; x += 6) {
        r(0xc69b76, x, -12, 4, 1)
        r(0xc69b76, x, 11, 4, 1)
      }
      shadow(r, -19, 4, 38)
      r(0x372e3f, -20, -8, 40, 11)
      r(0x725960, -17, -11, 34, 11)
      r(0x8d6870, -14, -14, 28, 9)
      r(0xc89984, -10, -16, 20, 5)
      r(0x596475, -8, -13, 16, 5)
      r(0x78b4b0, -7, -12, 13, 1)
      r(0x352f3e, -18, -4, 8, 4)
      r(0x352f3e, 10, -4, 8, 4)
      r(0xf2bb81, -17, -2, 5, 1)
      r(0xf2bb81, 12, -2, 5, 1)
    } else if (point.type === 'tent') {
      shadow(r, -16, 3, 32)
      for (let row = 0; row < 9; row++) {
        r(0x4b3b47, -6 - row, -14 + row * 2, 12 + row * 2, 2)
        r(row < 3 ? 0xa97d76 : 0x906870, -5 - row, -14 + row * 2, 10 + row * 2, 1)
      }
      r(0x433747, -3, -7, 7, 10)
      r(0xdfb18a, 8, -1, 4, 2)
      r(0x5c525c, -17, -1, 5, 5)
      r(0x927878, -17, -2, 5, 1)
    } else if (point.type === 'rig') {
      shadow(r, -12, 3, 24)
      r(0x403b4d, -11, -10, 22, 14)
      r(0x706675, -10, -11, 20, 3)
      r(0x927c80, -9, -11, 16, 1)
      r(0x554d61, -9, -7, 18, 9)
      r(0xe2ab81, -8, -6, 6, 2)
      r(0x465660, 1, -6, 7, 6)
      r(0x94c9b4, 2, -5, 4, 1)
      r(0x908795, 8, -16, 1, 7)
    } else {
      for (const [dx, dy] of [[-13, -10], [11, -10], [-9, 3], [15, 3]]) prop(g, p.x + dx, p.y + dy, 'solar', 0)
    }
  }
}

function pad(r: Ink, live: boolean) {
  shadow(r, -18, 5, 36)
  r(0x453840, -17, -8, 34, 15)
  r(0x60535b, -16, -9, 32, 14)
  r(0x8c7071, -15, -8, 30, 1)
  for (let i = -14; i < 14; i += 4) r(0x99766a, i, 3, 2, 1)
  r(live ? 0x86dac0 : 0xe6b67f, -15, 1, 2, 2)
  r(live ? 0x86dac0 : 0xe6b67f, 13, 1, 2, 2)
}

function building(r: Ink, id: Structure, tier: Tier) {
  if (id === 'habitat') {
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

export function drawObjects(g: Phaser.GameObjects.Graphics, s: State) {
  const scratch = g.clear()
  const supply = world(SUPPLY)
  const sr = ink(scratch, supply.x, supply.y)
  shadow(sr, -8, 3, 16)
  sr(0x3e3546, -7, -7, 14, 11)
  sr(0x826760, -6, -8, 12, 4)
  sr(s.supply ? 0x595260 : 0xc7af88, -6, -4, 12, 2)
  sr(0x6d5d69, -5, -2, 10, 4)
  sr(0x9cd7bd, -1, -3, 2, 2)
  for (const [i, point] of WRECKS.entries()) {
    const p = world(point)
    const r = ink(g, p.x, p.y)
    shadow(r, -12, 4, 24)
    r(0x453b49, -10, -3, 20, 8)
    r(0x7a6472, -9, -6, 12, 8)
    r(0x8f7782, 4, -3, 6, 4)
    r(0xb48b87, -8, -6, 10, 1)
    r(0x5f555e, -6, -3, 6, 3)
    if (!s.wrecks.includes(i)) {
      r(0xd29365, -4, 1, 7, 2)
      r(0x83d9bd, 4, -2, 3, 2)
      r(0xf2c6a0, 8, 2, 2, 1)
    }
  }
  for (const id of colonyUnlocked(s) ? facilityOrder : structureOrder) {
    const p = world(STRUCTURES[id])
    const r = ink(g, p.x, p.y)
    const tier = structureTier(s, id)
    pad(r, tier > 0)
    if (tier) {
      building(r, id, tier)
      for (let i = 0; i < tier; i++) r(0xf8d296, i * 4 - tier * 2 + 1, 4, 2, 2)
    }
    else {
      r(0x574c58, -8, -5, 16, 6)
      r(0xbc9c82, -5, -3, 10, 1)
      r(0xbc9c82, -1, -5, 2, 5)
    }
  }
  const cp = world(CAMP)
  const c = ink(g, cp.x, cp.y)
  shadow(c, -14, 3, 28)
  c(0x4a3d4c, -13, -4, 26, 8)
  c(0x796065, -11, -3, 22, 4)
  c(0x5d5364, -14, 0, 8, 4)
  c(0xb88a79, -13, 0, 6, 2)
  c(0x332a36, 3, -9, 7, 11)
  c(0xe09a69, 4, -8, 5, 8)
  c(0xfce2a1, 5, -7, 3, 5)
  c(0xf5bf7d, 5, -11, 3, 2)
  const pp = world(PLOT)
  const r = ink(g, pp.x, pp.y)
  shadow(r, -14, 6, 28)
  r(0x483d4f, -13, -7, 26, 15)
  r(0x8d7872, -12, -7, 24, 2)
  r(s.plot === 'watered' ? 0x425a59 : 0x655052, -11, -5, 22, 11)
  for (let i = -9; i < 10; i += 6) {
    if (s.plot !== 'bare') r(0x3e3e48, i, -4, 3, 9)
    if (s.plot === 'planted' || s.plot === 'watered') r(0x9ed38c, i + 1, -1, 2, 3)
    if (s.plot === 'ripe') {
      r(0x608d6f, i + 1, -8, 2, 11)
      r(0xa4d78d, i - 1, -6, 3, 3)
      r(0xc6eda3, i + 2, -8, 3, 3)
    }
  }
}
