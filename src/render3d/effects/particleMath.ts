/**
 * Pure particle/effect math for the Neonstead 3D effects layer (L15).
 *
 * No THREE, no DOM, no clocks: spawn/recycle/cap rules, rain/drift/mote
 * motion, burst integration, weather count mapping and color selection all
 * live here so they can be unit-tested in the node environment. The rendering
 * systems in the sibling files only copy this state into GPU buffers.
 *
 * Coordinate convention (see ../coords.ts): all positions here are 3D TILE
 * UNITS (one tile = 16 simulation pixels), X east, Z south, Y up.
 */
import { weatherParticleCount } from '../../systems/weather'
import type { Weather } from '../../systems/weather'
import type { QualityTier } from '../contracts'

export type { Weather }

// ---------------------------------------------------------------------------
// Generic helpers
// ---------------------------------------------------------------------------

export interface Vec2 {
  x: number
  z: number
}

export interface Vec3 extends Vec2 {
  y: number
}

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

export function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo
  return Math.max(lo, Math.min(hi, v))
}

export function clamp01(v: number): number {
  return clamp(v, 0, 1)
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** Deterministic FNV-style hash in [0,1); mirrors coords.hash01 without importing the state graph. */
export function hash01(...parts: number[]): number {
  let h = 2166136261
  for (const p of parts) {
    h ^= Math.floor(p * 1000) + 0x9e3779b9
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 100000) / 100000
}

/** Small deterministic seedable PRNG (mulberry32) for repeatable bursts/embers. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Modulo wrap into [min, max). Returns min for degenerate ranges. */
export function wrapRange(v: number, min: number, max: number): number {
  const span = max - min
  if (!(span > 0) || !Number.isFinite(span)) return min
  const shifted = (v - min) % span
  return min + (shifted < 0 ? shifted + span : shifted)
}

// ---------------------------------------------------------------------------
// Weather kinds, modes and counts
// ---------------------------------------------------------------------------

export type WeatherMode = 'clear' | 'rain' | 'ember' | 'storm' | 'aurora'

export function isWeatherKind(v: unknown): v is Weather {
  return v === 'clear' || v === 'neon-rain' || v === 'ember-dust' || v === 'aurora' || v === 'stormglass'
}

export function weatherMode(kind: Weather | string | null | undefined): WeatherMode {
  switch (kind) {
    case 'neon-rain':
      return 'rain'
    case 'ember-dust':
      return 'ember'
    case 'stormglass':
      return 'storm'
    case 'aurora':
      return 'aurora'
    default:
      return 'clear'
  }
}

/** Intensity the renderer uses when the snapshot only carries the kind. */
export const DEFAULT_WEATHER_INTENSITY: Record<Weather, number> = {
  clear: 0,
  'neon-rain': 0.85,
  'ember-dust': 0.7,
  aurora: 0.6,
  stormglass: 0.8,
}

export function defaultIntensityFor(kind: Weather): number {
  return DEFAULT_WEATHER_INTENSITY[kind] ?? 0.7
}

/** Hard GPU caps per system (perf budget; counts are additionally quality-scaled). */
export const PARTICLE_CAPS = {
  rain: 200,
  drift: 150,
  mote: 110,
  spark: 260,
  dust: 120,
  glow: 48,
  campEmbers: 26,
} as const

export function qualityParticleScale(q: QualityTier | undefined): number {
  if (q === 'low') return 0.5
  if (q === 'balanced') return 0.75
  return 1
}

/**
 * The legacy weatherParticleCount() is calibrated against a 1024x648 design
 * viewport (its own reference area). The orthographic 3D frustum shows a
 * comparable play area inside a volumetric box, so we query at that reference
 * size and then clamp to the fixed GPU caps.
 */
const NOMINAL_VIEW_W = 1024
const NOMINAL_VIEW_H = 648
const RAIN_BASE = 90
const EMBER_BASE = 70
const STORM_BASE = 55
const MOTE_DUST_BASE = 60
const MOTE_GLOW_BASE = 42

export interface WeatherCounts {
  /** Active neon-rain streaks. */
  rain: number
  /** Active drifting points (ember dust or stormglass shards). */
  drift: number
  /** Active ambient motes (day dust + night fireflies). */
  mote: number
}

function scaleToCap(raw: number, cap: number, qualityScale: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0
  return Math.max(0, Math.min(cap, Math.round(raw * qualityScale)))
}

function ambientMoteCount(qualityScale: number): number {
  const raw = weatherParticleCount(
    MOTE_DUST_BASE + MOTE_GLOW_BASE,
    1,
    NOMINAL_VIEW_W,
    NOMINAL_VIEW_H,
  )
  return scaleToCap(raw, PARTICLE_CAPS.mote, qualityScale)
}

/**
 * Resolve the bounded particle counts for a weather kind. `clear` and `aurora`
 * emit no precipitation (aurora bands belong to the environment/sky lane);
 * ambient motes always remain.
 */
export function weatherCounts(
  kind: Weather | string | null | undefined,
  intensity: number,
  quality?: QualityTier,
): WeatherCounts {
  const qs = qualityParticleScale(quality)
  const mote = ambientMoteCount(qs)
  const mode = weatherMode(kind)
  const safeIntensity = clamp(intensity, 0, 1)

  if (mode === 'rain') {
    const raw = weatherParticleCount(RAIN_BASE, safeIntensity, NOMINAL_VIEW_W, NOMINAL_VIEW_H)
    return { rain: scaleToCap(raw, PARTICLE_CAPS.rain, qs), drift: 0, mote }
  }
  if (mode === 'ember') {
    const raw = weatherParticleCount(EMBER_BASE, safeIntensity, NOMINAL_VIEW_W, NOMINAL_VIEW_H)
    return { rain: 0, drift: scaleToCap(raw, PARTICLE_CAPS.drift, qs), mote }
  }
  if (mode === 'storm') {
    // Live ColonyScene stormglass uses slow drifting shards (not rain streaks);
    // the d275 rain-streak bake is a static depth pass, not the live effect.
    const raw = weatherParticleCount(STORM_BASE, safeIntensity, NOMINAL_VIEW_W, NOMINAL_VIEW_H)
    return { rain: 0, drift: scaleToCap(raw, PARTICLE_CAPS.drift, qs), mote }
  }
  return { rain: 0, drift: 0, mote }
}

// ---------------------------------------------------------------------------
// Daylight (drives dust-vs-firefly mote blending)
// ---------------------------------------------------------------------------

/** 1 in full day, 0 at night, with dawn/dusk transitions matching weather.ts. */
export function daylightFactor(minutes: number): number {
  const m = Number.isFinite(minutes) ? ((minutes % 1440) + 1440) % 1440 : 8 * 60
  const hours = m / 60
  const morning = smoothstep(5.0, 7.5, hours)
  const evening = 1 - smoothstep(17.5, 20.0, hours)
  return clamp01(morning * evening)
}

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------

export type BurstKind =
  | 'build'
  | 'recruit'
  | 'salvage'
  | 'tend'
  | 'water'
  | 'harvest'
  | 'rest'
  | 'eat'
  | 'signal'
  | 'train'
  | 'discover'
  | 'decorate'
  | 'talk'
  | 'denied'
  | 'click'
  | 'spark'
  | 'landing'
  | 'dust'

/** Mirrors sparkColors in src/scenes/ColonyScene.ts (read-only reference). */
export const BURST_COLORS: Record<BurstKind, number> = {
  recruit: 0xffc991,
  salvage: 0xfbc291,
  build: 0xffd3a1,
  tend: 0xc7ad88,
  water: 0x95e8df,
  harvest: 0xcde992,
  rest: 0xffc187,
  eat: 0xcde992,
  signal: 0xffdda5,
  train: 0xdba9ed,
  discover: 0xa9e4d4,
  decorate: 0xffc9de,
  // 'talk' has no legacy spark color; use the soft cue cyan. 'denied' gets a
  // muted red so the 3D client still gives visible failure feedback.
  talk: 0x9fdcff,
  denied: 0xff7a8a,
  click: 0x9fdcff,
  spark: 0x9fe8ff,
  landing: 0xc9a484,
  dust: 0xb7a48c,
}

export const DEFAULT_BURST_COUNT = 9
const BURST_COUNTS: Partial<Record<BurstKind, number>> = {
  build: 19,
  recruit: 14,
  signal: 16,
  discover: 14,
  decorate: 12,
  denied: 7,
  talk: 6,
  landing: 16,
  dust: 10,
}

export function burstColor(kind: BurstKind | string | null | undefined): number {
  if (typeof kind === 'string' && Object.prototype.hasOwnProperty.call(BURST_COLORS, kind)) {
    return BURST_COLORS[kind as BurstKind]
  }
  return BURST_COLORS.spark
}

export function burstCountFor(kind: BurstKind | string | undefined, override?: number): number {
  if (isFiniteNumber(override) && override > 0) return Math.max(1, Math.floor(override))
  if (typeof kind === 'string' && Object.prototype.hasOwnProperty.call(BURST_COUNTS, kind)) {
    return BURST_COUNTS[kind as BurstKind] ?? DEFAULT_BURST_COUNT
  }
  return DEFAULT_BURST_COUNT
}

/** Deterministic per-particle color jitter; rng is injected for testability. */
export function jitterColor(hex: number, rng: () => number, amount = 0.12): number {
  const r = (hex >> 16) & 255
  const g = (hex >> 8) & 255
  const b = hex & 255
  const j = () => 1 + (rng() * 2 - 1) * amount
  const cr = Math.round(clamp(r * j(), 0, 255))
  const cg = Math.round(clamp(g * j(), 0, 255))
  const cb = Math.round(clamp(b * j(), 0, 255))
  return (cr << 16) | (cg << 8) | cb
}

/** Neon rain palette: cyan dominant, blue secondary, pink accent. */
export const RAIN_TINTS = [0x67e8f9, 0x6ea8ff, 0xff7ab8] as const

export function rainTintForIndex(index: number, cycle: number): number {
  const roll = hash01(index, cycle, 771)
  if (roll < 0.5) return RAIN_TINTS[0]
  if (roll < 0.82) return RAIN_TINTS[1]
  return RAIN_TINTS[2]
}

// ---------------------------------------------------------------------------
// Generic life-based particle pool (sparks, landing dust, camp embers)
// ---------------------------------------------------------------------------

export interface Particle {
  alive: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** Remaining life in seconds. */
  life: number
  maxLife: number
  size: number
  color: number
  /** Downward acceleration in tile units / s^2. */
  gravity: number
  /** Exponential velocity damping coefficient (1/s). */
  drag: number
  seed: number
}

export interface ParticleInit {
  x: number
  y: number
  z: number
  vx?: number
  vy?: number
  vz?: number
  life: number
  size: number
  color: number
  gravity?: number
  drag?: number
  seed?: number
}

export function createDeadParticle(): Particle {
  return {
    alive: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 0,
    size: 0,
    color: 0xffffff,
    gravity: 0,
    drag: 0,
    seed: 0,
  }
}

export function initParticle(p: Particle, init: ParticleInit): Particle {
  p.alive = true
  p.x = init.x
  p.y = init.y
  p.z = init.z
  p.vx = init.vx ?? 0
  p.vy = init.vy ?? 0
  p.vz = init.vz ?? 0
  p.life = Math.max(0.001, init.life)
  p.maxLife = p.life
  p.size = Math.max(0.001, init.size)
  p.color = init.color & 0xffffff
  p.gravity = init.gravity ?? 0
  p.drag = init.drag ?? 0
  p.seed = init.seed ?? 0
  return p
}

/**
 * Fixed-capacity pool. Acquisition first reuses a dead slot; when every slot is
 * alive it ring-recycles the oldest slot. The backing array never grows, so
 * the pool can never exceed `cap` particles.
 */
export class ParticlePool {
  readonly cap: number
  readonly particles: Particle[]
  private cursor = 0

  constructor(cap: number) {
    this.cap = Math.max(1, Math.floor(cap))
    this.particles = Array.from({ length: this.cap }, createDeadParticle)
  }

  get aliveCount(): number {
    let n = 0
    for (const p of this.particles) if (p.alive) n++
    return n
  }

  /** Index of the acquired slot (dead reuse or ring recycle). */
  acquireIndex(): number {
    for (let n = 0; n < this.cap; n++) {
      const i = (this.cursor + n) % this.cap
      if (!this.particles[i].alive) {
        this.cursor = (i + 1) % this.cap
        return i
      }
    }
    const i = this.cursor
    this.cursor = (this.cursor + 1) % this.cap
    return i
  }

  acquire(): Particle {
    return this.particles[this.acquireIndex()]
  }

  spawn(init: ParticleInit): Particle {
    return initParticle(this.acquire(), init)
  }

  update(dt: number): void {
    for (const p of this.particles) if (p.alive) integrateParticle(p, dt)
  }

  clear(): void {
    for (const p of this.particles) {
      p.alive = false
      p.life = 0
    }
  }
}

/** Integrate one particle by dt seconds; kills it when life expires. */
export function integrateParticle(p: Particle, dt: number): void {
  if (!p.alive || !Number.isFinite(dt) || dt <= 0) return
  p.vy -= p.gravity * dt
  if (p.drag > 0) {
    const f = Math.max(0, 1 - p.drag * dt)
    p.vx *= f
    p.vy *= f
    p.vz *= f
  }
  p.x += p.vx * dt
  p.y += p.vy * dt
  p.z += p.vz * dt
  p.life -= dt
  if (p.life <= 0) {
    p.life = 0
    p.alive = false
  }
}

// ---------------------------------------------------------------------------
// Interaction bursts (SparkBurst pool)
// ---------------------------------------------------------------------------

/** Tile-unit gravity for interaction sparks (heavier than the legacy px/s^2 bake). */
export const BURST_GRAVITY = 6.5

export interface BurstSpawnOptions {
  count?: number
  rng?: () => number
  /** Multiplier for launch speed. */
  power?: number
}

/**
 * Spawn an interaction/build/recruit burst. Returns the number spawned.
 * The pool itself enforces the hard cap; `count` is additionally clamped.
 */
export function spawnBurst(
  pool: ParticlePool,
  x: number,
  y: number,
  z: number,
  kind?: BurstKind | string,
  opts: BurstSpawnOptions = {},
): number {
  const rng = opts.rng ?? Math.random
  const requested = burstCountFor(kind, opts.count)
  const count = Math.min(requested, pool.cap)
  const baseColor = burstColor(kind)
  const isBuild = kind === 'build'
  const power = opts.power ?? 1
  const horizontal = (isBuild ? 3.5 : 2.7) * power
  const upward = (isBuild ? 4.1 : 3.4) * power

  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2
    const radial = (0.35 + rng() * 0.9) * horizontal
    const vy = (1.3 + rng() * 0.9) * upward
    pool.spawn({
      x,
      y: y + 0.15,
      z,
      vx: Math.cos(angle) * radial,
      vy,
      vz: Math.sin(angle) * radial,
      life: 0.34 + rng() * 0.36,
      size: 0.13 + rng() * 0.13,
      color: jitterColor(baseColor, rng, 0.14),
      gravity: BURST_GRAVITY,
      drag: 0.55,
      seed: Math.floor(rng() * 1e9),
    })
  }
  return count
}

