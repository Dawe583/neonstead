// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  SAVE_KEY,
  SAVE_VERSION,
  exportPortableState,
  importPortableState,
  load,
  loadSlot,
  newState,
  save,
  saveSlot,
  slotKey,
  world,
  type State,
} from '../../systems/state'
import { inspectPortableSave } from '../../systems/saveFiles'
import {
  INTRODUCED_AT,
  LEGACY_FIXTURE_VERSIONS,
  assertRoundTrip,
  canonicalGameplay,
  seedLegacySave,
  snapshotState,
  stateDigest,
  withIsolatedStorage,
} from './saveParity'

function richState(): State {
  const s = newState()
  const start = world({ x: 47, y: 31 })
  Object.assign(s, start)
  s.day = 7
  s.time = 15 * 60
  s.energy = 9
  s.xp = 260
  s.inventory = { alloy: 4, circuit: 3, seed: 2, crop: 3, emberSeed: 1, emberRoot: 1 }
  s.crew = { kael: 90, nova: 60 }
  s.structures = ['habitat', 'condenser']
  s.upgrades = { habitat: 2 }
  s.construction = { relay: s.day + 1 }
  s.plot = 'ripe'
  s.nursery = 'planted'
  s.supply = true
  s.story = 'triangulate'
  s.discovered = ['flats', 'ruins']
  s.sites = { lantern: 'charted', station: 'recovered' }
  s.decorations = ['waylights', 'memoryBench']
  s.decorationVariants = { waylights: 'tide' }
  s.securedDay = s.day
  s.arkProjects = ['medbay']
  s.logTrail = ['lantern', 'station']
  return s
}

describe('save parity between shipped and 3D client (W10)', () => {
  it('introduces every top-level State key at a valid version <= SAVE_VERSION', () => {
    for (const [key, version] of Object.entries(INTRODUCED_AT)) {
      expect(version).toBeGreaterThanOrEqual(1)
      expect(version).toBeLessThanOrEqual(SAVE_VERSION)
      // shoreSurvey is an optional v42 extension, not present in newState().
      if (key === 'shoreSurvey') continue
      expect(Object.keys(newState())).toContain(key)
    }
    expect(INTRODUCED_AT.shoreSurvey).toBe(SAVE_VERSION)
  })

  it.each([...LEGACY_FIXTURE_VERSIONS, 'unversioned'] as const)(
    'loads legacy save version %s through the real migration chain',
    version => {
      withIsolatedStorage(() => {
        const overrides = version === 'unversioned' || version === 0
          ? { complete: true, day: 3, crew: { kael: 40 } }
          : { day: 3, crew: { kael: 40 } }
        localStorage.setItem(SAVE_KEY, seedLegacySave(version, overrides))
        const state = load()
        expect(state).not.toBeNull()
        expect(state!.saveVersion).toBe(SAVE_VERSION)
        expect(state!.day).toBe(3)
        expect(state!.crew.kael).toBe(40)
        expect(state!.story).toBe(version === 'unversioned' ? 'triangulate' : 'landing')
        expect(Object.keys(newState()).every(key => Object.hasOwn(state!, key))).toBe(true)
      })
    },
  )

  it('preserves gameplay progress across autosave save/load and slot injection', () => {
    withIsolatedStorage(() => {
      const expected = richState()
      save(expected)
      const loaded = load()
      assertRoundTrip(expected, loaded)

      expect(saveSlot(expected, 2)).toBe(true)
      const injected = loadSlot(2)
      assertRoundTrip(expected, injected)
      expect(localStorage.getItem(slotKey(2))).not.toBeNull()

      // Inject into a live 3D-client State without mutating the decoded save.
      const live = newState()
      Object.assign(live, injected!)
      assertRoundTrip(expected, live)
    })
  })

  it('preserves gameplay progress across portable export/import and reports preview', () => {
    withIsolatedStorage(() => {
      const expected = richState()
      const exported = exportPortableState(expected)
      const inspection = inspectPortableSave(exported)
      expect(inspection.ok).toBe(true)
      if (inspection.ok) {
        expect(inspection.preview.day).toBe(7)
        expect(inspection.preview.crewCount).toBe(2)
        expect(inspection.preview.structuresCount).toBe(2)
        expect(inspection.preview.migrated).toBe(false)
        assertRoundTrip(expected, inspection.state)
      }
      assertRoundTrip(expected, importPortableState(exported))
      expect(importPortableState('{"format":"wrong"}')).toBeNull()
    })
  })

  it('canonical digests ignore key order and metadata but detect gameplay changes', () => {
    const s = richState()
    const reordered = {
      ...Object.fromEntries(Object.entries(s).reverse()),
      savedAt: Date.now() + 999999,
    } as unknown as State
    expect(snapshotState(s)).toBe(snapshotState(reordered))
    expect(stateDigest(s)).toBe(stateDigest(reordered))
    expect(canonicalGameplay(s).savedAt).toBeUndefined()
    expect(canonicalGameplay(s).saveVersion).toBeUndefined()

    expect(() => assertRoundTrip(s, null)).toThrow(/decoded State/)
    expect(() => assertRoundTrip(s, { ...s, saveVersion: 1 })).toThrow(/saveVersion/)
    expect(() => assertRoundTrip(s, { ...s, x: Number.NaN })).toThrow(/non-finite/)
    expect(() => assertRoundTrip(s, { ...s, day: 99 })).toThrow(/digest mismatch/)
  })

  it('isolates localStorage and restores the descriptor even when the callback throws', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    expect(() => withIsolatedStorage(() => {
      localStorage.setItem('probe', '1')
      throw new Error('boom')
    })).toThrow('boom')
    expect(Object.getOwnPropertyDescriptor(globalThis, 'localStorage')).toEqual(original)
    expect(localStorage.getItem('probe')).not.toBe('1')
  })

  it('rejects bogus legacy save versions', () => {
    expect(() => seedLegacySave(-1)).toThrow(/Invalid legacy save version/)
    expect(() => seedLegacySave(1.5)).toThrow(/Invalid legacy save version/)
  })
})
