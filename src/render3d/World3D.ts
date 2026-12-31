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
  built: BuiltModel
}

/**
 * Builds and syncs the whole 3D world from WorldSnapshot data.
 *
 * Integration root for the lane architecture: every lane delivers a
 * WorldLayer / model factory; this class owns mounting, the structure/actor
 * registries, the temporary light rig and the per-frame sync boundary.
 */
export class World3D {
  readonly materials = new MaterialLibrary()
  private readonly engine: Engine3D
  private readonly structureLayer = new THREE.Group()
  private readonly actorLayer = new THREE.Group()
  private readonly padLayer = new THREE.Group()
  private readonly structures = new Map<string, StructureVisual>()
  private readonly actors = new Map<string, ActorRig>()
  private readonly layers: WorldLayer[] = []
  private effects: EffectsLayer | null = null
  private elapsed = 0

  // Temporary light rig (L03 LightingRig is available for the weather pass).
  private readonly sun: THREE.DirectionalLight
  private readonly hemi: THREE.HemisphereLight
  private readonly ambient: THREE.AmbientLight
  private readonly sunTarget = new THREE.Object3D()
  private readonly dayColor = new THREE.Color(0xd9a878)
  private readonly nightColor = new THREE.Color(PALETTE.night)
  private readonly tmpColor = new THREE.Color()

