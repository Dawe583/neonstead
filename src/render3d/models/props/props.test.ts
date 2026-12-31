/**
 * L05 props lane tests.
 *
 * WebGL-free by design: factories only create geometry/materials through
 * MaterialLibrary.colored/standard (never canvasTexture), so THREE runs in
 * the plain Node environment.
 */
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import { PALETTE } from '../../core/palette'
import { createModel, registeredKinds } from '../../core/ModelRegistry'
import type { ModelContext, PropDesc, WorldSnapshot } from '../../contracts'
import { DECORATIONS, decorationOrder } from '../../../data/colony'
import { createPropsLayer, tileCenter } from './index'
import { CROP_STAGES, cropFactory, farmFieldFactory, normalizeStage } from './crops'
import { campfireFactory } from './camp'
import { crateFactory } from './containers'
import { countTriangles } from './propKit'

function makeCtx(seed = 1): ModelContext {
  return { quality: 'high', time: 0, seed, palette: PALETTE, materials: new MaterialLibrary() }
}

/** Recursively assert finite transforms and geometry positions. */
function assertClean(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  root.traverse(o => {
    expect(Number.isFinite(o.position.x), 'position.x').toBe(true)
    expect(Number.isFinite(o.position.y), 'position.y').toBe(true)
    expect(Number.isFinite(o.position.z), 'position.z').toBe(true)
    expect(Number.isFinite(o.quaternion.x), 'quaternion.x').toBe(true)
    expect(Number.isFinite(o.quaternion.y), 'quaternion.y').toBe(true)
    expect(Number.isFinite(o.quaternion.z), 'quaternion.z').toBe(true)
    expect(Number.isFinite(o.quaternion.w), 'quaternion.w').toBe(true)
    expect(Number.isFinite(o.scale.x), 'scale.x').toBe(true)
    expect(Number.isFinite(o.scale.y), 'scale.y').toBe(true)
    expect(Number.isFinite(o.scale.z), 'scale.z').toBe(true)
    const mesh = o as THREE.Mesh
    if (mesh.isMesh && mesh.geometry) {
      const attr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
      if (attr) {
        const arr = attr.array as ArrayLike<number>
        for (let i = 0; i < arr.length; i++) {
          expect(Number.isFinite(arr[i]), `vertex ${i} in ${mesh.name || mesh.type}`).toBe(true)
        }
      }
    }
  })
}

const REQUIRED_KINDS = [
  'prop:crate',
  'prop:barrel',
  'prop:tank',
  'prop:streetlamp',
  'prop:neon-sign',
  'prop:tent',
  'prop:campfire',
  'prop:cooking-rig',
  'prop:supply-cache',
  'prop:crop',
  'prop:crop-ember',
  'prop:planter',
  'prop:farm-field',
  'prop:camp-set',
  'prop:decoration',
  ...decorationOrder.map(id => `prop:deco:${id}`),
]

describe('L05 prop registry', () => {
  it('registers every required prop kind', () => {
    const kinds = registeredKinds()
    for (const id of REQUIRED_KINDS) {
      expect(kinds, `missing ${id}`).toContain(id)
    }
  })

  it('builds every registered prop as a non-empty clean Group within the 8k tri budget', () => {
    const ctx = makeCtx(7)
    const kinds = registeredKinds().filter(k => k.startsWith('prop:'))
    expect(kinds.length).toBeGreaterThanOrEqual(REQUIRED_KINDS.length)
    for (const kind of kinds) {
      const desc = { kind, seed: 4242 } satisfies PropDesc
      const built = createModel(kind, desc, ctx)
      expect(built, `${kind} returned null`).not.toBeNull()
      expect(built!.root, `${kind} root`).toBeInstanceOf(THREE.Group)
      expect(built!.root.children.length, `${kind} children`).toBeGreaterThan(0)
      assertClean(built!.root)
      const tris = countTriangles(built!.root)
      expect(tris, `${kind} has no triangles`).toBeGreaterThan(0)
      expect(tris, `${kind} exceeds 8k tri budget (${tris})`).toBeLessThanOrEqual(8000)
    }
  })

  it('builds every explicit variant cleanly', () => {
    const cases: Array<[string, string]> = [
      ['prop:crate', 'wood'],
      ['prop:crate', 'metal'],
      ['prop:tank', 'water'],
      ['prop:tank', 'fuel'],
      ['prop:tent', 'red'],
      ['prop:tent', 'blue'],
      ['prop:streetlamp', 'warm'],
      ['prop:streetlamp', 'mint'],
    ]
    for (const [kind, variant] of cases) {
      const built = createModel(kind, { kind, variant, seed: 5 }, makeCtx())
      expect(built, `${kind}:${variant}`).not.toBeNull()
      expect(built!.root.children.length).toBeGreaterThan(0)
      assertClean(built!.root)
    }
  })
})

