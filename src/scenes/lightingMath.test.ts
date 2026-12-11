import { describe, expect, it } from 'vitest'
import { bloomFrameSize } from './lightingMath'

describe('bloomFrameSize', () => {
  it('rounds bloom diameters up to compact atlas steps', () => {
    expect(bloomFrameSize(18)).toBe(28)
    expect(bloomFrameSize(70)).toBe(100)
  })

  it('clamps bloom frames to the generated atlas range', () => {
    expect(bloomFrameSize(5)).toBe(24)
    expect(bloomFrameSize(100)).toBe(112)
  })
})
