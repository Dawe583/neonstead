import * as THREE from 'three'
import { registerModel } from '../../core/ModelRegistry'
import { hash01 } from '../../coords'
import type { BuildingDesc, ModelFactory } from '../../contracts'
import {
  box,
  cyl,
  doorUnit,
  plinth,
  roofSlab,
  seedFromId,
  shadowed,
} from './buildingKit'

/**
 * Scrap Foundry (refinery) — rust-and-copper scrap smelter.
 *
 * Identity from src/scenes/art.ts (`refinery` block) and isoFacilities.ts:
 * a wide rusted hall with a blazing furnace viewport, a tall tapered
 * smokestack with a copper rim and glow band, front conveyor rollers and
 * alloy scrap bins. Tier II adds a second stack; tier III adds an annex
 * shed with a third short stack, a pipe bridge and extra bins.
 *
 * The furnace uses emissive materials only — deliberately NO PointLight
 * (the lane contract asks for point-light-free emissive glow). Animation:
 * flickering furnace/stack emissives and rolling conveyor rollers.
 */

const FLOOR = 0.62 // plinth top

export const refineryFactory: ModelFactory<BuildingDesc> = (desc, ctx) => {
  const mats = ctx.materials
  const p = ctx.palette
  const tier = desc.tier ?? 1
  const seed =
    typeof desc.seed === 'number' && Number.isFinite(desc.seed)
      ? Math.abs(Math.floor(desc.seed))
      : seedFromId('building:refinery')
  const phase = (seed % 1000) / 1000 * Math.PI * 2

  const root = new THREE.Group()
  root.name = `refinery-t${tier}`
  const anchors: Record<string, THREE.Object3D> = {}
  const glow = new THREE.Group()
  glow.name = 'refinery-glow'
  root.add(glow)
  anchors.glow = glow

  // ---- Materials -------------------------------------------------------
  const wallMat = mats.colored(0x6e463e, { roughness: 0.82, metalness: 0.22 })
  const wallDarkMat = mats.colored(0x54362f, { roughness: 0.85, metalness: 0.2 })
  const frameMat = mats.colored(0x2e2226, { roughness: 0.6, metalness: 0.55 })
  const darkMetalMat = mats.colored(0x3a2c30, { roughness: 0.55, metalness: 0.65 })
  const stackMat = mats.colored(0x4c4248, { roughness: 0.7, metalness: 0.45 })
  const copperMat = mats.colored(p.copper, { roughness: 0.42, metalness: 0.72 })
  const rustMat = mats.colored(p.rust, { roughness: 0.88, metalness: 0.25 })
  const beltMat = mats.colored(0x241f26, { roughness: 0.95, metalness: 0.05 })
  const recessMat = mats.colored(0x1a1216, { roughness: 0.9, metalness: 0.1 })
  const furnaceMat = mats.standard({
    color: 0x5a1e08,
    emissive: new THREE.Color(0xff7a2a),
    emissiveIntensity: 1.7,
    roughness: 0.5,
  })
  const furnaceCoreMat = mats.standard({
    color: 0x7a3a10,
    emissive: new THREE.Color(0xffd27a),
    emissiveIntensity: 2.8,
    roughness: 0.4,
  })
  const stackGlowMat = mats.standard({
    color: 0x4a1c08,
    emissive: new THREE.Color(0xff8a3c),
    emissiveIntensity: 1.3,
    roughness: 0.5,
  })
  const scrapMats = [
    rustMat,
    copperMat,
    mats.colored(0x718096, { roughness: 0.5, metalness: 0.8 }),
    mats.colored(0x8a5a3c, { roughness: 0.8, metalness: 0.35 }),
  ]
  const scrapGeo = new THREE.DodecahedronGeometry(0.17, 0)

  // ---- Plinth + main hall ----------------------------------------------
  plinth(root, mats, 7.4, 6.0)
  const hallX = -0.9
  const hallZ = -0.5
  root.add(box(5.0, 0.35, 3.6, darkMetalMat, hallX, FLOOR + 0.175, hallZ))
  root.add(box(4.8, 2.6, 3.4, wallMat, hallX, FLOOR + 1.3, hallZ))
  // Corner pilasters + horizontal rust bands.
  for (const px of [hallX - 2.32, hallX + 2.32]) {
    root.add(box(0.22, 2.62, 0.22, wallDarkMat, px, FLOOR + 1.3, hallZ + 1.62))
    root.add(box(0.22, 2.62, 0.22, wallDarkMat, px, FLOOR + 1.3, hallZ - 1.62))
  }
  for (const by of [FLOOR + 0.75, FLOOR + 2.35]) {
    root.add(box(4.86, 0.12, 3.46, wallDarkMat, hallX, by, hallZ))
  }
  root.add(roofSlab(mats, 4.8, 3.4, 3.32, 0x54403f))
  // Copper roof-edge trim on the visible front.
  root.add(box(4.9, 0.12, 0.12, copperMat, hallX, 3.44, hallZ + 1.72))

  // Roof hatch + vents.
  root.add(box(1.0, 0.22, 1.0, darkMetalMat, hallX - 0.3, 3.55, hallZ - 0.1))
  root.add(box(1.1, 0.08, 1.1, copperMat, hallX - 0.3, 3.7, hallZ - 0.1))
  for (const vx of [hallX - 1.9, hallX + 1.5]) {
    root.add(cyl(0.2, 0.24, 0.5, 12, stackMat, vx, 3.62, hallZ - 1.0))
    root.add(cyl(0.28, 0.28, 0.1, 12, darkMetalMat, vx, 3.9, hallZ - 1.0))
  }

  // ---- Furnace opening (front face, emissive only) ----------------------
  const furX = -1.15
  const furZ = hallZ + 1.7 // 1.2
  root.add(box(2.5, 1.85, 0.22, frameMat, furX, 1.62, furZ + 0.04))
  root.add(box(2.12, 1.48, 0.1, recessMat, furX, 1.55, furZ + 0.12))
  const furnaceGlow = box(1.86, 1.22, 0.08, furnaceMat, furX, 1.5, furZ + 0.18)
  glow.add(furnaceGlow)
  const furnaceCore = box(1.18, 0.68, 0.05, furnaceCoreMat, furX, 1.42, furZ + 0.23)
  glow.add(furnaceCore)
  // Grate bars in front of the glow.
  for (let i = 0; i < 5; i++) {
    root.add(box(0.08, 1.24, 0.06, frameMat, furX - 0.76 + i * 0.38, 1.5, furZ + 0.27))
  }
  // Lintel + side pillars.
  root.add(box(2.72, 0.24, 0.34, wallDarkMat, furX, 2.62, furZ + 0.06))
  root.add(box(0.26, 1.95, 0.3, wallDarkMat, furX - 1.32, 1.6, furZ + 0.05))
  root.add(box(0.26, 1.95, 0.3, wallDarkMat, furX + 1.32, 1.6, furZ + 0.05))
  // Riveted furnace hood.
  root.add(box(2.3, 0.3, 0.5, darkMetalMat, furX, 2.86, furZ - 0.05))

  // ---- Worker door (right of furnace) -----------------------------------
  const door = doorUnit(mats, 0.95, 1.85)
  door.group.position.set(0.85, FLOOR, furZ + 0.04)
  root.add(door.group)
  anchors.door = door.anchor

  // ---- Smokestacks ------------------------------------------------------
  const stackGlowMats: THREE.MeshStandardMaterial[] = [stackGlowMat]
  const addStack = (sx: number, sz: number, h: number, r: number, withGlow: boolean): void => {
    const baseY = 2.2 // embedded through the roof
    root.add(cyl(r * 0.68, r, h, 18, stackMat, sx, baseY + h / 2, sz))
    // Copper rim + dark bands.
    root.add(cyl(r * 0.82, r * 0.78, 0.26, 18, copperMat, sx, baseY + h + 0.08, sz))
    root.add(cyl(r * 1.04, r * 1.04, 0.12, 18, darkMetalMat, sx, baseY + h * 0.32, sz))
    root.add(cyl(r * 0.92, r * 0.92, 0.1, 18, darkMetalMat, sx, baseY + h * 0.72, sz))
    if (withGlow) {
      const band = cyl(r * 0.96, r * 0.96, 0.16, 18, stackGlowMat, sx, baseY + h * 0.52, sz)
      glow.add(band)
    }
    // Stack base collar on the roof.
    root.add(cyl(r * 1.25, r * 1.35, 0.3, 18, frameMat, sx, 3.3, sz))
  }

  addStack(-2.35, -1.55, 4.4, 0.62, true)

  if (tier >= 2) {
    addStack(0.55, -1.7, 5.0, 0.56, true)
    // Cross pipe linking the two stacks.
    const cross = cyl(0.12, 0.12, 2.9, 12, darkMetalMat, -0.9, 3.05, -1.62)
    cross.rotation.z = Math.PI / 2
    root.add(cross)
  }

  // ---- Tier III: annex shed + third stack + pipe bridge -----------------
  if (tier >= 3) {
    const ax = 2.55
    const az = -1.25
    root.add(box(1.9, 2.1, 2.1, wallDarkMat, ax, FLOOR + 1.05, az))
    root.add(roofSlab(mats, 1.9, 2.1, 2.78, 0x4a3632))
    // Rolling shutter on the annex front.
    root.add(box(1.3, 1.5, 0.1, frameMat, ax, FLOOR + 0.85, az + 1.06))
    for (let i = 0; i < 7; i++) {
      root.add(box(1.32, 0.05, 0.06, darkMetalMat, ax, FLOOR + 0.25 + i * 0.2, az + 1.12))
    }
    addStack(ax, az - 0.55, 2.6, 0.42, false)
    // Pipe bridge hall -> annex.
    const bridge = cyl(0.13, 0.13, 1.5, 12, copperMat, 1.75, 2.5, -1.25)
    bridge.rotation.z = Math.PI / 2
    root.add(bridge)
    root.add(cyl(0.16, 0.16, 0.2, 12, darkMetalMat, 1.05, 2.5, -1.25))
    root.add(cyl(0.16, 0.16, 0.2, 12, darkMetalMat, 2.45, 2.5, -1.25))
  }

  // ---- Front conveyor (runs along X) ------------------------------------
  const convX = 0.1
  const convZ = 2.35
  const convLen = 3.2
  // Rails + belt.
  root.add(box(convLen, 0.16, 0.12, darkMetalMat, convX, 1.02, convZ - 0.3))
  root.add(box(convLen, 0.16, 0.12, darkMetalMat, convX, 1.02, convZ + 0.3))
  root.add(box(convLen - 0.2, 0.08, 0.52, beltMat, convX, 1.12, convZ))
  // Rollers (groups so they can spin about their Z axis).
  const rollers: THREE.Group[] = []
  const rollerGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.62, 10)
  for (let i = 0; i < 7; i++) {
    const rg = new THREE.Group()
    rg.position.set(convX - 1.25 + i * 0.42, 1.06, convZ)
    const roller = new THREE.Mesh(rollerGeo, darkMetalMat)
    roller.rotation.x = Math.PI / 2
    roller.castShadow = true
    roller.receiveShadow = true
    rg.add(roller)
    root.add(rg)
    rollers.push(rg)
  }
  anchors.rotor = rollers[0]
  // Legs + feet.
  for (const lx of [convX - 1.35, convX + 1.35]) {
    for (const lz of [convZ - 0.28, convZ + 0.28]) {
      root.add(box(0.12, 0.5, 0.12, frameMat, lx, 0.78, lz))
      root.add(box(0.3, 0.08, 0.3, darkMetalMat, lx, FLOOR + 0.04, lz))
    }
  }
  // Drive motor at the east end.
  root.add(box(0.55, 0.45, 0.55, copperMat, convX + convLen / 2 + 0.28, 0.95, convZ))
  root.add(cyl(0.18, 0.18, 0.4, 12, frameMat, convX + convLen / 2 + 0.28, 1.28, convZ))

  // ---- Alloy bins at the conveyor east end -----------------------------
  const addBin = (bx: number, bz: number, variant: number): void => {
    root.add(box(0.95, 0.62, 0.85, rustMat, bx, FLOOR + 0.31, bz))
    root.add(box(0.8, 0.06, 0.7, frameMat, bx, FLOOR + 0.63, bz))
    // Rim strips.
    root.add(box(1.0, 0.1, 0.08, copperMat, bx, FLOOR + 0.64, bz + 0.42))
    root.add(box(1.0, 0.1, 0.08, copperMat, bx, FLOOR + 0.64, bz - 0.42))
    // Scrap chunks (deterministic placement).
    for (let i = 0; i < 5; i++) {
      const chunk = new THREE.Mesh(scrapGeo, scrapMats[(variant + i) % scrapMats.length])
      const ox = (hash01(seed, variant, i, 1) - 0.5) * 0.55
      const oz = (hash01(seed, variant, i, 2) - 0.5) * 0.45
      chunk.position.set(bx + ox, FLOOR + 0.72 + hash01(seed, variant, i, 3) * 0.18, bz + oz)
      chunk.rotation.set(
        hash01(seed, variant, i, 4) * Math.PI,
        hash01(seed, variant, i, 5) * Math.PI,
        hash01(seed, variant, i, 6) * Math.PI,
      )
      const s = 0.7 + hash01(seed, variant, i, 7) * 0.7
      chunk.scale.setScalar(s)
      chunk.castShadow = true
      chunk.receiveShadow = true
      root.add(chunk)
    }
  }
  addBin(2.75, 1.72, 0)
  addBin(2.75, 2.58, 3)

  // Loose scrap pile at the west front corner.
  for (let i = 0; i < 7; i++) {
    const chunk = new THREE.Mesh(scrapGeo, scrapMats[i % scrapMats.length])
    const a = hash01(seed, 9, i, 1) * Math.PI * 2
    const rad = hash01(seed, 9, i, 2) * 0.5
    chunk.position.set(
      -2.7 + Math.cos(a) * rad,
      FLOOR + 0.12 + hash01(seed, 9, i, 3) * 0.22,
      2.3 + Math.sin(a) * rad * 0.8,
    )
    chunk.rotation.set(
      hash01(seed, 9, i, 4) * 3,
      hash01(seed, 9, i, 5) * 3,
      hash01(seed, 9, i, 6) * 3,
    )
    chunk.scale.setScalar(0.8 + hash01(seed, 9, i, 7) * 0.9)
    chunk.castShadow = true
    chunk.receiveShadow = true
    root.add(chunk)
  }

  // ---- Wall pipe run + valve (horizontal along the back wall) -----------
  const wallPipe = cyl(0.1, 0.1, 2.6, 10, copperMat, hallX - 0.5, 2.72, hallZ - 1.74)
  wallPipe.rotation.z = Math.PI / 2
  root.add(wallPipe)
  for (const cx of [hallX - 1.7, hallX + 0.7]) {
    root.add(cyl(0.14, 0.14, 0.16, 10, darkMetalMat, cx, 2.72, hallZ - 1.74))
  }
  const valve = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 20), copperMat)
  valve.position.set(hallX - 1.85, 2.72, hallZ - 1.74)
  valve.rotation.y = Math.PI / 2
  root.add(valve)

  shadowed(root)

  let age = 0
  return {
    root,
    anchors,
    update: (dt, t) => {
      age += Math.min(dt, 0.05)
      for (const r of rollers) r.rotation.z = age * 4.2
      // Layered sines give a deterministic furnace flicker.
      const flick =
        0.85 +
        0.22 * Math.sin(t * 11.3 + phase) +
        0.12 * Math.sin(t * 23.7 + phase * 1.7)
      furnaceMat.emissiveIntensity = 1.7 * Math.max(0.55, flick)
      furnaceCoreMat.emissiveIntensity =
        2.6 * (0.85 + 0.25 * Math.sin(t * 17.1 + phase * 0.6))
      for (const m of stackGlowMats) {
        m.emissiveIntensity = 1.2 + 0.5 * Math.sin(t * 3.1 + phase)
      }
    },
  }
}

registerModel('building:refinery', refineryFactory)
