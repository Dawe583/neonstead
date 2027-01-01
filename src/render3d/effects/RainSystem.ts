/**
 * Neon rain: pooled LineSegments streaks with cyan/pink/blue vertex tints.
 *
 * Every drop owns a RainDrop simulation state (particleMath) and two line
 * vertices (tail + head). Buffers are fixed at construction; frames only
 * rewrite positions/colors and the draw range.
 */
import * as THREE from 'three'
import {
  PARTICLE_CAPS,
  createRainDrops,
  resetRainDrop,
  stepRainDrop,
  type RainDrop,
  type Vec2,
} from './particleMath'

const TAIL_BRIGHTNESS = 0.16

export class RainSystem {
  readonly object: THREE.LineSegments

  private readonly cap: number
  private readonly drops: RainDrop[]
  private readonly positions: Float32Array
  private readonly colors: Float32Array
  private readonly geometry: THREE.BufferGeometry
  private readonly material: THREE.LineBasicMaterial
  private primed = false
  private active = 0

  constructor(cap: number = PARTICLE_CAPS.rain) {
    this.cap = Math.max(1, Math.floor(cap))
    this.drops = createRainDrops(this.cap)
    // Two vertices (tail, head) per drop.
    this.positions = new Float32Array(this.cap * 2 * 3)
    this.colors = new Float32Array(this.cap * 2 * 3)

    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage),
    )
    this.geometry.setAttribute(
      'color',
      new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage),
    )

    this.material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    this.object = new THREE.LineSegments(this.geometry, this.material)
    this.object.name = 'effects-rain'
    this.object.frustumCulled = false
    this.object.visible = false
  }

  get count(): number {
    return this.active
  }

  /**
   * Advance and upload the first `count` drops. All drops are stepped so slots
   * stay warm around the focus even while temporarily hidden.
   */
  update(dt: number, time: number, focus: Vec2, count: number, intensity: number): void {
    const target = Math.max(0, Math.min(count, this.cap))
    if (!this.primed) {
      for (const d of this.drops) resetRainDrop(d, focus, intensity, true)
      this.primed = true
    }

    for (const d of this.drops) stepRainDrop(d, dt, focus, intensity)

    for (let i = 0; i < target; i++) {
      const d = this.drops[i]
      const v = Math.hypot(d.vx, d.vy, d.vz) || 1
      const tx = d.x - (d.vx / v) * d.len
      const ty = d.y - (d.vy / v) * d.len
      const tz = d.z - (d.vz / v) * d.len

      const pi = i * 6
      // Tail vertex (dim).
      this.positions[pi] = tx
      this.positions[pi + 1] = ty
      this.positions[pi + 2] = tz
      // Head vertex (bright).
      this.positions[pi + 3] = d.x
      this.positions[pi + 4] = d.y
      this.positions[pi + 5] = d.z

      const r = ((d.tint >> 16) & 255) / 255
      const g = ((d.tint >> 8) & 255) / 255
      const b = (d.tint & 255) / 255
      this.colors[pi] = r * TAIL_BRIGHTNESS
      this.colors[pi + 1] = g * TAIL_BRIGHTNESS
      this.colors[pi + 2] = b * TAIL_BRIGHTNESS
      this.colors[pi + 3] = r
      this.colors[pi + 4] = g
      this.colors[pi + 5] = b
    }

    this.active = target
    this.object.visible = target > 0
    this.geometry.setDrawRange(0, target * 2)
    ;(this.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
    ;(this.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true
    // Rain brightness tracks weather intensity; time keeps the material alive
    // for any future subtle flicker without allocating.
    this.material.opacity = 0.55 + 0.3 * Math.max(0, Math.min(1, intensity))
    void time
  }

  dispose(): void {
    this.geometry.dispose()
    this.material.dispose()
  }
}
