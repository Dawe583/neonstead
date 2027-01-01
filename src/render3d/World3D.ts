import { getPbrMaterials, getTextureLibrary } from './materials'
import { createConstructionOverlay, createShutterOverlay } from './models/buildings/construction'
import { createDistricts } from './districts'
import { LightingRig, isWeather } from './environment'
import { buildRoom } from './room'
import type { RoomVisit } from '../systems/fieldAction'
import type { QualityTier } from './contracts'
import * as THREE from 'three'
import { STRUCTURES } from '../data/colony'
import { world } from '../systems/state'
import { pxToU, hash01 } from './coords'
import { MaterialLibrary } from './core/MaterialLibrary'
import { createModel } from './core/ModelRegistry'
import { PALETTE } from './core/palette'
import type { Engine3D } from './Engine3D'
import type { ActorRig } from './actors'
import { createActorForView } from './actors'
import type { EffectsLayer } from './effects'
import { createEffectsLayer } from './effects'
import { createTerrainLayer } from './terrain'
import { createWaterLayer } from './water'
import { createPropsLayer } from './models/props'
import { createNatureLayer } from './models/nature'
import { createCoreSitesLayer } from './models/expeditions/sitesCore'
import { createFrontierSitesLayer } from './models/expeditions/sitesFrontier'
import { createArkLayer } from './models/ark'
import { createLandmarksLayer } from './models/landmarks'
import { createTransportLayer } from './models/transport'
import type { BuiltModel, WorldLayer, WorldSnapshot } from './contracts'

interface StructureVisual {
  tier: number
  built: BuiltModel
}

/**
 * Builds and syncs the whole 3D world from WorldSnapshot data.
 *
 * Integration root for the lane architecture: every lane delivers a
 * WorldLayer / model factory; this class owns mounting, the structure/actor
 * registries, the weather rig and the per-frame sync boundary.
 */
export class World3D {
  readonly materials = new MaterialLibrary()
  private readonly engine: Engine3D
  private readonly structureLayer = new THREE.Group()
  private readonly actorLayer = new THREE.Group()
  private readonly padLayer = new THREE.Group()
  private readonly structures = new Map<string, StructureVisual>()
  private readonly fittings = new Map<string, BuiltModel>()
  private readonly actors = new Map<string, ActorRig>()
  private readonly layers: WorldLayer[] = []
  private effects: EffectsLayer | null = null
  private elapsed = 0

  private readonly lighting: LightingRig
  private room?: ReturnType<typeof buildRoom>
  private firstFrame = true

  constructor(
    engine: Engine3D,
    private readonly quality: QualityTier = 'high',
  ) {
    this.engine = engine
    const scene = engine.scene
    this.lighting = new LightingRig({ camera: engine.camera, shadowMapSize: quality === 'high' ? 2048 : 1024 })
    this.lighting.applyTo(scene)
    scene.add(this.lighting.group)

    // ---- World layers (disjoint lane modules) ----
    this.addLayer(createTerrainLayer({ materials: this.materials, quality: this.quality }))
    this.addLayer(createWaterLayer({ materials: this.materials, quality: this.quality }))

    scene.add(this.padLayer, this.structureLayer, this.actorLayer)
    this.buildPads()

    this.addLayer(createDistricts({ materials: this.materials, quality }))
    this.addLayer(createPropsLayer({ materials: this.materials, quality: this.quality }))
    this.addLayer(createNatureLayer({ materials: this.materials, quality: this.quality }))
    this.addLayer(createCoreSitesLayer({ materials: this.materials, quality: this.quality }))
    this.addLayer(createFrontierSitesLayer({ materials: this.materials, quality: this.quality }))
    this.addLayer(createArkLayer({ materials: this.materials, quality: this.quality }))
    this.addLayer(createLandmarksLayer({ materials: this.materials, quality: this.quality }))
    this.addLayer(createTransportLayer({ materials: this.materials, quality: this.quality }))

    this.effects = createEffectsLayer({ materials: this.materials, quality: this.quality })
    this.addLayer(this.effects)
    // L05 props already own the campfire; suppress the effects auto-campfire.
    this.effects.setCampfire(null)
  }

  private addLayer(layer: WorldLayer): void {
    this.layers.push(layer)
    this.engine.scene.add(layer.group)
  }

