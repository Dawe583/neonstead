/**
 * EffectsLayer (lane L15): owns every pooled particle/weather/marker/glow FX
 * for the 3D colony and exposes the small imperative surface World3D drives.
 *
 * Mounting (orchestrator-owned World3D):
 *   const effects = createEffectsLayer({ materials: this.materials, quality: 'high' })
 *   scene.add(effects.group)
 *   // each sync, after engine focus updates:
 *   effects.setFocus(engine.getFocus().x, engine.getFocus().z)
 *   effects.update(dt, this.elapsed, snap)   // or let World3D call layer.update
 *
 * Interaction feedback mapping: the controller's interact() feedback callback
 * receives the audio Cue; World3D maps it to a burst at world(target):
 *   const p = world(target)                  // simulation pixels
 *   effects.burst(p.x, p.y, cue)            // cue strings match BurstKind
 *   effects.setTarget(target ? { xPx: world(target).x, yPx: world(target).y } : null)
 */
import * as THREE from 'three'
import type { LayerDeps, WorldLayer, WorldSnapshot } from '../contracts'
import { pxToU } from '../coords'
import {
  daylightFactor,
  defaultIntensityFor,
  isWeatherKind,
  mulberry32,
  weatherCounts,
  weatherMode,
  type BurstKind,
  type Vec2,
  type Weather,
  type WeatherCounts,
} from './particleMath'
import { paintChevron, paintSoftDot } from './textures'
import { RainSystem } from './RainSystem'
import { EmberDustSystem } from './EmberDustSystem'
import { MoteSystem } from './MoteSystem'
import { SparkBurst } from './SparkBurst'
import { LandingDust } from './LandingDust'
import { GlowPool, type GlowOptions } from './GlowPool'
import { TargetMarker, type EffectTarget } from './TargetMarker'
import { CampfireFX } from './CampfireFX'

export interface BurstOptions {
  count?: number
  power?: number
}

export interface CampfireAnchor {
  xPx: number
  yPx: number
}

/**
 * The full effects surface. `burst`/`setWeather`/`setFocus` are the required
 * lane API; the remaining methods drive the marker, glow pool and campfire.
 */
export interface EffectsLayer extends WorldLayer {
  update(dt: number, time: number, snap: WorldSnapshot): void
  dispose(): void
  /** Spawn a cue-colored burst at simulation-pixel coordinates. */
  burst(xPx: number, yPx: number, kind?: BurstKind | string, opts?: BurstOptions): number
  /** Explicitly set the active weather and its 0..1 intensity. */
  setWeather(kind: Weather, intensity: number): void
  /** Set the camera/recycle focus in tile units (engine focus preferred). */
  setFocus(xU: number, zU: number): void
  /** Show/move/hide the selection ring + chevron. */
  setTarget(target: EffectTarget | null): void
  /** Position the reusable campfire; null hides it (e.g. once the props campfire mounts). */
  setCampfire(at: CampfireAnchor | null): void
  /** Add/update a keyed additive glow (lamp/beacon), pixel anchor + height in units. */
  setGlow(key: string, xPx: number, yPx: number, heightU?: number, opts?: GlowOptions): void
  removeGlow(key: string): void
  clearGlows(): void
}

type CampMode = 'auto' | 'manual' | 'off'

class EffectsLayerImpl implements EffectsLayer {
  readonly group = new THREE.Group()

  private readonly deps: LayerDeps
  private readonly rain: RainSystem
  private readonly embers: EmberDustSystem
  private readonly motes: MoteSystem
  private readonly sparks: SparkBurst
  private readonly dust: LandingDust
  private readonly glows: GlowPool
  private readonly marker: TargetMarker
  private readonly campfire: CampfireFX
  private readonly rng = mulberry32(0xe11ec75)

  private weather: Weather = 'clear'
  private intensity = 0
  private counts: WeatherCounts
  private readonly intensityByKind = new Map<Weather, number>()

  private readonly focus: Vec2 = { x: 0, z: 0 }
  private focusOverride = false

  private campMode: CampMode = 'auto'

  constructor(deps: LayerDeps) {
    this.deps = deps
    this.group.name = 'layer-effects'

    // Textures are created here, inside the factory (never at module load),
    // and tracked by the shared MaterialLibrary.
    const dotTexture = deps.materials.canvasTexture(128, paintSoftDot, { wrap: false })
    const chevronTexture = deps.materials.canvasTexture(128, paintChevron, { wrap: false })

    this.rain = new RainSystem()
    this.embers = new EmberDustSystem(dotTexture)
    this.motes = new MoteSystem(dotTexture)
    this.sparks = new SparkBurst(dotTexture)
    this.dust = new LandingDust(dotTexture)
    this.glows = new GlowPool(dotTexture)
    this.marker = new TargetMarker(dotTexture, chevronTexture)
    this.campfire = new CampfireFX(dotTexture)
    this.campfire.group.visible = false

    this.counts = weatherCounts('clear', 0, deps.quality)

    this.group.add(
      this.rain.object,
      this.embers.object,
      this.motes.object,
      this.sparks.object,
      this.dust.object,
      this.glows.group,
      this.marker.group,
      this.campfire.group,
    )
  }

