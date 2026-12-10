import { describe, expect, it } from 'vitest'
import { lightingActive } from './lightingMath'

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
