import { afterEach, expect, it, vi } from 'vitest'
import Phaser from 'phaser'
import { HEIGHT, WIDTH, isRoad, terrain, zoneAt } from '../data/world'
import { GameAudio } from '../systems/audio'
import { newState } from '../systems/state'
import * as hudKeys from './hudKey'
import { fieldAction } from '../systems/fieldAction'
import { fieldLayout } from './fieldReadout'
import { HudScene } from './HudScene'

vi.mock('phaser', () => ({ default: { Scene: class {}, CANVAS: 1, WEBGL: 2 } }))
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

function surface(renderer: number) {
  vi.stubGlobal('window', { innerWidth: 640, matchMedia: () => ({ matches: true }) })
  const ui = new HudScene(null, new GameAudio())
  const image = {
    setOrigin: vi.fn().mockReturnThis(), setSizeToFrame: vi.fn().mockReturnThis(), setScale: vi.fn().mockReturnThis(),
  }
  const mesh = {
    hideCCW: true, setVisible: vi.fn(), clear: vi.fn(), setOrtho: vi.fn(), setPosition: vi.fn(),
    setSize(w: number, h: number) { Object.assign(this, { width: w, height: h }) },
    addVertices: vi.fn(),
  }
  const add = { image: vi.fn(() => image), mesh: vi.fn(() => mesh) }
  const texture = { setSize(w: number, h: number) { Object.assign(this, { width: w, height: h }) } }
  Object.assign(ui, { game: { renderer: { type: renderer } }, texture, add, scale: {}, paint() {} })
  ui['addOverlay'](ui['texture']!)
  function resize(width: number, height: number, cssWidth: number) {
    Object.assign(window, { innerWidth: cssWidth })
    Object.assign(ui.scale, { gameSize: { width, height } })
    ui['resize']()
    ui['updateCellVisibility']()
    return ui['layout'].scale
  }
  return { ui, image, mesh, add, texture, resize }
}

it('draws a single top-left Canvas HUD at the same scale as its controls after quality changes and rotation', () => {
  const { ui, image, add, texture, resize } = surface(Phaser.CANVAS)
  expect(add.mesh).not.toHaveBeenCalled()
  expect(add.image).toHaveBeenCalledWith(0, 0, texture)
  expect(image.setOrigin).toHaveBeenCalledWith(0)
  for (const [w, h, css] of [[640, 400, 640], [800, 500, 640], [500, 800, 400], [400, 640, 400]]) {
    const scale = resize(w, h, css)
    expect(image.setScale).toHaveBeenLastCalledWith(scale)
    expect(ui['cells']).toHaveLength(0)
  }
  expect(image.setSizeToFrame).toHaveBeenCalledTimes(4)
  expect(add.image).toHaveBeenCalledTimes(1)
})

it('retains the WebGL title quad and does not add a duplicate image', () => {
  const { mesh, add, resize } = surface(Phaser.WEBGL)
  resize(640, 400, 640)
  expect(add.image).not.toHaveBeenCalled()
  expect(mesh.hideCCW).toBe(false)
  expect(mesh.addVertices).toHaveBeenCalledTimes(1)
  expect(mesh.setVisible).toHaveBeenLastCalledWith(true)
})

