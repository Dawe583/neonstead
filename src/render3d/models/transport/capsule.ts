/**
 * Glassline maglev capsule — sleek aerodynamic train car.
 *
 * Visual language follows the shipped pixel capsule
 * (`src/scenes/ColonyScene.ts` capsule paint + `d275/railDepth.ts`
 * capsuleHullDepth): purple-grey hull (`#584a78` / `#3a3050`), cyan window
 * band and glow strip (`#76d8e0`), pink tail lamp (`#ff8fb0`).
 *
 * Orientation contract: the model's nose/front light points along local +X.
 * Simulation heading `angle` (degrees, from `capsulePose`) is measured
 * clockwise from east in pixel space where +Y is south; in 3D +Z is south,
 * so the correct yaw is `rotation.y = -degToRad(angle)`.
 */
import * as THREE from 'three'
import { capsulePose } from '../../../systems/maglev'
import { pxToU } from '../../coords'
import { registerModel } from '../../core/ModelRegistry'
import type { BuiltModel, ModelContext, ModelFactory } from '../../contracts'
import { RAIL_TOP_Y } from './railPath'

/** The capsule root sits with its contact plane on the rail heads. */
export const CAPSULE_RAIL_Y = RAIL_TOP_Y
/** Local axis the nose is built along. */
export const CAPSULE_FORWARD = '+X'

/** Minimal structural view of the live State fields updateCapsule reads. */
export interface CapsuleDriveState {
  structures?: readonly string[]
  sites?: {
    tithehouse?: string
  } | null
}

export interface CapsulePoseLike {
  x: number
  y: number
  angle: number
}

export interface UpdateCapsuleResult {
  visible: boolean
  pose: (CapsulePoseLike & { moving?: boolean }) | null
}

/**
 * Place + orient a capsule root from a simulation pixel pose.
 * Maps world pixels -> tile units and heading degrees -> rotation.y.
 * `y` defaults to the rail-head height; pass 0 for a ground-level prop.
 */
export function poseCapsule(
  root: THREE.Object3D,
  pose: CapsulePoseLike,
  y: number = CAPSULE_RAIL_Y,
): void {
  root.position.set(pxToU(pose.x), y, pxToU(pose.y))
  root.rotation.set(0, -THREE.MathUtils.degToRad(pose.angle), 0)
  root.userData.transportPose = { x: pose.x, y: pose.y, angle: pose.angle }
}

/** Monotonic client clock fallback (seconds); the orchestrator should pass its frame clock. */
function defaultClockSeconds(): number {
  return typeof performance !== 'undefined' ? performance.now() / 1000 : 0
}

/**
 * Drive a capsule root from the LIVE game state (the orchestrator calls this
 * every frame — do NOT call from a WorldLayer update, which only has a
 * WorldSnapshot).
 *
 * Mirrors ColonyScene.updateCapsule:
 *  - hidden until the `maglev` structure is built,
 *  - `capsulePose(time, siding)` for the deterministic round-trip timeline,
 *  - the tithehouse siding stop is active once `sites.tithehouse` is recovered.
 *
 * `timeSeconds` is the render clock in seconds (Engine3D elapsed / 1000-style
 * monotonic time, NOT game minutes). When omitted a performance.now() clock
 * is used so a two-argument call still animates.
 */
export function updateCapsule(
  root: THREE.Object3D,
  state: CapsuleDriveState,
  timeSeconds: number = defaultClockSeconds(),
): UpdateCapsuleResult {
  root.userData.transportDriven = true
  const powered = state.structures?.includes('maglev') ?? false
  if (!powered) {
    root.visible = false
    return { visible: false, pose: null }
  }
  const siding = state.sites?.tithehouse === 'recovered'
  const pose = capsulePose(timeSeconds, siding)
  poseCapsule(root, pose)
  root.visible = true
  return { visible: true, pose }
}

/** Streamlined hull via a surface-of-revolution profile (low poly, smooth). */
function createHullGeometry(): THREE.BufferGeometry {
  // [radius, axialY] from tail (-) to nose (+); rotated so the axis is X.
  const profile: Array<[number, number]> = [
    [0.0, -1.78],
    [0.16, -1.75],
    [0.36, -1.64],
    [0.47, -1.44],
    [0.52, -1.14],
    [0.52, 0.86],
    [0.5, 1.12],
    [0.44, 1.36],
    [0.33, 1.54],
    [0.19, 1.68],
    [0.06, 1.75],
    [0.0, 1.78],
  ]
  const points = profile.map(([r, y]) => new THREE.Vector2(r, y))
  const geo = new THREE.LatheGeometry(points, 40)
  geo.rotateZ(-Math.PI / 2) // profile +Y (nose) -> world +X
  geo.scale(1, 0.82, 1.1) // flatten height, widen beam
  geo.computeVertexNormals()
  return geo
}

