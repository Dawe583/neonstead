import { describe, expect, it } from 'vitest'
import type { Ink } from '../pixels'
import { capsuleHullDepth, capsuleShadow, railBallast, railSleeperShadow, RAIL_BED } from './railDepth'

type Call = { color: number; x: number; y: number; w: number; h: number; alpha: number }
const CYAN = 0x76d8e0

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

function assertWithin(calls: Call[], box: { x0: number; y0: number; x1: number; y1: number }) {
  for (const c of calls) {
    expect(c.x).toBeGreaterThanOrEqual(box.x0)
    expect(c.y).toBeGreaterThanOrEqual(box.y0)
    expect(c.x + c.w).toBeLessThanOrEqual(box.x1)
    expect(c.y + c.h).toBeLessThanOrEqual(box.y1)
  }
}

describe('2.75D rail and capsule depth', () => {
  it('paints a bounded horizontal ballast bed deterministically', () => {
    const a = mock(), b = mock()
    railBallast(a.r, 20, 40, 64, 'h', false, 750)
    railBallast(b.r, 20, 40, 64, 'h', false, 750)
    expect(a.calls).toEqual(b.calls)
    assertValid(a.calls)
    assertWithin(a.calls, { x0: 17, y0: 37, x1: 87, y1: 40 + RAIL_BED + 3 })
    expect(a.calls.some(c => c.color === CYAN)).toBe(false)
    // Sleeper joints repeat along the run and the north lip catches the sun.
    expect(a.calls.filter(c => c.alpha === .26).length).toBeGreaterThan(4)
  })

  it('rotates the ballast onto the vertical axis and adds powered cyan rim', () => {
    const h = mock(), v = mock(), night = mock()
    railBallast(h.r, 20, 40, 48, 'h', true, 750)
    railBallast(v.r, 20, 40, 48, 'v', true, 750)
    railBallast(night.r, 20, 40, 48, 'h', true, 1200)
    assertValid(h.calls)
    assertValid(v.calls)
    assertValid(night.calls)
    assertWithin(v.calls, { x0: 17, y0: 37, x1: 20 + RAIL_BED + 3, y1: 91 })
    expect(h.calls.some(c => c.color === CYAN)).toBe(true)
    expect(v.calls.some(c => c.color === CYAN)).toBe(true)
    const rimPeak = (calls: Call[]) => Math.max(...calls.filter(c => c.color === CYAN).map(c => c.alpha))
    expect(rimPeak(night.calls)).toBeGreaterThan(rimPeak(h.calls))
    // Vertical runs span the bed cross-axis (12px) in x and len in y.
    expect(Math.max(...v.calls.map(c => c.x + c.w))).toBeLessThanOrEqual(20 + RAIL_BED + 3)
  })

  it('clips sleeper AO strictly to its local bounds', () => {
    const m = mock()
    railSleeperShadow(m.r, 10, 20, 4, 3)
    assertValid(m.calls)
    assertWithin(m.calls, { x0: 9, y0: 20, x1: 15, y1: 28 })
    expect(m.calls.length).toBeGreaterThan(1)
    const bad = mock()
    railSleeperShadow(bad.r, 0, 0, 0, 3)
    railSleeperShadow(bad.r, Number.NaN, 0, 4, 3)
    expect(bad.calls).toHaveLength(0)
  })

  it('grounds and bevels the moving capsule hull and shadow', () => {
    const shadow = mock(), shadowHot = mock(), hull = mock(), hullHot = mock()
    capsuleShadow(shadow.r, 30, 50, 8, 3, false)
    capsuleShadow(shadowHot.r, 30, 50, 8, 3, true)
    capsuleHullDepth(hull.r, 20, 40, 24, 12, false)
    capsuleHullDepth(hullHot.r, 20, 40, 24, 12, true)
    for (const m of [shadow, shadowHot, hull, hullHot]) assertValid(m.calls)
    expect(shadowHot.calls.some(c => c.color === CYAN)).toBe(true)
    expect(shadow.calls.some(c => c.color === CYAN)).toBe(false)
    expect(hullHot.calls.some(c => c.color === CYAN)).toBe(true)
    expect(hull.calls.some(c => c.color === CYAN)).toBe(false)
    assertWithin(hull.calls, { x0: 19, y0: 39, x1: 45, y1: 53 })
    assertWithin(hullHot.calls, { x0: 19, y0: 39, x1: 45, y1: 53 })

    const bad = mock()
    capsuleShadow(bad.r, 0, 0, 0, 3, true)
    capsuleShadow(bad.r, Number.NaN, 0, 3, 3, true)
    capsuleHullDepth(bad.r, 0, 0, 0, 12, true)
    capsuleHullDepth(bad.r, 0, 0, 10, Number.NaN, true)
    railBallast(bad.r, 0, 0, 0, 'h', true)
    railBallast(bad.r, 0, 0, 10, 'diagonal' as 'h', true)
    railBallast(bad.r, Number.NaN, 0, 10, 'h', true)
    expect(bad.calls).toHaveLength(0)
  })
})
