// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { loadSettings, type Settings } from '../../systems/settings'
import {
  HUD_SCALE_VAR,
  MOTION_ATTR,
  QUALITY_ATTR,
  applySettings,
  useSettingsRuntime,
} from './index'

afterEach(() => {
  cleanup()
  document.documentElement.removeAttribute(MOTION_ATTR)
  document.documentElement.removeAttribute(QUALITY_ATTR)
  document.documentElement.style.removeProperty(HUD_SCALE_VAR)
})

function settings(partial: Partial<Settings> = {}): Settings {
  return { ...loadSettings(), ...partial }
}

describe('applySettings in jsdom', () => {
  it('writes the CSS var and motion/quality attributes to the given root', () => {
    const root = document.createElement('div')
    applySettings(settings({ hudScale: 80, motion: 'off', quality: 'sharp' }), { root })
    expect(root.style.getPropertyValue(HUD_SCALE_VAR)).toBe('0.8')
    expect(root.getAttribute(MOTION_ATTR)).toBe('off')
    expect(root.getAttribute(QUALITY_ATTR)).toBe('sharp')
  })

  it('defaults to documentElement when no root is supplied', () => {
    applySettings(settings({ hudScale: 120, motion: 'on' }), { media: { matches: false } })
    expect(document.documentElement.style.getPropertyValue(HUD_SCALE_VAR)).toBe('1.2')
    expect(document.documentElement.getAttribute(MOTION_ATTR)).toBe('on')
  })

  it('applies via useSettingsRuntime hook', () => {
    const setPixelRatio = vi.fn()
    const root = document.createElement('div')
    const s = settings({ hudScale: 100, motion: 'auto', quality: 'fast' })
    function Probe() {
      const applied = useSettingsRuntime(s, { root, renderer: { setPixelRatio }, devicePixelRatio: 2 })
      return <span data-testid="dpr">{applied.pixelRatio}</span>
    }
    const { getByTestId } = render(<Probe />)
    expect(getByTestId('dpr').textContent).toBe('1')
    expect(root.getAttribute(QUALITY_ATTR)).toBe('fast')
    expect(setPixelRatio).toHaveBeenCalledWith(1)
  })
})