describe('L05 crops', () => {
  it('maps stage indices and names to the five Plot stages', () => {
    expect(normalizeStage(0)).toBe('bare')
    expect(normalizeStage(1)).toBe('tilled')
    expect(normalizeStage(2)).toBe('planted')
    expect(normalizeStage(3)).toBe('watered')
    expect(normalizeStage(4)).toBe('ripe')
    expect(normalizeStage('watered')).toBe('watered')
    expect(normalizeStage(99)).toBe('ripe')
    expect(normalizeStage(undefined)).toBe('ripe')
  })

  it('builds all five stages for Lumenleaf and Emberroot', () => {
    for (const variant of ['lumenleaf', 'emberroot'] as const) {
      CROP_STAGES.forEach((stage, i) => {
        const byIndex = cropFactory({ kind: 'prop:crop', variant, stage: i, seed: 99 }, makeCtx())
        const byName = cropFactory({ kind: 'prop:crop', variant, stage, seed: 99 }, makeCtx())
        expect(byIndex.root.children.length, `${variant} stage ${i}`).toBeGreaterThan(0)
        expect(byName.root.children.length, `${variant} stage ${stage}`).toBeGreaterThan(0)
        assertClean(byIndex.root)
        assertClean(byName.root)
        expect(countTriangles(byIndex.root)).toBeLessThanOrEqual(8000)
      })
    }
  })

  it('farm field rebuilds exactly one clean stage group per setStage call', () => {
    const field = farmFieldFactory({ kind: 'prop:farm-field', seed: 3, stage: 'bare' }, makeCtx(3))
    expect(field.stageRoot).toBeInstanceOf(THREE.Group)
    expect(field.stageRoot.children).toHaveLength(1)
    for (const stage of CROP_STAGES) {
      field.setStage(stage)
      expect(field.stageRoot.children, stage).toHaveLength(1)
      expect(field.stageRoot.children[0].name).toBe(`stage:${stage}`)
      assertClean(field.root)
      expect(countTriangles(field.root), `field ${stage}`).toBeLessThanOrEqual(8000)
    }
    // Repeating the current stage is a no-op (no rebuild / no extra child).
    field.setStage('ripe')
    field.setStage('ripe')
    expect(field.stageRoot.children).toHaveLength(1)
  })
})

describe('L05 campfire animation', () => {
  it('exposes flame + light anchors and animates without NaN', () => {
    const fire = campfireFactory({ kind: 'prop:campfire', seed: 11 }, makeCtx(11))
    const flame = fire.anchors.flame as THREE.Group
    const light = fire.anchors.light as THREE.PointLight
    expect(flame).toBeInstanceOf(THREE.Group)
    expect(light.isPointLight).toBe(true)
    expect(light.castShadow).toBe(false)
    for (const t of [0, 0.5, 1, 2.3, 10, 100]) {
      fire.update?.(0.016, t)
      assertClean(fire.root)
      expect(light.intensity).toBeGreaterThan(0)
      expect(light.intensity).toBeLessThan(60)
      expect(flame.scale.y).toBeGreaterThan(0.4)
      expect(flame.scale.y).toBeLessThan(1.6)
    }
  })
})

