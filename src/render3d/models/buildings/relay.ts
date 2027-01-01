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
  roofSlab,
  seedFromId,
  shadowed,
  windowUnit,
} from './buildingKit'

/**
 * Signal Relay — the colony's tall comm tower.
 *
 * Silhouette matched to src/scenes/assets/signal-relay.png and the pixel
 * art in src/scenes/art.ts (`relay`) + isoFacilities.ts: a squat equipment
 * hut with cyan/pink console panels, a tapering four-leg lattice tower, a
 * wide shallow parabolic array at the top and a pink beacon above it.
 * Tier II raises the tower and adds side antenna masts; tier III raises it
 * further, widens the dish and adds front signal panels plus a side array.
 *
 * Animation: the radar sweep arm rotates over the dish (`rotor`), the top
 * beacon and mast tips blink, and the console panels breathe.
 */

const FLOOR = 0.62 // plinth top
const TOWER_Z = -0.35
const UP = new THREE.Vector3(0, 1, 0)

// Shared unit cylinder for the many lattice struts; scaled per strut.
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 6)

interface Blinker {
  mat: THREE.MeshStandardMaterial
  phase: number
  speed: number
  high: number
}

interface PulseMat {
  mat: THREE.MeshStandardMaterial
  base: number
  amp: number
  speed: number
  phase: number
}

