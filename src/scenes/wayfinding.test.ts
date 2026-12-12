import { describe, expect, it } from 'vitest'
import { OUTLINE } from './pixels'
import { drawBearingDial, drawObjectiveBadge, objectivePose } from './wayfinding'

describe('field wayfinding', () => {
  it('distinguishes talk, salvage and rest by silhouette, even in one colour', () => {
    const glyphs = new Set<string>()
    for (const kind of ['crew', 'salvage', 'camp'] as const) {
      const rows = new Array<number>(18 * 16).fill(0)
      drawObjectiveBadge((colour, x, y, w, h) => {
        expect(x >= -9 && x + w <= 9 && y >= -11 && y + h <= 5).toBe(true)
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) rows[(j + 11) * 18 + i + 9] = colour
      }, kind)
      // Check just the ink inside the frame, not the shared speech-bubble rim.
      const marks = rows.map((colour, i) => colour === OUTLINE && i % 18 >= 4 && i % 18 < 14 && i >= 3 * 18 && i < 10 * 18)
      expect(marks.filter(Boolean).length).toBeGreaterThanOrEqual(10)
      glyphs.add(marks.map(Number).join(''))
    }
    expect(glyphs.size).toBe(3)
  })

  it('keeps a clear dark dial behind the off-screen needle at every angle', () => {
    const dial = new Array<number>(16 * 16).fill(0)
    drawBearingDial((colour, x, y, w, h) => {
      expect(x >= -8 && x + w <= 8 && y >= -8 && y + h <= 8).toBe(true)
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dial[(j + 8) * 16 + i + 8] = colour
    })
    for (let y = -5; y < 5; y++) for (let x = -5; x < 5; x++) {
      if (Math.hypot(x + .5, y + .5) <= 5) expect(dial[(y + 8) * 16 + x + 8]).toBe(OUTLINE)
    }
    expect(dial[0]).toBe(0)
    expect(dial[7]).not.toBe(0)
  })

  it('holds a visible, steady waypoint and interaction ring in reduced motion', () => {
    const still = objectivePose(0, true)
    expect(still.ringAlpha).toBeGreaterThan(.4)
    for (const t of [215, 567, 1099, 1100, 1870, 60000]) expect(objectivePose(t, true)).toEqual(still)
  })

  it('breathes on whole pixels without fading the target away between cycles', () => {
    const heights = new Set<number>()
    for (let time = 0; time <= 2400; time += 25) {
      const pose = objectivePose(time, false)
      heights.add(pose.lift)
      expect(Number.isInteger(pose.lift)).toBe(true)
      expect(pose.ringAlpha).toBeGreaterThanOrEqual(.3)
      expect(pose.ringAlpha).toBeLessThanOrEqual(1)
      expect(pose.focusAlpha).toBeGreaterThanOrEqual(.5)
    }
    expect(heights.size).toBeGreaterThan(1)
  })
})
