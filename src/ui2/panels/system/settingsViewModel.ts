/**
 * Pure view-model logic for the system panels (settings + save slots).
 *
 * No React, no DOM writes here (the one localStorage delete lives in
 * `slotStorage.ts`). Every clamp / merge / collision / formatting rule is
 * unit-tested in `settingsViewModel.test.ts`.
 *
 * Storage reality (see src/systems/settings.ts):
 *  - volumes are stored 0..100 (the UI sliders expose 0..1),
 *  - motion is 'auto' | 'on' | 'off' ('auto' == "follow system"),
 *  - hudScale is the literal union 80 | 100 | 120.
 */
import {
  defaultBindings,
  inputActions,
  keyCode,
  parseBindings,
  rebindAction,
} from '../../../systems/input'
import type { InputAction, InputBindings } from '../../../systems/input'
import type { MotionSetting, QualitySetting, Settings } from '../../../systems/settings'
import { chapter } from '../../../systems/state'
import type { SlotInfo, State } from '../../../systems/state'
import type { PortableSaveError } from '../../../systems/saveFiles'

// ---------------------------------------------------------------------------
// Defaults / merge
// ---------------------------------------------------------------------------

/** Mirrors the non-exported defaults in systems/settings.ts. */
export const DEFAULT_SETTINGS: Settings = {
  volume: 80,
  musicVolume: 80,
  effectsVolume: 90,
  hudScale: 100,
  motion: 'auto',
  quality: 'auto',
  language: 'en',
  bindings: { ...defaultBindings },
  dismissedHints: [],
}

/**
 * Defensive merge of an unknown stored value with defaults. The system
 * settings loader already validates, but the panel re-normalizes so a
 * hand-edited / partially-migrated record can never produce NaN sliders or
 * an out-of-union scale.
 */
export function normalizeSettings(raw: unknown): Settings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS, bindings: { ...defaultBindings }, dismissedHints: [] }
  }
  const data = raw as Record<string, unknown>
  const motion: MotionSetting =
    data.motion === 'on' || data.motion === 'off' || data.motion === 'auto' ? data.motion : DEFAULT_SETTINGS.motion
  const quality: QualitySetting =
    data.quality === 'sharp' || data.quality === 'fast' || data.quality === 'auto'
      ? data.quality
      : DEFAULT_SETTINGS.quality
  return {
    volume: clampVolume(data.volume, DEFAULT_SETTINGS.volume),
    musicVolume: clampVolume(data.musicVolume, DEFAULT_SETTINGS.musicVolume),
    effectsVolume: clampVolume(data.effectsVolume, DEFAULT_SETTINGS.effectsVolume),
    hudScale: clampHudScale(data.hudScale),
    motion,
    quality,
    language: 'en',
    bindings: parseBindings(data.bindings),
    dismissedHints: Array.isArray(data.dismissedHints)
      ? data.dismissedHints.filter((id): id is string => typeof id === 'string')
      : [],
  }
}

// ---------------------------------------------------------------------------
// Volumes (stored 0..100, sliders 0..1)
// ---------------------------------------------------------------------------

export function clampVolume(value: unknown, fallback = 80): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(0, Math.min(100, Math.round(n)))
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(1, value))
}

export function volumeToSlider(volume100: number): number {
  return clampVolume(volume100, 0) / 100
}

export function sliderToVolume(value01: number): number {
  return clampVolume(clamp01(value01) * 100, 0)
}

export type VolumeChannel = 'master' | 'music' | 'sfx'

export function withChannelVolume(settings: Settings, channel: VolumeChannel, slider01: number): Settings {
  const volume = sliderToVolume(slider01)
  if (channel === 'master') return { ...settings, volume }
  if (channel === 'music') return { ...settings, musicVolume: volume }
  return { ...settings, effectsVolume: volume }
}

/** Mute is represented as master volume 0 (the Settings shape has no mute flag). */
export function isMuted(settings: Settings): boolean {
  return settings.volume === 0
}

export function withMuted(settings: Settings, muted: boolean, previousMaster?: number): Settings {
  if (muted) return { ...settings, volume: 0 }
  const restore = previousMaster && previousMaster > 0 ? previousMaster : DEFAULT_SETTINGS.volume
  return { ...settings, volume: clampVolume(restore) }
}

// ---------------------------------------------------------------------------
// HUD scale / quality / motion
// ---------------------------------------------------------------------------

