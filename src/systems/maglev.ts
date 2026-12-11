import { TILE } from './state'

// Waypoints of the powered Glassline line in pixel centers, from the terminus
// platform through the colony station to the Eastreach halt. The capsule glides along these and pauses
// at each end.
const WAYPOINTS: ReadonlyArray<readonly [number, number]> = [
  [4, 26],
  [7, 26],
  [7, 31],
  [34, 31],
  [100, 31],
].map(([tx, ty]) => [tx * TILE + TILE / 2, ty * TILE + TILE / 2] as const)

const SPEED = 42 // pixels per second, a slow steady glide
const DWELL = 6 // seconds paused at each platform

const SEGMENTS: { x0: number, y0: number, x1: number, y1: number, len: number }[] = []
for (let i = 0; i < WAYPOINTS.length - 1; i++) {
  const [x0, y0] = WAYPOINTS[i]
  const [x1, y1] = WAYPOINTS[i + 1]
  SEGMENTS.push({ x0, y0, x1, y1, len: Math.hypot(x1 - x0, y1 - y0) })
}
const LINE = SEGMENTS.reduce((sum, s) => sum + s.len, 0)
const TRAVEL = LINE / SPEED
// One leg of travel plus dwell; a full loop out and back.
export const CAPSULE_LEG = TRAVEL + DWELL
export const CAPSULE_PERIOD = CAPSULE_LEG * 2

// Pose at an arc distance along the line, measured from the terminus.
function poseAt(distance: number, outbound: boolean): { x: number, y: number, angle: number } {
  let remaining = Math.min(Math.max(distance, 0), LINE)
  for (const seg of SEGMENTS) {
    if (remaining <= seg.len) {
      const t = remaining / seg.len
      const base = Math.atan2(seg.y1 - seg.y0, seg.x1 - seg.x0) * 180 / Math.PI
      return {
        x: seg.x0 + (seg.x1 - seg.x0) * t,
        y: seg.y0 + (seg.y1 - seg.y0) * t,
        angle: base + (outbound ? 0 : 180),
      }
    }
    remaining -= seg.len
  }
  const end = WAYPOINTS[WAYPOINTS.length - 1]
  return { x: end[0], y: end[1], angle: outbound ? 0 : 180 }
}

// Deterministic capsule pose for a time in seconds. The capsule starts docked
// at the colony station, glides out to the terminus, dwells, and returns.
export function capsulePose(time: number): { x: number, y: number, angle: number, moving: boolean } {
  const t = ((time % CAPSULE_PERIOD) + CAPSULE_PERIOD) % CAPSULE_PERIOD
  if (t < DWELL) {
    const [x, y] = WAYPOINTS[WAYPOINTS.length - 1]
    return { x, y, angle: 180, moving: false }
  }
  if (t < CAPSULE_LEG) {
    // outbound: colony (arc LINE) to terminus (arc 0)
    const distance = LINE - (t - DWELL) * SPEED
    const pose = poseAt(distance, false)
    return { ...pose, moving: true }
  }
  if (t < CAPSULE_LEG + DWELL) {
    const [x, y] = WAYPOINTS[0]
    return { x, y, angle: 0, moving: false }
  }
  // inbound: terminus to colony
  const distance = (t - CAPSULE_LEG - DWELL) * SPEED
  const pose = poseAt(distance, true)
  return { ...pose, moving: true }
}
