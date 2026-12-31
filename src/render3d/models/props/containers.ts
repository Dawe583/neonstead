/**
 * L05 container props: wooden + metal crates, banded barrels, water/fuel
 * tanks, the supply cache bin and a generic planter box.
 *
 * Visual source of truth: src/scenes/art.ts crate()/barrel()/supplyCrate()
 * and the colony camp composition. Rebuilt as real PBR geometry.
 */
import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuiltModel, ModelContext, ModelFactory, PropDesc } from '../../contracts'
import {
  anchor,
  box,
  cyl,
  finalize,
  glowMat,
  group,
  mat,
  pickVariant,
  rod,
  sphere,
  torus,
} from './propKit'

// ---------------------------------------------------------------------------
// Crate — wooden slat crate or reinforced alloy transport crate.
// ---------------------------------------------------------------------------

export const crateFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const variant = pickVariant(desc, ['wood', 'metal'], 11)
  return variant === 'metal' ? buildMetalCrate(ctx, desc.seed) : buildWoodCrate(ctx, desc.seed)
}

function buildWoodCrate(ctx: ModelContext, seed: number): BuiltModel {
  const root = group('prop:crate:wood')
  const p = ctx.palette
  const s = 0.74
  const body = mat(ctx, p.wood, { roughness: 0.92 })
  const slat = mat(ctx, p.woodDark, { roughness: 0.95 })
  const edge = mat(ctx, 0x6e4630, { roughness: 0.88 })
  const label = glowMat(ctx, seed % 2 ? p.gold : p.mint, 0.9)

  root.add(box(s, s, s, body, 0, s / 2, 0))
  // Corner posts.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      root.add(box(0.1, s + 0.04, 0.1, edge, sx * (s / 2 - 0.01), s / 2, sz * (s / 2 - 0.01)))
    }
  }
  // Top + bottom rails on every face.
  for (const sz of [-1, 1]) {
    root.add(box(s + 0.06, 0.09, 0.07, slat, 0, s - 0.05, sz * (s / 2 + 0.005)))
    root.add(box(s + 0.06, 0.09, 0.07, slat, 0, 0.06, sz * (s / 2 + 0.005)))
  }
  for (const sx of [-1, 1]) {
    root.add(box(0.07, 0.09, s + 0.06, slat, sx * (s / 2 + 0.005), s - 0.05, 0))
    root.add(box(0.07, 0.09, s + 0.06, slat, sx * (s / 2 + 0.005), 0.06, 0))
  }
  // Diagonal brace on the south face.
  const brace = box(s * 1.28, 0.08, 0.045, edge, 0, s / 2, s / 2 + 0.035)
  brace.rotation.z = 0.72
  root.add(brace)
  // Glowing inventory label plate.
  root.add(box(0.2, 0.13, 0.025, label, s * 0.2, s * 0.62, s / 2 + 0.04))

  finalize(root)
  return { root, anchors: { label: anchor('label', s * 0.2, s * 0.62, s / 2 + 0.05) } }
}

