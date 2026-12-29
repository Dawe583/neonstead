import { describe, expect, it } from 'vitest'
import type Phaser from 'phaser'
import { atlasScenery, packRectangles } from './atlas'

describe('packRectangles', () => {
  it('packs rectangles without overlap inside a power-of-two canvas', () => {
    const packed = packRectangles([
      { id: 'wide', width: 90, height: 30 },
      { id: 'tall', width: 20, height: 120 },
      { id: 'small', width: 20, height: 20 },
      { id: 'medium', width: 45, height: 35 },
    ], 256, 2)

    expect(packed.width).toBe(256)
    expect(packed.height).toBe(128)
    expect(packed.rects).toHaveLength(4)
    for (const rect of packed.rects) {
      expect(rect.x).toBeGreaterThanOrEqual(0)
      expect(rect.y).toBeGreaterThanOrEqual(0)
      expect(rect.x + rect.width).toBeLessThanOrEqual(packed.width)
      expect(rect.y + rect.height).toBeLessThanOrEqual(packed.height)
    }
    for (const [i, a] of packed.rects.entries()) {
      for (const b of packed.rects.slice(i + 1)) {
        expect(
          a.x + a.width + 2 <= b.x || b.x + b.width + 2 <= a.x ||
          a.y + a.height + 2 <= b.y || b.y + b.height + 2 <= a.y,
        ).toBe(true)
      }
    }
  })

  it('is deterministic regardless of input order', () => {
    const input = [
      { id: 'a', width: 40, height: 60 },
      { id: 'b', width: 100, height: 20 },
      { id: 'c', width: 25, height: 25 },
      { id: 'd', width: 80, height: 70 },
    ]
    const first = packRectangles(input, 128, 2)
    const reversed = packRectangles([...input].reverse(), 128, 2)
    const position = (packed: typeof first, id: string) => {
      const rect = packed.rects.find(r => r.id === id)!
      return [rect.x, rect.y]
    }
    for (const { id } of input) expect(position(reversed, id)).toEqual(position(first, id))
  })

  it('rejects a sprite wider than the atlas', () => {
    expect(() => packRectangles([{ id: 'too-wide', width: 129, height: 4 }], 128, 2)).toThrow(/too-wide/)
  })
})

describe('atlasScenery', () => {
  it('skips unique iso-block and oversized textures so the atlas stays within WebGL limits', () => {
    const sources = new Map<string, { width: number; height: number }>([
      ['bush-0', { width: 24, height: 24 }],
      ['iso-block-hub-3-3-10-10', { width: 220, height: 260 }],
      ['huge-prop', { width: 200, height: 40 }],
    ])
    const setCalls: string[] = []
    const images = [...sources.keys()].map(key => ({
      texture: { key },
      setTexture: (atlasKey: string) => { setCalls.push(`${key}->${atlasKey}`) },
    })) as unknown as Phaser.GameObjects.Image[]
    const scene = {
      textures: {
        get: (key: string) => ({ getSourceImage: () => sources.get(key) }),
        exists: () => false,
        remove: () => {},
        addCanvas: () => ({ add: () => {} }),
      },
    } as unknown as Phaser.Scene

    const origDoc = globalThis.document
    globalThis.document = {
      createElement: () => ({ width: 0, height: 0, getContext: () => ({ imageSmoothingEnabled: true, drawImage: () => {} }) }),
    } as unknown as Document
    try {
      const result = atlasScenery(scene, images, 'scenery-atlas')
      expect(result?.sprites).toBe(1)
      expect(setCalls).toEqual(['bush-0->scenery-atlas'])
    } finally {
      globalThis.document = origDoc
    }
  })
})