it('only skips behind an opaque Fast Canvas title on even, fully covered backing pixels', () => {
  const quality = (value: string) => vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ quality: value }) })
  quality('fast')
  const { ui, image, resize } = surface(Phaser.CANVAS)
  const canvas = { width: 800, height: 500 }
  Object.assign(ui.game, { canvas })
  Object.assign(image, { visible: true, alpha: 1, displayWidth: 800, displayHeight: 500 })
  resize(800, 500, 640)
  expect(ui.coversWorld).toBe(false)
  Object.assign(ui, { state: {} })
  expect(ui.coversWorld).toBe(true)
  Object.assign(ui, { overlay: 'confirm' })
  expect(ui.coversWorld).toBe(true)
  Object.assign(ui, { overlay: 'pause' })
  expect(ui.coversWorld).toBe(false)
  Object.assign(ui, { overlay: 'title' })
  for (const [width, height] of [[799, 500], [800, 499], [799, 499], [0, 0]]) {
    Object.assign(canvas, { width, height })
    resize(width, height, 640)
    expect(ui.coversWorld).toBe(false)
  }
  Object.assign(canvas, { width: 500, height: 800 })
  expect(ui.coversWorld).toBe(false) // rotation: the HUD does not yet match the backing store
  resize(500, 800, 400)
  expect(ui.coversWorld).toBe(false) // stale or undersized image
  Object.assign(image, { displayWidth: 500, displayHeight: 800 })
  expect(ui.coversWorld).toBe(true)
  Object.assign(image, { alpha: .9 })
  expect(ui.coversWorld).toBe(false)
  Object.assign(image, { alpha: 1, visible: false })
  expect(ui.coversWorld).toBe(false)
  Object.assign(image, { visible: true })
  for (const preset of ['auto', 'sharp']) {
    quality(preset)
    expect(ui.coversWorld).toBe(false)
  }
  quality('fast')
  const webgl = surface(Phaser.WEBGL).ui
  Object.assign(webgl, { state: {} })
  expect(webgl.coversWorld).toBe(false)
})

it('submits one span per uninterrupted map color without changing any 2×2 terrain sample', () => {
  const { ui } = surface(Phaser.CANVAS)
  const pixels = new Array<string>(WIDTH * HEIGHT)
  let fills = 0, styles = 0, area = 0, color = ''
  const context = {
    set fillStyle(value: string) { styles++; color = value },
    fillRect(x: number, y: number, w: number, h: number) {
      fills++
      area += w * h
      for (let row = y; row < y + h; row++) pixels.fill(color, row * WIDTH + x, row * WIDTH + x + w)
    },
  }
  const canvas = { width: 0, height: 0, getContext: () => context }
  vi.stubGlobal('document', { createElement: () => canvas })
  const map = ui['buildMap']()
  expect([map.width, map.height, area]).toEqual([WIDTH, HEIGHT, WIDTH * HEIGHT])

  // The original map samples the top-left world tile of each 2×2 block.
  const shade = { flats: '#ae7d6b', ruins: '#6d648e', dunes: '#aa795f', canopy: '#4c806d', coast: '#53798c', strand: '#b0a184' }
  let runs = 0, mismatches = 0
  for (let y = 0; y < HEIGHT; y += 2) {
    let previous = ''
    for (let x = 0; x < WIDTH; x += 2) {
      const expected = terrain(x, y) === 'water' ? '#2d4758' : isRoad(x, y) ? '#bca293' : shade[zoneAt(x, y)]
      if (expected !== previous) runs++
      previous = expected
      const i = y * WIDTH + x
      if (pixels[i] !== expected || pixels[i + 1] !== expected || pixels[i + WIDTH] !== expected || pixels[i + WIDTH + 1] !== expected) mismatches++
    }
  }
  expect(mismatches).toBe(0)
  expect([fills, styles]).toEqual([runs, runs])
})

it('keeps Photo controls live without rebuilding route keys or repainting on a world update', () => {
  const { ui } = surface(Phaser.CANVAS)
  const paint = vi.fn()
  const clockText = { setVisible: vi.fn() }, playerMarker = { setVisible: vi.fn() }
  Object.assign(ui, { overlay: undefined, colony: { photo: vi.fn() }, paint, clockText, playerMarker })
  const before = newState()
  before.time = 1169
  ui.updateHud(before)
  ui['togglePhoto'](true)
  expect(paint).toHaveBeenCalledTimes(2)
  const key = vi.spyOn(hudKeys, 'hudKey')
  ui.updateHud({ ...before, time: 1171 }) // dusk
  const next = { ...before, day: 2, time: 1 }
  const prompt = { key: 'exit:habitat', label: 'Leave habitat' }
  ui.updateHud(next, 'Habitat', prompt)
  expect(key).not.toHaveBeenCalled()
  expect(paint).toHaveBeenCalledTimes(2)
  expect(ui['state']).toBe(next)
  expect(ui['location']).toBe('Habitat')
  expect(ui['prompt']).toBe(prompt)
  expect(clockText.setVisible).toHaveBeenLastCalledWith(false)
  expect(playerMarker.setVisible).toHaveBeenLastCalledWith(false)

  ui.refresh() // explicit repaints are not periodic world updates
  expect(paint).toHaveBeenCalledTimes(3)
  ui['togglePhoto'](false)
  expect(paint).toHaveBeenCalledTimes(4)
  ui.updateHud(next, 'Habitat', prompt)
  expect(paint).toHaveBeenCalledTimes(4)
  ui.updateHud(before) // the pre-Photo key must not hide this change
  expect(paint).toHaveBeenCalledTimes(5)
})

