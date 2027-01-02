/**
 * Coverage + contract tests for all 11 3D interiors (W01–W05).
 * Runs in plain node: no canvasTexture, no DOM, no Phaser.
 */
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { INTERIORS, ROOM_EXIT, ROOM_SPAWN, ROOM_SIZE, interiorIds } from '../../data/interiors'
import type { InteriorId } from '../../data/interiors'
import { pxToU } from '../coords'
import type { ModelContext } from '../contracts'
import { MaterialLibrary } from '../core/MaterialLibrary'
import {
  buildInteriorRoom, createInteriorsLayer, countTriangles, disposeGeometries,
  hasFiniteGeometry, localPoint, roomContext, stationAnchorKey,
} from './index'

const MAX_TRIS_PER_ROOM = 50_000
const ROOM_W = pxToU(ROOM_SIZE.width)
const ROOM_D = pxToU(ROOM_SIZE.height)

function ctx(seed = 4211): ModelContext {
  const materials = new MaterialLibrary()
  return {
    quality: 'high',
    time: 0,
    seed,
    palette: materials.palette,
    materials,
  }
}

function signature(root: THREE.Object3D): string {
  const parts: string[] = []
  root.traverse(o => {
    const p = o.position
    const s = o.scale
    parts.push(`${o.name}|${o.type}|${p.x.toFixed(5)},${p.y.toFixed(5)},${p.z.toFixed(5)}|${s.x.toFixed(4)},${s.y.toFixed(4)},${s.z.toFixed(4)}`)
    if (o instanceof THREE.Mesh) {
      const pos = o.geometry.getAttribute('position')
      parts.push(`#${pos?.count ?? 0}`)
    }
  })
  return parts.join(';')
}

describe('3D interiors — all 11 rooms', () => {
  it('covers exactly the 11 canonical INTERIORS ids', () => {
    expect(interiorIds).toHaveLength(11)
    expect(new Set(interiorIds)).toEqual(new Set([
      'habitat', 'galley', 'condenser', 'greenhouse', 'refinery', 'relay',
      'observatory', 'maglev', 'lodge', 'watchroom', 'lantern',
    ]))
  })

  for (const id of interiorIds) {
    describe(`room:${id}`, () => {
      it('builds a detailed lit room with canonical anchors', () => {
        const c = ctx()
        const model = buildInteriorRoom(id, c)
        expect(model.root.name).toBe(`room:${id}`)
        expect(model.root.position.toArray()).toEqual([0, 0, 0])

        let meshCount = 0
        let lightCount = 0
        let emissiveCount = 0
        let shadowCount = 0
        model.root.traverse(o => {
          if (o instanceof THREE.Light) lightCount++
          if (o instanceof THREE.Mesh) {
            meshCount++
            if (o.castShadow && o.receiveShadow) shadowCount++
            const mat = o.material
            if (Array.isArray(mat)) {
              if (mat.some(x => x instanceof THREE.MeshStandardMaterial && x.emissiveIntensity > 0)) emissiveCount++
            } else if (mat instanceof THREE.MeshStandardMaterial && mat.emissiveIntensity > 0) {
              emissiveCount++
            }
          }
        })
        expect(meshCount).toBeGreaterThan(60)
        expect(lightCount + emissiveCount).toBeGreaterThan(2)
        expect(shadowCount).toBeGreaterThan(50)

        // Canonical anchors exist, are descendants, and point to exact sim coords.
        const door = model.anchors.door
        const spawn = model.anchors.spawn
        const label = model.anchors.label
        expect(door).toBeDefined()
        expect(spawn).toBeDefined()
        expect(label).toBeDefined()
        for (const a of [door, spawn, label]) {
          expect(model.root.getObjectById(a.id)).toBe(a)
        }
        expect(door.position.x).toBeCloseTo(pxToU(ROOM_EXIT.x), 5)
        expect(door.position.z).toBeCloseTo(pxToU(ROOM_EXIT.y), 5)
        expect(spawn.position.x).toBeCloseTo(pxToU(ROOM_SPAWN.x), 5)
        expect(spawn.position.z).toBeCloseTo(pxToU(ROOM_SPAWN.y), 5)
        expect(label.position.y).toBeGreaterThan(2.5)

        for (const st of INTERIORS[id].stations) {
          const key = stationAnchorKey(st)
          const a = model.anchors[key]
          expect(a, `missing anchor ${key}`).toBeDefined()
          expect(model.root.getObjectById(a.id), `anchor ${key} not in room root`).toBe(a)
          expect(a.position.x).toBeCloseTo(pxToU(st.x), 5)
          expect(a.position.z).toBeCloseTo(pxToU(st.y), 5)
        }

        // Floor at y=0, ROOM_SIZE footprint, +Z door opening.
        const box3 = new THREE.Box3().setFromObject(model.root)
        expect(box3.min.y).toBeLessThanOrEqual(0.01)
        expect(box3.min.y).toBeGreaterThan(-0.6)
        expect(box3.max.y).toBeLessThan(7)
        expect(box3.min.x).toBeLessThanOrEqual(0.2)
        expect(box3.max.x).toBeGreaterThanOrEqual(ROOM_W - 0.2)
        expect(box3.min.z).toBeLessThanOrEqual(0.2)
        expect(box3.max.z).toBeGreaterThanOrEqual(ROOM_D - 0.2)
        expect(box3.max.x).toBeLessThan(ROOM_W + 1.2)
        expect(box3.max.z).toBeLessThan(ROOM_D + 1.2)

        expect(hasFiniteGeometry(model.root)).toBe(true)
        expect(countTriangles(model.root)).toBeLessThanOrEqual(MAX_TRIS_PER_ROOM)
        expect(localPoint(32, 48).toArray()).toEqual([2, 0, 3])

        // Per-frame update + disposal must be safe.
        model.update?.(1 / 60, 1.25)
        expect(hasFiniteGeometry(model.root)).toBe(true)
        model.dispose?.()
      })

      it('is deterministic for the same seed', () => {
        const a = buildInteriorRoom(id, ctx(999))
        const b = buildInteriorRoom(id, ctx(999))
        expect(signature(a.root)).toBe(signature(b.root))
        a.dispose?.()
        b.dispose?.()
      })

      it('disposes unique geometries', () => {
        const c = ctx()
        const model = buildInteriorRoom(id, c)
        const geometries = new Set<THREE.BufferGeometry>()
        model.root.traverse(o => {
          if (o instanceof THREE.Mesh) geometries.add(o.geometry)
        })
        const spies = [...geometries].map(g => {
          let called = false
          const orig = g.dispose.bind(g)
          g.dispose = () => { called = true; orig() }
          return () => called
        })
        model.dispose?.()
        expect(spies.every(wasCalled => wasCalled())).toBe(true)
        c.materials.dispose()
      })
    })
  }
})

