import { describe, expect, it } from 'vitest'
import { newState } from '../../systems/state'
import {
  JOURNAL_PAGE_SIZE,
  filterCounts,
  selectCasebook,
  selectJournal,
} from './journalViewModel'

describe('selectJournal', () => {
  it('wraps the real archive: opening entry first, starting sector included', () => {
    const vm = selectJournal(newState())
    expect(vm.entries[0]).toMatchObject({ id: 'opening', kind: 'journal' })
    expect(vm.entries.some(e => e.id === 'sector-flats')).toBe(true)
    expect(vm.counts.all).toBe(vm.allEntries.length)
    expect(vm.total).toBe(vm.allEntries.length)
    expect(vm.page).toBe(0)
    expect(vm.pageSize).toBe(JOURNAL_PAGE_SIZE)
    expect(vm.hasPrev).toBe(false)
  })

  it('does not mutate state or the underlying entries', () => {
    const s = newState()
    const before = JSON.stringify(s)
    const vm = selectJournal(s)
    expect(JSON.stringify(s)).toBe(before)
    expect(vm.allEntries.length).toBeGreaterThan(0)
  })

  it('filters by kind and exposes live counts', () => {
    const s = newState()
    s.story = 'triangulate'
    s.sites.lantern = 'charted'
    s.caravan.arrived = true

    const all = selectJournal(s)
    expect(all.counts).toMatchObject({ chapter: 1, site: 1, colony: 1, clue: 0 })
    expect(filterCounts(all.allEntries)).toEqual(all.counts)

    const chapters = selectJournal(s, 'chapter')
    expect(chapters.entries.map(e => e.id)).toEqual(['chapter-1'])
    expect(chapters.total).toBe(1)

    const sites = selectJournal(s, 'site')
    expect(sites.entries.map(e => e.id)).toEqual(['site-lantern'])

    const colony = selectJournal(s, 'colony')
    expect(colony.entries.map(e => e.id)).toEqual(['colony-caravan'])
  })

  it('finds entries by free text across title, meta and body', () => {
    const s = newState()
    const byTitle = selectJournal(s, 'all', 0, 'warden')
    expect(byTitle.entries.some(e => e.id === 'opening')).toBe(true)

    const byBody = selectJournal(s, 'all', 0, 'Kael Vance')
    expect(byBody.entries.some(e => e.id === 'opening')).toBe(true)

    const none = selectJournal(s, 'all', 0, 'zzz-no-such-word-xyz')
    expect(none.entries).toEqual([])
    expect(none.isEmpty).toBe(true)
    expect(none.rangeStart).toBe(0)
    expect(none.rangeEnd).toBe(0)
  })

  it('scopes text search to the active kind filter', () => {
    const s = newState()
    s.story = 'triangulate'
    // "Chapter" appears in the chapter title but no journal entry body match is required;
    // searching within the chapter filter must never leak other kinds.
    const vm = selectJournal(s, 'chapter', 0, 'light')
    expect(vm.entries.every(e => e.kind === 'chapter')).toBe(true)
    expect(vm.entries.length).toBe(1)

    const missed = selectJournal(s, 'chapter', 0, 'Kael Vance')
    expect(missed.entries).toEqual([])
  })

  it('paginates with a custom page size, range labels and clamped pages', () => {
    const s = newState()
    s.story = 'triangulate' // opening, chapter-1, sector-flats = 3 entries
    const p1 = selectJournal(s, 'all', 0, '', 2)
    expect(p1.entries.map(e => e.id)).toEqual(['opening', 'chapter-1'])
    expect(p1.pageCount).toBe(2)
    expect(p1.rangeStart).toBe(1)
    expect(p1.rangeEnd).toBe(2)
    expect(p1.hasNext).toBe(true)
    expect(p1.hasPrev).toBe(false)

    const p2 = selectJournal(s, 'all', 1, '', 2)
    expect(p2.entries.map(e => e.id)).toEqual(['sector-flats'])
    expect(p2.rangeStart).toBe(3)
    expect(p2.rangeEnd).toBe(3)
    expect(p2.hasNext).toBe(false)
    expect(p2.hasPrev).toBe(true)

    // Out-of-range page clamps to the last page.
    const clamped = selectJournal(s, 'all', 99, '', 2)
    expect(clamped.page).toBe(1)
    expect(clamped.entries.map(e => e.id)).toEqual(['sector-flats'])

    // Negative / NaN page falls back to the first page.
    expect(selectJournal(s, 'all', -3, '', 2).page).toBe(0)
    expect(selectJournal(s, 'all', Number.NaN, '', 2).page).toBe(0)
  })

  it('resets pagination math to a single empty page for empty filters', () => {
    const vm = selectJournal(newState(), 'clue', 5, '', 6)
    expect(vm.entries).toEqual([])
    expect(vm.pageCount).toBe(1)
    expect(vm.page).toBe(0)
    expect(vm.isEmpty).toBe(true)
    expect(vm.isFilterEmpty).toBe(true)
  })

  it('includes placed decorations as colony entries after mutation', () => {
    const s = newState()
    s.caravan.arrived = true
    s.decorations = ['waylights']
    const vm = selectJournal(s, 'colony')
    expect(vm.entries.some(e => e.id === 'decoration-waylights')).toBe(true)
    const card = vm.entries.find(e => e.id === 'decoration-waylights')!
    expect(card.title).toBe('Waylight string')
    expect(card.meta).toBe('Colony decoration placed')
  })
})

