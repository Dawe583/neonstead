/**
 * LightingRig — L03 owns the scene's lights, shadow camera, fog and exposure
 * descriptor, and drives the SkyDome.
 *
 * Integration (World3D / orchestrator):
 *   const rig = new LightingRig({ camera: engine.camera })
 *   scene.add(rig.group)          // lights + target (+ sky when self-owned)
 *   rig.applyTo(scene)            // rig owns scene.fog and scene.background
 *   // each frame, from the live WeatherReport (systems/weather.ts):
 *   rig.update(snap.timeMinutes, report.kind, report.intensity, dt, focus)
 *   // optional: renderer.toneMappingExposure = rig.exposure
 *
 * The rig never creates a WebGL context; constructing/updating it is safe in
 * node (unit tests).
 */
import * as THREE from 'three'
import { PALETTE } from '../core/palette'
import type { Weather } from '../../systems/weather'
import {
  dayFactor,
  keyLightDirection,
  skyKeyframes,
  weatherLighting,
  type SkyKeyframes,
  type WeatherLighting,
} from './skyMath'
import { SkyDome, type SkyDomeFrame } from './SkyDome'

export interface LightingRigOptions {
  /** Engine3D ortho camera; when supplied the sky follows its exact position/frustum. */
  camera?: THREE.Camera | null
  /**
   * Inject an externally-owned SkyDome (e.g. one returned by
   * createEnvironmentLayer). The rig drives it but does not add or dispose it.
   * Pass `null` to disable the sky entirely.
   */
  sky?: SkyDome | null
  /** When `sky` is omitted, set false to create lights only. */
  skyEnabled?: boolean
  shadowMapSize?: number
  /** Orthographic shadow-camera half-extent in tiles (default 42). */
  shadowBounds?: number
  shadowFar?: number
  /** Distance of the key light from its target in tiles. */
  sunDistance?: number
}

/** Values applied during the last update; also the returned fog descriptor. */
export interface LightingFrame {
  dayFactor: number
  /** Suggested renderer.toneMappingExposure (weather-driven). */
  exposure: number
  /** The rig-owned fog instance (already mutated; also assigned by applyTo). */
  fog: THREE.Fog
  keyframes: SkyKeyframes
  weather: WeatherLighting
}

const DEFAULT_SHADOW_SIZE = 2048
const DEFAULT_SHADOW_BOUNDS = 42
const DEFAULT_SHADOW_FAR = 200
const DEFAULT_SUN_DISTANCE = 80
/** Engine3D camera sits at focus + offsetDir * 90, offsetDir.y = 0.5. */
const CAMERA_FOCUS_DISTANCE = 90
const CAMERA_HEIGHT = 45
const FOCUS_TO_CAMERA_XZ = Math.sqrt(3 / 8)

export class LightingRig {
  /** Add this group to the scene: contains lights, target and (if self-owned) sky. */
  readonly group = new THREE.Group()
  readonly lights: THREE.Light[] = []
  readonly hemi: THREE.HemisphereLight
  readonly ambient: THREE.AmbientLight
  readonly sun: THREE.DirectionalLight
  readonly target: THREE.Object3D
  /** SkyDome driven by this rig, or null when disabled. */
  readonly sky: SkyDome | null
  /** Rig-owned scene fog; call applyTo(scene) once to attach it. */
  readonly fog: THREE.Fog
  /** Rig-owned background color; applyTo(scene) attaches it. */
  readonly background: THREE.Color
  /** Weather-driven exposure suggestion (apply to the renderer if desired). */
  exposure = 1.12

  private readonly camera: THREE.Camera | null
  private readonly ownsSky: boolean
  private readonly sunDistance: number
  private readonly tmpColorA = new THREE.Color()
  private readonly tmpColorB = new THREE.Color()
  private disposed = false

  constructor(options: LightingRigOptions = {}) {
    this.camera = options.camera ?? null
    this.sunDistance = options.sunDistance ?? DEFAULT_SUN_DISTANCE
    this.group.name = 'environment-rig'

    // --- Fill lights --------------------------------------------------------
    this.hemi = new THREE.HemisphereLight(0x9db8e8, PALETTE.dirt, 0.9)
    this.hemi.name = 'env-hemi'
    this.ambient = new THREE.AmbientLight(0x5a5490, 0.55)
    this.ambient.name = 'env-ambient'

    // --- Shadow-casting key light ------------------------------------------
    this.sun = new THREE.DirectionalLight(0xfff0d6, 2.4)
    this.sun.name = 'env-sun'
    this.sun.castShadow = true
    const mapSize = options.shadowMapSize ?? DEFAULT_SHADOW_SIZE
    this.sun.shadow.mapSize.set(mapSize, mapSize)
    const bounds = options.shadowBounds ?? DEFAULT_SHADOW_BOUNDS
    const shadowCamera = this.sun.shadow.camera as THREE.OrthographicCamera
    shadowCamera.left = -bounds
    shadowCamera.right = bounds
    shadowCamera.top = bounds
    shadowCamera.bottom = -bounds
    shadowCamera.near = 1
    shadowCamera.far = options.shadowFar ?? DEFAULT_SHADOW_FAR
    shadowCamera.updateProjectionMatrix()
    // Tuned against the 2.5D tile scale (matches the temporary World3D values).
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.03

    this.target = new THREE.Object3D()
    this.target.name = 'env-sun-target'
    this.sun.target = this.target

    this.group.add(this.hemi, this.ambient, this.sun, this.target)
    this.lights.push(this.hemi, this.ambient, this.sun)

    // --- Atmosphere --------------------------------------------------------
    this.fog = new THREE.Fog(0x241d3d, 78, 225)
    this.background = new THREE.Color(0x1a1530)

    // --- Sky ownership -----------------------------------------------------
    if (options.sky) {
      this.sky = options.sky
      this.ownsSky = false
    } else if (options.sky === null || options.skyEnabled === false) {
      this.sky = null
      this.ownsSky = false
    } else {
      this.sky = new SkyDome()
      this.ownsSky = true
      this.group.add(this.sky.group)
    }
  }

