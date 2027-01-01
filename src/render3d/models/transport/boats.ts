/**
 * Small boats and a wrecked dinghy — registered as `transport:boat`.
 *
 * Variants:
 *  - `dinghy`:  open outboard motor dinghy,
 *  - `rowboat`: double-ended wooden rowboat with thwarts and oars,
 *  - `wreck`:   storm-wrecked dinghy with a snapped mast and broken thwart.
 *
 * Hulls are custom station-lofted BufferGeometry (no canvas, no external
 * assets). The layer places these on the coast via data/world terrain scan;
 * the expedition lane owns the large named barges / longboat / galley.
 */
import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuiltModel, ModelContext, ModelFactory } from '../../contracts'
import { hash01 } from '../../coords'

export const BOAT_VARIANTS = ['dinghy', 'rowboat', 'wreck'] as const
export type BoatVariant = (typeof BOAT_VARIANTS)[number]

export interface BoatDesc {
  variant?: string
  seed?: number
}

interface HullOptions {
  length: number
  width: number
  depth: number
  /** Half-width factor at the stern (0 = pointed, ~1 = transom). */
  stern?: number
  /** Half-width factor at the bow. */
  bow?: number
  stations?: number
}

/**
 * Loft an open hull from cross-section stations. Each section has five
 * points: port gunwale, port chine, keel, starboard chine, starboard gunwale.
 * The surface is DoubleSide so winding mistakes cannot hole the hull.
 */
