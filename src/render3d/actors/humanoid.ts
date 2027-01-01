import { tailor, features } from './tailoring'
/**
 * createHumanoid — the L14 articulated actor rig.
 *
 * Builds a ~1.75 unit stylized-realistic humanoid from real geometry with
 * the seven required named pivots (hips/torso/head/armL/armR/legL/legR),
 * plus knee/elbow sub-pivots, outfit layers, identity gear (see gear.ts),
 * a ground selection ring and a contact blob.
 *
 * Animation is fully driven by setMotion(): phase-based walk cycle,
 * exponential facing turns, idle breathing and an airborne jump tuck.
 * No per-frame allocation: all materials/geometries are created once.
 */
import * as THREE from 'three'
import { pxToU } from '../coords'
import type { ModelContext } from '../contracts'
import {
  POSE_LAMBDA,
  TURN_LAMBDA,
  WALK_PHASE_RATE,
  breatheWave,
  clamp01,
  damp,
  facingYaw,
  jumpAirRatio,
  turnYaw,
  walkPhase,
} from './animMath'
import { getIdentityLook, resolveIdentityFor, type HumanoidIdentity } from './identity'
import { box, capsule, cylinder, mixHex, noCastShadow, shadeHex, sphere } from './geometry'
import { buildGear } from './gear'
import type {
  ActorMotionState,
  ActorRig,
  ActorRigDesc,
  HumanoidNodes,
  RigMaterials,
} from './types'

const TAU = Math.PI * 2

// Skeleton heights (tile units). The figure stands with soles at y ~= 0.
const HIP_Y = 0.9
const TORSO_Y = 0.03 // torso pivot relative to hips (waist)
const HEAD_Y = 0.62 // head pivot relative to torso
const SHOULDER_Y = 0.48
const SHOULDER_X = 0.235
const HIP_X = 0.115

