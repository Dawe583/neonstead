import { describe, expect, it } from 'vitest'
import type { Ink } from '../pixels'
import { consoleDepth, daylightPool, floorJointAO, furnitureShelf } from './interiorShelves'

type Call = { color: number; x: number; y: number; w: number; h: number; alpha: number }

function mock() {
  const calls: Call[] = []
  const r: Ink = (color, x, y, w, h, alpha = 1) => { calls.push({ color, x, y, w, h, alpha }) }
  return { calls, r }
}

function assertBox(calls: Call[], x: number, y: number, w: number, h: number) {
  for (const c of calls) {
    for (const n of [c.x, c.y, c.w, c.h]) expect(Number.isInteger(n)).toBe(true)
    expect(c.w).toBeGreaterThan(0)
    expect(c.h).toBeGreaterThan(0)
    expect(c.x).toBeGreaterThanOrEqual(x)
    expect(c.y).toBeGreaterThanOrEqual(y)
    expect(c.x + c.w).toBeLessThanOrEqual(x + w)
    expect(c.y + c.h).toBeLessThanOrEqual(y + h)
    expect(c.alpha).toBeGreaterThan(0)
    expect(c.alpha).toBeLessThanOrEqual(1)
  }
}

describe('2.75D interior shelf helpers', () => {
  const BOX = { x: 10, y: 20, w: 48, h: 36 }

  it('keeps floor AO and daylight pools inside the requested box', () => {
    const ao = mock(), ao2 = mock(), pool = mock(), pool2 = mock()
    floorJointAO(ao.r, BOX.x, BOX.y, BOX.w, BOX.h, 0x6d5a66)
    floorJointAO(ao2.r, BOX.x, BOX.y, BOX.w, BOX.h, 0x6d5a66)
    expect(ao.calls).toEqual(ao2.calls)
    assertBox(ao.calls, BOX.x, BOX.y, BOX.w, BOX.h)
    expect(ao.calls.length).toBeGreaterThanOrEqual(20)

    daylightPool(pool.r, BOX.x, BOX.y, BOX.w, BOX.h, 0xbd8b81, 1)
    daylightPool(pool2.r, BOX.x, BOX.y, BOX.w, BOX.h, 0xbd8b81, 1)
    expect(pool.calls).toEqual(pool2.calls)
    assertBox(pool.calls, BOX.x, BOX.y, BOX.w, BOX.h)
    expect(pool.calls.length).toBeGreaterThan(5)
    // Bands slant right as they move away from the window.
    const first = pool.calls[0], last = pool.calls[pool.calls.length - 1]
    expect(last.x).toBeGreaterThan(first.x)
    // Strength zero emits nothing.
    const off = mock()
    daylightPool(off.r, BOX.x, BOX.y, BOX.w, BOX.h, 0xffffff, 0)
    expect(off.calls).toHaveLength(0)
  })

  it('bevels shelves deterministically with contact shadow and shelf bays', () => {
    const a = mock(), b = mock()
    furnitureShelf(a.r, BOX.x, BOX.y, BOX.w, BOX.h, 0x9a7b68, 750)
    furnitureShelf(b.r, BOX.x, BOX.y, BOX.w, BOX.h, 0x9a7b68, 750)
    expect(a.calls).toEqual(b.calls)
    assertBox(a.calls, BOX.x, BOX.y, BOX.w, BOX.h)
    expect(a.calls.length).toBeGreaterThan(30)
    // Contact shadow sits on the bottom row; top face has a sunlit highlight.
    expect(a.calls.some(c => c.y === BOX.y + BOX.h - 2 && c.alpha <= .3)).toBe(true)
    expect(a.calls.some(c => c.y === BOX.y && c.alpha === 1)).toBe(true)
    // Time of day changes the top highlight slightly, deterministically.
    const night = mock()
    furnitureShelf(night.r, BOX.x, BOX.y, BOX.w, BOX.h, 0x9a7b68, 60)
    expect(night.calls.length).toBe(a.calls.length)
    expect(night.calls).not.toEqual(a.calls)
  })

  it('recesses active console screens and bounds emitter bounce', () => {
    const idle = mock(), active = mock(), again = mock()
    consoleDepth(idle.r, BOX.x, BOX.y, BOX.w, BOX.h, 0x7bd3c6, false)
    consoleDepth(active.r, BOX.x, BOX.y, BOX.w, BOX.h, 0x7bd3c6, true)
    consoleDepth(again.r, BOX.x, BOX.y, BOX.w, BOX.h, 0x7bd3c6, true)
    expect(active.calls).toEqual(again.calls)
    assertBox(idle.calls, BOX.x, BOX.y, BOX.w, BOX.h)
    assertBox(active.calls, BOX.x, BOX.y, BOX.w, BOX.h)
    expect(active.calls.length).toBeGreaterThan(idle.calls.length)
    const accentAlphas = (calls: Call[]) => calls.filter(c => c.color === 0x7bd3c6).map(c => c.alpha)
    expect(Math.max(...accentAlphas(active.calls))).toBeGreaterThanOrEqual(.5)
    expect(Math.max(...accentAlphas(idle.calls))).toBeLessThan(.3)
    expect(active.calls.some(c => c.color === 0x7bd3c6 && c.alpha < .3)).toBe(true)
  })

  it('handles degenerate boxes and alpha clamps safely', () => {
    const bad = mock()
    for (const fn of [floorJointAO, daylightPool, furnitureShelf, consoleDepth] as const) {
      // @ts-expect-error deliberate arity/argument abuse to prove guards
      fn(bad.r, 0, 0, 0, 10, 0xffffff)
      // @ts-expect-error deliberate arity/argument abuse to prove guards
      fn(bad.r, 0, 0, 10, -4, 0xffffff)
      // @ts-expect-error deliberate arity/argument abuse to prove guards
      fn(bad.r, Number.NaN, 0, 10, 10, 0xffffff)
      // @ts-expect-error deliberate arity/argument abuse to prove guards
      fn(bad.r, 0, Number.POSITIVE_INFINITY, 10, 10, 0xffffff)
    }
    expect(bad.calls).toHaveLength(0)
  })
})
