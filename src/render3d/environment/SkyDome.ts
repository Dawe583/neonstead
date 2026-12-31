/**
 * SkyDome — the L03 sky shell for the Neonstead 2.5D client.
 *
 * Contents (all procedural, no external textures/assets):
 *  - a big BackSide gradient sphere (top/horizon uniforms + dither),
 *  - a soft sun disc and a moon disc (radial DataTexture glow, camera-relative),
 *  - a deterministic Points star field that fades with daylight,
 *  - three cheap animated aurora curtain planes (aurora / stormglass only).
 *
 * Orthographic-camera note: Engine3D uses a 30-degree downward ortho camera
 * with an 18.5-unit frustum. Physical celestial bodies on a world-space arc
 * project far outside that frustum (and below the ground plane), so the dome
 * follows the camera and the discs/stars/curtains are placed in camera-relative
 * view space at dome depth. The celestial actors render with depthTest=false
 * and high renderOrder: they are the iso backdrop, exactly like the shipped
 * game's screen-space aurora strips in ColonyScene. The gradient dome itself
 * stays depth-tested and is correctly occluded by terrain/coast geometry.
 */
import * as THREE from 'three'
import type { Weather } from '../../systems/weather'
import { auroraStrength, celestialScreen, hexToRgb01 } from './skyMath'

export interface SkyDomeOptions {
  /** Gradient sphere radius in world units (must stay inside camera.far=400). */
  radius?: number
  starCount?: number
  sunScale?: number
  moonScale?: number
}

/** Per-frame drive from LightingRig. Colors are packed sRGB hex. */
export interface SkyDomeFrame {
  timeMinutes: number
  dayFactor: number
  topColor: number
  horizonColor: number
  sunColor: number
  weather: Weather
  intensity: number
  dt: number
  /** Orthographic half-width in world units (camera.right-left)/2/zoom. */
  halfWidth?: number
  /** Orthographic half-height in world units. */
  halfHeight?: number
}

// Frozen 2:1 dimetric camera basis — mirrors coords.ts CAMERA_* and the
// Engine3D offsetDir. Duplicated locally because the environment lane's
// runtime import allow-list does not include coords.ts.
const FOCUS_TO_CAMERA = new THREE.Vector3(Math.sqrt(3 / 8), 0.5, Math.sqrt(3 / 8))
const SCREEN_RIGHT = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2)
const SCREEN_UP = new THREE.Vector3(-1 / (2 * Math.SQRT2), Math.sqrt(3) / 2, -1 / (2 * Math.SQRT2))
const VIEW_DIR = FOCUS_TO_CAMERA.clone().negate()

const DEFAULT_RADIUS = 260
const STAR_DEPTH = 246
const SUN_DEPTH = 232
const MOON_DEPTH = 224
const AURORA_DEPTH = 208
const DEFAULT_HALF_HEIGHT = 18.5 / 2

interface AuroraCurtain {
  width: number
  height: number
  depth: number
  h: number
  v: number
  seed: number
  colorA: number
  colorB: number
  baseOpacity: number
}

const AURORA_CURTAINS: readonly AuroraCurtain[] = [
  { width: 34, height: 8.5, depth: 214, h: 0, v: 6.5, seed: 0.13, colorA: 0x54ffc9, colorB: 0x7d8cff, baseOpacity: 0.5 },
  { width: 26, height: 6.5, depth: 206, h: -8.5, v: 7.7, seed: 0.47, colorA: 0x6fd7ff, colorB: 0x9d8cff, baseOpacity: 0.42 },
  { width: 28, height: 7.0, depth: 200, h: 9.5, v: 7.1, seed: 0.81, colorA: 0x64ffc8, colorB: 0x6fd7ff, baseOpacity: 0.38 },
]

const DOME_VERTEX = /* glsl */ `
  varying float vNdcY;
  void main() {
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vNdcY = clip.y / clip.w;
    gl_Position = clip;
  }
`

