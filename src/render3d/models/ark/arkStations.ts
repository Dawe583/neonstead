/**
 * L12 ARK lane — the five restoration project modules.
 *
 * Ids and coordinates come straight from data/story.ts ARK_PROJECTS:
 * medbay, hydroponics, fabricator, signalArchive, shuttleBay.
 *
 * The modules are compact exterior units that attach to named
 * `station:<id>` anchors on the Ark hull (see ARK_STATION_SLOTS). The slot
 * layout is a readable deck/hull composition; the raw data tiles are only
 * 1-2 tiles from ARK and all sit inside the ship footprint, so the old 2D
 * painting likewise arranged these as modules on the hull facade rather
 * than as separate ground buildings.
 */
import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { ArkProjectId } from '../../../data/story'
import type { BuiltModel, ModelContext } from '../../contracts'
import { box, cyl, disposeGeometries, shadowed, sphere } from './arkKit'

/** Main deck surface Y in ship-local space (deck plate top). */
export const ARK_DECK_TOP = 2.66

export interface StationSlot {
  /** Ship-local anchor position (the surface the module base sits on). */
  position: [number, number, number]
  /** Anchor yaw; module fronts are modelled toward +Z. */
  rotationY?: number
}

/**
 * Single source of truth for where the five project modules attach.
 * Four are deck-mounted around the central deckhouse; the shuttle bay is a
 * ground-level hangar door + connector on the south-west hull side.
 */
export const ARK_STATION_SLOTS: Record<ArkProjectId, StationSlot> = {
  medbay: { position: [3.45, ARK_DECK_TOP, -0.95] },
  hydroponics: { position: [3.05, ARK_DECK_TOP, 0.25] },
  fabricator: { position: [-4.35, ARK_DECK_TOP, 0.25] },
  signalArchive: { position: [-4.7, ARK_DECK_TOP, -0.95] },
  shuttleBay: { position: [-4.7, 0, 1.15] },
}

export const ARK_STATION_IDS: ArkProjectId[] = [
  'medbay',
  'hydroponics',
  'fabricator',
  'signalArchive',
  'shuttleBay',
]

interface StationBuild {
  root: THREE.Group
  update?: BuiltModel['update']
}

function stationRoot(id: ArkProjectId): THREE.Group {
  const root = new THREE.Group()
  root.name = `ark-station:${id}`
  return root
}

function plinth(mats: ModelContext['materials'], w: number, d: number): THREE.Mesh {
  return box(w, 0.16, d, mats.colored(0x5d564c, { roughness: 0.95 }), 0, 0.08, 0)
}

// ---------------------------------------------------------------------------
// medbay — clean white pod, luminous cross, cyan diagnostic window.
// ---------------------------------------------------------------------------
function buildMedbay(ctx: ModelContext): StationBuild {
  const mats = ctx.materials
  const root = stationRoot('medbay')
  root.add(plinth(mats, 1.7, 1.45))
  const shell = mats.colored(0xdde6e8, { roughness: 0.42, metalness: 0.18 })
  const teal = mats.colored(0x2fa89b, { roughness: 0.4, metalness: 0.45 })
  root.add(box(1.34, 1.18, 1.12, shell, 0, 0.75, 0))
  root.add(box(1.44, 0.14, 1.22, teal, 0, 1.41, 0))
  // Front medical cross (two emissive bars).
  const crossMat = mats.standard({
    color: 0xeafffb,
    emissive: new THREE.Color(0x9ff6e0),
    emissiveIntensity: 2.1,
    roughness: 0.3,
  })
  root.add(box(0.17, 0.66, 0.06, crossMat, 0, 0.98, 0.59))
  root.add(box(0.6, 0.17, 0.06, crossMat, 0, 0.98, 0.59))
  // Door + warm slit.
  const doorMat = mats.colored(0x2c3742, { roughness: 0.5, metalness: 0.55 })
  root.add(box(0.46, 0.62, 0.06, doorMat, 0, 0.47, 0.58))
  root.add(box(0.06, 0.42, 0.03, crossMat, 0.14, 0.48, 0.62))
  // Side diagnostic window.
  const win = box(0.05, 0.4, 0.5, mats.standard({
    color: 0x12303a, emissive: new THREE.Color(0x67e8f9), emissiveIntensity: 1.6,
  }), 0.69, 0.95, 0)
  root.add(win)
  // Roof beacon.
  const beaconMat = mats.standard({ color: 0x0c332c, emissive: new THREE.Color(0x7ff0c8), emissiveIntensity: 2.4 })
  root.add(cyl(0.03, 0.04, 0.28, 8, teal, 0.45, 1.6, -0.35))
  const beacon = sphere(0.09, 12, 8, beaconMat, 0.45, 1.78, -0.35)
  root.add(beacon)
  shadowed(root)
  return {
    root,
    update: (_dt, t) => {
      const pulse = 1.8 + Math.sin(t * 2.6 + 1.2) * 0.5
      crossMat.emissiveIntensity = pulse
      beaconMat.emissiveIntensity = 2 + Math.sin(t * 3.1) * 0.7
    },
  }
}

