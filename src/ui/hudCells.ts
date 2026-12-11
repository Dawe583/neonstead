export type CanvasCell = { x0: number; y0: number; x1: number; y1: number }

export type GridCanvasCell = CanvasCell & {
  gridX: number
  gridY: number
  left: number
  top: number
  right: number
  bottom: number
}

export type MergedCanvasCell = Omit<GridCanvasCell, 'gridX' | 'gridY'>

// Greedy row-major rectangle merging keeps contiguous HUD panels as a handful of
// quads instead of one quad per backing cell, reducing per-frame vertex upload cost.
export function mergeOccupiedCells(cells: GridCanvasCell[], occupied: boolean[], columns?: number): MergedCanvasCell[] {
  if (columns && cells.length % columns === 0) {
    // The production HUD grid is complete row-major canvas storage. Index math
    // avoids rebuilding Set/Map lookups for thousands of cells on each repaint.
    const unused = occupied.slice()
    const mergedFast: MergedCanvasCell[] = []
    for (let seed = 0; seed < cells.length; seed++) {
      if (!unused[seed]) continue
      const first = cells[seed]
      let width = 1
      while (first.gridX + width < columns && unused[seed + width]) width++
      let height = 1
      outer: while (true) {
        const row = (first.gridY + height) * columns + first.gridX
        if (row >= cells.length) break
        for (let dx = 0; dx < width; dx++) if (!unused[row + dx]) break outer
        height++
      }
      const last = cells[(first.gridY + height - 1) * columns + first.gridX + width - 1]
      for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) {
        unused[(first.gridY + dy) * columns + first.gridX + dx] = false
      }
      mergedFast.push({
        x0: first.x0, y0: first.y0, x1: last.x1, y1: last.y1,
        left: first.left, top: first.top, right: last.right, bottom: last.bottom,
      })
    }
    return mergedFast
  }
  const unused = new Set<number>()
  const byGrid = new Map<string, number>()
  cells.forEach((cell, index) => {
    byGrid.set(`${cell.gridX},${cell.gridY}`, index)
    if (occupied[index]) unused.add(index)
  })
  const merged: MergedCanvasCell[] = []
  for (let seed = 0; seed < cells.length; seed++) {
    if (!unused.has(seed)) continue
    const first = cells[seed]
    let width = 1
    while (unused.has(byGrid.get(`${first.gridX + width},${first.gridY}`) ?? -1)) width++
    let height = 1
    outer: while (true) {
      for (let dx = 0; dx < width; dx++) {
        if (!unused.has(byGrid.get(`${first.gridX + dx},${first.gridY + height}`) ?? -1)) break outer
      }
      height++
    }
    let x0 = first.x0, y0 = first.y0, x1 = first.x1, y1 = first.y1
    let left = first.left, top = first.top, right = first.right, bottom = first.bottom
    for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) {
      const index = byGrid.get(`${first.gridX + dx},${first.gridY + dy}`)!
      const cell = cells[index]
      unused.delete(index)
      x0 = Math.min(x0, cell.x0); y0 = Math.min(y0, cell.y0)
      x1 = Math.max(x1, cell.x1); y1 = Math.max(y1, cell.y1)
      left = Math.min(left, cell.left); top = Math.min(top, cell.top)
      right = Math.max(right, cell.right); bottom = Math.max(bottom, cell.bottom)
    }
    merged.push({ x0, y0, x1, y1, left, top, right, bottom })
  }
  return merged
}

export type LogicalRegion = { x: number; y: number; w: number; h: number }

export function occupiedCellsInRegions(cells: Pick<GridCanvasCell, 'gridX' | 'gridY'>[], columns: number, regions: LogicalRegion[], cellSize: number) {
  const occupied = new Array<boolean>(cells.length).fill(false)
  const rows = Math.ceil(cells.length / columns)
  for (const region of regions) {
    if (region.w <= 0 || region.h <= 0) continue
    const x0 = Math.max(0, Math.floor(region.x / cellSize))
    const y0 = Math.max(0, Math.floor(region.y / cellSize))
    const x1 = Math.min(columns - 1, Math.floor((region.x + region.w - .001) / cellSize))
    const y1 = Math.min(rows - 1, Math.floor((region.y + region.h - .001) / cellSize))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const index = y * columns + x
      if (index >= 0 && index < occupied.length) occupied[index] = true
    }
  }
  return occupied
}
