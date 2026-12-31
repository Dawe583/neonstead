/**
 * LandingDust pool: soft tan/gray puffs for footfalls, landings and the
 * 'dust'/'landing' burst kinds. Normal alpha blending (not additive) so the
 * puffs read as dust; particles expand and fade over a short life.
 */
import * as THREE from 'three'
import { PointCloud } from './pointCloud'
import { PARTICLE_CAPS, ParticlePool, clamp01, spawnLandingDust } from './particleMath'

export class LandingDust {
  readonly object: THREE.Points
  private readonly pool: ParticlePool
  private readonly cloud: PointCloud

  constructor(texture: THREE.Texture, cap: number = PARTICLE_CAPS.dust) {
    this.pool = new ParticlePool(cap)
    this.cloud = new PointCloud(cap, {
      map: texture,
      additive: false,
      opacity: 1,
      name: 'effects-landing-dust',
    })
    this.object = this.cloud.points
    this.object.name = 'effects-dust'
  }

  get aliveCount(): number {
    return this.pool.aliveCount
  }

  /** Spawn an expanding dust puff at a world position. */
  burst(x: number, y: number, z: number, strength = 1): number {
    return spawnLandingDust(this.pool, x, y, z, strength)
  }

  update(dt: number): void {
    this.pool.update(dt)
    this.cloud.begin()
    for (const p of this.pool.particles) {
      if (!p.alive) continue
      const ratio = clamp01(p.life / p.maxLife)
      const size = p.size * (1 + (1 - ratio) * 1.8)
      const alpha = 0.4 * ratio
      this.cloud.write(p.x, p.y, p.z, p.color, size, alpha)
    }
    this.cloud.commit()
  }

  clear(): void {
    this.pool.clear()
  }

  dispose(): void {
    this.cloud.dispose()
  }
}
