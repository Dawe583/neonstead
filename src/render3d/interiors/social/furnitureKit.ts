/**
 * W05 procedural furniture builders for the social interiors.
 *
 * Each piece occupies the exact footprint (in tile units) of its
 * `INTERIORS[id].furnishings` rectangle, with real PBR geometry and shadow
 * casting. All variation uses hash01(...) so builds are deterministic.
 */
import * as THREE from 'three'
import { hash01 } from '../../coords'
import type { RectU, SocialBuild, SocialMats } from './roomKit'
import { box, cone, cyl, glowMat, mat, shade, sphere, torus } from './roomKit'

export interface SocialGlows {
  warm: THREE.MeshStandardMaterial
  fire: THREE.MeshStandardMaterial
  cyan: THREE.MeshStandardMaterial
  amber: THREE.MeshStandardMaterial
  ember: THREE.MeshStandardMaterial
}

const glowCache = new WeakMap<SocialBuild, SocialGlows>()

export function socialGlows(b: SocialBuild): SocialGlows {
  let g = glowCache.get(b)
  if (!g) {
    g = {
      warm: glowMat(b, b.palette.accent, 1.7),
      fire: glowMat(b, 0xff8f4a, 2.2),
      cyan: glowMat(b, 0x99e6df, 1.5),
      amber: glowMat(b, 0xffc867, 1.8),
      ember: glowMat(b, 0xff5a3c, 2.4),
    }
    glowCache.set(b, g)
  }
  return g
}

function piece(b: SocialBuild, name: string): THREE.Group {
  const g = new THREE.Group()
  g.name = name
  b.root.add(g)
  return g
}

/** Legs + apron helper for tables and benches. */
function tableBase(
  g: THREE.Group, r: RectU, m: SocialMats, topY: number, legInset = 0.16,
): void {
  const inset = Math.min(legInset, r.w * 0.15, r.d * 0.15)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.11, topY - 0.05, 0.11, m.woodDark,
      r.cx + sx * (r.w / 2 - inset), (topY - 0.05) / 2, r.cz + sz * (r.d / 2 - inset)))
    g.add(box(0.14, 0.04, 0.14, m.brass,
      r.cx + sx * (r.w / 2 - inset), 0.02, r.cz + sz * (r.d / 2 - inset)))
  }
  g.add(box(r.w - inset * 2, 0.12, 0.06, m.woodDark, r.cx, topY - 0.12, r.cz - r.d / 2 + inset))
  g.add(box(r.w - inset * 2, 0.12, 0.06, m.woodDark, r.cx, topY - 0.12, r.cz + r.d / 2 - inset))
}

/** Strapped wooden crate with corner irons and a shipping tag. */
export function buildCrate(b: SocialBuild, m: SocialMats, r: RectU, h = 0.62): void {
  const g = piece(b, 'crate')
  g.add(box(r.w, h, r.d, m.wood, r.cx, h / 2, r.cz))
  g.add(box(r.w + 0.04, 0.06, r.d + 0.04, m.woodDark, r.cx, h - 0.03, r.cz))
  for (let i = 1; i < 4; i++) {
    g.add(box(r.w + 0.01, 0.025, 0.02, m.woodDark, r.cx, (i * h) / 4, r.cz + r.d / 2 + 0.01))
  }
  for (const sx of [-1, 1]) {
    g.add(box(0.09, h, 0.06, m.darkMetal, r.cx + sx * (r.w / 2 - 0.05), h / 2, r.cz + r.d / 2 + 0.02))
    g.add(box(0.05, h + 0.02, r.d + 0.03, m.woodDark, r.cx + sx * (r.w / 2 - 0.12), h / 2, r.cz))
  }
  g.add(box(0.22, 0.14, 0.015, m.ivory, r.cx + r.w * 0.18, h * 0.62, r.cz + r.d / 2 + 0.025))
}

/** Staved barrel with iron hoops and a bung stopper. */
export function buildBarrel(b: SocialBuild, m: SocialMats, r: RectU, h = 0.78): void {
  const g = piece(b, 'barrel')
  const rad = Math.min(r.w, r.d) / 2
  const seg = b.ctx.quality === 'low' ? 8 : 14
  g.add(cyl(rad * 0.92, rad * 0.92, h, seg, m.wood, r.cx, h / 2, r.cz))
  g.add(cyl(rad, rad * 0.98, h * 0.14, seg, m.woodDark, r.cx, h * 0.93, r.cz))
  g.add(cyl(rad * 0.98, rad, h * 0.14, seg, m.woodDark, r.cx, h * 0.07, r.cz))
  for (const fy of [0.24, 0.5, 0.76]) {
    g.add(cyl(rad * 0.96, rad * 0.96, 0.055, seg, m.darkMetal, r.cx, h * fy, r.cz))
  }
  g.add(cyl(0.055, 0.055, 0.05, 8, m.brass, r.cx + rad * 0.45, h * 0.93, r.cz))
}

