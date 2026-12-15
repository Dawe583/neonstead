import { INTERIORS, ROOM_EXIT, type InteriorId } from '../data/interiors'
import { interiorTarget, nearbyInterior } from './interiors'
import { actionLabel, nightLineOpen, type Action, type Point, type State } from './state'

export type FieldPrompt = { key: string; label: string }
type FieldAction = FieldPrompt & (
  | { kind: 'enter'; id: InteriorId }
  | { kind: 'exit' }
  | { kind: 'station'; id: InteriorId; action: Action }
  | { kind: 'outside'; target: Action & Point }
)

// The player must get the action that was advertised when the press began.
// Include the label for state changes (recruit → talk), and a location for
// identical labels on different wrecks, doors or indoor stations.
export function fieldAction(s: State, room?: { id: InteriorId; point: Point }, target?: Action & Point): FieldAction | undefined {
  if (room) {
    const { id, point } = room
    if (Math.abs(point.x - ROOM_EXIT.x) <= 13 && point.y >= ROOM_EXIT.y - 13) {
      return { kind: 'exit', key: 'exit:' + id, label: 'Leave ' + INTERIORS[id].name }
    }
    const station = interiorTarget(id, point)
    if (!station) return
    // A check of an empty charger must not become a purchase on release.
    if (station.action.type === 'galley' && station.action.id === 'box' && s.caravan.requests.tobin === 'accepted' && s.inventory.circuit) {
      const action = { type: 'galley' as const, id: 'fit' as const, x: s.x, y: s.y, day: s.day }
      const label = actionLabel(s, action)
      return { kind: 'station', id, action, label, key: `station:${id}:${station.x},${station.y}:${label}:${s.day}` }
    }
    const sharesTune = station.action.type === 'tune' && nightLineOpen(s)
    const label = sharesTune ? actionLabel(s, station.action) : station.label ?? actionLabel(s, station.action)
    const key = `station:${id}:${station.x},${station.y}:${label}`
    return { kind: 'station', id, action: station.action, label, key: sharesTune ? key + ':' + s.day : key }
  }
  const id = nearbyInterior(s)
  if (id) return { kind: 'enter', id, key: 'enter:' + id, label: 'Enter ' + INTERIORS[id].name }
  if (!target) return
  const label = actionLabel(s, target)
  const key = `${target.type}:${target.x},${target.y}:${label}`
  return { kind: 'outside', target, label, key: target.type === 'night-line' || target.type === 'sled' ? key + ':' + target.day : key }
}
