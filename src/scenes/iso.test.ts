import { describe, expect, it } from 'vitest'
import { fromIso, isoDepth, isoInputToWorld, isoRectCorners, isoViewToWorldBounds, toIso } from './iso'

describe('iso projection', () => {
  it('round-trips world coordinates cleanly through toIso/fromIso', () => {
    for (const [wx, wy, wz] of [[0, 0, 0], [160, 240, 0], [750, 480, 12], [5120, 4096, 0]]) {
      const s = toIso(wx, wy, wz)
      const back = fromIso(s.x, s.y, wz)
      expect(back.x).toBeCloseTo(wx, 5)
      expect(back.y).toBeCloseTo(wy, 5)
    }
  })

  it('uses exact 2:1 dimetric basis vectors', () => {
    const o = toIso(100, 100)
    const east = toIso(116, 100)
    const south = toIso(100, 116)
    expect(east.x - o.x).toBe(16)
    expect(east.y - o.y).toBe(8)
    expect(south.x - o.x).toBe(-16)
    expect(south.y - o.y).toBe(8)
  })

  it('raises screen Y when elevation wz increases', () => {
    const g = toIso(200, 200, 0)
    const up = toIso(200, 200, 32)
    expect(up.x).toBe(g.x)
    expect(up.y).toBe(g.y - 32)
  })

  it('maps screen-space WASD input straight onto isometric screen axes', () => {
    const up = isoInputToWorld(0, -1)
    const upIso = toIso(up.x * 100, up.y * 100)
    const origin = toIso(0, 0)
    expect(upIso.x - origin.x).toBeCloseTo(0, 5)
    expect(upIso.y - origin.y).toBeLessThan(0)

    const right = isoInputToWorld(1, 0)
    const rightIso = toIso(right.x * 100, right.y * 100)
    expect(rightIso.y - origin.y).toBeCloseTo(0, 5)
    expect(rightIso.x - origin.x).toBeGreaterThan(0)

    expect(Math.hypot(up.x, up.y)).toBeCloseTo(1, 5)
    expect(isoInputToWorld(0, 0)).toEqual({ x: 0, y: 0 })
  })

  it('sorts nearer isometric footprints after farther ones', () => {
    expect(isoDepth(100, 100)).toBeLessThan(isoDepth(120, 100))
    expect(isoDepth(100, 100)).toBeLessThan(isoDepth(100, 120))
    expect(isoDepth(100, 100, 0)).toBeLessThan(isoDepth(100, 100, 10))
  })

  it('computes diamond corners and conservative world bounds', () => {
    const c = isoRectCorners(0, 0, 16, 16)
    expect(c.e.x - c.w.x).toBe(32)
    expect(c.s.y - c.n.y).toBe(16)
    const b = isoViewToWorldBounds({ left: 3000, top: 100, right: 3500, bottom: 400 }, 0)
    expect(b.right).toBeGreaterThan(b.left)
    expect(b.bottom).toBeGreaterThan(b.top)
  })
})
