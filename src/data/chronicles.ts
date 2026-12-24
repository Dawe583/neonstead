import type { Zone } from './world'
import type { State } from '../systems/state'

export interface ChronicleEntry {
  id: string
  zone: Zone
  title: string
  summary: string
  unlocked: (state: State) => boolean
}

export interface SideQuestArc {
  id: string
  title: string
  giver: string
  zone: Zone
  objective: string
  rewardNote: string
  progress: (state: State) => { current: number; total: number }
}

const countRecovered = (state: State) =>
  Object.values(state.sites).filter(status => status === 'recovered').length

const countCaravanDeliveries = (state: State) =>
  Object.values(state.caravan.supplies).reduce((sum, entry) => sum + (entry?.count ?? 0), 0)

export const FRONTIER_CHRONICLES: readonly ChronicleEntry[] = [
  {
    id: 'flats-first-light',
    zone: 'flats',
    title: 'First Light on Ember Flats',
    summary: 'Kael Vance traced the west road before dawn and found the cracked beacon still humming beneath the red dust.',
    unlocked: state => state.crew.kael !== undefined,
  },
  {
    id: 'flats-full-circle',
    zone: 'flats',
    title: 'All Four Names',
    summary: 'With Kael, Nova, Lyra, and Jax around one lantern, the landing manifest stopped being a headcount and became a crew.',
    unlocked: state => ['kael', 'nova', 'lyra', 'jax'].every(id => state.crew[id as keyof typeof state.crew] !== undefined),
  },
  {
    id: 'ruins-maglev-timetable',
    zone: 'ruins',
    title: 'Timetable for a Quiet Line',
    summary: 'Glassline Ruins held more than rusted cars—every dispatch board kept the rhythm of people expecting a train that refused to stay lost.',
    unlocked: state => state.discovered.includes('ruins'),
  },
  {
    id: 'dunes-storm-debt',
    zone: 'dunes',
    title: 'Balances in the Dust',
    summary: 'Beyond the Ember Flats ridge, stone anchors and waystations proved the desert kept honest books long before the Ark arrived.',
    unlocked: state => state.discovered.includes('dunes'),
  },
  {
    id: 'canopy-living-vault',
    zone: 'canopy',
    title: 'Roots That Remember',
    summary: 'The canopy swallowed the old dome walls without erasing them; every glowing root traced the nursery rows left behind.',
    unlocked: state => state.discovered.includes('canopy'),
  },
  {
    id: 'strand-salt-calendar',
    zone: 'strand',
    title: 'Measured in Retreat',
    summary: 'Across Salt Strand, evaporation pans and stranded hulls recorded the sea withdrawing inch by patient inch.',
    unlocked: state => state.discovered.includes('strand'),
  },
  {
    id: 'coast-ark-awake',
    zone: 'coast',
    title: 'Forty-Seven Voices',
    summary: 'When Ion Coast answered the roll call, the ship did not open as a ruin—it opened as a harbor waiting for its lamps.',
    unlocked: state => state.story === 'epilogue',
  },
  {
    id: 'caravan-ledger-seal',
    zone: 'flats',
    title: 'The Second Volume',
    summary: 'Three caravan deliveries turned passing wagons into neighbors; six turned Neonstead into a settlement worth naming on trade charts.',
    unlocked: state => countCaravanDeliveries(state) >= 3,
  },
  {
    id: 'colony-lantern-square',
    zone: 'flats',
    title: 'A Square Worth Staying In',
    summary: 'Lantern strings, benches, and planters softened bare alloy into a courtyard where nobody apologized for lingering after dusk.',
    unlocked: state => state.decorations.length >= 2,
  },
  {
    id: 'ark-full-restoration',
    zone: 'coast',
    title: 'Lights Along the Hull',
    summary: 'Medbay, hydroponics, fabricator, and signal archive together proved the Ark was not a monument to escape, but a workshop for tomorrow.',
    unlocked: state => state.arkProjects.length >= 4,
  },
] as const

export const SIDE_QUEST_ARCS: readonly SideQuestArc[] = [
  {
    id: 'survey-all-zones',
    title: 'Chart the Six Horizons',
    giver: 'Lyra Voss',
    zone: 'ruins',
    objective: 'Explore all six frontier zones across the map.',
    rewardNote: 'Unlocks the complete regional chronicle across the ridge.',
    progress: state => ({ current: Math.min(6, state.discovered.length), total: 6 }),
  },
  {
    id: 'welcome-full-crew',
    title: 'Four Around the Fire',
    giver: 'Kael Vance',
    zone: 'flats',
    objective: 'Recruit Kael, Nova, Lyra, and Jax to the colony.',
    rewardNote: 'Activates every crew campfire tale and training branch.',
    progress: state => ({
      current: (['kael', 'nova', 'lyra', 'jax'] as const).filter(id => state.crew[id] !== undefined).length,
      total: 4,
    }),
  },
  {
    id: 'caravan-bond',
    title: 'Permanent Column',
    giver: 'Mira Sen',
    zone: 'flats',
    objective: 'Complete six rotating supply deliveries for Mira, Tobin, and Ila.',
    rewardNote: 'Advances caravan camp arcs toward the settlement seal.',
    progress: state => ({ current: Math.min(6, countCaravanDeliveries(state)), total: 6 }),
  },
  {
    id: 'lantern-courtyard',
    title: 'Warm the Square',
    giver: 'Ila Ren',
    zone: 'flats',
    objective: 'Place three colony decorations around Ember Flats.',
    rewardNote: 'Unlocks ambient home reflections at the campfire.',
    progress: state => ({ current: Math.min(3, state.decorations.length), total: 3 }),
  },
  {
    id: 'restore-ark-systems',
    title: 'Heart of the Hull',
    giver: 'Nova 7',
    zone: 'coast',
    objective: 'Restore four Ark systems after boarding Ion Coast.',
    rewardNote: 'Permanently boosts colony energy, harvest, and signal reach.',
    progress: state => ({ current: Math.min(4, state.arkProjects.length), total: 4 }),
  },
  {
    id: 'recover-field-records',
    title: 'Keepers of the Salt Road',
    giver: 'Tobin Vale',
    zone: 'strand',
    objective: 'Recover five frontier site records across the wilds.',
    rewardNote: 'Adds recovered landmark stories to the evening campfire.',
    progress: state => ({ current: Math.min(5, countRecovered(state)), total: 5 }),
  },
] as const

export function unlockedChronicles(state: State): ChronicleEntry[] {
  return FRONTIER_CHRONICLES.filter(entry => entry.unlocked(state))
}

export function activeSideQuest(state: State): SideQuestArc | undefined {
  return SIDE_QUEST_ARCS.find(quest => {
    const { current, total } = quest.progress(state)
    return current < total
  })
}

export function completedSideQuests(state: State): SideQuestArc[] {
  return SIDE_QUEST_ARCS.filter(quest => {
    const { current, total } = quest.progress(state)
    return current >= total
  })
}
