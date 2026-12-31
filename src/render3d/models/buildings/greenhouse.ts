import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import { hash01 } from '../../coords'
import type { BuildingDesc, ModelFactory } from '../../contracts'
import { box, plinth } from './buildingKit'

/**
 * Glowhouse (greenhouse) — glass-panel growing bay with a pitched frame
 * roof, hinged roof vents, raised crop rows of instanced biolum plants and
 * warm-teal grow bars.
 *
 * Identity matched to src/scenes/isoFacilities.ts: dark teal base
 * (0x3e5250 / 0x2f403e), mint glass edges (0x9ff6dc / 0xa8f0e0), lush
 * crop green (0x5fa668) and the 0xb6ffda biolum glow. The pitched roof is
 * the 3D realization of the baked glass bay.
 */

const FLOOR_Y = 0.62
const WALL_X = 2.35
const WALL_Z = 1.95
const KNEE_H = 0.5
const KNEE_TOP = FLOOR_Y + KNEE_H // 1.12
const EAVE_Y = 2.55
const RIDGE_Y = 3.55
const ROOF_RUN = 2.15
const ROOF_RISE = RIDGE_Y - EAVE_Y
const ROOF_ANGLE = Math.atan2(ROOF_RISE, ROOF_RUN)
const CROP_ROOT_Y = 1.04

/** Shadow policy: transparent glass opts out via userData.noShadow. */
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

