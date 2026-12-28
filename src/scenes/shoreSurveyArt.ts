import { footwayOpen, footwayTiles, isFootwayTile, SHORE_STATION, shoreAvailable, shoreNotch, shoreProgress } from '../systems/shoreSurvey'
import { TILE, world, type State } from '../systems/state'
import { shade, type Ink } from './pixels'

const shadow = 0x292434
const iron = 0x424858
const planks = 0x8c5a51
const edge = 0xc98e69
const light = 0xffe6b4
const chalk = 0xb5e7de

/** Bounded pixel ellipse for contact AO and warm light pools (integer rects, clamped alpha). */
function pool(r: Ink, cx: number, cy: number, rx: number, ry: number, color: number, alpha: number) {
  for (let row = -ry; row <= ry; row++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (row / (ry + .5)) ** 2)))
    if (half > 1 && alpha > 0.01) r(color, cx - half, cy + row, half * 2, 1, alpha)
  }
}

/** Append to the visible world fixtures at the same depth as the existing signs and doors. */
export function drawShoreSurvey(r: Ink, s: State) {
  if (!shoreAvailable(s)) return
  const progress = shoreProgress(s)
  if (s.shoreSurvey !== undefined && !progress) return
  if (footwayOpen(s)) {
    for (const p of footwayTiles) {
      const x = p.x * TILE, y = p.y * TILE
      // Raised plank tile: full bed, sunlit north lip, shaded south face and contact AO.
      r(shadow, x, y, TILE, TILE)
      r(planks, x + 1, y + 1, 15, 13)
      r(shade(planks, .3), x + 1, y + 1, 15, 1)
      r(edge, x + 1, y + 2, 15, 1)
      for (let k = 4; k < 12; k += 3) {
        r(shade(planks, -.28), x + 2, y + k, 13, 1, .55)
        r(shade(planks, .12), x + 2, y + k + 1, 13, 1, .35)
      }
      r(shade(planks, .18), x + 3, y + 6, 9 + (p.y % 4), 1, .5)
      r(0x584250, x, y + 7, 16, 1)
      r(0xa67259, x + 2, y + 9, 10 + (p.y % 3), 1)
      r(shade(planks, -.4), x + 14, y + 2, 1, 11, .55)
      r(0x68444a, x + 1, y + 13, 15, 1)
      r(shadow, x + 1, y + 14, 14, 2, .34)
      // Nail heads catch the north-west sun on the upper-left plank corners.
      r(shade(edge, .35), x + 3, y + 3, 1, 1, .75)
      r(shade(edge, .2), x + 12, y + 10, 1, 1, .55)
      if (!isFootwayTile(p.x - 1, p.y)) {
        // Low piles mark the water edge without drawing an invisible wall across either exit.
        r(shade(iron, .38), x, y + 1, 1, 10)
        r(iron, x, y + 1, 2, 11)
        r(shade(iron, -.32), x + 1, y + 2, 1, 9)
        r(shade(edge, .3), x, y + 1, 2, 1)
        r(edge, x, y + 1, 2, 1, .65)
        r(shadow, x + 2, y + 11, 4, 2, .36)
        r(shadow, x, y + 12, 6, 2, .22)
        r(0x7d9b9a, x, y + 13, 5, 1, .18)
      }
    }
    const sign = world(SHORE_STATION.sign)
    // Signpost: grounded AO, sunlit west edge, shaded east face and cast shadow.
    pool(r, sign.x, sign.y + 1, 8, 2, shadow, .34)
    r(shadow, sign.x + 2, sign.y - 10, 5, 2, .26)
    r(shadow, sign.x - 1, sign.y - 12, 3, 14)
    r(planks, sign.x, sign.y - 11, 1, 12)
    r(shade(planks, .34), sign.x - 1, sign.y - 10, 1, 10, .7)
    r(shade(planks, -.36), sign.x + 1, sign.y - 9, 1, 10, .6)
    if (progress?.stage === 'signed' || progress?.stage === 'done') {
      r(shadow, sign.x - 6, sign.y - 12, 13, 8, .32)
      r(iron, sign.x - 6, sign.y - 13, 12, 7)
      r(shade(iron, .34), sign.x - 6, sign.y - 13, 12, 1)
      r(shadow, sign.x - 6, sign.y - 7, 12, 1, .45)
      r(chalk, sign.x - 4, sign.y - 10, 8, 1)
      r(chalk, sign.x - 3, sign.y - 11, 2, 3)
      r(chalk, sign.x + 2, sign.y - 11, 2, 3)
      r(shade(chalk, .35), sign.x - 3, sign.y - 11, 1, 2, .55)
    } else {
      r(shadow, sign.x - 3, sign.y - 10, 8, 2, .28)
      r(edge, sign.x - 3, sign.y - 12, 7, 2)
      r(shade(edge, .35), sign.x - 3, sign.y - 12, 7, 1)
      r(shade(edge, -.32), sign.x - 3, sign.y - 11, 7, 1, .55)
    }
  }
  const keeper = world(SHORE_STATION.keeper)
  // Renn's canvas coat, cap and chalk bench stay on the original dry shelf.
  pool(r, keeper.x, keeper.y + 3, 14, 3, shadow, .32)
  r(shadow, keeper.x - 9, keeper.y + 2, 23, 3, .65)
  r(shadow, keeper.x + 8, keeper.y + 2, 7, 2, .35)
  r(shadow, keeper.x - 5, keeper.y - 21, 10, 22)
  r(0xb78a6d, keeper.x - 3, keeper.y - 18, 6, 5)
  r(shade(0xb78a6d, .28), keeper.x - 3, keeper.y - 18, 3, 1)
  r(shade(0xb78a6d, -.3), keeper.x + 1, keeper.y - 16, 2, 3, .55)
  r(iron, keeper.x - 5, keeper.y - 22, 10, 4)
  r(shade(iron, .32), keeper.x - 5, keeper.y - 22, 10, 1)
  r(shade(iron, -.34), keeper.x - 5, keeper.y - 19, 10, 1, .55)
  r(chalk, keeper.x - 3, keeper.y - 20, 7, 1)
  r(0x587478, keeper.x - 4, keeper.y - 13, 8, 10)
  r(shade(0x587478, .3), keeper.x - 4, keeper.y - 13, 1, 9, .6)
  r(shade(0x587478, -.34), keeper.x + 3, keeper.y - 12, 1, 9, .55)
  r(0x7f9a93, keeper.x - 3, keeper.y - 12, 2, 8)
  r(edge, keeper.x - 3, keeper.y - 8, 7, 1)
  r(shade(edge, .3), keeper.x - 3, keeper.y - 8, 7, 1, .45)
  r(iron, keeper.x - 3, keeper.y - 3, 2, 4)
  r(iron, keeper.x + 1, keeper.y - 3, 2, 4)
  r(shadow, keeper.x - 3, keeper.y + 1, 7, 1, .35)
  // Chalk bench: sunlit top, shaded legs, lamp bounce and bracket shadow.
  pool(r, keeper.x + 11, keeper.y - 1, 12, 3, light, .1)
  r(shadow, keeper.x + 6, keeper.y - 5, 11, 7)
  r(shadow, keeper.x + 8, keeper.y + 2, 10, 2, .35)
  r(planks, keeper.x + 6, keeper.y - 5, 11, 2)
  r(shade(planks, .32), keeper.x + 6, keeper.y - 5, 11, 1)
  r(shade(planks, -.35), keeper.x + 6, keeper.y - 4, 11, 1, .65)
  r(iron, keeper.x + 7, keeper.y - 3, 1, 5, .9)
  r(iron, keeper.x + 15, keeper.y - 3, 1, 5, .9)
  r(shade(iron, .3), keeper.x + 7, keeper.y - 3, 1, 5, .7)
  r(light, keeper.x + 9, keeper.y - 7, 5, 2)
  r(shade(light, .25), keeper.x + 9, keeper.y - 7, 5, 1)
  r(0x8a6a50, keeper.x + 10, keeper.y - 6, 3, 1, .55)
  if (!progress) return

  const north = world(SHORE_STATION.datum)
  pool(r, north.x, north.y + 1, 8, 2, shadow, .34)
  r(shadow, north.x - 4, north.y - 7, 12, 2, .3)
  r(shadow, north.x - 7, north.y - 9, 14, 11)
  r(0x758087, north.x - 5, north.y - 8, 10, 8)
  r(0x99a4a8, north.x - 5, north.y - 8, 10, 1)
  r(shade(0x758087, -.38), north.x + 3, north.y - 7, 2, 7, .6)
  r(shade(0x758087, .2), north.x - 4, north.y - 5, 1, 4, .55)
  r(light, north.x - 5, north.y - 4, 10, 1)
  r(chalk, north.x - 1, north.y - 6, 3, 5)
  r(shade(chalk, .4), north.x - 1, north.y - 6, 1, 4, .65)

  const nail = world(SHORE_STATION.witness)
  pool(r, nail.x, nail.y + 1, 6, 2, shadow, .32)
  r(shadow, nail.x - 3, nail.y - 11, 6, 13)
  r(shadow, nail.x - 1, nail.y + 1, 6, 2, .3)
  r(iron, nail.x - 2, nail.y - 10, 3, 10)
  r(shade(iron, .35), nail.x - 2, nail.y - 10, 1, 9, .75)
  r(shade(iron, -.35), nail.x, nail.y - 9, 1, 9, .55)
  r(edge, nail.x - 5, nail.y - 4, 10, 2)
  r(shade(edge, .35), nail.x - 5, nail.y - 4, 10, 1, .7)
  r(shade(edge, -.32), nail.x - 5, nail.y - 3, 10, 1, .55)
  r(light, nail.x - 4, nail.y - 9, 2, 1)
  r(light, nail.x - 2, nail.y - 7, 2, 1)

  const gauge = world(SHORE_STATION.gauge)
  pool(r, gauge.x, gauge.y + 1, 7, 2, shadow, .34)
  pool(r, gauge.x, gauge.y + 1, 8, 3, chalk, .08)
  r(shadow, gauge.x - 1, gauge.y - 11, 8, 2, .27)
  r(shadow, gauge.x - 3, gauge.y - 14, 7, 16)
  r(0x64807d, gauge.x - 2, gauge.y - 12, 5, 12)
  r(shade(0x64807d, .35), gauge.x - 2, gauge.y - 12, 1, 11, .7)
  r(shade(0x64807d, -.38), gauge.x + 2, gauge.y - 11, 1, 11, .6)
  r(shade(0x64807d, .22), gauge.x - 2, gauge.y - 12, 5, 1)
  r(shadow, gauge.x - 1, gauge.y - 10, 6, 1, .3)
  for (let n = 0; n < 3; n++) r(n === 0 ? chalk : iron, gauge.x, gauge.y - 10 + n * 3, n === 0 ? 6 : 4, 1)
  r(shade(chalk, .4), gauge.x, gauge.y - 10, 2, 1, .7)

  const sight = world(SHORE_STATION.sight)
  pool(r, sight.x, sight.y + 2, 9, 2, shadow, .32)
  r(shadow, sight.x - 5, sight.y + 1, 11, 3, .65)
  r(shadow, sight.x - 1, sight.y - 13, 6, 15, .3)
  r(shadow, sight.x - 3, sight.y - 14, 7, 17)
  r(iron, sight.x - 2, sight.y - 13, 4, 15)
  r(shade(iron, .36), sight.x - 2, sight.y - 13, 1, 15)
  r(shade(iron, -.35), sight.x + 1, sight.y - 12, 1, 14, .65)
  r(shade(iron, .2), sight.x - 2, sight.y - 13, 4, 1)
  r(edge, sight.x - 1, sight.y - 8, 4, 4)
  r(shade(edge, .3), sight.x - 1, sight.y - 8, 4, 1)
  r(shade(edge, -.35), sight.x + 2, sight.y - 7, 1, 3, .6)
  r(light, sight.x - 1, sight.y - 7, 2, 2)
  // Three readable angles, even with all motion effects disabled.
  const notch = shoreNotch(s)
  for (let i = 0; i < 9; i++) {
    const ny = sight.y - 7 + (1 - notch) * Math.floor(i / 2)
    r(shadow, sight.x + i, ny + 1, 1, 2, .35)
    r(chalk, sight.x + i, ny, 1, 2)
    if (i === 0 || i === 8) r(shade(chalk, .35), sight.x + i, ny, 1, 1, .65)
  }
}
