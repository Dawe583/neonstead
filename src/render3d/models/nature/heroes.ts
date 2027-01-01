/**
 * L06 nature lane — hero flora/rock factories.
 *
 * Every factory builds detailed stylized-realistic geometry (layered folded
 * leaves, branched trunks, ribbed columns, faceted rocks, clustered fungi),
 * shares PBR materials through the nature material cache, tracks its own
 * geometries for disposal, and registers as `nature:<kind>`.
 *
 * Variation is fully deterministic from desc.seed + desc.variant
 * (`${zone}:${0..2}` produced by the nature layer). No Math.random.
 */
import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import type { ModelFactory, PropDesc } from '../../contracts'
import { hash01 } from '../../coords'
import type { HeroNatureKind } from './scatter'
import {
  natureMaterials,
  shadowAll,
  mergeGeometries,
  leafGeometry,
  rockGeometry,
  ribbedColumnGeometry,
  branchGeometry,
  parseVariant,
} from './natureKit'

type HeroFactory = ModelFactory<PropDesc>

function disposeGeometries(geos: THREE.BufferGeometry[]): () => void {
  return () => {
    for (const g of geos) g.dispose()
  }
}

// ---------------------------------------------------------------------------
// Alien agave / rosette succulent
// ---------------------------------------------------------------------------

export const agaveFactory: HeroFactory = (desc, ctx) => {
  const mats = natureMaterials(ctx.materials)
  const root = new THREE.Group()
  root.name = 'nature-agave'
  const geos: THREE.BufferGeometry[] = []
  const keep = <G extends THREE.BufferGeometry>(g: G): G => {
    geos.push(g)
    return g
  }
  const seed = desc.seed

  const outer: THREE.BufferGeometry[] = []
  const inner: THREE.BufferGeometry[] = []
  const rings = [
    { n: 12, reach: 1.05, height: 0.42, droop: 1.0, width: 0.17, fold: 0.4, y: 0.1, inner: false },
    { n: 9, reach: 0.82, height: 0.78, droop: 0.55, width: 0.15, fold: 0.42, y: 0.12, inner: false },
    { n: 7, reach: 0.5, height: 1.02, droop: 0.15, width: 0.13, fold: 0.45, y: 0.14, inner: true },
    { n: 4, reach: 0.16, height: 1.2, droop: 0, width: 0.1, fold: 0.5, y: 0.16, inner: true },
  ]
  let leafIndex = 0
  for (const ring of rings) {
    for (let i = 0; i < ring.n; i++) {
      const yaw = (i / ring.n) * Math.PI * 2 + hash01(seed, leafIndex, 1) * 0.5
      const g = keep(
        leafGeometry({
          reach: ring.reach * (0.9 + hash01(seed, leafIndex, 2) * 0.2),
          height: ring.height * (0.9 + hash01(seed, leafIndex, 3) * 0.2),
          droop: ring.droop,
          width: ring.width,
          fold: ring.fold,
          rows: 6,
        }),
      )
      g.translate(0, ring.y, 0)
      g.rotateY(yaw)
      if (ring.inner) inner.push(g)
      else outer.push(g)
      leafIndex++
    }
  }

  root.add(new THREE.Mesh(keep(mergeGeometries(outer)), mats.leafOuter))
  root.add(new THREE.Mesh(keep(mergeGeometries(inner)), mats.leafInner))

  const crown = new THREE.Mesh(keep(new THREE.SphereGeometry(0.2, 12, 8)), mats.leafInner)
  crown.scale.set(1, 0.7, 1)
  crown.position.y = 0.16
  root.add(crown)

  const heart = new THREE.Mesh(keep(new THREE.SphereGeometry(0.09, 10, 8)), mats.biolumeMint)
  heart.position.y = 0.46
  root.add(heart)

  const glow = new THREE.Object3D()
  glow.position.set(0, 0.55, 0)
  root.add(glow)

  shadowAll(root)
  heart.castShadow = false
  return { root, anchors: { glow }, dispose: disposeGeometries(geos) }
}

