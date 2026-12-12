import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, it, vi } from 'vitest'
import { GameAudio } from '../systems/audio'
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
