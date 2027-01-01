import { afterEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { CARAVAN_SETTLERS, caravanOrder, type SettlerId } from '../../data/caravan'
import { CREW, crewOrder, type CrewId } from '../../data/colony'
import type { ActorView, ModelContext } from '../contracts'
import { MaterialLibrary } from '../core/MaterialLibrary'
import { createModel, hasModel } from '../core/ModelRegistry'
import { PALETTE } from '../core/palette'
import {
  createActorForView,
  createHumanoid,
  countTriangles,
  damp,
  facingYaw,
  jumpAirRatio,
  seedFromActorId,
  swing,
  turnYaw,
  walkPhase,
  yawEquivalent,
} from './index'
import type { ActorMotionState, ActorRig, ActorRigDesc } from './index'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const libraries: MaterialLibrary[] = []

function makeCtx(seed = 7): ModelContext {
  const materials = new MaterialLibrary()
  libraries.push(materials)
  return { quality: 'high', time: 12.5, seed, palette: PALETTE, materials }
}

afterEach(() => {
  while (libraries.length) libraries.pop()?.dispose()
})

function actorView(partial: Partial<ActorView> & Pick<ActorView, 'id' | 'kind'>): ActorView {
  return {
    px: 40 * 16 + 8,
    py: 30 * 16 + 8,
    facing: 'down',
    moving: false,
    airZ: 0,
    visible: true,
    isPlayer: false,
    moveSpeed: 0,
    ...partial,
  }
}

const PLAYER_VIEW = actorView({
  id: 'player',
  kind: 'warden',
  isPlayer: true,
  px: 47 * 16 + 8,
  py: 31 * 16 + 8,
})

function crewView(id: CrewId): ActorView {
  return actorView({ id: `crew:${id}`, kind: 'crew', roleId: id })
}

function settlerView(id: SettlerId): ActorView {
  return actorView({ id: `settler:${id}`, kind: 'settler', roleId: id })
}

const ALL_VIEWS: ActorView[] = [
  PLAYER_VIEW,
  ...crewOrder.map(crewView),
  ...caravanOrder.map(settlerView),
]

function frame(motion: Partial<ActorMotionState> & Pick<ActorMotionState, 'facing'>): ActorMotionState {
  return { moving: false, airZ: 0, dt: 1 / 60, time: 0, ...motion }
}

function runFrames(rig: ActorRig, count: number, make: (i: number) => ActorMotionState): void {
  for (let i = 0; i < count; i++) rig.setMotion(make(i))
}

function expectFiniteTree(root: THREE.Object3D): void {
  root.traverse(o => {
    expect(Number.isFinite(o.position.x)).toBe(true)
    expect(Number.isFinite(o.position.y)).toBe(true)
    expect(Number.isFinite(o.position.z)).toBe(true)
    expect(Number.isFinite(o.rotation.x)).toBe(true)
    expect(Number.isFinite(o.rotation.y)).toBe(true)
    expect(Number.isFinite(o.rotation.z)).toBe(true)
    expect(Number.isFinite(o.scale.x)).toBe(true)
    expect(Number.isFinite(o.scale.y)).toBe(true)
    expect(Number.isFinite(o.scale.z)).toBe(true)
  })
}

const NAMED_NODES = ['hips', 'torso', 'head', 'armL', 'armR', 'legL', 'legR'] as const

// ---------------------------------------------------------------------------
// Pure animation math
// ---------------------------------------------------------------------------

describe('animMath', () => {
  it('maps the four facings to the exact yaw table', () => {
    expect(facingYaw('down')).toBe(0)
    expect(facingYaw('right')).toBeCloseTo(Math.PI / 2, 10)
    expect(facingYaw('up')).toBeCloseTo(Math.PI, 10)
    expect(facingYaw('left')).toBeCloseTo(-Math.PI / 2, 10)
  })

  it('walkPhase starts at zero, advances and wraps to its period', () => {
    expect(walkPhase(0)).toBe(0)
    expect(walkPhase(-3)).toBe(0)
    const p1 = walkPhase(0.1)
    const p2 = walkPhase(0.2)
    expect(p2).toBeGreaterThan(p1)
    // One full phase period = TAU / WALK_PHASE_RATE seconds.
    const period = (Math.PI * 2) / 10.5
    expect(walkPhase(period)).toBeCloseTo(0, 5)
  })

  it('swing is a sine scaled by amplitude', () => {
    expect(swing(0, 1)).toBeCloseTo(0, 10)
    expect(swing(Math.PI / 2, 2)).toBeCloseTo(2, 10)
    expect(swing(-Math.PI / 2, 1)).toBeCloseTo(-1, 10)
  })

  it('damp is frame-rate independent exponential smoothing', () => {
    expect(damp(1, 5, 10, 0)).toBe(1)
    expect(damp(0, 1, 1000, 1)).toBeCloseTo(1, 5)
    const a = damp(0, 1, 12, 1 / 60)
    const b = damp(a, 1, 12, 1 / 60)
    expect(b).toBeGreaterThan(a)
    expect(b).toBeLessThan(1)
    expect(Number.isFinite(damp(Number.NaN, 1, 1, 0.016))).toBe(true)
  })

  it('turnYaw takes the shortest arc and converges to the target', () => {
    // From ~+172deg to -172deg the short arc goes positive through PI.
    const first = turnYaw(3.0, -3.0, 13, 1 / 60)
    expect(first).toBeGreaterThan(3.0)
    let yaw = 3.0
    for (let i = 0; i < 120; i++) yaw = turnYaw(yaw, -3.0, 13, 1 / 60)
    expect(yawEquivalent(yaw, -3.0, 0.02)).toBe(true)
    // Direct cardinal convergence.
    let up = 0
    for (let i = 0; i < 120; i++) up = turnYaw(up, facingYaw('up'), 13, 1 / 60)
    expect(yawEquivalent(up, Math.PI, 0.02)).toBe(true)
  })

  it('jumpAirRatio clamps pixel heights to 0..1 against the sim apex', () => {
    expect(jumpAirRatio(0)).toBe(0)
    expect(jumpAirRatio(-5)).toBe(0)
    expect(jumpAirRatio(31.84)).toBeCloseTo(1, 2)
    expect(jumpAirRatio(999)).toBe(1)
  })

  it('seedFromActorId is deterministic and positive', () => {
    expect(seedFromActorId('crew:kael')).toBe(seedFromActorId('crew:kael'))
    expect(seedFromActorId('crew:kael')).toBeGreaterThan(0)
    expect(seedFromActorId('crew:nova')).not.toBe(seedFromActorId('crew:kael'))
  })
})

// ---------------------------------------------------------------------------
// Rig construction / structure
// ---------------------------------------------------------------------------

describe('createHumanoid structure', () => {
  it('creates every required named node as a Group inside the root', () => {
    const rig = createHumanoid({ actorId: 't', color: 0x35d0b4, selected: true }, makeCtx())
    for (const name of NAMED_NODES) {
      const found = rig.root.getObjectByName(name)
      expect(found, `missing node ${name}`).toBeTruthy()
      expect(found).toBeInstanceOf(THREE.Group)
    }
    // nodes refs point at the same objects.
    expect(rig.nodes.hips).toBe(rig.root.getObjectByName('hips'))
    expect(rig.nodes.legL.name).toBe('legL')
    expect(rig.nodes.armR.name).toBe('armR')
  })

  it('exposes a ~2.1 unit name anchor and a ground ring', () => {
    const rig = createHumanoid({ color: 0x35d0b4 }, makeCtx())
    expect(rig.nameAnchor).toBe(rig.anchors.nameAnchor)
    expect(rig.nameAnchor.position.y).toBeCloseTo(2.12, 5)
    expect(rig.ring).toBeInstanceOf(THREE.Mesh)
    expect(rig.anchors.ring).toBe(rig.ring)
    // Ring starts hidden unless selected.
    expect(rig.ring.visible).toBe(false)
    rig.setSelected(true)
    expect(rig.ring.visible).toBe(true)
    rig.setSelected(false)
    expect(rig.ring.visible).toBe(false)
  })

  it('stands ~1.7 units tall with the soles near y=0', () => {
    const rig = createHumanoid({ color: 0x35d0b4 }, makeCtx())
    rig.setMotion(frame({ facing: 'down', time: 1 }))
    rig.root.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(rig.root)
    const height = bounds.max.y - bounds.min.y
    expect(height).toBeGreaterThan(1.6)
    expect(height).toBeLessThan(1.85)
    expect(bounds.min.y).toBeGreaterThan(-0.02)
    expect(bounds.min.y).toBeLessThan(0.06)
  })

  it('builds real geometry with a coat mesh carrying the exact role color', () => {
    const ctx = makeCtx()
    const desc: ActorRigDesc = { actorId: 'kael', kind: 'crew', roleId: 'kael', identity: 'kael', color: 0xed996e }
    const rig = createHumanoid(desc, ctx)
    const coat = rig.root.getObjectByName('coat') as THREE.Mesh | null
    expect(coat).toBeTruthy()
    const mat = coat!.material as THREE.MeshStandardMaterial
    expect(mat.color.getHex()).toBe(0xed996e)
    expect(countTriangles(rig.root)).toBeGreaterThan(800)
  })

  it('builds finite bounding geometry for every identity', () => {
    for (const view of ALL_VIEWS) {
      const rig = createActorForView(view, makeCtx())
      rig.root.updateMatrixWorld(true)
      rig.root.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return
        o.geometry.computeBoundingBox()
        const bb = o.geometry.boundingBox
        expect(bb, `${view.id} geometry bbox`).toBeTruthy()
        if (!bb) return
        for (const n of [bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z]) {
          expect(Number.isFinite(n), `${view.id} non-finite geometry`).toBe(true)
        }
      })
    }
  })

  it('registers actor:humanoid in the ModelRegistry and builds via createModel', () => {
    expect(hasModel('actor:humanoid')).toBe(true)
    const ctx = makeCtx()
    const built = createModel('actor:humanoid', { color: 0x69dbc4, identity: 'nova' }, ctx)
    expect(built).not.toBeNull()
    const rig = built as ActorRig
    expect(rig.root).toBeInstanceOf(THREE.Group)
    expect(typeof rig.setMotion).toBe('function')
    rig.setMotion(frame({ facing: 'down', moving: true, time: 0.1 }))
    expectFiniteTree(rig.root)
  })
})

