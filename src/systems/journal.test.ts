import { describe, expect, it } from 'vitest'
import { caravanOrder } from '../data/caravan'
import { frontierCareSiteIds, siteIds } from '../data/expedition'
import { ARK_PROJECTS, arkProjectOrder } from '../data/story'
import { fieldAction } from './fieldAction'
import { epilogueNextStop, filterJournalEntries, journalEntries, journalFilterCounts } from './journal'
import { canOccupy, currentTarget, grandPatternNight, interact, newState, world } from './state'

describe('expedition journal', () => {
  it('always opens with the Warden’s first entry and the starting sector', () => {
    const entries = journalEntries(newState())
    expect(entries[0]).toMatchObject({ id: 'opening', title: 'Warden’s journal' })
    expect(entries[0].body).toContain('Kael Vance')
    expect(entries[1]).toMatchObject({ id: 'sector-flats', title: 'Ember Flats', meta: 'Sector discovered' })
  })

  it('updates the first-page route from Kael to the relay without changing the saved expedition', () => {
    const s = newState()
    const route = () => {
      const before = JSON.stringify(s)
      const entries = journalEntries(s)
      expect(JSON.stringify(s)).toBe(before)
      expect(entries[1]).toMatchObject({ kind: 'journal', id: 'first-signal-next-stop' })
      expect(filterJournalEntries(entries, 'journal')).toEqual(entries.slice(0, 2))
      expect(journalFilterCounts(entries).journal).toBe(2)
      return entries[1]
    }
    const at = (x: number, y: number) => {
      Object.assign(s, world({ x, y }))
      expect(canOccupy(s, s.x, s.y)).toBe(true)
      return fieldAction(s, undefined, currentTarget(s))
    }
    const use = (x: number, y: number, type: string) => {
      const field = at(x, y)
      if (field?.kind !== 'outside') throw new Error('Expected outside action at ' + [x, y])
      expect(field.target.type).toBe(type)
      interact(s, field.target)
    }

    use(40, 30, 'crew')
    expect(route()).toMatchObject({ title: 'Next stop · Salvage wreck', meta: 'Crew 1/4 · Built 0/3' })
    expect(route().body).toContain('3 Alloy + 1 Circuit. Salvage wrecks. Gold marker: 2 tiles east, 4 tiles south.')
    use(42, 33, 'salvage')
    expect(route().title).toBe('Next stop · Field Habitat')
    expect(route().body).toContain('Cost: 3 Alloy + 1 Circuit and 2 energy. Gold marker: 8 tiles north.')
    use(42, 26, 'build')
    expect(route().title).toBe('Next stop · Nova 7')
    use(45, 25, 'crew')
    expect(route().body).toContain('Water Condenser: 3 Alloy + 1 Circuit')
    use(38, 26, 'salvage')
    expect(route().title).toBe('Next stop · Water Condenser')
    use(50, 25, 'build')
    expect(route().title).toBe('Next stop · Lyra Voss')
    use(55, 26, 'crew')
    expect(route().title).toBe('Next stop · Jax Calder')
    use(56, 35, 'crew')
    expect(route().body).toContain('Signal Relay: 3 Alloy + 2 Circuits')
    use(57, 30, 'salvage')
    expect(route().body).toContain('Cost: 4 Alloy + 2 Circuits and 2 energy.')

    // A side trip leaves enough materials but not enough energy to build.
    use(38, 35, 'salvage')
    for (let i = 0; i < 3; i++) use(48, 33, 'crop')
    expect(s.energy).toBe(1)
    expect(route().title).toBe('Next stop · Lantern camp')
    expect(route().body).toContain('Rest at the lantern camp to continue. Gold marker: 3 tiles west, 2 tiles north.')
    use(46, 31, 'camp')
    expect(route().body).toContain('Build the Signal Relay')
    use(55, 31, 'build')
    expect(at(55, 31)?.label).toBe('Enter Signal Relay')
    expect(route().meta).toBe('Crew 4/4 · Built 3/3')
    expect(route().body).toContain('Stand outside on the west side and choose “Answer the signal”.')
    expect(at(54, 30)?.label).toBe('Answer the signal')
    use(54, 30, 'activate')
    expect(s.story).toBe('triangulate')
    expect(journalEntries(s).slice(0, 3).map(e => e.id)).toEqual(['opening', 'chapter-1', 'sector-flats'])
  })

  it('adds only discovered sectors in travel order', () => {
    const s = newState()
    s.discovered = ['flats', 'strand', 'coast', 'ruins']
    const sectorIds = journalEntries(s).filter(entry => entry.kind === 'sector').map(entry => entry.id)
    expect(sectorIds).toEqual(['sector-flats', 'sector-ruins', 'sector-coast', 'sector-strand'])
  })

  it('sends the last caravan request to Ila’s actual Ark shift until delivery', () => {
    const s = newState()
    s.story = 'epilogue'
    s.arkProjects = [...arkProjectOrder]
    s.caravan.requests = { mira: 'done', tobin: 'done' }
    // Day 4: clear in Ember Flats, rain on Ion Coast. The caravan follows Flats weather.
    Object.assign(s, world(ARK_PROJECTS.hydroponics), { day: 4, time: 12 * 60 })
    const target = currentTarget(s)!
    expect(target).toMatchObject({ type: 'settler', id: 'ila' })
    const entry = () => journalEntries(s).find(e => e.id === 'epilogue-next-stop')!
    expect(entry().meta).toContain('Ion Coast')
    expect(entry().body).toContain('Ark hydroponics')
    expect(entry().body).not.toContain('Ember Flats')
    interact(s, target)
    expect(entry().body).toContain('one Lumenleaf')
    s.inventory.crop = 1
    interact(s, target)
    expect(s.caravan.requests.ila).toBe('done')
    expect(epilogueNextStop(s)?.category).not.toBe('caravan')
  })

  it('tracks both directions of Ila’s commute, night watch and rain shelter', () => {
    const s = newState()
    s.story = 'epilogue'
    s.arkProjects = [...arkProjectOrder]
    s.caravan.requests = { mira: 'done', tobin: 'done', ila: 'accepted' }
    const at = (time: number, day = 4) => epilogueNextStop({ ...s, time, day })!.body
    expect(at(7 * 60 + 45)).toMatch(/heading to Ark hydroponics/)
    expect(at(18 * 60 + 15)).toMatch(/returning to .*Ember Flats/)
    expect(at(23 * 60)).toContain('Ember Flats')
    expect(at(12 * 60, 2)).toContain('Ember Flats')
  })

  it('covers every zone defined in ZONES without dropping Saltstrand Flats', () => {
    const s = newState()
    s.discovered = ['flats', 'ruins', 'dunes', 'canopy', 'coast', 'strand']
    const sectors = journalEntries(s).filter(entry => entry.kind === 'sector')
    expect(sectors.map(entry => entry.id)).toEqual([
      'sector-flats',
      'sector-ruins',
      'sector-dunes',
      'sector-canopy',
      'sector-coast',
      'sector-strand',
    ])
    expect(sectors[5]).toMatchObject({ title: 'Saltstrand Flats', meta: 'Sector discovered' })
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



  it('archives completed Ark restoration projects in project order', () => {
    const s = newState()
    s.arkProjects = ['fabricator', 'medbay']
    const entries = journalEntries(s).filter(entry => entry.kind === 'colony')
    expect(entries.map(entry => entry.id)).toEqual(['ark-medbay', 'ark-fabricator'])
    expect(entries[0].title).toBe('Restore Ark medbay')
    expect(entries[0].meta).toBe('Ark restoration complete')
    expect(entries[0].body).toContain('clean oxygen metrics')
    expect(entries[0].body).toContain('+2 maximum energy')
    expect(journalEntries(newState()).some(entry => entry.id.startsWith('ark-'))).toBe(false)
  })

  it('adds one colony milestone only after every Ark restoration project is complete', () => {
    const s = newState()
    s.arkProjects = ['medbay', 'hydroponics']
    expect(journalEntries(s).some(entry => entry.id === 'ark-restoration-complete')).toBe(false)
    s.arkProjects.push('fabricator', 'signalArchive', 'shuttleBay')
    const colony = journalEntries(s).filter(entry => entry.kind === 'colony')
    expect(colony.map(entry => entry.id)).toEqual(['ark-medbay', 'ark-hydroponics', 'ark-fabricator', 'ark-signalArchive', 'ark-shuttleBay', 'ark-restoration-complete'])
    const milestone = colony.at(-1)!
    expect(milestone.title).toBe('The Ark breathes again')
    expect(milestone.meta).toBe('All restoration projects complete')
    expect(milestone.body).toContain('people move through it')
  })



  it('adds one colony milestone only after every decoration is placed', () => {
    const s = newState()
    s.caravan.arrived = true
    s.decorations = ['waylights', 'memorialPlanter', 'signalBanner', 'memoryBench', 'beaconWindchime', 'arkMemoryArch', 'seedTapestry']
    expect(journalEntries(s).some(entry => entry.id === 'colony-decorations-complete')).toBe(false)
    s.decorations.push('tideGlassLantern')
    const colony = journalEntries(s).filter(entry => entry.kind === 'colony')
    expect(colony.map(entry => entry.id)).toEqual([
      'colony-caravan',
      'decoration-waylights',
      'decoration-memorialPlanter',
      'decoration-signalBanner',
      'decoration-memoryBench',
      'decoration-beaconWindchime',
      'decoration-arkMemoryArch',
      'decoration-seedTapestry',
      'decoration-tideGlassLantern',
      'colony-decorations-complete',
    ])
    const milestone = colony.at(-1)!
    expect(milestone.title).toBe('The colony square glows')
    expect(milestone.meta).toBe('All decorations placed')
    expect(milestone.body).toContain('not a requirement')
  })

  it('adds the completion reflection only after it is witnessed in a finished colony', () => {
    const s = newState()
    s.story = 'epilogue'
    s.arkProjects = ['medbay', 'hydroponics', 'fabricator', 'signalArchive', 'shuttleBay']
    s.decorations = ['waylights', 'memorialPlanter', 'signalBanner', 'memoryBench', 'beaconWindchime', 'arkMemoryArch', 'seedTapestry', 'tideGlassLantern']
    expect(journalEntries(s).some(entry => entry.id === 'ark-completion-reflection')).toBe(false)

    s.arkReflection = true
    s.arkProjects = []
    expect(journalEntries(s).some(entry => entry.id === 'ark-completion-reflection')).toBe(false)

    s.arkProjects = ['medbay', 'hydroponics', 'fabricator', 'signalArchive', 'shuttleBay']
    const colony = journalEntries(s).filter(entry => entry.kind === 'colony')
    const reflection = colony.at(-1)!
    expect(reflection.id).toBe('ark-completion-reflection')
    expect(reflection.title).toBe('Home large enough')
    expect(reflection.meta).toBe('Completion reflection witnessed')
    expect(reflection.body).toContain('both ship and settlement')
    expect(reflection.body).toContain('not a requirement')
  })

  it('keeps the Terminus casebook sign in step with the line and a recovered drawer', () => {
    const s = newState()
    const sign = () => journalEntries(s).find(entry => entry.id === 'clue-cache-terminus')?.body
    s.structures.push('maglev')
    expect(sign()).toBeUndefined()
    s.sites.terminus = 'charted'
    expect(sign()).toContain('Current sign: closed')
    expect(journalEntries(s).some(entry => entry.id === 'clue-cache-progress')).toBe(true)
    s.maglevRideDay = s.day
    expect(sign()).toContain('Current sign: open')
    s.day++
    expect(sign()).toContain('Current sign: closed')
    s.upgrades.maglev = 3
    expect(sign()).toContain('Current sign: open')
    s.sites.terminus = 'recovered'
    expect(sign()).toContain('Current sign: recovered')
  })

  it('adds scanner casebook clues only from unlocked scan, relay and site knowledge', () => {
    expect(journalEntries(newState()).some(entry => entry.kind === 'clue')).toBe(false)

    const s = newState()
    s.structures.push('relay', 'greenhouse')
    s.scannedDay = s.day
    s.sites.solarspur = 'charted'
    s.sites.signalhive = 'charted'
    s.sites.rootvault = 'charted'
    s.sites.sporeloom = 'charted'
    s.sites.reefpost = 'charted'
    s.sites.tidewell = 'charted'
    s.sites.heliograph = 'charted'
    s.sites.bloomvault = 'charted'
    s.sites.viaduct = 'charted'
    s.sites.eastreach = 'charted'
    s.sites.tidepools = 'charted'
    s.sites.mirrorcrag = 'charted'
    s.sites.tithehouse = 'charted'
    s.sites.switchtower = 'charted'
    s.sites.keepermark = 'charted'
    s.sites.milepost = 'charted'
    s.sites.wainwright = 'charted'
    s.sites.overlook = 'charted'
    const clues = journalEntries(s).filter(entry => entry.kind === 'clue')
    expect(clues.map(entry => entry.id)).toEqual([
      'clue-relay-phase',
      'clue-greenhouse-pairing',
      'clue-cache-progress',
      'clue-cache-solarspur',
      'clue-cache-signalhive',
      'clue-cache-rootvault',
      'clue-cache-sporeloom',
      'clue-cache-reefpost',
      'clue-cache-tidewell',
      'clue-cache-heliograph',
      'clue-cache-bloomvault',
      'clue-cache-viaduct',
      'clue-cache-eastreach',
      'clue-cache-tidepools',
      'clue-cache-mirrorcrag',
      'clue-cache-tithehouse',
      'clue-cache-switchtower',
      'clue-cache-keepermark',
      'clue-cache-milepost',
      'clue-cache-wainwright',
      'clue-cache-overlook',
      'clue-care-synergy',
      'clue-casebook-complete',
    ])
    expect(clues[0].meta).toBe('Scanner casebook')
    expect(clues[0].body).toContain('cyan')
    expect(clues[0].body).toContain('amber')
    expect(clues[1].body).toContain('ember-dust static')
    expect(clues[1].body).toContain('Emberroot pairing: inactive')
    expect(clues[1].body).toContain('Lumenleaf pairing: inactive')
    expect(clues[3].body).toContain('first light')
    expect(clues[3].body).toContain('Current sign: open')
    expect(clues[4].body).toContain('settlement relay')
    expect(clues[4].body).toContain('Current sign: closed')
    expect(clues[6].body).toContain('neon rain')
    expect(clues[7].body).toContain('green flashes')
    expect(clues[8].body).toContain('charged sky')
    expect(clues[9].body).toContain('first light')
    expect(clues[9].body).toContain('ember dust')
    expect(clues[10].body).toContain('dust-paired Emberroot')
    expect(clues[10].body).toContain('rain-paired Lumenleaf')
    expect(clues[11].body).toContain('moving capsule')
    expect(clues[12].body).toContain('dusk')
    expect(clues[13].body).toContain('ledger')
    expect(clues[14].body).toContain('midday')
    expect(clues[15].body).toContain('tithe takes nothing')
    expect(clues[16].body).toContain('reading order')
    expect(clues[17].body).toContain('blood, not bone')
    expect(clues[18].body).toContain('calendar drum')
    expect(clues[19].body).toContain('proof of work')
    expect(clues[20].body).toContain('heliograph')
    expect(clues[21].title).toBe('Stewardship weather synergies')
    expect(clues[22].title).toBe('Casebook coverage complete')
    expect(clues[22].meta).toBe('Scanner casebook')
    expect(clues[22].body).toContain('not a requirement')

    s.nurseryPaired = true
    s.plotPaired = true
    const pairings = journalEntries(s).find(entry => entry.id === 'clue-greenhouse-pairing')?.body ?? ''
    expect(pairings).toContain('Emberroot pairing: active')
    expect(pairings).toContain('Lumenleaf pairing: active')

    s.sites.solarspur = 'recovered'
    expect(journalEntries(s).find(entry => entry.id === 'clue-cache-solarspur')?.body).toContain('Current sign: recovered')

    delete s.sites.reefpost
    expect(journalEntries(s).some(entry => entry.id === 'clue-casebook-complete')).toBe(false)
  })

  it('summarizes live stewardship synergies for charted outer sites', () => {
    expect(journalEntries(newState()).some(entry => entry.id === 'clue-care-synergy')).toBe(false)

    const s = newState()
    s.day = 20
    s.calibratedDay = 20
    s.sites.signalhive = 'charted'
    const active = journalEntries(s).find(entry => entry.id === 'clue-care-synergy')
    expect(active?.kind).toBe('clue')
    expect(active?.meta).toBe('Scanner casebook')
    expect(active?.body).toContain('Signal Hive care: bonus active')
    expect(active?.body).toContain('sign unrecorded')

    s.frontierSynergy.signalhive = 20
    const recordedReady = journalEntries(s).find(entry => entry.id === 'clue-care-synergy')
    expect(recordedReady?.body).toContain('bonus active; sign recorded')
    expect(recordedReady?.body).not.toContain('network active')

    s.frontierTriadDay = 18
    const linked = journalEntries(s).find(entry => entry.id === 'clue-care-synergy')
    expect(linked?.body).toContain('sign recorded; network active')

    s.frontierSynergy.signalhive = 17
    const dormant = journalEntries(s).find(entry => entry.id === 'clue-care-synergy')
    expect(dormant?.body).toContain('sign recorded; network dormant')

    s.frontierSynergy.signalhive = 20
    s.frontierCare.signalhive = 20
    const cooldown = journalEntries(s).find(entry => entry.id === 'clue-care-synergy')
    expect(cooldown?.body).toContain('Signal Hive care: ready in 3 days')

    const weather = newState()
    weather.day = 2
    weather.time = 12 * 60
    weather.sites.sporeloom = 'charted'
    weather.sites.tidewell = 'charted'
    const mixed = journalEntries(weather).find(entry => entry.id === 'clue-care-synergy')
    expect(mixed?.body).toContain('Sporeloom care: bonus active')
    expect(mixed?.body).toContain('Tidewell care: ready, no bonus')
  })

  it('summarizes outer triad signs separately from frontier network links', () => {
    const s = newState()
    s.day = 10
    s.time = 8 * 60
    s.sites.solarspur = 'charted'
    s.sites.rootvault = 'recovered'
    s.sites.reefpost = 'charted'
    s.frontierSynergy = { solarspur: 10, rootvault: 10, reefpost: 7 }
    s.outerTriadDay = 10

    const summary = journalEntries(s).find(entry => entry.id === 'clue-care-synergy')
    expect(summary?.body).toContain('Sunspire care: bonus active; sign recorded; network active')
    expect(summary?.body).toContain('Rootvault care: bonus active; sign recorded; network active')
    expect(summary?.body).toContain('Reeflight care: ready, no bonus; sign recorded; network dormant')

    const incomplete = newState()
    incomplete.day = 10
    incomplete.time = 8 * 60
    incomplete.sites.solarspur = 'charted'
    incomplete.frontierSynergy.solarspur = 10
    const unlinked = journalEntries(incomplete).find(entry => entry.id === 'clue-care-synergy')
    expect(unlinked?.body).toContain('Sunspire care: bonus active; sign recorded')
    expect(unlinked?.body).not.toContain('network active')

    const complete = journalEntries(s).find(entry => entry.id === 'clue-outer-triad')
    expect(complete?.kind).toBe('clue')
    expect(complete?.title).toBe('Outer triad complete')
    expect(complete?.body).toContain('first light')
  })

  it('shows a live six-sign checklist only on scanned unlocked alignment days', () => {
    const day = Array.from({ length: 90 }, (_, i) => i + 1)
      .find(value => grandPatternNight(value))!
    const s = newState()
    s.day = day
    s.time = 8 * 60
    s.frontierTriadDay = 1
    s.outerTriadDay = 1
    expect(journalEntries(s).some(entry => entry.id === 'clue-grand-checklist')).toBe(false)

    s.scannedDay = day
    const entries = journalEntries(s)
    const checklist = entries.find(entry => entry.id === 'clue-grand-checklist')
    expect(checklist?.title).toBe('Six-sign alignment checklist')
    expect(checklist?.body).toContain('First light: open')
    expect(checklist?.body).toContain('Relay phase: pending')
    expect(checklist?.body).toContain('Rain threads: pending')

    s.frontierSynergy.solarspur = day
    s.frontierSynergy.signalhive = day
    s.sites.rootvault = 'recovered'
    s.time = 22 * 60
    const nightChecklist = journalEntries(s).find(entry => entry.id === 'clue-grand-checklist')!
    expect(nightChecklist.body).toContain('First light: recorded')
    expect(nightChecklist.body).toContain('Relay phase: recorded')
    expect(nightChecklist.body).toContain('Irrigation memory: open')
    expect(nightChecklist.body).toContain('Rain threads: open')
    expect(nightChecklist.body).toContain('Green flashes: open')

    s.grandPatternDay = day
    const renewalChecklist = journalEntries(s).find(entry => entry.id === 'clue-grand-checklist')
    expect(renewalChecklist?.title).toBe('Six-sign renewal checklist')
  })

  it('shows the remaining care wait instead of a false opening on an alignment morning', () => {
    const s = newState()
    s.frontierTriadDay = s.outerTriadDay = 7
    s.structures.push('observatory')
    s.sites.solarspur = 'charted'
    s.day = 32
    interact(s, { type: 'site-care', id: 'solarspur' })
    interact(s, { type: 'camp' })
    interact(s, { type: 'scan' })
    const checklist = () => journalEntries(s).find(e => e.id === 'clue-grand-checklist')!.body
    expect(interact(s, { type: 'site-care', id: 'solarspur' })).toContain('ready in 2 days')
    expect(checklist()).toContain('First light: care in 2 days')
    s.structures.push('lodge')
    s.upgrades.lodge = 2
    expect(checklist()).toContain('First light: care in 1 day;')
  })

  it('opens rain threads in daylight when the canopy is already wet, then keeps the recorded sign', () => {
    const s = newState()
    s.frontierTriadDay = s.outerTriadDay = 7
    s.structures.push('observatory')
    s.sites.sporeloom = 'charted'
    s.day = 33 // Neon rain in the canopy both before and after dark.
    s.time = 9 * 60
    interact(s, { type: 'scan' })
    const checklist = () => journalEntries(s).find(e => e.id === 'clue-grand-checklist')!.body
    expect(checklist()).toContain('Rain threads: open')
    expect(checklist()).toContain('Charged lens: pending')
    expect(interact(s, { type: 'site-care', id: 'sporeloom' })).toContain('+1 bonus crop')
    expect(checklist()).toContain('Rain threads: recorded')
    s.time = 12 * 60
    expect(checklist()).toContain('First light: missed')
  })

  it('tracks same-day grand-pattern progress and completion in the casebook', () => {
    const s = newState()
    s.day = 10
    s.frontierSynergy = { solarspur: 10, rootvault: 9, reefpost: 10 }
    const progress = journalEntries(s).find(entry => entry.id === 'clue-grand-pattern-progress')
    expect(progress?.kind).toBe('clue')
    expect(progress?.title).toBe('Grand frontier pattern')
    expect(progress?.body).toContain('2/6 signs recorded today')
    expect(progress?.body).toContain('same day')
    expect(journalEntries(s).some(entry => entry.id === 'clue-grand-pattern')).toBe(false)

    s.grandPatternDay = 10
    const complete = journalEntries(s).find(entry => entry.id === 'clue-grand-pattern')
    expect(complete?.title).toBe('Grand frontier complete')
    expect(complete?.body).toContain('six signs')
    expect(complete?.body).toContain('not yet been renewed')
    s.grandPatternRenewals = 2
    expect(journalEntries(s).find(entry => entry.id === 'clue-grand-pattern')?.body).toContain('renewed 2 times')
    expect(journalEntries(s).some(entry => entry.id === 'clue-grand-pattern-progress')).toBe(false)
  })

  it('summarizes frontier and outer resonance in the stewardship casebook clue', () => {
    const s = newState()
    s.day = 10
    s.frontierTriadDay = 9
    s.outerTriadDay = 9
    for (const id of frontierCareSiteIds) {
      s.sites[id] = 'charted'
      s.frontierSynergy[id] = 10
    }
    const body = journalEntries(s).find(entry => entry.id === 'clue-care-synergy')?.body
    expect(body).toContain('Frontier resonance: active')
    expect(body).toContain('Outer resonance: active')
    expect(body).toContain('Full resonance: active')

    s.frontierSynergy.tidewell = 7
    const partial = journalEntries(s).find(entry => entry.id === 'clue-care-synergy')?.body
    expect(partial).toContain('Frontier resonance: dormant')
    expect(partial).toContain('Outer resonance: active')
    expect(partial).toContain('Full resonance: dormant')
  })

  it('adds exactly one stewardship entry for each commended outer site', () => {
    const s = newState()
    for (const id of frontierCareSiteIds) s.frontierCareStats[id] = { count: 2, commended: true }
    const care = journalEntries(s).filter(entry => entry.id.startsWith('care-'))
    expect(care.map(entry => entry.id)).toEqual(frontierCareSiteIds.map(id => `care-${id}`))
    expect(care).toHaveLength(frontierCareSiteIds.length)
    expect(new Set(care.map(entry => entry.id)).size).toBe(frontierCareSiteIds.length)
    expect(care.every(entry => entry.kind === 'site' && entry.meta === 'Frontier care commendation')).toBe(true)
  })

  it('archives only completed chapter endings and counts the epilogue as Chapter 05 complete', () => {
    expect(journalEntries(newState()).some(entry => entry.kind === 'chapter')).toBe(false)

    const mid = newState()
    mid.story = 'triangulate'
    const midChapters = journalEntries(mid).filter(entry => entry.kind === 'chapter')
    expect(midChapters.map(entry => entry.id)).toEqual(['chapter-1'])
    expect(midChapters[0].title).toBe('Chapter 01 · A Light in the Dust')
    expect(midChapters[0].meta).toBe('Main story complete')
    expect(midChapters[0].body).toContain('we saw your light')

    const ark = newState()
    ark.story = 'arkOpen'
    expect(journalEntries(ark).filter(entry => entry.kind === 'chapter').map(entry => entry.id)).toEqual(['chapter-1', 'chapter-2', 'chapter-3', 'chapter-4'])

    const epilogue = newState()
    epilogue.story = 'epilogue'
    expect(journalEntries(epilogue).filter(entry => entry.kind === 'chapter').map(entry => entry.id)).toEqual(['chapter-1', 'chapter-2', 'chapter-3', 'chapter-4', 'chapter-5'])
  })

  it('places chapter entries after the opening entry and before reference entries', () => {
    const s = newState()
    s.story = 'triangulate'
    const entries = journalEntries(s)
    expect(entries.map(entry => entry.id).slice(0, 3)).toEqual(['opening', 'chapter-1', 'sector-flats'])
  })



describe('journal filters', () => {
  it('passes all entries through and filters kinds while preserving archive order', () => {
    const s = newState()
    s.story = 'triangulate'
    s.caravan.arrived = true
    s.sites.lantern = 'charted'
    const entries = journalEntries(s)
    expect(filterJournalEntries(entries, 'all')).toEqual(entries)
    expect(filterJournalEntries(entries, 'journal').map(entry => entry.id)).toEqual(['opening'])
    expect(filterJournalEntries(entries, 'chapter').map(entry => entry.id)).toEqual(['chapter-1'])
    expect(filterJournalEntries(entries, 'sector').map(entry => entry.id)).toEqual(['sector-flats'])
    expect(filterJournalEntries(entries, 'site').map(entry => entry.id)).toEqual(['site-lantern'])
    expect(filterJournalEntries(entries, 'colony').map(entry => entry.id)).toEqual(['colony-caravan'])
    expect(filterJournalEntries(entries, 'clue')).toEqual([])
  })

  it('returns an empty filtered result without mutating the source entries', () => {
    const entries = journalEntries(newState())
    expect(filterJournalEntries(entries, 'chapter')).toEqual([])
    expect(entries.length).toBeGreaterThan(0)
  })
})


  it('counts every journal filter live from the archive', () => {
    const s = newState()
    s.story = 'triangulate'
    s.caravan.arrived = true
    s.sites.lantern = 'charted'
    const entries = journalEntries(s)
    expect(journalFilterCounts(entries)).toEqual({ all: entries.length, journal: 1, chapter: 1, sector: 1, site: 1, colony: 1, clue: 0 })
    expect(journalFilterCounts(journalEntries(newState()))).toMatchObject({ chapter: 0, site: 0, colony: 0 })
  })

  it('sends the Warden to an open cache before an earlier locked one, then follows calibration', () => {
    const s = newState()
    s.story = 'epilogue'
    s.arkProjects = [...arkProjectOrder]
    for (const id of caravanOrder) s.caravan.requests[id] = 'done'
    interact(s, { type: 'site-log', id: 'signalhive' })
    interact(s, { type: 'site-log', id: 'yard' })

    const entries = journalEntries(s)
    expect(entries.find(e => e.id === 'clue-cache-signalhive')?.body).toContain('Current sign: closed')
    expect(entries.find(e => e.id === 'epilogue-next-stop')?.title).toContain('Sunspoke Salvage Yard')
    interact(s, { type: 'site-cache', id: 'yard' })
    expect(s.sites.yard).toBe('recovered')
    expect(epilogueNextStop(s)?.title).toContain('Glassline Signal Hive')
    expect(epilogueNextStop(s)?.body).toContain('locked')

    s.calibratedDay = s.day
    expect(epilogueNextStop(s)?.body).not.toContain('locked')
    interact(s, { type: 'site-cache', id: 'signalhive' })
    expect(s.sites.signalhive).toBe('recovered')
  })

  it('reflects the Sunspire cache closing at noon without changing the save', () => {
    const s = newState()
    s.story = 'epilogue'
    s.arkProjects = [...arkProjectOrder]
    for (const id of caravanOrder) s.caravan.requests[id] = 'done'
    interact(s, { type: 'site-log', id: 'solarspur' })
    s.time = 12 * 60 - 1
    expect(epilogueNextStop(s)?.body).not.toContain('locked')
    s.time++
    const before = structuredClone(s)
    expect(epilogueNextStop(s)?.body).toContain('locked')
    expect(s).toEqual(before)
    interact(s, { type: 'site-cache', id: 'solarspur' })
    expect(s.sites.solarspur).toBe('charted')
  })

  it('omits epilogue next-stop guidance before the epilogue and prioritizes Ark, caravan, sites, then campfire', () => {
    const early = newState()
    early.story = 'arkOpen'
    expect(epilogueNextStop(early)).toBeNull()
    expect(journalEntries(early).some(entry => entry.id === 'epilogue-next-stop')).toBe(false)

    const s = newState()
    s.story = 'epilogue'
    s.caravan.arrived = true
    expect(epilogueNextStop(s)).toMatchObject({ category: 'ark', meta: 'Epilogue · Ark restoration' })
    expect(journalEntries(s).find(entry => entry.id === 'epilogue-next-stop')?.title).toContain('Restore Ark medbay')

    s.arkProjects = [...arkProjectOrder]
    expect(epilogueNextStop(s)).toMatchObject({ category: 'caravan', meta: 'Epilogue · Caravan camp' })
    expect(epilogueNextStop(s)?.body).toContain('Mira Sen')

    for (const id of caravanOrder) s.caravan.requests[id] = 'done'
    s.sites.lantern = 'charted'
    expect(epilogueNextStop(s)).toMatchObject({ category: 'site' })
    expect(epilogueNextStop(s)?.body).toContain('field record')
    expect(epilogueNextStop(s)?.body).toContain('supply cache')

    s.sites.lantern = 'recovered'
    expect(epilogueNextStop(s)).toMatchObject({ category: 'site' })
    expect(epilogueNextStop(s)?.body).toContain('uncharted frontier landmark')

    for (const id of siteIds) s.sites[id] = 'recovered'
    expect(epilogueNextStop(s)).toMatchObject({
      category: 'campfire',
      title: 'Next stop · Ember Flats campfire',
      meta: 'Epilogue · Quiet return',
    })
  })

})
