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
  // Grounded 2.75D contact shadow beneath furniture/stations (tight core + soft spread)
  r(dark, x + 2, y + h + 1, Math.max(1, w - 1), 1, .18)
  r(dark, x + 1, y + h, w, 2, .34)
  r(dark, x + w, y + 4, 2, Math.max(1, h - 5), .13)
  r(dark, x, y, w, h)
  const iw = Math.max(1, w - 2)
  const ih = Math.max(1, h - 3)
  const topH = Math.min(top, ih)
  r(color, x + 1, y + 1, iw, ih)
  r(shade(color, .27), x + 1, y + 1, iw, topH)
  r(shade(color, .38), x + 2, y + 1, Math.max(1, w - 4), 1)
  if (h > 4) r(shade(color, -.2), x + 1, y + topH + 1, iw, 1)
  if (h >= 6) {
    r(shade(color, -.15), x + 1, y + h - 4, iw, 2)
    r(shade(color, .12), x + 1, y + topH + 2, 1, Math.max(1, h - topH - 5))
    r(shade(color, -.3), x + w - 2, y + topH + 2, 1, Math.max(1, h - topH - 5))
    r(shade(color, .16), x + 2, y + h - 5, Math.max(1, w - 4), 1, .55)
  } else if (h >= 4) {
    r(shade(color, -.2), x + 1, y + h - 2, iw, 1, .6)
  }
}

// Dithered emissive bounce pool baked under a lit fireplace, screen or cold box.
function bouncePool(r: Ink, x: number, y: number, tint: number, rx: number, ry: number, power = .34) {
  for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
    const level = Math.max(0, 1 - Math.hypot(i / rx, j / (ry + .5)))
    const alpha = Math.floor(level * 6 + bayer(x + i, y + j)) / 6 * power
    if (alpha > 0.01) r(tint, x + i, y + j, 1, 1, alpha)
  }
}

function windowArt(r: Ink, x: number, y: number, w: number, glass: number, scenic: boolean) {
  face(r, x - 2, y - 2, w + 4, 25, 0x776777, 2)
  r(0x29293c, x, y, w, 19)
  // Sky gradient: warm upper pane, deeper lower pane
  r(shade(glass, .24), x + 2, y + 2, w - 4, 3)
  r(glass, x + 2, y + 5, w - 4, 9)
  r(shade(glass, -.28), x + 2, y + 14, w - 4, 2)
  if (scenic) {
    for (let i = 0; i < w - 4; i++) {
      const rise = Math.round(2 + 3 * Math.sin(i / 4) + 2 * Math.cos(i / 7))
      r(shade(glass, -.38), x + 2 + i, y + 11 - rise, 1, 5 + rise)
      r(shade(glass, -.16), x + 2 + i, y + 11 - rise, 1, 1)
    }
    r(ivory, x + 8, y + 4, 2, 2)
    r(shade(glass, .4), x + 6, y + 5, 1, 1)
  } else {
    for (let j = 0; j < 12; j++) r(shade(glass, .28), x + j + 4, y + 13 - j, 3, 1)
  }
  // Recessed reveal: shaded top/left interior, sunlit jamb and sill
  r(0x1f1a2b, x + 2, y + 2, w - 4, 2, .42)
  r(0x1f1a2b, x + 2, y + 4, 2, 12, .34)
  r(shade(glass, .4), x + w - 4, y + 4, 2, 12, .22)
  r(0x514150, x + (w >> 1), y + 1, 2, 17)
  r(shade(0x514150, .24), x + (w >> 1), y + 1, 1, 17)
  r(shade(0x514150, -.3), x + (w >> 1) + 2, y + 2, 1, 16, .55)
  r(0x554653, x + 1, y + 8, w - 2, 1)
  r(0x554653, x + 1, y + 9, w - 2, 1, .45)
  // Brass sill bevel: lit lip, base, darkened underside
  r(shade(brass, .32), x - 3, y + 18, w + 6, 1)
  r(brass, x - 3, y + 19, w + 6, 1)
  r(shade(brass, -.42), x - 2, y + 20, w + 4, 1, .72)
}

function lamp(r: Ink, x: number, y: number, tint: number) {
  // Wall halo + bracket, brass cap bevel and lamp body rim
  r(dark, x - 6, y - 8, 12, 15, .13)
  r(dark, x - 5, y - 7, 11, 13)
  r(brass, x - 4, y - 6, 9, 2)
  r(shade(brass, .35), x - 4, y - 6, 9, 1)
  r(shade(brass, -.35), x - 4, y - 4, 9, 1)
  r(tint, x - 3, y - 4, 7, 7)
  r(shade(tint, .32), x - 3, y - 4, 7, 2)
  r(shade(tint, -.25), x + 4, y - 2, 1, 5, .55)
  r(ivory, x - 1, y - 3, 3, 4)
  r(wood, x - 4, y + 4, 9, 1)
  r(shade(wood, -.35), x - 3, y + 5, 7, 1, .55)
}

