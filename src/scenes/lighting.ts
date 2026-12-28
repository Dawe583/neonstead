import Phaser from 'phaser'
import type { Light } from './art'
import { sunRimDirection, sunShadowOffset } from './depth'
import { sunState } from './d275/sun'
import { bayer, clampAlpha, mix } from './pixels'
import { LIGHTING_TICK, bloomAlpha, bloomFrameSize, bloomVisible, lightingActive } from './lightingMath'

// Light gradients are soft, so stamping at quarter resolution and upscaling
// preserves the look while avoiding most of the render-target fill cost.
const LIGHT_UPSCALE = 4
export const LIGHTING_MARGIN = 16
export const LIGHT_TEXTURE_SIZE = 96
/** Canonical bake-time sun, matching expeditionArt and d275 effect primitives. */
export const LIGHT_SUN_MINUTES = 900
/** Upper bound on the directional rim boost inside the baked light gradient. */
export const MAX_LIGHT_RIM_ALPHA = .14
export const MAX_LIGHTING_ALPHA = 1

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function ambient(hours: number) {
  const h = ((hours % 24) + 24) % 24
  const darkness = h < 12 ? 1 - smooth(4.6, 7.6, h) : smooth(16.8, 20.6, h)
  const warmth = Math.max(Math.exp(-(((h - 18.4) / 1.1) ** 2)), .8 * Math.exp(-(((h - 6.3) / .9) ** 2)))
  return { darkness, warmth }
}

/** Sun vector shared with depth.ts and d275/sun.ts, for baked light depth cues. */
export function sunLightVector(minutes = LIGHT_SUN_MINUTES) {
  const m = Number.isFinite(minutes) ? ((minutes % 1440) + 1440) % 1440 : LIGHT_SUN_MINUTES
  const sun = sunShadowOffset(m)
  const rim = sunRimDirection(m)
  const state = sunState(m)
  return {
    dx: sun.dx, dy: sun.dy, alpha: sun.alpha, scaleX: sun.scaleX,
    edge: rim.edge, strength: rim.strength, ambientTint: state.ambientTint,
  }
}

/**
 * Deterministic baked light gradient with a bounded sun-facing rim bias.
 * The rim term is multiplied by the radial falloff, so no glow leaks past
 * the light radius and every alpha stays in [0, 1].
 */
export function lightFalloff(x: number, y: number, size = LIGHT_TEXTURE_SIZE, minutes = LIGHT_SUN_MINUTES) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || size <= 0) return 0
  const cx = size / 2 - .5
  const cy = size / 2 - .5
  const dist = Math.hypot(x - cx, y - cy)
  const falloff = Math.max(0, 1 - dist / (size / 2)) ** 1.35
  const sun = sunLightVector(minutes)
  const len = Math.hypot(sun.dx, sun.dy) || 1
  // Light arrives from the opposite direction of the cast shadow.
  const towardSun = dist > 0 ? (-(x - cx) * sun.dx - (y - cy) * sun.dy) / (dist * len) : 0
  const rim = Math.max(0, towardSun) * MAX_LIGHT_RIM_ALPHA * sun.strength * falloff
  const level = Math.floor((falloff + rim) * 6 + bayer(Math.floor(x), Math.floor(y)) * .9) / 6
  return clampAlpha(Math.min(1, level))
}

/** Bounded night/warmth shade fills tinted by the shared 2.75D sun palette. */
export function lightingFill(minutes: number, darkness: number, warmth: number) {
  const sun = sunLightVector(minutes)
  return {
    warmColor: mix(0xff7a4e, sun.ambientTint, .22),
    warmAlpha: clampAlpha(Math.min(.2, .2 * (Number.isFinite(warmth) ? warmth : 0))),
    darkColor: 0x0b0a34,
    darkAlpha: clampAlpha(Math.min(.72, .72 * (Number.isFinite(darkness) ? darkness : 0))),
  }
}

/** Bounded additive bloom alpha; prevents unbounded glow for hot lights. */
export function lightingBloomAlpha(strength: number, darkness: number, daytime = false) {
  return clampAlpha(bloomAlpha(Number.isFinite(strength) ? strength : 0, darkness, daytime))
}

function lightTexture(scene: Phaser.Scene) {
  if (scene.textures.exists('light')) return
  const size = LIGHT_TEXTURE_SIZE
  const texture = scene.textures.createCanvas('light', size, size)!
  const ctx = texture.getContext()
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4
    image.data[i] = image.data[i + 1] = image.data[i + 2] = 255
    image.data[i + 3] = Math.round(lightFalloff(x, y, size, LIGHT_SUN_MINUTES) * 255)
  }
  ctx.putImageData(image, 0, 0)
  texture.refresh()
}