describe('L05 props layer', () => {
  it('converts tile coords through world() then pxToU (tile centre = tile + 0.5)', () => {
    expect(tileCenter({ x: 45, y: 31 })).toEqual({ x: 45.5, z: 31.5 })
    expect(tileCenter({ x: 49, y: 33 })).toEqual({ x: 49.5, z: 33.5 })
    expect(tileCenter({ x: 52, y: 35 })).toEqual({ x: 52.5, z: 35.5 })
  })

  it('places camp, farm, supply and every decoration root', () => {
    const layer = createPropsLayer({ materials: new MaterialLibrary(), quality: 'high' })
    expect(layer.group.name).toBe('props-layer')
    assertClean(layer.group)

    expect(Object.keys(DECORATIONS)).toHaveLength(8)
    expect(decorationOrder).toHaveLength(Object.keys(DECORATIONS).length)

    for (const id of decorationOrder) {
      const obj = layer.group.getObjectByName(`deco:${id}`)
      expect(obj, `missing deco root ${id}`).toBeTruthy()
      expect(obj!.userData.decorationId).toBe(id)
    }
    const decoRoots = layer.group.children.filter(c => c.name.startsWith('deco:'))
    expect(decoRoots).toHaveLength(decorationOrder.length)
    // The layer places at least one root per decoration.
    expect(layer.group.children.length).toBeGreaterThanOrEqual(decorationOrder.length)

    expect(layer.group.getObjectByName('prop:camp-set')).toBeTruthy()
    expect(layer.group.getObjectByName('prop:farm-field')).toBeTruthy()
    expect(layer.group.getObjectByName('prop:supply-cache')).toBeTruthy()
  })

  it('places each decoration at its exact data tile centre', () => {
    const layer = createPropsLayer({ materials: new MaterialLibrary(), quality: 'high' })
    for (const id of decorationOrder) {
      const expected = tileCenter(DECORATIONS[id])
      const obj = layer.group.getObjectByName(`deco:${id}`)!
      expect(obj.position.x, `${id} x`).toBeCloseTo(expected.x, 6)
      expect(obj.position.z, `${id} z`).toBeCloseTo(expected.z, 6)
      expect(obj.position.y, `${id} y`).toBe(0)
    }
  })

  it('is deterministic: same data yields identical root layout across builds', () => {
    const signature = (): string[] => {
      const layer = createPropsLayer({ materials: new MaterialLibrary(), quality: 'high' })
      return layer.group.children
        .map(
          c =>
            `${c.name}|${c.position.x.toFixed(5)},${c.position.y.toFixed(5)},${c.position.z.toFixed(5)}|${c.rotation.y.toFixed(5)}`,
        )
        .sort()
    }
    expect(signature()).toEqual(signature())
  })

  it('keeps individual factory output stable for a fixed seed', () => {
    const a = crateFactory({ kind: 'prop:crate', seed: 1234 }, makeCtx(1))
    const b = crateFactory({ kind: 'prop:crate', seed: 1234 }, makeCtx(2))
    expect(a.root.name).toBe(b.root.name)
    expect(a.root.children.length).toBe(b.root.children.length)
  })

  it('forwards updates and syncs the farm stage from the snapshot plot', () => {
    const layer = createPropsLayer({ materials: new MaterialLibrary(), quality: 'high' })
    const farm = layer.group.getObjectByName('prop:farm-field')!
    const stageRoot = farm.getObjectByName('stage-root')!

    const watered = { plots: [{ x: 792, y: 536, plot: 'watered' }] } as unknown as WorldSnapshot
    expect(() => layer.update?.(0.016, 1.2, watered)).not.toThrow()
    expect(stageRoot.children[0]?.name).toBe('stage:watered')

    const ripe = { plots: [{ x: 792, y: 536, plot: 'ripe' }] } as unknown as WorldSnapshot
    layer.update?.(0.016, 1.3, ripe)
    expect(stageRoot.children[0]?.name).toBe('stage:ripe')

    // Snapshots without plots must not throw (defensive).
    expect(() => layer.update?.(0.016, 1.4, {} as WorldSnapshot)).not.toThrow()
    // Repeated same-stage frames do not rebuild.
    const childBefore = stageRoot.children[0]
    layer.update?.(0.016, 1.5, ripe)
    expect(stageRoot.children[0]).toBe(childBefore)
  })

  it('disposes layer geometries without throwing', () => {
    const layer = createPropsLayer({ materials: new MaterialLibrary(), quality: 'high' })
    expect(() => layer.dispose?.()).not.toThrow()
  })
})