function rug(r: Ink, x: number, y: number, w: number, h: number, color: number, pattern: number) {
  r(dark, x - 1, y - 1, w + 2, h + 2, .55)
  r(dark, x + 1, y + h, Math.max(1, w - 2), 2, .22)
  r(shade(color, -.27), x, y, w, h)
  r(color, x + 3, y + 3, w - 6, h - 6)
  // Woven bevel: sunlit north/west edge, shaded south/east edge
  r(shade(color, .22), x + 3, y + 3, w - 6, 1)
  r(shade(color, .15), x + 3, y + 3, 1, h - 6)
  r(shade(color, -.2), x + 3, y + h - 4, w - 6, 1)
  r(shade(color, -.16), x + w - 4, y + 3, 1, h - 6)
  for (let i = 1; i < w - 1; i += 2) {
    r(pattern, x + i, y + 1, 1, 1)
    r(pattern, x + i, y + h - 2, 1, 1)
    r(shade(pattern, .2), x + i, y + 1, 1, 1, .4)
  }
  for (let j = 3; j < h - 3; j += 3) {
    r(shade(pattern, -.35), x - 1, y + j, 1, 1, .55)
    r(shade(pattern, -.35), x + w, y + j, 1, 1, .55)
  }
  for (let j = 5; j < h - 5; j += 6) for (let i = 7; i < w - 4; i += 10) {
    const a = x + i + (j % 4)
    r(pattern, a, y + j, 3, 1, .66)
    r(pattern, a + 1, y + j - 1, 1, 3, .66)
    r(shade(pattern, .3), a, y + j, 2, 1, .3)
  }
}

