/**
 * W01 — Detailed furniture builders for the living interiors (habitat, galley).
 * All coordinates are in roomKit's centred tile-unit frame (x in [-8, 8],
 * z in [-5.5, 5.5]); `roomPoint` / `rectCentered` map sim pixels there.
 */
import * as THREE from 'three'
import type { Furnishing } from '../../../data/interiors'
import { hash01 } from '../../coords'
import {
  box, cyl as kitCyl, lightPool, sphere as kitSphere, torus as kitTorus,
  type RoomMaterials,
} from './roomKit'

/** Local shims matching the life/industry kit helper argument order. */
function cyl(rt: number, rb: number, h: number, seg: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  return kitCyl(rt, rb, h, mat, x, y, z, seg)
}

function sphere(r: number, ws: number, hs: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  return kitSphere(r, mat, x, y, z, ws, hs)
}

function torus(r: number, tube: number, radSeg: number, tubSeg: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  return kitTorus(r, tube, mat, x, y, z, radSeg, tubSeg)
}

export interface Rect {
  x: number
  z: number
  w: number
  d: number
  cx: number
  cz: number
}

export function rectCentered(f: Furnishing): Rect {
  const x = f.x / 16 - 8
  const z = f.y / 16 - 5.5
  const w = f.w / 16
  const d = f.h / 16
  return { x, z, w, d, cx: x + w / 2, cz: z + d / 2 }
}

function group(parent: THREE.Object3D, r: Rect, name: string): THREE.Group {
  const g = new THREE.Group()
  g.name = name
  g.position.set(r.cx, 0, r.cz)
  parent.add(g)
  return g
}

/** Bunk with wrought frame, mattress, folded quilt, pillow and reading lamp. */
export function addBed(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials, seed: number,
  blanketMat?: THREE.Material,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'bed')
  const blanket = blanketMat ?? m.fabric
  const railY = 0.36
  g.add(box(r.w, 0.12, r.d, m.woodDark, 0, railY / 2, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const postH = sz < 0 ? 0.96 : 0.56
    g.add(box(0.1, postH, 0.1, m.wood, sx * (r.w / 2 - 0.06), postH / 2, sz * (r.d / 2 - 0.06)))
    g.add(sphere(0.065, 10, 7, m.brass, sx * (r.w / 2 - 0.06), postH + 0.02, sz * (r.d / 2 - 0.06)))
  }
  g.add(box(r.w, 0.1, r.d, m.wood, 0, railY + 0.05, 0))
  g.add(box(r.w - 0.16, 0.18, r.d - 0.16, m.ivory, 0, railY + 0.19, 0))
  g.add(box(r.w - 0.28, 0.1, r.d * 0.26, m.ivory, 0, railY + 0.32, -r.d * 0.3))
  g.add(box(r.w - 0.14, 0.14, r.d * 0.58, blanket, 0, railY + 0.33, r.d * 0.18))
  for (let i = 0; i < 3; i++) {
    g.add(box(r.w - 0.26, 0.02, 0.045, m.ivory, 0, railY + 0.41, r.d * (0.02 + i * 0.13)))
  }
  g.add(box(r.w - 0.12, 0.06, 0.05, m.brass, 0, railY + 0.08, r.d / 2 + 0.02))
  // Bedside reading lamp with brass arm and hood.
  const lx = -r.w / 2 + 0.14
  const lz = -r.d / 2 + 0.14
  g.add(cyl(0.03, 0.04, 0.34, 8, m.brass, lx, 1.06, lz))
  g.add(box(0.2, 0.03, 0.03, m.brass, lx + 0.08, 1.21, lz))
  g.add(cyl(0.09, 0.13, 0.1, 10, m.brass, lx + 0.17, 1.15, lz))
  g.add(sphere(0.06, 10, 7, m.glow, lx + 0.17, 1.08, lz))
  lightPool(parent, m.lightPool, r.cx + lx + 0.17, r.cz + lz, 1.1, 1.1)
  void seed
}