/** Glazed terracotta pot with layered foliage. */
export function buildPottedPlant(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'plant')
  const rad = Math.min(r.w, r.d) * 0.4
  const seg = b.ctx.quality === 'low' ? 8 : 12
  g.add(cyl(rad * 0.78, rad * 0.62, 0.36, seg, m.brass, r.cx, 0.18, r.cz))
  g.add(cyl(rad * 0.88, rad * 0.88, 0.07, seg, m.woodDark, r.cx, 0.36, r.cz))
  g.add(cyl(rad * 0.72, rad * 0.72, 0.03, seg, m.woodDark, r.cx, 0.38, r.cz))
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    const rr = 0.12 + hash01(i, 71) * rad * 0.65
    const leaf = cone(rad * 0.3, 0.42 + hash01(i, 13) * 0.24, 6,
      i % 2 ? m.glass : mat(b, b.ctx.palette.foliage, { roughness: 0.7 }),
      r.cx + Math.cos(a) * rr, 0.56 + hash01(i, 29) * 0.16, r.cz + Math.sin(a) * rr)
    leaf.rotation.z = Math.cos(a) * -0.5
    leaf.rotation.x = Math.sin(a) * 0.5
    g.add(leaf)
  }
}

/** Wooden bench / work surface with tools, drawer pulls and a small lamp. */
export function buildBench(b: SocialBuild, m: SocialMats, r: RectU, variant: 'work' | 'lamp' = 'work'): void {
  const g = piece(b, 'bench')
  const topY = 0.82
  g.add(box(r.w, 0.1, r.d, m.wood, r.cx, topY, r.cz))
  g.add(box(r.w - 0.06, 0.04, r.d - 0.06, m.woodDark, r.cx, topY + 0.06, r.cz))
  tableBase(g, r, m, topY)
  // Tool chest / drawers under the right end.
  const dw = Math.min(0.95, r.w * 0.35)
  g.add(box(dw, 0.52, r.d - 0.2, m.woodDark, r.cx + r.w / 2 - dw / 2 - 0.12, 0.42, r.cz))
  for (let i = 0; i < 2; i++) {
    g.add(box(dw - 0.12, 0.16, 0.03, m.wood, r.cx + r.w / 2 - dw / 2 - 0.12, 0.3 + i * 0.22, r.cz + r.d / 2 - 0.08))
    g.add(box(0.12, 0.03, 0.04, m.brass, r.cx + r.w / 2 - dw / 2 - 0.12, 0.3 + i * 0.22, r.cz + r.d / 2 - 0.055))
  }
  // Small parts tray, brass calipers and coiled wire.
  g.add(box(0.5, 0.06, 0.34, m.darkMetal, r.cx - r.w * 0.22, topY + 0.1, r.cz))
  g.add(cyl(0.09, 0.09, 0.12, 8, m.brass, r.cx - r.w * 0.22 - 0.1, topY + 0.15, r.cz))
  g.add(torus(0.09, 0.022, 10, m.brass, r.cx - r.w * 0.05, topY + 0.11, r.cz + 0.1))
  if (variant === 'lamp') {
    g.add(cyl(0.06, 0.1, 0.1, 8, m.brass, r.cx + r.w * 0.25, topY + 0.13, r.cz - 0.2))
    g.add(cyl(0.04, 0.04, 0.42, 8, m.brass, r.cx + r.w * 0.25, topY + 0.34, r.cz - 0.2))
    g.add(cone(0.17, 0.14, 10, m.brass, r.cx + r.w * 0.25, topY + 0.58, r.cz - 0.2))
    g.add(sphere(0.075, 8, socialGlows(b).warm, r.cx + r.w * 0.25, topY + 0.48, r.cz - 0.2))
  }
}

