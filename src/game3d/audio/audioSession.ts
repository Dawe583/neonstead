/**
 * Normalized 0..1 audio session over the real 0..100 `GameAudio` API.
 *
 * The session owns no AudioContext: it talks only to an injected audio object,
 * so it is safe to use in tests and on browsers where Web Audio is blocked.
 * Its `setMaster` / `setMusic` / `setSfx` methods match `SystemAudioBridge`
 * expected by `<SettingsPanel audio={...} />`.
 */
import type { Cue } from '../../systems/audio'
import type { Settings } from '../../systems/settings'
import type { InteractionEffect } from '../../systems/state'
import type { Weather, WeatherReport } from '../../systems/weather'
import {
  CLEAR_AMBIENCE,
  clamp01,
  effectCue,
  initialFootstepState,
  normalizeWeatherAmbience,
  stepFootsteps,
  type FootstepState,
  type WeatherAmbienceState,
} from './cues'

/** Structural subset of `GameAudio` (`src/systems/audio.ts`). */
export interface GameAudioLike {
  setVolume(volume100: number): unknown
  setMusicVolume(volume100: number): unknown
  setEffectsVolume(volume100: number): unknown
  play(cue: Cue): unknown
  unlock?(): unknown
  toggleMusic?(): unknown
  maskMusic?(reason: string, masked: boolean): unknown
  volume?: number
  musicVolume?: number
  effectsVolume?: number
}

export interface Volumes {
  /** Normalized 0..1 master channel. */
  master: number
  /** Normalized 0..1 music channel. */
  music: number
  /** Normalized 0..1 effects channel. */
  sfx: number
}

export interface AudioSession {
  setMaster(value01: number): number
  setMusic(value01: number): number
  setSfx(value01: number): number
  getVolumes(): Volumes
  setMuted(muted: boolean): number
  isMuted(): boolean
  toggleMute(): number
  unlock(): Promise<void>
  playCue(cue: Cue): void
  playEffect(effect: InteractionEffect): void
  playFootstep(moving: boolean, dt: number): Cue | null
  setWeatherAmbience(kind: Weather | WeatherReport, intensity?: number): WeatherAmbienceState
  getWeatherAmbience(): WeatherAmbienceState
  applySettings(settings: Settings): Volumes
  toggleMusic(): void
  maskMusic(reason: string, masked: boolean): void
}

const DEFAULT_MASTER = 0.8
const DEFAULT_MUSIC = 0.8
const DEFAULT_SFX = 0.9

export function toVolume100(value01: number): number {
  return Math.round(clamp01(value01) * 100)
}

export function fromVolume100(value100: unknown, fallback = 0): number {
  if (value100 === undefined || value100 === null) return fallback
  const n = typeof value100 === 'number' ? value100 : Number(value100)
  if (!Number.isFinite(n)) return 0
  return clamp01(n / 100)
}

/** Sync stored `Settings` (0..100) into a `GameAudio` object (0..100). */
export function syncSettingsToAudio(settings: Settings, audio: GameAudioLike): Volumes {
  const master = fromVolume100(settings.volume, DEFAULT_MASTER)
  const music = fromVolume100(settings.musicVolume, DEFAULT_MUSIC)
  const sfx = fromVolume100(settings.effectsVolume, DEFAULT_SFX)
  audio.setVolume(toVolume100(master))
  audio.setMusicVolume(toVolume100(music))
  audio.setEffectsVolume(toVolume100(sfx))
  return { master, music, sfx }
}

export function createAudioSession(audio: GameAudioLike): AudioSession {
  const volumes: Volumes = {
    master: fromVolume100(audio.volume, DEFAULT_MASTER),
    music: fromVolume100(audio.musicVolume, DEFAULT_MUSIC),
    sfx: fromVolume100(audio.effectsVolume, DEFAULT_SFX),
  }
  let preMuteMaster = volumes.master > 0 ? volumes.master : DEFAULT_MASTER
  let footstep: FootstepState = initialFootstepState()
  let ambience: WeatherAmbienceState = CLEAR_AMBIENCE

  const setMaster = (value01: number): number => {
    volumes.master = clamp01(value01)
    if (volumes.master > 0) preMuteMaster = volumes.master
    audio.setVolume(toVolume100(volumes.master))
    return volumes.master
  }
  const setMusic = (value01: number): number => {
    volumes.music = clamp01(value01)
    audio.setMusicVolume(toVolume100(volumes.music))
    return volumes.music
  }
  const setSfx = (value01: number): number => {
    volumes.sfx = clamp01(value01)
    audio.setEffectsVolume(toVolume100(volumes.sfx))
    return volumes.sfx
  }

  return {
    setMaster,
    setMusic,
    setSfx,
    getVolumes: () => ({ ...volumes }),
    isMuted: () => volumes.master === 0,
    setMuted: (muted: boolean) => {
      if (muted) {
        if (volumes.master > 0) preMuteMaster = volumes.master
        return setMaster(0)
      }
      return setMaster(preMuteMaster > 0 ? preMuteMaster : DEFAULT_MASTER)
    },
    toggleMute: () => (volumes.master === 0
      ? setMaster(preMuteMaster > 0 ? preMuteMaster : DEFAULT_MASTER)
      : setMaster(0)),
    async unlock() {
      try { await audio.unlock?.() } catch { /* audio is optional */ }
    },
    playCue: (cue: Cue) => { audio.play(cue) },
    playEffect: (effect: InteractionEffect) => { audio.play(effectCue(effect)) },
    playFootstep: (moving: boolean, dt: number) => {
      const result = stepFootsteps(dt, moving, footstep)
      footstep = result.state
      if (result.cue) audio.play(result.cue)
      return result.cue
    },
    setWeatherAmbience: (kind: Weather | WeatherReport, intensity?: number) => {
      ambience = normalizeWeatherAmbience(kind, intensity)
      return { ...ambience }
    },
    getWeatherAmbience: () => ({ ...ambience }),
    applySettings: (settings: Settings) => {
      const next = syncSettingsToAudio(settings, audio)
      volumes.master = next.master
      volumes.music = next.music
      volumes.sfx = next.sfx
      if (next.master > 0) preMuteMaster = next.master
      return { ...volumes }
    },
    toggleMusic: () => { audio.toggleMusic?.() },
    maskMusic: (reason: string, masked: boolean) => { audio.maskMusic?.(reason, masked) },
  }
}
