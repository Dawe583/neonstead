import { describe, expect, it } from 'vitest'
import { inspectPortableSave, portableSaveFilename } from './saveFiles'
import {
  PORTABLE_SAVE_FORMAT,
  PORTABLE_SAVE_MAX_BYTES,
  PORTABLE_SAVE_VERSION,
  SAVE_VERSION,
  exportPortableState,
  newState,
} from './state'

describe('portable saves', () => {
  it('names portable saves with game version and slot', () => {
    expect(portableSaveFilename(2, '0.2.0')).toBe('neonstead-expedition-v0.2.0-slot-2.json')
  })

  it('previews a current-schema exported save without marking it migrated', () => {
    const s = newState()
    s.day = 9
    s.story = 'vault'
    s.crew.kael = 15
    s.crew.nova = 10
    s.structures.push('habitat', 'condenser')

    const result = inspectPortableSave(exportPortableState(s))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.preview).toMatchObject({
      day: 9,
      chapter: 3,
      story: 'vault',
      crewCount: 2,
      structuresCount: 2,
      schemaVersion: SAVE_VERSION,
      migrated: false,
    })
    expect(result.preview.exportedAt).toBeTypeOf('number')
  })

  it('migrates an unversioned legacy save and flags migrated=true in the preview', () => {
    const legacy = newState() as Record<string, unknown>
    delete legacy.saveVersion
    legacy.day = 4
    const serialized = JSON.stringify({
      format: PORTABLE_SAVE_FORMAT,
      exportVersion: PORTABLE_SAVE_VERSION,
      gameVersion: '0.1.0',
      state: legacy,
    })

    const result = inspectPortableSave(serialized)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.preview).toMatchObject({
      day: 4,
      schemaVersion: 0,
      migrated: true,
      gameVersion: '0.1.0',
    })
    expect(result.state.saveVersion).toBe(SAVE_VERSION)
  })

  it('rejects future schema versions with an explicit future_version reason', () => {
    const future = { ...newState(), saveVersion: SAVE_VERSION + 5 }
    const serialized = JSON.stringify({
      format: PORTABLE_SAVE_FORMAT,
      exportVersion: PORTABLE_SAVE_VERSION,
      state: future,
    })

    expect(inspectPortableSave(serialized)).toEqual({
      ok: false,
      reason: 'future_version',
      schemaVersion: SAVE_VERSION + 5,
    })
  })

  it('rejects oversized, malformed, wrong-format, and corrupt-state payloads', () => {
    expect(inspectPortableSave('x'.repeat(PORTABLE_SAVE_MAX_BYTES + 1))).toEqual({
      ok: false,
      reason: 'too_large',
    })
    expect(inspectPortableSave('{not json')).toEqual({
      ok: false,
      reason: 'invalid_json',
    })
    expect(inspectPortableSave(JSON.stringify({ format: 'other', exportVersion: 1, state: {} }))).toEqual({
      ok: false,
      reason: 'invalid_format',
    })
    expect(inspectPortableSave(JSON.stringify({
      format: PORTABLE_SAVE_FORMAT,
      exportVersion: PORTABLE_SAVE_VERSION,
      state: { saveVersion: -3 },
    }))).toEqual({
      ok: false,
      reason: 'invalid_state',
    })
  })
})