/** Counter / storage dresser with drawers and a lit instrument tray. */
export function buildCounter(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'counter')
  g.add(box(r.w, 0.86, r.d, m.wood, r.cx, 0.43, r.cz))
  g.add(box(r.w + 0.08, 0.08, r.d + 0.08, m.woodDark, r.cx, 0.9, r.cz))
  const cols = Math.max(2, Math.round(r.w / 0.9))
  for (let i = 0; i < cols; i++) {
    const dx = r.x + (i + 0.5) * (r.w / cols)
    g.add(box(r.w / cols - 0.1, 0.26, 0.03, m.woodDark, dx, 0.62, r.cz + r.d / 2 + 0.015))
    g.add(box(0.12, 0.03, 0.04, m.brass, dx, 0.62, r.cz + r.d / 2 + 0.04))
    g.add(box(r.w / cols - 0.1, 0.26, 0.03, m.woodDark, dx, 0.3, r.cz + r.d / 2 + 0.015))
    g.add(box(0.12, 0.03, 0.04, m.brass, dx, 0.3, r.cz + r.d / 2 + 0.04))
  }
  g.add(box(0.55, 0.07, 0.4, m.darkMetal, r.cx + r.w * 0.22, 0.97, r.cz - 0.05))
  g.add(cyl(0.07, 0.07, 0.14, 8, socialGlows(b).cyan, r.cx + r.w * 0.22, 1.05, r.cz - 0.05))
}

/** Two-tier wall shelf stocked with jars, books and rolled maps. */
export function buildSupplyShelf(b: SocialBuild, m: SocialMats, r: RectU, gear = false): void {
  const g = piece(b, gear ? 'gear-rack' : 'supply-shelf')
  const h = 1.55
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.1, h, 0.1, m.woodDark, r.cx + sx * (r.w / 2 - 0.06), h / 2, r.cz + sz * (r.d / 2 - 0.06)))
  }
  for (const sy of [0.3, 0.92, 1.5]) {
    g.add(box(r.w, 0.07, r.d, m.wood, r.cx, sy, r.cz))
    g.add(box(r.w + 0.02, 0.03, 0.05, m.brass, r.cx, sy - 0.02, r.cz + r.d / 2))
  }
  g.add(box(r.w, h, 0.04, m.woodDark, r.cx, h / 2, r.cz - r.d / 2))
  const count = Math.max(3, Math.floor(r.w / 0.55))
  for (let i = 0; i < count; i++) {
    const px = r.x + 0.32 + i * ((r.w - 0.64) / Math.max(1, count - 1))
    const h1 = hash01(i, 3, r.w)
    if (gear) {
      if (i % 3 === 0) {
        g.add(box(0.3, 0.34, 0.24, m.rug, px, 1.14, r.cz + 0.02))
        g.add(box(0.32, 0.06, 0.26, m.brass, px, 1.32, r.cz + 0.02))
      } else if (i % 3 === 1) {
        g.add(cyl(0.1, 0.11, 0.28, 10, m.brass, px, 1.1, r.cz))
      } else {
        g.add(torus(0.12, 0.035, 10, m.ivory, px, 1.06, r.cz + 0.02))
      }
      g.add(box(0.26, 0.2 + h1 * 0.1, 0.22, i % 2 ? m.wood : m.stone, px, 0.46, r.cz))
    } else {
      g.add(cyl(0.09, 0.1, 0.24 + h1 * 0.1, 8, i % 2 ? m.glass : m.ivory, px, 1.11, r.cz))
      g.add(box(0.2, 0.26 + h1 * 0.1, 0.18, i % 3 ? m.wood : m.accent, px, 0.49, r.cz))
    }
  }
}