/** Open timber shelving with stocked jars, folded linens and lit top rail. */
export function addShelf(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials, seed: number,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'shelf')
  const h = Math.min(1.9, 0.95 + r.d * 0.5)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.1, h, 0.1, m.woodDark, sx * (r.w / 2 - 0.06), h / 2, sz * (r.d / 2 - 0.06)))
  }
  g.add(box(r.w, h, 0.05, m.wallDark, 0, h / 2, -r.d / 2 + 0.04))
  const decks = [0.18, h * 0.52, h - 0.05]
  for (const y of decks) {
    g.add(box(r.w, 0.08, r.d, m.wood, 0, y, 0))
    g.add(box(r.w, 0.025, 0.04, m.brass, 0, y - 0.03, r.d / 2 + 0.01))
  }
  const count = Math.max(3, Math.floor(r.w / 0.5))
  for (let i = 0; i < count; i++) {
    const x = -r.w / 2 + 0.3 + (i * (r.w - 0.6)) / Math.max(1, count - 1)
    const y = decks[i % 2] + 0.04
    const jarH = 0.22 + hash01(seed, i, 7) * 0.2
    const jarMat = i % 4 === 0 ? m.accent : i % 3 === 0 ? m.brass : m.ivory
    g.add(cyl(0.1, 0.11, jarH, 10, jarMat, x, y + jarH / 2, 0.04))
    g.add(cyl(0.11, 0.11, 0.03, 10, m.woodDark, x, y + jarH + 0.015, 0.04))
  }
  g.add(box(r.w - 0.2, 0.04, 0.05, m.glow, 0, h - 0.2, r.d / 2 + 0.03))
}

/** Enamelled cast-iron stove with oven door, flue, kettle and glowing embers. */
export function addStove(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials, seed: number,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'stove')
  const h = 1.02
  g.add(box(r.w, h, r.d, m.metalDark, 0, h / 2, 0))
  g.add(box(r.w + 0.08, 0.09, r.d + 0.08, m.brass, 0, h + 0.04, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.1, 0.14, 0.1, m.metalDark, sx * (r.w / 2 - 0.1), 0.07, sz * (r.d / 2 - 0.1)))
  }
  g.add(box(r.w - 0.26, 0.44, 0.05, m.dark, 0, 0.5, r.d / 2 + 0.02))
  g.add(box(r.w - 0.42, 0.24, 0.04, m.glow, 0, 0.44, r.d / 2 + 0.05))
  for (let i = 0; i < 3; i++) {
    g.add(box(0.035, 0.36, 0.04, m.brass, -0.26 + i * 0.26, 0.44, r.d / 2 + 0.07))
  }
  g.add(cyl(0.03, 0.03, 0.28, 8, m.brass, r.w / 2 - 0.16, 0.62, r.d / 2 + 0.08))
  const flue = cyl(0.12, 0.12, 1.9, 12, m.metalDark, -r.w * 0.18, h + 0.98, -r.d * 0.22)
  g.add(flue)
  g.add(cyl(0.16, 0.16, 0.06, 12, m.brass, -r.w * 0.18, h + 1.9, -r.d * 0.22))
  // Kettle + burner rings on top.
  for (const x of [-0.22, 0.26]) {
    g.add(torus(0.12, 0.02, 12, 6, m.brass, x, h + 0.11, 0))
  }
  g.add(sphere(0.16, 12, 8, m.brass, 0.24, h + 0.24, 0.02))
  g.add(cyl(0.05, 0.06, 0.06, 8, m.woodDark, 0.24, h + 0.39, 0.02))
  lightPool(parent, m.lightPool, r.cx, r.cz + r.d / 2 + 0.4, r.w + 0.6, 1.2)
  void seed
}

/** Potted bioluminescent foliage in a brass-rimmed ceramic pot. */
export function addPlant(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials, seed: number,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'plant')
  const rad = Math.min(r.w, r.d) * 0.42
  g.add(cyl(rad * 0.76, rad * 0.58, 0.44, 12, m.wood, 0, 0.22, 0))
  g.add(torus(rad * 0.78, 0.04, 14, 6, m.brass, 0, 0.44, 0).rotateX(Math.PI / 2))
  g.add(cyl(rad * 0.68, rad * 0.68, 0.04, 12, m.dark, 0, 0.43, 0))
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + hash01(seed, i, 13) * 0.4
    const len = 0.4 + hash01(seed, i, 19) * 0.28
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, len, 6), i % 2 ? m.accent : m.trimLight)
    leaf.position.set(Math.cos(a) * 0.14, 0.48 + len * 0.42, Math.sin(a) * 0.14)
    leaf.rotation.z = -Math.cos(a) * 0.42
    leaf.rotation.x = Math.sin(a) * 0.42
    g.add(leaf)
  }
  g.add(sphere(0.07, 8, 6, m.glow, 0, 0.82, 0))
}

