import { describe, expect, it } from 'vitest'
import { activeSideQuestLine, chronicleJournalEntries } from '../systems/journal'
import { newState } from '../systems/state'
import {
  FRONTIER_CHRONICLES,
  SIDE_QUEST_ARCS,
  activeSideQuest,
  completedSideQuests,
  unlockedChronicles,
} from './chronicles'

describe('frontier chronicles and side-quest arcs', () => {
  it('defines unique chronicles across all six zones', () => {
    const ids = new Set(FRONTIER_CHRONICLES.map(entry => entry.id))
    const zones = new Set(FRONTIER_CHRONICLES.map(entry => entry.zone))
    expect(ids.size).toBe(FRONTIER_CHRONICLES.length)
    expect(zones).toEqual(new Set(['flats', 'ruins', 'dunes', 'canopy', 'strand', 'coast']))
    for (const entry of FRONTIER_CHRONICLES) {
      expect(entry.title.length).toBeGreaterThan(5)
      expect(entry.summary.length).toBeGreaterThan(30)
    }
  })

  it('unlocks chronicles dynamically as the colony progresses', () => {
    const state = newState()
    expect(unlockedChronicles(state)).toHaveLength(0)

    state.crew.kael = 0
    state.discovered.push('ruins', 'dunes', 'canopy', 'strand', 'coast')
    expect(unlockedChronicles(state).some(c => c.id === 'flats-first-light')).toBe(true)
    expect(unlockedChronicles(state).some(c => c.id === 'ruins-maglev-timetable')).toBe(true)
    expect(unlockedChronicles(state).some(c => c.id === 'coast-ark-awake')).toBe(false)

    state.story = 'epilogue'
    state.arkProjects.push('medbay', 'hydroponics', 'fabricator', 'signalArchive')
    state.decorations.push('waylights', 'memorialPlanter')
    state.caravan.supplies.mira = { count: 3, readyDay: 5, accepted: false }
    expect(unlockedChronicles(state).some(c => c.id === 'coast-ark-awake')).toBe(true)
    expect(unlockedChronicles(state).some(c => c.id === 'ark-full-restoration')).toBe(true)
    expect(unlockedChronicles(state).some(c => c.id === 'caravan-ledger-seal')).toBe(true)
  })

  it('tracks side-quest progress and rotates cleanly to the next unfinished arc', () => {
    const state = newState()
    expect(SIDE_QUEST_ARCS.length).toBeGreaterThanOrEqual(6)
    expect(completedSideQuests(state)).toHaveLength(0)
    expect(activeSideQuest(state)?.id).toBe('survey-all-zones')

    state.discovered = ['flats', 'ruins', 'dunes', 'canopy', 'strand', 'coast']
    expect(completedSideQuests(state).map(q => q.id)).toContain('survey-all-zones')
    expect(activeSideQuest(state)?.id).toBe('welcome-full-crew')

    state.crew = { kael: 0, nova: 0, lyra: 0, jax: 0 }
    expect(activeSideQuest(state)?.id).toBe('caravan-bond')
    expect(activeSideQuestLine(state)).toContain('Permanent Column (0/6)')
    expect(chronicleJournalEntries(state).length).toBeGreaterThanOrEqual(4)
  })
})
