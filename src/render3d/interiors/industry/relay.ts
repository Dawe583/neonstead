/**
 * W03 — Relay interior: signal tuning & phase calibration hall.
 * Implements INTERIORS.relay with a waveform console, antenna array,
 * three phase-calibration pedestals (amber/cyan/violet) and cable runs.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { Furnishing, Station } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { hash01, pxToU } from '../../coords'
import { ball, box, buildShell, cyl, disposeGeometries, ring, shadowed, stationKey, type ShellMaterials } from './kit'
import { addBarrel, addBench, addCrate, addGauge, addShelf, rect } from './props'

function buildConsole(parent: THREE.Object3D, f: Furnishing, m: ShellMaterials, seed: number): THREE.Group {
  const r = rect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 1.0
  g.add(box(r.w, h, r.d, m.frame, 0, h / 2, 0))
  g.add(box(r.w + 0.1, 0.1, r.d + 0.1, m.trim, 0, h + 0.05, 0))
  // Angled waveform monitor hood.
  const hood = box(r.w - 0.24, 0.85, 0.2, m.frame, 0, h + 0.46, -r.d / 2 + 0.22)
  hood.rotation.x = -0.22
  g.add(hood)
  const screen = box(r.w - 0.46, 0.62, 0.05, m.glass, 0, h + 0.46, -r.d / 2 + 0.34)
  screen.rotation.x = -0.22
  g.add(screen)
  for (let i = 0; i < 10; i++) {
    const bh = 0.08 + hash01(seed, i, 19) * 0.34
    g.add(box(0.08, bh, 0.025, i % 3 ? m.lamp : m.brass,
      -r.w / 2 + 0.42 + i * ((r.w - 0.84) / 9), h + 0.2 + bh / 2, -r.d / 2 + 0.38))
  }
  // Keyboard, rotary dials, brass levers.
  g.add(box(r.w - 0.5, 0.05, 0.5, m.panel, 0, h + 0.09, 0.34))
  for (let i = 0; i < 6; i++) {
    g.add(box(0.14, 0.03, 0.12, m.brass, -r.w * 0.34 + i * 0.27, h + 0.13, 0.32))
  }
  for (const x of [-r.w * 0.28, 0, r.w * 0.28]) {
    g.add(ring(0.14, 0.03, 14, 6, m.brass, x, h + 0.12, -0.24).rotateX(Math.PI / 2))
    g.add(ball(0.05, 8, 6, m.lamp, x, h + 0.18, -0.24))
  }
  addGauge(g, -r.w * 0.36, h + 0.32, r.d * 0.42, 0.16, m, 0.2)
  addGauge(g, r.w * 0.36, h + 0.32, r.d * 0.42, 0.16, m, -0.4)
  parent.add(g)
  return g
}

const PHASE_COLORS: Record<string, number> = {
  amber: 0xffb95e,
  cyan: 0x74e6e0,
  violet: 0xc59aff,
}

function buildCalibrationPedestal(
  parent: THREE.Object3D, st: Station, m: ShellMaterials, ctx: ModelContext,
): THREE.Group {
  const id = (st.action as { id?: string }).id ?? 'amber'
  const color = PHASE_COLORS[id] ?? m.lamp.color.getHex()
  const lamp = ctx.materials.standard({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: 1.8,
    roughness: 0.26,
  })
  const g = new THREE.Group()
  const sx = pxToU(st.x)
  const sz = pxToU(st.y)
  g.position.set(sx, 0, sz)
  g.add(cyl(0.32, 0.38, 0.14, 12, m.frame, 0, 0.07, 0))
  g.add(cyl(0.12, 0.15, 0.96, 10, m.trim, 0, 0.6, 0))
  g.add(box(0.52, 0.34, 0.28, m.frame, 0, 1.18, 0))
  g.add(box(0.36, 0.16, 0.05, lamp, 0, 1.22, 0.16))
  g.add(ring(0.2, 0.035, 14, 6, m.brass, 0, 0.98, 0).rotateX(Math.PI / 2))
  g.add(ball(0.09, 10, 7, lamp, 0, 1.48, 0))
  parent.add(g)
  return g
}

function buildPlant(parent: THREE.Object3D, f: Furnishing, m: ShellMaterials, seed: number): void {
  const r = rect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const rad = Math.min(r.w, r.d) * 0.42
  g.add(cyl(rad * 0.76, rad * 0.58, 0.42, 10, m.trim, 0, 0.21, 0))
  g.add(ring(rad * 0.78, 0.035, 12, 6, m.brass, 0, 0.42, 0).rotateX(Math.PI / 2))
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + hash01(seed, i, 5) * 0.3
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.38, 5), m.glass)
    leaf.position.set(Math.cos(a) * 0.12, 0.56, Math.sin(a) * 0.12)
    leaf.rotation.z = -Math.cos(a) * 0.42
    leaf.rotation.x = Math.sin(a) * 0.42
    g.add(leaf)
  }
  parent.add(g)
}

export function buildRelayInterior(ctx: ModelContext): BuiltModel {
  const root = new THREE.Group()
  root.name = 'room:relay'
  const shell = buildShell(root, ctx.materials, 'relay', ctx)
  const m = shell.materials
  const seed = ctx.seed

  for (const f of INTERIORS.relay.furnishings) {
    switch (f.kind) {
      case 'console': buildConsole(root, f, m, seed); break
      case 'shelf': addShelf(root, f, m, seed); break
      case 'bench': addBench(root, f, m); break
      case 'crate': addCrate(root, f, m, seed); break
      case 'barrel': addBarrel(root, f, m); break
      case 'counter': {
        const r = rect(f)
        const g = new THREE.Group()
        g.position.set(r.cx, 0, r.cz)
        g.add(box(r.w, 0.92, r.d, m.frame, 0, 0.46, 0))
        g.add(box(r.w + 0.08, 0.08, r.d + 0.08, m.trim, 0, 0.96, 0))
        for (let i = 0; i < 3; i++) {
          g.add(box(r.w / 3 - 0.12, 0.28, 0.04, m.panel, -r.w / 3 + (i + 0.5) * (r.w / 3), 0.62, r.d / 2 + 0.02))
          g.add(box(0.16, 0.035, 0.04, m.brass, -r.w / 3 + (i + 0.5) * (r.w / 3), 0.62, r.d / 2 + 0.05))
        }
        for (let i = 0; i < 3; i++) {
          g.add(box(0.1, 0.24 + i * 0.08, 0.1, m.lamp, -r.w * 0.26 + i * 0.42, 1.12 + i * 0.04, -0.1))
        }
        addGauge(g, r.w * 0.28, 1.2, -0.1, 0.16, m, 0.3)
        root.add(g)
        break
      }
      case 'plant': buildPlant(root, f, m, seed); break
    }
  }

  // Three phase-calibration pedestals at their exact station coordinates.
  for (const st of INTERIORS.relay.stations) {
    if ((st.action as { type: string }).type !== 'calibrate') continue
    buildCalibrationPedestal(root, st, m, ctx)
  }
  // Dedicated tuning pedestal + antenna mast at the tune station.
  const tune = INTERIORS.relay.stations.find(s => (s.action as { type: string }).type === 'tune')
  if (tune) {
    const sx = pxToU(tune.x)
    const sz = pxToU(tune.y)
    const g = new THREE.Group()
    g.position.set(sx, 0, sz)
    g.add(box(0.72, 0.16, 0.72, m.frame, 0, 0.08, 0))
    g.add(cyl(0.08, 0.11, 1.1, 10, m.trim, 0, 0.65, 0))
    g.add(box(0.54, 0.36, 0.3, m.frame, 0, 1.26, 0))
    g.add(box(0.4, 0.16, 0.05, m.lamp, 0, 1.3, 0.17))
    root.add(g)
    // Roof antenna truss visible over the back wall.
    root.add(cyl(0.04, 0.07, 2.1, 8, m.trim, sx, 4.1, 0.6))
    for (let i = 0; i < 3; i++) {
      root.add(box(0.9 - i * 0.18, 0.03, 0.03, m.brass, sx, 3.7 + i * 0.48, 0.6))
    }
    root.add(ball(0.09, 8, 6, m.lamp, sx, 5.18, 0.6))
  }
  // Overhead signal conduit linking console to the phase pedestals.
  for (const z of [3.1, 5.2]) {
    root.add(box(14.6, 0.07, 0.08, m.brass, 8.0, 3.0, z))
  }
  for (const x of [4.7, 8.0, 11.3, 13.4]) {
    root.add(cyl(0.035, 0.035, 0.55, 6, m.trim, x, 2.72, 3.1))
  }

  shadowed(root)
  for (const st of INTERIORS.relay.stations) {
    const key = stationKey(st.action)
    shell.anchors[key] ??= anchorAt(root, key, pxToU(st.x), 1.3, pxToU(st.y))
  }
  return {
    root,
    anchors: shell.anchors,
    update: (dt, time) => {
      for (const p of shell.pulseMats) {
        p.mat.emissiveIntensity = p.base + Math.sin(time * p.speed + p.phase) * p.amp
      }
      for (const r of shell.rotors) r.obj.rotation.z += dt * r.speed
    },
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
