import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuildingDesc, ModelFactory } from '../../contracts'
import { box, doorUnit } from './buildingKit'

/**
 * Maglev Station — raised platform with a cyan-lit guideway edge, arched
 * glass canopy on columns, hanging station sign, ticket booth (door),
 * benches and a signal beacon.
 *
 * Identity matched to src/scenes/isoFacilities.ts: indigo platform
 * (0x424a62 / 0x30364a), teal glass canopy (0x5ea6b8 / 0x9fdcff) and the
 * signature 0x7fe6d0 illuminated guide stripe; tier III adds the pink
 * 0xff8fc7 accent from the baked sprite.
 *
 * Coordinate note for L13: the modeled guideway edge runs along X on the
 * camera-facing +Z side (the side carrying the baked sprite's stripe).
 * The simulation rail (src/systems/maglev.ts WAYPOINTS) runs east-west at
 * tile row y=31 while this structure sits at (34,32), i.e. ~1 tile to the
 * north (-Z) of the model origin; the orchestrator/L13 reconcile final
 * rail placement. The `guideway` anchor marks this station's edge beam.
 */

const PLATFORM_TOP = 0.66
const SPRING_Y = 2.72
const CANOPY_R = 1.95
const CANOPY_L = 6.5

/** Shadow policy: emissive strips/glass opt out via userData.noShadow. */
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

