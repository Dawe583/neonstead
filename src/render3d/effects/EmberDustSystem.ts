/**
 * Drifting weather point cloud: orange ember dust and, in stormglass night
 * weather, faster cool-toned glass shards. Same pooled cloud, two deterministic
 * motion/palette presets (DRIFT_CONFIG in particleMath).
 */
import * as THREE from 'three'
import { PointCloud } from './pointCloud'
import {
  PARTICLE_CAPS,
  createDriftMotes,
  resetDriftMote,
  stepDriftMote,
  DRIFT_CONFIG,
  type DriftMode,
  type DriftMote,
  type Vec2,
} from './particleMath'

export class EmberDustSystem {
  readonly object: THREE.Points
  private readonly cloud: PointCloud
  private readonly motes: DriftMote[]
  private readonly cap: number
  private mode: DriftMode = 'ember'
  private primed = false
  private active = 0

  constructor(texture: THREE.Texture, cap: number = PARTICLE_CAPS.drift) {
    this.cap = Math.max(1, Math.floor(cap))
    this.motes = createDriftMotes(this.cap)
    this.cloud = new PointCloud(this.cap, {
      map: texture,
      additive: true,
      opacity: 0.95,
      name: 'effects-ember-dust',
    })
    this.object = this.cloud.points
    this.object.name = 'effects-drift'
  }

  get count(): number {
    return this.active
  }

  get currentMode(): DriftMode {
    return this.mode
  }

  update(
    dt: number,
    time: number,
    focus: Vec2,
    count: number,
    intensity: number,
    mode: DriftMode,
  ): void {
    const target = Math.max(0, Math.min(count, this.cap))
    if (!this.primed || mode !== this.mode) {
      this.mode = mode
      for (const m of this.motes) resetDriftMote(m, focus, mode, true)
      this.primed = true
    }

    for (const m of this.motes) stepDriftMote(m, dt, time, focus, mode)

    const cfg = DRIFT_CONFIG[mode]
    const alphaScale = 0.45 + 0.55 * Math.max(0, Math.min(1, intensity))
    this.cloud.begin()
    for (let i = 0; i < target; i++) {
      const m = this.motes[i]
      this.cloud.write(m.x, m.y, m.z, m.tint, m.size, cfg.alpha * alphaScale)
    }
    this.cloud.commit(target)
    this.active = target
    this.object.visible = target > 0
  }

  dispose(): void {
    this.cloud.dispose()
  }
}
