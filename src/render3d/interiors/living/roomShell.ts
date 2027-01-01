/**
 * W01 Interiors: Living — shared room shell.
 *
 * Builds the detailed perimeter/walls/floor/windows/lamps/threshold of a
 * ROOM_SIZE interior in room-local tile units. Top is open so the 30° dimetric
 * camera sees into the room. Door opening is clear on the +Z wall at x = 0
 * (ROOM_EXIT.x = ROOM_SIZE.width / 2).
 */
import * as THREE from 'three'
import { ROOM_EXIT, ROOM_SIZE } from '../../../data/interiors'
import { TILE } from '../../../systems/state'
import type { ModelContext } from '../../contracts'
import {
  ROOM_D, ROOM_HALF_D, ROOM_HALF_W, ROOM_W, WALL_H,
  box, cyl, lightPool, roomMaterials, roomPoint, shadeHex, sphere,
  type RoomMaterials,
} from './roomKit'

const WALL_T = 0.3
const INNER_N = -ROOM_HALF_D + WALL_T // -5.2
const INNER_S = ROOM_HALF_D - WALL_T // +5.2
const INNER_W = -ROOM_HALF_W + WALL_T // -7.7
const INNER_E = ROOM_HALF_W - WALL_T // +7.7
const DOOR_CENTER_X = roomPoint(ROOM_EXIT.x, 0).x // 0
const DOOR_HALF_W = 1.25 // 2.5u clear opening (sim exit allows +-9px = +-0.5625u)
const DOOR_TOP_Y = 2.35

/** Window centres match interiorArt.ts (20, 103, 187 px) in room-local units. */
const WINDOW_PX = [20, 103, 187]
const WINDOW_W = 48 / TILE // 3.0
const WINDOW_H = 1.08
const WINDOW_Y = 2.28

export interface RoomShell {
  group: THREE.Group
  mats: RoomMaterials
  /** Tinted emissive window panes for optional per-frame glow control. */
  panes: THREE.Mesh[]
}

/** Thin frame around a rectangular opening, drawn on the north wall inner face. */
function windowAssembly(
  parent: THREE.Object3D,
  cx: number,
  mats: RoomMaterials,
  glassMat: THREE.Material,
): THREE.Mesh {
  const z = INNER_N + 0.02
  const frame = new THREE.Group()
  frame.position.set(cx, WINDOW_Y, z)

  // Recessed reveal + outer brass surround (fits within north wall bounds).
  frame.add(box(WINDOW_W + 0.24, WINDOW_H + 0.24, 0.06, mats.wallDark, 0, 0, 0))
  frame.add(box(WINDOW_W + 0.16, 0.08, 0.09, mats.trimLight, 0, WINDOW_H / 2 + 0.06, 0.02))
  frame.add(box(WINDOW_W + 0.16, 0.08, 0.09, mats.trim, 0, -WINDOW_H / 2 - 0.06, 0.02))
  frame.add(box(0.08, WINDOW_H + 0.12, 0.09, mats.trimLight, -WINDOW_W / 2 - 0.06, 0, 0.02))
  frame.add(box(0.08, WINDOW_H + 0.12, 0.09, mats.trim, WINDOW_W / 2 + 0.06, 0, 0.02))
  // Brass sill bevel.
  frame.add(box(WINDOW_W + 0.42, 0.07, 0.22, mats.brass, 0, -WINDOW_H / 2 - 0.13, 0.12))
  frame.add(box(WINDOW_W + 0.42, 0.03, 0.18, mats.trimLight, 0, -WINDOW_H / 2 - 0.17, 0.1))

  // Lit glazing (sky-warm upper band, darker lower band) + mullions.
  const pane = box(WINDOW_W, WINDOW_H, 0.05, glassMat, 0, 0, 0.03)
  pane.name = 'window-pane'
  frame.add(pane)
  frame.add(box(WINDOW_W, 0.22, 0.055, mats.glass, 0, WINDOW_H / 2 - 0.11, 0.035))
  frame.add(box(0.07, WINDOW_H, 0.08, mats.wallDark, 0, 0, 0.04))
  frame.add(box(WINDOW_W, 0.05, 0.08, mats.wallDark, 0, 0.06, 0.04))
  frame.add(box(0.03, WINDOW_H, 0.09, mats.brass, -0.03, 0, 0.045))
  parent.add(frame)
  return pane
}

