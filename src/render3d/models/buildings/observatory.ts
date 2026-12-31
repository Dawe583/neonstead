import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuildingDesc, ModelFactory } from '../../contracts'
import { beacon as beaconUnit, box, cyl, doorUnit, plinth } from './buildingKit'

/**
 * Sky Scanner (observatory) — cylindrical scanner tower with an open
 * shutter dome, a fixed telescope aimed through the dome slit, a rotating
 * scanner dish, an anemometer weather mast and a cyan instrument glow.
 *
 * Identity matched to src/scenes/isoFacilities.ts: slate-blue cylinder
 * (0x4e5f76), lavender band (0xb9a6ff), steel dome (0x6e85a4), cream
 * telescope (0xe8dcc0) and the cyan 0x9ff6dc accent.
 *
 * Origin is the ground centre of the structure tile; the +Z/+X faces are
 * the camera-facing sides (2:1 dimetric camera at south-east).
 */

const PLINTH_W = 5.2
const PLINTH_D = 4.4
const FLOOR_Y = 0.62

const BASE_RT = 1.62
const BASE_RB = 1.8
const BASE_H = 2.5
const BASE_Y = FLOOR_Y + BASE_H / 2
const BASE_TOP = FLOOR_Y + BASE_H // 3.12

const DOME_R = 1.78
const DOME_Y = BASE_TOP
/** Angular half-width of the open dome slit (radians, dome-local phi). */
const SLIT_HALF = 0.42

/** Point on the dome shell; phi=0 maps to local -X in SphereGeometry. */
function domePoint(phi: number, theta: number, r: number): THREE.Vector3 {
  return new THREE.Vector3(
    -r * Math.cos(phi) * Math.sin(theta),
    r * Math.cos(theta),
    r * Math.sin(phi) * Math.sin(theta),
  )
}

/** Cylinder strut aligned between two points. */
function rodBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  segments = 8,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, segments), mat)
  mesh.position.copy(a).add(b).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  return mesh
}

/** Radially seated box around the cylinder; angle 0 faces +Z. */
function radialBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  angle: number,
  radius: number,
  y: number,
): THREE.Mesh {
  const m = box(w, h, d, mat, Math.sin(angle) * radius, y, Math.cos(angle) * radius)
  m.rotation.y = angle
  return m
}

/** Shadow policy: glass/transparent parts opt out via userData.noShadow. */
function applyShadows(root: THREE.Object3D): void {
  root.traverse(o => {
    if (o instanceof THREE.Mesh) {
      if (o.userData.noShadow) {
        o.castShadow = false
        o.receiveShadow = false
      } else {
        o.castShadow = true
        o.receiveShadow = true
      }
    }
  })
}

