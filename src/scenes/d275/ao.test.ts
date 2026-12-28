import { describe, expect, it } from 'vitest'
import type { Ink } from '../pixels'
import { AO_COLOR, aoRamp, contactAO, cornerAO, overhangAO, wallFloorAO } from './ao'

type Rect = { color: number; x: number; y: number; w: number; h: number; alpha: number }

function recorder() {
  const rects: Rect[] = []
  const r: Ink = (color, x, y, w, h, alpha = 1) => { rects.push({ color, x, y, w, h, alpha }) }
  return { r, rects }
}

function assertWellFormed(rects: Rect[], color = AO_COLOR) {
  expect(rects.length).toBeGreaterThan(0)
  for (const q of rects) {
    expect(q.color).toBe(color)
    for (const v of [q.x, q.y, q.w, q.h]) expect(Number.isInteger(v)).toBe(true)
    expect(q.w).toBeGreaterThan(0)
    expect(q.h).toBeGreaterThan(0)
    expect(q.alpha).toBeGreaterThan(0)
    expect(q.alpha).toBeLessThanOrEqual(1)
    expect(Number.isFinite(q.alpha)).toBe(true)
  }
}

describe('ambient occlusion primitives', () => {
  it('aoRamp returns bounded monotonic alpha/offset pairs', () => {
    const ramp = aoRamp(.8, 5)
    expect(ramp).toHaveLength(5)
    expect(ramp.map(b => b.offset)).toEqual([0, 1, 2, 3, 4])
    for (let i = 1; i < ramp.length; i++) {
      expect(ramp[i].alpha).toBeLessThan(ramp[i - 1].alpha)
    }
    expect(ramp[0].alpha).toBe(.8)
    expect(aoRamp(3, -4)).toEqual([{ offset: 0, alpha: 1 }])
    expect(aoRamp(-1, 999).length).toBe(16)
    expect(aoRamp(Number.NaN, Number.NaN)).toEqual([{ offset: 0, alpha: .4 }])
    expect(aoRamp(Number.POSITIVE_INFINITY, 1)).toEqual([{ offset: 0, alpha: 1 }])
  })

  it('contactAO paints bounded integer elliptical bands with valid alpha', () => {
    const { r, rects } = recorder()
    contactAO(r, 40, 60, 12, 5, 0x291e30, .4)
    assertWellFormed(rects, 0x291e30)
    for (const q of rects) {
      expect(q.x).toBeGreaterThanOrEqual(40 - 12)
      expect(q.x + q.w).toBeLessThanOrEqual(40 + 12)
      expect(q.y).toBeGreaterThanOrEqual(60 - 5)
      expect(q.y + q.h).toBeLessThanOrEqual(60 + 5)
    }
    expect(rects.length).toBeGreaterThan(20)
    // Widest at the contact center, narrower toward ellipse tips.
    const center = rects.filter(q => q.y === 60).map(q => q.w)
    expect(Math.max(...center)).toBeGreaterThan(12)

    const again = recorder()
    contactAO(again.r, 40, 60, 12, 5, 0x291e30, .4)
    expect(again.rects).toEqual(rects)
  })

  it('cornerAO darkens two adjacent sides within the given rect', () => {
    const { r, rects } = recorder()
    cornerAO(r, 10, 20, 50, 40, 0x291e30, .36)
    assertWellFormed(rects, 0x291e30)
    expect(rects).toHaveLength(6)
    for (const q of rects) {
      expect(q.x).toBeGreaterThanOrEqual(10)
      expect(q.x + q.w).toBeLessThanOrEqual(60)
      expect(q.y).toBeGreaterThanOrEqual(20)
      expect(q.y + q.h).toBeLessThanOrEqual(60)
    }
    const top = rects.filter(q => q.h === 1).sort((a, b) => a.y - b.y)
    const left = rects.filter(q => q.w === 1).sort((a, b) => a.x - b.x)
    expect(top.map(q => q.y)).toEqual([20, 21, 22])
    expect(left.map(q => q.x)).toEqual([10, 11, 12])
    expect(top[0].alpha).toBeGreaterThan(top[1].alpha)
    expect(left[0].alpha).toBeGreaterThan(left[1].alpha)
    expect(top[0].x).toBe(10)
    expect(top[0].w).toBe(50)
    expect(left[0].y).toBe(20)
    expect(left[0].h).toBe(40)

    const again = recorder()
    cornerAO(again.r, 10, 20, 50, 40, 0x291e30, .36)
    expect(again.rects).toEqual(rects)
  })

  it('wallFloorAO emits a grounded fading band at the wall base', () => {
    const { r, rects } = recorder()
    wallFloorAO(r, 12, 45, 200, 0x291e30, .42)
    assertWellFormed(rects, 0x291e30)
    expect(rects).toHaveLength(4)
    expect(rects.map(q => q.y)).toEqual([45, 46, 47, 48])
    expect(rects.every(q => q.x === 12 && q.w === 200 && q.h === 1)).toBe(true)
    for (let i = 1; i < rects.length; i++) {
      expect(rects[i].alpha).toBeLessThan(rects[i - 1].alpha)
    }
  })

  it('overhangAO emits bounded Bayer-dithered pixels', () => {
    const { r, rects } = recorder()
    overhangAO(r, 8, 100, 16, 6, 0x291e30, .5)
    assertWellFormed(rects, 0x291e30)
    for (const q of rects) {
      expect(q.x).toBeGreaterThanOrEqual(8)
      expect(q.x).toBeLessThan(24)
      expect(q.y).toBeGreaterThanOrEqual(100)
      expect(q.y).toBeLessThan(106)
      expect(q.w).toBe(1)
      expect(q.h).toBe(1)
    }
    const lastRow = rects.filter(q => q.y === 105)
    expect(lastRow.length).toBeGreaterThan(0)
    expect(new Set(lastRow.map(q => q.alpha)).size).toBeGreaterThan(1)

    const again = recorder()
    overhangAO(again.r, 8, 100, 16, 6, 0x291e30, .5)
    expect(again.rects).toEqual(rects)
  })

  it('overhangAO dithered falloff is monotonically decreasing', () => {
    const { r, rects } = recorder()
    overhangAO(r, 0, 0, 8, 8, AO_COLOR, .4)
    const inkByRow = (dy: number) => rects.filter(q => q.y === dy).reduce((sum, q) => sum + q.alpha, 0)
    // Rows separated by the 4x4 Bayer period share the same dither phase.
    for (let dy = 0; dy < 4; dy++) {
      expect(inkByRow(dy)).toBeGreaterThan(inkByRow(dy + 4))
    }
    const blockInk = (start: number) => inkByRow(start) + inkByRow(start + 1) + inkByRow(start + 2) + inkByRow(start + 3)
    expect(blockInk(0)).toBeGreaterThan(blockInk(4))
    // Alpha levels are quantized in strength / 7 steps.
    for (const q of rects) expect(Math.round(q.alpha / (.4 / 7)) * (.4 / 7)).toBeCloseTo(q.alpha, 4)
  })

  it('handles degenerate and extreme inputs without drawing unbounded geometry', () => {
    const degenerate = recorder()
    contactAO(degenerate.r, 0, 0, 0, 5)
    contactAO(degenerate.r, 0, 0, 5, -1)
    contactAO(degenerate.r, 0, 0, 5, 5, AO_COLOR, 0)
    contactAO(degenerate.r, Number.NaN, Number.POSITIVE_INFINITY, Number.NaN, 5)
    cornerAO(degenerate.r, 0, 0, 0, 10)
    cornerAO(degenerate.r, 0, 0, 10, -3)
    cornerAO(degenerate.r, 0, 0, 10, 10, AO_COLOR, -2)
    wallFloorAO(degenerate.r, 0, 0, 0)
    wallFloorAO(degenerate.r, 0, 0, Number.NEGATIVE_INFINITY)
    overhangAO(degenerate.r, 0, 0, 10, 0)
    overhangAO(degenerate.r, 0, 0, -10, 6)
    overhangAO(degenerate.r, 0, 0, 10, 6, AO_COLOR, 0)
    expect(degenerate.rects).toEqual([])

    const clamped = recorder()
    contactAO(clamped.r, 0, 0, 1e6, 1e6, AO_COLOR, 5)
    expect(clamped.rects.length).toBeLessThanOrEqual(257 * 3)
    assertWellFormed(clamped.rects)

    const wide = recorder()
    cornerAO(wide.r, 0, 0, 1e9, 1e9, AO_COLOR, 5)
    wallFloorAO(wide.r, 0, 0, 1e9, AO_COLOR, 5)
    overhangAO(wide.r, 0, 0, 1e9, 1e9, AO_COLOR, 5)
    assertWellFormed(wide.rects)
    expect(wide.rects.length).toBeLessThanOrEqual(6 + 4 + MAX_OVERHANG_LIMIT * MAX_SPAN_LIMIT)
    expect(Math.max(...wide.rects.map(q => q.x + q.w))).toBeLessThanOrEqual(MAX_SPAN_LIMIT)
    expect(Math.max(...wide.rects.map(q => q.y + q.h))).toBeLessThanOrEqual(MAX_SPAN_LIMIT)
  })
})

const MAX_SPAN_LIMIT = 1024
const MAX_OVERHANG_LIMIT = 16
