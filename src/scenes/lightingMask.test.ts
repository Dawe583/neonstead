import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import type Phaser from 'phaser'
import type { Light } from './art'
import { Lighting } from './lighting'
import { LIGHTING_TICK } from './lightingMath'

vi.mock('phaser', () => ({ default: {
  BlendModes: { ADD: 1 },
  Renderer: { Events: { RESTORE_WEBGL: 'restorewebgl' } },
  Scenes: { Events: { SHUTDOWN: 'shutdown' } },
} }))

function setup() {
  const target = {
    visible: false,
    setDepth() { return this }, setBlendMode() { return this }, setScrollFactor() { return this },
    setVisible(value: boolean) { this.visible = value; return this },
    setScale() { return this }, setFrame() {}, setPosition() {}, destroy() {},
  }
  const shade = { ...target, setPosition: vi.fn(), clear: vi.fn(), fill: vi.fn(), beginDraw: vi.fn(), stamp: vi.fn(), endDraw: vi.fn() }
  const scene = {
    game: { renderer: new EventEmitter() }, events: new EventEmitter(),
    textures: { exists: () => true },
    add: { renderTexture: () => shade, blitter: () => ({ ...target, create: () => ({ ...target }) }) },
  }
  const view = { left: 0, right: 480, top: 0, bottom: 270, width: 480, height: 270 }
  const camera = { width: 960, height: 540, displayWidth: 480, displayHeight: 270, worldView: view }
  const renderer = new Lighting(scene as unknown as Phaser.Scene, { add() {} } as unknown as Phaser.GameObjects.Layer)
  const resize = () => renderer.resize(camera as Phaser.Cameras.Scene2D.Camera)
  resize()
  const light: Light = { x: 50, y: 80, intensity: .8, radius: 32, color: 0xffc28c }
  const render = (tick: number, hours = 1, lights = [light]) =>
    renderer.render(camera as Phaser.Cameras.Scene2D.Camera, hours, lights, tick * LIGHTING_TICK)
  return { shade, light, view, camera, render, resize, scene }
}

describe('lighting mask redraws', () => {
  it('keeps steady holes across ticks but redraws moved lights on the original schedule', () => {
    const { shade, light, render } = setup()
    render(0)
    render(1)
    light.x += 8
    render(1.5)
    expect(shade.stamp).toHaveBeenCalledTimes(1)
    render(2)
    expect(shade.stamp).toHaveBeenCalledTimes(2)
    expect(shade.stamp.mock.calls[1][2]).toBe(shade.stamp.mock.calls[0][2] + 2)
  })

  it('updates fill, membership, intensity and radius and never reuses a replaced target', () => {
    const { shade, light, camera, render, resize } = setup()
    render(0)
    light.intensity += .001
    render(1)
    light.radius += .01
    render(2)
    render(3, 1, [])
    render(4, 1, [])
    expect(shade.clear).toHaveBeenCalledTimes(4)
    render(5, 18)
    render(6, 18.001)
    expect(shade.clear).toHaveBeenCalledTimes(6)
    camera.displayWidth += 16
    resize()
    render(7, 18.001)
    expect(shade.clear).toHaveBeenCalledTimes(7)
    render(8, 12)
    expect(shade.visible).toBe(false)
    render(9, 18.001)
    expect(shade.visible).toBe(true)
    expect(shade.clear).toHaveBeenCalledTimes(8)
  })

  it.each([{ pulse: 0 }, { flicker: .5 }])('preserves animated light ticks and the transition back to steady light: %o', effect => {
    const { shade, light, render } = setup()
    render(0)
    Object.assign(light, effect)
    render(1)
    render(2)
    delete light.flicker
    delete light.pulse
    render(3)
    render(4)
    expect(shade.stamp).toHaveBeenCalledTimes(4)
  })

  it('repaints a lost render target at the same tick and releases the renderer listener on shutdown', () => {
    const { shade, render, scene } = setup()
    render(0)
    scene.game.renderer.emit('restorewebgl')
    render(0)
    expect(shade.clear).toHaveBeenCalledTimes(2)
    scene.events.emit('shutdown')
    expect(scene.game.renderer.listenerCount('restorewebgl')).toBe(0)
  })

  it('repositions a reused mask and repaints on a pan beyond its margin', () => {
    const { shade, view, render } = setup()
    render(0)
    view.left += 4
    render(.4)
    expect(shade.setPosition).toHaveBeenLastCalledWith(476, 270)
    view.left -= 4
    render(1)
    expect(shade.setPosition).toHaveBeenLastCalledWith(480, 270)
    expect(shade.clear).toHaveBeenCalledTimes(1)
    view.left += 18
    render(1.5)
    expect(shade.clear).toHaveBeenCalledTimes(2)
  })
})