function room(r: Ink, id: InteriorId) {
  const { wall, floor, trim, accent } = INTERIORS[id].palette
  const { width: w, height: h } = ROOM_SIZE
  r(0x211a29, 1, 1, w - 2, h - 2)
  r(shade(trim, -.25), 4, 3, w - 8, h - 7)
  // Ceiling overhang: lit crown lip, cornice base and cast shadow over the wall
  r(shade(trim, .2), 6, 5, w - 12, 2)
  r(trim, 7, 7, w - 14, 1)
  r(shade(trim, .34), 8, 5, w - 16, 1, .6)
  r(dark, 10, 8, w - 20, 2, .26)
  r(wall, 9, 8, w - 18, 36)
  r(shade(wall, -.14), 9, 29, w - 18, 14)
  for (let x = 12; x < w - 10; x += 4) {
    r(shade(wall, .08), x, 11, 1, 17)
    r(shade(wall, -.17), x, 32, 1, 10)
  }
  // Recessed wall panels: shaded groove beside lit north/west edges
  for (let x = 21; x < w - 20; x += 24) {
    r(shade(wall, -.26), x, 13, 1, 15, .55)
    r(shade(wall, .14), x + 1, 13, 1, 15, .5)
    r(shade(wall, .12), x, 13, 16, 1, .45)
    r(shade(wall, -.22), x, 27, 16, 1, .55)
  }
  r(trim, 9, 8, w - 18, 2)
  r(shade(trim, .35), 9, 8, w - 18, 1)
  r(shade(trim, -.22), 9, 29, w - 18, 2)
  // Chair rail bevel and wainscot panel grooves
  r(shade(trim, .18), 9, 31, w - 18, 1)
  r(shade(trim, -.3), 9, 32, w - 18, 1)
  for (let x = 16; x < w - 14; x += 12) {
    r(shade(trim, -.3), x, 34, 1, 6, .5)
    r(shade(trim, .2), x + 1, 34, 1, 6, .45)
  }
  // Corner AO where back wall meets side walls and ceiling
  r(dark, 9, 11, 4, 33, .22)
  r(dark, w - 13, 11, 4, 33, .22)
  r(dark, 9, 11, w - 18, 2, .18)
  r(dark, 12, 41, w - 24, 4)
  r(shade(trim, .16), 13, 41, w - 26, 1)
  r(shade(trim, -.13), 13, 42, w - 26, 1, .45)
  r(shade(trim, -.34), 12, 45, w - 24, 1, .55)
  r(floor, 12, 45, w - 24, h - 53)
  const tile = id === 'refinery' || id === 'greenhouse' || id === 'condenser' || id === 'relay' || id === 'observatory'
  const step = tile ? 12 : 8
  const colStep = tile ? 18 : 36
  for (let y = 45; y < h - 8; y += step) {
    const row = (y - 45) / step
    r(shade(floor, -.23), 13, y, w - 26, 1)
    r(shade(floor, .09), 13, y + 1, w - 26, 1)
    for (let x = 16 + row * 7 % 18; x < w - 12; x += colStep) {
      const seamH = Math.min(step - 1, h - 9 - y)
      r(shade(floor, -.18), x, y + 1, 1, seamH)
      r(shade(floor, .12), x + 1, y + 1, 1, Math.max(1, seamH - 1), .5)
      if (x + 8 < w - 12 && y + 4 < h - 8) r(shade(floor, .13), x + 4, y + 4, tile ? 1 : 4, 1)
      if (y + step < h - 8 && x + colStep < w - 12) {
        const tone = hash(x, y, 63)
        if (tone > .55) r(shade(floor, .05), x + 1, y + 2, colStep - 2, step - 2, .35)
        else if (tone < .25) r(shade(floor, -.06), x + 1, y + 2, colStep - 2, step - 2, .35)
      }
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
    r(shade(trim, -.35), x + 4, 10, 1, h - 20, .6)
  }
  for (const x of [20, 103, 187]) {
    const glass = id === 'greenhouse' ? 0x75ab91 : id === 'condenser' || id === 'relay' || id === 'observatory' ? 0x78aeb6 : id === 'refinery' ? 0x977282 : 0xbd8b81
    windowArt(r, x, 13, 48, glass, id !== 'refinery')
    // 2.75D projected daylight pool slanted across the floor, split by mullion shadow
    for (let row = 0; row < 28; row += 2) {
      const shift = Math.round(row * 0.25)
      const width = 44 - Math.round(row * 0.18)
      const alpha = Math.max(0.03, 0.15 - row * 0.004)
      r(glass, x + 2 + shift, 45 + row, width, 2, alpha)
      if (row % 4 === 0) r(glass, x + 2 + shift, 45 + row, 1, 1, Math.min(.4, alpha + .12))
      r(dark, x + 22 + shift, 45 + row, 3, 2, .08)
    }
    for (let i = 0; i < 30; i += 3) {
      if (bayer(i, x) < .5) r(glass, x + 20 + i, 70 + (i % 2), 2, 1, .035)
    }
  }
  // 2.75D wall-to-floor ambient occlusion bands (north & side walls)
  r(dark, 12, 45, w - 24, 2, .34)
  r(dark, 12, 47, w - 24, 2, .22)
  r(dark, 12, 49, w - 24, 2, .12)
  r(dark, 12, 51, w - 24, 1, .06)
  r(dark, 12, 45, 3, h - 53, .24)
  r(dark, 15, 45, 2, h - 53, .12)
  r(dark, w - 15, 45, 3, h - 53, .24)
  r(dark, w - 17, 45, 2, h - 53, .12)
  r(dark, 12, 45, 8, 6, .18)
  r(dark, w - 20, 45, 8, 6, .18)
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
    for (const y of [96, 102]) {
      r(dark, 21, y + 2, 214, 1, .28)
      for (let x = 21; x < 235; x += 8) {
        r(shade(floor, -.27), x, y, 6, 2)
        r(shade(floor, .14), x, y, 6, 1, .6)
        r(brass, x, y, 3, 1, .75)
      }
    }
    r(dark, 103, 117, 47, 22)
    r(shade(floor, -.2), 103, 117, 47, 1)
    for (let x = 104; x < 148; x += 4) {
      r(0x756578, x, 119, 2, 18)
      r(shade(0x756578, .25), x, 119, 1, 18, .5)
    }
    r(dark, 105, 138, 40, 1, .35)
  } else if (id === 'greenhouse') {
    for (const x of [84, 163]) {
      r(dark, x - 2, 48, 8, 94, .14)
      r(0x35464a, x, 48, 4, 92)
      r(shade(0x35464a, .25), x, 48, 1, 92, .7)
      r(0x81afaa, x + 1, 50, 1, 88)
      r(shade(0x81afaa, .3), x + 1, 50, 1, 20, .45)
      r(0x35464a, x, 138, 19, 3)
      r(shade(0x35464a, .2), x, 138, 19, 1, .6)
    }
    for (let x = 18; x < 239; x += 11) {
      r(shade(0xb7d2a0, -.3), x, 95, 7, 1, .22)
      r(0xb7d2a0, x, 94, 6, 1, .65)
    }
  } else {
    rug(r, 94, 77, 70, 69, 0x825f68, 0xc2947c)
    for (let x = 20; x < 235; x += 13) r(brass, x, 152, 7, 1, .7)
  }
  const x = ROOM_EXIT.x
  // Exit threshold: recessed doorway AO, beveled jambs and lit step lip
  r(dark, 10, h - 13, w - 20, 3, .3)
  r(dark, x - 18, h - 22, 4, 20, .2)
  r(dark, x + 14, h - 22, 4, 20, .2)
  r(dark, 10, h - 8, w - 20, 5)
  r(trim, 10, h - 8, x - 26, 2)
  r(shade(trim, .28), 10, h - 8, x - 26, 1)
  r(shade(trim, -.3), 10, h - 6, x - 26, 1, .6)
  r(trim, x + 16, h - 8, x - 26, 2)
  r(shade(trim, .28), x + 16, h - 8, x - 26, 1)
  r(shade(trim, -.3), x + 16, h - 6, x - 26, 1, .6)
  r(shade(trim, .3), x - 14, h - 8, 4, 4)
  r(shade(trim, .3), x + 10, h - 8, 4, 4)
  r(dark, x - 10, h - 8, 20, 4, .45)
  r(shade(trim, .18), 12, h - 4, w - 24, 1, .55)
  rug(r, x - 14, h - 17, 28, 12, shade(accent, -.42), ivory)
  r(accent, x - 10, h - 6, 20, 2)
  r(shade(accent, .3), x - 10, h - 6, 20, 1, .5)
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
      r(shade(c, -.35), x + i * 5 + 2, y + 2 - i % 3, 1, 3 + i % 3, .5)
      r(c, x + i * 5, y + 1 - i % 3, 3, 4 + i % 3)
      r(shade(c, .4), x + i * 5, y + 1 - i % 3, 3, 1)
      r(shade(c, .2), x + i * 5, y + 2 - i % 3, 1, 2 + i % 3, .45)
    }
  }
  if (kind === 'bed') {
    face(r, 0, 0, w, h, wood, 4)
    // Headboard bevel and cast shadow onto the mattress
    r(shade(wood, .35), 2, 1, w - 4, 1)
    r(shade(wood, -.35), 2, 4, w - 4, 2, .6)
    r(0xd3a884, 2, 5, w - 4, h - 11)
    r(ivory, 5, 7, w - 10, 8)
    r(shade(ivory, .2), 5, 7, w - 10, 2)
    r(shade(ivory, -.22), w - 11, 9, 6, 6, .45)
    r(0xeab998, 6, 13, w - 12, 2)
    r(shade(color, -.29), 3, 16, w - 6, h - 20)
    r(color, 5, 17, w - 10, Math.max(1, h - 24))
    for (let y = 20; y < h - 6; y += 5) for (let x = 7; x < w - 7; x += 5) {
      r(shade(color, .33), x + y % 3, y, 2, 1)
    }
    // Blanket crest highlight, quilt fold shadows and drape over the side rail
    r(shade(color, .52), 4, 16, w - 8, 2)
    r(shade(color, -.24), 4, 18, w - 8, 1, .55)
    r(shade(color, -.3), w - 6, 18, 3, Math.max(1, h - 23), .45)
    r(shade(color, -.34), 4, h - 8, w - 8, 2, .6)
    r(brass, 3, h - 4, w - 6, 1)
    r(shade(brass, .35), 3, h - 4, w - 6, 1, .6)
    r(dark, 4, h - 3, w - 8, 1, .3)
  } else if (kind === 'plot' || kind === 'bedCrop') {
    face(r, 0, 2, w, h - 2, 0x6b7973, 5)
    // Planter rim: lit north lip, shaded inner wall, soil recess AO
    r(shade(0x6b7973, .3), 2, 3, w - 4, 1)
    r(shade(0x6b7973, -.28), 2, 6, w - 4, 1, .7)
    r(dark, 4, 5, w - 8, h - 12)
    r(dark, 4, 5, w - 8, 2, .5)
    r(dark, 4, 5, 2, h - 12, .38)
    const wet = kind === 'bedCrop' || plot === 'watered' || plot === 'ripe'
    r(wet ? 0x365356 : 0x72544e, 6, 7, w - 12, h - 16)
    r(wet ? 0x4a6a69 : 0x886558, 6, 7, w - 12, 1, .5)
    for (let y = 9; y < h - 8; y += 7) {
      r(wet ? 0x6c9c8b : 0x8c6a5a, 7, y, w - 14, 1)
      r(wet ? 0x27454a : 0x5a3f3c, 7, y + 1, w - 14, 1, .55)
      if (kind === 'plot' && (plot === 'bare' || plot === 'tilled')) continue
      for (let x = 10; x < w - 9; x += 9) {
        r(dark, x - 1, y + 6, 4, 1, .25)
        if (kind === 'bedCrop' || plot === 'ripe') leaf(r, x + y % 3, y + 3, color, x + y)
        else r(0xaed282, x, y, 2, 3)
      }
    }
    r(shade(cyan, .3), 5, h - 5, 11, 1)
    r(cyan, 5, h - 4, 11, 1)
    r(shade(brass, .3), w - 9, h - 5, 4, 1)
    r(brass, w - 9, h - 4, 4, 1)
  } else if (kind === 'plant') {
    // Tapered pot: rim bevel, glazed body highlight and leaf AO on soil
    face(r, 2, 6, w - 4, h - 6, wood, 2)
    r(shade(wood, .32), 2, 6, w - 4, 1)
    r(shade(wood, -.32), 3, 10, w - 6, 1, .65)
    r(shade(wood, .16), 5, 12, 1, Math.max(1, h - 17), .7)
    r(shade(wood, -.2), w - 5, 11, 1, Math.max(1, h - 16), .6)
    r(0x4d3a33, w >> 1, 8, 4, 1, .5)
    leaf(r, w >> 1, 8, color, w)
  } else if (kind === 'shelf') {
    face(r, 0, 0, w, h, wood, 3)
    r(shade(wood, .34), 1, 1, w - 2, 1)
    r(shade(wood, -.28), 1, 3, w - 2, 1, .55)
    r(shade(wood, -.24), w - 3, 4, 1, h - 8, .6)
    for (let y = 5; y < h - 6; y += 9) {
      r(0x49323e, 3, y, w - 6, 7)
      r(dark, 3, y, w - 6, 2, .5)
      r(dark, 3, y, 2, 7, .35)
      details(5 + y % 2, y + 2, Math.floor((w - 9) / 5))
      r(shade(0xbb876a, .28), 2, y + 7, w - 4, 1)
      r(shade(0xbb876a, -.4), 2, y + 8, w - 4, 1, .6)
    }
  } else if (kind === 'forge' || kind === 'stove') {
    const big = kind === 'forge'
    face(r, 0, 9, w, h - 9, big ? 0x70606c : 0x65515c, 5)
    r(shade(big ? 0x70606c : 0x65515c, .28), 2, 9, w - 4, 1, .65)
    r(shade(big ? 0x70606c : 0x65515c, -.35), 2, 14, w - 4, 1, .45)
    // Stone flue with cap bevel and soot shadow
    face(r, 4, 0, big ? 12 : 7, 13, 0x917677, 2)
    r(shade(0x917677, .32), 5, 1, big ? 10 : 5, 1)
    r(dark, 5, 3, big ? 10 : 5, 2, .28)
    r(dark, 10, 4, 4, 8, .35)
    const hearth = big ? 20 : 5
    // Recessed firebox: dark frame, inner top/left shadow, ember glow
    r(dark, hearth - 2, 14, w - hearth - 3, h - 16)
    r(dark, hearth - 2, 14, w - hearth - 3, 2, .55)
    r(0x2d2536, hearth, 16, Math.max(1, w - hearth - 7), Math.max(1, h - 20))
    r(0xa94c47, hearth + 1, 18, Math.max(1, w - hearth - 9), Math.max(1, h - 23))
    r(shade(0xa94c47, .25), hearth + 1, 18, Math.max(1, w - hearth - 9), 1, .55)
    for (let x = hearth + 1; x < w - 8; x += 3) {
      const height = 3 + Math.floor(hash(x, w, 6) * (big ? 12 : 2))
      r(0xee874f, x, h - height - 4, 3, height)
      r(0xffc46b, x, h - height - 4, 1, Math.max(1, height >> 1), .55)
      r(ivory, x, h - 6, 2, 2)
    }
    bouncePool(r, w >> 1, h, 0xff9c62, Math.min(w >> 1, 19), 3, big ? .32 : .24)
    r(shade(brass, .35), 4, h - 4, big ? 11 : 4, 1, .6)
    r(brass, 4, h - 4, big ? 11 : 4, 1)
    if (big) {
      for (const y of [17, 22, 27, 32]) {
        r(0xaa8b82, 4, y, 8, 1)
        r(shade(0xaa8b82, .35), 4, y, 8, 1, .4)
        r(dark, 4, y + 1, 8, 1, .35)
      }
      r(cyan, w - 10, 11, 3, 2)
      r(shade(cyan, .4), w - 10, 11, 3, 1)
    }
  } else if (kind === 'tank') {
    face(r, 1, 4, w - 2, h - 4, 0x687886, 5)
    // Cylindrical body: wrapped highlight/shade bands, recessed sight glass
    r(0x33424e, 5, 8, w - 10, h - 15)
    r(shade(0x33424e, .3), 5, 8, w - 10, 1, .6)
    r(0x89d6d4, 7, 13, w - 14, Math.max(1, h - 23))
    r(shade(0x89d6d4, .35), 8, 13, 3, Math.max(1, h - 23), .55)
    r(shade(0x89d6d4, -.32), w - 10, 13, 3, Math.max(1, h - 23), .5)
    r(dark, 7, 13, w - 14, 2, .35)
    for (let y = 14; y < h - 10; y += 7) {
      r(0xd4fff5, 8, y, w - 16, 1, .5)
      r(shade(0x89d6d4, -.3), 8, y + 1, w - 16, 1, .3)
    }
    // Domed top with rim highlight, sunlit cap and valence shadow
    r(0x304052, 3, 0, w - 6, 7)
    r(shade(0x304052, .28), 4, 0, w - 8, 2)
    r(shade(0x304052, .12), 3, 3, w - 6, 1, .5)
    r(dark, 4, 6, w - 8, 2, .35)
    r(shade(brass, .35), 7, 1, w - 14, 1)
    r(brass, 7, 2, w - 14, 1)
    // Outlet elbow with side face and pressure gauge glint
    r(dark, w - 9, 8, 9, 12, .35)
    r(0x304052, w - 8, 8, 7, 11)
    r(shade(0x304052, .26), w - 8, 8, 7, 1)
    r(shade(0x304052, -.3), w - 3, 9, 2, 9)
    r(cyan, w - 6, 12, 3, 3)
    r(ivory, w - 6, 12, 2, 1)
    for (const y of [14, h - 9]) {
      r(0x4c4859, 1, y, w - 2, 3)
      r(0x9a929e, 2, y, w - 4, 1)
      r(dark, 2, y + 2, w - 4, 1, .45)
    }
    r(ivory, 8, 12, 3, 2)
    r(cyan, 8, 12, 2, 1, .7)
    bouncePool(r, w >> 1, h, 0x89d6d4, Math.min(w >> 1, 17), 3, .16)
  } else if (kind === 'console') {
    face(r, 0, 7, w, h - 7, 0x5c5b72, 5)
    // Raised rear housing with beveled monitor recess
    r(dark, 4, 0, w - 8, 14)
    r(shade(0x5c5b72, .25), 5, 0, w - 10, 1)
    r(shade(0x5c5b72, .14), 5, 1, w - 10, 2)
    r(dark, 5, 1, w - 10, 12)
    r(dark, 5, 1, w - 10, 2, .45)
    r(0x2e4f5a, 7, 2, w - 14, 9)
    r(shade(0x2e4f5a, -.35), 7, 2, w - 14, 2)
    r(shade(0x2e4f5a, .35), 7, 10, w - 14, 1, .55)
    for (let x = 9; x < w - 10; x += 5) {
      const height = 2 + Math.floor(hash(x, w, 91) * 6)
      r(cyan, x, 10 - height, 2, height)
      r(shade(cyan, .45), x, 10 - height, 2, 1, .7)
    }
    r(shade(0x2e4f5a, -.55), 7, 2, 2, 9, .45)
    for (let x = 8; x < w - 8; x += 9) {
      r(dark, x, 16, 6, 6)
      r(shade(0x5c5b72, .16), x, 21, 6, 1, .6)
      r(x % 2 ? 0xd38f77 : cyan, x + 1, 17, 4, 4)
      r(ivory, x + 2, 17, 2, 1)
      r(dark, x + 1, 20, 4, 1, .45)
    }
    r(dark, 6, h - 14, w - 12, 9, .5)
    r(0x3b3548, 7, h - 13, w - 14, 7)
    r(shade(0x3b3548, .22), 8, h - 13, w - 16, 1)
    r(shade(0x3b3548, -.3), 8, h - 7, w - 16, 1, .7)
    for (let x = 10; x < w - 12; x += 8) {
      r(dark, x - 1, h - 12, 6, 4, .4)
      r(brass, x, h - 11, 4, 1)
      r(shade(brass, .35), x, h - 11, 4, 1, .45)
    }
    r(cyan, w - 13, h - 12, 5, 2)
    r(ivory, w - 13, h - 12, 2, 1, .8)
    bouncePool(r, w >> 1, h, cyan, Math.min(w >> 1, 20), 3, .2)
  } else if (kind === 'scope') {
    face(r, 15, 27, w - 30, h - 27, 0x5d6570, 4)
    r(shade(0x5d6570, .28), 16, 28, w - 32, 1, .7)
    // Tripod legs: sunlit front edges, shaded back faces, feet contact AO
    for (const [lx, lw] of [[18, 3], [w - 21, 3]] as const) {
      r(brass, lx, 28, lw, Math.max(1, h - 30))
      r(shade(brass, .35), lx, 28, 1, Math.max(1, h - 30))
      r(shade(brass, -.4), lx + lw - 1, 30, 1, Math.max(1, h - 33))
      r(dark, lx - 1, h - 2, lw + 2, 2, .38)
    }
    // Telescope tube: stepped barrel bands fit the sprite width, sky-lit top and lens highlight
    r(dark, 5, 8, w - 10, 13)
    const tubes = Math.max(1, Math.min(6, Math.floor((w - 16) / 5)))
    for (let i = 0; i < tubes; i++) {
      const x = 7 + i * 5
      const y = 10 - i
      r(0x2c3544, x - 1, y - 1, 19, 8)
      r(0x788493, x, y, 17, 6)
      r(0x9fb1ba, x, y, 17, 1)
      r(0x505b6b, x, y + 5, 17, 1)
      r(0xa8b6bd, x + 2, y + 1, 12, 1)
      r(dark, x + 16, y + 1, 1, 5, .4)
    }
    r(dark, w - 15, 1, 10, 10)
    r(0x2c3544, w - 16, 2, 12, 10)
    r(cyan, w - 13, 3, 6, 6)
    r(shade(cyan, .4), w - 13, 3, 6, 1)
    r(ivory, w - 11, 4, 2, 2)
    r(dark, w - 12, 8, 3, 2, .45)
    r(0x3b3548, 10, 24, w - 20, 5)
    r(shade(0x3b3548, .3), 11, 24, w - 22, 1)
    r(dark, 11, 28, w - 22, 1, .5)
    r(cyan, (w >> 1) - 3, 31, 6, 2)
    r(shade(cyan, .4), (w >> 1) - 3, 31, 6, 1)
    bouncePool(r, w >> 1, h, cyan, Math.min(w >> 1, 16), 3, .15)
  } else if (kind === 'shutter') {
    face(r, 0, 0, w, h, wood, 3)
    r(shade(wood, .32), 1, 1, w - 2, 1)
    r(shade(wood, -.3), 2, 4, w - 4, 1, .5)
    // Recessed shutter bay with slat relief: lit top lip, shaded gap
    r(dark, 5, 6, w - 10, h - 13)
    r(dark, 5, 6, w - 10, 2, .6)
    r(0x29354a, 6, 8, w - 12, Math.max(1, h - 17))
    for (let y = 9; y < h - 9; y += 4) {
      r(0x3b4a62, 7, y, w - 14, 2)
      r(0x70829a, 7, y, w - 14, 1, .5)
      r(dark, 7, y + 2, w - 14, 1, .55)
    }
    for (const x of [2, w - 10]) {
      r(0x476650, x, 5, 8, h - 11)
      r(shade(0x476650, .25), x, 5, 2, h - 11)
      r(shade(0x476650, -.35), x + 6, 6, 2, h - 13)
      for (let y = 8; y < h - 6; y += 4) {
        r(0x799580, x, y, 8, 1)
        r(dark, x, y + 1, 8, 1, .35)
      }
      for (const y of [7, h - 9]) {
        r(brass, x + 2, y, 3, 2)
        r(shade(brass, .4), x + 2, y, 3, 1, .7)
      }
    }
    r(brass, 8, h - 7, w - 16, 2)
    r(shade(brass, .35), 8, h - 7, w - 16, 1, .7)
    r(dark, 9, h - 5, w - 18, 1, .4)
    lamp(r, w >> 1, h - 13, 0xffab48)
  } else if (kind === 'coldBox') {
    face(r, 0, 0, w, h, 0x52757b, 6)
    r(shade(0x52757b, .3), 1, 1, w - 2, 2)
    r(shade(0x52757b, -.28), 2, 7, w - 4, 1, .5)
    r(shade(0x52757b, -.22), w - 4, 8, 2, h - 12, .5)
    // Inset door panel with beveled frame and handle shadow
    face(r, 3, 10, 29, 21, 0x799c9d, 2)
    r(shade(0x799c9d, .3), 4, 11, 27, 1, .65)
    r(dark, 5, 13, 24, 15, .3)
    r(0x86acab, 6, 14, 22, 13)
    r(shade(0x86acab, .25), 6, 14, 22, 1, .6)
    r(0xcbe5cd, 7, 15, 14, 2)
    r(shade(0xcbe5cd, .35), 7, 15, 14, 1, .5)
    r(dark, 7, 17, 14, 1, .3)
    r(dark, 29, 16, 2, 7)
    r(shade(0x799c9d, .3), 29, 16, 1, 7)
    r(dark, 33, 12, 2, 17, .28)
    for (let y = 16; y < 28; y += 3) {
      r(dark, 36, y, 10, 1)
      r(shade(0x52757b, .18), 36, y + 1, 10, 1, .55)
    }
    r(dark, 36, 9, 10, 5)
    r(shade(0x52757b, .25), 36, 9, 10, 1)
    r(0xc86f4b, 38, 10, 5, 3)
    r(ivory, 39, 10, 2, 1)
    r(ivory, 13, 23, 11, 1)
    for (let k = -3; k <= 3; k++) {
      r(ivory, 18 + k, 23 - k, 1, 1)
      r(ivory, 18 + k, 23 + k, 1, 1)
    }
    bouncePool(r, 12, h, 0x9fe6df, 12, 3, .14)
  } else if (kind === 'messTable') {
    for (const x of [3, w - 7]) {
      face(r, x, 12, 4, h - 12, wood, 2)
      r(shade(wood, .28), x, 12, 1, h - 12, .6)
      r(shade(wood, -.32), x + 3, 13, 1, h - 14, .6)
    }
    face(r, 0, 0, w, 17, wood, 10)
    r(shade(wood, .35), 2, 0, w - 4, 1, .7)
    r(shade(wood, -.3), 2, 16, w - 4, 1, .55)
    r(0xd67a60, 2, 1, w - 4, 10)
    r(shade(0xd67a60, .25), 2, 1, w - 4, 2, .55)
    r(shade(0xd67a60, -.25), 2, 10, w - 4, 1, .55)
    for (const x of [4, w - 7]) {
      r(ivory, x, 1, 3, 10)
      r(shade(ivory, .2), x, 1, 1, 10)
      r(shade(ivory, -.22), x + 2, 2, 1, 9)
    }
    for (const x of [12, 40]) {
      r(dark, x - 5, 9, 12, 2, .3)
      disk(r, 0x7f4943, x, 7, 6, 3)
      disk(r, 0xa66758, x, 6, 4, 2)
      r(shade(ivory, .3), x - 3, 5, 5, 1, .6)
      r(ivory, x + 7, 4, 1, 5)
      r(dark, x + 8, 5, 1, 4, .35)
    }
    bouncePool(r, 26, 14, 0xfbbf5d, 14, 3, .2)
    lamp(r, 26, 4, 0xfbbf5d)
  } else if (kind === 'bell') {
    face(r, 0, 27, w, h - 27, wood, 3)
    r(shade(wood, .25), 2, 27, w - 4, 1, .55)
    for (const x of [4, w - 10]) {
      face(r, x, 0, 6, 30, wood, 3)
      r(shade(wood, .3), x + 1, 1, 1, 26, .55)
      r(shade(wood, -.3), x + 4, 2, 1, 27, .55)
    }
    face(r, 1, 0, w - 2, 6, wood, 2)
    r(shade(wood, .35), 3, 0, w - 6, 1)
    r(dark, 3, 6, w - 6, 2, .32)
    const mid = w / 2
    r(dark, mid - 1, 5, 3, 20)
    // Bell body: left wrap highlight, right shade, rim bevel and lower bounce
    disk(r, shade(brass, -.25), mid, 14, 9, 8)
    disk(r, brass, mid, 14, 8, 7)
    disk(r, shade(brass, .35), mid - 2, 12, 5, 4, .6)
    r(brass, mid - 8, 14, 16, 5)
    r(shade(brass, -.35), mid + 4, 10, 4, 9, .45)
    r(shade(brass, .4), mid - 7, 10, 2, 7, .5)
    r(0xf4bc70, mid - 10, 19, 20, 2)
    r(shade(0xf4bc70, .35), mid - 10, 19, 20, 1)
    r(ivory, mid - 5, 10, 2, 7)
    r(0x71443b, mid - 10, 21, 20, 1)
    r(dark, mid - 9, 22, 18, 1, .35)
    disk(r, ivory, mid, 23, 2, 2)
    r(0xdf7564, mid + 10, 7, 2, 11)
    r(shade(0xdf7564, .35), mid + 10, 7, 1, 11, .6)
    bouncePool(r, mid, h, 0xfbbf5d, 14, 3, .16)
  } else if (kind === 'chalkboard') {
    face(r, 0, 0, w, h, wood, 2)
    r(shade(wood, .34), 2, 0, w - 4, 1)
    r(shade(wood, -.3), 2, 4, w - 4, 1, .45)
    r(0x334746, 4, 4, w - 8, h - 9)
    r(dark, 4, 4, w - 8, 2, .45)
    r(dark, 4, 4, 2, h - 9, .38)
    r(shade(0x334746, .16), w - 6, 6, 2, h - 11, .35)
    r(shade(0x334746, -.2), 4, h - 7, w - 8, 2, .45)
    for (let i = 0; i < 5; i++) {
      const x = 7 + i % 2, y = 7 + i * 2
      r(i ? 0x91ac98 : ivory, x, y, 9 + (i * 17) % 29, 1)
      r(dark, x, y + 1, 9 + (i * 17) % 29, 1, .25)
    }
    r(ivory, w - 16, 10, 5, 1)
    r(dark, w - 16, 11, 5, 1, .3)
    r(0xc78f82, w - 14, 9, 1, 3)
    r(ivory, w - 11, h - 4, 5, 1)
    r(shade(ivory, -.3), w - 11, h - 3, 5, 1, .5)
  } else if (kind === 'anvil') {
    face(r, 5, 10, w - 10, h - 10, wood, 3)
    // Stump: sunlit cut top, bark grooves, iron mount shadow
    r(shade(wood, .22), 9, 9, w - 18, 2)
    r(shade(wood, .38), 10, 9, w - 20, 1, .55)
    for (let x = 9; x < w - 12; x += 7) r(shade(wood, -.3), x, 12, 1, h - 17, .5)
    r(dark, 7, 13, 2, h - 17, .3)
    r(dark, 6, 13, 1, h - 17, .18)
    // Anvil: lit face, shaded flanks, horn bevel and waist shadow
    r(dark, 0, 3, w, 5)
    r(dark, 1, 7, w - 2, 2, .45)
    r(0xa59ea5, 1, 3, w - 2, 1)
    r(shade(0xa59ea5, .35), 2, 3, w - 8, 1, .6)
    r(0x8a8490, 2, 5, w - 5, 2)
    r(0x676274, 3, 4, w - 6, 3)
    r(shade(0x676274, .28), 4, 4, w - 10, 1, .55)
    r(shade(0x676274, -.3), w - 6, 4, 3, 3, .55)
    r(0x726775, 8, 7, w - 16, 4)
    r(shade(0x726775, .25), 9, 7, w - 18, 1, .5)
    r(dark, 6, 11, w - 12, 2)
    r(dark, 6, 11, w - 12, 1, .4)
  } else if (kind === 'barrel') {
    face(r, 1, 1, w - 2, h - 1, wood, 3)
    // Staved cylinder: left highlight, right wrap shade, stave grooves
    r(shade(wood, .3), 4, 2, w - 8, 2)
    r(shade(wood, .15), 5, 2, w - 12, 1, .7)
    r(shade(wood, .22), 2, 4, 3, h - 8, .55)
    r(shade(wood, -.28), w - 5, 4, 3, h - 8, .5)
    for (let x = 4; x < w - 2; x += 4) {
      r(0x69464a, x, 5, 1, h - 8)
      r(shade(wood, .18), x + 1, 5, 1, Math.max(1, h - 10), .35)
    }
    for (const y of [5, h - 6]) {
      r(dark, 1, y + 2, w - 2, 1, .3)
      r(0x4e485a, 1, y, w - 2, 2)
      r(0x8d8490, 2, y, w - 4, 1)
      r(shade(0x8d8490, .35), 3, y, Math.max(1, w - 10), 1, .55)
    }
    r(dark, 2, 8, w - 4, 1, .3)
  } else if (kind === 'crate') {
    face(r, 0, 0, w, h, wood, 5)
    r(shade(wood, .34), 2, 0, w - 4, 1, .6)
    r(shade(wood, -.28), 2, 4, w - 4, 1, .45)
    r(0x60424b, 3, 8, w - 6, Math.max(1, h - 12))
    r(dark, 3, 8, w - 6, 2, .45)
    r(dark, 3, 8, 2, Math.max(1, h - 12), .32)
    for (let x = 6; x < w - 4; x += 5) {
      r(0x79554f, x, 8, 1, Math.max(1, h - 12))
      r(shade(wood, .16), x + 1, 8, 1, Math.max(1, h - 14), .35)
    }
    const braceDy = Math.max(1, h - 11)
    for (let y = 8; y < h - 4; y++) {
      const bx = 4 + Math.floor((y - 8) * (w - 9) / braceDy)
      r(dark, bx + 1, y + 1, 4, 1, .22)
      r(0xbe8c6b, bx, y, 3, 1)
      r(shade(0xbe8c6b, .35), bx, y, 2, 1, .55)
    }
    for (const [cx, cy] of [[1, 1], [w - 4, 1], [1, h - 5], [w - 4, h - 5]] as const) {
      r(0x4d4658, cx, cy, 3, 4)
      r(shade(0x4d4658, .3), cx, cy, 3, 1)
      r(dark, cx + 1, cy + 2, 1, 1, .7)
    }
    r(shade(ivory, -.25), w - 11, 3, 7, 3, .4)
    r(ivory, w - 10, 2, 6, 2)
    r(shade(ivory, .35), w - 10, 2, 6, 1, .5)
  } else {
    const workshop = kind === 'bench'
    const top = workshop ? 0x6a6579 : wood
    face(r, 0, 2, w, h - 2, top, 9)
    // Counter/bench top: sunlit north lip, shaded front edge, plank seams
    r(shade(top, .34), 2, 2, w - 4, 1, .65)
    r(shade(top, -.3), 2, 11, w - 4, 1, .5)
    r(shade(top, .16), 3, 3, w - 6, 1, .35)
    for (let x = 8; x < w - 8; x += 14) r(shade(top, -.18), x, 4, 1, 7, .35)
    r(dark, 2, 14, w - 4, 1, .28)
    for (let x = 4; x < w - 6; x += 10) {
      // Drawer fronts with recessed AO, beveled lip and handle highlight
      r(dark, x, h - 10, 8, 5, .35)
      r(shade(top, -.22), x, h - 10, 8, 5)
      r(shade(top, .12), x, h - 10, 8, 1, .55)
      r(dark, x + 1, h - 9, 6, 1, .35)
      r(brass, x + 3, h - 9, 2, 1)
      r(shade(brass, .4), x + 3, h - 9, 1, 1, .6)
    }
    details(6, 4, workshop ? 5 : 3)
    face(r, w - 18, 1, 13, 10, kind === 'counter' ? 0x97736e : 0x586d75, 2)
    r(kind === 'counter' ? shade(0x97736e, .3) : shade(0x586d75, .3), w - 17, 1, 11, 1, .6)
    r(workshop ? cyan : ivory, w - 15, 4, 7, 3)
    r(shade(workshop ? cyan : ivory, .4), w - 15, 4, 7, 1, .6)
    r(dark, w - 15, 6, 7, 1, .4)
    bouncePool(r, w - 12, 12, workshop ? cyan : 0xffd089, 8, 2, .14)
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
