/**
 * L05 colony decorations — the eight DECORATIONS entries from
 * src/data/colony.ts, rebuilt as detailed real geometry using the ember
 * variant palette (the default placed look in src/scenes/art.ts
 * decorationArt()). The layer places one of each at its data x/y.
 *
 * Every factory is registered both individually (`prop:deco:<id>`) and via
 * the `prop:decoration` dispatcher (variant = decoration id).
 */
import * as THREE from 'three'
import { DECORATION_VARIANTS, decorationOrder } from '../../../data/colony'
import type { DecorationId } from '../../../data/colony'
import { registerModel } from '../../core/ModelRegistry'
import type { BuiltModel, ModelContext, ModelFactory, PropDesc } from '../../contracts'
import {
  box,
  cone,
  curveTube,
  cyl,
  finalize,
  glowMat,
  group,
  mat,
  rod,
  seedFromId,
  sphere,
  torus,
  type Vec3,
} from './propKit'

const V = DECORATION_VARIANTS.ember
const WOOD = 0x8f6a50
const WOOD_DARK = 0x5b3a26
const DARK = 0x2a2433
const TRIM = 0xe5ad62

function decoRoot(id: DecorationId): THREE.Group {
  const g = group(`deco:${id}`)
  g.userData.decorationId = id
  return g
}

// ---------------------------------------------------------------------------
// 1. Waylight string — two posts, sagging wire, three hanging lanterns.
// ---------------------------------------------------------------------------

export const waylightsFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = decoRoot('waylights')
  const wood = mat(ctx, WOOD, { roughness: 0.9 })
  const dark = mat(ctx, DARK, { roughness: 0.65, metalness: 0.35 })
  const trim = mat(ctx, TRIM, { roughness: 0.5, metalness: 0.4 })
  const lanternGlow = glowMat(ctx, V.lantern, 2.1)
  const hotCore = glowMat(ctx, V.highlight, 2.8)

  const postX = 1.25
  const topY = 2.05
  for (const sx of [-1, 1]) {
    root.add(box(0.14, 2.0, 0.14, wood, sx * postX, 1.0, 0))
    root.add(box(0.22, 0.1, 0.22, dark, sx * postX, 0.05, 0))
    root.add(box(0.24, 0.08, 0.24, trim, sx * postX, 2.04, 0))
  }

  const p0: Vec3 = [-postX, topY, 0]
  const p1: Vec3 = [0, topY - 0.36, 0]
  const p2: Vec3 = [postX, topY, 0]
  root.add(curveTube([p0, p1, p2], 0.014, dark, 28))

  const lanterns: THREE.Group[] = []
  const ts = [0.22, 0.5, 0.78]
  ts.forEach((t, i) => {
    const x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]
    const y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]
    const lg = group(`waylight-${i}`)
    lg.position.set(x, y, 0)
    lg.add(rod([0, 0, 0], [0, -0.13, 0], 0.008, dark, 5))
    lg.add(box(0.2, 0.05, 0.2, dark, 0, -0.16, 0))
    lg.add(box(0.15, 0.2, 0.15, lanternGlow, 0, -0.29, 0))
    lg.add(box(0.05, 0.1, 0.05, hotCore, 0, -0.29, 0.055))
    lg.add(box(0.19, 0.05, 0.19, dark, 0, -0.41, 0))
    root.add(lg)
    lanterns.push(lg)
  })

  finalize(root)
  return {
    root,
    anchors: { glow: lanterns[1] },
    update: (_dt, t) => {
      lanterns.forEach((lg, i) => {
        lg.rotation.z = Math.sin(t * 1.25 + i * 1.7 + desc.seed) * 0.05
        lg.rotation.x = Math.cos(t * 0.9 + i * 2.1) * 0.03
      })
    },
  }
}

// ---------------------------------------------------------------------------
// 2. Memorial planter — raised box with six bright flowers + name plate.
// ---------------------------------------------------------------------------

