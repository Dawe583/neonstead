/**
 * L10 — Expedition sites A: the eight core frontier sites plus the three
 * outer-triad sites owned by this lane.
 *
 * Owned ids (exactly these 11):
 *   lantern, station, signalhive, yard, nursery, tide,
 *   solarspur, rootvault, sporeloom, reefpost, tidewell.
 *
 * Every site is a distinct high-detail procedural model composed from the
 * reusable local modules below (pad, crate, barrel, lamp, tank, lattice
 * mast/tower, glass dome, barrel greenhouse, stilt/reef platform, hull,
 * plants, fungi, solar crown). Materials come from the shared
 * MaterialLibrary; geometry is per-build so layer disposal is safe.
 *
 * Coordinate convention (see tasks/3d-remake-swarm.md): SITES[id].x/y are
 * TILE indices. The legacy `world()` maps a tile to top-down pixels at the
 * tile centre (x*16+8); `pxToU` converts those pixels to 3D tile units, so a
 * site root lands on (x + 0.5, 0, y + 0.5).
 */
import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { MaterialLibrary } from '../../core/MaterialLibrary'
import type {
  BuiltModel,
  LayerDeps,
  ModelContext,
  SiteModelDesc,
  WorldLayer,
} from '../../contracts'
import { hash01, pxToU } from '../../coords'
import { world } from '../../../systems/state'
import { SITES } from '../../../data/expedition'

// ---------------------------------------------------------------------------
// Owned id set + theme accents (mirrors src/scenes/expeditionArt.ts accents).
// ---------------------------------------------------------------------------

export const CORE_SITE_IDS = [
  'lantern',
  'station',
  'signalhive',
  'yard',
  'nursery',
  'tide',
  'solarspur',
  'rootvault',
  'sporeloom',
  'reefpost',
  'tidewell',
] as const

export type CoreSiteId = (typeof CORE_SITE_IDS)[number]

const CORE_ID_SET: ReadonlySet<string> = new Set(CORE_SITE_IDS)

/** Per-site accent colours sampled from the legacy pixel-art accents map. */
const ACCENT: Record<CoreSiteId, number> = {
  lantern: 0xf3a675,
  station: 0xd0a0dd,
  signalhive: 0xa9a8ef,
  yard: 0xe8ad63,
  nursery: 0x9cdb9a,
  tide: 0x89d8e7,
  solarspur: 0xf2cf7a,
  rootvault: 0x8ed0a2,
  sporeloom: 0xa9dfa5,
  reefpost: 0x7fd6dc,
  tidewell: 0x91c8ef,
}

export function isCoreSiteId(value: string | undefined | null): value is CoreSiteId {
  return !!value && CORE_ID_SET.has(value)
}

/** Stable per-site seed (FNV-1a, same shape as buildingKit.seedFromId). */
export function siteSeed(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % 1_000_000
}

/** World-space root position for one owned site (tile centre in tile units). */
export function coreSitePosition(id: CoreSiteId): { x: number; y: number; z: number } {
  const p = world(SITES[id])
  return { x: pxToU(p.x), y: 0, z: pxToU(p.y) }
}

// ---------------------------------------------------------------------------
// Low-level geometry primitives (meshes only; shadows applied at finalize).
// ---------------------------------------------------------------------------

type V3 = [number, number, number]

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  return m
}

function cyl(
  rt: number,
  rb: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  openEnded = false,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, openEnded), mat)
  m.position.set(x, y, z)
  return m
}

function sphere(
  r: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  ws = 14,
  hs = 10,
  thetaStart = 0,
  thetaLength = Math.PI * 2,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, thetaStart, thetaLength), mat)
  m.position.set(x, y, z)
  return m
}

function cone(r: number, h: number, seg: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat)
  m.position.set(x, y, z)
  return m
}

function torus(
  r: number,
  tube: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  arc = Math.PI * 2,
  radialSeg = 8,
  tubularSeg = 24,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg, arc), mat)
  m.position.set(x, y, z)
  return m
}

const UP = new THREE.Vector3(0, 1, 0)

/** Cylinder beam stretched between two arbitrary points. */
function beam(a: V3, b: V3, radius: number, mat: THREE.Material, seg = 6): THREE.Mesh {
  const va = new THREE.Vector3(a[0], a[1], a[2])
  const vb = new THREE.Vector3(b[0], b[1], b[2])
  const dir = new THREE.Vector3().subVectors(vb, va)
  const len = Math.max(0.0001, dir.length())
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, seg), mat)
  m.position.copy(va).add(vb).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(UP, dir.normalize())
  return m
}

/**
 * Small boat / wreck hull. Shape is the top-view outline (pointed bow at +X),
 * extruded and rotated so length -> X, beam -> Z, depth -> -Y. The returned
 * group origin sits at the deck line; the hull shell extends below y=0.
 */
function hullGeometry(length: number, width: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape()
  const hl = length / 2
  const hw = width / 2
  s.moveTo(-hl, -hw)
  s.lineTo(length * 0.26, -hw)
  s.quadraticCurveTo(hl, -hw, hl, 0)
  s.quadraticCurveTo(hl, hw, length * 0.26, hw)
  s.lineTo(-hl, hw)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.07,
    bevelSegments: 2,
    curveSegments: 10,
  })
  geo.rotateX(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

// ---------------------------------------------------------------------------
// Rig: per-site builder state, glow registry, animation + finalization.
// ---------------------------------------------------------------------------

type AnimFn = (dt: number, time: number) => void

interface Pulse {
  mat: THREE.MeshStandardMaterial
  base: number
  speed: number
  amp: number
  phase: number
}

class Rig {
  readonly root = new THREE.Group()
  readonly anchors: Record<string, THREE.Object3D> = {}
  private readonly pulses: Pulse[] = []
  private readonly anims: AnimFn[] = []
  readonly active: boolean

  constructor(
    readonly ctx: ModelContext,
    readonly desc: SiteModelDesc,
    readonly siteId: CoreSiteId,
  ) {
    this.root.name = `site:${siteId}`
    this.active =
      desc.powered === true ||
      desc.state === 'recovered' ||
      desc.state === 'active' ||
      desc.state === 'powered'
  }

  get mats(): MaterialLibrary {
    return this.ctx.materials
  }

  mat(color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
    return this.ctx.materials.colored(color, opts)
  }

  /** Emissive material whose intensity is pulsed every frame. */
  glow(color: number, intensity = 2.2, speed = 2.2, amp = 0.26): THREE.MeshStandardMaterial {
    const mat = this.ctx.materials.standard({
      color: 0x1b1522,
      emissive: new THREE.Color(color),
      emissiveIntensity: intensity,
      roughness: 0.32,
      metalness: 0.08,
    })
    this.pulses.push({
      mat,
      base: intensity,
      speed,
      amp,
      phase: hash01(this.ctx.seed, this.pulses.length + 1) * Math.PI * 2,
    })
    return mat
  }

  add<T extends THREE.Object3D>(o: T): T {
    this.root.add(o)
    return o
  }

  anchor(name: string, x: number, y: number, z: number): THREE.Object3D {
    const o = new THREE.Object3D()
    o.name = name
    o.position.set(x, y, z)
    this.root.add(o)
    this.anchors[name] = o
    return o
  }

  setAnchor(name: string, o: THREE.Object3D): void {
    o.name = name
    this.anchors[name] = o
  }

  anim(fn: AnimFn): void {
    this.anims.push(fn)
  }

  spin(o: THREE.Object3D, speed: number, axis: 'x' | 'y' | 'z' = 'y'): void {
    this.anims.push(dt => {
      o.rotation[axis] += dt * speed
    })
  }

  sway(o: THREE.Object3D, amp = 0.045, speed = 0.85, axis: 'x' | 'z' = 'z'): void {
    const base = o.rotation[axis]
    const phase = hash01(this.ctx.seed, this.anims.length + 7) * Math.PI * 2
    this.anims.push((_dt, t) => {
      o.rotation[axis] = base + Math.sin(t * speed + phase) * amp
    })
  }

  done(): BuiltModel {
    applyShadows(this.root)
    const pulses = this.pulses
    const anims = this.anims
    const active = this.active
    return {
      root: this.root,
      anchors: this.anchors,
      update: (dt, time) => {
        const boost = active ? 1.5 : 0.72
        for (const p of pulses) {
          const wave = 1 + Math.sin(time * p.speed + p.phase) * p.amp
          p.mat.emissiveIntensity = Math.max(0.03, p.base * wave * boost)
        }
        for (const fn of anims) fn(dt, time)
      },
      dispose: () => disposeGeometries(this.root),
    }
  }
}

/** Opaque meshes cast + receive; transparent glass never casts a dark blob. */
function applyShadows(root: THREE.Object3D): void {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const list = Array.isArray(o.material) ? o.material : [o.material]
    const transparent = list.some(m => m.transparent)
    o.castShadow = !transparent
    o.receiveShadow = !transparent
  })
}

/** Geometry-only disposal: materials are owned by the shared MaterialLibrary. */
function disposeGeometries(root: THREE.Object3D): void {
  root.traverse(o => {
    if (o instanceof THREE.Mesh) o.geometry.dispose()
  })
}

// ---------------------------------------------------------------------------
// Reusable local site modules.
// ---------------------------------------------------------------------------

/** Grounded site pad with a slightly raised top plate. Returns top-surface Y. */
function groundPad(r: Rig, w: number, d: number, baseColor: number, topColor: number): number {
  r.add(box(w, 0.3, d, r.mat(baseColor, { roughness: 0.96 }), 0, 0.15, 0))
  r.add(box(w - 0.22, 0.08, d - 0.22, r.mat(topColor, { roughness: 0.92 }), 0, 0.34, 0))
  return 0.38
}

/** Octagonal / round pad (cylinder with low segment count). */
function roundPad(r: Rig, radius: number, color: number, topColor: number, seg = 8): number {
  r.add(cyl(radius, radius + 0.12, 0.3, seg, r.mat(color, { roughness: 0.95 }), 0, 0.15, 0))
  r.add(cyl(radius - 0.18, radius - 0.18, 0.08, seg, r.mat(topColor, { roughness: 0.9 }), 0, 0.34, 0))
  return 0.38
}

function crate(r: Rig, w = 0.95, h = 0.72, d = 0.72, color = 0x9a6b45): THREE.Group {
  const g = new THREE.Group()
  g.add(box(w, h, d, r.mat(color, { roughness: 0.9 }), 0, h / 2, 0))
  const band = r.mat(0x5e412c, { roughness: 0.8, metalness: 0.25 })
  for (const sx of [-1, 1]) g.add(box(0.09, h + 0.03, d + 0.05, band, sx * w * 0.3, h / 2, 0))
  g.add(box(w + 0.05, 0.09, d + 0.05, band, 0, h * 0.72, 0))
  g.add(box(w * 0.9, 0.05, 0.06, band, 0, h * 0.28, d / 2 + 0.02))
  return g
}

function barrel(r: Rig, color = 0x8a5a3b): THREE.Group {
  const g = new THREE.Group()
  const body = r.mat(color, { roughness: 0.75, metalness: 0.15 })
  g.add(cyl(0.32, 0.32, 0.86, 14, body, 0, 0.43, 0))
  const band = r.mat(0x3c3340, { roughness: 0.5, metalness: 0.7 })
  for (const y of [0.22, 0.64]) {
    const ring = torus(0.325, 0.03, band, 0, y, 0)
    ring.rotation.x = Math.PI / 2
    g.add(ring)
  }
  g.add(cyl(0.09, 0.09, 0.08, 10, band, 0, 0.9, 0))
  return g
}

