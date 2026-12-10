import { describe, expect, it } from 'vitest'
import { caravanOrder } from '../data/caravan'
import { crewOrder } from '../data/colony'
import { CHARACTER_PALETTES } from './pixelArt'
import type { ActorId } from './pixelArt'
import { PORTRAIT_SIZE, renderPortraitBuffer } from './portraits'
import { DIRECTIONS, IDLE_FRAME, SPRITE_HEIGHT, SPRITE_WIDTH, renderActorSprite } from './sprites'

function hashBuffer(data: Uint8ClampedArray) {
  let h = 2166136261
  for (let i = 0; i < data.length; i++) {
    h ^= data[i]
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function opaquePixels(data: Uint8ClampedArray) {
  let count = 0
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] >= 200) count++
  }
  return count
}

describe('character sprites', () => {
  const actors = Object.keys(CHARACTER_PALETTES) as ActorId[]

  it('renders all 5 actors across 4 directions and 5 frames at 32x48', () => {
    const downHashes = new Set<number>()
    for (const id of actors) {
      const dirHashes = new Set<number>()
      for (const dir of DIRECTIONS) {
        const frameHashes = new Set<number>()
        for (let frame = 0; frame <= IDLE_FRAME; frame++) {
          const buf = renderActorSprite(id, dir, frame)
          expect(buf.width).toBe(SPRITE_WIDTH)
          expect(buf.height).toBe(SPRITE_HEIGHT)
          expect(opaquePixels(buf.data)).toBeGreaterThan(220)
          frameHashes.add(hashBuffer(buf.data))
        }
        // Idle (0), left stride (1), right stride (3), and breathe (4) should be distinct
        expect(frameHashes.size).toBeGreaterThanOrEqual(4)
        dirHashes.add(hashBuffer(renderActorSprite(id, dir, 0).data))
      }
      expect(dirHashes.size).toBe(4)
      downHashes.add(hashBuffer(renderActorSprite(id, 'down', 0).data))
    }
    expect(downHashes.size).toBe(actors.length)
  })

  it('renders distinct caravan settler sprites', () => {
    const hashes = new Set<number>()
    for (const id of caravanOrder) {
      expect(CHARACTER_PALETTES[id], id).toBeDefined()
      const buf = renderActorSprite(id, 'down', 0)
      expect(opaquePixels(buf.data)).toBeGreaterThan(220)
      hashes.add(hashBuffer(buf.data))
    }
    expect(hashes.size).toBe(caravanOrder.length)
  })

})

describe('crew portraits', () => {
  it('renders distinct 48x48 portraits with rich color variety for all 4 crew members', () => {
    const hashes = new Set<number>()
    for (const id of crewOrder) {
      const buf = renderPortraitBuffer(id)
      expect(buf.width).toBe(PORTRAIT_SIZE)
      expect(buf.height).toBe(PORTRAIT_SIZE)
      expect(opaquePixels(buf.data)).toBe(PORTRAIT_SIZE * PORTRAIT_SIZE)
      const colors = new Set<number>()
      for (let i = 0; i < buf.data.length; i += 4) {
        colors.add((buf.data[i] << 16) | (buf.data[i + 1] << 8) | buf.data[i + 2])
      }
      expect(colors.size).toBeGreaterThan(35)
      hashes.add(hashBuffer(buf.data))
    }
    expect(hashes.size).toBe(crewOrder.length)
  })
})