  constructor(engine: Engine3D) {
    this.engine = engine
    const scene = engine.scene

    // ---- Lights ----
    this.hemi = new THREE.HemisphereLight(0xbfd4ff, 0x6b4a33, 0.85)
    scene.add(this.hemi)
    this.ambient = new THREE.AmbientLight(0x40355f, 0.45)
    scene.add(this.ambient)
    this.sun = new THREE.DirectionalLight(0xffe6c2, 2.6)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.camera.near = 1
    this.sun.shadow.camera.far = 200
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera
    sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.03
    this.sunTarget.position.set(47.5, 0, 31.5)
    scene.add(this.sunTarget)
    this.sun.target = this.sunTarget
    this.sun.position.set(20, 46, 8)
    scene.add(this.sun)

    // ---- World layers (disjoint lane modules) ----
    this.addLayer(createTerrainLayer({ materials: this.materials, quality: 'high' }))
    this.addLayer(createWaterLayer({ materials: this.materials, quality: 'high' }))

    scene.add(this.padLayer, this.structureLayer, this.actorLayer)
    this.buildPads()

    this.addLayer(createPropsLayer({ materials: this.materials, quality: 'high' }))
    this.addLayer(createNatureLayer({ materials: this.materials, quality: 'high' }))
    this.addLayer(createCoreSitesLayer({ materials: this.materials, quality: 'high' }))
    this.addLayer(createFrontierSitesLayer({ materials: this.materials, quality: 'high' }))
    this.addLayer(createArkLayer({ materials: this.materials, quality: 'high' }))
    this.addLayer(createLandmarksLayer({ materials: this.materials, quality: 'high' }))
    this.addLayer(createTransportLayer({ materials: this.materials, quality: 'high' }))

    this.effects = createEffectsLayer({ materials: this.materials, quality: 'high' })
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
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 0.22, 4.9),
        this.materials.colored(0x5d564c, { roughness: 0.95 }),
      )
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
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 3.8), this.materials.colored(color.getHex(), { roughness: 0.7, metalness: 0.2 }))
    base.position.y = 1.4
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.5, 4.2), this.materials.colored(PALETTE.metalDark, { roughness: 0.5, metalness: 0.6 }))
    roof.position.y = 2.85
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.1), this.materials.colored(0x241f30))
    door.position.set(0, 0.9, 1.95)
    group.add(base, roof, door)
    group.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return { root: group, anchors: {} }
  }

  sync(snap: WorldSnapshot, dt: number): void {
    this.elapsed += dt

    // ---- Lane layers (self-animating: water, sites, props, transport, FX) ----
    for (const layer of this.layers) layer.update?.(dt, this.elapsed, snap)
    this.effects?.setFocus(this.engine.getFocus().x, this.engine.getFocus().z)

    // ---- Structures ----
    const liveStructureIds = new Set<string>(snap.structures.map(s => s.id))
    for (const [id, vis] of this.structures) {
      if (!liveStructureIds.has(id)) {
        this.structureLayer.remove(vis.built.root)
        this.structures.delete(id)
      }
    }
    for (const sv of snap.structures) {
      if (!sv.built) continue
      let vis = this.structures.get(sv.id)
      if (!vis) {
        const ctx = {
          quality: 'high' as const,
          time: this.elapsed,
          seed: Math.floor(hash01(sv.x, sv.y) * 1e6),
          palette: PALETTE,
          materials: this.materials,
        }
        const built = createModel(`building:${sv.id}`, { kind: sv.id, tier: sv.tier, progress: sv.progress, seed: ctx.seed }, ctx)
          ?? this.fallbackBuilding(sv.id, ctx.seed)
        built.root.position.set(pxToU(sv.x), 0, pxToU(sv.y))
        this.structureLayer.add(built.root)
        vis = { built }
        this.structures.set(sv.id, vis)
      }
      vis.built.update?.(dt, this.elapsed)
    }

    // ---- Actors (articulated L14 rigs) ----
    const liveActorIds = new Set(snap.actors.map(a => a.id))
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
          quality: 'high',
          time: this.elapsed,
          seed: 0,
          palette: PALETTE,
          materials: this.materials,
        })
        this.actorLayer.add(rig.root)
        this.actors.set(a.id, rig)
      }
      rig.root.position.set(pxToU(a.px), 0, pxToU(a.py))
      rig.root.visible = a.visible
      rig.setMotion({
        moving: a.moving,
        facing: a.facing,
        airZ: a.airZ,
        dt,
        time: this.elapsed,
        moveSpeed: a.moveSpeed,
      })
      rig.setSelected?.(a.isPlayer)
    }

    // ---- Camera follows the player, biased north so the colony core centers ----
    this.engine.setFocus(pxToU(snap.player.px), pxToU(snap.player.py) - 2.2)

    // ---- Day/night lighting from the simulation clock ----
    const dayAngle = ((snap.timeMinutes - 6 * 60) / (12 * 60)) * Math.PI
    const elev = Math.sin(dayAngle)
    const day = THREE.MathUtils.smoothstep(elev, -0.08, 0.28)
    this.sun.intensity = 0.32 + 2.5 * day
    this.hemi.intensity = 0.5 + 0.6 * day
    this.ambient.intensity = 0.55 + 0.2 * day
    const sunX = this.sunTarget.position.x + Math.cos(dayAngle) * 38
    this.sun.position.set(sunX, Math.max(10, elev * 52 + 8), this.sunTarget.position.z + 16)
    this.tmpColor.set(0xff9d5c).lerp(new THREE.Color(0xfff0d6), day)
    this.sun.color.copy(this.tmpColor)
    const bg = this.nightColor.clone().lerp(this.dayColor, day * 0.85)
    ;(this.engine.scene.background as THREE.Color).copy(bg)
    if (this.engine.scene.fog instanceof THREE.Fog) this.engine.scene.fog.color.copy(bg)
  }

  /** Interaction burst at simulation-pixel coordinates (controller hook). */
  burstAtPixels(px: number, py: number, kind?: string): void {
    this.effects?.burst(px, py, kind)
  }

  dispose(): void {
    for (const layer of this.layers) layer.dispose?.()
    for (const rig of this.actors.values()) rig.dispose?.()
    this.actors.clear()
    this.materials.dispose()
    for (const layer of this.layers) this.engine.scene.remove(layer.group)
    this.engine.scene.remove(this.structureLayer, this.actorLayer, this.padLayer)
  }
}