export const maglevFactory: ModelFactory<BuildingDesc> = (desc, ctx) => {
  const mats = ctx.materials
  const p = ctx.palette
  const tier = desc.tier ?? 1
  const seed = desc.seed ?? 1
  const root = new THREE.Group()
  root.name = `maglev-t${tier}`
  const anchors: Record<string, THREE.Object3D> = {}

  // ---- Materials ----
  const baseMat = mats.colored(0x424a62, { roughness: 0.9, metalness: 0.12 })
  const slabMat = mats.colored(0x5a6480, { roughness: 0.82, metalness: 0.18 })
  const copingMat = mats.colored(0x8d97b5, { roughness: 0.6, metalness: 0.35 })
  const fasciaMat = mats.colored(0x30364a, { roughness: 0.55, metalness: 0.55 })
  const beamMat = mats.colored(0x3a415a, { roughness: 0.6, metalness: 0.5 })
  const columnMat = mats.colored(0x39415a, { roughness: 0.45, metalness: 0.72 })
  const boothMat = mats.colored(0x4a526e, { roughness: 0.62, metalness: 0.3 })
  const woodMat = mats.colored(p.wood, { roughness: 0.78 })
  const canopyMat = mats.standard({
    color: 0x8fd4e6,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const stripMat = mats.standard({
    color: 0x0c2c33,
    emissive: new THREE.Color(p.cyan),
    emissiveIntensity: 2.0,
    roughness: 0.3,
  })
  const pinkMat = mats.standard({
    color: 0x33101f,
    emissive: new THREE.Color(p.neonPink),
    emissiveIntensity: 1.8,
    roughness: 0.35,
  })
  const studMat = mats.colored(p.gold, { roughness: 0.5, metalness: 0.3 })
  const signFaceMat = mats.standard({
    color: 0x10202e,
    emissive: new THREE.Color(0x123a44),
    emissiveIntensity: 0.7,
    roughness: 0.4,
    metalness: 0.3,
  })

  // ---- Raised platform ----
  root.add(box(6.7, 0.5, 4.5, baseMat, 0, 0.25, 0))
  root.add(box(6.5, 0.16, 4.3, slabMat, 0, 0.58, 0))
  // Front (+Z) coping and fascia.
  root.add(box(6.55, 0.12, 0.2, copingMat, 0, PLATFORM_TOP, 2.1))
  root.add(box(6.7, 0.42, 0.22, fasciaMat, 0, 0.42, 2.28))

  // ---- Guideway edge beam + cyan guide stripe (station edge only; L13 owns the line) ----
  root.add(box(6.9, 0.35, 0.6, beamMat, 0, 0.5, 2.66))
  for (const x of [-2.6, 0, 2.6]) {
    root.add(box(0.4, 0.34, 0.5, baseMat, x, 0.17, 2.66))
  }
  const edgeStripe = box(6.5, 0.09, 0.04, stripMat, 0, 0.48, 2.4)
  edgeStripe.userData.noShadow = true
  root.add(edgeStripe)
  const topInlay = box(6.3, 0.03, 0.1, stripMat, 0, PLATFORM_TOP + 0.015, 2.0)
  topInlay.userData.noShadow = true
  root.add(topInlay)
  const beamStripe = box(6.7, 0.08, 0.04, stripMat, 0, 0.52, 2.98)
  beamStripe.userData.noShadow = true
  root.add(beamStripe)
  const guideway = new THREE.Object3D()
  guideway.position.set(0, 0.72, 2.66)
  root.add(guideway)
  anchors.guideway = guideway

  // Tactile edge studs (instanced).
  const studCount = 22
  const studs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.03, 0.1), studMat, studCount)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < studCount; i++) {
    dummy.position.set(-2.94 + (i * 5.88) / (studCount - 1), PLATFORM_TOP + 0.015, 1.82)
    dummy.updateMatrix()
    studs.setMatrixAt(i, dummy.matrix)
  }
  studs.instanceMatrix.needsUpdate = true
  studs.receiveShadow = true
  studs.castShadow = true
  root.add(studs)

  // ---- Canopy columns ----
  const columnXs = tier >= 2 ? [-2.8, 0, 2.8] : [-2.8, 2.8]
  for (const x of columnXs) {
    for (const z of [-1.7, 1.7]) {
      root.add(box(0.3, 0.12, 0.3, columnMat, x, PLATFORM_TOP + 0.06, z))
      root.add(box(0.16, SPRING_Y - PLATFORM_TOP, 0.16, columnMat, x, (SPRING_Y + PLATFORM_TOP) / 2, z))
    }
  }

  // ---- Arched glass canopy (barrel vault along X, same language as habitat) ----
  const canopyGeo = new THREE.CylinderGeometry(CANOPY_R, CANOPY_R, CANOPY_L, 32, 1, true, 0, Math.PI)
  canopyGeo.rotateZ(Math.PI / 2)
  const canopy = new THREE.Mesh(canopyGeo, canopyMat)
  canopy.position.y = SPRING_Y
  canopy.userData.noShadow = true
  root.add(canopy)
  // Glass gable ends.
  const gableGeo = new THREE.CircleGeometry(CANOPY_R, 28, 0, Math.PI)
  for (const x of [-CANOPY_L / 2, CANOPY_L / 2]) {
    const gable = new THREE.Mesh(gableGeo, canopyMat)
    gable.rotation.y = Math.PI / 2
    gable.position.set(x, SPRING_Y, 0)
    gable.userData.noShadow = true
    root.add(gable)
  }
  // Vault ribs.
  const ribCount = tier >= 2 ? 7 : 5
  for (let i = 0; i < ribCount; i++) {
    const x = -CANOPY_L / 2 + 0.35 + (i * (CANOPY_L - 0.7)) / Math.max(1, ribCount - 1)
    const rib = new THREE.Mesh(new THREE.TorusGeometry(CANOPY_R + 0.02, 0.04, 6, 26, Math.PI), columnMat)
    rib.rotation.y = Math.PI / 2
    rib.position.set(x, SPRING_Y, 0)
    root.add(rib)
  }
  // Eave beams.
  for (const z of [-CANOPY_R, CANOPY_R]) {
    root.add(box(CANOPY_L + 0.1, 0.12, 0.12, columnMat, 0, SPRING_Y, z))
  }

  // ---- Cyan canopy strip lights (glow anchor) ----
  const glowGroup = new THREE.Group()
  glowGroup.name = 'station-glow'
  root.add(glowGroup)
  for (const z of [-1.25, 1.25]) {
    const strip = box(5.6, 0.06, 0.12, stripMat, 0, SPRING_Y - 0.12, z)
    strip.userData.noShadow = true
    glowGroup.add(strip)
  }
  for (const x of [-1.8, 0, 1.8]) {
    const cross = box(0.12, 0.05, 2.5, stripMat, x, SPRING_Y - 0.1, 0)
    cross.userData.noShadow = true
    glowGroup.add(cross)
  }
  anchors.glow = glowGroup

  // ---- Hanging station sign (sways in update); hung from the front eave ----
  const signPivot = new THREE.Group()
  signPivot.position.set(0, SPRING_Y - 0.02, 1.86)
  root.add(signPivot)
  for (const x of [-0.62, 0.62]) {
    signPivot.add(box(0.04, 0.32, 0.04, columnMat, x, -0.16, 0))
  }
  const signBoard = box(1.75, 0.64, 0.12, fasciaMat, 0, -0.56, 0)
  signPivot.add(signBoard)
  const signInset = box(1.55, 0.46, 0.04, signFaceMat, 0, -0.56, 0.07)
  signInset.userData.noShadow = true
  signPivot.add(signInset)
  // Stylized maglev glyph: three car windows + guide line.
  for (let i = -1; i <= 1; i++) {
    const win = box(0.3, 0.16, 0.03, stripMat, i * 0.42, -0.48, 0.1)
    win.userData.noShadow = true
    signPivot.add(win)
  }
  const glyphLine = box(1.2, 0.05, 0.03, stripMat, 0, -0.7, 0.1)
  glyphLine.userData.noShadow = true
  signPivot.add(glyphLine)
  anchors.sign = signPivot

  // ---- Ticket booth / station house with door ----
  const boothX = -2.25
  const boothZ = -0.55
  root.add(box(1.25, 1.85, 1.35, boothMat, boothX, PLATFORM_TOP + 0.925, boothZ))
  root.add(box(1.32, 0.18, 1.42, fasciaMat, boothX, PLATFORM_TOP + 0.09, boothZ))
  root.add(box(1.45, 0.12, 1.55, columnMat, boothX, PLATFORM_TOP + 1.91, boothZ))
  root.add(box(1.5, 0.08, 1.6, fasciaMat, boothX, PLATFORM_TOP + 2.0, boothZ))
  const boothDoor = doorUnit(mats, 0.82, 1.68)
  boothDoor.group.position.set(boothX, PLATFORM_TOP, boothZ + 0.69)
  root.add(boothDoor.group)
  anchors.door = boothDoor.anchor
  // East-facing booth window.
  const boothWin = box(0.06, 0.55, 0.62, stripMat, boothX + 0.64, PLATFORM_TOP + 1.1, boothZ)
  boothWin.userData.noShadow = true
  root.add(boothWin)
  root.add(box(0.08, 0.66, 0.74, columnMat, boothX + 0.62, PLATFORM_TOP + 1.1, boothZ))
  // Door awning.
  const awning = box(1.1, 0.08, 0.5, canopyMat, boothX, PLATFORM_TOP + 1.78, boothZ + 0.92)
  awning.rotation.x = 0.22
  awning.userData.noShadow = true
  root.add(awning)

  // ---- Benches (face the +Z guideway edge) ----
  const makeBench = (x: number, z: number): THREE.Group => {
    const g = new THREE.Group()
    g.position.set(x, PLATFORM_TOP, z)
    g.add(box(1.25, 0.1, 0.42, woodMat, 0, 0.45, 0))
    g.add(box(0.1, 0.42, 0.36, columnMat, -0.5, 0.21, 0))
    g.add(box(0.1, 0.42, 0.36, columnMat, 0.5, 0.21, 0))
    g.add(box(1.25, 0.45, 0.08, woodMat, 0, 0.72, -0.19))
    g.add(box(0.08, 0.5, 0.08, columnMat, -0.52, 0.68, -0.19))
    g.add(box(0.08, 0.5, 0.08, columnMat, 0.52, 0.68, -0.19))
    return g
  }
  root.add(makeBench(0.55, -0.55))
  if (tier >= 2) root.add(makeBench(1.95, -0.55))

  // ---- Platform signal beacon at the east end ----
  const sigX = 3.05
  root.add(box(0.34, 0.2, 0.34, columnMat, sigX, PLATFORM_TOP + 0.1, 0))
  root.add(box(0.1, 1.8, 0.1, columnMat, sigX, PLATFORM_TOP + 1.0, 0))
  root.add(box(0.24, 0.52, 0.18, fasciaMat, sigX, PLATFORM_TOP + 1.95, 0))
  const signalLamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), stripMat)
  signalLamp.position.set(sigX, PLATFORM_TOP + 2.02, 0.1)
  signalLamp.userData.noShadow = true
  root.add(signalLamp)
  const beaconAnchor = new THREE.Object3D()
  beaconAnchor.position.set(sigX, PLATFORM_TOP + 2.35, 0)
  root.add(beaconAnchor)
  anchors.beacon = beaconAnchor

  // ---- Tier II: route timetable board on the west front column ----
  if (tier >= 2) {
    root.add(box(0.72, 0.92, 0.08, fasciaMat, -2.8, 1.72, 1.8))
    root.add(box(0.6, 0.1, 0.03, stripMat, -2.8, 2.02, 1.85))
    for (let i = 0; i < 4; i++) {
      root.add(box(0.5 - (i % 2) * 0.14, 0.05, 0.03, copingMat, -2.84, 1.82 - i * 0.14, 1.85))
    }
  }

  // ---- Tier III: LED departure board + pink canopy accent ----
  if (tier >= 3) {
    root.add(box(1.55, 0.42, 0.1, fasciaMat, -1.85, SPRING_Y - 0.42, 1.55))
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 5; i++) {
        const led = box(0.18, 0.06, 0.03, i === 4 ? pinkMat : stripMat, -2.4 + i * 0.27, SPRING_Y - 0.34 - r * 0.16, 1.61)
        led.userData.noShadow = true
        root.add(led)
      }
    }
    const pinkEdge = box(CANOPY_L - 0.3, 0.06, 0.06, pinkMat, 0, SPRING_Y + 0.06, CANOPY_R + 0.02)
    pinkEdge.userData.noShadow = true
    root.add(pinkEdge)
  }

  // ---- Label anchor ----
  const label = new THREE.Object3D()
  label.position.set(0, SPRING_Y + CANOPY_R + 0.35, 0)
  root.add(label)
  anchors.label = label

  applyShadows(root)

  return {
    root,
    anchors,
    update: (_dt, t) => {
      stripMat.emissiveIntensity = 1.8 + Math.sin(t * 2.6 + seed * 0.05) * 0.5
      pinkMat.emissiveIntensity = 1.6 + Math.sin(t * 3.0 + 1.4) * 0.6
      // Gentle hanging-sign sway.
      signPivot.rotation.x = Math.sin(t * 1.25 + seed * 0.1) * 0.045
      signalLamp.scale.setScalar(1 + Math.sin(t * 4.2) * 0.12)
    },
  }
}

registerModel('building:maglev', maglevFactory)