export const memorialPlanterFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = decoRoot('memorialPlanter')
  const wood = mat(ctx, WOOD, { roughness: 0.92 })
  const woodDark = mat(ctx, WOOD_DARK, { roughness: 0.95 })
  const soil = mat(ctx, 0x392632, { roughness: 1 })
  const stem = mat(ctx, 0x4f8c62, { roughness: 0.85 })
  const plate = mat(ctx, 0x3a2f3b, { roughness: 0.5, metalness: 0.5 })
  const petalColors = [V.accent, V.secondary, V.signal, V.violet]

  const W = 2.0
  const D = 0.62
  root.add(box(W, 0.4, D, wood, 0, 0.2, 0))
  root.add(box(W + 0.08, 0.09, 0.09, woodDark, 0, 0.42, D / 2))
  root.add(box(W + 0.08, 0.09, 0.09, woodDark, 0, 0.42, -D / 2))
  root.add(box(0.09, 0.09, D + 0.08, woodDark, W / 2, 0.42, 0))
  root.add(box(0.09, 0.09, D + 0.08, woodDark, -W / 2, 0.42, 0))
  root.add(box(W - 0.16, 0.08, D - 0.16, soil, 0, 0.42, 0))
  // Name plate on the south face.
  root.add(box(0.52, 0.17, 0.03, plate, 0, 0.22, D / 2 + 0.015))
  root.add(box(0.4, 0.07, 0.02, glowMat(ctx, V.highlight, 0.7), 0, 0.22, D / 2 + 0.035))

  for (let i = 0; i < 6; i++) {
    const x = -0.75 + i * 0.3
    const z = i % 2 ? 0.12 : -0.1
    const h = 0.32 + (i % 2) * 0.09
    root.add(cyl(0.018, 0.026, h, 6, stem, x, 0.46 + h / 2, z))
    const leaf = sphere(0.07, stem, x + 0.05, 0.46 + h * 0.6, z, 8, 6)
    leaf.scale.set(1.4, 0.5, 0.8)
    root.add(leaf)
    const petal = mat(ctx, petalColors[i % petalColors.length], { roughness: 0.7 })
    const head = sphere(0.095, petal, x, 0.48 + h, z, 12, 9)
    head.scale.y = 0.8
    root.add(head)
    root.add(sphere(0.032, glowMat(ctx, V.highlight, 1.5), x, 0.49 + h, z + 0.05, 8, 6))
  }

  finalize(root)
  return { root, anchors: {} }
}

// ---------------------------------------------------------------------------
// 3. Signal banner — post + arm + swaying teal cloth with signal stripes.
// ---------------------------------------------------------------------------

export const signalBannerFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = decoRoot('signalBanner')
  const postMat = mat(ctx, DARK, { roughness: 0.6, metalness: 0.4 })
  const trim = mat(ctx, TRIM, { roughness: 0.5, metalness: 0.45 })
  const clothMat = mat(ctx, V.signal, { roughness: 0.85, side: THREE.DoubleSide })
  const stripeMat = mat(ctx, V.secondary, { roughness: 0.8 })
  const emblemMat = glowMat(ctx, V.highlight, 1.5)

  root.add(box(0.22, 0.1, 0.22, postMat, -0.75, 0.05, 0))
  root.add(box(0.12, 2.7, 0.12, postMat, -0.75, 1.35, 0))
  root.add(sphere(0.09, trim, -0.75, 2.74, 0, 10, 8))
  root.add(box(1.5, 0.08, 0.08, trim, 0, 2.58, 0))

  const pivot = group('banner-cloth')
  pivot.position.set(0.05, 2.54, 0)
  const geo = new THREE.PlaneGeometry(1.2, 1.34, 8, 10)
  geo.translate(0, -0.67, 0)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    pos.setZ(i, Math.sin(x * 7 + y * 3.2) * 0.035)
  }
  geo.computeVertexNormals()
  const cloth = new THREE.Mesh(geo, clothMat)
  cloth.castShadow = true
  cloth.receiveShadow = true
  pivot.add(cloth)
  // Raised stripe bars + diamond emblem on the front face.
  const stripes: Array<[number, number]> = [[-0.28, 0.5], [-0.58, 0.72], [-0.88, 0.42]]
  for (const [y, w] of stripes) {
    pivot.add(box(w, 0.09, 0.03, stripeMat, -0.1, y, 0.05))
  }
  const diamond = box(0.17, 0.17, 0.035, emblemMat, 0.28, -0.42, 0.06)
  diamond.rotation.z = Math.PI / 4
  pivot.add(diamond)
  root.add(pivot)

  finalize(root)
  return {
    root,
    anchors: { glow: diamond },
    update: (_dt, t) => {
      pivot.rotation.x = Math.sin(t * 1.1 + desc.seed) * 0.05
      pivot.rotation.z = Math.cos(t * 0.8 + desc.seed) * 0.02
    },
  }
}

