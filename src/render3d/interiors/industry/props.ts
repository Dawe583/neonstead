/** W03 — Shared industrial furniture builders (crates, barrels, shelves, benches). */
import * as THREE from 'three'
import type { Furnishing } from '../../../data/interiors'
import { hash01, pxToU } from '../../coords'
import { ball, box, cyl, ring, type ShellMaterials } from './kit'

export interface Rect {
  x: number
  z: number
  w: number
  d: number
  cx: number
  cz: number
}

export function rect(f: Furnishing): Rect {
  const x = pxToU(f.x)
  const z = pxToU(f.y)
  const w = pxToU(f.w)
  const d = pxToU(f.h)
  return { x, z, w, d, cx: x + w / 2, cz: z + d / 2 }
}

export function addCrate(parent: THREE.Object3D, f: Furnishing, m: ShellMaterials, seed: number): void {
  const r = rect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = Math.min(1.05, r.d * 0.85)
  g.add(box(r.w, h, r.d, m.frame, 0, h / 2, 0))
  g.add(box(r.w - 0.1, h - 0.1, r.d + 0.02, m.trim, 0, h / 2, 0))
  for (let i = 1; i < 4; i++) {
    g.add(box(0.04, h - 0.12, r.d + 0.04, m.frame, -r.w / 2 + (r.w * i) / 4, h / 2, 0))
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.1, h, 0.1, m.brass, sx * (r.w / 2 - 0.05), h / 2, sz * (r.d / 2 - 0.05)))
  }
  if (hash01(seed, r.cx, 13) > 0.4) {
    g.add(box(0.3, 0.14, 0.02, m.brass, 0.18, h * 0.55, r.d / 2 + 0.03))
  }
  parent.add(g)
}

export function addBarrel(parent: THREE.Object3D, f: Furnishing, m: ShellMaterials): void {
  const r = rect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const rad = Math.min(r.w, r.d) * 0.46
  const h = Math.min(1.38, r.d * 0.88)
  g.add(cyl(rad * 0.88, rad * 0.88, h, 14, m.trim, 0, h / 2, 0))
  g.add(cyl(rad, rad, 0.08, 14, m.brass, 0, h + 0.04, 0))
  for (const y of [h * 0.22, h * 0.52, h * 0.82]) {
    g.add(cyl(rad * 0.94, rad * 0.94, 0.06, 14, m.frame, 0, y, 0))
  }
  g.add(cyl(0.06, 0.06, 0.04, 8, m.brass, rad * 0.42, h + 0.08, 0))
  parent.add(g)
}

export function addShelf(parent: THREE.Object3D, f: Furnishing, m: ShellMaterials, seed: number): void {
  const r = rect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = Math.min(1.92, 0.9 + r.d * 0.5)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.1, h, 0.1, m.frame, sx * (r.w / 2 - 0.05), h / 2, sz * (r.d / 2 - 0.05)))
  }
  g.add(box(r.w, h, 0.05, m.wall, 0, h / 2, -r.d / 2 + 0.04))
  const decks = [0.22, h * 0.55, h - 0.05]
  for (const y of decks) g.add(box(r.w, 0.08, r.d, m.trim, 0, y, 0))
  const count = Math.max(3, Math.floor(r.w / 0.46))
  for (let i = 0; i < count; i++) {
    const x = -r.w / 2 + 0.28 + (i * (r.w - 0.56)) / Math.max(1, count - 1)
    const y = decks[i % 2] + 0.04
    const h1 = 0.2 + hash01(seed, i, 5) * 0.22
    const mat = i % 4 === 0 ? m.glass : i % 3 === 0 ? m.brass : m.panel
    g.add(cyl(0.1, 0.11, h1, 10, mat, x, y + h1 / 2, 0.03))
    g.add(cyl(0.11, 0.11, 0.03, 10, m.frame, x, y + h1 + 0.015, 0.03))
  }
  g.add(box(r.w - 0.18, 0.04, 0.05, m.lamp, 0, h - 0.2, r.d / 2 + 0.03))
  parent.add(g)
}

export function addBench(parent: THREE.Object3D, f: Furnishing, m: ShellMaterials): void {
  const r = rect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 0.94
  g.add(box(r.w, 0.1, r.d, m.trim, 0, h, 0))
  g.add(box(r.w - 0.14, 0.06, r.d - 0.16, m.frame, 0, 0.26, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.1, h, 0.1, m.frame, sx * (r.w / 2 - 0.12), h / 2, sz * (r.d / 2 - 0.12)))
  }
  const drawers = 3
  for (let i = 0; i < drawers; i++) {
    const x = -r.w / 2 + 0.44 + (i * (r.w - 1.1)) / drawers
    g.add(box(0.62, 0.26, 0.05, m.frame, x, h - 0.22, r.d / 2 + 0.02))
    g.add(box(0.16, 0.035, 0.04, m.brass, x, h - 0.22, r.d / 2 + 0.05))
  }
  // Vise + tool tray on top.
  g.add(box(0.28, 0.16, 0.32, m.brass, -r.w / 2 + 0.34, h + 0.12, r.d * 0.25))
  g.add(box(0.05, 0.22, 0.05, m.frame, -r.w / 2 + 0.34, h + 0.24, r.d * 0.38))
  g.add(box(0.5, 0.05, 0.34, m.frame, r.w * 0.18, h + 0.08, -r.d * 0.12))
  for (let i = 0; i < 3; i++) {
    g.add(cyl(0.035, 0.035, 0.18, 8, m.brass, r.w * (0.08 + i * 0.1), h + 0.18, -r.d * 0.12))
  }
  parent.add(g)
}

export function addGauge(parent: THREE.Object3D, x: number, y: number, z: number, r: number, m: ShellMaterials, angle = 0.4): void {
  gGauge(parent, x, y, z, r, m, angle)
}

function gGauge(parent: THREE.Object3D, x: number, y: number, z: number, r: number, m: ShellMaterials, angle: number): void {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.add(cyl(r, r, 0.06, 14, m.frame).rotateX(Math.PI / 2))
  g.add(cyl(r * 0.8, r * 0.8, 0.02, 14, m.panel, 0, 0, 0.04).rotateX(Math.PI / 2))
  g.add(ring(r * 0.9, r * 0.09, 16, 6, m.brass, 0, 0, 0.04))
  const needle = box(r * 0.08, r * 0.7, 0.015, m.frame, 0, r * 0.26, 0.06)
  needle.rotation.z = angle
  g.add(needle)
  g.add(ball(r * 0.1, 8, 6, m.brass, 0, 0, 0.065))
  parent.add(g)
}
