import { describe, expect, it } from 'vitest'
import {
  MAX_RENDER_PIXEL_RATIO, MIN_RENDER_PIXEL_RATIO,
  deviceRenderRatio, nextRenderResolutionCap, qualityResolutionCap,
} from './renderResolution'

describe('HiDPI render resolution invariants', () => {
  it('preserves native 2x HiDPI on Retina displays without exceeding the cap', () => {
    expect(MAX_RENDER_PIXEL_RATIO).toBe(2)
    expect(MIN_RENDER_PIXEL_RATIO).toBe(1)
    expect(deviceRenderRatio(2, 2)).toBe(2)
    expect(deviceRenderRatio(3, 2)).toBe(2)
    expect(deviceRenderRatio(1.5, 2)).toBe(1.5)
    expect(deviceRenderRatio(2, 1)).toBe(1)
    expect(deviceRenderRatio(0, 2)).toBe(1)
    expect(deviceRenderRatio(Number.NaN, 99)).toBe(1)
  })

  it('maps saved quality settings to bounded backing-store pins', () => {
    expect(qualityResolutionCap('fast')).toBe(1)
    expect(qualityResolutionCap('sharp')).toBe(2)
    expect(qualityResolutionCap('auto')).toBe(0)
    expect(qualityResolutionCap('unknown')).toBe(0)
  })

  it('keeps adaptive caps within 1..2 even for non-finite inputs', () => {
    expect(nextRenderResolutionCap(2, 60, 0, 1000)).toEqual({ cap: 2, lowMs: 0 })
    expect(nextRenderResolutionCap(99, Number.NaN, 0, Number.NaN)).toEqual({ cap: 2, lowMs: 0 })
    expect(nextRenderResolutionCap(2, 40, 2000, 1000).cap).toBe(1)
    expect(nextRenderResolutionCap(0, 60, 500, 1000)).toEqual({ cap: 1, lowMs: 0 })
  })
})

describe('nextRenderResolutionCap', () => {
  it('keeps the cap while frame production is healthy', () => {
    expect(nextRenderResolutionCap(1.25, 58, 1200, 1000)).toEqual({ cap: 1.25, lowMs: 0 })
  })

  it('requires sustained low frame production before lowering resolution', () => {
    expect(nextRenderResolutionCap(1.25, 50, 1000, 1000)).toEqual({ cap: 1.25, lowMs: 2000 })
  })

  it('drops to the minimum cap after sustained low frame production', () => {
    expect(nextRenderResolutionCap(1.25, 50, 2000, 1000)).toEqual({ cap: 1, lowMs: 0 })
  })

  it('never raises the cap again during a session', () => {
    expect(nextRenderResolutionCap(1, 60, 0, 1000)).toEqual({ cap: 1, lowMs: 0 })
  })
})
