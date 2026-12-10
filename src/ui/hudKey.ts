import type { State } from '../systems/state'

// One minimap pixel represents roughly eight world pixels at typical HUD sizes,
// so finer movement cannot change the rendered minimap marker.
const POSITION_STEP = 8

export function hudKey(s: State) {
  const { x, y, time, ...rest } = s
  return JSON.stringify([
    rest,
    Math.floor(x / POSITION_STEP),
    Math.floor(y / POSITION_STEP),
    Math.floor(time / 10),
  ])
}