// ---------------------------------------------------------------------------
// Bioluminescent canopy tree: trunk + branches + layered faceted foliage + glow
// ---------------------------------------------------------------------------

export const canopyTreeFactory: HeroFactory = (desc, ctx) => {
  const mats = natureMaterials(ctx.materials)
  const root = new THREE.Group()
  root.name = 'nature-canopy-tree'
  const geos: THREE.BufferGeometry[] = []
  const keep = <G extends THREE.BufferGeometry>(g: G): G => {
    geos.push(g)
    return g
  }
  const seed = desc.seed
  const { variant } = parseVariant(desc.variant, seed)
  const foliageMats = mats.foliage[variant]
  const glowMat = [mats.biolumeMint, mats.biolumeViolet, mats.biolumeBlue][variant]

  // Trunk + root flare + branches, merged into one bark mesh.
  const bark: THREE.BufferGeometry[] = []
  bark.push(keep(new THREE.CylinderGeometry(0.2, 0.42, 3.2, 10, 3)).translate(0, 1.6, 0))
  for (let i = 0; i < 5; i++) {
    const yaw = (i / 5) * Math.PI * 2 + hash01(seed, i, 11) * 0.4
    bark.push(
      keep(
        branchGeometry(
          new THREE.Vector3(0, 0.3, 0),
          new THREE.Vector3(Math.cos(yaw) * 0.6, 0.06, Math.sin(yaw) * 0.6),
          0.15,
          0.05,
          6,
        ),
      ),
    )
  }
  for (let i = 0; i < 6; i++) {
    const y0 = 2.1 + i * 0.17
    const yaw = (i / 6) * Math.PI * 2 + hash01(seed, i, 21) * 0.8
    const reach = 0.95 + hash01(seed, i, 22) * 0.7
    const end = new THREE.Vector3(
      Math.cos(yaw) * reach,
      3.25 + hash01(seed, i, 23) * 0.75,
      Math.sin(yaw) * reach,
    )
    bark.push(
      keep(
        branchGeometry(
          new THREE.Vector3(0, y0, 0),
          end,
          0.13 - i * 0.008,
          0.05,
          7,
        ),
      ),
    )
    if (i % 2 === 0) {
      const forkStart = end.clone().add(new THREE.Vector3(0, -0.15, 0))
      const forkEnd = end
        .clone()
        .add(new THREE.Vector3(Math.cos(yaw + 0.7) * 0.5, 0.45, Math.sin(yaw + 0.7) * 0.5))
      bark.push(keep(branchGeometry(forkStart, forkEnd, 0.06, 0.025, 6)))
    }
  }
  root.add(new THREE.Mesh(keep(mergeGeometries(bark)), mats.bark))

  // Layered foliage clusters (lower wide, upper tight), merged per depth layer.
  const layers = [
    { y: 3.55, count: 6, ring: 1.3, rMin: 1.05, rMax: 1.45, mat: 0 },
    { y: 4.4, count: 5, ring: 0.85, rMin: 0.9, rMax: 1.2, mat: 1 },
    { y: 5.2, count: 4, ring: 0.42, rMin: 0.75, rMax: 1.0, mat: 2 },
  ]
  const buckets: THREE.BufferGeometry[][] = [[], [], []]
  const blobCentres: { p: THREE.Vector3; r: number }[] = []
  let blobIndex = 0
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      const yaw = (i / layer.count) * Math.PI * 2 + hash01(seed, blobIndex, 31) * 0.7
      const ringR = layer.ring * (0.85 + hash01(seed, blobIndex, 32) * 0.3)
      const r = layer.rMin + hash01(seed, blobIndex, 33) * (layer.rMax - layer.rMin)
      const p = new THREE.Vector3(
        Math.cos(yaw) * ringR,
        layer.y + (hash01(seed, blobIndex, 34) - 0.5) * 0.35,
        Math.sin(yaw) * ringR,
      )
      const g = keep(rockGeometry(r, 1, seed + blobIndex * 17, 0.72, 0.22))
      g.translate(p.x, p.y, p.z)
      buckets[layer.mat].push(g)
      blobCentres.push({ p, r })
      blobIndex++
    }
    // Centre mass for the layer.
    const cr = layer.rMax * 1.12
    const cg = keep(rockGeometry(cr, 1, seed + blobIndex * 17, 0.74, 0.2))
    cg.translate(0, layer.y + 0.12, 0)
    buckets[layer.mat].push(cg)
    blobCentres.push({ p: new THREE.Vector3(0, layer.y + 0.12, 0), r: cr })
    blobIndex++
  }
  for (let m = 0; m < 3; m++) {
    root.add(new THREE.Mesh(keep(mergeGeometries(buckets[m])), foliageMats[m]))
  }

  // Emissive spots scattered over the foliage surface (one instanced draw).
  const spotCount = 22
  const spots = new THREE.InstancedMesh(
    keep(new THREE.SphereGeometry(0.075, 8, 6)),
    glowMat,
    spotCount,
  )
  const dummy = new THREE.Object3D()
  for (let i = 0; i < spotCount; i++) {
    const blob = blobCentres[Math.floor(hash01(seed, i, 41) * blobCentres.length) % blobCentres.length]
    const theta = 0.3 + hash01(seed, i, 42) * 1.9
    const phi = hash01(seed, i, 43) * Math.PI * 2
    const dir = new THREE.Vector3(
      Math.sin(theta) * Math.cos(phi),
      Math.cos(theta),
      Math.sin(theta) * Math.sin(phi),
    )
    dummy.position.copy(blob.p).addScaledVector(dir, blob.r * 0.92)
    const s = 0.7 + hash01(seed, i, 44) * 0.8
    dummy.scale.setScalar(s)
    dummy.updateMatrix()
    spots.setMatrixAt(i, dummy.matrix)
  }
  spots.instanceMatrix.needsUpdate = true
  root.add(spots)

  // Hanging glow pods under the canopy.
  const pods: THREE.BufferGeometry[] = []
  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * Math.PI * 2 + hash01(seed, i, 51)
    const g = keep(new THREE.SphereGeometry(0.11, 10, 8))
    g.scale(0.8, 1.7, 0.8)
    g.translate(Math.cos(yaw) * (0.8 + hash01(seed, i, 52) * 0.5), 3.15 + hash01(seed, i, 53) * 0.4, Math.sin(yaw) * (0.8 + hash01(seed, i, 54) * 0.5))
    pods.push(g)
  }
  root.add(new THREE.Mesh(keep(mergeGeometries(pods)), glowMat))

  const glow = new THREE.Object3D()
  glow.position.set(0, 4.4, 0)
  root.add(glow)

  shadowAll(root)
  spots.castShadow = false
  return { root, anchors: { glow }, dispose: disposeGeometries(geos) }
}