// ---------------------------------------------------------------------------
// hydroponics — glass growth bays with glowing leaf racks.
// ---------------------------------------------------------------------------
function buildHydroponics(ctx: ModelContext): StationBuild {
  const mats = ctx.materials
  const root = stationRoot('hydroponics')
  root.add(plinth(mats, 1.95, 1.45))
  const frame = mats.colored(0x3a4a52, { roughness: 0.45, metalness: 0.65 })
  const tray = mats.colored(0x46525c, { roughness: 0.6, metalness: 0.5 })
  root.add(box(1.72, 0.26, 1.22, tray, 0, 0.3, 0))
  // Four corner posts + top frame.
  for (const sx of [-0.82, 0.82]) for (const sz of [-0.57, 0.57]) {
    root.add(box(0.08, 1.12, 0.08, frame, sx, 0.95, sz))
  }
  root.add(box(1.78, 0.09, 0.09, frame, 0, 1.5, 0.57))
  root.add(box(1.78, 0.09, 0.09, frame, 0, 1.5, -0.57))
  root.add(box(0.09, 0.09, 1.22, frame, 0.82, 1.5, 0))
  root.add(box(0.09, 0.09, 1.22, frame, -0.82, 1.5, 0))
  // Glass walls + canopy (transparent; do not cast solid shadows).
  const glass = mats.standard({
    color: 0x9fe8dc, transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0.1,
    emissive: new THREE.Color(0x1d5a4c), emissiveIntensity: 0.55,
  })
  const glassParts: THREE.Mesh[] = [
    box(1.62, 1.0, 0.04, glass, 0, 0.98, 0.58),
    box(1.62, 1.0, 0.04, glass, 0, 0.98, -0.58),
    box(0.04, 1.0, 1.1, glass, 0.83, 0.98, 0),
    box(0.04, 1.0, 1.1, glass, -0.83, 0.98, 0),
    box(1.66, 0.04, 1.14, glass, 0, 1.55, 0),
  ]
  for (const g of glassParts) {
    g.castShadow = false
    root.add(g)
  }
  // Two leaf racks with bioluminescent tips.
  const leaf = mats.colored(0x4f8a5b, { roughness: 0.8 })
  const leafGlow = mats.standard({ color: 0x23402e, emissive: new THREE.Color(0x9ff6c8), emissiveIntensity: 1.5 })
  for (const rz of [-0.28, 0.28]) {
    root.add(box(1.4, 0.06, 0.34, frame, 0, 0.52, rz))
    for (let i = 0; i < 5; i++) {
      const lx = -0.56 + i * 0.28
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 7), leaf)
      cone.position.set(lx, 0.72, rz)
      cone.castShadow = true
      root.add(cone)
      root.add(sphere(0.035, 8, 6, leafGlow, lx, 0.9, rz))
    }
  }
  // Grow-light strips.
  const grow = mats.standard({ color: 0x14352c, emissive: new THREE.Color(0x8ff7d8), emissiveIntensity: 2.2 })
  root.add(box(1.4, 0.04, 0.08, grow, 0, 1.42, -0.28))
  root.add(box(1.4, 0.04, 0.08, grow, 0, 1.42, 0.28))
  shadowed(root)
  for (const g of glassParts) g.castShadow = false
  return {
    root,
    update: (_dt, t) => {
      grow.emissiveIntensity = 2 + Math.sin(t * 1.7) * 0.35
      leafGlow.emissiveIntensity = 1.4 + Math.sin(t * 2.1 + 0.8) * 0.4
    },
  }
}