function bloomAtlasTexture(scene: Phaser.Scene) {
  if (scene.textures.exists('light-bloom-atlas')) return
  const source = scene.textures.get('light').getSourceImage() as HTMLCanvasElement
  const sizes: number[] = []
  for (let size = 24; size <= 112; size += 4) sizes.push(size)
  const width = sizes.reduce((total, size) => total + size, 0)
  const texture = scene.textures.createCanvas('light-bloom-atlas', width, 112)!
  const ctx = texture.getContext()
  ctx.imageSmoothingEnabled = true
  let x = 0
  for (const size of sizes) {
    ctx.drawImage(source, 0, 0, source.width, source.height, x, 0, size, size)
    texture.add(String(size), 0, x, 0, size, size)
    x += size
  }
  texture.refresh()
}

export class Lighting {
  private shade!: Phaser.GameObjects.RenderTexture
  private bloomFx!: Phaser.GameObjects.Blitter
  private bloomBobs: Phaser.GameObjects.Bob[] = []
  private visibleLightBuffer: Light[] = []
  private daylightLightBuffer: Light[] = []
  private bloomLightBuffer: Light[] = []
  private shadeKey = ''
  private bloomKey = ''
  private shadeDrawLeft = 0
  private shadeDrawTop = 0
  private lightIds = new WeakMap<Light, number>()
  private nextLightId = 1
  private size = ''
  darkness = 0

