/**
 * L13 Transport lane tests — rail path extraction, rail layer geometry,
 * capsule build/pose/drive, container + boat factories, placements and the
 * composed transport layer.
 *
 * Runs in the default node environment: the real MaterialLibrary is used
 * (materials only — no canvas textures), so no DOM/canvas is required.
 */
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MaterialLibrary } from '../../core/MaterialLibrary'
import { PALETTE } from '../../core/palette'
import { hasModel } from '../../core/ModelRegistry'
import type { ModelContext, WorldSnapshot } from '../../contracts'
import {
  BOAT_VARIANTS,
  CAPSULE_RAIL_Y,
  CONTAINER_VARIANTS,
  RAIL_TOP_Y,
  buildRailPath,
  createBoatModel,
  createCapsuleModel,
  createContainerModel,
  createRailLayer,
  createTransportLayer,
  planBoats,
  planContainers,
  poseCapsule,
  updateCapsule,
  containerFootprintClear,
} from './index'

function makeCtx(seed = 1): ModelContext {
  return { quality: 'high', time: 0, seed, palette: PALETTE, materials: new MaterialLibrary() }
}

function makeDeps() {
  return { materials: new MaterialLibrary(), quality: 'high' as const }
}

/** True if every object transform and every geometry position is finite. */
function assertFinite(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  root.traverse(o => {
    const m = o.matrixWorld.elements
    for (const v of m) expect(Number.isFinite(v)).toBe(true)
    expect(Number.isFinite(o.position.x + o.position.y + o.position.z)).toBe(true)
    expect(Number.isFinite(o.quaternion.x + o.quaternion.y + o.quaternion.z + o.quaternion.w)).toBe(true)
    if (o instanceof THREE.Mesh) {
      const pos = o.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
      if (pos) {
        const arr = pos.array as ArrayLike<number>
        for (let i = 0; i < arr.length; i++) expect(Number.isFinite(arr[i] as number)).toBe(true)
      }
    }
  })
}

function countTriangles(root: THREE.Object3D): number {
  let tris = 0
  root.traverse(o => {
    if (o instanceof THREE.Mesh) {
      const g = o.geometry
      if (!g) return
      const base = g.index ? g.index.count / 3 : (g.getAttribute('position')?.count ?? 0) / 3
      const instances = o instanceof THREE.InstancedMesh ? o.count : 1
      tris += base * instances
    }
  })
  return tris
}

const NO_SNAP = {} as WorldSnapshot

describe('Glassline rail path (data-driven)', () => {
  const path = buildRailPath()

  it('extracts exactly the three straight runs of the Glassline', () => {
    expect(path.segments).toHaveLength(3)
    expect(path.segments.map(s => s.axis)).toEqual(['h', 'v', 'h'])
    // Tile-centre runs: (4,26)->(7,26)=48px, (7,26)->(7,31)=80px,
    // (7,31)->(100,31)=1488px.
    expect(path.segments[0]!.lengthPx).toBe(48)
    expect(path.segments[1]!.lengthPx).toBe(80)
    expect(path.segments[2]!.lengthPx).toBe(1488)
    expect(path.totalPx).toBeCloseTo(1616, 5)
    expect(path.totalU).toBeCloseTo(101, 5)
  })

  it('places endpoints at tile centres in 3D units', () => {
    const [west, connector, east] = path.segments
    expect(west!.ux0).toBeCloseTo(4.5, 6)
    expect(west!.uz0).toBeCloseTo(26.5, 6)
    expect(west!.ux1).toBeCloseTo(7.5, 6)
    expect(connector!.ux0).toBeCloseTo(7.5, 6)
    expect(connector!.uz0).toBeCloseTo(26.5, 6)
    expect(connector!.uz1).toBeCloseTo(31.5, 6)
    expect(east!.ux1).toBeCloseTo(100.5, 6)
    expect(east!.uz1).toBeCloseTo(31.5, 6)
  })

  it('is deterministic across calls', () => {
    const again = buildRailPath()
    expect(again.segments.map(s => s.id)).toEqual(path.segments.map(s => s.id))
    expect(again.totalPx).toBe(path.totalPx)
  })
})

describe('createRailLayer', () => {
  it('builds a populated group with instanced sleepers and no NaN', () => {
    const layer = createRailLayer(makeDeps())
    expect(layer.group.name).toBe('transport-rail-layer')
    expect(layer.group.children.length).toBeGreaterThan(2)
    let instanced = 0
    let sleepers = 0
    layer.group.traverse(o => {
      if (o instanceof THREE.InstancedMesh) {
        instanced++
        if (o.geometry instanceof THREE.BoxGeometry) sleepers += o.count
      }
    })
    // Three sleeper InstancedMeshes (one per run) + station tactile bumps.
    expect(instanced).toBeGreaterThanOrEqual(3)
    expect(sleepers).toBeGreaterThan(100)
    assertFinite(layer.group)
    // Update + dispose must not throw.
    layer.update?.(0.016, 1.2, NO_SNAP)
    layer.dispose?.()
  })

  it('can omit station edges', () => {
    const withEdges = createRailLayer(makeDeps())
    const without = createRailLayer(makeDeps(), { stationEdges: false })
    const edgeName = 'transport-station-platform-edge'
    expect(withEdges.group.getObjectByName(edgeName)).toBeTruthy()
    expect(without.group.getObjectByName(edgeName)).toBeFalsy()
  })
})