export const HUD_SCALES = [80, 100, 120] as const
export type HudScale = (typeof HUD_SCALES)[number]
export type HudScaleChoiceId = 'compact' | 'normal' | 'large'

export const HUD_SCALE_CHOICES: ReadonlyArray<{ value: HudScale; id: HudScaleChoiceId; label: string }> = [
  { value: 80, id: 'compact', label: 'Compact' },
  { value: 100, id: 'normal', label: 'Normal' },
  { value: 120, id: 'large', label: 'Large' },
]

/** Snap an unknown scale to the nearest legal value; ties resolve to 100. */
export function clampHudScale(value: unknown): HudScale {
  if (value === 80 || value === 100 || value === 120) return value
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 100
  let best: HudScale = 100
  let bestDistance = Number.POSITIVE_INFINITY
  for (const candidate of HUD_SCALES) {
    const distance = Math.abs(n - candidate)
    if (distance < bestDistance || (distance === bestDistance && candidate === 100)) {
      best = candidate
      bestDistance = distance
    }
  }
  return best
}

export function withHudScale(settings: Settings, value: unknown): Settings {
  return { ...settings, hudScale: clampHudScale(value) }
}

export const QUALITY_CHOICES: ReadonlyArray<{ value: QualitySetting; label: string; hint: string }> = [
  { value: 'auto', label: 'Auto', hint: 'Adapts to your machine' },
  { value: 'fast', label: 'Fast', hint: 'Frame rate first' },
  { value: 'sharp', label: 'Sharp', hint: 'Crisp detail first' },
]

export function withQuality(settings: Settings, quality: QualitySetting): Settings {
  return { ...settings, quality }
}

/** The UI exposes the system setting as "system"; internally it is "auto". */
export type MotionUiValue = 'system' | 'on' | 'off'

export const MOTION_CHOICES: ReadonlyArray<{ value: MotionUiValue; label: string }> = [
  { value: 'system', label: 'System · follow OS' },
  { value: 'on', label: 'On · reduce motion' },
  { value: 'off', label: 'Off · full motion' },
]

export function motionToUi(motion: MotionSetting): MotionUiValue {
  return motion === 'auto' ? 'system' : motion
}

export function motionFromUi(value: string): MotionSetting {
  return value === 'on' ? 'on' : value === 'off' ? 'off' : 'auto'
}

export function withMotionUi(settings: Settings, value: string): Settings {
  return { ...settings, motion: motionFromUi(value) }
}

// ---------------------------------------------------------------------------
// Key bindings
// ---------------------------------------------------------------------------

/** The other action (if any) already using `key`, excluding the action being bound. */
export function findBindingConflict(
  bindings: InputBindings,
  action: InputAction,
  key: string,
): InputAction | null {
  const normalized = key.toUpperCase()
  for (const other of inputActions) {
    if (other === action) continue
    if (bindings[other] === normalized) return other
  }
  return null
}

/** Every key currently bound to more than one action (should be empty after rebind). */
export function bindingCollisionGroups(
  bindings: InputBindings,
): Array<{ key: string; actions: InputAction[] }> {
  const byKey = new Map<string, InputAction[]>()
  for (const action of inputActions) {
    const key = bindings[action]
    const group = byKey.get(key)
    if (group) group.push(action)
    else byKey.set(key, [action])
  }
  return [...byKey.entries()]
    .filter(([, actions]) => actions.length > 1)
    .map(([key, actions]) => ({ key, actions }))
}

export type CaptureBindingResult =
  | {
      ok: true
      bindings: InputBindings
      key: string
      conflict: InputAction | null
      /** Where the displaced action was moved to (only set when conflict != null). */
      displacedKey: string | null
    }
  | { ok: false; reason: 'invalid' | 'unchanged' }

/**
 * Validate a captured key and apply it through the existing `rebindAction`
 * helper, which keeps every binding unique by moving the displaced action to
 * a free key. Pure: the component persists the returned bindings.
 */
export function captureBinding(
  bindings: InputBindings,
  action: InputAction,
  rawKey: string | null | undefined,
): CaptureBindingResult {
  if (!rawKey) return { ok: false, reason: 'invalid' }
  const key = rawKey.toUpperCase()
  // keyCode returns 0 for names outside the known key set.
  if (keyCode(key) === 0) return { ok: false, reason: 'invalid' }
  if (bindings[action] === key) return { ok: false, reason: 'unchanged' }
  const conflict = findBindingConflict(bindings, action, key)
  const next = rebindAction(bindings, action, key)
  return {
    ok: true,
    bindings: next,
    key,
    conflict,
    displacedKey: conflict ? next[conflict] : null,
  }
}

