import { INTERIORS, ROOM_EXIT, ROOM_SIZE, interiorIds } from '../data/interiors'
import type { InteriorId, Station } from '../data/interiors'
import { galleyOpen, structureTier, world } from './state'
import type { Point, State } from './state'
import { watchroomOpen } from './watchroom'

export function exteriorDoor(id: InteriorId) {
  const { exterior, doorX } = INTERIORS[id]
  const { x, y } = world(exterior)
  return { x: x + doorX, y: y + 9 }
}

export function enteringInterior(s: State, before: Point) {
  // Nine is on the crossing road. Enter only by explicit action.
  return findDoor(s, (door, id) => id !== 'watchroom' && before.y > door.y && s.y <= door.y && Math.abs(s.x - door.x) <= 5)
}

export function nearbyInterior(s: State) {
  // Include the wall at -1, but not the storm locker’s 27-pixel radius.
  return findDoor(s, (door, id) => (id === 'watchroom'
    ? s.y >= door.y - 1 && s.y <= door.y + 11
    : s.y >= door.y && s.y <= door.y + 14) && Math.abs(s.x - door.x) <= 8)
}

export function interiorOpen(s: State, id: InteriorId) {
  if (id === 'watchroom') return watchroomOpen(s)
  return id === 'galley' ? galleyOpen(s) : id === 'lantern' || structureTier(s, id) > 0
}

function findDoor(s: State, match: (door: Point, id: InteriorId) => boolean) {
  return interiorIds.find(id => interiorOpen(s, id) && match(exteriorDoor(id), id))
}

export function leavingInterior(point: Point) {
  return point.y >= ROOM_EXIT.y && Math.abs(point.x - ROOM_EXIT.x) <= 9
}

export function canOccupyInterior(id: InteriorId, x: number, y: number) {
  return x >= 16 && x <= ROOM_SIZE.width - 16 && y >= 45
    && (y <= 165 || (y <= ROOM_SIZE.height && Math.abs(x - ROOM_EXIT.x) <= 9))
    && !INTERIORS[id].furnishings.some(f => x > f.x - 3 && x < f.x + f.w + 3 && y > f.y + 4 && y < f.y + f.h)
}

export function interiorTarget(id: InteriorId, point: Point): Station | undefined {
  return INTERIORS[id].stations.find(station => Math.hypot(station.x - point.x, station.y - point.y) < 18)
}
