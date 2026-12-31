/**
 * L12 LANDMARKS lane — colony silhouette factories.
 *
 * Evidence base (old client):
 *  - data/world.ts `landmarks` is the authoritative placement list
 *    (tower/solar/dome/beacon/gate/lander/rig/tent + the ARK entry).
 *  - scenes/art.ts drawScenery() renders each non-ark entry via
 *    landmarkSprite()/the tower/dome/lander/tent/rig/pylon painters, and
 *    expands `solar` into four panel props at fixed pixel offsets.
 *
 * The task brief also named waterTower / roadBridge / railViaduct archetypes
 * that do NOT exist as colony data points in this checkout (the only viaduct
 * is the expedition SITES.viaduct at (21,30), owned by the expedition lanes).
 * Those factories are provided + registered for reuse but are not placed by
 * createLandmarksLayer; see the lane report for the integration note.
 */
import * as THREE from 'three'
import type { BuiltModel, ModelContext } from '../../contracts'
import {
  beaconMaterial,
  beam,
  box,
  cyl,
  disposeGeometries,
  shadowed,
  sphere,
} from './landmarkKit'

export interface LandmarkOptions {
  seed?: number
  variant?: number
}

type LandmarkFactory = (ctx: ModelContext, opts?: LandmarkOptions) => BuiltModel

function done(
  root: THREE.Group,
  anchors: Record<string, THREE.Object3D> = {},
  update?: BuiltModel['update'],
): BuiltModel {
  shadowed(root)
  return { root, anchors, update, dispose: () => disposeGeometries(root) }
}

function anchorAt(
  anchors: Record<string, THREE.Object3D>,
  parent: THREE.Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
): THREE.Object3D {
  const a = new THREE.Object3D()
  a.name = name
  a.position.set(x, y, z)
  parent.add(a)
  anchors[name] = a
  return a
}

// ---------------------------------------------------------------------------
// commTower — tall lattice tower with equipment cabin, dish and beacon.
// Data `tower` points: (23,15) Glassline dispatch, (9,19) Tunnel B, (32,7).
// ---------------------------------------------------------------------------
export const createCommTower: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:commTower'
  const anchors: Record<string, THREE.Object3D> = {}
  const metal = mats.colored(0x5a5878, { roughness: 0.5, metalness: 0.72 })
  const trim = mats.colored(0x8a84a8, { roughness: 0.42, metalness: 0.78 })
  const dark = mats.colored(0x353049, { roughness: 0.62, metalness: 0.55 })

  root.add(box(2.3, 0.4, 2.3, mats.colored(0x6f675c, { roughness: 0.95 }), 0, 0.2, 0))
  root.add(box(1.7, 0.28, 1.7, dark, 0, 0.54, 0))

  const y0 = 0.55
  const y1 = 5.5
  const h0 = 0.82
  const h1 = 0.46
  const corner = (sx: number, sz: number, y: number) => {
    const t = THREE.MathUtils.clamp((y - y0) / (y1 - y0), 0, 1)
    return new THREE.Vector3(
      THREE.MathUtils.lerp(sx * h0, sx * h1, t),
      y,
      THREE.MathUtils.lerp(sz * h0, sz * h1, t),
    )
  }
  const signs = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const
  for (const [sx, sz] of signs) beam(root, corner(sx, sz, y0), corner(sx, sz, y1), 0.09, metal, 8)
  const levels = [1.6, 2.7, 3.8, 4.9]
  for (const y of levels) {
    for (let i = 0; i < 4; i++) {
      const [ax, az] = signs[i]
      const [bx, bz] = signs[(i + 1) % 4]
      beam(root, corner(ax, az, y), corner(bx, bz, y), 0.05, trim, 6)
    }
  }
  const allY = [y0, ...levels, y1]
  for (let k = 0; k < allY.length - 1; k++) {
    for (let i = 0; i < 4; i++) {
      const [ax, az] = signs[i]
      const [bx, bz] = signs[(i + 1) % 4]
      if ((k + i) % 2 === 0) beam(root, corner(ax, az, allY[k]), corner(bx, bz, allY[k + 1]), 0.032, trim, 5)
      else beam(root, corner(bx, bz, allY[k]), corner(ax, az, allY[k + 1]), 0.032, trim, 5)
    }
  }

  // Equipment cabin + lit windows.
  root.add(box(1.5, 1.05, 1.5, mats.colored(0x4a4462, { roughness: 0.55, metalness: 0.5 }), 0, 4.5, 0))
  const winMat = mats.standard({
    color: 0x241f38, emissive: new THREE.Color(0xd77fb8), emissiveIntensity: 1.5, roughness: 0.3,
  })
  for (const [wx, wz, ry] of [[0, 0.76, 0], [0, -0.76, Math.PI], [0.76, 0, Math.PI / 2], [-0.76, 0, -Math.PI / 2]] as const) {
    const w = box(0.72, 0.42, 0.05, winMat, wx, 4.55, wz)
    w.rotation.y = ry
    root.add(w)
  }
  root.add(box(1.56, 0.12, 1.56, trim, 0, 5.08, 0))
  root.add(box(1.5, 0.12, 1.5, dark, 0, 5.56, 0))

  // Mast + crossbars + beacon.
  root.add(cyl(0.045, 0.07, 2.1, 10, trim, 0, 6.6, 0))
  root.add(box(1.0, 0.05, 0.05, trim, 0, 6.35, 0))
  root.add(box(0.66, 0.04, 0.04, trim, 0, 6.85, 0))
  const beaconMat = beaconMaterial(mats, 0xff8fc7)
  root.add(sphere(0.13, 14, 10, beaconMat, 0, 7.72, 0))
  anchorAt(anchors, root, 'beacon', 0, 7.8, 0)

  // Dish.
  const dishPivot = new THREE.Group()
  dishPivot.position.set(0, 5.95, 0.55)
  const dishMat = mats.colored(0xb9c2c4, { roughness: 0.35, metalness: 0.8, side: THREE.DoubleSide })
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2.6), dishMat)
  dish.rotation.x = -0.8
  dish.castShadow = true
  dishPivot.add(dish)
  root.add(dishPivot)

  return done(root, anchors, (dt, t) => {
    beaconMat.emissiveIntensity = 2 + Math.sin(t * 3) * 0.9
    winMat.emissiveIntensity = 1.3 + Math.sin(t * 1.7) * 0.25
    dishPivot.rotation.y += dt * 0.35
  })
}

