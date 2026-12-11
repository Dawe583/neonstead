import { describe, expect, it } from 'vitest'
import { nextRenderResolutionCap } from './renderResolution'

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