// ---------------------------------------------------------------------------
// Landing / footfall dust (LandingDust pool)
// ---------------------------------------------------------------------------

export const DUST_GRAVITY = 1.1

export function spawnLandingDust(
  pool: ParticlePool,
  x: number,
  y: number,
  z: number,
  strength = 1,
  rng: () => number = Math.random,
): number {
  const power = clamp(strength, 0.1, 2)
  const count = Math.min(Math.round(8 + 8 * power), pool.cap)
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2
    const radial = (0.4 + rng() * 1.1) * (0.7 + power * 0.5)
    pool.spawn({
      x: x + (rng() - 0.5) * 0.5,
      y: y + 0.08,
      z: z + (rng() - 0.5) * 0.5,
      vx: Math.cos(angle) * radial,
      vy: 0.35 + rng() * 0.7,
      vz: Math.sin(angle) * radial,
      life: 0.45 + rng() * 0.45,
      size: 0.22 + rng() * 0.34 * power,
      color: jitterColor(rng() < 0.5 ? 0xc9a484 : 0x9a8ea4, rng, 0.1),
      gravity: DUST_GRAVITY,
      drag: 2.6,
      seed: Math.floor(rng() * 1e9),
    })
  }
  return count
}

// ---------------------------------------------------------------------------
// Campfire embers (CampfireFX own pool)
// ---------------------------------------------------------------------------

