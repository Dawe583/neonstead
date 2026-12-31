/**
 * Journal + scanner casebook view-models (L19).
 *
 * Pure layer: the real archive derivation stays in `systems/journal.ts`
 * (journalEntries / filters / counts). This module only adds the UI concerns
 * the React modal needs — text search, pagination, kind presentation metadata
 * and a structured casebook sign list — without mutating State.
 */
import {
  filterJournalEntries,
  journalEntries,
  journalFilterCounts,
  journalFilters,
} from '../../systems/journal'
import type { JournalEntry, JournalFilter, JournalKind } from '../../systems/journal'
import { cacheLockOpen } from '../../systems/state'
import type { State } from '../../systems/state'
import { siteIds } from '../../data/expedition'
import type { SiteId } from '../../data/expedition'

export { journalFilters }
export type { JournalEntry, JournalFilter, JournalKind }

/** The old Phaser modal showed 2 dense cards; the React cards are compact. */
export const JOURNAL_PAGE_SIZE = 6

export interface JournalKindMeta {
  /** Short badge rendered on each entry card. */
  badge: string
  /** Tab label (plural for filter tabs). */
  tab: string
  /** CSS modifier suffix, e.g. `nj-kind--site`. */
  accent: string
}

export const JOURNAL_KIND_META: Record<JournalKind, JournalKindMeta> = {
  journal: { badge: 'Journal', tab: 'Journal', accent: 'journal' },
  chapter: { badge: 'Chapter', tab: 'Chapters', accent: 'chapter' },
  sector: { badge: 'Sector', tab: 'Sectors', accent: 'sector' },
  site: { badge: 'Site', tab: 'Sites', accent: 'site' },
  colony: { badge: 'Colony', tab: 'Colony', accent: 'colony' },
  clue: { badge: 'Casebook', tab: 'Clues', accent: 'clue' },
}

export const JOURNAL_FILTER_TAB_LABEL: Record<JournalFilter, string> = {
  all: 'All',
  journal: JOURNAL_KIND_META.journal.tab,
  chapter: JOURNAL_KIND_META.chapter.tab,
  sector: JOURNAL_KIND_META.sector.tab,
  site: JOURNAL_KIND_META.site.tab,
  colony: JOURNAL_KIND_META.colony.tab,
  clue: JOURNAL_KIND_META.clue.tab,
}

export type JournalFilterCounts = Record<JournalFilter, number>

/** Re-exported under the lane-required name. */
export function filterCounts(entries: readonly JournalEntry[]): JournalFilterCounts {
  return journalFilterCounts(entries)
}

export interface JournalViewModel {
  /** Entries on the current page only. */
  entries: JournalEntry[]
  /** Full derived archive (unfiltered). */
  allEntries: JournalEntry[]
  counts: JournalFilterCounts
  filter: JournalFilter
  query: string
  page: number
  pageSize: number
  /** Entries matching filter + query, before pagination. */
  total: number
  pageCount: number
  /** 1-based range for the "Entries X–Y / Z" line; 0 when empty. */
  rangeStart: number
  rangeEnd: number
  hasPrev: boolean
  hasNext: boolean
  isEmpty: boolean
  isFilterEmpty: boolean
}

function clampPage(page: number, pageCount: number): number {
  if (!Number.isFinite(page)) return 0
  return Math.min(Math.max(0, Math.trunc(page)), Math.max(0, pageCount - 1))
}

/**
 * Selects one page of the archive.
 *
 * @param state  live game state (never mutated)
 * @param filter kind tab (`all` by default)
 * @param page   zero-based page index; out-of-range values are clamped
 * @param query  optional free-text query across title / meta / body
 */
export function selectJournal(
  state: State,
  filter: JournalFilter = 'all',
  page = 0,
  query = '',
  pageSize: number = JOURNAL_PAGE_SIZE,
): JournalViewModel {
  const allEntries = journalEntries(state)
  const counts = journalFilterCounts(allEntries)

  const kindFiltered = filterJournalEntries(allEntries, filter)
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const searched = normalizedQuery.length === 0
    ? kindFiltered
    : kindFiltered.filter(entry =>
      `${entry.title}\n${entry.meta}\n${entry.body}`.toLocaleLowerCase().includes(normalizedQuery),
    )

  const size = Number.isFinite(pageSize) && pageSize > 0 ? Math.trunc(pageSize) : JOURNAL_PAGE_SIZE
  const pageCount = Math.max(1, Math.ceil(searched.length / size))
  const safePage = clampPage(page, pageCount)
  const start = safePage * size
  const entries = searched.slice(start, start + size)

  return {
    entries,
    allEntries,
    counts,
    filter,
    query,
    page: safePage,
    pageSize: size,
    total: searched.length,
    pageCount,
    rangeStart: searched.length === 0 ? 0 : start + 1,
    rangeEnd: Math.min(start + size, searched.length),
    hasPrev: safePage > 0,
    hasNext: safePage < pageCount - 1,
    isEmpty: searched.length === 0,
    isFilterEmpty: kindFiltered.length === 0,
  }
}

