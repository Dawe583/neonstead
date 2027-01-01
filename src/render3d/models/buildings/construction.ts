/**
 * L09 — Construction stage overlay + storm-shutter overlay for the eight
 * colony facilities (Neonstead 2.5D Three.js remake).
 *
 * Both overlays are centred on the facility tile-centre anchor with the root
 * at ground level (Y = 0), matching the building factories and the World3D
 * shared pad. They are intentionally generic across every `Structure` kind:
 * the shipped 2D client also used ONE shared scaffold sprite and ONE shared
 * shutter sprite for all facilities (`src/scenes/isoFacilities.ts`).
 *
 * Alignment / footprint contract (see OVERLAY_FOOTPRINT):
 *  - World3D concrete pad: 5.8 (X/east) x 4.9 (Z/south), top Y = 0.22.
 *  - Construction foundation slab: 5.6 x 4.7, Y 0..0.5 (overlaps the pad).
 *  - Scaffold standards rectangle: X = ±2.55, Z = ±2.05, from Y = 0.5.
 *  - Shutter facade planes: +Z face at z = 2.14, +X face at x = 2.70.
 *  - The iso camera sits at +X/+Z, so only the +X and +Z facades are armoured.
 *  - The shutter awning is the only piece extending past the pad (to x≈3.85).
 *
 * Materials come exclusively from `ctx.materials`; no canvas/DOM textures are
 * created here, so the module builds in a plain node test environment.
 */
import * as THREE from 'three'
import type { Structure } from '../../../data/colony'
import { hash01 } from '../../coords'
import type { BuiltModel, ModelContext } from '../../contracts'
import { box, cyl, seedFromId, shadowed } from './buildingKit'

/** Shared alignment constants for the orchestrator / sibling building lanes. */
export const OVERLAY_FOOTPRINT = {
  /** World3D pad dimensions (BoxGeometry 5.8 x 0.22 x 4.9). */
  padW: 5.8,
  padD: 4.9,
  /** Construction foundation slab. */
  foundationW: 5.6,
  foundationD: 4.7,
  foundationH: 0.5,
  /** Y of the foundation slab top; scaffold/posts start here. */
  foundationTop: 0.5,
  /** Scaffold standard positions (half extents). */
  standardX: 2.55,
  standardZ: 2.05,
  /** Shutter panel plane positions for the two camera-facing facades. */
  shutterFaceZ: 2.14,
  shutterFaceX: 2.7,
  /** Top of the shutter door/window armour band. */
  shutterTopY: 2.52,
} as const

export type ConstructionStage = 'foundation' | 'frame' | 'roof' | 'complete'

/**
 * Pure stage mapping for a 0..1 construction progress value.
 *  - < 0.33 foundation + starter posts
 *  - < 0.66 scaffold frame + partial walls + ladder + hoist
 *  - < 1    scaffold + roof structure + hanging components
 *  - >= 1   complete: the overlay renders nothing
 */
export function constructionStage(progress: number): ConstructionStage {
  const p = clampProgress(progress)
  if (p >= 1) return 'complete'
  if (p < 0.33) return 'foundation'
  if (p < 0.66) return 'frame'
  return 'roof'
}

function clampProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0
  return Math.min(1, Math.max(0, progress))
}

/** Per-kind scaffold height variation; ground footprint stays common. */
interface KindProfile {
  /** Scaffold/roof height above the foundation top. */
  frameH: number
  /** Hoist jib length in units. */
  jibLen: number
}

const KIND_PROFILE: Record<Structure, KindProfile> = {
  habitat: { frameH: 3.05, jibLen: 4.1 },
  condenser: { frameH: 3.45, jibLen: 3.7 },
  relay: { frameH: 4.55, jibLen: 3.4 },
  refinery: { frameH: 3.65, jibLen: 4.0 },
  observatory: { frameH: 3.35, jibLen: 3.6 },
  greenhouse: { frameH: 2.75, jibLen: 4.2 },
  maglev: { frameH: 3.0, jibLen: 4.4 },
  lodge: { frameH: 3.25, jibLen: 3.9 },
}

// ---------------------------------------------------------------------------
// Small shared helpers
// ---------------------------------------------------------------------------

interface Sway {
  obj: THREE.Object3D
  axis: 'x' | 'z'
  base: number
  amp: number
  speed: number
  phase: number
}