// ---------------------------------------------------------------------------
// waterTower — four-leg trestle, big tank, conical roof, pipe and ladder.
// No data point in this checkout; provided for the landmark checklist.
// ---------------------------------------------------------------------------
export const createWaterTower: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:waterTower'
  const anchors: Record<string, THREE.Object3D> = {}
  const steel = mats.colored(0x5a6478, { roughness: 0.5, metalness: 0.7 })
  const tankMat = mats.colored(0x4f8a96, { roughness: 0.45, metalness: 0.55 })
  root.add(box(2.3, 0.22, 2.3, mats.colored(0x6f675c, { roughness: 0.95 }), 0, 0.11, 0))
  const signs = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const
  for (const [sx, sz] of signs) {
    beam(root, new THREE.Vector3(sx * 0.95, 0.2, sz * 0.95), new THREE.Vector3(sx * 0.62, 4.1, sz * 0.62), 0.09, steel, 8)
  }
  for (const y of [1.4, 2.7]) {
    const h = THREE.MathUtils.lerp(0.95, 0.62, (y - 0.2) / 3.9)
    for (let i = 0; i < 4; i++) {
      const [ax, az] = signs[i]
      const [bx, bz] = signs[(i + 1) % 4]
      beam(root, new THREE.Vector3(ax * h, y, az * h), new THREE.Vector3(bx * h, y, bz * h), 0.045, steel, 6)
    }
  }
  root.add(box(2.5, 0.2, 2.5, steel, 0, 4.15, 0))
  // Hopper + tank + bands + roof.
  root.add(cyl(0.55, 1.25, 0.55, 22, tankMat, 0, 4.5, 0))
  root.add(cyl(1.35, 1.35, 1.7, 26, tankMat, 0, 5.55, 0))
  for (const by of [4.85, 5.55, 6.25]) {
    const band = cyl(1.38, 1.38, 0.12, 26, steel, 0, by, 0)
    root.add(band)
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.52, 0.75, 26), mats.colored(0x39415a, { roughness: 0.5, metalness: 0.6 }))
  roof.position.y = 6.78
  roof.castShadow = true
  root.add(roof)
  // Pipe + ladder.
  root.add(cyl(0.11, 0.11, 2.6, 10, steel, 0.9, 2.7, 0.7))
  root.add(box(0.5, 0.1, 0.1, steel, 0.68, 1.5, 0.7))
  for (let i = 0; i < 9; i++) root.add(box(0.4, 0.04, 0.04, steel, -0.72, 0.7 + i * 0.36, 0.72))
  root.add(box(0.05, 3.2, 0.05, steel, -0.92, 2.1, 0.72))
  root.add(box(0.05, 3.2, 0.05, steel, -0.52, 2.1, 0.72))
  const beaconMat = beaconMaterial(mats, 0xffd18e)
  root.add(sphere(0.1, 12, 8, beaconMat, 0, 7.22, 0))
  anchorAt(anchors, root, 'beacon', 0, 7.3, 0)
  return done(root, anchors, (_dt, t) => {
    beaconMat.emissiveIntensity = 1.8 + Math.sin(t * 2.4) * 0.6
  })
}

