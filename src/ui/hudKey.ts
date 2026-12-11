import type { State } from '../systems/state'

// Position only needs enough precision for the low-resolution minimap. Coarser
// movement steps avoid repainting/uploading the full-screen HUD canvas several
// times per second while the player is simply walking.
const POSITION_STEP = 64

export function hudKey(s: State, includePosition = true) {
  const { x, y, time, ...rest } = s
  return JSON.stringify([
    rest,
    includePosition ? Math.floor(x / POSITION_STEP) : 0,
    includePosition ? Math.floor(y / POSITION_STEP) : 0,
    Math.floor(time / 10),
  ])
}
