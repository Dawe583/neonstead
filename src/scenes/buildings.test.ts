import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import type { Block, Zone } from '../data/world'
import { bevelWeights, sunRimDirection } from './depth'
import { BUILDING_SUN_MINUTE, blockHeight, blockLights, blockSprite } from './buildings'

type Call = { x: number; y: number; w: number; h: number; r: number; g: number; b: number; a: number; comp: string }

function render(block: Block) {
  const calls: Call[] = []
  let width = 0, height = 0
  const style = { r: 0, g: 0, b: 0, a: 1 }
  const ctx = {
    globalCompositeOperation: 'source-over',
    set fillStyle(v: string) {
      const m = /rgba\((\d+),(\d+),(\d+),([\d.]+)\)/.exec(v)!
      style.r = +m[1]; style.g = +m[2]; style.b = +m[3]; style.a = +m[4]
    },
    fillRect(x: number, y: number, w: number, h: number) {
      calls.push({ x, y, w, h, ...style, comp: this.globalCompositeOperation })
    },
    getImageData(_x: number, _y: number, w: number, h: number) {
      return { data: new Uint8ClampedArray(w * h * 4) }
    },
    putImageData() {},
  }
  const textures = {
    exists: () => false,
    createCanvas(_key: string, w: number, h: number) {
      width = w; height = h
      return { getContext: () => ctx, refresh() {} }
    },
  }
  const scene = { textures } as unknown as Phaser.Scene
  const sprite = blockSprite(scene, block)
  const W = block.w * 16
  const H = blockHeight(block)
  const depth = block.h * 16 - 6
  const total = depth + H + 12
  const ax = 2, ay = total + 1
  const toDraw = (c: Call) => ({ ...c, x: c.x - ax, y: c.y - ay })
  const lum = (c: Call) => c.r * .299 + c.g * .587 + c.b * .114
  return { calls, sprite, width, height, W, H, depth, total, ax, ay, toDraw, lum }
}

const PALETTE: Record<Zone, { wall: number[]; roof: number[]; trim: number; glass: number[]; neon: number[] }> = {
  flats: { wall: [0x8a5a4e, 0xa86f5c, 0x6a4440], roof: [0x5b4a52, 0x77636a, 0x433842], trim: 0xe5ad62, glass: [0xffc98a, 0xffe3b0], neon: [0xff9a6a, 0xffd38a] },
  ruins: { wall: [0x4a4462, 0x5f5880, 0x353049], roof: [0x2f2a42, 0x433e5a, 0x241f33], trim: 0x8a83a8, glass: [0xd77fb8, 0x76d8e0], neon: [0xff8fc7, 0x7fe6d0, 0xb9a6ff] },
  dunes: { wall: [0xc79a6c, 0xe0b787, 0x9c7550], roof: [0xb88a5e, 0xd4a878, 0x8f6a48], trim: 0x6f5a52, glass: [0xffd38a, 0x9ff6dc], neon: [0xffc074, 0x9ff6dc] },
  canopy: { wall: [0x3e5a56, 0x557a6e, 0x2c403e], roof: [0x5f9a86, 0x8fcab0, 0x3f6e60], trim: 0x9ff6dc, glass: [0x8ff7d8, 0xc9f5de], neon: [0x8ff7d8, 0xb6ffda] },
  strand: { wall: [0x8a8078, 0x9a8d7c, 0x6e6258], roof: [0x5c5350, 0x706660, 0x4a4340], trim: 0xe8dcc0, glass: [0xfff2d8, 0xe8f2e8], neon: [0xf2e4b8, 0xd8f2e8] },
  coast: { wall: [0x4f6475, 0x6a8296, 0x3a4a58], roof: [0x34404e, 0x4a5a6a, 0x27303c], trim: 0xd9e6ee, glass: [0x9fdcff, 0xffd38a], neon: [0x9fdcff, 0x7fe6d0] },
}

const ZONES = Object.keys(PALETTE) as Zone[]
const blockFor = (zone: Zone, overrides: Partial<Block> = {}): Block =>
  ({ x: 12, y: 20, w: 4, h: 3, zone, v: 1, face: 'down', ...overrides })