interface LampOptions {
  h?: number
  color?: number
  intensity?: number
  arm?: number
}

/** Post lamp with arm, shade and glowing bulb. Anchor sits on the bulb. */
function lampPost(r: Rig, opts: LampOptions = {}): { group: THREE.Group; anchor: THREE.Object3D } {
  const h = opts.h ?? 2.6
  const color = opts.color ?? 0xffc987
  const intensity = opts.intensity ?? 2.3
  const arm = opts.arm ?? 0.42
  const g = new THREE.Group()
  const metal = r.mat(0x2f3748, { metalness: 0.72, roughness: 0.42 })
  g.add(cyl(0.16, 0.22, 0.28, 10, metal, 0, 0.14, 0))
  g.add(cyl(0.05, 0.075, h, 8, metal, 0, h / 2 + 0.22, 0))
  const topY = h + 0.22
  g.add(box(arm + 0.1, 0.07, 0.07, metal, arm / 2, topY - 0.08, 0))
  g.add(cone(0.26, 0.2, 12, metal, arm, topY + 0.02, 0))
  const bulbMat = r.glow(color, intensity, 2.1, 0.3)
  const bulb = sphere(0.13, bulbMat, arm, topY - 0.14, 0, 12, 8)
  g.add(bulb)
  const anchor = new THREE.Object3D()
  anchor.name = 'glow'
  anchor.position.set(arm, topY - 0.14, 0)
  g.add(anchor)
  return { group: g, anchor }
}

/** Vertical fuel / water tank with domed top, bands, hatch, pipe and valve. */
function verticalTank(r: Rig, radius: number, h: number, color: number): THREE.Group {
  const g = new THREE.Group()
  const bodyMat = r.mat(color, { roughness: 0.55, metalness: 0.45 })
  const bandMat = r.mat(0x3a3340, { roughness: 0.45, metalness: 0.75 })
  g.add(cyl(radius, radius, h, 18, bodyMat, 0, h / 2, 0))
  g.add(sphere(radius, bodyMat, 0, h, 0, 18, 9, 0, Math.PI / 2))
  for (const y of [h * 0.28, h * 0.72]) {
    const ring = torus(radius + 0.02, 0.045, bandMat, 0, y, 0)
    ring.rotation.x = Math.PI / 2
    g.add(ring)
  }
  g.add(cyl(0.16, 0.16, 0.14, 12, bandMat, 0, h + radius * 0.55, 0))
  // Outlet pipe + valve wheel.
  g.add(beam([radius * 0.7, 0.5, 0], [radius + 0.45, 0.5, 0], 0.07, bandMat, 8))
  const valve = torus(0.16, 0.03, r.mat(0xc9814c, { metalness: 0.7, roughness: 0.4 }), radius + 0.45, 0.5, 0)
  valve.rotation.y = Math.PI / 2
  g.add(valve)
  return g
}

interface LatticeOptions {
  height: number
  baseHalf?: number
  topHalf?: number
  levels?: number
  radius?: number
}

/** Tapered four-leg lattice tower with ring frames and X bracing. */
function latticeTower(r: Rig, opts: LatticeOptions): THREE.Group {
  const h = opts.height
  const b = opts.baseHalf ?? 0.62
  const t = opts.topHalf ?? 0.2
  const levels = opts.levels ?? 5
  const rad = opts.radius ?? 0.055
  const metal = r.mat(0x4a4658, { metalness: 0.65, roughness: 0.48 })
  const g = new THREE.Group()
  const halfAt = (y: number) => b + (t - b) * (y / h)
  const corner = (y: number, sx: number, sz: number): V3 => {
    const q = halfAt(y)
    return [sx * q, y, sz * q]
  }
  // Four sloping legs.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(beam(corner(0, sx, sz), corner(h, sx, sz), rad * 1.5, metal, 7))
  }
  // Ring frames + face X braces per segment.
  for (let i = 0; i <= levels; i++) {
    const y = (h * i) / levels
    const c = halfAt(y)
    g.add(beam([-c, y, -c], [c, y, -c], rad, metal))
    g.add(beam([c, y, -c], [c, y, c], rad, metal))
    g.add(beam([c, y, c], [-c, y, c], rad, metal))
    g.add(beam([-c, y, c], [-c, y, -c], rad, metal))
    if (i < levels) {
      const y2 = (h * (i + 1)) / levels
      const c2 = halfAt(y2)
      // Four faces, two diagonals each.
      g.add(beam([-c, y, c], [c2, y2, c2], rad * 0.7, metal))
      g.add(beam([c, y, c], [-c2, y2, c2], rad * 0.7, metal))
      g.add(beam([c, y, -c], [-c2, y2, -c2], rad * 0.7, metal))
      g.add(beam([-c, y, -c], [c2, y2, -c2], rad * 0.7, metal))
      g.add(beam([-c, y, -c], [-c2, y2, c2], rad * 0.7, metal))
      g.add(beam([-c, y, c], [-c2, y2, -c2], rad * 0.7, metal))
      g.add(beam([c, y, c], [c2, y2, -c2], rad * 0.7, metal))
      g.add(beam([c, y, -c], [c2, y2, c2], rad * 0.7, metal))
    }
  }
  return g
}

/** Framed equipment tower: four posts, mid platform, top deck + railing. */
function framedTower(r: Rig, w: number, d: number, h: number): { group: THREE.Group; deckY: number } {
  const g = new THREE.Group()
  const frame = r.mat(0x55506a, { metalness: 0.6, roughness: 0.5 })
  const deckMat = r.mat(0x6b6480, { metalness: 0.35, roughness: 0.6 })
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.18, h, 0.18, frame, (sx * w) / 2, h / 2, (sz * d) / 2))
  }
  g.add(box(w + 0.3, 0.16, d + 0.3, deckMat, 0, h, 0))
  // Railing around the top deck.
  const railY = h + 0.55
  for (const sz of [-1, 1]) {
    g.add(box(w + 0.3, 0.07, 0.07, frame, 0, railY, (sz * (d + 0.24)) / 2))
  }
  for (const sx of [-1, 1]) {
    g.add(box(0.07, 0.07, d + 0.3, frame, (sx * (w + 0.24)) / 2, railY, 0))
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.07, 0.55, 0.07, frame, (sx * (w + 0.24)) / 2, h + 0.28, (sz * (d + 0.24)) / 2))
  }
  // Mid cross braces.
  g.add(beam([-w / 2, 0.4, d / 2], [w / 2, h - 0.3, d / 2], 0.05, frame))
  g.add(beam([w / 2, 0.4, -d / 2], [-w / 2, h - 0.3, -d / 2], 0.05, frame))
  return { group: g, deckY: h + 0.08 }
}

/** Glass dome with meridian ribs and a base ring; origin at the base centre. */
function glassDome(r: Rig, radius: number, glassColor = 0x9fd8e0, ribColor = 0x527e73, ribs = 7): THREE.Group {
  const g = new THREE.Group()
  const glass = r.mat(glassColor, {
    transparent: true,
    opacity: 0.3,
    roughness: 0.08,
    metalness: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  g.add(sphere(radius, glass, 0, 0, 0, 24, 12, 0, Math.PI / 2))
  const ribMat = r.mat(ribColor, { metalness: 0.55, roughness: 0.42 })
  for (let i = 0; i < ribs; i++) {
    const rib = torus(radius + 0.025, 0.045, ribMat, 0, 0, 0, Math.PI, 6, 22)
    rib.rotation.y = (i * Math.PI) / ribs
    g.add(rib)
  }
  const ring = torus(radius + 0.04, 0.09, ribMat, 0, 0.03, 0, Math.PI * 2, 8, 28)
  ring.rotation.x = Math.PI / 2
  g.add(ring)
  return g
}

/** Barrel-vault glass roof (axis X) with arch ribs; origin at spring line. */
function barrelGlass(r: Rig, length: number, radius: number, ribCount = 6): THREE.Group {
  const g = new THREE.Group()
  const glass = r.mat(0xa8dce2, {
    transparent: true,
    opacity: 0.28,
    roughness: 0.06,
    metalness: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const shellGeo = new THREE.CylinderGeometry(radius, radius, length, 22, 1, true, 0, Math.PI)
  shellGeo.rotateZ(Math.PI / 2)
  g.add(new THREE.Mesh(shellGeo, glass))
  const ribMat = r.mat(0x46695f, { metalness: 0.55, roughness: 0.45 })
  for (let i = 0; i < ribCount; i++) {
    const x = -length / 2 + 0.25 + (i * (length - 0.5)) / Math.max(1, ribCount - 1)
    const rib = torus(radius + 0.02, 0.04, ribMat, x, 0, 0, Math.PI, 6, 22)
    rib.rotation.y = Math.PI / 2
    g.add(rib)
  }
  // Half-disc glass end caps.
  const capGeo = new THREE.CircleGeometry(radius, 22, 0, Math.PI)
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(capGeo, glass)
    cap.position.set((side * length) / 2, 0, 0)
    cap.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2
    g.add(cap)
  }
  return g
}

/** Low-walled greenhouse frame: walls + barrel glass roof + corner posts. */
function greenhouseFrame(
  r: Rig,
  w: number,
  d: number,
  wallH: number,
  frameColor = 0x36564f,
): THREE.Group {
  const g = new THREE.Group()
  const wallMat = r.mat(0x4a6b60, { roughness: 0.85 })
  const frameMat = r.mat(frameColor, { metalness: 0.45, roughness: 0.55 })
  g.add(box(w, wallH, 0.12, wallMat, 0, wallH / 2, d / 2))
  g.add(box(w, wallH, 0.12, wallMat, 0, wallH / 2, -d / 2))
  g.add(box(0.12, wallH, d, wallMat, w / 2, wallH / 2, 0))
  g.add(box(0.12, wallH, d, wallMat, -w / 2, wallH / 2, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.16, wallH + 0.1, 0.16, frameMat, (sx * w) / 2, (wallH + 0.1) / 2, (sz * d) / 2))
  }
  const roof = barrelGlass(r, w, d / 2, Math.max(4, Math.round(w / 0.9)))
  roof.position.y = wallH
  g.add(roof)
  return g
}

/** Rectangular stilt deck with posts, edge beams and cross braces. */
function stiltDeck(
  r: Rig,
  w: number,
  d: number,
  deckY: number,
  deckColor = 0x6e5a48,
  postColor = 0x4c3d33,
): THREE.Group {
  const g = new THREE.Group()
  const deckMat = r.mat(deckColor, { roughness: 0.9 })
  const postMat = r.mat(postColor, { roughness: 0.85 })
  g.add(box(w, 0.2, d, deckMat, 0, deckY, 0))
  g.add(box(w + 0.1, 0.12, 0.14, postMat, 0, deckY - 0.12, d / 2 - 0.1))
  g.add(box(w + 0.1, 0.12, 0.14, postMat, 0, deckY - 0.12, -d / 2 + 0.1))
  const xs = [-w / 2 + 0.35, -w / 6, w / 6, w / 2 - 0.35]
  for (const x of xs) for (const z of [-d / 2 + 0.25, d / 2 - 0.25]) {
    g.add(box(0.22, deckY, 0.22, postMat, x, deckY / 2, z))
  }
  for (const z of [-d / 2 + 0.25, d / 2 - 0.25]) {
    for (let i = 0; i < xs.length - 1; i++) {
      g.add(beam([xs[i], 0.35, z], [xs[i + 1], deckY - 0.25, z], 0.06, postMat))
    }
  }
  return g
}

/** Octagonal reef platform on tall stilts with ring braces and barnacles. */
function reefPlatform(r: Rig, radius: number, deckY: number): THREE.Group {
  const g = new THREE.Group()
  const deckMat = r.mat(0x5d6d75, { roughness: 0.8, metalness: 0.2 })
  const postMat = r.mat(0x46525c, { roughness: 0.75, metalness: 0.35 })
  g.add(cyl(radius, radius, 0.26, 8, deckMat, 0, deckY, 0))
  g.add(cyl(radius + 0.08, radius + 0.08, 0.1, 8, r.mat(0x39444d, { metalness: 0.4, roughness: 0.6 }), 0, deckY + 0.12, 0))
  const postPos: Array<[number, number]> = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6
    const x = Math.cos(a) * (radius - 0.45)
    const z = Math.sin(a) * (radius - 0.45)
    postPos.push([x, z])
    g.add(cyl(0.17, 0.2, deckY, 8, postMat, x, deckY / 2, z))
    // Barnacle clusters at the stilt bases.
    const barnacleMat = r.mat(0x9aa8a0, { roughness: 1 })
    for (let k = 0; k < 3; k++) {
      const ba = a + k * 2.1
      g.add(cone(0.1 + k * 0.02, 0.22, 7, barnacleMat, x + Math.cos(ba) * 0.16, 0.12, z + Math.sin(ba) * 0.16))
    }
  }
  for (let i = 0; i < postPos.length; i++) {
    const [x1, z1] = postPos[i]
    const [x2, z2] = postPos[(i + 1) % postPos.length]
    g.add(beam([x1, 0.9, z1], [x2, 0.9, z2], 0.07, postMat))
    g.add(beam([x1, deckY - 0.4, z1], [x2, deckY - 0.4, z2], 0.07, postMat))
  }
  return g
}

/** Simple leafy plant: stem + flattened leaf clusters. */
function leafPlant(r: Rig, scale = 1, color = 0x4f8a5b): THREE.Group {
  const g = new THREE.Group()
  const stemMat = r.mat(0x3c6b46, { roughness: 0.9 })
  const leafMat = r.mat(color, { roughness: 0.85 })
  g.add(cyl(0.035 * scale, 0.05 * scale, 0.7 * scale, 6, stemMat, 0, 0.35 * scale, 0))
  const leafGeo = new THREE.SphereGeometry(0.2 * scale, 8, 6)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const leaf = new THREE.Mesh(leafGeo, leafMat)
    leaf.scale.set(1.5, 0.32, 0.7)
    leaf.position.set(Math.cos(a) * 0.16 * scale, (0.4 + (i % 3) * 0.12) * scale, Math.sin(a) * 0.16 * scale)
    leaf.rotation.y = -a
    leaf.rotation.z = 0.35
    g.add(leaf)
  }
  return g
}