/* ------------------------------------------------------------------ */
/* Scanner casebook                                                    */
/* ------------------------------------------------------------------ */

export type CacheSignStatus = 'recovered' | 'open' | 'closed'

export interface CasebookSignVM {
  /** Source journal clue entry id (`clue-cache-<site>`). */
  key: string
  siteId: string
  /** Site name with the trailing " cache sign" removed. */
  name: string
  status: CacheSignStatus
  /** Clue text with the machine "Current sign: …" suffix removed. */
  clue: string
  /** Exact sign sentence from the archive, e.g. "Current sign: open". */
  signLine: string | null
}

export interface CasebookViewModel {
  /** Structured cache-lock signs (one per charted cache clue). */
  signs: CasebookSignVM[]
  /** Non-cache deduction records (weather signs, arcs, tallies…). */
  records: JournalEntry[]
  /** Every casebook clue entry, in archive order. */
  clues: JournalEntry[]
  signCounts: {
    total: number
    recovered: number
    open: number
    closed: number
  }
  /** True when today's sky scan has been performed. */
  scannedToday: boolean
  empty: boolean
}

const CACHE_CLUE_PREFIX = 'clue-cache-'
const SIGN_SUFFIX_RE = /\s*Current sign: (open|closed|recovered)\.?\s*$/i

function resolveSignStatus(state: State, siteId: string, archived: string): CacheSignStatus {
  const id = siteId as SiteId
  if (state.sites[id] === 'recovered') return 'recovered'
  if (siteIds.includes(id) && cacheLockOpen(state, id)) return 'open'
  // The archive sentence is the fallback if a lock has no selector yet.
  if (archived === 'open' || archived === 'recovered') return archived
  return 'closed'
}

/**
 * Builds the scanner casebook view-model from the SAME journal derivation the
 * shipped client uses. Cache signs are then re-classified authoritatively from
 * State via `cacheLockOpen` (the exact selector the simulation uses).
 */
export function selectCasebook(state: State): CasebookViewModel {
  const clues = journalEntries(state).filter(entry => entry.kind === 'clue')

  const signs: CasebookSignVM[] = clues
    .map(entry => {
      if (!entry.id.startsWith(CACHE_CLUE_PREFIX)) return null
      const siteId = entry.id.slice(CACHE_CLUE_PREFIX.length)
      // `clue-cache-progress` shares the prefix but is a tally record, not a sign.
      if (!siteIds.includes(siteId as SiteId)) return null
      const match = entry.body.match(SIGN_SUFFIX_RE)
      const archived = (match?.[1]?.toLocaleLowerCase() ?? 'closed') as CacheSignStatus
      const signLine = match ? `Current sign: ${match[1].toLocaleLowerCase()}` : null
      const sign: CasebookSignVM = {
        key: entry.id,
        siteId,
        name: entry.title.replace(/\s*cache sign$/i, ''),
        status: resolveSignStatus(state, siteId, archived),
        clue: entry.body.replace(SIGN_SUFFIX_RE, '').trim(),
        signLine,
      }
      return sign
    })
    .filter((sign): sign is CasebookSignVM => sign !== null)

  const signKeys = new Set(signs.map(sign => sign.key))
  const records = clues.filter(entry => !signKeys.has(entry.id))

  const signCounts = signs.reduce(
    (acc, sign) => {
      acc.total += 1
      acc[sign.status] += 1
      return acc
    },
    { total: 0, recovered: 0, open: 0, closed: 0 },
  )

  return {
    signs,
    records,
    clues,
    signCounts,
    scannedToday: state.scannedDay > 0 && state.scannedDay === state.day,
    empty: clues.length === 0,
  }
}
