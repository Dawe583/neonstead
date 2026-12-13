import type Phaser from 'phaser'
import { expect, it } from 'vitest'
import { interiorIds, ROOM_SIZE, type InteriorId } from '../data/interiors'
import { InteriorArt } from './interiorArt'

const glowCenters: Partial<Record<InteriorId, [number, number]>> = {
  habitat: [186, 69], refinery: [61, 78], greenhouse: [195, 70], lantern: [126, 65],
}

it.each(interiorIds)('only allocates and draws a room overlay when %s has a light pool', id => {
  const key = 'room-glows-' + id
  const center = glowCenters[id]
  const canvases: number[][] = []
  const layers: number[][] = []
  let paintedCenter = false
  let destroyed = 0
  // Other artwork is already cached. Track both the initial visit and re-entry.
  const scene = {} as Phaser.Scene
  Object.assign(scene, {
    textures: {
      exists: (name: string) => name !== key || canvases.length > 0,
      createCanvas(_name: string, width: number, height: number) {
        canvases.push([width, height])
        const context = {
          fillRect(x: number, y: number) {
            if (center && x === center[0] && y === center[1]) paintedCenter = true
          },
        }
        return { getContext: () => context, refresh() {} }
      },
    },
    add: {
      image(x: number, y: number, name: string) {
        return {
          setOrigin() { return this },
          setDepth(z: number) { if (name === key) layers.push([x, y, z]); return this },
          destroy() { if (name === key) destroyed++ },
        }
      },
      graphics: () => ({ setDepth() { return this }, destroy() {} }),
    },
  })

  new InteriorArt(scene, id).destroy()
  new InteriorArt(scene, id).destroy()
  expect(canvases).toEqual(center ? [[ROOM_SIZE.width, ROOM_SIZE.height]] : [])
  expect(paintedCenter).toBe(Boolean(center))
  expect(layers).toEqual(center ? [[0, 0, 500], [0, 0, 500]] : [])
  expect(destroyed).toBe(layers.length)
})
