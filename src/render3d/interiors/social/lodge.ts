/**
 * W05 — Lodge interior: frontier wayfarers' common room (INTERIORS.lodge).
 * Uses the shared social shell and furniture kit with hearth, chart table,
 * spyglass, bunk, rug and hanging lantern.
 */
import * as THREE from 'three'
import { INTERIORS } from '../../../data/interiors'
import type { BuiltModel, ModelContext } from '../../contracts'
import { normalizeRoom } from '../shared'
import {
  buildBarrel, buildBedroll, buildBell, buildBench, buildBunk,
  buildChartBoard, buildCrate, buildHangingLantern, buildHearth,
  buildMapTable, buildPottedPlant, buildSpyglass, buildSupplyShelf,
  socialGlows,
} from './furnitureKit'
import {
  addRug, anchor, buildRoomShell, disposeSocialGeometries,
  rectU, stationAnchors, type SocialBuild,
} from './roomKit'

export function buildLodgeInterior(id: 'lodge', ctx: ModelContext): BuiltModel {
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

  for (const f of INTERIORS.lodge.furnishings) {
    const r = rectU(f)
    switch (f.kind) {
      case 'table': buildMapTable(b, m, r); break
      case 'chalkboard': buildChartBoard(b, m, r); break
      case 'scope': buildSpyglass(b, m, r); break
      case 'shelf': buildSupplyShelf(b, m, r, false); break
      case 'crate': buildCrate(b, m, r); break
      case 'bench': buildBench(b, m, r, 'lamp'); break
      case 'bed': buildBunk(b, m, r, f.color); break
      case 'plant': buildPottedPlant(b, m, r); break
    }
  }
  // Hearth recessed into the west wall + common-room rug and hanging lantern.
  buildHearth(b, m, 0.32, 5.8)
  addRug(b, m, 8.0, 7.6, 6.2, 3.6)
  buildHangingLantern(b, m, 8.0, 6.6, 2.35)
  buildBedroll(b, m, 3.4, 9.2, 0.25)
  buildBell(b, m, 13.6, 1.75, 1.2)
  for (let i = 0; i < 3; i++) {
    inner.add(new THREE.Mesh(
      new THREE.BoxGeometry(1.6 - i * 0.2, 0.02, 0.035),
      i % 2 ? m.brass : socialGlows(b).warm,
    ).translateX(8.0).translateY(0.022 + i * 0.002).translateZ(5.45 + i * 0.14))
  }
  // Trophy barrel + coat hooks near the entrance.
  buildBarrel(b, m, { x: 13.6, z: 8.6, w: 0.95, d: 0.95, cx: 14.075, cz: 9.075 })
  for (let i = 0; i < 3; i++) {
    inner.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.08), m.brass)
      .translateX(1.6 + i * 0.7).translateY(1.65).translateZ(0.35))
  }

  anchor(b, 'door', 8, 0.08, 11.05)
  anchor(b, 'spawn', 8, 0.08, 146 / 16)
  anchor(b, 'label', 8, 3.5, 5.5)
  INTERIORS.lodge.stations.forEach((st, i) => {
    stationAnchors(b, i, st.x / 16, st.y / 16, 'camp')
  })

  const glows = b.emissives
  return normalizeRoom(id, inner, {
    update: (_dt, time) => {
      for (let i = 0; i < glows.length; i++) {
        glows[i].mat.emissiveIntensity = glows[i].base + Math.sin(time * 1.9 + glows[i].phase) * 0.16
      }
    },
    dispose: () => disposeSocialGeometries(inner),
  })
}