/** Map table: inlaid chart, route pins, brass compass, candle and scrolls. */
export function buildMapTable(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'map-table')
  const topY = 0.82
  g.add(box(r.w, 0.1, r.d, m.wood, r.cx, topY, r.cz))
  g.add(box(r.w + 0.06, 0.04, r.d + 0.06, m.woodDark, r.cx, topY - 0.06, r.cz))
  tableBase(g, r, m, topY, 0.18)
  // Parchment chart with drawn coast/route strips and brass pin markers.
  g.add(box(r.w * 0.72, 0.012, r.d * 0.7, m.ivory, r.cx - 0.12, topY + 0.06, r.cz + 0.04))
  for (let i = 0; i < 5; i++) {
    const px = r.cx - r.w * 0.28 + i * (r.w * 0.12)
    const pz = r.cz - r.d * 0.18 + hash01(i, 11) * r.d * 0.36
    g.add(box(r.w * 0.1, 0.014, 0.025, m.woodDark, px + 0.08, topY + 0.07, pz))
    g.add(cyl(0.025, 0.03, 0.06, 6, i % 2 ? m.brass : m.accent, px, topY + 0.09, pz))
    g.add(sphere(0.035, 6, m.brass, px, topY + 0.13, pz))
  }
  // Brass compass with needle.
  const compX = r.cx + r.w * 0.34
  const compZ = r.cz - r.d * 0.22
  g.add(cyl(0.17, 0.17, 0.05, 14, m.brass, compX, topY + 0.08, compZ))
  g.add(cyl(0.13, 0.13, 0.055, 14, m.darkMetal, compX, topY + 0.085, compZ))
  g.add(box(0.2, 0.012, 0.025, m.accent, compX, topY + 0.12, compZ))
  // Rolled maps tied with leather straps.
  for (let i = 0; i < 2; i++) {
    const roll = cyl(0.06, 0.06, 0.72, 8, m.ivory, r.cx + r.w * 0.3, topY + 0.12, r.cz + r.d * 0.22 + i * 0.13)
    roll.rotation.z = Math.PI / 2
    g.add(roll)
  }
  // Table candle in a brass holder.
  const glows = socialGlows(b)
  const cx = r.cx - r.w * 0.36
  const cz = r.cz - r.d * 0.28
  g.add(cyl(0.11, 0.13, 0.04, 10, m.brass, cx, topY + 0.08, cz))
  g.add(cyl(0.045, 0.05, 0.24, 8, m.ivory, cx, topY + 0.2, cz))
  g.add(cone(0.05, 0.14, 8, glows.amber, cx, topY + 0.39, cz))
}

/** Stone hearth recessed into the west wall, with grate, embers and flue. */
export function buildHearth(b: SocialBuild, m: SocialMats, x: number, z: number): void {
  const g = piece(b, 'hearth')
  const w = 0.9
  const d = 1.75
  const h = 1.85
  // Stone surround and firebox cavity.
  g.add(box(w, h, d, m.stone, x, h / 2, z))
  g.add(box(0.12, 1.05, d - 0.42, m.darkMetal, x + w / 2 + 0.02, 0.62, z))
  g.add(box(0.14, 0.14, d + 0.26, m.trim, x + w / 2 + 0.06, 1.26, z))
  g.add(box(w + 0.12, 0.16, d + 0.3, m.woodDark, x + 0.06, h + 0.02, z))
  // Flue climbing up the wall.
  g.add(box(0.46, 1.1, 0.68, m.stone, x - 0.06, h + 0.62, z))
  g.add(box(0.56, 0.08, 0.78, m.darkMetal, x - 0.06, h + 1.18, z))
  // Grate bars, logs, ember bed and flames.
  for (let i = 0; i < 4; i++) {
    g.add(box(0.06, 0.04, d - 0.52, m.darkMetal, x + w / 2 + 0.04, 0.16, z))
    void i
  }
  for (let i = 0; i < 3; i++) {
    const log = cyl(0.075, 0.075, 0.82, 8, m.woodDark, x + w / 2 + 0.03, 0.22 + i * 0.06, z - 0.2 + i * 0.2)
    log.rotation.x = Math.PI / 2
    log.rotation.z = (i - 1) * 0.2
    g.add(log)
  }
  const glows = socialGlows(b)
  g.add(box(0.16, 0.08, d - 0.56, glows.ember, x + w / 2 + 0.02, 0.13, z))
  for (let i = 0; i < 5; i++) {
    const fz = z - 0.45 + i * 0.22
    const fh = 0.3 + hash01(i, 91) * 0.28
    g.add(cone(0.1, fh, 7, i % 2 ? glows.fire : glows.amber, x + w / 2 + 0.04, 0.22 + fh / 2, fz))
  }
  // Mantel props: brass candlestick and kettle.
  g.add(cyl(0.07, 0.09, 0.08, 8, m.brass, x + 0.08, h + 0.15, z - 0.55))
  g.add(cyl(0.03, 0.03, 0.2, 6, m.ivory, x + 0.08, h + 0.28, z - 0.55))
  g.add(sphere(0.13, 8, m.darkMetal, x + 0.06, h + 0.2, z + 0.45))
  if (b.ctx.quality !== 'low') {
    const light = new THREE.PointLight(0xff9f5c, 9, 9, 2)
    light.position.set(x + 1.05, 0.9, z)
    b.root.add(light)
  }
}