function buildMetalCrate(ctx: ModelContext, seed: number): BuiltModel {
  const root = group('prop:crate:metal')
  const p = ctx.palette
  const s = 0.8
  const body = mat(ctx, p.metal, { roughness: 0.38, metalness: 0.72 })
  const frame = mat(ctx, p.metalDark, { roughness: 0.45, metalness: 0.8 })
  const inset = mat(ctx, 0x46506a, { roughness: 0.5, metalness: 0.65 })
  const label = glowMat(ctx, seed % 2 ? p.cyan : p.neonPink, 1.4)

  root.add(box(s, s * 0.86, s, body, 0, s * 0.43, 0))
  // Reinforced corner frame.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      root.add(box(0.12, s * 0.9, 0.12, frame, sx * (s / 2 - 0.02), s * 0.45, sz * (s / 2 - 0.02)))
      root.add(sphere(0.045, frame, sx * (s / 2 - 0.02), s * 0.86, sz * (s / 2 - 0.02), 8, 6))
    }
  }
  // Lid seam + top ribs.
  root.add(box(s + 0.04, 0.1, s + 0.04, frame, 0, s * 0.88, 0))
  for (const x of [-0.22, 0.22]) root.add(box(0.08, 0.06, s * 0.9, inset, x, s * 0.95, 0))
  // Recessed front panel + glowing strip.
  root.add(box(s * 0.68, s * 0.5, 0.04, inset, 0, s * 0.42, s / 2 + 0.015))
  root.add(box(s * 0.5, 0.07, 0.03, label, 0, s * 0.5, s / 2 + 0.045))
  // Side carry handles.
  for (const sx of [-1, 1]) {
    const handle = torus(0.11, 0.022, frame, sx * (s / 2 + 0.03), s * 0.55, 0, 6, 14)
    handle.rotation.y = Math.PI / 2
    root.add(handle)
  }

  finalize(root)
  return { root, anchors: { glow: anchor('glow', 0, s * 0.5, s / 2 + 0.06) } }
}

registerModel('prop:crate', crateFactory)

// ---------------------------------------------------------------------------
// Barrel — bulged lathe body with three metal bands, lid and bung.
// ---------------------------------------------------------------------------

const BARREL_COLORS = {
  rust: 0xa8584a,
  teal: 0x3f8088,
  olive: 0x80704e,
} as const

export const barrelFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = group('prop:barrel')
  const variant = pickVariant(desc, ['rust', 'teal', 'olive'], 23) as keyof typeof BARREL_COLORS
  const p = ctx.palette
  const bodyMat = mat(ctx, BARREL_COLORS[variant], { roughness: 0.62, metalness: 0.25 })
  const bandMat = mat(ctx, p.metalDark, { roughness: 0.42, metalness: 0.82 })
  const lidMat = mat(ctx, 0x4a4050, { roughness: 0.5, metalness: 0.7 })
  const labelMat = glowMat(ctx, variant === 'teal' ? p.mint : p.gold, 1.0)

  // Bulged stave profile (radius, height).
  const profile = [
    new THREE.Vector2(0.3, 0.0),
    new THREE.Vector2(0.34, 0.05),
    new THREE.Vector2(0.375, 0.24),
    new THREE.Vector2(0.385, 0.45),
    new THREE.Vector2(0.375, 0.66),
    new THREE.Vector2(0.34, 0.85),
    new THREE.Vector2(0.31, 0.9),
    new THREE.Vector2(0.3, 0.92),
  ]
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 20), bodyMat)
  body.castShadow = true
  body.receiveShadow = true
  root.add(body)

  for (const y of [0.2, 0.46, 0.72]) {
    const band = torus(0.372, 0.028, bandMat, 0, y, 0, 8, 22)
    band.rotation.x = Math.PI / 2
    root.add(band)
  }
  root.add(cyl(0.31, 0.31, 0.045, 20, lidMat, 0, 0.93, 0))
  root.add(cyl(0.05, 0.05, 0.04, 10, bandMat, 0.12, 0.965, 0))
  // Small inventory label on the south face.
  root.add(box(0.17, 0.13, 0.025, labelMat, 0, 0.5, 0.382))

  finalize(root)
  return { root, anchors: { label: anchor('label', 0, 0.5, 0.4) } }
}

registerModel('prop:barrel', barrelFactory)

// ---------------------------------------------------------------------------
// Tank — vertical water / fuel tank on legs with bands, hatch and gauge.
// ---------------------------------------------------------------------------

