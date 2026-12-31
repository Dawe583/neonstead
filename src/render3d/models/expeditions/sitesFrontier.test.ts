/**
 * L11 focused tests — frontier / fleet / coast expedition sites.
 *
 * Node environment on purpose: the kit uses only PBR colors/materials and
 * procedural geometry (no canvas textures, no document). MaterialLibrary
 * construction does not touch the DOM; only canvasTexture() does, and this
 * module never calls it.
 *
 * Coverage:
 *  - owned id set = every SITES key minus the L10 core 11 (72 sites),
 *  - theme classifier spot checks,
 *  - registry kind `site:<id>` for every owned id + factory routing,
 *  - direct composer build for every id: Group, children, glow+label anchors,
 *    finite transforms/geometry, triangle budget, update hook, no textures,
 *  - deterministic output for a fixed seed,
 *  - createFrontierSitesLayer places all 72 at tile centres and updates/disposes.
 */
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { SITES, type SiteId } from '../../../data/expedition'
import { world } from '../../../systems/state'
import { pxToU } from '../../coords'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import { hasModel, registeredKinds } from '../../core/ModelRegistry'
import type { ModelContext, WorldSnapshot } from '../../contracts'
import {
  FRONTIER_SITE_IDS,
  L10_SITE_IDS,
  buildFrontierSite,
  classifyFrontierSite,
  createFrontierSitesLayer,
  seedForSite,
  siteFrontierFactory,
} from './sitesFrontier'

/** The L10 boundary list, restated independently per the lane contract. */
const L10_IDS = [
  'lantern',
  'station',
  'signalhive',
  'yard',
  'nursery',
  'tide',
  'solarspur',
  'rootvault',
  'sporeloom',
  'reefpost',
  'tidewell',
]

const TRI_BUDGET = 40_000

function makeCtx(seed = 20261231): ModelContext {
  const materials = new MaterialLibrary()
  return { quality: 'high', time: 1.25, seed, palette: materials.palette, materials }
}

function countTriangles(root: THREE.Object3D): number {
  let tris = 0
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const geo = o.geometry
    if (!geo) return
    const base = geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3
    const instances = o instanceof THREE.InstancedMesh ? o.count : 1
    tris += base * instances
  })
  return Math.round(tris)
}

function countMeshes(root: THREE.Object3D): number {
  let n = 0
  root.traverse(o => {
    if (o instanceof THREE.Mesh) n++
  })
  return n
}

function assertFinite(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  root.traverse(o => {
    for (const v of [o.position.x, o.position.y, o.position.z, o.scale.x, o.scale.y, o.scale.z]) {
      expect(Number.isFinite(v)).toBe(true)
    }
    const e = o.matrixWorld.elements
    for (const n of e) expect(Number.isFinite(n)).toBe(true)
    if (o instanceof THREE.Mesh) {
      const geo = o.geometry
      const pos = geo.getAttribute('position') as THREE.BufferAttribute | undefined
      if (pos) {
        const arr = pos.array as ArrayLike<number>
        for (let i = 0; i < arr.length; i++) expect(Number.isFinite(arr[i])).toBe(true)
      }
      // Custom lofted/indexed geometry (hulls, roofs, bells) must stay in range.
      if (geo.index && pos) {
        for (let i = 0; i < geo.index.count; i++) {
          const ix = geo.index.getX(i)
          expect(ix).toBeGreaterThanOrEqual(0)
          expect(ix).toBeLessThan(pos.count)
        }
      }
    }
  })
}

function assertNoCanvasTextures(root: THREE.Object3D): void {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial
      expect(std.map).toBeNull()
      expect(std.map).not.toBeInstanceOf(THREE.CanvasTexture)
    }
  })
}

/** Stable structural signature: catches non-deterministic construction. */
function signature(root: THREE.Object3D): string {
  const rows: string[] = []
  root.updateMatrixWorld(true)
  root.traverse(o => {
    if (o instanceof THREE.Mesh) {
      rows.push(
        [
          o.geometry.type,
          o.position.toArray().map(n => n.toFixed(4)).join(','),
          [o.rotation.x, o.rotation.y, o.rotation.z].map(n => n.toFixed(4)).join(','),
          o.scale.toArray().map(n => n.toFixed(4)).join(','),
          o.geometry.index ? `i${o.geometry.index.count}` : `p${o.geometry.attributes.position.count}`,
        ].join('|'),
      )
    }
  })
  return rows.join('\n')
}

// ---------------------------------------------------------------------------
// Id set / lane boundary
// ---------------------------------------------------------------------------