/** Bunk / bed with frame, mattress, pillow, folded blanket and reading lamp. */
export function buildBunk(b: SocialBuild, m: SocialMats, r: RectU, blanketColor?: number): void {
  const g = piece(b, 'bunk')
  const blanket = mat(b, blanketColor ?? b.palette.accent, { roughness: 0.92 })
  const railY = 0.38
  g.add(box(r.w, 0.12, r.d, m.woodDark, r.cx, railY / 2, r.cz))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.11, sz < 0 ? 1.02 : 0.62, 0.11, m.wood,
      r.cx + sx * (r.w / 2 - 0.06), (sz < 0 ? 1.02 : 0.62) / 2, r.cz + sz * (r.d / 2 - 0.06)))
  }
  g.add(box(r.w, 0.1, r.d, m.wood, r.cx, railY + 0.05, r.cz))
  g.add(box(r.w - 0.2, 0.18, r.d - 0.2, m.ivory, r.cx, railY + 0.19, r.cz))
  g.add(box(r.w - 0.36, 0.14, r.d * 0.28, m.ivory, r.cx, railY + 0.33, r.cz - r.d * 0.3))
  // Quilted blanket draped over the foot of the bunk.
  g.add(box(r.w - 0.18, 0.16, r.d * 0.56, blanket, r.cx, railY + 0.34, r.cz + r.d * 0.18))
  for (let i = 0; i < 3; i++) {
    g.add(box(r.w - 0.3, 0.02, 0.05, m.ivory, r.cx, railY + 0.43, r.cz + r.d * (0.02 + i * 0.13)))
  }
  g.add(box(0.05, 0.22, r.d - 0.2, m.brass, r.cx - r.w / 2 + 0.04, railY + 0.27, r.cz))
  g.add(sphere(0.05, 8, socialGlows(b).warm, r.cx - r.w / 2 + 0.1, 1.06, r.cz - r.d / 2 + 0.12))
}

/** Standing chart / chalkboard with route sketches, pins and chalk tray. */
export function buildChartBoard(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'chart-board')
  const h = 1.9
  g.add(box(r.w, h, 0.14, m.woodDark, r.cx, h / 2, r.cz - r.d / 2 + 0.12))
  g.add(box(r.w - 0.22, h - 0.34, 0.05, mat(b, 0x324b47, { roughness: 0.95 }), r.cx, h / 2 + 0.04, r.cz - r.d / 2 + 0.21))
  g.add(box(r.w + 0.12, 0.1, 0.26, m.wood, r.cx, h - 0.03, r.cz - r.d / 2 + 0.14))
  g.add(box(r.w + 0.14, 0.09, 0.32, m.wood, r.cx, 0.36, r.cz - r.d / 2 + 0.18))
  // Route lines, contour ticks and pinned notes.
  for (let i = 0; i < 5; i++) {
    const lx = r.cx - r.w * 0.34 + i * (r.w * 0.16)
    const ly = 0.85 + hash01(i, 44) * 0.75
    g.add(box(r.w * 0.14, 0.022, 0.02, m.ivory, lx, ly, r.cz - r.d / 2 + 0.25))
    g.add(sphere(0.035, 6, i % 2 ? m.accent : m.brass, lx + r.w * 0.07, ly + 0.06, r.cz - r.d / 2 + 0.26))
  }
  const ring = torus(0.22, 0.02, 12, m.ivory, r.cx + r.w * 0.32, 1.42, r.cz - r.d / 2 + 0.25)
  g.add(ring)
  for (let i = 0; i < 3; i++) {
    g.add(box(0.06, 0.03, 0.03, m.ivory, r.cx - r.w * 0.25 + i * 0.18, 0.42, r.cz - r.d / 2 + 0.34))
  }
  // Easel legs and brace.
  for (const sx of [-1, 1]) {
    const leg = box(0.1, 2.0, 0.1, m.wood, r.cx + sx * (r.w / 2 - 0.18), 1.0, r.cz + r.d / 2 - 0.1)
    leg.rotation.x = -0.14
    g.add(leg)
  }
}

