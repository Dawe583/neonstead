import type Phaser from 'phaser'
import { INTERIORS, ROOM_EXIT, ROOM_SIZE } from '../data/interiors'
import type { Furnishing, InteriorId } from '../data/interiors'
import { ACTOR_SCALE } from '../entities/sprites'
import type { Plot } from '../systems/state'
import { bayer, disk, hash, paint, shade } from './pixels'
import type { Ink } from './pixels'

const dark = 0x291e30
const brass = 0xce9763
const ivory = 0xffdfab
const cyan = 0x99d9c2
const moss = 0x476650
const wood = 0x925f50

function face(r: Ink, x: number, y: number, w: number, h: number, color: number, top = 5) {
  // Grounded 2.75D contact drop shadow beneath furniture/stations
  r(dark, x + 1, y + h, w, 2, .34)
  r(dark, x, y, w, h)
  r(color, x + 1, y + 1, w - 2, h - 3)
  r(shade(color, .27), x + 1, y + 1, w - 2, top)
  r(shade(color, .38), x + 2, y + 1, Math.max(1, w - 4), 1)
  r(shade(color, -.2), x + 1, y + top + 1, w - 2, 1)
  r(shade(color, -.15), x + 1, y + h - 4, w - 2, 2)
  r(shade(color, .12), x + 1, y + top + 2, 1, h - top - 5)
}

function windowArt(r: Ink, x: number, y: number, w: number, glass: number, scenic: boolean) {
  face(r, x - 2, y - 2, w + 4, 25, 0x776777, 2)
  r(0x29293c, x, y, w, 19)
  r(glass, x + 2, y + 2, w - 4, 14)
  if (scenic) {
    for (let i = 0; i < w - 4; i++) {
      const rise = Math.round(2 + 3 * Math.sin(i / 4) + 2 * Math.cos(i / 7))
      r(shade(glass, -.38), x + 2 + i, y + 11 - rise, 1, 5 + rise)
    }
    r(ivory, x + 8, y + 4, 2, 2)
  } else {
    for (let j = 0; j < 12; j++) r(shade(glass, .28), x + j + 4, y + 13 - j, 3, 1)
  }
  r(0x514150, x + (w >> 1), y + 1, 2, 17)
  r(0x554653, x + 1, y + 8, w - 2, 1)
  r(brass, x - 3, y + 18, w + 6, 1)
}

function lamp(r: Ink, x: number, y: number, tint: number) {
  r(dark, x - 5, y - 7, 11, 13)
  r(brass, x - 4, y - 6, 9, 2)
  r(tint, x - 3, y - 4, 7, 7)
  r(ivory, x - 1, y - 3, 3, 4)
  r(wood, x - 4, y + 4, 9, 1)
}

function rug(r: Ink, x: number, y: number, w: number, h: number, color: number, pattern: number) {
  r(dark, x - 1, y - 1, w + 2, h + 2, .55)
  r(shade(color, -.27), x, y, w, h)
  r(color, x + 3, y + 3, w - 6, h - 6)
  for (let i = 1; i < w - 1; i += 2) {
    r(pattern, x + i, y + 1, 1, 1)
    r(pattern, x + i, y + h - 2, 1, 1)
  }
  for (let j = 5; j < h - 5; j += 6) for (let i = 7; i < w - 4; i += 10) {
    const a = x + i + (j % 4)
    r(pattern, a, y + j, 3, 1, .66)
    r(pattern, a + 1, y + j - 1, 1, 3, .66)
  }
}

