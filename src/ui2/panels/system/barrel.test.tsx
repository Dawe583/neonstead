// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import * as System from './index'

describe('system panels barrel', () => {
  it('exports panels, the audio adapter and the view model', () => {
    for (const name of [
      'SettingsPanel',
      'SaveSlotsPanel',
      'createAudioBridge',
      'normalizeSettings',
      'captureBinding',
      'describeSlot',
      'describeAutosave',
      'clampHudScale',
      'motionToUi',
      'portableErrorText',
    ] as const) {
      expect(System[name], `missing export ${name}`).toBeTruthy()
    }
  })

  it('audio bridge maps normalized 0..1 values to the 0..100 GameAudio API', () => {
    const calls: Array<[string, number]> = []
    const bridge = System.createAudioBridge({
      setVolume: v => calls.push(['master', v]),
      setMusicVolume: v => calls.push(['music', v]),
      setEffectsVolume: v => calls.push(['sfx', v]),
    })
    bridge.setMaster(0.5)
    bridge.setMusic(0.2)
    bridge.setSfx(1)
    expect(calls).toEqual([
      ['master', 50],
      ['music', 20],
      ['sfx', 100],
    ])
  })
})
