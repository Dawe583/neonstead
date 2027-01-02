import { describe, expect, it } from 'vitest'
import {
  ALL_CUES,
  CLEAR_AMBIENCE,
  EFFECT_CUES,
  FOOTSTEP_INTERVAL_MS,
  INTERACTION_EFFECTS,
  clamp01,
  effectCue,
  initialFootstepState,
  isCue,
  stepFootsteps,
  weatherAmbienceLevel,
  normalizeWeatherAmbience,
} from './cues'

describe('audio cues pure mappings (W08)', () => {
  it('lists all 21 real GameAudio cues and validates membership', () => {
    expect(ALL_CUES).toHaveLength(21)
    for (const cue of ALL_CUES) expect(isCue(cue)).toBe(true)
    expect(isCue('not-a-cue')).toBe(false)
  })

  it('maps every one of the 12 InteractionEffects 1:1 to a real cue', () => {
    expect(INTERACTION_EFFECTS).toHaveLength(12)
    expect(Object.keys(EFFECT_CUES)).toHaveLength(12)
    for (const effect of INTERACTION_EFFECTS) {
      const cue = effectCue(effect)
      expect(isCue(cue)).toBe(true)
      expect(cue).toBe(effect)
    }
  })

  it('emits one footstep per 170 ms, alternating low/high and resetting on stop', () => {
    const first = stepFootsteps(0.1, true, initialFootstepState())
    expect(first.cue).toBe('stepLow')
    const halfway = stepFootsteps(0.1, true, first.state)
    expect(halfway.cue).toBeNull()

    const second = stepFootsteps(0.08, true, halfway.state)
    expect(second.cue).toBe('stepHigh')
    const third = stepFootsteps(0.25, true, second.state)
    expect(third.cue).toBe('stepLow')

    const stopped = stepFootsteps(1, false, third.state)
    expect(stopped.cue).toBeNull()
    expect(stopped.state.elapsedMs).toBe(0)
    expect(stepFootsteps(FOOTSTEP_INTERVAL_MS / 1000, true, stopped.state).cue).toBeNull()
  })

  it('clamps footstep dt so a stalled frame cannot spam cues', () => {
    const result = stepFootsteps(10, true)
    expect(result.cue).toBe('stepLow')
    expect(result.state.elapsedMs).toBe(0)
    expect(stepFootsteps(Number.NaN, true).cue).toBeNull()
  })

  it('derives finite 0..1 weather ambience for every weather kind', () => {
    expect(CLEAR_AMBIENCE).toEqual({ kind: 'clear', intensity: 0, level: 0 })
    expect(weatherAmbienceLevel('stormglass', 1)).toBeGreaterThan(weatherAmbienceLevel('neon-rain', 1))
    expect(weatherAmbienceLevel('neon-rain', 1)).toBeGreaterThan(weatherAmbienceLevel('clear', 1))
    expect(normalizeWeatherAmbience('neon-rain', 0.5)).toEqual({
      kind: 'neon-rain', intensity: 0.5, level: weatherAmbienceLevel('neon-rain', 0.5),
    })
    expect(normalizeWeatherAmbience({ kind: 'aurora', intensity: 2, label: 'Aurora night' }))
      .toEqual({ kind: 'aurora', intensity: 1, level: weatherAmbienceLevel('aurora', 1) })
    expect(normalizeWeatherAmbience({ kind: 'clear', intensity: Number.NaN, label: '' }))
      .toEqual({ kind: 'clear', intensity: 0, level: 0 })
    expect(clamp01(-3)).toBe(0)
    expect(clamp01(Number.POSITIVE_INFINITY)).toBe(0)
  })
})