/** Builds the per-frame updater once; the closure only writes rotations. */
function makeSwayUpdate(sways: Sway[]): (dt: number, time: number) => void {
  return (_dt: number, time: number) => {
    for (const s of sways) {
      s.obj.rotation[s.axis] = s.base + Math.sin(time * s.speed + s.phase) * s.amp
    }
  }
}

function disposeGeometries(root: THREE.Group): void {
  // Materials are owned by ctx.materials (MaterialLibrary) and must NOT be
  // disposed here; only the per-instance geometries created in this module.
  root.traverse(o => {
    if (o instanceof THREE.Mesh) o.geometry.dispose()
  })
}

/** Deterministic sequence RNG backed by the canonical hash01 (no Math.random). */
function makeRng(ctx: ModelContext, kind: Structure): () => number {
  const seed = (ctx.seed + seedFromId(kind)) >>> 0
  let salt = 0
  return () => hash01(seed, salt++)
}

const UP = new THREE.Vector3(0, 1, 0)

/** Cylinder rod stretched between two world points (ropes, ties, braces). */
function rodBetween(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const rod = cyl(radius, radius, len, 6, mat)
  rod.position.copy(a).addScaledVector(dir, 0.5)
  rod.quaternion.setFromUnitVectors(UP, dir.normalize())
  parent.add(rod)
  return rod
}

/** Diagonal brace on a plane of constant Z (runs in X/Y). */
function braceXY(
  parent: THREE.Object3D,
  mat: THREE.Material,
  x1: number, y1: number, x2: number, y2: number, z: number,
): THREE.Mesh {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  const m = box(len, 0.09, 0.09, mat, (x1 + x2) / 2, (y1 + y2) / 2, z)
  m.rotation.z = Math.atan2(dy, dx)
  parent.add(m)
  return m
}

/** Diagonal brace on a plane of constant X (runs in Z/Y). */
function braceZY(
  parent: THREE.Object3D,
  mat: THREE.Material,
  z1: number, y1: number, z2: number, y2: number, x: number,
): THREE.Mesh {
  const dz = z2 - z1
  const dy = y2 - y1
  const len = Math.hypot(dz, dy)
  const m = box(0.09, 0.09, len, mat, x, (y1 + y2) / 2, (z1 + z2) / 2)
  m.rotation.x = -Math.atan2(dy, dz)
  parent.add(m)
  return m
}

// ---------------------------------------------------------------------------
// Construction materials
// ---------------------------------------------------------------------------

interface ConstructionMats {
  concrete: THREE.Material
  concreteDark: THREE.Material
  timber: THREE.Material
  timberDark: THREE.Material
  steel: THREE.Material
  steelDark: THREE.Material
  rust: THREE.Material
  amber: THREE.Material
  wallWood: THREE.Material
  wallMetal: THREE.Material
  cable: THREE.Material
}

function constructionMaterials(ctx: ModelContext): ConstructionMats {
  const m = ctx.materials
  return {
    concrete: m.colored(0x8a8175, { roughness: 0.95 }),
    concreteDark: m.colored(0x6f675c, { roughness: 0.95 }),
    timber: m.colored(ctx.palette.wood, { roughness: 0.85 }),
    timberDark: m.colored(ctx.palette.woodDark, { roughness: 0.9 }),
    steel: m.colored(0x9aa7b5, { roughness: 0.35, metalness: 0.8 }),
    steelDark: m.colored(ctx.palette.metalDark, { roughness: 0.45, metalness: 0.7 }),
    rust: m.colored(ctx.palette.rust, { roughness: 0.8, metalness: 0.35 }),
    amber: m.colored(ctx.palette.gold, { roughness: 0.5, metalness: 0.25 }),
    wallWood: m.colored(0x9c6b45, { roughness: 0.82 }),
    wallMetal: m.colored(0x7d8a99, { roughness: 0.55, metalness: 0.5 }),
    cable: m.colored(0x22262e, { roughness: 0.6, metalness: 0.4 }),
  }
}

// ---------------------------------------------------------------------------
// Construction stage pieces
// ---------------------------------------------------------------------------