describe('maglev capsule', () => {
  it('builds with named anchors within the prop triangle budget', () => {
    const model = createCapsuleModel(makeCtx())
    expect(model.root.name).toBe('transport:capsule')
    expect(model.anchors.frontLight).toBeTruthy()
    expect(model.anchors.glow).toBeTruthy()
    expect(model.anchors.label).toBeTruthy()
    assertFinite(model.root)
    expect(countTriangles(model.root)).toBeLessThan(8000)
    model.update?.(0.016, 2.5)
    assertFinite(model.root)
    model.dispose?.()
  })

  it('poseCapsule maps a known pixel point to units and heading to yaw', () => {
    const model = createCapsuleModel(makeCtx())
    // Tile (7,31) centre = px (120,504); southbound heading 90°.
    poseCapsule(model.root, { x: 120, y: 504, angle: 90 })
    expect(model.root.position.x).toBeCloseTo(7.5, 6)
    expect(model.root.position.z).toBeCloseTo(31.5, 6)
    expect(model.root.position.y).toBeCloseTo(RAIL_TOP_Y, 6)
    expect(model.root.rotation.y).toBeCloseTo(-Math.PI / 2, 6)
    expect(Number.isFinite(model.root.rotation.y)).toBe(true)

    // Eastbound heading 0 -> identity yaw.
    poseCapsule(model.root, { x: 552, y: 504, angle: 0 })
    expect(model.root.rotation.y).toBeCloseTo(0, 6)
    // Westbound heading 180 -> -pi.
    poseCapsule(model.root, { x: 0, y: 0, angle: 180 })
    expect(model.root.rotation.y).toBeCloseTo(-Math.PI, 6)
    // Custom ground height is honoured.
    poseCapsule(model.root, { x: 16, y: 16, angle: 0 }, 0)
    expect(model.root.position.y).toBe(0)
    expect(CAPSULE_RAIL_Y).toBe(RAIL_TOP_Y)
  })

  it('updateCapsule hides when unpowered and drives the timeline when powered', () => {
    const root = new THREE.Group()

    const off = updateCapsule(root, { structures: [], sites: {} }, 100)
    expect(off.visible).toBe(false)
    expect(root.visible).toBe(false)

    // t=0: capsulePose starts docked at Eastreach (px 1608,504), angle 180.
    const on = updateCapsule(root, { structures: ['maglev'], sites: {} }, 0)
    expect(on.visible).toBe(true)
    expect(on.pose).not.toBeNull()
    expect(root.visible).toBe(true)
    expect(root.position.x).toBeCloseTo(100.5, 5)
    expect(root.position.z).toBeCloseTo(31.5, 5)
    expect(root.rotation.y).toBeCloseTo(-Math.PI, 5)
    assertFinite(root)

    // Recovered tithehouse siding + arbitrary render time stays finite.
    const siding = updateCapsule(
      root,
      { structures: ['maglev'], sites: { tithehouse: 'recovered' } },
      123.4,
    )
    expect(siding.visible).toBe(true)
    assertFinite(root)

    // Two-argument call uses the internal clock and still drives.
    const twoArg = updateCapsule(root, { structures: ['maglev'] })
    expect(twoArg.visible).toBe(true)
    assertFinite(root)
  })
})

describe('freight containers', () => {
  it.each([...CONTAINER_VARIANTS])('builds the %s variant without NaN', variant => {
    const model = createContainerModel(makeCtx(7), variant)
    expect(model.root.name).toContain(variant)
    expect(model.anchors.label).toBeTruthy()
    assertFinite(model.root)
    expect(countTriangles(model.root)).toBeLessThan(8000)
    model.dispose?.()
  })
})

describe('boats', () => {
  it.each([...BOAT_VARIANTS])('builds the %s variant without NaN', variant => {
    const model = createBoatModel(makeCtx(9), variant)
    expect(model.root.name).toContain(variant)
    expect(model.anchors.label).toBeTruthy()
    assertFinite(model.root)
    expect(countTriangles(model.root)).toBeLessThan(8000)
    model.update?.(0.016, 3.3)
    assertFinite(model.root)
    model.dispose?.()
  })
})

