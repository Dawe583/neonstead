/**
 * Ambient motes: warm dust by day and pulsing bioluminescent fireflies by
 * night, sharing one pooled point cloud. Count is weather-independent (the
 * legacy scene always renders dust + glow layers); darkness drives the
 * per-particle alpha. Aurora weather adds a gentle shimmer boost.
 */
import * as THREE from 'three'
import { PointCloud } from './pointCloud'
import {
  PARTICLE_CAPS,
  createAmbientMotes,
  resetAmbientMote,
  stepAmbientMote,
  moteAlpha,
  type AmbientMote,
  type Vec2,
} from './particleMath'

export class MoteSystem {
  readonly object: THREE.Points
  private readonly cloud: PointCloud
  private readonly motes: AmbientMote[]
  private readonly cap: number
  private primed = false
  private active = 0

  constructor(texture: THREE.Texture, cap: number = PARTICLE_CAPS.mote) {
    this.cap = Math.max(1, Math.floor(cap))
    this.motes = createAmbientMotes(this.cap)
    this.cloud = new PointCloud(this.cap, {
      map: texture,
      additive: true,
      opacity: 1,
      name: 'effects-motes',
    })
    this.object = this.cloud.points
    this.object.name = 'effects-motes'
  }

  get count(): number {
    return this.active
  }

  update(
    dt: number,
    time: number,
    focus: Vec2,
    count: number,
    darkness: number,
    aurora: boolean,
  ): void {
    const target = Math.max(0, Math.min(count, this.cap))
    if (!this.primed) {
      for (const m of this.motes) resetAmbientMote(m, focus)
      this.primed = true
    }

    for (const m of this.motes) stepAmbientMote(m, dt, time, focus)

    this.cloud.begin()
    for (let i = 0; i < target; i++) {
      const m = this.motes[i]
      const alpha = moteAlpha(m, time, darkness, aurora)
      if (alpha <= 0.01) continue
      this.cloud.write(m.x, m.y, m.z, m.tint, m.size, alpha)
    }
    // commit() uploads the full buffers; the draw range is the write cursor,
    // so fully transparent motes simply do not draw.
    this.cloud.commit()
    this.active = target
    this.object.visible = target > 0
  }

  dispose(): void {
    this.cloud.dispose()
  }
}
