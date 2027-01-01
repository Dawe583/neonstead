/**
 * Save-parity helpers shared by the shipped Phaser client and the 3D React
 * client. Nothing here mutates the save schema (`src/systems/state.ts` stays
 * untouched): fixtures are encoded as plain JSON strings and verified through
 * the real `save` / `load` / `saveSlot` / `loadSlot` / portable-save systems.
 */
import { newState, SAVE_VERSION, type State } from '../../systems/state'

/** Metadata is not gameplay progress; migration changes it by design. */
const METADATA_KEYS = new Set(['saveVersion', 'savedAt'])

/** First save version in which each top-level State key existed. */
export const INTRODUCED_AT: Record<string, number> = {
  caravan: 1,
  condensedDay: 2,
  tunedDay: 3,
  scannedDay: 4,
  nursery: 5,
  smeltedDay: 6,
  securedDay: 7,
  construction: 8,
  arkProjects: 9,
  decorations: 10,
  decorationVariants: 12,
  arkReflection: 13,
  maglevJammed: 13,
  campfireStoryDay: 14,
  frontierCare: 15,
  frontierCareStats: 16,
  calibratedDay: 17,
  nurseryPaired: 18,
  puzzleAttempts: 19,
  plotPaired: 20,
  frontierSynergy: 21,
  frontierTriadDay: 21,
  outerTriadDay: 22,
  grandPatternDay: 23,
  grandPatternRenewals: 24,
  maglevRideDay: 25,
  tithedDay: 27,
  logTrail: 28,
  railArcDay: 29,
  eastArcDay: 29,
  strandArcDay: 29,
  logDays: 30,
  frontierCompleteDay: 31,
  reviewDay: 31,
  furnaceDay: 35,
  coastArcDay: 36,
  rimArcDay: 37,
  interiorArcDay: 38,
  stationDay: 39,
  saltDay: 40,
  graveyardArcDay: 41,
  shoreSurvey: 42,
}

/** Representative versions spanning unversioned v0 through the current schema. */
export const LEGACY_FIXTURE_VERSIONS = [0, 1, 5, 12, 21, 30, 38, 41, SAVE_VERSION] as const

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, child]) => child !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${stableJson(child)}`).join(',')}}`
}

/** Canonical, key-order-independent serialization of gameplay-progress fields. */
export function canonicalGameplay(s: State): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const key of Object.keys(s).sort()) {
    if (METADATA_KEYS.has(key)) continue
    result[key] = (s as unknown as Record<string, unknown>)[key]
  }
  return result
}

/** Stable JSON digest of all gameplay-relevant fields (schema/save timestamps excluded). */
export function snapshotState(s: State): string {
  return stableJson(canonicalGameplay(s))
}

/** Compact 32-bit FNV-1a hex hash of `snapshotState` for readable assertions. */
export function stateDigest(s: State): string {
  const json = snapshotState(s)
  let hash = 0x811c9dc5
  for (let i = 0; i < json.length; i++) {
    hash ^= json.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

export type RoundTripOptions = {
  /** Compare gameplay progress only; default checks `saveVersion` too. */
  requireCurrentVersion?: boolean
}

/**
 * Assert that a decoded state matches the expected gameplay progress.
 * Returns the loaded state so tests can chain further assertions.
 */
export function assertRoundTrip(
  expected: State,
  actual: State | null | undefined,
  context = 'save round-trip',
  options: RoundTripOptions = {},
): State {
  if (!actual || typeof actual !== 'object') {
    throw new Error(`${context}: expected a decoded State, got ${String(actual)}`)
  }
  if (options.requireCurrentVersion !== false && actual.saveVersion !== SAVE_VERSION) {
    throw new Error(`${context}: expected saveVersion ${SAVE_VERSION}, got ${String(actual.saveVersion)}`)
  }
  if (!Number.isFinite(actual.x) || !Number.isFinite(actual.y)) {
    throw new Error(`${context}: non-finite player position (${actual.x}, ${actual.y})`)
  }
  const want = snapshotState(expected)
  const got = snapshotState(actual)
  if (want !== got) {
    const changed = Object.keys(canonicalGameplay(expected))
      .filter(key => stableJson(canonicalGameplay(expected)[key]) !== stableJson((actual as unknown as Record<string, unknown>)[key]))
    throw new Error(`${context}: gameplay digest mismatch (${stateDigest(expected)} != ${stateDigest(actual)}); changed keys: ${changed.join(', ') || 'none'}`)
  }
  return actual
}

export type LegacyOverrides = Partial<Omit<State, 'saveVersion'>> & {
  saveVersion?: number
  /** Legacy unversioned Chapter-1 completion flag (stripped by `restore`). */
  complete?: boolean
  /** Slot timestamp metadata (stripped by `restore`). */
  savedAt?: number
}

/**
 * Encode a plausible legacy save as JSON, dropping fields introduced after
 * `version`. `0` and `'unversioned'` both omit `saveVersion`; the latter also
 * omits `story` and defaults `complete: true` so the v0 migration derives it.
 */
export function seedLegacySave(version: number | 'unversioned', overrides: LegacyOverrides = {}): string {
  if (typeof version === 'number' && (!Number.isInteger(version) || version < 0)) {
    throw new Error(`Invalid legacy save version: ${version}`)
  }
  const effective = version === 'unversioned' ? 0 : version
  const { saveVersion, complete, savedAt, ...fields } = overrides
  const record: Record<string, unknown> = { ...newState() }

  for (const [key, introduced] of Object.entries(INTRODUCED_AT)) {
    if (introduced > effective) delete record[key]
  }
  if (version === 'unversioned') {
    delete record.story
    record.complete = complete ?? true
  } else if (complete !== undefined) {
    record.complete = complete
  }
  if (savedAt !== undefined) record.savedAt = savedAt

  if (saveVersion !== undefined) record.saveVersion = saveVersion
  else if (effective === 0) delete record.saveVersion
  else record.saveVersion = effective

  Object.assign(record, fields)
  return JSON.stringify(record)
}

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    removeItem: (key: string) => { values.delete(key) },
    setItem: (key: string, value: string) => { values.set(key, String(value)) },
  }
}

/**
 * Run `fn` against a fresh in-memory `localStorage`, restoring the original
 * descriptor afterwards even when `fn` throws or resolves asynchronously.
 */
export function withIsolatedStorage<T>(fn: () => T): T
export function withIsolatedStorage<T>(fn: () => Promise<T>): Promise<T>
export function withIsolatedStorage<T>(fn: () => T | Promise<T>): T | Promise<T> {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: memoryStorage(),
  })
  try {
    return fn()
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete (globalThis as { localStorage?: Storage }).localStorage
  }
}