// ---------------------------------------------------------------------------
// Dead tree: bare branching silhouette
// ---------------------------------------------------------------------------

export const deadTreeFactory: HeroFactory = (desc, ctx) => {
  const mats = natureMaterials(ctx.materials)
  const root = new THREE.Group()
  root.name = 'nature-dead-tree'
  const geos: THREE.BufferGeometry[] = []
  const keep = <G extends THREE.BufferGeometry>(g: G): G => {
    geos.push(g)
    return g
  }
  const seed = desc.seed

  const wood: THREE.BufferGeometry[] = []
  const trunk = keep(new THREE.CylinderGeometry(0.13, 0.3, 3.0, 9, 3))
  trunk.translate(0, 1.5, 0)
  trunk.rotateZ(0.05)
  wood.push(trunk)

  for (let i = 0; i < 8; i++) {
    const y0 = 1.45 + hash01(seed, i, 61) * 1.35
    const yaw = (i / 8) * Math.PI * 2 + hash01(seed, i, 62) * 0.9
    const len = 0.7 + hash01(seed, i, 63) * 0.8
    const start = new THREE.Vector3(0, y0, 0)
    const end = new THREE.Vector3(
      Math.cos(yaw) * len,
      y0 + 0.35 + hash01(seed, i, 64) * 0.55,
      Math.sin(yaw) * len,
    )
    wood.push(keep(branchGeometry(start, end, 0.1 - i * 0.006, 0.035, 6)))
    if (i % 2 === 0) {
      const fork = end
        .clone()
        .add(new THREE.Vector3(Math.cos(yaw + 0.8) * 0.45, 0.4, Math.sin(yaw + 0.8) * 0.45))
      wood.push(keep(branchGeometry(end, fork, 0.04, 0.015, 5)))
    }
  }
  // Broken stubs.
  for (let i = 0; i < 3; i++) {
    const yaw = hash01(seed, i, 71) * Math.PI * 2
    wood.push(
      keep(
        branchGeometry(
          new THREE.Vector3(0, 0.9 + i * 0.5, 0),
          new THREE.Vector3(Math.cos(yaw) * 0.35, 1.05 + i * 0.5, Math.sin(yaw) * 0.35),
          0.09,
          0.05,
          6,
        ),
      ),
    )
  }
  root.add(new THREE.Mesh(keep(mergeGeometries(wood)), mats.barkDead))

  const crown = new THREE.Object3D()
  crown.position.set(0, 3.1, 0)
  root.add(crown)

  shadowAll(root)
  return { root, anchors: { crown }, dispose: disposeGeometries(geos) }
}