// ---------------------------------------------------------------------------
// Animation behaviour
// ---------------------------------------------------------------------------

describe('ActorRig.setMotion', () => {
  it('produces finite transforms for every facing, moving and airborne state', () => {
    const rig = createHumanoid({ color: 0x35d0b4, selected: true }, makeCtx())
    const facings = ['down', 'left', 'right', 'up'] as const
    for (const facing of facings) {
      for (const moving of [false, true]) {
        for (const airZ of [0, 16, 32]) {
          runFrames(rig, 6, i =>
            frame({ facing, moving, airZ, time: i / 60, dt: 1 / 60 }),
          )
          expectFiniteTree(rig.root)
        }
      }
    }
  })

  it('advances leg rotation over dt while moving', () => {
    const rig = createHumanoid({ color: 0xed996e, identity: 'kael', seed: 42 }, makeCtx())
    // Warm the walk cycle up so the blend weight is ~1.
    runFrames(rig, 24, i => frame({ facing: 'down', moving: true, time: i / 60 }))
    const a = rig.nodes.legL.rotation.x
    runFrames(rig, 6, i => frame({ facing: 'down', moving: true, time: (24 + i + 1) / 60 }))
    const b = rig.nodes.legL.rotation.x
    expect(Number.isFinite(a)).toBe(true)
    expect(Number.isFinite(b)).toBe(true)
    expect(Math.abs(b - a)).toBeGreaterThan(0.01)
    // Arms counter-swing relative to their leg.
    expect(rig.nodes.armL.rotation.x * rig.nodes.legL.rotation.x).toBeLessThanOrEqual(0.05)
  })

  it('turns the root yaw to the facing target smoothly', () => {
    const rig = createHumanoid({ color: 0x35d0b4 }, makeCtx())
    for (const facing of ['left', 'right', 'up', 'down'] as const) {
      runFrames(rig, 90, i => frame({ facing, time: i / 60 }))
      expect(yawEquivalent(rig.root.rotation.y, facingYaw(facing), 0.03)).toBe(true)
    }
  })

  it('lifts and tucks the legs when airborne (airZ > 0)', () => {
    const rig = createHumanoid({ color: 0x69dbc4, identity: 'nova' }, makeCtx())
    runFrames(rig, 12, i => frame({ facing: 'down', airZ: 32, time: i / 60 }))
    const motionGroup = rig.root.getObjectByName('motion')
    expect(motionGroup).toBeTruthy()
    // 32 simulation px -> 2 tile units of vertical lift.
    expect(motionGroup!.position.y).toBeGreaterThan(1.5)
    // Both hips flex forward and knees fold into a tuck.
    expect(rig.nodes.legL.rotation.x).toBeLessThan(-0.5)
    expect(rig.nodes.legR.rotation.x).toBeLessThan(-0.5)
    const kneeL = rig.root.getObjectByName('kneeL') as THREE.Group | null
    expect(kneeL).toBeTruthy()
    expect(kneeL!.rotation.x).toBeGreaterThan(0.6)
    expectFiniteTree(rig.root)
  })

  it('returns to a grounded idle pose after landing', () => {
    const rig = createHumanoid({ color: 0xf0c571, identity: 'jax' }, makeCtx())
    runFrames(rig, 10, i => frame({ facing: 'down', airZ: 30, time: i / 60 }))
    runFrames(rig, 40, i => frame({ facing: 'down', airZ: 0, time: (10 + i) / 60 }))
    const motionGroup = rig.root.getObjectByName('motion')!
    expect(motionGroup.position.y).toBeLessThan(0.12)
    expect(Math.abs(rig.nodes.legL.rotation.x)).toBeLessThan(0.25)
    expectFiniteTree(rig.root)
  })

  it('is deterministic for the same seed and motion sequence', () => {
    const ctxA = makeCtx(1)
    const ctxB = makeCtx(1)
    const a = createHumanoid({ color: 0xd091dc, identity: 'lyra', seed: 99 }, ctxA)
    const b = createHumanoid({ color: 0xd091dc, identity: 'lyra', seed: 99 }, ctxB)
    for (let i = 0; i < 30; i++) {
      const m = frame({ facing: i % 2 ? 'left' : 'down', moving: i % 3 !== 0, time: i / 60 })
      a.setMotion(m)
      b.setMotion(m)
    }
    expect(a.nodes.legL.rotation.x).toBeCloseTo(b.nodes.legL.rotation.x, 10)
    expect(a.nodes.armR.rotation.x).toBeCloseTo(b.nodes.armR.rotation.x, 10)
    expect(a.root.rotation.y).toBeCloseTo(b.root.rotation.y, 10)
  })

  it('disposes instance geometry without throwing', () => {
    const rig = createHumanoid({ color: 0xa9d984, identity: 'ila' }, makeCtx())
    expect(() => rig.dispose?.()).not.toThrow()
  })
})

