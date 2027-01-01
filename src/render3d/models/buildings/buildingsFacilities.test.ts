import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import { PALETTE } from '../../core/palette'
import { hasModel } from '../../core/ModelRegistry'
import type { BuildingDesc, BuiltModel, ModelContext } from '../../contracts'
import { observatoryFactory } from './observatory'
import { greenhouseFactory } from './greenhouse'
import { maglevFactory } from './maglev'
import { lodgeFactory } from './lodge'

/**
 * Lane L08 facility tests. These run in the plain node environment:
 * models must build with the tracked MaterialLibrary without touching a
 * canvas/DOM (no canvasTexture), so no jsdom is required.
 */

type FacilityKind = 'observatory' | 'greenhouse' | 'maglev' | 'lodge'

const FACILITY_KINDS: FacilityKind[] = ['observatory', 'greenhouse', 'maglev', 'lodge']
const TIERS = [1, 2, 3] as const

const REQUIRED_ANCHORS: Record<FacilityKind, string[]> = {
  observatory: ['door', 'glow', 'label', 'beacon', 'dish'],
  greenhouse: ['door', 'glow', 'label', 'crops'],
  maglev: ['door', 'glow', 'label', 'beacon', 'sign', 'guideway'],
  lodge: ['door', 'glow', 'label', 'chart'],
}

const FACTORIES = {
  observatory: observatoryFactory,
  greenhouse: greenhouseFactory,
  maglev: maglevFactory,
  lodge: lodgeFactory,
} as const

const TRIANGLE_BUDGET = 60_000
/** Sanity floor: a hero facility must be real geometry, not a placeholder box. */
const MIN_TRIANGLES = 400

function makeContext(seed = 20261231): ModelContext {
  return {
    quality: 'high',
    time: 0,
    seed,
    palette: PALETTE,
    materials: new MaterialLibrary(),
  }
}

function makeDesc(kind: FacilityKind, tier: 1 | 2 | 3, seed = 20261231): BuildingDesc {
  return { kind, tier, progress: 1, seed }
}

function build(kind: FacilityKind, tier: 1 | 2 | 3 = 1, seed = 20261231): BuiltModel {
  return FACTORIES[kind](makeDesc(kind, tier, seed), makeContext(seed))
}

/** Rendered triangles: per-mesh geometry, multiplied for instancing. */
function countTriangles(root: THREE.Object3D): number {
  let total = 0
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const geo = o.geometry
    if (!geo) return
    const base = geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3
    total += base * (o instanceof THREE.InstancedMesh ? o.count : 1)
  })
  return Math.round(total)
}

function countMeshes(root: THREE.Object3D): number {
  let n = 0
  root.traverse(o => {
    if (o instanceof THREE.Mesh) n++
  })
  return n
}

function assertFiniteTransforms(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  root.traverse(o => {
    expect(Number.isFinite(o.position.x)).toBe(true)
    expect(Number.isFinite(o.position.y)).toBe(true)
    expect(Number.isFinite(o.position.z)).toBe(true)
    expect(Number.isFinite(o.scale.x)).toBe(true)
    expect(Number.isFinite(o.scale.y)).toBe(true)
    expect(Number.isFinite(o.scale.z)).toBe(true)
    const q = o.quaternion
    expect([q.x, q.y, q.z, q.w].every(Number.isFinite)).toBe(true)
    for (const n of o.matrixWorld.elements) expect(Number.isFinite(n)).toBe(true)
  })
}

function assertFiniteGeometry(root: THREE.Object3D): void {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const pos = o.geometry.attributes.position as THREE.BufferAttribute | undefined
    if (pos) {
      const arr = pos.array as ArrayLike<number>
      for (let i = 0; i < arr.length; i++) expect(Number.isFinite(arr[i])).toBe(true)
    }
    if (o instanceof THREE.InstancedMesh) {
      const m = new THREE.Matrix4()
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m)
        for (const n of m.elements) expect(Number.isFinite(n)).toBe(true)
      }
    }
  })
}

function isDescendant(root: THREE.Object3D, node: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node
  while (cur) {
    if (cur === root) return true
    cur = cur.parent
  }
  return false
}

function emissiveValues(root: THREE.Object3D): Map<THREE.MeshStandardMaterial, number> {
  const values = new Map<THREE.MeshStandardMaterial, number>()
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const list = Array.isArray(o.material) ? o.material : [o.material]
    for (const m of list) {
      if (m instanceof THREE.MeshStandardMaterial) values.set(m, m.emissiveIntensity)
    }
  })
  return values
}

describe('L08 facility model registration', () => {
  it('registers all four factory kind ids', () => {
    expect(hasModel('building:observatory')).toBe(true)
    expect(hasModel('building:greenhouse')).toBe(true)
    expect(hasModel('building:maglev')).toBe(true)
    expect(hasModel('building:lodge')).toBe(true)
  })
})

