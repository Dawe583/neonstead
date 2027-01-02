/**
 * W02 — Greenhouse interior: hydroponic nursery hall.
 *
 * Stylized-realistic 3D interpretation of INTERIORS.greenhouse and the visual
 * identity of interiorArt.ts: raised crop beds with soil/loam, instanced
 * sprouts and bioluminescent blooms, an overhead grow-light trellis, copper
 * irrigation lines, mist valves, stocked shelving, water barrel and a nursery
 * control pedestal at the real station coordinate.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { Furnishing } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { hash01, pxToU } from '../../coords'
import { normalizeRoom } from '../shared'
import {
  addBarrel, addPipe, addShelf, addValve, box, createRoomShell, cyl,
  furnishingRect, noShadow, shadowed, sphere, torus,
  type LifeMaterials,
} from './lifeKit'

const STEM = 0x4e7d52
const LEAF = 0x8bc47c

function buildCropBed(
  parent: THREE.Object3D, f: Furnishing, mat: LifeMaterials, ctx: ModelContext, seed: number,
): THREE.Group {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const bedH = 0.52
  const tint = f.color ?? 0xb7e296
  // Timber-and-steel raised trough with rim and drainage channel.
  g.add(box(r.w + 0.08, 0.1, r.d + 0.08, mat.darkMetal, 0, 0.05, 0))
  g.add(box(r.w, bedH, r.d, mat.wood, 0, bedH / 2 + 0.08, 0))
  g.add(box(r.w + 0.06, 0.09, r.d + 0.06, mat.trim, 0, bedH + 0.1, 0))
  g.add(box(r.w - 0.24, 0.04, r.d - 0.24, mat.soil, 0, bedH + 0.16, 0))
  for (const sx of [-1, 1]) {
    g.add(box(0.08, bedH, r.d + 0.04, mat.copper, sx * (r.w / 2 - 0.04), bedH / 2 + 0.08, 0))
  }
  // Deterministic rows of leafy crops with bioluminescent buds.
  const cols = Math.max(4, Math.floor((r.w - 0.5) / 0.58))
  const rows = Math.max(2, Math.floor((r.d - 0.4) / 0.55))
  const flowerMat = tint === 0xb7e296 ? mat.accent : ctx.materials.colored(tint, { roughness: 0.62 })
  const stemMat = ctx.materials.colored(STEM, { roughness: 0.9 })
  const leafMat = ctx.materials.colored(LEAF, { roughness: 0.85 })
  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      const x = -r.w / 2 + 0.34 + (ix * (r.w - 0.68)) / Math.max(1, cols - 1)
      const z = -r.d / 2 + 0.28 + (iz * (r.d - 0.56)) / Math.max(1, rows - 1)
      const h = 0.24 + hash01(seed, ix, iz, 3) * 0.2
      g.add(cyl(0.024, 0.036, h, 6, stemMat, x, bedH + 0.18 + h / 2, z))
      for (let l = 0; l < 2; l++) {
        const a = (l / 2) * Math.PI + hash01(seed, ix, iz, l + 9) * 0.6
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 5), leafMat)
        leaf.position.set(x + Math.cos(a) * 0.08, bedH + 0.18 + h * 0.72, z + Math.sin(a) * 0.08)
        leaf.rotation.z = -Math.cos(a) * 0.65
        leaf.rotation.x = Math.sin(a) * 0.65
        g.add(leaf)
      }
      if ((ix + iz) % 3 === 0) {
        g.add(sphere(0.055, 8, 6, flowerMat, x, bedH + 0.2 + h, z))
      }
    }
  }
  // Arching grow-light gantry over the bed with emissive tube.
  const canopyY = 2.05
  for (const sx of [-1, 1]) {
    g.add(cyl(0.045, 0.055, canopyY - bedH, 8, mat.darkMetal,
      sx * (r.w / 2 - 0.06), (canopyY + bedH) / 2, 0))
  }
  g.add(box(r.w + 0.1, 0.07, 0.1, mat.darkMetal, 0, canopyY, 0))
  g.add(noShadow(box(r.w - 0.3, 0.06, 0.14, mat.glow, 0, canopyY - 0.08, 0)))
  // Drip irrigation line with emitter valves.
  addPipe(g, [
    [-r.w / 2 + 0.15, canopyY - 0.16, -r.d / 2 + 0.15],
    [r.w / 2 - 0.15, canopyY - 0.16, -r.d / 2 + 0.15],
  ], 0.035, mat.copper)
  for (let i = 0; i < 3; i++) {
    const x = -r.w / 2 + 0.4 + (i * (r.w - 0.8)) / 2
    g.add(cyl(0.025, 0.025, 0.28, 6, mat.copper, x, canopyY - 0.32, -r.d / 2 + 0.15))
  }
  addValve(g, r.w / 2 - 0.25, canopyY - 0.32, -r.d / 2 + 0.15, 0.1, mat)
  parent.add(g)
  return g
}

/** Glass-sided propagation case for the `plot` furnishing. */
function buildPropagationCase(
  parent: THREE.Object3D, f: Furnishing, mat: LifeMaterials, seed: number,
): void {
  const r = furnishingRect(f)
  const g = new THREE.Group()
  g.position.set(r.cx, 0, r.cz)
  const h = 0.56
  g.add(box(r.w, h, r.d, mat.wood, 0, h / 2, 0))
  g.add(box(r.w - 0.2, 0.04, r.d - 0.2, mat.soil, 0, h + 0.02, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.08, 1.18, 0.08, mat.trim, sx * (r.w / 2 - 0.05), h + 0.59, sz * (r.d / 2 - 0.05)))
  }
  g.add(box(r.w + 0.04, 0.08, r.d + 0.04, mat.trim, 0, h + 1.2, 0))
  const canopy = noShadow(box(r.w - 0.16, 0.9, r.d - 0.16, mat.glass, 0, h + 0.62, 0))
  g.add(canopy)
  g.add(noShadow(box(r.w - 0.3, 0.05, 0.08, mat.glow, 0, h + 1.12, 0)))
  const cols = 6
  const rows = 3
  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      const x = -r.w / 2 + 0.4 + (ix * (r.w - 0.8)) / (cols - 1)
      const z = -r.d / 2 + 0.35 + (iz * (r.d - 0.7)) / (rows - 1)
      const h1 = 0.18 + hash01(seed, ix, iz, 41) * 0.16
      g.add(cyl(0.02, 0.03, h1, 5, mat.accent, x, h + 0.04 + h1 / 2, z))
      g.add(sphere(0.05, 7, 5, mat.ivory, x, h + 0.06 + h1, z))
    }
  }
  parent.add(g)
}