/** Brass spyglass on a tripod with stepped barrel and glowing objective. */
export function buildSpyglass(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'spyglass')
  const seg = b.ctx.quality === 'low' ? 8 : 12
  const y = 1.02
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4
    const leg = cyl(0.035, 0.045, 1.15, 6, m.brass,
      r.cx + Math.cos(a) * 0.26, 0.54, r.cz + Math.sin(a) * 0.26)
    leg.rotation.z = Math.cos(a) * 0.22
    leg.rotation.x = -Math.sin(a) * 0.22
    g.add(leg)
  }
  g.add(cyl(0.12, 0.16, 0.14, seg, m.darkMetal, r.cx, y, r.cz))
  const tube = new THREE.Group()
  tube.position.set(r.cx, y + 0.18, r.cz)
  tube.rotation.z = -0.28
  tube.add(cyl(0.13, 0.16, 0.72, seg, m.brass, 0, 0, 0))
  tube.add(cyl(0.18, 0.18, 0.16, seg, m.brass, 0.34, 0, 0))
  tube.add(cyl(0.1, 0.1, 0.22, seg, m.darkMetal, -0.42, 0, 0))
  tube.add(cyl(0.155, 0.155, 0.03, seg, socialGlows(b).cyan, 0.43, 0, 0))
  tube.rotation.y = 0.25
  g.add(tube)
  g.add(cyl(0.05, 0.05, 0.14, 8, m.brass, r.cx, y + 0.07, r.cz))
  g.add(box(0.12, 0.26, 0.04, m.darkMetal, r.cx, y + 0.08, r.cz + 0.12))
}

/** Cast-iron stove with flue, firebox glow and kettle. */
export function buildStove(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'stove')
  const h = 1.05
  g.add(box(r.w, h, r.d, m.darkMetal, r.cx, h / 2, r.cz))
  g.add(box(r.w + 0.08, 0.08, r.d + 0.08, m.brass, r.cx, h + 0.02, r.cz))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.1, 0.16, 0.1, m.darkMetal, r.cx + sx * (r.w / 2 - 0.12), 0.08, r.cz + sz * (r.d / 2 - 0.12)))
  }
  g.add(box(r.w - 0.28, 0.48, 0.05, mat(b, 0x241e28, { roughness: 0.9 }), r.cx, 0.48, r.cz + r.d / 2 + 0.02))
  g.add(box(r.w - 0.42, 0.26, 0.04, socialGlows(b).fire, r.cx, 0.4, r.cz + r.d / 2 + 0.05))
  for (let i = 0; i < 3; i++) {
    g.add(box(0.04, 0.34, 0.04, m.darkMetal, r.cx - 0.3 + i * 0.3, 0.4, r.cz + r.d / 2 + 0.07))
  }
  const flue = cyl(0.12, 0.12, 2.0, 10, m.darkMetal, r.cx, h + 1.02, r.cz - r.d * 0.2)
  g.add(flue)
  g.add(cyl(0.16, 0.16, 0.06, 10, m.brass, r.cx, h + 1.98, r.cz - r.d * 0.2))
  g.add(sphere(0.14, 8, m.brass, r.cx + r.w * 0.24, h + 0.18, r.cz))
}

/** Louvered storm shutter bay with amber status lamp. */
export function buildShutterBay(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'shutter')
  const h = 1.72
  g.add(box(r.w, h, 0.2, m.woodDark, r.cx, h / 2, r.cz - r.d / 2 + 0.14))
  g.add(box(r.w - 0.3, h - 0.32, 0.06, m.darkMetal, r.cx, h / 2, r.cz - r.d / 2 + 0.25))
  for (let i = 0; i < 7; i++) {
    const slat = box(r.w - 0.42, 0.055, 0.16, m.wood, r.cx, 0.36 + i * 0.2, r.cz - r.d / 2 + 0.29)
    slat.rotation.x = 0.34
    g.add(slat)
  }
  for (const sx of [-1, 1]) {
    g.add(box(0.18, h - 0.1, 0.26, m.wood, r.cx + sx * (r.w / 2 - 0.1), h / 2, r.cz - r.d / 2 + 0.22))
    for (const sy of [0.28, h - 0.28]) {
      g.add(box(0.08, 0.1, 0.06, m.brass, r.cx + sx * (r.w / 2 - 0.1), sy, r.cz - r.d / 2 + 0.36))
    }
  }
  g.add(box(0.26, 0.2, 0.12, m.darkMetal, r.cx + r.w / 2 - 0.24, 0.38, r.cz - r.d / 2 + 0.36))
  g.add(sphere(0.06, 8, socialGlows(b).amber, r.cx + r.w / 2 - 0.24, 0.38, r.cz - r.d / 2 + 0.43))
}