export function spawnCampEmber(
  pool: ParticlePool,
  x: number,
  y: number,
  z: number,
  rng: () => number = Math.random,
): void {
  pool.spawn({
    x: x + (rng() - 0.5) * 0.28,
    y: y + 0.55,
    z: z + (rng() - 0.5) * 0.28,
    vx: (rng() - 0.5) * 0.45,
    vy: 1.0 + rng() * 1.2,
    vz: (rng() - 0.5) * 0.45,
    life: 0.8 + rng() * 0.9,
    size: 0.09 + rng() * 0.1,
    color: rng() < 0.3 ? 0xffe9a0 : 0xffb050,
    gravity: 0.55,
    drag: 0.7,
    seed: Math.floor(rng() * 1e9),
  })
}

// ---------------------------------------------------------------------------
// Rain streaks
// ---------------------------------------------------------------------------

export const RAIN_SPAN_X = 48
export const RAIN_SPAN_Z = 44
export const RAIN_TOP_Y = 18
const RAIN_FALL_SPEED = 22
const RAIN_SLANT_X = 2.9
const RAIN_SLANT_Z = 1.7

export interface RainDrop {
  index: number
  seed: number
  cycle: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** Streak length in tile units. */
  len: number
  tint: number
}

export function createRainDrops(cap: number): RainDrop[] {
  return Array.from({ length: cap }, (_, i) => ({
    index: i,
    seed: i * 7919 + 101,
    cycle: 0,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    len: 0.7,
    tint: RAIN_TINTS[0],
  }))
}