/** Wall sconce with brass bracket + glowing globe. */
function sconce(parent: THREE.Object3D, x: number, mats: RoomMaterials): void {
  const g = new THREE.Group()
  g.position.set(x, 2.92, INNER_N + 0.04)
  g.add(box(0.32, 0.08, 0.09, mats.brass, 0, 0.18, 0.02))
  g.add(box(0.08, 0.22, 0.08, mats.brass, 0, 0.06, 0.02))
  g.add(cyl(0.14, 0.18, 0.1, mats.brass, 0, -0.08, 0.06, 12))
  g.add(sphere(0.14, mats.glow, 0, 0.05, 0.08, 12, 8))
  g.add(box(0.3, 0.04, 0.06, mats.wood, 0, -0.15, 0.04))
  parent.add(g)
  lightPool(parent, mats.lightPool, x, INNER_N + 1.65, 2.1, 2.4)
}

/** Floor planks, alternating tones with seam grooves. */
function floorSurface(parent: THREE.Object3D, mats: RoomMaterials): void {
  // Slab top at y = 0, exact ROOM_SIZE footprint.
  parent.add(box(ROOM_W, 0.3, ROOM_D, mats.floorDark, 0, -0.15, 0))
  const rows = 20
  const rowD = (ROOM_D - 0.44) / rows
  for (let r = 0; r < rows; r++) {
    const z = INNER_N + 0.12 + rowD * (r + 0.5)
    const tone = r % 3 === 0 ? mats.floorLight : r % 3 === 1 ? mats.floor : mats.floorDark
    // Two staggered boards per row (deterministic stagger, no randomness).
    const split = r % 2 === 0 ? -1.4 : 1.6
    const leftW = split - INNER_W - 0.1
    const rightW = INNER_E - 0.1 - split
    parent.add(box(leftW - 0.02, 0.03, rowD - 0.025, tone, INNER_W + 0.1 + leftW / 2, 0.015, z))
    parent.add(box(rightW - 0.02, 0.03, rowD - 0.025, tone, split + rightW / 2, 0.015, z))
    parent.add(box(ROOM_W - 0.36, 0.01, 0.016, mats.floorDark, 0, 0.032, z - rowD / 2))
  }
  // Perimeter trim strips along the walls (AO-like dark edge).
  parent.add(box(ROOM_W - 0.4, 0.02, 0.14, mats.floorDark, 0, 0.03, INNER_N + 0.07))
  parent.add(box(0.14, 0.02, ROOM_D - 0.4, mats.floorDark, INNER_W + 0.07, 0.03, 0))
  parent.add(box(0.14, 0.02, ROOM_D - 0.4, mats.floorDark, INNER_E - 0.07, 0.03, 0))
}

/** Wainscot + chair rail + crown moulding on one wall segment. */
function wallDetail(
  parent: THREE.Object3D,
  mats: RoomMaterials,
  orientation: 'north' | 'south' | 'west' | 'east',
  spanStart: number,
  spanEnd: number,
  faceCoord: number,
): void {
  const len = spanEnd - spanStart
  if (len <= 0.05) return
  const mid = (spanStart + spanEnd) / 2
  const horiz = orientation === 'north' || orientation === 'south'
  const sign = orientation === 'north' || orientation === 'west' ? 1 : -1
  const inward = faceCoord + sign * 0.035

  const bar = (w: number, h: number, d: number, mat: THREE.Material, u: number, y: number) => {
    const m = horiz ? box(w, h, d, mat, u, y, inward) : box(d, h, w, mat, inward, y, u)
    parent.add(m)
  }
  // Chair rail + lower wainscot band + crown lip.
  bar(len, 0.07, 0.06, mats.trimLight, mid, 1.18)
  bar(len, 0.05, 0.05, mats.trim, mid, 1.11)
  bar(len, 0.08, 0.07, mats.trimLight, mid, WALL_H - 0.24)
  bar(len, 0.06, 0.06, mats.wallDark, mid, 0.16)
  // Vertical panel grooves.
  const count = Math.max(1, Math.floor(len / 1.35))
  for (let i = 1; i < count; i++) {
    const u = spanStart + (len * i) / count
    bar(0.035, 0.92, 0.04, mats.wallDark, u, 0.66)
    bar(0.03, 1.9, 0.04, mats.wallLight, u + 0.035, 2.1)
  }
}