  private buildPads(): void {
    for (const id of Object.keys(STRUCTURES) as (keyof typeof STRUCTURES)[]) {
      const p = world(STRUCTURES[id])
      const x = pxToU(p.x)
      const z = pxToU(p.y)
      const pad = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 4.9), getPbrMaterials(this.materials).concrete)
      pad.position.set(x, 0.11, z)
      pad.receiveShadow = true
      pad.castShadow = true
      this.padLayer.add(pad)
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(pad.geometry),
        new THREE.LineBasicMaterial({ color: 0x2e3a48, transparent: true, opacity: 0.9 }),
      )
      edges.position.copy(pad.position)
      this.padLayer.add(edges)
    }
  }

  private fallbackBuilding(id: string, seed: number): BuiltModel {
    const group = new THREE.Group()
    const hue = hash01(seed, id.length)
    const color = new THREE.Color().setHSL(0.06 + hue * 0.08, 0.32, 0.42)
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.4, 3.8),
      this.materials.colored(color.getHex(), { roughness: 0.7, metalness: 0.2 }),
    )
    base.position.y = 1.4
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.5, 4.2),
      this.materials.colored(PALETTE.metalDark, { roughness: 0.5, metalness: 0.6 }),
    )
    roof.position.y = 2.85
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.1), this.materials.colored(0x241f30))
    door.position.set(0, 0.9, 1.95)
    group.add(base, roof, door)
    group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return { root: group, anchors: {} }
  }

  sync(snap: WorldSnapshot, dt: number, visit?: RoomVisit): void {
    this.elapsed += dt
    const switched = this.room?.id !== visit?.id
    if (switched) {
      this.room?.dispose()
      this.room = visit ? buildRoom(visit.id) : undefined
      if (this.room) this.engine.scene.add(this.room.group)
      for (const layer of this.layers) layer.group.visible = !visit
      this.padLayer.visible = this.structureLayer.visible = !visit
    }
    const focus = visit ? { x: 8, z: 6 } : { x: pxToU(snap.player.px), z: pxToU(snap.player.py) - 2.2 }
    const previous = this.engine.getFocus()
    const teleported = Math.hypot(previous.x - focus.x, previous.z - focus.z) > 24
    this.engine.setFocus(focus.x, focus.z, this.firstFrame || switched || teleported)
    this.firstFrame = false
    const weather = !visit && isWeather(snap.weather) ? snap.weather : 'clear'
    const intensity = visit ? 0 : (snap.intensity ?? 0)
    this.lighting.update(visit ? 720 : snap.timeMinutes, weather, intensity, dt, focus)
    // The target plane is 90 units from the camera even when zoomed in.
    // Keep the playable center readable in dense rain and glass storms.
    this.lighting.fog.near = Math.max(78, this.lighting.fog.near)
    this.lighting.fog.far = Math.max(147, this.lighting.fog.far)
    this.engine.renderer.toneMappingExposure = this.lighting.exposure * 1.18
    this.lighting.ambient.intensity += 0.35
    this.effects?.setWeather(weather, intensity)
    if (!visit) {
      // ---- Lane layers (self-animating: water, sites, props, transport, FX) ----
      for (const layer of this.layers) layer.update?.(dt, this.elapsed, snap)
      this.effects?.setFocus(focus.x, focus.z)

      // ---- Structures ----
      const liveStructureIds = new Map(snap.structures.filter((s) => s.built).map((s) => [String(s.id), s.tier]))
      for (const [id, vis] of this.structures) {
        if (liveStructureIds.get(id) !== vis.tier) {
          vis.built.dispose?.()
          this.structureLayer.remove(vis.built.root)
          this.structures.delete(id)
        }
      }
      for (const sv of snap.structures) {
        const ctx = {
          quality: this.quality,
          time: this.elapsed,
          seed: Math.floor(hash01(sv.x, sv.y) * 1e6),
          palette: PALETTE,
          materials: this.materials,
        }
        // Cache each overlay once per facility so changes of day or save
        // slot do not grow the geometry/material pool.
        for (const kind of ['frame', 'shutters'] as const) {
          const key = sv.id + ':' + kind
          const show = kind === 'frame' ? sv.underConstruction : sv.built && snap.secured
          let overlay = this.fittings.get(key)
          if (show && !overlay) {
            overlay =
              kind === 'frame' ? createConstructionOverlay(sv.id, 0.5, ctx) : createShutterOverlay(sv.id, ctx)
            overlay.root.position.set(pxToU(sv.x), 0, pxToU(sv.y))
            this.fittings.set(key, overlay)
            this.structureLayer.add(overlay.root)
          }
          if (overlay) {
            overlay.root.visible = show
            if (show) overlay.update?.(dt, this.elapsed)
          }
        }
        if (!sv.built) continue
        let vis = this.structures.get(sv.id)
        if (!vis) {
          const built =
            createModel(
              `building:${sv.id}`,
              { kind: sv.id, tier: sv.tier, progress: sv.progress, seed: ctx.seed },
              ctx,
            ) ?? this.fallbackBuilding(sv.id, ctx.seed)
          built.root.position.set(pxToU(sv.x), 0, pxToU(sv.y))
          if (this.quality !== 'low') {
            const textures = getTextureLibrary(this.materials)
            built.root.traverse((node) => {
              if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return
              const mat = node.material
              if (mat.map || mat.transparent || mat.metalness < 0.35) return
              const sheet = mat.metalness > 0.65 ? textures.darkMetal() : textures.roofMetal()
              mat.roughnessMap = sheet.roughnessMap ?? null
              mat.bumpMap = sheet.map
              mat.bumpScale = 0.025
            })
          }
          this.structureLayer.add(built.root)
          vis = { built, tier: sv.tier }
          this.structures.set(sv.id, vis)
        }
        vis.built.update?.(dt, this.elapsed)
      }
    }

    // ---- Actors (articulated L14 rigs) ----
    const liveActorIds = new Set(snap.actors.map((a) => a.id))
    liveActorIds.add(snap.player.id)
    for (const [id, rig] of this.actors) {
      if (!liveActorIds.has(id)) {
        this.actorLayer.remove(rig.root)
        rig.dispose?.()
        this.actors.delete(id)
      }
    }
    for (const a of [snap.player, ...snap.actors]) {
      let rig = this.actors.get(a.id)
      if (!rig) {
        rig = createActorForView(a, {
          quality: this.quality,
          time: this.elapsed,
          seed: 0,
          palette: PALETTE,
          materials: this.materials,
        })
        this.actorLayer.add(rig.root)
        this.actors.set(a.id, rig)
      }
      const point = visit && a.isPlayer ? visit.point : { x: a.px, y: a.py }
      const dx = pxToU(point.x) - rig.root.position.x
      const dz = pxToU(point.y) - rig.root.position.z
      const walking = !a.isPlayer && Math.hypot(dx, dz) > 0.00001 && Math.hypot(dx, dz) < 1
      rig.root.position.set(pxToU(point.x), 0, pxToU(point.y))
      rig.root.visible =
        a.visible && (a.isPlayer || (!visit && Math.hypot(pxToU(a.px) - focus.x, pxToU(a.py) - focus.z) < 60))
      if (!rig.root.visible) continue
      rig.setMotion({
        moving: a.moving || walking,
        facing: a.facing,
        airZ: a.airZ,
        dt,
        time: this.elapsed,
        moveSpeed: walking ? 0.55 : a.moveSpeed,
      })
      rig.setSelected?.(a.isPlayer)
    }
  }

  markTarget(target?: { x: number; y: number }) {
    this.effects?.setTarget(target ? { xPx: target.x, yPx: target.y } : null)
  }

  /** Interaction burst at simulation-pixel coordinates (controller hook). */
  burstAtPixels(px: number, py: number, kind?: string): void {
    this.effects?.burst(px, py, kind)
  }

  dispose(): void {
    this.room?.dispose()
    this.lighting.dispose()
    this.engine.scene.remove(this.lighting.group)
    for (const overlay of this.fittings.values()) overlay.dispose?.()
    for (const { built } of this.structures.values()) built.dispose?.()
    for (const layer of this.layers) layer.dispose?.()
    for (const rig of this.actors.values()) rig.dispose?.()
    this.actors.clear()
    this.padLayer.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) object.geometry.dispose()
      if (object instanceof THREE.LineSegments) object.material.dispose()
    })
    this.materials.dispose()
    for (const layer of this.layers) this.engine.scene.remove(layer.group)
    this.engine.scene.remove(this.structureLayer, this.actorLayer, this.padLayer)
  }
}