// ---------------------------------------------------------------------------
// Dune cactus (saguaro / tall / barrel variants) with ribs, arms, spines, flower
// ---------------------------------------------------------------------------

export const cactusFactory: HeroFactory = (desc, ctx) => {
  const mats = natureMaterials(ctx.materials)
  const root = new THREE.Group()
  root.name = 'nature-cactus'
  const geos: THREE.BufferGeometry[] = []
  const keep = <G extends THREE.BufferGeometry>(g: G): G => {
    geos.push(g)
    return g
  }
  const seed = desc.seed
  const { variant } = parseVariant(desc.variant, seed)

  const body: THREE.BufferGeometry[] = []
  let spineCount = 26
  let spineHeight = 2.4

  if (variant === 2) {
    // Barrel cactus.
    spineHeight = 1.15
    spineCount = 42
    body.push(keep(ribbedColumnGeometry(0.42, 0.52, 1.15, 12, 24, 4)))
    body[body.length - 1].translate(0, 0.575, 0)
    const cap = keep(new THREE.SphereGeometry(0.42, 20, 12))
    cap.scale(1, 0.8, 1)
    cap.translate(0, 1.12, 0)
    body.push(cap)
  } else {
    const h = variant === 1 ? 3.1 : 2.5
    spineHeight = h
    body.push(keep(ribbedColumnGeometry(0.26, 0.37, h, 10, 20, 5)))
    body[body.length - 1].translate(0, h / 2, 0)
    const cap = keep(new THREE.SphereGeometry(0.26, 16, 10))
    cap.translate(0, h, 0)
    body.push(cap)

    const arms = variant === 1 ? 1 : 2
    for (let a = 0; a < arms; a++) {
      const side = a === 0 ? 1 : -1
      const armY = h * 0.52 + a * 0.32
      body.push(
        keep(
          branchGeometry(
            new THREE.Vector3(0, armY, 0),
            new THREE.Vector3(side * 0.52, armY + 0.08, 0),
            0.16,
            0.13,
            10,
          ),
        ),
      )
      const upH = 0.75 + hash01(seed, a, 81) * 0.3
      const col = keep(ribbedColumnGeometry(0.12, 0.14, upH, 8, 12, 2))
      col.translate(side * 0.52, armY + upH / 2, 0)
      body.push(col)
      const acap = keep(new THREE.SphereGeometry(0.12, 12, 8))
      acap.translate(side * 0.52, armY + upH, 0)
      body.push(acap)
    }
  }
  root.add(new THREE.Mesh(keep(mergeGeometries(body)), mats.cactus))

  // Spines as one instanced cone set.
  const spines = new THREE.InstancedMesh(
    keep(new THREE.ConeGeometry(0.022, 0.12, 5)),
    mats.spine,
    spineCount,
  )
  const dummy = new THREE.Object3D()
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < spineCount; i++) {
    const y = 0.25 + hash01(seed, i, 91) * Math.max(0.4, spineHeight - 0.4)
    const theta = hash01(seed, i, 92) * Math.PI * 2
    const radius = (variant === 2 ? 0.47 : 0.3) + 0.02
    const radial = new THREE.Vector3(Math.cos(theta), 0.25, Math.sin(theta)).normalize()
    dummy.position.set(Math.cos(theta) * radius, y, Math.sin(theta) * radius)
    dummy.quaternion.setFromUnitVectors(up, radial)
    dummy.scale.setScalar(0.8 + hash01(seed, i, 93) * 0.7)
    dummy.updateMatrix()
    spines.setMatrixAt(i, dummy.matrix)
  }
  spines.instanceMatrix.needsUpdate = true
  root.add(spines)

  // Crown flower.
  const flower: THREE.BufferGeometry[] = []
  const topY = variant === 2 ? 1.32 : spineHeight + 0.08
  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * Math.PI * 2
    const petal = keep(new THREE.SphereGeometry(0.07, 8, 6))
    petal.scale(1, 0.5, 1.5)
    petal.translate(Math.cos(yaw) * 0.09, topY, Math.sin(yaw) * 0.09)
    petal.rotateY(-yaw)
    flower.push(petal)
  }
  const centre = keep(new THREE.SphereGeometry(0.06, 10, 8))
  centre.translate(0, topY + 0.02, 0)
  flower.push(centre)
  root.add(new THREE.Mesh(keep(mergeGeometries(flower)), mats.flowerPink))

  shadowAll(root)
  return { root, anchors: {}, dispose: disposeGeometries(geos) }
}

