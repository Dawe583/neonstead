/**
 * Panel-facing audio bridge.
 *
 * The settings UI works in normalized 0..1 slider values and must not import
 * the concrete GameAudio class. The real GameAudio (src/systems/audio.ts)
 * exposes 0..100 setters named setVolume / setMusicVolume / setEffectsVolume,
 * so the orchestrator can pass `createAudioBridge(gameAudio)` to
 * <SettingsPanel audio={...} />. A plain object with the three 0..1 methods
 * works too (tests use a spy).
 */
import { clampVolume } from './settingsViewModel'

export interface SystemAudioBridge {
  /** Master channel, normalized 0..1. */
  setMaster(value01: number): void
  /** Music channel, normalized 0..1. */
  setMusic(value01: number): void
  /** Sound-effects channel, normalized 0..1. */
  setSfx(value01: number): void
}

/** Structural subset of the real GameAudio volume API (0..100). */
export interface GameAudioVolumeLike {
  setVolume(volume100: number): unknown
  setMusicVolume(volume100: number): unknown
  setEffectsVolume(volume100: number): unknown
}

export function createAudioBridge(audio: GameAudioVolumeLike): SystemAudioBridge {
  const to100 = (value01: number) => clampVolume((Number(value01) || 0) * 100, 0)
  return {
    setMaster: value01 => audio.setVolume(to100(value01)),
    setMusic: value01 => audio.setMusicVolume(to100(value01)),
    setSfx: value01 => audio.setEffectsVolume(to100(value01)),
  }
}
