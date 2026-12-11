import { describe, expect, it } from 'vitest'
import { waterSparkleSlots } from './effectsMath'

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