export const observatoryFactory: ModelFactory<BuildingDesc> = (desc, ctx) => {
  const mats = ctx.materials
  const p = ctx.palette
  const tier = desc.tier ?? 1
  const seed = desc.seed ?? 1
  const root = new THREE.Group()
  root.name = `observatory-t${tier}`
  const anchors: Record<string, THREE.Object3D> = {}
  // Holds the cyan instrument/window glow meshes; also the light-attach anchor.
  const glowGroup = new THREE.Group()
  glowGroup.name = 'observatory-glow'
  root.add(glowGroup)

  // ---- Materials (identity colours from the baked iso sprite) ----
  const baseMat = mats.colored(0x4e5f76, { roughness: 0.62, metalness: 0.28 })
  const baseDark = mats.colored(0x3a495c, { roughness: 0.66, metalness: 0.34 })
  const trimMat = mats.colored(0x2f3a4d, { roughness: 0.45, metalness: 0.72 })
  const lavenderMat = mats.colored(0xb9a6ff, {
    roughness: 0.4,
    metalness: 0.35,
    emissive: new THREE.Color(0x4a3a8a),
    emissiveIntensity: 0.35,
  })
  const domeMat = mats.standard({
    color: 0x6e85a4,
    roughness: 0.34,
    metalness: 0.58,
    side: THREE.DoubleSide,
  })
  const shutterMat = mats.standard({
    color: 0x8298b8,
    roughness: 0.4,
    metalness: 0.5,
    side: THREE.DoubleSide,
  })
  const creamMat = mats.colored(0xe8dcc0, { roughness: 0.42, metalness: 0.25 })
  const dishMat = mats.colored(0xd9e6ee, { roughness: 0.32, metalness: 0.62, side: THREE.DoubleSide })
  const cyanGlowMat = mats.standard({
    color: 0x0e2a33,
    emissive: new THREE.Color(p.cyan),
    emissiveIntensity: 1.7,
    roughness: 0.25,
  })
  const lensMat = mats.standard({
    color: 0x0a2028,
    emissive: new THREE.Color(0x9ff6dc),
    emissiveIntensity: 2.4,
    roughness: 0.15,
    metalness: 0.2,
  })
  const concreteMat = mats.colored(0x6f675c, { roughness: 0.95 })

  // ---- Plinth (shared kit language) ----
  plinth(root, mats, PLINTH_W, PLINTH_D)

  // ---- Cylindrical tower ----
  root.add(cyl(BASE_RT, BASE_RB, BASE_H, 32, baseMat, 0, BASE_Y, 0))
  // Foot + crown rings.
  root.add(cyl(1.84, 1.88, 0.22, 32, baseDark, 0, FLOOR_Y + 0.11, 0))
  root.add(cyl(1.88, 1.8, 0.24, 32, trimMat, 0, BASE_TOP - 0.1, 0))
  // Lavender identity band.
  root.add(cyl(1.81, 1.81, 0.16, 32, lavenderMat, 0, 2.32, 0))
  // Cyan instrument slit band near the crown.
  const slitBand = cyl(1.7, 1.72, 0.3, 32, cyanGlowMat, 0, 2.74, 0)
  slitBand.userData.noShadow = true
  glowGroup.add(slitBand)

  // Radial instrument windows (skip the door sector at angle 0).
  const windowCount = tier >= 3 ? 12 : tier === 2 ? 10 : 8
  for (let i = 0; i < windowCount; i++) {
    const a = (i / windowCount) * Math.PI * 2
    let d = Math.abs(a)
    if (d > Math.PI) d = Math.PI * 2 - d
    if (d < 0.52) continue
    const win = radialBox(0.46, 0.52, 0.08, cyanGlowMat, a, 1.8, 2.02)
    win.userData.noShadow = true
    glowGroup.add(win)
    root.add(radialBox(0.58, 0.64, 0.05, trimMat, a, 1.77, 2.02))
  }

  // ---- Door on the camera-facing +Z side ----
  const door = doorUnit(mats, 1.0, 1.9)
  door.group.position.set(0, FLOOR_Y, 1.79)
  root.add(door.group)
  anchors.door = door.anchor
  root.add(box(1.5, 0.24, 0.55, concreteMat, 0, 0.12, 2.72))

  // ---- Open slit dome + telescope (one rotated assembly) ----
  const domeGroup = new THREE.Group()
  domeGroup.position.set(0, DOME_Y, 0)
  // Aim the slit (dome-local phi 0 = -X) toward the camera-facing +Z side.
  domeGroup.rotation.y = Math.PI / 2
  root.add(domeGroup)

  domeGroup.add(cyl(1.92, 1.84, 0.28, 36, trimMat, 0, 0.14, 0))

  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(DOME_R, 40, 20, SLIT_HALF, Math.PI * 2 - SLIT_HALF * 2, 0, Math.PI / 2),
    domeMat,
  )
  shell.position.y = 0.26
  domeGroup.add(shell)

  // Slid-open shutter panels parked beside the slit.
  for (const start of [SLIT_HALF, Math.PI * 2 - SLIT_HALF - 0.52]) {
    const panel = new THREE.Mesh(
      new THREE.SphereGeometry(DOME_R + 0.045, 20, 10, start, 0.52, 0.12, Math.PI / 2 - 0.12),
      shutterMat,
    )
    panel.position.y = 0.26
    domeGroup.add(panel)
  }

  // Meridian ribs (skip the open slit sector).
  const ribCount = tier >= 2 ? 10 : 6
  for (let i = 0; i < ribCount; i++) {
    const phi = (i / ribCount) * Math.PI * 2
    let d = Math.abs(phi)
    if (d > Math.PI) d = Math.PI * 2 - d
    if (d < SLIT_HALF + 0.12) continue
    const a = domePoint(phi, 0.16, DOME_R + 0.015)
    const b = domePoint(phi, 1.5, DOME_R + 0.015)
    a.y += 0.26
    b.y += 0.26
    domeGroup.add(rodBetween(a, b, 0.028, trimMat, 6))
  }
  // Bright slit edge rails.
  for (const phi of [SLIT_HALF, -SLIT_HALF]) {
    const a = domePoint(phi, 0.1, DOME_R + 0.03)
    const b = domePoint(phi, 1.55, DOME_R + 0.03)
    a.y += 0.26
    b.y += 0.26
    domeGroup.add(rodBetween(a, b, 0.045, creamMat, 8))
  }

  // Telescope: pedestal + yoke + barrel aimed out through the slit.
  domeGroup.add(cyl(0.2, 0.26, 0.5, 14, trimMat, 0, 0.5, 0))
  domeGroup.add(box(0.5, 0.34, 0.42, baseDark, 0, 0.82, 0))
  const pivot = new THREE.Vector3(0, 1.02, 0)
  const aim = new THREE.Vector3(-0.62, 0.78, 0).normalize()
  const breech = pivot.clone().addScaledVector(aim, -0.55)
  const objective = pivot.clone().addScaledVector(aim, 1.25)
  domeGroup.add(rodBetween(breech, objective, 0.15, creamMat, 18))
  const housingBack = objective.clone().addScaledVector(aim, -0.22)
  const housingFront = objective.clone().addScaledVector(aim, 0.12)
  domeGroup.add(rodBetween(housingBack, housingFront, 0.22, trimMat, 18))
  const lensFront = objective.clone().addScaledVector(aim, 0.14)
  const lensBack = objective.clone().addScaledVector(aim, 0.08)
  const lens = rodBetween(lensBack, lensFront, 0.17, lensMat, 20)
  lens.userData.noShadow = true
  domeGroup.add(lens)
  const eyeBack = breech.clone().addScaledVector(aim, -0.18)
  const eyeFront = breech.clone().addScaledVector(aim, 0.02)
  domeGroup.add(rodBetween(eyeBack, eyeFront, 0.09, trimMat, 12))

  // ---- Rotating scanner dish on the east plinth corner ----
  const dishX = 2.15
  const dishZ = -1.55
  root.add(box(0.72, 0.3, 0.72, baseDark, dishX, FLOOR_Y + 0.15, dishZ))
  root.add(cyl(0.07, 0.11, 1.55, 10, trimMat, dishX, FLOOR_Y + 0.3 + 0.775, dishZ))
  const dishYaw = new THREE.Group()
  dishYaw.position.set(dishX, FLOOR_Y + 0.3 + 1.55, dishZ)
  root.add(dishYaw)
  const dishTilt = new THREE.Group()
  dishTilt.rotation.x = 0.62
  dishYaw.add(dishTilt)
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.16, 0.32, 26, 1, true), dishMat)
  bowl.position.y = 0.05
  dishTilt.add(bowl)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 8, 28), trimMat)
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.21
  dishTilt.add(rim)
  dishTilt.add(rodBetween(new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0, 0.58, 0), 0.03, trimMat, 8))
  const feed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), cyanGlowMat)
  feed.position.y = 0.6
  feed.userData.noShadow = true
  dishTilt.add(feed)
  anchors.dish = dishYaw

  // ---- Weather mast (anemometer + vane + rain gauge), west corner ----
  const wx = -2.15
  const wz = -1.55
  root.add(cyl(0.06, 0.09, 2.1, 10, trimMat, wx, FLOOR_Y + 1.05, wz))
  const cups = new THREE.Group()
  cups.position.set(wx, FLOOR_Y + 2.12, wz)
  root.add(cups)
  cups.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), trimMat))
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2
    const end = new THREE.Vector3(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34)
    cups.add(rodBetween(new THREE.Vector3(0, 0, 0), end, 0.022, trimMat, 6))
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), creamMat)
    cup.position.copy(end)
    cups.add(cup)
  }
  // Wind vane arrow just below the cups.
  root.add(rodBetween(new THREE.Vector3(wx, FLOOR_Y + 1.78, wz), new THREE.Vector3(wx + 0.42, FLOOR_Y + 1.78, wz), 0.025, trimMat, 6))
  const vaneHead = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 8), trimMat)
  vaneHead.rotation.z = -Math.PI / 2
  vaneHead.position.set(wx + 0.5, FLOOR_Y + 1.78, wz)
  root.add(vaneHead)
  // Rain gauge on a bracket.
  root.add(box(0.06, 0.06, 0.3, trimMat, wx + 0.22, FLOOR_Y + 1.2, wz))
  root.add(cyl(0.12, 0.1, 0.46, 14, dishMat, wx + 0.34, FLOOR_Y + 1.2, wz + 0.12))

  // ---- Apex beacon (cyan, matches the tier-III iso dot) ----
  const beacon = beaconUnit(mats, 0x9ff6dc, 0.85)
  beacon.group.position.set(0, BASE_TOP + DOME_R - 0.05, 0)
  root.add(beacon.group)
  const beaconAnchor = new THREE.Object3D()
  beaconAnchor.position.set(0, BASE_TOP + DOME_R + 0.95, 0)
  root.add(beaconAnchor)
  anchors.beacon = beaconAnchor

  // ---- Tier II: exterior equipment rack + conduit run ----
  if (tier >= 2) {
    root.add(box(0.95, 1.05, 0.55, baseDark, 0, FLOOR_Y + 0.525, -2.12))
    root.add(box(0.8, 0.12, 0.06, cyanGlowMat, 0, FLOOR_Y + 0.85, -1.83))
    root.add(box(0.8, 0.12, 0.06, lavenderMat, 0, FLOOR_Y + 0.62, -1.83))
    const conduit = cyl(0.07, 0.07, 2.6, 10, trimMat, -1.2, FLOOR_Y + 0.18, -2.12)
    conduit.rotation.z = Math.PI / 2
    root.add(conduit)
    // Phased-array panel on its own pole.
    root.add(cyl(0.05, 0.07, 1.5, 8, trimMat, -1.35, FLOOR_Y + 0.75, -2.0))
    const arrayPanel = box(0.9, 0.7, 0.08, baseMat, -1.35, FLOOR_Y + 1.65, -2.0)
    arrayPanel.rotation.x = -0.35
    root.add(arrayPanel)
    for (let i = -1; i <= 1; i++) {
      const stripe = box(0.7, 0.05, 0.03, cyanGlowMat, -1.35, FLOOR_Y + 1.55 + i * 0.18, -1.94)
      stripe.rotation.x = -0.35
      root.add(stripe)
    }
  }

  // ---- Tier III: side instrument annex with its own cyan slit ----
  if (tier >= 3) {
    root.add(box(1.15, 1.25, 1.15, baseMat, 2.22, FLOOR_Y + 0.625, 1.0))
    root.add(box(1.25, 0.12, 1.25, trimMat, 2.22, FLOOR_Y + 1.29, 1.0))
    const annexWin = box(0.06, 0.5, 0.62, cyanGlowMat, 2.81, FLOOR_Y + 0.78, 1.0)
    annexWin.userData.noShadow = true
    glowGroup.add(annexWin)
    root.add(box(0.08, 0.62, 0.74, trimMat, 2.78, FLOOR_Y + 0.78, 1.0))
    const annexHatch = box(0.5, 0.9, 0.08, baseDark, 2.22, FLOOR_Y + 0.45, 1.59)
    root.add(annexHatch)
  }

  // ---- Glow + label anchors (name plates / floating markers) ----
  anchors.glow = glowGroup
  const label = new THREE.Object3D()
  label.position.set(0, BASE_TOP + DOME_R + 1.15, 0)
  root.add(label)
  anchors.label = label

  applyShadows(root)

  return {
    root,
    anchors,
    update: (_dt, t) => {
      // Continuous scanner sweep.
      dishYaw.rotation.y = t * 0.55 + seed * 0.013
      // Fast anemometer cups.
      cups.rotation.y = t * 3.4
      // Breathing beacon + instrument band.
      beacon.mat.emissiveIntensity = 1.7 + Math.sin(t * 3.1 + seed) * 0.9
      cyanGlowMat.emissiveIntensity = 1.5 + Math.sin(t * 2.2 + seed * 0.3) * 0.35
      lensMat.emissiveIntensity = 2.2 + Math.sin(t * 4.0) * 0.5
    },
  }
}

registerModel('building:observatory', observatoryFactory)
