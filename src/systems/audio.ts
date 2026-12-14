import { loadSettings, retrySettingsRead, storeSettings } from './settings'
const MUSIC_KEY = 'neonstead.music.v1'
type Note = [pitch: number, offset: number, duration: number, volume: number, wave?: OscillatorType]

const cues = {
  start: [[48, 0, .45, .09], [60, .08, .4, .07], [64, .17, .5, .05]],
  talk: [[64, 0, .13, .05], [67, .08, .18, .04]],
  recruit: [[60, 0, .24, .09], [64, .08, .27, .07], [69, .16, .42, .06]],
  salvage: [[40, 0, .09, .1, 'triangle'], [71, .06, .15, .05], [76, .12, .25, .04]],
  build: [[36, 0, .28, .13, 'triangle'], [55, .07, .26, .09], [60, .15, .36, .08], [67, .24, .55, .06]],
  decorate: [[67, 0, .14, .06], [71, .07, .16, .05], [76, .14, .22, .045], [79, .22, .32, .035]],
  tend: [[45, 0, .11, .09, 'triangle'], [74, .06, .18, .035]],
  water: [[72, 0, .16, .07], [67, .04, .18, .055], [76, .09, .22, .04]],
  harvest: [[62, 0, .2, .085], [67, .08, .22, .07], [74, .16, .32, .05]],
  eat: [[51, 0, .11, .09, 'triangle'], [58, .1, .19, .07], [65, .15, .25, .05]],
  rest: [[64, 0, .6, .065], [60, .16, .65, .07], [53, .34, .8, .08]],
  discover: [[57, 0, .5, .06], [69, .14, .5, .05], [76, .24, .6, .05]],
  train: [[61, 0, .16, .08], [68, .09, .2, .07], [73, .18, .31, .05]],
  denied: [[53, 0, .14, .05, 'triangle'], [46, .09, .18, .045]],
  signal: [[43, 0, .55, .11], [55, .22, .65, .08], [62, .38, .65, .07], [67, .54, .8, .08], [71, .8, 1.1, .055]],
  blip: [[79, 0, .035, .014]],
  click: [[72, 0, .05, .032, 'triangle'], [76, .03, .06, .02]],
  stepLow: [[45, 0, .05, .026, 'triangle']],
  stepHigh: [[48, 0, .045, .022, 'triangle']],
  levelup: [[60, 0, .18, .08], [64, .09, .2, .07], [67, .18, .24, .07], [72, .27, .46, .06]],
  objective: [[67, 0, .28, .05], [74, .13, .42, .045]],
} satisfies Record<string, Note[]>

export type Cue = keyof typeof cues

const chords = [
  [45, 57, 60, 64, 71], [41, 53, 57, 60, 67],
  [48, 55, 60, 64, 69], [43, 55, 59, 62, 69],
]
const phrase = 3.6

function readMusic() {
  try { return localStorage.getItem(MUSIC_KEY) !== 'off' } catch { return undefined }
}

export class GameAudio {
  private musicChoice = readMusic()
  volume = loadSettings().volume
  musicVolume = loadSettings().musicVolume
  effectsVolume = loadSettings().effectsVolume
  private context?: AudioContext
  private music?: GainNode
  private effects?: GainNode
  private master?: GainNode
  private nextPhrase = 0
  private chord = 0
  private masks = new Set<string>()

  get musicEnabled() {
    return this.musicChoice ?? true
  }

  async unlock() {
    try {
      if (!this.context) {
        const settings = retrySettingsRead()
        // Retry only a blocked read. A missing key or a live toggle already has a value.
        this.musicChoice ??= readMusic()
        this.volume = settings.volume
        this.musicVolume = settings.musicVolume
        this.effectsVolume = settings.effectsVolume
        const context = new AudioContext()
        const master = context.createGain()
        master.gain.value = .52 * this.volume / 100
        master.connect(context.destination)
        this.master = master
        this.effects = context.createGain()
        this.effects.gain.value = this.effectsVolume / 100
        this.effects.connect(master)
        this.music = context.createGain()
        this.music.gain.value = this.musicEnabled ? .5 * this.musicVolume / 100 : 0
        this.music.connect(master)
        this.context = context
        this.applyMusicGain()
      }
      if (this.context.state !== 'running') await this.context.resume()
    } catch { /* audio is optional when Web Audio is unavailable */ }
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(100, Math.round(volume)))
    this.storeAudioSettings()
    if (this.master && this.context) this.master.gain.setTargetAtTime(.52 * this.volume / 100, this.context.currentTime, .05)
    return this.volume
  }

  setMusicVolume(volume: number) {
    this.musicVolume = Math.max(0, Math.min(100, Math.round(volume)))
    this.storeAudioSettings()
    this.applyMusicGain()
    return this.musicVolume
  }

  setEffectsVolume(volume: number) {
    this.effectsVolume = Math.max(0, Math.min(100, Math.round(volume)))
    this.storeAudioSettings()
    if (this.effects && this.context) this.effects.gain.setTargetAtTime(this.effectsVolume / 100, this.context.currentTime, .05)
    return this.effectsVolume
  }

  private storeAudioSettings() {
    storeSettings({
      ...loadSettings(),
      volume: this.volume,
      musicVolume: this.musicVolume,
      effectsVolume: this.effectsVolume,
    })
  }

  toggleMusic() {
    this.musicChoice = !this.musicEnabled
    try { localStorage.setItem(MUSIC_KEY, this.musicEnabled ? 'on' : 'off') } catch { /* storage unavailable */ }
    this.applyMusicGain()
    return this.musicEnabled
  }

  maskMusic(reason: string, masked: boolean) {
    if (masked) this.masks.add(reason)
    else this.masks.delete(reason)
    this.applyMusicGain()
  }

  private applyMusicGain() {
    if (!this.context || !this.music) return
    this.music.gain.setTargetAtTime(this.musicEnabled && !this.masks.size ? .5 * this.musicVolume / 100 : 0, this.context.currentTime, .09)
  }

  private note(out: GainNode, start: number, n: Note, attack = .015) {
    const context = this.context!
    const [pitch, offset, duration, volume, wave = 'sine'] = n
    const at = start + offset
    const osc = context.createOscillator()
    const envelope = context.createGain()
    osc.type = wave
    osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12)
    envelope.gain.setValueAtTime(.0001, at)
    envelope.gain.exponentialRampToValueAtTime(volume, at + attack)
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration)
    osc.connect(envelope).connect(out)
    osc.onended = () => { osc.disconnect(); envelope.disconnect() }
    osc.start(at)
    osc.stop(at + duration)
  }

  play(cue: Cue) {
    if (this.context?.state !== 'running' || !this.effects) return
    const start = this.context.currentTime + .012
    for (const note of cues[cue]) this.note(this.effects, start, note)
  }

  update() {
    if (!this.musicEnabled || this.masks.size || this.context?.state !== 'running' || !this.music) return
    const time = this.context.currentTime
    if (time + .09 < this.nextPhrase) return
    const start = Math.max(this.nextPhrase, time + .03)
    const [bass, root, third, fifth, color] = chords[this.chord]
    this.note(this.music, start, [bass, 0, phrase + .3, .13], .42)
    for (const pitch of [root, third, fifth]) this.note(this.music, start, [pitch, 0, phrase + .5, .045, 'triangle'], .75)
    this.note(this.music, start, [fifth + 12, .68, 1.65, .035], .09)
    this.note(this.music, start, [color + 12, 2.21, 1.55, .03], .12)
    this.chord = (this.chord + 1) % chords.length
    this.nextPhrase = start + phrase
  }
}
