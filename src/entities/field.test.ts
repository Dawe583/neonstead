import { expect, it, vi } from 'vitest'
import type Phaser from 'phaser'
import { CHARACTER_PALETTES } from './pixelArt'
import { ACTOR_SCALE, DIRECTIONS, makeActors } from './sprites'

it('cuts all field poses in palette order and keeps the original display size on restart', () => {
  const sheet = {}
  const frames = new Map<string, number[]>()
  const scene = { textures: {
    exists: (key: string) => key === 'field-actors' || frames.has(key),
    get: () => ({ getSourceImage: () => sheet }),
    createCanvas: vi.fn((key: string, w: number, h: number) => ({
      getContext: () => ({ drawImage: (source: unknown, ...args: number[]) => {
        expect(source).toBe(sheet)
        expect([w * ACTOR_SCALE, h * ACTOR_SCALE]).toEqual([18, 27])
        frames.set(key, args)
      } }),
      refresh() {},
    })),
  } }
  makeActors(scene as unknown as Phaser.Scene)
  makeActors(scene as unknown as Phaser.Scene)
  expect(scene.textures.createCanvas).toHaveBeenCalledTimes(160)
  Object.keys(CHARACTER_PALETTES).forEach((id, row) => {
    DIRECTIONS.forEach((dir, index) => {
      for (let frame = 0; frame < 5; frame++) {
        expect(frames.get(`${id}-${dir}-${frame}`)).toEqual([
          (index * 5 + frame) * 64, row * 96, 64, 96, 0, 0, 64, 96,
        ])
      }
    })
  })
})