// ---------------------------------------------------------------------------
// 4. Memory bench — slatted bench facing the first campfire.
// ---------------------------------------------------------------------------

export const memoryBenchFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = decoRoot('memoryBench')
  const wood = mat(ctx, WOOD, { roughness: 0.9 })
  const woodDark = mat(ctx, WOOD_DARK, { roughness: 0.92 })
  const dark = mat(ctx, DARK, { roughness: 0.8 })

  root.add(box(2.2, 0.12, 0.55, wood, 0, 0.45, 0))
  for (const x of [-0.95, 0.95]) {
    root.add(box(0.12, 0.45, 0.5, woodDark, x, 0.225, 0))
    root.add(box(0.1, 0.78, 0.1, woodDark, x, 0.84, -0.24))
  }
  for (const y of [0.72, 0.9, 1.08]) {
    root.add(box(2.2, 0.13, 0.07, wood, 0, y, -0.26))
  }
  // Seat plank seams.
  for (const z of [-0.1, 0.1]) root.add(box(2.05, 0.02, 0.02, dark, 0, 0.515, z))
  // Memorial tokens left on the seat.
  root.add(box(0.34, 0.06, 0.24, mat(ctx, V.accent, { roughness: 0.85 }), -0.42, 0.54, 0.04))
  root.add(sphere(0.07, mat(ctx, V.violet, { roughness: 0.7 }), 0.38, 0.58, 0, 10, 8))
  root.add(sphere(0.03, glowMat(ctx, V.highlight, 1.4), 0.38, 0.64, 0, 8, 6))

  finalize(root)
  return { root, anchors: { label: new THREE.Object3D() } }
}

// ---------------------------------------------------------------------------
// 5. Beacon windchime — post, crossbar and three swaying signal chimes.
// ---------------------------------------------------------------------------

export const beaconWindchimeFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = decoRoot('beaconWindchime')
  const wood = mat(ctx, WOOD, { roughness: 0.9 })
  const dark = mat(ctx, DARK, { roughness: 0.6, metalness: 0.4 })
  const trim = mat(ctx, TRIM, { roughness: 0.5, metalness: 0.45 })
  const chimeColors = [V.signal, V.secondary, V.violet]
  const chimeMats = chimeColors.map(c => glowMat(ctx, c, 0.55, { metalness: 0.4, roughness: 0.35 }))

  root.add(box(0.2, 0.1, 0.2, dark, 0, 0.05, 0))
  root.add(box(0.13, 2.55, 0.13, wood, 0, 1.275, 0))
  root.add(box(1.85, 0.09, 0.09, trim, 0, 2.52, 0))
  root.add(sphere(0.08, trim, -0.95, 2.52, 0, 10, 8))
  root.add(sphere(0.08, trim, 0.95, 2.52, 0, 10, 8))

  const pivots: THREE.Group[] = []
  const xs = [-0.55, 0, 0.55]
  const lengths = [0.5, 0.68, 0.44]
  const strings = [0.22, 0.3, 0.24]
  xs.forEach((x, i) => {
    const pivot = group(`chime-${i}`)
    pivot.position.set(x, 2.48, 0)
    pivot.add(rod([0, 0, 0], [0, -strings[i], 0], 0.008, dark, 5))
    const len = lengths[i]
    pivot.add(cyl(0.05, 0.05, len, 12, chimeMats[i], 0, -strings[i] - len / 2, 0))
    pivot.add(sphere(0.04, dark, 0, -strings[i] - len - 0.06, 0, 8, 6))
    root.add(pivot)
    pivots.push(pivot)
  })

  finalize(root)
  return {
    root,
    anchors: { glow: pivots[1] },
    update: (_dt, t) => {
      pivots.forEach((p, i) => {
        p.rotation.z = Math.sin(t * 1.6 + i * 2.1 + desc.seed) * 0.08
        p.rotation.x = Math.cos(t * 1.2 + i * 1.3) * 0.05
      })
    },
  }
}

// ---------------------------------------------------------------------------
// 6. Ark memory arch — twin posts, seven stepped glowing segments, panel.
// ---------------------------------------------------------------------------

