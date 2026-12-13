import {
  PORTABLE_SAVE_FORMAT,
  PORTABLE_SAVE_MAX_BYTES,
  PORTABLE_SAVE_VERSION,
  SAVE_VERSION,
  chapter,
  importPortableState,
} from './state'
import type { State } from './state'
import type { Chapter, StoryStep } from '../data/story'

export function portableSaveFilename(slot: number, version: string) {
  return `neonstead-expedition-v${version}-slot-${slot}.json`
}

export type PortableSaveError =
  | 'too_large'
  | 'invalid_json'
  | 'invalid_format'
  | 'future_version'
  | 'invalid_state'

export type PortableSavePreview = {
  day: number
  chapter: Chapter
  story: StoryStep
  crewCount: number
  structuresCount: number
  schemaVersion: number
  migrated: boolean
  gameVersion: string | null
  exportedAt: number | null
}

export type PortableSaveInspection =
  | { ok: true; state: State; preview: PortableSavePreview }
  | { ok: false; reason: PortableSaveError; schemaVersion?: number }

export function inspectPortableSave(serialized: string): PortableSaveInspection {
  if (new Blob([serialized]).size > PORTABLE_SAVE_MAX_BYTES) {
    return { ok: false, reason: 'too_large' }
  }

  let data: unknown
  try {
    data = JSON.parse(serialized)
  } catch {
    return { ok: false, reason: 'invalid_json' }
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, reason: 'invalid_format' }
  }

  const envelope = data as Record<string, unknown>
  if (envelope.format !== PORTABLE_SAVE_FORMAT || envelope.exportVersion !== PORTABLE_SAVE_VERSION) {
    return { ok: false, reason: 'invalid_format' }
  }

  const rawState = envelope.state
  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    return { ok: false, reason: 'invalid_state' }
  }

  const rawVersion = (rawState as Record<string, unknown>).saveVersion
  if (typeof rawVersion === 'number' && Number.isInteger(rawVersion) && rawVersion > SAVE_VERSION) {
    return { ok: false, reason: 'future_version', schemaVersion: rawVersion }
  }

  const state = importPortableState(serialized)
  if (!state) {
    return { ok: false, reason: 'invalid_state' }
  }

  const schemaVersion = typeof rawVersion === 'number' && Number.isInteger(rawVersion) ? rawVersion : 0
  return {
    ok: true,
    state,
    preview: {
      day: state.day,
      chapter: chapter(state),
      story: state.story,
      crewCount: Object.keys(state.crew).length,
      structuresCount: state.structures.length,
      schemaVersion,
      migrated: schemaVersion < SAVE_VERSION,
      gameVersion: typeof envelope.gameVersion === 'string' ? envelope.gameVersion : null,
      exportedAt: typeof envelope.exportedAt === 'number' ? envelope.exportedAt : null,
    },
  }
}