// ---------------------------------------------------------------------------
// Coast reed cluster: many stems + cattail heads + blade leaves + mud mound
// ---------------------------------------------------------------------------

export const reedClusterFactory: HeroFactory = (desc, ctx) => {
  const mats = natureMaterials(ctx.materials)
  const root = new THREE.Group()
  root.name = 'nature-reed-cluster'
  const geos: THREE.BufferGeometry[] = []
  const keep = <G extends THREE.BufferGeometry>(g: G): G => {
    geos.push(g)
    return g
  }
  const seed = desc.seed
  const { variant } = parseVariant(desc.variant, seed)
  const count = 9 + variant * 2

  const stems: THREE.BufferGeometry[] = []
  const headsDark: THREE.BufferGeometry[] = []
  const headsGold: THREE.BufferGeometry[] = []
  const leaves: THREE.BufferGeometry[] = []

  for (let i = 0; i < count; i++) {
    const yaw = (i / count) * Math.PI * 2 + hash01(seed, i, 101) * 0.8
    const h = 1.1 + hash01(seed, i, 102) * 0.75
    const tiltX = (hash01(seed, i, 103) - 0.5) * 0.16
    const tiltZ = (hash01(seed, i, 104) - 0.5) * 0.16
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, yaw, tiltZ, 'YXZ'))
    const m = new THREE.Matrix4().compose(new THREE.Vector3(), q, new THREE.Vector3(1, 1, 1))

    const stem = keep(new THREE.CylinderGeometry(0.018, 0.032, h, 5, 2))
    stem.translate(0, h / 2, 0)
    stem.applyMatrix4(m)
    stems.push(stem)

    const head = keep(new THREE.SphereGeometry(0.075, 8, 6))
    head.scale(0.85, 2.3, 0.85)
    head.translate(0, h + 0.16, 0)
    head.applyMatrix4(m)
    if (i % 3 === 1) headsGold.push(head)
    else headsDark.push(head)
  }
  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * Math.PI * 2 + hash01(seed, i, 111)
    const leaf = keep(
      leafGeometry({ reach: 0.55 + hash01(seed, i, 112) * 0.3, height: 0.55, droop: 0.5, width: 0.05, fold: 0.15, rows: 5 }),
    )
    leaf.translate(0, 0.05, 0)
    leaf.rotateY(yaw)
    leaves.push(leaf)
  }

  const mound = keep(new THREE.CylinderGeometry(0.42, 0.58, 0.14, 12))
  mound.translate(0, 0.07, 0)

  root.add(new THREE.Mesh(mound, mats.soil))
  root.add(new THREE.Mesh(keep(mergeGeometries(stems)), mats.reedStem))
  root.add(new THREE.Mesh(keep(mergeGeometries(leaves)), mats.reedLeaf))
  if (headsDark.length) root.add(new THREE.Mesh(keep(mergeGeometries(headsDark)), mats.reedHead))
  if (headsGold.length) root.add(new THREE.Mesh(keep(mergeGeometries(headsGold)), mats.reedHeadGold))

  shadowAll(root)
  return { root, anchors: {}, dispose: disposeGeometries(geos) }
}