describe('createInteriorsLayer', () => {
  it('builds all 11 named room children and drives show/update/dispose', () => {
    const materials = new MaterialLibrary()
    const layer = createInteriorsLayer({ materials, quality: 'high' })
    expect(Object.keys(layer.rooms)).toHaveLength(11)
    expect(layer.group.children).toHaveLength(11)
    for (const id of interiorIds) {
      const room = layer.rooms[id]
      expect(room.root.name).toBe(`room:${id}`)
      expect(layer.group.getObjectByName(`room:${id}`)).toBe(room.root)
      expect(room.root.visible).toBe(false)
      expect(hasFiniteGeometry(room.root)).toBe(true)
      expect(countTriangles(room.root)).toBeLessThanOrEqual(MAX_TRIS_PER_ROOM)
    }
    layer.show('galley')
    expect(layer.rooms.galley.root.visible).toBe(true)
    expect(interiorIds.filter(i => layer.rooms[i].root.visible)).toEqual(['galley'])
    expect(() => layer.update?.(1 / 60, 2.5, {} as never)).not.toThrow()
    layer.show(null)
    expect(layer.group.children.some(c => c.visible)).toBe(false)
    expect(() => layer.dispose?.()).not.toThrow()
    expect(layer.group.children).toHaveLength(0)
    materials.dispose()
  })

  it('uses deterministic per-room seeds in roomContext', () => {
    const materials = new MaterialLibrary()
    const deps = { materials, quality: 'balanced' as const }
    const a = roomContext(deps, 'habitat')
    const b = roomContext(deps, 'habitat')
    expect(a.seed).toBe(b.seed)
    expect(roomContext(deps, 'galley').seed).not.toBe(a.seed)
    expect(() => disposeGeometries(new THREE.Group())).not.toThrow()
    materials.dispose()
  })
})
