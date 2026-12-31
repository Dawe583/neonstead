import { afterAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import { registeredKinds } from '../../core/ModelRegistry'
import { PALETTE } from '../../core/palette'
import type { ModelContext, WorldSnapshot } from '../../contracts'
import { ARK } from '../../../data/story'
import { world } from '../../../systems/state'
import { pxToU } from '../../coords'
import {
  ARK_LAYER_NAME,
  ARK_SHIP_NAME,
  arkWorldPosition,
  createArkLayer,
  createArkShip,
  createArkStation,
  ARK_STATION_IDS,
  assertFinite,
  countTriangles,
} from './index'

const materials = new MaterialLibrary()
afterAll(() => materials.dispose())

function ctx(seed = 1337): ModelContext {
  return { quality: 'high', time: 0, seed, palette: PALETTE, materials }
}

const NO_SNAP = null as unknown as WorldSnapshot

describe('ARK coordinate convention', () => {
  it('treats ARK story coordinates as tile indices centred at x+0.5 / y+0.5', () => {
    // story.ts ARK = { x: 73, y: 52 }; ColonyScene.bakeArk uses world(ARK).
    const px = world(ARK)
    expect(px).toEqual({ x: 73 * 16 + 8, y: 52 * 16 + 8 })
    expect(pxToU(px.x)).toBeCloseTo(73.5, 10)
    expect(pxToU(px.y)).toBeCloseTo(52.5, 10)
    expect(arkWorldPosition()).toEqual({ x: 73.5, y: 0, z: 52.5 })
  })
})

describe('createArkShip', () => {
  it('builds a detailed ship with all required anchors', () => {
    const ship = createArkShip(ctx())
    expect(ship.root).toBeInstanceOf(THREE.Group)
    expect(ship.root.name).toBe(ARK_SHIP_NAME)

    for (const name of ['gangway', 'glow', 'reflection'] as const) {
      expect(ship.anchors[name]).toBeInstanceOf(THREE.Object3D)
    }
    // Five restoration station anchors.
    for (const id of ARK_STATION_IDS) {
      const anchor = ship.anchors[`station:${id}`]
      expect(anchor, `missing station anchor ${id}`).toBeInstanceOf(THREE.Object3D)
      expect(anchor.name).toBe(`station:${id}`)
    }
    expect(Object.keys(ship.anchors).filter(k => k.startsWith('station:'))).toHaveLength(5)
    // Bonus story console anchors.
    for (const id of ['arkPower', 'arkManifest', 'arkOpen'] as const) {
      expect(ship.anchors[`console:${id}`]).toBeInstanceOf(THREE.Object3D)
    }
  })

  it('has finite transforms/geometry and stays under the 120k hero budget', () => {
    const ship = createArkShip(ctx(42))
    expect(assertFinite(ship.root)).toBe(true)
    const tris = countTriangles(ship.root)
    expect(tris).toBeGreaterThan(2000)
    expect(tris).toBeLessThan(120_000)
  })

  it('is deterministic for the same seed (anchor layout + triangle count)', () => {
    const a = createArkShip(ctx(99))
    const b = createArkShip(ctx(99))
    expect(countTriangles(b.root)).toBe(countTriangles(a.root))
    for (const key of Object.keys(a.anchors)) {
      const pa = a.anchors[key].position
      const pb = b.anchors[key].position
      expect([pb.x, pb.y, pb.z]).toEqual([pa.x, pa.y, pa.z])
    }
  })

  it('animates without throwing and keeps values finite', () => {
    const ship = createArkShip(ctx(7))
    expect(() => {
      for (let f = 0; f < 30; f++) ship.update?.(0.05, f * 0.05)
    }).not.toThrow()
    expect(assertFinite(ship.root)).toBe(true)
  })
})

describe('createArkStation', () => {
  it.each(ARK_STATION_IDS)('builds the %s module with finite geometry', id => {
    const station = createArkStation(id, ctx())
    expect(station.root.name).toBe(`ark-station:${id}`)
    expect(station.root.children.length).toBeGreaterThan(3)
    expect(assertFinite(station.root)).toBe(true)
    expect(countTriangles(station.root)).toBeLessThan(15_000)
    expect(() => station.update?.(0.05, 1.2)).not.toThrow()
  })
})

describe('createArkLayer', () => {
  it('mounts one positioned ship and attaches all five stations to anchors', () => {
    const layer = createArkLayer({ materials, quality: 'high' })
    expect(layer.group.name).toBe(ARK_LAYER_NAME)
    // Only the ship root is a direct layer child; stations live under anchors.
    expect(layer.group.children).toHaveLength(1)

    const shipRoot = layer.group.getObjectByName(ARK_SHIP_NAME)
    expect(shipRoot).toBeTruthy()
    expect(shipRoot!.position.x).toBeCloseTo(73.5, 10)
    expect(shipRoot!.position.y).toBe(0)
    expect(shipRoot!.position.z).toBeCloseTo(52.5, 10)

    for (const id of ARK_STATION_IDS) {
      const stationRoot = layer.group.getObjectByName(`ark-station:${id}`)
      expect(stationRoot, `station root ${id}`).toBeTruthy()
      expect(stationRoot!.parent?.name).toBe(`station:${id}`)
    }
    // Reflection anchor sits at the ramp foot (ground level, south side).
    const ship = createArkShip(ctx())
    const refl = ship.anchors.reflection.position
    expect(refl.y).toBeLessThan(0.2)
    expect(refl.z).toBeGreaterThan(1.5)
  })

  it('runs layer updates and disposes cleanly', () => {
    const layer = createArkLayer({ materials, quality: 'balanced' })
    expect(() => layer.update?.(0.05, 2.0, NO_SNAP)).not.toThrow()
    expect(() => layer.update?.(0.05, 2.1, NO_SNAP)).not.toThrow()
    expect(assertFinite(layer.group)).toBe(true)
    expect(() => layer.dispose?.()).not.toThrow()
  })
})

describe('ARK model registration', () => {
  it('registers ark:ship and the five ark:station:<id> kinds', () => {
    const kinds = registeredKinds()
    expect(kinds).toContain('ark:ship')
    for (const id of ARK_STATION_IDS) expect(kinds).toContain(`ark:station:${id}`)
  })
})
