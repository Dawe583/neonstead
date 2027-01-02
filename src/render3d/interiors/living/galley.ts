/**
 * W01 — Tobin's Galley interior: warm frontier kitchen & message hall.
 * Uses the shared living shell + furniture kit in canonical room framing.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { InteriorId } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { normalizeRoom, ROOM_D, ROOM_W } from '../shared'
import {
  addBellCounter, addColdBox, addConsole, addCrate, addMessTable,
  addPlant, addShelf, addStove,
} from './furniture'
import { box, lightPool, roomPoint, shadowed } from './roomKit'
import { buildRoomShell } from './roomShell'

export function buildGalleyInterior(id: InteriorId, ctx: ModelContext): BuiltModel {
  const shell = buildRoomShell('galley', ctx)
  const inner = shell.group
  const mats = shell.mats
  const seed = ctx.seed

  for (const f of INTERIORS.galley.furnishings) {
    switch (f.kind) {
      case 'coldBox': addColdBox(inner, f, mats); break
      case 'console': addConsole(inner, f, mats, seed); break
      case 'bell': addBellCounter(inner, f, mats); break
      case 'stove': addStove(inner, f, mats, seed); break
      case 'shelf': addShelf(inner, f, mats, seed); break
      case 'messTable': addMessTable(inner, f, mats, seed); break
      case 'plant': addPlant(inner, f, mats, seed); break
    }
  }

  // Galley floor tile runner + hanging pot rack above the mess table.
  const runner = roomPoint(128, 94)
  inner.add(box(1.5, 0.024, 5.4, mats.wallDark, runner.x, 0.04, runner.z))
  inner.add(box(1.24, 0.026, 5.1, mats.accent, runner.x, 0.048, runner.z))
  for (let i = 0; i < 7; i++) {
    inner.add(box(1.0, 0.006, 0.05, mats.ivory, runner.x, 0.064, runner.z - 2.1 + i * 0.7))
  }
  const rack = roomPoint(190, 132)
  inner.add(box(2.6, 0.08, 0.08, mats.brass, rack.x, 3.05, rack.z))
  for (let i = 0; i < 4; i++) {
    const px = rack.x - 0.9 + i * 0.6
    inner.add(box(0.03, 0.34, 0.03, mats.brass, px, 2.86, rack.z))
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.09, 12), mats.metal)
    pan.position.set(px, 2.66, rack.z)
    inner.add(pan)
  }
  lightPool(inner, mats.lightPool, runner.x, runner.z, 2.4, 4.8)
  lightPool(inner, mats.lightPool, roomPoint(56, 94).x, roomPoint(56, 94).z, 1.8, 1.8)
  lightPool(inner, mats.lightPool, roomPoint(200, 94).x, roomPoint(200, 94).z, 1.8, 1.8)

  shadowed(inner)
  const glowBase = mats.glow.emissiveIntensity
  return normalizeRoom(id, inner, {
    offset: new THREE.Vector3(ROOM_W / 2, 0, ROOM_D / 2),
    update: (_dt, time) => {
      mats.glow.emissiveIntensity = glowBase + Math.sin(time * 2.1 + 0.7) * 0.18
    },
  })
}
