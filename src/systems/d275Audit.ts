import { sunShadowOffset } from '../scenes/depth'

/**
 * Static 2.75D source audit. Cue names follow the actual helpers and comments in
 * src/scenes/depth.ts, pixels.ts, ground.ts, buildings.ts and art.ts.
 *
 * LIMITATION: this checks textual cue *presence* only. It cannot prove visual
 * correctness, correct geometry, correct sun direction at runtime, or that a
 * cue is reachable on screen. Pair it with render/browser verification for
 * those claims.
 */
export const D275_CUE_LIMITATION =
  'Static cue presence only; visual correctness, geometry and runtime sun agreement are not verified.'

export const DEPTH_LAYERS = [
  'ground', 'buildings', 'props', 'sites', 'interiors', 'actors', 'lighting', 'hud',
] as const
export type DepthLayer = typeof DEPTH_LAYERS[number]

export interface SourceDepthAudit {
  /** Fraction of recognized 2.75D cues present, 0..1. */
  score: number
  /** Names of the detected cues. */
  cues: string[]
  /** Missing cues plus flat-surface risk notes. */
  gaps: string[]
}

export interface LayerDepthAudit {
  total: number
  covered: number
  score: number
  gaps: string[]
}

export interface DepthSuiteAudit {
  /** Files with at least one detected cue. */
  covered: number
  total: number
  /** Filename-qualified gap strings across the whole suite. */
  gaps: string[]
  /** Mean cue coverage across all audited files, 0..1. */
  score: number
  byLayer: Record<DepthLayer, LayerDepthAudit>
}

export type ShadowDirection = 'west' | 'neutral' | 'east'

export interface SunConsistencyAudit {
  consistent: boolean
  directions: ShadowDirection[]
  /** sunShadowOffset() results, in input order. */
  offsets: Array<ReturnType<typeof sunShadowOffset>>
  issues: string[]
}

const CUES: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: 'ambient occlusion', pattern: /\bambient[\s-]?occlusion\b|\bambientOcclusion\b|\bao\s*[=:(]/i },
  { name: 'contact shadow', pattern: /contact[\s-]?shadow/i },
  { name: 'bevel / parapet', pattern: /\bbevel(?:ed)?\b|\bparapet\b|\bcornice\b|\bcoping\b|\boverhang\b/i },
  { name: 'rim light', pattern: /rim[\s-]?(?:light|highlight)/i },
  { name: 'bounce halo', pattern: /bounce[\s-]?(?:halo|light)|emissive[\s-]?bounce/i },
  { name: 'relief', pattern: /\brelief\b|applyRelief|reliefLight/ },
  { name: 'sun vector', pattern: /sunShadowOffset|sun[\s-]?vector|\bsun\b[^\n]*\b(?:dx|dy)\b/i },
  { name: 'directionalShadow', pattern: /directionalShadow|directional[\s-]?shadow/i },
]