/** Slanted rain velocity for a drop; variation is deterministic per seed. */
export function rainVelocity(seed: number, intensity = 1): Vec3 {
  const variation = 0.9 + hash01(seed, 2, 302) * 0.32
  const speedScale = 0.85 + 0.25 * clamp(intensity, 0, 1)
  return {
    x: RAIN_SLANT_X * variation,
    y: -RAIN_FALL_SPEED * variation * speedScale,
    z: RAIN_SLANT_Z * variation,
  }
}

export function resetRainDrop(d: RainDrop, focus: Vec2, intensity: number, initial: boolean): void {
  const spawnY = initial ? hash01(d.index, d.cycle, 303) * RAIN_TOP_Y : RAIN_TOP_Y + hash01(d.index, d.cycle, 303) * 2
  d.x = focus.x + (hash01(d.index, d.cycle, 304) - 0.5) * RAIN_SPAN_X
  d.z = focus.z + (hash01(d.index, d.cycle, 305) - 0.5) * RAIN_SPAN_Z
  d.y = spawnY
  const v = rainVelocity(d.seed, intensity)
  d.vx = v.x
  d.vy = v.y
  d.vz = v.z
  d.len = 0.3 + hash01(d.index, d.cycle, 306) * 0.32
  d.tint = rainTintForIndex(d.index, d.cycle)
}

