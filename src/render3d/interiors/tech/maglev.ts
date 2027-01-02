/**
 * W04 — Maglev interior: line-control & departure hall.
 * Uses the tech shell/prop kit with a raised guideway strip, signal gantry,
 * timetable board, dispatch console and a line-sweep pedestal at the station.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { HALF_D, HALF_W } from './roomKit'
import {
  addBench, addChalkboard, addConsole, addCrate, addPlant, addShelf,
  assembleRoom, box, cyl, roomPoint, torus,
  type RoomMaterials,
} from './roomKit'
import { normalizeRoom } from '../shared'

const ROOM_TRACK_W = HALF_W * 2 - 0.8

function ball(r: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 7), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function buildMaglevInterior(ctx: ModelContext): BuiltModel {
  const beacons: THREE.Mesh[] = []
  const built = assembleRoom('maglev', ctx, (root, m) => {
    for (const f of INTERIORS.maglev.furnishings) {
      switch (f.kind) {
        case 'bench': addBench(root, m, f); break
        case 'chalkboard': addChalkboard(root, m, f, 'timetable', ctx.seed); break
        case 'console': addConsole(root, m, f, 'signal', ctx.seed); break
        case 'crate': addCrate(root, m, f, ctx.seed); break
        case 'shelf': addShelf(root, m, f, ctx.seed, 'ticket'); break
        case 'plant': addPlant(root, m, f, ctx.seed); break
      }
    }
    // Inset maglev guideway rails running east-west across the hall.
    const trackZ = roomPoint(128, 132).z
    root.add(box(ROOM_TRACK_W, 0.05, 0.92, m.metalDark, 0, 0.025, trackZ))
    for (const dz of [-0.3, 0.3]) {
      root.add(box(ROOM_TRACK_W - 0.4, 0.06, 0.09, m.brass, 0, 0.06, trackZ + dz))
      root.add(box(ROOM_TRACK_W - 0.8, 0.025, 0.04, m.accentSoft, 0, 0.095, trackZ + dz))
    }
    for (let x = -HALF_W + 0.8; x < HALF_W - 0.6; x += 0.7) {
      root.add(box(0.1, 0.03, 0.7, m.metal, x, 0.055, trackZ))
    }
    // Signal gantry arch over the guideway.
    for (const x of [-5.4, 5.4]) {
      root.add(box(0.2, 2.4, 0.2, m.metalDark, x, 1.2, trackZ - 0.7))
      root.add(box(0.28, 0.08, 0.28, m.brass, x, 2.42, trackZ - 0.7))
    }
    root.add(box(11.1, 0.18, 0.2, m.metalDark, 0, 2.36, trackZ - 0.7))
    for (let i = 0; i < 3; i++) {
      const lamp = ball(0.09, i === 1 ? m.accent : m.amber, -1.0 + i * 1.0, 2.12, trackZ - 0.58)
      root.add(lamp)
      beacons.push(lamp)
    }
    // Line-sweep pedestal at the real station coordinate (128, 76).
    const st = INTERIORS.maglev.stations[0]
    const sp = roomPoint(st.x, st.y)
    const ped = new THREE.Group()
    ped.position.set(sp.x, 0, sp.z)
    ped.add(cyl(0.34, 0.4, 0.14, 12, m.metalDark, 0, 0.07, 0))
    ped.add(cyl(0.1, 0.12, 1.08, 10, m.brass, 0, 0.66, 0))
    ped.add(box(0.6, 0.36, 0.28, m.metalDark, 0, 1.28, 0))
    ped.add(box(0.42, 0.18, 0.04, m.accent, 0, 1.32, 0.16))
    ped.add(torus(0.24, 0.035, m.brass, 0, 1.04, 0, 8, 20).rotateX(Math.PI / 2))
    root.add(ped)
    // Wall route indicator strip.
    root.add(box(4.6, 0.08, 0.08, m.accentSoft, 0, 2.85, -HALF_D + 0.5))
    // Warm floor light pool along the platform.
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 1.6), m.accentSoft)
    pool.rotation.x = -Math.PI / 2
    pool.position.set(0, 0.02, trackZ)
    pool.userData.noCastShadow = true
    root.add(pool)
  })
  return normalizeRoom('maglev', built.root, {
    offset: new THREE.Vector3(HALF_W, 0, HALF_D),
    anchors: built.anchors,
    update: (_dt, time) => {
      built.materials.accent.emissiveIntensity = 1.6 + Math.sin(time * 3.0) * 0.35
      for (let i = 0; i < beacons.length; i++) {
        beacons[i].scale.setScalar(1 + Math.sin(time * 3.2 + i * 1.4) * 0.06)
      }
    },
    dispose: built.dispose,
  })
}
