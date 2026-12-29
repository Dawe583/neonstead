import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type Phaser from 'phaser'
import { expect, it, onTestFinished, vi } from 'vitest'
import { caravanOrder } from '../data/caravan'
import { crewOrder } from '../data/colony'
import { siteIds } from '../data/expedition'
import { GameAudio } from '../systems/audio'
import { fieldAction } from '../systems/fieldAction'
import { exteriorDoor } from '../systems/interiors'
import { capsulePose } from '../systems/maglev'
import { newState } from '../systems/state'
import { HudScene } from '../ui/HudScene'
import { ColonyScene } from './ColonyScene'
import { AO_COLOR } from './d275/ao'
import { sunShadowOffset } from './depth'
import * as expeditionLights from './expeditionLights'
import { isoDepth, isoInputToWorld, toIso } from './iso'

// Keep Phaser’s real frame generation and playback, without loading the DOM renderer.
const require = createRequire(import.meta.url)
const AnimationManager = require('phaser/src/animations/AnimationManager')
const AnimationState = require('phaser/src/animations/AnimationState')
vi.mock('phaser', () => ({ default: {
  Scene: class {}, Input: { Events: {
    POINTER_DOWN: 'down', POINTER_UP: 'up', POINTER_UP_OUTSIDE: 'outside', POINTER_MOVE: 'move', GAME_OUT: 'out',
  }, Keyboard: { KeyCodes: { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40 } } },
  Scenes: { Events: { CREATE: 'create', PRE_RENDER: 'prerender', RENDER: 'render', SHUTDOWN: 'shutdown' } },
  Loader: { Events: { FILE_COMPLETE: 'filecomplete', COMPLETE: 'complete' } },
} }))

function atlasFrames(id: string) {
  const { frames } = JSON.parse(readFileSync(`public/assets/fx/${id}.json`, 'utf8'))
  return new Set<string>(frames.map((f: { filename: string }) => f.filename))
}

function sceneWith(...available: string[]) {
  const state = newState()
  const scene = new ColonyScene(state, {
    walkDirection: { x: 0, y: 0 }, coversWorld: false, cancelPointer() {}, ownsConfirm: () => false,
    updateHud() {}, ending() {}, message() {},
  }, new GameAudio())
  const atlases = new Map(available.map(id => [`fx-${id}`, atlasFrames(id)]))
  const textures = {
    exists: (key: string) => atlases.has(key),
    get: (key: string) => atlases.get(key),
    getFrame: (key: string, name: string) => atlases.get(key)?.has(name) ? { name } : null,
  }
  const anims = new AnimationManager({ textures, events: { once() {} } })
  anims.boot()
  Object.assign(scene, {
    textures, anims, exterior: { add: vi.fn() },
    add: { sprite: () => ({
      scene: { sys: { anims } }, y: 0, visible: true,
      emit() {}, setSizeToFrame() {},
      play(key: string) { return new AnimationState(this).play(key) },
      setPosition(_x: number, y: number) { this.y = y; return this },
      setVisible(value: boolean) { this.visible = value; return this },
      setDepth() { return this }, setOrigin() { return this }, setScale() { return this },
    }) },
  })
  return { scene, state, atlases }
}

it('can start and refresh a colony with no cached effect atlases', () => {
  const { scene } = sceneWith()
  scene['createPixelEffects']()
  scene['syncPixelEffects']()
  expect(Object.keys(scene['animatedFx'])).toEqual([])
})

it('keeps complete effects live when other atlases are absent', () => {
  const { scene, state } = sceneWith('campfire', 'energy-core')
  scene['createPixelEffects']()
  expect(Object.keys(scene['animatedFx']).sort()).toEqual(['campfire', 'energy-core'])
  expect(scene['animatedFx']['energy-core']?.visible).toBe(false)
  state.structures.push('refinery')
  scene['syncPixelEffects']()
  expect(scene['animatedFx']['energy-core']?.visible).toBe(true)
})

it('skips an incomplete frame sequence without suppressing the other sprites', () => {
  const { scene, atlases } = sceneWith('campfire', 'energy-core', 'hologram', 'plasma-ball')
  atlases.get('fx-hologram')!.delete('hologram 5')
  scene['createPixelEffects']()
  expect(Object.keys(scene['animatedFx']).sort()).toEqual(['campfire', 'energy-core', 'plasma-ball'])
})

// Omit loader I/O here, but exercise the actual Phaser frame generation above.
function effectBoot(...built: Array<'refinery' | 'relay' | 'observatory'>) {
  const { scene, state, atlases } = sceneWith()
  const events = new EventEmitter()
  const load = Object.assign(new EventEmitter(), { image: vi.fn(), atlas: vi.fn(), start: vi.fn() })
  const exterior = { add: vi.fn() }
  Object.assign(scene, { load, events, exterior })
  state.structures.push(...built)
  const requests = () => load.atlas.mock.calls.map(([key]) => key)
  const cache = (id: string) => atlases.set(`fx-${id}`, atlasFrames(id))
  const create = () => {
    scene['createPixelEffects']()
    events.emit('create')
  }
  return { scene, state, load, events, exterior, requests, cache, create }
}

it('does not make the first frame wait for any unbuilt facilities', () => {
  const { scene, load, events, requests, create } = effectBoot()
  scene.preload()
  events.emit('render') // Phaser can also render while the preload queue is in progress.
  create()
  expect(requests()).toEqual(['fx-campfire'])
  expect(load.start).not.toHaveBeenCalled()
  events.emit('render')
  events.emit('render')
  expect(requests()).toEqual(['fx-campfire', 'fx-energy-core', 'fx-hologram', 'fx-plasma-ball'])
  expect(load.start).toHaveBeenCalledTimes(1)
})