/**
 * Advance one rain drop and recycle it to the top of the volume once it hits
 * the ground or drifts outside the recycle margin.
 */
export function stepRainDrop(d: RainDrop, dt: number, focus: Vec2, intensity: number): void {
  if (![d.x, d.y, d.z, d.vx, d.vy, d.vz].every(Number.isFinite)) {
    d.cycle++
    resetRainDrop(d, focus, intensity, false)
    return
  }
  d.x += d.vx * dt
  d.y += d.vy * dt
  d.z += d.vz * dt
  const outX = Math.abs(d.x - focus.x) > RAIN_SPAN_X * 0.5 + 4
  const outZ = Math.abs(d.z - focus.z) > RAIN_SPAN_Z * 0.5 + 4
  if (d.y < 0.12 || outX || outZ) {
    d.cycle++
    resetRainDrop(d, focus, intensity, false)
  }
}

// ---------------------------------------------------------------------------
// Drifting weather points (ember dust + stormglass shards)
// ---------------------------------------------------------------------------

export type DriftMode = 'ember' | 'storm'

export interface DriftConfig {
  spanX: number
  spanZ: number
  yMin: number
  yMax: number
  wind: number
  sway: number
  swaySpeed: number
  sizeMin: number
  sizeMax: number
  tints: readonly number[]
  alpha: number
}

