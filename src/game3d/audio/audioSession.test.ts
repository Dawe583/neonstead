import { describe, expect, it, vi } from 'vitest'
import type { Cue } from '../../systems/audio'
import { loadSettings } from '../../systems/settings'
import { INTERACTION_EFFECTS, effectCue } from './cues'
import {
  createAudioSession,
  fromVolume100,
  syncSettingsToAudio,
  toVolume100,
  type GameAudioLike,
} from './audioSession'

function mockAudio(initial: Partial<GameAudioLike> = {}) {
  const calls: { method: string; arg?: unknown }[] = []
  const audio = {
    calls,
    volume: 80,
    musicVolume: 80,
    effectsVolume: 90,
    setVolume(v: number) { calls.push({ method: 'setVolume', arg: v }); this.volume = v },
    setMusicVolume(v: number) { calls.push({ method: 'setMusicVolume', arg: v }); this.musicVolume = v },
    setEffectsVolume(v: number) { calls.push({ method: 'setEffectsVolume', arg: v }); this.effectsVolume = v },
    play(cue: Cue) { calls.push({ method: 'play', arg: cue }) },
    unlock: vi.fn(async () => { calls.push({ method: 'unlock' }) }),
    toggleMusic() { calls.push({ method: 'toggleMusic' }) },
    maskMusic(reason: string, masked: boolean) { calls.push({ method: 'maskMusic', arg: [reason, masked] }) },
    ...initial,
  }
  return audio
}

describe('audio session (W08)', () => {
  it('normalizes 0..1 <-> 0..100 with clamping and invalid-value safety', () => {
    expect(toVolume100(0.8)).toBe(80)
    expect(toVolume100(-1)).toBe(0)
    expect(toVolume100(5)).toBe(100)
    expect(toVolume100(Number.NaN)).toBe(0)
    expect(fromVolume100(42)).toBeCloseTo(0.42, 10)
    expect(fromVolume100(undefined, 0.8)).toBe(0.8)
    expect(fromVolume100('bad')).toBe(0)
    expect(fromVolume100(120)).toBe(1)
  })

  it('reads initial 0..100 audio volumes and writes normalized setter values', () => {
    const audio = mockAudio({ volume: 60, musicVolume: 35, effectsVolume: 100 })
    const session = createAudioSession(audio)
    expect(session.getVolumes()).toEqual({ master: 0.6, music: 0.35, sfx: 1 })
    expect(session.setMaster(0.25)).toBe(0.25)
    expect(session.setMusic(-1)).toBe(0)
    expect(session.setSfx(1.7)).toBe(1)
    expect(audio.calls).toEqual([
      { method: 'setVolume', arg: 25 },
      { method: 'setMusicVolume', arg: 0 },
      { method: 'setEffectsVolume', arg: 100 },
    ])
  })

  it('mutes and unmutes back to the pre-mute master volume', async () => {
    const audio = mockAudio()
    const session = createAudioSession(audio)
    expect(session.isMuted()).toBe(false)
    expect(session.setMuted(true)).toBe(0)
    expect(audio.volume).toBe(0)
    expect(session.isMuted()).toBe(true)
    expect(session.setMuted(false)).toBeCloseTo(0.8, 10)
    expect(session.toggleMute()).toBe(0)
    expect(session.toggleMute()).toBeCloseTo(0.8, 10)
    await expect(session.unlock()).resolves.toBeUndefined()
    expect(audio.unlock).toHaveBeenCalledTimes(1)
  })

  it('tolerates unlock rejection and missing optional methods', async () => {
    const audio: GameAudioLike = {
      setVolume() {}, setMusicVolume() {}, setEffectsVolume() {}, play() {},
      unlock() { return Promise.reject(new Error('blocked')) },
    }
    const session = createAudioSession(audio)
    await expect(session.unlock()).resolves.toBeUndefined()
    expect(() => session.toggleMusic()).not.toThrow()
    expect(() => session.maskMusic('dialogue', true)).not.toThrow()
  })

  it.each(INTERACTION_EFFECTS)('plays the real cue for interaction effect %s', effect => {
    const audio = mockAudio()
    const session = createAudioSession(audio)
    session.playEffect(effect)
    expect(audio.calls.at(-1)).toEqual({ method: 'play', arg: effectCue(effect) })
  })

  it('plays explicit cues, footsteps and settings volumes', () => {
    const audio = mockAudio()
    const session = createAudioSession(audio)
    session.playCue('levelup')
    expect(audio.calls.at(-1)).toEqual({ method: 'play', arg: 'levelup' })
    expect(session.playFootstep(false, 0.2)).toBeNull()
    expect(session.playFootstep(true, 0.2)).toBe('stepLow')
    expect(audio.calls.at(-1)).toEqual({ method: 'play', arg: 'stepLow' })

    const settings = { ...loadSettings(), volume: 45, musicVolume: 0, effectsVolume: 70 }
    const volumes = session.applySettings(settings)
    expect(volumes).toEqual({ master: 0.45, music: 0, sfx: 0.7 })
    expect(audio.calls).toContainEqual({ method: 'setVolume', arg: 45 })
    expect(syncSettingsToAudio(settings, audio)).toEqual(volumes)
    session.toggleMusic()
    session.maskMusic('menu', true)
    expect(audio.calls.at(-1)).toEqual({ method: 'maskMusic', arg: ['menu', true] })
  })

  it('tracks weather ambience intent from kind or report', () => {
    const session = createAudioSession(mockAudio())
    expect(session.getWeatherAmbience().level).toBe(0)
    expect(session.setWeatherAmbience('stormglass', 0.8).kind).toBe('stormglass')
    expect(session.getWeatherAmbience().level).toBeGreaterThan(0.6)
    const report = session.setWeatherAmbience({ kind: 'neon-rain', intensity: 0.4, label: 'Neon rain' })
    expect(report).toEqual(session.getWeatherAmbience())
    expect(report.intensity).toBe(0.4)
    expect(report.level).toBeLessThan(0.3)
  })

  it('never emits an invalid Cue', () => {
    const audio = mockAudio()
    const session = createAudioSession(audio)
    for (const effect of INTERACTION_EFFECTS) session.playEffect(effect)
    expect(audio.calls.filter(c => c.method === 'play').map(c => c.arg as Cue))
      .toEqual(INTERACTION_EFFECTS)
  })
})
