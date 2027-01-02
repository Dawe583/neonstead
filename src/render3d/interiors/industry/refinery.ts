/**
 * W03 — Refinery interior: alloy smelting & forge hall.
 * Implements INTERIORS.refinery with a glowing furnace, flue, bellows,
 * iron rails, heavy anvil, slag troughs and a smelt pedestal at the station.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { Furnishing } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { hash01, pxToU } from '../../coords'
import { ball, box, buildShell, cyl, disposeGeometries, ring, shadowed, stationKey, type ShellMaterials } from './kit'
import { addBarrel, addBench, addCrate, addGauge, addShelf, rect } from './props'

function buildForge(parent: THREE.Object3D, f: Furnishing, m: ShellMaterials, seed: number): void {
  const r = rect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 1.35
  // Brick-and-iron furnace block with arched firebox and glowing hearth.
  g.add(box(r.w, 0.12, r.d, m.frame, 0, 0.06, 0))
  g.add(box(r.w - 0.12, h, r.d - 0.12, m.panel, 0, h / 2 + 0.1, 0))
  for (const sx of [-1, 1]) {
    g.add(box(0.18, h + 0.1, r.d, m.frame, sx * (r.w / 2 - 0.08), (h + 0.1) / 2, 0))
  }
  g.add(box(r.w + 0.06, 0.16, r.d + 0.06, m.trim, 0, h + 0.16, 0))
  // Firebox cavity facing +Z with iron grate, embers and flame tongues.
  g.add(box(r.w * 0.56, 0.72, 0.08, m.frame, 0, 0.56, r.d / 2 - 0.02))
  g.add(box(r.w * 0.48, 0.52, 0.05, m.lamp, 0, 0.5, r.d / 2 + 0.03))
  for (let i = 0; i < 5; i++) {
    g.add(box(0.04, 0.56, 0.05, m.brass, -r.w * 0.22 + i * (r.w * 0.11), 0.5, r.d / 2 + 0.06))
  }
  for (let i = 0; i < 4; i++) {
    const fh = 0.18 + hash01(seed, i, 7) * 0.16
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, fh, 7), m.lamp)
    flame.position.set(-r.w * 0.16 + i * (r.w * 0.11), 0.26 + fh / 2, r.d / 2 + 0.09)
    g.add(flame)
  }
  // Chimney stack + collar bands.
  const stackX = -r.w * 0.24
  const stackZ = -r.d * 0.2
  g.add(cyl(0.32, 0.38, 1.5, 14, m.frame, stackX, h + 0.9, stackZ))
  g.add(cyl(0.4, 0.4, 0.1, 14, m.brass, stackX, h + 1.64, stackZ))
  g.add(ring(0.34, 0.05, 16, 6, m.brass, stackX, h + 0.6, stackZ).rotateX(Math.PI / 2))
  // Bellows housing + air pipe + brass pressure gauge.
  g.add(box(0.85, 0.45, 0.62, m.trim, r.w * 0.34, 0.58, r.d * 0.12))
  g.add(cyl(0.1, 0.1, 0.52, 10, m.brass, r.w * 0.34, 0.42, r.d * 0.36).rotateX(Math.PI / 2))
  addGauge(g, r.w * 0.28, 1.12, r.d / 2 + 0.04, 0.18, m, 0.55)
  parent.add(g)
}

function buildAnvil(parent: THREE.Object3D, f: Furnishing, m: ShellMaterials): void {
  const r = rect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  // Heavy timber stump + steel anvil body, waist, horn and heel.
  g.add(cyl(r.w * 0.36, r.w * 0.4, 0.5, 12, m.trim, 0, 0.25, 0))
  g.add(ring(r.w * 0.38, 0.035, 14, 6, m.brass, 0, 0.44, 0).rotateX(Math.PI / 2))
  g.add(box(r.w * 0.62, 0.24, r.d * 0.5, m.frame, 0, 0.62, 0))
  g.add(box(r.w * 0.38, 0.2, r.d * 0.38, m.frame, 0, 0.82, 0))
  g.add(box(r.w * 0.92, 0.14, r.d * 0.44, m.trim, 0, 0.98, 0))
  const horn = new THREE.Mesh(new THREE.ConeGeometry(r.d * 0.2, r.w * 0.36, 10), m.trim)
  horn.rotation.z = -Math.PI / 2
  horn.position.set(r.w * 0.56, 0.98, 0)
  g.add(horn)
  g.add(box(r.w * 0.34, 0.12, r.d * 0.42, m.frame, -r.w * 0.55, 0.96, 0))
  // Quench bucket beside the stump.
  g.add(cyl(0.24, 0.2, 0.4, 12, m.trim, -r.w * 0.72, 0.2, r.d * 0.58))
  g.add(ring(0.24, 0.025, 12, 6, m.brass, -r.w * 0.72, 0.39, r.d * 0.58).rotateX(Math.PI / 2))
  parent.add(g)
}

export function buildRefineryInterior(ctx: ModelContext): BuiltModel {
  const root = new THREE.Group()
  root.name = 'room:refinery'
  const shell = buildShell(root, ctx.materials, 'refinery', ctx)
  const m = shell.materials
  const seed = ctx.seed

  for (const f of INTERIORS.refinery.furnishings) {
    switch (f.kind) {
      case 'forge': buildForge(root, f, m, seed); break
      case 'shelf': addShelf(root, f, m, seed); break
      case 'bench': addBench(root, f, m); break
      case 'crate': addCrate(root, f, m, seed); break
      case 'barrel': addBarrel(root, f, m); break
      case 'anvil': buildAnvil(root, f, m); break
    }
  }

  // Floor rail tracks and slag grates from interiorArt.ts.
  for (const z of [6.0, 6.38]) {
    root.add(box(13.4, 0.035, 0.1, m.frame, 8.0, 0.018, z))
    for (let x = 1.6; x < 14.6; x += 0.5) {
      root.add(box(0.16, 0.04, 0.2, m.brass, x, 0.02, z))
    }
  }
  root.add(box(2.95, 0.02, 1.4, m.frame, 7.8, 0.012, 7.8))
  for (let x = 6.5; x < 9.2; x += 0.28) {
    root.add(box(0.12, 0.025, 1.3, m.trim, x, 0.025, 7.8))
  }
  // Overhead crane rail + hanging hook above the forge.
  root.add(box(12.6, 0.18, 0.18, m.frame, 8.0, 2.95, 3.2))
  root.add(box(0.6, 0.16, 0.8, m.brass, 3.6, 2.86, 3.2))
  root.add(cyl(0.03, 0.03, 0.72, 6, m.frame, 3.6, 2.44, 3.2))
  root.add(ring(0.12, 0.03, 12, 6, m.brass, 3.6, 2.04, 3.2))

  // Smelt pedestal at the real station coordinate.
  const st = INTERIORS.refinery.stations[0]
  const sx = pxToU(st.x)
  const sz = pxToU(st.y)
  const station = new THREE.Group()
  station.position.set(sx, 0, sz)
  station.add(box(0.62, 0.14, 0.62, m.frame, 0, 0.07, 0))
  station.add(cyl(0.12, 0.15, 1.1, 10, m.trim, 0, 0.62, 0))
  station.add(box(0.56, 0.34, 0.3, m.frame, 0, 1.24, 0))
  station.add(box(0.4, 0.08, 0.05, m.lamp, 0, 1.3, 0.17))
  station.add(ball(0.08, 8, 6, m.brass, 0, 0.98, 0))
  root.add(station)

  shadowed(root)
  const pulse = (dt: number, time: number) => {
    for (const p of shell.pulseMats) {
      p.mat.emissiveIntensity = p.base + Math.sin(time * p.speed + p.phase) * p.amp
    }
    for (const r of shell.rotors) r.obj.rotation.z += dt * r.speed
  }
  const anchors = shell.anchors
  anchors[stationKey(st.action)] = anchorAt(root, stationKey(st.action), sx, 1.35, sz)
  return {
    root,
    anchors,
    update: pulse,
    dispose: () => disposeGeometries(root),
  }
}

function anchorAt(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Object3D {
  const existing = parent.getObjectByName(name)
  if (existing) return existing
  const a = new THREE.Object3D()
  a.name = name
  a.position.set(x, y, z)
  parent.add(a)
  return a
}