/** Dining / work table with turned legs, trays and table lantern. */
export function addTable(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials, seed: number,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'table')
  const topY = 0.78
  g.add(box(r.w, 0.09, r.d, m.wood, 0, topY, 0))
  g.add(box(r.w + 0.07, 0.04, r.d + 0.07, m.woodDark, 0, topY - 0.06, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.11, topY - 0.06, 0.11, m.woodDark, sx * (r.w / 2 - 0.16), (topY - 0.06) / 2, sz * (r.d / 2 - 0.14)))
    g.add(box(0.14, 0.04, 0.14, m.brass, sx * (r.w / 2 - 0.16), 0.02, sz * (r.d / 2 - 0.14)))
  }
  g.add(box(r.w - 0.34, 0.09, 0.06, m.woodDark, 0, topY - 0.16, 0))
  // Table settings: enamel mugs + lit brass lantern.
  for (let i = 0; i < 3; i++) {
    const x = -r.w * 0.28 + i * (r.w * 0.22)
    g.add(cyl(0.08, 0.075, 0.14, 10, i % 2 ? m.ivory : m.accent, x, topY + 0.11, r.d * 0.2))
  }
  g.add(cyl(0.12, 0.13, 0.06, 10, m.brass, r.w * 0.3, topY + 0.07, -r.d * 0.16))
  g.add(cyl(0.09, 0.09, 0.24, 10, m.glow, r.w * 0.3, topY + 0.21, -r.d * 0.16))
  g.add(cyl(0.13, 0.1, 0.06, 10, m.brass, r.w * 0.3, topY + 0.35, -r.d * 0.16))
  lightPool(parent, m.lightPool, r.cx + r.w * 0.3, r.cz - r.d * 0.16, 1.6, 1.6)
  void seed
}

/** Reinforced supply crate with iron bands and shipping tag. */
export function addCrate(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials, seed: number,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'crate')
  const h = Math.min(0.96, r.d * 0.82)
  g.add(box(r.w, h, r.d, m.wood, 0, h / 2, 0))
  g.add(box(r.w + 0.04, 0.07, r.d + 0.04, m.woodDark, 0, h + 0.02, 0))
  for (let i = 1; i < 4; i++) {
    g.add(box(0.045, h - 0.08, r.d + 0.02, m.woodDark, -r.w / 2 + (r.w * i) / 4, h / 2, 0))
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.09, h, 0.09, m.metalDark, sx * (r.w / 2 - 0.05), h / 2, sz * (r.d / 2 - 0.05)))
  }
  g.add(box(0.26, 0.16, 0.02, m.ivory, -0.12, h * 0.62, r.d / 2 + 0.02))
  if (hash01(seed, r.cx) > 0.5) {
    g.add(box(0.22, 0.06, 0.02, m.accent, 0.24, h * 0.35, r.d / 2 + 0.02))
  }
}

/** Insulated cold box with frosted lid, latch and blue-white indicator. */
export function addColdBox(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'cold-box')
  const h = 1.22
  g.add(box(r.w, h, r.d, m.metal, 0, h / 2, 0))
  g.add(box(r.w + 0.06, 0.12, r.d + 0.06, m.trimLight, 0, h + 0.06, 0))
  g.add(box(r.w - 0.24, 0.04, r.d - 0.24, m.ivory, 0, h + 0.13, 0))
  for (const sx of [-1, 1]) {
    g.add(box(0.09, h, 0.09, m.metalDark, sx * (r.w / 2 - 0.06), h / 2, r.d / 2 - 0.06))
    g.add(box(0.14, 0.06, 0.05, m.brass, sx * (r.w * 0.24), h - 0.02, r.d / 2 + 0.03))
  }
  g.add(box(0.42, 0.24, 0.05, m.metalDark, 0, h * 0.62, r.d / 2 + 0.025))
  g.add(box(0.26, 0.07, 0.03, m.glow, 0, h * 0.88, r.d / 2 + 0.03))
  for (let i = 0; i < 3; i++) {
    g.add(box(r.w - 0.3, 0.03, 0.04, m.metalDark, 0, 0.26 + i * 0.26, r.d / 2 + 0.02))
  }
}