it('preloads built facilities on resume, reuses cached atlases and skips empty background work', () => {
  const { scene, load, events, requests, cache, create } = effectBoot('refinery', 'observatory')
  cache('hologram')
  scene.preload()
  create()
  expect(requests()).toEqual(['fx-campfire', 'fx-energy-core', 'fx-plasma-ball'])
  events.emit('render')
  expect(load.start).not.toHaveBeenCalled()
})

it('activates each late atlas against the current colony without restarting the campfire', () => {
  const { scene, state, load, events, exterior, cache, create } = effectBoot()
  scene.preload()
  cache('campfire')
  create()
  const fire = scene['animatedFx'].campfire
  expect(fire).toBeDefined()
  events.emit('render')
  state.structures.push('relay')
  cache('hologram')
  load.emit('filecomplete', 'fx-hologram', 'atlasjson')
  const hologram = scene['animatedFx'].hologram
  expect(hologram?.visible).toBe(true)
  expect(exterior.add).toHaveBeenCalledWith(hologram)
  state.structures.length = 0
  cache('energy-core')
  load.emit('filecomplete', 'fx-energy-core', 'atlasjson')
  load.emit('complete') // missing plasma-ball must not suppress healthy effects
  expect(hologram?.visible).toBe(false)
  expect(scene['animatedFx'].campfire).toBe(fire)
  expect(scene['animatedFx'].hologram).toBe(hologram)
  expect(scene['animatedFx']['energy-core']?.visible).toBe(false)
  expect(scene['animatedFx']['plasma-ball']).toBeUndefined()
  expect(exterior.add).toHaveBeenCalledTimes(3)
  expect(load.listenerCount('filecomplete')).toBe(0)
})

it.each(['preload', 'create', 'render'])('cancels the optional atlas callback on shutdown after %s', phase => {
  const { scene, load, events, cache, create } = effectBoot()
  scene.preload()
  if (phase !== 'preload') create()
  if (phase === 'render') events.emit('render')
  events.emit('shutdown')
  events.emit('create')
  events.emit('render')
  cache('energy-core')
  load.emit('filecomplete', 'fx-energy-core', 'atlasjson')
  expect(load.start).toHaveBeenCalledTimes(Number(phase === 'render'))
  expect(load.listenerCount('filecomplete')).toBe(0)
  expect(load.listenerCount('complete')).toBe(0)
  expect(scene['animatedFx']['energy-core']).toBeUndefined()
})

// Every call to Phaser's depth setter queues a sort, even on equal values.
function actor() {
  return {
    x: 0, y: 0, depth: 0, writes: 0, visible: true, alpha: 1, angle: 0,
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this },
    setScale() { return this },
    setDepth(depth: number) { this.depth = depth; this.writes++; return this },
    setVisible(value: boolean) { this.visible = value; return this },
    setAngle(angle: number) { this.angle = angle; return this },
    setAlpha(alpha: number) { this.alpha = alpha; return this },
    setTexture() { return this },
  }
}

it('moves the Warden in isometric space and updates depth when wx+wy changes', () => {
  const { scene, state } = sceneWith()
  const player = actor()
  const playerShadow = actor()
  Object.assign(scene, { player, playerShadow })
  state.x = 100
  state.y = 504
  scene['syncPlayerPosition']()
  const startIso = toIso(100, 508)
  expect(player).toMatchObject({ x: startIso.x, y: startIso.y, depth: isoDepth(100, 508), writes: 1 })
  // Move diagonally along an iso constant-depth line (+dx, -dx) -> same depth!
  state.x += 8
  state.y -= 8
  scene['syncPlayerPosition']()
  const movedIso = toIso(108, 500)
  expect(player).toMatchObject({ x: movedIso.x, y: movedIso.y, depth: isoDepth(108, 500), writes: 1 })
  state.y += 1
  scene['syncPlayerPosition']()
  expect(player).toMatchObject({ depth: isoDepth(108, 501), writes: 2 })
  const indoors = actor()
  Object.assign(scene, { room: { point: { x: 128, y: 146 }, player: indoors, shadow: actor() } })
  scene['syncPlayerPosition']()
  scene['syncPlayerPosition']()
  expect(indoors).toMatchObject({ y: 150, depth: 150, writes: 1 })
  expect(player.depth).toBe(isoDepth(108, 501))
})

it('preserves capsule motion and fractional track depth without re-sorting a docked or horizontal train', () => {
  const { scene, state } = sceneWith()
  const capsule = actor(), capsuleGlow = actor()
  const p0 = capsulePose(0)
  const i0 = toIso(p0.x, p0.y, 2)
  const view = { left: i0.x - 400, top: i0.y - 200, right: i0.x + 400, bottom: i0.y + 200 }
  let still = false
  Object.assign(scene, { capsule, capsuleGlow, cameras: { main: { worldView: view } }, motionReduced: () => still })
  state.structures.push('maglev')
  scene['updateCapsule'](0)
  expect(capsule).toMatchObject({ x: Math.round(i0.x), y: Math.round(i0.y), depth: isoDepth(p0.x, p0.y) + 4 })
  expect(capsuleGlow.alpha).toBe(.3)
  scene['updateCapsule'](2000)
  scene['updateCapsule'](7000)
  const p7 = capsulePose(7)
  const i7 = toIso(p7.x, p7.y, 2)
  expect(capsule).toMatchObject({ x: Math.round(i7.x), y: Math.round(i7.y), depth: isoDepth(p7.x, p7.y) + 4, writes: 2 })
  expect(capsuleGlow).toMatchObject({ alpha: .5, depth: 10700, writes: 1 })
  still = true
  scene['updateCapsule'](8000)
  expect(capsule.visible || capsuleGlow.visible).toBe(false)
  still = false
  view.right = i0.x - 500
  scene['updateCapsule'](9000)
  expect(capsule.visible || capsuleGlow.visible).toBe(false)
  const p42 = capsulePose(42.25)
  const i42 = toIso(p42.x, p42.y, 2)
  view.left = i42.x - 100
  view.right = i42.x + 100
  view.top = i42.y - 100
  view.bottom = i42.y + 100
  scene['updateCapsule'](42250)
  expect(capsule).toMatchObject({ visible: true, depth: isoDepth(p42.x, p42.y) + 4, writes: 3 })
  expect(capsuleGlow).toMatchObject({ visible: true, depth: 10700, writes: 1 })
})

