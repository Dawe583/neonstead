/**
 * One pooled THREE.Points cloud with per-point color, size and alpha.
 *
 * A single fixed BufferGeometry and ShaderMaterial are allocated at
 * construction; frames only rewrite the typed arrays. No geometry/material is
 * ever created per frame. Used by sparks, landing dust, embers, motes and
 * campfire embers. Rain uses LineSegments instead (see RainSystem).
 */
import * as THREE from 'three'

export interface PointCloudOptions {
  map: THREE.Texture
  /** Additive for glow particles; false for normal-blended dust. */
  additive?: boolean
  opacity?: number
  name?: string
}

const VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    // aSize is in world/tile units; uScale is device pixels per world unit
    // (resolved from the active ortho camera in onBeforeRender).
    gl_PointSize = max(1.0, aSize * uScale);
  }
`

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float alpha = tex.a * vAlpha * uOpacity;
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(vColor * tex.rgb, alpha);
  }
`

function defaultScale(): number {
  // Fallback before the first render callback; the real value is resolved
  // from the active camera on every render.
  return 48
}

export class PointCloud {
  readonly points: THREE.Points
  readonly cap: number

  private readonly geometry: THREE.BufferGeometry
  private readonly material: THREE.ShaderMaterial
  private readonly positions: Float32Array
  private readonly colors: Float32Array
  private readonly sizes: Float32Array
  private readonly alphas: Float32Array
  private readonly bufferSize = new THREE.Vector2()
  private cursor = 0

  constructor(cap: number, opts: PointCloudOptions) {
    this.cap = Math.max(1, Math.floor(cap))
    this.positions = new Float32Array(this.cap * 3)
    this.colors = new Float32Array(this.cap * 3)
    this.sizes = new Float32Array(this.cap)
    this.alphas = new Float32Array(this.cap)

    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage),
    )
    this.geometry.setAttribute(
      'aColor',
      new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage),
    )
    this.geometry.setAttribute(
      'aSize',
      new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage),
    )
    this.geometry.setAttribute(
      'aAlpha',
      new THREE.BufferAttribute(this.alphas, 1).setUsage(THREE.DynamicDrawUsage),
    )

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: opts.map },
        uScale: { value: defaultScale() },
        uOpacity: { value: opts.opacity ?? 1 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: opts.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
    })

    this.points = new THREE.Points(this.geometry, this.material)
    this.points.name = opts.name ?? 'effect-points'
    // Clouds are repositioned every frame; the static bounding sphere would
    // be wrong and cause frustum culling pop, so cull the whole cloud.
    this.points.frustumCulled = false
    this.points.onBeforeRender = (renderer, _scene, camera) => {
      // Exact world-unit -> device-pixel scale for the orthographic camera.
      renderer.getDrawingBufferSize(this.bufferSize)
      const ortho = camera as THREE.OrthographicCamera
      const worldHeight = ortho.isOrthographicCamera
        ? ortho.top - ortho.bottom
        : 18.5
      if (worldHeight > 0) {
        this.material.uniforms.uScale.value = this.bufferSize.y / worldHeight
      }
    }
  }

  /** Begin a frame's particle writes. */
  begin(): void {
    this.cursor = 0
  }

  /** Append one particle. Silently drops writes beyond capacity. */
  write(x: number, y: number, z: number, hex: number, size: number, alpha: number): void {
    const i = this.cursor
    if (i >= this.cap) return
    const p3 = i * 3
    this.positions[p3] = x
    this.positions[p3 + 1] = y
    this.positions[p3 + 2] = z
    this.colors[p3] = ((hex >> 16) & 255) / 255
    this.colors[p3 + 1] = ((hex >> 8) & 255) / 255
    this.colors[p3 + 2] = (hex & 255) / 255
    this.sizes[i] = size
    this.alphas[i] = alpha
    this.cursor++
  }

  /** Upload the written prefix and set the draw range. */
  commit(count: number = this.cursor): void {
    const n = Math.max(0, Math.min(count, this.cap))
    this.geometry.setDrawRange(0, n)
    const posAttr = this.geometry.getAttribute('position') as THREE.BufferAttribute
    const colAttr = this.geometry.getAttribute('aColor') as THREE.BufferAttribute
    const sizeAttr = this.geometry.getAttribute('aSize') as THREE.BufferAttribute
    const alphaAttr = this.geometry.getAttribute('aAlpha') as THREE.BufferAttribute
    posAttr.needsUpdate = true
    colAttr.needsUpdate = true
    sizeAttr.needsUpdate = true
    alphaAttr.needsUpdate = true
  }

  setOpacity(opacity: number): void {
    this.material.uniforms.uOpacity.value = opacity
  }

  dispose(): void {
    this.geometry.dispose()
    this.material.dispose()
  }
}