/** Cylinder strut between two points (unit geometry scaled + oriented). */
function strut(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = Math.max(1e-4, dir.length())
  const m = new THREE.Mesh(UNIT_CYL, mat)
  m.scale.set(radius, len, radius)
  m.position.copy(a).addScaledVector(dir, 0.5)
  m.quaternion.setFromUnitVectors(UP, dir.normalize())
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export const relayFactory: ModelFactory<BuildingDesc> = (desc, ctx) => {
  const mats = ctx.materials
  const p = ctx.palette
  const tier = desc.tier ?? 1
  const seed =
    typeof desc.seed === 'number' && Number.isFinite(desc.seed)
      ? Math.abs(Math.floor(desc.seed))
      : seedFromId('building:relay')
  const phase = (seed % 1000) / 1000 * Math.PI * 2

  const root = new THREE.Group()
  root.name = `relay-t${tier}`
  const anchors: Record<string, THREE.Object3D> = {}
  const glow = new THREE.Group()
  glow.name = 'relay-glow'
  root.add(glow)
  anchors.glow = glow

  const blinkers: Blinker[] = []
  const pulses: PulseMat[] = []

  // ---- Materials -------------------------------------------------------
  const hutMat = mats.colored(0x534a68, { roughness: 0.82, metalness: 0.18 })
  const hutTrimMat = mats.colored(0x38324e, { roughness: 0.6, metalness: 0.55 })
  const towerMat = mats.colored(0x46506a, { roughness: 0.42, metalness: 0.72 })
  const towerLightMat = mats.colored(0x9fb2c8, { roughness: 0.32, metalness: 0.82 })
  const dishMat = mats.colored(0xa9a6cc, {
    roughness: 0.38,
    metalness: 0.62,
    side: THREE.DoubleSide,
  })
  const dishRimMat = mats.colored(0xd6d2f0, { roughness: 0.3, metalness: 0.75 })
  const cyanScreenMat = mats.standard({
    color: 0x0c3a44,
    emissive: new THREE.Color(p.cyan),
    emissiveIntensity: 1.8,
    roughness: 0.25,
  })
  pulses.push({ mat: cyanScreenMat, base: 1.8, amp: 0.4, speed: 2.1, phase })
  const pinkScreenMat = mats.standard({
    color: 0x40122e,
    emissive: new THREE.Color(p.neonPink),
    emissiveIntensity: 1.8,
    roughness: 0.25,
  })
  pulses.push({ mat: pinkScreenMat, base: 1.8, amp: 0.4, speed: 2.1, phase: phase + 2.1 })
  const signalMat = mats.standard({
    color: 0x0a3340,
    emissive: new THREE.Color(p.mint),
    emissiveIntensity: 2.0,
    roughness: 0.25,
  })
  pulses.push({ mat: signalMat, base: 2.0, amp: 0.55, speed: 3.4, phase: phase + 4.0 })

  // ---- Plinth + equipment hut ------------------------------------------
  plinth(root, mats, 6.0, 5.2)
  root.add(box(4.6, 0.3, 3.5, hutTrimMat, 0, FLOOR + 0.15, 0.35))
  root.add(box(4.4, 1.9, 3.3, hutMat, 0, FLOOR + 0.95, 0.35))
  root.add(roofSlab(mats, 4.4, 3.3, 2.62, 0x4a4362))
  const roofTop = 2.79

  // Front door (center) with step.
  const door = doorUnit(mats, 0.95, 1.75)
  door.group.position.set(0, FLOOR, 2.02)
  root.add(door.group)
  anchors.door = door.anchor
  root.add(box(1.4, 0.16, 0.5, mats.colored(0x6f675c, { roughness: 0.95 }), 0, FLOOR + 0.08, 2.36))

  // Cyan / pink console panels flanking the door.
  for (const [px, screenMat] of [[-1.45, cyanScreenMat], [1.45, pinkScreenMat]] as const) {
    root.add(box(1.04, 0.76, 0.1, hutTrimMat, px, 1.55, 2.02))
    const screen = box(0.84, 0.56, 0.06, screenMat, px, 1.55, 2.08)
    glow.add(screen)
    root.add(box(1.12, 0.08, 0.22, hutTrimMat, px, 1.97, 2.04))
    // Console keys.
    for (let k = 0; k < 3; k++) {
      root.add(box(0.16, 0.05, 0.04, towerLightMat, px - 0.24 + k * 0.24, 1.22, 2.08))
    }
  }

  // Warm side windows on the +X wall (uses the shared window unit).
  for (const wz of [-0.55, 0.95]) {
    const win = windowUnit(mats, 0.72, 0.56)
    win.group.position.set(2.22, 1.68, wz)
    win.group.rotation.y = Math.PI / 2
    root.add(win.group)
  }

  // Roof equipment boxes + vents.
  root.add(box(0.9, 0.55, 0.8, hutTrimMat, -1.5, roofTop + 0.28, 0.9))
  root.add(box(0.7, 0.4, 0.6, towerMat, 1.55, roofTop + 0.2, 0.95))
  root.add(cyl(0.16, 0.2, 0.55, 10, towerMat, 1.55, roofTop + 0.55, 0.95))

  // ---- Tapered lattice tower -------------------------------------------
  // Legs start slightly inside the roof slab so no gap shows at the base.
  const baseY = roofTop - 0.07 // 2.72
  const levels = tier >= 3 ? 8 : tier === 2 ? 7 : 6
  const towerH = tier >= 3 ? 5.0 : tier === 2 ? 4.8 : 4.4
  const topY = baseY + towerH
  const halfBase = 0.82
  const halfTop = 0.32
  const halfAt = (y: number): number => {
    const t = THREE.MathUtils.clamp((y - baseY) / towerH, 0, 1)
    return halfBase + (halfTop - halfBase) * t
  }
  const corner = (y: number, h: number, sx: number, sz: number): THREE.Vector3 =>
    new THREE.Vector3(sx * h, y, TOWER_Z + sz * h)

  // Four main legs.
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    root.add(
      strut(
        corner(baseY, halfBase, sx, sz),
        corner(topY, halfTop, sx, sz),
        0.075,
        towerMat,
      ),
    )
  }

  // Horizontal frames + X braces per bay.
  for (let i = 0; i <= levels; i++) {
    const y = baseY + (towerH * i) / levels
    const h = halfAt(y)
    const cs = [
      corner(y, h, -1, -1),
      corner(y, h, 1, -1),
      corner(y, h, 1, 1),
      corner(y, h, -1, 1),
    ]
    for (let j = 0; j < 4; j++) {
      root.add(strut(cs[j], cs[(j + 1) % 4], 0.045, towerMat))
    }
    if (i < levels) {
      const y2 = baseY + (towerH * (i + 1)) / levels
      const h2 = halfAt(y2)
      const up = [
        corner(y2, h2, -1, -1),
        corner(y2, h2, 1, -1),
        corner(y2, h2, 1, 1),
        corner(y2, h2, -1, 1),
      ]
      for (let j = 0; j < 4; j++) {
        const n = (j + 1) % 4
        root.add(strut(cs[j], up[n], 0.032, towerLightMat))
        root.add(strut(cs[n], up[j], 0.032, towerLightMat))
      }
    }
  }

  // Central mast + internal cable.
  root.add(cyl(0.1, 0.15, towerH + 1.4, 10, towerLightMat, 0, baseY + towerH / 2 + 0.55, TOWER_Z))
  root.add(cyl(0.03, 0.03, towerH - 0.4, 6, hutTrimMat, 0.22, baseY + towerH / 2, TOWER_Z + 0.28))

  // Top service platform.
  root.add(box(1.05, 0.14, 1.05, hutTrimMat, 0, topY + 0.07, TOWER_Z))
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    root.add(cyl(0.035, 0.035, 0.5, 6, towerMat, sx * 0.48, topY + 0.36, TOWER_Z + sz * 0.48))
  }

  // ---- Parabolic dish array --------------------------------------------
  const dishR = tier >= 3 ? 1.75 : tier === 2 ? 1.55 : 1.3
  const dishDepth = tier >= 3 ? 0.5 : tier === 2 ? 0.44 : 0.38
  const dishRig = new THREE.Group()
  dishRig.name = 'relay-dish'
  dishRig.position.set(0, topY + 0.22, TOWER_Z)
  root.add(dishRig)
  anchors.dish = dishRig

  const profile: THREE.Vector2[] = []
  const profileSegs = 14
  for (let i = 0; i <= profileSegs; i++) {
    const r = (dishR * i) / profileSegs
    profile.push(new THREE.Vector2(r, dishDepth * (r / dishR) ** 2))
  }
  const dish = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), dishMat)
  dishRig.add(dish)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(dishR, 0.055, 8, 36), dishRimMat)
  rim.rotation.x = Math.PI / 2
  rim.position.y = dishDepth
  dishRig.add(rim)
  // Rear stiffening rings.
  for (const rr of [0.55, 0.8]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(dishR * rr, 0.03, 6, 28), towerMat)
    ring.rotation.x = Math.PI / 2
    ring.position.y = dishDepth * rr * rr - 0.03
    dishRig.add(ring)
  }

  // Feed tripod + horn at the parabola focus.
  const focus = (dishR * dishR) / (4 * dishDepth)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4
    const rimPt = new THREE.Vector3(Math.cos(a) * dishR * 0.92, dishDepth, Math.sin(a) * dishR * 0.92)
    const feedPt = new THREE.Vector3(0, focus * 0.92, 0)
    dishRig.add(strut(rimPt, feedPt, 0.03, towerLightMat))
  }
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 12), towerLightMat)
  horn.position.y = focus * 0.92 + 0.05
  horn.rotation.x = Math.PI // opening faces the dish
  dishRig.add(horn)

  // Rotating radar sweep arm just above the rim (the `rotor`).
  const sweep = new THREE.Group()
  sweep.position.y = dishDepth + 0.1
  dishRig.add(sweep)
  const arm = box(dishR * 0.92, 0.045, 0.09, signalMat, dishR * 0.46, 0, 0)
  sweep.add(arm)
  const tip = box(0.12, 0.08, 0.12, signalMat, dishR * 0.92, 0, 0)
  sweep.add(tip)
  anchors.rotor = sweep

  // Beacon mast rising from the feed assembly to the pink beacon.
  const beaconStem = cyl(0.045, 0.06, 0.62, 8, towerMat, 0, focus * 0.92 + 0.42, 0)
  dishRig.add(beaconStem)
  const topBeacon = beacon(mats, p.neonPink, 0.42)
  topBeacon.group.position.set(0, focus * 0.92 + 0.72, 0)
  dishRig.add(topBeacon.group)
  const beaconAnchor = new THREE.Object3D()
  beaconAnchor.position.set(0, 0.52, 0) // kit bulb sits at mastH + 0.1
  topBeacon.group.add(beaconAnchor)
  anchors.beacon = beaconAnchor
  blinkers.push({ mat: topBeacon.mat, phase, speed: 4.2, high: 3.2 })

  // ---- Tier II: side antenna masts on the hut roof ---------------------
  if (tier >= 2) {
    for (const [mx, tipColor, tipMat] of [
      [-1.85, p.cyan, cyanScreenMat],
      [1.85, p.neonPink, pinkScreenMat],
    ] as const) {
      root.add(cyl(0.05, 0.08, 1.9, 8, towerMat, mx, roofTop + 0.95, -1.15))
      root.add(box(0.7, 0.06, 0.06, towerLightMat, mx, roofTop + 1.55, -1.15))
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), tipMat)
      tip.position.set(mx, roofTop + 1.98, -1.15)
      root.add(tip)
      blinkers.push({
        mat: tipMat,
        phase: phase + (mx > 0 ? 1.6 : 0),
        speed: 3.1,
        high: 2.6,
      })
      // Small guy-wire struts.
      root.add(
        strut(
          new THREE.Vector3(mx, roofTop + 1.2, -1.15),
          new THREE.Vector3(mx * 0.7, roofTop + 0.05, -0.5),
          0.02,
          towerMat,
        ),
      )
    }
  }

  // ---- Tier III: tower signal panels + side array ----------------------
  if (tier >= 3) {
    const panelY = baseY + towerH * 0.52
    const ph = halfAt(panelY)
    root.add(box(ph * 2 + 0.5, 0.09, 0.09, towerLightMat, 0, panelY, TOWER_Z + ph + 0.02))
    for (const px of [-0.55, 0.55]) {
      root.add(box(0.66, 0.5, 0.07, hutTrimMat, px, panelY, TOWER_Z + ph + 0.06))
      const screen = box(0.52, 0.36, 0.05, signalMat, px, panelY, TOWER_Z + ph + 0.11)
      glow.add(screen)
    }

    // Side-mounted secondary array on an arm.
    const armY = baseY + towerH * 0.68
    const armH = halfAt(armY)
    root.add(
      strut(
        new THREE.Vector3(armH, armY, TOWER_Z),
        new THREE.Vector3(1.75, armY + 0.25, TOWER_Z + 0.15),
        0.05,
        towerMat,
      ),
    )
    const sideDish = new THREE.Group()
    sideDish.position.set(1.85, armY + 0.3, TOWER_Z + 0.18)
    sideDish.rotation.z = -0.5
    root.add(sideDish)
    const smallProfile: THREE.Vector2[] = []
    for (let i = 0; i <= 10; i++) {
      const r = (0.46 * i) / 10
      smallProfile.push(new THREE.Vector2(r, 0.16 * (r / 0.46) ** 2))
    }
    sideDish.add(new THREE.Mesh(new THREE.LatheGeometry(smallProfile, 20), dishMat))
    const smallRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 24), dishRimMat)
    smallRim.rotation.x = Math.PI / 2
    smallRim.position.y = 0.16
    sideDish.add(smallRim)
    const sideFeed = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), signalMat)
    sideFeed.position.y = 0.42
    sideDish.add(sideFeed)
  }

  // Deterministic rivets around the hut base trim.
  const rivetGeo = new THREE.SphereGeometry(0.05, 8, 6)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const rx = Math.cos(a) * 2.25
    const rz = 0.35 + Math.sin(a) * 1.7
    const rivet = new THREE.Mesh(rivetGeo, towerLightMat)
    rivet.position.set(rx, FLOOR + 0.32, rz)
    rivet.scale.setScalar(0.8 + hash01(seed, 3, i) * 0.4)
    root.add(rivet)
  }

  shadowed(root)

  let age = 0
  return {
    root,
    anchors,
    update: (dt, t) => {
      age += Math.min(dt, 0.05)
      sweep.rotation.y = age * 1.5
      for (const b of blinkers) {
        const on = Math.sin(t * b.speed + b.phase) > 0.1
        b.mat.emissiveIntensity = on ? b.high : 0.12
      }
      for (const q of pulses) {
        q.mat.emissiveIntensity = Math.max(
          0.1,
          q.base + Math.sin(t * q.speed + q.phase) * q.amp,
        )
      }
    },
  }
}

registerModel('building:relay', relayFactory)
