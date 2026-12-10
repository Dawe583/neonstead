import { SITES, siteIds } from '../data/expedition'
import { FIRST_JOURNAL } from '../data/story'
import { ZONES } from '../data/world'
import type { Zone } from '../data/world'
import type { State } from './state'

export type JournalEntry = {
  id: string
  kind: 'journal' | 'sector' | 'site'
  title: string
  meta: string
  body: string
}

const sectorOrder: Zone[] = ['flats', 'ruins', 'dunes', 'canopy', 'coast']

export function journalEntries(s: State): JournalEntry[] {
  const entries: JournalEntry[] = [{
    id: 'opening',
    kind: 'journal',
    title: 'Warden’s journal',
    meta: 'Day 1 · Ember Flats',
    body: FIRST_JOURNAL,
  }]

  for (const zone of sectorOrder.filter(zone => s.discovered.includes(zone))) {
    entries.push({
      id: `sector-${zone}`,
      kind: 'sector',
      title: ZONES[zone].name,
      meta: 'Sector discovered',
      body: ZONES[zone].text,
    })
  }

  for (const id of siteIds) {
    const status = s.sites[id]
    if (!status) continue
    const site = SITES[id]
    entries.push({
      id: `site-${id}`,
      kind: 'site',
      title: site.name,
      meta: `${ZONES[site.zone].name} · ${status === 'recovered' ? 'cache recovered' : 'field record charted'}`,
      body: status === 'recovered' ? `${site.log.text}\n\n${site.cache.text}` : site.log.text,
    })
  }

  return entries
}
