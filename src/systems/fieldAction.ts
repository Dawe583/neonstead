import { INTERIORS, ROOM_EXIT, type InteriorId } from '../data/interiors'
import { interiorTarget, nearbyInterior } from './interiors'
import { actionLabel, galleyOpen, nightLineOpen, rowedRecorded, sledsOpen, type Action, type Point, type State } from './state'
import { watchAction, type Watch, type WatchAction } from './watchroom'

// Both the supper invitation and the courier shift belong to this visit, not the save.
export type RoomVisit = { id: InteriorId; point: Point; supper?: 'join' | 'six'; watch?: Watch }
export const SUPPER_SEAT = { x: 190, y: 154 }

export type FieldPrompt = { key: string; label: string }
type FieldAction = FieldPrompt & (
  | { kind: 'enter'; id: InteriorId }
  | { kind: 'exit' }
  | WatchAction
  | { kind: 'supper'; line: string; next?: 'six' }
  | { kind: 'station'; id: InteriorId; action: Action }
  | { kind: 'outside'; target: Action & Point }
)

function supperAction(s: State, room: RoomVisit): FieldAction | undefined {
  if (room.id !== 'galley' || !room.supper || !galleyOpen(s) || s.caravan.requests.tobin !== 'done') return
  if (Math.hypot(room.point.x - SUPPER_SEAT.x, room.point.y - SUPPER_SEAT.y) >= 18) return

  const ledger = sledsOpen(s) && rowedRecorded(s)
  const home = ledger && s.sites.mirrorbell === 'recovered'
  if (room.supper === 'six') {
    if (!home) return
    return {
      kind: 'supper', key: 'supper:six', label: 'Say “Six!”',
      line: '“Six!” Tobin takes seven. Nova takes eight. Mira’s voice crackles through the radio. “Nine.” She turns a page. “There. That’s a roll call I can live with.”',
    }
  }
  const line = home
    ? 'You pull up a chair. Nova plays back the Mirrorbell. Over the radio, Ila starts her mother’s count. “One, two, three, four, five…” Nova slides the mic to you.'
    : ledger
      ? 'You pull up a chair. Nova traces the nine names. “Did anyone call them home?” Tobin taps the map. “The Mirrorbell still can.” He marks the way in your journal.'
      : 'You pull up a chair. Nova reaches for the kitchen timer. “Five minutes?” you ask. “I was going to set it for ten.” She puts it back in the drawer.'
  return { kind: 'supper', key: 'supper:join', label: 'Join Nova', line, next: home ? 'six' : undefined }
}

// The player must get the action that was advertised when the press began.
// Include the label for state changes (recruit → talk), and a location for
// identical labels on different wrecks, doors or indoor stations.
export function fieldAction(s: State, room?: RoomVisit, target?: Action & Point): FieldAction | undefined {
  if (room) {
    const { id, point } = room
    if (Math.abs(point.x - ROOM_EXIT.x) <= 13 && point.y >= ROOM_EXIT.y - 13) {
      return { kind: 'exit', key: 'exit:' + id, label: 'Leave ' + INTERIORS[id].name }
    }
    const station = interiorTarget(id, point)
    if (!station) return supperAction(s, room)
    if (station.action.type === 'watch') return watchAction(s, station.action.id, room.watch)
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
  return { kind: 'outside', target, label, key: target.type === 'shore-survey' ? key + ':' + target.stamp
    : target.type === 'night-line' || target.type === 'sled' ? key + ':' + target.day : key }
}