/** Concrete foundation slab, rebar and material stacks (present every stage). */
function buildFoundation(root: THREE.Group, m: ConstructionMats, rnd: () => number): void {
  const F = OVERLAY_FOOTPRINT
  // Wider dark footing + main slab; slab top lands exactly on foundationTop.
  root.add(box(F.foundationW + 0.14, 0.18, F.foundationD + 0.14, m.concreteDark, 0, 0.09, 0))
  root.add(box(F.foundationW, F.foundationH, F.foundationD, m.concrete, 0, F.foundationH / 2, 0))

  // Rebar stubs around the slab edge.
  const rebar: Array<[number, number]> = [
    [-2.4, -1.9], [0, -1.9], [2.4, -1.9],
    [-2.4, 1.9], [0, 1.9], [2.4, 1.9],
  ]
  for (const [x, z] of rebar) {
    root.add(cyl(0.03, 0.03, 0.55, 6, m.rust, x, F.foundationTop + 0.275, z))
  }

  // Stacked timber offcuts (deterministic slight offsets).
  for (let i = 0; i < 4; i++) {
    root.add(box(
      1.7, 0.12, 0.2, m.timberDark,
      -1.55 + (i % 2) * 0.07 + rnd() * 0.02,
      F.foundationTop + 0.06 + i * 0.13,
      1.45,
    ))
  }

  // Stacked metal pipes.
  for (let i = 0; i < 3; i++) {
    const pipe = cyl(0.09, 0.09, 1.5, 10, m.steel, 1.5, F.foundationTop + 0.12 + i * 0.17, 1.5)
    pipe.rotation.z = Math.PI / 2
    root.add(pipe)
  }
}

/** A few rough timber starter posts (foundation stage only). */
function buildStarterPosts(root: THREE.Group, m: ConstructionMats, rnd: () => number): void {
  const F = OVERLAY_FOOTPRINT
  const posts: Array<[number, number]> = [
    [-2.3, -1.85], [2.3, -1.85], [-2.3, 1.85], [2.3, 1.85],
  ]
  for (const [x, z] of posts) {
    const h = 1.5 + rnd() * 0.5
    root.add(box(0.34, 0.05, 0.34, m.steelDark, x, F.foundationTop + 0.025, z))
    root.add(box(0.18, h, 0.18, m.timber, x, F.foundationTop + 0.05 + h / 2, z))
  }
}

/** Full perimeter scaffold: standards, ledgers, braces, toe boards, deck. */
function buildScaffold(root: THREE.Group, m: ConstructionMats, frameH: number): void {
  const F = OVERLAY_FOOTPRINT
  const sx = F.standardX
  const sz = F.standardZ
  const base = F.foundationTop
  const top = base + frameH

  // Six standards: four corners + midpoints of the long faces.
  const poles: Array<[number, number]> = [
    [-sx, -sz], [sx, -sz], [sx, sz], [-sx, sz], [0, -sz], [0, sz],
  ]
  for (const [x, z] of poles) {
    root.add(box(0.26, 0.05, 0.26, m.steelDark, x, base + 0.025, z))
    root.add(cyl(0.07, 0.085, frameH, 8, m.steel, x, base + frameH / 2, z))
  }

  // Three ledger levels around the whole perimeter.
  const levels = [base + 1.15, base + 2.3, top]
  for (const y of levels) {
    root.add(box(2 * sx + 0.14, 0.1, 0.1, m.steel, 0, y, sz))
    root.add(box(2 * sx + 0.14, 0.1, 0.1, m.steel, 0, y, -sz))
    root.add(box(0.1, 0.1, 2 * sz + 0.14, m.steel, sx, y, 0))
    root.add(box(0.1, 0.1, 2 * sz + 0.14, m.steel, -sx, y, 0))
  }

  // Amber toe boards on the two camera-facing faces.
  root.add(box(2 * sx + 0.1, 0.16, 0.06, m.amber, 0, levels[0] + 0.13, sz + 0.03))
  root.add(box(0.06, 0.16, 2 * sz + 0.1, m.amber, sx + 0.03, levels[0] + 0.13, 0))

  // X-braces across the lower bay of the +Z and +X faces.
  const y0 = base + 0.15
  const y1 = base + 2.25
  braceXY(root, m.steelDark, -sx + 0.15, y0, sx - 0.15, y1, sz + 0.03)
  braceXY(root, m.steelDark, sx - 0.15, y0, -sx + 0.15, y1, sz + 0.03)
  braceZY(root, m.steelDark, -sz + 0.15, y0, sz - 0.15, y1, sx + 0.03)
  braceZY(root, m.steelDark, sz - 0.15, y0, -sz + 0.15, y1, sx + 0.03)

  // Single upper diagonals.
  braceXY(root, m.steelDark, -sx + 0.15, levels[1] + 0.1, sx - 0.15, top - 0.1, sz)
  braceZY(root, m.steelDark, -sz + 0.15, levels[1] + 0.1, sz - 0.15, top - 0.1, sx)

  // Timber deck planks along the +Z walkway (run along X, stacked along Z).
  for (let i = 0; i < 5; i++) {
    root.add(box(2 * sx - 0.3, 0.07, 0.28, m.timber, 0, levels[0] + 0.07, sz - 0.2 - i * 0.28))
  }

  // Amber apex beacon on the south-east standard (matches the 2D scaffold).
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), m.amber)
  beacon.position.set(sx, top + 0.16, sz)
  root.add(beacon)
}

