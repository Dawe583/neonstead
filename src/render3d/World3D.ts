import * as THREE from 'three'
import { CARAVAN_SETTLERS } from '../data/caravan'
import { CREW, STRUCTURES } from '../data/colony'
import { world } from '../systems/state'
import { pxToU, hash01 } from './coords'
import { MaterialLibrary } from './core/MaterialLibrary'
import { createModel } from './core/ModelRegistry'
import { PALETTE } from './core/palette'
import type { Engine3D } from './Engine3D'
import type { ActorView, BuiltModel, WorldSnapshot } from './contracts'

interface ActorVisual {
  group: THREE.Group
  body: THREE.Mesh
  head: THREE.Mesh
  phase: number
  ring?: THREE.Mesh
}

interface StructureVisual {
  built: BuiltModel
}

/**
 * Builds and syncs the whole 3D world from WorldSnapshot data.
 *
 * TEMPORARY in the foundation slice: ground texture, lights, pads, fallback
 * buildings and capsule actors live here so the client runs end-to-end.
 * Lanes A1/A2/A3/A6 replace these with dedicated terrain/environment/model
 * modules behind the same sync() boundary.
 */
export class World3D {
  readonly materials = new MaterialLibrary()
  private readonly engine: Engine3D
  private readonly structureLayer = new THREE.Group()
  private readonly actorLayer = new THREE.Group()
  private readonly padLayer = new THREE.Group()
  private readonly structures = new Map<string, StructureVisual>()
  private readonly actors = new Map<string, ActorVisual>()
  private readonly sun: THREE.DirectionalLight
  private readonly hemi: THREE.HemisphereLight
  private readonly ambient: THREE.AmbientLight
  private readonly sunTarget = new THREE.Object3D()
  private readonly campfire: { group: THREE.Group; flame: THREE.Mesh; light: THREE.PointLight } | null = null
  private elapsed = 0
  private readonly dayColor = new THREE.Color(0xd9a878)
  private readonly nightColor = new THREE.Color(PALETTE.night)
  private readonly tmpColor = new THREE.Color()