// ---------------------------------------------------------------------------
// roadBridge — deck, lane markings, rails, piers and abutments.
// No data point; reusable archetype for a road/water crossing.
// ---------------------------------------------------------------------------
export const createRoadBridge: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:roadBridge'
  const concrete = mats.colored(0x8a8175, { roughness: 0.92 })
  const asphalt = mats.colored(0x47404c, { roughness: 0.96 })
  const steel = mats.colored(0x5a6478, { roughness: 0.5, metalness: 0.65 })
  const line = mats.colored(0xe7b14c, { roughness: 0.7 })

  root.add(box(10.4, 0.35, 2.9, concrete, 0, 1.45, 0))
  root.add(box(10.2, 0.07, 2.4, asphalt, 0, 1.66, 0))
  for (let i = -3; i <= 3; i++) root.add(box(0.55, 0.02, 0.09, line, i * 1.35, 1.71, 0))
  for (const side of [-1, 1]) {
    root.add(box(10.4, 0.2, 0.2, concrete, 0, 1.78, side * 1.36))
    root.add(box(10.2, 0.08, 0.08, steel, 0, 2.42, side * 1.36))
    root.add(box(10.2, 0.06, 0.06, steel, 0, 2.08, side * 1.36))
    for (let i = 0; i <= 8; i++) root.add(box(0.08, 0.72, 0.08, steel, -5 + i * 1.25, 2.08, side * 1.36))
  }
  for (const px of [-3.3, 0, 3.3]) {
    for (const pz of [-0.95, 0.95]) root.add(box(0.46, 1.4, 0.46, concrete, px, 0.7, pz))
    root.add(box(0.62, 0.3, 2.5, concrete, px, 1.32, 0))
  }
  for (const ex of [-5.1, 5.1]) root.add(box(0.7, 1.25, 2.7, concrete, ex, 0.62, 0))
  const anchors: Record<string, THREE.Object3D> = {}
  anchorAt(anchors, root, 'deck', 0, 1.75, 0)
  return done(root, anchors)
}

// ---------------------------------------------------------------------------
// railViaduct — three real arched openings (extruded wall with holes),
// brick piers, cornice, road deck and parapets. Mirrors expeditionArt.viaduct.
// ---------------------------------------------------------------------------
function archHole(cx: number, width: number, springY: number, baseY: number): THREE.Path {
  const r = width / 2
  const p = new THREE.Path()
  p.moveTo(cx - r, baseY)
  p.lineTo(cx - r, springY)
  p.absarc(cx, springY, r, Math.PI, 0, true)
  p.lineTo(cx + r, baseY)
  p.lineTo(cx - r, baseY)
  return p
}