it('repositions crew and settlers on the same row without changing their draw order', () => {
  const { scene } = sceneWith()
  const crew = Object.fromEntries(crewOrder.map(id => [id, actor()]))
  const settlers = Object.fromEntries(caravanOrder.map(id => [id, actor()]))
  Object.assign(scene, { crew, settlers, player: actor(), motionReduced: () => false })
  scene['animateActors'](0)
  const actors = [...Object.values(crew), ...Object.values(settlers)]
  const expected = actors.map(a => [a.x, a.y])
  for (const a of actors) a.x -= 8
  scene['animateActors'](100)
  expect(actors.map(a => [a.x, a.y])).toEqual(expected)
  expect(actors.every(a => a.writes === 1)).toBe(true)
})

it('does not re-sort stationary effects when construction toggles their visibility', () => {
  const { scene, state } = sceneWith()
  const core = actor()
  Object.assign(scene, { animatedFx: { 'energy-core': core } })
  scene['syncPixelEffects']()
  expect(core.visible).toBe(false)
  state.structures.push('refinery')
  scene['syncPixelEffects']()
  expect(core).toMatchObject({ visible: true, writes: 1 })
})

function openingCamera() {
  vi.stubGlobal('window', { devicePixelRatio: 2 })
  onTestFinished(() => { vi.unstubAllGlobals() })
  const { scene, state } = sceneWith()
  const camera = {
    zoom: 1, width: 568, height: 320, scrollX: 0, scrollY: 0, midPoint: { x: 0, y: 0 },
    preRender: vi.fn(),
    centerOn(x: number, y: number) {
      this.midPoint = { x, y }
      this.scrollX = x - this.width / 2
      this.scrollY = y - this.height / 2
    },
    setZoom(zoom: number) { this.zoom = zoom; return this },
    setSize(w: number, h: number) { this.width = w; this.height = h },
    setBounds() { return this }, removeBounds() { return this }, setBackgroundColor() {}, fadeIn() {},
  }
  const gameSize = { width: 568, height: 320 }
  Object.assign(scene, {
    cameras: { main: camera }, scale: { gameSize }, time: { now: 0 }, player: actor(),
    events: new EventEmitter(), exterior: { visible: false, depthSort: vi.fn(), setVisible(value: boolean) { this.visible = value } },
    keys: new Proxy({}, { get: () => ({ isDown: false }) }), input: { keyboard: { resetKeys() {} } },
    objects: { syncCampAmbience() {} }, lighting: { resize() {} },
    motionReduced: () => false, refresh() {}, saveProgress() {}, animateActors() {}, effects() {}, updateCapsule() {},
  })
  scene.startPlay(state, true)
  scene.update(500, 16)
  expect(camera.zoom).toBeCloseTo(1.2)
  const rotate = () => {
    Object.assign(gameSize, { width: 320, height: 568 })
    scene['resizeCamera']()
  }
  return { scene, state, camera, rotate }
}

function packScene() {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
  onTestFinished(() => { vi.unstubAllGlobals() })
  const { scene, state } = sceneWith()
  const ui = new HudScene(null, new GameAudio())
  const pointer = ui['contact']
  const key = () => Object.assign(new EventEmitter(), { isDown: false })
  const keys = { jump: key(), action: key(), food: key(), meal: key() }
  const save = vi.fn()
  Object.assign(ui, { overlay: undefined, message() {} })
  Object.assign(scene, {
    ui, input: { keyboard: { addKeys: () => keys } }, activePlay: true,
    feedback() {}, refresh() {}, saveProgress: save,
  })
  state.energy = 1
  state.inventory.crop = state.inventory.emberRoot = 5
  scene.rebindInput()
  return { scene, ui, keys, state, pointer, save }
}

it('requires a new watch press, keeps a missed cue recoverable and clears Pell on departure', () => {
  const { scene, state, ui, keys, pointer, save } = packScene()
  state.story = 'epilogue'
  state.day = 3
  state.time = 480
  state.sites = { waystationnine: 'charted', burnedwaystation: 'charted' }
  state.logDays = { waystationnine: 2, burnedwaystation: 3 }
  const point = { x: 128, y: 94 }
  const art = { admitCourier: vi.fn(), destroy: vi.fn() }
  const room = { id: 'watchroom' as const, point, art, shadow: { destroy() {} }, player: { destroy() {} } }
  const loop = { frame: 1 }
  const message = vi.fn()
  Object.assign(ui, { message, updateHud() {} })
  Object.assign(scene, { game: { loop }, room, audio: { play() {} } })
  const prompt = () => fieldAction(state, room)!
  const start = structuredClone(state)
  const first = prompt().key
  const press = { code: 'KeyE' }
  keys.action.emit('down', keys.action, press)
  const wait = prompt().key
  expect(first).not.toBe(wait)
  scene.perform(wait) // still the same frame
  loop.frame++
  keys.action.emit('down', keys.action, press)
  keys.action.emit('down', keys.action, { ...press, repeat: true })
  scene.perform(first)
  pointer.down(7, 0, 0, 1, wait, true)
  point.x = 50
  expect(pointer.up(7, 1, prompt().key)).toBe(false)
  scene.perform(wait)
  expect(state).toEqual(start)
  expect(save).not.toHaveBeenCalled()
  point.x = 128
  keys.action.isDown = true
  scene.perform(wait)
  expect(state).toEqual(start)
  keys.action.isDown = false
  scene.perform(wait)
  expect(state).toEqual({ ...start, time: 1170 })
  expect(save).toHaveBeenCalledOnce()
  loop.frame++
  point.x = 206
  scene.perform(prompt().key)
  expect(message.mock.calls.at(-1)?.[0]).toContain('pipe')
  expect(art.admitCourier).not.toHaveBeenCalled()
  point.x = 50
  loop.frame++
  const signal = prompt().key
  scene.perform(signal)
  loop.frame++
  scene.perform(signal)
  expect(art.admitCourier).toHaveBeenCalledOnce()
  expect(state).toEqual({ ...start, time: 1170 })
  expect(save).toHaveBeenCalledOnce()
  scene['clearRoom']()
  expect(art.destroy).toHaveBeenCalledOnce()
  expect(scene['room']).toBeUndefined()
  expect(fieldAction(state, { id: 'watchroom', point })?.key).not.toBe(signal)
})

