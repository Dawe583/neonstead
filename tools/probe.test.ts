import { it } from 'vitest'
import { walkable, zoneAt } from '../src/data/world'

it('probe central dunes candidates', () => {
  const spots: [string, number, number][] = [
    ['glassmirage site', 150, 60],
    ['gm log w', 147, 59], ['gm log e', 153, 61], ['gm log s', 150, 63], ['gm log n', 150, 57],
    ['gm cache w', 146, 60], ['gm cache e', 154, 60], ['gm cache s2', 151, 64],
    ['waystation site', 162, 72],
    ['ws log w', 159, 71], ['ws log e', 165, 73], ['ws log s', 162, 75], ['ws log n', 162, 69],
    ['ws cache w', 158, 72], ['ws cache e', 166, 72], ['ws cache s2', 163, 76],
  ]
  for (const [label, x, y] of spots) console.log(label, x, y, zoneAt(x, y), walkable(x, y) ? 'WALK' : 'solid')
})
