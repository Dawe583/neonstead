/**
 * L12 ARK lane — the grounded colony Ark / starship hero asset.
 *
 * Composition (ship-local space; X = east, Z = south, Y = up):
 *  - elongated beveled hull with plated sides and a warm window row
 *  - central deckhouse + command bridge with a second window band
 *  - two stern engine nacelles, bow/side nav lights, mast + radar + beacon
 *  - six landing struts, a south-side embarkation door and a folded gangway
 *  - named anchors: gangway, glow, reflection, beacon, station:<id> (x5),
 *    plus console:arkPower|arkManifest|arkOpen for the story panels.
 *
 * The hull is shifted north (HULL_Z) inside the root so its south broadside
 * faces the ARK_STATIONS row one tile south of the ARK data point.
 */
import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuiltModel, ModelContext } from '../../contracts'
import {
  ARK_DECK_TOP,
  ARK_STATION_IDS,
  ARK_STATION_SLOTS,
} from './arkStations'
import {
  addAnchor,
  beam,
  box,
  createArkMaterials,
  cyl,
  disposeGeometries,
  shadowed,
  slotHash,
  sphere,
} from './arkKit'

export const ARK_SHIP_KIND = 'ark:ship'
export const ARK_SHIP_NAME = 'ark-ship'

/** Hull centreline Z (the hull sits north of the ARK root point). */
const HULL_Z = -1.2
const HULL_BOTTOM = 0.95
const DECK_W = 11.2
const DECK_D = 4.2
const DECK_H = 0.16
const DECK_Y = ARK_DECK_TOP - DECK_H / 2

/** Beveled top-view hull outline extruded vertically. */
function buildHullGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-6.3, -1.45)
  shape.lineTo(3.4, -1.9)
  shape.quadraticCurveTo(5.7, -1.75, 6.35, 0)
  shape.quadraticCurveTo(5.7, 1.75, 3.4, 1.9)
  shape.lineTo(-6.3, 1.45)
  shape.quadraticCurveTo(-6.65, 0, -6.3, -1.45)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.45,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
    bevelSegments: 2,
    curveSegments: 12,
  })
  // Shape XY -> world XZ; extrusion depth -> world Y, base at 0.
  geo.rotateX(-Math.PI / 2)
  geo.computeBoundingBox()
  const minY = geo.boundingBox ? geo.boundingBox.min.y : 0
  geo.translate(0, -minY, 0)
  return geo
}

