/**
 * Shared canonical framing, anchors and validation for all 11 interior rooms.
 *
 * Canonical room frame (every room obeys this, regardless of which kit built it):
 *   - root Object3D at (0, 0, 0), named `room:<id>`;
 *   - floor top surface at y = 0, footprint [0..16] x [0..11] in XZ
 *     (ROOM_SIZE / TILE), i.e. sim pixel (px, py) -> (px/16, y, py/16);
 *   - full-height north (-Z) and west (-X) walls; cutaway south (+Z) and
 *     east (+X) parapets; clear +Z door opening centred on ROOM_EXIT.x;
 *   - named anchors: `door`, `spawn`, `label`, `station:<...>` matching
 *     INTERIORS[id].stations (with type/id disambiguation + type alias).
 */
import * as THREE from 'three'
import { INTERIORS, ROOM_EXIT, ROOM_SPAWN, ROOM_SIZE } from '../../data/interiors'
import type { InteriorId, Station } from '../../data/interiors'
import { pxToU } from '../coords'
import type { BuiltModel, LayerDeps, ModelContext } from '../contracts'

export const ROOM_W = pxToU(ROOM_SIZE.width)
export const ROOM_D = pxToU(ROOM_SIZE.height)
export const ROOM_LABEL_Y = 4.5

/** Canonical sim-pixel -> room-local tile-unit point. */
export function localPoint(px: number, py: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(pxToU(px), y, pxToU(py))
}

/** Canonical anchor key for a simulation station (type + optional action id). */
export function stationAnchorKey(station: Station): string {
  const action = station.action as { type: string; id?: string }
  return action.id ? `station:${action.type}:${action.id}` : `station:${action.type}`
}

/** Deterministic per-room seed derived from the room id index. */
export function roomSeed(id: InteriorId): number {
  const ids = Object.keys(INTERIORS) as InteriorId[]
  return (ids.indexOf(id) + 1) * 7919 + 104729
}

/** ModelContext for a room built directly by a WorldLayer. */
export function roomContext(deps: LayerDeps, id: InteriorId): ModelContext {
  return {
    quality: deps.quality,
    time: 0,
    seed: roomSeed(id),
    palette: deps.materials.palette,
    materials: deps.materials,
  }
}

export interface NormalizeOptions {
  /** Uniform translation applied to the kit root (e.g. (8, 0, 5.5) for centered kits). */
  offset?: THREE.Vector3
  /** Anchors produced by the kit, keyed by their logical name. */
  anchors?: Record<string, THREE.Object3D>
  /** Optional per-frame animation from the kit. */
  update?: (dt: number, time: number) => void
  /** Optional disposal callback from the kit. */
  dispose?: () => void
}

/**
 * Wrap a kit-built room in the canonical `room:<id>` root, shift centred kits
 * into the [0..16] x [0..11] frame, and guarantee exact canonical anchors.
 */
export function normalizeRoom(
  id: InteriorId,
  inner: THREE.Group,
  opts: NormalizeOptions = {},
): BuiltModel {
  const root = new THREE.Group()
  root.name = `room:${id}`
  const offset = opts.offset ?? new THREE.Vector3()
  inner.position.add(offset)
  root.add(inner)

  const anchors: Record<string, THREE.Object3D> = {}
  // Reparent + rename every kit anchor so names stay unique in the canonical root.
  const incoming = { ...opts.anchors }
  // Also pick up any anchors created directly on `inner` by the kit.
  inner.traverse(o => {
    if (o === inner || !(o instanceof THREE.Object3D)) return
    const name = o.name
    if (!name) return
    if (name === 'door' || name === 'spawn' || name === 'label' || name.startsWith('station:')) {
      incoming[name] ??= o
    }
  })
  for (const [key, obj] of Object.entries(incoming)) {
    const canonical = key.replace(/^anchor:/, '')
    obj.name = canonical
    obj.position.add(offset)
    if (obj.parent && obj.parent !== root) obj.parent.remove(obj)
    if (obj.parent !== root) root.add(obj)
    anchors[canonical] = obj
  }

  const ensure = (name: string, x: number, y: number, z: number): THREE.Object3D => {
    let obj = anchors[name]
    if (!obj) {
      obj = new THREE.Object3D()
      obj.name = name
      root.add(obj)
      anchors[name] = obj
    }
    obj.position.set(x, y, z)
    return obj
  }

  ensure('door', pxToU(ROOM_EXIT.x), 0.08, pxToU(ROOM_EXIT.y))
  ensure('spawn', pxToU(ROOM_SPAWN.x), 0.08, pxToU(ROOM_SPAWN.y))
  ensure('label', ROOM_W / 2, ROOM_LABEL_Y, ROOM_D / 2)

  const stations = INTERIORS[id].stations
  for (let i = 0; i < stations.length; i++) {
    const st = stations[i]
    const key = stationAnchorKey(st)
    const p = localPoint(st.x, st.y, 1.0)
    const existing = anchors[key]
    if (existing) {
      existing.position.copy(p)
    } else {
      const a = new THREE.Object3D()
      a.name = key
      a.position.copy(p)
      root.add(a)
      anchors[key] = a
    }
    // Aliases: plain `station:<type>` (first of type) and `station:<index>`.
    const typeKey = `station:${(st.action as { type: string }).type}`
    if (!anchors[typeKey]) {
      const alias = new THREE.Object3D()
      alias.name = typeKey
      alias.position.copy(p)
      root.add(alias)
      anchors[typeKey] = alias
    }
    const indexKey = `station:${i}`
    const indexed = new THREE.Object3D()
    indexed.name = indexKey
    indexed.position.copy(p)
    root.add(indexed)
    anchors[indexKey] = indexed
  }

  return {
    root,
    anchors,
    update: opts.update,
    dispose: opts.dispose ?? (() => disposeGeometries(root)),
  }
}

/** Dispose every unique geometry below `root` (materials belong to MaterialLibrary). */
export function disposeGeometries(root: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>()
  root.traverse(o => {
    if (o instanceof THREE.Mesh && o.geometry) seen.add(o.geometry)
  })
  for (const g of seen) g.dispose()
}

/** Triangle count (handles indexed and non-indexed geometries, and InstancedMesh). */
export function countTriangles(root: THREE.Object3D): number {
  let tris = 0
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const g = o.geometry
    const per = g.index ? g.index.count / 3 : (g.getAttribute('position')?.count ?? 0) / 3
    tris += per * (o instanceof THREE.InstancedMesh ? o.count : 1)
  })
  return Math.round(tris)
}

/** True when all transforms and geometry positions are finite. */
export function hasFiniteGeometry(root: THREE.Object3D): boolean {
  let ok = true
  root.traverse(o => {
    const p = o.position
    const s = o.scale
    const q = o.quaternion
    if (![p.x, p.y, p.z, s.x, s.y, s.z, q.x, q.y, q.z, q.w].every(Number.isFinite)) ok = false
    if (o instanceof THREE.Mesh) {
      const pos = o.geometry.getAttribute('position')
      if (!pos) { ok = false; return }
      for (let i = 0; i < pos.count; i++) {
        if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) {
          ok = false
          break
        }
      }
    }
  })
  return ok
}

/** Axis-aligned room bounds (tile units), excluding anchor-only nodes. */
export function boundsOf(root: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(root)
}