/** Galley radio/order console with sloped dial bank and aerial. */
export function addConsole(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials, seed: number,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'console')
  const h = 1.02
  g.add(box(r.w, h, r.d, m.woodDark, 0, h / 2, 0))
  g.add(box(r.w + 0.06, 0.08, r.d + 0.06, m.trim, 0, h + 0.04, 0))
  const hood = box(r.w - 0.16, 0.62, 0.16, m.metalDark, 0, h + 0.34, -r.d / 2 + 0.16)
  hood.rotation.x = -0.22
  g.add(hood)
  const screen = box(r.w - 0.34, 0.44, 0.04, m.glass, 0, h + 0.34, -r.d / 2 + 0.26)
  screen.rotation.x = -0.22
  g.add(screen)
  const bars = Math.max(4, Math.floor((r.w - 0.4) / 0.24))
  for (let i = 0; i < bars; i++) {
    const bh = 0.08 + hash01(seed, i, 29) * 0.24
    g.add(box(0.07, bh, 0.025, i % 3 ? m.glow : m.brass,
      -r.w / 2 + 0.26 + i * ((r.w - 0.52) / Math.max(1, bars - 1)),
      h + 0.16 + bh / 2, -r.d / 2 + 0.3))
  }
  for (let i = 0; i < 3; i++) {
    g.add(cyl(0.08, 0.09, 0.05, 10, m.brass, -r.w * 0.26 + i * 0.26, h + 0.1, r.d * 0.2))
  }
  g.add(cyl(0.015, 0.02, 0.78, 6, m.brass, r.w / 2 - 0.2, h + 0.42, -r.d / 2 + 0.2))
  g.add(sphere(0.04, 8, 6, m.glow, r.w / 2 - 0.2, h + 0.82, -r.d / 2 + 0.2))
}

/** Service bell on a timber counter with clapper and warm brass trim. */
export function addBellCounter(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'bell-counter')
  const h = 1.0
  g.add(box(r.w, h, r.d, m.woodDark, 0, h / 2, 0))
  g.add(box(r.w + 0.06, 0.08, r.d + 0.06, m.trim, 0, h + 0.04, 0))
  for (let i = 0; i < 3; i++) {
    const x = -r.w / 2 + 0.22 + (i * (r.w - 0.44)) / 2
    g.add(box(0.62, 0.26, 0.03, m.wood, x, h * 0.58, r.d / 2 + 0.02))
    g.add(box(0.14, 0.04, 0.04, m.brass, x, h * 0.58, r.d / 2 + 0.05))
  }
  // Large brass service bell under a glass dome.
  const bx = -r.w * 0.12
  g.add(cyl(0.3, 0.32, 0.07, 16, m.woodDark, bx, h + 0.09, 0))
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.brass)
  dome.position.set(bx, h + 0.12, 0)
  g.add(dome)
  g.add(cyl(0.035, 0.035, 0.08, 8, m.brass, bx, h + 0.45, 0))
  g.add(sphere(0.055, 8, 6, m.brass, bx, h + 0.5, 0))
  // Hanging wall bell on the right.
  g.add(box(0.08, 0.5, 0.08, m.woodDark, r.w * 0.3, h + 0.32, -r.d * 0.2))
  g.add(cyl(0.12, 0.19, 0.24, 12, m.brass, r.w * 0.3, h + 0.12, -r.d * 0.2))
  g.add(sphere(0.045, 8, 6, m.brass, r.w * 0.3, h - 0.02, -r.d * 0.2))
  lightPool(parent, m.lightPool, r.cx + bx, r.cz, 1.8, 1.8)
}

/** Communal mess table with benches, bowls and central lantern. */
export function addMessTable(
  parent: THREE.Object3D, f: Furnishing, m: RoomMaterials, seed: number,
): void {
  const r = rectCentered(f)
  const g = group(parent, r, 'mess-table')
  const topY = 0.76
  g.add(box(r.w, 0.09, r.d * 0.58, m.wood, 0, topY, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.1, topY - 0.05, 0.1, m.woodDark, sx * (r.w / 2 - 0.16), (topY - 0.05) / 2, sz * (r.d * 0.24)))
  }
  for (const sz of [-1, 1]) {
    const z = sz * (r.d / 2 - 0.15)
    g.add(box(r.w - 0.2, 0.08, 0.28, m.wood, 0, 0.44, z))
    for (const sx of [-1, 1]) {
      g.add(box(0.09, 0.44, 0.09, m.woodDark, sx * (r.w / 2 - 0.25), 0.22, z))
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -r.w * 0.32 + i * (r.w * 0.21)
    g.add(cyl(0.1, 0.07, 0.07, 10, m.ivory, x, topY + 0.08, (i % 2 ? 1 : -1) * r.d * 0.14))
  }
  g.add(cyl(0.09, 0.1, 0.26, 10, m.glow, 0, topY + 0.17, 0))
  g.add(cyl(0.13, 0.1, 0.05, 10, m.brass, 0, topY + 0.32, 0))
  lightPool(parent, m.lightPool, r.cx, r.cz, r.w + 0.5, r.d + 0.5)
  void seed
}