// ---------------------------------------------------------------------------
// fabricator — extrusion press, gantry head, spool and amber status strip.
// ---------------------------------------------------------------------------
function buildFabricator(ctx: ModelContext): StationBuild {
  const mats = ctx.materials
  const root = stationRoot('fabricator')
  root.add(plinth(mats, 1.75, 1.45))
  const body = mats.colored(0x56506a, { roughness: 0.55, metalness: 0.6 })
  const dark = mats.colored(0x2c2a3c, { roughness: 0.6, metalness: 0.55 })
  const amber = mats.standard({ color: 0x3a2410, emissive: new THREE.Color(0xf0b86d), emissiveIntensity: 1.9 })
  root.add(box(1.32, 1.05, 1.02, body, 0, 0.69, 0))
  root.add(box(1.38, 0.12, 1.08, dark, 0, 1.27, 0))
  // Front control panel + amber strip.
  root.add(box(0.8, 0.42, 0.06, dark, -0.12, 0.82, 0.54))
  root.add(box(0.62, 0.08, 0.04, amber, -0.12, 0.92, 0.58))
  root.add(box(0.2, 0.12, 0.04, mats.standard({
    color: 0x10242c, emissive: new THREE.Color(0x67e8f9), emissiveIntensity: 1.4,
  }), 0.2, 0.72, 0.58))
  // Extrusion gantry.
  for (const gx of [-0.5, 0.5]) root.add(box(0.1, 0.55, 0.1, dark, gx, 1.55, -0.1))
  root.add(box(1.2, 0.12, 0.14, body, 0, 1.82, -0.1))
  root.add(box(0.26, 0.3, 0.26, dark, 0, 1.62, -0.1))
  root.add(cyl(0.05, 0.09, 0.22, 10, mats.colored(0xb9c2c4, { metalness: 0.85, roughness: 0.3 }), 0, 1.38, -0.1))
  // Material spool on the side.
  const spool = cyl(0.26, 0.26, 0.18, 18, mats.colored(0xc9814c, { roughness: 0.5, metalness: 0.4 }), 0.78, 1.05, -0.1)
  spool.rotation.z = Math.PI / 2
  root.add(spool)
  // Output tray + fresh circuit plates.
  root.add(box(0.7, 0.08, 0.4, dark, 0, 0.24, 0.62))
  root.add(box(0.34, 0.03, 0.24, mats.colored(0x2fa89b, { roughness: 0.4, metalness: 0.3 }), -0.12, 0.3, 0.62))
  root.add(box(0.22, 0.03, 0.18, mats.colored(0x7fe3c8), 0.2, 0.3, 0.62))
  // Vent slots.
  for (let i = 0; i < 4; i++) root.add(box(0.04, 0.22, 0.02, dark, -0.67, 0.7, -0.3 + i * 0.18))
  shadowed(root)
  return {
    root,
    update: (_dt, t) => {
      amber.emissiveIntensity = 1.6 + Math.sin(t * 4.2) * 0.5
    },
  }
}

