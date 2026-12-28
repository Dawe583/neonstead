import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import { INTERIORS, interiorIds, ROOM_SIZE, type InteriorId } from '../data/interiors'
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

type Rect = { color: number; x: number; y: number; w: number; h: number; alpha: number }

function parseRgba(style: string) {
  const match = /^rgba\((\d+),(\d+),(\d+),([^)]+)\)$/.exec(style)
  if (!match) throw new Error(`unexpected fillStyle: ${style}`)
  return {
    color: Number(match[1]) << 16 | Number(match[2]) << 8 | Number(match[3]),
    alpha: Number(match[4]),
  }
}

// Records every paint() fillRect per texture key while stubbing canvas pixels so
// outline() runs without a DOM canvas. Used to prove deterministic baked output.
function bakeAll(ids: readonly InteriorId[] = interiorIds) {
  const calls: Record<string, Rect[]> = {}
  const sizes: Record<string, [number, number]> = {}
  let style = ''
  let current = ''
  const ctx = {
    globalCompositeOperation: 'source-over',
    get fillStyle() { return style },
    set fillStyle(value: string) { style = value },
    fillRect(x: number, y: number, w: number, h: number) {
      const { color, alpha } = parseRgba(style)
      ;(calls[current] ??= []).push({ color, x, y, w, h, alpha })
    },
    getImageData(_x: number, _y: number, w: number, h: number) {
      return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }
    },
    putImageData() {},
  }
  const scene = {
    textures: {
      exists: (name: string) => Boolean(sizes[name]),
      createCanvas(name: string, width: number, height: number) {
        sizes[name] = [width, height]
        current = name
        calls[name] = []
        return { getContext: () => ctx, refresh() {} }
      },
    },
    add: {
      image() {
        return {
          setOrigin() { return this }, setDepth() { return this }, setScale() { return this },
          setTexture() { return this }, destroy() {},
        }
      },
      graphics: () => ({
        setDepth() { return this }, clear() { return this },
        fillStyle() { return this }, fillRect() { return this }, destroy() {},
      }),
    },
  }
  const arts = ids.map(id => new InteriorArt(scene as unknown as Phaser.Scene, id))
  for (const art of arts) art.destroy()
  return { calls, sizes }
}

function assertRectBounds(rects: Rect[], width: number, height: number, label = '') {
  expect(rects.length, label).toBeGreaterThan(0)
  for (const c of rects) {
    if (![c.x, c.y, c.w, c.h].every(Number.isInteger) || c.w <= 0 || c.h <= 0
      || c.x < 0 || c.y < 0 || c.x + c.w > width || c.y + c.h > height
      || !(c.alpha > 0 && c.alpha <= 1)) {
      throw new Error(`${label} bad rect ${JSON.stringify(c)} in ${width}x${height}`)
    }
  }
}

function signature(rects: Rect[]) {
  return rects.map(c => `${c.color},${c.x},${c.y},${c.w},${c.h},${c.alpha}`).join(';')
}

describe('2.75D interior baking', () => {
  const first = bakeAll()
  const second = bakeAll()

  it('bakes deterministic, bounded, grounded backdrops for every interior', () => {
    for (const id of interiorIds) {
      const key = `room-${id}`
      const rects = first.calls[key]
      expect(rects.length).toBeGreaterThan(700)
      expect(signature(second.calls[key])).toBe(signature(rects))
      assertRectBounds(rects, ROOM_SIZE.width, ROOM_SIZE.height, key)
      // Partial-alpha AO / daylight / bevel pixels plus a rich zone palette.
      expect(rects.filter(c => c.alpha < 1).length).toBeGreaterThan(120)
      expect(new Set(rects.map(c => c.color)).size).toBeGreaterThan(18)
    }
  })

  it('encodes corner AO, sunlit cornice bevels and slanted window pools in every room', () => {
    for (const id of interiorIds) {
      const rects = first.calls[`room-${id}`]
      const width = ROOM_SIZE.width
      // Wall-to-floor AO band and ceiling/corner occlusion use the dark tint.
      expect(rects.some(c => c.color === 0x291e30 && c.y === 45 && c.h === 2 && c.w === width - 24 && c.alpha > .2)).toBe(true)
      expect(rects.some(c => c.color === 0x291e30 && c.h > 20 && c.w === 4 && c.alpha > .1)).toBe(true)
      // Sunlit cornice lip (alpha 1) above the wall.
      expect(rects.some(c => c.y === 8 && c.h === 1 && c.w === width - 18 && c.alpha === 1)).toBe(true)
      // Slanted, dithered daylight pools: narrow low-alpha two-row bands across the floor.
      const pools = rects.filter(c => c.color !== 0x291e30 && c.alpha <= .16
        && c.h === 2 && c.y >= 45 && c.y <= 73 && c.w >= 30)
      expect(pools.length).toBeGreaterThanOrEqual(36)
      // Window mullion shadow splits each projected pool into two panes.
      expect(rects.some(c => c.color === 0x291e30 && c.h === 2 && c.w === 3 && c.alpha <= .1)).toBe(true)
    }
  })

  it('keeps every furniture bake deterministic, bounded and contact-grounded', () => {
    const props: Array<{ id: InteriorId; index: number; kind: string }> = []
    for (const id of interiorIds) {
      INTERIORS[id].furnishings.forEach((prop, index) => props.push({ id, index, kind: prop.kind }))
    }
    expect(props.length).toBeGreaterThan(60)
    for (const { id, index, kind } of props) {
      const keys = kind === 'plot'
        ? ['bare', 'tilled', 'planted', 'watered', 'ripe'].map(stage => `room-plot-${stage}`)
        : [`room-${id}-prop-${index}`]
      for (const key of keys) {
        const rects = first.calls[key]
        expect(rects?.length, key).toBeGreaterThan(20)
        expect(signature(second.calls[key]), key).toBe(signature(rects))
        const [width, height] = first.sizes[key]
        assertRectBounds(rects, width, height, key)
        // Baked contact shadow/AO and mid-alpha bevel or bounce highlights are both present.
        expect(rects.some(c => c.alpha < .4)).toBe(true)
        expect(rects.some(c => c.alpha > .4 && c.alpha < 1)).toBe(true)
      }
    }
  })

  it('bakes bounded emissive bounce pools under lit stations', () => {
    const expected: Partial<Record<string, number>> = {
      forge: 0xff9c62,
      console: 0x99d9c2,
      coldBox: 0x9fe6df,
      messTable: 0xfbbf5d,
      tank: 0x89d6d4,
    }
    const seen: string[] = []
    for (const id of interiorIds) {
      INTERIORS[id].furnishings.forEach((prop, index) => {
        const tint = expected[prop.kind]
        if (tint === undefined) return
        seen.push(prop.kind)
        const rects = first.calls[`room-${id}-prop-${index}`]
        const pool = rects.filter(c => c.color === tint && c.alpha < .4)
        expect(pool.length, `${id}:${index}:${prop.kind}`).toBeGreaterThan(8)
        const [width, height] = first.sizes[`room-${id}-prop-${index}`]
        assertRectBounds(pool, width, height, `${id}:${index}:${prop.kind} pool`)
      })
    }
    expect(new Set(seen)).toEqual(new Set(Object.keys(expected)))
  })
})
