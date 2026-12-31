import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import type { WorldSnapshot } from '../contracts'
import {
  auroraStrength,
  celestialScreen,
  dayFactor,
  isWeather,
  keyLightDirection,
  skyKeyframes,
  sunElevation,
  weatherLighting,
  WEATHER_KINDS,
} from './skyMath'
import { SkyDome, type SkyDomeFrame } from './SkyDome'
import { LightingRig } from './LightingRig'
import { createEnvironmentLayer } from './environmentLayer'
import * as environmentBarrel from './index'

const GOLDEN_MINUTES = 17 * 60 + 20 // 17:20
const MORNING_MINUTES = 8 * 60 // 08:00
const MIDNIGHT_MINUTES = 0

function colorR(hex: number): number {
  return (hex >> 16) & 0xff
}
function colorG(hex: number): number {
  return (hex >> 8) & 0xff
}
function colorB(hex: number): number {
  return hex & 0xff
}

function skyFrame(overrides: Partial<SkyDomeFrame> = {}): SkyDomeFrame {
  return {
    timeMinutes: 12 * 60,
    dayFactor: 1,
    topColor: 0x6fa3d6,
    horizonColor: 0xf3cfa6,
    sunColor: 0xfff4e0,
    weather: 'clear',
    intensity: 0.7,
    dt: 0.016,
    ...overrides,
  }
}

describe('skyMath clock + day factor', () => {
  it('is full day at 08:00 and solar noon', () => {
    expect(dayFactor(MORNING_MINUTES)).toBeGreaterThan(0.99)
    expect(dayFactor(12 * 60 + 30)).toBe(1)
  })

  it('is deep night at 00:00, 03:00 and 22:00', () => {
    expect(dayFactor(MIDNIGHT_MINUTES)).toBe(0)
    expect(dayFactor(3 * 60)).toBe(0)
    expect(dayFactor(22 * 60)).toBe(0)
  })

  it('stays in daylight at the 17:20 golden hour', () => {
    expect(dayFactor(GOLDEN_MINUTES)).toBeGreaterThan(0.9)
  })

  it('wraps minutes past one day identically', () => {
    expect(dayFactor(MORNING_MINUTES + 1440)).toBe(dayFactor(MORNING_MINUTES))
    expect(sunElevation(GOLDEN_MINUTES + 2880)).toBeCloseTo(sunElevation(GOLDEN_MINUTES), 10)
  })

  it('gives a high noon sun, negative midnight sun and a low golden sun', () => {
    expect(sunElevation(12 * 60 + 30)).toBeGreaterThan(0.8)
    expect(sunElevation(MIDNIGHT_MINUTES)).toBeLessThan(0)
    const goldenElevation = sunElevation(GOLDEN_MINUTES)
    expect(goldenElevation).toBeGreaterThan(0)
    expect(goldenElevation).toBeLessThan(0.6)
  })
})

describe('skyKeyframes', () => {
  it('produces a warm high-red sun at 17:20 golden hour', () => {
    const kf = skyKeyframes(GOLDEN_MINUTES)
    expect(colorR(kf.sunColor)).toBeGreaterThanOrEqual(235)
    expect(colorR(kf.sunColor) - colorB(kf.sunColor)).toBeGreaterThan(50)
    expect(colorR(kf.horizon)).toBeGreaterThan(220)
    expect(colorR(kf.horizon) - colorB(kf.horizon)).toBeGreaterThan(40)
  })

  it('produces a neutral bright morning at 08:00', () => {
    const kf = skyKeyframes(MORNING_MINUTES)
    expect(colorR(kf.sunColor)).toBeGreaterThan(235)
    expect(colorB(kf.sunColor)).toBeGreaterThan(185)
    expect(kf.sunIntensity).toBeGreaterThan(2)
  })

  it('keeps night intensities above the readability floor', () => {
    const kf = skyKeyframes(MIDNIGHT_MINUTES)
    expect(dayFactor(MIDNIGHT_MINUTES)).toBe(0)
    expect(kf.sunIntensity).toBeGreaterThanOrEqual(0.35)
    expect(kf.hemiIntensity).toBeGreaterThanOrEqual(0.5)
    expect(kf.ambientIntensity).toBeGreaterThanOrEqual(0.45)
    // Moon key is cool, not warm.
    expect(colorB(kf.sunColor)).toBeGreaterThan(colorR(kf.sunColor))
  })

  it('stays finite and bounded across the whole day', () => {
    for (let t = 0; t < 1440; t += 30) {
      const kf = skyKeyframes(t)
      for (const hex of [kf.top, kf.horizon, kf.fog, kf.sunColor]) {
        expect(Number.isInteger(hex)).toBe(true)
        expect(hex).toBeGreaterThanOrEqual(0)
        expect(hex).toBeLessThanOrEqual(0xffffff)
      }
      for (const value of [kf.sunIntensity, kf.hemiIntensity, kf.ambientIntensity]) {
        expect(Number.isFinite(value)).toBe(true)
        expect(value).toBeGreaterThan(0)
        expect(value).toBeLessThan(4)
      }
    }
  })
})