function createMaterials(ctx: ModelContext, color: number, identity: HumanoidIdentity): RigMaterials {
  const m = ctx.materials
  const p = getIdentityLook(identity).palette
  return {
    primary: m.colored(color, { roughness: 0.62, metalness: 0.12 }),
    primaryDeep: m.colored(shadeHex(color, 0.7), { roughness: 0.72, metalness: 0.1 }),
    primarySoft: m.colored(mixHex(color, 0xffffff, 0.26), { roughness: 0.78, metalness: 0.04 }),
    coatIdentity: m.colored(p.coat, { roughness: 0.82 }),
    coatIdentityDark: m.colored(p.coatDark, { roughness: 0.88 }),
    fabric: m.colored(p.under, { roughness: 0.92 }),
    fabricDeep: m.colored(p.underDark, { roughness: 0.95 }),
    pants: m.colored(p.pants, { roughness: 0.9 }),
    pantsDeep: m.colored(p.pantsDark, { roughness: 0.95 }),
    boots: m.colored(p.boots, { roughness: 0.68, metalness: 0.08 }),
    bootsDeep: m.colored(p.bootsDark, { roughness: 0.74 }),
    bootsLight: m.colored(p.bootsLight, { roughness: 0.6 }),
    leather: m.colored(0x6b4630, { roughness: 0.82 }),
    skin: m.colored(p.skin, { roughness: 0.62 }),
    skinDeep: m.colored(p.skinShadow, { roughness: 0.68 }),
    hair: m.colored(p.hair, { roughness: 0.55, metalness: 0.04 }),
    hairDeep: m.colored(p.hairDark, { roughness: 0.6 }),
    hairLight: m.colored(p.hairLight, { roughness: 0.5 }),
    metal: m.colored(0x9aa7b5, { roughness: 0.32, metalness: 0.85 }),
    metalDeep: m.colored(0x39415a, { roughness: 0.45, metalness: 0.75 }),
    ceramic: m.colored(p.hairLight, { roughness: 0.34, metalness: 0.16 }),
    cream: m.colored(p.underLight, { roughness: 0.92 }),
    eye: m.colored(p.eye, { roughness: 0.25, metalness: 0.1 }),
    accent: m.colored(p.accent, { roughness: 0.5, metalness: 0.1 }),
    glow: m.standard({
      color: 0x0c1418,
      emissive: p.accent,
      emissiveIntensity: 2.1,
      roughness: 0.4,
    }),
    visor: m.standard({
      color: 0x101820,
      emissive: p.accent,
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.7,
    }),
    ring: m.standard({
      color: 0x0a1a18,
      emissive: color,
      emissiveIntensity: 1.7,
      roughness: 0.4,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    }),
    blob: m.standard({
      color: 0x140e1e,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  }
}

interface LegRig {
  pivot: THREE.Group
  knee: THREE.Group
}

function buildLeg(mats: RigMaterials, side: -1 | 1): LegRig {
  const pivot = new THREE.Group()
  pivot.position.set(side * HIP_X, -0.05, 0)

  // Thigh.
  pivot.add(capsule(0.085, 0.22, mats.pants, 0, -0.19, 0))
  pivot.add(box(.052,.13,.114,mats.pantsDeep,side*.075,-.21,0))
  pivot.add(box(.058,.034,.12,mats.leather,side*.079,-.166,0))

  // Knee pivot + pad.
  const knee = new THREE.Group()
  knee.name = side < 0 ? 'kneeL' : 'kneeR'
  knee.position.set(0, -0.38, 0)
  knee.add(box(0.13, 0.1, 0.1, mats.primaryDeep, 0, -0.01, 0.035))
  // Shin.
  knee.add(capsule(0.068, 0.24, mats.pants, 0, -0.19, 0))
  // Boot + sole + toe.
  knee.add(cylinder(.079,.088,.181,12,mats.boots,0,-.331,0))
  knee.add(cylinder(.083,.084,.026,12,mats.leather,0,-.255,0))
  const toe = sphere(.086,mats.boots,0,-.385,.084,12,8)
  toe.scale.set(.98,.76,1.42)
  knee.add(toe)
  for(let i=0;i<3;i++) knee.add(box(.091,.012,.014,mats.fabricDeep,0,-.289-i*.018,.082+i*.017))
  knee.add(box(0.17, 0.05, 0.309, mats.bootsDeep, 0, -0.44, 0.045))
  pivot.add(knee)
  return { pivot, knee }
}

interface ArmRig {
  pivot: THREE.Group
  elbow: THREE.Group
}

function buildArm(mats: RigMaterials, handMaterial: THREE.Material, side: -1 | 1): ArmRig {
  const pivot = new THREE.Group()
  pivot.position.set(side * SHOULDER_X, SHOULDER_Y, 0)

  // Shoulder cap + upper arm.
  pivot.add(sphere(0.082, mats.primaryDeep, 0, 0.01, 0))
  pivot.add(capsule(0.06, 0.18, mats.primary, 0, -0.15, 0))

  // Elbow pivot.
  const elbow = new THREE.Group()
  elbow.name = side < 0 ? 'elbowL' : 'elbowR'
  elbow.position.set(0, -0.29, 0)
  elbow.add(capsule(0.052, 0.18, mats.primary, 0, -0.14, 0))
  elbow.add(cylinder(0.058, 0.058, 0.05, 10, mats.fabricDeep, 0, -0.26, 0))
  const palm = sphere(.049,handMaterial,0,-.314,0,10,8)
  palm.scale.set(.73,1.12,1)
  elbow.add(palm,sphere(.022,handMaterial,-side*.026,-.332,.036,8,6))
  for(let i=0;i<4;i++) {
    const finger = sphere(.013,handMaterial,-side*.009,-.358+.003*Math.abs(i-2),i*.022-.033,7,5)
    finger.scale.set(1,2.2,1)
    finger.rotation.z = -side*.27
    elbow.add(finger)
  }
  pivot.add(elbow)
  return { pivot, elbow }
}

export function createHumanoid(desc: ActorRigDesc, ctx: ModelContext): ActorRig {
  const resolved = resolveIdentityFor(desc.kind, desc.roleId, false)
  const identity: HumanoidIdentity = desc.identity ?? resolved.identity
  const color = desc.color
  const look = getIdentityLook(identity)
  const mats = createMaterials(ctx, color, identity)

  const actorId = desc.actorId ?? `humanoid:${identity}`

  // ---- Root / motion / build hierarchy -----------------------------------
  const root = new THREE.Group()
  root.name = `actor:${actorId}`
  root.scale.setScalar(desc.scale ?? 1)

  const motion = new THREE.Group()
  motion.name = 'motion'
  root.add(motion)

  // Raw skeleton measures ~1.82 units; the sprite identity is ~27px/16px per
  // tile ~= 1.7 units, so normalize the whole build by 0.95 (body-type
  // multipliers compose on X/Z only). The tiny Y lift keeps the slightly
  // bent idle soles clear of the ground plane.
  const HEIGHT_SCALE = 0.95
  const build = new THREE.Group()
  build.name = 'build'
  build.position.y = 0.012
  if (look.build === 'broad') {
    build.scale.set(1.08 * HEIGHT_SCALE, HEIGHT_SCALE, 1.06 * HEIGHT_SCALE)
  } else if (look.build === 'slim') {
    build.scale.set(0.94 * HEIGHT_SCALE, HEIGHT_SCALE, 0.96 * HEIGHT_SCALE)
  } else {
    build.scale.setScalar(HEIGHT_SCALE)
  }
  motion.add(build)

  // ---- Ground contact blob + selection ring (stay on the ground) ---------
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), mats.blob)
  blob.name = 'contactShadow'
  blob.rotation.x = -Math.PI / 2
  blob.position.y = 0.03
  blob.renderOrder = 1
  noCastShadow(blob)
  root.add(blob)

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.64, 40), mats.ring)
  ring.name = 'selectionRing'
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.045
  ring.renderOrder = 2
  ring.visible = desc.selected ?? false
  noCastShadow(ring)
  root.add(ring)

  // ---- Hips + pelvis ------------------------------------------------------
  const hips = new THREE.Group()
  hips.name = 'hips'
  hips.position.set(0, HIP_Y, 0)
  build.add(hips)

  hips.add(box(0.34, 0.18, 0.22, mats.pantsDeep, 0, -0.02, 0))
  hips.add(box(0.36, 0.07, 0.24, mats.bootsDeep, 0, 0.075, 0))
  hips.add(box(0.07, 0.05, 0.025, mats.metal, 0, 0.075, 0.125))

  // ---- Legs ---------------------------------------------------------------
  const legL = buildLeg(mats, -1)
  legL.pivot.name = 'legL'
  const legR = buildLeg(mats, 1)
  legR.pivot.name = 'legR'
  hips.add(legL.pivot, legR.pivot)

  // ---- Torso (waist pivot) ------------------------------------------------
  const torso = new THREE.Group()
  torso.name = 'torso'
  torso.position.set(0, TORSO_Y, 0)
  hips.add(torso)

  const chest = cylinder(0.205, 0.165, 0.54, 16, mats.primary, 0, 0.27, 0)
  chest.name = 'coat'
  torso.add(chest)

  // Neck.
  torso.add(cylinder(0.055, 0.062, 0.12, 12, mats.skin, 0, 0.57, 0))

  // ---- Head ---------------------------------------------------------------
  const head = new THREE.Group()
  head.name = 'head'
  head.position.set(0, HEAD_Y, 0)
  torso.add(head)

  const [width, arch, spacing, period, glance, tilt] = features[identity]
  const skull = sphere(0.16, mats.skin, 0, 0.08, 0, 18, 14)
  skull.scale.set(0.92, 1.06, 0.96)
  head.add(skull)
  // Eyes + nose + ears (headwear/visor may cover the eyes).
  const eyeL = sphere(0.021, mats.eye, -spacing, 0.085, 0.142, 10, 8)
  eyeL.name = 'eyeL'
  const eyeR = sphere(0.021, mats.eye, spacing, 0.085, 0.142, 10, 8)
  eyeR.name = 'eyeR'
  head.add(eyeL, eyeR)
  const wide = identity === 'kael' || identity === 'tobin'
  const jaw = sphere(.113, mats.skin, 0, .027, .019, 16, 10)
  jaw.scale.set(width, .93, 1.12)
  head.add(jaw)
  const lip = sphere(.033, mats.skinDeep, 0, .003, .139, 12, 8)
  lip.scale.set(wide ? 1.2 : .95, .19, .23)
  head.add(lip)
  for (const side of [-1, 1]) {
    const brow = sphere(.036, mats.hairDeep, side*spacing, .12, .133, 10, 6)
    brow.scale.set(1, .23, .28)
    brow.rotation.z = side * arch
    head.add(brow)
    const strap = box(.038, .45, .023, mats.leather, side*.119, .27, .146)
    strap.rotation.z = side * -.13
    torso.add(strap, box(.05,.037,.026,mats.metal,side*.12,.3,.16))
  }
  head.add(sphere(0.02, mats.skinDeep, 0, 0.04, 0.15, 10, 8))
  const earL = sphere(0.03, mats.skin, -0.15, 0.08, 0, 10, 8)
  earL.scale.set(0.6, 1, 0.8)
  const earR = sphere(0.03, mats.skin, 0.15, 0.08, 0, 10, 8)
  earR.scale.set(0.6, 1, 0.8)
  head.add(earL, earR)

  // ---- Arms ---------------------------------------------------------------
  // Kael wears work gloves, Nova has synthetic hand covers; others show skin.
  const handMaterial = identity === 'kael' ? mats.boots : identity === 'nova' ? mats.fabric : mats.skin
  const armL = buildArm(mats, handMaterial, -1)
  armL.pivot.name = 'armL'
  const armR = buildArm(mats, handMaterial, 1)
  armR.pivot.name = 'armR'
  torso.add(armL.pivot, armR.pivot)

  // ---- Identity outfit / hair / gear -------------------------------------
  const nodes: HumanoidNodes = {
    hips,
    torso,
    head,
    armL: armL.pivot,
    armR: armR.pivot,
    legL: legL.pivot,
    legR: legR.pivot,
  }
  buildGear({ look, mats, nodes })
  tailor({ look, mats, nodes })

  // ---- Name anchor (~2.1 units) -----------------------------------------
  const nameAnchor = new THREE.Object3D()
  nameAnchor.name = 'nameAnchor'
  nameAnchor.position.set(0, 2.12, 0)
  root.add(nameAnchor)

  const anchors: Record<string, THREE.Object3D> = {
    name: nameAnchor,
    nameAnchor,
    ring,
    selectionRing: ring,
    contactShadow: blob,
  }

  // ---- Animation state ----------------------------------------------------
  // Seed offsets the initial walk phase deterministically.
  const seedPhase = desc.seed != null ? (Math.abs(Math.floor(desc.seed)) % 1000) / 1000 * TAU : 0
  let walkTime = seedPhase / WALK_PHASE_RATE
  let yaw = 0
  let walkWeight = 0
  let landPulse = 0
  let prevAirPx = 0

  function setSelected(selected: boolean): void {
    ring.visible = selected
  }

  function setMotion(motionState: ActorMotionState): void {
    const dt = Number.isFinite(motionState.dt) ? Math.min(0.05, Math.max(0, motionState.dt)) : 0
    const time = Number.isFinite(motionState.time) ? motionState.time : 0
    const air = jumpAirRatio(motionState.airZ)

    // Walk clock advances only while grounded and moving.
    const speed01 = motionState.moving
      ? motionState.moveSpeed !== undefined && motionState.moveSpeed > 0
        ? clamp01(motionState.moveSpeed)
        : 1
      : 0
    if (motionState.moving && air < 0.9) {
      walkTime += dt * (0.75 + 0.25 * speed01)
    }
    const phase = walkPhase(walkTime)
    const wave = Math.sin(phase)

    // Facing: shortest-arc exponential turn.
    yaw = turnYaw(yaw, facingYaw(motionState.facing), TURN_LAMBDA, dt)
    root.rotation.y = yaw

    // Locomotion blend (smooth start/stop).
    walkWeight = damp(walkWeight, motionState.moving ? 1 : 0, POSE_LAMBDA, dt)

    // Landing squash trigger (air height is simulation pixels).
    if (prevAirPx > 6 && motionState.airZ <= 0.001) landPulse = 1
    prevAirPx = Math.max(0, Number.isFinite(motionState.airZ) ? motionState.airZ : 0)
    landPulse = Math.max(0, landPulse - dt * 3)

    // Vertical: faithful pixel->unit jump lift + walk bob on the inner group.
    const jumpLift = pxToU(Math.max(0, motionState.airZ))
    const bob = Math.abs(wave) * 0.045 * walkWeight
    motion.position.y = jumpLift + bob
    motion.scale.set(1 + landPulse * 0.1, 1 - landPulse * 0.16, 1 + landPulse * 0.1)

    // ---- Legs: opposite-phase swing + airborne tuck ----
    const legSwing = wave * 0.7 * walkWeight
    const tuck = air
    legL.pivot.rotation.x = -legSwing * (1 - 0.55 * tuck) - 0.95 * tuck
    legR.pivot.rotation.x = legSwing * (1 - 0.55 * tuck) - 0.95 * tuck
    legL.knee.rotation.x = 0.06 + walkWeight * 0.62 * Math.max(0, wave) + 1.1 * tuck
    legR.knee.rotation.x = 0.06 + walkWeight * 0.62 * Math.max(0, -wave) + 1.1 * tuck

    // ---- Arms: counter-swing + jump balance raise ----
    const armSwing = wave * 0.5 * walkWeight
    armL.pivot.rotation.x = armSwing * (1 - 0.5 * tuck) - 0.7 * tuck
    armR.pivot.rotation.x = -armSwing * (1 - 0.5 * tuck) - 0.7 * tuck
    armL.elbow.rotation.x = 0.22 + 0.25 * Math.max(0, -wave) * walkWeight + 0.5 * tuck
    armR.elbow.rotation.x = 0.22 + 0.25 * Math.max(0, wave) * walkWeight + 0.5 * tuck

    // ---- Upper body life: walk lean, breathing, head stabilization ----
    torso.rotation.x = 0.05 * walkWeight + 0.1 * tuck
    torso.position.y = TORSO_Y + breatheWave(time) * 0.004
    chest.scale.y = 1 + breatheWave(time) * 0.012
    const idle = (1-walkWeight)*(1-tuck)
    const blink = Math.max(.08, Math.min(1, Math.abs(time%period-period*.5)*12))
    eyeL.scale.y = eyeR.scale.y = blink*.83
    head.rotation.y = glance*idle*Math.sin(time*5/period)
    head.rotation.z = tilt*idle*.48
    torso.rotation.y = wave*walkWeight*.065
    head.rotation.x = tilt*idle -0.03 * walkWeight - 0.05 * tuck

    // ---- Ground decals react to jump height ----
    const blobScale = 1 - air * 0.45
    blob.scale.setScalar(blobScale)
    mats.blob.opacity = 0.3 * (1 - air * 0.55)

    // ---- Emissive pulse + selection ring pulse ----
    mats.glow.emissiveIntensity = 2.1 * (0.85 + 0.15 * Math.sin(time * 2.3))
    mats.visor.emissiveIntensity = 0.35 + 0.12 * Math.sin(time * 1.7)
    if (ring.visible) {
      ring.scale.setScalar(1 + Math.sin(time * 3.2) * 0.05)
    }
  }

  function dispose(): void {
    root.traverse(o => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
    })
  }

  return {
    root,
    anchors,
    actorId,
    identity,
    nodes,
    nameAnchor,
    ring,
    setMotion,
    setSelected,
    dispose,
  }
}