it('keeps dusk and inventory redraws active outside the bare Photo frame', () => {
  const { ui } = surface(Phaser.WEBGL)
  const paint = vi.fn()
  Object.assign(ui, { overlay: undefined, paint })
  const evening = newState()
  evening.time = 1169
  ui.updateHud(evening)
  ui.updateHud({ ...evening, time: 1171 })
  expect(paint).toHaveBeenCalledTimes(2)
  Object.assign(ui, { photoMode: true, overlay: 'settings' })
  evening.inventory.alloy++
  ui.updateHud({ ...evening, time: 1171 })
  expect(paint).toHaveBeenCalledTimes(3)
})

it.each([true, false])('keeps the nursery action while deferring only the overlapping Menu hint (touch=%s)', touch => {
  const write = vi.fn()
  vi.stubGlobal('localStorage', {
    getItem: () => JSON.stringify({ dismissedHints: ['move', 'decorate', 'interact', 'quickUse', 'fastTravel'] }),
    setItem: write,
  })
  const { ui, resize, mesh } = surface(Phaser.WEBGL)
  resize(568, 320, 568)
  const state = newState()
  state.day = 2
  state.structures.push('greenhouse')
  const perform = vi.fn()
  const main = { width: 568, height: 320, zoom: 1, scrollX: -156, scrollY: -46.81 }
  const noop = () => {}
  Object.assign(ui, {
    state, touch, overlay: undefined, location: 'Glowhouse',
    colony: { cameras: { main }, perform }, audio: { unlock: noop, play: noop },
    ctx: { measureText: (s: string) => ({ width: s.length * 5 }), save: noop, restore: noop, clip: noop, fillRect: noop },
    text: noop, fitText: noop, fillChamfer: noop, strokeChamfer: noop, chamferPath: noop, pattern: noop, rect: noop,
  })
  const f = fieldLayout(ui['layout'], 1, 100, false)
  const draw = (x: number, y: number) => {
    const prompt = fieldAction(state, { id: 'greenhouse', point: { x, y } })
    Object.assign(ui, { prompt, fieldPanels: [], drawnRegions: [], controls: [] })
    ui['drawFieldGuide'](state, f)
    ui['updateCellVisibility']()
    return prompt
  }
  const nursery = draw(198, 86)!
  expect(ui['controls']).toHaveLength(1)
  expect(ui['controls'][0]).toMatchObject({ key: nursery.key, box: f.action })
  expect(ui['fieldPanels']).toHaveLength(0)
  ui['controls'][0].run()
  expect(perform).toHaveBeenCalledWith(nursery.key, undefined)
  const draws = mesh.addVertices.mock.calls.length
  draw(128, 160) // exit: still a prompt, same room, but the guide must return
  expect(ui['controls']).toHaveLength(2)
  expect(ui['fieldPanels']).toHaveLength(1)
  expect(mesh.addVertices).toHaveBeenCalledTimes(draws + 1)
  draw(180, 86)
  expect(ui['controls']).toHaveLength(1)
  expect(ui['fieldPanels']).toHaveLength(1)
  expect(write).not.toHaveBeenCalled()
})
