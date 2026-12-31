import { describe, expect, it } from 'vitest'
import { defaultBindings, inputActions } from '../../../systems/input'
import { loadSettings } from '../../../systems/settings'
import { newState } from '../../../systems/state'
import {
  bindingCollisionGroups,
  captureBinding,
  clampHudScale,
  clampVolume,
  describeAutosave,
  describeSlot,
  findBindingConflict,
  formatSavedAt,
  motionFromUi,
  motionToUi,
  normalizeSettings,
  pad2,
  portableErrorText,
  resetBindings,
  sliderToVolume,
  volumeToSlider,
  withChannelVolume,
  withHudScale,
  withMotionUi,
} from './settingsViewModel'

describe('normalizeSettings / defaults', () => {
  it('falls back to complete defaults for null/undefined/garbage', () => {
    for (const bad of [undefined, null, 'nope', 42, []]) {
      const s = normalizeSettings(bad)
      expect(s.volume).toBe(80)
      expect(s.musicVolume).toBe(80)
      expect(s.effectsVolume).toBe(90)
      expect(s.hudScale).toBe(100)
      expect(s.motion).toBe('auto')
      expect(s.quality).toBe('auto')
      expect(s.language).toBe('en')
      expect(Object.keys(s.bindings).sort()).toEqual([...inputActions].sort())
      expect(s.dismissedHints).toEqual([])
    }
  })

  it('matches the system loader defaults when storage is empty (drift guard)', () => {
    // In the node test environment localStorage is absent, so loadSettings()
    // returns the same built-in defaults. This catches drift between the two.
    expect(normalizeSettings(undefined)).toEqual(loadSettings())
  })

  it('clamps out-of-range volumes and preserves valid fields', () => {
    const s = normalizeSettings({
      volume: 250,
      musicVolume: -40,
      effectsVolume: '73',
      hudScale: 120,
      motion: 'on',
      quality: 'sharp',
      bindings: { up: 'Q' },
    })
    expect(s.volume).toBe(100)
    expect(s.musicVolume).toBe(0)
    expect(s.effectsVolume).toBe(73)
    expect(s.hudScale).toBe(120)
    expect(s.motion).toBe('on')
    expect(s.quality).toBe('sharp')
    // Partial bindings are repaired to a complete unique map.
    expect(s.bindings.up).toBe('Q')
    for (const action of inputActions) expect(typeof s.bindings[action]).toBe('string')
  })
})

describe('volume conversion', () => {
  it('round-trips 0..1 sliders against 0..100 stored values', () => {
    expect(volumeToSlider(80)).toBeCloseTo(0.8)
    expect(sliderToVolume(0.5)).toBe(50)
    expect(sliderToVolume(1)).toBe(100)
    expect(sliderToVolume(0)).toBe(0)
    expect(sliderToVolume(2)).toBe(100)
    expect(sliderToVolume(-1)).toBe(0)
  })

  it('clamps non-finite volume input to the fallback', () => {
    expect(clampVolume(Number.NaN)).toBe(80)
    expect(clampVolume('12')).toBe(12)
  })

  it('updates exactly one channel from a slider value', () => {
    const base = normalizeSettings(undefined)
    const master = withChannelVolume(base, 'master', 0.2)
    expect(master.volume).toBe(20)
    expect(master.musicVolume).toBe(80)
    const music = withChannelVolume(base, 'music', 0.3)
    expect(music.musicVolume).toBe(30)
    const sfx = withChannelVolume(base, 'sfx', 0.4)
    expect(sfx.effectsVolume).toBe(40)
  })
})

describe('hud scale / quality / motion', () => {
  it('snaps scale to the nearest legal value with ties to 100', () => {
    expect(clampHudScale(70)).toBe(80)
    expect(clampHudScale(80)).toBe(80)
    expect(clampHudScale(90)).toBe(100)
    expect(clampHudScale(110)).toBe(100)
    expect(clampHudScale(120)).toBe(120)
    expect(clampHudScale(999)).toBe(120)
    expect(clampHudScale('wide')).toBe(100)
    expect(withHudScale(normalizeSettings(undefined), 80).hudScale).toBe(80)
  })

  it('maps the system motion option to the internal auto value', () => {
    expect(motionToUi('auto')).toBe('system')
    expect(motionToUi('on')).toBe('on')
    expect(motionToUi('off')).toBe('off')
    expect(motionFromUi('system')).toBe('auto')
    expect(motionFromUi('on')).toBe('on')
    expect(motionFromUi('off')).toBe('off')
    const s = withMotionUi(normalizeSettings(undefined), 'system')
    expect(s.motion).toBe('auto')
  })
})