function room(r: Ink, id: InteriorId) {
  const { wall, floor, trim, accent } = INTERIORS[id].palette
  const { width: w, height: h } = ROOM_SIZE
  r(0x211a29, 1, 1, w - 2, h - 2)
  r(shade(trim, -.25), 4, 3, w - 8, h - 7)
  r(wall, 9, 8, w - 18, 36)
  r(shade(wall, -.14), 9, 29, w - 18, 14)
  for (let x = 12; x < w - 10; x += 4) {
    r(shade(wall, .08), x, 11, 1, 17)
    r(shade(wall, -.17), x, 32, 1, 10)
  }
  r(trim, 9, 8, w - 18, 2)
  r(shade(trim, -.22), 9, 29, w - 18, 2)
  r(dark, 12, 41, w - 24, 4)
  r(shade(trim, -.13), 13, 41, w - 26, 1)
  r(floor, 12, 45, w - 24, h - 53)
  const tile = id === 'refinery' || id === 'greenhouse' || id === 'condenser' || id === 'relay' || id === 'observatory'
  const step = tile ? 12 : 8
  for (let y = 45; y < h - 8; y += step) {
    const row = (y - 45) / step
    r(shade(floor, -.23), 13, y, w - 26, 1)
    r(shade(floor, .09), 13, y + 1, w - 26, 1)
    for (let x = 16 + row * 7 % 18; x < w - 12; x += tile ? 18 : 36) {
      r(shade(floor, -.18), x, y + 1, 1, Math.min(step - 1, h - 9 - y))
      if (x + 8 < w - 12 && y + 4 < h - 8) r(shade(floor, .13), x + 4, y + 4, tile ? 1 : 4, 1)
    }
  }
  for (let i = 0; i < 270; i++) {
    const x = 13 + Math.floor(hash(i, 3, 141) * (w - 26))
    const y = 46 + Math.floor(hash(i, 4, 144) * (h - 55))
    r(i % 3 ? 0x1e192b : 0xf0c29b, x, y, 1, 1, .13)
  }
  for (const x of [7, w - 14]) {
    r(dark, x, 8, 7, h - 16)
    r(shade(trim, -.1), x + 1, 9, 4, h - 18)
    r(shade(trim, .27), x + 1, 13, 1, h - 23)
  }
  for (const x of [20, 103, 187]) {
    const glass = id === 'greenhouse' ? 0x75ab91 : id === 'condenser' || id === 'relay' || id === 'observatory' ? 0x78aeb6 : id === 'refinery' ? 0x977282 : 0xbd8b81
    windowArt(r, x, 13, 48, glass, id !== 'refinery')
    // 2.75D projected daylight pool slanted across the interior floor
    for (let row = 0; row < 24; row += 2) {
      const shift = Math.round(row * 0.25)
      const alpha = Math.max(0.03, 0.14 - row * 0.0045)
      r(glass, x + 2 + shift, 45 + row, 44, 2, alpha)
    }
  }
  // 2.75D wall-to-floor ambient occlusion bands (north & side walls)
  r(dark, 12, 45, w - 24, 3, .36)
  r(dark, 12, 48, w - 24, 3, .18)
  r(dark, 14, 45, 3, h - 53, .22)
  r(dark, w - 17, 45, 3, h - 53, .22)
  for (const x of [82, 172]) {
    lamp(r, x, 25, accent)
    // Subtle warm sconce pool on wall & upper floor
    r(accent, x - 9, 34, 19, 10, .09)
    r(accent, x - 12, 45, 25, 6, .06)
  }
  if (id === 'habitat') {
    rug(r, 69, 97, 88, 45, 0x93545f, 0xd89a80)
    rug(r, 168, 102, 51, 36, 0x675e74, 0xc0a594)
  } else if (id === 'refinery') {
    for (const y of [96, 102]) for (let x = 21; x < 235; x += 8) {
      r(shade(floor, -.27), x, y, 6, 2)
      r(brass, x, y, 3, 1, .75)
    }
    r(dark, 103, 117, 47, 22)
    for (let x = 106; x < 148; x += 4) r(0x756578, x, 119, 2, 18)
  } else if (id === 'greenhouse') {
    for (const x of [84, 163]) {
      r(0x35464a, x, 48, 4, 92)
      r(0x81afaa, x + 1, 50, 1, 88)
      r(0x35464a, x, 138, 19, 3)
    }
    for (let x = 18; x < 239; x += 11) r(0xb7d2a0, x, 94, 6, 1, .65)
  } else {
    rug(r, 94, 77, 70, 69, 0x825f68, 0xc2947c)
    for (let x = 20; x < 235; x += 13) r(brass, x, 152, 7, 1, .7)
  }
  const x = ROOM_EXIT.x
  r(dark, 10, h - 8, w - 20, 5)
  r(trim, 10, h - 8, x - 26, 2)
  r(trim, x + 16, h - 8, x - 26, 2)
  rug(r, x - 14, h - 17, 28, 12, shade(accent, -.42), ivory)
  r(accent, x - 10, h - 6, 20, 2)
  r(ivory, x - 4, h - 13, 9, 1)
  r(ivory, x - 3, h - 12, 7, 1)
  r(ivory, x - 1, h - 11, 3, 1)
}