it('keeps Nova’s invitation in the room and waits for a fresh answer at the table', () => {
  const { scene, state, ui, save } = packScene()
  state.story = 'epilogue'
  state.caravan.requests.tobin = 'done'
  state.sites = { tide: 'recovered', fogwhistle: 'charted', longboat: 'charted', fleetanchorage: 'charted', mirrorbell: 'recovered' }
  state.logDays = { fogwhistle: 1, longboat: 1, fleetanchorage: 1 }
  const seat = { x: 190, y: 154 }
  const point = { ...seat }
  const art = { ringForSupper: vi.fn(), destroy: vi.fn() }
  const room = { id: 'galley' as const, point, art, shadow: { destroy() {} }, player: { destroy() {} } }
  const loop = { frame: 1 }
  const message = vi.fn()
  Object.assign(ui, { message, updateHud() {} })
  Object.assign(scene, { game: { loop }, room, audio: { play() {} } })
  const prompt = () => fieldAction(state, room)
  const snapshot = structuredClone(state)
  expect(prompt()).toBeUndefined()
  Object.assign(point, { x: 200, y: 94 })
  scene.perform(prompt()!.key)
  expect(art.ringForSupper).toHaveBeenCalledOnce()
  Object.assign(point, seat)
  expect(prompt()?.label).toBe('Join Nova')
  const join = prompt()!.key
  loop.frame++
  scene.perform(join)
  expect(prompt()?.label).toContain('Six')
  scene.perform(prompt()!.key)
  loop.frame++
  scene.perform(join)
  expect(message).toHaveBeenCalledTimes(2)
  scene.perform(prompt()!.key)
  expect(message).toHaveBeenCalledTimes(3)
  expect(prompt()).toBeUndefined()
  expect(save).toHaveBeenCalledOnce()
  expect(state).toEqual(snapshot)
  scene['clearRoom']()
  expect(art.destroy).toHaveBeenCalledOnce()
  expect(scene['room']).toBeUndefined()
  expect(fieldAction(state, { id: 'galley', point: seat })).toBeUndefined()
})

it.each([
  ['food', 'crop', 'meal'],
  ['meal', 'emberRoot', 'food'],
] as const)('gives a held %s binding ownership of only the matching pack press', (action, item, other) => {
  const { scene, state, keys, pointer, save } = packScene()
  const event = { key: action === 'food' ? '4' : '5' }
  pointer.down(1, 0, 0, 1, action, false)
  keys[action].isDown = true
  keys[action].emit('down', keys[action], event)
  expect(pointer.up(1, 1, action)).toBe(false)
  expect(state.inventory[item]).toBe(4)
  expect(save).toHaveBeenCalledTimes(1)
  expect(scene.packKeyDown(action)).toBe(true)
  expect(scene.packKeyDown(other)).toBe(false)
  keys[action].isDown = false
  expect(scene.packKeyDown(action)).toBe(false)
  pointer.down(1, 0, 0, 1, action, false)
  expect(pointer.up(1, 1, action)).toBe(true)

  pointer.down(1, 0, 0, 2, other, false)
  keys[action].emit('down', keys[action], { ...event })
  expect(pointer.up(1, 2, other)).toBe(true)
  expect(state.inventory[item]).toBe(3)
  expect(save).toHaveBeenCalledTimes(2)
})

it.each([
  ['food', 'crop', '4'],
  ['meal', 'emberRoot', '5'],
] as const)('uses %s once per physical keydown, not once per keyboard queue scan', (action, item, key) => {
  const { state, keys, pointer, save } = packScene()
  const first = { key }
  const press = (event: typeof first) => keys[action].emit('down', keys[action], event)
  press(first)
  pointer.down(1, 0, 0, 1, action, false)
  press(first)
  expect(state.inventory[item]).toBe(4)
  expect(save).toHaveBeenCalledOnce()
  expect(pointer.up(1, 1, action)).toBe(true)

  // A second real press can arrive in the same frame and must still count.
  const second = { key }
  press(second)
  press(first)
  press(second)
  expect(state.inventory[item]).toBe(3)
  expect(save).toHaveBeenCalledTimes(2)
})

it('does not replay a HUD confirmation as an item after focus changes', () => {
  const { ui, keys, state, save } = packScene()
  Object.assign(ui, { focus: 0, controls: [{ run() {} }] })
  const event = { key: 'Enter', code: 'Enter' }
  keys.food.emit('down', keys.food, event)
  ui['focus'] = -1
  keys.food.emit('down', keys.food, event)
  expect(state.inventory.crop).toBe(5)
  expect(save).not.toHaveBeenCalled()
})

it.each([
  ['food', 'Enter', 'Enter'],
  ['meal', ' ', 'Space'],
] as const)('lets a focused HUD control own a confirmation rebound to %s', (action, key, code) => {
  const { scene, ui, keys, state, save } = packScene()
  Object.assign(ui, { controls: [{ run: () => scene.eat() }, { run: () => scene.shareMeal() }] })
  const press = (focus: number) => {
    ui['focus'] = focus
    const event = { key, code, preventDefault() {} } as KeyboardEvent
    // Phaser dispatches the colony binding before the HUD sees the same event.
    keys[action].emit('down', keys[action], event)
    ui['key'](event)
  }
  press(0)
  expect(state.inventory).toMatchObject({ crop: 4, emberRoot: 5 })
  press(1)
  expect(state.inventory).toMatchObject({ crop: 4, emberRoot: 4 })
  expect(save).toHaveBeenCalledTimes(2)
  press(-1)
  expect(state.inventory[action === 'food' ? 'crop' : 'emberRoot']).toBe(3)
  expect(save).toHaveBeenCalledTimes(3)
})

