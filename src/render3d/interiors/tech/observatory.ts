/**
 * W04 — Observatory interior: sky-current scanner hall.
 * Uses the tech shell/prop kit plus a large brass equatorial telescope,
 * star chart chalkboard, scanner counter and station pedestals.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { Furnishing } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { pxToU } from '../../coords'
import { HALF_D, HALF_W } from './roomKit'
import {
  addBarrel, addChalkboard, addConsole, addCounter, addCrate,
  addPlant, addShelf, assembleRoom, box, cyl, roomPoint,
  stationAnchorName, torus,
  type RoomMaterials,
} from './roomKit'
import { normalizeRoom } from '../shared'

function ball(r: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 7), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function buildTelescope(root: THREE.Group, m: RoomMaterials, f: Furnishing, seed: number): THREE.Group {
  const r = roomPoint(f.x + f.w / 2, f.y + f.h / 2)
  const g = new THREE.Group()
  g.position.set(r.x, 0, r.z)
  // Heavy circular pier + brass azimuth ring.
  g.add(cyl(0.82, 0.95, 0.2, 18, m.metalDark, 0, 0.1, 0))
  g.add(torus(0.78, 0.05, m.brass, 0, 0.22, 0, 16, 28).rotateX(Math.PI / 2))
  g.add(cyl(0.32, 0.44, 1.32, 14, m.trim, 0, 0.86, 0))
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4
    g.add(cyl(0.045, 0.06, 1.1, 6, m.brass, Math.cos(a) * 0.42, 0.72, Math.sin(a) * 0.42)
      .rotateZ(-Math.cos(a) * 0.22).rotateX(Math.sin(a) * 0.22))
  }
  // Equatorial cradle and pivoting optical tube aimed toward the north sky.
  const mount = new THREE.Group()
  mount.position.set(0, 1.62, 0)
  mount.rotation.x = -0.55
  mount.rotation.y = 0.28
  g.add(mount)
  g.add(box(0.74, 0.24, 0.42, m.metalDark, 0, 0, 0))
  g.add(torus(0.42, 0.05, m.brass, 0, 0, 0, 10, 24).rotateY(Math.PI / 2))
  const tube = cyl(0.22, 0.28, 2.3, 16, m.brass, 0, 0.24, 0)
  tube.rotation.z = Math.PI / 2 - 0.28
  mount.add(tube)
  const collar = cyl(0.3, 0.3, 0.16, 16, m.metalDark, -0.55, 0.02, 0)
  collar.rotation.z = Math.PI / 2 - 0.28
  mount.add(collar)
  const objective = cyl(0.31, 0.31, 0.06, 16, m.glass, 1.14, 0.54, 0)
  objective.rotation.z = Math.PI / 2 - 0.28
  mount.add(objective)
  const eyepiece = cyl(0.1, 0.13, 0.48, 10, m.metalDark, -1.28, -0.2, 0)
  eyepiece.rotation.z = Math.PI / 2 - 0.28
  mount.add(eyepiece)
  // Finder scope and brass calibration wheel.
  const finder = cyl(0.05, 0.06, 0.82, 8, m.metal, 0.12, 0.56, 0.22)
  finder.rotation.z = Math.PI / 2 - 0.28
  mount.add(finder)
  mount.add(torus(0.18, 0.03, m.brass, 0, -0.26, 0.3, 8, 18))
  // Starlight glint at objective.
  mount.add(ball(0.08, m.accent, 1.2, 0.56, 0))
  root.add(g)
  void seed
  return mount
}

export function buildObservatoryInterior(ctx: ModelContext): BuiltModel {
  const mountRotors: THREE.Group[] = []
  const built = assembleRoom('observatory', ctx, (root, m) => {
    for (const f of INTERIORS.observatory.furnishings) {
      switch (f.kind) {
        case 'scope': mountRotors.push(buildTelescope(root, m, f, ctx.seed)); break
        case 'shelf': addShelf(root, m, f, ctx.seed, 'star'); break
        case 'chalkboard': addChalkboard(root, m, f, 'forecast', ctx.seed); break
        case 'crate': addCrate(root, m, f, ctx.seed); break
        case 'barrel': addBarrel(root, m, f); break
        case 'counter': addCounter(root, m, f, 'scanner'); break
        case 'plant': addPlant(root, m, f, ctx.seed); break
      }
    }
    // Celestial arc inlays on the floor + brass scan pedestal at station (128, 103).
    for (const rad of [1.4, 2.2, 3.0]) {
      const arc = torus(rad, 0.015, m.brass, 0, 0.03, 0.6, 6, 32)
      arc.scale.y = 0.5
      arc.rotation.x = Math.PI / 2
      root.add(arc)
    }
    const scan = INTERIORS.observatory.stations[0]
    const sp = roomPoint(scan.x, scan.y)
    const ped = new THREE.Group()
    ped.position.set(sp.x, 0, sp.z)
    ped.add(cyl(0.3, 0.36, 0.14, 12, m.metalDark, 0, 0.07, 0))
    ped.add(cyl(0.09, 0.11, 0.95, 10, m.brass, 0, 0.58, 0))
    ped.add(box(0.5, 0.28, 0.24, m.metalDark, 0, 1.12, 0))
    ped.add(box(0.34, 0.1, 0.04, m.accent, 0, 1.16, 0.14))
    root.add(ped)
    // Forecast board marker lamp near (204, 78).
    const fc = INTERIORS.observatory.stations[1]
    const fp = roomPoint(fc.x, fc.y)
    root.add(cyl(0.07, 0.09, 0.62, 8, m.brass, fp.x, 0.31, fp.z))
    root.add(ball(0.09, m.amber, fp.x, 0.68, fp.z))
    // Starlight pool from the back windows.
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.6), m.accentSoft)
    pool.rotation.x = -Math.PI / 2
    pool.position.set(0, 0.02, -HALF_D + 1.8)
    pool.userData.noCastShadow = true
    root.add(pool)
  })
  return normalizeRoom('observatory', built.root, {
    offset: new THREE.Vector3(HALF_W, 0, HALF_D),
    anchors: built.anchors,
    update: (_dt, time) => {
      for (let i = 0; i < mountRotors.length; i++) {
        mountRotors[i].rotation.y = 0.28 + Math.sin(time * 0.25 + i) * 0.12
      }
      built.materials.accent.emissiveIntensity = 1.6 + Math.sin(time * 1.7) * 0.25
    },
    dispose: built.dispose,
  })
}

export { stationAnchorName, pxToU }