export function resetBindings(settings: Settings): Settings {
  return { ...settings, bindings: { ...defaultBindings } }
}

// ---------------------------------------------------------------------------
// Save-slot summaries
// ---------------------------------------------------------------------------

export function pad2(value: number): string {
  return String(Number.isFinite(value) ? Math.floor(value) : 0).padStart(2, '0')
}

export function formatDay(day: number): string {
  return pad2(Math.max(0, Math.floor(day) || 0))
}

export function formatChapter(chapterNumber: number): string {
  return pad2(Math.max(0, Math.floor(chapterNumber) || 0))
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Local-time "12 Mar 2026 · 14:05"; returns '' for missing/invalid timestamps. */
export function formatSavedAt(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return ''
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()} · ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

export interface SlotSummaryVM {
  slot: number
  occupied: boolean
  eyebrow: string
  title: string
  savedAtLabel: string
  day: number | null
  chapter: number | null
}

export function describeSlot(slot: number, info: SlotInfo | null | undefined): SlotSummaryVM {
  const eyebrow = `SLOT ${pad2(slot)}`
  if (!info) {
    return { slot, occupied: false, eyebrow, title: 'Empty slot', savedAtLabel: '', day: null, chapter: null }
  }
  return {
    slot,
    occupied: true,
    eyebrow,
    title: `Day ${formatDay(info.day)} · Chapter ${formatChapter(info.chapter)}`,
    savedAtLabel: formatSavedAt(info.savedAt),
    day: info.day,
    chapter: info.chapter,
  }
}

export interface AutosaveSummaryVM {
  occupied: boolean
  title: string
  detail: string
  day: number | null
  chapter: number | null
}

export function describeAutosave(state: State | null | undefined): AutosaveSummaryVM {
  if (!state) {
    return {
      occupied: false,
      title: 'No autosave yet',
      detail: 'Autosave continues automatically while you play.',
      day: null,
      chapter: null,
    }
  }
  const chapterNumber = chapter(state)
  return {
    occupied: true,
    title: `Day ${formatDay(state.day)} · Chapter ${formatChapter(chapterNumber)}`,
    detail: 'Latest autosave · continues automatically.',
    day: state.day,
    chapter: chapterNumber,
  }
}

// ---------------------------------------------------------------------------
// Save / import copy
// ---------------------------------------------------------------------------

export function slotSavedMessage(slot: number): string {
  return `Expedition archived in slot ${slot}.`
}
export function slotSaveFailedMessage(slot: number): string {
  return `Slot ${slot} was not saved. Check free space and storage permissions.`
}
export function slotLoadMissingMessage(slot: number): string {
  return `Slot ${slot} is empty or could not be read.`
}
export function slotDeletedMessage(slot: number): string {
  return `Slot ${slot} deleted.`
}
export function slotDeleteFailedMessage(slot: number): string {
  return `Slot ${slot} could not be deleted. Storage may be blocked.`
}
export function slotExportedMessage(slot: number, filename: string): string {
  return `Slot ${slot} exported as ${filename}.`
}
export function slotExportFailedMessage(slot: number): string {
  return `Slot ${slot} could not be exported.`
}
export function slotImportedMessage(slot: number, day: number, chapterNumber: number): string {
  return `Expedition imported into slot ${slot} · Day ${formatDay(day)}, Chapter ${formatChapter(chapterNumber)}.`
}
export function slotImportFailedMessage(): string {
  return 'Import failed. Check the expedition file and available storage.'
}

export function portableErrorText(reason: PortableSaveError | string | undefined): string {
  switch (reason) {
    case 'too_large':
      return 'That save file is too large (128 KB maximum).'
    case 'invalid_json':
      return 'That file is not valid JSON.'
    case 'invalid_format':
      return 'That is not a Neonstead expedition file.'
    case 'future_version':
      return 'This save comes from a newer version and cannot be imported.'
    case 'invalid_state':
      return 'The expedition data is missing or corrupted.'
    default:
      return slotImportFailedMessage()
  }
}