  // ---- imperative API -----------------------------------------------------

  burst(xPx: number, yPx: number, kind?: BurstKind | string, opts?: BurstOptions): number {
    if (!Number.isFinite(xPx) || !Number.isFinite(yPx)) return 0
    const x = pxToU(xPx)
    const z = pxToU(yPx)
    if (kind === 'landing' || kind === 'dust') {
      return this.dust.burst(x, 0.12, z, opts?.power ?? 1)
    }
    return this.sparks.burst(x, 0.25, z, kind, {
      count: opts?.count,
      power: opts?.power,
      rng: this.rng,
    })
  }

  setWeather(kind: Weather, intensity: number): void {
    if (!isWeatherKind(kind)) return
    this.applyWeather(kind, Number.isFinite(intensity) ? intensity : defaultIntensityFor(kind))
  }

  setFocus(xU: number, zU: number): void {
    if (!Number.isFinite(xU) || !Number.isFinite(zU)) return
    this.focus.x = xU
    this.focus.z = zU
    this.focusOverride = true
  }

  setTarget(target: EffectTarget | null): void {
    if (!target) {
      this.marker.set(null, 0, 0)
      return
    }
    if (!Number.isFinite(target.xPx) || !Number.isFinite(target.yPx)) return
    this.marker.set(target, pxToU(target.xPx), pxToU(target.yPx))
  }

  setCampfire(at: CampfireAnchor | null): void {
    if (!at) {
      this.campMode = 'off'
      this.campfire.group.visible = false
      return
    }
    if (!Number.isFinite(at.xPx) || !Number.isFinite(at.yPx)) return
    this.campMode = 'manual'
    this.campfire.setPosition(pxToU(at.xPx), pxToU(at.yPx))
    this.campfire.group.visible = true
  }

  setGlow(
    key: string,
    xPx: number,
    yPx: number,
    heightU = 1.4,
    opts?: GlowOptions,
  ): void {
    if (!key || !Number.isFinite(xPx) || !Number.isFinite(yPx)) return
    this.glows.set(key, pxToU(xPx), heightU, pxToU(yPx), opts)
  }

  removeGlow(key: string): void {
    this.glows.remove(key)
  }

  clearGlows(): void {
    this.glows.clear()
  }

  // ---- per-frame ----------------------------------------------------------

  update(rawDt: number, rawTime: number, snap: WorldSnapshot): void {
    const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(rawDt, 0.05)) : 0
    const time = Number.isFinite(rawTime) ? rawTime : 0

    // Weather: the snapshot carries only the kind; reconcile kind changes and
    // keep the last explicit/default intensity per kind.
    const snapKind: Weather = isWeatherKind(snap.weather) ? snap.weather : 'clear'
    if (snapKind !== this.weather) {
      this.applyWeather(snapKind, this.intensityByKind.get(snapKind))
    }

    // Recycle focus: explicit engine focus wins; otherwise follow the player.
    if (!this.focusOverride) {
      this.focus.x = pxToU(snap.player.px)
      this.focus.z = pxToU(snap.player.py)
    }

    // Auto-place the reusable campfire at the colony camp until the orchestrator
    // takes manual control (e.g. mounts the props-lane campfire model).
    if (this.campMode === 'auto') {
      this.campfire.setPosition(pxToU(snap.camp.x), pxToU(snap.camp.y))
      this.campfire.group.visible = true
    }

    const mode = weatherMode(this.weather)
    const darkness = 1 - daylightFactor(snap.timeMinutes)

    this.rain.update(dt, time, this.focus, this.counts.rain, this.intensity)
    this.embers.update(
      dt,
      time,
      this.focus,
      this.counts.drift,
      this.intensity,
      mode === 'storm' ? 'storm' : 'ember',
    )
    this.motes.update(dt, time, this.focus, this.counts.mote, darkness, mode === 'aurora')
    this.sparks.update(dt)
    this.dust.update(dt)
    this.marker.update(dt, time)
    this.glows.update(time)
    if (this.campfire.group.visible) this.campfire.update(dt, time)
  }

  dispose(): void {
    this.rain.dispose()
    this.embers.dispose()
    this.motes.dispose()
    this.sparks.dispose()
    this.dust.dispose()
    this.glows.dispose()
    this.marker.dispose()
    this.campfire.dispose()
    this.group.removeFromParent()
  }

  private applyWeather(kind: Weather, intensity?: number): void {
    const resolved = Math.max(0, Math.min(1, intensity ?? defaultIntensityFor(kind)))
    this.weather = kind
    this.intensity = resolved
    this.intensityByKind.set(kind, resolved)
    this.counts = weatherCounts(kind, resolved, this.deps.quality)
  }
}

/** Create the effects layer. Textures/GPU resources are allocated here. */
export function createEffectsLayer(deps: LayerDeps): EffectsLayer {
  return new EffectsLayerImpl(deps)
}