export const greenhouseFactory: ModelFactory<BuildingDesc> = (desc, ctx) => {
  const mats = ctx.materials
  const p = ctx.palette
  const tier = desc.tier ?? 1
  const seed = desc.seed ?? 1
  const root = new THREE.Group()
  root.name = `greenhouse-t${tier}`
  const anchors: Record<string, THREE.Object3D> = {}

  // ---- Materials ----
  const kneeMat = mats.colored(0x3e5250, { roughness: 0.85, metalness: 0.12 })
  const floorMat = mats.colored(0x2f403e, { roughness: 0.95 })
  const bedMat = mats.colored(0x4a3b30, { roughness: 0.9 })
  const soilMat = mats.colored(0x2c2620, { roughness: 1 })
  const frameMat = mats.colored(0x4a7a72, { roughness: 0.42, metalness: 0.62 })
  const frameDark = mats.colored(0x33574f, { roughness: 0.5, metalness: 0.55 })
  const glassMat = mats.standard({
    color: 0xa8f0e0,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const glassDoorMat = mats.standard({
    color: 0xc9f5de,
    roughness: 0.1,
    metalness: 0.05,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const leafMat = mats.colored(0x4f8a5b, { roughness: 0.8 })
  const bulbMat = mats.standard({
    color: 0x0c2a22,
    emissive: new THREE.Color(p.foliageBiolume),
    emissiveIntensity: 1.7,
    roughness: 0.3,
  })
  const growMat = mats.standard({
    color: 0x12302c,
    emissive: new THREE.Color(0x8ff0d8),
    emissiveIntensity: 1.5,
    roughness: 0.4,
  })
  const waterMat = mats.colored(0x3a6a72, { roughness: 0.35, metalness: 0.4 })

  // ---- Plinth + interior floor ----
  plinth(root, mats, 5.2, 4.4)
  root.add(box(4.6, 0.08, 3.8, floorMat, 0, FLOOR_Y + 0.04, 0))

  // ---- Low knee walls (segments leave the +X door gap) ----
  const kneeY = FLOOR_Y + KNEE_H / 2
  root.add(box(4.7, KNEE_H, 0.18, kneeMat, 0, kneeY, WALL_Z))
  root.add(box(4.7, KNEE_H, 0.18, kneeMat, 0, kneeY, -WALL_Z))
  root.add(box(0.18, KNEE_H, 3.9, kneeMat, -WALL_X, kneeY, 0))
  for (const z of [-1.275, 1.275]) {
    root.add(box(0.18, KNEE_H, 1.35, kneeMat, WALL_X, kneeY, z))
  }

  // ---- Wall frame: posts + rails ----
  const postH = EAVE_Y - KNEE_TOP
  const postY = KNEE_TOP + postH / 2
  const post = (x: number, z: number) => root.add(box(0.12, postH, 0.12, frameMat, x, postY, z))
  for (const x of [-WALL_X, WALL_X]) {
    for (const z of [-WALL_Z, WALL_Z]) post(x, z)
  }
  post(0, WALL_Z)
  post(0, -WALL_Z)
  post(-WALL_X, 0)
  // Door-frame posts on the +X gable.
  for (const z of [-0.56, 0.56]) post(WALL_X, z)

  // Bottom + eave rails.
  for (const z of [-WALL_Z, WALL_Z]) {
    root.add(box(4.78, 0.1, 0.12, frameDark, 0, KNEE_TOP + 0.02, z))
    root.add(box(4.85, 0.13, 0.15, frameMat, 0, EAVE_Y - 0.02, z))
  }
  root.add(box(0.12, 0.1, 3.9, frameDark, -WALL_X, KNEE_TOP + 0.02, 0))
  root.add(box(0.15, 0.13, 3.95, frameMat, -WALL_X, EAVE_Y - 0.02, 0))
  for (const z of [-1.275, 1.275]) {
    root.add(box(0.12, 0.1, 1.35, frameDark, WALL_X, KNEE_TOP + 0.02, z))
  }
  root.add(box(0.15, 0.13, 3.95, frameMat, WALL_X, EAVE_Y - 0.02, 0))

  // ---- Glass wall panels ----
  const glassPanel = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => {
    const m = box(w, h, d, glassMat, x, y, z)
    m.userData.noShadow = true
    root.add(m)
    return m
  }
  const panelY = (KNEE_TOP + EAVE_Y) / 2
  const panelH = EAVE_Y - KNEE_TOP - 0.12
  // Long sides: two bays each.
  for (const z of [-WALL_Z, WALL_Z]) {
    glassPanel(2.22, panelH, 0.04, -1.16, panelY, z)
    glassPanel(2.22, panelH, 0.04, 1.16, panelY, z)
  }
  // -X gable: one wide panel.
  glassPanel(0.04, panelH, 3.74, -WALL_X, panelY, 0)
  // +X gable: panels flanking the door.
  glassPanel(0.04, panelH, 1.2, WALL_X, panelY, -1.27)
  glassPanel(0.04, panelH, 1.2, WALL_X, panelY, 1.27)

  // ---- Glass door on the +X gable (camera-facing east face) ----
  const doorGroup = new THREE.Group()
  doorGroup.position.set(WALL_X + 0.02, FLOOR_Y, 0)
  doorGroup.rotation.y = Math.PI / 2
  doorGroup.add(box(0.12, 1.85, 0.14, frameMat, -0.52, 0.925, 0))
  doorGroup.add(box(0.12, 1.85, 0.14, frameMat, 0.52, 0.925, 0))
  doorGroup.add(box(1.16, 0.14, 0.14, frameMat, 0, 1.86, 0))
  const doorPane = box(0.9, 1.68, 0.05, glassDoorMat, 0, 0.88, 0)
  doorPane.userData.noShadow = true
  doorGroup.add(doorPane)
  doorGroup.add(box(0.9, 0.1, 0.08, frameDark, 0, 0.1, 0))
  doorGroup.add(box(0.9, 0.08, 0.08, frameDark, 0, 0.95, 0))
  doorGroup.add(box(0.05, 0.2, 0.07, frameMat, 0.34, 0.98, 0.06))
  const doorAnchor = new THREE.Object3D()
  doorAnchor.position.set(0, 1.2, 0.5)
  doorGroup.add(doorAnchor)
  root.add(doorGroup)
  anchors.door = doorAnchor
  // Exterior step.
  root.add(box(0.55, 0.22, 1.35, mats.colored(0x6f675c, { roughness: 0.95 }), WALL_X + 0.32, 0.11, 0))

  // ---- Pitched glass roof ----
  const roofLength = 4.95
  const slopeLen = Math.hypot(ROOF_RUN, ROOF_RISE) + 0.12
  for (const side of [1, -1]) {
    const panel = box(
      roofLength,
      0.05,
      slopeLen,
      glassMat,
      0,
      (EAVE_Y + RIDGE_Y) / 2,
      side * ROOF_RUN * 0.5,
    )
    panel.rotation.x = side * ROOF_ANGLE
    panel.userData.noShadow = true
    root.add(panel)
    // Rafters.
    for (const x of [-2.3, -1.15, 0, 1.15, 2.3]) {
      const rafter = box(0.08, 0.09, slopeLen, frameMat, x, (EAVE_Y + RIDGE_Y) / 2, side * ROOF_RUN * 0.5)
      rafter.rotation.x = side * ROOF_ANGLE
      root.add(rafter)
    }
  }
  // Ridge + eave beams.
  root.add(box(roofLength + 0.1, 0.13, 0.13, frameMat, 0, RIDGE_Y, 0))
  for (const z of [-ROOF_RUN, ROOF_RUN]) {
    root.add(box(roofLength + 0.1, 0.11, 0.11, frameDark, 0, EAVE_Y - 0.02, z))
  }
  // Glass gable triangles.
  const gableShape = new THREE.Shape()
  gableShape.moveTo(-WALL_Z, 0)
  gableShape.lineTo(WALL_Z, 0)
  gableShape.lineTo(0, ROOF_RISE)
  gableShape.closePath()
  const gableGeo = new THREE.ShapeGeometry(gableShape)
  for (const x of [-WALL_X, WALL_X]) {
    const gable = new THREE.Mesh(gableGeo, glassMat)
    gable.rotation.y = Math.PI / 2
    gable.position.set(x, EAVE_Y, 0)
    gable.userData.noShadow = true
    root.add(gable)
  }

  // ---- Hinged roof vents on the camera-facing (+Z) slope ----
  const ventXs = tier >= 3 ? [-1.72, 0.575, 1.72] : tier === 2 ? [-0.575, 0.575] : [0.575]
  for (const vx of ventXs) {
    const vent = new THREE.Group()
    vent.position.set(vx, (EAVE_Y + RIDGE_Y) / 2 + 0.04, ROOF_RUN * 0.5)
    vent.rotation.x = ROOF_ANGLE
    vent.add(box(0.78, 0.05, 0.88, frameDark, 0, 0, 0))
    const lidPivot = new THREE.Group()
    lidPivot.position.set(0, 0.04, -0.42)
    lidPivot.rotation.x = -0.62
    const lid = box(0.7, 0.04, 0.82, glassDoorMat, 0, 0, 0.41)
    lid.userData.noShadow = true
    lidPivot.add(lid)
    lidPivot.add(box(0.12, 0.05, 0.05, frameMat, 0, 0.02, 0.78))
    vent.add(lidPivot)
    root.add(vent)
  }

  // ---- Raised crop beds ----
  const cropRoot = new THREE.Group()
  cropRoot.name = 'crop-rows'
  root.add(cropRoot)
  for (const bedZ of [-0.85, 0.85]) {
    cropRoot.add(box(4.1, 0.3, 1.15, bedMat, 0, FLOOR_Y + 0.23, bedZ))
    cropRoot.add(box(3.92, 0.1, 0.97, soilMat, 0, CROP_ROOT_Y - 0.05, bedZ))
    // Bed end caps.
    cropRoot.add(box(0.1, 0.34, 1.19, frameDark, -2.05, FLOOR_Y + 0.24, bedZ))
    cropRoot.add(box(0.1, 0.34, 1.19, frameDark, 2.05, FLOOR_Y + 0.24, bedZ))
  }

  // ---- Instanced biolum crops (deterministic, no per-frame allocation) ----
  const cols = tier >= 3 ? 7 : tier === 2 ? 6 : 5
  const bulbsPerPlant = tier >= 3 ? 3 : tier === 2 ? 2 : 1
  const leafMatrices: THREE.Matrix4[] = []
  const bulbMatrices: THREE.Matrix4[] = []
  const dummy = new THREE.Object3D()
  const bulbOffsets: ReadonlyArray<readonly [number, number, number]> = [
    [0, 0.36, 0],
    [0.14, 0.27, 0.1],
    [0.04, 0.55, -0.09],
  ]
  for (const bedZ of [-0.85, 0.85]) {
    for (let c = 0; c < cols; c++) {
      const x = -1.65 + (c * 3.3) / Math.max(1, cols - 1)
      for (const row of [-0.28, 0.28]) {
        const z = bedZ + row
        const j = hash01(seed, c * 13 + Math.round((bedZ + 2) * 10), Math.round(row * 100))
        const s = 0.85 + j * 0.4
        dummy.position.set(x, CROP_ROOT_Y + 0.17 * s, z)
        dummy.rotation.set(0, j * Math.PI * 2, 0)
        dummy.scale.setScalar(s)
        dummy.updateMatrix()
        leafMatrices.push(dummy.matrix.clone())
        for (let b = 0; b < bulbsPerPlant; b++) {
          const [ox, oy, oz] = bulbOffsets[b]
          dummy.position.set(x + ox * s, CROP_ROOT_Y + oy * s, z + oz * s)
          const bs = s * (b === 2 ? 0.85 : 1)
          dummy.scale.setScalar(bs)
          dummy.updateMatrix()
          bulbMatrices.push(dummy.matrix.clone())
        }
      }
    }
  }
  const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.36, 7), leafMat, leafMatrices.length)
  leafMatrices.forEach((m, i) => leaves.setMatrixAt(i, m))
  leaves.instanceMatrix.needsUpdate = true
  leaves.castShadow = true
  leaves.receiveShadow = true
  leaves.frustumCulled = false
  cropRoot.add(leaves)

  const glowGroup = new THREE.Group()
  glowGroup.name = 'crop-glow'
  cropRoot.add(glowGroup)
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), bulbMat, bulbMatrices.length)
  bulbMatrices.forEach((m, i) => bulbs.setMatrixAt(i, m))
  bulbs.instanceMatrix.needsUpdate = true
  bulbs.frustumCulled = false
  bulbs.userData.noShadow = true
  glowGroup.add(bulbs)
  anchors.crops = cropRoot
  anchors.glow = glowGroup

  // ---- Warm-teal grow bars hanging over each bed ----
  for (const bedZ of [-0.85, 0.85]) {
    const bar = box(3.7, 0.08, 0.18, growMat, 0, 2.22, bedZ)
    bar.userData.noShadow = true
    glowGroup.add(bar)
    for (const x of [-1.5, 1.5]) {
      const rodH = 3.12 - 2.26
      root.add(box(0.04, rodH, 0.04, frameDark, x, 2.26 + rodH / 2, bedZ))
    }
  }

  // ---- Tier II: rain butt + downpipe and wall controller ----
  if (tier >= 2) {
    const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.85, 16), waterMat)
    butt.position.set(-2.42, FLOOR_Y + 0.425, 1.55)
    root.add(butt)
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), frameDark)
    lid.position.set(-2.42, FLOOR_Y + 0.88, 1.55)
    root.add(lid)
    root.add(box(0.1, 0.1, 0.18, frameDark, -2.12, FLOOR_Y + 0.25, 1.55))
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 10), frameDark)
    pipe.position.set(-2.42, 1.85, WALL_Z)
    root.add(pipe)
    root.add(box(0.42, 0.55, 0.12, frameDark, 2.0, 1.55, WALL_Z + 0.06))
    const screen = box(0.32, 0.2, 0.04, growMat, 2.0, 1.62, WALL_Z + 0.13)
    screen.userData.noShadow = true
    root.add(screen)
  }

  // ---- Tier III: propagation shelf with extra glowing trays ----
  if (tier >= 3) {
    root.add(box(1.5, 0.08, 0.5, frameDark, -1.2, 1.35, -1.62))
    root.add(box(1.5, 0.08, 0.5, frameDark, -1.2, 1.75, -1.62))
    for (const y of [1.42, 1.82]) {
      for (let i = 0; i < 4; i++) {
        const trayGlow = box(0.24, 0.12, 0.34, bulbMat, -1.72 + i * 0.35, y, -1.62)
        trayGlow.userData.noShadow = true
        glowGroup.add(trayGlow)
      }
    }
  }

  // ---- Label anchor ----
  const label = new THREE.Object3D()
  label.position.set(0, RIDGE_Y + 0.35, 0)
  root.add(label)
  anchors.label = label

  applyShadows(root)

  return {
    root,
    anchors,
    update: (_dt, t) => {
      const pulse = 1.55 + Math.sin(t * 2.1 + seed * 0.07) * 0.45
      bulbMat.emissiveIntensity = pulse
      growMat.emissiveIntensity = 1.35 + Math.sin(t * 1.7 + 1.2) * 0.25
    },
  }
}

registerModel('building:greenhouse', greenhouseFactory)
