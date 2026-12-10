import { describe, expect, it } from 'vitest'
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
