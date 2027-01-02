import { describe, expect, it, vi } from 'vitest'
import { loadSettings, type Settings } from '../../systems/settings'
import {
  HUD_SCALE_VAR,
  MOTION_ATTR,
  QUALITY_ATTR,
  applySettings,
  qualityDprCap,
  resolveAppliedSettings,
  resolveMotion,
  resolvePixelRatio,
  settingsCssVars,
} from './index'

function settings(partial: Partial<Settings> = {}): Settings {
  return { ...loadSettings(), ...partial }
}

describe('settings runtime resolvers', () => {
  it('maps hudScale to the CSS custom property', () => {
    expect(settingsCssVars({ hudScale: 80 })).toEqual({ [HUD_SCALE_VAR]: '0.8' })
    expect(settingsCssVars({ hudScale: 100 })).toEqual({ [HUD_SCALE_VAR]: '1' })
    expect(settingsCssVars({ hudScale: 120 })).toEqual({ [HUD_SCALE_VAR]: '1.2' })
  })

  it('resolves motion from the explicit setting or OS media signal', () => {
    expect(resolveMotion('on', { matches: false })).toBe('on')
    expect(resolveMotion('off', { matches: true })).toBe('off')
    expect(resolveMotion('auto', { matches: true })).toBe('on')
    expect(resolveMotion('auto', { matches: false })).toBe('off')
    expect(resolveMotion('auto')).toBe('off')
  })

  it('maps quality to a DPR cap and a bounded device pixel ratio', () => {
    expect(qualityDprCap('fast')).toBe(1)
    expect(qualityDprCap('sharp')).toBe(2)
    expect(qualityDprCap('auto')).toBe(2)
    expect(resolvePixelRatio('fast', 3)).toBe(1)
    expect(resolvePixelRatio('sharp', 3)).toBe(2)
    expect(resolvePixelRatio('auto', 1.5)).toBe(1.5)
    expect(resolvePixelRatio('auto', 1.5, 1)).toBe(1)
  })
})

describe('applySettings', () => {
  it('applies CSS vars, data attributes, renderer DPR and audio volumes', () => {
    const setPixelRatio = vi.fn()
    const setVolume = vi.fn()
    const setMusicVolume = vi.fn()
    const setEffectsVolume = vi.fn()
    const result = applySettings(
      settings({ hudScale: 120, quality: 'fast', motion: 'auto', volume: 40, musicVolume: 25, effectsVolume: 70 }),
      {
        renderer: { setPixelRatio },
        audio: { setVolume, setMusicVolume, setEffectsVolume },
        media: { matches: true },
        devicePixelRatio: 3,
      },
    )

    expect(result).toMatchObject({
      hudScale: 120,
      motion: 'on',
      quality: 'fast',
      dprCap: 1,
      pixelRatio: 1,
      audioSynced: true,
    })
    expect(setPixelRatio).toHaveBeenCalledWith(1)
    expect(setVolume).toHaveBeenCalledWith(40)
    expect(setMusicVolume).toHaveBeenCalledWith(25)
    expect(setEffectsVolume).toHaveBeenCalledWith(70)
  })

  it('is safe with no DOM and no targets (node)', () => {
    const result = resolveAppliedSettings(settings({ hudScale: 80, quality: 'sharp', motion: 'off' }), {
      devicePixelRatio: 2,
    })
    expect(result.cssVars).toEqual({ [HUD_SCALE_VAR]: '0.8' })
    expect(result.motion).toBe('off')
    expect(result.pixelRatio).toBe(2)
    expect(result.audioSynced).toBe(false)
  })

  it('ignores a throwing audio bridge without failing', () => {
    const result = applySettings(settings(), {
      audio: {
        setVolume: () => { throw new Error('locked') },
      },
    })
    expect(result.motion).toBe('off')
    expect(result.quality).toBe('auto')
    expect(result.dprCap).toBe(2)
  })
})
