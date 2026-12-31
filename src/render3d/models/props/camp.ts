/**
 * L05 camp props: A-frame canvas tent, stone-ring campfire with animated
 * emissive flames + the lane's single permitted PointLight, cooking
 * tripod with pot, and the composed camp set placed at CAMP.
 *
 * Reference: src/scenes/art.ts tent()/camp().
 */
import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { BuiltModel, ModelFactory, PropDesc } from '../../contracts'
import {
  anchor,
  box,
  cone,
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
import { streetlampFactory } from './street'
import { barrelFactory, crateFactory } from './containers'

// ---------------------------------------------------------------------------
// Canvas tent — two sloped panels, end poles, ridge pole, guy lines.
// ---------------------------------------------------------------------------

export const tentFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const variant = pickVariant(desc, ['red', 'blue'], 61)
  const root = group(`prop:tent:${variant}`)
  const clothColor = variant === 'blue' ? 0x5a7f90 : 0x9a6168
  const cloth = mat(ctx, clothColor, { roughness: 0.96 })
  const clothDark = mat(ctx, variant === 'blue' ? 0x3f5a6e : 0x6a3f4a, { roughness: 0.98 })
  const poleMat = mat(ctx, 0x5b3a26, { roughness: 0.85 })
  const ropeMat = mat(ctx, 0xc9b18a, { roughness: 1 })
  const darkMat = mat(ctx, 0x241a26, { roughness: 1, side: THREE.DoubleSide })
  const innerGlow = glowMat(ctx, 0xff9a4d, 0.9, { side: THREE.DoubleSide })

  const W = 1.5 // total width across the ridge
  const H = 1.35 // ridge height
  const L = 2.1 // ridge length (along Z)
  const halfW = W / 2
  const slope = Math.hypot(halfW, H)
  const theta = Math.atan2(H, halfW)

  // Two sloped canvas panels (box X axis tilted into the roof slope).
  for (const s of [-1, 1]) {
    const panel = box(slope, 0.05, L, cloth, s * (W / 4), H / 2, 0)
    panel.rotation.z = -s * theta
    root.add(panel)
    // Darker hem along the eave.
    const hem = box(0.07, 0.09, L + 0.02, clothDark, s * halfW, 0.05, 0)
    root.add(hem)
  }

  // Back triangular wall.
  const tri = new THREE.Shape()
  tri.moveTo(-halfW * 0.96, 0.02)
  tri.lineTo(halfW * 0.96, 0.02)
  tri.lineTo(0, H * 0.96)
  tri.closePath()
  const back = new THREE.Mesh(new THREE.ShapeGeometry(tri), clothDark)
  back.position.z = -L / 2 - 0.005
  back.castShadow = true
  back.receiveShadow = true
  root.add(back)

  // Front opening: dark triangle + warm inner tent glow.
  const opening = new THREE.Mesh(new THREE.ShapeGeometry(tri), darkMat)
  opening.position.z = L / 2 + 0.012
  root.add(opening)
  const glowTri = new THREE.Mesh(new THREE.ShapeGeometry(tri), innerGlow)
  glowTri.scale.set(0.72, 0.72, 1)
  glowTri.position.set(0, 0.12, L / 2 - 0.05)
  root.add(glowTri)

  // Ridge + end poles.
  root.add(rod([0, H + 0.03, -L / 2 - 0.14], [0, H + 0.03, L / 2 + 0.14], 0.035, poleMat))
  for (const z of [-L / 2, L / 2]) {
    root.add(rod([0, 0, z], [0, H, z], 0.04, poleMat))
  }
  // Guy lines + stakes at both ends.
  for (const zEnd of [-L / 2, L / 2]) {
    const zStake = zEnd + Math.sign(zEnd) * 0.42
    for (const sx of [-1, 1]) {
      root.add(rod([0, H * 0.96, zEnd], [sx * 0.82, 0.04, zStake], 0.012, ropeMat, 6))
      root.add(cyl(0.025, 0.03, 0.18, 6, poleMat, sx * 0.82, 0.09, zStake))
    }
  }
  // Small hanging lantern just inside the entrance.
  root.add(box(0.12, 0.16, 0.12, glowMat(ctx, 0xffd38a, 2.0), 0, 0.92, L / 2 - 0.22))

  finalize(root)
  return { root, anchors: { glow: anchor('glow', 0, 0.92, L / 2 - 0.22) } }
}

