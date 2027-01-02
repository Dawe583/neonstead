/**
 * W01 — Habitat interior: warm bunkhouse of INTERIORS.habitat.
 * Uses the shared living shell + furniture kit and exports a canonical room.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { InteriorId } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { normalizeRoom, ROOM_D, ROOM_W } from '../shared'
import { addBed, addCrate, addPlant, addShelf, addStove, addTable } from './furniture'
import { lightPool, roomPoint, shadowed } from './roomKit'
import { buildRoomShell } from './roomShell'

export function buildHabitatInterior(id: InteriorId, ctx: ModelContext): BuiltModel {
  const shell = buildRoomShell('habitat', ctx)
  const inner = shell.group
  const mats = shell.mats
  const seed = ctx.seed

  for (const f of INTERIORS.habitat.furnishings) {
    switch (f.kind) {
      case 'bed': addBed(inner, f, mats, seed,
        f.color !== undefined ? ctx.materials.colored(f.color, { roughness: 0.94 }) : undefined); break
      case 'shelf': addShelf(inner, f, mats, seed); break
      case 'stove': addStove(inner, f, mats, seed); break
      case 'plant': addPlant(inner, f, mats, seed); break
      case 'table': addTable(inner, f, mats, seed); break
      case 'crate': addCrate(inner, f, mats, seed); break
    }
  }

  // Woven rugs from interiorArt.ts (habitat: 69,97 / 168,102) + sleeping bays.
  for (const [x, y, w, h, tone] of [
    [69, 97, 88, 45, mats.accent],
    [168, 102, 51, 36, mats.wallDark],
  ] as const) {
    const a = roomPoint(x, y)
    const b = roomPoint(x + w, y + h)
    const rw = b.x - a.x
    const rd = b.z - a.z
    const cx = (a.x + b.x) / 2
    const cz = (a.z + b.z) / 2
    inner.add(new THREE.Mesh(new THREE.BoxGeometry(rw, 0.025, rd), mats.wallDark)
      .translateX(cx).translateY(0.04).translateZ(cz))
    const inset = new THREE.Mesh(new THREE.BoxGeometry(rw - 0.2, 0.028, rd - 0.2), tone)
    inset.position.set(cx, 0.048, cz)
    inner.add(inset)
    for (let i = 0; i < 4; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(rw - 0.4, 0.006, 0.05), mats.ivory)
      stripe.position.set(cx, 0.064, cz - rd / 2 + 0.32 + i * ((rd - 0.64) / 3))
      inner.add(stripe)
    }
  }
  // Warm floor lamp pools under the two sconces.
  lightPool(inner, mats.lightPool, roomPoint(82, 0).x, -3.0, 2.4, 2.4)
  lightPool(inner, mats.lightPool, roomPoint(172, 0).x, -3.0, 2.4, 2.4)
  // Sleeping-station marker: brass bunk-side notice board near (39, 92).
  const marker = roomPoint(39, 92)
  const board = new THREE.Group()
  board.position.set(marker.x, 0, marker.z)
  board.add(new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.65), mats.brass))
  board.children[0].position.y = 0.04
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 8), mats.brass)
  post.position.y = 0.58
  board.add(post)
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.05), mats.glow)
  plaque.position.set(0, 1.16, 0)
  board.add(plaque)
  inner.add(board)

  shadowed(inner)
  const glowBase = mats.glow.emissiveIntensity
  return normalizeRoom(id, inner, {
    offset: new THREE.Vector3(ROOM_W / 2, 0, ROOM_D / 2),
    update: (_dt, time) => {
      mats.glow.emissiveIntensity = glowBase + Math.sin(time * 1.8) * 0.16
    },
  })
}