export const tankFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const variant = pickVariant(desc, ['water', 'fuel'], 37)
  const isWater = variant === 'water'
  const root = group(`prop:tank:${variant}`)
  const p = ctx.palette
  const bodyColor = isWater ? 0x3a7d8c : p.rust
  const bodyMat = mat(ctx, bodyColor, { roughness: 0.42, metalness: 0.55 })
  const frame = mat(ctx, p.metalDark, { roughness: 0.45, metalness: 0.8 })
  const gaugeMat = glowMat(ctx, isWater ? p.cyan : p.gold, 1.6)

  // Four legs.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      root.add(cyl(0.05, 0.06, 0.55, 8, frame, sx * 0.4, 0.275, sz * 0.4))
    }
  }
  // Main vessel + domed top.
  root.add(cyl(0.52, 0.52, 1.28, 24, bodyMat, 0, 1.18, 0))
  const dome = sphere(0.52, bodyMat, 0, 1.82, 0, 24, 12)
  dome.scale.y = 0.45
  root.add(dome)
  // Reinforcing bands.
  for (const y of [0.82, 1.5]) {
    const band = torus(0.525, 0.03, frame, 0, y, 0, 8, 26)
    band.rotation.x = Math.PI / 2
    root.add(band)
  }
  // Top hatch + vent.
  root.add(cyl(0.17, 0.19, 0.12, 14, frame, 0, 2.08, 0))
  root.add(cyl(0.05, 0.05, 0.22, 8, frame, 0.28, 2.02, 0))
  // Side pipe run with a valve wheel.
  root.add(rod([0.5, 1.5, 0], [0.82, 1.5, 0], 0.05, frame))
  root.add(rod([0.82, 1.5, 0], [0.82, 0.62, 0], 0.05, frame))
  const wheel = torus(0.12, 0.02, frame, 0.82, 1.05, 0, 6, 16)
  root.add(wheel)
  root.add(rod([0.82, 1.05, 0], [0.82, 1.05, 0.12], 0.018, frame))
  // Front gauge box with glowing readout.
  root.add(box(0.24, 0.2, 0.1, frame, -0.18, 1.32, 0.5))
  root.add(box(0.15, 0.09, 0.03, gaugeMat, -0.18, 1.33, 0.56))
  // Fuel hazard stripe / water droplet marker.
  root.add(box(0.34, 0.12, 0.03, mat(ctx, isWater ? p.water : p.gold, { roughness: 0.5 }), 0.12, 0.95, 0.525))

  finalize(root)
  return { root, anchors: { glow: anchor('glow', -0.18, 1.33, 0.58) } }
}

registerModel('prop:tank', tankFactory)

// ---------------------------------------------------------------------------
// Supply cache bin — open heavy crate with alloy/circuit contents.
// ---------------------------------------------------------------------------

