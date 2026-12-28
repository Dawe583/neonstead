import { describe, expect, it } from 'vitest'
import type { Ink } from '../pixels'
import { decorationDepth, lampPool, propShelf, signDepth } from './propShelf'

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

const ALL_KINDS = [
  'waylights', 'memorialPlanter', 'memoryBench', 'arkMemoryArch', 'seedTapestry',
  'tideGlassLantern', 'beaconWindchime', 'unknown-kind',
]

describe('2.75D prop grounding helpers', () => {
  it('builds deterministic shelves and pools within bounded rect counts', () => {
    const shelf = mock(), again = mock(), pool = mock()
    propShelf(shelf.r, 40, 60, 24, 0x8a6a58, 0x140e1e, 750)
    propShelf(again.r, 40, 60, 24, 0x8a6a58, 0x140e1e, 750)
    expect(shelf.calls).toEqual(again.calls)
    assertValid(shelf.calls)
    expect(shelf.calls.length).toBeGreaterThan(5)
    expect(shelf.calls.length).toBeLessThan(80)

    lampPool(pool.r, 40, 60, 0xffc070, 1)
    assertValid(pool.calls)
    expect(pool.calls.length).toBeGreaterThan(10)
    expect(pool.calls.length).toBeLessThan(80)
    // Strong pools add the wet-sheen band at the near edge; weak pools do not.
    expect(pool.calls.some(c => c.y === 62 && c.alpha <= .17 && c.w >= 20)).toBe(true)
    const weak = mock()
    lampPool(weak.r, 40, 60, 0xffc070, .3)
    expect(weak.calls.length).toBeLessThan(pool.calls.length)
    expect(weak.calls.some(c => c.y === 62 && c.alpha <= .17 && c.w >= 20)).toBe(false)
  })

  it('gives neon signs a mounting shadow, bounce halo and beveled face', () => {
    const sign = mock(), horizon = mock()
    signDepth(sign.r, 50, 70, 26, 12, 0x5a5470, 0x87e3e8, 750)
    signDepth(horizon.r, 50, 70, 26, 12, 0x5a5470, 0x87e3e8, 330)
    assertValid(sign.calls)
    assertValid(horizon.calls)
    expect(sign.calls.length).toBeGreaterThan(8)
    expect(sign.calls.some(c => c.color === 0x87e3e8)).toBe(true)
    // Panel top is above the foot anchor and the side face extends past the panel width.
    expect(sign.calls.some(c => c.y === 70 - 7 - 12)).toBe(true)
    expect(sign.calls.some(c => c.w === 2 && c.h === 12)).toBe(true)
    // Low sun throws the cast shadow sideways relative to the noon shadow.
    const noonShadow = sign.calls.find(c => c.color === 0x140e1e)
    const dawnShadow = horizon.calls.find(c => c.color === 0x140e1e)
    expect(noonShadow).toBeDefined()
    expect(dawnShadow).toBeDefined()
    expect(noonShadow!.alpha).toBeCloseTo(0.36 * 0.65, 5)
    expect(dawnShadow!.x).toBeLessThan(noonShadow!.x)
  })

  it('grounds every decoration footprint with AO and optional bounce', () => {
    for (const kind of ALL_KINDS) {
      const plain = mock(), lit = mock()
      decorationDepth(plain.r, 80, 90, kind)
      decorationDepth(lit.r, 80, 90, kind, { glow: 0x76d8e0 })
      assertValid(plain.calls)
      assertValid(lit.calls)
      expect(plain.calls.length).toBeGreaterThanOrEqual(2)
      expect(lit.calls.length).toBeGreaterThan(plain.calls.length)
      expect(lit.calls.some(c => c.color === 0x76d8e0)).toBe(true)
    }
  })

  it('clamps degenerate and non-finite inputs without emitting rects', () => {
    const bad = mock()
    propShelf(bad.r, Number.NaN, 10, 20, 0xffffff, 0x000000)
    propShelf(bad.r, 10, 10, 0, 0xffffff, 0x000000)
    propShelf(bad.r, 10, 10, -8, 0xffffff, 0x000000)
    lampPool(bad.r, 10, 10, 0xffffff, 0)
    lampPool(bad.r, Number.POSITIVE_INFINITY, 10, 0xffffff, 1)
    lampPool(bad.r, 10, 10, 0xffffff, Number.NaN)
    signDepth(bad.r, 10, 10, Number.NaN, 12, 0xffffff, 0xffffff)
    signDepth(bad.r, 10, 10, 20, 0, 0xffffff, 0xffffff)
    decorationDepth(bad.r, Number.NaN, 10, 'waylights')
    expect(bad.calls).toHaveLength(0)

    // Oversized widths are clamped to the 48px shelf budget.
    const huge = mock()
    propShelf(huge.r, 100, 100, 5000, 0xffffff, 0x000000)
    assertValid(huge.calls)
    expect(huge.calls.every(c => c.w <= 56)).toBe(true)
  })
})
