import { TILE, travelDestinations, travelRoutePreview, type State } from '../systems/state'
import { zoneAt } from '../data/world'
import { weatherAt } from '../systems/weather'

// Walking position and clock time are rendered by small overlay objects. The
// structural HUD repaints only when a visible zone, weather or route-preview
// value actually changes.
export function hudKey(s: State) {
  const { x, y, time, ...rest } = s
  const zone = zoneAt(Math.floor(x / TILE), Math.floor(y / TILE))
  return JSON.stringify([
    rest,
    zone,
    weatherAt(zone, s.day, time).kind,
    travelDestinations(s).map(destination => {
      const preview = travelRoutePreview(s, destination)
      return preview && [preview.weather, preview.careReady, preview.careActive, preview.cacheOpen]
    }),
  ])
}