describe('L11 sitesFrontier — owned id set', () => {
  it('owns exactly SITES minus the 11 L10 ids (72 sites)', () => {
    const expected = (Object.keys(SITES) as SiteId[]).filter(id => !L10_IDS.includes(id))
    expect(expected).toHaveLength(72)
    expect(FRONTIER_SITE_IDS).toEqual(expected)
    expect([...L10_SITE_IDS]).toEqual(L10_IDS)
  })

  it('partitions all 83 SITES keys together with L10, with no overlap', () => {
    const all = Object.keys(SITES)
    const mine = new Set<string>(FRONTIER_SITE_IDS)
    const l10 = new Set<string>(L10_IDS)
    expect(mine.size).toBe(72)
    for (const id of FRONTIER_SITE_IDS) {
      expect(l10.has(id)).toBe(false)
      expect(SITES[id]).toBeTruthy()
      expect(typeof SITES[id].x).toBe('number')
      expect(typeof SITES[id].y).toBe('number')
    }
    for (const id of L10_IDS) expect(mine.has(id)).toBe(false)
    expect(mine.size + l10.size).toBe(all.length)
    for (const id of all) expect(mine.has(id) || l10.has(id)).toBe(true)
  })

  it('seedForSite is a stable non-negative integer under 1e6', () => {
    for (const id of FRONTIER_SITE_IDS) {
      const a = seedForSite(id)
      const b = seedForSite(id)
      expect(a).toBe(b)
      expect(Number.isInteger(a)).toBe(true)
      expect(a).toBeGreaterThanOrEqual(0)
      expect(a).toBeLessThan(1_000_000)
    }
  })
})

// ---------------------------------------------------------------------------
// Classifier
// ---------------------------------------------------------------------------

describe('L11 sitesFrontier — theme classifier', () => {
  const cases: Array<[string, string]> = [
    ['mirrorbell', 'fleet'],
    ['fogwhistle', 'fleet'],
    ['longboat', 'fleet'],
    ['sunkengalley', 'fleet'],
    ['commodorebarge', 'fleet'],
    ['saltwrightbarge', 'fleet'],
    ['brinebarge', 'fleet'],
    ['fleetanchorage', 'fleet'],
    ['wrecklight', 'lamp'], // false beacon tower, not a wrecked hull
    ['tidemill', 'mill'],
    ['raincatch', 'catchment'],
    ['prismshelf', 'prism'],
    ['auroralmirror', 'prism'],
    ['mirrormere', 'prism'],
    ['glassmirage', 'prism'],
    ['stormcount', 'stone'],
    ['pilgrimcache', 'stone'],
    ['duneanchor', 'stone'],
    ['terminus', 'rail'],
    ['viaduct', 'rail'],
    ['switchtower', 'rail'],
    ['bloomvault', 'organic'],
    ['canopylattice', 'organic'],
    ['tidepools', 'organic'],
    ['eelgrasslamp', 'lamp'],
    ['dawnlighter', 'lamp'],
    ['beachedbuoy', 'lamp'],
  ]
  for (const [id, theme] of cases) {
    it(`classifies ${id} as ${theme}`, () => {
      expect(classifyFrontierSite(id)).toBe(theme)
    })
  }
})

// ---------------------------------------------------------------------------
// Registry + factory routing
// ---------------------------------------------------------------------------

describe('L11 sitesFrontier — registry and factory', () => {
  it('registers site:<id> for every owned id', () => {
    const kinds = registeredKinds()
    for (const id of FRONTIER_SITE_IDS) {
      expect(hasModel(`site:${id}`)).toBe(true)
      expect(kinds).toContain(`site:${id}`)
    }
  })

  it('factory resolves site:<id> kinds and bare ids', () => {
    const ctx = makeCtx(4242)
    const a = siteFrontierFactory({ kind: 'site:heliograph', seed: 1 }, ctx)
    expect(a.root.name).toBe('site:heliograph')
    const b = siteFrontierFactory({ kind: 'mirrorbell', seed: 1 }, ctx)
    expect(b.root.name).toBe('site:mirrorbell')
    const c = siteFrontierFactory({ kind: 'site:x', siteId: 'tidemill', seed: 1 }, ctx)
    expect(c.root.name).toBe('site:tidemill')
  })

  it('throws for an id outside the L11 set', () => {
    expect(() => buildFrontierSite('lantern', makeCtx())).toThrow(/not an L11/)
    expect(() => siteFrontierFactory({ kind: 'site:lantern', seed: 1 }, makeCtx())).toThrow(/not an L11/)
    expect(() => buildFrontierSite('does-not-exist', makeCtx())).toThrow(/not an L11/)
  })
})

// ---------------------------------------------------------------------------
// Per-site composer contract (all 72)
// ---------------------------------------------------------------------------

const triCounts: Record<string, number> = {}
const extents: Record<string, { w: number; h: number }> = {}

