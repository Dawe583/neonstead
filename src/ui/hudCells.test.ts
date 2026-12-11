import { describe, expect, it } from 'vitest'
describe('mergeOccupiedCells', () => {
  const cell = (gridX: number, gridY: number, x0 = gridX * 64, y0 = gridY * 64) => ({
    gridX, gridY, x0, y0, x1: x0 + 64, y1: y0 + 64,
    left: gridX * 64, top: gridY * 64, right: gridX * 64 + 64, bottom: gridY * 64 + 64,
  })

  it('merges contiguous horizontal and vertical cells into one rectangle', async () => {
    const { mergeOccupiedCells } = await import('./hudCells')
    const cells = [cell(0, 0), cell(1, 0), cell(0, 1), cell(1, 1), cell(3, 0)]
    expect(mergeOccupiedCells(cells, [true, true, true, true, false])).toEqual([
      { x0: 0, y0: 0, x1: 128, y1: 128, left: 0, top: 0, right: 128, bottom: 128 },
    ])
  })



  it('merges complete row-major grids through fast column indexing', async () => {
    const { mergeOccupiedCells } = await import('./hudCells')
    const cells = [cell(0, 0), cell(1, 0), cell(0, 1), cell(1, 1)]
    expect(mergeOccupiedCells(cells, [true, true, true, true], 2)).toEqual([
      { x0: 0, y0: 0, x1: 128, y1: 128, left: 0, top: 0, right: 128, bottom: 128 },
    ])
  })

  it('keeps disconnected occupied regions separate', async () => {
    const { mergeOccupiedCells } = await import('./hudCells')
    const cells = [cell(0, 0), cell(2, 0), cell(0, 2)]
    expect(mergeOccupiedCells(cells, [true, true, true])).toHaveLength(3)
  })
})

describe('occupiedCellsInRegions', () => {
  it('marks uniform grid cells intersecting drawn HUD regions', async () => {
    const { occupiedCellsInRegions } = await import('./hudCells')
    const cells = []
    for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) cells.push({ gridX: x, gridY: y })
    expect(occupiedCellsInRegions(cells, 3, [{ x: 17, y: 3, w: 20, h: 12 }], 16)).toEqual([
      false, true, true,
      false, false, false,
    ])
  })
})