// ---------------------------------------------------------------------------
// signalArchive — server rack, holo panel, antenna mast + small dish.
// ---------------------------------------------------------------------------
function buildSignalArchive(ctx: ModelContext): StationBuild {
  const mats = ctx.materials
  const root = stationRoot('signalArchive')
  root.add(plinth(mats, 1.7, 1.45))
  const rack = mats.colored(0x333a4e, { roughness: 0.55, metalness: 0.65 })
  const rail = mats.colored(0x59637a, { roughness: 0.45, metalness: 0.7 })
  root.add(box(1.06, 1.42, 0.78, rack, 0, 0.87, 0))
  root.add(box(1.14, 0.1, 0.86, rail, 0, 1.62, 0))
  // Server slots + LEDs.
  const ledCyan = mats.standard({ color: 0x0c2a30, emissive: new THREE.Color(0x67e8f9), emissiveIntensity: 2 })
  const ledMint = mats.standard({ color: 0x0c3026, emissive: new THREE.Color(0x7ff0c8), emissiveIntensity: 1.8 })
  for (let row = 0; row < 6; row++) {
    const y = 0.34 + row * 0.21
    root.add(box(0.92, 0.15, 0.04, mats.colored(0x20263a, { roughness: 0.7 }), 0, y, 0.4))
    root.add(box(0.1, 0.05, 0.03, row % 2 ? ledMint : ledCyan, -0.36, y, 0.43))
    root.add(box(0.1, 0.05, 0.03, row % 2 ? ledCyan : ledMint, -0.22, y, 0.43))
    root.add(box(0.4, 0.03, 0.03, rail, 0.18, y, 0.43))
  }
  // Tilted holo panel.
  const holo = box(0.62, 0.42, 0.04, mats.standard({
    color: 0x102a44, emissive: new THREE.Color(0x6fb8ff), emissiveIntensity: 1.5,
    transparent: true, opacity: 0.92,
  }), 0.32, 1.25, 0.5)
  holo.rotation.x = -0.32
  root.add(holo)
  // Antenna mast + crossbars + dish.
  root.add(cyl(0.035, 0.05, 1.15, 8, rail, -0.42, 2.15, -0.25))
  root.add(box(0.5, 0.04, 0.04, rail, -0.42, 2.45, -0.25))
  root.add(box(0.34, 0.04, 0.04, rail, -0.42, 2.62, -0.25))
  const dishPivot = new THREE.Group()
  dishPivot.position.set(-0.42, 2.78, -0.25)
  const dishMat = mats.colored(0xb9c2c4, { roughness: 0.35, metalness: 0.8, side: THREE.DoubleSide })
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2.7), dishMat)
  dish.rotation.x = Math.PI / 2.4
  dish.castShadow = true
  dishPivot.add(dish)
  root.add(dishPivot)
  const tipMat = mats.standard({ color: 0x0c2a30, emissive: new THREE.Color(0x9fdcff), emissiveIntensity: 2.4 })
  root.add(sphere(0.07, 10, 8, tipMat, -0.42, 2.76, -0.25))
  shadowed(root)
  return {
    root,
    update: (dt, t) => {
      ledCyan.emissiveIntensity = 1.6 + Math.sin(t * 5.1) * 0.7
      ledMint.emissiveIntensity = 1.5 + Math.sin(t * 4.3 + 1.4) * 0.6
      dishPivot.rotation.y += dt * 0.5
    },
  }
}