const FLAT_MARKER = /\bflat[\s-]?(?:fill|color|shading|surface|tile)\b|\bunshaded\b/i
const DRAW_CALL = /\bfillRect\s*\(|\bpaint\s*\(|\bdrawGround\s*\(|\br\s*\(|\bctx\.fill/i
const GROUNDING_CUE = new Set(['ambient occlusion', 'contact shadow', 'directionalShadow', 'relief'])

/** Map a source filename onto one of the eight 2.75D render layers. */
export function depthLayerFor(filename: string): DepthLayer {
  const f = filename.toLowerCase()
  if (/hud|\bui\/|title|menu/i.test(f)) return 'hud'
  if (/interior/i.test(f)) return 'interiors'
  if (/ground|terrain/i.test(f)) return 'ground'
  if (/building|block|roof|wall/i.test(f)) return 'buildings'
  if (/actor|sprite|character|portrait|entities\/|entity/i.test(f)) return 'actors'
  if (/light|shadow|depth/i.test(f)) return 'lighting'
  if (/site|expedition|shore|survey/i.test(f)) return 'sites'
  return 'props'
}

/**
 * Detect 2.75D cues in a single source string. Pure and deterministic: callers
 * supply the source text (no filesystem access, no Phaser runtime import).
 */
export function auditSourceDepth(source: string, filename: string): SourceDepthAudit {
  const text = typeof source === 'string' ? source : ''
  const cues: string[] = []
  const gaps: string[] = []

  for (const cue of CUES) {
    if (cue.pattern.test(text)) cues.push(cue.name)
    else gaps.push(`missing ${cue.name}`)
  }

  if (FLAT_MARKER.test(text)) {
    gaps.push('flat-surface risk: explicit flat or unshaded surface marker')
  }
  if (DRAW_CALL.test(text) && !cues.some(name => GROUNDING_CUE.has(name))) {
    gaps.push('flat-surface risk: drawing calls without grounding (AO / contact shadow / directionalShadow / relief)')
  }

  return {
    score: cues.length / CUES.length,
    cues,
    gaps,
  }
}

/** Aggregate per-file cue audits across a source map, grouped by render layer. */
export function auditDepthSuite(files: Record<string, string>): DepthSuiteAudit {
  const internal = Object.fromEntries(DEPTH_LAYERS.map(layer => [layer, {
    total: 0, covered: 0, scoreSum: 0, gaps: [] as string[],
  }])) as Record<DepthLayer, { total: number; covered: number; scoreSum: number; gaps: string[] }>

  const gaps: string[] = []
  let covered = 0
  let total = 0
  let scoreSum = 0

  for (const [filename, source] of Object.entries(files)) {
    const audit = auditSourceDepth(source, filename)
    const layer = depthLayerFor(filename)
    const bucket = internal[layer]
    total++
    bucket.total++
    scoreSum += audit.score
    bucket.scoreSum += audit.score
    if (audit.score > 0) {
      covered++
      bucket.covered++
    }
    for (const gap of audit.gaps) {
      const qualified = `${filename}: ${gap}`
      gaps.push(qualified)
      bucket.gaps.push(qualified)
    }
  }

  const byLayer = Object.fromEntries(DEPTH_LAYERS.map(layer => {
    const b = internal[layer]
    return [layer, {
      total: b.total,
      covered: b.covered,
      score: b.total ? b.scoreSum / b.total : 0,
      gaps: b.gaps,
    }]
  })) as Record<DepthLayer, LayerDepthAudit>

  return { covered, total, gaps, score: total ? scoreSum / total : 0, byLayer }
}

const directionOf = (dx: number): ShadowDirection =>
  dx < -0.05 ? 'west' : dx > 0.05 ? 'east' : 'neutral'

/**
 * Check shadow offset/direction agreement across game-minute samples using
 * src/scenes/depth.ts `sunShadowOffset` (which wraps minutes modulo 1440).
 * Samples are expected to represent one sun state; mixed west/east directions
 * or non-finite inputs report disagreement.
 */
export function sunConsistency(samples: number[]): SunConsistencyAudit {
  const issues: string[] = []
  const directions: ShadowDirection[] = []
  const offsets: Array<ReturnType<typeof sunShadowOffset>> = []

  for (let i = 0; i < samples.length; i++) {
    const minutes = samples[i]
    if (typeof minutes !== 'number' || !Number.isFinite(minutes)) {
      issues.push(`sample ${i}: non-finite game minute`)
      directions.push('neutral')
      offsets.push({ dx: NaN, dy: NaN, scaleX: NaN, alpha: NaN })
      continue
    }
    const sun = sunShadowOffset(minutes)
    offsets.push(sun)
    directions.push(directionOf(sun.dx))
    if (!(sun.dy > 0)) issues.push(`sample ${i} (minute ${minutes}): shadow does not fall downward`)
  }

  const signed = new Set(directions.filter(d => d !== 'neutral'))
  if (signed.size > 1) {
    issues.push(`shadow direction disagrees across samples: ${[...signed].join(' vs ')}`)
  }

  return { consistent: issues.length === 0, directions, offsets, issues }
}
