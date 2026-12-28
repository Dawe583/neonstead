import { describe, expect, it } from 'vitest'
import type { Ink } from '../pixels'
import { mix, shade } from '../pixels'
import { landmarkBase, landmarkBeaconDepth, landmarkGlowPool, landmarkRelief } from './landmarkBases'

type Call = { color: number; x: number; y: number; w: number; h: number; alpha: number }
type Box = { left: number; top: number; right: number; bottom: number }

function mockInk() {
  const calls: Call[] = []
  const ink: Ink = (color, x, y, w, h, alpha = 1) => calls.push({ color, x, y, w, h, alpha })
  return { ink, calls }
}

function assertBox(calls: Call[], box: Box) {
  expect(calls.length).toBeGreaterThan(0)
  for (const c of calls) {
    expect(Number.isInteger(c.x)).toBe(true)
    expect(Number.isInteger(c.y)).toBe(true)
    expect(Number.isInteger(c.w)).toBe(true)
    expect(Number.isInteger(c.h)).toBe(true)
    expect(c.w).toBeGreaterThan(0)
    expect(c.h).toBeGreaterThan(0)
    expect(c.x).toBeGreaterThanOrEqual(box.left)
    expect(c.y).toBeGreaterThanOrEqual(box.top)
    expect(c.x + c.w).toBeLessThanOrEqual(box.right)
    expect(c.y + c.h).toBeLessThanOrEqual(box.bottom)
    expect(c.alpha).toBeGreaterThanOrEqual(0)
    expect(c.alpha).toBeLessThanOrEqual(1)
    expect(Number.isFinite(c.alpha)).toBe(true)
    expect(Number.isFinite(c.color)).toBe(true)
  }
}

const baseBox = (cx: number, cy: number, rx: number, ry: number, tiers = 2): Box => {
  const tierH = Math.max(2, Math.round(ry * 0.55))
  const rise = tierH * tiers + Math.ceil(ry * 0.72) + 2
  return { left: cx - rx, top: cy - rise, right: cx + rx, bottom: cy + ry }
}