const DOME_FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform float uTopAt;
  uniform float uHorizonAt;
  varying float vNdcY;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    // NDC-y gradient: with the downward ortho camera every view ray is
    // parallel, so a world-height gradient would be nearly flat; clip-space y
    // maps directly to screen vertical and always reads as a sky gradient.
    float t = smoothstep(uHorizonAt, uTopAt, vNdcY);
    vec3 col = mix(uHorizon, uTop, t);
    // Tiny static dither prevents banding on the large gradient.
    float d = hash21(gl_FragCoord.xy) - 0.5;
    col += d * (1.5 / 255.0);
    gl_FragColor = vec4(col, 1.0);
  }
`

const AURORA_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const AURORA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSeed;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    float x = vUv.x;
    float y = vUv.y;
    float wave1 = sin(x * 9.0 + uTime * 0.35 + uSeed * 6.2831);
    float wave2 = sin(x * 23.0 - uTime * 0.22 + y * 3.0 + uSeed * 12.0);
    float curtain = smoothstep(0.02, 0.30, y) * (1.0 - smoothstep(0.55, 1.0, y));
    float rays = 0.55 + 0.45 * sin(x * 46.0 + wave1 * 4.0 + uTime * 0.5);
    float folds = 0.75 + 0.25 * wave2;
    float edge = smoothstep(0.0, 0.12, x) * (1.0 - smoothstep(0.88, 1.0, x));
    float alpha = curtain * rays * folds * edge * uOpacity;
    vec3 col = mix(uColorA, uColorB, clamp(y * 0.9 + 0.15 * wave1, 0.0, 1.0));
    gl_FragColor = vec4(col * (0.85 + 0.4 * rays), alpha);
  }
`

/** Deterministic per-star hash (no Math.random in construction). */
function starHash(index: number, salt: number): number {
  let h = (index + 1) * 374761393 + salt * 668265263
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/** Soft radial glow as a DataTexture — no canvas/DOM dependency (node-safe). */
function createGlowTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4)
  const c = (size - 1) / 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - c) / c
      const dy = (y - c) / c
      const d = Math.sqrt(dx * dx + dy * dy)
      const core = Math.max(0, 1 - d * 2.6)
      const halo = Math.pow(Math.max(0, 1 - d), 2.4)
      const alpha = Math.min(1, core * 0.9 + halo * 0.55)
      const i = (y * size + x) * 4
      data[i] = 255
      data[i + 1] = 255
      data[i + 2] = 255
      data[i + 3] = Math.round(alpha * 255)
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function setHexUniform(material: THREE.ShaderMaterial, name: string, hex: number): void {
  const uniform = material.uniforms[name]
  if (uniform && uniform.value instanceof THREE.Vector3) {
    const [r, g, b] = hexToRgb01(hex)
    uniform.value.set(r, g, b)
  }
}

export class SkyDome {
  readonly group = new THREE.Group()
  readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  readonly stars: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>
  readonly sun: THREE.Sprite
  readonly moon: THREE.Sprite
  readonly auroraGroup = new THREE.Group()

  private readonly radius: number
  private readonly glowTexture: THREE.DataTexture
  private readonly sunMaterial: THREE.SpriteMaterial
  private readonly moonMaterial: THREE.SpriteMaterial
  private readonly starMaterial: THREE.PointsMaterial
  private readonly auroraMaterials: THREE.ShaderMaterial[] = []
  private elapsed = 0
  private disposed = false

