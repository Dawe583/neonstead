import { afterEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { facilityOrder } from '../../../data/colony'
import type { Structure } from '../../../data/colony'
import { PALETTE } from '../../core/palette'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import type { ModelContext } from '../../contracts'
import {
  OVERLAY_FOOTPRINT,
  constructionStage,
  createConstructionOverlay,
  createShutterOverlay,
} from './construction'

/**
 * Headless coverage for the L09 overlays. No DOM/canvas is touched: the
 * factories only use MaterialLibrary.colored/standard (no canvas textures).
 */

const libraries: MaterialLibrary[] = []

afterEach(() => {
  for (const lib of libraries) lib.dispose()
  libraries.length = 0
})

function makeCtx(seed = 20261231): ModelContext {
  const materials = new MaterialLibrary()
  libraries.push(materials)
  return { quality: 'high', time: 0, seed, palette: PALETTE, materials }
}

function countDescendants(root: THREE.Object3D): number {
  let n = 0
  root.traverse(o => {
    if (o !== root) n++
  })
  return n
}

function countNamed(root: THREE.Object3D, name: string): number {
  let n = 0
  root.traverse(o => {
    if (o.name === name) n++
  })
  return n
}

function findNamed(root: THREE.Object3D, name: string): THREE.Object3D | undefined {
  let found: THREE.Object3D | undefined
  root.traverse(o => {
    if (!found && o.name === name) found = o
  })
  return found
}

function triangleCount(root: THREE.Object3D): number {
  let tris = 0
  root.traverse(o => {
    if (o instanceof THREE.Mesh) {
      const g = o.geometry
      tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3
    }
  })
  return Math.round(tris)
}

/** Every transform and every baked vertex must be finite (no NaN sag/braces). */
function assertFinite(root: THREE.Object3D): void {
  root.traverse(o => {
    expect(Number.isFinite(o.position.x)).toBe(true)
    expect(Number.isFinite(o.position.y)).toBe(true)
    expect(Number.isFinite(o.position.z)).toBe(true)
    expect(Number.isFinite(o.rotation.x)).toBe(true)
    expect(Number.isFinite(o.rotation.y)).toBe(true)
    expect(Number.isFinite(o.rotation.z)).toBe(true)
    if (o instanceof THREE.Mesh) {
      const attr = o.geometry.getAttribute('position')
      for (let i = 0; i < attr.count; i++) {
        expect(Number.isFinite(attr.getX(i))).toBe(true)
        expect(Number.isFinite(attr.getY(i))).toBe(true)
        expect(Number.isFinite(attr.getZ(i))).toBe(true)
      }
    }
  })
}

function assertAllShadowed(root: THREE.Object3D): void {
  root.traverse(o => {
    if (o instanceof THREE.Mesh) {
      expect(o.castShadow).toBe(true)
      expect(o.receiveShadow).toBe(true)
    }
  })
}

/** Order-dependent numeric signature used for determinism checks. */
function signature(root: THREE.Object3D): number[] {
  const out: number[] = []
  root.traverse(o => {
    out.push(o.position.x, o.position.y, o.position.z)
    out.push(o.rotation.x, o.rotation.y, o.rotation.z)
    if (o instanceof THREE.Mesh) {
      const attr = o.geometry.getAttribute('position')
      for (let i = 0; i < attr.count; i++) {
        out.push(attr.getX(i), attr.getY(i), attr.getZ(i))
      }
    }
  })
  return out
}

describe('constructionStage mapping', () => {
  it('maps progress bands to the four stages', () => {
    expect(constructionStage(0)).toBe('foundation')
    expect(constructionStage(0.2)).toBe('foundation')
    expect(constructionStage(0.32)).toBe('foundation')
    expect(constructionStage(0.33)).toBe('frame')
    expect(constructionStage(0.5)).toBe('frame')
    expect(constructionStage(0.65)).toBe('frame')
    expect(constructionStage(0.66)).toBe('roof')
    expect(constructionStage(0.8)).toBe('roof')
    expect(constructionStage(0.99)).toBe('roof')
    expect(constructionStage(1)).toBe('complete')
  })

  it('clamps out-of-range and non-finite progress', () => {
    expect(constructionStage(-5)).toBe('foundation')
    expect(constructionStage(5)).toBe('complete')
    expect(constructionStage(Number.NaN)).toBe('foundation')
  })
})

describe('createConstructionOverlay stages', () => {
  it('builds groups at 0 / 0.2 / 0.5 / 0.8 and an empty group at 1', () => {
    const at0 = createConstructionOverlay('habitat', 0, makeCtx())
    const at02 = createConstructionOverlay('habitat', 0.2, makeCtx())
    const at05 = createConstructionOverlay('habitat', 0.5, makeCtx())
    const at08 = createConstructionOverlay('habitat', 0.8, makeCtx())
    const at1 = createConstructionOverlay('habitat', 1, makeCtx())

    for (const m of [at0, at02, at05, at08, at1]) {
      expect(m.root).toBeInstanceOf(THREE.Group)
      expect(m.anchors).toBeTypeOf('object')
    }

    // Complete: truly empty overlay (orchestrator can keep it mounted).
    expect(at1.root.children.length).toBe(0)
    expect(countDescendants(at1.root)).toBe(0)
    expect(at1.anchors.label).toBeUndefined()

    const n0 = countDescendants(at0.root)
    const n02 = countDescendants(at02.root)
    const n05 = countDescendants(at05.root)
    const n08 = countDescendants(at08.root)

    // Same band -> identical content; later stages only add structure.
    expect(n02).toBe(n0)
    expect(n0).toBeGreaterThan(10)
    expect(n05).toBeGreaterThan(n02)
    expect(n08).toBeGreaterThanOrEqual(n05)

    // Stage-specific signature pieces.
    expect(findNamed(at02.root, 'construction-ladder')).toBeUndefined()
    expect(findNamed(at05.root, 'construction-ladder')).toBeTruthy()
    expect(findNamed(at05.root, 'construction-hanging-load')).toBeUndefined()
    expect(findNamed(at08.root, 'construction-hanging-load')).toBeTruthy()
    expect(at05.anchors.label).toBeTruthy()
    expect(at08.anchors.label).toBeTruthy()
  })

  it('produces finite, fully shadowed geometry under the triangle budget', () => {
    for (const progress of [0, 0.2, 0.5, 0.8]) {
      const model = createConstructionOverlay('relay', progress, makeCtx(77))
      assertFinite(model.root)
      assertAllShadowed(model.root)
      expect(triangleCount(model.root)).toBeLessThan(20_000)
    }
  })

  it('clamps raw progress values without throwing', () => {
    const negative = createConstructionOverlay('habitat', -1, makeCtx())
    const overflow = createConstructionOverlay('habitat', 2, makeCtx())
    const nan = createConstructionOverlay('habitat', Number.NaN, makeCtx())
    expect(negative.root.children.length).toBeGreaterThan(0)
    expect(overflow.root.children.length).toBe(0)
    expect(nan.root.children.length).toBeGreaterThan(0)
    assertFinite(nan.root)
  })

  it('covers every Structure kind with finite geometry', () => {
    for (const [i, kind] of facilityOrder.entries()) {
      const model = createConstructionOverlay(kind as Structure, 0.8, makeCtx(1000 + i))
      expect(model.root.name).toBe(`construction-${kind}`)
      assertFinite(model.root)
      expect(triangleCount(model.root)).toBeLessThan(20_000)
    }
  })

  it('is deterministic for the same seed and kind', () => {
    const a = createConstructionOverlay('maglev', 0.8, makeCtx(999))
    const b = createConstructionOverlay('maglev', 0.8, makeCtx(999))
    expect(signature(b.root)).toEqual(signature(a.root))
  })

  it('updates swaying parts without allocating or producing NaN', () => {
    const model = createConstructionOverlay('relay', 0.8, makeCtx(7))
    expect(model.update).toBeTypeOf('function')
    for (let i = 0; i < 24; i++) model.update?.(0.016, i * 0.11)
    assertFinite(model.root)
    expect(countDescendants(model.root)).toBeGreaterThan(0)
    expect(() => model.dispose?.()).not.toThrow()
  })
})

describe('createShutterOverlay', () => {
  it('builds multiple panels, two tarps and door/label anchors', () => {
    const model = createShutterOverlay('habitat', makeCtx())
    expect(model.root).toBeInstanceOf(THREE.Group)
    expect(model.root.name).toBe('shutters-habitat')

    // 3 louver window panels + 2 boarded door panels.
    expect(countNamed(model.root, 'shutter-panel')).toBe(5)
    expect(countNamed(model.root, 'shutter-tarp-wall')).toBe(1)
    expect(countNamed(model.root, 'shutter-tarp-awning')).toBe(1)
    expect(model.anchors.door).toBeTruthy()
    expect(model.anchors.label).toBeTruthy()

    assertFinite(model.root)
    assertAllShadowed(model.root)
    expect(triangleCount(model.root)).toBeLessThan(20_000)
  })

  it('covers every Structure kind with finite geometry', () => {
    for (const [i, kind] of facilityOrder.entries()) {
      const model = createShutterOverlay(kind as Structure, makeCtx(2000 + i))
      expect(model.root.name).toBe(`shutters-${kind}`)
      expect(countNamed(model.root, 'shutter-panel')).toBeGreaterThanOrEqual(4)
      assertFinite(model.root)
      expect(triangleCount(model.root)).toBeLessThan(20_000)
    }
  })

  it('is deterministic for the same seed and kind', () => {
    const a = createShutterOverlay('lodge', makeCtx(55))
    const b = createShutterOverlay('lodge', makeCtx(55))
    expect(signature(b.root)).toEqual(signature(a.root))
  })

  it('animates the tarps cheaply and disposes without throwing', () => {
    const model = createShutterOverlay('condenser', makeCtx(9))
    expect(model.update).toBeTypeOf('function')
    for (let i = 0; i < 30; i++) model.update?.(0.016, i * 0.09)
    assertFinite(model.root)
    expect(() => model.dispose?.()).not.toThrow()
  })
})

describe('OVERLAY_FOOTPRINT alignment contract', () => {
  it('matches the shared World3D pad and keeps facades inside it', () => {
    // World3D buildPads uses BoxGeometry(5.8, 0.22, 4.9).
    expect(OVERLAY_FOOTPRINT.padW).toBe(5.8)
    expect(OVERLAY_FOOTPRINT.padD).toBe(4.9)
    expect(OVERLAY_FOOTPRINT.foundationW).toBeLessThanOrEqual(OVERLAY_FOOTPRINT.padW)
    expect(OVERLAY_FOOTPRINT.foundationD).toBeLessThanOrEqual(OVERLAY_FOOTPRINT.padD)
    expect(OVERLAY_FOOTPRINT.standardX).toBeLessThan(OVERLAY_FOOTPRINT.padW / 2)
    expect(OVERLAY_FOOTPRINT.standardZ).toBeLessThan(OVERLAY_FOOTPRINT.padD / 2)
    // Shutter planes sit just outside the nominal 5x4 walls but inside the pad.
    expect(OVERLAY_FOOTPRINT.shutterFaceZ).toBeGreaterThan(2)
    expect(OVERLAY_FOOTPRINT.shutterFaceX).toBeGreaterThan(2.5)
  })
})
