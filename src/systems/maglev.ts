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

// Arc distance of the siding platform along the line: the junction at (7,31) is
// 48+80 px in, the colony station turn at (34,31) adds 27 tiles, then 35 tiles to x69.
const SIDING_ARC = 48 + 80 + 27 * TILE + 35 * TILE

type TimelineBit =
  | { kind: 'dwell', arc: number, start: number, end: number, angle: number }
  | { kind: 'glide', fromArc: number, toArc: number, start: number, end: number, outbound: boolean }

// Build the round-trip timeline: the capsule dwells at each endpoint and, when the
// siding platform is live, pauses there in both directions like a real local service.
function buildTimeline(siding: boolean) {
  const bits: TimelineBit[] = []
  let t = 0
  const dwell = (arc: number, angle: number) => {
    bits.push({ kind: 'dwell', arc, start: t, end: t + DWELL, angle })
    t += DWELL
  }
  const glide = (fromArc: number, toArc: number, outbound: boolean) => {
    const dur = Math.abs(toArc - fromArc) / SPEED
    bits.push({ kind: 'glide', fromArc, toArc, start: t, end: t + dur, outbound })
    t += dur
  }
  // starts docked at eastreach (arc LINE), outbound toward the terminus (arc 0)
  dwell(LINE, 180)
  if (siding) {
    glide(LINE, SIDING_ARC, false)
    dwell(SIDING_ARC, 180)
    glide(SIDING_ARC, 0, false)
  } else {
    glide(LINE, 0, false)
  }
  dwell(0, 0)
  if (siding) {
    glide(0, SIDING_ARC, true)
    dwell(SIDING_ARC, 0)
    glide(SIDING_ARC, LINE, true)
  } else {
    glide(0, LINE, true)
  }
  return { bits, period: t }
}

const TIMELINE_PLAIN = buildTimeline(false)
const TIMELINE_SIDING = buildTimeline(true)

// Deterministic capsule pose for a time in seconds. The capsule starts docked
// at Eastreach, glides to the terminus, dwells, and returns—pausing at the
// siding platform in both directions once the tollkeepers' platform is live.
export function capsulePose(time: number, siding = false): { x: number, y: number, angle: number, moving: boolean } {
  const { bits, period } = siding ? TIMELINE_SIDING : TIMELINE_PLAIN
  const t = ((time % period) + period) % period
  for (const bit of bits) {
    if (t >= bit.end) continue
    if (bit.kind === 'dwell') {
      const pose = poseAt(bit.arc, bit.angle === 0)
      return { x: pose.x, y: pose.y, angle: bit.angle, moving: false }
    }
    const span = bit.end - bit.start
    const arc = bit.fromArc + (bit.toArc - bit.fromArc) * ((t - bit.start) / span)
    const pose = poseAt(arc, bit.outbound)
    return { ...pose, moving: true }
  }
  const end = WAYPOINTS[WAYPOINTS.length - 1]
  return { x: end[0], y: end[1], angle: 180, moving: false }
}
