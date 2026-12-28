import { describe, expect, it } from 'vitest'
import { caravanOrder } from '../data/caravan'
import { crewOrder } from '../data/colony'
import { airborneShadow, shadowSortKey } from '../scenes/d275/shadow'
import { sunShadowOffset } from '../scenes/depth'
import {
  BAKED_LIGHT_MINUTE, BAKED_SHADOW_OFFSET, BAKED_SUN_VECTOR,
  CHARACTER_PALETTES, MAX_BAKED_SHADOW_ALPHA, PixelCanvas,
} from './pixelArt'
import type { ActorId } from './pixelArt'
import { PORTRAIT_SIZE, renderPortraitBuffer } from './portraits'
import { DIRECTIONS, IDLE_FRAME, SPRITE_HEIGHT, SPRITE_WIDTH, actorGroundShadow, renderActorSprite } from './sprites'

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

  it('bakes deterministic sun-driven rim light, AO and soft boot contact shadow', () => {
    const buf = renderActorSprite('warden', 'down', 0)
    const again = renderActorSprite('warden', 'down', 0)
    expect(hashBuffer(buf.data)).toBe(hashBuffer(again.data))
    // Boot contact shadow sits below the boots (y >= 44) and stays semi-transparent.
    const contact = buf.get(15, 44)
    expect(contact[3]).toBeGreaterThan(0)
    expect(contact[3]).toBeLessThanOrEqual(Math.ceil(MAX_BAKED_SHADOW_ALPHA * 255))
    expect(buf.get(0, 44)[3]).toBe(0)
    // Shadow ink is dark plum, not a saturated color.
    expect(contact[0] + contact[1] + contact[2]).toBeLessThan(180)
  })

  it('scales actor ground-shadow offset, blur, alpha and depth with jump height', () => {
    const ground = actorGroundShadow(BAKED_LIGHT_MINUTE, 0)
    const apex = actorGroundShadow(BAKED_LIGHT_MINUTE, 32)
    expect(ground).toEqual({ ...airborneShadow(BAKED_LIGHT_MINUTE, 0), sortY: shadowSortKey(0, 0) })
    expect(actorGroundShadow(BAKED_LIGHT_MINUTE, 32)).toEqual(apex)
    expect(apex.dy).toBeGreaterThan(ground.dy)
    expect(apex.scaleX).toBeLessThan(ground.scaleX)
    expect(apex.scaleY).toBeLessThan(ground.scaleY)
    expect(apex.alpha).toBeLessThan(ground.alpha)
    expect(apex.sortY).toBeGreaterThan(ground.sortY)
    expect(apex.sortY).toBeLessThanOrEqual(12)
    expect(ground.alpha).toBeGreaterThan(0)
    expect(ground.alpha).toBeLessThanOrEqual(0.5)
    // Non-finite height is grounded; night sun never exceeds the alpha bound.
    expect(actorGroundShadow(BAKED_LIGHT_MINUTE, Number.NaN)).toEqual(ground)
    expect(actorGroundShadow(0, 0).alpha).toBeLessThanOrEqual(0.5)
  })
})

