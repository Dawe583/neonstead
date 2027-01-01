import { CARAVAN_SETTLERS } from '../data/caravan'
import { CREW, STRUCTURES, type Structure } from '../data/colony'
import { newState, world, type State } from '../systems/state'

/**
 * Rich in-memory colony used by `?preview=1` for visual development and
 * screenshots. It is NEVER saved: the controller marks the session preview
 * and skips persistence. Positions stay on real data coordinates.
 */
export function createPreviewState(): State {
  const s = newState()
  const allStructures = Object.keys(STRUCTURES) as Structure[]
  s.structures = [...allStructures]
  s.upgrades = { habitat: 3, condenser: 2, relay: 3, refinery: 2, observatory: 2, greenhouse: 2, maglev: 2, lodge: 2 }
  s.crew = { kael: 120, nova: 180, lyra: 90, jax: 60 }
  s.caravan.arrived = true
  s.caravan.requests = { mira: 'done', tobin: 'done', ila: 'done' }
  s.decorations = ['waylights', 'memoryBench', 'signalBanner', 'beaconWindchime']
  s.inventory = { alloy: 24, circuit: 12, seed: 6, crop: 8, emberSeed: 3, emberRoot: 4 }
  s.energy = 14
  s.xp = 240
  s.day = 3
  // Late golden hour for long shadows (minutes after midnight).
  s.time = 17 * 60 + 20
  s.story = 'epilogue'
  s.discovered = ['flats', 'ruins', 'dunes', 'canopy', 'coast', 'strand']
  // Stand the player in the colony square, south of the habitat row.
  const spot = world({ x: 47, y: 33 })
  s.x = spot.x
  s.y = spot.y
  // Keep crew/settler anchors referenced so tree-shaking keeps data used.
  void CREW
  void CARAVAN_SETTLERS
  return s
}
