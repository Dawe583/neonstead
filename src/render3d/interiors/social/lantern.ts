/**
 * W05 — Lantern interior: signal-keeper's outpost (INTERIORS.lantern).
 * Gear racks, chart board, crates, barrels, service counter, hanging lantern
 * and a site-log pedestal at the real station coordinate.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { normalizeRoom } from '../shared'
import {
  buildBarrel, buildBell, buildChartBoard, buildCounter, buildCrate,
  buildHangingLantern, buildSupplyShelf, socialGlows,
} from './furnitureKit'
import {
  addRug, anchor, buildRoomShell, disposeSocialGeometries,
  rectU, stationAnchors, type SocialBuild,
} from './roomKit'

export function buildLanternInterior(id: 'lantern', ctx: ModelContext): BuiltModel {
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

  let shelfIndex = 0
  for (const f of INTERIORS.lantern.furnishings) {
    const r = rectU(f)
    switch (f.kind) {
      case 'shelf': buildSupplyShelf(b, m, r, shelfIndex++ === 1); break
      case 'chalkboard': buildChartBoard(b, m, r); break
      case 'crate': buildCrate(b, m, r, f.h / 16 * 0.85); break
      case 'barrel': buildBarrel(b, m, r, Math.min(0.9, f.h / 16 * 0.95)); break
      case 'counter': buildCounter(b, m, r); break
    }
  }
  // Centre hanging lantern, site-log pedestal, bell, rug and lantern hooks.
  buildHangingLantern(b, m, 8.0, 5.4, 2.3)
  addRug(b, m, 8.0, 7.5, 4.4, 2.6)
  buildBell(b, m, 8.0, 1.85, 10.7)

  const st = INTERIORS.lantern.stations[0]
  const sx = st.x / 16
  const sz = st.y / 16
  const ped = new THREE.Group()
  ped.name = 'site-log-pedestal'
  ped.position.set(sx, 0, sz)
  ped.add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 12), m.darkMetal).translateY(0.07))
  ped.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.02, 10), m.brass).translateY(0.62))
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.46), m.ivory)
  book.position.set(0, 1.16, 0)
  book.rotation.x = -0.28
  ped.add(book)
  ped.add(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.04), socialGlows(b).warm).translateY(1.25))
  inner.add(ped)

  for (let i = 0; i < 5; i++) {
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.14), m.brass)
    hook.position.set(3.2 + i * 2.4, 2.45, 0.35)
    inner.add(hook)
  }

  anchor(b, 'door', 8, 0.08, 11.05)
  anchor(b, 'spawn', 8, 0.08, 146 / 16)
  anchor(b, 'label', 8, 3.5, 5.5)
  INTERIORS.lantern.stations.forEach((station, i) => {
    const action = station.action as { type: string; id?: string }
    stationAnchors(b, i, station.x / 16, station.y / 16, action.type, action.id)
  })

  const glows = b.emissives
  return normalizeRoom(id, inner, {
    update: (_dt, time) => {
      for (let i = 0; i < glows.length; i++) {
        glows[i].mat.emissiveIntensity = glows[i].base + Math.sin(time * 1.6 + glows[i].phase) * 0.18
      }
    },
    dispose: () => disposeSocialGeometries(inner),
  })
}
