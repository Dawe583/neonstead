import * as THREE from 'three'
import { CAMERA_ELEVATION_RAD } from './coords'

export interface EngineOptions {
  /** Orthographic frustum height in world units. */
  frustumHeight?: number
  maxPixelRatio?: number
  background?: number
}

/**
 * Owns the WebGL renderer, scene and the exact 2:1 dimetric orthographic
 * camera. Framework-agnostic: React only mounts `domElement` and reads
 * `engine` via a ref. The frame callback is where World3D + controller update.
 */
export class Engine3D {
  readonly renderer: THREE.WebGLRenderer
  readonly scene: THREE.Scene
  readonly camera: THREE.OrthographicCamera
  readonly container: HTMLElement

  private readonly frustumHeight: number
  private readonly maxPixelRatio: number
  private readonly resizeObserver: ResizeObserver
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointerNdc = new THREE.Vector2()
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private readonly pan = new THREE.Vector3()
  private readonly focus = new THREE.Vector3()
  private readonly focusTarget = new THREE.Vector3()
  private readonly offsetDir = new THREE.Vector3()
  private raf = 0
  private lastTime = 0
  private elapsed = 0
  private disposed = false
  private frameHandler: ((dt: number, elapsed: number) => void) | null = null

  constructor(container: HTMLElement, opts: EngineOptions = {}) {
    this.container = container
    this.frustumHeight = opts.frustumHeight ?? 21.5
    this.maxPixelRatio = opts.maxPixelRatio ?? 2

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    const gl = this.renderer.getContext()
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const software = debug && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
    this.renderer.setPixelRatio(software ? .8 : Math.min(window.devicePixelRatio || 1, this.maxPixelRatio))
    this.renderer.shadowMap.enabled = !software
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.14
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.domElement.setAttribute('aria-label', 'Neonstead 2.5D world')
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(opts.background ?? 0x1a1530)
    this.scene.fog = new THREE.Fog(0x241d3d, 70, 190)

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight)
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumHeight * aspect) / 2,
      (this.frustumHeight * aspect) / 2,
      this.frustumHeight / 2,
      -this.frustumHeight / 2,
      0.1,
      400,
    )
    // 30° elevation, 45° azimuth -> exact 2:1 dimetric (see coords.ts).
    const horiz = Math.cos(CAMERA_ELEVATION_RAD)
    this.offsetDir.set(horiz * Math.SQRT1_2, Math.sin(CAMERA_ELEVATION_RAD), horiz * Math.SQRT1_2)
    this.camera.position.copy(this.offsetDir).multiplyScalar(90)
    this.camera.lookAt(0, 0, 0)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
  }

  /** Register the per-frame update (simulation sync + animation). */
  onFrame(handler: (dt: number, elapsed: number) => void): void {
    this.frameHandler = handler
  }

  /** Smoothly move the camera focus to a ground point (tile units). */
  setFocus(x: number, z: number, immediate = false): void {
    this.focusTarget.set(x, 0, z)
    if (immediate) this.focus.copy(this.focusTarget)
  }

  setPan(x: number, y: number) {
    this.pan.set((x + 2*y) / Math.SQRT2, 0, (2*y - x) / Math.SQRT2)
  }

  /** Current focus in tile units. */
  getFocus(): { x: number; z: number } {
    return { x: this.focus.x, z: this.focus.z }
  }

  /** Convert a pointer event to a ground-plane point in tile units. */
  pickGround(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
    const hit = new THREE.Vector3()
    const ok = this.raycaster.ray.intersectPlane(this.groundPlane, hit)
    return ok ? { x: hit.x, z: hit.z } : null
  }

  /** Raycast against explicit objects; returns first hit or null. */
  pickObjects(clientX: number, clientY: number, objects: THREE.Object3D[]): THREE.Intersection | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
    const hits = this.raycaster.intersectObjects(objects, true)
    return hits[0] ?? null
  }

  resize(): void {
    const w = Math.max(1, this.container.clientWidth)
    const h = Math.max(1, this.container.clientHeight)
    const aspect = w / h
    this.camera.left = (-this.frustumHeight * aspect) / 2
    this.camera.right = (this.frustumHeight * aspect) / 2
    this.camera.top = this.frustumHeight / 2
    this.camera.bottom = -this.frustumHeight / 2
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
  }

  start(): void {
    if (this.raf) return
    this.lastTime = performance.now()
    const loop = (now: number) => {
      if (this.disposed) return
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - this.lastTime) / 1000)
      this.lastTime = now
      this.elapsed += dt
      this.frameHandler?.(dt, this.elapsed)
      // Exponential smoothing for the camera focus.
      this.focus.lerp(this.focusTarget, Math.min(1, dt * 9))
      const dist = 90
      this.camera.position.set(
        this.focus.x + this.offsetDir.x * dist,
        this.offsetDir.y * dist,
        this.focus.z + this.offsetDir.z * dist,
      )
      this.camera.position.add(this.pan)
      this.camera.lookAt(this.focus.x + this.pan.x, 0, this.focus.z + this.pan.z)
      this.renderer.render(this.scene, this.camera)
    }
    this.raf = requestAnimationFrame(loop)
  }

  /** Force a single render (used by tests/tooling). */
  renderOnce(): void {
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.resizeObserver.disconnect()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