/** Small mushroom cluster; caps share one material/geometry per cluster. */
function mushroomCluster(r: Rig, scale = 1, capColor = 0x6f8f70, glowMat?: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  const stemMat = r.mat(0xd8d2b8, { roughness: 0.9 })
  const capMat = r.mat(capColor, { roughness: 0.7 })
  const capGeo = new THREE.SphereGeometry(0.22 * scale, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2)
  const stemGeo = new THREE.CylinderGeometry(0.06 * scale, 0.09 * scale, 0.34 * scale, 7)
  const spots = glowMat ?? r.mat(0xbfe7a4, { emissive: new THREE.Color(0x9ddb91), emissiveIntensity: 0.7, roughness: 0.6 })
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2
    const x = Math.cos(a) * 0.22 * scale
    const z = Math.sin(a) * 0.22 * scale
    const s = 0.7 + i * 0.22
    const stem = new THREE.Mesh(stemGeo, stemMat)
    stem.scale.setScalar(s)
    stem.position.set(x, 0.17 * scale * s, z)
    g.add(stem)
    const cap = new THREE.Mesh(capGeo, capMat)
    cap.scale.setScalar(s)
    cap.position.set(x, 0.34 * scale * s, z)
    g.add(cap)
    const dot = sphere(0.045 * scale * s, spots, x, 0.4 * scale * s, z + 0.12 * scale * s, 6, 5)
    g.add(dot)
  }
  return g
}

/** Tilted solar panel rack (frame + cell + grid lines), origin at mount. */
function solarPanel(r: Rig, w = 1.5, h = 1.0): THREE.Group {
  const g = new THREE.Group()
  const frame = r.mat(0x9aa7b5, { metalness: 0.8, roughness: 0.32 })
  const cell = r.mat(0x16324f, { metalness: 0.55, roughness: 0.22 })
  g.add(box(w, 0.06, h, frame, 0, 0, 0))
  g.add(box(w - 0.1, 0.07, h - 0.1, cell, 0, 0.01, 0))
  const grid = r.mat(0x2f5d86, { metalness: 0.4, roughness: 0.4 })
  for (let i = -1; i <= 1; i++) g.add(box(0.025, 0.075, h - 0.12, grid, (i * w) / 4, 0.02, 0))
  g.add(box(w - 0.12, 0.075, 0.025, grid, 0, 0.02, 0))
  return g
}

// ---------------------------------------------------------------------------
// Site builders — one distinct silhouette per owned id.
// ---------------------------------------------------------------------------

function buildLantern(r: Rig): void {
  const G = groundPad(r, 10.2, 7.2, 0x5d5048, 0x74645a)
  const wall = r.mat(0x7a5a63, { roughness: 0.85 })
  const trim = r.mat(0x594653, { roughness: 0.7, metalness: 0.2 })
  const roof = r.mat(0x4b3d4c, { roughness: 0.6, metalness: 0.35 })

  // Main depot hall.
  const hx = -1.1
  r.add(box(5.5, 2.4, 3.8, wall, hx, G + 1.2, -0.5))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    r.add(box(0.24, 2.4, 0.24, trim, hx + sx * 2.75, G + 1.2, -0.5 + sz * 1.9))
  }
  r.add(box(5.9, 0.24, 4.1, roof, hx, G + 2.52, -0.5))
  r.add(box(5.9, 0.16, 0.18, trim, hx, G + 2.62, 1.55))

  // Three roof lantern monitors (the depot's namesake skyline).
  const monitorGlow = r.glow(ACCENT.lantern, 1.7, 1.7, 0.22)
  for (let i = 0; i < 3; i++) {
    const x = hx - 1.7 + i * 1.7
    r.add(box(1.05, 0.34, 1.25, trim, x, G + 2.8, -0.5))
    r.add(box(0.82, 0.2, 1.0, monitorGlow, x, G + 2.86, -0.5))
    r.add(box(1.15, 0.1, 1.35, roof, x, G + 3.02, -0.5))
  }

  // Two roll-up freight doors with warm vision strips.
  const doorMat = r.mat(0xb46d58, { roughness: 0.62, metalness: 0.3 })
  const slatMat = r.mat(0x8a5142, { roughness: 0.7 })
  const doorGlow = r.glow(0xffc987, 1.9, 2.6, 0.2)
  for (const dx of [-2.05, 0.15]) {
    r.add(box(1.42, 1.78, 0.12, trim, dx, G + 0.89, 1.43))
    r.add(box(1.24, 1.62, 0.1, doorMat, dx, G + 0.81, 1.48))
    for (let s = 0; s < 5; s++) r.add(box(1.24, 0.045, 0.04, slatMat, dx, G + 0.25 + s * 0.28, 1.54))
    r.add(box(0.9, 0.22, 0.05, doorGlow, dx, G + 1.42, 1.55))
  }
  // Personnel door.
  r.add(box(0.78, 1.7, 0.1, r.mat(0x4a3a48, { roughness: 0.6 }), 1.55, G + 0.85, 1.48))
  r.add(box(0.08, 0.08, 0.06, r.mat(0xe7b14c, { metalness: 0.8, roughness: 0.3 }), 1.82, G + 0.9, 1.55))

  // Depot sign with glowing letter bars.
  r.add(box(3.7, 0.52, 0.14, r.mat(0x2c2434, { roughness: 0.6 }), hx, G + 2.28, 1.5))
  const signGlow = r.glow(ACCENT.lantern, 2.0, 1.4, 0.18)
  for (let i = 0; i < 5; i++) {
    r.add(box(0.42 + (i % 2) * 0.2, 0.09, 0.05, signGlow, hx - 1.3 + i * 0.62, G + 2.28, 1.59))
  }

  // Fuel tank pair on the east side.
  for (const [tz, tint] of [[-1.5, 0x9c5a3c], [0.75, 0x8a4f38]] as Array<[number, number]>) {
    const tank = verticalTank(r, 0.62, 1.7, tint)
    tank.position.set(3.5, G, tz)
    r.add(tank)
  }
  r.add(beam([2.9, G + 1.2, -1.5], [1.7, G + 1.2, -1.5], 0.08, trim, 8))
  r.add(beam([2.9, G + 1.2, 0.75], [1.7, G + 1.2, 0.75], 0.08, trim, 8))

  // Crates, barrels and a pallet.
  const c1 = crate(r, 1.0, 0.8, 0.8, 0xb68675)
  c1.position.set(-3.9, G, 2.5)
  r.add(c1)
  const c2 = crate(r, 0.8, 0.6, 0.7, 0xd39573)
  c2.position.set(-2.9, G, 2.7)
  c2.rotation.y = 0.2
  r.add(c2)
  const b1 = barrel(r, 0x9c5a3c)
  b1.position.set(2.5, G, 2.7)
  r.add(b1)
  const b2 = barrel(r, 0x7a4a34)
  b2.position.set(3.2, G, 2.8)
  r.add(b2)

  // Two yard lamps; the west one is the primary glow anchor.
  const lampL = lampPost(r, { h: 2.7, color: ACCENT.lantern })
  lampL.group.position.set(-4.5, G, 3.0)
  r.add(lampL.group)
  r.setAnchor('glow', lampL.anchor)
  const lampR = lampPost(r, { h: 2.7, color: ACCENT.lantern })
  lampR.group.position.set(4.5, G, 3.0)
  r.add(lampR.group)

  r.anchor('door', -2.05, G + 1.0, 1.6)
  r.anchor('label', 0, 4.5, 0)
}

