import { describe, expect, it } from 'vitest'
import { applyRelief, facadeOverhangDepth, reliefLight, shoreEdge, sunShadowOffset, wallElevationShade } from './depth'
import { directionalShadow } from './pixels'

describe('frontier depth shading', () => {
  it('produces deterministic positive and negative relief slopes across the world', () => {
    const values: number[] = []
    for (let y = 30; y < 1800; y += 173) for (let x = 30; x < 2700; x += 211) values.push(reliefLight(x, y))
    expect(values.length).toBeGreaterThan(80)
    expect(values.some(v => v > .015)).toBe(true)
    expect(values.some(v => v < -.015)).toBe(true)
    expect(reliefLight(500, 500)).toBe(reliefLight(500, 500))
    for (const v of values) {
      expect(v).toBeGreaterThanOrEqual(-1)
      expect(v).toBeLessThanOrEqual(1)
    }
  })

  it('shifts terrain color toward light or shadow according to relief', () => {
    let lighter = 0
    let darker = 0
    for (let y = 30; y < 1200; y += 97) for (let x = 30; x < 1800; x += 89) {
      const base = 0x805c61
      const shaded = applyRelief(base, 0xb98a77, 0x4f3742, x, y, .5)
      const channel = (c: number) => c >> 16 & 255
      if (channel(shaded) > channel(base)) lighter++
      if (channel(shaded) < channel(base)) darker++
    }
    expect(lighter).toBeGreaterThan(0)
    expect(darker).toBeGreaterThan(0)
  })

  it('offsets sprite contact shadows down and east without losing the base ellipse', () => {
    const calls: Array<{ x: number; y: number; alpha: number }> = []
    directionalShadow((color, x, y, w, h, alpha = 1) => { calls.push({ x, y, alpha }) }, 0, 0, 10, 3)
    expect(calls.length).toBeGreaterThan(10)
    expect(calls.some(c => c.x <= -8 && c.y <= 1)).toBe(true)
    expect(calls.some(c => c.x >= 1 && c.y >= 1)).toBe(true)
    expect(Math.max(...calls.map(c => c.alpha))).toBeLessThan(.5)
  })

  it('extends the coast shelf waterline only beyond the legacy map edge', () => {
    expect(shoreEdge(100 * 16, 1600)).toBeLessThan(115)
    expect(shoreEdge(130 * 16, 1600)).toBeGreaterThan(shoreEdge(100 * 16, 1600) + 30)
    expect(shoreEdge(130 * 16, 1600)).toBe(shoreEdge(130 * 16, 1600))
  })

  it('computes sun-driven 2.5D shadows across dawn, noon, dusk, and night', () => {
    const dawn = sunShadowOffset(330)
    const noon = sunShadowOffset(750)
    const dusk = sunShadowOffset(1169)
    const night = sunShadowOffset(60)
    expect(dawn.dx).toBeLessThan(-3)
    expect(Math.abs(noon.dx)).toBeLessThan(0.5)
    expect(dusk.dx).toBeGreaterThan(3)
    expect(night.alpha).toBeLessThan(noon.alpha)
    expect(dawn.scaleX).toBeGreaterThan(noon.scaleX)
    expect(wallElevationShade(0, 40)).toBe(1)
    expect(wallElevationShade(40, 40)).toBeLessThan(0.8)
    expect(facadeOverhangDepth(32)).toBeGreaterThanOrEqual(2)
  })
})
