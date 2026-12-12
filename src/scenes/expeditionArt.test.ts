import { describe, expect, it } from 'vitest'
import { siteIds } from '../data/expedition'
import { newState } from '../systems/state'
import { drawSite } from './expeditionArt'

describe('expedition textures', () => {
  it('keeps every log and cache visible and repaints on recovery', () => {
    const state = newState()
    for (const id of siteIds) {
      const strokes: number[][] = []
      const ctx = {
        canvas: { width: 200, height: 170 },
        clearRect() { strokes.length = 0 },
        fillRect(...rect: number[]) { strokes.push(rect) },
      } as unknown as CanvasRenderingContext2D
      drawSite(ctx, id, state)
      const before = strokes.length
      expect(before, id).toBeGreaterThan(20)
      state.sites[id] = 'recovered'
      drawSite(ctx, id, state)
      expect(strokes.length, id).toBeGreaterThan(before)
      expect(strokes.at(-1)?.slice(2), id).toEqual([11, 4])
      for (const [x, y, w, h] of strokes.slice(-13)) {
        expect(x >= 0 && y >= 0 && x + w <= 200 && y + h <= 170, id).toBe(true)
      }
    }
  })
})