describe('weatherLighting', () => {
  it('keeps all five kinds finite, positive and bounded at every intensity', () => {
    for (const kind of WEATHER_KINDS) {
      for (const intensity of [0, 0.45, 0.75, 1]) {
        const w = weatherLighting(kind, intensity)
        expect(Number.isFinite(w.sunMul)).toBe(true)
        expect(Number.isFinite(w.ambientMul)).toBe(true)
        expect(Number.isFinite(w.fogNear)).toBe(true)
        expect(Number.isFinite(w.fogFar)).toBe(true)
        expect(Number.isFinite(w.exposure)).toBe(true)
        expect(w.sunMul).toBeGreaterThanOrEqual(0.2)
        expect(w.sunMul).toBeLessThanOrEqual(1.1)
        expect(w.ambientMul).toBeGreaterThanOrEqual(0.9)
        expect(w.ambientMul).toBeLessThanOrEqual(1.5)
        expect(w.fogNear).toBeGreaterThanOrEqual(8)
        expect(w.fogNear).toBeLessThanOrEqual(120)
        expect(w.fogFar).toBeGreaterThanOrEqual(40)
        expect(w.fogFar).toBeLessThanOrEqual(280)
        expect(w.fogNear).toBeLessThan(w.fogFar)
        expect(w.exposure).toBeGreaterThanOrEqual(0.8)
        expect(w.exposure).toBeLessThanOrEqual(1.4)
        if (w.fogColor !== undefined) {
          expect(w.fogColor).toBeGreaterThanOrEqual(0)
          expect(w.fogColor).toBeLessThanOrEqual(0xffffff)
        }
      }
    }
  })

  it('uses neutral multipliers for clear weather', () => {
    const clear = weatherLighting('clear', 0)
    expect(clear.sunMul).toBe(1)
    expect(clear.ambientMul).toBe(1)
    expect(clear.fogColor).toBeUndefined()
  })

  it('gates aurora strength to aurora/stormglass only', () => {
    for (const intensity of [0, 0.5, 1]) {
      expect(auroraStrength('clear', intensity)).toBe(0)
      expect(auroraStrength('neon-rain', intensity)).toBe(0)
      expect(auroraStrength('ember-dust', intensity)).toBe(0)
      expect(auroraStrength('aurora', intensity)).toBeGreaterThan(0)
      expect(auroraStrength('stormglass', intensity)).toBeGreaterThan(0)
      expect(auroraStrength('aurora', intensity)).toBeLessThanOrEqual(1)
      expect(auroraStrength('stormglass', intensity)).toBeLessThanOrEqual(1)
    }
  })

  it('recognizes the Weather union and rejects unknown strings', () => {
    for (const kind of WEATHER_KINDS) expect(isWeather(kind)).toBe(true)
    expect(isWeather('snow')).toBe(false)
    expect(isWeather(undefined)).toBe(false)
  })
})

describe('keyLightDirection', () => {
  it('is a normalized above-horizon vector at all sampled times', () => {
    for (let t = 0; t < 1440; t += 45) {
      const d = keyLightDirection(t)
      const len = Math.hypot(d.x, d.y, d.z)
      expect(len).toBeCloseTo(1, 5)
      expect(d.y).toBeGreaterThan(0)
      expect([d.x, d.y, d.z].every(Number.isFinite)).toBe(true)
    }
  })

  it('comes from the west and stays low at 17:20 for long eastward shadows', () => {
    const d = keyLightDirection(GOLDEN_MINUTES)
    expect(d.x).toBeLessThan(-0.8)
    expect(d.y).toBeLessThan(0.45)
  })

  it('sits in the north at 08:00 (shadows fall south toward the camera)', () => {
    const d = keyLightDirection(MORNING_MINUTES)
    expect(d.z).toBeLessThan(-0.8)
  })
})

