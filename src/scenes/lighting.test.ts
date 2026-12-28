import { describe, expect, it, vi } from 'vitest'

vi.mock('phaser', () => ({ default: { Scene: class {}, CANVAS: 1, WEBGL: 2 } }))
import { sunRimDirection, sunShadowOffset } from './depth'
import { ambient, lightFalloff, lightingBloomAlpha, lightingFill, LIGHT_SUN_MINUTES, LIGHT_TEXTURE_SIZE, MAX_LIGHT_RIM_ALPHA, sunLightVector } from './lighting'
import { bloomAlpha, bloomVisible, lightingActive } from './lightingMath'

describe('lightingActive', () => {
  it('is inactive when the shade texture would be effectively transparent', () => {
    expect(lightingActive(.029, .019)).toBe(false)
    expect(lightingActive(0, 0)).toBe(false)
  })

  it('is active for visible darkness or warmth', () => {
    expect(lightingActive(.03, 0)).toBe(true)
    expect(lightingActive(0, .02)).toBe(true)
  })
})

describe('expedition daylight bloom', () => {
  it('keeps optional daylight signal glows visible without weakening night bloom', () => {
    expect(bloomVisible(0, 0, [{ daytime: true }])).toBe(true)
    expect(bloomVisible(0, 0, [{}])).toBe(false)
    expect(bloomVisible(.5, 0, [{}])).toBe(true)
    expect(bloomAlpha(.8, 0, true)).toBeGreaterThan(.15)
    expect(bloomAlpha(.8, 0)).toBe(0)
    expect(bloomAlpha(.8, .5)).toBeCloseTo(.168)
  })
})

describe('2.75D sun-coherent lighting cues', () => {
  it('derives the light sun vector from the shared depth.ts / sun.ts shadow offset', () => {
    for (const minutes of [0, 330, 720, LIGHT_SUN_MINUTES, 1170, 1440]) {
      const sun = sunShadowOffset(minutes)
      const rim = sunRimDirection(minutes)
      const vector = sunLightVector(minutes)
      expect(vector.dx).toBe(sun.dx)
      expect(vector.dy).toBe(sun.dy)
      expect(vector.alpha).toBe(sun.alpha)
      expect(vector.edge).toBe(rim.edge)
      expect(vector.strength).toBe(rim.strength)
    }
  })

  it('bakes a deterministic, bounded light gradient biased toward the sun side', () => {
    const size = LIGHT_TEXTURE_SIZE
    const cx = size / 2 - .5
    const cy = size / 2 - .5
    for (let y = 0; y < size; y += 7) for (let x = 0; x < size; x += 7) {
      const a = lightFalloff(x, y, size, LIGHT_SUN_MINUTES)
      expect(a).toBeGreaterThanOrEqual(0)
      expect(a).toBeLessThanOrEqual(1)
      expect(a).toBe(lightFalloff(x, y, size, LIGHT_SUN_MINUTES))
    }
    // Shadow falls south-east at 900, so the sunward north-west half is brighter.
    expect(lightFalloff(cx - 16, cy - 16, size, LIGHT_SUN_MINUTES))
      .toBeGreaterThan(lightFalloff(cx + 16, cy + 16, size, LIGHT_SUN_MINUTES))
    // No glow leaks outside the light radius; rim boost cannot exceed its cap.
    expect(lightFalloff(0, 0, size, LIGHT_SUN_MINUTES)).toBe(0)
    expect(lightFalloff(size - 1, size - 1, size, LIGHT_SUN_MINUTES)).toBe(0)
    expect(MAX_LIGHT_RIM_ALPHA).toBeLessThan(.2)
  })

  it('clamps shade fills and bloom alpha so glow stays bounded', () => {
    const fill = lightingFill(LIGHT_SUN_MINUTES, 9, 9)
    expect(fill.darkAlpha).toBeCloseTo(.72)
    expect(fill.warmAlpha).toBeCloseTo(.2)
    expect(fill.warmColor).toBeGreaterThanOrEqual(0)
    expect(fill.warmColor).toBeLessThanOrEqual(0xffffff)
    expect(lightingFill(Number.NaN, Number.NaN, Number.NaN).darkAlpha).toBe(0)
    expect(lightingBloomAlpha(999, 1, true)).toBeLessThanOrEqual(1)
    expect(lightingBloomAlpha(-4, 1, true)).toBe(0)
    expect(lightingBloomAlpha(.8, .5)).toBeCloseTo(bloomAlpha(.8, .5))
    expect(ambient(13)).toEqual(ambient(13))
  })
})
