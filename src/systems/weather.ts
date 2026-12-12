import type { Zone } from '../data/world'

export type Weather = 'clear' | 'neon-rain' | 'ember-dust' | 'aurora' | 'stormglass'

export type WeatherReport = {
  kind: Weather
  intensity: number
  label: string
}

const labels: Record<Weather, string> = {
  clear: 'Clear skies',
  'neon-rain': 'Neon rain',
  'ember-dust': 'Ember dust',
  aurora: 'Aurora night',
  stormglass: 'Stormglass night',
}

function hash01(...values: number[]) {
  let h = 2166136261
  for (const value of values) {
    h ^= Math.imul(value | 0, 16777619)
    h = Math.imul(h, 16777619) >>> 0
  }
  return (h % 10000) / 10000
}

function isNight(time: number) {
  const hours = time / 60
  return hours < 5.5 || hours >= 19.5
}

function zoneWeight(zone: Zone, kind: Weather) {
  const weights: Record<Zone, Record<Exclude<Weather, 'clear'>, number>> = {
    flats: { 'neon-rain': 2, 'ember-dust': 4, aurora: 1, stormglass: .5 },
    ruins: { 'neon-rain': 4, 'ember-dust': 1, aurora: 2, stormglass: .5 },
    dunes: { 'neon-rain': 1, 'ember-dust': 5, aurora: 2, stormglass: .75 },
    canopy: { 'neon-rain': 4, 'ember-dust': 1, aurora: 2, stormglass: .5 },
    coast: { 'neon-rain': 5, 'ember-dust': 1, aurora: 3, stormglass: 1 },
    strand: { 'neon-rain': 3, 'ember-dust': 2, aurora: 3, stormglass: 1 },
  }
  return kind === 'clear' ? 3 : weights[zone][kind]
}

const zoneIndexes: Record<Zone, number> = { flats: 0, ruins: 1, dunes: 2, canopy: 3, coast: 4, strand: 5 }
// The cache must reserve one slot per sector, including Saltstrand; keep the
// existing zone indices stable because they also seed the world's weather.
const dayStride = Math.max(...Object.values(zoneIndexes)) + 1
const weatherCache = new Map<number, WeatherReport>()

function computeBaseWeatherAt(zone: Zone, day: number, night: boolean): WeatherReport {
  const zoneIndex = zoneIndexes[zone]
  const roll = hash01(day, zoneIndex + 1, night ? 7 : 3)
  const choices: Weather[] = night
    ? ['aurora', 'neon-rain', 'ember-dust', 'clear']
    : ['neon-rain', 'ember-dust', 'clear']
  let total = 0
  const weighted = choices.map(kind => {
    const weight = zoneWeight(zone, kind) * (kind === 'aurora' && !night ? 0 : 1)
    total += weight
    return { kind, weight }
  })
  let pick = roll * total
  for (const { kind, weight } of weighted) {
    pick -= weight
    if (pick <= 0) {
      if (kind === 'aurora' && !night) break
      const intensity = .45 + .55 * hash01(day, (zoneIndex + 1) * 31, kind.length)
      return { kind, intensity, label: labels[kind] }
    }
  }
  return { kind: 'clear', intensity: 0, label: labels.clear }
}

const stormglassChance: Record<Zone, number> = { flats: .04, ruins: .05, dunes: .06, canopy: .05, coast: .08, strand: .07 }

function computeWeatherAt(zone: Zone, day: number, night: boolean): WeatherReport {
  const base = computeBaseWeatherAt(zone, day, night)
  if (!night) return base
  const zoneIndex = zoneIndexes[zone]
  if (hash01(day, zoneIndex + 1, 991) < stormglassChance[zone]) {
    return {
      kind: 'stormglass',
      intensity: .45 + .55 * hash01(day, (zoneIndex + 1) * 37, 992),
      label: labels.stormglass,
    }
  }
  return base
}

export function weatherAt(zone: Zone, day: number, time: number): WeatherReport {
  const night = isNight(time)
  const key = (day * dayStride + zoneIndexes[zone]) * 2 + Number(night)
  const cached = weatherCache.get(key)
  if (cached) return cached
  const report = computeWeatherAt(zone, day, night)
  weatherCache.set(key, report)
  return report
}

export type CritterKind = 'moth' | 'drone' | 'firefly' | 'skimmer'

const noCritters: CritterKind[] = []
const coastRainCritters: CritterKind[] = ['skimmer']
const ambientCritters: Record<Zone, CritterKind[]> = {
  flats: ['drone', 'firefly'],
  ruins: ['drone', 'moth'],
  dunes: ['drone', 'skimmer'],
  canopy: ['moth', 'firefly'],
  strand: ['skimmer', 'firefly'],
  coast: ['skimmer', 'firefly'],
}

export function crittersFor(zone: Zone, weather: Weather): CritterKind[] {
  if (weather === 'neon-rain') return zone === 'coast' ? coastRainCritters : noCritters
  return ambientCritters[zone]
}

const WEATHER_REFERENCE_AREA = 1024 * 648

export function weatherParticleCount(base: number, intensity: number, viewWidth: number, viewHeight: number) {
  const scale = Math.max(0, viewWidth * viewHeight) / WEATHER_REFERENCE_AREA
  return Math.max(6, Math.round(base * intensity * scale))
}

export function decorationLightScale(kind: Weather) {
  if (kind === 'stormglass') return { radius: 1.22, intensity: 1.25 }
  if (kind === 'aurora') return { radius: 1.12, intensity: 1.16 }
  if (kind === 'ember-dust') return { radius: .86, intensity: .74 }
  if (kind === 'neon-rain') return { radius: .94, intensity: .9 }
  return { radius: 1, intensity: 1 }
}