  constructor(engine: Engine3D) {
    this.engine = engine
    const scene = engine.scene

    // ---- Lights (temporary rig; environment lane owns the final LightingRig) ----
    this.hemi = new THREE.HemisphereLight(0xbfd4ff, 0x6b4a33, 0.85)
    scene.add(this.hemi)
    this.ambient = new THREE.AmbientLight(0x40355f, 0.45)
    scene.add(this.ambient)
    this.sun = new THREE.DirectionalLight(0xffe6c2, 2.6)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.camera.near = 1
    this.sun.shadow.camera.far = 160
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera
    sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.03
    this.sunTarget.position.set(47.5, 0, 31.5)
    scene.add(this.sunTarget)
    this.sun.target = this.sunTarget
    this.sun.position.set(20, 46, 8)
    scene.add(this.sun)

    // ---- Ground (temporary; terrain lane replaces with chunked terrain) ----
    const groundTex = this.materials.canvasTexture(512, (ctx, size) => {
      ctx.fillStyle = '#c98d5c'
      ctx.fillRect(0, 0, size, size)
      let seed = 1337
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0
        return seed / 4294967296
      }
      for (let i = 0; i < 9000; i++) {
        const x = rand() * size
        const y = rand() * size
        const r = rand()
        ctx.fillStyle = r > 0.5 ? `rgba(120,76,48,${0.05 + rand() * 0.12})` : `rgba(240,196,140,${0.04 + rand() * 0.1})`
        const s = 1 + rand() * 2.4
        ctx.fillRect(x, y, s, s)
      }
      // Broad dusty patches.
      for (let i = 0; i < 26; i++) {
        const x = rand() * size
        const y = rand() * size
        const rad = 20 + rand() * 70
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
        g.addColorStop(0, 'rgba(110,72,46,0.16)')
        g.addColorStop(1, 'rgba(110,72,46,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(x, y, rad, 0, Math.PI * 2)
        ctx.fill()
      }
    }, { repeat: [80, 64] })
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 256),
      this.materials.standard({ map: groundTex, roughness: 1, metalness: 0 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.set(160, 0, 128)
    ground.receiveShadow = true
    scene.add(ground)

    // Colony clearing disc.
    const clearing = new THREE.Mesh(
      new THREE.CircleGeometry(15.5, 56),
      this.materials.colored(0x9c6b46, { roughness: 1 }),
    )
    clearing.rotation.x = -Math.PI / 2
    clearing.position.set(47.5, 0.02, 32)
    clearing.receiveShadow = true
    scene.add(clearing)

    scene.add(this.padLayer, this.structureLayer, this.actorLayer)
    this.buildPads()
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

  private createActorView(a: ActorView): ActorVisual {
    const group = new THREE.Group()
    let color = PALETTE.teal
    if (a.kind === 'crew' && a.roleId && a.roleId in CREW) color = new THREE.Color(CREW[a.roleId as keyof typeof CREW].color).getHex()
    if (a.kind === 'settler' && a.roleId && a.roleId in CARAVAN_SETTLERS) {
      color = new THREE.Color(CARAVAN_SETTLERS[a.roleId as keyof typeof CARAVAN_SETTLERS].color).getHex()
    }
    if (a.isPlayer) color = 0x35d0b4

    const bodyMat = this.materials.colored(color, { roughness: 0.65, metalness: 0.12 })
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.62, 6, 14), bodyMat)
    body.position.y = 0.92
    body.castShadow = true
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 18, 14),
      this.materials.colored(a.isPlayer ? 0xe8c39e : 0xd8a87e, { roughness: 0.8 }),
    )
    head.position.y = 1.62
    head.castShadow = true
    // Visor/front marker so facing is readable.
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.08), this.materials.colored(0x16202c, { roughness: 0.3, metalness: 0.6 }))
    visor.position.set(0, 1.64, 0.24)
    group.add(body, head, visor)

    if (a.isPlayer) {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.22), this.materials.colored(PALETTE.copper, { roughness: 0.7 }))
      pack.position.set(0, 1.0, -0.32)
      pack.castShadow = true
      group.add(pack)
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.52, 0.66, 40),
        new THREE.MeshBasicMaterial({ color: PALETTE.mint, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.04
      group.add(ring)
      const av: ActorVisual = { group, body, head, phase: 0, ring }
      this.actorLayer.add(group)
      return av
    }

    const av: ActorVisual = { group, body, head, phase: hash01(a.px, a.py) * 10 }
    this.actorLayer.add(group)
    return av
  }

  sync(snap: WorldSnapshot, dt: number): void {
    this.elapsed += dt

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

    // ---- Actors ----
    const liveActorIds = new Set(snap.actors.map(a => a.id))
    liveActorIds.add(snap.player.id)
    for (const [id, av] of this.actors) {
      if (!liveActorIds.has(id)) {
        this.actorLayer.remove(av.group)
        this.actors.delete(id)
      }
    }
    const allActors = [snap.player, ...snap.actors]
    for (const a of allActors) {
      let av = this.actors.get(a.id)
      if (!av) {
        av = this.createActorView(a)
        this.actors.set(a.id, av)
      }
      av.group.position.set(pxToU(a.px), 0, pxToU(a.py))
      const targetRot = a.facing === 'down' ? 0 : a.facing === 'up' ? Math.PI : a.facing === 'right' ? Math.PI / 2 : -Math.PI / 2
      // Shortest-angle lerp.
      let delta = targetRot - av.group.rotation.y
      while (delta > Math.PI) delta -= Math.PI * 2
      while (delta < -Math.PI) delta += Math.PI * 2
      av.group.rotation.y += delta * Math.min(1, dt * 14)
      if (a.moving) {
        av.phase += dt * 11
        av.body.position.y = 0.92 + Math.abs(Math.sin(av.phase)) * 0.09
        av.head.position.y = 1.62 + Math.abs(Math.sin(av.phase)) * 0.05
      } else {
        av.body.position.y += (0.92 - av.body.position.y) * Math.min(1, dt * 8)
        av.head.position.y += (1.62 - av.head.position.y) * Math.min(1, dt * 8)
      }
      if (av.ring) {
        const s = 1 + Math.sin(this.elapsed * 3.2) * 0.05
        av.ring.scale.setScalar(s)
      }
    }

    // ---- Camera follows the player, biased north so the colony core centers ----
    this.engine.setFocus(pxToU(snap.player.px), pxToU(snap.player.py) - 3.4)

    // ---- Day/night lighting from the simulation clock ----
    const dayAngle = ((snap.timeMinutes - 6 * 60) / (12 * 60)) * Math.PI
    const elev = Math.sin(dayAngle)
    const day = THREE.MathUtils.smoothstep(elev, -0.08, 0.28)
    // Generous night floor so the neon colony stays readable after dark.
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

  dispose(): void {
    this.materials.dispose()
    this.engine.scene.remove(this.structureLayer, this.actorLayer, this.padLayer)
  }
}
