import { afterEach, expect, it, vi } from 'vitest'
import { GameAudio } from './audio'
import { loadSettings } from './settings'

function setup() {
  const notes = vi.fn()
  const storage = new Map<string, string>()
  class Context {
    static opened = 0
    constructor() { Context.opened++ }
    state = 'suspended'
    currentTime = 0
    resume() { this.state = 'running'; return Promise.resolve() }
    createGain() {
      return {
        gain: { setTargetAtTime() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
      }
    }
    createOscillator() {
      return { frequency: {}, connect: (envelope: unknown) => envelope, start: notes, stop() {} }
    }
  }
  vi.stubGlobal('AudioContext', Context)
  vi.stubGlobal('localStorage', { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage) })
  return { Context, notes }
}

afterEach(() => vi.unstubAllGlobals())

it('does not open the audio context until unlocked, then plays cues and ambient notes', async () => {
  const { Context, notes } = setup()
  const audio = new GameAudio()
  audio.play('build')
  audio.update()
  expect(Context.opened).toBe(0)
  await audio.unlock()
  expect(Context.opened).toBe(1)
  audio.play('build')
  expect(notes).toHaveBeenCalledTimes(4)
  audio.update()
  const count = notes.mock.calls.length
  expect(count).toBeGreaterThan(4)
  audio.update()
  expect(notes).toHaveBeenCalledTimes(count)
})

it('remembers music preferences without muting interaction cues', async () => {
  const { notes } = setup()
  expect(new GameAudio().toggleMusic()).toBe(false)
  const restored = new GameAudio()
  expect(restored.musicEnabled).toBe(false)
  await restored.unlock()
  restored.update()
  expect(notes).not.toHaveBeenCalled()
  restored.play('salvage')
  expect(notes).toHaveBeenCalled()
  expect(restored.toggleMusic()).toBe(true)
  expect(new GameAudio().musicEnabled).toBe(true)
})

function blockedProfile(savedMusic: 'on' | 'off') {
  const { notes } = setup()
  let denied = true
  const getItem = vi.fn((key: string) => {
    if (denied) throw new DOMException('Denied', 'SecurityError')
    return key === 'neonstead.music.v1' ? savedMusic : JSON.stringify({ volume: 60, musicVolume: 30, effectsVolume: 90 })
  })
  const setItem = vi.fn(() => { throw new DOMException('Denied', 'SecurityError') })
  vi.stubGlobal('localStorage', { getItem, setItem })
  const audio = new GameAudio()
  return { audio, notes, getItem, setItem, recover() { denied = false } }
}

it('recovers a blocked music opt-out before ambient notes without muting effects', async () => {
  const { audio, notes, getItem, setItem, recover } = blockedProfile('off')
  recover()
  await audio.unlock()
  audio.update()
  expect(notes).not.toHaveBeenCalled()
  expect(audio).toMatchObject({ musicEnabled: false, volume: 60, musicVolume: 30, effectsVolume: 90 })
  audio.play('click')
  expect(notes).toHaveBeenCalled()
  expect(getItem.mock.calls.filter(([key]) => key === 'neonstead.music.v1')).toHaveLength(2)
  expect(setItem).not.toHaveBeenCalled()
})

it('keeps an explicit pre-unlock mute when the write failed and an older On becomes readable', async () => {
  const { audio, notes, setItem, recover } = blockedProfile('on')
  expect(audio.toggleMusic()).toBe(false)
  expect(setItem).toHaveBeenCalledWith('neonstead.music.v1', 'off')
  recover()
  await audio.unlock()
  audio.update()
  expect(audio.musicEnabled).toBe(false)
  expect(notes).not.toHaveBeenCalled()
})

it('keeps music on without retrying a readable, missing preference', async () => {
  const { notes } = setup()
  const getItem = vi.spyOn(localStorage, 'getItem')
  const audio = new GameAudio()
  await audio.unlock()
  audio.update()
  expect(notes).toHaveBeenCalled()
  expect(getItem.mock.calls.filter(([key]) => key === 'neonstead.music.v1')).toHaveLength(1)
})

it('stores independent music and effects mixing levels', () => {
  setup()
  const audio = new GameAudio()
  expect(audio.setMusicVolume(35)).toBe(35)
  expect(audio.setEffectsVolume(25)).toBe(25)
  expect(loadSettings()).toMatchObject({ musicVolume: 35, effectsVolume: 25 })
  const restored = new GameAudio()
  expect(restored.musicVolume).toBe(35)
  expect(restored.effectsVolume).toBe(25)
})


it('plays the dedicated decoration cue after unlock', async () => {
  const { notes } = setup()
  const audio = new GameAudio()
  await audio.unlock()
  audio.play('decorate')
  expect(notes).toHaveBeenCalledTimes(4)
})