export function buildGreenhouseInterior(ctx: ModelContext): BuiltModel {
  const shell = createRoomShell('greenhouse', ctx)
  const root = shell.root
  root.name = 'shell:greenhouse'
  const mat = shell.mat
  const seed = ctx.seed

  for (const f of INTERIORS.greenhouse.furnishings) {
    switch (f.kind) {
      case 'bedCrop': buildCropBed(root, f, mat, ctx, seed); break
      case 'plot': buildPropagationCase(root, f, mat, seed); break
      case 'shelf': addShelf(root, f, mat, seed); break
      case 'barrel': addBarrel(root, f, mat); break
    }
  }

  // Overhead irrigation spine + misting risers aligned with interiorArt.ts rails.
  for (const x of [5.25, 10.2]) {
    addPipe(root, [[x, 0.1, 3.0], [x, 0.1, 8.7]], 0.06, mat.copper, mat.trim)
    addPipe(root, [[x, 0.1, 8.7], [x, 3.3, 8.7]], 0.06, mat.copper, mat.trim)
    addPipe(root, [[x, 3.3, 8.7], [x, 3.3, 0.3]], 0.055, mat.trim)
    for (const z of [3.5, 6.1, 8.2]) {
      addValve(root, x + 0.16, 0.48, z, 0.11, mat)
    }
  }
  addPipe(root, [[5.25, 3.3, 0.3], [10.2, 3.3, 0.3]], 0.06, mat.copper)
  // Hanging grow-lamp tubes + soft floor light pools.
  for (const x of [3.0, 8.0, 13.0]) {
    root.add(box(2.6, 0.07, 0.14, mat.darkMetal, x, 3.35, 2.4))
    root.add(noShadow(box(2.4, 0.05, 0.1, mat.glow, x, 3.28, 2.4)))
    const pool = noShadow(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.0), mat.glass))
    pool.rotation.x = -Math.PI / 2
    pool.position.set(x, 0.014, 3.6)
    root.add(pool)
  }
  // Nursery station console at the real INTERIORS.greenhouse.stations[0] point.
  const st = INTERIORS.greenhouse.stations[0]
  const sx = pxToU(st.x)
  const sz = pxToU(st.y)
  const station = new THREE.Group()
  station.position.set(sx, 0, sz)
  station.add(box(0.68, 0.12, 0.68, mat.darkMetal, 0, 0.06, 0))
  station.add(cyl(0.09, 0.11, 1.05, 10, mat.trim, 0, 0.58, 0))
  const head = box(0.62, 0.42, 0.28, mat.darkMetal, 0, 1.18, 0)
  head.rotation.x = -0.3
  station.add(head)
  station.add(noShadow(box(0.46, 0.24, 0.04, mat.glow, 0, 1.22, 0.16)))
  station.add(box(0.52, 0.04, 0.42, mat.copper, 0, 0.94, 0.04))
  root.add(station)
  root.add(torus(0.18, 0.03, 16, 6, mat.copper, sx, 0.16, sz).rotateX(Math.PI / 2))

  shadowed(root)
  const glowBase = mat.glow.emissiveIntensity
  return normalizeRoom('greenhouse', root, {
    anchors: shell.anchors,
    update: (_dt, time) => {
      mat.glow.emissiveIntensity = glowBase + Math.sin(time * 1.6) * 0.2
    },
  })
}
