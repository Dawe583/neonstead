import { describe, expect, it } from 'vitest'
import { journalEntries } from './journal'
import { newState } from './state'

describe('expedition journal', () => {
  it('always opens with the Warden’s first entry and the starting sector', () => {
    const entries = journalEntries(newState())
    expect(entries[0]).toMatchObject({ id: 'opening', title: 'Warden’s journal' })
    expect(entries[0].body).toContain('Kael Vance')
    expect(entries[1]).toMatchObject({ id: 'sector-flats', title: 'Ember Flats', meta: 'Sector discovered' })
  })

  it('adds only discovered sectors in travel order', () => {
    const s = newState()
    s.discovered = ['flats', 'coast', 'ruins']
    const sectorIds = journalEntries(s).filter(entry => entry.kind === 'sector').map(entry => entry.id)
    expect(sectorIds).toEqual(['sector-flats', 'sector-ruins', 'sector-coast'])
  })

  it('derives charted and recovered site entries without extra save fields', () => {
    const s = newState()
    s.sites.lantern = 'charted'
    s.sites.station = 'recovered'
    const entries = journalEntries(s)
    const lantern = entries.find(entry => entry.id === 'site-lantern')!
    const station = entries.find(entry => entry.id === 'site-station')!
    expect(lantern.meta).toBe('Ember Flats · field record charted')
    expect(lantern.body).toContain('FIRST WINTER')
    expect(lantern.body).not.toContain('winter scarf')
    expect(station.meta).toBe('Glassline Ruins · cache recovered')
    expect(station.body).toContain('LAST TRAIN')
    expect(station.body).toContain('stationmaster’s key')
    expect(entries.some(entry => entry.id === 'site-yard')).toBe(false)
  })

  it('archives caravan arrival, completed settler requests and decorations in deterministic order', () => {
    const s = newState()
    s.caravan.arrived = true
    s.caravan.requests.tobin = 'done'
    s.caravan.requests.mira = 'done'
    s.decorations = ['signalBanner', 'waylights']
    const entries = journalEntries(s)
    const colonyIds = entries.filter(entry => entry.kind === 'colony').map(entry => entry.id)
    expect(colonyIds).toEqual(['colony-caravan', 'settler-mira', 'settler-tobin', 'decoration-waylights', 'decoration-signalBanner'])
    expect(entries.find(entry => entry.id === 'colony-caravan')?.body).toContain('Forty-seven')
    expect(entries.find(entry => entry.id === 'settler-mira')?.body).toContain('brake shoes')
    expect(entries.find(entry => entry.id === 'decoration-waylights')?.meta).toBe('Colony decoration placed')
  })

  it('omits living-colony milestones before the caravan arrives', () => {
    const entries = journalEntries(newState())
    expect(entries.some(entry => entry.kind === 'colony')).toBe(false)
  })

})