function buildStation(r: Rig): void {
  // Long raised platform.
  r.add(box(10.0, 0.5, 2.9, r.mat(0x5d566e, { roughness: 0.95 }), 0, 0.25, 0.9))
  r.add(box(10.1, 0.1, 3.0, r.mat(0x8c829c, { roughness: 0.9 }), 0, 0.55, 0.9))
  const platformTop = 0.6
  // Tactile edge strip.
  r.add(box(9.7, 0.05, 0.16, r.mat(0xe5bba3, { roughness: 0.7 }), 0, 0.62, 2.3))

  // Track: ballast, sleepers, two rails.
  r.add(box(10.2, 0.12, 1.7, r.mat(0x413c50, { roughness: 1 }), 0, 0.06, 3.35))
  const sleeperGeo = new THREE.BoxGeometry(0.22, 0.1, 1.15)
  const sleeperMat = r.mat(0x5a4636, { roughness: 0.95 })
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Mesh(sleeperGeo, sleeperMat)
    s.position.set(-4.7 + i * 0.63, 0.15, 3.35)
    r.add(s)
  }
  const railMat = r.mat(0x9aa7b5, { metalness: 0.85, roughness: 0.3 })
  for (const z of [2.98, 3.72]) r.add(box(10.2, 0.12, 0.08, railMat, 0, 0.25, z))

  // Station house behind the platform.
  const hx = -1.7
  const hz = -1.75
  r.add(box(4.6, 0.3, 2.6, r.mat(0x4a4458, { roughness: 0.95 }), hx, 0.15, hz))
  r.add(box(4.4, 2.5, 2.4, r.mat(0x605877, { roughness: 0.85 }), hx, 1.55, hz))
  r.add(box(4.8, 0.26, 2.8, r.mat(0x43394f, { roughness: 0.65, metalness: 0.2 }), hx, 2.93, hz))
  r.add(box(4.8, 0.2, 0.16, r.mat(0xba9bbb, { roughness: 0.6 }), hx, 3.05, hz + 1.38))
  // Windows + door on the platform-facing wall.
  const winGlow = r.glow(0xd9b8e8, 1.2, 1.1, 0.15)
  for (const wx of [hx - 1.25, hx + 0.35]) {
    r.add(box(1.05, 0.95, 0.1, r.mat(0x373849, { roughness: 0.6 }), wx, 1.7, hz + 1.22))
    r.add(box(0.85, 0.72, 0.06, winGlow, wx, 1.7, hz + 1.28))
    r.add(box(0.06, 0.72, 0.08, r.mat(0x373849), wx, 1.7, hz + 1.32))
  }
  r.add(box(0.82, 1.75, 0.1, r.mat(0x3a3348, { roughness: 0.6 }), hx + 1.75, 1.18, hz + 1.22))
  r.add(box(0.08, 0.08, 0.06, r.mat(0xe7b14c, { metalness: 0.8, roughness: 0.3 }), hx + 2.02, 1.2, hz + 1.29))

  // Platform canopy on four columns.
  const canopyMat = r.mat(0x43394f, { roughness: 0.6, metalness: 0.25 })
  r.add(box(7.8, 0.18, 1.95, canopyMat, 0.5, 3.1, 0.75))
  r.add(box(7.8, 0.12, 0.12, r.mat(0xba9bbb, { roughness: 0.55 }), 0.5, 3.02, 1.72))
  const colMat = r.mat(0x554c68, { metalness: 0.5, roughness: 0.55 })
  for (const x of [-2.9, -0.7, 1.5, 3.7]) {
    r.add(box(0.16, 2.5, 0.16, colMat, x, platformTop + 1.25, 1.55))
  }

  // Departure board on its own posts at the platform front edge.
  const boardX = 2.7
  const boardZ = 2.0
  for (const dx of [-1.15, 1.15]) r.add(box(0.12, 1.9, 0.12, colMat, boardX + dx, platformTop + 0.95, boardZ))
  r.add(box(2.7, 1.25, 0.2, r.mat(0x241f33, { roughness: 0.55, metalness: 0.3 }), boardX, 2.55, boardZ))
  r.add(box(2.78, 0.16, 0.24, r.mat(0xba9bbb, { roughness: 0.5 }), boardX, 3.22, boardZ))
  const boardGlow = r.glow(ACCENT.station, 2.2, 1.6, 0.35)
  const boardDim = r.glow(0x6a5a78, 0.5, 0.8, 0.1)
  for (let row = 0; row < 3; row++) {
    const y = 2.85 - row * 0.32
    r.add(box(2.3, 0.05, 0.05, r.mat(0x3a3350), boardX, y + 0.12, boardZ + 0.11))
    for (let i = 0; i < 6; i++) {
      const lit = (i + row * 2) % 3 !== 0
      r.add(box(0.26 + (i % 2) * 0.12, 0.1, 0.05, lit ? boardGlow : boardDim, boardX - 1.0 + i * 0.4, y, boardZ + 0.12))
    }
  }
  r.anchor('glow', boardX, 2.6, boardZ + 0.2)

  // Bench.
  const benchMat = r.mat(0x7a5a44, { roughness: 0.85 })
  r.add(box(1.5, 0.1, 0.42, benchMat, -1.4, platformTop + 0.45, 1.5))
  r.add(box(1.5, 0.5, 0.09, benchMat, -1.4, platformTop + 0.72, 1.72))
  for (const x of [-2.0, -0.8]) r.add(box(0.1, 0.45, 0.36, colMat, x, platformTop + 0.22, 1.5))

  // Fallen ticket gate to the west.
  r.add(box(0.16, 1.1, 0.16, colMat, -4.5, 0.55, 1.4))
  r.add(box(0.16, 1.1, 0.16, colMat, -3.7, 0.55, 1.4))
  const gateBar = box(1.1, 0.1, 0.1, r.mat(0xb8768c, { metalness: 0.5, roughness: 0.5 }), -4.1, 0.95, 1.4)
  gateBar.rotation.z = 0.42
  r.add(gateBar)

  // Ruin cues: collapsed beam + rubble + rebar at the west end.
  const fallen = box(0.18, 0.18, 2.6, canopyMat, -4.3, 0.5, -0.6)
  fallen.rotation.set(0.2, 0.5, 0.12)
  r.add(fallen)
  const rubbleMat = r.mat(0x6f6778, { roughness: 1 })
  for (let i = 0; i < 7; i++) {
    const a = hash01(7, i) * Math.PI * 2
    const rad = 0.3 + hash01(11, i) * 0.7
    const rock = box(0.25 + hash01(3, i) * 0.3, 0.2 + hash01(5, i) * 0.25, 0.3, rubbleMat, -4.4 + Math.cos(a) * rad, 0.12, -1.2 + Math.sin(a) * rad)
    rock.rotation.y = a
    r.add(rock)
  }
  for (let i = 0; i < 3; i++) {
    const rebar = cyl(0.025, 0.025, 0.9, 6, railMat, -3.9 + i * 0.25, 0.75, -2.9)
    rebar.rotation.x = 0.3 + i * 0.12
    r.add(rebar)
  }

  // Platform lamp.
  const lamp = lampPost(r, { h: 2.5, color: ACCENT.station })
  lamp.group.position.set(4.5, platformTop, 1.7)
  r.add(lamp.group)

  r.anchor('door', hx + 1.75, 1.2, hz + 1.3)
  r.anchor('label', 0.4, 4.3, 0.4)
}

function buildSignalhive(r: Rig): void {
  const G = roundPad(r, 3.9, 0x453f55, 0x595269, 8)
  r.add(box(6.8, 0.16, 4.4, r.mat(0x595269, { roughness: 0.9 }), 0, G + 0.02, 0))
  const deckY = G + 0.1

  // Central lattice tower + mast.
  const tower = latticeTower(r, { height: 4.1, baseHalf: 0.72, topHalf: 0.3, levels: 5 })
  tower.position.set(0, deckY, 0)
  r.add(tower)
  const mastMat = r.mat(0x6d6384, { metalness: 0.65, roughness: 0.45 })
  r.add(cyl(0.09, 0.12, 3.4, 10, mastMat, 0, deckY + 4.1 + 1.7, 0))

  const lensMat = r.glow(ACCENT.signalhive, 2.6, 2.8, 0.35)
  const headMat = r.mat(0x3a3450, { metalness: 0.55, roughness: 0.5 })
  // Four crossarm tiers with paired signal heads.
  const tiers: Array<[number, number]> = [
    [5.0, 2.5],
    [5.85, 2.1],
    [6.7, 1.7],
    [7.45, 1.3],
  ]
  for (const [y, width] of tiers) {
    r.add(box(width, 0.1, 0.1, mastMat, 0, deckY + y, 0))
    for (const sx of [-1, 1]) {
      const hx = sx * (width / 2 - 0.12)
      r.add(box(0.3, 0.52, 0.26, headMat, hx, deckY + y - 0.28, 0))
      r.add(sphere(0.1, lensMat, hx, deckY + y - 0.24, 0.15, 10, 7))
      r.add(box(0.34, 0.06, 0.3, mastMat, hx, deckY + y + 0.02, 0))
    }
  }
  // Top relay housing + beacon.
  r.add(box(0.85, 0.5, 0.6, headMat, 0, deckY + 7.85, 0))
  r.add(box(0.6, 0.1, 0.05, lensMat, 0, deckY + 7.85, 0.32))
  const beaconMat = r.glow(0xd7cfff, 3.2, 5.5, 0.5)
  r.add(sphere(0.16, beaconMat, 0, deckY + 8.3, 0, 14, 10))
  r.anchor('glow', 0, deckY + 8.3, 0)
  r.anchor('beacon', 0, deckY + 8.3, 0)

  // Four satellite masts.
  const sats: Array<[number, number, number, number]> = [
    [-2.5, 1.5, 2.9, 0.4],
    [2.5, 1.4, 3.3, -0.3],
    [-2.4, -1.5, 2.3, 0.9],
    [2.4, -1.5, 2.6, -0.8],
  ]
  for (const [x, z, h, rot] of sats) {
    const g = new THREE.Group()
    g.add(cyl(0.05, 0.09, h, 8, mastMat, 0, h / 2, 0))
    g.add(box(1.1, 0.08, 0.08, mastMat, 0, h - 0.25, 0))
    for (const sx of [-1, 1]) {
      g.add(box(0.22, 0.36, 0.2, headMat, sx * 0.45, h - 0.42, 0))
      g.add(sphere(0.075, lensMat, sx * 0.45, h - 0.4, 0.12, 8, 6))
    }
    g.position.set(x, deckY, z)
    g.rotation.y = rot
    r.add(g)
  }

  // Equipment cabinet with cyan screen + cable conduits.
  const cab = new THREE.Group()
  cab.add(box(1.15, 1.35, 0.7, r.mat(0x625a73, { roughness: 0.6, metalness: 0.3 }), 0, 0.675, 0))
  cab.add(box(0.8, 0.5, 0.06, r.glow(0x9de6e2, 1.6, 2.0, 0.2), 0, 0.9, 0.37))
  for (let i = 0; i < 3; i++) cab.add(box(0.7, 0.05, 0.05, headMat, 0, 0.45 + i * 0.14, 0.37))
  cab.position.set(1.9, deckY, 1.5)
  r.add(cab)
  r.add(beam([1.5, deckY + 0.1, 1.3], [0.5, deckY + 0.1, 0.4], 0.05, mastMat, 6))
  r.add(beam([1.9, deckY + 0.1, 1.15], [0.3, deckY + 0.1, -0.2], 0.04, mastMat, 6))

  const cr = crate(r, 0.9, 0.7, 0.7, 0x817793)
  cr.position.set(-2.3, deckY, 1.6)
  r.add(cr)

  // Front bollard lamps.
  for (const x of [-3.1, 3.1]) {
    const lamp = lampPost(r, { h: 1.5, color: ACCENT.signalhive, intensity: 1.8 })
    lamp.group.position.set(x, G, 2.5)
    r.add(lamp.group)
  }

  r.anchor('label', 0, 9.4, 0)
}