export function createHullGeometry(opts: HullOptions): THREE.BufferGeometry {
  const { length, width, depth } = opts
  const stern = opts.stern ?? 0.9
  const bow = opts.bow ?? 0.04
  const N = opts.stations ?? 11
  const positions: number[] = []
  const indices: number[] = []

  const section = (t: number): Array<[number, number]> => {
    // Width profile: interpolate end fullness with a full midships body.
    const endFactor = t < 0.5
      ? stern + (1 - stern) * Math.sin((t / 0.5) * Math.PI * 0.5)
      : bow + (1 - bow) * Math.cos(((t - 0.5) / 0.5) * Math.PI * 0.5)
    const w = (width / 2) * Math.max(0.02, endFactor)
    const sheer = 0.12 * (2 * t - 1) * (2 * t - 1)
    const gun = depth + sheer
    const d = depth * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))))
    return [
      [-w, gun],
      [-w * 0.6, gun - d * 0.55],
      [0, gun - d],
      [w * 0.6, gun - d * 0.55],
      [w, gun],
    ]
  }

  for (let i = 0; i <= N; i++) {
    const t = i / N
    const x = -length / 2 + t * length
    for (const [z, y] of section(t)) positions.push(x, y, z)
  }

  const V = 5
  for (let i = 0; i < N; i++) {
    for (let b = 0; b < V - 1; b++) {
      const a = i * V + b
      const b0 = (i + 1) * V + b
      const c = (i + 1) * V + b + 1
      const d = i * V + b + 1
      indices.push(a, b0, c, a, c, d)
    }
  }

  // End caps (stern + bow), fanned around a centre point.
  for (const end of [0, N]) {
    const base = end * V
    const sec = section(end / N)
    const cx = -length / 2 + (end / N) * length
    const cy = sec.reduce((s, p) => s + p[1], 0) / V
    const centerIndex = positions.length / 3
    positions.push(cx, cy, 0)
    for (let b = 0; b < V; b++) {
      const next = (b + 1) % V
      if (end === 0) indices.push(centerIndex, base + next, base + b)
      else indices.push(centerIndex, base + b, base + next)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Curved gunwale rim tubes following both top edges. */
function addGunwales(root: THREE.Group, opts: HullOptions, mat: THREE.Material): void {
  const N = opts.stations ?? 11
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const endFactor = t < 0.5
        ? (opts.stern ?? 0.9) + (1 - (opts.stern ?? 0.9)) * Math.sin((t / 0.5) * Math.PI * 0.5)
        : (opts.bow ?? 0.04) + (1 - (opts.bow ?? 0.04)) * Math.cos(((t - 0.5) / 0.5) * Math.PI * 0.5)
      const w = (opts.width / 2) * Math.max(0.02, endFactor)
      const sheer = 0.12 * (2 * t - 1) * (2 * t - 1)
      const gun = opts.depth + sheer
      pts.push(new THREE.Vector3(-opts.length / 2 + t * opts.length, gun + 0.01, side * w))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.035, 7, false), mat)
    tube.castShadow = true
    root.add(tube)
  }
}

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
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function buildDinghy(ctx: ModelContext, wrecked: boolean): { root: THREE.Group; rig: THREE.Group; phase: number } {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = wrecked ? 'transport:boat:wreck' : 'transport:boat:dinghy'
  const rig = new THREE.Group()
  root.add(rig)

  const L = 1.9
  const W = 0.85
  const D = 0.42
  const hullMat = mats.colored(wrecked ? 0x6f6258 : 0x3f7f8e, {
    roughness: wrecked ? 0.92 : 0.68,
    metalness: 0.08,
    side: THREE.DoubleSide,
  })
  const rimMat = mats.colored(wrecked ? 0x4a4038 : 0xd3cbb8, { roughness: 0.8 })
  const woodMat = mats.colored(wrecked ? 0x5b4a3c : 0x9a6a44, { roughness: 0.85 })
  const darkMat = mats.colored(0x2c3346, { roughness: 0.5, metalness: 0.6 })

  const hull = new THREE.Mesh(createHullGeometry({ length: L, width: W, depth: D, stern: 0.95, bow: 0.04 }), hullMat)
  hull.castShadow = true
  hull.receiveShadow = true
  rig.add(hull)
  addGunwales(rig, { length: L, width: W, depth: D, stern: 0.95, bow: 0.04 }, rimMat)

  // Floorboards + thwarts.
  rig.add(box(L * 0.6, 0.05, W * 0.5, woodMat, -0.05, 0.17, 0))
  rig.add(box(0.2, 0.06, W * 0.66, woodMat, -0.35, 0.3, 0))
  if (!wrecked) {
    rig.add(box(0.2, 0.06, W * 0.66, woodMat, 0.42, 0.3, 0))
    rig.add(box(0.3, 0.06, W * 0.5, woodMat, L / 2 - 0.28, 0.32, 0))
  } else {
    // Broken, tilted thwart.
    const broken = box(0.2, 0.06, W * 0.55, woodMat, 0.12, 0.3, 0.05)
    broken.rotation.z = 0.55
    broken.rotation.y = 0.2
    rig.add(broken)
    // Snapped mast.
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.5, 9), woodMat)
    mast.position.set(0.28, 0.95, 0)
    mast.rotation.z = 0.55
    mast.rotation.x = 0.16
    mast.castShadow = true
    rig.add(mast)
    // Loose planks.
    for (let i = 0; i < 3; i++) {
      const plank = box(0.62, 0.04, 0.13, woodMat, -0.3 + i * 0.28, 0.24 + i * 0.02, (i - 1) * 0.16)
      plank.rotation.y = (i - 1) * 0.5
      plank.rotation.z = (i % 2 ? 0.08 : -0.06)
      rig.add(plank)
    }
    // Permanent storm list.
    rig.rotation.z = 0.16
    rig.rotation.x = -0.06
  }

  if (!wrecked) {
    // Outboard motor on the transom (stern = -X).
    rig.add(box(0.12, 0.22, 0.22, darkMat, -L / 2 + 0.02, 0.34, 0))
    const head = box(0.28, 0.28, 0.24, darkMat, -L / 2 - 0.14, 0.52, 0)
    rig.add(head)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 8), darkMat)
    shaft.position.set(-L / 2 - 0.14, 0.24, 0)
    rig.add(shaft)
    const propA = box(0.03, 0.18, 0.05, rimMat, -L / 2 - 0.14, 0.04, 0)
    const propB = box(0.03, 0.05, 0.18, rimMat, -L / 2 - 0.14, 0.04, 0)
    rig.add(propA, propB)
    // Bow eye.
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 16), darkMat)
    eye.position.set(L / 2 + 0.01, D + 0.08, 0)
    eye.rotation.y = Math.PI / 2
    rig.add(eye)
  }

  return { root, rig, phase: hash01(ctx.seed, 7) * Math.PI * 2 }
}