// ---------------------------------------------------------------------------
// Faceted boulder (zone-tinted; moss cap in canopy)
// ---------------------------------------------------------------------------

export const boulderFactory: HeroFactory = (desc, ctx) => {
  const mats = natureMaterials(ctx.materials)
  const root = new THREE.Group()
  root.name = 'nature-boulder'
  const geos: THREE.BufferGeometry[] = []
  const keep = <G extends THREE.BufferGeometry>(g: G): G => {
    geos.push(g)
    return g
  }
  const seed = desc.seed
  const { zone } = parseVariant(desc.variant, seed)
  const rockMat = mats.rock[zone ?? 'flats']

  const rocks: THREE.BufferGeometry[] = []
  const mainR = 0.8 + hash01(seed, 1, 121) * 0.32
  const main = keep(rockGeometry(mainR, 2, seed + 7, 0.72, 0.42))
  main.translate(0, mainR * 0.62, 0)
  rocks.push(main)
  for (let i = 0; i < 3; i++) {
    const r = 0.2 + hash01(seed, i, 122) * 0.26
    const yaw = hash01(seed, i, 123) * Math.PI * 2
    const d = mainR * (0.75 + hash01(seed, i, 124) * 0.35)
    const g = keep(rockGeometry(r, 1, seed + 30 + i * 11, 0.7, 0.4))
    g.translate(Math.cos(yaw) * d, r * 0.55, Math.sin(yaw) * d)
    rocks.push(g)
  }
  root.add(new THREE.Mesh(keep(mergeGeometries(rocks)), rockMat))

  if (zone === 'canopy') {
    const moss = keep(rockGeometry(mainR * 0.55, 1, seed + 99, 0.4, 0.3))
    moss.translate(-mainR * 0.12, mainR * 1.12, mainR * 0.08)
    root.add(new THREE.Mesh(moss, mats.foliage[0][1]))
  }

  shadowAll(root)
  return { root, anchors: {}, dispose: disposeGeometries(geos) }
}

// ---------------------------------------------------------------------------
// Glow mushroom / fungus cluster
// ---------------------------------------------------------------------------