const rgb = (c: number) => ({ r: c >> 16 & 255, g: c >> 8 & 255, b: c & 255 })
const near = (c: Call, color: number) => {
  const p = rgb(color)
  return c.r === p.r && c.g === p.g && c.b === p.b
}
describe('2.75D building depth', () => {
  it('uses one canonical north-west daylight sun agreed with depth helpers', () => {
    expect(BUILDING_SUN_MINUTE).toBeGreaterThan(750)
    expect(BUILDING_SUN_MINUTE).toBeLessThan(1170)
    const rim = sunRimDirection(BUILDING_SUN_MINUTE)
    expect(rim.edge).toBe('left')
    expect(rim.strength).toBeGreaterThan(.5)
    const bevel = bevelWeights(BUILDING_SUN_MINUTE)
    expect(bevel.top).toBeGreaterThan(bevel.left)
    expect(bevel.left).toBeGreaterThan(bevel.right)
    expect(bevel.right).toBeGreaterThan(bevel.bottom)
  })

  it('is deterministic and keeps blockSprite / blockLights contracts across zones', () => {
    for (const zone of ZONES) {
      const b = blockFor(zone)
      const a = render(b)
      const c = render(b)
      expect(a.calls).toEqual(c.calls)
      expect(a.sprite.key).toBe(`block-${zone}-4-3-12-20`)
      expect(a.sprite.height).toBe(blockHeight(b))
      expect(blockHeight(b)).toBe(blockHeight({ ...b }))
      expect(a.sprite.originX).toBeGreaterThan(0)
      expect(a.sprite.originX).toBeLessThan(1)
      expect(a.sprite.originY).toBeGreaterThan(0)
      expect(a.sprite.originY).toBeLessThan(1)
      const lights = blockLights(b, 100, 200, a.sprite.height)
      expect(lights).toEqual(blockLights(b, 100, 200, a.sprite.height))
      expect(lights[0]).toMatchObject({ x: 100, y: 196, radius: 30 + a.W / 3, color: PALETTE[zone].glass[0], intensity: .7 })
      expect(lights.length).toBe(a.sprite.height > 40 ? 2 : 1)
      if (lights.length === 2) expect(lights[1]).toMatchObject({ x: 100, y: 200 - a.sprite.height / 2, color: PALETTE[zone].neon[0], pulse: b.x })
    }
  })

  it('keeps all painted rects integer and bounded inside the sprite canvas', () => {
    for (const zone of ZONES) for (const w of [3, 4, 5, 6]) for (const h of [2, 3]) for (const x of [3, 41]) {
      const r = render(blockFor(zone, { w, h, x, y: 8 }))
      expect(r.calls.length).toBeGreaterThan(40)
      for (const c of r.calls) {
        expect(Number.isInteger(c.x) && Number.isInteger(c.y) && Number.isInteger(c.w) && Number.isInteger(c.h)).toBe(true)
        expect(c.w).toBeGreaterThan(0)
        expect(c.h).toBeGreaterThan(0)
        expect(c.x).toBeGreaterThanOrEqual(0)
        expect(c.y).toBeGreaterThanOrEqual(0)
        expect(c.x + c.w).toBeLessThanOrEqual(r.width)
        expect(c.y + c.h).toBeLessThanOrEqual(r.height)
      }
    }
  })
  it('keeps sunlit west faces brighter than shaded east faces and north lips brighter than cornices', () => {
    for (const zone of ZONES) {
      const r = render(blockFor(zone))
      const d = r.calls.map(r.toDraw)
      const wallTop = -r.H, roofTop = -r.H - r.depth
      const find = (x: number, y: number, w: number, h: number) => d.find(c => c.x === x && c.y === y && c.w === w && c.h === h)
      const roofWest = find(1, roofTop + 2, 2, r.depth - 4)
      const roofEast = find(r.W - 4, roofTop + 1, 3, r.depth - 2)
      const wallWest = find(1, wallTop + 1, 2, r.H - 2)
      const wallEast = find(r.W - 4, wallTop + 1, 3, r.H - 1)
      const northLip = find(1, roofTop + 1, r.W - 2, 1)
      const cornice = find(1, roofTop + r.depth - 3, r.W - 2, 2)
      for (const c of [roofWest, roofEast, wallWest, wallEast, northLip, cornice]) expect(c).toBeDefined()
      expect(r.lum(roofWest!)).toBeGreaterThan(r.lum(roofEast!))
      expect(r.lum(wallWest!)).toBeGreaterThan(r.lum(wallEast!))
      expect(r.lum(northLip!)).toBeGreaterThan(r.lum(cornice!))
    }
  })

  it('bakes overhang AO, plinth, ground contact shadow and awning/balcony cast shadows', () => {
    for (const zone of ZONES) {
      const r = render(blockFor(zone))
      const d = r.calls.map(r.toDraw)
      const wallTop = -r.H
      const ao = Math.max(2, Math.min(6, Math.round(r.H * .08)))
      const overhang = d.filter(c => c.x === 1 && c.w === r.W - 2 && c.h === 1 && c.a < 1 && c.y > wallTop && c.y <= wallTop + ao)
      expect(overhang.length).toBe(ao)
      expect(d.some(c => c.x === 1 && c.y === wallTop + r.H - 5 && c.w === r.W - 2 && c.h === 4)).toBe(true)
      expect(d.some(c => c.x === 0 && c.y === wallTop + r.H - 1 && c.w === r.W && c.h === 1 && near(c, PALETTE[zone].trim))).toBe(true)
      // Broad footprint contact shadow is painted destination-over with low alpha.
      const ground = r.calls.filter(c => c.comp === 'destination-over')
      expect(ground.length).toBeGreaterThan(0)
      expect(ground.every(c => c.a > 0 && c.a <= .25 && near(c, 0x140e1e))).toBe(true)
      // Wall base AO band and shadowed plinth contact pixels are baked on top of the facade.
      expect(d.some(c => near(c, 0x140e1e) && c.a < .3 && c.x === 1 && c.y >= wallTop + r.H - 4 && c.y <= wallTop + r.H - 2)).toBe(true)
      // Every zone carries an awning with a south-east cast shadow.
      const cols = Math.max(1, Math.floor((r.W - 6) / 9))
      const step = Math.floor((r.W - 6) / cols)
      const dx = 4 + Math.floor(cols / 2) * step - 1
      const ax = dx - 2, ay = wallTop + r.H - 15
      expect(d.some(c => c.x === ax && c.y === ay && c.w === 12 && c.h === 2)).toBe(true)
      expect(d.some(c => near(c, 0x140e1e) && c.a < .5 && c.x === ax + 2 && c.y === ay + 2 && c.w === 12 && c.h === 2)).toBe(true)
      // Door threshold step and its AO / east shadow.
      expect(d.some(c => c.x === dx - 1 && c.y === wallTop + r.H - 2 && c.w === 10 && c.h === 1)).toBe(true)
      expect(d.some(c => near(c, 0x140e1e) && c.x === dx - 1 && c.y === wallTop + r.H - 1 && c.w === 10 && c.h === 1 && c.a < .3)).toBe(true)
    }
    // Ruins balcony adds a directional cast shadow below its slab.
    const ruins = render(blockFor('ruins'))
    const rd = ruins.calls.map(ruins.toDraw)
    const wallTop = -ruins.H
    const by = wallTop + Math.floor(ruins.H * 0.42)
    expect(rd.some(c => near(c, 0x140e1e) && c.a < .5 && c.x === 5 && c.y === by + 2 && c.w === ruins.W - 6 && c.h === 2)).toBe(true)
    expect(rd.some(c => c.x === 3 && c.y === by && c.w === ruins.W - 6 && c.h === 2)).toBe(true)
  })

  it('bakes rooftop prop shadows, window/door reveal depth and zone weathering in every zone', () => {
    const weather: Record<Zone, number[]> = {
      flats: [0x4b2a2c, 0xffa96b],
      ruins: [0x524c70, 0x241f33],
      dunes: [0xd4a878, 0xe0b787],
      canopy: [0x3f7a50, 0x2f5a50],
      strand: [0xf5ecd8, 0x52463d],
      coast: [0x7a4a3a, 0xa85e42],
    }
    for (const zone of ZONES) {
      const r = render(blockFor(zone))
      const d = r.calls.map(r.toDraw)
      const wallTop = -r.H, roofTop = -r.H - r.depth
      // Rooftop HVAC/antenna/skylight/leaf shadows land on the roof plane.
      expect(d.some(c => near(c, 0x140e1e) && c.a < .5 && c.y >= roofTop && c.y + c.h <= roofTop + r.depth)).toBe(true)
      for (const color of weather[zone]) expect(d.some(c => near(c, color))).toBe(true)
      // Recessed windows: lintel soffit + sill highlight + under-sill shadow in wall body.
      const sill = d.filter(c => c.a === 1 && c.h === 1 && c.w >= 7 && c.y > wallTop && c.y < wallTop + r.H)
      expect(sill.length).toBeGreaterThan(0)
      const windowShadows = d.filter(c => near(c, 0x140e1e) && c.a < 1 && c.x >= 3 && c.y > wallTop && c.y < wallTop + r.H)
      expect(windowShadows.length).toBeGreaterThan(0)
    }
  })
})