function leaf(r: Ink, x: number, y: number, color: number, seed: number) {
  r(moss, x, y - 9, 2, 10)
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1
    const length = 2 + Math.floor(hash(seed, i, 42) * 4)
    const a = x + (side < 0 ? -length + 1 : 1)
    const b = y - 3 - i * 2
    r(shade(color, -.32), a - 1, b - 1, length + 2, 3)
    r(color, a, b - 1, length, 2)
    r(shade(color, .29), a, b - 1, 2, 1)
  }
}

function furniture(r: Ink, prop: Furnishing, plot: Plot) {
  const { w, h, kind } = prop
  const color = prop.color ?? 0x91bd78
  const details = (x: number, y: number, count: number) => {
    const colors = [brass, cyan, 0xb87979, 0x9da0ba]
    for (let i = 0; i < count; i++) {
      const c = colors[i % colors.length]
      r(dark, x + i * 5 - 1, y - i % 3, 5, 5 + i % 3)
      r(c, x + i * 5, y + 1 - i % 3, 3, 4 + i % 3)
      r(shade(c, .4), x + i * 5, y + 1 - i % 3, 3, 1)
    }
  }
  if (kind === 'bed') {
    face(r, 0, 0, w, h, wood, 4)
    r(0xd3a884, 2, 4, w - 4, h - 10)
    r(ivory, 5, 6, w - 10, 8)
    r(0xeab998, 6, 12, w - 12, 2)
    r(shade(color, -.29), 3, 15, w - 6, h - 19)
    r(color, 5, 16, w - 10, h - 23)
    for (let y = 19; y < h - 6; y += 5) for (let x = 7; x < w - 7; x += 5) {
      r(shade(color, .33), x + y % 3, y, 2, 1)
    }
    r(shade(color, .52), 4, 15, w - 8, 2)
    r(brass, 3, h - 4, w - 6, 1)
  } else if (kind === 'plot' || kind === 'bedCrop') {
    face(r, 0, 2, w, h - 2, 0x6b7973, 5)
    r(dark, 4, 5, w - 8, h - 12)
    const wet = kind === 'bedCrop' || plot === 'watered' || plot === 'ripe'
    r(wet ? 0x365356 : 0x72544e, 6, 7, w - 12, h - 16)
    for (let y = 9; y < h - 8; y += 7) {
      r(wet ? 0x6c9c8b : 0x8c6a5a, 7, y, w - 14, 1)
      if (kind === 'plot' && (plot === 'bare' || plot === 'tilled')) continue
      for (let x = 10; x < w - 9; x += 9) {
        if (kind === 'bedCrop' || plot === 'ripe') leaf(r, x + y % 3, y + 3, color, x + y)
        else r(0xaed282, x, y, 2, 3)
      }
    }
    r(cyan, 5, h - 5, 11, 1)
    r(brass, w - 9, h - 5, 4, 1)
  } else if (kind === 'plant') {
    face(r, 2, 6, w - 4, h - 6, wood, 2)
    leaf(r, w >> 1, 8, color, w)
  } else if (kind === 'shelf') {
    face(r, 0, 0, w, h, wood, 3)
    for (let y = 5; y < h - 6; y += 9) {
      r(0x49323e, 3, y, w - 6, 7)
      details(5 + y % 2, y + 2, Math.floor((w - 9) / 5))
      r(0xbb876a, 2, y + 7, w - 4, 1)
    }
  } else if (kind === 'forge' || kind === 'stove') {
    const big = kind === 'forge'
    face(r, 0, 9, w, h - 9, big ? 0x70606c : 0x65515c, 5)
    face(r, 4, 0, big ? 12 : 7, 13, 0x917677, 2)
    const hearth = big ? 20 : 5
    r(dark, hearth - 2, 14, w - hearth - 3, h - 16)
    r(0xa94c47, hearth, 16, w - hearth - 7, h - 20)
    for (let x = hearth + 1; x < w - 8; x += 3) {
      const height = 3 + Math.floor(hash(x, w, 6) * (big ? 12 : 2))
      r(0xee874f, x, h - height - 4, 3, height)
      r(ivory, x, h - 6, 2, 2)
    }
    r(brass, 4, h - 4, big ? 11 : 4, 1)
    if (big) {
      for (const y of [17, 22, 27, 32]) r(0xaa8b82, 4, y, 8, 1)
      r(cyan, w - 10, 11, 3, 2)
    }
  } else if (kind === 'tank') {
    face(r, 1, 4, w - 2, h - 4, 0x687886, 5)
    r(0x33424e, 5, 8, w - 10, h - 15)
    r(0x89d6d4, 7, 13, w - 14, h - 23)
    for (let y = 14; y < h - 10; y += 7) r(0xd4fff5, 8, y, w - 16, 1, .5)
    r(0x304052, 3, 0, w - 6, 7)
    r(brass, 7, 1, w - 14, 2)
    r(0x304052, w - 8, 8, 7, 11)
    r(cyan, w - 6, 12, 3, 3)
    for (const y of [14, h - 9]) {
      r(0x4c4859, 1, y, w - 2, 3)
      r(0x9a929e, 2, y, w - 4, 1)
    }
    r(ivory, 8, 12, 3, 2)
  } else if (kind === 'console') {
    face(r, 0, 7, w, h - 7, 0x5c5b72, 5)
    r(dark, 5, 0, w - 10, 13)
    r(0x2e4f5a, 7, 2, w - 14, 9)
    for (let x = 9; x < w - 10; x += 5) {
      const height = 2 + Math.floor(hash(x, w, 91) * 6)
      r(cyan, x, 10 - height, 2, height)
    }
    for (let x = 8; x < w - 8; x += 9) {
      r(dark, x, 16, 6, 6)
      r(x % 2 ? 0xd38f77 : cyan, x + 1, 17, 4, 4)
      r(ivory, x + 2, 17, 2, 1)
    }
    r(0x3b3548, 7, h - 13, w - 14, 7)
    for (let x = 10; x < w - 12; x += 8) r(brass, x, h - 11, 4, 1)
    r(cyan, w - 13, h - 12, 5, 2)
  } else if (kind === 'scope') {
    face(r, 15, 27, w - 30, h - 27, 0x5d6570, 4)
    r(dark, 5, 8, w - 10, 13)
    for (let i = 0; i < 6; i++) {
      const x = 7 + i * 5
      const y = 10 - i
      r(0x2c3544, x - 1, y - 1, 19, 8)
      r(0x788493, x, y, 17, 6)
      r(0xa8b6bd, x + 2, y + 1, 12, 1)
    }
    r(dark, w - 15, 1, 10, 10)
    r(cyan, w - 13, 3, 6, 6)
    r(ivory, w - 11, 4, 2, 2)
    r(0x3b3548, 10, 24, w - 20, 5)
    r(brass, 18, 28, 3, h - 30)
    r(brass, w - 21, 28, 3, h - 30)
    r(cyan, (w >> 1) - 3, 32, 6, 3)
  } else if (kind === 'shutter') {
    face(r, 0, 0, w, h, wood, 3)
    r(0x29354a, 5, 6, w - 10, h - 13)
    for (const x of [2, w - 10]) {
      r(0x476650, x, 5, 8, h - 11)
      for (let y = 8; y < h - 6; y += 4) r(0x799580, x, y, 8, 1)
    }
    r(brass, 8, h - 7, w - 16, 2)
    lamp(r, w >> 1, h - 13, 0xffab48)
  } else if (kind === 'coldBox') {
    face(r, 0, 0, w, h, 0x52757b, 6)
    face(r, 3, 10, 29, 21, 0x799c9d, 2)
    r(0xcbe5cd, 7, 15, 14, 2)
    for (let y = 16; y < 28; y += 3) r(dark, 36, y, 10, 1)
    r(dark, 36, 9, 10, 5)
    r(0xc86f4b, 38, 10, 5, 3)
    r(ivory, 13, 23, 11, 1)
    for (let k = -3; k <= 3; k++) {
      r(ivory, 18 + k, 23 - k, 1, 1)
      r(ivory, 18 + k, 23 + k, 1, 1)
    }
  } else if (kind === 'messTable') {
    for (const x of [3, w - 7]) face(r, x, 12, 4, h - 12, wood, 2)
    face(r, 0, 0, w, 17, wood, 10)
    r(0xd67a60, 2, 1, w - 4, 10)
    for (const x of [4, w - 7]) r(ivory, x, 1, 3, 10)
    for (const x of [12, 40]) {
      disk(r, 0x7f4943, x, 7, 6, 3)
      r(ivory, x + 7, 4, 1, 5)
    }
    lamp(r, 26, 4, 0xfbbf5d)
  } else if (kind === 'bell') {
    face(r, 0, 27, w, h - 27, wood, 3)
    for (const x of [4, w - 10]) face(r, x, 0, 6, 30, wood, 3)
    face(r, 1, 0, w - 2, 6, wood, 2)
    const mid = w / 2
    r(dark, mid - 1, 5, 3, 20)
    disk(r, brass, mid, 14, 8, 7)
    r(brass, mid - 8, 14, 16, 5)
    r(0xf4bc70, mid - 10, 19, 20, 2)
    r(ivory, mid - 5, 10, 2, 7)
    r(0x71443b, mid - 10, 21, 20, 1)
    disk(r, ivory, mid, 23, 2, 2)
    r(0xdf7564, mid + 10, 7, 2, 11)
  } else if (kind === 'chalkboard') {
    face(r, 0, 0, w, h, wood, 2)
    r(0x334746, 4, 4, w - 8, h - 9)
    for (let i = 0; i < 5; i++) {
      const x = 7 + i % 2, y = 7 + i * 2
      r(i ? 0x91ac98 : ivory, x, y, 9 + (i * 17) % 29, 1)
    }
    r(ivory, w - 16, 10, 5, 1)
    r(0xc78f82, w - 14, 9, 1, 3)
    r(ivory, w - 11, h - 4, 5, 1)
  } else if (kind === 'anvil') {
    face(r, 5, 10, w - 10, h - 10, wood, 3)
    r(dark, 0, 3, w, 5); r(0xa59ea5, 1, 3, w - 2, 1)
    r(0x676274, 3, 4, w - 6, 3)
    r(0x726775, 8, 7, w - 16, 4)
    r(dark, 6, 11, w - 12, 2)
  } else if (kind === 'barrel') {
    face(r, 1, 1, w - 2, h - 1, wood, 3)
    for (let x = 4; x < w - 2; x += 4) r(0x69464a, x, 5, 1, h - 8)
    for (const y of [5, h - 6]) {
      r(0x4e485a, 1, y, w - 2, 2); r(0x8d8490, 2, y, w - 4, 1)
    }
  } else if (kind === 'crate') {
    face(r, 0, 0, w, h, wood, 5)
    r(0x60424b, 3, 8, w - 6, h - 12)
    for (let x = 6; x < w - 4; x += 5) r(0x79554f, x, 8, 1, h - 12)
    for (let y = 8; y < h - 4; y++) r(0xbe8c6b, 4 + Math.floor((y - 8) * (w - 9) / (h - 11)), y, 3, 1)
    r(ivory, w - 10, 2, 6, 2)
  } else {
    const workshop = kind === 'bench'
    face(r, 0, 2, w, h - 2, workshop ? 0x6a6579 : wood, 9)
    for (let x = 4; x < w - 6; x += 10) {
      r(shade(wood, -.22), x, h - 10, 8, 5)
      r(brass, x + 3, h - 9, 2, 1)
    }
    details(6, 4, workshop ? 5 : 3)
    face(r, w - 18, 1, 13, 10, kind === 'counter' ? 0x97736e : 0x586d75, 2)
    r(workshop ? cyan : ivory, w - 15, 4, 7, 3)
  }
}