/** Observation desk: angled monitor bank, spyglass, watch log and switches. */
export function buildObservationDesk(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'observation-desk')
  const topY = 0.84
  g.add(box(r.w, 0.1, r.d, m.wood, r.cx, topY, r.cz))
  tableBase(g, r, m, topY)
  // Angled monitor housing along the rear edge.
  const monitor = new THREE.Group()
  monitor.position.set(r.cx, topY + 0.42, r.cz - r.d * 0.26)
  monitor.rotation.x = -0.22
  monitor.add(box(r.w - 0.32, 0.68, 0.16, m.darkMetal, 0, 0, 0))
  monitor.add(box(r.w - 0.48, 0.5, 0.04, socialGlows(b).cyan, 0, 0.04, 0.1))
  for (let i = 0; i < 5; i++) {
    const bh = 0.1 + hash01(i, 7) * 0.28
    monitor.add(box(0.07, bh, 0.02, m.ivory, -r.w * 0.32 + i * (r.w * 0.16), -0.16 + bh / 2, 0.13))
  }
  g.add(monitor)
  // Control strip with brass toggles and indicator lamps.
  g.add(box(r.w - 0.3, 0.1, 0.24, m.darkMetal, r.cx, topY + 0.09, r.cz + r.d * 0.18))
  for (let i = 0; i < 5; i++) {
    const sx = r.cx - (r.w - 0.7) / 2 + i * ((r.w - 0.7) / 4)
    g.add(cyl(0.025, 0.025, 0.08, 6, m.brass, sx, topY + 0.16, r.cz + r.d * 0.18))
    g.add(sphere(0.028, 6, i % 2 ? socialGlows(b).amber : socialGlows(b).cyan, sx, topY + 0.2, r.cz + r.d * 0.05))
  }
  // Compact desk spyglass on a swivel.
  g.add(cyl(0.08, 0.11, 0.1, 8, m.brass, r.cx + r.w * 0.32, topY + 0.1, r.cz + r.d * 0.02))
  const scope = cyl(0.055, 0.085, 0.58, 10, m.brass, r.cx + r.w * 0.32, topY + 0.24, r.cz + r.d * 0.02)
  scope.rotation.z = Math.PI / 2 - 0.24
  g.add(scope)
}

/** Open watch log book on a stand with brass reading lamp. */
export function buildWatchLog(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'watch-log')
  const topY = 0.78
  g.add(box(r.w, 0.08, r.d, m.wood, r.cx, topY, r.cz))
  tableBase(g, r, m, topY)
  g.add(box(r.w * 0.5, 0.04, r.d * 0.58, m.ivory, r.cx - 0.06, topY + 0.07, r.cz + 0.04))
  g.add(box(0.03, 0.05, r.d * 0.58, m.woodDark, r.cx - 0.06, topY + 0.08, r.cz + 0.04))
  for (let i = 0; i < 4; i++) {
    g.add(box(r.w * 0.18, 0.008, 0.02, m.darkMetal, r.cx - 0.16, topY + 0.095, r.cz - 0.08 + i * 0.1))
    g.add(box(r.w * 0.16, 0.008, 0.02, m.darkMetal, r.cx + 0.06, topY + 0.095, r.cz - 0.08 + i * 0.1))
  }
  g.add(cyl(0.05, 0.08, 0.08, 8, m.brass, r.cx + r.w * 0.32, topY + 0.08, r.cz - 0.12))
  g.add(cyl(0.025, 0.025, 0.38, 8, m.brass, r.cx + r.w * 0.32, topY + 0.28, r.cz - 0.12))
  g.add(cone(0.14, 0.12, 10, m.brass, r.cx + r.w * 0.32, topY + 0.5, r.cz - 0.12))
  g.add(sphere(0.055, 8, socialGlows(b).warm, r.cx + r.w * 0.32, topY + 0.42, r.cz - 0.12))
}

/** Wall-mounted lamp control switchboard with brass levers and dials. */
export function buildLampControls(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'lamp-controls')
  const h = 1.55
  g.add(box(r.w, h, 0.18, m.woodDark, r.cx, h / 2, r.cz - r.d / 2 + 0.12))
  g.add(box(r.w - 0.2, h - 0.28, 0.06, m.darkMetal, r.cx, h / 2, r.cz - r.d / 2 + 0.23))
  for (let i = 0; i < 3; i++) {
    const sx = r.cx - r.w * 0.28 + i * (r.w * 0.28)
    g.add(cyl(0.11, 0.11, 0.04, 10, m.brass, sx, 1.22, r.cz - r.d / 2 + 0.28))
    g.add(sphere(0.045, 8, socialGlows(b).amber, sx, 1.25, r.cz - r.d / 2 + 0.3))
    g.add(box(0.07, 0.28, 0.07, m.brass, sx, 0.72, r.cz - r.d / 2 + 0.3))
    g.add(sphere(0.05, 8, m.woodDark, sx, 0.87, r.cz - r.d / 2 + 0.3))
  }
  g.add(box(r.w - 0.3, 0.08, 0.28, m.wood, r.cx, 0.2, r.cz - r.d / 2 + 0.24))
}