// ---------------------------------------------------------------------------
// createActorForView identity mapping + budget
// ---------------------------------------------------------------------------

describe('createActorForView', () => {
  it('builds the player Warden and every crew/settler id without throwing', () => {
    for (const view of ALL_VIEWS) {
      const rig = createActorForView(view, makeCtx())
      expect(rig.root).toBeInstanceOf(THREE.Group)
      expect(rig.identity).toBeTruthy()
      for (const name of NAMED_NODES) {
        expect(rig.root.getObjectByName(name), `${view.id} missing ${name}`).toBeTruthy()
      }
      expectFiniteTree(rig.root)
    }
  })

  it('maps player to warden teal with the ring shown', () => {
    const rig = createActorForView(PLAYER_VIEW, makeCtx())
    expect(rig.identity).toBe('warden')
    const coat = rig.root.getObjectByName('coat') as THREE.Mesh
    expect((coat.material as THREE.MeshStandardMaterial).color.getHex()).toBe(0x35d0b4)
    expect(rig.ring.visible).toBe(true)
  })

  it('maps each crew id to its CREW color and identity', () => {
    for (const id of crewOrder) {
      const view = crewView(id)
      const rig = createActorForView(view, makeCtx())
      const expected = parseInt(CREW[id].color.replace('#', ''), 16)
      expect(rig.identity).toBe(id)
      const coat = rig.root.getObjectByName('coat') as THREE.Mesh
      expect((coat.material as THREE.MeshStandardMaterial).color.getHex()).toBe(expected)
      expect(rig.ring.visible).toBe(false)
    }
  })

  it('maps each settler id to its CARAVAN color and identity', () => {
    for (const id of caravanOrder) {
      const view = settlerView(id)
      const rig = createActorForView(view, makeCtx())
      const expected = parseInt(CARAVAN_SETTLERS[id].color.replace('#', ''), 16)
      expect(rig.identity).toBe(id)
      const coat = rig.root.getObjectByName('coat') as THREE.Mesh
      expect((coat.material as THREE.MeshStandardMaterial).color.getHex()).toBe(expected)
    }
  })

  it('keeps every rig under the 25k triangle actor budget', () => {
    const counts: Record<string, number> = {}
    for (const view of ALL_VIEWS) {
      const rig = createActorForView(view, makeCtx())
      const tris = countTriangles(rig.root)
      counts[view.id] = tris
      expect(tris, `${view.id} triangle budget`).toBeLessThan(25_000)
    }
    // eslint-disable-next-line no-console
    console.info('actor triangle counts', counts)
  })

  it('keeps both eyes visible or behind a named visor for every identity', () => {
    const raycaster = new THREE.Raycaster()
    const allowedFirstHits = new Set(['eyeL', 'eyeR', 'visor', 'visorGlow'])
    for (const view of ALL_VIEWS) {
      const rig = createActorForView(view, makeCtx())
      rig.root.updateMatrixWorld(true)
      for (const eyeName of ['eyeL', 'eyeR'] as const) {
        const eye = rig.root.getObjectByName(eyeName)
        expect(eye, `${view.id} missing ${eyeName}`).toBeTruthy()
        const world = new THREE.Vector3()
        eye!.getWorldPosition(world)
        raycaster.set(new THREE.Vector3(world.x, world.y, world.z + 0.6), new THREE.Vector3(0, 0, -1))
        const hits = raycaster.intersectObject(rig.root, true)
        expect(hits.length, `${view.id} ${eyeName} ray missed`).toBeGreaterThan(0)
        const first = hits[0].object.name
        expect(
          allowedFirstHits.has(first),
          `${view.id} ${eyeName} occluded by "${first}"`,
        ).toBe(true)
      }
    }
  })

  it('falls back to a valid rig for an unknown crew role id', () => {
    const view = actorView({ id: 'crew:ghost', kind: 'crew', roleId: 'ghost' as CrewId })
    const rig = createActorForView(view, makeCtx())
    expect(rig.root).toBeInstanceOf(THREE.Group)
    expect(rig.identity).toBe('kael')
  })
})

it('retains individual equipment and idle movement across the roster', () => {
  const poses = new Set<number>()
  for (const view of ALL_VIEWS) {
    const rig = createActorForView(view, makeCtx())
    const id = view.roleId ?? 'warden'
    expect(rig.root.getObjectByName('signature-' + id)).toBeTruthy()
    rig.setMotion(frame({facing: 'down', time: 1.25}))
    poses.add(rig.nodes.head.rotation.y)
    rig.dispose?.()
  }
  expect(poses.size).toBe(ALL_VIEWS.length)
})