it.each([['Enter', 'Enter'], [' ', 'Space']])('confirms the focused HUD only when Interact uses %s', (key, code) => {
  const { scene, ui, keys, state, save } = packScene()
  Object.assign(scene, { game: { loop: { frame: 1 } } })
  Object.assign(state, { x: 792, y: 552, plot: 'tilled' })
  state.inventory.seed = 2
  const confirm = vi.fn(() => { ui['focus'] = -1 })
  Object.assign(ui, { focus: 0, controls: [{ run: confirm }] })
  const event = { key, code, preventDefault() {} } as KeyboardEvent
  keys.action.emit('down', keys.action, event)
  ui['key'](event)
  // A later queue scan must not turn a handled confirmation into a field action.
  keys.action.emit('down', keys.action, event)
  expect(confirm).toHaveBeenCalledOnce()
  expect(save).not.toHaveBeenCalled()
  expect(state).toMatchObject({ plot: 'tilled', energy: 1, inventory: { seed: 2 } })
  keys.action.emit('down', keys.action, { ...event })
  expect(save).toHaveBeenCalledOnce()
  expect(state).toMatchObject({ plot: 'planted', energy: 0, inventory: { seed: 1 } })
})

it.each([['Enter', 'Enter'], ['Space', ' '], ['KeyE', 'e'], ['KeyQ', 'q']])('keeps the chapter card open until a fresh confirmation after %s', (code, key) => {
  const { scene, ui, keys, state, save } = packScene()
  Object.assign(state, { story: 'shelter', x: 664, y: 488, time: 1439 })
  state.crew.kael = 0
  state.inventory.alloy = 1
  const proceed = vi.fn()
  const input = Object.assign(new EventEmitter(), { keyboard: new EventEmitter() })
  Object.assign(ui, { colony: scene, input, controls: [{ run: proceed }] })
  Object.assign(scene, {
    game: { loop: { frame: 1 } }, time: { delayedCall() {} },
    input: { keyboard: { resetKeys() {} } },
  })
  ui['bindInput']()
  const dispatch = (event: KeyboardEvent) => {
    keys.action.emit('down', keys.action, event)
    input.keyboard.emit('keydown', event)
  }
  const first = { key, code, preventDefault() {} } as KeyboardEvent
  dispatch(first)
  dispatch(first) // Phaser may scan the same event again before the next frame.
  expect(state).toMatchObject({ story: 'sample', inventory: { alloy: 0 }, caravan: { arrived: true } })
  expect(save).toHaveBeenCalledOnce()
  expect(ui['overlay']).toBe('ending')
  input.keyboard.emit('keydown', { ...first, repeat: true })
  expect(proceed).not.toHaveBeenCalled()
  if (code === 'Enter' || code === 'Space') dispatch({ ...first })
  else input.keyboard.emit('keydown', { ...first, key: 'Enter', code: 'Enter' })
  expect(proceed).toHaveBeenCalledOnce()
  expect(save).toHaveBeenCalledOnce()
})

it('only lets the same keyboard confirmation activate a field prompt while Interact is held', () => {
  const { scene, ui, keys, state, save } = packScene()
  Object.assign(scene, { game: { loop: { frame: 1 } } })
  Object.assign(state, { x: 792, y: 552, plot: 'tilled' })
  state.inventory.seed = 2
  const action = fieldAction(state, undefined, { type: 'crop', x: 49, y: 33 })!
  const event = { key: 'Enter', code: 'Enter', preventDefault() {} } as KeyboardEvent
  Object.assign(keys.action, { isDown: true, originalEvent: event })
  Object.assign(ui, { focus: 0, controls: [{ run: (source?: KeyboardEvent) => scene.perform(action.key, source) }] })
  scene.perform(action.key)
  scene.perform(action.key, { ...event })
  scene.perform('stale', event)
  expect(save).not.toHaveBeenCalled()
  ui['key'](event)
  expect(save).toHaveBeenCalledOnce()
  expect(state.plot).toBe('planted')
})

it.each([
  ['left', 'RIGHT', 39, -1, 0],
  ['up', 'LEFT', 37, 0, -1],
  ['food', 'DOWN', 40, 0, 0],
  ['action', 'UP', 38, 0, 0],
  ['right', 'RIGHT', 39, 1, 0],
  ['food', 'DOWN', 37, -1, 0],
  ['left', 'RIGHT', 68, 1, 0],
] as const)('respects %s bound to %s while holding key code %i', (action, arrow, held, x, y) => {
  const { scene } = openingCamera()
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ bindings: { [action]: arrow } }) })
  const walk = vi.fn()
  const addKeys = (codes: Record<string, number>) => Object.fromEntries(
    Object.entries(codes).map(([name, code]) => [name, Object.assign(new EventEmitter(), { isDown: code === held })]),
  )
  Object.assign(scene, { walk, input: { keyboard: { addKeys } } })
  scene.rebindInput()
  scene.update(600, 16)
  if (x || y) {
    const expected = isoInputToWorld(x, y)
    expect(walk.mock.calls[0]?.map(Math.sign)).toEqual([Math.sign(expected.x), Math.sign(expected.y)])
  } else expect(walk).not.toHaveBeenCalled()
})