export const DRIFT_CONFIG: Record<DriftMode, DriftConfig> = {
  ember: {
    spanX: 46,
    spanZ: 42,
    yMin: 0.4,
    yMax: 8.5,
    wind: 1.05,
    sway: 0.55,
    swaySpeed: 0.85,
    sizeMin: 0.09,
    sizeMax: 0.22,
    tints: [0xff9a3c, 0xffb050, 0xff7a2f, 0xffd27a],
    alpha: 0.85,
  },
  storm: {
    spanX: 46,
    spanZ: 42,
    yMin: 0.6,
    yMax: 13,
    wind: 2.7,
    sway: 1.15,
    swaySpeed: 1.5,
    sizeMin: 0.07,
    sizeMax: 0.17,
    tints: [0x9fdcff, 0xb9a7ff, 0x8fe3ff, 0x9ae8b8],
    alpha: 0.8,
  },
}

export interface DriftMote {
  index: number
  seed: number
  cycle: number
  x: number
  z: number
  y: number
  baseY: number
  vx: number
  vz: number
  phase: number
  size: number
  tint: number
  swayAmp: number
}

export function createDriftMotes(cap: number): DriftMote[] {
  return Array.from({ length: cap }, (_, i) => ({
    index: i,
    seed: i * 6151 + 77,
    cycle: 0,
    x: 0,
    z: 0,
    y: 0,
    baseY: 1,
    vx: 0,
    vz: 0,
    phase: 0,
    size: 0.12,
    tint: 0xffb050,
    swayAmp: 0.4,
  }))
}

export function resetDriftMote(m: DriftMote, focus: Vec2, mode: DriftMode, initial: boolean): void {
  const cfg = DRIFT_CONFIG[mode]
  const salt = initial ? 0 : m.cycle * 13
  m.x = focus.x + (hash01(m.index, salt, 322) - 0.5) * cfg.spanX
  m.z = focus.z + (hash01(m.index, salt, 323) - 0.5) * cfg.spanZ
  m.baseY = cfg.yMin + hash01(m.index, salt, 324) * (cfg.yMax - cfg.yMin)
  m.y = m.baseY
  m.vx = cfg.wind * (0.55 + hash01(m.index, salt, 325) * 0.9)
  m.vz = (hash01(m.index, salt, 326) - 0.5) * 0.5
  m.phase = hash01(m.index, salt, 327) * Math.PI * 2
  m.size = cfg.sizeMin + hash01(m.index, salt, 328) * (cfg.sizeMax - cfg.sizeMin)
  m.tint = cfg.tints[Math.floor(hash01(m.index, salt, 329) * cfg.tints.length) % cfg.tints.length]
  m.swayAmp = 0.5 + hash01(m.index, salt, 330) * 0.8
}