describe.each(FACILITY_KINDS)('%s facility', kind => {
  it.each(TIERS)('builds tier %i without throwing', tier => {
    const model = build(kind, tier)
    expect(model.root).toBeInstanceOf(THREE.Group)
    expect(model.root.name).toContain(kind)
    expect(typeof model.update).toBe('function')
  })

  it.each(TIERS)('exposes every required anchor at tier %i', tier => {
    const { root, anchors } = build(kind, tier)
    for (const name of REQUIRED_ANCHORS[kind]) {
      const anchor = anchors[name]
      expect(anchor, `missing anchor "${name}" for ${kind} t${tier}`).toBeDefined()
      expect(anchor).toBeInstanceOf(THREE.Object3D)
      expect(isDescendant(root, anchor), `anchor "${name}" not under root`).toBe(true)
    }
  })

  it.each(TIERS)('has only finite transforms and geometry at tier %i', tier => {
    const { root } = build(kind, tier)
    expect(() => assertFiniteTransforms(root)).not.toThrow()
    expect(() => assertFiniteGeometry(root)).not.toThrow()
  })

  it.each(TIERS)('stays within the 60k triangle budget at tier %i', tier => {
    const { root } = build(kind, tier)
    const tris = countTriangles(root)
    // Evidence line in test output for the lane report.
    console.info(`[L08-tri] ${kind} t${tier}: ${tris} triangles, ${countMeshes(root)} meshes`)
    expect(tris).toBeGreaterThan(MIN_TRIANGLES)
    expect(tris).toBeLessThanOrEqual(TRIANGLE_BUDGET)
  })

  it('builds deterministically for the same seed', () => {
    const a = build(kind, 2, 4242)
    const b = build(kind, 2, 4242)
    expect(countTriangles(a.root)).toBe(countTriangles(b.root))
    expect(countMeshes(a.root)).toBe(countMeshes(b.root))
    for (const name of REQUIRED_ANCHORS[kind]) {
      const pa = a.anchors[name].position
      const pb = b.anchors[name].position
      expect([pb.x, pb.y, pb.z]).toEqual([pa.x, pa.y, pa.z])
    }
  })

  it('animates via update() without producing NaN', () => {
    const model = build(kind, 2, 777)
    const before = emissiveValues(model.root)
    expect(() => model.update?.(0.016, 1.3)).not.toThrow()
    expect(() => model.update?.(0.016, 4.7)).not.toThrow()
    for (const [mat] of before) {
      expect(Number.isFinite(mat.emissiveIntensity)).toBe(true)
    }
    const after = emissiveValues(model.root)
    let changed = false
    for (const [mat, v] of before) {
      if (Math.abs((after.get(mat) ?? v) - v) > 1e-6) changed = true
    }
    expect(changed, `${kind} update should animate at least one emissive material`).toBe(true)
  })
})

describe('L08 signature animations', () => {
  it('rotates the observatory scanner dish', () => {
    const { anchors, update } = build('observatory', 2)
    const dish = anchors.dish
    const a0 = dish.rotation.y
    update?.(0.016, 2.0)
    const a1 = dish.rotation.y
    update?.(0.016, 8.0)
    const a2 = dish.rotation.y
    expect(a1).not.toBe(a0)
    expect(a2).not.toBe(a1)
  })

  it('sways the maglev hanging sign', () => {
    const { anchors, update } = build('maglev', 2)
    const sign = anchors.sign
    const a0 = sign.rotation.x
    update?.(0.016, 1.3)
    const a1 = sign.rotation.x
    update?.(0.016, 4.7)
    const a2 = sign.rotation.x
    expect(a1).not.toBe(a0)
    expect(a2).not.toBe(a1)
  })

  it('pulses the greenhouse crop glow', () => {
    const { root, update } = build('greenhouse', 2)
    const before = emissiveValues(root)
    update?.(0.016, 0.5)
    update?.(0.016, 3.0)
    let pulsed = false
    for (const [mat, v] of before) {
      if (Math.abs(mat.emissiveIntensity - v) > 1e-6) pulsed = true
    }
    expect(pulsed).toBe(true)
  })
})

describe('L08 cross-tier detail growth', () => {
  it('never loses required anchors when tier rises', () => {
    for (const kind of FACILITY_KINDS) {
      for (const tier of TIERS) {
        const { anchors } = build(kind, tier)
        for (const name of REQUIRED_ANCHORS[kind]) {
          expect(anchors[name], `${kind} t${tier} missing ${name}`).toBeDefined()
        }
      }
    }
  })

  it('keeps triangle counts monotonic-ish across tiers (no tier explodes budget)', () => {
    for (const kind of FACILITY_KINDS) {
      const counts = TIERS.map(t => countTriangles(build(kind, t).root))
      // Higher tiers add detail; allow a small dip but never a budget breach.
      for (const c of counts) expect(c).toBeLessThanOrEqual(TRIANGLE_BUDGET)
      expect(counts[2]).toBeGreaterThanOrEqual(counts[0] * 0.9)
    }
  })
})