export const mushroomFactory: HeroFactory = (desc, ctx) => {
  const mats = natureMaterials(ctx.materials)
  const root = new THREE.Group()
  root.name = 'nature-mushroom'
  const geos: THREE.BufferGeometry[] = []
  const keep = <G extends THREE.BufferGeometry>(g: G): G => {
    geos.push(g)
    return g
  }
  const seed = desc.seed
  const { variant } = parseVariant(desc.variant, seed)
  const capMat = [mats.capMint, mats.capViolet, mats.capBlue][variant]

  const stems: THREE.BufferGeometry[] = []
  const caps: THREE.BufferGeometry[] = []
  const spotMatrices: THREE.Matrix4[] = []
  const cluster = 3 + Math.floor(hash01(seed, 1, 131) * 3)

  for (let i = 0; i < cluster; i++) {
    const h = 0.32 + hash01(seed, i, 132) * 0.5
    const r = 0.16 + hash01(seed, i, 133) * 0.17
    const yaw = hash01(seed, i, 134) * Math.PI * 2
    const off = i === 0 ? 0 : 0.22 + hash01(seed, i, 135) * 0.22
    const ox = Math.cos(yaw) * off
    const oz = Math.sin(yaw) * off

    const stem = keep(new THREE.CylinderGeometry(r * 0.3, r * 0.46, h, 8, 2))
    stem.translate(ox, h / 2, oz)
    stems.push(stem)

    const cap = keep(
      new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    )
    cap.scale(1, 0.78, 1)
    cap.translate(ox, h, oz)
    caps.push(cap)

    const spots = 3 + Math.floor(hash01(seed, i, 136) * 2)
    for (let s = 0; s < spots; s++) {
      const theta = 0.25 + hash01(seed, i * 7 + s, 137) * 1.05
      const phi = hash01(seed, i * 7 + s, 138) * Math.PI * 2
      const pos = new THREE.Vector3(
        ox + r * Math.sin(theta) * Math.cos(phi),
        h + r * 0.78 * Math.cos(theta) + 0.012,
        oz + r * Math.sin(theta) * Math.sin(phi),
      )
      const d = new THREE.Object3D()
      d.position.copy(pos)
      d.scale.setScalar(0.7 + hash01(seed, i * 7 + s, 139) * 0.7)
      d.updateMatrix()
      spotMatrices.push(d.matrix.clone())
    }
  }

  const base = keep(new THREE.CylinderGeometry(0.42, 0.58, 0.1, 14))
  base.translate(0, 0.05, 0)

  const spotMesh = new THREE.InstancedMesh(
    keep(new THREE.SphereGeometry(0.035, 7, 5)),
    mats.mushroomSpot,
    spotMatrices.length,
  )
  spotMatrices.forEach((m, i) => spotMesh.setMatrixAt(i, m))
  spotMesh.instanceMatrix.needsUpdate = true

  root.add(new THREE.Mesh(base, mats.soil))
  root.add(new THREE.Mesh(keep(mergeGeometries(stems)), mats.mushroomStem))
  root.add(new THREE.Mesh(keep(mergeGeometries(caps)), capMat))
  root.add(spotMesh)

  const glow = new THREE.Object3D()
  glow.position.set(0, 0.75, 0)
  root.add(glow)

  shadowAll(root)
  spotMesh.castShadow = false
  return { root, anchors: { glow }, dispose: disposeGeometries(geos) }
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

export const NATURE_HERO_FACTORIES: Record<HeroNatureKind, HeroFactory> = {
  agave: agaveFactory,
  'canopy-tree': canopyTreeFactory,
  'dead-tree': deadTreeFactory,
  cactus: cactusFactory,
  reed: reedClusterFactory,
  boulder: boulderFactory,
  mushroom: mushroomFactory,
}

registerModel('nature:agave', agaveFactory)
registerModel('nature:canopy-tree', canopyTreeFactory)
registerModel('nature:dead-tree', deadTreeFactory)
registerModel('nature:cactus', cactusFactory)
registerModel('nature:reed', reedClusterFactory)
registerModel('nature:boulder', boulderFactory)
registerModel('nature:mushroom', mushroomFactory)