function buildYard(r: Rig): void {
  const G = groundPad(r, 10.4, 7.4, 0x584451, 0x6e5448)

  // Striped safety edge along the front.
  const stripeA = r.mat(ACCENT.yard, { roughness: 0.7 })
  const stripeB = r.mat(0x2c2630, { roughness: 0.8 })
  for (let i = 0; i < 15; i++) {
    r.add(box(0.55, 0.1, 0.2, i % 2 ? stripeA : stripeB, -4.4 + i * 0.63, G + 0.02, 3.45))
  }

  // Rail-mounted gantry crane.
  const crane = new THREE.Group()
  const steel = r.mat(0x8a5a44, { metalness: 0.55, roughness: 0.5 })
  const darkSteel = r.mat(0x4a3a40, { metalness: 0.6, roughness: 0.5 })
  const legX = 3.7
  const legZ = 0.9
  const craneH = 5.1
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    crane.add(box(0.34, craneH, 0.34, steel, sx * legX, craneH / 2, -0.6 + sz * legZ))
  }
  // Leg braces.
  for (const sx of [-1, 1]) {
    crane.add(beam([sx * legX, 0.5, -1.5], [sx * legX, craneH - 0.4, 0.3], 0.07, darkSteel))
    crane.add(beam([sx * legX, 0.5, 0.3], [sx * legX, craneH - 0.4, -1.5], 0.07, darkSteel))
  }
  // Main girder + truss.
  crane.add(box(8.2, 0.5, 0.7, steel, 0, craneH + 0.15, -0.6))
  for (let i = 0; i < 8; i++) {
    const x0 = -3.9 + i * 1.0
    crane.add(beam([x0, craneH - 0.1, -0.22], [x0 + 0.5, craneH + 0.35, -0.22], 0.045, darkSteel))
    crane.add(beam([x0 + 0.5, craneH + 0.35, -0.22], [x0 + 1.0, craneH - 0.1, -0.22], 0.045, darkSteel))
  }
  // End trucks + warning lamps.
  const warnMat = r.glow(ACCENT.yard, 2.4, 3.0, 0.4)
  for (const sx of [-1, 1]) {
    crane.add(box(0.7, 0.4, 1.5, darkSteel, sx * legX, craneH - 0.25, -0.6))
    crane.add(sphere(0.14, warnMat, sx * 4.05, craneH + 0.5, -0.6, 12, 8))
  }
  // Operator cabin on the west leg.
  crane.add(box(1.0, 0.95, 0.9, r.mat(0x6b4a3c, { roughness: 0.6, metalness: 0.3 }), -legX, 3.5, -0.6))
  crane.add(box(0.7, 0.45, 0.06, r.glow(0x9fd8e0, 0.9, 1.2, 0.1), -legX, 3.6, -0.12))

  // Trolley + cable + hook (animated as one group).
  const trolley = new THREE.Group()
  trolley.add(box(0.75, 0.4, 0.85, darkSteel, 0, 0, 0))
  const cable = cyl(0.035, 0.035, 2.0, 6, darkSteel, 0, -1.2, 0)
  trolley.add(cable)
  trolley.add(box(0.3, 0.42, 0.26, steel, 0, -2.3, 0))
  const hook = torus(0.2, 0.05, darkSteel, 0, -2.62, 0, Math.PI * 1.35, 8, 18)
  trolley.add(hook)
  trolley.position.set(1.2, craneH - 0.25, -0.6)
  crane.add(trolley)
  r.anim((_dt, t) => {
    trolley.position.x = 0.6 + Math.sin(t * 0.22 + 1.3) * 1.7
    trolley.rotation.z = Math.sin(t * 0.8) * 0.02
  })
  r.add(crane)
  r.anchor('glow', 4.05, craneH + 0.5, -0.6)

  // Wrecked rover hull on the yard floor.
  const wreck = new THREE.Group()
  const wreckHull = new THREE.Mesh(hullGeometry(3.4, 1.5, 0.7), r.mat(0x8a4f3c, { roughness: 0.85, metalness: 0.2 }))
  wreckHull.position.y = 0.72
  wreck.add(wreckHull)
  wreck.add(box(1.35, 0.8, 1.25, r.mat(0x6e3f32, { roughness: 0.8 }), -0.5, 1.15, 0))
  wreck.add(box(0.9, 0.4, 0.08, r.mat(0x1c2230, { roughness: 0.3, metalness: 0.4 }), -0.5, 1.25, 0.64))
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14)
  const wheelMat = r.mat(0x2c2630, { roughness: 0.95 })
  for (const [wx, wz] of [[-1.1, 0.78], [1.0, 0.78], [-1.1, -0.78]] as Array<[number, number]>) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat)
    wheel.rotation.x = Math.PI / 2
    wheel.position.set(wx, 0.42, wz)
    wreck.add(wheel)
  }
  // Empty axle where the fourth wheel was salvaged.
  wreck.add(beam([1.0, 0.42, -0.78], [1.0, 0.42, -1.05], 0.08, darkSteel))
  wreck.position.set(1.7, G, 1.9)
  wreck.rotation.y = -0.32
  r.add(wreck)

  // Twisted beam pile + barrels + stacked plates.
  const pileMat = r.mat(0x7a5a48, { roughness: 0.8, metalness: 0.35 })
  for (let i = 0; i < 5; i++) {
    const beamMesh = box(0.16, 0.16, 2.2 + hash01(i, 2) * 0.8, pileMat, -2.9 + hash01(i, 4) * 0.8, G + 0.15 + i * 0.12, 1.7 + hash01(i, 8) * 0.7)
    beamMesh.rotation.set(hash01(i, 1) * 0.5, hash01(i, 3) * 3, hash01(i, 5) * 0.4)
    r.add(beamMesh)
  }
  const yb = barrel(r, 0x7a4a34)
  yb.position.set(-3.6, G, 2.7)
  r.add(yb)
  for (let i = 0; i < 4; i++) {
    const plate = box(1.5, 0.08, 1.0, r.mat(0x829692, { metalness: 0.6, roughness: 0.5 }), 3.5, G + 0.06 + i * 0.09, 2.4)
    plate.rotation.y = 0.15 + i * 0.05
    r.add(plate)
  }
  const yc = crate(r, 1.1, 0.8, 0.8, 0xc48b59)
  yc.position.set(-4.0, G, -1.8)
  r.add(yc)

  // Manifest board.
  r.add(box(0.12, 1.5, 0.12, darkSteel, -4.4, G + 0.75, 2.0))
  r.add(box(1.1, 0.7, 0.1, r.mat(0x584354, { roughness: 0.7 }), -4.4, G + 1.5, 2.0))
  r.add(box(0.8, 0.08, 0.05, warnMat, -4.4, G + 1.62, 2.06))

  r.anchor('label', 0, 6.7, 0)
}

function buildNursery(r: Rig): void {
  const G = groundPad(r, 9.0, 7.0, 0x4d3f33, 0x4f6b4f)

  // Main barrel greenhouse.
  const gh = greenhouseFrame(r, 4.8, 3.2, 0.55)
  gh.position.set(-0.8, G, -0.8)
  r.add(gh)

  // Interior planter rows + crops (visible through the glass).
  const planterMat = r.mat(0x54402f, { roughness: 1 })
  for (const z of [-1.55, -0.15]) {
    r.add(box(3.8, 0.34, 0.55, planterMat, -0.8, G + 0.17, z))
    r.add(box(3.6, 0.08, 0.45, r.mat(0x33291f, { roughness: 1 }), -0.8, G + 0.36, z))
    for (let i = 0; i < 7; i++) {
      const p = leafPlant(r, 0.55 + hash01(i, z * 10) * 0.25, i % 2 ? 0x5da06b : 0x4f8a5b)
      p.position.set(-2.4 + i * 0.55, G + 0.38, z)
      r.add(p)
    }
  }
  // Grow-light strips under the barrel crown.
  const growMat = r.glow(0x9dffc8, 1.8, 2.4, 0.2)
  for (const z of [-1.4, -0.2]) r.add(box(3.6, 0.06, 0.12, growMat, -0.8, G + 2.05, z))

  // Airlock vestibule + glowing door.
  r.add(box(1.35, 2.0, 1.0, r.mat(0x36564f, { roughness: 0.7, metalness: 0.2 }), -0.8, G + 1.0, 1.35))
  r.add(box(0.85, 1.65, 0.08, r.mat(0x27423c, { roughness: 0.6 }), -0.8, G + 0.83, 1.88))
  const doorGlow = r.glow(0x7fe3c8, 2.0, 2.0, 0.3)
  r.add(box(0.1, 1.2, 0.05, doorGlow, -0.8, G + 0.9, 1.93))
  r.anchor('door', -0.8, G + 1.0, 1.95)

  // Exterior raised planters with big overgrown plants.
  const ext: Array<[number, number, number]> = [
    [-3.5, 2.3, 1.2],
    [0.9, 2.5, 1.4],
    [3.4, 1.4, 1.1],
  ]
  for (const [x, z, s] of ext) {
    r.add(box(1.7 * s, 0.5, 0.85 * s, r.mat(0x6b5140, { roughness: 0.95 }), x, G + 0.25, z))
    for (let i = 0; i < 3; i++) {
      const p = leafPlant(r, 0.9 + hash01(x * 3 + i, z) * 0.5, 0x5da06b)
      p.position.set(x - 0.5 * s + i * 0.5 * s, G + 0.5, z)
      r.add(p)
    }
  }

  // Small propagation dome + water barrel.
  const domeBase = cyl(0.95, 0.95, 0.45, 18, r.mat(0x556e66, { roughness: 0.8 }), 2.9, G + 0.22, -2.2)
  r.add(domeBase)
  const dome = glassDome(r, 0.95, 0xbfe8e0, 0x46695f, 6)
  dome.position.set(2.9, G + 0.45, -2.2)
  r.add(dome)
  const wb = barrel(r, 0x4a6b78)
  wb.position.set(-3.7, G, -2.3)
  r.add(wb)

  // Vines climbing the front ribs.
  const vineMat = r.mat(0x3c6b46, { roughness: 0.9 })
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 0.9
    const vine = cyl(0.03, 0.045, 1.5 + hash01(i, 9) * 0.5, 6, vineMat, x, G + 1.1, 0.82)
    vine.rotation.z = (hash01(i, 2) - 0.5) * 0.2
    r.add(vine)
    for (let k = 0; k < 3; k++) {
      r.add(sphere(0.12, r.mat(0x6fae72, { roughness: 0.85 }), x + (k - 1) * 0.12, G + 0.6 + k * 0.45, 0.86, 7, 5))
    }
  }

  // Warm grow lamp by the airlock.
  const lamp = lampPost(r, { h: 2.3, color: ACCENT.nursery, intensity: 1.9 })
  lamp.group.position.set(1.3, G, 2.7)
  r.add(lamp.group)
  r.setAnchor('glow', lamp.anchor)

  r.anchor('label', -0.4, 3.7, -0.4)
}

