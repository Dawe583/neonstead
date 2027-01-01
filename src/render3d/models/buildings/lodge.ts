import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuildingDesc, ModelFactory } from '../../contracts'
import { box, cyl, doorUnit, windowUnit } from './buildingKit'

/**
 * Surveyor's Lodge — cozy timber cabin on a stone foundation with a
 * pitched shingle roof, stone chimney, full front porch with steps, a
 * surveyor's chart board, tripod theodolite and warm hearth windows.
 *
 * Identity matched to src/scenes/isoFacilities.ts: warm timber walls
 * (0x7f5848 / 0x5e4238), honey trim (0xf2c88b), dark gable roof
 * (0x6e4a3d / 0x4a312c), stone chimney (0x5b535a) and 0xffd28c windows.
 */

const FOUNDATION_TOP = 0.62
const WALL_W = 4.4
const WALL_D = 3.2
const WALL_H = 2.35
const WALL_TOP = FOUNDATION_TOP + WALL_H // 2.97
const ROOF_RUN = WALL_D / 2 + 0.35 // 1.95
const ROOF_RISE = 1.35
const RIDGE_Y = WALL_TOP + ROOF_RISE // 4.32
const ROOF_ANGLE = Math.atan2(ROOF_RISE, ROOF_RUN)

interface WarmMaterial {
  mat: THREE.MeshStandardMaterial
  base: number
  phase: number
}

/** Shadow policy: emissive glass opts out via userData.noShadow. */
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