  constructor(private scene: Phaser.Scene, private layer: Phaser.GameObjects.Layer) {
    lightTexture(scene)
    bloomAtlasTexture(scene)
    this.bloomFx = scene.add.blitter(0, 0, 'light-bloom-atlas')
      .setDepth(9100)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false)
    layer.add(this.bloomFx)
  }

  resize(camera: Phaser.Cameras.Scene2D.Camera) {
    const w = Math.ceil((camera.displayWidth + LIGHTING_MARGIN * 2) / LIGHT_UPSCALE)
    const h = Math.ceil((camera.displayHeight + LIGHTING_MARGIN * 2) / LIGHT_UPSCALE)
    if (this.size === `${w}x${h}`) return
    this.size = `${w}x${h}`
    this.shade?.destroy()
    // Fresh textures: resizing a RenderTexture leaves a stale WebGL viewport on some drivers (ANGLE), dropping every stamp.
    this.shade = this.scene.add.renderTexture(camera.width / 2, camera.height / 2, w, h)
      .setScrollFactor(0).setDepth(9000).setScale(LIGHT_UPSCALE)
    this.layer.add(this.shade)
    this.shadeKey = ''
  }

  render(camera: Phaser.Cameras.Scene2D.Camera, hours: number, lights: Light[], time: number, reducedMotion = false) {
    const { darkness, warmth } = ambient(hours)
    this.darkness = darkness
    if (!this.shade) return
    const view = camera.worldView
    const ox = Math.round(view.left) - LIGHTING_MARGIN
    const oy = Math.round(view.top) - LIGHTING_MARGIN
    const visibleLights = this.visibleLightBuffer
    visibleLights.length = 0
    for (const light of lights) {
      if (light.x + light.radius >= view.left - LIGHTING_MARGIN && light.x - light.radius <= view.right + LIGHTING_MARGIN
        && light.y + light.radius >= view.top - LIGHTING_MARGIN && light.y - light.radius <= view.bottom + LIGHTING_MARGIN) visibleLights.push(light)
    }
    const active = lightingActive(darkness, warmth)
    this.shade.setVisible(active)
    const bloomLights = this.bloomLightBuffer
    bloomLights.length = 0
    for (const light of visibleLights) {
      if (light.x + light.radius >= view.left && light.x - light.radius <= view.right
        && light.y + light.radius >= view.top && light.y - light.radius <= view.bottom) bloomLights.push(light)
    }
    const daylightLights = this.daylightLightBuffer
    daylightLights.length = 0
    for (const light of bloomLights) if (light.daytime) daylightLights.push(light)
    const blooming = bloomVisible(darkness, warmth, daylightLights)
    const lightingTime = reducedMotion ? 0 : Math.floor(time / LIGHTING_TICK) * LIGHTING_TICK
    const fill = lightingFill(hours * 60, darkness, warmth)
    if (active) {
      // Light flicker is intentionally low-frequency pixel ambience. Quantize it
      // and reuse the render target whenever the cached mask can be redrawn or
      // counter-translated without changing the visible lighting state.
      let lightHash = 0
      for (const light of visibleLights) {
        let id = this.lightIds.get(light)
        if (!id) {
          id = this.nextLightId++
          this.lightIds.set(light, id)
        }
        lightHash = (lightHash * 31 + id) >>> 0
        // The quantized lighting clock refreshes moving lights. Position is
        // intentionally omitted here so slow player movement does not force
        // extra redraws between ticks; the next tick remains the worst lag.
        lightHash = (lightHash * 31 + Math.round(light.intensity * 10)) >>> 0
        lightHash = (lightHash * 31 + Math.round(light.radius * 4)) >>> 0
      }
      const key = [view.width, view.height, darkness.toFixed(2), warmth.toFixed(2), lightingTime, visibleLights.length, lightHash].join('|')
      const recenter = Math.abs(view.left - this.shadeDrawLeft) >= LIGHTING_MARGIN - 1 || Math.abs(view.top - this.shadeDrawTop) >= LIGHTING_MARGIN - 1
      if (key !== this.shadeKey || recenter) {
        this.shadeKey = key
        this.shadeDrawLeft = view.left
        this.shadeDrawTop = view.top
        this.shade.setPosition(camera.width / 2, camera.height / 2)
        this.shade.clear()
        if (warmth > .02) this.shade.fill(fill.warmColor, fill.warmAlpha)
        if (darkness > .01) this.shade.fill(fill.darkColor, fill.darkAlpha)
        // Keep all light cutouts in one render-target batch. Individual stamp() calls
        // flush the WebGL pipeline and rebind the framebuffer once per light.
        this.shade.beginDraw()
        for (const light of visibleLights) {
          let strength = light.intensity
          if (!reducedMotion) {
            if (light.flicker) strength *= 1 - light.flicker * (.12 + .12 * Math.sin(lightingTime / 47 + light.x) * Math.sin(lightingTime / 113 + light.y))
            if (light.pulse !== undefined) strength *= .85 + .15 * Math.sin(lightingTime / 700 + light.pulse)
          }
          const x = Math.round((light.x - ox) / LIGHT_UPSCALE)
          const y = Math.round((light.y - oy) / LIGHT_UPSCALE)
          const scale = light.radius * 2 / LIGHT_TEXTURE_SIZE / LIGHT_UPSCALE
          this.shade.stamp('light', undefined, x, y, {
            scale, alpha: clampAlpha(Math.min(MAX_LIGHTING_ALPHA, strength)), erase: true, skipBatch: true,
          })
        }
        this.shade.endDraw(true)
      } else {
        // Reuse the previous mask while camera movement stays inside its margin.
        // Counter-translating the screen-space texture keeps the soft light holes
        // exactly world-aligned without redrawing and flushing the target per frame.
        this.shade.setPosition(
          camera.width / 2 - (view.left - this.shadeDrawLeft),
          camera.height / 2 - (view.top - this.shadeDrawTop),
        )
      }
    } else this.shadeKey = ''

    // Bloom lights are sparse batched quads instead of a full-screen additive
    // render texture. The additive texture used to shade every screen pixel even
    // where no light existed; direct quads only fill their actual glow areas.
    if (!blooming) {
      this.bloomKey = ''
      if (this.bloomFx.visible) {
        for (const bob of this.bloomBobs) bob.setVisible(false)
        this.bloomFx.setVisible(false)
      }
    } else {
      // Bloom quads are world-space objects. Their positions and visibility do
      // not need per-frame rewriting while the same quantized light set is on
      // screen; only 20 Hz intensity/flicker changes or actual visible-set
      // movement invalidates this cache.
      let bloomHash = 0
      for (const light of bloomLights) {
        bloomHash = (bloomHash * 31 + Math.round(light.x)) >>> 0
        bloomHash = (bloomHash * 31 + Math.round(light.y)) >>> 0
        bloomHash = (bloomHash * 31 + Math.round(light.intensity * 100)) >>> 0
        bloomHash = (bloomHash * 31 + Math.round(light.radius * 4)) >>> 0
        bloomHash = (bloomHash * 31 + light.color) >>> 0
        bloomHash = (bloomHash * 31 + Number(light.daytime ?? false)) >>> 0
      }
      const key = [lightingTime, darkness.toFixed(2), bloomLights.length, bloomHash].join('|')
      if (key !== this.bloomKey) {
        this.bloomKey = key
        let bloomIndex = 0
        for (const light of bloomLights) {
          let strength = light.intensity
          if (!reducedMotion) {
            if (light.flicker) strength *= 1 - light.flicker * (.12 + .12 * Math.sin(lightingTime / 47 + light.x) * Math.sin(lightingTime / 113 + light.y))
            if (light.pulse !== undefined) strength *= .85 + .15 * Math.sin(lightingTime / 700 + light.pulse)
          }
          const alpha = lightingBloomAlpha(strength, darkness, light.daytime)
          if (alpha <= 0) continue
          const size = bloomFrameSize(light.radius)
          let bob = this.bloomBobs[bloomIndex]
          if (!bob) {
            bob = this.bloomFx.create(0, 0, String(size), false)
            this.bloomBobs.push(bob)
          }
          bob.setFrame(String(size))
          bob.setPosition(Math.round(light.x - size / 2), Math.round(light.y - size / 2))
          bob.alpha = alpha
          bob.tint = light.color
          bob.setVisible(true)
          bloomIndex++
        }
        for (let i = bloomIndex; i < this.bloomBobs.length; i++) this.bloomBobs[i].setVisible(false)
        this.bloomFx.setVisible(bloomIndex > 0)
      }
    }
  }

}
