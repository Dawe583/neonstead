import { describe, expect, it } from 'vitest'
import { jumpHeightRatio } from '../../systems/jump'
import { sunShadowOffset } from '../depth'
import type { Ink } from '../pixels'
import { airborneShadow, castShadow, facadeCastShadow, MAX_SHADOW_ALPHA, shadowSortKey } from './shadow'

type Call = { color: number; x: number; y: number; w: number; h: number; alpha: number }
const capture = (): { r: Ink; calls: Call[] } => {
  const calls: Call[] = []
  const r: Ink = (color, x, y, w, h, alpha = 1) => { calls.push({ color, x, y, w, h, alpha }) }
  return { r, calls }
}
const centroid = (calls: Call[]) => {
  let wx = 0, wy = 0, total = 0
  for (const c of calls) {
    const weight = c.w * c.alpha
    wx += (c.x + c.w / 2) * weight
    wy += (c.y + .5) * weight
    total += weight
  }
  return { x: wx / total, y: wy / total }
}

describe('2.75D sun-driven shadows', () => {
  it('matches sunShadowOffset at ground level for castShadow and airborneShadow', () => {
    for (const minutes of [0, 60, 330, 450, 750, 1050, 1169, 1439, -90, 1530]) {
      const sun = sunShadowOffset(minutes)
      const air = airborneShadow(minutes, 0)
      expect(air.dx).toBe(sun.dx)
      expect(air.dy).toBe(sun.dy)
      expect(air.scaleX).toBe(sun.scaleX)
      expect(air.scaleY).toBe(1)
      expect(air.alpha).toBe(sun.alpha)

      const dawn = capture()
      castShadow(dawn.r, 100, 100, 8, 4, 330)
      const dusk = capture()
      castShadow(dusk.r, 100, 100, 8, 4, 1169)
      const noon = capture()
      castShadow(noon.r, 100, 100, 8, 4, 750)
      expect(centroid(dawn.calls).x).toBeLessThan(centroid(noon.calls).x)
      expect(centroid(noon.calls).x).toBeLessThan(centroid(dusk.calls).x)
    }
  })

  it('grows offset and flattens/fades shadow monotonically with airborne height', () => {
    const apex = 220 * 220 / (2 * 760)
    for (const minutes of [330, 750, 1169, 60]) {
      let prev = airborneShadow(minutes, 0)
      for (const height of [4, 8, 16, 24, apex]) {
        const next = airborneShadow(minutes, height)
        expect(next.dy).toBeGreaterThan(prev.dy)
        expect(Math.abs(next.dx)).toBeGreaterThanOrEqual(Math.abs(prev.dx))
        expect(next.alpha).toBeLessThan(prev.alpha)
        expect(next.scaleX).toBeLessThan(prev.scaleX)
        expect(next.scaleY).toBeLessThan(prev.scaleY)
        prev = next
      }
      const bakedLow = capture()
      castShadow(bakedLow.r, 0, 0, 10, 4, minutes, 0)
      const bakedHigh = capture()
      castShadow(bakedHigh.r, 0, 0, 10, 4, minutes, apex)
      expect(centroid(bakedHigh.calls).y).toBeGreaterThan(centroid(bakedLow.calls).y)
      const maxLow = Math.max(...bakedLow.calls.map(c => c.w * c.alpha))
      const maxHigh = Math.max(...bakedHigh.calls.map(c => c.w * c.alpha))
      expect(maxHigh).toBeLessThan(maxLow)
      const span = (calls: Call[]) => calls.reduce((sum, c) => sum + c.h, 0)
      expect(span(bakedHigh.calls)).toBeLessThan(span(bakedLow.calls))
    }
  })

  it('keeps alpha bounded across the full day, heights, and overrides', () => {
    for (let minutes = 0; minutes < 1440; minutes += 37) {
      for (const height of [0, 10, 32, 120]) {
        const air = airborneShadow(minutes, height)
        expect(air.alpha).toBeGreaterThanOrEqual(0)
        expect(air.alpha).toBeLessThanOrEqual(MAX_SHADOW_ALPHA)
        for (const opts of [{}, { alpha: 1 }, { alpha: 4 }, { alpha: -1 }, { softness: 2 }]) {
          const { r, calls } = capture()
          castShadow(r, 40, 40, 9, 3, minutes, height, opts)
          if (opts.alpha === -1) {
            expect(calls).toEqual([])
          } else {
            expect(calls.length).toBeGreaterThan(0)
            for (const c of calls) {
              expect(c.alpha).toBeGreaterThan(0)
              expect(c.alpha).toBeLessThanOrEqual(MAX_SHADOW_ALPHA)
            }
          }
        }
        for (const alpha of [undefined, 0, .2, 1, 5, -3]) {
          const { r, calls } = capture()
          facadeCastShadow(r, 40, 40, 24, 40, minutes, alpha)
          for (const c of calls) {
            expect(c.alpha).toBeGreaterThan(0)
            expect(c.alpha).toBeLessThanOrEqual(MAX_SHADOW_ALPHA)
          }
        }
      }
    }
  })

  it('is deterministic and day-periodic', () => {
    const a = capture()
    const b = capture()
    castShadow(a.r, 33, 44, 7, 3, 615, 12, { alpha: .8, softness: .3 })
    castShadow(b.r, 33, 44, 7, 3, 615 + 1440, 12, { alpha: .8, softness: .3 })
    expect(a.calls).toEqual(b.calls)
    expect(airborneShadow(615, 12)).toEqual(airborneShadow(615 - 1440, 12))

    const f1 = capture()
    const f2 = capture()
    facadeCastShadow(f1.r, 33, 44, 24, 48, 615)
    facadeCastShadow(f2.r, 33, 44, 24, 48, 615)
    expect(f1.calls).toEqual(f2.calls)
    expect(shadowSortKey(120, 18)).toBe(shadowSortKey(120, 18))
  })

  it('ignores degenerate sizes and always emits finite geometry', () => {
    for (const [rx, ry] of [[0, 3], [3, 0], [-4, 2], [2, -1], [NaN, 3], [3, Infinity]]) {
      const { r, calls } = capture()
      castShadow(r, 10, 10, rx, ry, 750, 10)
      expect(calls).toEqual([])
    }
    for (const [w, h] of [[0, 20], [20, 0], [-10, 20], [10, -20], [NaN, 20], [20, NaN]]) {
      const { r, calls } = capture()
      facadeCastShadow(r, 10, 10, w, h, 750)
      expect(calls).toEqual([])
    }
    const tiny = capture()
    castShadow(tiny.r, 10, 10, .01, .01, 1169, 32, { alpha: 2 })
    expect(tiny.calls.length).toBeGreaterThan(0)
    for (const c of tiny.calls) {
      expect(Number.isFinite(c.x + c.y + c.w + c.h + c.alpha)).toBe(true)
      expect(c.w).toBeGreaterThanOrEqual(1)
      expect(c.h).toBeGreaterThanOrEqual(1)
    }
  })

  it('sorts elevated actors deterministically by ground y with a bounded lift bias', () => {
    expect(shadowSortKey(100, 0)).toBe(100)
    expect(shadowSortKey(100, 20)).toBeGreaterThan(shadowSortKey(100, 0))
    expect(shadowSortKey(100, 40)).toBeGreaterThan(shadowSortKey(100, 20))
    expect(shadowSortKey(100, 400)).toBe(shadowSortKey(100, 96))
    expect(shadowSortKey(100, 32)).toBeLessThan(shadowSortKey(120, 0))
    expect(shadowSortKey(100, -10)).toBe(shadowSortKey(100, 0))
    expect(shadowSortKey(NaN, 10)).toBe(shadowSortKey(NaN, 0))
    expect(jumpHeightRatio(0)).toBe(0)
  })
})