registerModel('prop:tent', tentFactory)

// ---------------------------------------------------------------------------
// Campfire — stone ring, crossed logs, animated flame and one PointLight.
// ---------------------------------------------------------------------------

export const campfireFactory: ModelFactory<PropDesc> = (desc, ctx): BuiltModel => {
  const root = group('prop:campfire')
  const stoneMat = mat(ctx, 0x6a6070, { roughness: 0.98 })
  const logMat = mat(ctx, 0x5b3a26, { roughness: 0.95 })
  const logEnd = mat(ctx, 0x8a5a38, { roughness: 0.9 })
  const orange = glowMat(ctx, 0xff7a2e, 2.2, { roughness: 0.5 })
  const gold = glowMat(ctx, 0xffc24d, 2.6, { roughness: 0.5 })
  const pale = glowMat(ctx, 0xffe9b0, 3.0, { roughness: 0.4 })

  // Hearth disc.
  root.add(cyl(0.62, 0.7, 0.08, 22, mat(ctx, 0x463844, { roughness: 1 }), 0, 0.04, 0))
  // Stone ring.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), stoneMat)
    stone.position.set(Math.cos(a) * 0.52, 0.1, Math.sin(a) * 0.52)
    stone.scale.set(1, 0.72, 1)
    stone.rotation.set(i * 0.7, i * 1.3, 0)
    stone.castShadow = true
    stone.receiveShadow = true
    root.add(stone)
  }
  // Crossed logs (rods between endpoints).
  root.add(rod([-0.4, 0.17, -0.06], [0.4, 0.15, 0.1], 0.075, logMat))
  root.add(rod([-0.12, 0.18, -0.4], [0.14, 0.16, 0.4], 0.07, logMat))
  root.add(rod([-0.32, 0.25, 0.26], [0.32, 0.23, -0.24], 0.06, logMat))
  // Cut log ends.
  for (const [x, y, z] of [[-0.4, 0.17, -0.06], [0.4, 0.15, 0.1]] as const) {
    const cap = cyl(0.076, 0.076, 0.02, 10, logEnd, x, y, z)
    cap.rotation.z = Math.PI / 2
    root.add(cap)
  }

  // Flame rig: cones with bases at the rig origin so Y scaling grows upward.
  const flame = group('flame-rig')
  flame.position.y = 0.2
  const outer = cone(0.2, 0.62, orange, 0, 0.31, 0, 14)
  const mid = cone(0.13, 0.46, gold, 0.04, 0.23, 0.02, 12)
  const inner = cone(0.07, 0.3, pale, -0.02, 0.15, 0, 10)
  flame.add(outer, mid, inner)
  root.add(flame)

  // The single real light allowed for a prop: warm flickering firelight.
  const light = new THREE.PointLight(0xff8a3d, 11, 11, 2)
  light.position.set(0, 0.85, 0)
  light.castShadow = false
  root.add(light)

  finalize(root)

  const seed = desc.seed
  return {
    root,
    anchors: { flame, light },
    update: (_dt, t) => {
      const flick = 0.85 + Math.sin(t * 13.1 + seed) * 0.12 + Math.sin(t * 29.7 + seed * 2) * 0.06
      flame.scale.set(1 + Math.sin(t * 17) * 0.04, flick, 1 + Math.cos(t * 15) * 0.04)
      flame.rotation.y = t * 1.4
      orange.emissiveIntensity = 2.0 + Math.sin(t * 19.3 + seed) * 0.5
      gold.emissiveIntensity = 2.4 + Math.sin(t * 23.7 + seed) * 0.5
      light.intensity = 9.5 + Math.sin(t * 23.1 + seed) * 2.4 + Math.sin(t * 7.7) * 1.4
    },
  }
}

registerModel('prop:campfire', campfireFactory)

