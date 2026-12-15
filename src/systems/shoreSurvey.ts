import type { Point, State } from './state'

export const SHORE_STATION = {
  keeper: { x: 293, y: 109 }, datum: { x: 286, y: 98 }, witness: { x: 286, y: 107 },
  gauge: { x: 286, y: 112 }, sight: { x: 290, y: 111 }, sign: { x: 284, y: 104 },
  north: { x: 286, y: 100 }, south: { x: 286, y: 107 },
} as const

export const shoreMarks = [
  { id: 'datum', bit: 1, label: 'Sight the stone cut', line: 'The brass pin is still square with the cut in the stone. You mark this fixed line as zero.' },
  { id: 'witness', bit: 2, label: 'Check the witness nail', line: 'Two old screw holes show above the slipped bracket. The painted line is two marks below the fixed cut.' },
  { id: 'gauge', bit: 4, label: 'Compare the lower gauge', line: 'The bolted ring has not moved. Look across both fixed pins: their line meets the upper notch on the sight.' },
] as const
const ALL_MARKS = 7
const phases = ['aligned', 'open', 'signed', 'done'] as const
type Phase = typeof phases[number]
type ShoreProgress = { v: 1; stage: 'survey'; marks: number } | { v: 1; stage: Phase; marks: 7 }
type ShoreId = 'offer' | 'datum' | 'witness' | 'gauge' | 'turn' | 'check' | 'open' | 'sign' | 'finish'
export type ShoreAction = { type: 'shore-survey'; id: ShoreId; stamp: string; label: string } & Point

const notches = ['Lower', 'Middle', 'Upper'] as const
// Adjusting an unpinned sight is visit work, not a save operation.
const adjustments = new WeakMap<State, { notch: number; misses: number }>()

export const shoreAvailable = (s: State) => s.sites.verdantwall === 'recovered'

export function shoreProgress(s: State): ShoreProgress | undefined {
  if (!shoreAvailable(s)) return
  const value = s.shoreSurvey
  if (!value || typeof value !== 'object' || Array.isArray(value)) return
  const { v, stage, marks } = value as Record<string, unknown>
  if (v !== 1) return
  if (stage === 'survey' && typeof marks === 'number' && Number.isInteger(marks) && marks >= 0 && marks <= ALL_MARKS) return { v, stage, marks }
  if (typeof stage === 'string' && (phases as readonly string[]).includes(stage) && marks === ALL_MARKS) return { v, stage: stage as Phase, marks }
}

export function isFootwayTile(x: number, y: number) {
  return x >= 283 && x <= 285 && y >= 100 && y <= 107 && !(x === 285 && y >= 101 && y <= 103)
}

export const footwayTiles: ReadonlyArray<Point> = Array.from({ length: 8 }, (_, j) =>
  Array.from({ length: 3 }, (_, k) => ({ x: k + 283, y: j + 100 }))).flat().filter(p => isFootwayTile(p.x, p.y))

export function footwayOpen(s: State) {
  const stage = shoreProgress(s)?.stage
  return stage === 'open' || stage === 'signed' || stage === 'done'
}

export function shoreNotch(s: State) {
  const progress = shoreProgress(s)
  return progress && progress.stage !== 'survey' ? 2 : adjustments.get(s)?.notch ?? 0
}

export function shoreTargets(s: State, tile: Point): ShoreAction[] {
  if (!shoreAvailable(s)) return []
  const progress = shoreProgress(s)
  const adjustment = adjustments.get(s)
  const notch = adjustment?.notch ?? 0
  const stamp = `${progress?.stage ?? 'new'}:${progress?.marks ?? 0}:${notch}:${adjustment?.misses ?? 0}`
  const action = (id: ShoreId, position: Point, label: string): ShoreAction => ({ type: 'shore-survey', id, ...position, stamp, label })
  if (!progress) return s.shoreSurvey === undefined ? [action('offer', SHORE_STATION.keeper, 'Take the survey slate')] : []
  switch (progress.stage) {
    case 'survey':
      if (progress.marks === ALL_MARKS) return [
        action('turn', SHORE_STATION.sight, `Turn sight: ${notches[notch]} to ${notches[(notch + 1) % notches.length]}`),
        action('check', SHORE_STATION.keeper, `Check sight: ${notches[notch]}`),
      ]
      return shoreMarks.filter(mark => !(progress.marks & mark.bit)).map(mark => action(mark.id, SHORE_STATION[mark.id], mark.label))
    case 'aligned': return [action('open', SHORE_STATION.keeper, 'Open Public Footway')]
    case 'open': return isFootwayTile(tile.x, tile.y)
      ? [action('sign', SHORE_STATION.sign, 'Plant the through sign')] : []
    case 'signed': return tile.x === SHORE_STATION.south.x && tile.y === SHORE_STATION.south.y
      ? [action('finish', SHORE_STATION.south, 'Sign off at the south landing')] : []
    default: return []
  }
}

/** Apply only an action freshly resolved by the field controller at the player's position. */
export function applyShoreAction(s: State, a: ShoreAction) {
  const advance = (stage: Phase) => { s.shoreSurvey = { v: 1, stage, marks: ALL_MARKS } }
  switch (a.id) {
    case 'offer':
      s.shoreSurvey = { v: 1, stage: 'survey', marks: 0 }
      return 'Renn: “The road crew trusts the painted line. The sea has been at the bracket. Check the stone cut north of the lean, the witness nail south of it, and the bolted gauge down the shore.”'
    case 'datum': case 'witness': case 'gauge': {
      const mark = shoreMarks.find(m => m.id === a.id)!
      const marks = (shoreProgress(s)?.marks ?? 0) | mark.bit
      s.shoreSurvey = { v: 1, stage: 'survey', marks }
      return mark.line + (marks === ALL_MARKS ? ' All three readings are on the slate. The turn handle is west of Renn’s bench; check the sight at the bench.' : '')
    }
    case 'turn': {
      const current = adjustments.get(s)
      const notch = ((current?.notch ?? 0) + 1) % notches.length
      adjustments.set(s, { notch, misses: current?.misses ?? 0 })
      return `${notches[notch]} notch selected. Check the line against both fixed pins at Renn’s bench.`
    }
    case 'check': {
      const current = adjustments.get(s) ?? { notch: 0, misses: 0 }
      if (current.notch !== 2) {
        const misses = Math.min(2, current.misses + 1)
        adjustments.set(s, { notch: current.notch, misses })
        return `The sight is ${current.notch === 0 ? 'two marks' : 'one mark'} below the fixed cut. ${misses === 2 ? 'The bolted gauge confirms the upper notch.' : 'Use the turn handle to raise the sight.'}`
      }
      advance('aligned')
      adjustments.delete(s)
      const personal = s.crew.lyra !== undefined ? ' Lyra’s old survey note: “My ink stayed where I put it. The bracket didn’t.”' : ''
      return 'Both fixed marks agree. Renn: “I can lay a public footway around the lean. The old path stays open. Tell me when you want the work opened.”' + personal
    }
    case 'open':
      advance('open')
      return 'Renn: “The boards are down on the water side. Walk onto the footway at the north end, plant the through sign, then step onto the dry stone at the south landing.”'
    case 'sign':
      advance('signed')
      return 'The double-arrow sign holds. Follow the boards onto the dry stone at their south end and sign off the crossing.'
    case 'finish':
      advance('done')
      return 'Renn initials the corrected slate. “I used to take the long way around carrying nothing. Tomorrow I’ll do it carrying a message.” The Public Footway stays open in both directions.'
  }
}
