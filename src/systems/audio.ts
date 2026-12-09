import { sfxr } from 'jsfxr'

export type AudioCue = 'select' | 'collect' | 'build' | 'rest' | 'signal' | 'eat' | 'train'

const preset: Record<AudioCue, string> = {
  select: 'blipSelect',
  collect: 'pickupCoin',
  build: 'powerUp',
  rest: 'powerUp',
  signal: 'laserShoot',
  eat: 'powerUp',
  train: 'powerUp',
}

const volume: Partial<Record<AudioCue, number>> = {
  select: .08,
  collect: .12,
  build: .14,
  rest: .1,
  signal: .1,
  eat: .1,
  train: .12,
}

let unlocked = false

export function unlockAudio() {
  if (unlocked) return
  unlocked = true
  cue('select')
}

export function cue(kind: AudioCue) {
  if (!unlocked) return
  try {
    sfxr.play(sfxr.generate(preset[kind], { sound_vol: volume[kind] ?? .12 }))
  } catch {
    // Audio is ornamental; browsers may still block or lack WebAudio.
  }
}