/** One framed partial wall panel; face selects the facade orientation. */
function addWallPanel(
  root: THREE.Group,
  m: ConstructionMats,
  face: 'z+' | 'z-' | 'x+',
  along: number,
  y: number,
  w: number,
  h: number,
  metal: boolean,
): void {
  const g = new THREE.Group()
  const fill = metal ? m.wallMetal : m.wallWood
  g.add(box(w, h, 0.08, fill, 0, 0, 0))
  // Timber battens around the sheet.
  g.add(box(w + 0.06, 0.09, 0.1, m.timberDark, 0, h / 2 - 0.05, 0.02))
  g.add(box(w + 0.06, 0.09, 0.1, m.timberDark, 0, -h / 2 + 0.05, 0.02))
  g.add(box(0.09, h, 0.1, m.timberDark, -w / 2 + 0.05, 0, 0.02))
  g.add(box(0.09, h, 0.1, m.timberDark, w / 2 - 0.05, 0, 0.02))

  if (face === 'z+') {
    g.position.set(along, y, OVERLAY_FOOTPRINT.standardZ - 0.07)
  } else if (face === 'z-') {
    g.rotation.y = Math.PI
    g.position.set(along, y, -OVERLAY_FOOTPRINT.standardZ + 0.07)
  } else {
    g.rotation.y = Math.PI / 2
    g.position.set(OVERLAY_FOOTPRINT.standardX - 0.07, y, along)
  }
  root.add(g)
}

/**
 * Leaning access ladder with two rails and seven rungs. The feet stand on the
 * ground just outside the pad edge (z > padD/2); the lean lands the top on the
 * +Z scaffold ledger/deck.
 */
function buildLadder(root: THREE.Group, m: ConstructionMats): void {
  const length = 3.1
  const g = new THREE.Group()
  g.name = 'construction-ladder'
  for (const rx of [-0.22, 0.22]) {
    g.add(box(0.07, length, 0.07, m.steelDark, rx, length / 2, 0))
  }
  const rungs = 8
  for (let i = 0; i < rungs; i++) {
    const y = 0.25 + (i * (length - 0.5)) / (rungs - 1)
    g.add(box(0.5, 0.05, 0.05, m.steel, 0, y, 0))
  }
  g.position.set(1.75, 0.02, 2.62)
  g.rotation.x = -0.32
  root.add(g)
}

/** Small corner tower crane / hoist arm with jib, counterweight and hook. */
function buildCrane(root: THREE.Group, m: ConstructionMats, frameH: number, jibLen: number): void {
  const baseY = OVERLAY_FOOTPRINT.foundationTop
  const x = -2.35
  const z = -1.85
  const jibY = baseY + frameH + 0.45
  const mastH = jibY - baseY + 0.4

  root.add(cyl(0.1, 0.13, mastH, 10, m.steelDark, x, baseY + mastH / 2, z))
  // Amber jib reaching over the footprint towards +X.
  const jibStart = x - 0.1
  root.add(box(jibLen, 0.13, 0.13, m.amber, jibStart + jibLen / 2, jibY, z))
  // Short counter-jib and weight behind the mast.
  root.add(box(1.2, 0.12, 0.12, m.steelDark, x - 0.65, jibY, z))
  root.add(box(0.55, 0.55, 0.5, m.concreteDark, x - 1.25, jibY - 0.28, z))
  // Mast-top tie to the jib.
  rodBetween(
    root,
    new THREE.Vector3(x, jibY + 0.38, z),
    new THREE.Vector3(jibStart + jibLen * 0.6, jibY + 0.02, z),
    0.03,
    m.steelDark,
  )
  // Hoist cable, block and hook at the jib tip.
  const tipX = jibStart + jibLen - 0.25
  root.add(box(0.03, 1.1, 0.03, m.cable, tipX, jibY - 0.55, z))
  root.add(box(0.2, 0.24, 0.14, m.steelDark, tipX, jibY - 1.15, z))
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 6, 12), m.steelDark)
  hook.position.set(tipX, jibY - 1.34, z)
  root.add(hook)
}