  /**
   * Per-frame update.
   * @param timeMinutes simulation clock (state.time, wraps at 1440)
   * @param weather     report.kind from systems/weather.ts
   * @param intensity   report.intensity (0..1)
   * @param dt          frame delta seconds (used for aurora animation)
   * @param focus       camera/world focus in TILE units (x=px/16, z=py/16)
   */
  update(
    timeMinutes: number,
    weather: Weather,
    intensity: number,
    dt: number,
    focus: { x: number; z: number },
  ): LightingFrame {
    const keyframes = skyKeyframes(timeMinutes)
    const weatherRig = weatherLighting(weather, intensity)
    const day = dayFactor(timeMinutes)

    // Light colors + weather-scaled intensities.
    this.sun.color.setHex(keyframes.sunColor)
    this.sun.intensity = keyframes.sunIntensity * weatherRig.sunMul

    this.hemi.intensity = keyframes.hemiIntensity * weatherRig.ambientMul
    this.hemi.color.setHex(keyframes.horizon).lerp(this.tmpColorA.setHex(keyframes.top), 0.35)
    this.hemi.groundColor.setHex(PALETTE.dirt)

    this.ambient.intensity = keyframes.ambientIntensity * weatherRig.ambientMul
    this.ambient.color.setHex(keyframes.horizon).lerp(this.tmpColorB.setHex(0xffffff), 0.32)

    // Key-light arc + shadow camera follows the focus.
    const direction = keyLightDirection(timeMinutes)
    this.target.position.set(focus.x, 0, focus.z)
    this.sun.position.set(
      focus.x + direction.x * this.sunDistance,
      direction.y * this.sunDistance,
      focus.z + direction.z * this.sunDistance,
    )

    // Fog + background + exposure descriptor.
    this.fog.color.setHex(weatherRig.fogColor ?? keyframes.fog)
    this.fog.near = weatherRig.fogNear
    this.fog.far = weatherRig.fogFar
    this.background.setHex(keyframes.top)
    this.exposure = weatherRig.exposure

    if (this.sky) {
      this.positionSky(focus)
      const frame: SkyDomeFrame = {
        timeMinutes,
        dayFactor: day,
        topColor: keyframes.top,
        horizonColor: keyframes.horizon,
        sunColor: keyframes.sunColor,
        weather,
        intensity,
        dt,
        ...this.cameraFrustum(),
      }
      this.sky.update(frame)
    }

    return {
      dayFactor: day,
      exposure: this.exposure,
      fog: this.fog,
      keyframes,
      weather: weatherRig,
    }
  }

  /**
   * Attach rig-owned atmosphere to a scene. Replaces scene.fog/background
   * references with the rig instances (the rig keeps mutating them).
   * Does NOT add rig.group — the orchestrator adds it explicitly.
   */
  applyTo(scene: THREE.Scene): void {
    scene.fog = this.fog
    scene.background = this.background
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (this.ownsSky) this.sky?.dispose()
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose()
      this.sun.shadow.map = null
    }
    this.group.removeFromParent()
  }

  /** Place the camera-following dome at the exact camera position when known. */
  private positionSky(focus: { x: number; z: number }): void {
    if (!this.sky) return
    const ortho = this.camera as THREE.OrthographicCamera | null
    if (ortho && ortho.isOrthographicCamera) {
      this.sky.group.position.copy(ortho.position)
      return
    }
    // Fallback: Engine3D's frozen camera rig (focus + offsetDir * 90).
    this.sky.group.position.set(
      focus.x + FOCUS_TO_CAMERA_XZ * CAMERA_FOCUS_DISTANCE,
      CAMERA_HEIGHT,
      focus.z + FOCUS_TO_CAMERA_XZ * CAMERA_FOCUS_DISTANCE,
    )
  }

  private cameraFrustum(): { halfWidth?: number; halfHeight?: number } {
    const ortho = this.camera as THREE.OrthographicCamera | null
    if (!ortho || !ortho.isOrthographicCamera) return {}
    const zoom = ortho.zoom || 1
    return {
      halfWidth: (ortho.right - ortho.left) / (2 * zoom),
      halfHeight: (ortho.top - ortho.bottom) / (2 * zoom),
    }
  }
}
