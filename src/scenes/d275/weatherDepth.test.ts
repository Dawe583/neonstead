import { describe, expect, it } from 'vitest'
import type { Weather } from '../../systems/weather'
import type { DepthInk } from './weatherDepth'
import { dustDriftAO, tintDepthColor, weatherDepthProfile, wetSheen } from './weatherDepth'

const WEATHERS: Weather[] = ['clear', 'neon-rain', 'ember-dust', 'aurora', 'stormglass']

type Stamp = { color: number; x: number; y: number; w: number; h: number; alpha: number }

function recorder() {
  const stamps: Stamp[] = []
  const ink: DepthInk = (color, x, y, w, h, alpha = 1) => {
    stamps.push({ color, x, y, w, h, alpha })
  }
  return { stamps, ink }
}

const is24Bit = (color: number) => Number.isInteger(color) && color >= 0 && color <= 0xffffff

describe('weatherDepthProfile', () => {
  it('produces distinct, valid profiles for every weather kind', () => {
    const profiles = WEATHERS.map(kind => weatherDepthProfile(kind))
    const signatures = new Set<string>()
    for (const p of profiles) {
      expect(is24Bit(p.rimColor)).toBe(true)
      expect(is24Bit(p.bounceColor)).toBe(true)
      expect(p.aoStrength).toBeGreaterThan(0)
      expect(p.aoStrength).toBeLessThanOrEqual(1)
      expect(p.sheenAlpha).toBeGreaterThanOrEqual(0)
      expect(p.sheenAlpha).toBeLessThanOrEqual(1)
      expect(p.shadowAlpha).toBeGreaterThan(0)
      expect(p.shadowAlpha).toBeLessThanOrEqual(1)
      expect(p.contactBoost).toBeGreaterThan(0)
      expect(p.contactBoost).toBeLessThanOrEqual(2)
      signatures.add(JSON.stringify(p))
    }
    expect(signatures.size).toBe(WEATHERS.length)
  })

  it('returns fresh copies so callers cannot mutate the shared table', () => {
    const first = weatherDepthProfile('neon-rain')
    first.sheenAlpha = 99
    expect(weatherDepthProfile('neon-rain').sheenAlpha).toBeLessThanOrEqual(1)
  })

  it('enables wet sheen only for neon rain and stormglass', () => {
    expect(weatherDepthProfile('neon-rain').sheenAlpha).toBeGreaterThan(0)
    expect(weatherDepthProfile('stormglass').sheenAlpha).toBeGreaterThan(0)
    expect(weatherDepthProfile('clear').sheenAlpha).toBe(0)
    expect(weatherDepthProfile('ember-dust').sheenAlpha).toBe(0)
    expect(weatherDepthProfile('aurora').sheenAlpha).toBeLessThan(weatherDepthProfile('neon-rain').sheenAlpha)
  })
})

describe('wetSheen', () => {
  it('stays inside the rect with bounded alpha for all weathers and strengths', () => {
    for (const kind of WEATHERS) {
      const profile = weatherDepthProfile(kind)
      for (const strength of [-2, 0, .35, 1, 5, Number.NaN]) {
        const { stamps, ink } = recorder()
        wetSheen(ink, 100, 40, 32, 16, profile, strength)
        for (const s of stamps) {
          expect(is24Bit(s.color)).toBe(true)
          expect(s.alpha).toBeGreaterThan(0)
          expect(s.alpha).toBeLessThanOrEqual(.4)
          expect(s.w).toBeGreaterThan(0)
          expect(s.h).toBeGreaterThan(0)
          expect(s.x).toBeGreaterThanOrEqual(100)
          expect(s.y).toBeGreaterThanOrEqual(40)
          expect(s.x + s.w).toBeLessThanOrEqual(132)
          expect(s.y + s.h).toBeLessThanOrEqual(56)
        }
      }
    }
  })

  it('draws nothing for dry profiles and tiny rects', () => {
    const dry = recorder()
    wetSheen(dry.ink, 0, 0, 64, 32, weatherDepthProfile('clear'), 1)
    wetSheen(dry.ink, 0, 0, 64, 32, weatherDepthProfile('ember-dust'), 1)
    const tiny = recorder()
    wetSheen(tiny.ink, 0, 0, 3, 2, weatherDepthProfile('neon-rain'), 1)
    expect(dry.stamps).toHaveLength(0)
    expect(tiny.stamps).toHaveLength(0)
  })
})

describe('dustDriftAO', () => {
  it('stays inside the base band with bounded alpha for all weathers', () => {
    for (const kind of WEATHERS) {
      const { stamps, ink } = recorder()
      dustDriftAO(ink, 24, 80, 20, weatherDepthProfile(kind))
      expect(stamps.length).toBeGreaterThan(0)
      for (const s of stamps) {
        expect(is24Bit(s.color)).toBe(true)
        expect(s.alpha).toBeGreaterThan(0)
        expect(s.alpha).toBeLessThanOrEqual(.45)
        expect(s.w).toBeGreaterThan(0)
        expect(s.h).toBeGreaterThan(0)
        expect(s.x).toBeGreaterThanOrEqual(24)
        expect(s.x + s.w).toBeLessThanOrEqual(44)
        expect(s.y).toBeGreaterThanOrEqual(79)
        expect(s.y + s.h).toBeLessThanOrEqual(81)
      }
    }
  })

  it('handles narrow rects without stray marks', () => {
    const { stamps, ink } = recorder()
    dustDriftAO(ink, 5, 10, 1, weatherDepthProfile('ember-dust'))
    expect(stamps).toHaveLength(0)
  })
})

describe('tintDepthColor', () => {
  it('always returns a 24-bit color across weathers, palettes and minutes', () => {
    const colors = [0x000000, 0x664751, 0x9fdcff, 0xfff4e0, 0xffffff]
    const minutes = [-60, 0, 330, 720, 1170, 1439, 1440, 99999]
    for (const kind of WEATHERS) {
      for (const color of colors) {
        for (const minute of minutes) {
          expect(is24Bit(tintDepthColor(color, kind, minute))).toBe(true)
        }
      }
    }
  })

  it('wraps minutes so equivalent day times match', () => {
    expect(tintDepthColor(0x73515a, 'aurora', -60)).toBe(tintDepthColor(0x73515a, 'aurora', 1380))
    expect(tintDepthColor(0x73515a, 'aurora', 0)).toBe(tintDepthColor(0x73515a, 'aurora', 1440))
  })

  it('shifts colors deterministically and differently per weather', () => {
    const first = WEATHERS.map(kind => tintDepthColor(0x805c61, kind, 1290))
    const second = WEATHERS.map(kind => tintDepthColor(0x805c61, kind, 1290))
    expect(first).toEqual(second)
    expect(new Set(first).size).toBe(WEATHERS.length)
    expect(tintDepthColor(0x805c61, 'clear', 720)).not.toBe(tintDepthColor(0x805c61, 'clear', 1290))
  })
})

describe('determinism', () => {
  it('produces identical stamps on repeated calls', () => {
    const run = () => {
      const { stamps, ink } = recorder()
      const profile = weatherDepthProfile('stormglass')
      wetSheen(ink, 12, 6, 48, 20, profile, .8)
      dustDriftAO(ink, 12, 26, 48, profile)
      return stamps
    }
    expect(run()).toEqual(run())
  })
})