export const createRailViaduct: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:railViaduct'
  const brick = mats.colored(0x8a6858, { roughness: 0.92 })
  const brickLight = mats.colored(0x9a7460, { roughness: 0.9 })
  const concrete = mats.colored(0x6f675c, { roughness: 0.95 })
  const asphalt = mats.colored(0x4a4048, { roughness: 0.96 })
  const trim = mats.colored(0xc9a06a, { roughness: 0.7, metalness: 0.1 })

  const wall = new THREE.Shape()
  wall.moveTo(-6, 0)
  wall.lineTo(6, 0)
  wall.lineTo(6, 3.3)
  wall.lineTo(-6, 3.3)
  wall.closePath()
  wall.holes.push(archHole(-3.7, 2.1, 1.5, 0.12), archHole(0, 2.1, 1.5, 0.12), archHole(3.7, 2.1, 1.5, 0.12))
  const wallGeo = new THREE.ExtrudeGeometry(wall, {
    depth: 2.2,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 1,
  })
  wallGeo.translate(0, 0, -1.1)
  const wallMesh = new THREE.Mesh(wallGeo, brick)
  wallMesh.castShadow = true
  wallMesh.receiveShadow = true
  root.add(wallMesh)

  // Pier footings + arch keystones + cornice.
  for (const fx of [-5.38, -1.85, 1.85, 5.38]) root.add(box(1.5, 0.24, 2.5, concrete, fx, 0.12, 0))
  for (const kx of [-3.7, 0, 3.7]) root.add(box(0.34, 0.42, 2.3, brickLight, kx, 2.62, 0))
  root.add(box(12.3, 0.2, 2.34, brickLight, 0, 3.4, 0))
  // Deck + road + markings + parapets.
  root.add(box(12.5, 0.24, 2.6, concrete, 0, 3.6, 0))
  root.add(box(12.3, 0.06, 2.1, asphalt, 0, 3.75, 0))
  for (let i = -4; i <= 4; i++) root.add(box(0.6, 0.02, 0.08, trim, i * 1.3, 3.79, 0))
  for (const side of [-1, 1]) {
    root.add(box(12.5, 0.42, 0.18, brickLight, 0, 3.98, side * 1.22))
    root.add(box(12.5, 0.1, 0.24, concrete, 0, 4.22, side * 1.22))
  }
  // A little scattered brick debris.
  for (const [dx, dz, r] of [[-4.6, 1.5, 0.2], [2.9, -1.5, 0.16], [5.2, 1.4, 0.22]] as const) {
    root.add(box(r * 2, r, r * 1.4, brickLight, dx, r / 2, dz))
  }
  const anchors: Record<string, THREE.Object3D> = {}
  anchorAt(anchors, root, 'deck', 0, 3.8, 0)
  return done(root, anchors)
}

// ---------------------------------------------------------------------------
// bioDome — ribbed greenhouse dome with interior planting.
// Data `dome` points: (20,40) Vault, (11,53).
// ---------------------------------------------------------------------------
export const createBioDome: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:bioDome'
  const anchors: Record<string, THREE.Object3D> = {}
  const base = mats.colored(0x3a5250, { roughness: 0.7, metalness: 0.3 })
  const rib = mats.colored(0x6aa58a, { roughness: 0.45, metalness: 0.55 })
  root.add(cyl(2.55, 2.65, 0.5, 30, base, 0, 0.25, 0))
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.12, 10, 36), rib)
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.52
  ring.castShadow = true
  root.add(ring)

  const glass = mats.standard({
    color: 0x9fe8d8, transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0.1,
    emissive: new THREE.Color(0x1d5a4c), emissiveIntensity: 0.5, side: THREE.DoubleSide,
  })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.35, 34, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass)
  dome.position.y = 0.52
  dome.castShadow = false
  dome.receiveShadow = true
  root.add(dome)
  // Meridian ribs.
  for (let i = 0; i < 8; i++) {
    const ribMesh = new THREE.Mesh(new THREE.TorusGeometry(2.37, 0.045, 6, 30, Math.PI), rib)
    ribMesh.position.y = 0.52
    ribMesh.rotation.y = (i * Math.PI) / 8
    ribMesh.castShadow = true
    root.add(ribMesh)
  }
  // Latitude rings.
  for (const h of [0.95, 1.75]) {
    const r = Math.sqrt(Math.max(0.1, 2.35 * 2.35 - h * h))
    const lat = new THREE.Mesh(new THREE.TorusGeometry(r, 0.04, 6, 36), rib)
    lat.rotation.x = Math.PI / 2
    lat.position.y = 0.52 + h
    lat.castShadow = true
    root.add(lat)
  }
  // Entrance + porch.
  root.add(box(0.95, 1.15, 0.14, mats.colored(0x1d2a2c, { roughness: 0.6 }), 0, 1.05, 2.32))
  root.add(box(1.2, 0.12, 0.8, mats.colored(0x6f675c, { roughness: 0.95 }), 0, 0.06, 2.62))
  const doorGlow = mats.standard({ color: 0x14352c, emissive: new THREE.Color(0x8ff7d8), emissiveIntensity: 1.6 })
  root.add(box(0.7, 0.08, 0.05, doorGlow, 0, 1.5, 2.4))
  // Interior planters + foliage + grow lamps.
  const leaf = mats.colored(0x4f8a5b, { roughness: 0.85 })
  const leafGlow = mats.standard({ color: 0x23402e, emissive: new THREE.Color(0x9ff6c8), emissiveIntensity: 1.3 })
  for (const [px, pz] of [[-1.1, -0.6], [1.0, -0.8], [0.2, 0.9], [-0.7, 0.8]] as const) {
    root.add(box(0.8, 0.3, 0.5, base, px, 0.68, pz))
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), leaf)
    bush.position.set(px, 1.05, pz)
    bush.castShadow = true
    root.add(bush)
    root.add(sphere(0.08, 8, 6, leafGlow, px + 0.15, 1.32, pz))
  }
  for (const lx of [-0.9, 0.9]) {
    root.add(cyl(0.03, 0.03, 1.4, 6, rib, lx, 1.3, -0.2))
    root.add(sphere(0.12, 10, 8, doorGlow, lx, 2.0, -0.2))
  }
  anchorAt(anchors, root, 'door', 0, 1.1, 2.7)
  anchorAt(anchors, root, 'glow', 0, 1.6, 0)
  shadowed(root)
  dome.castShadow = false
  return {
    root,
    anchors,
    update: (_dt, t) => {
      doorGlow.emissiveIntensity = 1.5 + Math.sin(t * 1.8) * 0.3
      leafGlow.emissiveIntensity = 1.2 + Math.sin(t * 2.3 + 1) * 0.3
    },
    dispose: () => disposeGeometries(root),
  }
}