  constructor(options: SkyDomeOptions = {}) {
    this.radius = options.radius ?? DEFAULT_RADIUS
    this.group.name = 'env-sky'

    // --- Gradient shell -----------------------------------------------------
    const domeGeometry = new THREE.SphereGeometry(this.radius, 48, 24)
    const [tr, tg, tb] = hexToRgb01(0x6fa3d6)
    const [hr, hg, hb] = hexToRgb01(0xf3cfa6)
    const domeMaterial = new THREE.ShaderMaterial({
      vertexShader: DOME_VERTEX,
      fragmentShader: DOME_FRAGMENT,
      uniforms: {
        uTop: { value: new THREE.Vector3(tr, tg, tb) },
        uHorizon: { value: new THREE.Vector3(hr, hg, hb) },
        // NDC thresholds: horizon color across the lower screen, top at top.
        uTopAt: { value: 0.85 },
        uHorizonAt: { value: -0.35 },
      },
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
    })
    this.dome = new THREE.Mesh(domeGeometry, domeMaterial)
    this.dome.name = 'env-sky-dome'
    this.dome.renderOrder = -100
    this.dome.frustumCulled = false
    this.group.add(this.dome)

    // --- Shared glow texture ------------------------------------------------
    this.glowTexture = createGlowTexture(128)

    // --- Sun disc (additive glow) ------------------------------------------
    this.sunMaterial = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xfff4e0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      fog: false,
    })
    this.sun = new THREE.Sprite(this.sunMaterial)
    this.sun.name = 'env-sun-disc'
    // Glow texture's bright core is ~0.39 of the quad; 4.2 -> ~9% screen height.
    this.sun.scale.setScalar(options.sunScale ?? 4.2)
    this.sun.renderOrder = 900
    this.sun.frustumCulled = false
    this.group.add(this.sun)

    // --- Moon disc (soft normal blend) -------------------------------------
    this.moonMaterial = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xdfe8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      fog: false,
    })
    this.moon = new THREE.Sprite(this.moonMaterial)
    this.moon.name = 'env-moon-disc'
    this.moon.scale.setScalar(options.moonScale ?? 2.2)
    this.moon.renderOrder = 899
    this.moon.frustumCulled = false
    this.group.add(this.moon)

    // --- Star field ---------------------------------------------------------
    const starCount = Math.max(0, Math.floor(options.starCount ?? 850))
    const starPositions = new Float32Array(starCount * 3)
    const starColors = new Float32Array(starCount * 3)
    const starTints = [new THREE.Color(0xffffff), new THREE.Color(0xcfe0ff), new THREE.Color(0xffe6c4)]
    const starPoint = new THREE.Vector3()
    for (let i = 0; i < starCount; i++) {
      const h = (starHash(i, 11) - 0.5) * 30
      // Upper sky strip only (camera half-height is 9.25): v in [5.0, 9.0].
      const v = 5.0 + starHash(i, 23) * 4.0
      const depth = STAR_DEPTH - 6 + starHash(i, 37) * 12
      starPoint
        .copy(VIEW_DIR)
        .multiplyScalar(depth)
        .addScaledVector(SCREEN_RIGHT, h)
        .addScaledVector(SCREEN_UP, v)
      starPositions[i * 3] = starPoint.x
      starPositions[i * 3 + 1] = starPoint.y
      starPositions[i * 3 + 2] = starPoint.z
      const tint = starTints[Math.floor(starHash(i, 51) * starTints.length) % starTints.length]
      starColors[i * 3] = tint.r
      starColors[i * 3 + 1] = tint.g
      starColors[i * 3 + 2] = tint.b
    }
    const starGeometry = new THREE.BufferGeometry()
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
    starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3))
    this.starMaterial = new THREE.PointsMaterial({
      size: 3,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      fog: false,
    })
    this.stars = new THREE.Points(starGeometry, this.starMaterial)
    this.stars.name = 'env-stars'
    this.stars.renderOrder = 890
    this.stars.frustumCulled = false
    this.group.add(this.stars)

    // --- Aurora curtains ----------------------------------------------------
    this.auroraGroup.name = 'env-aurora'
    const basis = new THREE.Matrix4().makeBasis(SCREEN_RIGHT, SCREEN_UP, FOCUS_TO_CAMERA)
    for (const curtain of AURORA_CURTAINS) {
      const [ar, ag, ab] = hexToRgb01(curtain.colorA)
      const [br, bg, bb] = hexToRgb01(curtain.colorB)
      const material = new THREE.ShaderMaterial({
        vertexShader: AURORA_VERTEX,
        fragmentShader: AURORA_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uSeed: { value: curtain.seed },
          uColorA: { value: new THREE.Vector3(ar, ag, ab) },
          uColorB: { value: new THREE.Vector3(br, bg, bb) },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        fog: false,
      })
      this.auroraMaterials.push(material)
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(curtain.width, curtain.height), material)
      plane.name = 'env-aurora-curtain'
      plane.quaternion.setFromRotationMatrix(basis)
      plane.position
        .copy(VIEW_DIR)
        .multiplyScalar(curtain.depth)
        .addScaledVector(SCREEN_RIGHT, curtain.h)
        .addScaledVector(SCREEN_UP, curtain.v)
      plane.renderOrder = 910
      plane.frustumCulled = false
      this.auroraGroup.add(plane)
    }
    this.auroraGroup.visible = false
    this.group.add(this.auroraGroup)
  }

  /**
   * Advance the sky. The rig positions `group` at the camera (or its frozen
   * focus-based approximation) BEFORE calling this; all actor positions are
   * camera-relative local offsets.
   */
  update(frame: SkyDomeFrame): void {
    if (this.disposed) return
    const dt = Number.isFinite(frame.dt) ? Math.min(Math.max(frame.dt, 0), 0.1) : 0
    this.elapsed += dt

    setHexUniform(this.dome.material, 'uTop', frame.topColor)
    setHexUniform(this.dome.material, 'uHorizon', frame.horizonColor)

    const path = celestialScreen(frame.timeMinutes)
    const halfHeight = frame.halfHeight ?? DEFAULT_HALF_HEIGHT
    const halfWidth = frame.halfWidth ?? halfHeight * 1.78

    this.sunMaterial.color.setHex(frame.sunColor)
    this.sunMaterial.opacity = path.sunOpacity
    const sunH = THREE.MathUtils.clamp(path.sunH * halfHeight, -(halfWidth - 2.5), halfWidth - 2.5)
    this.placeActor(this.sun, SUN_DEPTH, sunH, path.sunV * halfHeight)

    this.moonMaterial.opacity = path.moonOpacity
    const moonH = THREE.MathUtils.clamp(path.moonH * halfHeight, -(halfWidth - 2.5), halfWidth - 2.5)
    this.placeActor(this.moon, MOON_DEPTH, moonH, path.moonV * halfHeight)

    const night = 1 - frame.dayFactor
    this.starMaterial.opacity = night * 0.8 * (0.82 + 0.18 * Math.sin(this.elapsed * 1.6))

    const strength = auroraStrength(frame.weather, frame.intensity)
    this.auroraGroup.visible = strength > 0.01
    for (let i = 0; i < this.auroraMaterials.length; i++) {
      const material = this.auroraMaterials[i]
      const curtain = AURORA_CURTAINS[i]
      material.uniforms.uTime.value = this.elapsed
      material.uniforms.uOpacity.value = strength * curtain.baseOpacity
    }
  }

  /** Camera-relative placement: view depth + screen-right/up offsets. */
  private placeActor(actor: THREE.Object3D, depth: number, h: number, v: number): void {
    actor.position
      .copy(VIEW_DIR)
      .multiplyScalar(depth)
      .addScaledVector(SCREEN_RIGHT, h)
      .addScaledVector(SCREEN_UP, v)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.glowTexture.dispose()
    this.dome.geometry.dispose()
    this.dome.material.dispose()
    this.stars.geometry.dispose()
    this.starMaterial.dispose()
    this.sunMaterial.dispose()
    this.moonMaterial.dispose()
    this.auroraGroup.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        const material = object.material
        if (Array.isArray(material)) {
          for (const m of material) m.dispose()
        } else {
          material.dispose()
        }
      }
    })
    this.auroraMaterials.length = 0
  }
}