describe('placement planning', () => {
  const containers = planContainers()
  const boats = planBoats()

  it('plans six containers covering all three variants on clear ground', () => {
    expect(containers.length).toBe(6)
    const variants = new Set(containers.map(c => c.variant))
    for (const v of CONTAINER_VARIANTS) expect(variants.has(v)).toBe(true)
    for (const c of containers) {
      expect(Number.isFinite(c.x + c.y + c.z + c.yaw)).toBe(true)
      // Ground-level containers must sit on a validated clear footprint.
      if (c.y === 0) {
        const cx = Math.round(c.x - 0.5)
        const cy = Math.round(c.z - 0.5)
        expect(containerFootprintClear(cx, cy)).toBe(true)
      }
    }
    // One stacked pair at the switchyard.
    expect(containers.filter(c => c.y > 0).length).toBe(1)
  })

  it('plans three boats (two afloat + one wreck) on real coast tiles', () => {
    expect(boats.length).toBe(3)
    expect(boats.filter(b => b.variant === 'wreck').length).toBe(1)
    expect(boats.filter(b => b.y > 0).length).toBe(2)
    for (const b of boats) {
      expect(Number.isFinite(b.x + b.y + b.z + b.yaw)).toBe(true)
    }
    // Wreck is separated from the moored boats so hulls do not overlap.
    const wreck = boats.find(b => b.variant === 'wreck')!
    for (const b of boats.filter(x => x !== wreck)) {
      expect(Math.hypot(wreck.x - b.x, wreck.z - b.z)).toBeGreaterThan(3.5)
    }
  })

  it('is deterministic', () => {
    expect(planContainers()).toEqual(containers)
    expect(planBoats()).toEqual(boats)
  })
})

describe('createTransportLayer', () => {
  it('composes rail, containers, boats and a station-parked capsule', () => {
    const layer = createTransportLayer(makeDeps())
    expect(layer.group.name).toBe('transport-layer')
    expect(layer.railLayer).not.toBeNull()
    expect(layer.capsuleRoot).not.toBeNull()
    expect(layer.capsuleModel).not.toBeNull()
    expect(layer.containerPlacements.length).toBe(6)
    expect(layer.boatPlacements.length).toBe(3)

    expect(layer.group.getObjectByName('transport-rail-layer')).toBeTruthy()
    expect(layer.group.getObjectByName('transport:capsule')).toBeTruthy()
    expect(layer.group.getObjectByName('transport:container:cargo')).toBeTruthy()
    expect(layer.group.getObjectByName('transport:container:tank')).toBeTruthy()
    expect(layer.group.getObjectByName('transport:container:reefer')).toBeTruthy()
    expect(layer.group.getObjectByName('transport:boat:dinghy')).toBeTruthy()
    expect(layer.group.getObjectByName('transport:boat:rowboat')).toBeTruthy()
    expect(layer.group.getObjectByName('transport:boat:wreck')).toBeTruthy()

    // Static capsule pose = colony station rail point (tile 34,31 centre).
    const cap = layer.capsuleRoot!
    expect(cap.position.x).toBeCloseTo(34.5, 5)
    expect(cap.position.z).toBeCloseTo(31.5, 5)
    expect(cap.position.y).toBeCloseTo(RAIL_TOP_Y, 5)

    assertFinite(layer.group)

    // Run a spread of frames; idle animation must stay finite.
    for (let i = 0; i < 24; i++) layer.update?.(0.016, i * 0.05, NO_SNAP)
    assertFinite(layer.group)

    layer.dispose?.()
  })

  it('derives rail power and pre-drive capsule visibility from the snapshot', () => {
    const layer = createTransportLayer(makeDeps())
    const snapOff = { structures: [{ id: 'maglev', built: false }] } as unknown as WorldSnapshot
    layer.update?.(0.016, 1, snapOff)
    expect(layer.railLayer!.powered).toBe(false)
    expect(layer.capsuleRoot!.visible).toBe(false)

    const snapOn = { structures: [{ id: 'maglev', built: true }] } as unknown as WorldSnapshot
    layer.update?.(0.016, 1.1, snapOn)
    expect(layer.railLayer!.powered).toBe(true)
    expect(layer.capsuleRoot!.visible).toBe(true)

    // Once updateCapsule claims the root, the layer stops managing it.
    updateCapsule(layer.capsuleRoot!, { structures: [] }, 5)
    expect(layer.capsuleRoot!.visible).toBe(false)
    layer.update?.(0.016, 1.2, snapOn)
    expect(layer.capsuleRoot!.visible).toBe(false)
    layer.dispose?.()
  })

  it('honours opt-out flags', () => {
    const layer = createTransportLayer(makeDeps(), {
      rail: false,
      containers: false,
      boats: false,
      capsule: false,
    })
    expect(layer.railLayer).toBeNull()
    expect(layer.capsuleRoot).toBeNull()
    expect(layer.containerPlacements).toHaveLength(0)
    expect(layer.boatPlacements).toHaveLength(0)
    // Empty layer still has its group.
    expect(layer.group.children).toHaveLength(0)
    layer.dispose?.()
  })

  it('builds identically from two independent material libraries', () => {
    const a = createTransportLayer(makeDeps())
    const b = createTransportLayer(makeDeps())
    expect(b.containerPlacements).toEqual(a.containerPlacements)
    expect(b.boatPlacements).toEqual(a.boatPlacements)
    expect(b.railLayer!.path.totalPx).toBe(a.railLayer!.path.totalPx)
    a.dispose?.()
    b.dispose?.()
  })
})

describe('model registry', () => {
  it('registers the three transport kind ids', () => {
    expect(hasModel('transport:capsule')).toBe(true)
    expect(hasModel('transport:container')).toBe(true)
    expect(hasModel('transport:boat')).toBe(true)
  })
})