export function buildRoomShell(id: 'habitat' | 'galley', ctx: ModelContext): RoomShell {
  const { palette } = (id === 'habitat'
    ? { palette: { wall: 0x73505c, floor: 0x805749, trim: 0xb58268, accent: 0xe78b78 } }
    : { palette: { wall: 0x455b67, floor: 0x80544a, trim: 0xbe8758, accent: 0xffc475 } })
  // Canonical palette comes from INTERIORS; keep the fallback above only for typing.
  const data = INTERIORS_PALETTE[id]
  const mats = roomMaterials(ctx, data ?? palette)
  const group = new THREE.Group()
  group.name = `shell:${id}`
  const panes: THREE.Mesh[] = []

  floorSurface(group, mats)

  // North (-Z) wall: solid base with window punches built as segments.
  const northZ = -ROOM_HALF_D + WALL_T / 2
  const winSpans = WINDOW_PX.map(px => {
    const cx = roomPoint(px, 0).x
    return { cx, lo: cx - WINDOW_W / 2, hi: cx + WINDOW_W / 2 }
  }).sort((a, b) => a.lo - b.lo)

  // Solid lower band (below windows) + upper band (above windows) along full width.
  const lowH = WINDOW_Y - WINDOW_H / 2
  group.add(box(ROOM_W, lowH, WALL_T, mats.wall, 0, lowH / 2, northZ))
  const upperBottom = WINDOW_Y + WINDOW_H / 2
  const upperH = WALL_H - upperBottom
  group.add(box(ROOM_W, upperH, WALL_T, mats.wall, 0, upperBottom + upperH / 2, northZ))
  // Piers between/outside windows.
  let cursor = -ROOM_HALF_W
  for (const w of winSpans) {
    if (w.lo > cursor + 0.01) {
      const pw = w.lo - cursor
      group.add(box(pw, WINDOW_H, WALL_T, mats.wall, cursor + pw / 2, WINDOW_Y, northZ))
      wallDetail(group, mats, 'north', cursor + 0.1, w.lo - 0.05, INNER_N)
    }
    cursor = w.hi
  }
  if (cursor < ROOM_HALF_W - 0.01) {
    const pw = ROOM_HALF_W - cursor
    group.add(box(pw, WINDOW_H, WALL_T, mats.wall, cursor + pw / 2, WINDOW_Y, northZ))
    wallDetail(group, mats, 'north', cursor + 0.05, ROOM_HALF_W - 0.1, INNER_N)
  }
  // Wainscot on the solid lower band + crown along the top.
  wallDetail(group, mats, 'north', -ROOM_HALF_W + 0.1, ROOM_HALF_W - 0.1, INNER_N)
  const glassTint = id === 'habitat' ? shadeHex(data.accent, -0.35) : shadeHex(data.accent, -0.42)
  const paneMat = ctx.materials.standard({
    color: glassTint,
    emissive: new THREE.Color(glassTint),
    emissiveIntensity: 0.9,
    roughness: 0.24,
    metalness: 0.06,
  })
  for (const w of winSpans) {
    panes.push(windowAssembly(group, w.cx, mats, paneMat))
    // Slanted daylight pool on the floor just inside each window.
    lightPool(group, mats.lightPool, w.cx + 0.35, INNER_N + 1.7, WINDOW_W - 0.25, 2.6)
  }

  // Side walls (-X, +X).
  for (const side of [-1, 1] as const) {
    const x = side * (ROOM_HALF_W - WALL_T / 2)
    const face = side < 0 ? INNER_W : INNER_E
    group.add(box(WALL_T, WALL_H, ROOM_D, mats.wall, x, WALL_H / 2, 0))
    wallDetail(group, mats, side < 0 ? 'west' : 'east', -ROOM_HALF_D + 0.12, ROOM_HALF_D - 0.12, face)
    // Corner pilasters (inset within floor bounds).
    for (const z of [-ROOM_HALF_D + 0.24, ROOM_HALF_D - 0.24]) {
      group.add(box(0.24, WALL_H, 0.24, mats.trim, face - side * 0.12, WALL_H / 2, z))
    }
  }

  // South (+Z) wall split around the clear door opening.
  const southZ = ROOM_HALF_D - WALL_T / 2
  const leftW = (DOOR_CENTER_X - DOOR_HALF_W) - (-ROOM_HALF_W)
  const rightW = ROOM_HALF_W - (DOOR_CENTER_X + DOOR_HALF_W)
  group.add(box(leftW, WALL_H, WALL_T, mats.wall, -ROOM_HALF_W + leftW / 2, WALL_H / 2, southZ))
  group.add(box(rightW, WALL_H, WALL_T, mats.wall, DOOR_CENTER_X + DOOR_HALF_W + rightW / 2, WALL_H / 2, southZ))
  group.add(box(DOOR_HALF_W * 2, WALL_H - DOOR_TOP_Y, WALL_T, mats.wall, DOOR_CENTER_X, DOOR_TOP_Y + (WALL_H - DOOR_TOP_Y) / 2, southZ))
  // Jambs + lintel + threshold (all inside the room footprint).
  for (const s of [-1, 1] as const) {
    const jx = DOOR_CENTER_X + s * DOOR_HALF_W
    group.add(box(0.16, DOOR_TOP_Y, 0.42, mats.trimLight, jx - s * 0.08, DOOR_TOP_Y / 2, INNER_S - 0.04))
    group.add(box(0.12, DOOR_TOP_Y - 0.1, 0.08, mats.brass, jx - s * 0.18, DOOR_TOP_Y / 2, INNER_S - 0.26))
  }
  group.add(box(DOOR_HALF_W * 2 + 0.3, 0.14, 0.42, mats.trimLight, DOOR_CENTER_X, DOOR_TOP_Y + 0.02, INNER_S - 0.04))
  group.add(box(DOOR_HALF_W * 2 + 0.2, 0.05, 0.12, mats.glow, DOOR_CENTER_X, DOOR_TOP_Y + 0.16, INNER_S - 0.24))
  group.add(box(DOOR_HALF_W * 2 + 0.16, 0.03, 0.3, mats.brass, DOOR_CENTER_X, 0.035, INNER_S - 0.04))
  wallDetail(group, mats, 'south', -ROOM_HALF_W + 0.1, DOOR_CENTER_X - DOOR_HALF_W - 0.1, INNER_S)
  wallDetail(group, mats, 'south', DOOR_CENTER_X + DOOR_HALF_W + 0.1, ROOM_HALF_W - 0.1, INNER_S)

  // Exit mat + accent threshold strip (matches interiorArt rug near ROOM_EXIT).
  group.add(box(2.1, 0.025, 0.8, mats.wallDark, DOOR_CENTER_X, 0.038, INNER_S - 0.65))
  group.add(box(1.85, 0.028, 0.62, mats.accent, DOOR_CENTER_X, 0.045, INNER_S - 0.65))
  group.add(box(1.4, 0.03, 0.09, mats.ivory, DOOR_CENTER_X, 0.052, INNER_S - 0.65))
  lightPool(group, mats.lightPool, DOOR_CENTER_X, INNER_S - 0.9, 2.4, 1.5)

  // Wall sconces (interiorArt x = 82, 172 px).
  for (const px of [82, 172]) sconce(group, roomPoint(px, 0).x, mats)

  // Exposed ceiling beams across X (no ceiling panel; open top for iso camera).
  for (const z of [-3.4, -0.2, 3.0]) {
    group.add(box(ROOM_W - 0.5, 0.18, 0.2, mats.woodDark, 0, WALL_H - 0.06, z))
    for (const x of [-6.6, 0, 6.6]) {
      group.add(box(0.16, 0.14, 0.24, mats.brass, x, WALL_H - 0.16, z))
    }
  }

  return { group, mats, panes }
}

// Imported at bottom to keep the file-level constant above readable.
import { INTERIORS } from '../../../data/interiors'
const INTERIORS_PALETTE = {
  habitat: INTERIORS.habitat.palette,
  galley: INTERIORS.galley.palette,
}
