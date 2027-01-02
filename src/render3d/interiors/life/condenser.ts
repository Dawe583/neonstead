/**
 * W02 — Condenser interior: water reclamation hall.
 *
 * Stylized-realistic 3D interpretation of INTERIORS.condenser and the visual
 * identity of interiorArt.ts: ribbed filtration tank with sight glass, staved
 * barrels, stocked shelving, instrument workbench, condensation trays, floor
 * drains, copper manifold piping, pressure gauges, valve wheels and a glowing
 * canteen-fill station at the real station coordinate.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { Furnishing } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { hash01, pxToU } from '../../coords'
import { normalizeRoom } from '../shared'
import {
  addAnchor, addBarrel, addCrate, addFloorGrate, addGauge, addPipe,
  addPotPlant, addShelf, addValve, box, createRoomShell, cyl, disposeRoom,
  furnishingRect, noShadow, shadowed, sphere, torus,
  type LifeMaterials,
} from './lifeKit'

function buildTank(parent: THREE.Object3D, f: Furnishing, mat: LifeMaterials, seed: number): void {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const rad = Math.min(r.w, r.d) * 0.44
  const h = Math.min(2.85, r.d * 0.88)
  // Base plinth + condensation drip tray with lip.
  g.add(box(r.w + 0.22, 0.16, r.d + 0.18, mat.darkMetal, 0, 0.08, 0))
  g.add(box(r.w + 0.12, 0.05, r.d + 0.1, mat.trim, 0, 0.18, 0))
  g.add(torus(rad + 0.14, 0.04, 20, 6, mat.copper, 0, 0.21, 0).rotateX(Math.PI / 2))
  // Cylindrical filtration vessel + domed cap + rib bands.
  g.add(cyl(rad, rad, h, 20, mat.trim, 0, 0.2 + h / 2, 0))
  for (const y of [0.55, 1.25, 1.95, 0.2 + h - 0.12]) {
    g.add(torus(rad + 0.025, 0.045, 22, 6, mat.darkMetal, 0, y, 0).rotateX(Math.PI / 2))
  }
  const dome = sphere(rad, 18, 10, mat.trim, 0, 0.2 + h, 0)
  dome.scale.y = 0.42
  g.add(dome)
  g.add(cyl(rad * 0.24, rad * 0.24, 0.16, 12, mat.copper, 0, 0.2 + h + rad * 0.44, 0))
  // Vertical emissive sight glass with protective bars and level ticks.
  const glassH = h * 0.66
  const sight = noShadow(box(rad * 0.44, glassH, 0.045, mat.glow, 0, 0.48 + glassH / 2, rad + 0.025))
  g.add(sight)
  g.add(box(rad * 0.54, 0.05, 0.08, mat.darkMetal, 0, 0.48 + glassH, rad + 0.04))
  g.add(box(rad * 0.54, 0.05, 0.08, mat.darkMetal, 0, 0.48, rad + 0.04))
  for (let i = 0; i < 4; i++) {
    g.add(box(rad * 0.32, 0.022, 0.03, mat.ivory, 0, 0.62 + (i * glassH) / 4, rad + 0.06))
  }
  // Outlet elbow, top gauge and brass valve.
  addPipe(g, [
    [rad * 0.8, 0.75 + h * 0.45, 0],
    [rad + 0.32, 0.75 + h * 0.45, 0],
    [rad + 0.32, 0.35, 0],
  ], 0.075, mat.copper, mat.trim)
  addValve(g, rad + 0.32, 0.9, 0.16, 0.17, mat)
  addGauge(g, -rad * 0.42, 1.45, rad + 0.09, 0.17, 0.4 + hash01(seed, 5) * 0.5, mat)
  parent.add(g)
}

function buildWorkbench(parent: THREE.Object3D, f: Furnishing, mat: LifeMaterials): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 1.02
  // Steel top + lower shelf + four legs + drawer bank.
  g.add(box(r.w, 0.1, r.d, mat.trim, 0, h, 0))
  g.add(box(r.w - 0.16, 0.06, r.d - 0.18, mat.darkMetal, 0, 0.28, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.1, h, 0.1, mat.darkMetal, sx * (r.w / 2 - 0.12), h / 2, sz * (r.d / 2 - 0.12)))
  }
  const drawerCount = 3
  for (let i = 0; i < drawerCount; i++) {
    const x = -r.w / 2 + 0.45 + (i * (r.w - 1.1)) / drawerCount
    g.add(box(0.66, 0.3, 0.06, mat.darkMetal, x, h - 0.24, r.d / 2 + 0.02))
    g.add(box(0.18, 0.035, 0.04, mat.copper, x, h - 0.24, r.d / 2 + 0.06))
  }
  // Condensation catch tray with ribbed drain grid.
  const trayW = r.w * 0.38
  const trayD = r.d * 0.68
  const trayX = -r.w * 0.26
  g.add(box(trayW, 0.07, trayD, mat.darkMetal, trayX, h + 0.08, 0))
  g.add(box(trayW - 0.1, 0.02, trayD - 0.1, mat.trim, trayX, h + 0.12, 0))
  for (let i = 0; i < 5; i++) {
    g.add(box(0.03, 0.025, trayD - 0.14, mat.darkMetal,
      trayX - trayW / 2 + 0.14 + i * ((trayW - 0.28) / 4), h + 0.14, 0))
  }
  // Instrument riser + three analog gauges + valve wheel.
  g.add(box(r.w * 0.42, 0.72, 0.12, mat.darkMetal, r.w * 0.27, h + 0.4, -r.d * 0.32))
  g.add(box(r.w * 0.42 - 0.1, 0.04, 0.04, mat.glow, r.w * 0.27, h + 0.76, -r.d * 0.32 + 0.07))
  for (let i = 0; i < 3; i++) {
    addGauge(g, r.w * (0.14 + i * 0.13), h + 0.44, -r.d * 0.32 + 0.08,
      0.15, -0.5 + i * 0.48, mat)
  }
  addValve(g, r.w * 0.29, h + 0.18, r.d * 0.26, 0.19, mat)
  // Vise + wrench silhouette on the bench edge.
  g.add(box(0.24, 0.18, 0.32, mat.copper, -r.w / 2 + 0.3, h + 0.14, r.d * 0.3))
  g.add(box(0.05, 0.24, 0.05, mat.darkMetal, -r.w / 2 + 0.3, h + 0.24, r.d * 0.42))
  parent.add(g)
  return g
}

function buildCounter(parent: THREE.Object3D, f: Furnishing, mat: LifeMaterials): void {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 1.08
  g.add(box(r.w, h, r.d, mat.darkMetal, 0, h / 2, 0))
  g.add(box(r.w + 0.08, 0.09, r.d + 0.08, mat.trim, 0, h + 0.04, 0))
  // Sloped control fascia facing +Z.
  const fascia = box(r.w - 0.24, 0.42, 0.08, mat.trim, 0, h - 0.22, r.d / 2 + 0.04)
  fascia.rotation.x = -0.35
  g.add(fascia)
  g.add(box(r.w * 0.44, 0.07, 0.03, mat.glow, -r.w * 0.22, h - 0.18, r.d / 2 + 0.11))
  for (let i = 0; i < 4; i++) {
    const x = r.w * (0.06 + i * 0.1)
    addValve(g, x, h - 0.22, r.d / 2 + 0.14, 0.12, mat)
  }
  for (const x of [-r.w * 0.28, -r.w * 0.08]) {
    addGauge(g, x, h + 0.28, -r.d * 0.18, 0.15, 0.7, mat)
  }
  // Canteen fill nozzle + drip cup + spare canteen.
  addPipe(g, [
    [r.w * 0.32, h + 0.05, -r.d * 0.22],
    [r.w * 0.32, h + 0.72, -r.d * 0.22],
    [r.w * 0.32, h + 0.72, r.d * 0.14],
    [r.w * 0.32, h + 0.45, r.d * 0.14],
  ], 0.055, mat.copper, mat.trim)
  g.add(cyl(0.11, 0.13, 0.26, 12, mat.accent, r.w * 0.32, h + 0.16, r.d * 0.14))
  g.add(box(0.38, 0.04, 0.38, mat.darkMetal, r.w * 0.32, h + 0.1, r.d * 0.14))
  parent.add(g)
}

function buildPump(parent: THREE.Object3D, x: number, z: number, mat: LifeMaterials) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.add(box(0.85, 0.14, 0.72, mat.darkMetal, 0, 0.07, 0))
  const motor = cyl(0.3, 0.3, 0.68, 16, mat.trim, 0, 0.42, 0)
  motor.rotation.z = Math.PI / 2
  g.add(motor)
  g.add(torus(0.31, 0.045, 16, 6, mat.copper, -0.3, 0.42, 0).rotateY(Math.PI / 2))
  // Animated impeller rotor on the +X face.
  const rotor = new THREE.Group()
  rotor.position.set(0.38, 0.42, 0)
  rotor.add(cyl(0.08, 0.08, 0.1, 10, mat.copper, 0, 0, 0).rotateZ(Math.PI / 2))
  for (let i = 0; i < 4; i++) {
    const blade = box(0.03, 0.42, 0.1, mat.accent, 0, 0, 0)
    blade.rotation.x = (i * Math.PI) / 4
    rotor.add(blade)
  }
  g.add(rotor)
  g.add(cyl(0.26, 0.26, 0.32, 14, mat.darkMetal, 0, 0.82, -0.18))
  g.add(box(0.18, 0.06, 0.06, mat.glow, 0, 0.82, 0.0))
  parent.add(g)
  return rotor
}

export function buildCondenserInterior(ctx: ModelContext): BuiltModel {
  const shell = createRoomShell('condenser', ctx)
  const root = shell.root
  root.name = 'shell:condenser'
  const { anchors, mat } = shell
  const seed = ctx.seed
  let pumpRotor: THREE.Group | null = null

  // Render every furnishing at its exact INTERIORS.condenser coordinates.
  for (const f of INTERIORS.condenser.furnishings) {
    switch (f.kind) {
      case 'tank':
        buildTank(root, f, mat, seed)
        break
      case 'barrel':
        addBarrel(root, f, mat)
        break
      case 'shelf':
        addShelf(root, f, mat, seed)
        break
      case 'bench': {
        const bench = buildWorkbench(root, f, mat)
        // Pump tucked beside the workbench, connected by copper piping.
        const r = furnishingRect(f)
        pumpRotor = buildPump(root, r.cx - r.w / 2 - 0.55, r.cz + 0.1, mat)
        break
      }
      case 'crate':
        addCrate(root, f, mat)
        break
      case 'counter':
        buildCounter(root, f, mat)
        break
      case 'plant':
        addPotPlant(root, f, mat, seed)
        break
    }
  }

  // Overhead copper manifold on the north wall with drops to tank and bench.
  addPipe(root, [
    [1.6, 3.55, 0.28], [14.4, 3.55, 0.28],
  ], 0.085, mat.copper, mat.trim)
  for (const x of [2.5, 5.2, 8.0, 11.2, 13.6]) {
    root.add(cyl(0.13, 0.13, 0.16, 10, mat.darkMetal, x, 3.55, 0.28).rotateZ(Math.PI / 2))
  }
  addPipe(root, [[2.5, 3.55, 0.28], [2.5, 3.55, 3.1], [2.5, 2.95, 3.1]], 0.065, mat.copper)
  addPipe(root, [[13.6, 3.55, 0.28], [13.6, 3.55, 4.1], [13.6, 1.85, 4.1]], 0.065, mat.copper)
  addPipe(root, [[11.2, 3.55, 0.28], [11.2, 3.55, 4.25], [11.2, 1.78, 4.25]], 0.06, mat.trim)
  for (const [x, z] of [[2.5, 3.1], [13.6, 4.1]] as const) {
    addValve(root, x + 0.22, 2.55, z, 0.16, mat)
  }
  // West wall riser with gauges and shutoff valves.
  addPipe(root, [
    [0.28, 0.35, 1.2], [0.28, 3.3, 1.2], [0.28, 3.3, 8.6],
  ], 0.075, mat.copper, mat.trim)
  addGauge(root, 0.42, 2.3, 4.4, 0.2, 0.25, mat)
  addGauge(root, 0.42, 2.3, 6.8, 0.2, -0.35, mat)
  addValve(root, 0.46, 1.4, 3.0, 0.18, mat)

  // Condensation drainage channels in the floor.
  addFloorGrate(root, 8.0, 6.35, 12.8, 0.34, mat)
  addFloorGrate(root, 8.0, 9.6, 12.8, 0.34, mat)
  addFloorGrate(root, 2.5, 4.5, 2.2, 3.2, mat)

  // Canteen fill pedestal at the real condenser station coordinate.
  const st = INTERIORS.condenser.stations[0]
  const sx = pxToU(st.x)
  const sz = pxToU(st.y)
  const stationGroup = new THREE.Group()
  stationGroup.position.set(sx, 0, sz)
  stationGroup.add(box(0.62, 0.12, 0.62, mat.darkMetal, 0, 0.06, 0))
  stationGroup.add(cyl(0.1, 0.1, 1.15, 12, mat.trim, 0, 0.62, 0))
  stationGroup.add(box(0.46, 0.32, 0.3, mat.darkMetal, 0, 1.22, 0))
  stationGroup.add(box(0.34, 0.07, 0.05, mat.glow, 0, 1.28, 0.17))
  addPipe(stationGroup, [[0, 1.22, -0.08], [0, 1.22, 0.24], [0, 0.96, 0.24]], 0.045, mat.copper)
  stationGroup.add(cyl(0.13, 0.11, 0.28, 12, mat.accent, 0, 0.22, 0.24))
  root.add(stationGroup)
  addAnchor(root, anchors, 'station:condense', sx, 1.35, sz)

  // Small ceiling-suspended condensation catch tray above the manifold.
  const tray = new THREE.Group()
  tray.position.set(8.0, 3.9, 0.6)
  tray.add(box(4.4, 0.06, 0.42, mat.darkMetal, 0, 0, 0))
  tray.add(box(4.4, 0.09, 0.04, mat.copper, 0, 0.06, -0.19))
  tray.add(box(4.4, 0.09, 0.04, mat.copper, 0, 0.06, 0.19))
  for (const x of [-1.8, 1.8]) tray.add(box(0.05, 0.3, 0.05, mat.darkMetal, x, 0.18, 0))
  root.add(tray)
  // Wall light pool strip above the door.
  root.add(box(2.2, 0.04, 0.08, mat.glow, 8.0, 3.45, 10.92))

  shadowed(root)

  const glowRef = mat.glow
  const baseIntensity = glowRef.emissiveIntensity
  return normalizeRoom('condenser', root, {
    anchors,
    update: (dt, time) => {
      if (pumpRotor) pumpRotor.rotation.x = time * 2.1
      glowRef.emissiveIntensity = baseIntensity + Math.sin(time * 2.2) * 0.22
      void dt
    },
    dispose: () => disposeRoom(root),
  })
}
