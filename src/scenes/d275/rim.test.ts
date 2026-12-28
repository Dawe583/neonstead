import { describe, expect, it } from 'vitest'
import type { Ink } from '../pixels'
import {
  bounceHalo, MAX_BOUNCE_ALPHA, MAX_HALO_RX, MAX_HALO_RY, MAX_RIM_ALPHA, MAX_RIM_PIXELS,
  MAX_SPILL_ALPHA, rimEdge, rimPixels, windowSpill,
} from './rim'

type Call = { color: number; x: number; y: number; w: number; h: number; alpha: number }

function mock() {
  const calls: Call[] = []
  const r: Ink = (color, x, y, w, h, alpha = 1) => { calls.push({ color, x, y, w, h, alpha }) }
  return { calls, r }
}

function assertValid(calls: Call[]) {
  for (const c of calls) {
    for (const n of [c.x, c.y, c.w, c.h]) expect(Number.isInteger(n)).toBe(true)
    expect(c.w).toBeGreaterThan(0)
    expect(c.h).toBeGreaterThan(0)
    expect(c.alpha).toBeGreaterThan(0)
    expect(c.alpha).toBeLessThanOrEqual(1)
  }
}

describe('2.75D rim and light helpers', () => {
  it('paints a sun rim on top/left edges and explicit single edges', () => {
    const sun = mock(), right = mock(), bottom = mock(), none = mock()
    rimEdge(sun.r, 4, 6, 20, 12, 0xbbaa99, 1)
    rimEdge(right.r, 4, 6, 20, 12, 0xbbaa99, .8, 'right')
    rimEdge(bottom.r, 4, 6, 20, 12, 0xbbaa99, .8, 'bottom')
    rimEdge(none.r, 4, 6, 20, 12, 0xbbaa99, 0)
    rimEdge(none.r, 4, 6, 0, 12, 0xbbaa99, 1)
    rimEdge(none.r, 4, 6, 20, 12, 0xbbaa99, Number.NaN)
    assertValid(sun.calls)
    assertValid(right.calls)
    assertValid(bottom.calls)
    expect(sun.calls).toHaveLength(2)
    expect(sun.calls[0]).toMatchObject({ x: 4, y: 6, w: 20, h: 1 })
    expect(sun.calls[1]).toMatchObject({ x: 4, y: 7, w: 1, h: 11 })
    expect(sun.calls[0].alpha).toBeLessThanOrEqual(MAX_RIM_ALPHA)
    expect(right.calls).toHaveLength(1)
    expect(right.calls[0]).toMatchObject({ x: 23, y: 6, w: 1, h: 12 })
    expect(bottom.calls[0]).toMatchObject({ x: 4, y: 17, w: 20, h: 1 })
    expect(none.calls).toHaveLength(0)
  })

  it('highlights top silhouette pixels and opposite vertical edges at dawn/dusk', () => {
    const mask = ['..###..', '.#####.', '#######', '.#####.']
    const noon = mock(), dawn = mock(), dusk = mock()
    rimPixels(noon.r, mask, 0xffffff, 1, 750)
    rimPixels(dawn.r, mask, 0xffffff, 1, 330)
    rimPixels(dusk.r, mask, 0xffffff, 1, 1170)
    assertValid(noon.calls)
    assertValid(dawn.calls)
    assertValid(dusk.calls)
    expect(noon.calls.length).toBeGreaterThan(0)
    expect(dawn.calls.length).toBeGreaterThan(noon.calls.length)
    // Dawn sun is east, so the upper-right silhouette edge is lit.
    expect(dawn.calls.some(c => c.x === 3 && c.y === 0)).toBe(true)
    // Dusk sun is west, so the upper-left silhouette edge is lit.
    expect(dusk.calls.some(c => c.x === 1 && c.y === 1)).toBe(true)
    expect(dawn.calls).not.toEqual(dusk.calls)
  })

  it('caps silhouette rim pixels for large masks', () => {
    const rows = Array.from({ length: 20 }, (_, y) => (y % 2 ? '' : '#'.repeat(40)))
    const big = mock()
    rimPixels(big.r, rows, 0xffffff, 1, 750)
    expect(big.calls.length).toBeLessThanOrEqual(MAX_RIM_PIXELS)
    expect(big.calls.length).toBeGreaterThan(0)
    assertValid(big.calls)
    const empty = mock()
    rimPixels(empty.r, [], 0xffffff, 1, 750)
    rimPixels(empty.r, rows, 0xffffff, 0, 750)
    expect(empty.calls).toHaveLength(0)
  })

  it('bounds bounce halos and window spill into clamps', () => {
    const halo = mock(), again = mock(), spill = mock(), bad = mock()
    bounceHalo(halo.r, 50.4, 60.6, 500, 500, 0xffaa55, 1)
    bounceHalo(again.r, 50.4, 60.6, 500, 500, 0xffaa55, 1)
    expect(halo.calls).toEqual(again.calls)
    assertValid(halo.calls)
    expect(halo.calls.every(c => c.alpha <= MAX_BOUNCE_ALPHA)).toBe(true)
    const widest = Math.max(...halo.calls.map(c => c.w))
    expect(widest).toBeLessThanOrEqual(MAX_HALO_RX * 2 + 2)
    const tallest = Math.max(...halo.calls.map(c => c.h))
    expect(tallest).toBeLessThanOrEqual(MAX_HALO_RY * 2 + 1)

    windowSpill(spill.r, 10, 20, 40, 12, 0xffcc88, 1)
    assertValid(spill.calls)
    expect(spill.calls.length).toBeLessThanOrEqual(4)
    expect(spill.calls.every(c => c.alpha <= MAX_SPILL_ALPHA)).toBe(true)
    for (const c of spill.calls) {
      expect(c.x).toBeGreaterThanOrEqual(10)
      expect(c.x + c.w).toBeLessThanOrEqual(50)
      expect(c.y).toBeGreaterThanOrEqual(20)
      expect(c.y + c.h).toBeLessThanOrEqual(32)
    }

    bounceHalo(bad.r, Number.NaN, 0, 10, 10, 0xffffff, 1)
    bounceHalo(bad.r, 0, 0, 10, 10, 0xffffff, 0)
    windowSpill(bad.r, 0, 0, 0, 10, 0xffffff, 1)
    windowSpill(bad.r, 0, 0, 10, 10, 0xffffff, -1)
    expect(bad.calls).toHaveLength(0)
  })
})
