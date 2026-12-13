import { describe, expect, it, vi } from 'vitest'
import * as world from '../data/world'
import { TILE } from '../systems/state'
import { cloudVisible, WaterSparkleWindow, waterSparkleSlots } from './effectsMath'
import * as pixels from './pixels'

describe('waterSparkleSlots', () => {
  it('uses a deterministic sparse subset of water tiles for animated sparkles', () => {
    expect(waterSparkleSlots(90, 20)).toBe(waterSparkleSlots(90, 20))
    let active = 0
    let total = 0
    for (let ty = 0; ty < 40; ty++) for (let tx = 80; tx < 140; tx++) {
      total++
      active += waterSparkleSlots(tx, ty)
    }
    expect(active / total).toBeGreaterThan(.2)
    expect(active / total).toBeLessThan(.5)
    expect(active).toBeLessThan(total / 2)
  })
})

describe('cloudVisible', () => {
  it('culls clouds once night darkness makes them invisible', () => {
    expect(cloudVisible(1)).toBe(false)
    expect(cloudVisible(.98)).toBe(false)
    expect(cloudVisible(.5)).toBe(true)
  })
})

type View = { left: number; top: number; right: number; bottom: number }

// Independent reference for the original inclusive, row-major pass. The order
// matters: the blitters keep the first 192 live points, not arbitrary samples.
function scan(view: View) {
  const points = []
  for (let ty = Math.max(0, Math.floor(view.top / TILE)); ty <= Math.min(world.HEIGHT - 1, Math.ceil(view.bottom / TILE)); ty++) {
    for (let tx = Math.max(0, Math.floor(view.left / TILE)); tx <= Math.min(world.WIDTH - 1, Math.ceil(view.right / TILE)); tx++) {
      if (world.terrain(tx, ty) !== 'water' || pixels.hash(tx, ty, 19) >= .35) continue
      points.push({ tx, ty, slot: 0, offset: pixels.hash(tx, ty, 20) * 7 })
    }
  }
  return points
}

describe('water sparkle window', () => {
  it('reuses the tile scan during sub-tile movement, even on a mutable Phaser view', () => {
    const field = new WaterSparkleWindow()
    const view = { left: 1313, top: 977, right: 1793, bottom: 1247 }
    const terrain = vi.spyOn(world, 'terrain')
    const hash = vi.spyOn(pixels, 'hash')
    try {
      const n = field.update(view)
      expect(n).toBeGreaterThan(0)
      expect(terrain).toHaveBeenCalled()
      expect(hash).toHaveBeenCalled()
      terrain.mockClear()
      hash.mockClear()
      view.left += .5
      view.right += .5
      expect(field.update(view)).toBe(n)
      expect(terrain).not.toHaveBeenCalled()
      expect(hash).not.toHaveBeenCalled()
      view.bottom = 1248.01
      field.update(view)
      expect(terrain).toHaveBeenCalled()
      expect(hash).toHaveBeenCalled()
    } finally {
      hash.mockRestore()
      terrain.mockRestore()
    }
  })

  it('matches full wet-tile scans across pan, zoom, clipped edges, dry land and re-entry', () => {
    const field = new WaterSparkleWindow()
    const view = { left: 0, top: 0, right: 0, bottom: 0 }
    let peak = 0
    for (const [left, top, width, height] of [
      [1312, 976, 480, 270], [1311.99, 976, 480.01, 270], [1311.99, 976, 480.02, 270],
      [1311.99, 975.99, 480.02, 270.01], [1311.99, 975.99, 480.02, 272.02],
      [1272, 932, 640, 360], [3792, 1272, 900, 520], [4288, 460, 960, 540],
      [1110, -16, 600, 660], [4000, 3812, 640, 360], [-2, -2, 480, 270],
      [1312, 976, 480, 270], [704, 360, 320, 568], [1312, 976, 480, 270],
    ]) {
      Object.assign(view, { left, top, right: left + width, bottom: top + height })
      const expected = scan(view)
      const n = field.update(view)
      peak = Math.max(peak, expected.length)
      expect(field.points.slice(0, n)).toEqual(expected)
      expect(field.points.length).toBe(peak)
    }
    expect(peak).toBeGreaterThan(192)
  })
})