describe('L11 sitesFrontier — every owned site builds', () => {
  for (const id of FRONTIER_SITE_IDS) {
    it(`${id}: Group with children, glow+label anchors, finite, within budget, deterministic`, () => {
      const seed = seedForSite(id)
      const ctx = makeCtx(seed)
      const built = buildFrontierSite(id, ctx)

      expect(built.root).toBeInstanceOf(THREE.Group)
      expect(built.root.name).toBe(`site:${id}`)
      expect(built.root.children.length).toBeGreaterThan(0)
      expect(countMeshes(built.root)).toBeGreaterThan(12)

      expect(built.anchors.glow).toBeInstanceOf(THREE.Object3D)
      expect(built.anchors.glow.name).toBe('glow')
      expect(built.anchors.label).toBeInstanceOf(THREE.Object3D)
      expect(built.anchors.label.name).toBe('label')

      assertFinite(built.root)
      assertNoCanvasTextures(built.root)

      // Diorama must stay compact: no scale-fit explosions or sunk geometry.
      const bounds = new THREE.Box3().setFromObject(built.root)
      const size = bounds.getSize(new THREE.Vector3())
      expect(size.x).toBeGreaterThan(0.6)
      expect(size.z).toBeGreaterThan(0.6)
      expect(Math.max(size.x, size.z)).toBeLessThan(11)
      expect(bounds.max.y).toBeLessThan(7.5)
      expect(bounds.min.y).toBeGreaterThan(-1.5)
      extents[id] = { w: Math.max(size.x, size.z), h: bounds.max.y }

      const tris = countTriangles(built.root)
      triCounts[id] = tris
      expect(tris).toBeGreaterThan(120)
      expect(tris).toBeLessThan(TRI_BUDGET)

      // Animation hook runs at two distant times without NaNs.
      expect(typeof built.update).toBe('function')
      built.update?.(0.016, 1.0)
      built.update?.(0.016, 99.0)
      assertFinite(built.root)

      // Determinism: same id+seed -> identical structural signature.
      const again = buildFrontierSite(id, makeCtx(seed))
      expect(signature(again.root)).toBe(signature(built.root))
      expect(countTriangles(again.root)).toBe(tris)
    })
  }

  it('triangle budget summary (evidence for the report)', () => {
    const entries = Object.entries(triCounts)
    expect(entries.length).toBe(FRONTIER_SITE_IDS.length)
    const max = entries.reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0] as [string, number])
    const total = entries.reduce((sum, [, n]) => sum + n, 0)
    const ext = Object.entries(extents)
    const tallest = ext.reduce((a, b) => (b[1].h > a[1].h ? b : a), ['', { w: 0, h: 0 }] as [string, { w: number; h: number }])
    const widest = ext.reduce((a, b) => (b[1].w > a[1].w ? b : a), ['', { w: 0, h: 0 }] as [string, { w: number; h: number }])
    // eslint-disable-next-line no-console
    console.log(
      `[sitesFrontier] ${entries.length} sites, total tris=${total}, maxTris=${max[0]}:${max[1]}, avgTris=${Math.round(total / entries.length)}; tallest=${tallest[0]}:${tallest[1].h.toFixed(2)}; widest=${widest[0]}:${widest[1].w.toFixed(2)}`,
    )
    expect(max[1]).toBeLessThan(TRI_BUDGET)
    expect(tallest[1].h).toBeLessThan(7.5)
    expect(widest[1].w).toBeLessThan(11)
  })
})

// ---------------------------------------------------------------------------
// Layer
// ---------------------------------------------------------------------------

describe('L11 sitesFrontier — createFrontierSitesLayer', () => {
  it('places all 72 roots at tile centres and supports update/dispose', () => {
    const materials = new MaterialLibrary()
    const layer = createFrontierSitesLayer({ materials, quality: 'high' })

    expect(layer.group).toBeInstanceOf(THREE.Group)
    expect(layer.group.name).toBe('frontier-sites-layer')
    expect(layer.group.children.length).toBe(FRONTIER_SITE_IDS.length)

    FRONTIER_SITE_IDS.forEach((id, i) => {
      const root = layer.group.children[i] as THREE.Group
      expect(root.name).toBe(`frontier-site:${id}`)
      const px = world(SITES[id])
      expect(root.position.x).toBeCloseTo(pxToU(px.x), 10)
      expect(root.position.z).toBeCloseTo(pxToU(px.y), 10)
      expect(root.position.x).toBeCloseTo(SITES[id].x + 0.5, 10)
      expect(root.position.z).toBeCloseTo(SITES[id].y + 0.5, 10)
      expect(root.position.y).toBe(0)
      expect(Number.isFinite(root.position.x + root.position.z)).toBe(true)
    })

    // Frame updates must not throw or corrupt transforms.
    const snap = {} as WorldSnapshot
    expect(() => layer.update?.(0.016, 1.2, snap)).not.toThrow()
    expect(() => layer.update?.(0.016, 42.0, snap)).not.toThrow()
    for (const child of layer.group.children) {
      expect(Number.isFinite(child.position.x + child.position.z)).toBe(true)
    }

    // Dispose clears the layer; shared materials stay owned by the library.
    expect(() => layer.dispose?.()).not.toThrow()
    expect(layer.group.children.length).toBe(0)
    const m = materials.colored(0xffffff)
    expect(m).toBeInstanceOf(THREE.MeshStandardMaterial)
  })
})
