import { describe, expect, it } from 'vitest'
import { START } from '../data/colony'
import { walkable } from '../data/world'
import { tilePath } from './pathfinding'
import { newState, targets } from './state'

describe('EasyStar world pathfinding', () => {
  it('reaches every interaction target or an adjacent interaction tile from the start', async () => {
    const accessPoints = (x: number, y: number) => [
      { x, y },
      { x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 },
    ].filter(point => walkable(point.x, point.y))

    for (const target of targets(newState())) {
      let path: unknown = null
      for (const point of accessPoints(target.x, target.y)) {
        path = await tilePath(START, point)
        if (path) break
      }
      expect(path, `${target.type} at ${target.x},${target.y}`).not.toBeNull()
    }
  })
})
