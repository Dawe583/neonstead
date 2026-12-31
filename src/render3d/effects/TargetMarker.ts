/**
 * TargetMarker: animated ground selection ring + rotating scanner arcs + a
 * floating chevron. One reusable marker driven by EffectsLayer.setTarget().
 * All geometry/materials are created once; update only mutates transforms,
 * scales and opacities.
 */
import * as THREE from 'three'

export type MarkerTone = 'gold' | 'mint' | 'cyan' | 'pink' | 'neutral'

export interface EffectTarget {
  /** Simulation pixel anchor (same space as WorldSnapshot player.px/py). */
  xPx: number
  yPx: number
  tone?: MarkerTone
  /** Locked caches/sites use the cyan locked palette. */
  locked?: boolean
  /** Show the floating chevron (default true). */
  chevron?: boolean
}

interface ToneSpec {
  ring: number
  core: number
  glow: number
}

export const MARKER_TONES: Record<MarkerTone, ToneSpec> = {
  gold: { ring: 0xf7d29a, core: 0xfff4e0, glow: 0xffb86b },
  mint: { ring: 0x7fe3c8, core: 0xeafff8, glow: 0x4fe3b8 },
  cyan: { ring: 0x9de6e2, core: 0xd9ffff, glow: 0x5fd8e8 },
  pink: { ring: 0xff8fc7, core: 0xffe3f1, glow: 0xff5fb0 },
  neutral: { ring: 0xd8c9b0, core: 0xfff4e0, glow: 0xb0a088 },
}

const RING_INNER = 0.62
const RING_OUTER = 0.78

export class TargetMarker {
  readonly group: THREE.Group

  private readonly mainRing: THREE.Mesh
  private readonly mainMat: THREE.MeshBasicMaterial
  private readonly pulseRing: THREE.Mesh
  private readonly pulseMat: THREE.MeshBasicMaterial
  private readonly core: THREE.Mesh
  private readonly coreMat: THREE.MeshBasicMaterial
  private readonly arcPivot: THREE.Group
  private readonly arcMatA: THREE.MeshBasicMaterial
  private readonly arcMatB: THREE.MeshBasicMaterial
  private readonly chevron: THREE.Sprite
  private readonly chevronMat: THREE.SpriteMaterial
  private readonly glow: THREE.Sprite
  private readonly glowMat: THREE.SpriteMaterial
  private tone: ToneSpec = MARKER_TONES.gold

  constructor(dotTexture: THREE.Texture, chevronTexture: THREE.Texture) {
    this.group = new THREE.Group()
    this.group.name = 'effects-target-marker'
    this.group.visible = false

    // Soft ground glow.
    this.glowMat = new THREE.SpriteMaterial({
      map: dotTexture,
      color: this.tone.glow,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.glow = new THREE.Sprite(this.glowMat)
    this.glow.scale.setScalar(3.4)
    this.glow.position.y = 0.12
    this.group.add(this.glow)

    // Main selection ring.
    this.mainMat = new THREE.MeshBasicMaterial({
      color: this.tone.ring,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    this.mainRing = new THREE.Mesh(new THREE.RingGeometry(RING_INNER, RING_OUTER, 56), this.mainMat)
    this.mainRing.rotation.x = -Math.PI / 2
    this.mainRing.position.y = 0.06
    this.group.add(this.mainRing)

    // Expanding pulse ring.
    this.pulseMat = new THREE.MeshBasicMaterial({
      color: this.tone.ring,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.pulseRing = new THREE.Mesh(
      new THREE.RingGeometry(RING_OUTER + 0.04, RING_OUTER + 0.12, 56),
      this.pulseMat,
    )
    this.pulseRing.rotation.x = -Math.PI / 2
    this.pulseRing.position.y = 0.07
    this.group.add(this.pulseRing)

    // Bright centre dot.
    this.coreMat = new THREE.MeshBasicMaterial({
      color: this.tone.core,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    this.core = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), this.coreMat)
    this.core.rotation.x = -Math.PI / 2
    this.core.position.y = 0.08
    this.group.add(this.core)

    // Two rotating scanner arcs.
    this.arcPivot = new THREE.Group()
    this.arcPivot.position.y = 0.075
    const arcGeoA = new THREE.RingGeometry(0.86, 0.96, 40, 1, 0, 1.15)
    const arcGeoB = new THREE.RingGeometry(0.86, 0.96, 40, 1, Math.PI, 1.15)
    this.arcMatA = new THREE.MeshBasicMaterial({
      color: this.tone.ring,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.arcMatB = this.arcMatA.clone()
    const arcA = new THREE.Mesh(arcGeoA, this.arcMatA)
    const arcB = new THREE.Mesh(arcGeoB, this.arcMatB)
    arcA.rotation.x = -Math.PI / 2
    arcB.rotation.x = -Math.PI / 2
    this.arcPivot.add(arcA, arcB)
    this.group.add(this.arcPivot)

    // Floating chevron (camera-facing sprite).
    this.chevronMat = new THREE.SpriteMaterial({
      map: chevronTexture,
      color: this.tone.ring,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    })
    this.chevron = new THREE.Sprite(this.chevronMat)
    this.chevron.scale.setScalar(0.85)
    this.chevron.position.y = 2.3
    this.group.add(this.chevron)
  }

  set(target: EffectTarget | null, xU: number, zU: number): void {
    if (!target) {
      this.group.visible = false
      return
    }
    const toneName: MarkerTone = target.locked ? 'cyan' : target.tone ?? 'gold'
    this.tone = MARKER_TONES[toneName]
    this.mainMat.color.setHex(this.tone.ring)
    this.pulseMat.color.setHex(this.tone.ring)
    this.arcMatA.color.setHex(this.tone.ring)
    this.arcMatB.color.setHex(this.tone.ring)
    this.chevronMat.color.setHex(this.tone.ring)
    this.coreMat.color.setHex(this.tone.core)
    this.glowMat.color.setHex(this.tone.glow)
    this.chevron.visible = target.chevron !== false
    this.group.position.set(xU, 0, zU)
    this.group.visible = true
  }

  update(dt: number, time: number): void {
    void dt
    if (!this.group.visible) return
    const breathe = 1 + Math.sin(time * 3.2) * 0.05
    this.mainRing.scale.setScalar(breathe)
    this.core.scale.setScalar(1 + Math.sin(time * 4.1) * 0.12)

    const phase = (time * 0.85) % 1
    this.pulseRing.scale.setScalar(1 + phase * 0.9)
    this.pulseMat.opacity = (1 - phase) * 0.6

    this.arcPivot.rotation.y = time * 0.9

    this.chevron.position.y = 2.25 + Math.sin(time * 2.6) * 0.12
    this.chevronMat.opacity = 0.82 + 0.18 * Math.sin(time * 3.4)
    this.glowMat.opacity = 0.26 + 0.1 * (0.5 + 0.5 * Math.sin(time * 2.2))
  }

  dispose(): void {
    this.group.traverse((obj) => {
      const holder = obj as unknown as {
        geometry?: THREE.BufferGeometry
        material?: THREE.Material | THREE.Material[]
      }
      holder.geometry?.dispose()
      const material = holder.material
      if (Array.isArray(material)) material.forEach((m) => m.dispose())
      else material?.dispose()
    })
  }
}