/** Central hanging lantern with brass cage, warm globe and point light. */
export function buildHangingLantern(b: SocialBuild, m: SocialMats, x: number, z: number, y = 2.3): void {
  const g = piece(b, 'hanging-lantern')
  g.add(cyl(0.025, 0.025, 0.55, 6, m.darkMetal, x, y + 0.48, z))
  g.add(cone(0.3, 0.18, 10, m.brass, x, y + 0.2, z))
  g.add(cyl(0.22, 0.2, 0.36, 10, socialGlows(b).warm, x, y - 0.06, z))
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    g.add(cyl(0.018, 0.018, 0.42, 5, m.brass, x + Math.cos(a) * 0.22, y - 0.06, z + Math.sin(a) * 0.22))
  }
  g.add(cyl(0.24, 0.18, 0.09, 10, m.brass, x, y - 0.29, z))
  if (b.ctx.quality !== 'low') {
    const light = new THREE.PointLight(0xffc184, 12, 13, 2)
    light.position.set(x, y - 0.2, z)
    b.root.add(light)
  }
}

/** Rolled bedroll / blanket pallet for extra sleeping space. */
export function buildBedroll(b: SocialBuild, m: SocialMats, cx: number, cz: number, rot = 0): void {
  const g = piece(b, 'bedroll')
  const holder = new THREE.Group()
  holder.position.set(cx, 0, cz)
  holder.rotation.y = rot
  holder.add(box(1.5, 0.1, 0.82, m.woodDark, 0, 0.05, 0))
  holder.add(box(1.38, 0.16, 0.72, m.ivory, 0, 0.17, 0))
  holder.add(box(1.36, 0.14, 0.5, mat(b, b.palette.accent, { roughness: 0.94 }), 0, 0.29, 0.09))
  holder.add(box(0.42, 0.16, 0.5, m.ivory, -0.44, 0.31, -0.05))
  holder.add(cyl(0.08, 0.08, 0.7, 8, m.rug, 0.72, 0.14, 0))
  g.add(holder)
}

/** Radio desk set on a counter: transceiver, dial, aerial and headset. */
export function buildRadioDesk(b: SocialBuild, m: SocialMats, r: RectU): void {
  const g = piece(b, 'radio-desk')
  const y = 0.94
  g.add(box(0.9, 0.42, 0.46, m.darkMetal, r.cx, y + 0.21, r.cz))
  g.add(box(0.7, 0.24, 0.04, mat(b, 0x253b3f, { roughness: 0.4 }), r.cx, y + 0.28, r.cz + 0.24))
  g.add(cyl(0.09, 0.09, 0.04, 10, m.brass, r.cx - 0.26, y + 0.28, r.cz + 0.27))
  g.add(cyl(0.06, 0.06, 0.04, 10, socialGlows(b).cyan, r.cx + 0.26, y + 0.28, r.cz + 0.27))
  g.add(cyl(0.016, 0.02, 0.8, 6, m.brass, r.cx + 0.34, y + 0.8, r.cz - 0.12))
  g.add(torus(0.09, 0.02, 10, m.brass, r.cx - 0.36, y + 0.1, r.cz + 0.05))
  g.add(box(0.55, 0.03, 0.36, m.woodDark, r.cx - 0.5, 0.94, r.cz))
}

/** Small brass bell and lantern hook for watch/lodge ambience. */
export function buildBell(b: SocialBuild, m: SocialMats, x: number, y: number, z: number): void {
  const g = piece(b, 'bell')
  g.add(box(0.08, 0.24, 0.08, m.woodDark, x, y + 0.12, z))
  g.add(cone(0.16, 0.24, 12, m.brass, x, y - 0.1, z))
  g.add(sphere(0.04, 8, m.brass, x, y - 0.23, z))
}

/** Helper used to tint furniture consistently with the room accent. */
export function accentTint(b: SocialBuild, factor = 1): number {
  return shade(b.palette.accent, factor)
}
