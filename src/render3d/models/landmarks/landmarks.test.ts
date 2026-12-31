import { afterAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import { registeredKinds } from '../../core/ModelRegistry'
import { PALETTE } from '../../core/palette'
import type { ModelContext, WorldSnapshot } from '../../contracts'
import { landmarks as DATA_LANDMARKS } from '../../../data/world'
import {
  LANDMARKS_LAYER_NAME,
  LANDMARK_KIND_IDS,
  assertFinite,
  countTriangles,
  createBeaconPylon,
  createBioDome,
  createCommTower,
  createGatePylon,
  createLandmarksLayer,
  createLander,
  createRailViaduct,
  createRig,
  createRoadBridge,
  createSolarArray,
  createTent,
  createWaterTower,
  landmarkPlacements,
} from './index'

const materials = new MaterialLibrary()
afterAll(() => materials.dispose())

function ctx(seed = 7): ModelContext {
  return { quality: 'high', time: 0, seed, palette: PALETTE, materials }
}
const NO_SNAP = null as unknown as WorldSnapshot

const FACTORIES = [
  ['commTower', createCommTower],
  ['waterTower', createWaterTower],
  ['roadBridge', createRoadBridge],
  ['railViaduct', createRailViaduct],
  ['bioDome', createBioDome],
  ['beaconPylon', createBeaconPylon],
  ['gatePylon', createGatePylon],
  ['lander', createLander],
  ['rig', createRig],
  ['tent', createTent],
  ['solarArray', createSolarArray],
] as const

describe('landmark factories', () => {
  it.each(FACTORIES)('builds %s with finite geometry and a sane triangle budget', (_name, factory) => {
    const model = factory(ctx(11), { variant: 0 })
    expect(model.root).toBeInstanceOf(THREE.Group)
    expect(model.root.children.length).toBeGreaterThan(2)
    expect(assertFinite(model.root)).toBe(true)
    // Colony silhouettes are site-class assets; keep every instance < 40k.
    expect(countTriangles(model.root)).toBeLessThan(40_000)
    expect(() => model.update?.(0.05, 1.0)).not.toThrow()
  })

  it('tent variant changes cloth without breaking', () => {
    const a = createTent(ctx(1), { variant: 0 })
    const b = createTent(ctx(1), { variant: 1 })
    expect(assertFinite(a.root)).toBe(true)
    expect(assertFinite(b.root)).toBe(true)
  })

  it('commTower is deterministic for a fixed seed', () => {
    const a = createCommTower(ctx(55))
    const b = createCommTower(ctx(55))
    expect(countTriangles(b.root)).toBe(countTriangles(a.root))
  })
})

describe('landmarkPlacements (data/world.ts landmarks)', () => {
  it('excludes the ARK entry and maps tile indices to tile centres', () => {
    const arkCount = DATA_LANDMARKS.filter(p => p.type === 'ark').length
    expect(arkCount).toBe(1)
    const placements = landmarkPlacements()
    expect(placements).toHaveLength(DATA_LANDMARKS.length - 1)
    // First data entry: tower (23,15) -> (23.5, 0, 15.5).
    const first = placements[0]
    expect(first).toMatchObject({ type: 'tower', x: 23, y: 15 })
    expect(first.position).toEqual({ x: 23.5, y: 0, z: 15.5 })
    for (const p of placements) {
      expect(Number.isFinite(p.position.x)).toBe(true)
      expect(Number.isFinite(p.position.z)).toBe(true)
      expect(p.position.x).toBeCloseTo(p.x + 0.5, 10)
      expect(p.position.z).toBeCloseTo(p.y + 0.5, 10)
    }
  })

  it('covers every data landmark type except ark', () => {
    const types = new Set(landmarkPlacements().map(p => p.type))
    for (const t of ['tower', 'solar', 'dome', 'beacon', 'gate', 'lander', 'rig', 'tent']) {
      expect(types.has(t), `missing type ${t}`).toBe(true)
    }
  })
})

describe('createLandmarksLayer', () => {
  it('places one root per non-ARK data landmark at its exact position', () => {
    const layer = createLandmarksLayer({ materials, quality: 'high' })
    expect(layer.group.name).toBe(LANDMARKS_LAYER_NAME)
    const placements = landmarkPlacements()
    expect(layer.group.children).toHaveLength(placements.length)

    for (const p of placements) {
      const child = layer.group.getObjectByName(`landmark-instance:${p.type}:${p.x}:${p.y}`)
      expect(child, `missing instance ${p.type} ${p.x},${p.y}`).toBeTruthy()
      expect(child!.position.x).toBeCloseTo(p.position.x, 10)
      expect(child!.position.z).toBeCloseTo(p.position.z, 10)
      expect(child!.position.y).toBe(0)
    }
    // The ARK is not duplicated by the landmarks layer.
    expect(layer.group.getObjectByName('landmark-instance:ark:73:52') ?? null).toBeNull()
    expect(assertFinite(layer.group)).toBe(true)
  })

  it('updates and disposes without throwing', () => {
    const layer = createLandmarksLayer({ materials, quality: 'low' })
    expect(() => layer.update?.(0.05, 3, NO_SNAP)).not.toThrow()
    expect(() => layer.update?.(0.05, 3.1, NO_SNAP)).not.toThrow()
    expect(() => layer.dispose?.()).not.toThrow()
  })
})

describe('landmark registration', () => {
  it('registers every advertised landmark:<kind> id', () => {
    const kinds = registeredKinds()
    for (const id of LANDMARK_KIND_IDS) expect(kinds).toContain(id)
  })
})