export function stepDriftMote(m: DriftMote, dt: number, time: number, focus: Vec2, mode: DriftMode): void {
  const cfg = DRIFT_CONFIG[mode]
  if (![m.x, m.z, m.baseY, m.vx, m.vz].every(Number.isFinite)) {
    m.cycle++
    resetDriftMote(m, focus, mode, false)
    return
  }
  m.x += (m.vx + Math.sin(time * cfg.swaySpeed + m.phase) * cfg.sway) * dt
  m.z += m.vz * dt
  m.x = wrapRange(m.x, focus.x - cfg.spanX / 2, focus.x + cfg.spanX / 2)
  m.z = wrapRange(m.z, focus.z - cfg.spanZ / 2, focus.z + cfg.spanZ / 2)
  m.y = m.baseY + Math.sin(time * cfg.swaySpeed * 0.8 + m.phase) * m.swayAmp
}

// ---------------------------------------------------------------------------
// Ambient motes (day dust + night firefly/biolum points)
// ---------------------------------------------------------------------------

export const MOTE_SPAN_X = 40
export const MOTE_SPAN_Z = 36

export interface AmbientMote {
  index: number
  seed: number
  x: number
  z: number
  y: number
  baseY: number
  phase: number
  speed: number
  size: number
  tint: number
  biolum: boolean
  drift: number
}

export function createAmbientMotes(cap: number): AmbientMote[] {
  return Array.from({ length: cap }, (_, i) => ({
    index: i,
    seed: i * 4099 + 19,
    x: 0,
    z: 0,
    y: 0,
    baseY: 1,
    phase: 0,
    speed: 1,
    size: 0.1,
    tint: 0xffe6b8,
    biolum: i % 5 < 2,
    drift: 0.2,
  }))
}

export function resetAmbientMote(m: AmbientMote, focus: Vec2): void {
  m.x = focus.x + (hash01(m.index, 1, 511) - 0.5) * MOTE_SPAN_X
  m.z = focus.z + (hash01(m.index, 2, 512) - 0.5) * MOTE_SPAN_Z
  m.baseY = 0.5 + hash01(m.index, 3, 513) * 3.9
  m.y = m.baseY
  m.phase = hash01(m.index, 4, 514) * Math.PI * 2
  m.speed = 0.6 + hash01(m.index, 5, 515) * 1.1
  m.drift = 0.1 + hash01(m.index, 6, 516) * 0.22
  if (m.biolum) {
    m.size = 0.1 + hash01(m.index, 7, 517) * 0.12
    const t = hash01(m.index, 8, 518)
    m.tint = t < 0.45 ? 0xc8ff9a : t < 0.8 ? 0x7ff0c8 : 0x9ff5d8
  } else {
    m.size = 0.06 + hash01(m.index, 7, 517) * 0.08
    const t = hash01(m.index, 8, 518)
    m.tint = t < 0.5 ? 0xffe6b8 : t < 0.85 ? 0xffd9a0 : 0xfff0cf
  }
}

export function stepAmbientMote(m: AmbientMote, dt: number, time: number, focus: Vec2): void {
  if (![m.x, m.z, m.baseY, m.drift].every(Number.isFinite)) {
    resetAmbientMote(m, focus)
    return
  }
  m.x += m.drift * dt
  m.z += m.drift * 0.45 * dt
  m.x = wrapRange(m.x, focus.x - MOTE_SPAN_X / 2, focus.x + MOTE_SPAN_X / 2)
  m.z = wrapRange(m.z, focus.z - MOTE_SPAN_Z / 2, focus.z + MOTE_SPAN_Z / 2)
  m.y = m.baseY + Math.sin(time * m.speed + m.phase) * 0.22
}

/** Per-mote alpha: warm dust by day, pulsing bioluminescence by night. */
export function moteAlpha(m: AmbientMote, time: number, darkness: number, aurora = false): number {
  const d = clamp01(darkness)
  if (m.biolum) {
    const pulse = Math.max(0, Math.sin(time * 1.35 + m.phase))
    const glow = 0.22 + 0.78 * pulse
    return clamp01(d * glow * (aurora ? 1.25 : 1))
  }
  const shimmer = 0.72 + 0.28 * Math.sin(time * 0.7 + m.phase)
  return clamp01((1 - d) * 0.5 * shimmer)
}
