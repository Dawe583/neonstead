/**
 * L05 Props / Camp / Farm / Decorations layer.
 *
 * createPropsLayer builds the complete static-ish prop layer for the colony
 * core: the camp set at CAMP, the five-stage farm plot at PLOT, the supply
 * cache at SUPPLY, all eight DECORATIONS at their data coordinates, and
 * deterministic crate/barrel scatter around the structures.
 *
 * Coordinate chain (swarm contract): data tile index -> world(t) pixels
 * (x*16+8) -> pxToU -> tile units. One tile = one world unit.
 *
 * The layer owns only the objects it creates. Materials stay owned by the
 * shared MaterialLibrary; dispose() releases the geometries this layer built.
 */
import * as THREE from 'three'
import {
  CAMP,
  DECORATIONS,
  PLOT,
  STRUCTURES,
  SUPPLY,
  decorationOrder,
  facilityOrder,
} from '../../../data/colony'
import { world } from '../../../systems/state'
import { hash01, pxToU } from '../../coords'
import { PALETTE } from '../../core/palette'
import type { BuiltModel, LayerDeps, ModelContext, WorldLayer, WorldSnapshot } from '../../contracts'
import { seedFromId } from '../buildings/buildingKit'
import { barrelFactory, crateFactory, supplyCacheFactory } from './containers'
import { campSetFactory } from './camp'
import { farmFieldFactory, normalizeStage, type FarmFieldModel } from './crops'
import { createDecoration } from './decorations'
import { disposeGeometries } from './propKit'

// Ensure every prop module's registerModel side effects are part of the
// barrel graph (factories are also imported directly below for layer use).
import './street'
import './containers'
import './camp'
import './crops'
import './decorations'

/** Tile-index data point -> world tile units at the tile centre. */
export function tileCenter(t: { x: number; y: number }): { x: number; z: number } {
  const px = world(t)
  return { x: pxToU(px.x), z: pxToU(px.y) }
}

interface CircleReserve {
  x: number
  z: number
  r: number
}
interface BoxReserve {
  x: number
  z: number
  hw: number
  hd: number
}

export function createPropsLayer(deps: LayerDeps): WorldLayer {
  const group = new THREE.Group()
  group.name = 'props-layer'

  const baseCtx: ModelContext = {
    quality: deps.quality,
    time: 0,
    seed: 0,
    palette: PALETTE,
    materials: deps.materials,
  }
  const ctxFor = (seed: number): ModelContext => ({ ...baseCtx, seed })

  const updaters: Array<(dt: number, time: number) => void> = []
  let farm: FarmFieldModel | null = null

  function place(built: BuiltModel, x: number, z: number, rotY = 0): THREE.Group {
    built.root.position.set(x, 0, z)
    built.root.rotation.y = rotY
    group.add(built.root)
    if (built.update) {
      const update = built.update
      updaters.push((dt, time) => update(dt, time))
    }
    return built.root
  }

  // ---- Occupancy reserves for collision-aware deterministic scatter ----
  const circles: CircleReserve[] = []
  const boxes: BoxReserve[] = []
  const reserveCircle = (t: { x: number; y: number }, r: number) => {
    const c = tileCenter(t)
    circles.push({ x: c.x, z: c.z, r })
    return c
  }

  const campPos = reserveCircle(CAMP, 2.3)
  const plotPos = reserveCircle(PLOT, 1.9)
  const supplyPos = reserveCircle(SUPPLY, 1.5)
  for (const id of decorationOrder) reserveCircle(DECORATIONS[id], 1.15)
  // Structure pads in World3D are 5.8 x 4.9; scatter stays outside them.
  for (const id of facilityOrder) {
    const c = tileCenter(STRUCTURES[id])
    boxes.push({ x: c.x, z: c.z, hw: 2.9, hd: 2.45 })
  }

  const isClear = (x: number, z: number): boolean => {
    for (const c of circles) {
      if (Math.hypot(x - c.x, z - c.z) < c.r + 0.45) return false
    }
    for (const b of boxes) {
      if (Math.abs(x - b.x) < b.hw + 0.45 && Math.abs(z - b.z) < b.hd + 0.45) return false
    }
    return true
  }

  // ---- 1. Camp set at CAMP ----
  const campSeed = seedFromId('camp-set')
  place(
    campSetFactory({ kind: 'prop:camp-set', seed: campSeed }, ctxFor(campSeed)),
    campPos.x,
    campPos.z,
  )

  // ---- 2. Farm plot at PLOT (ripe until the snapshot says otherwise) ----
  const farmSeed = seedFromId('farm-plot')
  const field = farmFieldFactory(
    { kind: 'prop:farm-field', stage: 'ripe', seed: farmSeed },
    ctxFor(farmSeed),
  )
  farm = field
  place(field, plotPos.x, plotPos.z)

  // ---- 3. Supply cache at SUPPLY (shares its tile with the seed tapestry) ----
  const supplySeed = seedFromId('supply-cache')
  place(
    supplyCacheFactory({ kind: 'prop:supply-cache', seed: supplySeed }, ctxFor(supplySeed)),
    supplyPos.x,
    supplyPos.z,
  )

  // ---- 4. All eight decorations at their exact data coordinates ----
  for (const id of decorationOrder) {
    const c = tileCenter(DECORATIONS[id])
    const seed = seedFromId(`deco:${id}`)
    const deco = createDecoration(id, ctxFor(seed), seed)
    let rotY = 0
    if (id === 'memoryBench') {
      // The memory bench faces the first campfire (data story).
      rotY = Math.atan2(campPos.x - c.x, campPos.z - c.z)
    }
    place(deco, c.x, c.z, rotY)
  }

  // ---- 5. Deterministic crate/barrel scatter around structures ----
  for (let si = 0; si < facilityOrder.length; si++) {
    const id = facilityOrder[si]
    const s = STRUCTURES[id]
    const center = tileCenter(s)
    const count = 1 + Math.floor(hash01(s.x, s.y, 7 + si) * 2) // 1..2 pieces
    for (let i = 0; i < count; i++) {
      const seed = seedFromId(`scatter:${id}:${i}`)
      const baseAngle = hash01(s.x, s.y, i * 17 + 3) * Math.PI * 2
      const radius = 3.4 + hash01(s.x, s.y, i + 91) * 0.7
      for (let attempt = 0; attempt < 8; attempt++) {
        const angle = baseAngle + attempt * (Math.PI / 4)
        const x = center.x + Math.cos(angle) * radius
        const z = center.z + Math.sin(angle) * radius
        if (!isClear(x, z)) continue
        const isBarrel = hash01(s.x, s.y, i * 31 + 5) > 0.5
        const built = isBarrel
          ? barrelFactory({ kind: 'prop:barrel', seed }, ctxFor(seed))
          : crateFactory({ kind: 'prop:crate', seed }, ctxFor(seed))
        place(built, x, z, hash01(s.x, s.y, i * 7 + 1) * Math.PI * 2)
        circles.push({ x, z, r: 0.55 })
        break
      }
    }
  }

  const update = (dt: number, time: number, snap: WorldSnapshot): void => {
    for (const u of updaters) u(dt, time)
    if (farm && snap && Array.isArray(snap.plots) && snap.plots.length > 0) {
      farm.setStage(normalizeStage(snap.plots[0].plot))
    }
  }

  const dispose = (): void => {
    disposeGeometries(group)
  }

  return { group, update, dispose }
}
