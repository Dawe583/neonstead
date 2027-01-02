import { describe, expect, it } from 'vitest'
import { CAMP } from '../../data/colony'
import { currentTarget, newState, world } from '../../systems/state'
import type { InteractionEffect } from '../../systems/state'
import { BURST_COLORS, burstCountFor } from '../../render3d/effects/particleMath'
import {
  EFFECT_FEEDBACK,
  INTERACTION_EFFECTS,
  applyFeedback,
  effectFeedback,
  effectFeedbackColor,
  feedbackTargetPoint,
  targetFromState,
  type FeedbackPoint,
} from './index'

/** Exact legacy sparkColors from src/scenes/ColonyScene.ts (read-only reference). */
const LEGACY_SPARK_COLORS: Record<string, number> = {
  recruit: 0xffc991, salvage: 0xfbc291, build: 0xffd3a1, tend: 0xc7ad88,
  water: 0x95e8df, harvest: 0xcde992, rest: 0xffc187, signal: 0xffdda5,
  discover: 0xa9e4d4, decorate: 0xffc9de,
}

interface FakeEffects {
  bursts: Array<{ px: number; py: number; kind: string; opts?: { count?: number; power?: number } }>
  targets: Array<{ xPx: number; yPx: number; tone?: string } | null>
  burst: (px: number, py: number, kind?: string, opts?: { count?: number; power?: number }) => number
  setTarget: (target: { xPx: number; yPx: number; tone?: string } | null) => void
}

function fakeEffects(): FakeEffects {
  const bursts: FakeEffects['bursts'] = []
  const targets: FakeEffects['targets'] = []
  return {
    bursts,
    targets,
    burst(px, py, kind, opts) {
      bursts.push({ px, py, kind: kind ?? '', opts })
      return 1
    },
    setTarget(target) {
      targets.push(target)
    },
  }
}

describe('interaction feedback table (W07)', () => {
  it('contains all 12 InteractionEffect values exactly once', () => {
    expect(INTERACTION_EFFECTS).toHaveLength(12)
    expect(new Set(INTERACTION_EFFECTS).size).toBe(12)
    expect(Object.keys(EFFECT_FEEDBACK).sort()).toEqual([...INTERACTION_EFFECTS].sort())
  })

  it.each(INTERACTION_EFFECTS)('maps %s to a matching burst kind, cue and valid tone', effect => {
    const fb = effectFeedback(effect)
    expect(fb.burstKind).toBe(effect)
    expect(fb.cue).toBe(effect)
    expect(['gold', 'mint', 'cyan', 'pink', 'neutral']).toContain(fb.tone)
    expect(BURST_COLORS[fb.burstKind]).toBeGreaterThan(0)
  })

  it.each(Object.entries(LEGACY_SPARK_COLORS))(
    'preserves the legacy spark color %d for %s',
    (effect, color) => {
      expect(effectFeedbackColor(effect as InteractionEffect)).toBe(color)
    },
  )

  it('provides visible failure cyan/pink contrast and milestone burst boosts', () => {
    expect(effectFeedbackColor('denied')).toBe(BURST_COLORS.denied)
    expect(effectFeedback('denied').tone).toBe('pink')
    expect(effectFeedback('talk').tone).toBe('cyan')
    for (const effect of ['build', 'recruit', 'signal', 'discover', 'decorate', 'denied', 'talk'] as const) {
      const fb = effectFeedback(effect)
      expect(fb.count).toBe(burstCountFor(fb.burstKind))
    }
    for (const effect of ['build', 'recruit', 'signal', 'discover', 'decorate'] as const) {
      expect(effectFeedback(effect).count!).toBeGreaterThan(burstCountFor(undefined))
    }
    expect(effectFeedback('denied').count).toBeLessThan(burstCountFor(undefined))
    expect(effectFeedback('build').power).toBeGreaterThan(1)
    expect(effectFeedback('recruit').power).toBeGreaterThan(1)
  })

  it('resolves the current interactable target via targetFromState', () => {
    const s = newState()
    Object.assign(s, world(CAMP))
    const target = currentTarget(s)
    expect(target).toBeDefined()
    const expected: FeedbackPoint = target
      ? (() => { const p = world(target); return { px: p.x, py: p.y } })()
      : { px: -1, py: -1 }
    expect(targetFromState(s)).toEqual(expected)
    expect(feedbackTargetPoint(s)).toEqual(expected)

    const far = newState()
    Object.assign(far, { x: 0, y: 0 })
    expect(targetFromState(far)).toBeNull()
  })

  it.each(INTERACTION_EFFECTS)('applies %s to bursts and marker with exact target/fallback point', effect => {
    const effects = fakeEffects()
    const near = newState()
    Object.assign(near, world(CAMP))
    const fb = effectFeedback(effect)
    const point = applyFeedback(effects, near, effect)

    expect(point).not.toBeNull()
    expect(effects.bursts).toHaveLength(1)
    expect(effects.bursts[0].px).toBe(point!.px)
    expect(effects.bursts[0].py).toBe(point!.py)
    expect(effects.bursts[0].kind).toBe(fb.burstKind)
    expect(effects.bursts[0].opts).toEqual({ count: fb.count, power: fb.power })
    expect(effects.targets).toEqual([{ xPx: point!.px, yPx: point!.py, tone: fb.tone }])

    const far = newState()
    Object.assign(far, { x: 0, y: 0 })
    const fallback = applyFeedback(effects, far, effect)
    expect(fallback).toBeNull()
    expect(effects.bursts.at(-1)).toMatchObject({ px: far.x, py: far.y, kind: fb.burstKind })
    expect(effects.targets.at(-1)).toBeNull()
  })

  it('is pure: does not mutate State or the feedback table', () => {
    const s = newState()
    Object.assign(s, world(CAMP))
    const before = JSON.stringify(s)
    applyFeedback(fakeEffects(), s, 'build')
    expect(JSON.stringify(s)).toBe(before)
    expect(Object.isFrozen(EFFECT_FEEDBACK)).toBe(true)
  })
})