export const lodgeFactory: ModelFactory<BuildingDesc> = (desc, ctx) => {
  const mats = ctx.materials
  const p = ctx.palette
  const tier = desc.tier ?? 1
  const root = new THREE.Group()
  root.name = `lodge-t${tier}`
  const anchors: Record<string, THREE.Object3D> = {}
  const warm: WarmMaterial[] = []

  // ---- Materials ----
  const stoneMat = mats.colored(0x6b6258, { roughness: 0.95 })
  const stoneCap = mats.colored(0x7d7468, { roughness: 0.9 })
  const blockMats = [
    mats.colored(0x746a5e, { roughness: 0.95 }),
    mats.colored(0x655c52, { roughness: 0.95 }),
    mats.colored(0x82776a, { roughness: 0.95 }),
  ]
  const woodMat = mats.colored(0x7f5848, { roughness: 0.82 })
  const woodDark = mats.colored(p.woodDark, { roughness: 0.85 })
  const woodTrim = mats.colored(0xb9824f, { roughness: 0.7 })
  const roofMat = mats.colored(0x6e4a3d, { roughness: 0.78 })
  const roofDark = mats.colored(0x4a312c, { roughness: 0.82 })
  const chimneyMat = mats.colored(0x5b535a, { roughness: 0.9 })
  const chartFrame = mats.colored(0x4a3527, { roughness: 0.7 })
  const chartPaper = mats.colored(0xd9c79a, { roughness: 0.9 })
  const mapLineTeal = mats.colored(p.teal, { roughness: 0.6 })
  const mapLineViolet = mats.colored(0x9a7fd0, { roughness: 0.6 })
  const lanternMat = mats.standard({
    color: 0x3a2a14,
    emissive: new THREE.Color(0xffc278),
    emissiveIntensity: 2.0,
    roughness: 0.3,
  })
  warm.push({ mat: lanternMat, base: 2.0, phase: 0.4 })

  // ---- Stone foundation ----
  root.add(box(5.0, 0.55, 4.0, stoneMat, 0, 0.275, 0))
  root.add(box(5.12, 0.12, 4.12, stoneCap, 0, 0.56, 0))
  // Proud stone blocks on the camera-facing +Z and +X faces.
  let blockIndex = 0
  for (const y of [0.2, 0.43]) {
    for (let i = 0; i < 8; i++) {
      const x = -2.1 + i * 0.6 + (y > 0.3 ? 0.15 : 0)
      root.add(box(0.52, 0.2, 0.1, blockMats[blockIndex++ % 3], x, y, 2.02))
    }
    for (let i = 0; i < 6; i++) {
      const z = -1.5 + i * 0.6
      root.add(box(0.1, 0.2, 0.52, blockMats[blockIndex++ % 3], 2.52, y, z))
    }
  }

  // ---- Timber cabin shell ----
  root.add(box(WALL_W, WALL_H, WALL_D, woodMat, 0, FOUNDATION_TOP + WALL_H / 2, 0))
  // Horizontal siding strips on +Z and ±X faces.
  for (let i = 0; i < 8; i++) {
    const y = FOUNDATION_TOP + 0.28 + i * 0.27
    root.add(box(WALL_W + 0.04, 0.055, 0.05, woodDark, 0, y, WALL_D / 2 + 0.02))
    root.add(box(WALL_W + 0.04, 0.055, 0.05, woodDark, 0, y, -WALL_D / 2 - 0.02))
    root.add(box(0.05, 0.055, WALL_D + 0.04, woodDark, WALL_W / 2 + 0.02, y, 0))
    root.add(box(0.05, 0.055, WALL_D + 0.04, woodDark, -WALL_W / 2 - 0.02, y, 0))
  }
  // Corner posts + base/top plates.
  for (const x of [-WALL_W / 2, WALL_W / 2]) {
    for (const z of [-WALL_D / 2, WALL_D / 2]) {
      root.add(box(0.2, WALL_H + 0.1, 0.2, woodDark, x, FOUNDATION_TOP + WALL_H / 2, z))
    }
  }
  root.add(box(WALL_W + 0.14, 0.16, WALL_D + 0.14, woodDark, 0, FOUNDATION_TOP + 0.06, 0))
  root.add(box(WALL_W + 0.16, 0.16, WALL_D + 0.16, woodDark, 0, WALL_TOP - 0.02, 0))

  // ---- Pitched gable roof (ridge along X, gables on ±X) ----
  const roofLength = 5.15
  const slopeLen = Math.hypot(ROOF_RUN, ROOF_RISE) + 0.14
  for (const side of [1, -1]) {
    const slab = box(
      roofLength,
      0.14,
      slopeLen,
      roofMat,
      0,
      (WALL_TOP + RIDGE_Y) / 2,
      side * ROOF_RUN * 0.5,
    )
    slab.rotation.x = side * ROOF_ANGLE
    root.add(slab)
    // Shingle seam rows.
    for (const t of [0.28, 0.52, 0.76]) {
      const seam = box(roofLength - 0.1, 0.035, 0.06, roofDark, 0, RIDGE_Y - t * ROOF_RISE + 0.08, side * t * ROOF_RUN)
      seam.rotation.x = side * ROOF_ANGLE
      root.add(seam)
    }
    // Rake fascia on the gable ends.
    for (const x of [-roofLength / 2 + 0.04, roofLength / 2 - 0.04]) {
      const rake = box(0.12, 0.16, slopeLen, woodTrim, x, (WALL_TOP + RIDGE_Y) / 2, side * ROOF_RUN * 0.5)
      rake.rotation.x = side * ROOF_ANGLE
      root.add(rake)
    }
  }
  // Eave fascia + ridge cap.
  for (const z of [-ROOF_RUN, ROOF_RUN]) {
    root.add(box(roofLength + 0.05, 0.2, 0.12, woodTrim, 0, WALL_TOP - 0.04, z))
  }
  const ridgeCap = cyl(0.1, 0.1, roofLength + 0.1, 12, roofDark, 0, RIDGE_Y + 0.05, 0)
  ridgeCap.rotation.z = Math.PI / 2
  root.add(ridgeCap)
  // Gable triangles.
  const gableShape = new THREE.Shape()
  gableShape.moveTo(-WALL_D / 2, 0)
  gableShape.lineTo(WALL_D / 2, 0)
  gableShape.lineTo(0, ROOF_RISE)
  gableShape.closePath()
  const gableGeo = new THREE.ShapeGeometry(gableShape)
  for (const x of [-WALL_W / 2 - 0.01, WALL_W / 2 + 0.01]) {
    const gable = new THREE.Mesh(gableGeo, roofDark)
    gable.rotation.y = Math.PI / 2
    gable.position.set(x, WALL_TOP, 0)
    root.add(gable)
  }

  // ---- Stone chimney ----
  root.add(box(0.62, 2.3, 0.62, chimneyMat, -1.4, 3.75, -0.7))
  for (let i = 0; i < 5; i++) {
    root.add(box(0.68, 0.09, 0.68, stoneCap, -1.4, 2.85 + i * 0.42, -0.7))
  }
  root.add(box(0.82, 0.15, 0.82, stoneCap, -1.4, 4.95, -0.7))
  root.add(box(0.34, 0.1, 0.34, roofDark, -1.4, 5.07, -0.7))

  // ---- Front porch: deck, steps, shed roof, posts, rails ----
  root.add(box(4.6, 0.16, 1.25, woodMat, 0, FOUNDATION_TOP - 0.08, 2.25))
  root.add(box(4.6, 0.28, 1.1, woodDark, 0, 0.34, 2.25))
  // Three descending steps.
  root.add(box(1.5, 0.46, 0.4, woodMat, 0, 0.23, 2.95))
  root.add(box(1.5, 0.3, 0.4, woodMat, 0, 0.15, 3.28))
  root.add(box(1.5, 0.15, 0.4, woodMat, 0, 0.075, 3.61))
  // Porch shed roof.
  const porchRoof = box(4.85, 0.12, 1.5, roofMat, 0, 2.62, 2.25)
  porchRoof.rotation.x = 0.21
  root.add(porchRoof)
  // Front posts.
  for (const x of [-2.1, 2.1]) {
    root.add(box(0.18, 1.86, 0.18, woodDark, x, FOUNDATION_TOP + 0.93, 2.82))
    root.add(box(0.26, 0.1, 0.26, woodTrim, x, FOUNDATION_TOP + 0.05, 2.82))
  }
  // Front rail segments (central opening for the steps).
  for (const cx of [-1.42, 1.42]) {
    root.add(box(1.34, 0.09, 0.09, woodTrim, cx, 1.36, 2.82))
    for (let i = 0; i < 4; i++) {
      const x = cx - 0.5 + i * (1 / 3)
      root.add(box(0.06, 0.62, 0.06, woodDark, x, 1.02, 2.82))
    }
  }
  // Side rails.
  for (const x of [-2.25, 2.25]) {
    root.add(box(0.09, 0.09, 1.1, woodTrim, x, 1.36, 2.25))
    for (const z of [1.85, 2.25, 2.65]) {
      root.add(box(0.06, 0.62, 0.06, woodDark, x, 1.02, z))
    }
  }

  // ---- Door + warm windows ----
  const door = doorUnit(mats, 0.95, 1.85)
  door.group.position.set(0.85, FOUNDATION_TOP, WALL_D / 2 + 0.02)
  root.add(door.group)
  anchors.door = door.anchor

  const frontWin = windowUnit(mats, 1.2, 0.95)
  frontWin.group.position.set(-1.05, 1.82, WALL_D / 2 + 0.03)
  root.add(frontWin.group)
  warm.push({ mat: frontWin.glass, base: 1.5, phase: 0.2 })

  const eastWin = windowUnit(mats, 0.9, 0.8)
  eastWin.group.position.set(WALL_W / 2 + 0.03, 1.82, -0.55)
  eastWin.group.rotation.y = Math.PI / 2
  root.add(eastWin.group)
  warm.push({ mat: eastWin.glass, base: 1.5, phase: 1.7 })

  // Round attic window in the east gable.
  const atticMat = mats.standard({
    color: 0x2a2118,
    emissive: new THREE.Color(0xffc278),
    emissiveIntensity: 1.6,
    roughness: 0.3,
  })
  warm.push({ mat: atticMat, base: 1.6, phase: 2.6 })
  const attic = new THREE.Mesh(new THREE.CircleGeometry(0.26, 22), atticMat)
  attic.rotation.y = Math.PI / 2
  attic.position.set(WALL_W / 2 + 0.04, 3.55, 0)
  root.add(attic)
  const atticFrame = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 22), woodTrim)
  atticFrame.rotation.y = Math.PI / 2
  atticFrame.position.set(WALL_W / 2 + 0.05, 3.55, 0)
  root.add(atticFrame)

  // Door-side lantern (mounted on the front wall, right of the door).
  root.add(box(0.06, 0.06, 0.28, woodDark, 1.52, 2.56, WALL_D / 2 + 0.12))
  const lantern = box(0.2, 0.26, 0.2, lanternMat, 1.52, 2.42, WALL_D / 2 + 0.26)
  lantern.userData.noShadow = true
  root.add(lantern)
  root.add(box(0.26, 0.06, 0.26, woodDark, 1.52, 2.58, WALL_D / 2 + 0.26))

  // ---- Surveyor's chart board on the east wall ----
  const chart = new THREE.Group()
  chart.position.set(WALL_W / 2 + 0.06, 1.9, 0.78)
  chart.rotation.y = Math.PI / 2
  chart.add(box(1.24, 0.92, 0.08, chartFrame, 0, 0, 0))
  chart.add(box(1.1, 0.78, 0.04, chartPaper, 0, 0, 0.03))
  // Etched map: grid lines, a route and pins (real geometry).
  for (const y of [-0.22, 0, 0.22]) {
    chart.add(box(0.92, 0.018, 0.02, mapLineTeal, 0, y, 0.06))
  }
  for (const x of [-0.3, 0.05, 0.38]) {
    chart.add(box(0.018, 0.62, 0.02, mapLineTeal, x, 0, 0.06))
  }
  const route = box(0.72, 0.03, 0.02, mapLineViolet, -0.02, -0.02, 0.07)
  route.rotation.z = 0.42
  chart.add(route)
  const pinMat = mats.standard({ color: 0x330000, emissive: new THREE.Color(p.neonPink), emissiveIntensity: 1.6 })
  for (const [px, py] of [[-0.32, 0.18], [0.12, -0.05], [0.36, 0.24]] as const) {
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), pinMat)
    pin.position.set(px, py, 0.09)
    chart.add(pin)
  }
  const chartAnchor = new THREE.Object3D()
  chartAnchor.position.set(0, 0, 0.18)
  chart.add(chartAnchor)
  root.add(chart)
  anchors.chart = chartAnchor

  // ---- Surveyor tripod + theodolite on the porch ----
  const tripodApex = new THREE.Vector3(1.55, 1.5, 2.35)
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.4
    const foot = new THREE.Vector3(1.55 + Math.cos(a) * 0.42, FOUNDATION_TOP, 2.35 + Math.sin(a) * 0.42)
    const dir = new THREE.Vector3().subVectors(tripodApex, foot)
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, dir.length(), 8), woodDark)
    leg.position.copy(foot).add(tripodApex).multiplyScalar(0.5)
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    root.add(leg)
  }
  root.add(box(0.26, 0.2, 0.26, chartFrame, 1.55, 1.58, 2.35))
  const scope = cyl(0.07, 0.09, 0.42, 12, mapLineTeal, 1.55, 1.72, 2.35)
  scope.rotation.z = Math.PI / 2.4
  root.add(scope)

  // ---- Tier II: firewood stack + dormer ----
  if (tier >= 2) {
    const logGeo = new THREE.CylinderGeometry(0.13, 0.13, 1.0, 10)
    const logPositions: ReadonlyArray<readonly [number, number]> = [
      [-0.22, 0.13],
      [0.05, 0.13],
      [0.32, 0.13],
      [-0.08, 0.36],
      [0.19, 0.36],
    ]
    for (const [lz, ly] of logPositions) {
      const log = new THREE.Mesh(logGeo, woodDark)
      log.rotation.z = Math.PI / 2
      log.position.set(-2.78, ly, 0.9 + lz)
      root.add(log)
    }
    // Dormer on the +Z roof slope.
    root.add(box(0.85, 0.62, 0.7, woodMat, -1.05, 3.55, 1.25))
    const dormerRoof = box(0.98, 0.09, 0.85, roofDark, -1.05, 3.92, 1.25)
    dormerRoof.rotation.x = 0.12
    root.add(dormerRoof)
    const dormerWinMat = mats.standard({
      color: 0x2a2118,
      emissive: new THREE.Color(0xffc278),
      emissiveIntensity: 1.5,
      roughness: 0.3,
    })
    warm.push({ mat: dormerWinMat, base: 1.5, phase: 3.4 })
    const dormerWin = box(0.5, 0.38, 0.05, dormerWinMat, -1.05, 3.55, 1.61)
    dormerWin.userData.noShadow = true
    root.add(dormerWin)
  }

  // ---- Tier III: flower boxes + porch string lights ----
  if (tier >= 3) {
    root.add(box(1.32, 0.18, 0.22, woodDark, -1.05, 1.28, WALL_D / 2 + 0.14))
    root.add(box(0.22, 0.18, 1.0, woodDark, WALL_W / 2 + 0.14, 1.28, -0.55))
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mats.colored(p.foliage, { roughness: 0.85 }))
      leaf.position.set(-1.5 + i * 0.3, 1.42, WALL_D / 2 + 0.14)
      root.add(leaf)
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), pinMat)
      bloom.position.set(-1.5 + i * 0.3, 1.52, WALL_D / 2 + 0.16)
      root.add(bloom)
    }
    for (let i = 0; i < 3; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.colored(p.foliage, { roughness: 0.85 }))
      leaf.position.set(WALL_W / 2 + 0.14, 1.42, -0.85 + i * 0.3)
      root.add(leaf)
    }
    const stringMat = mats.standard({
      color: 0x3a2a14,
      emissive: new THREE.Color(0xffd28c),
      emissiveIntensity: 1.8,
      roughness: 0.4,
    })
    warm.push({ mat: stringMat, base: 1.8, phase: 5.1 })
    for (let i = 0; i < 7; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), stringMat)
      bulb.position.set(-1.9 + i * 0.63, 2.34, 2.86)
      bulb.userData.noShadow = true
      root.add(bulb)
    }
  }

  // ---- Glow + label anchors (warm front window/porch side) ----
  const glow = new THREE.Object3D()
  glow.position.set(0, 1.8, WALL_D / 2 + 0.25)
  root.add(glow)
  anchors.glow = glow
  const label = new THREE.Object3D()
  label.position.set(0, RIDGE_Y + 0.4, 0)
  root.add(label)
  anchors.label = label

  applyShadows(root)

  return {
    root,
    anchors,
    update: (_dt, t) => {
      // Warm hearth flicker across every emissive window/lantern material.
      for (const w of warm) {
        const flicker = 0.94 + 0.05 * Math.sin(t * 6.3 + w.phase) + 0.03 * Math.sin(t * 17.1 + w.phase * 2)
        w.mat.emissiveIntensity = Math.max(0.4, w.base * flicker)
      }
    },
  }
}

registerModel('building:lodge', lodgeFactory)