function buildTide(r: Rig): void {
  // Stilted pier deck.
  const deckY = 1.2
  const deck = stiltDeck(r, 8.6, 2.7, deckY, 0x7a6250, 0x4c3d33)
  deck.position.set(0, 0, 1.1)
  r.add(deck)
  const deckTop = deckY + 0.1

  // Pier railings (front + ends, with an opening at the ladder).
  const railMat = r.mat(0x5a4636, { roughness: 0.85 })
  r.add(box(3.2, 0.08, 0.08, railMat, -2.6, deckTop + 0.75, 2.42))
  r.add(box(2.2, 0.08, 0.08, railMat, 2.9, deckTop + 0.75, 2.42))
  for (const x of [-4.1, -1.1, 1.8, 4.0]) r.add(box(0.08, 0.75, 0.08, railMat, x, deckTop + 0.38, 2.42))

  // Listening hut on the deck.
  const hx = -0.9
  const hz = 0.55
  r.add(box(4.4, 2.1, 1.9, r.mat(0x526c78, { roughness: 0.82 }), hx, deckTop + 1.05, hz))
  // Ribbed wall strips.
  const ribMat = r.mat(0x5c7883, { roughness: 0.75 })
  for (let i = 0; i < 8; i++) {
    r.add(box(0.07, 2.0, 0.06, ribMat, hx - 1.9 + i * 0.55, deckTop + 1.05, hz + 0.97))
  }
  r.add(box(4.7, 0.2, 2.2, r.mat(0x3c4a55, { roughness: 0.65, metalness: 0.2 }), hx, deckTop + 2.2, hz))
  // Big receiver window.
  const winMat = r.glow(0x89d8e7, 1.5, 1.8, 0.2)
  r.add(box(2.7, 0.95, 0.1, r.mat(0x2c3e48, { roughness: 0.5 }), hx - 0.3, deckTop + 1.35, hz + 0.98))
  r.add(box(2.45, 0.72, 0.06, winMat, hx - 0.3, deckTop + 1.35, hz + 1.04))
  r.add(box(0.08, 0.72, 0.08, r.mat(0x2c3e48), hx - 0.3, deckTop + 1.35, hz + 1.08))
  // Door.
  r.add(box(0.78, 1.7, 0.1, r.mat(0x37475a, { roughness: 0.6 }), hx + 1.65, deckTop + 0.85, hz + 0.98))
  r.anchor('door', hx + 1.65, deckTop + 1.0, hz + 1.05)

  // Roof mast + dipole array + small dish.
  const mastMat = r.mat(0x9aa7b5, { metalness: 0.8, roughness: 0.35 })
  r.add(cyl(0.05, 0.08, 2.3, 8, mastMat, hx - 1.6, deckTop + 3.3, hz - 0.3))
  for (let i = 0; i < 4; i++) {
    const y = deckTop + 2.7 + i * 0.42
    const w = 1.5 - i * 0.22
    r.add(beam([hx - 1.6 - w / 2, y, hz - 0.3], [hx - 1.6 + w / 2, y + 0.12, hz - 0.3], 0.03, mastMat, 6))
  }
  const dish = sphere(0.42, r.mat(0xc2dfc5, { metalness: 0.4, roughness: 0.4 }), hx + 1.2, deckTop + 2.7, hz - 0.4, 16, 8, 0, Math.PI / 2)
  dish.rotation.x = -0.9
  r.add(dish)

  // Receiver horn on a tripod at the deck front-right.
  const horn = new THREE.Group()
  horn.add(cyl(0.05, 0.05, 1.1, 6, mastMat, 0, 0.55, 0))
  horn.add(cone(0.42, 0.8, 16, r.mat(0x79a9ad, { metalness: 0.5, roughness: 0.4 }), 0, 1.25, 0))
  horn.children[1].rotation.x = Math.PI / 2.4
  horn.add(sphere(0.1, r.glow(ACCENT.tide, 2.2, 2.4, 0.3), 0, 1.05, 0.28, 10, 7))
  horn.position.set(2.9, deckTop, 1.7)
  r.add(horn)

  // Ladder down the front.
  const ladderMat = r.mat(0x8a7a68, { metalness: 0.5, roughness: 0.5 })
  for (const x of [-3.7, -3.25]) r.add(box(0.06, 1.5, 0.06, ladderMat, x, 0.75, 2.5))
  for (let i = 0; i < 5; i++) r.add(box(0.5, 0.05, 0.05, ladderMat, -3.475, 0.2 + i * 0.3, 2.5))

  // Mooring bollards + rope coil + locker + crates.
  for (const x of [-3.9, 3.9]) {
    r.add(cyl(0.12, 0.16, 0.45, 10, r.mat(0x39415a, { metalness: 0.7, roughness: 0.4 }), x, deckTop + 0.22, 2.2))
  }
  const coil = torus(0.38, 0.09, r.mat(0xb09a6a, { roughness: 0.95 }), 3.3, deckTop + 0.08, 1.2)
  coil.rotation.x = Math.PI / 2
  r.add(coil)
  r.add(box(1.0, 0.7, 0.6, r.mat(0x84a0a8, { roughness: 0.8 }), 3.4, deckTop + 0.35, 0.2))
  const tc = crate(r, 0.8, 0.6, 0.6, 0x84a0a8)
  tc.position.set(-3.6, deckTop, 0.4)
  r.add(tc)

  // Two pier lamps; right-front is the glow anchor.
  const lampA = lampPost(r, { h: 1.9, color: ACCENT.tide, intensity: 2.0 })
  lampA.group.position.set(-3.9, deckTop, 2.1)
  r.add(lampA.group)
  const lampB = lampPost(r, { h: 1.9, color: ACCENT.tide, intensity: 2.0 })
  lampB.group.position.set(3.9, deckTop, 2.1)
  r.add(lampB.group)
  r.setAnchor('glow', lampB.anchor)

  // Shore rocks at the stilt bases.
  const rockMat = r.mat(0x6b6258, { roughness: 1 })
  for (let i = 0; i < 5; i++) {
    const rock = sphere(0.3 + hash01(i, 4) * 0.25, rockMat, -3 + i * 1.5, 0.15, 2.9 + hash01(i, 8) * 0.5, 8, 6)
    rock.scale.y = 0.6
    r.add(rock)
  }

  r.anchor('label', -0.6, 6.1, 0.4)
}

function buildSolarspur(r: Rig): void {
  const G = roundPad(r, 4.3, 0x6b5a48, 0x7d6a52, 24)
  // Radial inlay rings.
  const inlay = r.mat(0xc9a24e, { metalness: 0.6, roughness: 0.4 })
  for (const rad of [3.5, 2.1]) {
    const ring = torus(rad, 0.05, inlay, 0, G + 0.02, 0, Math.PI * 2, 8, 40)
    ring.rotation.x = Math.PI / 2
    r.add(ring)
  }

  const spireMat = r.mat(0xd8c8a8, { metalness: 0.55, roughness: 0.4 })
  const collarMat = r.mat(0x8a7a5a, { metalness: 0.7, roughness: 0.35 })
  const coreGlow = r.glow(ACCENT.solarspur, 2.6, 2.0, 0.3)

  const spire = (x: number, z: number, h: number, crownRot: number): void => {
    const g = new THREE.Group()
    g.add(cyl(0.5, 0.62, 0.5, 14, collarMat, 0, 0.25, 0))
    g.add(cyl(0.15, 0.34, h - 1.0, 14, spireMat, 0, 0.5 + (h - 1.0) / 2, 0))
    for (const y of [h * 0.35, h * 0.62]) {
      const collar = torus(0.24, 0.05, collarMat, 0, y, 0)
      collar.rotation.x = Math.PI / 2
      g.add(collar)
      const glowRing = torus(0.26, 0.035, coreGlow, 0, y + 0.12, 0)
      glowRing.rotation.x = Math.PI / 2
      g.add(glowRing)
    }
    // Rotating solar crown with four tilted wings.
    const crown = new THREE.Group()
    crown.position.y = h - 0.35
    const hub = sphere(0.24, collarMat, 0, 0, 0, 14, 9)
    crown.add(hub)
    for (let i = 0; i < 4; i++) {
      const wing = new THREE.Group()
      const panel = solarPanel(r, 1.15, 0.62)
      panel.rotation.x = -0.5
      panel.position.set(0.62, 0.18, 0)
      wing.add(panel)
      wing.rotation.y = (i / 4) * Math.PI * 2
      crown.add(wing)
    }
    crown.rotation.y = crownRot
    r.spin(crown, 0.12 + (x > 0 ? 0.03 : 0), 'y')
    g.add(crown)
    g.position.set(x, G, z)
    r.add(g)
  }

  spire(-2.3, -1.5, 6.4, 0.2)
  spire(2.3, -1.5, 7.1, 1.1)
  spire(0, 1.3, 5.7, 2.0)
  r.anchor('glow', 2.3, G + 6.9, -1.5)
  r.anchor('beacon', 2.3, G + 7.1, -1.5)

  // Central control pylon with a gold core.
  r.add(cyl(0.55, 0.7, 0.5, 14, collarMat, 0, G + 0.25, 0))
  r.add(cyl(0.34, 0.42, 1.5, 14, spireMat, 0, G + 1.25, 0))
  r.add(cyl(0.2, 0.2, 1.0, 12, coreGlow, 0, G + 1.3, 0))
  r.add(cone(0.42, 0.5, 14, collarMat, 0, G + 2.25, 0))

  // Front ground rack of three panels.
  const rack = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    const p = solarPanel(r, 1.5, 1.05)
    p.position.set(-1.7 + i * 1.7, 0.75, 0)
    p.rotation.x = -0.55
    rack.add(p)
    rack.add(box(0.1, 0.7, 0.1, collarMat, -1.7 + i * 1.7, 0.35, 0.25))
  }
  rack.position.set(0, G, 3.1)
  r.add(rack)

  // Inverter cabinets + conduit.
  for (const x of [-1.3, 1.3]) {
    r.add(box(0.9, 1.2, 0.6, r.mat(0x5a5648, { metalness: 0.4, roughness: 0.55 }), x, G + 0.6, -3.3))
    r.add(box(0.5, 0.12, 0.05, coreGlow, x, G + 0.95, -2.98))
    r.add(beam([x, G + 0.15, -3.0], [x * 0.4, G + 0.15, -1.8], 0.05, collarMat, 6))
  }

  r.anchor('label', 0, 8.3, 0)
}