export function createArkShip(ctx: ModelContext): BuiltModel {
  const mats = ctx.materials
  const M = createArkMaterials(mats)
  const seed = ctx.seed >>> 0
  const root = new THREE.Group()
  root.name = ARK_SHIP_NAME
  const anchors: Record<string, THREE.Object3D> = {}
  const glow = new THREE.Group()
  glow.name = 'ark-glow'
  root.add(glow)
  anchors.glow = glow

  // ---- Contact AO decal (unlit-looking dark patch, tracked material) ----
  const aoMat = mats.colored(0x160f1e, { transparent: true, opacity: 0.34, roughness: 1, metalness: 0 })
  const ao = new THREE.Mesh(new THREE.CircleGeometry(1, 44), aoMat)
  ao.rotation.x = -Math.PI / 2
  ao.scale.set(7.4, 3.5, 1)
  ao.position.set(0, 0.025, HULL_Z + 0.2)
  ao.castShadow = false
  ao.receiveShadow = false
  root.add(ao)

  // ---- Landing struts + feet ----
  for (const lx of [-4.7, 0, 4.7]) {
    for (const side of [-1, 1]) {
      const top = new THREE.Vector3(lx, HULL_BOTTOM + 0.05, HULL_Z + side * 1.15)
      const foot = new THREE.Vector3(lx + (lx === 0 ? 0 : Math.sign(lx) * 0.25), 0.16, HULL_Z + side * 1.6)
      beam(root, top, foot, 0.13, M.hullDark, 8)
      // Hydraulic piston.
      const pistonTop = top.clone().lerp(foot, 0.35)
      const pistonBottom = foot.clone()
      beam(root, pistonTop, pistonBottom, 0.06, M.trimLight, 8)
      root.add(box(0.78, 0.14, 0.56, M.concrete, foot.x, 0.07, foot.z))
    }
  }

  // ---- Main beveled hull ----
  const hull = new THREE.Mesh(buildHullGeometry(), M.hull)
  hull.position.y = HULL_BOTTOM
  hull.castShadow = true
  hull.receiveShadow = true
  root.add(hull)

  // Keel + side rub strips.
  root.add(box(10.4, 0.4, 2.45, M.keel, 0, HULL_BOTTOM + 0.08, HULL_Z))
  for (const side of [-1, 1]) {
    root.add(box(9.8, 0.16, 0.12, M.trim, 0, 1.32, HULL_Z + side * 1.99))
    root.add(box(9.4, 0.1, 0.1, M.hullDark, 0, 2.42, HULL_Z + side * 1.92))
    // Vertical plate seams.
    for (let i = 0; i < 9; i++) {
      const sx = -4.4 + i * 1.1
      root.add(box(0.05, 0.82, 0.07, M.hullDark, sx, 1.86, HULL_Z + side * 2.0))
    }
  }

  // ---- Warm window rows on both broadsides ----
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const wx = -4.5 + i * 1.125
      const lit = slotHash(seed, i * 7 + (side > 0 ? 13 : 29)) > 0.22
      const wy = 1.92
      const wz = HULL_Z + side * 2.0
      root.add(box(0.62, 0.5, 0.08, M.hullDark, wx, wy, wz))
      const glass = box(0.5, 0.38, 0.09, lit ? M.glassWarm : M.glassDark, wx, wy, wz + side * 0.02)
      root.add(glass)
      if (lit) glow.add(glass)
    }
  }

  // Copper accent stripe low on both broadsides.
  const stripeMat = mats.colored(0xc9814c, { roughness: 0.42, metalness: 0.6 })
  for (const side of [-1, 1]) {
    root.add(box(8.8, 0.09, 0.05, stripeMat, 0, 1.12, HULL_Z + side * 2.01))
  }

  // Instanced rivet rows along the hull plating (single draw call).
  const rivetPositions: THREE.Vector3[] = []
  for (const side of [-1, 1]) {
    for (const ry of [1.5, 2.28]) {
      for (let i = 0; i < 12; i++) {
        rivetPositions.push(new THREE.Vector3(-4.7 + i * 0.85, ry, HULL_Z + side * 2.03))
      }
    }
  }
  const rivets = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.045, 6, 5),
    M.trimLight,
    rivetPositions.length,
  )
  const rivetDummy = new THREE.Object3D()
  rivetPositions.forEach((p, i) => {
    rivetDummy.position.copy(p)
    rivetDummy.updateMatrix()
    rivets.setMatrixAt(i, rivetDummy.matrix)
  })
  rivets.instanceMatrix.needsUpdate = true
  rivets.castShadow = true
  rivets.receiveShadow = true
  root.add(rivets)

  // ---- Main deck + edge trim ----
  root.add(box(DECK_W, DECK_H, DECK_D, M.deck, 0, DECK_Y, HULL_Z))
  root.add(box(DECK_W + 0.12, 0.1, 0.12, M.trimLight, 0, DECK_Y + 0.03, HULL_Z + DECK_D / 2))
  root.add(box(DECK_W + 0.12, 0.1, 0.12, M.trimLight, 0, DECK_Y + 0.03, HULL_Z - DECK_D / 2))
  // North-edge safety railing (south edge carries modules + gangway).
  const railZ = HULL_Z - DECK_D / 2 + 0.08
  root.add(box(10.6, 0.07, 0.07, M.trim, 0, ARK_DECK_TOP + 0.72, railZ))
  root.add(box(10.6, 0.05, 0.05, M.trim, 0, ARK_DECK_TOP + 0.42, railZ))
  for (let i = 0; i <= 8; i++) {
    root.add(box(0.07, 0.72, 0.07, M.trim, -5.2 + i * 1.3, ARK_DECK_TOP + 0.36, railZ))
  }

  // ---- Central deckhouse + command bridge ----
  const houseZ = HULL_Z - 0.15
  root.add(box(4.45, 0.14, 1.9, M.trim, -0.4, ARK_DECK_TOP + 0.07, houseZ))
  root.add(box(4.3, 1.12, 1.75, M.hullLight, -0.4, ARK_DECK_TOP + 0.63, houseZ))
  root.add(box(4.5, 0.16, 1.95, M.deckDark, -0.4, ARK_DECK_TOP + 1.25, houseZ))
  // Deckhouse window band (south face).
  const houseFaceZ = houseZ + 0.9
  root.add(box(3.7, 0.52, 0.08, M.hullDark, -0.4, ARK_DECK_TOP + 0.72, houseFaceZ))
  const houseBand = box(3.5, 0.4, 0.09, M.glassCyan, -0.4, ARK_DECK_TOP + 0.72, houseFaceZ + 0.02)
  root.add(houseBand)
  glow.add(houseBand)
  for (let i = -2; i <= 2; i++) {
    root.add(box(0.06, 0.42, 0.1, M.hullDark, -0.4 + i * 0.7, ARK_DECK_TOP + 0.72, houseFaceZ + 0.03))
  }
  // Bridge.
  const bridgeY = ARK_DECK_TOP + 1.55
  root.add(box(3.5, 0.62, 1.5, M.hull, -0.4, bridgeY, houseZ))
  const bridgeFaceZ = houseZ + 0.78
  const bridgeBand = box(3.1, 0.34, 0.08, M.glassCyan, -0.4, bridgeY + 0.04, bridgeFaceZ)
  root.add(bridgeBand)
  glow.add(bridgeBand)
  for (const side of [-1, 1]) {
    const sideWin = box(0.08, 0.3, 0.9, M.glassCyan, -0.4 + side * 1.76, bridgeY + 0.04, houseZ)
    root.add(sideWin)
    glow.add(sideWin)
  }
  root.add(box(3.72, 0.12, 1.66, M.trimLight, -0.4, bridgeY + 0.37, houseZ))

  // ---- Mast, crossbars, beacon ----
  const mastX = -0.9
  const mastZ = houseZ - 0.25
  root.add(cyl(0.05, 0.09, 1.95, 10, M.trim, mastX, 5.55, mastZ))
  root.add(box(1.15, 0.06, 0.06, M.trim, mastX, 5.95, mastZ))
  root.add(box(0.72, 0.05, 0.05, M.trim, mastX, 6.3, mastZ))
  const beaconMat = M.beaconPink
  const beacon = sphere(0.14, 16, 12, beaconMat, mastX, 6.62, mastZ)
  root.add(beacon)
  addAnchor(anchors, root, 'beacon', mastX, 6.7, mastZ)

  // ---- Rotating radar dish ----
  const radar = new THREE.Group()
  radar.position.set(1.15, 4.78, houseZ - 0.35)
  root.add(radar)
  radar.add(cyl(0.06, 0.09, 0.42, 10, M.trim, 0, -0.1, 0))
  const dishMat = mats.colored(0xb9c2c4, {
    roughness: 0.35,
    metalness: 0.8,
    side: THREE.DoubleSide,
  })
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2.6),
    dishMat,
  )
  dish.rotation.x = -0.85
  dish.position.y = 0.18
  dish.castShadow = true
  radar.add(dish)
  radar.add(cyl(0.025, 0.025, 0.34, 8, M.trim, 0, 0.32, 0.12))

  // ---- Stern engine nacelles ----
  const engineGlowMat = M.engineGlow
  for (const ez of [HULL_Z - 1.15, HULL_Z + 1.15]) {
    const nac = cyl(0.42, 0.52, 1.4, 22, M.engine, -6.5, 1.72, ez)
    nac.rotation.z = Math.PI / 2
    root.add(nac)
    const nozzle = cyl(0.28, 0.4, 0.32, 20, M.black, -7.28, 1.72, ez)
    nozzle.rotation.z = Math.PI / 2
    root.add(nozzle)
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.27, 22), engineGlowMat)
    disc.rotation.y = -Math.PI / 2
    disc.position.set(-7.46, 1.72, ez)
    root.add(disc)
  }

  // ---- Navigation lights ----
  const navRed = sphere(0.1, 12, 8, M.navRed, 4.7, 2.25, HULL_Z + 1.82)
  const navGreen = sphere(0.1, 12, 8, M.navGreen, 4.7, 2.25, HULL_Z - 1.82)
  const strobe = sphere(0.08, 10, 8, M.glassWarm, -6.1, 2.55, HULL_Z)
  root.add(navRed, navGreen, strobe)

  // ---- South embarkation door ----
  const doorZ = HULL_Z + 2.0
  root.add(box(1.28, 1.66, 0.14, M.doorFrame, 0, 1.74, doorZ))
  root.add(box(1.06, 1.44, 0.16, M.door, 0, 1.72, doorZ + 0.03))
  root.add(box(0.04, 1.32, 0.03, M.black, 0, 1.72, doorZ + 0.12))
  root.add(box(0.08, 1.08, 0.03, M.glassWarm, 0.28, 1.74, doorZ + 0.12))
  root.add(box(1.36, 0.1, 0.22, M.trimLight, 0, 2.6, doorZ))

  // ---- Folded gangway ramp (top at door threshold, foot toward +Z) ----
  const rampTopY = 1.02
  const rampTopZ = 0.95
  const rampLen = 1.95
  const rampAngle = Math.atan2(0.9, 1.72)
  const ramp = new THREE.Group()
  ramp.position.set(0, rampTopY, rampTopZ)
  ramp.rotation.x = rampAngle
  root.add(ramp)
  ramp.add(box(1.5, 0.09, rampLen, M.deckDark, 0, -0.02, rampLen / 2))
  for (let i = 0; i < 8; i++) {
    ramp.add(box(1.4, 0.03, 0.07, M.trim, 0, 0.045, 0.18 + i * 0.23))
  }
  for (const side of [-1, 1]) {
    for (const rz of [0.12, rampLen / 2, rampLen - 0.12]) {
      ramp.add(box(0.06, 0.55, 0.06, M.trim, side * 0.72, 0.28, rz))
    }
    beam(ramp, new THREE.Vector3(side * 0.72, 0.56, 0.1), new THREE.Vector3(side * 0.72, 0.56, rampLen - 0.1), 0.035, M.trimLight, 8)
  }
  addAnchor(anchors, root, 'gangway', 0, 1.1, 1.0)

  // ---- Reflection pad + streaks at the ramp foot ----
  const footZ = rampTopZ + Math.cos(rampAngle) * rampLen
  const footY = rampTopY - Math.sin(rampAngle) * rampLen
  addAnchor(anchors, root, 'reflection', 0, 0.06, footZ + 0.05)
  const refl = new THREE.Group()
  refl.position.set(0, 0.045, footZ + 0.05)
  root.add(refl)
  const padMat = mats.colored(0x2a3550, {
    transparent: true, opacity: 0.5, roughness: 0.12, metalness: 0.85,
  })
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1.25, 36), padMat)
  pad.rotation.x = -Math.PI / 2
  pad.scale.set(1.25, 0.72, 1)
  pad.castShadow = false
  refl.add(pad)
  const streakWarm = mats.standard({ color: 0x3a2a18, emissive: new THREE.Color(0xffc074), emissiveIntensity: 1.5, transparent: true, opacity: 0.8 })
  const streakCyan = mats.standard({ color: 0x12303a, emissive: new THREE.Color(0x7fe0e6), emissiveIntensity: 1.4, transparent: true, opacity: 0.8 })
  refl.add(box(0.5, 0.012, 0.1, streakWarm, -0.3, 0.01, 0.1))
  refl.add(box(0.34, 0.012, 0.08, streakWarm, 0.25, 0.01, -0.12))
  refl.add(box(0.2, 0.012, 0.06, streakCyan, 0.05, 0.01, 0.28))

  // ---- Story console pedestals (power / open) + manifest wall panel ----
  const buildConsole = (cx: number, cz: number, screen: THREE.Material): THREE.Group => {
    const g = new THREE.Group()
    g.position.set(cx, 0, cz)
    g.add(box(0.52, 0.12, 0.42, M.concrete, 0, 0.06, 0))
    g.add(box(0.26, 0.72, 0.22, M.metal, 0, 0.48, 0))
    const head = new THREE.Group()
    head.position.set(0, 0.92, 0)
    head.rotation.x = -0.32
    head.add(box(0.58, 0.38, 0.1, M.doorFrame, 0, 0, 0))
    head.add(box(0.46, 0.26, 0.04, screen, 0, 0, 0.05))
    g.add(head)
    root.add(g)
    return g
  }
  buildConsole(-2.05, 1.1, M.glassCyan)
  buildConsole(2.05, 1.1, M.glassWarm)
  addAnchor(anchors, root, 'console:arkPower', -2.05, 1.2, 1.1)
  addAnchor(anchors, root, 'console:arkOpen', 2.05, 1.2, 1.1)
  // Manifest panel mounted beside the door (old art places it high/central).
  root.add(box(0.78, 0.56, 0.1, M.doorFrame, 1.22, 1.78, doorZ + 0.02))
  root.add(box(0.64, 0.42, 0.05, M.glassCyan, 1.22, 1.78, doorZ + 0.08))
  addAnchor(anchors, root, 'console:arkManifest', 1.22, 1.85, doorZ + 0.15)

  // ---- Station attachment anchors (modules are added by the layer) ----
  for (const id of ARK_STATION_IDS) {
    const slot = ARK_STATION_SLOTS[id]
    addAnchor(
      anchors,
      root,
      `station:${id}`,
      slot.position[0],
      slot.position[1],
      slot.position[2],
      slot.rotationY ?? 0,
    )
  }

  shadowed(root)
  // Decals / transparent surfaces must not cast solid shadows.
  ao.castShadow = false
  pad.castShadow = false

  return {
    root,
    anchors,
    update: (dt, time) => {
      beaconMat.emissiveIntensity = 2.2 + Math.sin(time * 3.1) * 0.9
      radar.rotation.y += dt * 0.55
      engineGlowMat.emissiveIntensity = 2.1 + Math.sin(time * 7.3) * 0.4
      const blink = Math.sin(time * 4.2) > 0.2 ? 2.6 : 0.25
      M.navRed.emissiveIntensity = blink
      M.navGreen.emissiveIntensity = Math.sin(time * 4.2 + Math.PI) > 0.2 ? 2.6 : 0.25
      streakWarm.emissiveIntensity = 1.3 + Math.sin(time * 2.0) * 0.3
    },
    dispose: () => disposeGeometries(root),
  }
}

registerModel(ARK_SHIP_KIND, (_desc, ctx) => createArkShip(ctx))
