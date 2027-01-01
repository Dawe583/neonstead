import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import { PALETTE } from '../../core/palette'
import { hasModel, registeredKinds } from '../../core/ModelRegistry'
import type { BuildingDesc, ModelContext, ModelFactory } from '../../contracts'
import { condenserFactory } from './condenser'
import { relayFactory } from './relay'
import { refineryFactory } from './refinery'

/**
 * L07 core building lane tests: Water Condenser, Signal Relay, Scrap Foundry.
 *
 * Runs fully in Node (no canvas/DOM/WebGL): factories only build geometry
 * and standard materials. Covers registration, the tier 1..3 matrix,
 * required anchors, finite transforms/geometry, the 60k triangle budget,
 * deterministic rebuilds and the update() animation contract.
 */

const TRIANGLE_BUDGET = 60_000
const TIERS = [1, 2, 3] as const

// One shared library mirrors the runtime (one MaterialLibrary per world).
const materials = new MaterialLibrary()

function makeCtx(seed = 4242): ModelContext {
  return { quality: 'high', time: 0, seed, palette: PALETTE, materials }
}

interface FacilityCase {
  kind: BuildingDesc['kind']
  registeredId: string
  factory: ModelFactory<BuildingDesc>
  expectBeacon: boolean
}

const FACILITIES: FacilityCase[] = [
  { kind: 'condenser', registeredId: 'building:condenser', factory: condenserFactory, expectBeacon: false },
  { kind: 'relay', registeredId: 'building:relay', factory: relayFactory, expectBeacon: true },
  { kind: 'refinery', registeredId: 'building:refinery', factory: refineryFactory, expectBeacon: false },
]

function build(c: FacilityCase, tier: 1 | 2 | 3, seed = 987_654) {
  const desc: BuildingDesc = { kind: c.kind, tier, progress: 1, seed }
  const model = c.factory(desc, makeCtx(seed))
  return { desc, model }
}

/** Rough rendered-triangle count: indexed geometry uses index.count. */
function countTriangles(root: THREE.Object3D): number {
  let tris = 0
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const g = o.geometry as THREE.BufferGeometry
    if (g.index) tris += g.index.count / 3
    else if (g.attributes.position) tris += g.attributes.position.count / 3
  })
  return Math.round(tris)
}

function expectFinite(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  root.traverse(o => {
    const p = o.position
    expect(Number.isFinite(p.x), `non-finite position.x on ${o.name || o.type}`).toBe(true)
    expect(Number.isFinite(p.y), `non-finite position.y on ${o.name || o.type}`).toBe(true)
    expect(Number.isFinite(p.z), `non-finite position.z on ${o.name || o.type}`).toBe(true)
    const m = o.matrixWorld.elements
    for (let i = 0; i < 16; i++) {
      expect(Number.isFinite(m[i]), `non-finite matrix element on ${o.name || o.type}`).toBe(true)
    }
    if (o instanceof THREE.Mesh) {
      const pos = o.geometry.attributes.position as THREE.BufferAttribute | undefined
      if (pos) {
        const arr = pos.array as ArrayLike<number>
        for (let i = 0; i < arr.length; i++) {
          expect(Number.isFinite(arr[i]), `non-finite vertex on ${o.name || o.type}`).toBe(true)
        }
      }
    }
  })
}

function isInTree(root: THREE.Object3D, target: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = target
  while (cur) {
    if (cur === root) return true
    cur = cur.parent
  }
  return false
}

/** Structural + transform signature that ignores object UUIDs. */
function signature(root: THREE.Object3D): string {
  root.updateMatrixWorld(true)
  const rows: string[] = []
  root.traverse(o => {
    const p = o.position
    const r = o.rotation
    const s = o.scale
    let geo = ''
    if (o instanceof THREE.Mesh) {
      const g = o.geometry
      const pos = g.attributes.position
      geo = `|${g.type}|v${pos ? pos.count : 0}|i${g.index ? g.index.count : 0}`
    }
    rows.push(
      `${o.type}:${o.name}@${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)}` +
        `#r${r.x.toFixed(3)},${r.y.toFixed(3)},${r.z.toFixed(3)}` +
        `#s${s.x.toFixed(3)},${s.y.toFixed(3)},${s.z.toFixed(3)}${geo}`,
    )
  })
  return rows.join('\n')
}