/** Roof joists, longitudinal beams and a few laid metal sheets. */
function buildRoof(root: THREE.Group, m: ConstructionMats, yTop: number): void {
  // Joists span Z across the short axis.
  for (const x of [-2, -1, 0, 1, 2]) {
    root.add(box(0.12, 0.18, 4.25, m.timber, x, yTop + 0.09, 0))
  }
  // Longitudinal beams.
  root.add(box(5.15, 0.15, 0.12, m.timberDark, 0, yTop + 0.2, 1.75))
  root.add(box(5.15, 0.15, 0.12, m.timberDark, 0, yTop + 0.2, -1.75))
  // Partially laid roof sheets (left bays covered, right bays open).
  for (const x of [-1.65, -0.5, 0.65]) {
    root.add(box(1.05, 0.05, 3.9, m.wallMetal, x, yTop + 0.2, 0))
  }
}

/** Wall panel / beam bundle hanging from a roof joist; sways cheaply. */
function buildHangingLoad(
  root: THREE.Group,
  m: ConstructionMats,
  sways: Sway[],
  x: number,
  yTop: number,
  z: number,
): void {
  const pivot = new THREE.Group()
  pivot.name = 'construction-hanging-load'
  pivot.position.set(x, yTop + 0.18, z)
  pivot.add(box(0.04, 0.85, 0.04, m.cable, 0, -0.42, 0))
  pivot.add(box(0.9, 0.68, 0.08, m.wallWood, 0, -1.0, 0))
  pivot.add(box(0.96, 0.08, 0.1, m.timberDark, 0, -0.72, 0.02))
  pivot.add(box(0.96, 0.08, 0.1, m.timberDark, 0, -1.28, 0.02))
  root.add(pivot)
  sways.push({ obj: pivot, axis: 'z', base: 0, amp: 0.035, speed: 1.1, phase: 0.7 })
  sways.push({ obj: pivot, axis: 'x', base: 0, amp: 0.02, speed: 0.8, phase: 2.1 })
}

// ---------------------------------------------------------------------------
// Public factory: construction overlay
// ---------------------------------------------------------------------------

export function createConstructionOverlay(
  kind: Structure,
  progress: number,
  ctx: ModelContext,
): BuiltModel {
  const stage = constructionStage(progress)
  const root = new THREE.Group()
  root.name = `construction-${kind}`

  // Complete building: overlay is an empty group by contract.
  if (stage === 'complete') {
    return { root, anchors: {} }
  }

  const m = constructionMaterials(ctx)
  const rnd = makeRng(ctx, kind)
  const profile = KIND_PROFILE[kind]
  const base = OVERLAY_FOOTPRINT.foundationTop
  const topY = base + profile.frameH
  const sways: Sway[] = []

  buildFoundation(root, m, rnd)

  let labelY = 2.4

  if (stage === 'foundation') {
    buildStarterPosts(root, m, rnd)
    labelY = 2.4
  } else {
    buildScaffold(root, m, profile.frameH)
    buildLadder(root, m)
    buildCrane(root, m, profile.frameH, profile.jibLen)

    // Partial wall panels: three bays at frame stage, six by roof stage.
    addWallPanel(root, m, 'z+', -1.35, base + 0.62, 1.5, 1.05, false)
    addWallPanel(root, m, 'z+', 0.35, base + 0.62, 1.3, 1.05, true)
    addWallPanel(root, m, 'x+', -0.55, base + 0.62, 1.5, 1.05, false)

    if (stage === 'roof') {
      addWallPanel(root, m, 'z+', -1.35, base + 1.78, 1.5, 0.85, true)
      addWallPanel(root, m, 'x+', 0.55, base + 1.78, 1.3, 0.85, false)
      addWallPanel(root, m, 'z-', 1.2, base + 0.62, 1.4, 1.05, true)
      buildRoof(root, m, topY)
      buildHangingLoad(root, m, sways, 1.2, topY, 0.6)
      labelY = topY + 0.55
    } else {
      labelY = base + 2.7
    }
  }

  const label = new THREE.Object3D()
  label.name = 'anchor-label'
  label.position.set(0, labelY, 0)
  root.add(label)

  shadowed(root)

  return {
    root,
    anchors: { label },
    update: makeSwayUpdate(sways),
    dispose: () => disposeGeometries(root),
  }
}

