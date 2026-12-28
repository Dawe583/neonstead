import { describe, expect, it } from 'vitest'
import type { Ink } from '../pixels'
import { OUTLINE, shade } from '../pixels'
import { bevelRect, parapet, plinth, raisedPanel, steppedEdge } from './bevel'
import type { BevelColors } from './bevel'

type Call = { color: number; x: number; y: number; w: number; h: number; alpha: number }

const COLORS: BevelColors = { base: 0x77636a, light: 0xa99298, dark: 0x433842, trim: 0xe5ad62 }

function mockInk() {
  const calls: Call[] = []
  const r: Ink = (color, x, y, w, h, alpha = 1) => { calls.push({ color, x, y, w, h, alpha }) }
  return { calls, r }
}

function assertWithin(calls: Call[], box: { x: number; y: number; w: number; h: number }) {
  for (const c of calls) {
    for (const n of [c.x, c.y, c.w, c.h]) expect(Number.isInteger(n)).toBe(true)
    expect(c.w).toBeGreaterThan(0)
    expect(c.h).toBeGreaterThan(0)
    expect(c.x).toBeGreaterThanOrEqual(box.x)
    expect(c.y).toBeGreaterThanOrEqual(box.y)
    expect(c.x + c.w).toBeLessThanOrEqual(box.x + box.w)
    expect(c.y + c.h).toBeLessThanOrEqual(box.y + box.h)
    expect(Number.isFinite(c.alpha)).toBe(true)
    expect(c.alpha).toBeGreaterThanOrEqual(0)
    expect(c.alpha).toBeLessThanOrEqual(1)
  }
}

function assertDisjoint(calls: Call[]) {
  for (let i = 0; i < calls.length; i++) for (let j = i + 1; j < calls.length; j++) {
    const a = calls[i], b = calls[j]
    const overlapX = a.x < b.x + b.w && b.x < a.x + a.w
    const overlapY = a.y < b.y + b.h && b.y < a.y + a.h
    expect(overlapX && overlapY).toBe(false)
  }
}