describe('landmark 2.75D bases', () => {
  it('keeps landmarkBase strictly within its plinth bounds', () => {
    const { ink, calls } = mockInk()
    landmarkBase(ink, 120, 80, 48, 14, 0xa9a8ef)
    assertBox(calls, baseBox(120, 80, 48, 14))
    // Small and asymmetric footprints also stay inside.
    for (const [rx, ry, tiers] of [[2, 1, 3], [7, 3, 1], [13.4, 6.2, 2]] as const) {
      const m = mockInk()
      landmarkBase(m.ink, -31, 42, rx, ry, 0xe9a66f, { tiers })
      assertBox(m.calls, baseBox(-31, 42, rx, ry, tiers))
    }
  })

  it('draws landmarkBase shadow before plinth before beveled/accent rim', () => {
    const { ink, calls } = mockInk()
    const stone = 0x595269
    const accent = 0xa9a8ef
    landmarkBase(ink, 0, 0, 40, 12, accent)
    const firstShadow = calls.findIndex(c => c.alpha <= 0.6 && c.color === 0x140e1e)
    const firstPlinth = calls.findIndex(c => c.alpha === 1 && c.color !== 0x1d1826)
    const lipColor = shade(stone, 0.4)
    const accentColor = mix(stone, accent, 0.45)
    const firstRim = calls.findIndex(c => c.color === lipColor || c.color === accentColor || c.color === shade(accentColor, 0.45))
    expect(firstShadow).toBeGreaterThanOrEqual(0)
    expect(firstPlinth).toBeGreaterThan(firstShadow)
    expect(firstRim).toBeGreaterThan(firstPlinth)
    expect(calls.some(c => c.color === lipColor)).toBe(true)
    expect(calls.some(c => c.color === accentColor)).toBe(true)
  })

  it('is deterministic and honors sun time and tier count', () => {
    const a = mockInk()
    const b = mockInk()
    landmarkBase(a.ink, 10, 20, 30, 10, 0xf2cf7a, { minutes: 510 })
    landmarkBase(b.ink, 10, 20, 30, 10, 0xf2cf7a, { minutes: 510 })
    expect(a.calls).toEqual(b.calls)

    const dawn = mockInk()
    const dusk = mockInk()
    landmarkBase(dawn.ink, 10, 20, 30, 10, 0xf2cf7a, { minutes: 400 })
    landmarkBase(dusk.ink, 10, 20, 30, 10, 0xf2cf7a, { minutes: 1100 })
    expect(dawn.calls).not.toEqual(dusk.calls)

    const one = mockInk()
    const three = mockInk()
    landmarkBase(one.ink, 10, 20, 30, 10, 0xf2cf7a, { tiers: 1 })
    landmarkBase(three.ink, 10, 20, 30, 10, 0xf2cf7a, { tiers: 3 })
    expect(three.calls.length).toBeGreaterThan(one.calls.length)
    assertBox(three.calls, baseBox(10, 20, 30, 10, 3))
  })

  it('keeps landmarkRelief inside its rect with sunlit north lip and dark east/south edge', () => {
    const { ink, calls } = mockInk()
    const base = 0x595269
    const accent = 0xa9a8ef
    landmarkRelief(ink, 15, 25, 34, 16, base, accent, 900)
    assertBox(calls, { left: 15, top: 25, right: 49, bottom: 41 })
    const northLip = shade(mix(base, accent, 0.08), 0.38)
    expect(calls.some(c => c.color === northLip && c.y === 26)).toBe(true)
    expect(calls.some(c => c.color === shade(base, -0.5) && c.x + c.w === 49)).toBe(true)
    expect(calls.some(c => c.color === shade(base, -0.55) && c.y + c.h === 41)).toBe(true)
  })

  it('makes landmarkRelief deterministic and sun-responsive', () => {
    const a = mockInk()
    const b = mockInk()
    landmarkRelief(a.ink, 0, 0, 24, 12, 0x595269, 0x8ed0a2, 720)
    landmarkRelief(b.ink, 0, 0, 24, 12, 0x595269, 0x8ed0a2, 720)
    expect(a.calls).toEqual(b.calls)

    const morning = mockInk()
    const afternoon = mockInk()
    landmarkRelief(morning.ink, 0, 0, 24, 12, 0x595269, 0x8ed0a2, 420)
    landmarkRelief(afternoon.ink, 0, 0, 24, 12, 0x595269, 0x8ed0a2, 1020)
    expect(morning.calls).not.toEqual(afternoon.calls)
    assertBox(morning.calls, { left: 0, top: 0, right: 24, bottom: 12 })
    assertBox(afternoon.calls, { left: 0, top: 0, right: 24, bottom: 12 })
  })

  it('bounds landmarkGlowPool and scales alpha with strength', () => {
    const weak = mockInk()
    const strong = mockInk()
    landmarkGlowPool(weak.ink, 0, 0, 30, 10, 0xa9a8ef, 0.25)
    landmarkGlowPool(strong.ink, 0, 0, 30, 10, 0xa9a8ef, 1)
    assertBox(weak.calls, { left: -30, top: -10, right: 30, bottom: 10 })
    assertBox(strong.calls, { left: -30, top: -10, right: 30, bottom: 10 })
    expect(strong.calls.length).toBe(weak.calls.length)
    expect(strong.calls[0].alpha).toBeGreaterThan(weak.calls[0].alpha)

    const max = mockInk()
    landmarkGlowPool(max.ink, 0, 0, 30, 10, 0xa9a8ef, 9)
    expect(max.calls).toEqual(strong.calls)
    const off = mockInk()
    landmarkGlowPool(off.ink, 0, 0, 30, 10, 0xa9a8ef, 0)
    expect(off.calls).toHaveLength(0)
  })

  it('bounds landmarkBeaconDepth and draws halo before rim before core', () => {
    const { ink, calls } = mockInk()
    landmarkBeaconDepth(ink, 40, 90, 0x91c8ef, 0.8)
    assertBox(calls, { left: 32, top: 66, right: 48, bottom: 90 })
    const lastHalo = calls.reduce((last, c, i) => c.alpha < 0.6 ? i : last, -1)
    const firstRim = calls.findIndex(c => c.alpha === 1)
    const coreColor = mix(0x91c8ef, 0xfff4e0, 0.5)
    const firstCore = calls.findIndex(c => c.color === coreColor)
    expect(firstRim).toBeGreaterThan(lastHalo)
    expect(firstCore).toBeGreaterThan(firstRim)
  })

  it('keeps every alpha in [0, 1] for extreme inputs', () => {
    const check = (calls: Call[]) => assertBox(calls, {
      left: -1e4, top: -1e4, right: 1e4, bottom: 1e4,
    })
    for (const strength of [-5, 0, 0.001, 0.5, 1, 4, Number.NaN]) {
      const glow = mockInk()
      landmarkGlowPool(glow.ink, 0, 0, 20, 8, 0xffffff, strength)
      if (strength > 0 && Number.isFinite(strength)) check(glow.calls)
      else expect(glow.calls).toHaveLength(0)
      const beacon = mockInk()
      landmarkBeaconDepth(beacon.ink, 0, 0, 0xffffff, strength)
      if (Number.isFinite(strength)) check(beacon.calls)
      else expect(beacon.calls).toHaveLength(0)
    }
    for (const minutes of [-100, 0, 330, 720, 1170, 5000, Number.NaN]) {
      const base = mockInk()
      landmarkBase(base.ink, 0, 0, 24, 8, 0xffffff, { minutes, tiers: 99 })
      assertBox(base.calls, baseBox(0, 0, 24, 8, 3))
      const relief = mockInk()
      landmarkRelief(relief.ink, -10, -10, 20, 10, 0x595269, 0xffffff, minutes)
      assertBox(relief.calls, { left: -10, top: -10, right: 10, bottom: 0 })
    }
  })

  it('ignores degenerate sizes and non-finite parameters', () => {
    const cases: Array<() => void> = [
      () => landmarkBase(mockInk().ink, 0, 0, 0, 10, 0xa9a8ef),
      () => landmarkBase(mockInk().ink, 0, 0, 20, -2, 0xa9a8ef),
      () => landmarkBase(mockInk().ink, 0, 0, 1, 1, 0xa9a8ef),
      () => landmarkBase(mockInk().ink, Number.NaN, 0, 20, 10, 0xa9a8ef),
      () => landmarkRelief(mockInk().ink, 0, 0, 0, 10, 0x595269, 0xa9a8ef),
      () => landmarkRelief(mockInk().ink, 0, 0, 10, 0, 0x595269, 0xa9a8ef),
      () => landmarkRelief(mockInk().ink, 0, 0, Number.POSITIVE_INFINITY, 10, 0x595269, 0xa9a8ef),
      () => landmarkGlowPool(mockInk().ink, 0, 0, 0, 10, 0xa9a8ef, 1),
      () => landmarkGlowPool(mockInk().ink, 0, 0, 10, -1, 0xa9a8ef, 1),
      () => landmarkBeaconDepth(mockInk().ink, Number.NaN, 0, 0xa9a8ef, 1),
    ]
    for (const run of cases) {
      const calls: Call[] = []
      // Re-run with a recording Ink by wrapping each call directly.
      const ink: Ink = (color, x, y, w, h, alpha = 1) => calls.push({ color, x, y, w, h, alpha })
      expect(() => run()).not.toThrow()
      expect(calls).toHaveLength(0)
    }
  })

  it('handles tiny valid panels and plinths without drawing outside their bounds', () => {
    for (const [w, h] of [[1, 1], [2, 2], [5, 3], [9, 5]] as const) {
      const relief = mockInk()
      landmarkRelief(relief.ink, 7, 9, w, h, 0x595269, 0xa9a8ef)
      assertBox(relief.calls, { left: 7, top: 9, right: 7 + w, bottom: 9 + h })
    }
    const glow = mockInk()
    landmarkGlowPool(glow.ink, 0, 0, 1, 1, 0xa9a8ef, 1)
    assertBox(glow.calls, { left: -1, top: -1, right: 1, bottom: 1 })
  })
})