describe('key bindings', () => {
  it('detects which other action owns a key', () => {
    expect(findBindingConflict(defaultBindings, 'jump', 'E')).toBe('action')
    expect(findBindingConflict(defaultBindings, 'jump', 'e')).toBe('action')
    expect(findBindingConflict(defaultBindings, 'jump', 'Q')).toBeNull()
    expect(findBindingConflict(defaultBindings, 'up', 'W')).toBeNull()
  })

  it('reports duplicate groups in a crafted map', () => {
    const duplicated = { ...defaultBindings, jump: 'W' }
    const groups = bindingCollisionGroups(duplicated)
    expect(groups).toHaveLength(1)
    expect(groups[0].key).toBe('W')
    expect(groups[0].actions).toContain('up')
    expect(groups[0].actions).toContain('jump')
  })

  it('applies a free key without conflicts', () => {
    const result = captureBinding(defaultBindings, 'jump', 'Q')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.conflict).toBeNull()
    expect(result.bindings.jump).toBe('Q')
    expect(result.bindings.action).toBe('E')
    expect(new Set(inputActions.map(a => result.bindings[a])).size).toBe(inputActions.length)
  })

  it('resolves a collision by moving the displaced action to a free key', () => {
    const result = captureBinding(defaultBindings, 'jump', 'E')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.conflict).toBe('action')
    expect(result.key).toBe('E')
    expect(result.displacedKey).toBeTruthy()
    expect(result.bindings.jump).toBe('E')
    // Every binding stays unique after the existing rebind helper runs.
    const values = inputActions.map(a => result.bindings[a])
    expect(new Set(values).size).toBe(inputActions.length)
    // The displaced action no longer sits on the stolen key.
    expect(result.bindings.action).not.toBe('E')
  })

  it('rejects unsupported and unchanged captures', () => {
    expect(captureBinding(defaultBindings, 'jump', 'F1')).toEqual({ ok: false, reason: 'invalid' })
    expect(captureBinding(defaultBindings, 'jump', '')).toEqual({ ok: false, reason: 'invalid' })
    expect(captureBinding(defaultBindings, 'up', 'w')).toEqual({ ok: false, reason: 'unchanged' })
  })

  it('resets to a fresh copy of the defaults', () => {
    const changed = normalizeSettings({ bindings: { up: 'Q' } })
    const reset = resetBindings(changed)
    expect(reset.bindings).toEqual(defaultBindings)
    expect(reset.bindings).not.toBe(defaultBindings)
  })
})

describe('slot summaries', () => {
  it('formats empty slots', () => {
    const summary = describeSlot(1, null)
    expect(summary.occupied).toBe(false)
    expect(summary.eyebrow).toBe('SLOT 01')
    expect(summary.title).toBe('Empty slot')
    expect(summary.savedAtLabel).toBe('')
  })

  it('formats occupied slot metadata and a local timestamp', () => {
    const savedAt = new Date(2026, 2, 12, 14, 5).getTime()
    const summary = describeSlot(2, { slot: 2, day: 3, time: 480, chapter: 2, savedAt })
    expect(summary.occupied).toBe(true)
    expect(summary.eyebrow).toBe('SLOT 02')
    expect(summary.title).toBe('Day 03 · Chapter 02')
    expect(summary.savedAtLabel).toBe('12 Mar 2026 · 14:05')
    expect(formatSavedAt(0)).toBe('')
    expect(formatSavedAt(Number.NaN)).toBe('')
  })

  it('pads numbers', () => {
    expect(pad2(1)).toBe('01')
    expect(pad2(12)).toBe('12')
  })

  it('describes the autosave from a real new state', () => {
    const empty = describeAutosave(null)
    expect(empty.occupied).toBe(false)
    expect(empty.title).toMatch(/no autosave/i)
    const summary = describeAutosave(newState())
    expect(summary.occupied).toBe(true)
    expect(summary.day).toBe(1)
    expect(summary.chapter).toBe(1)
    expect(summary.title).toContain('Day 01')
  })
})

describe('portable save error copy', () => {
  it('maps every known reason and falls back for unknown', () => {
    for (const reason of ['too_large', 'invalid_json', 'invalid_format', 'future_version', 'invalid_state'] as const) {
      expect(portableErrorText(reason).length).toBeGreaterThan(8)
    }
    expect(portableErrorText(undefined)).toMatch(/import failed/i)
    expect(portableErrorText('something_new')).toMatch(/import failed/i)
  })
})
