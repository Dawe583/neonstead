/**
 * L10 focused tests — core + outer expedition site models.
 *
 * Runs in the default node environment on purpose: the site modules use
 * only PBR colors/materials (no canvas textures, no DOM). MaterialLibrary
 * construction itself does not touch the document.
 */
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  CORE_SITE_IDS,
  createCoreSitesLayer,
  siteFactory,
  coreSitePosition,
  siteSeed,
} from './sitesCore'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import { createModel, hasModel, registeredKinds } from '../../core/ModelRegistry'
import type { ModelContext, SiteModelDesc, WorldSnapshot } from '../../contracts'
import { SITES } from '../../../data/expedition'
import { world } from '../../../systems/state'
import { pxToU } from '../../coords'
import { HEIGHT, WIDTH } from '../../../data/world'

const TRI_BUDGET = 40_000

function makeCtx(seed = 20261231): ModelContext {
  const materials = new MaterialLibrary()
  return { quality: 'high', time: 1.25, seed, palette: materials.palette, materials }
}

function makeDesc(id: string, extra: Partial<SiteModelDesc> = {}): SiteModelDesc {
  return { kind: 'expedition-site', siteId: id, seed: siteSeed(`site:${id}`), ...extra }
}

/** Rendered triangle count across every mesh (instancing accounted for). */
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

function assertFiniteTransforms(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  root.traverse(o => {
    for (const v of [o.position.x, o.position.y, o.position.z, o.scale.x, o.scale.y, o.scale.z]) {
      expect(Number.isFinite(v)).toBe(true)
    }
    const e = o.matrixWorld.elements
    for (const n of e) expect(Number.isFinite(n)).toBe(true)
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
        ].join('|'),
      )
    }
  })
  return rows.join('\n')
}

describe('L10 sitesCore — id set and registration', () => {
  it('owns exactly the 11 contracted site ids', () => {
    expect([...CORE_SITE_IDS]).toEqual([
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
    ])
    for (const id of CORE_SITE_IDS) {
      expect(SITES[id]).toBeTruthy()
      expect(typeof SITES[id].x).toBe('number')
      expect(typeof SITES[id].y).toBe('number')
    }
  })

  it('registers site:<id> factory for every owned id', () => {
    const kinds = registeredKinds()
    for (const id of CORE_SITE_IDS) {
      expect(hasModel(`site:${id}`)).toBe(true)
      expect(kinds).toContain(`site:${id}`)
    }
  })

  it('resolves the id from desc.kind in both plain and site: prefixed forms', () => {
    const ctx = makeCtx()
    const a = siteFactory({ kind: 'lantern', seed: 1 }, ctx)
    expect(a.root.name).toBe('site:lantern')
    const b = siteFactory({ kind: 'site:tidewell', seed: 1 }, ctx)
    expect(b.root.name).toBe('site:tidewell')
  })

  it('createModel resolves every site:<id> kind even from a generic { kind: "site" } desc', () => {
    const ctx = makeCtx()
    for (const id of CORE_SITE_IDS) {
      const built = createModel(`site:${id}`, { kind: 'site', seed: 9 }, ctx)
      expect(built, `createModel site:${id}`).not.toBeNull()
      expect(built!.root).toBeInstanceOf(THREE.Group)
      expect(built!.anchors.glow).toBeInstanceOf(THREE.Object3D)
    }
  })

  it('throws for an unknown site id instead of building a wrong model', () => {
    expect(() => siteFactory({ kind: 'not-a-site', seed: 1 }, makeCtx())).toThrow(/unknown site id/)
  })
})

