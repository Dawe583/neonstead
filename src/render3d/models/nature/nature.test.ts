/**
 * L06 nature lane tests — pure planner rules, factory build/budget coverage
 * and the layer assembly. Runs in the plain-node vitest environment: no
 * document/canvas/WebGL is touched (materials are colours/parameters only).
 */
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import { PALETTE } from '../../core/palette'
import { createModel } from '../../core/ModelRegistry'
import { roads, zoneAt } from '../../../data/world'
import type { ModelContext, PropDesc } from '../../contracts'
import {
  CORE_RECT,
  DEFAULT_SCATTER_SEED,
  HERO_ROAD_MARGIN,
  INSTANCED_KINDS,
  SCATTER_ROAD_MARGIN,
  ZONE_ORDER,
  ZONE_SPECS,
  distanceToRoads,
  planScatter,
  pointSegmentDistance,
  type HeroNatureKind,
  type ScatterItem,
} from './scatter'
import { NATURE_HERO_FACTORIES } from './heroes'
import { createNatureLayer } from './index'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function testContext(seed = 777): ModelContext {
  return {
    quality: 'high',
    time: 1.25,
    seed,
    palette: PALETTE,
    materials: new MaterialLibrary(),
  }
}

/** Independent point-to-segment implementation for the road-clearance test. */
function segDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1
  const dy = y2 - y1
  const l2 = dx * dx + dy * dy
  let t = l2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / l2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

function minRoadDistance(item: ScatterItem): number {
  let min = Infinity
  for (const [x1, y1, x2, y2] of roads) {
    min = Math.min(min, segDistance(item.x, item.z, x1, y1, x2, y2))
  }
  return min
}

function countTriangles(root: THREE.Object3D): number {
  let tris = 0
  root.traverse(o => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const g = mesh.geometry
    const base = g.index ? g.index.count / 3 : g.getAttribute('position').count / 3
    const inst = o as THREE.InstancedMesh
    tris += base * (inst.isInstancedMesh ? inst.count : 1)
  })
  return tris
}

function expectFiniteGeometry(root: THREE.Object3D): void {
  root.traverse(o => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const attr = mesh.geometry.getAttribute('position')
    for (let i = 0; i < attr.count; i++) {
      expect(Number.isFinite(attr.getX(i))).toBe(true)
      expect(Number.isFinite(attr.getY(i))).toBe(true)
      expect(Number.isFinite(attr.getZ(i))).toBe(true)
    }
  })
}

const HERO_KIND_IDS = Object.keys(NATURE_HERO_FACTORIES) as HeroNatureKind[]
const EXPECTED_ANCHORS: Partial<Record<HeroNatureKind, string[]>> = {
  agave: ['glow'],
  'canopy-tree': ['glow'],
  mushroom: ['glow'],
  'dead-tree': ['crown'],
}

// ---------------------------------------------------------------------------
// Pure geometry helper
// ---------------------------------------------------------------------------

describe('pointSegmentDistance', () => {
  it('measures perpendicular distance to a segment', () => {
    expect(pointSegmentDistance(0, 1, 0, 0, 10, 0)).toBeCloseTo(1, 10)
    expect(pointSegmentDistance(5, 0, 0, 0, 10, 0)).toBeCloseTo(0, 10)
  })
  it('clamps to endpoints outside the segment range', () => {
    expect(pointSegmentDistance(11, 0, 0, 0, 10, 0)).toBeCloseTo(1, 10)
    expect(pointSegmentDistance(-3, 4, 0, 0, 10, 0)).toBeCloseTo(5, 10)
  })
  it('handles zero-length segments', () => {
    expect(pointSegmentDistance(3, 4, 0, 0, 0, 0)).toBeCloseTo(5, 10)
  })
})

// ---------------------------------------------------------------------------
// Planner determinism + bounds
// ---------------------------------------------------------------------------

describe('planScatter determinism', () => {
  it('returns identical items for the same seed', () => {
    const a = planScatter(DEFAULT_SCATTER_SEED)
    const b = planScatter(DEFAULT_SCATTER_SEED)
    expect(a.seed).toBe(b.seed)
    expect(a.items).toHaveLength(b.items.length)
    expect(JSON.stringify(a.items)).toBe(JSON.stringify(b.items))
    expect(a.counts).toEqual(b.counts)
  })

  it('produces different positions for a different seed', () => {
    const a = planScatter(111)
    const c = planScatter(222)
    expect(a.items).toHaveLength(c.items.length)
    let moved = 0
    for (let i = 0; i < a.items.length; i++) {
      if (Math.abs(a.items[i].x - c.items[i].x) > 1e-6) moved++
    }
    expect(moved).toBeGreaterThan(a.items.length * 0.5)
  })

  it('uses stable unique ids', () => {
    const plan = planScatter()
    const ids = new Set<number>()
    for (const item of plan.items) {
      expect(ids.has(item.id)).toBe(false)
      ids.add(item.id)
    }
    expect(ids.size).toBe(plan.items.length)
  })
})