/** Build the capsule model. */
export function createCapsuleModel(ctx: ModelContext): BuiltModel {
  const mats = ctx.materials
  const p = ctx.palette
  const root = new THREE.Group()
  root.name = 'transport:capsule'
  const rig = new THREE.Group()
  rig.name = 'capsule-rig'
  root.add(rig)

  const hullMat = mats.colored(0x584a78, { roughness: 0.34, metalness: 0.55 })
  const hullDark = mats.colored(0x3a3050, { roughness: 0.42, metalness: 0.5 })
  const trimMat = mats.colored(0x2c3346, { roughness: 0.4, metalness: 0.75 })
  const glassMat = mats.standard({
    color: 0x10242e,
    emissive: new THREE.Color(0x1d6f80),
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.35,
  })
  const cyanGlow = mats.standard({
    color: 0x0e3a44,
    emissive: new THREE.Color(p.cyan),
    emissiveIntensity: 1.5,
    roughness: 0.35,
  })
  const pinkGlow = mats.standard({
    color: 0x3a0f22,
    emissive: new THREE.Color(p.neonPink),
    emissiveIntensity: 1.6,
    roughness: 0.4,
  })
  const headGlow = mats.standard({
    color: 0x2a2a20,
    emissive: new THREE.Color(0xfff2c8),
    emissiveIntensity: 2.2,
    roughness: 0.3,
  })

  // Main streamlined hull.
  const hull = new THREE.Mesh(createHullGeometry(), hullMat)
  hull.position.y = 0.68
  hull.castShadow = true
  hull.receiveShadow = true
  rig.add(hull)

  // Belly pan / lower hull.
  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.9, 6, 18), hullDark)
  belly.rotation.z = Math.PI / 2
  belly.scale.set(1, 0.72, 1.02)
  belly.position.set(-0.05, 0.5, 0)
  belly.castShadow = true
  rig.add(belly)

  // Dark glass side band (both sides) + sloped windshield.
  for (const side of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.3, 0.05), glassMat)
    band.position.set(-0.12, 0.82, side * 0.535)
    band.castShadow = true
    rig.add(band)
    // Cyan glow strip under the windows.
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.05, 0.045), cyanGlow)
    strip.position.set(-0.08, 0.62, side * 0.56)
    rig.add(strip)
  }
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 0.72), glassMat)
  windshield.position.set(1.32, 0.88, 0)
  windshield.rotation.z = -0.42
  rig.add(windshield)

  // Undercarriage: levitation beam, side skirts and pods (no wheels — maglev).
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 0.46), trimMat)
  beam.position.set(0, 0.24, 0)
  beam.castShadow = true
  rig.add(beam)
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 0.1), hullDark)
    skirt.position.set(0, 0.34, side * 0.42)
    skirt.castShadow = true
    rig.add(skirt)
    const pod = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.2), trimMat)
    pod.position.set(0, 0.1, side * 0.3)
    pod.castShadow = true
    rig.add(pod)
  }

  // Roof equipment pod + short antenna.
  const roofPod = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.5), trimMat)
  roofPod.position.set(-0.35, 1.12, 0)
  roofPod.castShadow = true
  rig.add(roofPod)
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.46, 8), trimMat)
  antenna.position.set(-1.25, 1.32, 0)
  rig.add(antenna)

  // Lights: front headlight (+X nose), pink tail lamp (-X).
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), headGlow)
  head.position.set(1.66, 0.66, 0)
  rig.add(head)
  const headAnchor = new THREE.Object3D()
  headAnchor.position.set(1.78, 0.66, 0)
  rig.add(headAnchor)
  const headLight = new THREE.PointLight(0xdff6ff, 0.7, 7, 2)
  headLight.position.set(1.7, 0.7, 0)
  rig.add(headLight)

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), pinkGlow)
  tail.position.set(-1.7, 0.64, 0)
  rig.add(tail)

  // Cyan underglow bounce plate (the old capsule's cyan floor halo).
  const underglow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.035, 0.74), cyanGlow)
  underglow.position.set(0, 0.06, 0)
  rig.add(underglow)

  // Glow anchor groups all emissive bits for orchestrator access.
  const glowAnchor = new THREE.Group()
  glowAnchor.name = 'capsule-glow'
  rig.add(glowAnchor)

  const labelAnchor = new THREE.Object3D()
  labelAnchor.name = 'capsule-label'
  labelAnchor.position.set(0, 1.55, 0)
  root.add(labelAnchor)

  root.traverse(o => {
    if (o instanceof THREE.Mesh) o.receiveShadow = true
  })

  return {
    root,
    anchors: {
      frontLight: headAnchor,
      glow: glowAnchor,
      label: labelAnchor,
    },
    update: (_dt, time) => {
      cyanGlow.emissiveIntensity = 1.35 + Math.sin(time * 3.1) * 0.45
      pinkGlow.emissiveIntensity = 1.5 + Math.sin(time * 2.2 + 1.4) * 0.35
      // Subtle levitation bob of the visual rig; root transform stays owned
      // by poseCapsule/updateCapsule.
      rig.position.y = Math.sin(time * 2.3) * 0.025
    },
    dispose: () => {
      root.traverse(o => {
        if (o instanceof THREE.Mesh) o.geometry.dispose()
      })
    },
  }
}

export const capsuleFactory: ModelFactory<Record<string, unknown>> = (_desc, ctx) =>
  createCapsuleModel(ctx)

registerModel('transport:capsule', capsuleFactory)