function rotationKey(o: THREE.Object3D): string {
  return [o.rotation.x, o.rotation.y, o.rotation.z].map(n => n.toFixed(6)).join(',')
}

describe('L07 core buildings — registry', () => {
  it('registers condenser / relay / refinery kind ids', () => {
    expect(hasModel('building:condenser')).toBe(true)
    expect(hasModel('building:relay')).toBe(true)
    expect(hasModel('building:refinery')).toBe(true)
    expect(registeredKinds()).toEqual(
      expect.arrayContaining([
        'building:condenser',
        'building:relay',
        'building:refinery',
      ]),
    )
  })
})

for (const facility of FACILITIES) {
  describe(`${facility.registeredId} factory`, () => {
    for (const tier of TIERS) {
      it(`builds a populated root for tier ${tier}`, () => {
        const { model } = build(facility, tier)
        expect(model.root).toBeInstanceOf(THREE.Group)
        expect(model.root.name).toContain(`t${tier}`)
        expect(model.root.children.length).toBeGreaterThan(5)
      })

      it(`exposes door + glow anchors inside the tree for tier ${tier}`, () => {
        const { model } = build(facility, tier)
        expect(model.anchors.door).toBeInstanceOf(THREE.Object3D)
        expect(model.anchors.glow).toBeInstanceOf(THREE.Object3D)
        expect(isInTree(model.root, model.anchors.door)).toBe(true)
        expect(isInTree(model.root, model.anchors.glow)).toBe(true)
        // The glow anchor actually carries emissive geometry.
        expect(model.anchors.glow.children.length).toBeGreaterThan(0)
        if (facility.expectBeacon) {
          expect(model.anchors.beacon).toBeInstanceOf(THREE.Object3D)
          expect(isInTree(model.root, model.anchors.beacon)).toBe(true)
        }
      })

      it(`has only finite transforms and vertices for tier ${tier}`, () => {
        const { model } = build(facility, tier)
        expectFinite(model.root)
      })

      it(`stays under the ${TRIANGLE_BUDGET} triangle budget at tier ${tier}`, () => {
        const { model } = build(facility, tier)
        const tris = countTriangles(model.root)
        expect(tris).toBeGreaterThan(300)
        expect(tris).toBeLessThan(TRIANGLE_BUDGET)
      })

      it(`update() animates without throwing or producing NaN at tier ${tier}`, () => {
        const { model } = build(facility, tier)
        expect(typeof model.update).toBe('function')
        model.update?.(0.016, 0.5)
        model.update?.(0.016, 1.25)
        model.update?.(0.05, 9.7)
        model.update?.(0, 10)
        expectFinite(model.root)
      })
    }

    it('adds geometry detail as tier rises (triangle count non-decreasing)', () => {
      const counts = TIERS.map(tier => countTriangles(build(facility, tier).model.root))
      expect(counts[1]).toBeGreaterThanOrEqual(counts[0])
      expect(counts[2]).toBeGreaterThanOrEqual(counts[1])
      // Tier III should be meaningfully richer than tier I.
      expect(counts[2]).toBeGreaterThan(counts[0])
    })

    it('rebuilds deterministically from the same descriptor + seed', () => {
      for (const tier of TIERS) {
        const a = build(facility, tier, 13_579)
        const b = build(facility, tier, 13_579)
        expect(signature(b.model.root)).toBe(signature(a.model.root))
        expect(countTriangles(b.model.root)).toBe(countTriangles(a.model.root))
      }
    })

    it('animates the rotor anchor when update advances time', () => {
      const { model } = build(facility, 2)
      const rotor = model.anchors.rotor
      expect(rotor).toBeInstanceOf(THREE.Object3D)
      const before = rotationKey(rotor)
      model.update?.(0.5, 10)
      const after = rotationKey(rotor)
      expect(after).not.toBe(before)
    })
  })
}
