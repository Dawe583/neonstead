/**
 * SparkBurst pool: interaction/build/recruit/signal sparks with gravity and
 * life-based fade. Backed by a fixed ParticlePool + additive PointCloud;
 * bursting past capacity ring-recycles the oldest sparks (never allocates).
 */
import * as THREE from 'three'
import { PointCloud } from './pointCloud'
import {
  PARTICLE_CAPS,
  ParticlePool,
  clamp01,
  spawnBurst,
  type BurstKind,
  type BurstSpawnOptions,
} from './particleMath'

export class SparkBurst {
  readonly object: THREE.Points
  private readonly pool: ParticlePool
  private readonly cloud: PointCloud

  constructor(texture: THREE.Texture, cap: number = PARTICLE_CAPS.spark) {
    this.pool = new ParticlePool(cap)
    this.cloud = new PointCloud(cap, {
      map: texture,
      additive: true,
      opacity: 1,
      name: 'effects-spark-burst',
    })
    this.object = this.cloud.points
    this.object.name = 'effects-sparks'
  }

  get aliveCount(): number {
    return this.pool.aliveCount
  }

  /** Spawn a cue-colored burst at a world position. Returns particles spawned. */
  burst(
    x: number,
    y: number,
    z: number,
    kind?: BurstKind | string,
    opts?: BurstSpawnOptions,
  ): number {
    return spawnBurst(this.pool, x, y, z, kind, opts)
  }

  update(dt: number): void {
    this.pool.update(dt)
    this.cloud.begin()
    for (const p of this.pool.particles) {
      if (!p.alive) continue
      const ratio = clamp01(p.life / p.maxLife)
      // Slight shrink + fast alpha fade keeps the burst crisp, not smoky.
      const size = p.size * (0.55 + 0.45 * ratio)
      const alpha = clamp01(ratio * 1.7)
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
