import { describe, expect, it, vi } from 'vitest'
import { TILE } from '../systems/state'
import { HEIGHT, WIDTH } from '../data/world'
import { chunkInk, terrainNoise } from './ground'
import { valueNoise, type Ink } from './pixels'

function terrain() {
  const tiles = Array.from({ length: 6 }, () => vi.fn<Ink>())
  const paint = chunkInk(tiles, 3, 2, 11)
  const hits = () => tiles.flatMap((tile, i) => tile.mock.calls.map(() => i))
  return { tiles, paint, hits }
}

describe('terrain overlay routing', () => {
  it('only paints a detail on its owning canvas when its last pixel touches the seam', () => {
    const { paint, hits } = terrain()
    paint(0x9ad9d4, 2044, 2046, 4, 2)
    paint(0x9ad9d4, 2048, 2048, 1, 1)
    expect(hits()).toEqual([0, 4])
  })

  it('preserves the world coordinates, colour and alpha across a four-way seam', () => {
    const { paint, tiles, hits } = terrain()
    const tuft: Parameters<Ink> = [0x6c8f86, 2047, 2045, 3, 4, .5]
    paint(...tuft)
    expect(hits()).toEqual([0, 1, 3, 4])
    for (const i of hits()) expect(tiles[i]).toHaveBeenCalledWith(...tuft)
  })

  it('clips world edges and does not wrap across rows', () => {
    const { paint, hits } = terrain()
    paint(0x9ad9d4, -4, 80, 2, 1)
    paint(0x9ad9d4, -1, 80, 2, 1)
    paint(0x9ad9d4, 4095, 4095, 3, 3)
    paint(0x9ad9d4, 5100, 4096, 1, 1)
    expect(hits()).toEqual([0, 4, 5])
  })

  it('keeps paint order when a layer crosses a seam and a second one does not', () => {
    const { paint, tiles } = terrain()
    paint(0x241f30, 4094, 20, 6, 4, .7)
    paint(0xc8bce0, 4098, 21, 2, 1, .8)
    expect(tiles[1]).toHaveBeenCalledTimes(1)
    expect(tiles[2].mock.calls.map(call => call[0])).toEqual([0x241f30, 0xc8bce0])
  })
})

describe('terrain grain and edge jitter', () => {
  it.each([[38, 1], [11, 2], [3.5, 3], [14, 7], [14, 8]])(
    'matches valueNoise exactly at scale %s, seed %i across chunks and row changes', (size, seed) => {
      const sample = terrainNoise(size, seed)
      const edge = Math.floor(size)
      for (const y of [0, edge - 1, edge, edge + 1, 2047, 2048, HEIGHT * TILE - 1, 2, 0]) {
        for (const x of [0, 1, edge - 1, edge, edge + 1, 2047, 2048, 4095, 4096, WIDTH * TILE - 1]) {
          expect(sample(x, y)).toBe(valueNoise(x / size, y / size, seed))
        }
      }
    },
  )
})
