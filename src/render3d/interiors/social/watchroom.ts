/**
 * W05 — Nine's Watchroom interior: storm-watching post (INTERIORS.watchroom).
 * Stove, pipe bench, radio observation desk, shutter bay, bunk and the three
 * watch stations (radio / pipe / lamp).
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { normalizeRoom } from '../shared'
import {
  buildBarrel, buildBell, buildBench, buildBunk, buildCrate,
  buildHangingLantern, buildLampControls, buildObservationDesk,
  buildPottedPlant, buildRadioDesk, buildShutterBay, buildStove,
  buildWatchLog,
} from './furnitureKit'
import {
  addRug, anchor, buildRoomShell, disposeSocialGeometries,
  rectU, stationAnchors, type SocialBuild,
} from './roomKit'

export function buildWatchroomInterior(id: 'watchroom', ctx: ModelContext): BuiltModel {
  const inner = new THREE.Group()
  inner.name = `shell:${id}`
  const b: SocialBuild = {
    ctx,
    mats: ctx.materials,
    room: INTERIORS[id],
    palette: INTERIORS[id].palette,
    root: inner,
    emissives: [],
  }
  const m = buildRoomShell(b)

  for (const f of INTERIORS.watchroom.furnishings) {
    const r = rectU(f)
    switch (f.kind) {
      case 'stove': buildStove(b, m, r); break
      case 'bench': buildBench(b, m, r, 'work'); break
      case 'console': buildObservationDesk(b, m, r); break
      case 'shutter': buildShutterBay(b, m, r); break
      case 'bed': buildBunk(b, m, r, f.color); break
      case 'barrel': buildBarrel(b, m, r); break
      case 'crate': buildCrate(b, m, r); break
    }
  }
  // Radio desk on the console, watch log stand, lamp switchboard by the shutter,
  // stove-pipe run, rug and warm hanging lantern.
  const desk = rectU(INTERIORS.watchroom.furnishings.find(f => f.kind === 'console')!)
  buildRadioDesk(b, m, desk)
  buildWatchLog(b, m, { x: 10.8, z: 7.6, w: 2.0, d: 1.05, cx: 11.8, cz: 8.125 })
  buildLampControls(b, m, { x: 12.6, z: 5.2, w: 2.2, d: 0.9, cx: 13.7, cz: 5.65 })
  buildPottedPlant(b, m, { x: 14.5, z: 9.4, w: 0.8, d: 0.8, cx: 14.9, cz: 9.8 })
  buildHangingLantern(b, m, 8.0, 6.4, 2.3)
  buildBell(b, m, 8.0, 1.9, 10.6)
  addRug(b, m, 8.0, 7.9, 5.2, 2.8)
  // Stove flue pipe elbow into the north wall.
  const stove = rectU(INTERIORS.watchroom.furnishings.find(f => f.kind === 'stove')!)
  const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 10), m.darkMetal)
  flue.rotation.z = Math.PI / 2
  flue.position.set(stove.cx + 0.55, 2.05, stove.cz - stove.d * 0.2)
  inner.add(flue)
  // Storm pipe cleats along the west wall.
  for (let i = 0; i < 4; i++) {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.1), m.brass)
    clamp.position.set(0.42, 1.0 + i * 0.35, 3.0)
    inner.add(clamp)
  }

  anchor(b, 'door', 8, 0.08, 11.05)
  anchor(b, 'spawn', 8, 0.08, 146 / 16)
  anchor(b, 'label', 8, 3.5, 5.5)
  INTERIORS.watchroom.stations.forEach((st, i) => {
    const id = 'id' in st.action && typeof st.action.id === 'string' ? st.action.id : undefined
    stationAnchors(b, i, st.x / 16, st.y / 16, st.action.type, id)
  })

  const glows = b.emissives
  return normalizeRoom(id, inner, {
    update: (_dt, time) => {
      for (let i = 0; i < glows.length; i++) {
        glows[i].mat.emissiveIntensity = glows[i].base + Math.sin(time * 2.3 + glows[i].phase) * 0.2
      }
    },
    dispose: () => disposeSocialGeometries(inner),
  })
}