export const arkMemoryArchFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = decoRoot('arkMemoryArch')
  const dark = mat(ctx, DARK, { roughness: 0.55, metalness: 0.55 })
  const wood = mat(ctx, WOOD, { roughness: 0.9 })
  const trim = mat(ctx, TRIM, { roughness: 0.45, metalness: 0.5 })
  const signalGlow = glowMat(ctx, V.signal, 1.5)
  const violetMat = glowMat(ctx, V.violet, 0.8)
  const secondaryGlow = glowMat(ctx, V.secondary, 1.6)

  for (const sx of [-1, 1]) {
    root.add(box(0.17, 2.3, 0.17, dark, sx * 1.05, 1.15, 0))
    root.add(box(0.09, 2.18, 0.1, wood, sx * 1.05, 1.09, 0.03))
    root.add(box(0.26, 0.1, 0.26, trim, sx * 1.05, 2.32, 0))
    root.add(sphere(0.075, secondaryGlow, sx * 1.05, 0.4, 0.1, 10, 8))
  }
  // Seven stepped arch segments (centre highest).
  for (let i = 0; i < 7; i++) {
    const x = -0.9 + i * 0.3
    const rise = (3 - Math.abs(3 - i)) * 0.1
    const y = 2.34 + rise
    root.add(box(0.27, 0.17, 0.25, dark, x, y, 0))
    root.add(box(0.18, 0.07, 0.03, signalGlow, x, y, 0.14))
  }
  // Hanging violet memory panel.
  root.add(box(0.74, 0.52, 0.08, violetMat, 0, 1.72, 0))
  root.add(box(0.12, 0.06, 0.03, glowMat(ctx, V.highlight, 1.8), -0.16, 1.8, 0.055))
  root.add(box(0.12, 0.06, 0.03, glowMat(ctx, V.highlight, 1.8), 0.16, 1.8, 0.055))

  finalize(root)
  return {
    root,
    anchors: { glow: root },
    update: (_dt, t) => {
      signalGlow.emissiveIntensity = 1.3 + Math.sin(t * 1.8 + desc.seed) * 0.4
      violetMat.emissiveIntensity = 0.7 + Math.sin(t * 1.1 + desc.seed) * 0.2
    },
  }
}

// ---------------------------------------------------------------------------
// 7. Seed tapestry — twin posts, top bar, woven cloth with raised seed rows.
// ---------------------------------------------------------------------------

export const seedTapestryFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = decoRoot('seedTapestry')
  const wood = mat(ctx, WOOD, { roughness: 0.9 })
  const dark = mat(ctx, DARK, { roughness: 0.6, metalness: 0.35 })
  const trim = mat(ctx, TRIM, { roughness: 0.5, metalness: 0.45 })
  const clothMat = mat(ctx, V.accent, { roughness: 0.92 })
  const seedLeaf = mat(ctx, V.leaf, { roughness: 0.8 })
  const seedGold = mat(ctx, V.secondary, { roughness: 0.7 })
  const seedHi = glowMat(ctx, V.highlight, 1.1)

  for (const sx of [-1, 1]) {
    root.add(box(0.13, 2.35, 0.13, wood, sx * 1.15, 1.175, 0))
    root.add(box(0.2, 0.1, 0.2, dark, sx * 1.15, 0.05, 0))
  }
  root.add(box(2.5, 0.1, 0.1, trim, 0, 2.32, 0))

  const pivot = group('tapestry-cloth')
  pivot.position.set(0, 2.26, 0)
  pivot.add(box(1.72, 1.34, 0.04, clothMat, 0, -0.67, 0))
  // Raised seed grid: 3 rows x 5 columns.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const x = -0.6 + col * 0.3
      const y = -0.32 - row * 0.33
      const seedMat = row === 1 ? seedLeaf : seedGold
      const seedMesh = sphere(0.05, seedMat, x, y, 0.04, 10, 7)
      seedMesh.scale.set(1, 0.62, 0.4)
      pivot.add(seedMesh)
      if (row !== 1) {
        pivot.add(box(0.03, 0.06, 0.02, seedHi, x, y + 0.07, 0.045))
      }
    }
  }
  // Bottom fringe.
  for (let i = 0; i < 7; i++) {
    pivot.add(box(0.035, 0.15, 0.02, clothMat, -0.72 + i * 0.24, -1.4, 0))
  }
  // Hanging rings around the top bar.
  for (let i = 0; i < 5; i++) {
    const ring = torus(0.045, 0.012, dark, -0.64 + i * 0.32, -0.02, 0, 6, 12)
    ring.rotation.y = Math.PI / 2
    pivot.add(ring)
  }
  root.add(pivot)

  finalize(root)
  return {
    root,
    anchors: {},
    update: (_dt, t) => {
      pivot.rotation.x = Math.sin(t * 1.0 + desc.seed) * 0.035
    },
  }
}