// ---------------------------------------------------------------------------
// beaconPylon — slim coast beacon with a glowing cyan spine.
// Data `beacon` points: (76,37) Ion Coast beacon, (82,50) shore beacon.
// ---------------------------------------------------------------------------
export const createBeaconPylon: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:beaconPylon'
  const anchors: Record<string, THREE.Object3D> = {}
  const steel = mats.colored(0x4a4860, { roughness: 0.5, metalness: 0.7 })
  root.add(box(0.95, 0.28, 0.95, mats.colored(0x6f675c, { roughness: 0.95 }), 0, 0.14, 0))
  root.add(cyl(0.15, 0.3, 3.1, 12, steel, 0, 1.83, 0))
  const spineMat = mats.standard({ color: 0x0c3038, emissive: new THREE.Color(0x9ff6dc), emissiveIntensity: 2 })
  root.add(box(0.12, 2.1, 0.06, spineMat, 0, 1.95, 0.24))
  root.add(box(0.52, 0.4, 0.52, steel, 0, 3.5, 0))
  const beaconMat = beaconMaterial(mats, 0x9ff6dc)
  root.add(sphere(0.16, 14, 10, beaconMat, 0, 3.85, 0))
  root.add(cyl(0.03, 0.03, 0.7, 8, steel, 0, 4.25, 0))
  anchorAt(anchors, root, 'beacon', 0, 4.0, 0)
  return done(root, anchors, (_dt, t) => {
    beaconMat.emissiveIntensity = 2 + Math.sin(t * 3.4) * 1
    spineMat.emissiveIntensity = 1.7 + Math.sin(t * 2.1) * 0.4
  })
}

// ---------------------------------------------------------------------------
// gatePylon — short road/gate marker post with warm lamp and teal plate.
// Data `gate` points: (32,28),(63,28),(51,28),(43,32).
// ---------------------------------------------------------------------------
export const createGatePylon: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:gatePylon'
  const anchors: Record<string, THREE.Object3D> = {}
  const pillar = mats.colored(0x5a5c70, { roughness: 0.6, metalness: 0.45 })
  root.add(box(1.1, 0.24, 1.1, mats.colored(0x6f675c, { roughness: 0.95 }), 0, 0.12, 0))
  root.add(box(0.56, 2.1, 0.56, pillar, 0, 1.29, 0))
  root.add(box(0.78, 0.18, 0.78, mats.colored(0x47455e, { roughness: 0.5, metalness: 0.6 }), 0, 2.42, 0))
  const slit = mats.standard({ color: 0x0c3038, emissive: new THREE.Color(0x7fe6d0), emissiveIntensity: 1.7 })
  root.add(box(0.12, 1.3, 0.05, slit, 0, 1.35, 0.3))
  const lampMat = beaconMaterial(mats, 0xffd38a)
  root.add(box(0.34, 0.22, 0.34, lampMat, 0, 2.66, 0))
  root.add(box(0.5, 0.28, 0.06, mats.colored(0x2c2a3c, { roughness: 0.6 }), 0, 2.1, 0.31))
  anchorAt(anchors, root, 'lamp', 0, 2.8, 0)
  return done(root, anchors, (_dt, t) => {
    lampMat.emissiveIntensity = 1.8 + Math.sin(t * 2.6) * 0.5
  })
}

