import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, it, vi } from 'vitest'
import { caravanOrder } from '../data/caravan'
import { crewOrder } from '../data/colony'
import { GameAudio } from '../systems/audio'
import { capsulePose } from '../systems/maglev'
import { newState } from '../systems/state'
import { ColonyScene } from './ColonyScene'

// Keep Phaser’s real frame generation and playback, without loading the DOM renderer.
const require = createRequire(import.meta.url)
const AnimationManager = require('phaser/src/animations/AnimationManager')
const AnimationState = require('phaser/src/animations/AnimationState')
vi.mock('phaser', () => ({ default: { Scene: class {}, Input: { Keyboard: { KeyCodes: {} } } } }))

function sceneWith(...available: string[]) {
  const state = newState()
  const scene = new ColonyScene(state, {
    walkDirection: { x: 0, y: 0 }, cancelPointer() {}, updateHud() {}, ending() {}, message() {},
  }, new GameAudio())
  const atlases = new Map(available.map(id => {
    const { frames } = JSON.parse(readFileSync(`public/assets/fx/${id}.json`, 'utf8'))
    return [`fx-${id}`, new Set<string>(frames.map((f: { filename: string }) => f.filename))]
  }))
  const textures = {
    exists: (key: string) => atlases.has(key),
    get: (key: string) => atlases.get(key),
    getFrame: (key: string, name: string) => atlases.get(key)?.has(name) ? { name } : null,
  }
  const anims = new AnimationManager({ textures, events: { once() {} } })
  anims.boot()
  Object.assign(scene, {
    textures, anims,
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

// Every call to Phaser's depth setter queues a sort, even on equal values.
function actor() {
  return {
    x: 0, y: 0, depth: 0, writes: 0, visible: true, alpha: 1, angle: 0,
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this },
    setDepth(depth: number) { this.depth = depth; this.writes++; return this },
    setVisible(value: boolean) { this.visible = value; return this },
    setAngle(angle: number) { this.angle = angle; return this },
    setAlpha(alpha: number) { this.alpha = alpha; return this },
    setTexture() { return this },
  }
}

it('moves the Warden horizontally without sorting the exterior and updates depth at the next pixel', () => {
  const { scene, state } = sceneWith()
  const player = actor()
  Object.assign(scene, { player })
  state.x = 100
  state.y = 504
  scene['syncPlayerPosition']()
  state.x += 8
  state.y += .49
  scene['syncPlayerPosition']()
  expect(player).toMatchObject({ x: 108, y: 508, depth: 508, writes: 1 })
  state.y += .02
  scene['syncPlayerPosition']()
  expect(player).toMatchObject({ y: 509, depth: 509, writes: 2 })
  const indoors = actor()
  Object.assign(scene, { room: { point: { x: 128, y: 146 }, player: indoors } })
  scene['syncPlayerPosition']()
  scene['syncPlayerPosition']()
  expect(indoors).toMatchObject({ y: 150, depth: 150, writes: 1 })
  expect(player.depth).toBe(509)
})

it('preserves capsule motion and fractional track depth without re-sorting a docked or horizontal train', () => {
  const { scene, state } = sceneWith()
  const capsule = actor(), capsuleGlow = actor()
  const view = { left: 0, top: 0, right: 2000, bottom: 700 }
  let still = false
  Object.assign(scene, { capsule, capsuleGlow, cameras: { main: { worldView: view } }, motionReduced: () => still })
  state.structures.push('maglev')
  scene['updateCapsule'](0)
  expect(capsule).toMatchObject({ x: 1608, y: 502, depth: 508 })
  expect(capsuleGlow.alpha).toBe(.3)
  scene['updateCapsule'](2000)
  scene['updateCapsule'](7000)
  expect(capsule).toMatchObject({ x: 1566, y: 502, depth: 508, writes: 1 })
  expect(capsuleGlow).toMatchObject({ alpha: .5, depth: 9200, writes: 1 })
  still = true
  scene['updateCapsule'](8000)
  expect(capsule.visible || capsuleGlow.visible).toBe(false)
  still = false
  view.right = 300
  scene['updateCapsule'](9000)
  expect(capsule.visible || capsuleGlow.visible).toBe(false)
  scene['updateCapsule'](42250)
  expect(capsule).toMatchObject({ visible: true, depth: capsulePose(42.25).y + 4, writes: 2 })
  expect(capsule.depth).toBeCloseTo(473.5)
  expect(capsuleGlow).toMatchObject({ visible: true, depth: 9200, writes: 1 })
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
  expect(actors.every(a => a.writes === 1 && a.depth === a.y)).toBe(true)
})

it('does not re-sort stationary effects when construction toggles their visibility', () => {
  const { scene, state } = sceneWith()
  const core = actor()
  Object.assign(scene, { animatedFx: { 'energy-core': core } })
  scene['syncPixelEffects']()
  expect(core.visible).toBe(false)
  state.structures.push('refinery')
  scene['syncPixelEffects']()
  expect(core).toMatchObject({ visible: true, depth: core.y + 2, writes: 1 })
})