function lightPool(r: Ink, x: number, y: number, tint: number, width: number, height: number) {
  for (let j = -height; j <= height; j++) for (let i = -width; i <= width; i++) {
    const level = Math.max(0, 1 - Math.hypot(i / width, j / height))
    const alpha = Math.floor(level * 7 + bayer(i, j)) / 7 * .56
    if (alpha > 0) r(tint, x + i, y + j, 1, 1, alpha)
  }
}

// Only these rooms have a light pool above the player. A transparent
// room-sized Image still submits a full quad on every frame.
const roomGlows: Partial<Record<InteriorId, (r: Ink) => void>> = {
  refinery: r => lightPool(r, 61, 78, 0xff9c62, 53, 30),
  habitat: r => lightPool(r, 186, 69, 0xffae72, 30, 25),
  greenhouse: r => lightPool(r, 195, 70, 0xc3f1a0, 45, 26),
  lantern: r => lightPool(r, 126, 65, 0xfac184, 40, 32),
}

export class InteriorArt {
  private objects: Phaser.GameObjects.Image[] = []
  private plot?: Phaser.GameObjects.Image
  private paired = false
  private coldBoxOn = false
  private seated = false
  private shimmer: Phaser.GameObjects.Graphics

  constructor(scene: Phaser.Scene, private id: InteriorId) {
    const { width, height } = ROOM_SIZE
    const { palette, furnishings } = INTERIORS[id]
    const backdrop = paint(scene, `room-${id}`, width, height, 0, 0, r => {
      room(r, id)
      for (const x of [82, 172]) lightPool(r, x, 39, palette.accent, 32, 30)
      for (const x of [45, 125, 211]) lightPool(r, x, 67, palette.accent, 36, 27)
      lightPool(r, ROOM_EXIT.x, 155, palette.accent, 36, 20)
    }, { outline: false })
    this.objects.push(scene.add.image(0, 0, backdrop).setOrigin(0).setDepth(-10))
    for (const [i, prop] of furnishings.entries()) {
      const key = `room-${id}-prop-${i}`
      const texture = (path: string, plot: Plot) => paint(scene, path, prop.w + 8, prop.h + 8, 4, 4,
        r => furniture(r, prop, plot), { shadow: [prop.w / 2, prop.h - 1, prop.w / 2 + 2, 4] })
      if (prop.kind === 'plot') for (const stage of ['bare', 'tilled', 'planted', 'watered', 'ripe'] as const) texture(`room-plot-${stage}`, stage)
      const image = scene.add.image(prop.x - 4, prop.y - 4, prop.kind === 'plot' ? 'room-plot-bare' : texture(key, 'bare'))
        .setOrigin(0).setDepth(prop.y + prop.h)
      if (prop.kind === 'plot') this.plot = image
      this.objects.push(image)
    }
    const glow = roomGlows[id]
    if (glow) {
      const key = paint(scene, `room-glows-${id}`, width, height, 0, 0, glow, { outline: false })
      this.objects.push(scene.add.image(0, 0, key).setOrigin(0).setDepth(500))
    }
    this.shimmer = scene.add.graphics().setDepth(501)
  }