it('retires an active drag when keys take over, without canceling a pending button', () => {
  const { scene } = openingCamera()
  const walk = vi.fn()
  let held = true
  const direction = { x: -1, y: 0 }
  const cancel = vi.fn(() => { direction.x = 0 })
  Object.assign(scene, {
    walk, ui: { walkDirection: direction, cancelPointer: cancel, updateHud() {} },
    keys: new Proxy({}, { get: (_, id) => ({ isDown: id === 'arrowRight' && held }) }),
  })
  scene.update(600, 16)
  expect(walk.mock.calls[0][0]).toBeGreaterThan(0)
  held = false
  scene.update(616, 16)
  expect(walk).toHaveBeenCalledTimes(1)
  held = true
  scene.update(632, 16)
  expect(cancel).toHaveBeenCalledTimes(1)
})

it.each([false, true])('restores the covered exterior before the first playable frame (cinematic: %s)', cinematic => {
  const { scene, state } = openingCamera()
  const layer = scene['exterior']
  const ui = scene['ui']
  Object.assign(ui, { coversWorld: true })
  scene['syncTitleCover']()
  expect(layer.visible).toBe(false)
  expect(layer.depthSort).toHaveBeenCalledOnce()
  Object.assign(ui, { coversWorld: false })
  scene['syncTitleCover']()
  expect(layer.visible).toBe(true)
  Object.assign(ui, { coversWorld: true })
  scene['syncTitleCover']()
  scene.startPlay(state, cinematic)
  expect(layer.visible).toBe(true)
  scene.panel(true)
  expect(layer.visible).toBe(true)
})

it.each([false, true])('resumes the current idle pose when starting during a breath (cinematic: %s)', cinematic => {
  const { scene, state } = openingCamera()
  Object.assign(scene, {
    animateActors: ColonyScene.prototype['animateActors'],
    crew: Object.fromEntries(crewOrder.map(id => [id, actor()])),
    settlers: Object.fromEntries(caravanOrder.map(id => [id, actor()])),
  })
  const texture = vi.spyOn(scene['player'], 'setTexture')
  scene.update(700, 16)
  expect(texture).toHaveBeenLastCalledWith('warden-down-4')
  texture.mockClear()
  scene.startPlay(state, cinematic)
  scene.update(750, 16)
  scene.update(800, 16)
  expect(texture.mock.calls).toEqual([['warden-down-0'], ['warden-down-4']])
})

it('restores crisp world zoom after a pause spans the entire end of the opening', () => {
  const { scene, camera } = openingCamera()
  scene.panel(true)
  scene.update(2000, 16)
  scene.panel(false)
  scene.update(2016, 16)
  expect(camera.zoom).toBe(1)
})

it('does not carry an interrupted opening into a loaded save', () => {
  const { scene, camera } = openingCamera()
  scene.startPlay(newState())
  scene.update(750, 16)
  expect(camera.zoom).toBe(1)
})

it('keeps the resized world zoom when the opening expires', () => {
  const { scene, camera, rotate } = openingCamera()
  rotate()
  scene.update(1510, 16)
  expect(camera.zoom).toBe(2)
})

it('lets the photo controls take over during the opening without restoring a cinematic frame on exit', () => {
  const { scene, camera } = openingCamera()
  scene.photo(true)
  scene.photoFrame('in')
  scene.update(1000, 16)
  expect(camera.zoom).toBeCloseTo(1.2)
  scene.photo(false)
  expect(camera.zoom).toBe(1)
})

it('rebases photo zoom and pan on rotation and returns to the resized player view', () => {
  const { scene, state, camera, rotate } = openingCamera()
  scene.update(1510, 16)
  scene.photo(true)
  scene.photoFrame('in')
  scene.photoPanFrame('right')
  rotate()
  expect(camera.zoom).toBeCloseTo(2.4)
  const iso = toIso(state.x, state.y)
  expect(camera.midPoint).toEqual({ x: iso.x + 24, y: iso.y })
  scene.photo(false)
  expect(camera.zoom).toBe(2)
  expect(camera.midPoint).toEqual({ x: iso.x, y: iso.y })
})

it('restores the fitted room instead of the previous landscape photo after rotation', () => {
  const { scene, camera, rotate } = openingCamera()
  Object.assign(scene, { room: { id: 'lantern' } })
  scene['resizeCamera']()
  scene.photo(true)
  scene.photoFrame('out')
  scene.photoPanFrame('up')
  rotate()
  const framed = { zoom: camera.zoom, y: camera.midPoint.y }
  scene.photo(false)
  const restored = { zoom: camera.zoom, y: camera.midPoint.y }
  scene['resizeCamera']()
  expect(restored).toEqual({ zoom: camera.zoom, y: camera.midPoint.y })
  expect(framed.zoom).toBeCloseTo(camera.zoom * .8)
  expect(framed.y).toBeCloseTo(camera.midPoint.y - 24)
})

it('updates the world view before the first photo light pass, not on every idle frame', () => {
  const { scene, camera } = openingCamera()
  scene.update(1510, 16)
  const origin = camera.scrollX
  let viewX = origin
  const frames: number[] = []
  camera.preRender.mockImplementation(() => { viewX = camera.scrollX })
  Object.assign(scene, { effects() { frames.push(viewX) } })

  scene.photo(true)
  scene.photoPanFrame('right')
  scene.update(1526, 16)
  scene.update(1542, 16)
  scene.photoFrame('reset')
  scene.update(1558, 16)

  expect(frames).toEqual([origin + 24, origin + 24, origin])
  expect(camera.preRender).toHaveBeenCalledTimes(2)
})

it('sizes the photo light mask to the framed world and restores it on exit', () => {
  const { scene, camera, rotate } = openingCamera()
  scene.update(1510, 16)
  let maskZoom = camera.zoom
  const frames: number[] = []
  Object.assign(scene, {
    lighting: { resize() { maskZoom = camera.zoom } },
    effects() { frames.push(maskZoom) },
  })

  scene.photo(true)
  scene.photoFrame('out')
  scene.update(1526, 16)
  rotate()
  scene.update(1542, 16)
  scene.photo(false)
  scene.update(1558, 16)

  expect(frames).toEqual([.8, 1.6, 2])
})

