/**
 * Pure HUD presentation logic for lane L17.
 *
 * Every helper here is framework-free and unit-tested: the React components in
 * this folder stay dumb and only map the HudViewModel produced by
 * `src/ui2/hudViewModel.ts` onto elements. No React, no DOM, no timers.
 */
import type { HudPromptVM, HudViewModel } from '../hudViewModel'

/** Energy band used to tint the vitals meter. */
export type EnergyTone = 'critical' | 'low' | 'normal'

/** Resource chips shown in the top bar (the four carried currencies). */
export type ResourceKey = 'alloy' | 'circuit' | 'seed' | 'crop'

/** Icon names understood by the local `Icon` primitive. */
export type ResourceIconName = 'alloy' | 'circuit' | 'seed' | 'crop'

export type WeatherIconName =
  | 'weather-clear'
  | 'weather-rain'
  | 'weather-dust'
  | 'weather-aurora'
  | 'weather-storm'
  | 'weather-unknown'

export interface ResourceDatum {
  key: ResourceKey
  label: string
  title: string
  value: number
  icon: ResourceIconName
}

export interface ControlsHintDatum {
  keys: string
  action: string
}

/** Clamp `value / max * 100` into the 0–100 range; non-positive max yields 0. */
export function clampPct(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0
  return Math.max(0, Math.min(100, (value / max) * 100))
}

/** Energy percentage (0–100) for the energy meter. */
export function energyPct(hud: Pick<HudViewModel, 'energy' | 'energyMax'>): number {
  return clampPct(hud.energy, hud.energyMax)
}

/**
 * Energy tone thresholds (in percent):
 * - critical: 0–15 (inclusive)
 * - low:      16–40 (inclusive)
 * - normal:   above 40
 */
export function energyTone(pct: number): EnergyTone {
  const p = clampPct(pct, 100)
  if (p <= 15) return 'critical'
  if (p <= 40) return 'low'
  return 'normal'
}

/** The interaction pill is only actionable while in play mode with a prompt. */
export function promptVisible(
  hud: HudViewModel,
): hud is HudViewModel & { prompt: HudPromptVM } {
  return hud.mode === 'play' && hud.prompt !== null && hud.prompt !== undefined
}

/** Accessible label for the clock card. */
export function clockAriaLabel(hud: Pick<HudViewModel, 'clock' | 'day'>): string {
  return `Day ${hud.day}, ${hud.clock}`
}

const RESOURCE_FIELDS: ReadonlyArray<Omit<ResourceDatum, 'value'>> = [
  { key: 'alloy', label: 'Alloy', title: 'Alloy', icon: 'alloy' },
  { key: 'circuit', label: 'Circuit', title: 'Circuits', icon: 'circuit' },
  { key: 'seed', label: 'Seed', title: 'Seeds', icon: 'seed' },
  { key: 'crop', label: 'Crop', title: 'Crops', icon: 'crop' },
]

/** Ordered resource chip data (alloy, circuit, seed, crop). */
export function resourceList(hud: HudViewModel): ResourceDatum[] {
  return RESOURCE_FIELDS.map(field => ({ ...field, value: hud[field.key] }))
}

const WEATHER_ICONS: Record<string, WeatherIconName> = {
  clear: 'weather-clear',
  'neon-rain': 'weather-rain',
  'ember-dust': 'weather-dust',
  aurora: 'weather-aurora',
  stormglass: 'weather-storm',
}

/** Map the view-model weather kind onto an icon name; unknown kinds fall back. */
export function weatherIcon(kind: string): WeatherIconName {
  return WEATHER_ICONS[kind] ?? 'weather-unknown'
}

/** Bottom-right control hints, in display order (matches the current HUD). */
export function controlsHintList(): readonly ControlsHintDatum[] {
  return [
    { keys: 'WASD', action: 'move' },
    { keys: 'E', action: 'interact' },
    { keys: 'Space', action: 'jump' },
    { keys: 'Esc', action: 'menu' },
  ]
}