// ---------------------------------------------------------------------------
// Storm shutters
// ---------------------------------------------------------------------------

interface ShutterMats {
  armorBack: THREE.Material
  slat: THREE.Material
  frame: THREE.Material
  amber: THREE.Material
  doorBack: THREE.Material
  doorWood: THREE.Material
  doorWoodAlt: THREE.Material
  timberDark: THREE.Material
  steel: THREE.Material
  cable: THREE.Material
  tarpCanvas: THREE.Material
  tarpTeal: THREE.Material
}

function shutterMaterials(ctx: ModelContext): ShutterMats {
  const m = ctx.materials
  return {
    armorBack: m.colored(0x454052, { roughness: 0.62, metalness: 0.45 }),
    slat: m.colored(0x5d5870, { roughness: 0.55, metalness: 0.55 }),
    frame: m.colored(ctx.palette.metalDark, { roughness: 0.45, metalness: 0.7 }),
    amber: m.colored(0xe8963f, { roughness: 0.5, metalness: 0.3 }),
    doorBack: m.colored(0x33291f, { roughness: 0.9 }),
    doorWood: m.colored(0x7a5236, { roughness: 0.85 }),
    doorWoodAlt: m.colored(0x6b462e, { roughness: 0.88 }),
    timberDark: m.colored(ctx.palette.woodDark, { roughness: 0.9 }),
    steel: m.colored(0x9aa7b5, { roughness: 0.35, metalness: 0.8 }),
    cable: m.colored(0x2c2a26, { roughness: 1 }),
    tarpCanvas: m.colored(0xa89468, { roughness: 0.96, side: THREE.DoubleSide }),
    tarpTeal: m.colored(0x5f7d86, { roughness: 0.95, side: THREE.DoubleSide }),
  }
}

/** X-shaped cross braces laid on the front face of a panel. */
function addCrossBraces(parent: THREE.Group, w: number, h: number, z: number, mat: THREE.Material): void {
  const run = w - 0.24
  const rise = h - 0.24
  const len = Math.hypot(run, rise)
  const angle = Math.atan2(rise, run)
  const a = box(len, 0.09, 0.06, mat, 0, 0, z)
  a.rotation.z = angle
  const b = box(len, 0.09, 0.06, mat, 0, 0, z)
  b.rotation.z = -angle
  parent.add(a, b)
}

/** Armoured louver shutter: backing plate, frame, tilted slats, stripe, X braces. */
function makeSlattedPanel(m: ShutterMats, w: number, h: number): THREE.Group {
  const g = new THREE.Group()
  g.name = 'shutter-panel'

  g.add(box(w, h, 0.06, m.armorBack, 0, 0, -0.02))
  // Perimeter frame.
  g.add(box(w + 0.14, 0.1, 0.12, m.frame, 0, h / 2 - 0.05, 0.02))
  g.add(box(w + 0.14, 0.1, 0.12, m.frame, 0, -h / 2 + 0.05, 0.02))
  g.add(box(0.1, h, 0.12, m.frame, -w / 2 + 0.05, 0, 0.02))
  g.add(box(0.1, h, 0.12, m.frame, w / 2 - 0.05, 0, 0.02))

  // Tilted horizontal louvers.
  const count = Math.max(4, Math.round(h / 0.2))
  const span = h - 0.3
  for (let i = 0; i < count; i++) {
    const y = -span / 2 + (i * span) / (count - 1)
    const slat = box(w - 0.18, 0.12, 0.08, m.slat, 0, y, 0.05)
    slat.rotation.x = 0.42
    g.add(slat)
  }

  // Amber storm stripe.
  g.add(box(w - 0.16, 0.07, 0.09, m.amber, 0, -h * 0.12, 0.1))
  addCrossBraces(g, w, h, 0.12, m.frame)
  return g
}

