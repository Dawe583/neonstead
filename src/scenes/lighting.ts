import Phaser from 'phaser'
import { bayer } from './pixels'
import type { Light } from './art'
import { bloomAlpha, bloomVisible, lightingActive } from './lightingMath'

// Light gradients are soft, so stamping at half resolution and upscaling
// preserves the look while avoiding most of the render-target fill cost.
const LIGHT_UPSCALE = 2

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

function lightTexture(scene: Phaser.Scene) {
  const size = 96
  const texture = scene.textures.createCanvas('light', size, size)!
  const ctx = texture.getContext()
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - size / 2 + .5, y - size / 2 + .5) / (size / 2)
    const falloff = Math.max(0, 1 - d) ** 1.35
    const level = Math.floor(falloff * 6 + bayer(x, y) * .9) / 6
    const i = (y * size + x) * 4
    image.data[i] = image.data[i + 1] = image.data[i + 2] = 255
    image.data[i + 3] = Math.round(Math.min(1, level) * 255)
  }
  ctx.putImageData(image, 0, 0)
  texture.refresh()
}

export class Lighting {
  private shade!: Phaser.GameObjects.RenderTexture
  private bloom!: Phaser.GameObjects.RenderTexture
  private size = ''
  darkness = 0

  constructor(private scene: Phaser.Scene, private layer: Phaser.GameObjects.Layer) {
    lightTexture(scene)
  }

  resize(camera: Phaser.Cameras.Scene2D.Camera) {
    const w = Math.ceil(camera.displayWidth / LIGHT_UPSCALE) + 2
    const h = Math.ceil(camera.displayHeight / LIGHT_UPSCALE) + 2
    if (this.size === `${w}x${h}`) return
    this.size = `${w}x${h}`
    this.shade?.destroy()
    this.bloom?.destroy()
    // Fresh textures: resizing a RenderTexture leaves a stale WebGL viewport on some drivers (ANGLE), dropping every stamp.
    this.shade = this.scene.add.renderTexture(camera.width / 2, camera.height / 2, w, h)
      .setScrollFactor(0).setDepth(9000).setScale(LIGHT_UPSCALE)
    this.bloom = this.scene.add.renderTexture(camera.width / 2, camera.height / 2, w, h)
      .setScrollFactor(0).setDepth(9100).setScale(LIGHT_UPSCALE).setBlendMode(Phaser.BlendModes.ADD)
    this.layer.add(this.shade)
    this.layer.add(this.bloom)
  }

  render(camera: Phaser.Cameras.Scene2D.Camera, hours: number, lights: Light[], time: number) {
    const { darkness, warmth } = ambient(hours)
    this.darkness = darkness
    if (!this.shade) return
    const view = camera.worldView
    const ox = Math.round(view.left) - 1
    const oy = Math.round(view.top) - 1
    const active = lightingActive(darkness, warmth)
    this.shade.setVisible(active)
    const daylightLights = lights.filter(light => light.daytime
      && light.x + light.radius >= view.left && light.x - light.radius <= view.right
      && light.y + light.radius >= view.top && light.y - light.radius <= view.bottom)
    this.bloom.setVisible(bloomVisible(darkness, warmth, daylightLights))
    const daylightBloom = daylightLights.length > 0
    if (!active && !daylightBloom) return
    if (active) {
      this.shade.clear()
      if (warmth > .02) this.shade.fill(0xff7a4e, .2 * warmth)
      if (darkness > .01) this.shade.fill(0x0b0a34, .72 * darkness)
      // Keep all light cutouts in one render-target batch. Individual stamp() calls
      // flush the WebGL pipeline and rebind the framebuffer once per light.
      this.shade.beginDraw()
      for (const light of lights) {
        if (light.x + light.radius < view.left || light.x - light.radius > view.right
          || light.y + light.radius < view.top || light.y - light.radius > view.bottom) continue
        let strength = light.intensity
        if (light.flicker) strength *= 1 - light.flicker * (.12 + .12 * Math.sin(time / 47 + light.x) * Math.sin(time / 113 + light.y))
        if (light.pulse !== undefined) strength *= .85 + .15 * Math.sin(time / 700 + light.pulse)
        const x = Math.round((light.x - ox) / LIGHT_UPSCALE)
        const y = Math.round((light.y - oy) / LIGHT_UPSCALE)
        const scale = light.radius * 2 / 96 / LIGHT_UPSCALE
        this.shade.stamp('light', undefined, x, y, { scale, alpha: Math.min(1, strength), erase: true, skipBatch: true })
      }
      this.shade.endDraw(true)
    }
    if (!bloomVisible(darkness, warmth, daylightLights)) return
    this.bloom.clear()
    this.bloom.beginDraw()
    for (const light of lights) {
      if (light.x + light.radius < view.left || light.x - light.radius > view.right
        || light.y + light.radius < view.top || light.y - light.radius > view.bottom) continue
      let strength = light.intensity
      if (light.flicker) strength *= 1 - light.flicker * (.12 + .12 * Math.sin(time / 47 + light.x) * Math.sin(time / 113 + light.y))
      if (light.pulse !== undefined) strength *= .85 + .15 * Math.sin(time / 700 + light.pulse)
      const x = Math.round((light.x - ox) / LIGHT_UPSCALE)
      const y = Math.round((light.y - oy) / LIGHT_UPSCALE)
      const scale = light.radius * 2 / 96 / LIGHT_UPSCALE
      this.bloom.stamp('light', undefined, x, y, {
        scale: scale * .7,
        alpha: bloomAlpha(strength, darkness, light.daytime),
        tint: light.color,
        skipBatch: true,
      })
    }
    this.bloom.endDraw()
  }
}