  // This is a visit, not a second NPC schedule. Leaving clears both guests.
  ringForSupper(scene: Phaser.Scene) {
    if (this.id !== 'galley' || this.seated) return
    this.seated = true
    for (const [x, key] of [[176, 'tobin-right-0'], [204, 'nova-left-0']] as const) {
      this.objects.push(scene.add.image(x, 130, key).setOrigin(.5, 1).setScale(ACTOR_SCALE).setDepth(129))
    }
  }

  // One courier for this shift. The mail satchel hangs over the bench.
  admitCourier(scene: Phaser.Scene) {
    if (this.id !== 'watchroom' || this.seated) return
    this.seated = true
    const key = paint(scene, 'room-pell', 20, 26, 0, 0, r => {
      for (const x of [6, 11]) r(dark, x, 19, 3, 5)
      face(r, 4, 10, 12, 12, 0x357b80, 2)
      disk(r, 0xb9775a, 10, 7, 4, 4)
      for (const x of [8, 12]) r(dark, x, 7, 1, 2)
      disk(r, 0xd97a45, 10, 4, 5, 2)
      r(ivory, 4, 5, 12, 1)
      r(0xfaa954, 5, 10, 10, 2)
      r(0xca6953, 12, 12, 2, 5)
      for (let i = 0; i < 7; i++) r(brass, 6 + i, 12 + i, 2, 1)
      face(r, 11, 16, 8, 8, 0x99533c, 2)
      r(ivory, 13, 16, 4, 2)
    })
    this.objects.push(scene.add.image(87, 77, key).setOrigin(.5, 1).setDepth(79))
  }