describe('planScatter counts and zones', () => {
  for (const seed of [DEFAULT_SCATTER_SEED, 4242]) {
    it(`keeps every zone/kind count inside its bounds (seed ${seed})`, () => {
      const plan = planScatter(seed)
      for (const zone of ZONE_ORDER) {
        const specs = ZONE_SPECS[zone]
        expect(specs.length).toBeGreaterThan(0)
        for (const spec of specs) {
          const n = plan.items.filter(i => i.zone === zone && i.kind === spec.kind).length
          expect(n, `${zone}:${spec.kind} count`).toBeGreaterThanOrEqual(spec.min)
          expect(n, `${zone}:${spec.kind} cap`).toBeLessThanOrEqual(spec.target)
        }
      }
      expect(plan.items.length).toBeGreaterThan(4000)
      expect(plan.counts.total).toBe(plan.items.length)
    })
  }

  it('tags every item with the zoneAt() zone of its source tile', () => {
    const plan = planScatter()
    for (const item of plan.items) {
      expect(item.zone).toBe(zoneAt(item.tx, item.ty))
    }
  })

  it('emits both hero and instanced kinds', () => {
    const plan = planScatter()
    const heroes = plan.items.filter(i => i.hero)
    const instanced = plan.items.filter(i => !i.hero)
    expect(heroes.length).toBeGreaterThan(200)
    expect(instanced.length).toBeGreaterThan(4000)
    for (const item of heroes) expect(INSTANCED_KINDS).not.toContain(item.kind)
    for (const item of instanced) expect(INSTANCED_KINDS).toContain(item.kind)
  })
})

// ---------------------------------------------------------------------------
// Placement safety: roads, core, finiteness
// ---------------------------------------------------------------------------

describe('planScatter placement safety', () => {
  const plan = planScatter()

  it('keeps every item clear of every road segment with the kind margin', () => {
    for (const item of plan.items) {
      const d = minRoadDistance(item)
      const margin = item.hero ? HERO_ROAD_MARGIN : SCATTER_ROAD_MARGIN
      expect(d, `${item.kind} at ${item.x.toFixed(2)},${item.z.toFixed(2)}`).toBeGreaterThanOrEqual(
        margin - 1e-9,
      )
      // The exported helper agrees with the independent test implementation.
      expect(distanceToRoads(item.x, item.z)).toBeCloseTo(d, 6)
    }
  })

  it('places no item inside the colony core tile rectangle', () => {
    for (const item of plan.items) {
      // Source tile must be outside the inclusive tile-index rectangle.
      const coreTile =
        item.tx >= CORE_RECT.x0 &&
        item.tx <= CORE_RECT.x1 &&
        item.ty >= CORE_RECT.y0 &&
        item.ty <= CORE_RECT.y1
      expect(coreTile, `${item.kind} tile ${item.tx},${item.ty}`).toBe(false)
      // Final point must stay outside the corresponding continuous tile block.
      const inside =
        item.x >= CORE_RECT.x0 &&
        item.x <= CORE_RECT.x1 + 1 &&
        item.z >= CORE_RECT.y0 &&
        item.z <= CORE_RECT.y1 + 1
      expect(inside, `${item.kind} ${item.x},${item.z}`).toBe(false)
    }
  })

  it('produces only finite transforms and valid variants', () => {
    for (const item of plan.items) {
      expect(Number.isFinite(item.x)).toBe(true)
      expect(Number.isFinite(item.z)).toBe(true)
      expect(Number.isFinite(item.rotation)).toBe(true)
      expect(Number.isFinite(item.scale)).toBe(true)
      expect(item.scale).toBeGreaterThan(0)
      expect(Number.isFinite(item.tone)).toBe(true)
      expect(item.tone).toBeGreaterThanOrEqual(0)
      expect(item.tone).toBeLessThanOrEqual(1)
      expect([0, 1, 2]).toContain(item.variant)
      expect(item.tx).toBeGreaterThanOrEqual(0)
      expect(item.ty).toBeGreaterThanOrEqual(0)
    }
  })
})

// ---------------------------------------------------------------------------
// Hero factories
// ---------------------------------------------------------------------------