it('reuses the expedition key within a game minute without freezing moving or pulsing lights', () => {
  const { scene, state } = sceneWith()
  const key = vi.spyOn(expeditionLights, 'expeditionSignalKey')
  onTestFinished(() => { key.mockRestore() })
  state.structures.push('relay')
  const lights = scene['dynamicLights'](0)
  const pulse = scene['relayPulseLight']!.intensity
  for (let frame = 1; frame <= 8; frame++) {
    state.time += .1
    state.x += 2
    expect(scene['dynamicLights'](frame * 16)).toBe(lights)
  }
  const pIso = toIso(state.x, state.y - 4)
  expect(lights.at(-1)).toMatchObject({ x: pIso.x, y: pIso.y })
  expect(scene['relayPulseLight']!.intensity).not.toBe(pulse)
  expect(key).toHaveBeenCalledTimes(1)
  state.time += 1
  expect(scene['dynamicLights'](150)).toBe(lights)
  expect(key).toHaveBeenCalledTimes(2)
})

it.each([
  { day: 1, weather: 'aurora', speed: 90 },
  { day: 9, weather: 'stormglass', speed: 130 },
])('avoids dirtying stationary $weather bands but keeps live offsets and geometry', ({ day, speed }) => {
  const { scene, state } = sceneWith()
  Object.assign(state, { day, time: 1320 })
  let still = true, writes = 0
  const bands = [0, 1, 2].map(() => ({
    offset: 0,
    get tilePositionX() { return this.offset },
    set tilePositionX(value: number) { writes++; this.offset = value },
    setSize: vi.fn(), setPosition: vi.fn(), setVisible() {}, setAlpha() {},
  }))
  const layer = { setVisible() {} }
  Object.assign(scene, {
    auroras: bands, motionReduced: () => still, critters() {},
    rainFx: layer, rainGlow: layer, dustFx: layer, stormFx: layer, stormGlow: layer,
    critterFx: layer, critterGlow: layer,
  })
  const view = { left: 100, top: 200, width: 480, height: 270 } as Phaser.Geom.Rectangle
  const ink = {} as Phaser.GameObjects.Graphics
  const frame = (time: number) => scene['weather'](time, view, ink, ink, 1)
  frame(1000)
  expect(bands.map(b => b.offset)).toEqual([0, 31, 62])
  writes = 0
  Object.assign(view, { left: 110, top: 210, width: 512 })
  frame(1016)
  expect(bands[1].setPosition).toHaveBeenLastCalledWith(110, 236)
  expect(bands[1].setSize).toHaveBeenLastCalledWith(512, 44)
  expect(writes).toBe(0)

  still = false
  frame(1032)
  frame(1048)
  expect(bands.map(b => b.offset)).toEqual([0, 31, 62].map(x => 1048 / speed + x))
  still = true
  frame(1064)
  frame(1080)
  expect(bands.map(b => b.offset)).toEqual([0, 31, 62])
  expect(writes).toBe(9)
})

it.each([
  { day: 1, night: 'aurora', morning: 'neon-rain' },
  { day: 5, night: 'aurora', morning: 'ember-dust' },
  { day: 17, night: 'stormglass', morning: 'neon-rain' },
  { day: 41, night: 'stormglass', morning: 'ember-dust' },
  { day: 9, night: 'stormglass', morning: 'clear' },
])('switches $night bands to $morning at dawn and restores them at dusk', ({ day, night, morning }) => {
  const { scene, state } = sceneWith()
  const layer = () => ({
    visible: false, tilePositionX: 0,
    setVisible(value: boolean) { this.visible = value; return this },
    setPosition() { return this }, setTint() { return this }, setAlpha() { return this },
    setScale() { return this }, setSize() {},
  })
  const auroras = [layer(), layer(), layer()]
  const rainFx = layer(), dustFx = layer(), stormFx = layer()
  Object.assign(scene, {
    auroras, rainFx, dustFx, stormFx, motionReduced: () => true, critters() {},
    rainGlow: layer(), stormGlow: layer(), critterFx: layer(), critterGlow: layer(),
    rippleRings: Array.from({ length: 8 }, layer),
  })
  const view = { left: 100, top: 200, width: 480, height: 270 } as Phaser.Geom.Rectangle
  const ink = {} as Phaser.GameObjects.Graphics
  ink.fillStyle = () => ink
  ink.fillRect = () => ink
  function frame(time: number) {
    Object.assign(state, { day, time })
    scene['weather'](time, view, ink, ink, 1)
    return [...auroras, rainFx, dustFx, stormFx].map(layer => layer.visible)
  }
  const dark = [true, true, true, false, false, night === 'stormglass']
  const light = [false, false, false, morning === 'neon-rain', morning === 'ember-dust', false]
  expect(frame(329.9)).toEqual(dark)
  expect(frame(330)).toEqual(light)
  expect(frame(1169.9)).toEqual(light)
  expect(frame(1170)).toEqual(dark)
})

it('observes daylight, weather, cache windows and day changes at their first frame', () => {
  const { scene, state } = sceneWith()
  for (const day of [3, 4]) for (const time of [329.9, 330, 599.9, 600, 720, 840, 1020, 1170]) {
    Object.assign(state, { day, time })
    const fresh = sceneWith()
    Object.assign(fresh.state, { day, time })
    expect(scene['dynamicLights'](0)).toEqual(fresh.scene['dynamicLights'](0))
  }
  const previous = scene['dynamicLights'](0)
  state.day++
  state.calibratedDay = state.day
  expect(scene['dynamicLights'](0)).not.toBe(previous)
})