  sync(plot: Plot, paired = false, coldBoxOn = false) {
    this.coldBoxOn = coldBoxOn
    this.paired = paired
    this.plot?.setTexture(`room-plot-${plot}`)
  }

  update(time: number, station: { x: number; y: number } | undefined, still: boolean) {
    const g = this.shimmer.clear()
    const color = INTERIORS[this.id].palette.accent
    if (station) {
      const bounce = still ? 0 : Math.round(Math.sin(time / 240) * 2)
      const y = station.y - 13 + bounce
      g.fillStyle(dark).fillRect(station.x - 4, y - 3, 9, 7)
      g.fillStyle(ivory).fillRect(station.x - 2, y - 2, 5, 1).fillRect(station.x - 1, y - 1, 3, 1).fillRect(station.x, y, 1, 1)
    }
    const r: Ink = (hue, x, y, w, h, alpha = 1) => { g.fillStyle(hue, alpha).fillRect(Math.round(x), Math.round(y), w, h) }
    if (this.id === 'galley' && this.coldBoxOn) {
      r(cyan, 69, 58, 5, 3)
      r(ivory, 70, 58, 2, 2)
      for (const x of [176, 204]) {
        disk(r, ivory, x, 126, 5, 2)
        disk(r, 0xb96147, x, 125, 4, 1)
      }
    }
    if (this.id === 'greenhouse' && this.paired) {
      for (const x of [169, 183, 198, 213, 227]) {
        r(0xf0a15f, x, 53, 2, 1, .72)
        r(0xffdfab, x + 2, 80, 1, 1, .66)
      }
      if (!still) for (let i = 0; i < 7; i++) {
        const phase = (time / (1300 + i * 113) + i / 7) % 1
        const x = 171 + i * 9 + Math.sin(time / 420 + i) * 2
        const y = 77 - phase * 24
        disk(r, i % 2 ? 0xf0a15f : ivory, Math.round(x), Math.round(y), 1, 1, Math.sin(phase * Math.PI) * .82)
      }
    }
    if (still) return
    for (let i = 0; i < 10; i++) {
      const phase = (time / (2200 + i * 87) + i / 9) % 1
      const forge = this.id === 'refinery'
      const x = forge ? 40 + i * 3 : 28 + i * 21
      const y = forge ? 78 : 40 + i % 3 * 21
      disk(r, i % 3 ? color : ivory, Math.round(x + 4 * Math.sin(i + phase * 6)), Math.round(y - phase * 26), 1, 1, Math.sin(phase * Math.PI) * .7)
    }
  }

  destroy() {
    for (const object of this.objects) object.destroy()
    this.shimmer.destroy()
  }
}
