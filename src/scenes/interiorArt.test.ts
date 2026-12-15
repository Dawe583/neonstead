import type Phaser from 'phaser'
import { expect, it } from 'vitest'
import { interiorIds, ROOM_SIZE, type InteriorId } from '../data/interiors'
import { InteriorArt } from './interiorArt'

it('admits one courier in a watchroom, not the galley, and removes Pell on exit', () => {
  let guests = 0
  const scene = {
    textures: { exists: () => true },
    add: {
      image(_x: number, _y: number, key: string) {
        const courier = key === 'room-pell'
        if (courier) guests++
        return {
          setOrigin() { return this }, setDepth() { return this },
          destroy() { if (courier) guests-- },
        }
      },
      graphics: () => ({ setDepth() { return this }, destroy() {} }),
    },
  } as unknown as Phaser.Scene
  for (const id of ['galley', 'watchroom', 'watchroom'] as const) {
    const room = new InteriorArt(scene, id)
    expect(guests).toBe(0)
    room.admitCourier(scene)
    room.admitCourier(scene)
    expect(guests).toBe(id === 'watchroom' ? 1 : 0)
    room.destroy()
    expect(guests).toBe(0)
  }
})

it('seats Tobin and Nova once per bell visit and clears them with the galley', () => {
  const guests: string[] = []
  const gone: string[] = []
  const scene = {
    textures: { exists: () => true },
    add: {
      image(_x: number, _y: number, key: string) {
        const guest = /^(nova|tobin)-/.test(key)
        if (guest) guests.push(key)
        return {
          setOrigin() { return this }, setDepth() { return this }, setScale() { return this },
          destroy() { if (guest) gone.push(key) },
        }
      },
      graphics: () => ({ setDepth() { return this }, destroy() {} }),
    },
  } as unknown as Phaser.Scene
  for (let visit = 0; visit < 2; visit++) {
    const room = new InteriorArt(scene, 'galley')
    expect(guests).toHaveLength(2 * visit)
    room.ringForSupper(scene)
    room.ringForSupper(scene)
    expect(guests.slice(2 * visit)).toEqual(['tobin-right-0', 'nova-left-0'])
    room.destroy()
    expect(gone).toEqual(guests)
  }
})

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
