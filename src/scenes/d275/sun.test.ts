import { describe, expect, it } from 'vitest'
import { DAWN, DUSK, duskBlend, faceLight, rimStrength, shadowDelta, sunState } from './sun'

describe('2.75D sun model', () => {
  it('returns a finite unit sun vector and coherent faces across the day', () => {
    for (let m = 0; m <= 1440; m += 15) {
      const s = sunState(m)
      expect(Number.isFinite(s.x)).toBe(true)
      expect(Number.isFinite(s.y)).toBe(true)
      expect(Math.hypot(s.x, s.y)).toBeCloseTo(1, 2)
      expect(s.elevation).toBeGreaterThanOrEqual(0)
      expect(s.elevation).toBeLessThanOrEqual(1)
      expect(s.rimStrength).toBeGreaterThanOrEqual(0)
      expect(s.rimStrength).toBeLessThanOrEqual(1)
      expect(Number.isInteger(s.ambientTint)).toBe(true)
      expect(s.sunlitSide).toMatch(/^(north|east|south|west)$/)
    }
    expect(sunState(DAWN)).toMatchObject({ elevation: 0, rimStrength: 0, sunlitSide: 'east' })
    expect(sunState(750)).toMatchObject({ elevation: 1, sunlitSide: 'north' })
    expect(sunState(DUSK)).toMatchObject({ elevation: 0, rimStrength: 0, sunlitSide: 'west' })
  })

  it('wraps minutes and fades golden-hour cues off at night', () => {
    expect(sunState(750)).toEqual(sunState(750 + 1440 * 3))
    expect(sunState(-690)).toEqual(sunState(750))
    expect(duskBlend(750)).toBe(0)
    expect(duskBlend(330)).toBe(0)
    expect(duskBlend(1170)).toBe(0)
    expect(duskBlend(420)).toBeGreaterThan(0)
    expect(duskBlend(1080)).toBeGreaterThan(0)
    expect(rimStrength(330)).toBe(0)
    expect(rimStrength(1170)).toBe(0)
    expect(rimStrength(750)).toBeGreaterThan(rimStrength(345))
    expect(rimStrength(345)).toBeGreaterThan(0)
    expect(sunState(60).elevation).toBe(0)
    expect(Number.isFinite(sunState(Number.NaN).x)).toBe(true)
  })

  it('lights the sun-facing facade more than the opposite face', () => {
    expect(faceLight(750, 'north')).toBeGreaterThan(faceLight(750, 'south'))
    expect(faceLight(750, 'north')).toBeGreaterThan(faceLight(750, 'east'))
    // Morning sun in the east, evening sun in the west.
    expect(faceLight(420, 'east')).toBeGreaterThan(faceLight(420, 'west'))
    expect(faceLight(1080, 'west')).toBeGreaterThan(faceLight(1080, 'east'))
    // Every face keeps a floor so nothing goes pitch black in ambient light.
    for (let m = 0; m <= 1440; m += 30) {
      for (const face of ['north', 'east', 'south', 'west'] as const) {
        expect(faceLight(m, face)).toBeGreaterThan(0)
        expect(faceLight(m, face)).toBeLessThanOrEqual(1)
      }
    }
  })

  it('extends shadows away from the sun as height increases', () => {
    const ground = shadowDelta(750, 0)
    const lifted = shadowDelta(750, 80)
    expect(ground.dy).toBeGreaterThan(0)
    expect(lifted.dy).toBeGreaterThan(ground.dy)
    expect(lifted.elongation).toBeGreaterThan(ground.elongation)
    expect(lifted.alpha).toBeLessThan(ground.alpha)
    expect(lifted.alpha).toBeGreaterThanOrEqual(ground.alpha * 0.45)

    const dawn = shadowDelta(330, 40)
    expect(dawn.dx).toBeLessThanOrEqual(shadowDelta(330, 0).dx)
    const bad = shadowDelta(750, Number.NaN)
    expect(Number.isFinite(bad.dx)).toBe(true)
    expect(bad.alpha).toBe(shadowDelta(750, 0).alpha)
    expect(Number.isFinite(shadowDelta(Number.NaN, 10).dx)).toBe(true)
  })
})