/** Boarded door: vertical planks, two rails and a diagonal brace. */
function makeDoorPanel(m: ShutterMats, w: number, h: number): THREE.Group {
  const g = new THREE.Group()
  g.name = 'shutter-panel'

  g.add(box(w, h, 0.07, m.doorBack, 0, 0, -0.02))
  const planks = 5
  const pw = (w - 0.1) / planks
  for (let i = 0; i < planks; i++) {
    const x = -w / 2 + 0.05 + pw / 2 + i * pw
    g.add(box(pw - 0.025, h - 0.08, 0.06, i % 2 === 0 ? m.doorWood : m.doorWoodAlt, x, 0, 0.03))
  }
  g.add(box(w - 0.04, 0.13, 0.09, m.timberDark, 0, h * 0.27, 0.08))
  g.add(box(w - 0.04, 0.13, 0.09, m.timberDark, 0, -h * 0.27, 0.08))
  const len = Math.hypot(w * 0.8, h * 0.55)
  const diag = box(len, 0.1, 0.08, m.timberDark, 0, 0, 0.09)
  diag.rotation.z = -Math.atan2(h * 0.55, w * 0.8)
  g.add(diag)
  // Simple pull handle.
  g.add(box(0.07, 0.2, 0.05, m.steel, w * 0.32, -0.05, 0.11))
  return g
}

/**
 * Vertical tied tarp with a billowed face and sagging top edge.
 * Geometry is translated so the group origin is the TOP edge (for sway).
 */
function verticalTarpGeometry(w: number, h: number, sag: number, billow: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 10, 8)
  const pos = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const u = x / w + 0.5
    const v = y / h + 0.5
    const edge = Math.sin(Math.PI * u)
    pos.setZ(i, billow * edge * Math.sin(Math.PI * v))
    pos.setY(i, y - sag * edge * Math.pow(v, 3))
  }
  pos.needsUpdate = true
  g.translate(0, -h / 2, 0)
  g.computeVertexNormals()
  return g
}

/**
 * Horizontal awning tarp; geometry spans X 0..spanX (origin at the wall edge)
 * and Z ±widthZ/2, with the middle sagging between tied edges.
 */
function awningTarpGeometry(spanX: number, widthZ: number, sag: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(spanX, widthZ, 10, 6)
  g.rotateX(-Math.PI / 2)
  const pos = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const u = x / spanX + 0.5
    const v = z / widthZ + 0.5
    pos.setY(i, -sag * Math.sin(Math.PI * u) * Math.sin(Math.PI * v))
  }
  pos.needsUpdate = true
  g.translate(spanX / 2, 0, 0)
  g.computeVertexNormals()
  return g
}

/** Positions a panel group on one of the two camera-facing facades. */
function placeOnFace(obj: THREE.Object3D, face: 'z+' | 'x+', along: number, y: number): void {
  if (face === 'z+') {
    obj.position.set(along, y, OVERLAY_FOOTPRINT.shutterFaceZ)
  } else {
    obj.rotation.y = Math.PI / 2
    obj.position.set(OVERLAY_FOOTPRINT.shutterFaceX, y, along)
  }
}

// ---------------------------------------------------------------------------
// Public factory: storm shutter overlay
// ---------------------------------------------------------------------------