function buildRootvault(r: Rig): void {
  const G = groundPad(r, 9.4, 7.4, 0x43382e, 0x4c5a42)

  // Buried concrete vault.
  r.add(box(5.8, 2.0, 3.5, r.mat(0x6b655c, { roughness: 0.95 }), 0, G + 1.0, -0.7))
  r.add(box(6.0, 0.18, 3.7, r.mat(0x57524b, { roughness: 0.9 }), 0, G + 2.05, -0.7))

  // Earth berms piled around the sides and back.
  const bermMat = r.mat(0x4a3b2c, { roughness: 1 })
  const mossMat = r.mat(0x46604a, { roughness: 1 })
  const berms: Array<[number, number, number, number, number, number]> = [
    [-2.9, 0.5, -1.5, 1.7, 0.8, 1.3],
    [2.9, 0.5, -1.5, 1.7, 0.8, 1.3],
    [0, 0.6, -2.7, 2.6, 0.9, 1.2],
    [-3.1, 0.35, 0.4, 1.2, 0.6, 1.0],
    [3.1, 0.35, 0.4, 1.2, 0.6, 1.0],
  ]
  for (const [x, y, z, sx, sy, sz] of berms) {
    const berm = sphere(1, bermMat, x, G + y, z, 16, 10)
    berm.scale.set(sx, sy, sz)
    r.add(berm)
    const moss = sphere(1, mossMat, x, G + y + sy * 0.55, z, 14, 8)
    moss.scale.set(sx * 0.8, sy * 0.35, sz * 0.8)
    r.add(moss)
  }

  // Grand glass greenhouse barrel over the vault roof.
  const barrel = barrelGlass(r, 4.4, 1.7, 7)
  barrel.position.set(0, G + 2.1, -0.7)
  r.add(barrel)
  for (const x of [-1.6, 0, 1.6]) {
    r.add(box(2.6, 0.3, 0.5, r.mat(0x3a2f24, { roughness: 1 }), x, G + 2.3, -0.7))
    for (let i = 0; i < 4; i++) {
      const p = leafPlant(r, 0.5, 0x5da06b)
      p.position.set(x - 0.9 + i * 0.6, G + 2.45, -0.7)
      r.add(p)
    }
  }

  // Arched vault entrance with heavy door + glowing seal.
  const archMat = r.mat(0x7d766c, { roughness: 0.9 })
  for (const sx of [-1, 1]) r.add(box(0.5, 2.0, 0.7, archMat, sx * 1.05, G + 1.0, 1.25))
  const arch = torus(1.05, 0.24, archMat, 0, G + 2.0, 1.25, Math.PI, 10, 24)
  r.add(arch)
  r.add(box(1.7, 1.9, 0.2, r.mat(0x46525c, { metalness: 0.55, roughness: 0.5 }), 0, G + 0.95, 1.28))
  const sealMat = r.glow(ACCENT.rootvault, 2.2, 1.8, 0.3)
  r.add(box(1.5, 0.07, 0.05, sealMat, 0, G + 1.82, 1.4))
  r.add(box(0.07, 1.7, 0.05, sealMat, -0.78, G + 0.95, 1.4))
  r.add(box(0.07, 1.7, 0.05, sealMat, 0.78, G + 0.95, 1.4))
  const wheel = torus(0.22, 0.04, r.mat(0xc9814c, { metalness: 0.7, roughness: 0.35 }), 0, G + 1.05, 1.42)
  r.add(wheel)
  r.anchor('door', 0, G + 1.2, 1.5)
  r.anchor('glow', 0, G + 1.5, 1.45)

  // Old irrigation arch to the west + pipe run.
  for (const sx of [-1, 1]) r.add(box(0.3, 1.3, 0.4, archMat, -3.5 + sx * 0.55, G + 0.65, 1.7))
  const irrArch = torus(0.55, 0.16, archMat, -3.5, G + 1.3, 1.7, Math.PI, 8, 18)
  r.add(irrArch)
  r.add(beam([-3.0, G + 0.5, 1.7], [-2.2, G + 0.5, 1.3], 0.09, r.mat(0x5a6b66, { metalness: 0.5, roughness: 0.5 }), 8))

  // Exposed roots spilling over the front berm.
  const rootMat = r.mat(0x5b3a26, { roughness: 1 })
  const rootCurves: Array<Array<V3>> = [
    [[-1.6, G + 2.0, 0.7], [-2.2, G + 1.2, 1.5], [-2.7, G + 0.4, 2.5], [-2.5, G + 0.1, 3.1]],
    [[0.9, G + 2.0, 0.8], [1.4, G + 1.1, 1.7], [1.9, G + 0.35, 2.6]],
    [[2.0, G + 1.9, 0.4], [2.7, G + 1.0, 1.2], [3.2, G + 0.3, 2.0]],
  ]
  for (const pts of rootCurves) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])))
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.11, 7, false), rootMat)
    r.add(tube)
  }

  // Vent stacks.
  for (const x of [-2.2, 2.2]) {
    r.add(cyl(0.16, 0.2, 0.9, 10, r.mat(0x57524b, { metalness: 0.4, roughness: 0.6 }), x, G + 2.5, -1.8))
    r.add(cyl(0.26, 0.26, 0.1, 10, r.mat(0x3f3b36), x, G + 2.98, -1.8))
  }

  // Glowing root-flora planters by the door.
  for (const x of [-1.7, 1.7]) {
    r.add(box(0.9, 0.4, 0.6, r.mat(0x54402f, { roughness: 1 }), x, G + 0.2, 2.3))
    const plant = leafPlant(r, 0.8, 0x4f8a5b)
    plant.position.set(x, G + 0.4, 2.3)
    r.add(plant)
    r.add(sphere(0.09, sealMat, x, G + 1.05, 2.3, 8, 6))
  }

  r.anchor('label', 0, 4.9, -0.4)
}

function buildSporeloom(r: Rig): void {
  const G = groundPad(r, 9.6, 7.4, 0x3a352c, 0x46593f)

  // Three staggered terraces.
  const terraceMat = r.mat(0x46584f, { roughness: 0.95 })
  const soilMat = r.mat(0x2c3a34, { roughness: 1 })
  const edgeGlow = r.glow(ACCENT.sporeloom, 1.5, 2.2, 0.35)
  const terraces: Array<[number, number, number, number]> = [
    [-2.3, 1.5, 7.8, 1.5],
    [-0.45, 1.0, 8.4, 1.4],
    [1.35, 0.55, 7.4, 1.3],
  ]
  for (const [z, h, w, d] of terraces) {
    r.add(box(w, h, d, terraceMat, 0, G + h / 2, z))
    r.add(box(w - 0.2, 0.12, d - 0.2, soilMat, 0, G + h + 0.04, z))
    for (let x = -w / 2 + 0.5; x < w / 2 - 0.3; x += 0.85) {
      r.add(box(0.12, 0.1, 0.06, edgeGlow, x, G + h * 0.55, z + d / 2 + 0.02))
    }
  }

  // Giant fungal stalks + caps around and behind the terraces.
  const stalkMat = r.mat(0xcfd8c0, { roughness: 0.8 })
  const capMats = [0x5d8064, 0x6f8f70, 0x557a66].map(c => r.mat(c, { roughness: 0.65 }))
  const gillMat = r.glow(0xa9dfa5, 1.5, 1.7, 0.3)
  const fungi: Array<[number, number, number, number]> = [
    [-3.3, -2.7, 4.1, 1.25],
    [-1.4, -3.1, 4.9, 1.45],
    [0.7, -2.8, 3.7, 1.05],
    [2.7, -3.0, 4.5, 1.3],
    [3.5, -0.9, 3.1, 0.95],
    [-3.7, -0.7, 2.7, 0.85],
  ]
  const capSpotGeo = new THREE.SphereGeometry(0.09, 7, 5)
  fungi.forEach(([x, z, h, capR], idx) => {
    const fg = new THREE.Group()
    fg.add(cyl(0.14, 0.3, h, 10, stalkMat, 0, h / 2, 0))
    const cap = sphere(capR, capMats[idx % capMats.length], 0, h, 0, 20, 10, 0, Math.PI / 2)
    cap.scale.y = 0.62
    fg.add(cap)
    const gill = cyl(capR * 0.82, capR * 0.9, 0.1, 18, gillMat, 0, h - 0.04, 0)
    fg.add(gill)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + idx
      const spot = new THREE.Mesh(capSpotGeo, gillMat)
      spot.position.set(Math.cos(a) * capR * 0.55, h + capR * 0.32, Math.sin(a) * capR * 0.55)
      fg.add(spot)
    }
    fg.position.set(x, G, z)
    r.add(fg)
  })

  // The fungal loom: timber frame, warp/weft threads and glowing spore pods.
  const loom = new THREE.Group()
  const wood = r.mat(0x6b5140, { roughness: 0.9 })
  loom.add(box(0.18, 2.7, 0.18, wood, -1.2, 1.35, 0))
  loom.add(box(0.18, 2.7, 0.18, wood, 1.2, 1.35, 0))
  loom.add(box(2.7, 0.18, 0.18, wood, 0, 2.65, 0))
  loom.add(box(2.7, 0.14, 0.14, wood, 0, 0.35, 0))
  const threadMat = r.mat(0xd8e8c8, { roughness: 0.7 })
  for (let i = 0; i < 8; i++) {
    const x = -1.0 + i * 0.285
    loom.add(box(0.025, 2.2, 0.025, threadMat, x, 1.5, 0))
  }
  for (let i = 0; i < 5; i++) {
    loom.add(box(2.2, 0.025, 0.025, threadMat, 0, 0.7 + i * 0.42, 0.02))
  }
  const podMat = r.glow(0xc8f2a3, 2.4, 2.6, 0.4)
  for (let i = 0; i < 6; i++) {
    const x = -0.85 + (i % 3) * 0.85
    const y = 0.9 + Math.floor(i / 3) * 0.85
    loom.add(cyl(0.015, 0.015, 0.3, 5, threadMat, x, y + 0.2, 0))
    loom.add(sphere(0.11, podMat, x, y, 0, 10, 7))
  }
  loom.position.set(0, G, 2.85)
  r.add(loom)
  r.anchor('glow', 0, G + 1.7, 2.85)

  // Mushroom clusters scattered on the terraces and floor.
  const spots: Array<[number, number, number, number]> = [
    [-2.6, 1.55, -2.3, 1.0],
    [2.4, 1.55, -2.2, 0.9],
    [-1.8, 1.05, -0.4, 0.8],
    [1.9, 1.05, -0.5, 1.1],
    [-2.8, 0.6, 1.3, 0.9],
    [2.7, 0.6, 1.4, 0.85],
    [-3.9, 0, 2.6, 1.0],
    [3.9, 0, 2.5, 0.95],
  ]
  for (const [x, y, z, s] of spots) {
    const m = mushroomCluster(r, s, 0x6f8f70)
    m.position.set(x, G + y, z)
    r.add(m)
  }

  // Irrigation console on the middle terrace.
  r.add(box(0.8, 0.7, 0.5, r.mat(0x5a7565, { roughness: 0.7 }), 2.6, G + 1.0 + 0.35, -0.45))
  r.add(box(0.55, 0.28, 0.05, edgeGlow, 2.6, G + 1.45, -0.18))

  r.anchor('label', 0, 7.1, -0.6)
}