describe('pixel art depth cues', () => {
  it('derives baked shading from the shared sunShadowOffset vector', () => {
    const sun = sunShadowOffset(BAKED_LIGHT_MINUTE)
    expect(BAKED_SHADOW_OFFSET).toEqual({ dx: sun.dx, dy: sun.dy })
    expect(BAKED_SUN_VECTOR).toEqual({ x: -sun.dx, y: -sun.dy })
    // Shadow falls south-east; sun lights the north-west (top-left) edges.
    expect(BAKED_SHADOW_OFFSET.dx).toBeGreaterThan(0)
    expect(BAKED_SHADOW_OFFSET.dy).toBeGreaterThan(0)
    expect(BAKED_SUN_VECTOR.x).toBeLessThan(0)
    expect(BAKED_SUN_VECTOR.y).toBeLessThan(0)
  })

  it('paints bounded, deterministic contact shadows offset along the sun vector', () => {
    const a = new PixelCanvas(32, 32)
    const b = new PixelCanvas(32, 32)
    a.contactShadow(16, 20, 6, 2, '#140e1e', 0.3, BAKED_SHADOW_OFFSET)
    b.contactShadow(16, 20, 6, 2, '#140e1e', 0.3, BAKED_SHADOW_OFFSET)
    expect(hashBuffer(a.data)).toBe(hashBuffer(b.data))
    const core = a.get(16, 20)
    expect(core[3]).toBeGreaterThan(0)
    expect(core[3]).toBeLessThanOrEqual(Math.ceil(MAX_BAKED_SHADOW_ALPHA * 255))
    // An explicit sun offset pushes more ink east/south than west/north.
    const offset = new PixelCanvas(32, 32)
    offset.contactShadow(16, 20, 6, 2, '#140e1e', 0.3, { dx: 3, dy: 2 })
    expect(offset.get(22, 20)[3]).toBeGreaterThan(offset.get(10, 20)[3])
    expect(offset.get(16, 23)[3]).toBeGreaterThan(offset.get(16, 17)[3])
    expect(a.get(16, 0)[3]).toBe(0)
    // Non-finite positions / excessive alpha are safe and bounded.
    const c = new PixelCanvas(8, 8)
    c.contactShadow(Number.NaN, 4, 2, 1, '#140e1e', 5)
    c.contactShadow(4, 4, 2, 1, '#140e1e', 5)
    expect(c.get(4, 4)[3]).toBeLessThanOrEqual(Math.ceil(MAX_BAKED_SHADOW_ALPHA * 255))
  })

  it('applies bounded directional rim light and underside AO without changing alpha', () => {
    const buf = new PixelCanvas(16, 16)
    buf.rect(2, 2, 12, 12, '#808080')
    buf.applyDirectionalRim({ rimStrength: 0.2, aoStrength: 0.25, skipBelowY: 16, maxPixels: 512 })
    const lum = (x: number, y: number) => {
      const c = buf.get(x, y)
      return (c[0] + c[1] + c[2]) / 3
    }
    expect(lum(3, 2)).toBeGreaterThan(128) // sunlit top edge
    expect(lum(2, 3)).toBeGreaterThan(128) // sunlit left edge
    expect(lum(13, 13)).toBeLessThan(128) // shaded lower-right edge
    expect(buf.get(3, 2)[3]).toBe(255)
    expect(buf.get(13, 13)[3]).toBe(255)

    const plain = new PixelCanvas(16, 16)
    plain.rect(2, 2, 12, 12, '#808080')
    const single = new PixelCanvas(16, 16)
    single.rect(2, 2, 12, 12, '#808080')
    single.applyDirectionalRim({ rimStrength: 0.2, aoStrength: 0.25, skipBelowY: 16, maxPixels: 1 })
    let changed = 0
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const a = single.get(x, y)
      const b = plain.get(x, y)
      if (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2] || a[3] !== b[3]) changed++
    }
    expect(changed).toBe(1)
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

  it('bakes deterministic bounce halo and grounded contact AO on portraits', () => {
    for (const id of crewOrder) {
      const buf = renderPortraitBuffer(id)
      expect(hashBuffer(buf.data)).toBe(hashBuffer(renderPortraitBuffer(id).data))
      // Bounded contact AO near the bust base stays inside the frame border
      // and visibly darkens the base relative to the lit bust just above it.
      const ao = buf.get(24, PORTRAIT_SIZE - 3)
      const above = buf.get(24, PORTRAIT_SIZE - 5)
      expect(ao[3]).toBe(255)
      const aoSum = ao[0] + ao[1] + ao[2]
      expect(aoSum).toBeGreaterThan(32)
      expect(aoSum).toBeLessThan(above[0] + above[1] + above[2])
    }
  })
})
