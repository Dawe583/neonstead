/**
 * Pure cue, footstep and weather-ambience mappings for the 3D client.
 *
 * Mirrors the shipped game's audio cues (`src/systems/audio.ts`) and footstep
 * cadence (`src/scenes/ColonyScene.ts`: 170 ms alternating stepLow/stepHigh).
 * No Web Audio or DOM access in this file.
 */
import type { Cue } from '../../systems/audio'
import type { InteractionEffect } from '../../systems/state'
import type { Weather, WeatherReport } from '../../systems/weather'

/** Every cue defined by `src/systems/audio.ts` (compile-checked against `Cue`). */
export const ALL_CUES = [
  'start', 'talk', 'recruit', 'salvage', 'build', 'decorate',
  'tend', 'water', 'harvest', 'eat', 'rest', 'discover',
  'train', 'denied', 'signal', 'blip', 'click',
  'stepLow', 'stepHigh', 'levelup', 'objective',
] as const satisfies readonly Cue[]

const CUE_SET = new Set<string>(ALL_CUES)

export function isCue(value: string): value is Cue {
  return CUE_SET.has(value)
}

/** All 12 `InteractionEffect` values map 1:1 to a real `GameAudio` cue. */
export const EFFECT_CUES = {
  talk: 'talk',
  recruit: 'recruit',
  rest: 'rest',
  salvage: 'salvage',
  build: 'build',
  signal: 'signal',
  tend: 'tend',
  water: 'water',
  harvest: 'harvest',
  denied: 'denied',
  discover: 'discover',
  decorate: 'decorate',
} as const satisfies Record<InteractionEffect, Cue>

export const INTERACTION_EFFECTS = Object.keys(EFFECT_CUES) as InteractionEffect[]

export function effectCue(effect: InteractionEffect): Cue {
  return EFFECT_CUES[effect] ?? 'click'
}

// ---- footsteps -------------------------------------------------------------

/** Matches ColonyScene's `time - this.lastStep > 170`. */
export const FOOTSTEP_INTERVAL_MS = 170
/** Clamp a single frame's dt so a stalled tab cannot accumulate a burst. */
export const MAX_FOOTSTEP_DT = 0.25

export interface FootstepState {
  /** Milliseconds since the last emitted footstep. */
  elapsedMs: number
  /** Alternates low/high like ColonyScene's `stepFlip`. */
  flip: boolean
}

/** Ready to emit the first step on the first moving frame. */
export function initialFootstepState(): FootstepState {
  return { elapsedMs: FOOTSTEP_INTERVAL_MS, flip: false }
}

export interface FootstepResult {
  cue: Cue | null
  state: FootstepState
}

/**
 * Pure cadence stepper. Emits at most one cue per call, never faster than
 * ~170 ms while `moving`, and resets on a stopped frame so toggling movement
 * cannot spam footsteps.
 */
export function stepFootsteps(
  dt: number,
  moving: boolean,
  state: FootstepState = initialFootstepState(),
): FootstepResult {
  if (!moving) return { cue: null, state: { elapsedMs: 0, flip: state.flip } }
  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, MAX_FOOTSTEP_DT)) : 0
  const elapsedMs = state.elapsedMs + safeDt * 1000
  if (elapsedMs <= FOOTSTEP_INTERVAL_MS) {
    return { cue: null, state: { elapsedMs, flip: state.flip } }
  }
  const flip = !state.flip
  return { cue: flip ? 'stepLow' : 'stepHigh', state: { elapsedMs: 0, flip } }
}

// ---- weather ambience ------------------------------------------------------

const WEATHER_AMBIENCE_LEVEL: Readonly<Record<Weather, number>> = {
  clear: 0,
  'neon-rain': 0.65,
  'ember-dust': 0.45,
  aurora: 0.3,
  stormglass: 0.9,
}

export interface WeatherAmbienceState {
  kind: Weather
  /** Normalized 0..1 intensity. */
  intensity: number
  /** Finite 0..1 ambience level derived from kind and intensity. */
  level: number
}

export const CLEAR_AMBIENCE: WeatherAmbienceState = { kind: 'clear', intensity: 0, level: 0 }

export function clamp01(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(1, n))
}

/** Always finite and within 0..1, even for bogus intensity or unknown kind. */
export function weatherAmbienceLevel(kind: Weather, intensity: number): number {
  return clamp01((WEATHER_AMBIENCE_LEVEL[kind] ?? 0) * clamp01(intensity))
}

export function normalizeWeatherAmbience(
  kind: Weather | WeatherReport,
  intensity?: number,
): WeatherAmbienceState {
  const report: WeatherReport = typeof kind === 'string'
    ? { kind, intensity: intensity ?? 0, label: '' }
    : kind
  const amp = clamp01(report.intensity)
  return { kind: report.kind, intensity: amp, level: weatherAmbienceLevel(report.kind, amp) }
}