function buildRowboat(ctx: ModelContext): { root: THREE.Group; rig: THREE.Group; phase: number } {
  const mats = ctx.materials
  const root = new THREE.Group()
  root.name = 'transport:boat:rowboat'
  const rig = new THREE.Group()
  root.add(rig)

  const L = 2.3
  const W = 0.82
  const D = 0.4
  const hullMat = mats.colored(0x8a5a3b, { roughness: 0.82, metalness: 0.02, side: THREE.DoubleSide })
  const rimMat = mats.colored(0x5b3a26, { roughness: 0.85 })
  const woodMat = mats.colored(0xa06e46, { roughness: 0.8 })

  const hull = new THREE.Mesh(createHullGeometry({ length: L, width: W, depth: D, stern: 0.06, bow: 0.03 }), hullMat)
  hull.castShadow = true
  hull.receiveShadow = true
  rig.add(hull)
  addGunwales(rig, { length: L, width: W, depth: D, stern: 0.06, bow: 0.03 }, rimMat)

  rig.add(box(L * 0.66, 0.05, W * 0.46, woodMat, 0, 0.16, 0))
  for (const x of [-0.62, 0, 0.62]) {
    rig.add(box(0.22, 0.06, W * 0.72, woodMat, x, 0.3, 0))
  }
  // Two oars laid across the thwarts.
  for (const ox of [-0.3, 0.34]) {
    const oar = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.7, 8), rimMat)
    shaft.rotation.x = Math.PI / 2
    shaft.castShadow = true
    oar.add(shaft)
    const blade = box(0.13, 0.03, 0.42, woodMat, 0, 0, 0.95)
    oar.add(blade)
    oar.position.set(ox, 0.4, 0)
    oar.rotation.y = ox < 0 ? 0.12 : -0.1
    rig.add(oar)
  }
  // Oarlocks.
  for (const side of [-1, 1]) {
    const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), rimMat)
    lock.position.set(0, D + 0.06, side * (W / 2 - 0.04))
    rig.add(lock)
  }
  return { root, rig, phase: hash01(ctx.seed, 11) * Math.PI * 2 }
}

/** Build a boat of the given variant. */
export function createBoatModel(ctx: ModelContext, variant: BoatVariant = 'dinghy'): BuiltModel {
  const built = variant === 'rowboat'
    ? buildRowboat(ctx)
    : buildDinghy(ctx, variant === 'wreck')
  const { root, rig, phase } = built

  const label = new THREE.Object3D()
  label.name = 'boat-label'
  label.position.set(0, 1.2, 0)
  root.add(label)

  root.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })

  return {
    root,
    anchors: { label },
    update: (_dt, time) => {
      // Gentle moored bob/roll; wreck keeps its permanent list underneath.
      const bob = Math.sin(time * 1.25 + phase) * 0.035
      rig.position.y = bob
      if (variant === 'wreck') {
        rig.rotation.z = 0.16 + Math.sin(time * 0.8 + phase) * 0.012
        rig.rotation.x = -0.06 + Math.cos(time * 0.7 + phase) * 0.008
      } else {
        rig.rotation.z = Math.sin(time * 0.9 + phase) * 0.025
        rig.rotation.x = Math.cos(time * 0.7 + phase) * 0.015
      }
    },
    dispose: () => {
      root.traverse(o => {
        if (o instanceof THREE.Mesh) o.geometry.dispose()
      })
    },
  }
}

export const boatFactory: ModelFactory<BoatDesc> = (desc, ctx) => {
  const variant = (BOAT_VARIANTS as readonly string[]).includes(desc.variant ?? '')
    ? (desc.variant as BoatVariant)
    : 'dinghy'
  return createBoatModel(ctx, variant)
}

registerModel('transport:boat', boatFactory as ModelFactory<Record<string, unknown>>)