// ---------------------------------------------------------------------------
// lander — grounded shuttle/lander with four legs, cockpit and engines.
// Data `lander`: (59,36).
// ---------------------------------------------------------------------------
export const createLander: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:lander'
  const anchors: Record<string, THREE.Object3D> = {}
  const hull = mats.colored(0x7a6470, { roughness: 0.55, metalness: 0.45 })
  const dark = mats.colored(0x3a2f3f, { roughness: 0.62, metalness: 0.5 })
  const steel = mats.colored(0x5d5068, { roughness: 0.5, metalness: 0.65 })

  // Legs + pads.
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    beam(root, new THREE.Vector3(sx * 1.4, 1.15, sz * 0.75), new THREE.Vector3(sx * 1.85, 0.16, sz * 1.15), 0.09, steel, 8)
    root.add(box(0.72, 0.12, 0.5, dark, sx * 1.9, 0.06, sz * 1.18))
  }
  // Capsule fuselage along X.
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 2.3, 8, 20), hull)
  body.rotation.z = Math.PI / 2
  body.position.y = 1.55
  body.castShadow = true
  body.receiveShadow = true
  root.add(body)
  root.add(box(2.7, 0.45, 1.25, dark, 0, 1.05, 0))
  // Cockpit.
  root.add(box(1.25, 0.55, 1.05, mats.colored(0x8d6870, { roughness: 0.5, metalness: 0.4 }), 1.15, 2.12, 0))
  const cockpitMat = mats.standard({ color: 0x12303a, emissive: new THREE.Color(0x6fb8c4), emissiveIntensity: 1.5, roughness: 0.2 })
  root.add(box(0.7, 0.3, 0.06, cockpitMat, 1.45, 2.16, 0.54))
  root.add(box(0.7, 0.3, 0.06, cockpitMat, 1.45, 2.16, -0.54))
  root.add(box(0.06, 0.3, 0.7, cockpitMat, 1.79, 2.16, 0))
  // Cabin windows.
  const warm = mats.standard({ color: 0x3a2a18, emissive: new THREE.Color(0xffd38a), emissiveIntensity: 1.6 })
  for (const side of [-1, 1]) for (const wx of [-0.7, 0, 0.7]) {
    root.add(box(0.34, 0.26, 0.05, warm, wx, 1.62, side * 0.84))
  }
  // Fins + engines.
  root.add(box(0.14, 0.85, 0.85, dark, -1.95, 2.15, 0))
  for (const side of [-1, 1]) root.add(box(0.85, 0.1, 0.45, dark, -1.55, 1.5, side * 0.95))
  const engineGlow = mats.standard({ color: 0x2a1a10, emissive: new THREE.Color(0xffb070), emissiveIntensity: 2.2 })
  for (const ez of [-0.5, 0.5]) {
    const eng = cyl(0.3, 0.38, 0.5, 18, steel, -2.2, 1.4, ez)
    eng.rotation.z = Math.PI / 2
    root.add(eng)
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), engineGlow)
    disc.rotation.y = -Math.PI / 2
    disc.position.set(-2.47, 1.4, ez)
    root.add(disc)
  }
  // Door + antenna + beacon.
  root.add(box(0.58, 0.78, 0.08, dark, 0.2, 1.25, 0.86))
  root.add(cyl(0.03, 0.04, 0.8, 8, steel, -0.9, 2.7, 0))
  const beaconMat = beaconMaterial(mats, 0xffb070)
  root.add(sphere(0.1, 12, 8, beaconMat, -0.9, 3.15, 0))
  anchorAt(anchors, root, 'door', 0.2, 1.3, 1.0)
  anchorAt(anchors, root, 'beacon', -0.9, 3.2, 0)
  anchorAt(anchors, root, 'glow', 0, 1.7, 0)
  return done(root, anchors, (_dt, t) => {
    beaconMat.emissiveIntensity = 1.8 + Math.sin(t * 3.2) * 0.8
    engineGlow.emissiveIntensity = 2 + Math.sin(t * 6.5) * 0.4
  })
}

