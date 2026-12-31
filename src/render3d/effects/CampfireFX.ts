/**
 * CampfireFX: reusable campfire effect — stone ring, crossed logs, three
 * additive flame tongues, a warm point light and a pooled rising-ember cloud.
 *
 * The props lane may ship its own campfire model; this class is kept as a
 * self-contained FX the effects layer can place at snap.camp until then (or
 * attach beside any prop anchor). All resources are created once and disposed
 * by dispose(); the ember pool/geometry never allocate per frame.
 */
import * as THREE from 'three'
import { PALETTE } from '../core/palette'
import { PointCloud } from './pointCloud'
import { PARTICLE_CAPS, ParticlePool, mulberry32, spawnCampEmber } from './particleMath'

interface Flame {
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial
  baseHeight: number
  phase: number
}

export class CampfireFX {
  readonly group: THREE.Group
  private readonly flames: Flame[] = []
  private readonly light: THREE.PointLight
  private readonly embers: PointCloud
  private readonly emberPool: ParticlePool
  private readonly rng = mulberry32(0xca57f1e)
  private emitTimer = 0.1

  constructor(dotTexture: THREE.Texture) {
    this.group = new THREE.Group()
    this.group.name = 'effects-campfire'

    // Stone ring.
    const stoneGeo = new THREE.DodecahedronGeometry(0.13, 0)
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6b6258, roughness: 1, metalness: 0 })
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const stone = new THREE.Mesh(stoneGeo, stoneMat)
      stone.position.set(Math.cos(a) * 0.46, 0.1, Math.sin(a) * 0.46)
      stone.scale.set(1, 0.72, 1)
      stone.castShadow = true
      stone.receiveShadow = true
      this.group.add(stone)
    }

    // Crossed logs.
    const logGeo = new THREE.CylinderGeometry(0.1, 0.12, 1.15, 10)
    const logMat = new THREE.MeshStandardMaterial({
      color: PALETTE.woodDark,
      roughness: 0.95,
      metalness: 0,
    })
    for (let i = 0; i < 2; i++) {
      const log = new THREE.Mesh(logGeo, logMat)
      log.rotation.z = Math.PI / 2
      log.rotation.y = i === 0 ? 0.5 : -0.5
      log.position.y = 0.16
      log.castShadow = true
      log.receiveShadow = true
      this.group.add(log)
    }

    // Flame tongues (outer orange, mid amber, inner core).
    const flameSpecs: Array<{ r: number; h: number; y: number; color: number; opacity: number }> = [
      { r: 0.27, h: 0.78, y: 0.5, color: 0xff7a1a, opacity: 0.82 },
      { r: 0.19, h: 0.58, y: 0.48, color: 0xffb02e, opacity: 0.9 },
      { r: 0.11, h: 0.4, y: 0.46, color: 0xfff0b0, opacity: 0.95 },
    ]
    flameSpecs.forEach((spec, i) => {
      const geo = new THREE.ConeGeometry(spec.r, spec.h, 12, 1)
      const mat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: spec.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.y = spec.y
      mesh.name = `campfire-flame-${i}`
      this.group.add(mesh)
      this.flames.push({ mesh, material: mat, baseHeight: spec.h, phase: i * 2.1 })
    })

    // Warm local light (no shadows: one extra shadow-casting light is not
    // worth the cost; the sun already casts the campfire's shadows).
    this.light = new THREE.PointLight(0xff9a4d, 2.2, 13, 2)
    this.light.position.y = 1.25
    this.group.add(this.light)

    // Rising embers (local space: the cloud is a child of this group).
    this.emberPool = new ParticlePool(PARTICLE_CAPS.campEmbers)
    this.embers = new PointCloud(PARTICLE_CAPS.campEmbers, {
      map: dotTexture,
      additive: true,
      opacity: 0.95,
      name: 'effects-campfire-embers',
    })
    this.group.add(this.embers.points)
  }

  setPosition(xU: number, zU: number): void {
    this.group.position.set(xU, 0, zU)
  }

  update(dt: number, time: number): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05)

    // Flame flicker: scale + slight rotation, no allocation.
    for (const flame of this.flames) {
      const flicker =
        1 + Math.sin(time * 11 + flame.phase) * 0.12 + Math.sin(time * 23 + flame.phase * 1.7) * 0.05
      flame.mesh.scale.set(1 / Math.sqrt(flicker), flicker, 1 / Math.sqrt(flicker))
      flame.mesh.rotation.y = time * (1.4 + flame.phase * 0.2)
      flame.material.opacity =
        (flame === this.flames[0] ? 0.82 : flame === this.flames[1] ? 0.9 : 0.95) *
        (0.85 + 0.15 * Math.sin(time * 17 + flame.phase))
    }
    this.light.intensity = 2.1 + Math.sin(time * 13) * 0.35 + Math.sin(time * 29) * 0.2

    // Ember emission at a bounded rate.
    this.emitTimer -= clampedDt
    while (this.emitTimer <= 0) {
      this.emitTimer += 0.11
      spawnCampEmber(this.emberPool, 0, 0.35, 0, this.rng)
      if (this.rng() < 0.5) spawnCampEmber(this.emberPool, 0, 0.35, 0, this.rng)
    }

    this.emberPool.update(clampedDt)
    this.embers.begin()
    for (const p of this.emberPool.particles) {
      if (!p.alive) continue
      const ratio = Math.max(0, Math.min(1, p.life / p.maxLife))
      this.embers.write(p.x, p.y, p.z, p.color, p.size, Math.min(1, ratio * 1.5))
    }
    this.embers.commit()
  }

  dispose(): void {
    this.embers.dispose()
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        const material = obj.material
        if (Array.isArray(material)) material.forEach((m) => m.dispose())
        else material.dispose()
      }
    })
  }
}