export function createShutterOverlay(kind: Structure, ctx: ModelContext): BuiltModel {
  const root = new THREE.Group()
  root.name = `shutters-${kind}`
  const m = shutterMaterials(ctx)
  const sways: Sway[] = []
  const F = OVERLAY_FOOTPRINT

  // Continuous mounting rails behind each face's panels.
  root.add(box(4.75, 0.1, 0.12, m.frame, 0, 1.22, F.shutterFaceZ - 0.1))
  root.add(box(4.75, 0.1, 0.12, m.frame, 0, 2.34, F.shutterFaceZ - 0.1))
  root.add(box(0.12, 0.1, 3.75, m.frame, F.shutterFaceX - 0.1, 1.22, 0))
  root.add(box(0.12, 0.1, 3.75, m.frame, F.shutterFaceX - 0.1, 2.34, 0))

  // ---- +Z facade (screen-left face): window shutter, tarp, boarded door. ----
  const zWindow = makeSlattedPanel(m, 1.5, 0.95)
  placeOnFace(zWindow, 'z+', -1.62, 1.78)
  root.add(zWindow)

  const zDoor = makeDoorPanel(m, 1.12, 1.95)
  placeOnFace(zDoor, 'z+', 1.58, 1.48)
  root.add(zDoor)

  // Vertical tied tarp over the middle window bay.
  const tarpW = 1.25
  const tarpH = 1.15
  const tarpTopY = 2.36
  const tarpX = -0.12
  const tarpPivot = new THREE.Group()
  tarpPivot.name = 'shutter-tarp-wall'
  tarpPivot.position.set(tarpX, tarpTopY, F.shutterFaceZ + 0.03)
  const tarpMesh = new THREE.Mesh(verticalTarpGeometry(tarpW, tarpH, 0.06, 0.12), m.tarpCanvas)
  tarpPivot.add(tarpMesh)
  root.add(tarpPivot)
  sways.push({ obj: tarpPivot, axis: 'x', base: 0, amp: 0.022, speed: 1.25, phase: 0.4 })

  // Four tie ropes from tarp corners to wall pegs.
  for (const sx of [-1, 1]) {
    const cx = tarpX + (sx * tarpW) / 2
    rodBetween(root, new THREE.Vector3(cx, tarpTopY, F.shutterFaceZ + 0.03),
      new THREE.Vector3(cx, tarpTopY + 0.1, F.shutterFaceZ - 0.12), 0.02, m.cable)
    rodBetween(root, new THREE.Vector3(cx, tarpTopY - tarpH, F.shutterFaceZ + 0.03),
      new THREE.Vector3(cx, tarpTopY - tarpH - 0.09, F.shutterFaceZ - 0.12), 0.02, m.cable)
  }

  // ---- +X facade (screen-right face): boarded door flanked by louvers. ----
  const xDoor = makeDoorPanel(m, 1.18, 2.0)
  placeOnFace(xDoor, 'x+', 0, 1.46)
  root.add(xDoor)

  const xWindowA = makeSlattedPanel(m, 1.05, 0.9)
  placeOnFace(xWindowA, 'x+', -1.32, 1.78)
  root.add(xWindowA)

  const xWindowB = makeSlattedPanel(m, 1.05, 0.9)
  placeOnFace(xWindowB, 'x+', 1.32, 1.78)
  root.add(xWindowB)

  // ---- Tied awning tarp over the +X door, on two poles. ----
  const awningSpan = 1.15
  const awningWidth = 1.7
  const awningY = F.shutterTopY
  const awningPivot = new THREE.Group()
  awningPivot.name = 'shutter-tarp-awning'
  awningPivot.position.set(F.shutterFaceX - 0.02, awningY, 0)
  const awningMesh = new THREE.Mesh(awningTarpGeometry(awningSpan, awningWidth, 0.16), m.tarpTeal)
  awningPivot.add(awningMesh)
  root.add(awningPivot)
  sways.push({ obj: awningPivot, axis: 'z', base: 0, amp: 0.012, speed: 1.5, phase: 1.7 })

  // Wall rail the awning is tied to.
  root.add(box(0.14, 0.14, awningWidth + 0.15, m.frame, F.shutterFaceX - 0.04, awningY - 0.02, 0))
  // Outer support poles + foot plates. These stand outside the pad edge
  // (x ≈ 3.7 vs pad half-width 2.9), so they run from terrain Y = 0.
  const poleX = F.shutterFaceX - 0.02 + awningSpan - 0.1
  for (const pz of [-awningWidth / 2 + 0.08, awningWidth / 2 - 0.08]) {
    root.add(cyl(0.05, 0.05, awningY, 8, m.steel, poleX, awningY / 2, pz))
    root.add(box(0.22, 0.04, 0.22, m.frame, poleX, 0.02, pz))
  }

  // ---- Anchors for the orchestrator (door + top label point). ----
  const doorAnchor = new THREE.Object3D()
  doorAnchor.name = 'anchor-door'
  doorAnchor.position.set(F.shutterFaceX + 0.25, 1.5, 0)
  root.add(doorAnchor)

  const label = new THREE.Object3D()
  label.name = 'anchor-label'
  label.position.set(0, 3.1, 0)
  root.add(label)

  shadowed(root)

  return {
    root,
    anchors: { door: doorAnchor, label },
    update: makeSwayUpdate(sways),
    dispose: () => disposeGeometries(root),
  }
}