describe('2.75D bevel primitives', () => {
  it('paints a crisp 1px bevel with sunlit north/west and shaded south/east', () => {
    const a = mockInk(), b = mockInk()
    bevelRect(a.r, 10, 20, 16, 12, COLORS)
    bevelRect(b.r, 10, 20, 16, 12, COLORS)
    expect(a.calls).toEqual(b.calls)
    assertWithin(a.calls, { x: 10, y: 20, w: 16, h: 12 })
    assertDisjoint(a.calls)
    expect(a.calls[0]).toMatchObject({ color: COLORS.light, x: 10, y: 20, w: 16, h: 1 })
    expect(a.calls[1]).toMatchObject({ color: COLORS.dark, x: 10, y: 31, w: 16, h: 1 })
    expect(a.calls[2]).toMatchObject({ color: COLORS.light, x: 10, y: 21, w: 1, h: 10 })
    expect(a.calls[3]).toMatchObject({ color: COLORS.dark, x: 25, y: 21, w: 1, h: 10 })
    expect(a.calls[4]).toMatchObject({ color: COLORS.base, x: 11, y: 21, w: 14, h: 10 })
  })

  it('adds optional cornice trim and clamps alpha without double-blending', () => {
    const plain = mockInk(), trimmed = mockInk(), faint = mockInk(), negative = mockInk()
    bevelRect(plain.r, 0, 0, 12, 8, COLORS, { alpha: 2, trim: false })
    bevelRect(trimmed.r, 0, 0, 12, 8, COLORS, { alpha: 2, trim: true })
    bevelRect(negative.r, 0, 0, 12, 8, COLORS, { alpha: -1, trim: true })
    bevelRect(faint.r, 0, 0, 12, 8, COLORS, { alpha: 0.35, trim: true })
    expect(plain.calls.every(c => c.alpha === 1)).toBe(true)
    expect(trimmed.calls.every(c => c.alpha === 1)).toBe(true)
    expect(negative.calls).toHaveLength(0)
    expect(faint.calls.every(c => c.alpha === 0.35)).toBe(true)
    expect(plain.calls.some(c => c.color === COLORS.trim)).toBe(false)
    expect(trimmed.calls.some(c => c.color === COLORS.trim && c.y === 6 && c.h === 1)).toBe(true)
    assertDisjoint(faint.calls)
    assertWithin(faint.calls, { x: 0, y: 0, w: 12, h: 8 })
    const nan = mockInk()
    bevelRect(nan.r, 0, 0, 12, 8, COLORS, { alpha: Number.NaN })
    expect(nan.calls).toHaveLength(0)
  })

  it('handles degenerate and fractional sizes safely across every primitive', () => {
    const sizes = [-4, 0, 0.4, 1, 1.6, 2, 3, 4, 5, 7, 9, 15]
    for (const w of sizes) for (const h of sizes) {
      const m = mockInk()
      bevelRect(m.r, 3.6, -2.4, w, h, COLORS, { alpha: .5, trim: true })
      assertWithin(m.calls, { x: 4, y: -2, w: Math.max(0, Math.round(w)), h: Math.max(0, Math.round(h)) })
      assertDisjoint(m.calls)
      const p = mockInk()
      parapet(p.r, 3.6, -2.4, w, h, COLORS, 8)
      assertWithin(p.calls, { x: 4, y: -2, w: Math.max(0, Math.round(w)), h: Math.max(0, Math.round(h)) + 6 })
      const pl = mockInk()
      plinth(pl.r, 3.6, -2.4, w, COLORS, h)
      assertWithin(pl.calls, { x: 4, y: -2, w: Math.max(0, Math.round(w)), h: Math.max(0, Math.round(h)) })
      const rp = mockInk()
      raisedPanel(rp.r, 3.6, -2.4, w, h, COLORS)
      assertWithin(rp.calls, { x: 4, y: -2, w: Math.max(0, Math.round(w)), h: Math.max(0, Math.round(h)) })
      assertDisjoint(rp.calls)
    }
    const bad = mockInk()
    bevelRect(bad.r, Number.NaN, 0, 10, 10, COLORS)
    bevelRect(bad.r, 0, Number.POSITIVE_INFINITY, 10, 10, COLORS)
    parapet(bad.r, 0, 0, Number.NaN, 5, COLORS, 2)
    plinth(bad.r, 0, 0, 10, COLORS, Number.NaN)
    raisedPanel(bad.r, 0, 0, Number.POSITIVE_INFINITY, 10, COLORS)
    steppedEdge(bad.r, 0, 0, Number.NaN, 'x', COLORS)
    expect(bad.calls).toHaveLength(0)
  })

  it('builds a parapet with sunlit coping, shaded cornice and bounded overhang AO', () => {
    const m = mockInk(), noAo = mockInk()
    parapet(m.r, 8, 4, 32, 9, COLORS, 3)
    parapet(noAo.r, 8, 4, 32, 9, COLORS, 0)
    assertWithin(m.calls, { x: 8, y: 4, w: 32, h: 12 })
    assertWithin(noAo.calls, { x: 8, y: 4, w: 32, h: 9 })
    expect(m.calls.some(c => c.y === 13 && c.color === shade(COLORS.base, -.38) && c.alpha === .7)).toBe(true)
    expect(m.calls.some(c => c.y === 14 && c.h === 1 && c.alpha === .55)).toBe(true)
    expect(noAo.calls.every(c => c.y + c.h <= 13)).toBe(true)
    expect(m.calls.some(c => c.y === 5 && c.color === COLORS.light)).toBe(true)
    expect(m.calls.some(c => c.y === 11 && c.color === COLORS.trim)).toBe(true)
    expect(m.calls.filter(c => c.y >= 13).length).toBe(2)
  })

  it('grounds a plinth with vertical joints and contact AO', () => {
    const m = mockInk(), tiny = mockInk()
    plinth(m.r, 2, 30, 24, COLORS, 6)
    plinth(tiny.r, 2, 30, 3, COLORS, 2)
    assertWithin(m.calls, { x: 2, y: 30, w: 24, h: 6 })
    assertWithin(tiny.calls, { x: 2, y: 30, w: 3, h: 2 })
    expect(m.calls.some(c => c.color === shade(COLORS.base, -.4) && c.y === 35 && c.w === 22)).toBe(true)
    expect(m.calls.some(c => c.color === COLORS.trim && c.y === 34 && c.w === 22)).toBe(true)
    const joints = m.calls.filter(c => c.w === 1 && c.h === 3 && c.alpha === .6)
    expect(joints.map(c => c.x)).toEqual([6, 14, 22])
  })

  it('draws stepped bevel edges along both axes with light lip and shaded riser', () => {
    const horizontal = mockInk(), vertical = mockInk(), empty = mockInk()
    steppedEdge(horizontal.r, 5, 7, 18, 'x', COLORS)
    steppedEdge(vertical.r, 5, 7, 18, 'y', COLORS)
    steppedEdge(empty.r, 5, 7, 0, 'x', COLORS)
    steppedEdge(empty.r, 5, 7, -3, 'y', COLORS)
    assertWithin(horizontal.calls, { x: 5, y: 7, w: 18, h: 2 })
    assertWithin(vertical.calls, { x: 5, y: 7, w: 2, h: 18 })
    expect(empty.calls).toHaveLength(0)
    expect(horizontal.calls[0]).toMatchObject({ color: COLORS.light, x: 5, y: 7, w: 18, h: 1 })
    expect(horizontal.calls[1]).toMatchObject({ color: shade(COLORS.base, -.3), x: 5, y: 8, w: 18, h: 1 })
    expect(vertical.calls[0]).toMatchObject({ color: COLORS.light, x: 5, y: 7, w: 1, h: 18 })
    expect(vertical.calls[1]).toMatchObject({ color: shade(COLORS.base, -.3), x: 6, y: 7, w: 1, h: 18 })
    for (const c of [...horizontal.calls, ...vertical.calls]) expect(c.w > 0 && c.h > 0).toBe(true)
  })

  it('renders HUD-style raised panels with OUTLINE frame and inset bevel', () => {
    const m = mockInk(), again = mockInk()
    raisedPanel(m.r, 12, 9, 40, 20, COLORS)
    raisedPanel(again.r, 12, 9, 40, 20, COLORS)
    expect(m.calls).toEqual(again.calls)
    assertWithin(m.calls, { x: 12, y: 9, w: 40, h: 20 })
    assertDisjoint(m.calls)
    expect(m.calls.slice(0, 4).every(c => c.color === OUTLINE)).toBe(true)
    expect(m.calls.some(c => c.color === COLORS.light && c.y === 10 && c.x === 13)).toBe(true)
    expect(m.calls.some(c => c.color === COLORS.dark && c.y === 27 && c.x === 13)).toBe(true)
    expect(m.calls.some(c => c.color === COLORS.trim && c.y === 26 && c.w === 36)).toBe(true)
  })
})
