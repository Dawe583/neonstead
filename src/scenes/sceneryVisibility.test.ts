import { describe, expect, it } from 'vitest'
import { createSceneryCuller } from './sceneryVisibility'

function sprite(x: number, y: number, displayWidth = 8, displayHeight = 8, originX = .5, originY = .5) {
  return {
    x, y, displayWidth, displayHeight, originX, originY, visible: true, writes: 0,
    setVisible(value: boolean) { this.visible = value; this.writes++ },
  }
}

function frame(left: number, top: number, width = 100, height = 70) {
  return { left, top, right: left + width, bottom: top + height }
}

describe('scenery camera visibility', () => {
  it('reveals entering props and retires exiting props after a single photo pan inside the same cells', () => {
    const props = [sprite(12, 72), sprite(116, 72), sprite(72, 48), sprite(72, 124)]
    const cull = createSceneryCuller(props)
    const view = frame(0, 40)
    cull(view)
    expect(props.map(p => p.visible)).toEqual([true, false, true, false])
    // Phaser mutates the same Rectangle for every frame.
    Object.assign(view, frame(24, 64))
    cull(view)
    expect(props.map(p => p.visible)).toEqual([false, true, false, true])
  })

  it('handles zoom without changing the center or crossing a grid boundary', () => {
    const props = [sprite(10, 72), sprite(60, 72), sprite(110, 72)]
    const cull = createSceneryCuller(props)
    cull(frame(20, 40, 80))
    expect(props.map(p => p.visible)).toEqual([false, true, false])
    cull(frame(0, 40, 120))
    expect(props.every(p => p.visible)).toBe(true)
    cull(frame(20, 40, 80))
    expect(props.map(p => p.visible)).toEqual([false, true, false])
  })

  it('finds an overhanging roof even when its anchor is several cells away', () => {
    const roof = sprite(240, 300, 310, 390, .5, 1)
    const cull = createSceneryCuller([roof])
    cull(frame(10, 10))
    expect(roof.visible).toBe(true)
    cull(frame(1024, 1024))
    expect(roof.visible).toBe(false)
  })

  it('does not re-toggle objects that stay visible, even across a four-way cell seam', () => {
    const tree = sprite(128, 128, 40, 52, .5, 48 / 52)
    const cull = createSceneryCuller([tree])
    cull(frame(24, 48, 180, 155))
    const writes = tree.writes
    cull(frame(24, 48, 180, 155))
    cull(frame(78, 70, 180, 155))
    cull(frame(118, 100, 54, 45))
    expect(tree.visible).toBe(true)
    expect(tree.writes).toBe(writes)
  })

  it('agrees with a full scene scan on every edge, resize, diagonal sweep and teleport', () => {
    const props = Array.from({ length: 340 }, (_, i) =>
      sprite(i * 83 % 1372, i * 57 % 895, 12 + i % 92, 12 + i % 140, i % 2 ? .5 : .25, i % 3 ? 1 : .75))
    const cull = createSceneryCuller(props)
    const frames = [frame(-35, -40, 128, 128), frame(890, 650, 400, 270), frame(40, 50, 320, 240),
      ...Array.from({ length: 64 }, (_, i) => frame(8 * i, 5 * i, 320 + i % 9, 180 + i % 5)),
      frame(0, 0, 5120, 4096), frame(4200, 3900), frame(0, 0)]
    for (const view of frames) {
      cull(view)
      const visible = props.map(p => p.visible)
      const expected = props.map(p => {
        const left = p.x - p.displayWidth * p.originX, top = p.y - p.displayHeight * p.originY
        return left <= view.right && top <= view.bottom && left + p.displayWidth >= view.left && top + p.displayHeight >= view.top
      })
      expect(visible).toEqual(expected)
    }
  })
})

describe('fixed world art', () => {
  it('keeps neighbouring terrain available at rounded seams and drops it away from the seam', () => {
    const chunks = [sprite(0, 0, 2048, 2048, 0, 0), sprite(2048, 0, 2048, 2048, 0, 0),
      sprite(0, 2048, 2048, 2048, 0, 0), sprite(2048, 2048, 2048, 2048, 0, 0)]
    const cull = createSceneryCuller(chunks, 2)
    const shown = () => chunks.map(c => c.visible)
    cull(frame(1566, 1776, 480, 270))
    expect(shown()).toEqual([true, true, true, true])
    cull(frame(1565, 1775, 480, 270))
    expect(shown()).toEqual([true, false, false, false])
    cull(frame(2050, 2050, 320, 168))
    expect(shown()).toEqual([true, true, true, true])
    cull(frame(2051, 2051, 320, 168))
    expect(shown()).toEqual([false, false, false, true])
  })

  it('restores a hidden expedition texture after a camera cut and a full-world shake fallback', () => {
    const depot = sprite(1153, 769, 200, 170, 0, 0)
    const ark = sprite(3456, 3100, 224, 150, 0, 0)
    const cull = createSceneryCuller([depot, ark], 2)
    const view = frame(670, 497, 481, 270)
    cull(view)
    expect([depot.visible, ark.visible]).toEqual([true, false])
    const writes = [depot.writes, ark.writes]
    cull(view)
    expect([depot.writes, ark.writes]).toEqual(writes)
    cull(frame(0, 0, 5120, 4096))
    expect([depot.visible, ark.visible]).toEqual([true, true])
    cull(frame(3500, 3200))
    expect([depot.visible, ark.visible]).toEqual([false, true])
    cull(view)
    expect([depot.visible, ark.visible]).toEqual([true, false])
  })
})