describe('nature hero factories', () => {
  it('registers all seven nature hero kinds', () => {
    expect(HERO_KIND_IDS.sort()).toEqual(
      [
        'agave',
        'boulder',
        'cactus',
        'canopy-tree',
        'dead-tree',
        'mushroom',
        'reed',
      ].sort(),
    )
  })

  for (const kind of HERO_KIND_IDS) {
    for (const variant of [0, 1, 2]) {
      it(`builds nature:${kind} variant ${variant} without NaN and under budget`, () => {
        const ctx = testContext(1000 + variant)
        const factory = NATURE_HERO_FACTORIES[kind]
        const desc: PropDesc = { kind, seed: 4242 + variant * 17, variant: `canopy:${variant}` }
        const built = factory(desc, ctx)
        expect(built.root).toBeInstanceOf(THREE.Group)
        expect(built.root.children.length).toBeGreaterThan(0)
        expectFiniteGeometry(built.root)

        const tris = countTriangles(built.root)
        expect(tris, `${kind} v${variant} triangles`).toBeLessThanOrEqual(15_000)
        expect(tris).toBeGreaterThan(20)

        for (const anchorName of EXPECTED_ANCHORS[kind] ?? []) {
          expect(built.anchors[anchorName], `${kind} anchor ${anchorName}`).toBeDefined()
        }
        expect(() => built.update?.(0.016, 1.0)).not.toThrow()
        expect(() => built.dispose?.()).not.toThrow()
        ctx.materials.dispose()
      })
    }
  }

  it('builds through the ModelRegistry as nature:<kind>', () => {
    const ctx = testContext(9)
    const model = createModel(
      'nature:canopy-tree',
      { kind: 'canopy-tree', seed: 55, variant: 'coast:1' },
      ctx,
    )
    expect(model).not.toBeNull()
    expect(model?.root).toBeInstanceOf(THREE.Group)
    model?.dispose?.()
    ctx.materials.dispose()
  })
})

// ---------------------------------------------------------------------------
// Layer assembly
// ---------------------------------------------------------------------------

describe('createNatureLayer', () => {
  it('assembles hero groups plus one InstancedMesh per scatter kind', () => {
    const materials = new MaterialLibrary()
    const layer = createNatureLayer({ materials, quality: 'high' })
    expect(layer.group.name).toBe('nature-scatter-layer')

    // Scatter InstancedMeshes are direct layer children; heroes own internal
    // instanced parts (glow spots/spines) deeper in their groups.
    const scatterMeshes = layer.group.children.filter(
      (c): c is THREE.InstancedMesh => (c as THREE.InstancedMesh).isInstancedMesh,
    )
    expect(scatterMeshes).toHaveLength(INSTANCED_KINDS.length)
    let instanceTotal = 0
    for (const mesh of scatterMeshes) {
      expect(mesh.name.startsWith('nature-instanced-')).toBe(true)
      expect(mesh.count).toBeGreaterThan(0)
      expect(mesh.instanceMatrix).toBeTruthy()
      instanceTotal += mesh.count
    }
    expect(instanceTotal).toBeGreaterThan(4000)
    // ~300 hero groups + 5 instanced meshes.
    expect(layer.group.children.length).toBeGreaterThan(250)

    // WorldLayer.update takes (dt, time, snapshot); the nature layer ignores
    // the snapshot, so invoke its two-arg implementation shape directly.
    const update = layer.update as ((dt: number, time: number) => void) | undefined
    expect(() => update?.(0.016, 3.0)).not.toThrow()
    expect(() => layer.dispose?.()).not.toThrow()
    materials.dispose()
  })

  it('is deterministic across two layers with the same seed', () => {
    const a = createNatureLayer({ materials: new MaterialLibrary(), quality: 'high' })
    const b = createNatureLayer({ materials: new MaterialLibrary(), quality: 'high' })
    const summarize = (layer: ReturnType<typeof createNatureLayer>) => {
      const inst = layer.group.children
        .filter((c): c is THREE.InstancedMesh => (c as THREE.InstancedMesh).isInstancedMesh)
        .map(m => m.count)
        .sort((x, y) => x - y)
      return { children: layer.group.children.length, inst }
    }
    expect(summarize(a)).toEqual(summarize(b))
    a.dispose?.()
    b.dispose?.()
  })

  it('honours a custom seed without throwing', () => {
    const layer = createNatureLayer(
      { materials: new MaterialLibrary(), quality: 'balanced' },
      { seed: 123456 },
    )
    expect(layer.group.children.length).toBeGreaterThan(250)
    expect(() => layer.dispose?.()).not.toThrow()
  })
})
