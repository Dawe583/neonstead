/**
 * Pure interaction-feedback mapping for the 3D client (W07).
 *
 * The shipped Phaser game (src/scenes/ColonyScene.ts: sparkColors + feedback)
 * pairs each `InteractionEffect` with an audio `Cue` and a spark tint. This
 * module maps the same 12 effects onto L15 `BurstKind` particle bursts,
 * `GameAudio` cues and `TargetMarker` tones without importing Phaser, THREE or
 * any scene code.
 *
 * Coordinates: bursts and targets are in simulation pixels (TILE = 16);
 * EffectsLayer converts them to 3D tile units via pxToU().
 */
import type { Cue } from '../../systems/audio'
import { currentTarget, world, type InteractionEffect, type State } from '../../systems/state'
import { BURST_COLORS, type BurstKind } from '../../render3d/effects/particleMath'
import type { EffectsLayer } from '../../render3d/effects/EffectsLayer'
import type { MarkerTone } from '../../render3d/effects/TargetMarker'

export type FeedbackTone = MarkerTone

export interface InteractionFeedback {
  burstKind: BurstKind
  cue: Cue
  tone: FeedbackTone
  /** Override for L15 burstCountFor(burstKind), for milestone cues. */
  count?: number
  /** Override for L15 spawnBurst launch speed multiplier. */
  power?: number
}

export interface FeedbackPoint {
  px: number
  py: number
}

/** Every effect emitted by systems/state.interact() (canonical order). */
export const INTERACTION_EFFECTS: readonly InteractionEffect[] = [
  'talk', 'recruit', 'rest', 'salvage', 'build', 'signal',
  'tend', 'water', 'harvest', 'denied', 'discover', 'decorate',
]

/**
 * Legacy sparkColors / cue parity:
 *  - warm amber/peach -> gold  (recruit 0xffc991, salvage 0xfbc291, build 0xffd3a1, rest 0xffc187, signal 0xffdda5)
 *  - leafy mint       -> mint  (harvest 0xcde992, discover 0xa9e4d4)
 *  - cool aqua/blue   -> cyan  (water 0x95e8df, talk 0x9fdcff)
 *  - blush/denial     -> pink  (decorate 0xffc9de, denied 0xff7a8a)
 *  - earth/soil       -> neutral (tend 0xc7ad88)
 * Boosted `count`/`power` mirror ColonyScene's 19-spark build burst and
 * recruit/signal flashes (BURST_COLORS/BURST_COUNTS in L15 agree).
 */
export const EFFECT_FEEDBACK: Readonly<Record<InteractionEffect, InteractionFeedback>> = Object.freeze({
  talk: { burstKind: 'talk', cue: 'talk', tone: 'cyan', count: 6 },
  recruit: { burstKind: 'recruit', cue: 'recruit', tone: 'gold', count: 14, power: 1.2 },
  rest: { burstKind: 'rest', cue: 'rest', tone: 'gold' },
  salvage: { burstKind: 'salvage', cue: 'salvage', tone: 'gold' },
  build: { burstKind: 'build', cue: 'build', tone: 'gold', count: 19, power: 1.35 },
  signal: { burstKind: 'signal', cue: 'signal', tone: 'gold', count: 16, power: 1.1 },
  tend: { burstKind: 'tend', cue: 'tend', tone: 'neutral' },
  water: { burstKind: 'water', cue: 'water', tone: 'cyan' },
  harvest: { burstKind: 'harvest', cue: 'harvest', tone: 'mint' },
  denied: { burstKind: 'denied', cue: 'denied', tone: 'pink', count: 7 },
  discover: { burstKind: 'discover', cue: 'discover', tone: 'mint', count: 14 },
  decorate: { burstKind: 'decorate', cue: 'decorate', tone: 'pink', count: 12 },
})

/** Resolve the burst kind, audio cue, marker tone and optional intensity overrides. */
export function effectFeedback(effect: InteractionEffect): InteractionFeedback {
  return EFFECT_FEEDBACK[effect]
}

/** Exact legacy spark tint for an effect (identical to ColonyScene.sparkColors). */
export function effectFeedbackColor(effect: InteractionEffect): number {
  return BURST_COLORS[effectFeedback(effect).burstKind]
}

/**
 * Simulation-pixel anchor of the current interactable target, or null when
 * no target is within currentTarget()'s range. Uses the real `currentTarget`
 * selector so marker position and interact() can never disagree.
 */
export function feedbackTargetPoint(s: State): FeedbackPoint | null {
  const target = currentTarget(s)
  if (!target) return null
  const p = world(target)
  return { px: p.x, py: p.y }
}

/** Alias matching the lane contract name `targetFromState(s)`. */
export const targetFromState = feedbackTargetPoint

/**
 * Apply one interaction effect to an EffectsLayer-like surface:
 * bursts at the target (or at the player when no target is in range) and
 * moves/hides the target marker with the effect's tone. `effects.burst` and
 * `effects.setTarget` are the only required methods, so the controller can
 * pass World3D (or a test double) directly.
 */
export function applyFeedback(
  effects: Pick<EffectsLayer, 'burst' | 'setTarget'>,
  s: State,
  effect: InteractionEffect,
): FeedbackPoint | null {
  const fb = effectFeedback(effect)
  const opts = { count: fb.count, power: fb.power }
  const point = feedbackTargetPoint(s)
  if (point) {
    effects.burst(point.px, point.py, fb.burstKind, opts)
    effects.setTarget({ xPx: point.px, yPx: point.py, tone: fb.tone })
  } else {
    effects.burst(s.x, s.y, fb.burstKind, opts)
    effects.setTarget(null)
  }
  return point
}
