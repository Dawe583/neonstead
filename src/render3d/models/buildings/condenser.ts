import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import { hash01 } from '../../coords'
import type { BuildingDesc, ModelFactory } from '../../contracts'
import {
  beacon,
  box,
  cyl,
  doorUnit,
  plinth,
  seedFromId,
  shadowed,
} from './buildingKit'

/**
 * Water Condenser — atmospheric harvesting plant.
 *
 * Identity from the shipped pixel art (src/scenes/art.ts `condenser` and
 * isoFacilities.ts): a wide machinery deck, a tall teal-banded condenser
 * tower with a fin coil on top, horizontal tanks, a front reservoir and
 * exposed pipework. Tier II adds a second pressure tank; tier III adds a
 * third tank plus an overhead pipe bridge. Cyan/teal emissive strips and a
 * glowing pressure gauge provide the animated `glow` anchor; the deck fan
 * is the spinning `rotor`.
 */

const FLOOR = 0.62 // plinth top (matches buildingKit.plinth)

interface PulseMat {
  mat: THREE.MeshStandardMaterial
  base: number
  amp: number
  speed: number
  phase: number
}

export const condenserFactory: ModelFactory<BuildingDesc> = (desc, ctx) => {
  const mats = ctx.materials
  const p = ctx.palette
  const tier = desc.tier ?? 1
  const seed =
    typeof desc.seed === 'number' && Number.isFinite(desc.seed)
      ? Math.abs(Math.floor(desc.seed))
      : seedFromId('building:condenser')
  const phase = (seed % 1000) / 1000 * Math.PI * 2

  const root = new THREE.Group()
  root.name = `condenser-t${tier}`
  const anchors: Record<string, THREE.Object3D> = {}
  const glow = new THREE.Group()
  glow.name = 'condenser-glow'
  root.add(glow)
  anchors.glow = glow

  const pulses: PulseMat[] = []
  const pulse = (
    mat: THREE.MeshStandardMaterial,
    base: number,
    amp: number,
    speed: number,
    offset = 0,
  ): void => {
    pulses.push({ mat, base, amp, speed, phase: phase + offset })
  }

  // ---- Materials -------------------------------------------------------
  const frameMat = mats.colored(0x2b3a47, { roughness: 0.5, metalness: 0.7 })
  const darkMat = mats.colored(0x202c38, { roughness: 0.6, metalness: 0.55 })
  const steelMat = mats.colored(0x5a7f96, { roughness: 0.42, metalness: 0.55 })
  const steelLightMat = mats.colored(0x9fc4d2, { roughness: 0.36, metalness: 0.5 })
  const tealMat = mats.colored(p.teal, { roughness: 0.45, metalness: 0.45 })
  const pipeMat = mats.colored(0x46586a, { roughness: 0.4, metalness: 0.75 })
  const basinMat = mats.colored(0x5d6a72, { roughness: 0.7, metalness: 0.35 })
  const glowCyanMat = mats.standard({
    color: 0x0c3540,
    emissive: new THREE.Color(p.cyan),
    emissiveIntensity: 1.7,
    roughness: 0.3,
    metalness: 0.1,
  })
  pulse(glowCyanMat, 1.7, 0.45, 2.2)
  const glowMintMat = mats.standard({
    color: 0x0e3a32,
    emissive: new THREE.Color(p.mint),
    emissiveIntensity: 1.9,
    roughness: 0.3,
  })
  pulse(glowMintMat, 1.9, 0.5, 3.1, 1.7)
  const waterMat = mats.standard({
    color: 0x1d6f86,
    emissive: new THREE.Color(0x0b3f52),
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
  })

  // ---- Plinth + machinery deck ----------------------------------------
  plinth(root, mats, 6.8, 5.6)

  // Deck block and top plate.
  root.add(box(5.6, 1.05, 3.6, frameMat, 0, FLOOR + 0.525, -0.5))
  root.add(box(5.72, 0.1, 3.72, steelMat, 0, FLOOR + 1.1, -0.5))
  const deckTop = FLOOR + 1.15 // 1.77

  // Front ventilation slats on the deck face.
  for (let i = 0; i < 7; i++) {
    root.add(box(0.1, 0.62, 0.06, i % 2 ? darkMat : steelLightMat, -2.35 + i * 0.28, 1.12, 1.32))
  }

  // ---- Main condenser tower -------------------------------------------
  const tx = -0.55
  const tz = -0.7
  const tw = 1.8
  const td = 1.7
  const th = 3.3
  root.add(box(tw, th, td, steelMat, tx, deckTop + th / 2, tz))
  // Dark front service panel.
  root.add(box(1.42, 2.55, 0.08, darkMat, tx, deckTop + 1.62, tz + td / 2 + 0.02))
  // Emissive level strips on the panel.
  for (let i = 0; i < 3; i++) {
    const strip = box(1.12, 0.1, 0.05, glowCyanMat, tx, deckTop + 0.85 + i * 0.78, tz + td / 2 + 0.08)
    glow.add(strip)
  }
  // Vertical flow indicator.
  glow.add(box(0.09, 1.9, 0.05, glowMintMat, tx - 0.55, deckTop + 1.6, tz + td / 2 + 0.08))
  // Reinforcement bands.
  for (const by of [deckTop + 0.55, deckTop + th - 0.5]) {
    root.add(box(tw + 0.08, 0.14, td + 0.08, steelLightMat, tx, by, tz))
  }
  // Top cap + lid (the fin coil above acts as the tower's heat exchanger).
  root.add(box(tw + 0.22, 0.22, td + 0.22, frameMat, tx, deckTop + th + 0.11, tz))
  root.add(cyl(0.46, 0.52, 0.24, 16, steelLightMat, tx, deckTop + th + 0.34, tz))

  // Fin coil stack on the tower cap (horizontal plates + corner rods),
  // raised clear of the lid so the plates never intersect it.
  const finY0 = deckTop + th + 0.55
  for (let i = 0; i < 8; i++) {
    root.add(box(1.5, 0.045, 1.2, i % 2 ? steelMat : steelLightMat, tx, finY0 + i * 0.085, tz))
  }
  for (const [rx, rz] of [[-0.68, -0.53], [0.68, -0.53], [-0.68, 0.53], [0.68, 0.53]] as const) {
    root.add(cyl(0.04, 0.04, 0.72, 6, frameMat, tx + rx, finY0 + 0.3, tz + rz))
  }
  root.add(box(1.58, 0.08, 1.28, frameMat, tx, finY0 + 0.66, tz))

  // Access ladder on the tower's +X flank.
  const ladderX = tx + tw / 2 + 0.07
  for (const lz of [tz - 0.34, tz + 0.34]) {
    root.add(box(0.05, 2.5, 0.05, frameMat, ladderX, deckTop + 1.45, lz))
  }
  for (let i = 0; i < 7; i++) {
    root.add(box(0.05, 0.05, 0.72, steelLightMat, ladderX, deckTop + 0.4 + i * 0.34, tz))
  }

  // ---- Small filter cylinder (always present) -------------------------
  const fx = 2.25
  const fz = 0.75
  root.add(cyl(0.34, 0.38, 1.4, 14, steelLightMat, fx, deckTop + 0.7, fz))
  root.add(cyl(0.4, 0.4, 0.12, 14, frameMat, fx, deckTop + 1.42, fz))
  root.add(cyl(0.39, 0.39, 0.1, 14, frameMat, fx, deckTop + 0.2, fz))
  glow.add(box(0.12, 0.5, 0.06, glowMintMat, fx, deckTop + 0.75, fz + 0.36))

  // ---- Tier II: second pressure tank -----------------------------------
  if (tier >= 2) {
    const t2x = 1.75
    const t2z = -1.25
    root.add(cyl(0.68, 0.74, 2.0, 18, steelMat, t2x, deckTop + 1.0, t2z))
    root.add(cyl(0.74, 0.74, 0.14, 18, steelLightMat, t2x, deckTop + 2.02, t2z))
    root.add(cyl(0.76, 0.76, 0.12, 18, frameMat, t2x, deckTop + 0.12, t2z))
    root.add(cyl(0.7, 0.7, 0.1, 18, frameMat, t2x, deckTop + 1.1, t2z))
    glow.add(box(0.1, 0.9, 0.06, glowCyanMat, t2x, deckTop + 1.15, t2z + 0.7))
    // Connector pipe to the main tower.
    const conn = cyl(0.09, 0.09, 0.85, 10, pipeMat, 0.72, deckTop + 1.5, -1.15)
    conn.rotation.z = Math.PI / 2
    root.add(conn)
  }

  // ---- Tier III: third tank + overhead pipe bridge ---------------------
  if (tier >= 3) {
    const t3x = -2.1
    const t3z = -1.55
    root.add(cyl(0.6, 0.66, 2.4, 18, tealMat, t3x, deckTop + 1.2, t3z))
    root.add(cyl(0.66, 0.66, 0.14, 18, steelLightMat, t3x, deckTop + 2.42, t3z))
    root.add(cyl(0.68, 0.68, 0.12, 18, frameMat, t3x, deckTop + 0.12, t3z))
    glow.add(box(0.1, 1.1, 0.06, glowMintMat, t3x, deckTop + 1.3, t3z + 0.62))

    // Overhead bridge pipe spanning left tank -> tower -> right tank.
    const bridgeY = deckTop + 2.85
    const bridge = cyl(0.11, 0.11, 4.1, 12, pipeMat, -0.2, bridgeY, -1.55)
    bridge.rotation.z = Math.PI / 2
    root.add(bridge)
    for (const sx of [-2.1, -0.55, 1.75]) {
      root.add(cyl(0.13, 0.13, 0.18, 12, steelLightMat, sx, bridgeY, -1.55))
      // Hanger rod down to the tank cap.
      root.add(cyl(0.035, 0.035, 0.55, 6, frameMat, sx, bridgeY - 0.34, -1.55))
    }
  }

  // ---- Front control cabinet + door + gauge ---------------------------
  const cabX = -2.3
  const cabZ = 2.0
  root.add(box(1.05, 1.45, 0.66, frameMat, cabX, FLOOR + 0.725, cabZ))
  root.add(box(1.15, 0.12, 0.76, steelLightMat, cabX, FLOOR + 1.49, cabZ))
  const door = doorUnit(mats, 0.78, 1.4)
  door.group.position.set(cabX, FLOOR, cabZ + 0.34)
  root.add(door.group)
  anchors.door = door.anchor

  // Pressure gauge on a stem above the cabinet.
  const gauge = new THREE.Group()
  gauge.position.set(cabX, FLOOR + 1.85, cabZ)
  root.add(gauge)
  gauge.add(cyl(0.05, 0.05, 0.42, 8, pipeMat, 0, -0.2, 0))
  const gaugeHousing = cyl(0.24, 0.24, 0.12, 18, steelLightMat, 0, 0.06, 0)
  gaugeHousing.rotation.x = Math.PI / 2
  gauge.add(gaugeHousing)
  const gaugeFace = cyl(0.19, 0.19, 0.04, 18, glowMintMat, 0, 0.06, 0.07)
  gaugeFace.rotation.x = Math.PI / 2
  gauge.add(gaugeFace)
  const needlePivot = new THREE.Group()
  needlePivot.position.set(0, 0.06, 0.1)
  const needle = box(0.035, 0.17, 0.02, darkMat, 0, 0.07, 0)
  needlePivot.add(needle)
  gauge.add(needlePivot)

  // ---- Front reservoir basin ------------------------------------------
  const resX = 0.95
  const resZ = 2.05
  root.add(box(2.3, 0.5, 1.35, basinMat, resX, FLOOR + 0.25, resZ))
  root.add(box(2.12, 0.12, 1.17, darkMat, resX, FLOOR + 0.5, resZ))
  const water = box(1.96, 0.06, 1.02, waterMat, resX, FLOOR + 0.55, resZ)
  water.name = 'condenser-water'
  root.add(water)
  // Basin rim.
  root.add(box(2.36, 0.1, 0.1, steelLightMat, resX, FLOOR + 0.52, resZ + 0.66))
  root.add(box(2.36, 0.1, 0.1, steelLightMat, resX, FLOOR + 0.52, resZ - 0.66))

  // Pump block + motor at the front-right corner.
  root.add(box(0.72, 0.62, 0.72, frameMat, 2.85, FLOOR + 0.31, 2.15))
  root.add(cyl(0.22, 0.22, 0.5, 12, tealMat, 2.85, FLOOR + 0.78, 2.15))
  root.add(box(0.5, 0.1, 0.5, steelLightMat, 2.85, FLOOR + 0.64, 2.15))

  // ---- Pipe runs: deck -> reservoir -> pump ---------------------------
  const header = cyl(0.09, 0.09, 2.5, 10, pipeMat, 0.85, 1.48, 1.34)
  header.rotation.z = Math.PI / 2
  root.add(header)
  for (const cx of [-0.35, 0.85, 2.05]) {
    root.add(cyl(0.12, 0.12, 0.16, 10, steelLightMat, cx, 1.48, 1.34))
  }
  const downpipe = cyl(0.09, 0.09, 0.85, 10, pipeMat, 1.6, 1.25, 1.5)
  root.add(downpipe)
  const basinFeed = cyl(0.08, 0.08, 0.7, 10, pipeMat, 2.35, 0.95, 1.75)
  basinFeed.rotation.x = Math.PI / 2
  root.add(basinFeed)
  // Valve wheel on the header.
  const valve = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20), tealMat)
  valve.position.set(-0.35, 1.62, 1.42)
  valve.rotation.x = Math.PI / 2.4
  root.add(valve)

  // ---- Deck ventilation fan (spinning rotor) ---------------------------
  const fanMount = new THREE.Group()
  fanMount.position.set(1.3, 1.12, 1.34)
  root.add(fanMount)
  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 24), frameMat)
  fanMount.add(fanRing)
  const rotor = new THREE.Group()
  fanMount.add(rotor)
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), steelLightMat)
  rotor.add(hub)
  for (let i = 0; i < 4; i++) {
    const blade = box(0.1, 0.3, 0.035, steelMat, 0, 0.17, 0)
    const arm = new THREE.Group()
    arm.rotation.z = (i / 4) * Math.PI * 2
    arm.add(blade)
    rotor.add(arm)
  }
  anchors.rotor = rotor

  // Small roof beacon on the tower cap (subtle status light).
  const capBeacon = beacon(mats, p.cyan, 0.5)
  capBeacon.group.position.set(tx - 0.6, deckTop + th + 0.2, tz + 0.55)
  root.add(capBeacon.group)
  pulses.push({ mat: capBeacon.mat, base: 1.6, amp: 1.2, speed: 2.6, phase })

  // Deterministic bolt heads along the plinth lip.
  const boltGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8)
  for (let i = 0; i < 10; i++) {
    const bx = -3.0 + i * 0.66
    const bolt = new THREE.Mesh(boltGeo, steelLightMat)
    bolt.position.set(bx, FLOOR + 0.02, 2.72)
    bolt.scale.setScalar(0.85 + hash01(seed, 7, i) * 0.3)
    root.add(bolt)
  }

  shadowed(root)
  water.castShadow = false

  let age = 0
  return {
    root,
    anchors,
    update: (dt, t) => {
      age += Math.min(dt, 0.05)
      rotor.rotation.z = age * 7.5
      needlePivot.rotation.z = Math.sin(t * 1.7 + phase) * 0.7
      for (const q of pulses) {
        q.mat.emissiveIntensity = Math.max(
          0.08,
          q.base + Math.sin(t * q.speed + q.phase) * q.amp,
        )
      }
    },
  }
}

registerModel('building:condenser', condenserFactory)