// ---------------------------------------------------------------------------
// rig — skid-mounted field machinery with tank, panel and lamp mast.
// Data `rig`: (43,23),(53,33).
// ---------------------------------------------------------------------------
export const createRig: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:rig'
  const steel = mats.colored(0x4f4860, { roughness: 0.55, metalness: 0.6 })
  const dark = mats.colored(0x2e2a3b, { roughness: 0.65, metalness: 0.45 })
  for (const sz of [-0.55, 0.55]) root.add(box(2.0, 0.14, 0.18, dark, 0, 0.07, sz))
  root.add(box(1.7, 0.16, 1.2, steel, 0, 0.22, 0))
  root.add(box(1.15, 0.85, 0.85, mats.colored(0x5c5468, { roughness: 0.6, metalness: 0.4 }), -0.1, 0.72, 0))
  root.add(box(0.52, 0.46, 0.1, dark, -0.18, 0.82, 0.46))
  const screen = mats.standard({ color: 0x332410, emissive: new THREE.Color(0xe5ad62), emissiveIntensity: 1.7 })
  root.add(box(0.4, 0.16, 0.04, screen, -0.18, 0.9, 0.52))
  root.add(cyl(0.22, 0.22, 0.85, 14, mats.colored(0x857a8c, { roughness: 0.5, metalness: 0.6 }), 0.55, 0.78, -0.2))
  // Mast + lamp.
  root.add(cyl(0.04, 0.05, 1.5, 8, steel, -0.62, 1.25, -0.35))
  const lampMat = beaconMaterial(mats, 0xffd38a)
  root.add(sphere(0.12, 12, 8, lampMat, -0.62, 2.05, -0.35))
  // Hose arc.
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 18, Math.PI * 1.25), dark)
  hose.position.set(0.45, 0.55, 0.45)
  hose.rotation.z = -0.6
  hose.castShadow = true
  root.add(hose)
  // Crates.
  root.add(box(0.42, 0.38, 0.42, mats.colored(0x8a5a3b, { roughness: 0.85 }), 0.72, 0.42, 0.42))
  root.add(box(0.34, 0.3, 0.34, mats.colored(0x6f4a32, { roughness: 0.85 }), 0.78, 0.36, -0.5))
  const anchors: Record<string, THREE.Object3D> = {}
  anchorAt(anchors, root, 'lamp', -0.62, 2.1, -0.35)
  return done(root, anchors, (_dt, t) => {
    lampMat.emissiveIntensity = 1.7 + Math.sin(t * 4) * 0.6
    screen.emissiveIntensity = 1.5 + Math.sin(t * 2.2) * 0.3
  })
}

