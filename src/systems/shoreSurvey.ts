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
type ShoreId = 'offer' | 'datum' | 'witness' | 'gauge' | 'turn' | 'check' | 'open' | 'sign' | 'finish' | WallCopyId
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

export const WALL_COPY_STATION = {
  standard: { x: 301, y: 107 },
  east: { x: 305, y: 108 },
} as const

const copyActions = {
  'copy-offer': [SHORE_STATION.keeper, 'Ask about the blank'],
  'copy-standard': [WALL_COPY_STATION.standard, 'Read the green standard'],
  'copy-growth': [WALL_COPY_STATION.east, 'Inspect the east edge'],
  'copy-draft-survey': [WALL_COPY_STATION.standard, 'Draft Survey Copy'],
  'copy-draft-keeper': [WALL_COPY_STATION.east, 'Draft Keeper’s Note'],
  'copy-preview-survey': [SHORE_STATION.keeper, 'Preview Survey Copy'],
  'copy-preview-keeper': [SHORE_STATION.keeper, 'Preview Keeper’s Note'],
  'copy-file-survey': [SHORE_STATION.keeper, 'File Survey Copy'],
  'copy-file-keeper': [SHORE_STATION.keeper, 'File Keeper’s Note'],
  'copy-reply': [SHORE_STATION.keeper, 'Ask Renn about the filed copy'],
  'copy-recheck': [WALL_COPY_STATION.standard, 'Recheck the survey line'],
  'copy-margin': [WALL_COPY_STATION.east, 'Read the keeper’s margin'],
} as const
type WallCopyId = keyof typeof copyActions

const copySteps = {
  unstarted: ['copy-offer'],
  invited: ['copy-standard', 'copy-growth'],
  'standard-read': ['copy-growth'],
  'growth-read': ['copy-standard'],
  compared: ['copy-draft-survey', 'copy-draft-keeper'],
  'survey-draft': ['copy-preview-survey', 'copy-draft-keeper'],
  'keeper-draft': ['copy-preview-keeper', 'copy-draft-survey'],
  'survey-preview': ['copy-file-survey', 'copy-draft-keeper'],
  'keeper-preview': ['copy-file-keeper', 'copy-draft-survey'],
  'survey-filed': ['copy-reply', 'copy-recheck'],
  'keeper-filed': ['copy-reply', 'copy-margin'],
} as const satisfies Record<string, readonly WallCopyId[]>
type WallCopyProgress = keyof typeof copySteps
type SavedWallCopy = Exclude<WallCopyProgress, 'unstarted'>

export function wallCopyProgress(s: State): WallCopyProgress | undefined {
  if (s.story !== 'epilogue' || shoreProgress(s)?.stage !== 'done') return
  const survey = s.shoreSurvey as Record<string, unknown>
  if (!Object.hasOwn(survey, 'wallCopy')) return 'unstarted'
  const copy = survey.wallCopy
  // A bad add-on doesn't invalidate the completed survey or the deck.
  if (typeof copy === 'string' && copy !== 'unstarted' && Object.hasOwn(copySteps, copy)) return copy as SavedWallCopy
}

function wallCopyTargets(s: State): ShoreAction[] {
  const progress = wallCopyProgress(s)
  if (!progress) return []
  return copySteps[progress].map(id => {
    const [point, label] = copyActions[id]
    return { type: 'shore-survey', id, ...point, stamp: `wall-copy:${progress}`, label }
  })
}

const surveyCopy = 'The standard marks the last planted row. From the north side, repeat the count. Living growth continues east.'
const keeperNote = 'Living growth beyond the survey. Leave the edge clear. No stakes in the young shoots.'
const bothReads = ' You can now write two drafts. Survey Copy fixes a point other crews can find. Keeper’s Note leaves the growing edge unmarked. Neither is filed here.'

function applyWallCopy(s: State, id: WallCopyId) {
  const p = wallCopyProgress(s)
  if (!p || !(copySteps[p] as readonly WallCopyId[]).includes(id)) return 'The field copy has changed. Check the current marker.'
  const advance = (wallCopy: SavedWallCopy) => {
    s.shoreSurvey = { ...(s.shoreSurvey as Record<string, unknown>), wallCopy }
  }
  switch (id) {
    case 'copy-offer':
      advance('invited')
      return 'Renn: “I marked the far side blank. In the old seed list, blank meant ‘not counted’, not ‘nothing grows’. Take the north side of the Wall. Read the green standard and look past the east end.”'
    case 'copy-standard': {
      const compared = p === 'growth-read'
      advance(compared ? 'compared' : 'standard-read')
      const voice = s.crew.nova !== undefined ? ' Nova pencilled a line below her grandmother’s list: “This is where she stopped planting. It isn’t where the roots stopped.”' : ''
      return 'The list ends at the green standard, the last planted row.' + voice
        + (compared ? bothReads : ' Walk along the north side to inspect the east edge.')
    }
    case 'copy-growth': {
      const compared = p === 'standard-read'
      advance(compared ? 'compared' : 'growth-read')
      return 'Green threads have crept past the last numbered row. No stakes, no tags. From the dry lip you can see them without treading on the roots.'
        + (compared ? bothReads : ' Follow the north side back to read the green standard.')
    }
    case 'copy-draft-survey':
      advance('survey-draft')
      return `Survey Copy draft: “${surveyCopy}” Not filed. An exact place makes a second count possible, but draws boots to the edge. Change drafts at the east tip or go back to Renn’s bench.`
    case 'copy-draft-keeper':
      advance('keeper-draft')
      return `Keeper’s Note draft: “${keeperNote}” Not filed. It keeps the shoots off the public map, but leaves the next keeper to find them without a reference point. Change drafts at the green standard or go back to Renn’s bench.`
    case 'copy-preview-survey':
      advance('survey-preview')
      return `Renn lays out the public sheet. “${surveyCopy}” File this copy to make it final, or change the draft at the east tip.`
    case 'copy-preview-keeper':
      advance('keeper-preview')
      return `Renn lays out the public sheet. “${keeperNote}” File this copy to make it final, or change the draft at the green standard.`
    case 'copy-file-survey':
      advance('survey-filed')
      return 'Filed: Survey Copy. Renn rules a line under the reference point, not under the plants. “They may get another count. At least they’ll know they stood in the same place.” You can recheck it at the green standard.'
    case 'copy-file-keeper':
      advance('keeper-filed')
      return 'Filed: Keeper’s Note. Renn starts to draw a cross and puts his pencil down. “The people who come to keep it can ask me. Everyone else can leave the shoots be.” Read the keeper’s margin at the east tip.'
    case 'copy-reply':
      return p === 'survey-filed'
        ? 'Renn: “If two crews disagree now, it’ll be about what grew, not where they stood. That’s a good argument to have.”'
        : 'Renn: “I took the coordinates off the public sheet. It still says there’s life over the edge. That blank isn’t an invitation to clear it.”'
    case 'copy-recheck':
      return 'From the north side you align the pennant with the resin gate. The public copy gives you a fixed point, not a finished count. Everything you cannot see from here stays unchecked.'
    case 'copy-margin': {
      const note = s.crew.nova !== undefined ? 'Nova’s margin' : 'The keeper’s margin'
      return `${note}: “Keep the passage clear and leave the pale tips upright. Don’t plant to make an empty column look full. Let the next keeper see what grows.”`
    }
  }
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
    case 'done': return wallCopyTargets(s)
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
    default: return applyWallCopy(s, a.id)
  }
}