describe('celestialScreen', () => {
  it('fades the sun out at night and the moon out at day', () => {
    const noon = celestialScreen(12 * 60 + 30)
    const midnight = celestialScreen(MIDNIGHT_MINUTES)
    expect(noon.sunOpacity).toBe(1)
    expect(noon.moonOpacity).toBe(0)
    expect(midnight.sunOpacity).toBe(0)
    expect(midnight.moonOpacity).toBe(1)
  })

  it('keeps screen offsets inside the ortho half-frustum range', () => {
    for (let t = 0; t < 1440; t += 20) {
      const p = celestialScreen(t)
      for (const h of [p.sunH, p.moonH]) expect(Math.abs(h)).toBeLessThanOrEqual(1.3)
      for (const v of [p.sunV, p.moonV]) {
        expect(v).toBeGreaterThan(0.4)
        expect(v).toBeLessThan(1)
      }
    }
  })
})

describe('SkyDome (no WebGL)', () => {
  it('constructs the full sky graph without a DOM/canvas', () => {
    const sky = new SkyDome()
    expect(sky.group).toBeInstanceOf(THREE.Group)
    expect(sky.dome).toBeInstanceOf(THREE.Mesh)
    expect(sky.stars).toBeInstanceOf(THREE.Points)
    expect(sky.sun).toBeInstanceOf(THREE.Sprite)
    expect(sky.moon).toBeInstanceOf(THREE.Sprite)
    expect(sky.auroraGroup.children.length).toBe(3)
    sky.dispose()
  })

  it('updates colors, star opacity and aurora visibility', () => {
    const sky = new SkyDome()
    sky.update(skyFrame({ timeMinutes: 12 * 60, dayFactor: 1, weather: 'clear' }))
    expect(sky.auroraGroup.visible).toBe(false)
    expect((sky.stars.material as THREE.PointsMaterial).opacity).toBe(0)
    expect((sky.sun.material as THREE.SpriteMaterial).opacity).toBeGreaterThan(0.9)

    sky.update(
      skyFrame({ timeMinutes: MIDNIGHT_MINUTES, dayFactor: 0, weather: 'aurora', intensity: 0.9 }),
    )
    expect(sky.auroraGroup.visible).toBe(true)
    expect((sky.stars.material as THREE.PointsMaterial).opacity).toBeGreaterThan(0.3)
    expect((sky.sun.material as THREE.SpriteMaterial).opacity).toBe(0)
    expect((sky.moon.material as THREE.SpriteMaterial).opacity).toBeGreaterThan(0.9)

    sky.update(
      skyFrame({ timeMinutes: MIDNIGHT_MINUTES, dayFactor: 0, weather: 'clear', intensity: 0 }),
    )
    expect(sky.auroraGroup.visible).toBe(false)
    sky.dispose()
  })

  it('is deterministic: two domes generate identical star positions', () => {
    const a = new SkyDome({ starCount: 200 })
    const b = new SkyDome({ starCount: 200 })
    const pa = a.stars.geometry.getAttribute('position') as THREE.BufferAttribute
    const pb = b.stars.geometry.getAttribute('position') as THREE.BufferAttribute
    expect(Array.from(pa.array as Float32Array)).toEqual(Array.from(pb.array as Float32Array))
    a.dispose()
    b.dispose()
  })

  it('dispose is idempotent', () => {
    const sky = new SkyDome()
    expect(() => {
      sky.dispose()
      sky.dispose()
    }).not.toThrow()
  })
})

