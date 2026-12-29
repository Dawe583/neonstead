import { describe, expect, it } from 'vitest'
import type Phaser from 'phaser'
import type { Structure, Tier } from '../data/colony'
import type { Plot } from '../systems/state'
import { isoConstructionFrameSprite, isoFacilitySprite, isoPadSprite, isoPlotSprite, isoShelterShuttersSprite } from './isoFacilities'

function mockScene() {
  const created = new Map<string, { w: number; h: number; refreshed: number }>()
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {},
    stroke() {},
    fillRect() {},
    ellipse() {},
    arc() {},
  }
  const scene = {
    textures: {
      exists: (key: string) => created.has(key),
      createCanvas: (key: string, w: number, h: number) => {
        const entry = { w, h, refreshed: 0 }
        created.set(key, entry)
        return {
          getContext: () => ctx,
          refresh: () => { entry.refreshed += 1 },
        }
      },
    },
  } as unknown as Phaser.Scene
  return { scene, created }
}

const structures: Structure[] = ['habitat', 'condenser', 'relay', 'refinery', 'observatory', 'maglev', 'lodge', 'greenhouse']

describe('isoFacilities', () => {
  it('bakes and caches 2:1 isometric textures for all 8 structures and 3 tiers', () => {
    const { scene, created } = mockScene()
    for (const id of structures) {
      const pad = isoPadSprite(scene, id)
      expect(pad.key).toBe(`iso-pad-${id}`)
      expect(pad.originX).toBeGreaterThan(0)
      expect(pad.originY).toBeGreaterThan(0)
      for (const tier of [1, 2, 3] as Tier[]) {
        const res = isoFacilitySprite(scene, id, tier)
        expect(res.key).toBe(`iso-building-${id}-${tier}`)
        expect(created.get(res.key)?.refreshed).toBe(1)
        // Repeat call reuses cached texture
        isoFacilitySprite(scene, id, tier)
        expect(created.get(res.key)?.refreshed).toBe(1)
      }
    }
    expect(created.size).toBe(structures.length * 4)
  })

  it('bakes and caches 3D isometric construction frame and shutter overlays', () => {
    const { scene, created } = mockScene()
    const scaffold = isoConstructionFrameSprite(scene)
    const shutters = isoShelterShuttersSprite(scene)
    expect(scaffold.key).toBe('iso-construction-frame')
    expect(shutters.key).toBe('iso-shelter-shutters')
    expect(scaffold.originY).toBeCloseTo(98 / 128)
    expect(shutters.originY).toBeCloseTo(98 / 128)
    isoConstructionFrameSprite(scene)
    isoShelterShuttersSprite(scene)
    expect(created.get(scaffold.key)?.refreshed).toBe(1)
    expect(created.get(shutters.key)?.refreshed).toBe(1)
  })

  it('bakes and caches 2:1 isometric farm plot textures for all growth states', () => {
    const { scene, created } = mockScene()
    for (const state of ['bare', 'tilled', 'planted', 'watered', 'ripe'] as Plot[]) {
      const plot = isoPlotSprite(scene, state)
      expect(plot.key).toBe(`iso-plot-${state}`)
      expect(plot.originY).toBeCloseTo(28 / 48)
      isoPlotSprite(scene, state)
      expect(created.get(plot.key)?.refreshed).toBe(1)
    }
  })
})
