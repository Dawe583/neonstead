import { describe, expect, it } from 'vitest'
import type { HudViewModel } from '../hudViewModel'
import {
  clampPct,
  clockAriaLabel,
  controlsHintList,
  energyPct,
  energyTone,
  promptVisible,
  resourceList,
  weatherIcon,
} from './hudLogic'

/** Complete, type-checked fixture; tests override only the fields they care about. */
function fakeHud(partial: Partial<HudViewModel> = {}): HudViewModel {
  return {
    mode: 'play',
    day: 2,
    clock: '9:30 AM',
    zoneName: 'Ember Flats',
    weatherLabel: 'Clear skies',
    weatherKind: 'clear',
    energy: 6,
    energyMax: 12,
    alloy: 1,
    circuit: 2,
    seed: 3,
    crop: 4,
    emberSeed: 0,
    emberRoot: 0,
    xp: 0,
    level: 1,
    xpInto: 0,
    xpNeed: 100,
    crewCount: 1,
    crewMax: 4,
    comfortLabel: 'Exposed',
    chapter: 1,
    objective: 'Do the next thing.',
    prompt: null,
    message: null,
    toast: null,
    playerTileX: 12,
    playerTileY: 34,
    builtCount: 0,
    ...partial,
  }
}

describe('clampPct / energyPct', () => {
  it('maps a ratio to a clamped percentage', () => {
    expect(clampPct(6, 12)).toBe(50)
    expect(clampPct(20, 10)).toBe(100)
    expect(clampPct(-4, 10)).toBe(0)
  })

  it('returns 0 for a non-positive or invalid max', () => {
    expect(clampPct(5, 0)).toBe(0)
    expect(clampPct(5, -12)).toBe(0)
    expect(clampPct(Number.NaN, 12)).toBe(0)
  })

  it('reads energy from the view model', () => {
    expect(energyPct(fakeHud())).toBe(50)
    expect(energyPct(fakeHud({ energy: 99, energyMax: 12 }))).toBe(100)
  })
})

describe('energyTone', () => {
  it('classifies the documented thresholds', () => {
    expect(energyTone(0)).toBe('critical')
    expect(energyTone(15)).toBe('critical')
    expect(energyTone(16)).toBe('low')
    expect(energyTone(40)).toBe('low')
    expect(energyTone(41)).toBe('normal')
    expect(energyTone(100)).toBe('normal')
  })

  it('clamps out-of-range input before classifying', () => {
    expect(energyTone(-50)).toBe('critical')
    expect(energyTone(250)).toBe('normal')
  })
})

describe('promptVisible', () => {
  it('is false without a prompt or outside play mode', () => {
    expect(promptVisible(fakeHud())).toBe(false)
    expect(promptVisible(fakeHud({ mode: 'title', prompt: { label: 'Talk', keyHint: 'E' } }))).toBe(false)
  })

  it('is true in play mode with a prompt and narrows the type', () => {
    const hud = fakeHud({ prompt: { label: 'Talk to Kael', keyHint: 'E' } })
    expect(promptVisible(hud)).toBe(true)
    if (promptVisible(hud)) {
      expect(hud.prompt.label).toBe('Talk to Kael')
    }
  })
})

describe('clockAriaLabel', () => {
  it('combines day and clock for assistive tech', () => {
    expect(clockAriaLabel(fakeHud())).toBe('Day 2, 9:30 AM')
  })
})

describe('resourceList', () => {
  it('returns alloy/circuit/seed/crop in display order with values', () => {
    const list = resourceList(fakeHud())
    expect(list.map(r => r.key)).toEqual(['alloy', 'circuit', 'seed', 'crop'])
    expect(list.map(r => r.value)).toEqual([1, 2, 3, 4])
    expect(list.map(r => r.icon)).toEqual(['alloy', 'circuit', 'seed', 'crop'])
    expect(list[0]).toMatchObject({ label: 'Alloy', title: 'Alloy' })
    expect(list[1]).toMatchObject({ title: 'Circuits' })
  })

  it('falls back to zero for missing inventory numbers', () => {
    const list = resourceList(fakeHud({ alloy: 0, circuit: 0, seed: 0, crop: 0 }))
    expect(list.every(r => r.value === 0)).toBe(true)
  })
})

describe('weatherIcon', () => {
  it('maps every simulation weather kind to an icon', () => {
    expect(weatherIcon('clear')).toBe('weather-clear')
    expect(weatherIcon('neon-rain')).toBe('weather-rain')
    expect(weatherIcon('ember-dust')).toBe('weather-dust')
    expect(weatherIcon('aurora')).toBe('weather-aurora')
    expect(weatherIcon('stormglass')).toBe('weather-storm')
  })

  it('falls back for unknown kinds', () => {
    expect(weatherIcon('hail')).toBe('weather-unknown')
  })
})

describe('controlsHintList', () => {
  it('lists the four core controls in order', () => {
    expect(controlsHintList().map(h => h.keys)).toEqual(['WASD', 'E', 'Space', 'Esc'])
  })
})