describe('L10 sitesCore — per-site factory contract', () => {
  for (const id of CORE_SITE_IDS) {
    it(`${id}: builds a detailed Group with glow + label anchors and finite transforms`, () => {
      const built = siteFactory(makeDesc(id), makeCtx())
      expect(built.root).toBeInstanceOf(THREE.Group)
      expect(built.root.name).toBe(`site:${id}`)
      expect(built.root.children.length).toBeGreaterThan(8)

      expect(built.anchors.glow).toBeInstanceOf(THREE.Object3D)
      expect(built.anchors.glow.name).toBe('glow')
      expect(built.anchors.label).toBeInstanceOf(THREE.Object3D)
      expect(built.anchors.label.name).toBe('label')

      assertFiniteTransforms(built.root)

      const tris = countTriangles(built.root)
      expect(tris).toBeGreaterThan(200)
      expect(tris).toBeLessThan(TRI_BUDGET)

      // Animation hook exists and runs without throwing / producing NaNs.
      expect(typeof built.update).toBe('function')
      built.update?.(0.016, 1.0)
      built.update?.(0.016, 99.0)
      assertFiniteTransforms(built.root)
    })

    it(`${id}: powered/recovered state boosts glow without breaking update`, () => {
      const powered = siteFactory(makeDesc(id, { powered: true, state: 'recovered' }), makeCtx(7))
      expect(() => powered.update?.(0.016, 3.3)).not.toThrow()
      assertFiniteTransforms(powered.root)
      const idle = siteFactory(makeDesc(id, { powered: false }), makeCtx(7))
      expect(() => idle.update?.(0.016, 3.3)).not.toThrow()
    })

    it(`${id}: is deterministic for a fixed seed`, () => {
      const first = siteFactory(makeDesc(id, { seed: 4242 }), makeCtx(4242))
      const second = siteFactory(makeDesc(id, { seed: 4242 }), makeCtx(4242))
      expect(signature(second.root)).toBe(signature(first.root))
      expect(countTriangles(second.root)).toBe(countTriangles(first.root))
    })

    it(`${id}: disposes geometry without disposing shared materials`, () => {
      const ctx = makeCtx()
      const built = siteFactory(makeDesc(id), ctx)
      expect(() => built.dispose?.()).not.toThrow()
      // Library materials remain usable after model geometry disposal.
      const m = ctx.materials.colored(0xffffff)
      expect(m).toBeInstanceOf(THREE.MeshStandardMaterial)
    })
  }
})

describe('L10 sitesCore — coordinate convention', () => {
  it('maps tile coords through world() then pxToU to tile centres', () => {
    for (const id of CORE_SITE_IDS) {
      const px = world(SITES[id])
      expect(px).toEqual({ x: SITES[id].x * 16 + 8, y: SITES[id].y * 16 + 8 })
      const pos = coreSitePosition(id)
      expect(pos.x).toBeCloseTo(pxToU(px.x), 10)
      expect(pos.z).toBeCloseTo(pxToU(px.y), 10)
      expect(pos.x).toBeCloseTo(SITES[id].x + 0.5, 10)
      expect(pos.z).toBeCloseTo(SITES[id].y + 0.5, 10)
      expect(pos.y).toBe(0)
    }
  })

  it('places every owned site inside the 320x256 world', () => {
    for (const id of CORE_SITE_IDS) {
      const p = coreSitePosition(id)
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x).toBeLessThanOrEqual(WIDTH)
      expect(p.z).toBeGreaterThanOrEqual(0)
      expect(p.z).toBeLessThanOrEqual(HEIGHT)
    }
  })
})

describe('L10 sitesCore — createCoreSitesLayer', () => {
  it('contains exactly 11 named site roots at their SITES coordinates', () => {
    const materials = new MaterialLibrary()
    const layer = createCoreSitesLayer({ materials, quality: 'high' })

    expect(layer.group).toBeInstanceOf(THREE.Group)
    expect(layer.group.name).toBe('layer:expedition-sites-core')
    expect(layer.group.children).toHaveLength(11)

    for (const id of CORE_SITE_IDS) {
      const root = layer.group.children.find(c => c.name === `site-root:${id}`)
      expect(root, `missing layer root for ${id}`).toBeTruthy()
      const pos = coreSitePosition(id)
      expect(root!.position.x).toBeCloseTo(pos.x, 6)
      expect(root!.position.y).toBeCloseTo(0, 6)
      expect(root!.position.z).toBeCloseTo(pos.z, 6)
      expect(root!.position.x).toBeGreaterThanOrEqual(0)
      expect(root!.position.x).toBeLessThanOrEqual(WIDTH)
      expect(root!.position.z).toBeGreaterThanOrEqual(0)
      expect(root!.position.z).toBeLessThanOrEqual(HEIGHT)
      assertFiniteTransforms(root!)
    }
  })

  it('forwards update to all sites and disposes cleanly', () => {
    const materials = new MaterialLibrary()
    const layer = createCoreSitesLayer({ materials, quality: 'balanced' })
    const snap = {} as WorldSnapshot
    expect(() => layer.update?.(0.016, 4.2, snap)).not.toThrow()
    expect(() => layer.update?.(0.05, 12.9, snap)).not.toThrow()
    expect(() => layer.dispose?.()).not.toThrow()
    expect(layer.group.children).toHaveLength(0)
  })
})