it('rechecks same-minute field actions and keeps identical light objects on an unrelated refresh', () => {
  const { scene, state } = sceneWith()
  const ink = { clear() {}, fillStyle() { return this }, fillRect() {} }
  Object.assign(scene, {
    player: actor(), playerShadow: actor(), objects: { sync() {} }, records: ink, ark: ink,
    syncCaravan() {}, bakeExpeditionArt() {}, bakeArk() {}, drawDoors() {}, syncTarget() {}, updateHud() {},
  })
  const before = scene['dynamicLights'](0)
  state.inventory.alloy = 2
  scene['refresh']()
  const unlocked = scene['dynamicLights'](0)
  expect(unlocked).not.toBe(before)
  scene['refresh']()
  expect(scene['dynamicLights'](0)).toBe(unlocked)
  state.inventory.alloy = 0
  scene['refresh']()
  expect(scene['dynamicLights'](0)).toEqual(before)
})

function expeditionDraws() {
  const { scene, state } = sceneWith()
  const draw = vi.fn()
  Object.assign(scene, { expeditionBaked: siteIds.map(() => ({ clear() {}, draw })) })
  return (sites: typeof state.sites) => {
    draw.mockClear()
    state.sites = sites
    scene['bakeExpeditionArt']()
    return draw.mock.calls.length
  }
}

it.each(['charted', 'recovered'] as const)('redraws when the %s record moves to a different site on load', status => {
  const bake = expeditionDraws()
  bake({ station: status })
  expect(bake({ yard: status })).toBeGreaterThan(0)
  expect(bake({ station: status })).toBeGreaterThan(0)
})

it('redraws changed records but ignores insertion order and repeated refreshes', () => {
  const bake = expeditionDraws()
  bake({ station: 'charted', yard: 'charted' })
  expect(bake({ station: 'charted', yard: 'recovered' })).toBeGreaterThan(0)
  expect(bake({ yard: 'recovered', station: 'charted' })).toBe(0)
  expect(bake({ yard: 'recovered', station: 'charted' })).toBe(0)
})

it('draws the commissioned footway on the live world fixtures, not the cache-only bake', () => {
  const state = newState()
  state.sites.verdantwall = 'recovered'
  state.shoreSurvey = { v: 1, stage: 'open', marks: 7 }
  const rects: number[][] = []
  const graphics = {
    clear() { rects.length = 0; return this },
    fillStyle() { return this },
    fillRect(...p: number[]) { rects.push(p); return this },
  }
  const scene = Object.create(ColonyScene.prototype) as ColonyScene
  Object.assign(scene, { s: state, doors: graphics })
  scene['drawDoors']()
  const deck = rects.filter(([x, y, w, h])=>w===16&&h===16&&x>=283*16&&x<286*16&&y>=100*16&&y<108*16)
  expect(deck).toHaveLength(21)
  state.shoreSurvey = { v: 1, stage: 'aligned', marks: 7 }
  scene['drawDoors']()
  expect(rects.some(([x, y, w, h])=>w===16&&h===16&&x>=283*16&&x<286*16&&y>=100*16&&y<108*16)).toBe(false)
})

it('scales the player contact shadow with jump height along the canonical sun vector and keeps it behind the actor', () => {
  const { scene, state } = sceneWith()
  const shadow = Object.assign(actor(), {
    sx: 1, sy: 1,
    setScale(sx: number, sy: number) { this.sx = sx; this.sy = sy; return this },
  })
  const player = actor()
  Object.assign(scene, { player, playerShadow: shadow })
  state.x = 100
  state.y = 504
  const groundIso = toIso(100, 508)
  state.time = 420 // morning: sun casts shadows west
  scene['syncPlayerPosition']()
  expect(shadow.x).toBeLessThan(groundIso.x)
  expect(shadow.depth).toBe(player.depth - .5)
  state.time = 1080 // afternoon: sun casts shadows east
  scene['syncPlayerPosition']()
  const base = { x: shadow.x, y: shadow.y, sx: shadow.sx, sy: shadow.sy, alpha: shadow.alpha }
  expect(base.x).toBeGreaterThan(groundIso.x)
  scene['jumpState'].z = 28
  scene['syncPlayerPosition']()
  expect(shadow.x).toBeGreaterThan(base.x)
  expect(shadow.y).toBeGreaterThan(base.y)
  expect(shadow.sx).toBeLessThan(base.sx)
  expect(shadow.sy).toBeLessThan(base.sy)
  expect(shadow.alpha).toBeLessThan(base.alpha)
  expect(shadow.depth).toBe(player.depth - .5)
  const indoors = actor()
  const roomShadow = actor()
  Object.assign(scene, { room: { point: { x: 128, y: 146 }, player: indoors, shadow: roomShadow } })
  scene['jumpState'].z = 0
  scene['syncPlayerPosition']()
  expect(roomShadow.x).toBe(128)
})

it('paints door contact AO and canonical sun cast shadow before the live fixture silhouette', () => {
  const state = newState()
  const rects: Array<{ color: number; alpha: number; x: number; y: number; w: number; h: number }> = []
  const graphics = {
    color: 0, alpha: 1,
    clear() { rects.length = 0; return this },
    fillStyle(color: number, alpha = 1) { this.color = color; this.alpha = alpha; return this },
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ color: this.color, alpha: this.alpha, x, y, w, h })
      return this
    },
  }
  const scene = Object.create(ColonyScene.prototype) as ColonyScene
  Object.assign(scene, { s: state, doors: graphics })
  scene['drawDoors']()
  const { x, y } = exteriorDoor('lantern')
  const sun = sunShadowOffset(900)
  const ao = rects.findIndex(r => r.color === AO_COLOR && r.x === x - 8 && r.y === y + 2 && r.w === 17 && r.h === 3)
  expect(ao).toBeGreaterThanOrEqual(0)
  expect(rects[ao + 1]).toMatchObject({ color: AO_COLOR, x: x - 7 + sun.dx, y: y + 3 + sun.dy, w: 15, h: 2 })
  expect(rects.slice(ao + 2).some(r => r.w === 11 && r.h === 1)).toBe(true)
})
