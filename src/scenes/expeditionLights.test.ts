import { describe, expect, it } from 'vitest'
import { newState } from '../systems/state'
import { expeditionSignalLights } from './expeditionLights'

describe('expedition signal lights', () => {
  it('keeps Signal Hive dim unless the relay is calibrated for the current day', () => {
    const s = newState()
    s.day = 20
    expect(expeditionSignalLights(s).signalhive.intensity).toBeLessThan(.4)
    s.calibratedDay = 19
    expect(expeditionSignalLights(s).signalhive.intensity).toBeLessThan(.4)
    s.calibratedDay = 20
    const active = expeditionSignalLights(s).signalhive
    expect(active.intensity).toBeGreaterThan(.8)
    expect(active.radius).toBeGreaterThan(45)
    expect(active.color).toBe(0xa9a8ef)
  })

  it('keeps Sporeloom dim except during local neon rain', () => {
    const dry = newState()
    dry.day = 5
    dry.time = 12 * 60
    expect(expeditionSignalLights(dry).sporeloom.intensity).toBeLessThan(.35)

    const rain = newState()
    rain.day = 2
    rain.time = 12 * 60
    const active = expeditionSignalLights(rain).sporeloom
    expect(active.intensity).toBeGreaterThan(.8)
    expect(active.radius).toBeGreaterThan(45)
    expect(active.color).toBe(0xa9dfa5)
  })

})
