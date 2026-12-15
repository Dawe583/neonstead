import { footwayOpen, footwayTiles, isFootwayTile, SHORE_STATION, shoreAvailable, shoreNotch, shoreProgress } from '../systems/shoreSurvey'
import { TILE, world, type State } from '../systems/state'
import type { Ink } from './pixels'

const shadow = 0x292434
const iron = 0x424858
const planks = 0x8c5a51
const edge = 0xc98e69
const light = 0xffe6b4
const chalk = 0xb5e7de

/** Append to the visible world fixtures at the same depth as the existing signs and doors. */
export function drawShoreSurvey(r: Ink, s: State) {
  if (!shoreAvailable(s)) return
  const progress = shoreProgress(s)
  if (s.shoreSurvey !== undefined && !progress) return
  if (footwayOpen(s)) {
    for (const p of footwayTiles) {
      const x = p.x * TILE, y = p.y * TILE
      r(shadow, x, y, TILE, TILE)
      r(planks, x + 1, y + 1, 15, 13)
      r(edge, x + 1, y + 2, 15, 1)
      r(0x584250, x, y + 7, 16, 1)
      r(0xa67259, x + 2, y + 9, 10 + (p.y % 3), 1)
      r(0x68444a, x + 1, y + 13, 15, 1)
      if (!isFootwayTile(p.x - 1, p.y)) {
        // Low piles mark the water edge without drawing an invisible wall across either exit.
        r(iron, x, y + 1, 2, 11)
        r(edge, x, y + 1, 2, 1)
      }
    }
    const sign = world(SHORE_STATION.sign)
    r(shadow, sign.x - 1, sign.y - 12, 3, 14)
    r(planks, sign.x, sign.y - 11, 1, 12)
    if (progress?.stage === 'signed' || progress?.stage === 'done') {
      r(iron, sign.x - 6, sign.y - 13, 12, 7)
      r(chalk, sign.x - 4, sign.y - 10, 8, 1)
      r(chalk, sign.x - 3, sign.y - 11, 2, 3)
      r(chalk, sign.x + 2, sign.y - 11, 2, 3)
    } else r(edge, sign.x - 3, sign.y - 12, 7, 2)
  }
  const keeper = world(SHORE_STATION.keeper)
  // Renn’s canvas coat, cap and chalk bench stay on the original dry shelf.
  r(shadow, keeper.x - 9, keeper.y + 2, 23, 3, .65)
  r(shadow, keeper.x - 5, keeper.y - 21, 10, 22)
  r(0xb78a6d, keeper.x - 3, keeper.y - 18, 6, 5)
  r(iron, keeper.x - 5, keeper.y - 22, 10, 4)
  r(chalk, keeper.x - 3, keeper.y - 20, 7, 1)
  r(0x587478, keeper.x - 4, keeper.y - 13, 8, 10)
  r(0x7f9a93, keeper.x - 3, keeper.y - 12, 2, 8)
  r(edge, keeper.x - 3, keeper.y - 8, 7, 1)
  r(iron, keeper.x - 3, keeper.y - 3, 2, 4)
  r(iron, keeper.x + 1, keeper.y - 3, 2, 4)
  r(shadow, keeper.x + 6, keeper.y - 5, 11, 7)
  r(planks, keeper.x + 6, keeper.y - 5, 11, 2)
  r(light, keeper.x + 9, keeper.y - 7, 5, 2)
  if (!progress) return

  const north = world(SHORE_STATION.datum)
  r(shadow, north.x - 7, north.y - 9, 14, 11)
  r(0x758087, north.x - 5, north.y - 8, 10, 8)
  r(light, north.x - 5, north.y - 4, 10, 1)
  r(chalk, north.x - 1, north.y - 6, 3, 5)

  const nail = world(SHORE_STATION.witness)
  r(shadow, nail.x - 3, nail.y - 11, 6, 13)
  r(iron, nail.x - 2, nail.y - 10, 3, 10)
  r(edge, nail.x - 5, nail.y - 4, 10, 2)
  r(light, nail.x - 4, nail.y - 9, 2, 1)
  r(light, nail.x - 2, nail.y - 7, 2, 1)

  const gauge = world(SHORE_STATION.gauge)
  r(shadow, gauge.x - 3, gauge.y - 14, 7, 16)
  r(0x64807d, gauge.x - 2, gauge.y - 12, 5, 12)
  for (let n = 0; n < 3; n++) r(n === 0 ? chalk : iron, gauge.x, gauge.y - 10 + n * 3, n === 0 ? 6 : 4, 1)

  const sight = world(SHORE_STATION.sight)
  r(shadow, sight.x - 5, sight.y + 1, 11, 3, .65)
  r(shadow, sight.x - 3, sight.y - 14, 7, 17)
  r(iron, sight.x - 2, sight.y - 13, 4, 15)
  r(edge, sight.x - 1, sight.y - 8, 4, 4)
  r(light, sight.x - 1, sight.y - 7, 2, 2)
  // Three readable angles, even with all motion effects disabled.
  const notch = shoreNotch(s)
  for (let i = 0; i < 9; i++) r(chalk, sight.x + i, sight.y - 7 + (1 - notch) * Math.floor(i / 2), 1, 2)
}