function buildReefpost(r: Rig): void {
  const deckY = 2.35
  const platform = reefPlatform(r, 3.0, deckY)
  r.add(platform)
  const deckTop = deckY + 0.13

  // Central lamp tower.
  const tower = latticeTower(r, { height: 3.5, baseHalf: 0.62, topHalf: 0.26, levels: 4, radius: 0.05 })
  tower.position.set(0, deckTop, -0.5)
  r.add(tower)

  // Rotating lamp head: housing, big teal lens, guard bars, cap.
  const head = new THREE.Group()
  const housing = r.mat(0x46525c, { metalness: 0.6, roughness: 0.45 })
  head.add(cyl(0.5, 0.56, 0.3, 14, housing, 0, 0.15, 0))
  const lensMat = r.glow(ACCENT.reefpost, 3.0, 1.6, 0.25)
  head.add(cyl(0.4, 0.4, 0.72, 18, lensMat, 0, 0.62, 0))
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    head.add(box(0.06, 0.78, 0.06, housing, Math.cos(a) * 0.44, 0.62, Math.sin(a) * 0.44))
  }
  head.add(cone(0.56, 0.42, 14, housing, 0, 1.18, 0))
  head.add(sphere(0.1, lensMat, 0, 1.45, 0, 10, 7))
  head.position.set(0, deckTop + 3.5, -0.5)
  r.add(head)
  r.spin(head, 0.55, 'y')
  r.anchor('glow', 0, deckTop + 4.1, -0.5)
  r.anchor('beacon', 0, deckTop + 4.9, -0.5)

  // Winch drum + supports.
  const winch = new THREE.Group()
  winch.add(box(0.12, 0.7, 0.5, housing, -0.45, 0.35, 0))
  winch.add(box(0.12, 0.7, 0.5, housing, 0.45, 0.35, 0))
  const drum = cyl(0.32, 0.32, 0.8, 14, r.mat(0x8a6a44, { roughness: 0.8 }), 0, 0.5, 0)
  drum.rotation.z = Math.PI / 2
  winch.add(drum)
  winch.add(beam([0.5, 0.5, 0], [0.75, 0.75, 0], 0.04, housing, 6))
  winch.position.set(1.5, deckTop, 0.9)
  r.add(winch)

  // Bollards, rope coil, locker.
  for (const x of [-1.6, 1.6]) {
    r.add(cyl(0.12, 0.17, 0.5, 10, housing, x, deckTop + 0.25, 1.9))
  }
  const coil = torus(0.42, 0.1, r.mat(0xb09a6a, { roughness: 0.95 }), -1.4, deckTop + 0.1, 1.2)
  coil.rotation.x = Math.PI / 2
  r.add(coil)
  r.add(box(1.0, 0.75, 0.65, r.mat(0x5a6a72, { roughness: 0.7, metalness: 0.25 }), -1.7, deckTop + 0.38, -0.9))

  // Small solar panel + battery box.
  const sp = solarPanel(r, 1.3, 0.85)
  sp.position.set(-1.9, deckTop + 0.9, 0.6)
  sp.rotation.set(-0.5, 0.5, 0)
  r.add(sp)
  r.add(box(0.7, 0.8, 0.5, housing, -1.9, deckTop + 0.4, 0.6))

  // Deck rail lamps.
  for (const x of [-2.2, 2.2]) {
    const lamp = lampPost(r, { h: 1.3, color: ACCENT.reefpost, intensity: 1.7 })
    lamp.group.position.set(x, deckTop, -1.7)
    r.add(lamp.group)
  }

  // Ladder to the water.
  for (const x of [2.35, 2.75]) r.add(box(0.06, 2.2, 0.06, housing, x, 1.1, 2.55))
  for (let i = 0; i < 7; i++) r.add(box(0.46, 0.05, 0.05, housing, 2.55, 0.25 + i * 0.3, 2.55))

  // Moored skiff hull alongside.
  const skiff = new THREE.Group()
  const skiffHull = new THREE.Mesh(hullGeometry(2.7, 1.15, 0.5), r.mat(0x7a5a44, { roughness: 0.85 }))
  skiffHull.position.y = 0.5
  skiff.add(skiffHull)
  skiff.add(box(1.9, 0.07, 0.7, r.mat(0x9a7a58, { roughness: 0.85 }), -0.1, 0.52, 0))
  skiff.add(box(0.1, 0.5, 0.1, housing, -0.9, 0.8, 0))
  skiff.position.set(3.7, 0.15, 0.9)
  skiff.rotation.y = 0.55
  r.add(skiff)
  r.add(beam([2.0, deckTop + 0.2, 1.9], [3.3, 0.7, 1.5], 0.03, r.mat(0xb09a6a, { roughness: 1 }), 6))

  r.anchor('label', 0, 8.1, -0.5)
}

function buildTidewell(r: Rig): void {
  const G = roundPad(r, 3.8, 0x46586a, 0x637986, 8)

  // Central tidal well: dark shaft + stone rim.
  r.add(cyl(1.15, 1.15, 0.12, 22, r.mat(0x12283a, { roughness: 0.4, metalness: 0.2 }), 0, G + 0.02, 0.7))
  const wellRim = torus(1.18, 0.13, r.mat(0x89a9ad, { roughness: 0.7 }), 0, G + 0.1, 0.7, Math.PI * 2, 10, 30)
  wellRim.rotation.x = Math.PI / 2
  r.add(wellRim)

  // Machinery house behind the well.
  const hz = -1.7
  r.add(box(3.4, 2.0, 1.9, r.mat(0x526b78, { roughness: 0.82 }), 0, G + 1.0, hz))
  r.add(box(3.7, 0.2, 2.2, r.mat(0x37475a, { roughness: 0.6, metalness: 0.25 }), 0, G + 2.1, hz))
  // Front control panel with gauges + screen.
  r.add(box(1.5, 1.05, 0.12, r.mat(0x33465a, { roughness: 0.55, metalness: 0.3 }), 0, G + 1.25, hz + 0.98))
  const screenMat = r.glow(ACCENT.tidewell, 2.0, 2.2, 0.3)
  r.add(box(0.9, 0.42, 0.06, screenMat, 0, G + 1.45, hz + 1.05))
  for (const x of [-0.45, 0.45]) {
    const gauge = cyl(0.14, 0.14, 0.06, 14, r.mat(0xd8e4e8, { roughness: 0.4 }), x, G + 0.95, hz + 1.06)
    gauge.rotation.x = Math.PI / 2
    r.add(gauge)
  }
  // Side door.
  r.add(box(0.1, 1.6, 0.8, r.mat(0x37475a, { roughness: 0.6 }), 1.72, G + 0.8, hz))
  r.anchor('door', 1.8, G + 1.0, hz)

  // Four tall columns framing house and well.
  const colMat = r.mat(0x7c8f95, { roughness: 0.7, metalness: 0.2 })
  for (const [x, z] of [[-2.1, -0.5], [2.1, -0.5], [-2.1, -2.7], [2.1, -2.7]] as Array<[number, number]>) {
    r.add(cyl(0.17, 0.22, 3.5, 12, colMat, x, G + 1.75, z))
    r.add(box(0.5, 0.18, 0.5, colMat, x, G + 3.55, z))
    r.add(box(0.46, 0.16, 0.46, colMat, x, G + 0.08, z))
  }

  // Signature prismatic receiver lens on its fork mount.
  const lensRig = new THREE.Group()
  lensRig.add(cyl(0.32, 0.42, 0.9, 14, colMat, 0, 0.45, 0))
  lensRig.add(box(0.12, 1.1, 0.12, colMat, -0.55, 1.2, 0))
  lensRig.add(box(0.12, 1.1, 0.12, colMat, 0.55, 1.2, 0))
  const prismMat = r.glow(ACCENT.tidewell, 2.8, 1.4, 0.3)
  const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), prismMat)
  prism.scale.set(1, 1.3, 0.42)
  prism.position.y = 1.95
  lensRig.add(prism)
  const lensRing = torus(1.0, 0.06, r.mat(0x9de6e2, { metalness: 0.6, roughness: 0.3 }), 0, 1.95, 0)
  lensRig.add(lensRing)
  lensRig.position.set(0, G, 2.2)
  r.add(lensRig)
  r.spin(prism, 0.35, 'y')
  r.anchor('glow', 0, G + 2.0, 2.2)

  // Two pump units flanking the well.
  for (const sx of [-1, 1]) {
    const px = sx * 2.4
    r.add(box(0.95, 0.8, 0.7, r.mat(0x637986, { metalness: 0.4, roughness: 0.55 }), px, G + 0.4, 1.1))
    const fly = torus(0.38, 0.07, r.mat(0x39415a, { metalness: 0.7, roughness: 0.35 }), px, G + 0.95, 1.48)
    r.add(fly)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2
      r.add(beam([px, G + 0.95, 1.48], [px + Math.cos(a) * 0.34, G + 0.95 + Math.sin(a) * 0.34, 1.48], 0.025, colMat, 5))
    }
    r.add(beam([px, G + 0.3, 0.8], [sx * 1.1, G + 0.2, 0.75], 0.09, colMat, 8))
  }

  // Roof antenna with tip light.
  r.add(cyl(0.04, 0.07, 2.4, 8, colMat, -1.2, G + 3.3, hz - 0.4))
  const tipMat = r.glow(0xd4f6ff, 2.6, 3.4, 0.5)
  r.add(sphere(0.11, tipMat, -1.2, G + 4.55, hz - 0.4, 10, 7))

  // Two small lens posts at the front corners.
  for (const sx of [-1, 1]) {
    r.add(cyl(0.07, 0.1, 1.0, 8, colMat, sx * 2.9, G + 0.5, 2.5))
    const small = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), screenMat)
    small.position.set(sx * 2.9, G + 1.15, 2.5)
    r.add(small)
  }

  // Ground pipe run + crates.
  r.add(beam([-2.4, G + 0.12, 1.1], [-3.2, G + 0.12, -0.6], 0.08, colMat, 8))
  const tc = crate(r, 0.9, 0.7, 0.7, 0x6d91a6)
  tc.position.set(-2.9, G, -2.7)
  r.add(tc)
  const tc2 = crate(r, 0.7, 0.55, 0.6, 0x5a7d92)
  tc2.position.set(-2.1, G, -2.9)
  r.add(tc2)

  r.anchor('label', 0, 6.3, 0)
}

// ---------------------------------------------------------------------------
// Factory + registration.
// ---------------------------------------------------------------------------

type SiteBuilder = (ctx: ModelContext, desc: SiteModelDesc) => BuiltModel

const BUILDERS: Record<CoreSiteId, (r: Rig) => void> = {
  lantern: buildLantern,
  station: buildStation,
  signalhive: buildSignalhive,
  yard: buildYard,
  nursery: buildNursery,
  tide: buildTide,
  solarspur: buildSolarspur,
  rootvault: buildRootvault,
  sporeloom: buildSporeloom,
  reefpost: buildReefpost,
  tidewell: buildTidewell,
}

function resolveSiteId(desc: SiteModelDesc): CoreSiteId {
  for (const candidate of [desc.siteId, desc.kind]) {
    if (!candidate) continue
    if (isCoreSiteId(candidate)) return candidate
    if (candidate.startsWith('site:')) {
      const tail = candidate.slice('site:'.length)
      if (isCoreSiteId(tail)) return tail
    }
  }
  throw new Error(`sitesCore: unknown site id (not one of the 11 owned ids) in desc ${JSON.stringify({ siteId: desc.siteId, kind: desc.kind })}`)
}

/** Build one owned expedition site. Switches on desc.siteId (kind fallback). */
export function siteFactory(desc: SiteModelDesc, ctx: ModelContext): BuiltModel {
  const id = resolveSiteId(desc)
  const rig = new Rig(ctx, desc, id)
  BUILDERS[id](rig)
  if (!rig.anchors.glow) throw new Error(`sitesCore: site "${id}" missing required glow anchor`)
  if (!rig.anchors.label) throw new Error(`sitesCore: site "${id}" missing label anchor`)
  return rig.done()
}

for (const id of CORE_SITE_IDS) {
  // Per-kind wrapper guarantees resolution even when the caller passes only
  // the generic { kind: 'site' } descriptor through createModel('site:<id>').
  registerModel<SiteModelDesc>(`site:${id}`, (desc, ctx) =>
    siteFactory({ ...desc, siteId: desc.siteId ?? id }, ctx),
  )
}

// ---------------------------------------------------------------------------
// Layer: places all 11 sites at their SITES tile coordinates.
// ---------------------------------------------------------------------------

/**
 * Mount all 11 core/outer expedition sites as one world layer.
 * Coordinates: SITES[id] tile index -> world() pixels (x*16+8) -> pxToU.
 */
export function createCoreSitesLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'layer:expedition-sites-core'
  const models: BuiltModel[] = []

  for (const id of CORE_SITE_IDS) {
    const seed = siteSeed(`site:${id}`)
    const ctx: ModelContext = {
      quality: deps.quality,
      time: 0,
      seed,
      palette: deps.materials.palette,
      materials: deps.materials,
    }
    const desc: SiteModelDesc = { kind: 'expedition-site', siteId: id, seed }
    const model = siteFactory(desc, ctx)
    const pos = coreSitePosition(id)
    model.root.position.set(pos.x, pos.y, pos.z)
    model.root.name = `site-root:${id}`
    group.add(model.root)
    models.push(model)
  }

  return {
    group,
    update: (dt, time) => {
      for (const m of models) m.update?.(dt, time)
    },
    dispose: () => {
      for (const m of models) m.dispose?.()
      group.clear()
    },
  }
}
