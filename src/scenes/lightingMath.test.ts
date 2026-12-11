import { describe, expect, it } from 'vitest'
import { LIGHTING_TICK, bloomFrameSize } from './lightingMath'

describe('bloomFrameSize', () => {
  it('rounds bloom diameters up to compact atlas steps', () => {
    expect(bloomFrameSize(18)).toBe(24)
    expect(bloomFrameSize(70)).toBe(80)
  })

  it('clamps bloom frames to the generated atlas range', () => {
    expect(bloomFrameSize(5)).toBe(24)
    expect(bloomFrameSize(100)).toBe(112)
  })
})

describe('LIGHTING_TICK', () => {
  it('keeps ambient lighting updates below the display frame rate', () => {
    expect(LIGHTING_TICK).toBe(100)
  })
})