describe('selectCasebook', () => {
  it('is empty for a fresh state (no scan, no charted caches)', () => {
    const cb = selectCasebook(newState())
    expect(cb.empty).toBe(true)
    expect(cb.signs).toEqual([])
    expect(cb.records).toEqual([])
    expect(cb.signCounts).toEqual({ total: 0, recovered: 0, open: 0, closed: 0 })
    expect(cb.scannedToday).toBe(false)
  })

  it('lists non-cache deduction records once the scanner and facilities are online', () => {
    const s = newState()
    s.structures.push('relay', 'greenhouse')
    s.scannedDay = s.day
    const cb = selectCasebook(s)
    expect(cb.empty).toBe(false)
    expect(cb.scannedToday).toBe(true)
    expect(cb.records.some(e => e.id === 'clue-relay-phase')).toBe(true)
    expect(cb.records.some(e => e.id === 'clue-greenhouse-pairing')).toBe(true)
    expect(cb.signs).toEqual([])
  })

  it('derives cache signs with authoritative open/closed/recovered status', () => {
    const s = newState()
    s.structures.push('relay', 'greenhouse')
    s.scannedDay = s.day
    s.sites.signalhive = 'charted'

    const closed = selectCasebook(s)
    const sign = closed.signs.find(x => x.siteId === 'signalhive')
    expect(sign).toBeDefined()
    expect(sign?.name).toBe('Glassline Signal Hive')
    expect(sign?.status).toBe('closed')
    expect(sign?.signLine).toBe('Current sign: closed')
    expect(sign?.clue).not.toContain('Current sign')
    expect(closed.signCounts).toMatchObject({ total: 1, closed: 1, open: 0, recovered: 0 })

    // Calibrating the relay today opens the Signal Hive lock.
    s.calibratedDay = s.day
    const open = selectCasebook(s)
    expect(open.signs.find(x => x.siteId === 'signalhive')?.status).toBe('open')
    expect(open.signCounts.open).toBe(1)

    // Recovered caches stay recovered regardless of the lock selector.
    s.sites.signalhive = 'recovered'
    const recovered = selectCasebook(s)
    expect(recovered.signs.find(x => x.siteId === 'signalhive')?.status).toBe('recovered')
    expect(recovered.signCounts.recovered).toBe(1)
  })

  it('keeps time-of-day locks consistent with the simulation (Sunspire morning)', () => {
    const s = newState()
    s.sites.solarspur = 'charted'
    // newState starts at 08:00 — first-light window (05:30–12:00) is open.
    const morning = selectCasebook(s).signs.find(x => x.siteId === 'solarspur')
    expect(morning?.status).toBe('open')

    s.time = 12 * 60 + 1
    const noon = selectCasebook(s).signs.find(x => x.siteId === 'solarspur')
    expect(noon?.status).toBe('closed')
  })
})