// ---------------------------------------------------------------------------
// shuttleBay — framed segmented hangar door, connector tunnel and rail stubs.
// ---------------------------------------------------------------------------
function buildShuttleBay(ctx: ModelContext): StationBuild {
  const mats = ctx.materials
  const root = stationRoot('shuttleBay')
  // Compact hull-side hangar-door module; origin is the ground mount point.
  root.add(box(3.0, 0.2, 1.7, mats.colored(0x5d564c, { roughness: 0.95 }), 0, 0.1, 0.05))
  const frame = mats.colored(0x4a4660, { roughness: 0.5, metalness: 0.65 })
  const doorMat = mats.colored(0x6a5f86, { roughness: 0.55, metalness: 0.5 })
  // Rear collar that mates into the Ark hull side (-Z).
  const tunnelMat = mats.colored(0x3c4258, { roughness: 0.62, metalness: 0.5 })
  root.add(box(2.0, 1.5, 0.55, tunnelMat, 0, 0.95, -0.82))
  root.add(box(2.1, 0.16, 0.62, frame, 0, 1.72, -0.82))
  // Portal frame.
  root.add(box(0.3, 2.15, 0.34, frame, -1.28, 1.28, 0.25))
  root.add(box(0.3, 2.15, 0.34, frame, 1.28, 1.28, 0.25))
  root.add(box(2.86, 0.32, 0.38, frame, 0, 2.42, 0.25))
  // Segmented door leaves.
  for (let i = 0; i < 4; i++) {
    root.add(box(2.24, 0.42, 0.12, doorMat, 0, 0.5 + i * 0.46, 0.28))
    root.add(box(2.24, 0.04, 0.14, frame, 0, 0.72 + i * 0.46, 0.28))
  }
  const violet = mats.standard({ color: 0x2a1f44, emissive: new THREE.Color(0xd7c6ff), emissiveIntensity: 1.8 })
  root.add(box(2.0, 0.07, 0.05, violet, 0, 2.18, 0.46))
  // Door status beacon.
  const beaconMat = mats.standard({ color: 0x2a1f44, emissive: new THREE.Color(0xb9a6ff), emissiveIntensity: 2.4 })
  root.add(sphere(0.1, 12, 8, beaconMat, 0, 2.68, 0.25))
  // Threshold plate + short launch rail stubs toward the viewer (+Z).
  root.add(box(2.2, 0.08, 0.55, frame, 0, 0.22, 0.72))
  const railMat = mats.colored(0x9aa7b8, { roughness: 0.35, metalness: 0.85 })
  for (const rx of [-0.55, 0.55]) root.add(box(0.12, 0.1, 0.85, railMat, rx, 0.28, 1.18))
  // Warning bollards.
  const stripeMat = mats.colored(0x1c1a26, { roughness: 0.7 })
  for (const bx of [-1.5, 1.5]) {
    root.add(cyl(0.09, 0.11, 0.5, 10, mats.colored(0xe0a83c, { roughness: 0.6 }), bx, 0.45, 0.85))
    root.add(cyl(0.095, 0.095, 0.12, 10, stripeMat, bx, 0.5, 0.85))
  }
  shadowed(root)
  return {
    root,
    update: (_dt, t) => {
      violet.emissiveIntensity = 1.5 + Math.sin(t * 2.2) * 0.4
      beaconMat.emissiveIntensity = 2 + Math.sin(t * 3.4 + 1) * 0.8
    },
  }
}

const BUILDERS: Record<ArkProjectId, (ctx: ModelContext) => StationBuild> = {
  medbay: buildMedbay,
  hydroponics: buildHydroponics,
  fabricator: buildFabricator,
  signalArchive: buildSignalArchive,
  shuttleBay: buildShuttleBay,
}

/** Builds one restoration station module. */
export function createArkStation(id: ArkProjectId, ctx: ModelContext): BuiltModel {
  const built = BUILDERS[id](ctx)
  const anchors: BuiltModel['anchors'] = {}
  const glow = new THREE.Group()
  glow.name = `ark-station-glow:${id}`
  built.root.add(glow)
  anchors.glow = glow
  return {
    root: built.root,
    anchors,
    update: built.update,
    dispose: () => disposeGeometries(built.root),
  }
}

for (const id of ARK_STATION_IDS) {
  registerModel(`ark:station:${id}`, (_desc, ctx) => createArkStation(id, ctx))
}