// ---------------------------------------------------------------------------
// 8. Tide-glass lantern — post, arm and hanging blue-green glass lantern.
// ---------------------------------------------------------------------------

export const tideGlassLanternFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = decoRoot('tideGlassLantern')
  const wood = mat(ctx, WOOD, { roughness: 0.9 })
  const dark = mat(ctx, DARK, { roughness: 0.55, metalness: 0.55 })
  const trim = mat(ctx, TRIM, { roughness: 0.5, metalness: 0.45 })
  const glass = glowMat(ctx, V.signal, 1.9, { roughness: 0.2, metalness: 0.1 })
  const core = glowMat(ctx, V.highlight, 2.8)

  root.add(box(0.22, 0.1, 0.22, dark, 0, 0.05, 0))
  root.add(box(0.14, 2.3, 0.14, wood, 0, 1.15, 0))
  root.add(box(1.5, 0.1, 0.12, dark, 0, 2.32, 0))
  root.add(rod([0, 2.18, 0], [-0.55, 2.3, 0], 0.025, trim))
  root.add(rod([0, 2.18, 0], [0.55, 2.3, 0], 0.025, trim))
  root.add(rod([0, 2.28, 0], [0, 2.12, 0], 0.012, dark, 6))

  const lantern = group('tide-lantern')
  lantern.position.set(0, 2.08, 0)
  lantern.add(box(0.5, 0.08, 0.5, dark, 0, 0, 0))
  lantern.add(box(0.4, 0.52, 0.4, glass, 0, -0.3, 0))
  lantern.add(box(0.16, 0.3, 0.16, core, 0, -0.3, 0))
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      lantern.add(box(0.045, 0.58, 0.045, dark, sx * 0.21, -0.3, sz * 0.21))
    }
  }
  lantern.add(box(0.47, 0.08, 0.47, dark, 0, -0.6, 0))
  const finial = cone(0.09, 0.16, trim, 0, -0.72, 0, 8)
  lantern.add(finial)
  root.add(lantern)

  finalize(root)
  return {
    root,
    anchors: { glow: lantern },
    update: (_dt, t) => {
      glass.emissiveIntensity = 1.7 + Math.sin(t * 1.7 + desc.seed) * 0.35
      lantern.rotation.z = Math.sin(t * 0.8 + desc.seed) * 0.02
    },
  }
}

// ---------------------------------------------------------------------------
// Registry + dispatcher
// ---------------------------------------------------------------------------

export const DECO_FACTORIES: Record<DecorationId, ModelFactory<PropDesc>> = {
  waylights: waylightsFactory,
  memorialPlanter: memorialPlanterFactory,
  signalBanner: signalBannerFactory,
  memoryBench: memoryBenchFactory,
  beaconWindchime: beaconWindchimeFactory,
  arkMemoryArch: arkMemoryArchFactory,
  seedTapestry: seedTapestryFactory,
  tideGlassLantern: tideGlassLanternFactory,
}

/** Build one decoration by id with the canonical deterministic seed. */
export function createDecoration(id: DecorationId, ctx: ModelContext, seed?: number): BuiltModel {
  const factory = DECO_FACTORIES[id] ?? waylightsFactory
  return factory({ kind: `prop:deco:${id}`, seed: seed ?? seedFromId(`deco:${id}`) }, ctx)
}

export const decorationFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const raw = desc.variant
  const id = raw && raw in DECO_FACTORIES ? (raw as DecorationId) : 'waylights'
  return createDecoration(id, ctx, desc.seed)
}

registerModel('prop:decoration', decorationFactory)
for (const id of decorationOrder) {
  registerModel(`prop:deco:${id}`, DECO_FACTORIES[id])
}
