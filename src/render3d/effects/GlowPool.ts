/**
 * GlowPool: bounded pool of additive camera-facing sprite planes used for
 * lamps, beacons, campfire halos and target glows. Callers address glows by a
 * stable string key (e.g. `lamp:condenser`); the pool maps keys to fixed
 * slots and hides unused slots. No per-frame allocation: the slot array and
 * materials are created once.
 */
import * as THREE from 'three'
import { PARTICLE_CAPS } from './particleMath'

export interface GlowOptions {
  color?: number
  /** World-space sprite scale (tile units). */
  scale?: number
  opacity?: number
  /** Gentle pulse amount 0..1 (fraction of base opacity/scale). */
  pulse?: number
}

interface GlowSlot {
  sprite: THREE.Sprite
  material: THREE.SpriteMaterial
  key: string | null
  baseScale: number
  baseOpacity: number
  pulse: number
  phase: number
  lastUsed: number
}

export class GlowPool {
  readonly group: THREE.Group
  private readonly slots: GlowSlot[] = []
  private readonly byKey = new Map<string, number>()
  private readonly cap: number
  private stamp = 0

  constructor(texture: THREE.Texture, cap: number = PARTICLE_CAPS.glow) {
    this.cap = Math.max(1, Math.floor(cap))
    this.group = new THREE.Group()
    this.group.name = 'effects-glow-pool'
    for (let i = 0; i < this.cap; i++) {
      const material = new THREE.SpriteMaterial({
        map: texture,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const sprite = new THREE.Sprite(material)
      sprite.visible = false
      sprite.name = `effects-glow-${i}`
      this.group.add(sprite)
      this.slots.push({
        sprite,
        material,
        key: null,
        baseScale: 1,
        baseOpacity: 0.8,
        pulse: 0,
        phase: i * 1.37,
        lastUsed: 0,
      })
    }
  }

  /**
   * Create or update the glow for `key`. Position is world tile units (y up).
   * If the pool is full of distinct keys, the least-recently-used slot is
   * recycled.
   */
  set(key: string, x: number, y: number, z: number, opts: GlowOptions = {}): void {
    let index = this.byKey.get(key)
    if (index === undefined) {
      index = this.acquireSlot()
      this.byKey.set(key, index)
    }
    const slot = this.slots[index]
    slot.key = key
    slot.lastUsed = ++this.stamp
    slot.baseScale = opts.scale ?? 1.4
    slot.baseOpacity = opts.opacity ?? 0.8
    slot.pulse = opts.pulse ?? 0.12
    slot.material.color.setHex(opts.color ?? 0xffd9a0)
    slot.sprite.position.set(x, y, z)
    slot.sprite.scale.setScalar(slot.baseScale)
    slot.material.opacity = slot.baseOpacity
    slot.sprite.visible = true
  }

  remove(key: string): void {
    const index = this.byKey.get(key)
    if (index === undefined) return
    this.releaseSlot(index)
    this.byKey.delete(key)
  }

  clear(): void {
    this.byKey.clear()
    for (let i = 0; i < this.slots.length; i++) this.releaseSlot(i)
  }

  update(time: number): void {
    for (const slot of this.slots) {
      if (!slot.key || !slot.sprite.visible) continue
      const wave = 0.5 + 0.5 * Math.sin(time * 2.1 + slot.phase)
      const scale = slot.baseScale * (1 + slot.pulse * 0.5 * wave)
      slot.sprite.scale.setScalar(scale)
      slot.material.opacity = slot.baseOpacity * (1 - slot.pulse * 0.35 * wave)
    }
  }

  dispose(): void {
    for (const slot of this.slots) slot.material.dispose()
    this.byKey.clear()
  }

  private acquireSlot(): number {
    // Prefer an unused slot.
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].key === null) return i
    }
    // Recycle the least-recently-used occupied slot.
    let oldest = 0
    for (let i = 1; i < this.slots.length; i++) {
      if (this.slots[i].lastUsed < this.slots[oldest].lastUsed) oldest = i
    }
    const oldKey = this.slots[oldest].key
    if (oldKey !== null) this.byKey.delete(oldKey)
    this.releaseSlot(oldest)
    return oldest
  }

  private releaseSlot(index: number): void {
    const slot = this.slots[index]
    slot.key = null
    slot.sprite.visible = false
    slot.material.opacity = 0
  }
}
