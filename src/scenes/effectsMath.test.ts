import { describe, expect, it, vi } from 'vitest'
import * as world from '../data/world'
import { TILE } from '../systems/state'
import { sunRimDirection, sunShadowOffset } from './depth'
import { MAX_BOUNCE_ALPHA, MAX_SPILL_ALPHA } from './d275/rim'
import {
  cloudVisible, EFFECT_SUN_MINUTES, MAX_SPARKLE_ALPHA, MAX_SPARKLE_GLOW_ALPHA,
  MAX_WEATHER_DEPTH_ALPHA, sparkleAlpha, sparkleEnvelope, sparkleGlowAlpha,
  sparkleSun, WaterSparkleWindow, waterSparkleSlots, weatherDepthLayers,
} from './effectsMath'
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

describe('2.75D effects math', () => {
  it('shares the sun vector with depth.ts and sun.ts', () => {
    for (const minutes of [0, 330, 720, EFFECT_SUN_MINUTES, 1170]) {
      expect(sparkleSun(minutes).dx).toBe(sunShadowOffset(minutes).dx)
      expect(sparkleSun(minutes).dy).toBe(sunShadowOffset(minutes).dy)
      expect(sparkleSun(minutes).edge).toBe(sunRimDirection(minutes).edge)
      expect(sparkleSun(minutes).strength).toBe(sunRimDirection(minutes).strength)
    }
  })

  it('keeps sparkle and glow alpha bounded and freezes motion deterministically', () => {
    for (const phase of [-1, 0, .05, .09, .18, .5, 9, Number.NaN]) {
      for (const minutes of [0, 720, EFFECT_SUN_MINUTES]) {
        const a = sparkleAlpha(phase, minutes)
        expect(a).toBeGreaterThanOrEqual(0)
        expect(a).toBeLessThanOrEqual(MAX_SPARKLE_ALPHA)
        expect(a).toBe(sparkleAlpha(phase, minutes))
        const glow = sparkleGlowAlpha(phase, 2)
        expect(glow).toBeGreaterThanOrEqual(0)
        expect(glow).toBeLessThanOrEqual(MAX_SPARKLE_GLOW_ALPHA)
      }
    }
    expect(sparkleAlpha(.09, EFFECT_SUN_MINUTES, true)).toBe(sparkleAlpha(.9, EFFECT_SUN_MINUTES, true))
    expect(sparkleEnvelope(.5, false)).toBe(0)
    expect(sparkleEnvelope(.09, true)).toBe(1)
    expect(sparkleGlowAlpha(.5, 1, false)).toBe(0)
    expect(MAX_SPARKLE_GLOW_ALPHA).toBe(MAX_BOUNCE_ALPHA)
  })

  it('produces bounded near/far weather depth layers aligned with the sun drift', () => {
    expect(weatherDepthLayers('clear')).toEqual([])
    expect(weatherDepthLayers('ember-dust')).toEqual([])
    const layers = weatherDepthLayers('neon-rain', EFFECT_SUN_MINUTES, 1)
    expect(layers).toHaveLength(2)
    expect(layers[1].length).toBeGreaterThan(layers[0].length)
    expect(layers[1].alpha).toBeGreaterThan(layers[0].alpha)
    for (const layer of layers) {
      expect(layer.alpha).toBeGreaterThan(0)
      expect(layer.alpha).toBeLessThanOrEqual(MAX_WEATHER_DEPTH_ALPHA)
      expect(layer.alpha).toBeLessThanOrEqual(MAX_SPILL_ALPHA)
      expect(layer.driftX).toBe(-1) // sun casts shadow east, rain drifts west toward the sun
      expect(Number.isInteger(layer.length)).toBe(true)
    }
    expect(MAX_WEATHER_DEPTH_ALPHA).toBeLessThanOrEqual(MAX_SPILL_ALPHA)
    const still = weatherDepthLayers('stormglass', EFFECT_SUN_MINUTES, 1, true)
    expect(still.every(layer => layer.static && layer.offset === 0)).toBe(true)
    expect(weatherDepthLayers('stormglass', EFFECT_SUN_MINUTES, 1)).toEqual(
      weatherDepthLayers('stormglass', EFFECT_SUN_MINUTES, 1),
    )
  })
})