describe('LightingRig', () => {
  it('builds the three lights with the required shadow configuration', () => {
    const rig = new LightingRig()
    expect(rig.lights.length).toBe(3)
    expect(rig.sun.isDirectionalLight).toBe(true)
    expect(rig.sun.castShadow).toBe(true)
    expect(rig.sun.shadow.mapSize.x).toBe(2048)
    expect(rig.sun.shadow.mapSize.y).toBe(2048)
    const cam = rig.sun.shadow.camera as THREE.OrthographicCamera
    expect(cam.left).toBe(-42)
    expect(cam.right).toBe(42)
    expect(cam.top).toBe(42)
    expect(cam.bottom).toBe(-42)
    expect(rig.sun.shadow.bias).toBeCloseTo(-0.0004, 6)
    expect(rig.sun.shadow.normalBias).toBeCloseTo(0.03, 6)
    expect(rig.sun.target).toBe(rig.target)
    rig.dispose()
  })

  it('updates target, sun position, fog and exposure from the clock + weather', () => {
    const rig = new LightingRig()
    const frame = rig.update(GOLDEN_MINUTES, 'neon-rain', 0.8, 0.016, { x: 47.5, z: 31.5 })
    expect(rig.target.position.x).toBeCloseTo(47.5, 5)
    expect(rig.target.position.z).toBeCloseTo(31.5, 5)
    expect(rig.sun.position.x).not.toBe(47.5)
    expect(Number.isFinite(rig.sun.position.y)).toBe(true)
    expect(rig.fog.near).toBe(frame.weather.fogNear)
    expect(rig.fog.far).toBe(frame.weather.fogFar)
    expect(rig.exposure).toBe(frame.weather.exposure)
    expect(frame.fog).toBe(rig.fog)
    // Rain dims the key light relative to the clear-sky keyframe.
    const clear = skyKeyframes(GOLDEN_MINUTES)
    expect(rig.sun.intensity).toBeLessThan(clear.sunIntensity)
    rig.dispose()
  })

  it('survives every weather kind and a zero dt without NaN', () => {
    const rig = new LightingRig()
    for (const kind of WEATHER_KINDS) {
      const frame = rig.update(MIDNIGHT_MINUTES, kind, 0.6, 0, { x: 0, z: 0 })
      expect(Number.isFinite(rig.sun.position.x + rig.sun.position.y + rig.sun.position.z)).toBe(true)
      expect(Number.isFinite(frame.exposure)).toBe(true)
    }
    rig.dispose()
  })

  it('attaches fog + background to a scene via applyTo', () => {
    const rig = new LightingRig()
    const scene = new THREE.Scene()
    rig.applyTo(scene)
    expect(scene.fog).toBe(rig.fog)
    expect(scene.background).toBe(rig.background)
    rig.dispose()
  })

  it('drives an injected sky without owning or reparenting it', () => {
    const sky = new SkyDome()
    const rig = new LightingRig({ sky })
    expect(rig.sky).toBe(sky)
    expect(rig.group.children).not.toContain(sky.group)
    rig.update(MIDNIGHT_MINUTES, 'aurora', 0.8, 0.016, { x: 1, z: 2 })
    expect(sky.auroraGroup.visible).toBe(true)
    rig.dispose()
    // Injected sky is not disposed by the rig.
    expect(() => sky.update(skyFrame())).not.toThrow()
    sky.dispose()
  })

  it('creates and owns a sky by default', () => {
    const rig = new LightingRig()
    expect(rig.sky).toBeInstanceOf(SkyDome)
    expect(rig.group.children).toContain(rig.sky?.group)
    rig.dispose()
  })
})

describe('environment barrel', () => {
  it('re-exports the full public API and a skyMath namespace', () => {
    expect(environmentBarrel.SkyDome).toBe(SkyDome)
    expect(environmentBarrel.LightingRig).toBe(LightingRig)
    expect(environmentBarrel.createEnvironmentLayer).toBe(createEnvironmentLayer)
    expect(environmentBarrel.skyMath).toBeTypeOf('object')
    expect(environmentBarrel.skyMath.skyKeyframes).toBe(skyKeyframes)
    expect(environmentBarrel.skyKeyframes).toBe(skyKeyframes)
    expect(environmentBarrel.auroraStrength).toBeTypeOf('function')
    expect(environmentBarrel.weatherLighting).toBeTypeOf('function')
  })
})

describe('createEnvironmentLayer', () => {
  it('returns a WorldLayer whose group is the sky and exposes the rig', () => {
    const layer = createEnvironmentLayer()
    expect(layer.group).toBe(layer.sky.group)
    expect(layer.rig).toBeInstanceOf(LightingRig)
    expect(layer.rig.group).not.toBe(layer.group)
    expect(typeof layer.update).toBe('function')
    expect(typeof layer.dispose).toBe('function')
    layer.dispose()
  })

  it('adapts a WorldSnapshot update into rig focus tiles', () => {
    const layer = createEnvironmentLayer()
    const snapshot = {
      timeMinutes: GOLDEN_MINUTES,
      weather: 'aurora',
      day: 3,
      player: { px: 160, py: 240 },
    } as unknown as WorldSnapshot
    layer.update?.(0.016, 1, snapshot)
    expect(layer.rig.target.position.x).toBeCloseTo(10, 5)
    expect(layer.rig.target.position.z).toBeCloseTo(15, 5)
    expect(layer.sky.auroraGroup.visible).toBe(true)
    layer.dispose()
  })

  it('falls back to clear weather for an unknown snapshot kind', () => {
    const layer = createEnvironmentLayer()
    const snapshot = {
      timeMinutes: MIDNIGHT_MINUTES,
      weather: 'snow',
      player: { px: 0, py: 0 },
    } as unknown as WorldSnapshot
    expect(() => layer.update?.(0.016, 0, snapshot)).not.toThrow()
    expect(layer.sky.auroraGroup.visible).toBe(false)
    layer.dispose()
  })
})
