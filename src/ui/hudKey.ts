import { TILE, type State } from '../systems/state'
import { zoneAt } from '../data/world'

// Walking position is rendered by the minimap marker overlay. The structural
// HUD only needs to repaint when the player crosses into another zone.
export function hudKey(s: State) {
  const { x, y, time, ...rest } = s
  return JSON.stringify([
    rest,
    zoneAt(Math.floor(x / TILE), Math.floor(y / TILE)),
    Math.floor(time / 30),
  ])
}
