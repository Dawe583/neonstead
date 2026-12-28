import { describe, expect, it } from 'vitest'
import { newState } from '../systems/state'
import { weatherAt } from '../systems/weather'
import { sunRimDirection, sunShadowOffset } from './depth'
import { MAX_HALO_RX, MAX_HALO_RY, MAX_BOUNCE_ALPHA } from './d275/rim'
import {
  expeditionLightBounce, expeditionSignalKey, expeditionSignalLights,
  EXPEDITION_LIGHT_SUN_MINUTES, MAX_EXPEDITION_INTENSITY, MAX_EXPEDITION_RADIUS,
  withExpeditionLightDepth,
} from './expeditionLights'

describe('expedition signal lights', () => {
  it('marks only maintained or strong expedition signals as readable daylight glows', () => {
    const s = newState()
    s.day = 10
    s.time = 15 * 60
    expect(expeditionSignalLights(s).solarspur.daytime).toBe(false)
    s.outerTriadDay = 8
    s.frontierSynergy.solarspur = 10
    expect(expeditionSignalLights(s).solarspur.daytime).toBe(true)
    s.time = 8 * 60
    expect(expeditionSignalLights(s).solarspur.daytime).toBe(true)
  })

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

  it('uses a medium Signal Hive glow for maintained network links', () => {
    const s = newState()
    s.day = 20
    s.frontierTriadDay = 18
    s.frontierSynergy.signalhive = 20
    const maintained = expeditionSignalLights(s).signalhive
    expect(maintained.intensity).toBeGreaterThanOrEqual(.45)
    expect(maintained.intensity).toBeLessThan(.8)
    expect(maintained.radius).toBeGreaterThan(32)
    expect(maintained.radius).toBeLessThan(45)

    s.calibratedDay = 20
    expect(expeditionSignalLights(s).signalhive.intensity).toBeGreaterThan(.8)

    s.calibratedDay = 0
    s.frontierSynergy.signalhive = 17
    expect(expeditionSignalLights(s).signalhive.intensity).toBeLessThan(.4)
  })

  it('lights Sunspire strongly only during first light', () => {
    const s = newState()
    s.day = 10
    s.time = 15 * 60
    expect(expeditionSignalLights(s).solarspur.intensity).toBeLessThan(.35)

    s.time = 8 * 60
    const active = expeditionSignalLights(s).solarspur
    expect(active.intensity).toBeGreaterThan(.78)
    expect(active.radius).toBeGreaterThan(44)
    expect(active.color).toBe(0xf2cf7a)
  })

  it('uses a medium Sunspire glow for maintained outer network links', () => {
    const s = newState()
    s.day = 10
    s.time = 15 * 60
    s.outerTriadDay = 8
    s.frontierSynergy.solarspur = 10
    const maintained = expeditionSignalLights(s).solarspur
    expect(maintained.intensity).toBeGreaterThanOrEqual(.44)
    expect(maintained.intensity).toBeLessThan(.78)
    expect(maintained.radius).toBeGreaterThan(30)
    expect(maintained.radius).toBeLessThan(44)

    s.time = 8 * 60
    expect(expeditionSignalLights(s).solarspur.intensity).toBeGreaterThan(.78)

    s.time = 15 * 60
    s.frontierSynergy.solarspur = 7
    expect(expeditionSignalLights(s).solarspur.intensity).toBeLessThan(.35)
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


  it('uses a medium Sporeloom glow for maintained network links', () => {
    const s = newState()
    s.day = 5
    s.time = 12 * 60
    s.frontierTriadDay = 3
    s.frontierSynergy.sporeloom = 5
    const maintained = expeditionSignalLights(s).sporeloom
    expect(weatherAt('canopy', s.day, s.time).kind).toBe('clear')
    expect(maintained.intensity).toBeGreaterThanOrEqual(.45)
    expect(maintained.intensity).toBeLessThan(.8)
    expect(maintained.radius).toBeGreaterThan(34)
    expect(maintained.radius).toBeLessThan(45)

    s.day = 2
    s.frontierSynergy.sporeloom = 2
    expect(expeditionSignalLights(s).sporeloom.intensity).toBeGreaterThan(.8)

    s.day = 5
    s.frontierSynergy.sporeloom = 2
    expect(expeditionSignalLights(s).sporeloom.intensity).toBeLessThan(.35)
  })

  it('lights Rootvault strongly after the irrigation sequence is mastered', () => {
    const s = newState()
    s.day = 10
    s.sites.rootvault = 'charted'
    expect(expeditionSignalLights(s).rootvault.intensity).toBeLessThan(.35)

    s.sites.rootvault = 'recovered'
    const active = expeditionSignalLights(s).rootvault
    expect(active.intensity).toBeGreaterThan(.76)
    expect(active.radius).toBeGreaterThan(43)
    expect(active.color).toBe(0x8ed0a2)
  })

  it('uses a medium Rootvault glow for maintained outer network links', () => {
    const s = newState()
    s.day = 10
    s.sites.rootvault = 'charted'
    s.outerTriadDay = 8
    s.frontierSynergy.rootvault = 10
    const maintained = expeditionSignalLights(s).rootvault
    expect(maintained.intensity).toBeGreaterThanOrEqual(.43)
    expect(maintained.intensity).toBeLessThan(.76)
    expect(maintained.radius).toBeGreaterThan(31)
    expect(maintained.radius).toBeLessThan(43)

    s.sites.rootvault = 'recovered'
    expect(expeditionSignalLights(s).rootvault.intensity).toBeGreaterThan(.76)

    s.sites.rootvault = 'charted'
    s.frontierSynergy.rootvault = 7
    expect(expeditionSignalLights(s).rootvault.intensity).toBeLessThan(.35)
  })

  it('keeps Tidewell dim except beneath charged coastal skies', () => {
    const clear = newState()
    clear.day = 13
    clear.time = 22 * 60
    expect(expeditionSignalLights(clear).tidewell.intensity).toBeLessThan(.35)

    for (const [day, kind] of [[4, 'aurora'], [10, 'stormglass']] as const) {
      const charged = newState()
      charged.day = day
      charged.time = 22 * 60
      const active = expeditionSignalLights(charged).tidewell
      expect(weatherAt('coast', charged.day, charged.time).kind).toBe(kind)
      expect(active.intensity).toBeGreaterThan(.82)
      expect(active.radius).toBeGreaterThan(46)
      expect(active.color).toBe(0x91c8ef)
    }
  })

  it('lights Reeflight strongly only during nighttime green flashes', () => {
    const s = newState()
    s.day = 10
    s.time = 12 * 60
    expect(expeditionSignalLights(s).reefpost.intensity).toBeLessThan(.35)

    s.time = 21 * 60
    const active = expeditionSignalLights(s).reefpost
    expect(active.intensity).toBeGreaterThan(.8)
    expect(active.radius).toBeGreaterThan(45)
    expect(active.color).toBe(0x7fd6dc)
  })

  it('uses a medium Reeflight glow for maintained outer network links', () => {
    const s = newState()
    s.day = 10
    s.time = 12 * 60
    s.outerTriadDay = 8
    s.frontierSynergy.reefpost = 10
    const maintained = expeditionSignalLights(s).reefpost
    expect(maintained.intensity).toBeGreaterThanOrEqual(.45)
    expect(maintained.intensity).toBeLessThan(.8)
    expect(maintained.radius).toBeGreaterThan(32)
    expect(maintained.radius).toBeLessThan(45)

    s.time = 21 * 60
    expect(expeditionSignalLights(s).reefpost.intensity).toBeGreaterThan(.8)

    s.time = 12 * 60
    s.frontierSynergy.reefpost = 7
    expect(expeditionSignalLights(s).reefpost.intensity).toBeLessThan(.35)
  })

  it('lights the Dustglass Heliograph only while first light crosses ember dust', () => {
    let dustyDay = 0
    for (let day = 1; day <= 60; day++) {
      if (weatherAt('dunes', day, 8 * 60).kind === 'ember-dust') {
        dustyDay = day
        break
      }
    }
    expect(dustyDay).toBeGreaterThan(0)

    const s = newState()
    s.day = dustyDay
    s.time = 8 * 60
    expect(expeditionSignalKey(s).split('|')[5]).toBe('ember-dust')
    const active = expeditionSignalLights(s).heliograph
    expect(active.intensity).toBeGreaterThan(.8)
    expect(active.radius).toBeGreaterThan(44)
    expect(active.color).toBe(0xe9a66f)
    expect(active.pulse).toBe(8)

    s.time = 13 * 60
    expect(expeditionSignalLights(s).heliograph.intensity).toBeLessThan(.35)
    expect(expeditionSignalLights(s).heliograph.pulse).toBeUndefined()

    let clearDay = 0
    for (let day = 1; day <= 60; day++) {
      if (weatherAt('dunes', day, 8 * 60).kind !== 'ember-dust') {
        clearDay = day
        break
      }
    }
    s.day = clearDay
    s.time = 8 * 60
    expect(expeditionSignalLights(s).heliograph.intensity).toBeLessThan(.35)
  })

  it('lights the Bloomvault only while both charged crops remain alive', () => {
    const s = newState()
    expect(expeditionSignalLights(s).bloomvault.intensity).toBeLessThan(.35)
    const inactiveKey = expeditionSignalKey(s)

    s.nurseryPaired = true
    expect(expeditionSignalLights(s).bloomvault.intensity).toBeLessThan(.35)
    s.nurseryPaired = false
    s.plotPaired = true
    expect(expeditionSignalLights(s).bloomvault.intensity).toBeLessThan(.35)
    expect(expeditionSignalKey(s)).not.toBe(inactiveKey)

    s.nurseryPaired = true
    const active = expeditionSignalLights(s).bloomvault
    expect(active.intensity).toBeGreaterThan(.78)
    expect(active.radius).toBeGreaterThan(43)
    expect(active.color).toBe(0xa9dfa5)
    expect(active.pulse).toBe(9)
  })

  it('synchronizes maintained glows only when a complete triad resonates', () => {
    const s = newState()
    s.day = 10
    s.time = 12 * 60
    s.frontierTriadDay = 9
    s.frontierSynergy.signalhive = 10
    s.frontierSynergy.sporeloom = 10
    const before = expeditionSignalLights(s).signalhive
    expect(before.pulse).toBeUndefined()

    s.frontierSynergy.tidewell = 10
    const lights = expeditionSignalLights(s)
    expect(lights.signalhive.pulse).toBe(7)
    expect(lights.sporeloom.pulse).toBe(7)
    expect(lights.tidewell.pulse).toBe(7)
    expect(lights.signalhive.radius).toBe(before.radius + 3)
    expect(lights.signalhive.intensity).toBeCloseTo(before.intensity + .04)
    expect(lights.signalhive.intensity).toBeLessThan(1)

    s.frontierSynergy.tidewell = 7
    expect(expeditionSignalLights(s).signalhive.pulse).toBeUndefined()

    s.outerTriadDay = 9
    s.frontierSynergy.solarspur = 10
    s.frontierSynergy.rootvault = 10
    s.frontierSynergy.reefpost = 10
    const outer = expeditionSignalLights(s)
    expect(outer.solarspur.pulse).toBe(7)
    expect(outer.rootvault.pulse).toBe(7)
    expect(outer.reefpost.pulse).toBe(7)
  })

  it('uses a medium Tidewell glow for maintained network links', () => {
    const s = newState()
    s.day = 13
    s.time = 22 * 60
    s.frontierTriadDay = 11
    s.frontierSynergy.tidewell = 13
    const maintained = expeditionSignalLights(s).tidewell
    expect(weatherAt('coast', s.day, s.time).kind).toBe('clear')
    expect(maintained.intensity).toBeGreaterThanOrEqual(.46)
    expect(maintained.intensity).toBeLessThan(.8)
    expect(maintained.radius).toBeGreaterThan(34)
    expect(maintained.radius).toBeLessThan(46)

    s.day = 4
    s.frontierSynergy.tidewell = 4
    expect(expeditionSignalLights(s).tidewell.intensity).toBeGreaterThan(.82)

    s.day = 13
    s.frontierSynergy.tidewell = 10
    expect(expeditionSignalLights(s).tidewell.intensity).toBeLessThan(.35)
  })

})

describe('2.75D expedition light depth', () => {
  it('stamps sun-coherent, bounded bounce and shadow cues on every signal light', () => {
    const s = newState()
    s.day = 10
    s.time = 8 * 60
    s.frontierTriadDay = 9
    s.frontierSynergy.signalhive = 10
    s.frontierSynergy.sporeloom = 10
    s.frontierSynergy.tidewell = 10
    const sun = sunShadowOffset(EXPEDITION_LIGHT_SUN_MINUTES)
    const rim = sunRimDirection(EXPEDITION_LIGHT_SUN_MINUTES)
    const lights = expeditionSignalLights(s)
    expect(Object.keys(lights).length).toBeGreaterThan(40)
    for (const light of Object.values(lights)) {
      expect(light.intensity).toBeLessThanOrEqual(MAX_EXPEDITION_INTENSITY)
      expect(light.radius).toBeLessThanOrEqual(MAX_EXPEDITION_RADIUS)
      expect(light.groundDx).toBeCloseTo(sun.dx, 2)
      expect(light.groundDy).toBeCloseTo(sun.dy, 2)
      expect(light.rimStrength).toBeCloseTo(rim.strength, 3)
      expect(light.bounceAlpha).toBeGreaterThanOrEqual(0)
      expect(light.bounceAlpha).toBeLessThanOrEqual(MAX_BOUNCE_ALPHA)
      expect(light.bounceRx).toBeLessThanOrEqual(MAX_HALO_RX)
      expect(light.bounceRy).toBeLessThanOrEqual(MAX_HALO_RY)
      const bounce = expeditionLightBounce(light)
      expect(bounce.alpha).toBeLessThanOrEqual(MAX_BOUNCE_ALPHA)
      expect(bounce.shadowDx).toBe(light.groundDx)
      expect(bounce.shadowDy).toBe(light.groundDy)
      expect(bounce.rimStrength).toBe(light.rimStrength)
      expect(Number.isFinite(bounce.x)).toBe(true)
      expect(Number.isFinite(bounce.y)).toBe(true)
    }
    expect(expeditionSignalLights(s)).toEqual(lights)
  })

  it('clamps non-finite and oversized light values without unbounded glow', () => {
    const clamped = withExpeditionLightDepth({ x: 0, y: 0, radius: 9999, color: 0x91c8ef, intensity: 999 })
    expect(clamped.intensity).toBe(MAX_EXPEDITION_INTENSITY)
    expect(clamped.radius).toBe(MAX_EXPEDITION_RADIUS)
    expect(clamped.bounceAlpha).toBeLessThanOrEqual(MAX_BOUNCE_ALPHA)
    expect(clamped.bounceRx).toBeLessThanOrEqual(MAX_HALO_RX)
    expect(clamped.bounceRy).toBeLessThanOrEqual(MAX_HALO_RY)

    const invalid = withExpeditionLightDepth({ x: 0, y: 0, radius: Number.NaN, color: 0x91c8ef, intensity: Number.NaN })
    expect(invalid.intensity).toBe(0)
    expect(invalid.radius).toBe(0)
    expect(invalid.bounceAlpha).toBe(0)
  })
})