// ---------------------------------------------------------------------------
// Cooking tripod + pot
// ---------------------------------------------------------------------------

export const cookingRigFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = group('prop:cooking-rig')
  const metal = mat(ctx, 0x39415a, { roughness: 0.4, metalness: 0.8 })
  const potMat = mat(ctx, 0x2f3a46, { roughness: 0.45, metalness: 0.75 })
  const stewMat = mat(ctx, 0x7a5230, { roughness: 0.7 })

  const apex: [number, number, number] = [0, 1.38, 0]
  root.add(rod(apex, [0.6, 0, 0.34], 0.035, metal))
  root.add(rod(apex, [-0.6, 0, 0.34], 0.035, metal))
  root.add(rod(apex, [0, 0, -0.62], 0.035, metal))
  // Chain + hook.
  root.add(rod([0, 1.34, 0], [0, 0.98, 0], 0.012, metal, 6))
  // Pot body, rim, stew surface and handle.
  root.add(cyl(0.3, 0.24, 0.32, 20, potMat, 0, 0.66, 0))
  const rim = torus(0.3, 0.025, metal, 0, 0.82, 0, 8, 22)
  rim.rotation.x = Math.PI / 2
  root.add(rim)
  const stew = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), stewMat)
  stew.rotation.x = -Math.PI / 2
  stew.position.y = 0.815
  stew.receiveShadow = true
  root.add(stew)
  const handle = torus(0.2, 0.02, metal, 0, 0.82, 0, 8, 20, Math.PI)
  root.add(handle)
  root.add(box(0.06, 0.1, 0.06, metal, 0.28, 0.8, 0))
  root.add(box(0.06, 0.1, 0.06, metal, -0.28, 0.8, 0))
  // A couple of root vegetables beside the pot.
  root.add(sphere(0.09, mat(ctx, 0xc98a4b, { roughness: 0.9 }), 0.42, 0.09, 0.18, 10, 8))
  root.add(sphere(0.08, mat(ctx, 0xd8b06a, { roughness: 0.9 }), 0.5, 0.08, -0.02, 10, 8))

  finalize(root)
  return { root, anchors: {} }
}

registerModel('prop:cooking-rig', cookingRigFactory)

// ---------------------------------------------------------------------------
// Composed camp set (placed at CAMP by the props layer).
// ---------------------------------------------------------------------------

export const campSetFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = group('prop:camp-set')
  const updaters: Array<(dt: number, t: number) => void> = []
  const anchors: Record<string, THREE.Object3D> = {}

  const addPiece = (built: BuiltModel, x: number, z: number, rotY = 0): void => {
    built.root.position.set(x, 0, z)
    built.root.rotation.y = rotY
    root.add(built.root)
    if (built.update) updaters.push(built.update)
    Object.assign(anchors, built.anchors)
  }

  // Layout around the CAMP tile centre; compact so neighbouring data points
  // (tide-glass lantern, memory bench, observatory pad) stay clear.
  const fire = campfireFactory({ kind: 'prop:campfire', seed: desc.seed + 1 }, ctx)
  addPiece(fire, -0.35, 0.25)
  addPiece(cookingRigFactory({ kind: 'prop:cooking-rig', seed: desc.seed + 2 }, ctx), 0.95, -0.45, -0.15)
  addPiece(tentFactory({ kind: 'prop:tent', variant: 'red', seed: desc.seed + 3 }, ctx), -0.8, -1.25, 0.06)
  addPiece(streetlampFactory({ kind: 'prop:streetlamp', variant: 'warm', seed: desc.seed + 4 }, ctx), 1.45, 0.85)
  addPiece(crateFactory({ kind: 'prop:crate', variant: 'wood', seed: desc.seed + 5 }, ctx), -1.5, 0.85, 0.3)
  addPiece(barrelFactory({ kind: 'prop:barrel', seed: desc.seed + 6 }, ctx), -0.85, 1.35, 0)

  finalize(root)
  return {
    root,
    anchors,
    update: (dt, t) => {
      for (const u of updaters) u(dt, t)
    },
  }
}

registerModel('prop:camp-set', campSetFactory)