// ---------------------------------------------------------------------------
// tent — A-frame cloth tent with warm entrance and supply crates.
// Data `tent`: (39,33),(49,24); variant alternates red / blue like old art.
// ---------------------------------------------------------------------------
export const createTent: LandmarkFactory = (ctx, opts) => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:tent'
  const variant = opts?.variant ?? 0
  const clothColor = variant % 2 ? 0x5a7f90 : 0x9a6168
  const cloth = mats.colored(clothColor, { roughness: 0.92 })
  const clothDark = mats.colored(variant % 2 ? 0x3f5a6e : 0x6a3f4a, { roughness: 0.95 })

  const tri = new THREE.Shape()
  tri.moveTo(-1.25, 0)
  tri.lineTo(1.25, 0)
  tri.lineTo(0, 1.55)
  tri.closePath()
  const tentGeo = new THREE.ExtrudeGeometry(tri, { depth: 2.3, bevelEnabled: false })
  tentGeo.translate(0, 0, -1.15)
  const tent = new THREE.Mesh(tentGeo, cloth)
  tent.castShadow = true
  tent.receiveShadow = true
  root.add(tent)
  // Entrance triangle + warm interior.
  const doorShape = new THREE.Shape()
  doorShape.moveTo(-0.55, 0.02)
  doorShape.lineTo(0.55, 0.02)
  doorShape.lineTo(0, 1.0)
  doorShape.closePath()
  const door = new THREE.Mesh(new THREE.ShapeGeometry(doorShape), clothDark)
  door.position.set(0, 0, 1.17)
  root.add(door)
  const warm = mats.standard({ color: 0x3a2a18, emissive: new THREE.Color(0xffc98a), emissiveIntensity: 1.5 })
  const innerShape = new THREE.Shape()
  innerShape.moveTo(-0.34, 0.04)
  innerShape.lineTo(0.34, 0.04)
  innerShape.lineTo(0, 0.72)
  innerShape.closePath()
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(innerShape), warm)
  inner.position.set(0, 0, 1.19)
  root.add(inner)
  // Ridge pole + front poles + guy lines.
  const ridge = cyl(0.04, 0.04, 2.5, 8, mats.colored(0x8a6f66, { roughness: 0.8 }), 0, 1.56, 0)
  ridge.rotation.x = Math.PI / 2
  root.add(ridge)
  for (const sz of [-1.15, 1.15]) {
    root.add(cyl(0.045, 0.045, 1.5, 8, clothDark, -1.18, 0.75, sz))
    root.add(cyl(0.045, 0.045, 1.5, 8, clothDark, 1.18, 0.75, sz))
    beam(root, new THREE.Vector3(0, 1.5, sz), new THREE.Vector3(-1.55, 0.05, sz * 1.35), 0.018, clothDark, 5)
    beam(root, new THREE.Vector3(0, 1.5, sz), new THREE.Vector3(1.55, 0.05, sz * 1.35), 0.018, clothDark, 5)
  }
  // Crates + bedroll.
  root.add(box(0.52, 0.42, 0.46, mats.colored(0x8a5a3b, { roughness: 0.85 }), 1.55, 0.21, 0.5))
  root.add(box(0.44, 0.34, 0.4, mats.colored(0x6f4a32, { roughness: 0.85 }), 1.6, 0.17, -0.1))
  root.add(box(0.7, 0.16, 0.4, mats.colored(0x7a6a86, { roughness: 0.9 }), -1.5, 0.08, -0.4))
  const anchors: Record<string, THREE.Object3D> = {}
  anchorAt(anchors, root, 'glow', 0, 0.7, 1.2)
  return done(root, anchors, (_dt, t) => {
    warm.emissiveIntensity = 1.4 + Math.sin(t * 2.2) * 0.25
  })
}

// ---------------------------------------------------------------------------
// solarArray — four tilted panels at the exact offsets used by the old scene
// (art.ts drawScenery solar branch), rooted at the data solar point.
// ---------------------------------------------------------------------------
const SOLAR_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-13 / 16, (6 - 10) / 16],
  [11 / 16, (6 - 10) / 16],
  [-9 / 16, (6 + 3) / 16],
  [15 / 16, (6 + 3) / 16],
]

export const createSolarArray: LandmarkFactory = ctx => {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'landmark:solarArray'
  const panelMat = mats.colored(0x1d3550, { roughness: 0.28, metalness: 0.65 })
  const frameMat = mats.colored(0x9aa7b5, { roughness: 0.35, metalness: 0.8 })
  for (const [ox, oz] of SOLAR_OFFSETS) {
    const g = new THREE.Group()
    g.position.set(ox, 0, oz)
    g.add(cyl(0.05, 0.08, 0.7, 8, frameMat, 0, 0.35, 0))
    const tilt = new THREE.Group()
    tilt.position.y = 0.78
    tilt.rotation.x = -0.52
    tilt.add(box(1.45, 0.06, 0.95, panelMat, 0, 0, 0))
    tilt.add(box(1.5, 0.07, 0.07, frameMat, 0, 0.02, 0.48))
    tilt.add(box(1.5, 0.07, 0.07, frameMat, 0, 0.02, -0.48))
    tilt.add(box(0.07, 0.07, 0.95, frameMat, 0.74, 0.02, 0))
    tilt.add(box(0.07, 0.07, 0.95, frameMat, -0.74, 0.02, 0))
    tilt.add(box(0.04, 0.07, 0.9, frameMat, 0, 0.03, 0))
    g.add(tilt)
    root.add(g)
  }
  return done(root)
}