export const supplyCacheFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = group('prop:supply-cache')
  const p = ctx.palette
  const W = 1.5
  const D = 1.0
  const wallH = 0.62
  const wallY = 0.1 + wallH / 2
  const wallMat = mat(ctx, 0x7a5e58, { roughness: 0.9 })
  const rimMat = mat(ctx, 0xa07e6a, { roughness: 0.82 })
  const darkMat = mat(ctx, 0x4a3a40, { roughness: 0.95 })
  const alloyMat = mat(ctx, 0xd8b48a, { roughness: 0.32, metalness: 0.85 })
  const boardMat = mat(ctx, 0x24424a, { roughness: 0.5, metalness: 0.3 })
  const chipMat = glowMat(ctx, p.mint, 1.7)

  // Floor + four walls.
  root.add(box(W, 0.1, D, darkMat, 0, 0.05, 0))
  root.add(box(W, wallH, 0.09, wallMat, 0, wallY, D / 2 - 0.045))
  root.add(box(W, wallH, 0.09, wallMat, 0, wallY, -D / 2 + 0.045))
  root.add(box(0.09, wallH, D, wallMat, W / 2 - 0.045, wallY, 0))
  root.add(box(0.09, wallH, D, wallMat, -W / 2 + 0.045, wallY, 0))
  // Top rim + corner posts.
  for (const z of [-D / 2, D / 2]) root.add(box(W + 0.08, 0.1, 0.12, rimMat, 0, 0.74, z))
  for (const x of [-W / 2, W / 2]) root.add(box(0.12, 0.1, D + 0.08, rimMat, x, 0.74, 0))
  for (const x of [-W / 2 + 0.02, W / 2 - 0.02]) {
    for (const z of [-D / 2 + 0.02, D / 2 - 0.02]) {
      root.add(box(0.11, 0.72, 0.11, darkMat, x, 0.36, z))
    }
  }
  // Latch on the front.
  root.add(box(0.14, 0.18, 0.05, mat(ctx, p.gold, { metalness: 0.8, roughness: 0.35 }), 0, 0.52, D / 2 + 0.02))
  // Contents: alloy ingots, circuit bundle, ration pack.
  const ingot1 = box(0.32, 0.12, 0.2, alloyMat, -0.38, 0.2, 0.12)
  ingot1.rotation.y = 0.2
  const ingot2 = box(0.28, 0.11, 0.18, alloyMat, -0.34, 0.32, 0.1)
  ingot2.rotation.y = -0.15
  root.add(ingot1, ingot2)
  root.add(box(0.3, 0.07, 0.3, boardMat, 0.32, 0.17, 0.05))
  root.add(box(0.12, 0.04, 0.12, chipMat, 0.32, 0.225, 0.05))
  root.add(box(0.36, 0.26, 0.28, mat(ctx, 0xc7af88, { roughness: 0.95 }), 0.02, 0.23, -0.26))
  // Lid propped open against the back rim.
  const lid = box(W * 0.98, 0.08, D * 0.98, rimMat, 0, 0.92, -D / 2 - 0.18)
  lid.rotation.x = -0.62
  root.add(lid)

  finalize(root)
  return { root, anchors: { glow: anchor('glow', 0.32, 0.24, 0.05) } }
}

registerModel('prop:supply-cache', supplyCacheFactory)

// ---------------------------------------------------------------------------
// Planter box — raised wooden herb/flower box with leafy tufts.
// ---------------------------------------------------------------------------

export const planterFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = group('prop:planter')
  const p = ctx.palette
  const W = 1.5
  const D = 0.58
  const woodMat = mat(ctx, p.wood, { roughness: 0.92 })
  const rimMat = mat(ctx, p.woodDark, { roughness: 0.9 })
  const soilMat = mat(ctx, 0x3a2a22, { roughness: 1 })
  const leafMat = mat(ctx, p.foliage, { roughness: 0.85 })
  const leafLight = mat(ctx, 0x6fb377, { roughness: 0.8 })

  root.add(box(W, 0.38, D, woodMat, 0, 0.19, 0))
  for (const z of [-D / 2, D / 2]) root.add(box(W + 0.08, 0.09, 0.08, rimMat, 0, 0.4, z))
  for (const x of [-W / 2, W / 2]) root.add(box(0.08, 0.09, D + 0.08, rimMat, x, 0.4, 0))
  root.add(box(W - 0.14, 0.08, D - 0.14, soilMat, 0, 0.4, 0))

  for (let i = 0; i < 5; i++) {
    const x = -0.56 + i * 0.28
    const h = 0.22 + ((desc.seed + i * 7) % 5) * 0.03
    root.add(cyl(0.02, 0.03, h, 6, leafMat, x, 0.44 + h / 2, 0))
    const tuft = sphere(0.13, i % 2 ? leafLight : leafMat, x, 0.46 + h, 0, 10, 8)
    tuft.scale.set(1, 0.85, 1)
    root.add(tuft)
    for (const side of [-1, 1]) {
      const leaf = sphere(0.09, leafLight, x + side * 0.09, 0.44 + h * 0.7, side * 0.05, 8, 6)
      leaf.scale.set(1.5, 0.5, 0.8)
      leaf.rotation.z = side * 0.5
      root.add(leaf)
    }
  }

  finalize(root)
  return { root, anchors: {} }
}

registerModel('prop:planter', planterFactory)
