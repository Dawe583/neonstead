import { describe, expect, it, vi } from 'vitest'
import { CAMP, CREW, DECORATIONS, PLOT, START, STRUCTURES, SUPPLY, WRECKS, decorationOrder, facilityOrder, structureOrder } from '../data/colony'
import type { Structure } from '../data/colony'
import { SITES, frontierCareSiteIds, siteIds } from '../data/expedition'
import { ARCHIVES, ARK_PROJECTS, ARK_STATIONS } from '../data/story'
import { HEIGHT, WIDTH, walkable, zoneAt } from '../data/world'
import { CARAVAN_SETTLERS } from '../data/caravan'
import { weatherAt } from './weather'
import { journalEntries } from './journal'
import { APP_VERSION } from '../version'
import { hasSlotBackup, restoreSlotBackup, SAVE_KEY, SAVE_VERSION, actionLabel, caravanArrived, listSlots, loadSlot, saveSlot, TILE, buildCost, canAfford, canOccupy, chapter, colonyVitals, crewLevel, crewSkillPoints, crewTrainingText, currentTarget, discover, eatCrop, exportPortableState, exportSlot, importPortableState, importSlot, interact, load, maxEnergy, newState, objective, playerLevel, projectCost, save, sheltersSecured, skillPoints, spendSkill, storyTarget, structureTier, targets, tick, trainCrew, travelDestinations, travelRoutePreview, travelTimeMinutes, correctCalibrationPhase, cacheLockOpen, careSynergyKind, frontierCareReadyIn, frontierNetworkActive, frontierNetworkResonance, fullNetworkResonance, grandPatternNight, nextGrandPatternNight, nextDustglassMorning, zoneCacheOpportunities, zoneCarePatrol, world } from './state'
import type { State } from './state'

function buildThroughCondenser(s: State) {
  interact(s, { type: 'crew', id: 'kael' })
  interact(s, { type: 'salvage', id: 0 })
  interact(s, { type: 'build', id: 'habitat' })
  interact(s, { type: 'crew', id: 'nova' })
  interact(s, { type: 'salvage', id: 1 })
  interact(s, { type: 'build', id: 'condenser' })
}

function buildThroughRelay(s: State) {
  buildThroughCondenser(s)
  interact(s, { type: 'crew', id: 'lyra' })
  interact(s, { type: 'crew', id: 'jax' })
  interact(s, { type: 'salvage', id: 2 })
  interact(s, { type: 'build', id: 'relay' })
}

describe('Chapter 01', () => {
  it('gates crew and construction, then finishes the Chapter 1 story', () => {
    const s = newState()
    expect(storyTarget(s)).toMatchObject({ type: 'crew', id: 'kael' })
    interact(s, { type: 'crew', id: 'nova' })
    interact(s, { type: 'build', id: 'condenser' })
    expect(s.structures).toEqual([])
    expect(s.crew).toEqual({})

    buildThroughCondenser(s)
    expect(s.structures).toEqual(['habitat', 'condenser'])
    expect(s.inventory.alloy).toBe(1)
    expect(s.inventory.circuit).toBe(0)
    expect(playerLevel(s)).toBe(3)
    expect(maxEnergy(s)).toBe(14)
    expect(crewLevel(s.crew.nova!)).toBe(2)

    interact(s, { type: 'crew', id: 'lyra' })
    interact(s, { type: 'crew', id: 'jax' })
    expect(buildCost(s, 'relay').circuit).toBe(2)
    interact(s, { type: 'salvage', id: 2 })
    interact(s, { type: 'build', id: 'relay' })
    expect(chapter(s)).toBe(1)
    s.energy = 0
    expect(interact(s, { type: 'activate' })).toMatch(/we saw your light/i)
    expect(chapter(s)).toBe(2)
    expect(objective(s)).toContain('Lyra Voss')
    expect(storyTarget(s)).toMatchObject({ type: 'crew', id: 'lyra' })
    expect(crewLevel(s.crew.jax!)).toBeGreaterThan(1)
  })

  it('builds the maglev station as a late colony facility', () => {
    const s = newState()
    finishFirstContact(s)
    interact(s, { type: 'crew', id: 'lyra' })
    interact(s, { type: 'archive', id: 'glassline' })
    interact(s, { type: 'crew', id: 'kael' })
    expect(buildCost(s, 'maglev')).toEqual({ alloy: 4, circuit: 2 })
    s.inventory = { ...s.inventory, alloy: 10, circuit: 10 }
    interact(s, { type: 'build', id: 'maglev' })
    expect(structureTier(s, 'maglev')).toBe(1)
  })

  it('locks the maglev terminus cache behind the powered line', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'terminus')).toBe(false)
    s.structures.push('maglev')
    expect(cacheLockOpen(s, 'terminus')).toBe(false)
    s.maglevRideDay = s.day
    expect(cacheLockOpen(s, 'terminus')).toBe(true)
    s.maglevRideDay = 0
    expect(cacheLockOpen(s, 'terminus')).toBe(false)
    s.upgrades.maglev = 3
    expect(cacheLockOpen(s, 'terminus')).toBe(true)
  })

  it('locks the hollow viaduct cache until the capsule reveals it', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'viaduct')).toBe(false)
    s.structures.push('maglev')
    expect(cacheLockOpen(s, 'viaduct')).toBe(false)
    s.maglevRideDay = 1
    expect(cacheLockOpen(s, 'viaduct')).toBe(true)
  })

  it('opens the eastreach halt cache only at dusk', () => {
    const s = newState()
    s.time = 12 * 60
    expect(cacheLockOpen(s, 'eastreach')).toBe(false)
    s.time = 18 * 60
    expect(cacheLockOpen(s, 'eastreach')).toBe(true)
    s.time = 21 * 60
    expect(cacheLockOpen(s, 'eastreach')).toBe(false)
    s.time = 5 * 60
    expect(cacheLockOpen(s, 'eastreach')).toBe(false)
  })

  it('chains the fossil tidepools cache behind the mirrorlight crag record', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'tidepools')).toBe(false)
    s.sites.mirrorcrag = 'charted'
    expect(cacheLockOpen(s, 'tidepools')).toBe(true)
    s.sites.mirrorcrag = 'recovered'
    expect(cacheLockOpen(s, 'tidepools')).toBe(true)
  })

  it('aligns the mirrorlight crag cache only at midday', () => {
    const s = newState()
    s.time = 8 * 60
    expect(cacheLockOpen(s, 'mirrorcrag')).toBe(false)
    s.time = 12 * 60
    expect(cacheLockOpen(s, 'mirrorcrag')).toBe(true)
    s.time = 15 * 60
    expect(cacheLockOpen(s, 'mirrorcrag')).toBe(false)
  })

  it('builds the surveyor lodge as a frontier colony facility', () => {
    const s = newState()
    finishFirstContact(s)
    interact(s, { type: 'crew', id: 'lyra' })
    interact(s, { type: 'archive', id: 'glassline' })
    interact(s, { type: 'crew', id: 'kael' })
    s.inventory = { ...s.inventory, alloy: 10, circuit: 10 }
    interact(s, { type: 'build', id: 'lodge' })
    expect(structureTier(s, 'lodge')).toBe(1)
  })

  it('reveals cache hints immediately with the surveyor lodge', () => {
    const s = newState()
    s.sites.signalhive = 'charted'
    const first = interact(s, { type: 'site-cache', id: 'signalhive' })
    expect(first).not.toContain('Hint:')
    const lodge = newState()
    lodge.sites.signalhive = 'charted'
    lodge.structures.push('lodge')
    const guided = interact(lodge, { type: 'site-cache', id: 'signalhive' })
    expect(guided).toContain('Hint:')
  })

  it('shortens frontier care cooldowns at lodge tier II', () => {
    const s = newState()
    s.frontierCare.signalhive = s.day
    expect(frontierCareReadyIn(s, 'signalhive')).toBe(3)
    s.upgrades.lodge = 2
    s.structures.push('lodge')
    expect(frontierCareReadyIn(s, 'signalhive')).toBe(2)
  })

  it('adds bonus cache loot at lodge tier III', () => {
    const s = newState()
    s.sites.yard = 'charted'
    s.structures.push('lodge')
    s.upgrades.lodge = 3
    const alloyBefore = s.inventory.alloy
    const report = interact(s, { type: 'site-cache', id: 'yard' })
    expect(s.inventory.alloy).toBe(alloyBefore + 4)
    expect(report).toContain('lodge survey notes')
  })

  it('opens the cartographer overlook cache only once the frontier is read', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'overlook')).toBe(false)
    s.sites.mirrorcrag = 'charted'
    s.sites.tidepools = 'charted'
    expect(cacheLockOpen(s, 'overlook')).toBe(false)
    s.sites.eastreach = 'charted'
    s.sites.heliograph = 'charted'
    expect(cacheLockOpen(s, 'overlook')).toBe(true)
  })

  it('opens the tithehouse cache only while carrying fresh goods without taking them', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'tithehouse')).toBe(false)
    s.inventory.seed = 1
    expect(cacheLockOpen(s, 'tithehouse')).toBe(false)
    s.inventory.crop = 1
    expect(cacheLockOpen(s, 'tithehouse')).toBe(true)
    s.inventory.seed = 0
    expect(cacheLockOpen(s, 'tithehouse')).toBe(false)
  })

  it('completes the circuit rider milestone once all seven rail-arc caches are recovered', () => {
    const s = newState()
    s.sites.keepermark = 'charted'
    s.crew.nova = 0
    Object.assign(s, world(SITES.keepermark.cache))
    const target = currentTarget(s)!
    expect(interact(s, target)).not.toContain('circuit rider')

    for (const id of ['viaduct', 'eastreach', 'switchtower', 'tithehouse', 'milepost', 'wainwright'] as const) s.sites[id] = 'recovered'
    s.sites.keepermark = 'charted'
    Object.assign(s, world(SITES.keepermark.cache))
    const xpBefore = s.xp
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('circuit rider')
    expect(s.railArcDay).toBe(s.day)
    expect(s.xp).toBe(xpBefore + 50 + 30)

    const journal = journalEntries(s)
    expect(journal.some(entry => entry.id === 'clue-rail-arc' && entry.body.includes('circuit rider'))).toBe(true)
  })

    it('completes the coast keeper milestone once all five keeper coast caches are recovered', () => {
    const s = newState()
    const recover = (id: 'prismshelf' | 'tunersrest' | 'dawnlighter' | 'lamptender' | 'glasswright' | 'wardsmith' | 'smithslean') => {
      s.sites[id] = 'charted'
      if (id === 'prismshelf') {
        s.time = 21 * 60
        let guard = 0
        while (weatherAt('coast', s.day, s.time).kind !== 'aurora' && guard++ < 900) s.day++
        s.inventory.seed = 1
        s.inventory.alloy = 2
      }
      if (id === 'dawnlighter') {
        s.time = 6.5 * 60
        let guard = 0
        while (!((s.day - 3) % 7 === 0 && s.day >= 3 && weatherAt('coast', s.day, s.time).kind === 'neon-rain') && guard++ < 900) s.day++
      }
      if (id === 'glasswright') {
        s.inventory.seed = 1
        s.inventory.circuit = 1
      }
      interact(s, { type: 'site-cache', id })
      expect(s.sites[id]).toBe('recovered')
    }
    recover('tunersrest')
    recover('lamptender')
    recover('smithslean')
    expect(s.coastArcDay).toBe(0)
    recover('prismshelf')
    recover('dawnlighter')
    s.sites.wardsmith = 'charted'
    s.time = 18 * 60
    s.inventory.alloy = 2
    s.inventory.circuit = 1
    interact(s, { type: 'site-cache', id: 'wardsmith' })
    expect(s.sites.wardsmith).toBe('recovered')
    expect(s.coastArcDay).toBe(0)
    const beforeXp = s.xp
    recover('glasswright')
    expect(s.coastArcDay).toBe(s.day)
    expect(s.xp).toBe(beforeXp + 80)
    const entries = journalEntries(s)
    expect(entries.some(e => e.id === 'clue-coast-arc' && e.title === 'Coast keeper')).toBe(true)
  })

it('completes the basin walker milestone when every interior cache is recovered', () => {
    const s = newState()
    s.sites.glassmirage = 'recovered'
    s.sites.waystationnine = 'recovered'
    s.sites.mirrormere = 'recovered'
    // brinebarge recovered last, through its lock-free cache
    s.sites.brinebarge = 'charted'
    Object.assign(s, world(SITES.brinebarge.cache))
    const xpBefore = s.xp
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('basin walker')
    expect(s.interiorArcDay).toBe(s.day)
    expect(s.xp).toBe(xpBefore + 50 + 30)
    const journal = journalEntries(s)
    expect(journal.some(entry => entry.id === 'clue-interior-arc' && entry.title === 'Basin walker')).toBe(true)
  })

  it('advises saltwright clear days on the planning board once recovered', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.saltwrightbarge = 'recovered'
    s.scannedDay = s.day
    // walk forward to a clear-coast day so the advisory must fire as "today"
    let guard = 0
    while (weatherAt('coast', s.day, 12 * 60).kind !== 'clear' && guard++ < 900) s.day++
    s.scannedDay = s.day
    const report = interact(s, { type: 'forecast' })
    expect(report).toContain('Saltwright')
    expect(report).toContain('clear sky over the basin today')
    // after taking the yield, the advisory notes the emptied hoppers
    s.saltDay = s.day
    const after = interact(s, { type: 'forecast' })
    expect(after).toContain('already emptied')
  })

  it('opens the fogwhistle only for the three agreements, and chains through the fleet', () => {
    const s = newState()
    s.sites.saltwrightbarge = 'charted'
    Object.assign(s, world(SITES.saltwrightbarge.cache))
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('night anchorage')
    expect(s.sites.fleetanchorage).toBe('charted')

    s.sites.mirrorbell = 'charted'
    s.crew.jax = 0
    s.time = 18 * 60
    s.inventory.crop = 1
    Object.assign(s, world(SITES.mirrorbell.cache))
    const report2 = interact(s, currentTarget(s)!)
    expect(report2).toContain('fog-signal tender')
    expect(s.sites.fogwhistle).toBe('charted')

    // lock: due day + kael + alloy tithe
    Object.assign(s, world(SITES.fogwhistle.cache))
    const cache = { type: 'site-cache', id: 'fogwhistle' } as const
    s.crew.kael = 0
    s.inventory.alloy = 2
    let guard = 0
    while (!(s.day >= 3 && (s.day - 3) % 7 === 0) && guard++ < 60) s.day++
    // non-due day: locked
    s.day++
    expect(interact(s, cache)).toContain('stays shut')
    // due day without kael: locked
    s.day--
    delete s.crew.kael
    expect(interact(s, cache)).toContain('stays shut')
    // due day without alloy: locked
    s.crew.kael = 0
    s.inventory.alloy = 0
    expect(interact(s, cache)).toContain('stays shut')
    // all three: open, valve keeps the tithe
    s.inventory.alloy = 2
    const opened = interact(s, cache)
    expect(opened).not.toContain('stays shut')
    expect(opened).toContain('keeps one alloy weight')
    expect(s.sites.fogwhistle).toBe('recovered')
    expect(s.inventory.alloy).toBe(2 - 1 + 2) // tithe -1, loot +2
  })

  it('rests the traveler at the fleet anchorage once recovered', () => {
    const s = newState()
    s.sites.fleetanchorage = 'recovered'
    Object.assign(s, world(SITES.fleetanchorage.cache))
    s.time = 10 * 60
    s.energy = 3
    const report = interact(s, { type: 'site-cache', id: 'fleetanchorage' })
    expect(report).toContain('dusk')
    expect(s.time).toBe(17 * 60)
    expect(s.energy).toBe(maxEnergy(s))
  })

  it('advises fogwhistle due days with crew and tithe readiness', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.fogwhistle = 'charted'
    s.scannedDay = s.day
    const out = interact(s, { type: 'forecast' })
    expect(out).toContain('Fogwhistle:')
    expect(out).toContain('machinist')
    s.crew.kael = 0
    const out2 = interact(s, { type: 'forecast' })
    expect(out2).toContain('tuning tithe')
    s.inventory.alloy = 1
    const out3 = interact(s, { type: 'forecast' })
    expect(out3).toContain('ready for your machinist')
    s.sites.fogwhistle = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Fogwhistle:')
  })

  it('adds fleet campfire stories and settler reactions for the anchorage and whistle', () => {
    const s = newState()
    s.story = 'epilogue'
    s.caravan.arrived = true
    s.caravan.requests.mira = 'done'
    s.caravan.requests.ila = 'done'
    s.caravan.requests.tobin = 'done'
    s.time = 21 * 60
    s.sites.fleetanchorage = 'recovered'
    s.sites.fogwhistle = 'recovered'
    const listen = () => interact(s, { type: 'campfire' })
    const seen = new Set<string>()
    for (let d = 0; d < 10; d++) { s.day = d; seen.add(listen()) }
    s.sites.longboat = 'recovered'
    for (let d = 10; d < 24; d++) { s.day = d; seen.add(listen()) }
    expect([...seen].some(t => t.includes('berth-master'))).toBe(true)
    expect([...seen].some(t => t.includes('white mornings'))).toBe(true)
    expect([...seen].some(t => t.includes('sixteen oars'))).toBe(true)
    const mira = new Set<string>()
    const ila = new Set<string>()
    for (let d = 0; d < 40; d++) {
      s.day = d
      mira.add(interact(s, { type: 'settler', id: 'mira' }))
      ila.add(interact(s, { type: 'settler', id: 'ila' }))
    }
    expect([...mira].some(t => t.includes('inventory system with a voice'))).toBe(true)
    const tobin = new Set<string>()
    for (let d = 0; d < 40; d++) { s.day = d; tobin.add(interact(s, { type: 'settler', id: 'tobin' })) }
    expect([...tobin].some(t => t.includes('only sailors I have ever truly understood'))).toBe(true)
    expect([...ila].some(t => t.includes('only honest building ever raised'))).toBe(true)
    // kael epilogue
    s.crew.kael = 0
    const lines = new Set<string>()
    for (let d = 0; d < 30; d++) { s.day = d; lines.add(interact(s, { type: 'crew', id: 'kael' })) }
    expect([...lines].some(t => t.includes('better use for noise'))).toBe(true)
  })

  it('charts the uncharted fleet hulls when the longboat cache is recovered', () => {
    const s = newState()
    s.sites.longboat = 'charted'
    Object.assign(s, world(SITES.longboat.cache))
    // nothing charted yet: the chart reveals all five hulls
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('5 hulls are charted')
    for (const id of ['fleetanchorage', 'fogwhistle', 'saltwrightbarge', 'commodorebarge', 'mirrorbell'] as const) {
      expect(s.sites[id]).toBe('charted')
    }
    // already-charted hulls are not double-reported
    const s2 = newState()
    for (const id of ['fleetanchorage', 'fogwhistle', 'saltwrightbarge', 'commodorebarge', 'mirrorbell', 'longboat'] as const) s2.sites[id] = 'charted'
    Object.assign(s2, world(SITES.longboat.cache))
    const report2 = interact(s2, currentTarget(s2)!)
    expect(report2).not.toContain('charted on your sector map')
  })

  it('completes the graveyard walker milestone when every graveyard hull is recovered', () => {
    const s = newState()
    s.sites.saltwrightbarge = 'recovered'
    s.sites.commodorebarge = 'recovered'
    s.sites.fleetanchorage = 'recovered'
    s.sites.fogwhistle = 'recovered'
    s.sites.longboat = 'recovered'
    // mirrorbell recovered last, through its lock
    s.sites.mirrorbell = 'charted'
    Object.assign(s, world(SITES.mirrorbell.cache))
    s.crew.jax = 0
    s.time = 18 * 60
    s.inventory.crop = 1
    const xpBefore = s.xp
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('graveyard walker')
    expect(s.graveyardArcDay).toBe(s.day)
    expect(s.xp).toBe(xpBefore + 50 + 30)
    const journal = journalEntries(s)
    expect(journal.some(entry => entry.id === 'clue-graveyard-arc' && entry.title === 'Graveyard walker')).toBe(true)
  })

  it('completes the rim walker milestone when every pilgrim rim cache is recovered', () => {
    const s = newState()
    const rimArcSites = ['stormcount', 'countersrest', 'emberward', 'wardkeepershollow', 'pilgrimcache'] as const
    for (const id of rimArcSites) s.sites[id] = 'recovered'
    // pilgrimrest recovered last, through its lock-free cache
    s.sites.pilgrimrest = 'charted'
    Object.assign(s, world(SITES.pilgrimrest.cache))
    const xpBefore = s.xp
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('rim walker')
    expect(s.rimArcDay).toBe(s.day)
    expect(s.xp).toBe(xpBefore + 50 + 30)
    const journal = journalEntries(s)
    expect(journal.some(entry => entry.id === 'clue-rim-arc' && entry.title === 'Rim walker')).toBe(true)
    // does not complete twice
    const day = s.rimArcDay
    s.sites.pilgrimrest = 'charted'
    interact(s, { type: 'site-cache', id: 'pilgrimrest' })
    expect(s.rimArcDay).toBe(day)
  })

  it('completes the east arc milestone when every eastern shore cache is recovered', () => {
    const s = newState()
    const eastArcSites = ['verdantwall', 'seedstock', 'strandwarden', 'lightstair', 'raincatch', 'wardenswharf', 'eelgrasslamp', 'tidemill', 'duneanchor', 'scalehouse', 'bondhouse', 'stormwatch'] as const
    for (const id of eastArcSites) s.sites[id] = 'recovered'
    // gristkeeper recovered last, through its chain-free cache
    s.sites.gristkeeper = 'charted'
    Object.assign(s, world(SITES.gristkeeper.cache))
    const xpBefore = s.xp
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('shore warden')
    expect(s.eastArcDay).toBe(s.day)
    expect(s.xp).toBe(xpBefore + 75 + 30)
    const journal = journalEntries(s)
    expect(journal.some(entry => entry.id === 'clue-east-arc' && entry.body.includes('reads you as a warden'))).toBe(true)
  })

  it('completes the strand arc milestone when every saltstrand cache is recovered', () => {
    const s = newState()
    const strandArcSites = ['beachedbuoy', 'drainagepans', 'sunkendome', 'auroralmirror', 'caravanrest', 'countinghouse', 'pumphouse', 'wrecklight', 'mourninglight'] as const
    for (const id of strandArcSites) s.sites[id] = 'recovered'
    s.sites.gristkeeper = 'charted'
    Object.assign(s, world(SITES.gristkeeper.cache))
    const xpBefore = s.xp
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('strand keeper')
    expect(s.strandArcDay).toBe(s.day)
    expect(s.xp).toBe(xpBefore + 75 + 30)
    const journal = journalEntries(s)
    expect(journal.some(entry => entry.id === 'clue-strand-arc' && entry.body.includes('reads you as a keeper'))).toBe(true)
  })

  it('opens the wainwright cache only for a due-day trader carrying fresh goods', () => {
    const s = newState()
    s.day = 10
    expect(cacheLockOpen(s, 'wainwright')).toBe(false)
    s.inventory.seed = 1
    s.inventory.crop = 1
    expect(cacheLockOpen(s, 'wainwright')).toBe(true)
    s.day = 11
    expect(cacheLockOpen(s, 'wainwright')).toBe(false)
    s.day = 17
    expect(cacheLockOpen(s, 'wainwright')).toBe(true)
    s.inventory.crop = 0
    expect(cacheLockOpen(s, 'wainwright')).toBe(false)
  })

  it('opens the milepost cache only on caravan due days of the count', () => {
    const s = newState()
    s.day = 1
    expect(cacheLockOpen(s, 'milepost')).toBe(false)
    s.day = 3
    expect(cacheLockOpen(s, 'milepost')).toBe(true)
    s.day = 4
    expect(cacheLockOpen(s, 'milepost')).toBe(false)
    s.day = 10
    expect(cacheLockOpen(s, 'milepost')).toBe(true)
    s.day = 24
    expect(cacheLockOpen(s, 'milepost')).toBe(true)
  })

  it('gives Nova keeper practice and a personal reaction when the family vault opens', () => {
    const s = newState()
    s.crew.nova = 0
    s.sites.keepermark = 'charted'
    Object.assign(s, world(SITES.keepermark.cache))
    const target = currentTarget(s)!
    interact(s, target)
    expect(s.crew.nova).toBeGreaterThanOrEqual(25)
    expect(s.sites.keepermark).toBe('recovered')

    const epilogue = newState()
    epilogue.story = 'epilogue'
    epilogue.crew.nova = 0
    epilogue.sites.keepermark = 'recovered'
    epilogue.day = Array.from({ length: 30 }, (_, i) => i + 1).find(day => weatherAt('flats', day, 12 * 60).kind === 'clear')!
    epilogue.time = 12 * 60
    const lines = Array.from({ length: 3 }, (_, day) => interact({ ...epilogue, day: epilogue.day + day }, { type: 'crew', id: 'nova' }))
    expect(lines.some(line => line.includes('grandmother'))).toBe(true)
  })

  it('opens the keepermark cache only with the keeper’s kin in the colony', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'keepermark')).toBe(false)
    s.crew.nova = 0
    expect(cacheLockOpen(s, 'keepermark')).toBe(true)
  })

  it('opens the switchtower cache only after reading the departure slate before the switch card', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'switchtower')).toBe(false)
    s.logTrail = ['switchtower']
    expect(cacheLockOpen(s, 'switchtower')).toBe(false)
    s.logTrail = ['switchtower', 'terminus']
    expect(cacheLockOpen(s, 'switchtower')).toBe(false)
    s.logTrail = ['terminus', 'switchtower']
    expect(cacheLockOpen(s, 'switchtower')).toBe(true)
    s.logTrail = ['terminus', 'lantern', 'switchtower']
    expect(cacheLockOpen(s, 'switchtower')).toBe(true)
  })

  it('trims the log trail to the four most recent reads', () => {
    const s = newState()
    Object.assign(s, world(SITES.lantern.log))
    for (let i = 0; i < 5; i++) interact(s, { type: 'site-log', id: 'lantern' })
    expect(s.logTrail.length).toBe(4)
    expect(s.logTrail.every(id => id === 'lantern')).toBe(true)
  })

  it('opens the tollgate cache only while carrying two alloy and keeps them as the toll', () => {
    const s = newState()
    s.inventory.alloy = 1
    expect(cacheLockOpen(s, 'tollgate')).toBe(false)
    s.inventory.alloy = 2
    expect(cacheLockOpen(s, 'tollgate')).toBe(true)
    s.sites.tollgate = 'charted'
    Object.assign(s, world(SITES.tollgate.cache))
    const alloyBefore = s.inventory.alloy
    const reportOut = interact(s, { type: 'site-cache', id: 'tollgate' })
    expect(s.inventory.alloy).toBe(alloyBefore - 2)
    expect(reportOut).toContain('toll scale keeps two alloy')
    expect(s.inventory.circuit).toBeGreaterThan(0)
  })

  it('opens the homestead shrine cache only once every settler’s first request is done', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'shrine')).toBe(false)
    s.caravan.requests.mira = 'done'
    s.caravan.requests.tobin = 'done'
    expect(cacheLockOpen(s, 'shrine')).toBe(false)
    s.caravan.requests.ila = 'done'
    expect(cacheLockOpen(s, 'shrine')).toBe(true)
  })

  it('rewards crew practice at their affinity caches', () => {
    for (const [id, crew] of [['dredgerfloat', 'jax'], ['switchtower', 'kael'], ['mirrorcrag', 'lyra'], ['sunkendome', 'nova'], ['beachedbuoy', 'lyra'], ['drainagepans', 'kael'], ['auroralmirror', 'jax']] as const) {
      const s = newState()
      s.crew[crew] = 1
      s.sites[id] = 'charted'
      Object.assign(s, world(SITES[id].cache))
      if (id === 'mirrorcrag') s.time = 12 * 60
      if (id === 'switchtower') s.logTrail.push('terminus', 'switchtower')
      if (id === 'sunkendome') {
        while (weatherAt('canopy', s.day, s.time).kind !== 'neon-rain') s.day++
        s.inventory.seed = 1
      }
      if (id === 'auroralmirror') {
        s.time = 21 * 60
        let guard = 0
        while (weatherAt('strand', s.day, s.time).kind !== 'aurora' && guard++ < 600) s.day++
      }
      const beforeXp = s.crew[crew]
      interact(s, { type: 'site-cache', id })
      expect(s.crew[crew]!).toBeGreaterThanOrEqual(beforeXp! + 25)
    }
  })

  it('reports the tidesap cure countdown on the weather planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).not.toContain('Tidesap seal:')
    s.sites.tidesap = 'charted'
    s.logDays.tidesap = s.day
    expect(interact(s, { type: 'forecast' })).toContain('Tidesap seal: cures in 3 dawns.')
    s.day += 3
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).toContain('Tidesap seal: cured')
    s.sites.tidesap = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Tidesap seal:')
  })

  it('awards the frontier completion milestone once every cache is recovered', () => {
    const s = newState()
    for (const id of siteIds) if (id !== 'tidesap') s.sites[id] = 'recovered'
    s.sites.tidesap = 'charted'
    s.logDays.tidesap = 1
    s.day = 5
    Object.assign(s, world(SITES.tidesap.cache))
    const out = interact(s, { type: 'site-cache', id: 'tidesap' })
    expect(s.frontierCompleteDay).toBe(s.day)
    expect(out).toContain('The map is complete')
    expect(out).toContain('+100 XP')
  })

  it('opens the tidesap hollow only three dawns after the first reading', () => {
    const s = newState()
    Object.assign(s, world(SITES.tidesap.log))
    expect(cacheLockOpen(s, 'tidesap')).toBe(false)
    interact(s, { type: 'site-log', id: 'tidesap' })
    expect(s.logDays.tidesap).toBe(s.day)
    expect(cacheLockOpen(s, 'tidesap')).toBe(false)
    s.day += 2
    expect(cacheLockOpen(s, 'tidesap')).toBe(false)
    s.day += 1
    expect(cacheLockOpen(s, 'tidesap')).toBe(true)
  })

  it('charts the sump light from the dredger float cache as a chain discovery', () => {
    const s = newState()
    s.sites.dredgerfloat = 'charted'
    Object.assign(s, world(SITES.dredgerfloat.cache))
    expect(s.sites.sumplight).toBeUndefined()
    const out = interact(s, { type: 'site-cache', id: 'dredgerfloat' })
    expect(s.sites.sumplight).toBe('charted')
    expect(out).toContain('tide-chart marks the sump light')
  })

  it('opens the sump light cache only on a neon-rain night', () => {
    const s = newState()
    s.time = 21 * 60
    while (weatherAt('coast', s.day, s.time).kind !== 'neon-rain') s.day++
    expect(cacheLockOpen(s, 'sumplight')).toBe(true)
    s.time = 12 * 60
    while (weatherAt('coast', s.day, s.time).kind !== 'neon-rain') s.day++
    expect(cacheLockOpen(s, 'sumplight')).toBe(false)
  })

  it('forecasts sump light rain nights on the weather planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.scannedDay = s.day
    s.sites.sumplight = 'charted'
    const out = interact(s, { type: 'forecast' })
    expect(out).toContain('Sump light:')
    const rainy = out.includes('tonight') || out.includes('tomorrow night') || out.includes('nights.')
    expect(rainy || out.includes('no rain on the water expected')).toBe(true)
    s.sites.sumplight = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Sump light:')
  })

  it('opens the bargemaster reserve only after a tithe has been paid', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'bargereserve')).toBe(false)
    s.tithedDay = 2
    expect(cacheLockOpen(s, 'bargereserve')).toBe(true)
  })

  it('pays out a daily tithe at the recovered tithehouse for fresh goods', () => {
    const s = newState()
    s.sites.tithehouse = 'recovered'
    Object.assign(s, world(SITES.tithehouse.cache))
    const target = currentTarget(s)
    expect(target).toMatchObject({ type: 'site-cache', id: 'tithehouse' })

    expect(interact(s, target!)).toContain('empty hands')

    s.inventory.crop = 2
    s.inventory.seed = 1
    s.inventory.alloy = 0
    s.inventory.circuit = 0
    const report = interact(s, target!)
    expect(report).toContain('tithe')
    expect(s.inventory.crop).toBe(1)
    expect(s.inventory.seed).toBe(0)
    expect(s.inventory.alloy).toBe(2)
    expect(s.inventory.circuit).toBe(1)

    expect(interact(s, target!)).toContain('already paid')
    s.day += 1
    s.inventory.crop = 1
    s.inventory.seed = 1
    expect(interact(s, target!)).toContain('tithe')
  })

  it('rides the eastern maglev between the colony and eastreach halt', () => {
    const s = newState()
    s.structures.push('maglev')
    s.energy = 10
    Object.assign(s, world({ x: STRUCTURES.maglev.x + 2, y: STRUCTURES.maglev.y }))
    const target = currentTarget(s)
    expect(target).toMatchObject({ type: 'maglev' })
    interact(s, target!)
    expect(Math.abs(Math.floor(s.x / TILE) - 97)).toBeLessThanOrEqual(1)
    expect(Math.floor(s.y / TILE)).toBe(31)

    const back = currentTarget(s)
    expect(back).toMatchObject({ type: 'maglev' })
    interact(s, back!)
    expect(Math.abs(Math.floor(s.x / TILE) - (STRUCTURES.maglev.x + 2))).toBeLessThanOrEqual(1)
    expect(Math.floor(s.y / TILE)).toBe(STRUCTURES.maglev.y)
  })

  it('opens the sunken galley strongbox only for the three-reading order of the road', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'sunkengalley')).toBe(false)
    s.logTrail = ['sunkengalley']
    expect(cacheLockOpen(s, 'sunkengalley')).toBe(false)
    s.logTrail = ['tithehouse', 'sunkengalley']
    expect(cacheLockOpen(s, 'sunkengalley')).toBe(false)
    s.logTrail = ['tithehouse', 'milepost', 'sunkengalley']
    expect(cacheLockOpen(s, 'sunkengalley')).toBe(false)
    s.logTrail = ['milepost', 'tithehouse', 'sunkengalley']
    expect(cacheLockOpen(s, 'sunkengalley')).toBe(true)
  })

  it('opens the duewater bell only when drum and rain agree', () => {
    const s = newState()
    s.time = 21 * 60
    while (weatherAt('coast', s.day, s.time).kind === 'neon-rain') s.day++
    s.day += (3 - (s.day - 3) % 7 + 7) % 7 === 0 ? 0 : 0
    s.day = 3
    while (weatherAt('coast', s.day, s.time).kind === 'neon-rain') s.day += 7
    expect((s.day - 3) % 7).toBe(0)
    expect(cacheLockOpen(s, 'duewaterbell')).toBe(false)
    while (weatherAt('coast', s.day, s.time).kind !== 'neon-rain') s.day += 7
    expect(cacheLockOpen(s, 'duewaterbell')).toBe(true)
  })

  it('opens the sunken dome only in neon-rain while carrying a living glowseed', () => {
    const s = newState()
    s.day = 1
    while (weatherAt('canopy', s.day, s.time).kind !== 'neon-rain') s.day++
    s.inventory.seed = 0
    expect(cacheLockOpen(s, 'sunkendome')).toBe(false)
    s.inventory.seed = 1
    expect(cacheLockOpen(s, 'sunkendome')).toBe(true)
    s.day++
    while (weatherAt('canopy', s.day, s.time).kind === 'neon-rain') s.day++
    expect(cacheLockOpen(s, 'sunkendome')).toBe(false)
  })

  it('opens the auroral mirror only while the aurora dances', () => {
    const s = newState()
    s.time = 21 * 60
    let guard = 0
    while (weatherAt('strand', s.day, s.time).kind !== 'aurora' && guard++ < 600) s.day++
    expect(cacheLockOpen(s, 'auroralmirror')).toBe(true)
    s.time = 12 * 60
    expect(cacheLockOpen(s, 'auroralmirror')).toBe(false)
  })

  it('opens the gloamlamp only at dusk while carrying living lumenleaf', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'gloamlamp')).toBe(false)
    s.inventory.crop = 1
    expect(cacheLockOpen(s, 'gloamlamp')).toBe(false)
    s.time = 18 * 60
    expect(cacheLockOpen(s, 'gloamlamp')).toBe(true)
    s.time = 12 * 60
    expect(cacheLockOpen(s, 'gloamlamp')).toBe(false)
    s.time = 23 * 60
    expect(cacheLockOpen(s, 'gloamlamp')).toBe(false)
  })

  it('opens the stormglass spine only while green fire is in the sky', () => {
    const s = newState()
    s.time = 21 * 60
    while (weatherAt('coast', s.day, s.time).kind === 'stormglass') s.day++
    expect(cacheLockOpen(s, 'stormglassspine')).toBe(false)
    let guard = 0
    while (weatherAt('coast', s.day, s.time).kind !== 'stormglass' && guard++ < 600) s.day++
    expect(guard).toBeLessThan(600)
    expect(cacheLockOpen(s, 'stormglassspine')).toBe(true)
  })

  it('opens the roost only in coastal neon-rain with Jax', () => {
    const s = newState()
    while (weatherAt('coast', s.day, s.time).kind !== 'neon-rain') s.day++
    expect(cacheLockOpen(s, 'riggersroost')).toBe(false)
    s.crew = { jax: 1 }
    expect(cacheLockOpen(s, 'riggersroost')).toBe(true)
    while (weatherAt('coast', s.day, s.time).kind === 'neon-rain') s.day++
    expect(cacheLockOpen(s, 'riggersroost')).toBe(false)
  })

  it('opens the canopy lattice only while the relay tuning holds', () => {
    const s = newState()
    expect(cacheLockOpen(s, 'canopylattice')).toBe(false)
    s.calibratedDay = s.day - 1
    expect(cacheLockOpen(s, 'canopylattice')).toBe(false)
    s.calibratedDay = s.day
    expect(cacheLockOpen(s, 'canopylattice')).toBe(true)
    s.day += 1
    expect(cacheLockOpen(s, 'canopylattice')).toBe(false)
  })

  it('forecasts the duewater bell on the weather planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).not.toContain('Duewater bell:')
    s.sites.duewaterbell = 'charted'
    expect(interact(s, { type: 'forecast' })).toContain('Duewater bell: drum and rain agree')
    s.sites.duewaterbell = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Duewater bell:')
  })

  it('forecasts auroral mirror windows on the weather planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).not.toContain('Auroral mirror:')
    s.sites.auroralmirror = 'charted'
    expect(interact(s, { type: 'forecast' })).toContain('Auroral mirror: the sky dances')
    s.sites.auroralmirror = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Auroral mirror:')
  })

  it('charts the drainage pans when the beached buoy cache is recovered', () => {
    const s = newState()
    s.sites.beachedbuoy = 'charted'
    expect(s.sites.drainagepans).toBeUndefined()
    Object.assign(s, world(SITES.beachedbuoy.cache))
    const cage = currentTarget(s)!
    expect(cage).toMatchObject({ type: 'site-cache', id: 'beachedbuoy' })
    interact(s, cage)
    expect(s.sites.drainagepans).toBe('charted')
  })

  it('charts the sunken galley when the lanternshoal cache is recovered', () => {
    const s = newState()
    s.sites.lanternshoal = 'charted'
    s.story = 'epilogue'
    Object.assign(s, world(SITES.lanternshoal.cache))
    const hatch = currentTarget(s)!
    expect(hatch).toMatchObject({ type: 'site-cache', id: 'lanternshoal' })
    const text = interact(s, hatch)
    expect(s.sites.sunkengalley).toBe('charted')
    expect(text).toContain('sunken galley')
  })

  it('labels maglev rides with their destinations', () => {
    const s = newState()
    s.structures.push('maglev')
    const labelAt = (x: number, y: number) => actionLabel(s, { type: 'maglev', x, y } as never)
    expect(labelAt(STRUCTURES.maglev.x - 2, STRUCTURES.maglev.y)).toContain('Ride west to the terminus')
    expect(labelAt(97, 31)).toContain('Ride west to the colony station')
    s.sites.tithehouse = 'recovered'
    expect(labelAt(STRUCTURES.maglev.x + 2, STRUCTURES.maglev.y)).toContain('to the siding platform')
    expect(labelAt(70, 31)).toContain('to Eastreach Halt')
  })

  it('hops the eastern maglev through the siding platform once the tithehouse is recovered', () => {
    const s = newState()
    s.structures.push('maglev')
    s.energy = 10
    s.sites.tithehouse = 'recovered'
    Object.assign(s, world({ x: STRUCTURES.maglev.x + 2, y: STRUCTURES.maglev.y }))
    interact(s, currentTarget(s)!)
    expect(Math.abs(Math.floor(s.x / TILE) - 68)).toBeLessThanOrEqual(1)
    expect(Math.floor(s.y / TILE)).toBe(31)

    // walk across the platform to the east end and ride onward
    Object.assign(s, world({ x: 70, y: 31 }))
    const east = currentTarget(s)
    expect(east).toMatchObject({ type: 'maglev' })
    interact(s, east!)
    expect(Math.abs(Math.floor(s.x / TILE) - 97)).toBeLessThanOrEqual(1)
    expect(Math.floor(s.y / TILE)).toBe(31)
  })

  it('rides the maglev between the colony station and the terminus platform', () => {
    const s = newState()
    s.structures.push('maglev')
    s.energy = 10
    Object.assign(s, world({ x: STRUCTURES.maglev.x - 2, y: STRUCTURES.maglev.y }))
    const target = currentTarget(s)
    expect(target).toMatchObject({ type: 'maglev' })
    const before = s.time
    const out = interact(s, target!)
    expect(out).toMatch(/maglev/i)
    expect(s.energy).toBe(8)
    expect(s.time).toBe(before + 20)
    expect(s.maglevRideDay).toBe(s.day)
    expect(Math.abs(Math.floor(s.x / TILE) - 10)).toBeLessThanOrEqual(1)
    expect(Math.floor(s.y / TILE)).toBe(25)

    const back = currentTarget(s)
    expect(back).toMatchObject({ type: 'maglev' })
    interact(s, back!)
    expect(Math.abs(Math.floor(s.x / TILE) - (STRUCTURES.maglev.x - 2))).toBeLessThanOrEqual(1)
    expect(Math.floor(s.y / TILE)).toBe(STRUCTURES.maglev.y)
  })

  it('upgrades the maglev ride at tier II', () => {
    const s = newState()
    s.structures.push('maglev')
    s.upgrades.maglev = 2
    s.energy = 10
    Object.assign(s, world({ x: STRUCTURES.maglev.x - 2, y: STRUCTURES.maglev.y }))
    const before = s.time
    interact(s, currentTarget(s)!)
    expect(s.energy).toBe(10)
    expect(s.time).toBe(before + 10)
  })

  it('refuses the maglev ride without enough energy', () => {
    const s = newState()
    s.structures.push('maglev')
    s.energy = 1
    Object.assign(s, world({ x: STRUCTURES.maglev.x - 2, y: STRUCTURES.maglev.y }))
    const out = interact(s, currentTarget(s)!)
    expect(out).toMatch(/energy/i)
    expect(Math.floor(s.x / TILE)).toBe(STRUCTURES.maglev.x - 2)
  })

  it('awards and spends skill points only on level gain', () => {
    const s = newState()
    expect(spendSkill(s)).toBe(false)
    buildThroughCondenser(s)
    expect(skillPoints(s)).toBe(2)
    expect(spendSkill(s)).toBe(true)
    expect(skillPoints(s)).toBe(1)
    expect(maxEnergy(s)).toBe(16)
  })

  it('moves the Warden off each footprint when building and advances the objective', () => {
    const s = newState()
    const buildFromPad = (id: Structure) => {
      const pad = world(STRUCTURES[id])
      Object.assign(s, pad)
      const target = currentTarget(s)!
      expect(target).toMatchObject({ type: 'build', id })
      interact(s, target)
      expect(s.structures).toContain(id)
      expect(canOccupy(s, pad.x, pad.y)).toBe(false)
      expect(canOccupy(s, s.x, s.y)).toBe(true)
      expect(Math.hypot(s.x - pad.x, s.y - pad.y)).toBe(TILE)
    }

    interact(s, { type: 'crew', id: 'kael' })
    interact(s, { type: 'salvage', id: 0 })
    buildFromPad('habitat')
    expect(currentTarget(s)).toMatchObject({ type: 'build', id: 'habitat' })
    expect(storyTarget(s)).toMatchObject({ type: 'crew', id: 'nova' })

    interact(s, { type: 'crew', id: 'nova' })
    interact(s, { type: 'salvage', id: 1 })
    buildFromPad('condenser')
    expect(storyTarget(s)).toMatchObject({ type: 'crew', id: 'lyra' })

    interact(s, { type: 'crew', id: 'lyra' })
    interact(s, { type: 'crew', id: 'jax' })
    interact(s, { type: 'salvage', id: 2 })
    buildFromPad('relay')
    expect(storyTarget(s)).toMatchObject({ type: 'activate' })
  })

  it('consumes resources once and never pays an unaffordable cost', () => {
    const s = newState()
    interact(s, { type: 'crew', id: 'kael' })
    expect(canAfford(s.inventory, buildCost(s, 'habitat'))).toBe(false)
    interact(s, { type: 'build', id: 'habitat' })
    expect(s.inventory.alloy).toBe(0)
    interact(s, { type: 'salvage', id: 0 })
    interact(s, { type: 'salvage', id: 0 })
    expect(s.inventory.alloy).toBe(3)
    interact(s, { type: 'build', id: 'habitat' })
    interact(s, { type: 'build', id: 'habitat' })
    expect(s.inventory.circuit).toBe(0)
    expect(s.structures).toEqual(['habitat'])
    expect(s).toMatchObject(world(START))
  })

  it('lists only the materials still missing for the next building', () => {
    const s = newState()
    interact(s, { type: 'crew', id: 'kael' })
    s.inventory.alloy = 2
    s.inventory.circuit = 1
    expect(objective(s)).toBe('Still needed for the Field Habitat: 1 Alloy. Salvage wrecks.')
    expect(interact(s, { type: 'build', id: 'habitat' })).toBe('Still needed: 1 Alloy.')
  })

  it('guides an exhausted Warden to the camp and restores the chapter target after rest', () => {
    const s = newState()
    Object.assign(s, world(WRECKS[0]))
    s.energy = 0
    expect(storyTarget(s)).toMatchObject({ type: 'crew', id: 'kael' })
    interact(s, { type: 'crew', id: 'kael' })
    expect(storyTarget(s)).toMatchObject({ type: 'camp' })
    expect(objective(s)).toContain('Low energy')
    interact(s, { type: 'camp' })
    expect(storyTarget(s)).toMatchObject({ type: 'salvage', id: 0 })
    interact(s, { type: 'salvage', id: 0 })
    s.energy = 1
    expect(storyTarget(s)).toMatchObject({ type: 'camp' })
    interact(s, { type: 'camp' })
    expect(storyTarget(s)).toMatchObject({ type: 'build', id: 'habitat' })
  })

  it('distinguishes denied work, successful construction and repeat inspection in feedback', () => {
    const s = newState()
    const feedback = vi.fn()
    interact(s, { type: 'crew', id: 'kael' }, feedback)
    interact(s, { type: 'build', id: 'habitat' }, feedback)
    interact(s, { type: 'salvage', id: 0 }, feedback)
    interact(s, { type: 'build', id: 'habitat' }, feedback)
    interact(s, { type: 'build', id: 'habitat' }, feedback)
    expect(feedback.mock.calls.flat()).toEqual(['recruit', 'denied', 'salvage', 'build', 'talk'])
  })
})

describe('The Ark story', () => {
  it('plays milestone cues for archives and the relay and guides exhausted growers to camp', () => {
    const s = newState()
    const feedback = vi.fn()
    buildThroughRelay(s)
    interact(s, { type: 'activate' }, feedback)
    interact(s, { type: 'crew', id: 'lyra' }, feedback)
    interact(s, { type: 'archive', id: 'glassline' }, feedback)
    interact(s, { type: 'crew', id: 'kael' }, feedback)
    expect(feedback.mock.calls.flat()).toEqual(['signal', 'discover', 'discover', 'build'])
    expect(s.story).toBe('sample')
    s.energy = 0
    expect(storyTarget(s)).toMatchObject({ type: 'camp' })
    expect(objective(s)).toContain('Low energy')
    interact(s, { type: 'camp' })
    expect(storyTarget(s)).toMatchObject({ type: 'crop' })
  })

  it('opens both archives in sequence and uses shelter, farming, and the relay to reach Chapter 4', () => {
    const s = newState()
    s.day = 8
    const lyra = { type: 'crew', id: 'lyra' } as const
    const kael = { type: 'crew', id: 'kael' } as const
    const nova = { type: 'crew', id: 'nova' } as const
    const glassline = { type: 'archive', id: 'glassline' } as const
    const vault = { type: 'archive', id: 'vault' } as const
    const relay = { type: 'activate' } as const

    buildThroughRelay(s)
    const lyraBefore = interact(s, lyra)
    interact(s, relay)
    expect(interact(s, lyra)).toContain('maglev call sign')
    expect(interact(s, lyra)).not.toBe(lyraBefore)
    expect(interact(s, vault)).toContain('no new entry')
    expect(interact(s, relay)).toBe('No new signal.')
    expect(storyTarget(s)).toMatchObject(glassline)
    Object.assign(s, world({ x: ARCHIVES.glassline.x, y: ARCHIVES.glassline.y + 1 }))
    expect(currentTarget(s)).toMatchObject(glassline)
    expect(interact(s, currentTarget(s)!)).toContain('Ark evacuees')
    expect(currentTarget(s)).toBeUndefined()
    const xp = s.xp
    interact(s, glassline)
    expect(s.xp).toBe(xp)

    s.inventory.alloy = 0
    expect(storyTarget(s)).toMatchObject({ type: 'salvage', id: 4 })
    interact(s, kael)
    expect(chapter(s)).toBe(2)
    interact(s, { type: 'salvage', id: 3 })
    const alloy = s.inventory.alloy
    expect(storyTarget(s)).toMatchObject(kael)
    interact(s, kael)
    interact(s, kael)
    expect(s.inventory.alloy).toBe(alloy - 1)
    expect(chapter(s)).toBe(3)

    interact(s, nova)
    expect(storyTarget(s)).toMatchObject({ type: 'crop' })
    expect(objective(s)).toContain('Till')
    interact(s, { type: 'camp' })
    interact(s, { type: 'crop' })
    interact(s, { type: 'crop' })
    interact(s, { type: 'crop' })
    expect(storyTarget(s)).toMatchObject({ type: 'camp' })
    interact(s, { type: 'camp' })
    expect(objective(s)).toContain('Harvest')
    interact(s, { type: 'crop' })
    expect(storyTarget(s)).toMatchObject(nova)
    expect(interact(s, nova)).toContain('calibration')
    expect(s.inventory.crop).toBe(0)
    expect(storyTarget(s)).toMatchObject(vault)
    Object.assign(s, world({ x: ARCHIVES.vault.x, y: ARCHIVES.vault.y + 1 }))
    expect(currentTarget(s)).toMatchObject(vault)
    expect(interact(s, currentTarget(s)!)).toContain('I cut the main aerial')
    expect(storyTarget(s)).toMatchObject(relay)
    expect(interact(s, relay)).toContain('forty-seven cabin lights')
    expect(interact(s, relay)).toBe('No new signal.')
    expect(chapter(s)).toBe(4)
    expect(objective(s)).toContain('Ion Coast')
    expect(storyTarget(s)).toMatchObject(lyra)
  })

  it('follows the second signal across biomes and wakes the Ark in order', () => {
    const s = newState()
    buildThroughRelay(s)
    s.story = 'secondSignal'
    const open = { type: 'ark', id: 'arkOpen' } as const
    const coast = { type: 'archive', id: 'shoreLog' } as const
    expect(interact(s, open)).toContain('isn’t ready')
    expect(interact(s, coast)).toContain('no new entry')
    const advance = (text: string) => {
      const target = storyTarget(s)!
      const point = [target, { x: target.x, y: target.y + 1 }, { x: target.x, y: target.y - 1 }]
        .map(world).find(p => canOccupy(s, p.x, p.y))!
      Object.assign(s, point)
      expect(currentTarget(s)).toEqual(target)
      expect(interact(s, currentTarget(s)!)).toContain(text)
    }
    advance('three-breath gap')
    expect(storyTarget(s)).toMatchObject(coast)
    advance('wiring map')
    advance('Sunspoke regulator')
    expect(objective(s)).toContain('Copper Expanse')
    advance('crooked arrow')
    advance('She left us a way in')
    expect(chapter(s)).toBe(5)
    expect(interact(s, open)).toContain('isn’t ready')
    advance('Power first, names second, hatch last')
    expect(storyTarget(s)).toMatchObject(ARK_STATIONS.arkPower)
    advance('47 PASSENGERS MARKED ABSENT')
    expect(interact(s, open)).toContain('isn’t ready')
    advance('ALL PASSENGERS ACCOUNTED FOR')
    advance('the ship’s lights')
    expect(s.story).toBe('epilogue')
    expect(objective(s)).toContain('Epilogue:')
    expect(storyTarget(s)).toBeUndefined()
    expect(currentTarget(s)).toMatchObject({ type: 'restore' })
    const xp = s.xp
    expect(interact(s, open)).toContain('isn’t ready')
    expect(s.xp).toBe(xp)
    s.day = 8
    expect(interact(s, { type: 'crew', id: 'nova' })).toContain('amended those forty-seven files')
    expect(interact(s, { type: 'camp' })).toContain('Energy restored')
    expect(interact(s, { type: 'crop' })).toContain('Bed tilled')
  })

  it.each(['freeroam', 'arkManifest', 'epilogue'] as const)('restores %s with the right finale objective', story => {
    const s = newState()
    buildThroughRelay(s)
    s.caravan.arrived = true
    const { saveVersion: _saveVersion, ...unversioned } = s
    const storage = new Map([[SAVE_KEY, JSON.stringify({ ...unversioned, story })]])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      const restored = load()!
      expect(restored).toEqual({ ...s, story: story === 'freeroam' ? 'secondSignal' : story })
      if (story === 'freeroam') expect(storyTarget(restored)).toMatchObject({ type: 'crew', id: 'lyra' })
      if (story === 'arkManifest') expect(storyTarget(restored)).toMatchObject({ type: 'ark', id: 'arkManifest' })
      if (story === 'epilogue') expect(storyTarget(restored)).toBeUndefined()
      save(restored)
      expect(load()).toEqual(restored)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it.each([false, true])('migrates a v1 save with Chapter 1 complete = %s and round-trips new progress', complete => {
    const legacy = newState()
    buildThroughRelay(legacy)
    if (complete) interact(legacy, { type: 'activate' })
    const { story, sites, upgrades, crewSkills, saveVersion: _saveVersion, ...progress } = legacy
    if (complete) sites.station = 'recovered'
    const storage = new Map([[SAVE_KEY, JSON.stringify({ ...progress, complete, ...(complete ? { sites } : {}) })]])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      const restored = load()!
      expect(restored).toEqual({ ...progress, saveVersion: SAVE_VERSION, story, sites, upgrades, crewSkills })
      if (!complete) interact(restored, { type: 'activate' })
      interact(restored, { type: 'crew', id: 'lyra' })
      expect(restored.story).toBe('glassline')
      save(restored)
      expect(load()).toEqual(restored)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Save versioning', () => {
  function storage(initial?: string) {
    const map = new Map<string, string>(initial ? [[SAVE_KEY, initial]] : [])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => map.get(key),
      setItem: (key: string, value: string) => map.set(key, value),
    })
    return map
  }

  it('writes the current save version into autosaves', () => {
    const map = storage()
    try {
      const s = newState()
      expect(s.saveVersion).toBe(SAVE_VERSION)
      save(s)
      expect(JSON.parse(map.get(SAVE_KEY)!)).toMatchObject({ saveVersion: SAVE_VERSION })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('migrates an unversioned save to the current version', () => {
    const legacy = newState() as Partial<State>
    delete legacy.saveVersion
    storage(JSON.stringify(legacy))
    try {
      expect(load()).toMatchObject({ saveVersion: SAVE_VERSION, story: 'landing' })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects saves from a newer version instead of corrupting them', () => {
    storage(JSON.stringify({ ...newState(), saveVersion: SAVE_VERSION + 1 }))
    try {
      expect(load()).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Caravan persistence', () => {
  it('starts absent, arrives when Chapter 2 is completed and round-trips', () => {
    const s = newState()
    expect(caravanArrived(s)).toBe(false)
    expect(s.caravan).toEqual({ arrived: false, requests: {}, supplies: {} })
    s.crew.kael = 0
    s.story = 'shelter'
    s.inventory.alloy = 1
    interact(s, { type: 'crew', id: 'kael' })
    expect(s.story).toBe('sample')
    expect(caravanArrived(s)).toBe(true)
    s.caravan.requests.mira = 'accepted'
    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      save(s)
      expect(load()).toEqual(s)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('migrates a version 1 Chapter 3 save into an arrived caravan', () => {
    const legacy = { ...newState(), story: 'sample', saveVersion: 1 } as Partial<State>
    delete legacy.caravan
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.caravan).toEqual({ arrived: true, requests: {}, supplies: {} })
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Caravan interaction', () => {
  it('moves recruited crew interaction targets with their schedules', () => {
    const s = newState()
    const clearDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 12 * 60).kind !== 'neon-rain')!
    s.day = clearDay
    s.time = 12 * 60
    expect(targets(s).find(t => t.type === 'crew' && t.id === 'kael')).toMatchObject({ x: CREW.kael.x, y: CREW.kael.y })
    s.crew.kael = 1
    expect(targets(s).find(t => t.type === 'crew' && t.id === 'kael')).toMatchObject(CREW.kael.work)
    s.time = 23 * 60
    expect(targets(s).find(t => t.type === 'crew' && t.id === 'kael')).toMatchObject(CREW.kael.rest)
  })

  it('omits settler targets before arrival and adds all three after arrival', () => {
    const s = newState()
    expect(targets(s).filter(a => a.type === 'settler')).toHaveLength(0)
    s.caravan.arrived = true
    s.day = Array.from({ length: 20 }, (_, i) => i + 1).find(day => weatherAt('flats', day, 12 * 60).kind !== 'neon-rain')!
    const settlerTargets = targets(s).filter(a => a.type === 'settler')
    expect(settlerTargets).toHaveLength(3)
    for (const target of settlerTargets) {
      expect(actionLabel(s, target)).toMatch(/^(Talk to|Accept request)/)
      expect(target).toMatchObject(CARAVAN_SETTLERS[target.id].work)
    }
  })

  it('uses chapter-aware settler dialogue through the normal interaction pipeline', () => {
    const s = newState()
    s.caravan.arrived = true
    s.caravan.requests.mira = 'done'
    s.day = 8
    s.story = 'sample'
    let effect = ''
    const chapter3 = interact(s, { type: 'settler', id: 'mira' }, cue => { effect = cue })
    expect(effect).toBe('talk')
    expect(chapter3).toContain('maglev')
    s.story = 'epilogue'
    const epilogue = interact(s, { type: 'settler', id: 'mira' })
    expect(epilogue).toContain('respectfully declined')
    expect(epilogue).not.toBe(chapter3)
  })
})

describe('Colony capacity and comfort', () => {
  it('derives capacity, occupancy and comfort without persistent state', () => {
    const s = newState()
    expect(colonyVitals(s)).toMatchObject({ capacity: 0, residents: 0, comfort: 0 })
    s.structures.push('habitat', 'condenser')
    s.crew = { kael: 1, nova: 1, lyra: 1, jax: 1 }
    s.caravan.arrived = true
    expect(colonyVitals(s)).toMatchObject({ capacity: 5, residents: 7, comfort: 1 })
    s.upgrades.habitat = 2
    expect(colonyVitals(s)).toMatchObject({ capacity: 7, residents: 7, comfort: 4 })
    s.structures.push('greenhouse')
    expect(colonyVitals(s).comfort).toBe(5)
  })

  it('grants one shared Lumenleaf at dawn in a comfortable colony', () => {
    const s = newState()
    s.structures.push('habitat', 'condenser', 'greenhouse')
    s.upgrades.habitat = 2
    s.crew = { kael: 1, nova: 1, lyra: 1, jax: 1 }
    s.caravan.arrived = true
    s.inventory.crop = 0
    const text = interact(s, { type: 'camp' })
    expect(s.inventory.crop).toBe(1)
    expect(text).toContain('+1 Lumenleaf')
  })
})

describe('Frontier care opportunities', () => {
  it('offers walkable care targets at outer sites only after their records are found', () => {
    const s = newState()
    expect(targets(s).some(target => target.type === 'site-care')).toBe(false)
    for (const id of frontierCareSiteIds) {
      s.sites[id] = 'charted'
      const target = targets(s).find(target => target.type === 'site-care' && target.id === id)!
      expect(target).toBeDefined()
      expect(walkable(target.x, target.y)).toBe(true)
    }
  })

  it('gives bounded thematic rewards and a three-day site-specific cooldown', () => {
    const s = newState()
    s.day = 10
    s.sites.solarspur = 'charted'
    s.inventory.circuit = 0
    const xp = s.xp
    const first = interact(s, { type: 'site-care', id: 'solarspur' })
    expect(first).toContain('Sunspire Array')
    expect(first).toContain('+1 circuit')
    expect(s.inventory.circuit).toBe(1)
    expect(s.xp).toBe(xp + 10)
    expect(s.frontierCare.solarspur).toBe(10)
    expect(interact(s, { type: 'site-care', id: 'solarspur' })).toContain('ready in 3 days')

    s.day = 12
    expect(interact(s, { type: 'site-care', id: 'solarspur' })).toContain('ready in 1 day')
    s.day = 13
    interact(s, { type: 'site-care', id: 'solarspur' })
    expect(s.inventory.circuit).toBe(2)

    s.sites.rootvault = 'charted'
    s.inventory.crop = 0
    interact(s, { type: 'site-care', id: 'rootvault' })
    expect(s.inventory.crop).toBe(1)
    expect(s.frontierCare.rootvault).toBe(13)
  })

  it('adds renewable Signal Hive repeater care with alloy rewards and cooldowns', () => {
    const s = newState()
    s.day = 20
    s.sites.signalhive = 'charted'
    s.inventory.alloy = 0
    const xp = s.xp
    const target = targets(s).find(target => target.type === 'site-care' && target.id === 'signalhive')!
    expect(target).toBeDefined()
    expect(walkable(target.x, target.y)).toBe(true)
    const first = interact(s, { type: 'site-care', id: 'signalhive' })
    expect(first).toContain('Glassline Signal Hive')
    expect(first).toContain('+1 alloy')
    expect(s.inventory.alloy).toBe(1)
    expect(s.xp).toBe(xp + 10)
    expect(s.frontierCare.signalhive).toBe(20)
    expect(interact(s, { type: 'site-care', id: 'signalhive' })).toContain('ready in 3 days')
    s.day = 23
    interact(s, { type: 'site-care', id: 'signalhive' })
    expect(s.inventory.alloy).toBe(2)
    expect(s.frontierCareStats.signalhive).toMatchObject({ count: 2, commended: true })
    expect(journalEntries(s).filter(entry => entry.id === 'care-signalhive')).toHaveLength(1)
  })

  it('adds renewable Sporeloom growth care without changing its rain lock', () => {
    const s = newState()
    s.day = 6
    s.time = 12 * 60
    s.sites.sporeloom = 'charted'
    s.inventory.crop = 0
    expect(cacheLockOpen(s, 'sporeloom')).toBe(false)
    const target = targets(s).find(target => target.type === 'site-care' && target.id === 'sporeloom')!
    expect(target).toBeDefined()
    expect(walkable(target.x, target.y)).toBe(true)
    const first = interact(s, { type: 'site-care', id: 'sporeloom' })
    expect(first).toContain('Sporeloom Terraces')
    expect(first).toContain('+1 crop')
    expect(s.inventory.crop).toBe(1)
    expect(s.frontierCare.sporeloom).toBe(6)
    expect(cacheLockOpen(s, 'sporeloom')).toBe(false)
    expect(interact(s, { type: 'site-care', id: 'sporeloom' })).toContain('ready in 3 days')
    s.day = 9
    interact(s, { type: 'site-care', id: 'sporeloom' })
    expect(s.inventory.crop).toBe(2)
    expect(s.frontierCareStats.sporeloom).toMatchObject({ count: 2, commended: true })
    expect(journalEntries(s).filter(entry => entry.id === 'care-sporeloom')).toHaveLength(1)
  })

  it('adds renewable Tidewell lens care without changing charged-sky logic', () => {
    const s = newState()
    s.day = 13
    s.time = 22 * 60
    s.sites.tidewell = 'charted'
    s.inventory.circuit = 0
    expect(cacheLockOpen(s, 'tidewell')).toBe(false)
    const target = targets(s).find(target => target.type === 'site-care' && target.id === 'tidewell')!
    expect(target).toBeDefined()
    expect(walkable(target.x, target.y)).toBe(true)
    const first = interact(s, { type: 'site-care', id: 'tidewell' })
    expect(first).toContain('Tidewell Receiver')
    expect(first).toContain('+1 circuit')
    expect(s.inventory.circuit).toBe(1)
    expect(s.frontierCare.tidewell).toBe(13)
    expect(cacheLockOpen(s, 'tidewell')).toBe(false)
    expect(interact(s, { type: 'site-care', id: 'tidewell' })).toContain('ready in 3 days')
    s.day = 16
    interact(s, { type: 'site-care', id: 'tidewell' })
    expect(s.inventory.circuit).toBe(2)
    expect(s.frontierCareStats.tidewell).toMatchObject({ count: 2, commended: true })
    expect(journalEntries(s).filter(entry => entry.id === 'care-tidewell')).toHaveLength(1)
  })

  it('adds one bounded Sunspire alloy bonus only during first light', () => {
    const afternoon = newState()
    afternoon.day = 10
    afternoon.time = 13 * 60
    afternoon.sites.solarspur = 'charted'
    afternoon.inventory.alloy = 0
    const afternoonText = interact(afternoon, { type: 'site-care', id: 'solarspur' })
    expect(cacheLockOpen(afternoon, 'solarspur')).toBe(false)
    expect(afternoonText).not.toContain('first light')
    expect(afternoon.inventory.alloy).toBe(0)

    const morning = newState()
    morning.day = 10
    morning.time = 8 * 60
    morning.sites.solarspur = 'charted'
    morning.inventory.alloy = 0
    const morningText = interact(morning, { type: 'site-care', id: 'solarspur' })
    expect(cacheLockOpen(morning, 'solarspur')).toBe(true)
    expect(morningText).toContain('first light')
    expect(morningText).toContain('+1 bonus alloy')
    expect(morning.inventory.alloy).toBe(1)
  })

  it('adds one bounded Rootvault seed bonus only after cache-sequence mastery', () => {
    const charted = newState()
    charted.day = 10
    charted.sites.rootvault = 'charted'
    charted.inventory.seed = 0
    const chartedText = interact(charted, { type: 'site-care', id: 'rootvault' })
    expect(chartedText).not.toContain('irrigation sequence')
    expect(charted.inventory.seed).toBe(0)

    const recovered = newState()
    recovered.day = 10
    recovered.sites.rootvault = 'recovered'
    recovered.inventory.seed = 0
    const recoveredText = interact(recovered, { type: 'site-care', id: 'rootvault' })
    expect(recoveredText).toContain('irrigation sequence')
    expect(recoveredText).toContain('+1 bonus seed')
    expect(recovered.inventory.seed).toBe(1)
  })

  it('adds one bounded Reeflight circuit bonus only during nighttime tide flashes', () => {
    const daylight = newState()
    daylight.day = 10
    daylight.time = 12 * 60
    daylight.sites.reefpost = 'charted'
    daylight.inventory.circuit = 0
    const daylightText = interact(daylight, { type: 'site-care', id: 'reefpost' })
    expect(cacheLockOpen(daylight, 'reefpost')).toBe(false)
    expect(daylightText).not.toContain('green flashes')
    expect(daylight.inventory.circuit).toBe(0)

    const night = newState()
    night.day = 10
    night.time = 21 * 60
    night.sites.reefpost = 'charted'
    night.inventory.circuit = 0
    const nightText = interact(night, { type: 'site-care', id: 'reefpost' })
    expect(cacheLockOpen(night, 'reefpost')).toBe(true)
    expect(nightText).toContain('green flashes')
    expect(nightText).toContain('+1 bonus circuit')
    expect(night.inventory.circuit).toBe(1)
  })

  it('adds one bounded Signal Hive alloy bonus only during same-day relay calibration', () => {
    const s = newState()
    s.day = 20
    s.sites.signalhive = 'charted'
    s.inventory.alloy = 0
    const uncalibrated = interact(s, { type: 'site-care', id: 'signalhive' })
    expect(uncalibrated).not.toContain('calibrated relay')
    expect(s.inventory.alloy).toBe(1)
    s.day = 23
    s.calibratedDay = 23
    const calibrated = interact(s, { type: 'site-care', id: 'signalhive' })
    expect(calibrated).toContain('calibrated relay')
    expect(calibrated).toContain('+1 bonus alloy')
    expect(s.inventory.alloy).toBe(3)
  })

  it('adds one bounded Sporeloom crop bonus only during local neon rain', () => {
    const dry = newState()
    dry.day = 5
    dry.time = 12 * 60
    dry.sites.sporeloom = 'charted'
    dry.inventory.crop = 0
    const dryText = interact(dry, { type: 'site-care', id: 'sporeloom' })
    expect(dryText).not.toContain('neon rain')
    expect(dry.inventory.crop).toBe(1)

    const rain = newState()
    rain.day = 2
    rain.time = 12 * 60
    rain.sites.sporeloom = 'charted'
    rain.inventory.crop = 0
    const rainText = interact(rain, { type: 'site-care', id: 'sporeloom' })
    expect(weatherAt('canopy', rain.day, rain.time).kind).toBe('neon-rain')
    expect(rainText).toContain('neon rain')
    expect(rainText).toContain('+1 bonus crop')
    expect(rain.inventory.crop).toBe(2)
    expect(cacheLockOpen(rain, 'sporeloom')).toBe(true)
    expect(rain.plotPaired).toBe(false)
  })

  it('adds one bounded Tidewell circuit bonus only beneath charged skies', () => {
    const clear = newState()
    clear.day = 13
    clear.time = 22 * 60
    clear.sites.tidewell = 'charted'
    clear.inventory.circuit = 0
    const clearText = interact(clear, { type: 'site-care', id: 'tidewell' })
    expect(weatherAt('coast', clear.day, clear.time).kind).toBe('clear')
    expect(clearText).not.toContain('charged sky')
    expect(clear.inventory.circuit).toBe(1)

    for (const [day, kind] of [[4, 'aurora'], [10, 'stormglass']] as const) {
      const charged = newState()
      charged.day = day
      charged.time = 22 * 60
      charged.sites.tidewell = 'charted'
      charged.inventory.circuit = 0
      const text = interact(charged, { type: 'site-care', id: 'tidewell' })
      expect(weatherAt('coast', charged.day, charged.time).kind).toBe(kind)
      expect(text).toContain('charged sky')
      expect(text).toContain('+1 bonus circuit')
      expect(charged.inventory.circuit).toBe(2)
      expect(cacheLockOpen(charged, 'tidewell')).toBe(true)
    }
  })

  it('marks active stewardship synergies in care labels without changing cooldown labels', () => {
    const s = newState()
    s.day = 20
    s.sites.signalhive = 'charted'
    expect(actionLabel(s, { type: 'site-care', id: 'signalhive' })).toBe('Align repeater crystals')
    s.calibratedDay = 20
    expect(actionLabel(s, { type: 'site-care', id: 'signalhive' })).toBe('Align repeater crystals · +1 bonus')
    interact(s, { type: 'site-care', id: 'signalhive' })
    expect(actionLabel(s, { type: 'site-care', id: 'signalhive' })).toBe('Align repeater crystals · ready in 3 days')

    const rain = newState()
    rain.day = 2
    rain.time = 12 * 60
    rain.sites.sporeloom = 'charted'
    expect(actionLabel(rain, { type: 'site-care', id: 'sporeloom' })).toBe('Thin sporeloom threads · +1 bonus')

    const charged = newState()
    charged.day = 4
    charged.time = 22 * 60
    charged.sites.tidewell = 'charted'
    expect(actionLabel(charged, { type: 'site-care', id: 'tidewell' })).toBe('Clean receiver lens · +1 bonus')
  })

  it('refreshes correct stewardship signs on repeat correct care', () => {
    const s = newState()
    s.day = 20
    s.calibratedDay = 20
    s.sites.signalhive = 'charted'
    interact(s, { type: 'site-care', id: 'signalhive' })
    expect(s.frontierSynergy.signalhive).toBe(20)

    s.day = 23
    s.calibratedDay = 23
    interact(s, { type: 'site-care', id: 'signalhive' })
    expect(s.frontierSynergy.signalhive).toBe(23)

    const dry = newState()
    dry.day = 5
    dry.time = 12 * 60
    dry.sites.sporeloom = 'charted'
    interact(dry, { type: 'site-care', id: 'sporeloom' })
    expect(dry.frontierSynergy.sporeloom).toBeUndefined()
  })

  it('produces bounded dawn resources only from active triad network links', () => {
    const s = newState()
    s.day = 20
    s.frontierTriadDay = 17
    s.frontierSynergy = { signalhive: 20, sporeloom: 19, tidewell: 18 }
    expect(frontierNetworkActive(s, 'signalhive')).toBe(true)
    expect(frontierNetworkActive(s, 'sporeloom')).toBe(true)
    expect(frontierNetworkActive(s, 'tidewell')).toBe(true)
    const morning = interact(s, { type: 'camp', ...CAMP })
    expect(s.day).toBe(21)
    expect(s.inventory.alloy).toBe(1)
    expect(s.inventory.crop).toBe(1)
    expect(s.inventory.circuit).toBe(0)
    expect(morning).toContain('+1 Alloy from the Signal Hive network')
    expect(morning).toContain('+1 Lumenleaf from the Sporeloom network')
    expect(morning).not.toContain('Tidewell network')
    expect(frontierNetworkActive(s, 'tidewell')).toBe(false)

    const incomplete = newState()
    incomplete.day = 20
    incomplete.frontierSynergy = { signalhive: 20 }
    expect(frontierNetworkActive(incomplete, 'signalhive')).toBe(false)
    interact(incomplete, { type: 'camp', ...CAMP })
    expect(incomplete.inventory.alloy).toBe(0)

    const outer = newState()
    outer.day = 10
    outer.frontierTriadDay = 8
    outer.outerTriadDay = 9
    outer.frontierSynergy = { solarspur: 10, rootvault: 9, reefpost: 7 }
    expect(frontierNetworkActive(outer, 'solarspur')).toBe(true)
    expect(frontierNetworkActive(outer, 'rootvault')).toBe(true)
    expect(frontierNetworkActive(outer, 'reefpost')).toBe(false)

    const incompleteOuter = newState()
    incompleteOuter.day = 10
    incompleteOuter.frontierTriadDay = 8
    incompleteOuter.frontierSynergy = { solarspur: 10 }
    expect(frontierNetworkActive(incompleteOuter, 'solarspur')).toBe(false)
  })

  it('detects triad resonance only when complete networks are simultaneously active', () => {
    const s = newState()
    s.day = 10
    s.frontierSynergy = {
      signalhive: 10, sporeloom: 10, tidewell: 10,
      solarspur: 10, rootvault: 10, reefpost: 10,
    }
    expect(frontierNetworkResonance(s, 'frontier')).toBe(false)
    expect(frontierNetworkResonance(s, 'outer')).toBe(false)
    expect(fullNetworkResonance(s)).toBe(false)

    s.frontierTriadDay = 9
    expect(frontierNetworkResonance(s, 'frontier')).toBe(true)
    expect(frontierNetworkResonance(s, 'outer')).toBe(false)
    expect(fullNetworkResonance(s)).toBe(false)
    s.outerTriadDay = 9
    expect(frontierNetworkResonance(s, 'outer')).toBe(true)
    expect(fullNetworkResonance(s)).toBe(true)

    s.frontierSynergy.tidewell = 7
    expect(frontierNetworkResonance(s, 'frontier')).toBe(false)
    expect(frontierNetworkResonance(s, 'outer')).toBe(true)
    expect(fullNetworkResonance(s)).toBe(false)
  })

  it('adds bounded dawn resonance only for complete simultaneous networks', () => {
    const s = newState()
    s.day = 9
    s.frontierTriadDay = 8
    s.outerTriadDay = 8
    s.frontierSynergy = {
      signalhive: 9, sporeloom: 9, tidewell: 9,
      solarspur: 9, rootvault: 9, reefpost: 9,
    }
    s.inventory.seed = 0
    const morning = interact(s, { type: 'camp', ...CAMP })
    expect(s.day).toBe(10)
    expect(s.inventory.circuit).toBe(3)
    expect(s.inventory.crop).toBe(3)
    expect(s.inventory.seed).toBe(2)
    expect(morning).toContain('+1 Circuit from frontier network resonance')
    expect(morning).toContain('+1 Glowseed from outer network resonance')
    expect(morning).toContain('+1 Lumenleaf from full network resonance')

    const partial = newState()
    partial.day = 9
    partial.frontierTriadDay = 8
    partial.frontierSynergy = { signalhive: 9, sporeloom: 9 }
    const partialMorning = interact(partial, { type: 'camp', ...CAMP })
    expect(partialMorning).not.toContain('resonance')
    expect(partial.inventory.circuit).toBe(0)
  })

  it('hauls terminus salvage on powered maglev mornings', () => {
    const even = Array.from({ length: 60 }, (_, i) => i + 2)
      .find(day => day % 2 === 0 && weatherAt('flats', day, 8 * 60).kind !== 'ember-dust')!
    const s = newState()
    s.day = even - 1
    s.structures.push('maglev')
    const before = s.inventory.alloy
    const morning = interact(s, { type: 'camp', ...CAMP })
    expect(s.day).toBe(even)
    expect(s.inventory.alloy).toBe(before + 1)
    expect(morning).toContain('maglev line')

    const plain = newState()
    plain.day = 9
    const plainBefore = plain.inventory.alloy
    interact(plain, { type: 'camp', ...CAMP })
    expect(plain.inventory.alloy).toBe(plainBefore)

    const odd = Array.from({ length: 60 }, (_, i) => i + 1)
      .find(day => day % 2 === 1 && weatherAt('flats', day, 8 * 60).kind !== 'ember-dust')!
    const master = newState()
    master.day = odd - 1
    master.structures.push('maglev')
    master.upgrades.maglev = 3
    const circuitBefore = master.inventory.circuit
    const masterMorning = interact(master, { type: 'camp', ...CAMP })
    expect(master.inventory.circuit).toBe(circuitBefore + 1)
    expect(masterMorning).toContain('Circuit inspection crate')

    const junior = newState()
    junior.day = odd - 1
    junior.structures.push('maglev')
    const juniorCircuit = junior.inventory.circuit
    interact(junior, { type: 'camp', ...CAMP })
    expect(junior.inventory.circuit).toBe(juniorCircuit)
  })

  it('jams maglev freight behind ember dust until the line is swept', () => {
    const dustDay = Array.from({ length: 60 }, (_, i) => i + 1)
      .find(day => day % 2 === 0 && weatherAt('flats', day, 8 * 60).kind === 'ember-dust')!
    const s = newState()
    s.day = dustDay - 1
    s.structures.push('maglev')
    const before = s.inventory.alloy
    const morning = interact(s, { type: 'camp', ...CAMP })
    expect(s.day).toBe(dustDay)
    expect(s.maglevJammed).toBe(true)
    expect(s.inventory.alloy).toBe(before)
    expect(morning).toContain('Dust drifts')

    const swept = interact(s, { type: 'sweep' })
    expect(s.maglevJammed).toBe(false)
    expect(swept).toContain('sweep')

    // freight resumes on the next even morning without dust
    const clearEven = Array.from({ length: 60 }, (_, i) => i + 1)
      .find(day => day > dustDay && day % 2 === 0 && weatherAt('flats', day, 8 * 60).kind !== 'ember-dust')!
    s.day = clearEven - 1
    const resumed = interact(s, { type: 'camp', ...CAMP })
    expect(s.maglevJammed).toBe(false)
    expect(resumed).toContain('maglev line')
  })

  it('never jams without the station or without ember dust', () => {
    const dustDay = Array.from({ length: 60 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 8 * 60).kind === 'ember-dust')!
    const noStation = newState()
    noStation.day = dustDay - 1
    interact(noStation, { type: 'camp', ...CAMP })
    expect(noStation.maglevJammed).toBe(false)

    const clearDay = Array.from({ length: 60 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 8 * 60).kind !== 'ember-dust')!
    const calm = newState()
    calm.day = clearDay - 1
    calm.structures.push('maglev')
    interact(calm, { type: 'camp', ...CAMP })
    expect(calm.maglevJammed).toBe(false)
  })

  it('slows the maglev ride while the line is jammed', () => {
    const s = newState()
    s.structures.push('maglev')
    s.upgrades.maglev = 2
    s.maglevJammed = true
    s.x = (STRUCTURES.maglev.x - 2) * 16 + 8
    s.y = STRUCTURES.maglev.y * 16 + 8
    const report = interact(s, { type: 'maglev' })
    expect(report).toContain('20 minutes')
    expect(report).toContain('dust')
  })

  it('produces bounded dawn resources from active outer network links and resonance', () => {
    const s = newState()
    s.day = 10
    s.outerTriadDay = 9
    s.frontierSynergy = { solarspur: 10, rootvault: 9, reefpost: 9 }
    s.inventory.seed = 0
    const morning = interact(s, { type: 'camp', ...CAMP })
    expect(s.day).toBe(11)
    expect(s.inventory.circuit).toBe(1)
    expect(s.inventory.crop).toBe(1)
    expect(s.inventory.seed).toBe(2)
    expect(morning).toContain('+1 Circuit from the Sunspire network')
    expect(morning).toContain('+1 Lumenleaf from the Rootvault network')
    expect(morning).toContain('+1 Glowseed from the Reeflight network')
    expect(morning).toContain('+1 Glowseed from outer network resonance')
    expect(morning).not.toContain('full network resonance')
    expect(frontierNetworkActive(s, 'reefpost')).toBe(true)
    s.frontierSynergy.reefpost = 7
    expect(frontierNetworkActive(s, 'reefpost')).toBe(false)

    const incomplete = newState()
    incomplete.day = 10
    incomplete.frontierSynergy = { solarspur: 10, rootvault: 10, reefpost: 10 }
    incomplete.inventory.seed = 0
    interact(incomplete, { type: 'camp', ...CAMP })
    expect(incomplete.inventory.circuit).toBe(0)
    expect(incomplete.inventory.crop).toBe(0)
    expect(incomplete.inventory.seed).toBe(0)
  })

  it('finds deterministic six-sign alignment nights within a bounded horizon', () => {
    const day = Array.from({ length: 90 }, (_, i) => i + 1)
      .find(value => weatherAt('canopy', value, 22 * 60).kind === 'neon-rain'
        && ['aurora', 'stormglass'].includes(weatherAt('coast', value, 22 * 60).kind))!
    expect(grandPatternNight(day)).toBe(true)
    expect(grandPatternNight(day + 1)).toBe(false)
    expect(nextGrandPatternNight(day, 8 * 60, 14)).toBe(day)
    expect(nextGrandPatternNight(day, 12 * 60, 14)).toBeGreaterThan(day)
    expect(nextGrandPatternNight(day, 12 * 60, 0)).toBe(0)
  })

  it('recognizes the same-day grand frontier pattern exactly once', () => {
    const day = Array.from({ length: 90 }, (_, i) => i + 1)
      .find(value => weatherAt('canopy', value, 22 * 60).kind === 'neon-rain'
        && ['aurora', 'stormglass'].includes(weatherAt('coast', value, 22 * 60).kind))!
    const s = newState()
    s.day = day
    s.time = 8 * 60
    s.calibratedDay = day
    s.frontierTriadDay = day - 1
    s.outerTriadDay = day - 1
    for (const id of ['solarspur', 'signalhive', 'sporeloom', 'reefpost', 'tidewell'] as const) s.sites[id] = 'charted'
    s.sites.rootvault = 'recovered'

    interact(s, { type: 'site-care', id: 'solarspur' })
    interact(s, { type: 'site-care', id: 'rootvault' })
    interact(s, { type: 'site-care', id: 'signalhive' })
    s.time = 22 * 60
    interact(s, { type: 'site-care', id: 'reefpost' })
    interact(s, { type: 'site-care', id: 'sporeloom' })
    const complete = interact(s, { type: 'site-care', id: 'tidewell' })
    expect(complete).toContain('grand frontier pattern')
    expect(complete).toContain('+50 XP')
    expect(s.grandPatternDay).toBe(day)
    expect(s.xp).toBe(110)

    s.day = day + 3
    const repeat = interact(s, { type: 'site-care', id: 'rootvault' })
    expect(repeat).not.toContain('grand frontier pattern')
    expect(s.grandPatternDay).toBe(day)
    expect(s.xp).toBe(120)
  })

  it('renews the grand frontier pattern once on a later alignment day', () => {
    const alignments = Array.from({ length: 120 }, (_, i) => i + 1).filter(value => grandPatternNight(value))
    const first = alignments[0]
    const second = alignments.find(value => value >= first + 3)!
    const s = newState()
    s.frontierTriadDay = first - 1
    s.outerTriadDay = first - 1
    for (const id of ['solarspur', 'signalhive', 'sporeloom', 'reefpost', 'tidewell'] as const) s.sites[id] = 'charted'
    s.sites.rootvault = 'recovered'

    const completePattern = (day: number) => {
      s.day = day
      s.time = 8 * 60
      s.calibratedDay = day
      interact(s, { type: 'site-care', id: 'solarspur' })
      interact(s, { type: 'site-care', id: 'rootvault' })
      interact(s, { type: 'site-care', id: 'signalhive' })
      s.time = 22 * 60
      interact(s, { type: 'site-care', id: 'reefpost' })
      interact(s, { type: 'site-care', id: 'sporeloom' })
      return interact(s, { type: 'site-care', id: 'tidewell' })
    }

    expect(completePattern(first)).toContain('+50 XP')
    expect(s.grandPatternDay).toBe(first)
    expect(s.grandPatternRenewals).toBe(0)

    const renewal = completePattern(second)
    expect(renewal).toContain('grand frontier pattern renews')
    expect(renewal).toContain('+15 XP')
    expect(s.grandPatternRenewals).toBe(1)
    const xpAfterRenewal = s.xp

    for (const id of ['solarspur', 'signalhive', 'rootvault', 'sporeloom', 'reefpost', 'tidewell'] as const) {
      expect(interact(s, { type: 'site-care', id })).not.toContain('grand frontier pattern renews')
    }
    expect(s.grandPatternRenewals).toBe(1)
    expect(s.xp).toBe(xpAfterRenewal)
  })

  it('recognizes the completed frontier triad exactly once in any order', () => {
    const s = newState()
    s.day = 2
    s.time = 12 * 60
    s.calibratedDay = 2
    s.sites.signalhive = 'charted'
    s.sites.sporeloom = 'charted'
    s.sites.tidewell = 'charted'
    interact(s, { type: 'site-care', id: 'sporeloom' })
    interact(s, { type: 'site-care', id: 'signalhive' })
    expect(s.frontierTriadDay).toBe(0)
    expect(s.xp).toBe(20)

    s.day = 4
    s.time = 22 * 60
    const complete = interact(s, { type: 'site-care', id: 'tidewell' })
    expect(complete).toContain('frontier triad')
    expect(complete).toContain('+25 XP')
    expect(s.frontierTriadDay).toBe(4)
    expect(s.xp).toBe(55)
    expect(journalEntries(s).some(entry => entry.id === 'clue-frontier-triad')).toBe(true)

    s.day = 10
    s.time = 22 * 60
    const repeat = interact(s, { type: 'site-care', id: 'tidewell' })
    expect(repeat).not.toContain('frontier triad')
    expect(s.frontierTriadDay).toBe(4)
    expect(s.xp).toBe(65)
  })

  it('records outer stewardship signs and completes the outer triad exactly once', () => {
    const s = newState()
    s.day = 10
    s.time = 8 * 60
    s.sites.solarspur = 'charted'
    s.sites.rootvault = 'recovered'
    s.sites.reefpost = 'charted'

    interact(s, { type: 'site-care', id: 'solarspur' })
    expect(s.frontierSynergy.solarspur).toBe(10)
    expect(s.outerTriadDay).toBe(0)
    interact(s, { type: 'site-care', id: 'rootvault' })
    expect(s.frontierSynergy.rootvault).toBe(10)
    expect(s.outerTriadDay).toBe(0)
    expect(s.xp).toBe(20)

    s.time = 21 * 60
    const complete = interact(s, { type: 'site-care', id: 'reefpost' })
    expect(s.frontierSynergy.reefpost).toBe(10)
    expect(complete).toContain('outer triad')
    expect(complete).toContain('+25 XP')
    expect(s.outerTriadDay).toBe(10)
    expect(s.xp).toBe(55)

    s.day = 13
    s.time = 21 * 60
    const repeat = interact(s, { type: 'site-care', id: 'reefpost' })
    expect(repeat).not.toContain('outer triad')
    expect(s.outerTriadDay).toBe(10)
    expect(s.xp).toBe(65)
  })

  it('rejects malformed frontier triad progress records', () => {
    for (const invalid of [
      { ...newState(), frontierSynergy: { signalhive: 'incorrect' } },
      { ...newState(), frontierSynergy: { lantern: 2 } },
      { ...newState(), frontierTriadDay: -1 },
      { ...newState(), outerTriadDay: -1 },
      { ...newState(), grandPatternDay: -1 },
      { ...newState(), grandPatternRenewals: -1 },
    ]) {
      vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(invalid) })
      try {
        expect(load()).toBeNull()
      } finally {
        vi.unstubAllGlobals()
      }
    }
  })

  it('requires the field record before care and migrates version 15 saves', () => {
    const s = newState()
    expect(interact(s, { type: 'site-care', id: 'reefpost' })).toContain('field record')

    const legacy = { ...newState(), saveVersion: 15 } as Partial<State>
    delete legacy.frontierCare
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.frontierCare).toEqual({})
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Frontier care commendations', () => {
  it('counts site care and adds a journal commendation after repeated stewardship', () => {
    const s = newState()
    s.day = 10
    s.sites.solarspur = 'charted'
    const first = interact(s, { type: 'site-care', id: 'solarspur' })
    expect(first).not.toContain('commendation')
    expect(s.frontierCareStats.solarspur).toMatchObject({ count: 1, commended: false })
    expect(journalEntries(s).some(entry => entry.id === 'care-solarspur')).toBe(false)

    s.day = 13
    const second = interact(s, { type: 'site-care', id: 'solarspur' })
    expect(second).toContain('commendation')
    expect(s.frontierCareStats.solarspur).toMatchObject({ count: 2, commended: true })
    const entries = journalEntries(s).filter(entry => entry.id === 'care-solarspur')
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ kind: 'site', title: 'Sunspire Array stewardship' })

    s.day = 16
    interact(s, { type: 'site-care', id: 'solarspur' })
    expect(s.frontierCareStats.solarspur!.count).toBe(3)
    expect(journalEntries(s).filter(entry => entry.id === 'care-solarspur')).toHaveLength(1)
  })

  it('keeps commendations independent by site and migrates version 16 saves', () => {
    const s = newState()
    s.sites.rootvault = 'charted'
    s.sites.reefpost = 'charted'
    interact(s, { type: 'site-care', id: 'rootvault' })
    expect(s.frontierCareStats.reefpost).toBeUndefined()

    const legacy = { ...newState(), saveVersion: 16 } as Partial<State>
    delete legacy.frontierCareStats
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.frontierCareStats).toEqual({})
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects malformed frontier care statistics', () => {
    const invalid = { ...newState(), frontierCareStats: { solarspur: { count: 'many', commended: true } } }
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(invalid) })
    try {
      expect(load()).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Campfire story evenings', () => {
  it('adds crew campfire stories to the rotation for recruited crew', () => {
    const s = newState()
    s.story = 'epilogue'
    s.caravan.arrived = true
    s.time = 21 * 60
    const listen = () => interact(s, { type: 'campfire' })
    const base = new Set<string>()
    for (let d = 0; d < 3; d++) { s.day = d; base.add(listen()) }
    expect([...base].some(t => t.includes('rigging crew'))).toBe(false)
    s.crew.jax = 0
    const seen = new Set<string>()
    for (let d = 0; d < 8; d++) { s.day = d; seen.add(listen()) }
    expect([...seen].some(t => t.includes('rigging crew'))).toBe(true)
  })

  it('charts the gristkeeper rest when the tidemill cache is recovered', () => {
    const s = newState()
    s.sites.tidemill = 'charted'
    s.time = 18 * 60
    s.inventory.alloy = 2
    expect(s.sites.gristkeeper).toBeUndefined()
    const out = interact(s, { type: 'site-cache', id: 'tidemill' })
    expect(s.sites.gristkeeper).toBe('charted')
    expect(out).toContain('gristkeeper')
  })

  it('charts the mourning light when the wrecklight cache is recovered', () => {
    const s = newState()
    s.crew.jax = 0
    s.sites.wrecklight = 'charted'
    s.time = 21 * 60
    let guard = 0
    while (weatherAt('strand', s.day, s.time).kind !== 'neon-rain' && guard++ < 600) s.day++
    const out = interact(s, { type: 'site-cache', id: 'wrecklight' })
    expect(out).toContain('mourning light north along the strand')
    expect(s.sites.mourninglight).toBe('charted')
  })

  it('opens the tidemill cache only at dusk and keeps one alloy', () => {
    const s = newState()
    s.sites.tidemill = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'tidemill' })
    s.inventory.alloy = 2
    expect(open()).toContain('sluice stays shut')
    s.time = 18 * 60
    const before = s.inventory.alloy
    const out = open()
    expect(out).toContain('grain loft')
    expect(out).toContain('wheel keeps one alloy weight')
    expect(s.inventory.alloy).toBe(before - 1 + 3)
    expect(s.sites.tidemill).toBe('recovered')
  })

  it('opens the duneanchor cache only in ember-dust and keeps one alloy', () => {
    const s = newState()
    s.sites.duneanchor = 'charted'
    s.time = 12 * 60
    const open = () => interact(s, { type: 'site-cache', id: 'duneanchor' })
    let clearGuard = 0
    while (weatherAt('dunes', s.day, s.time).kind === 'ember-dust' && clearGuard++ < 600) s.day++
    expect(open()).toContain('anchor stone stays shut')
    let guard = 0
    while (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust' && guard++ < 600) s.day++
    expect(guard).toBeLessThan(600)
    s.inventory.alloy = 0
    expect(open()).toContain('anchor stone stays shut')
    s.inventory.alloy = 2
    const before = s.inventory.alloy
    const out = open()
    expect(out).toContain('storm cache')
    expect(out).toContain('stone keeps one alloy weight')
    expect(s.inventory.alloy).toBe(before - 1 + 3)
    expect(s.sites.duneanchor).toBe('recovered')
  })

  it.each([false, true])('points to the exact Scalehouse payment when the hint appears (lodge: %s)', lodge => {
    const s = newState()
    s.crew.kael = 0
    if (lodge) s.structures.push('lodge')
    interact(s, { type: 'site-log', id: 'scalehouse' })
    const open = () => interact(s, { type: 'site-cache', id: 'scalehouse' })
    const first = open()
    if (!lodge) expect(first).not.toContain('Hint:')
    const guided = lodge ? first : open()
    expect(guided).toMatch(/Hint:.*Kael.*one alloy/i)
    expect(guided).not.toMatch(/two alloy/i)
    expect(s.sites.scalehouse).toBe('charted')

    s.inventory.alloy = 1
    expect(open()).toContain('great scale keeps one alloy weight')
    expect(s.sites.scalehouse).toBe('recovered')
    expect(s.inventory.alloy).toBe(3)
  })

  it('opens the scalehouse cache only for a keeper of machines and keeps one alloy', () => {
    const s = newState()
    s.sites.scalehouse = 'charted'
    s.inventory.alloy = 2
    const open = () => interact(s, { type: 'site-cache', id: 'scalehouse' })
    expect(open()).toContain('great scale holds its beam')
    s.crew.kael = 0
    s.inventory.alloy = 0
    expect(open()).toContain('great scale holds its beam')
    s.inventory.alloy = 2
    const before = s.inventory.alloy
    const out = open()
    expect(out).toContain('strong room')
    expect(out).toContain('great scale keeps one alloy weight')
    expect(s.inventory.alloy).toBe(before - 1 + 3)
    expect(s.sites.scalehouse).toBe('recovered')
  })

  it('opens the bondhouse cache only with alloy bond and living cargo, and holds one alloy', () => {
    const s = newState()
    s.sites.bondhouse = 'charted'
    s.inventory.seed = 0
    s.inventory.alloy = 2
    const open = () => interact(s, { type: 'site-cache', id: 'bondhouse' })
    expect(open()).toContain('bonded seal holds')
    s.inventory.seed = 1
    s.inventory.alloy = 0
    expect(open()).toContain('bonded seal holds')
    s.inventory.alloy = 2
    const before = s.inventory.alloy
    const out = open()
    expect(out).toContain('bonded vault')
    expect(out).toContain('holds one alloy bond')
    expect(s.inventory.alloy).toBe(before - 1 + 3)
    expect(s.sites.bondhouse).toBe('recovered')
  })

  it('opens the stormwatch cache only with all three proofs: due day, dusk and living seed', () => {
    const s = newState()
    s.sites.stormwatch = 'charted'
    s.inventory.seed = 1
    const open = () => interact(s, { type: 'site-cache', id: 'stormwatch' })
    expect(open()).toContain('redoubt gate reads you')
    s.day = 10
    s.time = 12 * 60
    expect(open()).toContain('redoubt gate reads you')
    s.time = 18 * 60
    s.inventory.seed = 0
    expect(open()).toContain('redoubt gate reads you')
    s.inventory.seed = 1
    const out = open()
    expect(out).toContain('magazine')
    expect(s.sites.stormwatch).toBe('recovered')
  })

  it('opens the wrecklight cache only for a rigger in the strand rain-dark', () => {
    const s = newState()
    s.sites.wrecklight = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'wrecklight' })
    s.time = 21 * 60
    let guard = 0
    while (weatherAt('strand', s.day, s.time).kind !== 'neon-rain' && guard++ < 600) s.day++
    expect(open()).toContain('lamp door reads the night')
    s.crew.jax = 0
    const out = open()
    expect(out).toContain('hidden strongbox')
    expect(s.sites.wrecklight).toBe('recovered')
    s.time = 12 * 60
  })

  it('opens waystation nine only in the night storm hours', () => {
    const s = newState()
    s.sites.glassmirage = 'charted'
    Object.assign(s, world(SITES.glassmirage.cache))
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('waybill')
    expect(s.sites.waystationnine).toBe('charted')

    Object.assign(s, world(SITES.waystationnine.cache))
    const cache = { type: 'site-cache', id: 'waystationnine' } as const
    // find a dunes ember-dust night within the scan horizon
    let guard = 0
    while (!(weatherAt('dunes', s.day, s.time).kind === 'ember-dust' && (s.time / 60 < 5.5 || s.time / 60 >= 19.5)) && guard++ < 900) {
      s.time = 21 * 60
      if (!(weatherAt('dunes', s.day, s.time).kind === 'ember-dust')) s.day++
    }
    expect(weatherAt('dunes', s.day, s.time).kind).toBe('ember-dust')
    // daytime: locked even in the storm
    s.time = 12 * 60
    expect(interact(s, cache)).toContain('stays shut')
    expect(s.sites.waystationnine).toBe('charted')
    // night without storm: still locked
    let clearGuard = 0
    while (weatherAt('dunes', s.day, 21 * 60).kind === 'ember-dust' && clearGuard++ < 600) s.day++
    s.time = 21 * 60
    expect(interact(s, cache)).toContain('stays shut')
    expect(s.sites.waystationnine).toBe('charted')
    // night storm: open
    let guard2 = 0
    while (!(weatherAt('dunes', s.day, s.time).kind === 'ember-dust' && (s.time / 60 < 5.5 || s.time / 60 >= 19.5)) && guard2++ < 900) {
      s.time = 21 * 60
      if (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust') s.day++
    }
    const opened = interact(s, cache)
    expect(opened).not.toContain('stays shut')
    expect(s.sites.waystationnine).toBe('recovered')
    // recovery chains to the burned waystation ruin
    expect(opened).toContain('waystation three')
    expect(s.sites.burnedwaystation).toBe('charted')
  })

  it('lets recovered keeper camps rest the traveler to dusk or first light', () => {
    const s = newState()
    s.sites.tunersrest = 'recovered'
    const rest = () => interact(s, { type: 'site-cache', id: 'tunersrest' })
    s.day = 5
    s.time = 10 * 60
    expect(rest()).toContain('until dusk')
    expect(s.day).toBe(5)
    expect(s.time).toBe(17 * 60)
    expect(rest()).toContain('until first light')
    expect(s.day).toBe(6)
    expect(s.time).toBe(5.5 * 60)
    // before dawn same morning: rests to that same dawn
    s.time = 2 * 60
    expect(rest()).toContain('until first light')
    expect(s.day).toBe(6)
    expect(s.time).toBe(5.5 * 60)
    // evening label
    s.time = 20 * 60
    s.energy = 2
    expect(interact(s, { type: 'site-cache', id: 'tunersrest' })).toContain('until first light')
    expect(s.day).toBe(7)
    expect(s.energy).toBe(maxEnergy(s))
    // dusk rest also restores
    s.time = 12 * 60
    s.energy = 1
    interact(s, { type: 'site-cache', id: 'tunersrest' })
    expect(s.energy).toBe(maxEnergy(s))
  })

  it('opens the pilgrim cache only for empty hands, and charts the pilgrim\'s rest', () => {
    const s = newState()
    s.sites.pilgrimcache = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'pilgrimcache' })
    s.inventory.crop = 1
    expect(open()).toContain('finds them full')
    s.inventory.crop = 0
    s.inventory.seed = 0
    s.inventory.alloy = 0
    s.inventory.circuit = 0
    const out = open()
    expect(out).toContain('stone boot')
    expect(s.sites.pilgrimcache).toBe('recovered')
    expect(out).toContain('pilgrim\'s rest in the lee')
    expect(s.sites.pilgrimrest).toBe('charted')
  })

  it('opens the emberward stone only in dusty dusk with the premium, and charts the wardkeeper\'s hollow', () => {
    const s = newState()
    s.sites.emberward = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'emberward' })
    s.time = 18 * 60
    let guard = 0
    while (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust' && guard++ < 900) s.day++
    s.inventory.alloy = 0
    expect(open()).toContain('claim unproven')
    s.inventory.alloy = 1
    s.time = 12 * 60
    expect(open()).toContain('claim unproven')
    s.time = 18 * 60
    const out = open()
    expect(out).toContain('toll shelf')
    expect(out).toContain('stone keeps one alloy weight')
    expect(s.sites.emberward).toBe('recovered')
    expect(out).toContain('wardkeeper\'s hollow')
    expect(s.sites.wardkeepershollow).toBe('charted')
  })

  it('opens the mirrormere only on a clear night sky, and chains from the brine barge', () => {
    const s = newState()
    s.sites.brinebarge = 'charted'
    Object.assign(s, world(SITES.brinebarge.cache))
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('star chart')
    expect(s.sites.mirrormere).toBe('charted')

    Object.assign(s, world(SITES.mirrormere.cache))
    const cache = { type: 'site-cache', id: 'mirrormere' } as const
    // find a clear night within the scan horizon
    let guard = 0
    while (!(weatherAt('coast', s.day, 21 * 60).kind === 'clear') && guard++ < 900) s.day++
    s.time = 21 * 60
    expect(weatherAt('coast', s.day, s.time).kind).toBe('clear')
    // daytime even when clear: locked
    let dayGuard = 0
    while (weatherAt('coast', s.day, 12 * 60).kind !== 'clear' && dayGuard++ < 900) s.day++
    s.time = 12 * 60
    expect(weatherAt('coast', s.day, s.time).kind).toBe('clear')
    expect(interact(s, cache)).toContain('starlight')
    expect(s.sites.mirrormere).toBe('charted')
    // rainy night: locked
    let rainGuard = 0
    while (weatherAt('coast', s.day, 21 * 60).kind !== 'neon-rain' && rainGuard++ < 900) s.day++
    s.time = 21 * 60
    expect(interact(s, cache)).toContain('starlight')
    expect(s.sites.mirrormere).toBe('charted')
    // clear night: open
    let clearGuard = 0
    while (weatherAt('coast', s.day, 21 * 60).kind !== 'clear' && clearGuard++ < 900) s.day++
    s.time = 21 * 60
    const opened = interact(s, cache)
    expect(opened).not.toContain('lens case stays')
    expect(s.sites.mirrormere).toBe('recovered')
  })

  it('dispenses waystation storm stores once per storm night after recovery', () => {
    const s = newState()
    s.sites.waystationnine = 'recovered'
    const cache = { type: 'site-cache', id: 'waystationnine' } as const
    // find a dusty night
    s.time = 21 * 60
    let guard = 0
    while (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust' && guard++ < 900) s.day++
    const cropBefore = s.inventory.crop
    const seedBefore = s.inventory.seed
    const out = interact(s, cache)
    expect(out).toContain('storm night')
    expect(s.inventory.crop).toBe(cropBefore + 1)
    expect(s.inventory.seed).toBe(seedBefore + 1)
    expect(s.stationDay).toBe(s.day)
    // second time same night: denied
    expect(interact(s, cache)).toContain('once a storm')
    expect(s.inventory.crop).toBe(cropBefore + 1)
    // clear night: storm hours denial
    let guard2 = 0
    while (weatherAt('dunes', s.day, 21 * 60).kind === 'ember-dust' && guard2++ < 900) s.day++
    s.time = 21 * 60
    expect(interact(s, cache)).toContain('keeps storm hours')
    expect(s.inventory.crop).toBe(cropBefore + 1)
  })

  it('adds graveyard campfire stories to the rotation once the fleet caches are recovered', () => {
    const s = newState()
    s.story = 'epilogue'
    s.caravan.arrived = true
    s.time = 21 * 60
    const listen = () => interact(s, { type: 'campfire' })
    const baseDays = new Set<string>()
    for (let d = 0; d < 3; d++) { s.day = d; baseDays.add(listen()) }
    expect([...baseDays].some(t => t.includes('mirrorland fleet'))).toBe(false)
    s.sites.commodorebarge = 'recovered'
    s.sites.mirrorbell = 'recovered'
    const seen = new Set<string>()
    for (let d = 0; d < 8; d++) { s.day = d; seen.add(listen()) }
    expect([...seen].some(t => t.includes('commodore of the mirrorland fleet'))).toBe(true)
    expect([...seen].some(t => t.includes('convoy bell of the mirrorland fleet'))).toBe(true)
  })

  it('gives jax the mirrorbell epilogue and settler reactions for the graveyard', () => {
    const s = newState()
    s.story = 'epilogue'
    s.caravan.arrived = true
    s.caravan.requests.mira = 'done'
    s.caravan.requests.tobin = 'done'
    s.crew.jax = 0
    s.sites.mirrorbell = 'recovered'
    s.sites.commodorebarge = 'recovered'
    const lines = new Set<string>()
    for (let d = 0; d < 6; d++) { s.day = d; lines.add(interact(s, { type: 'crew', id: 'jax' })) }
    expect([...lines].some(t => t.includes('rigged bells on three working waters'))).toBe(true)
    const mira = new Set<string>()
    const tobin = new Set<string>()
    for (let d = 0; d < 40; d++) {
      s.day = d
      mira.add(interact(s, { type: 'settler', id: 'mira' }))
      tobin.add(interact(s, { type: 'settler', id: 'tobin' }))
    }
    expect([...mira].some(t => t.includes('never wrote the word end'))).toBe(true)
    expect([...tobin].some(t => t.includes('ringer eats first'))).toBe(true)
  })

  it('dispenses the saltwright yield once per clear day', () => {
    const s = newState()
    s.sites.saltwrightbarge = 'recovered'
    Object.assign(s, world(SITES.saltwrightbarge.cache))
    const cache = { type: 'site-cache', id: 'saltwrightbarge' } as const
    let guard = 0
    while (weatherAt('coast', s.day, s.time).kind !== 'clear' && guard++ < 900) s.day++
    const beforeAlloy = s.inventory.alloy
    const beforeSeed = s.inventory.seed
    const first = interact(s, cache)
    expect(first).toContain('distilled and weighed')
    expect(s.inventory.alloy).toBe(beforeAlloy + 1)
    expect(s.inventory.seed).toBe(beforeSeed + 1)
    const second = interact(s, cache)
    expect(second).toContain('emptied twice')
    expect(s.inventory.alloy).toBe(beforeAlloy + 1)
    // non-clear weather closes the pans even on a fresh day
    s.day++
    let guard2 = 0
    while (weatherAt('coast', s.day, s.time).kind === 'clear' && guard2++ < 900) s.day++
    const blocked = interact(s, cache)
    expect(blocked).toContain('clear day')
  })

  it('opens the mirrorbell only for the three agreements, and chains from the commodore', () => {
    const s = newState()
    s.sites.commodorebarge = 'charted'
    Object.assign(s, world(SITES.commodorebarge.cache))
    const report = interact(s, currentTarget(s)!)
    expect(report).toContain('bell barge')
    expect(s.sites.mirrorbell).toBe('charted')

    Object.assign(s, world(SITES.mirrorbell.cache))
    const cache = { type: 'site-cache', id: 'mirrorbell' } as const
    s.time = 18 * 60
    s.crew.jax = 0
    s.inventory.crop = 1
    // noon: locked even with the crew and the ration
    s.time = 12 * 60
    expect(interact(s, cache)).toContain('stays dumb')
    expect(s.sites.mirrorbell).toBe('charted')
    // dusk without the ration: locked
    s.time = 18 * 60
    s.inventory.crop = 0
    expect(interact(s, cache)).toContain('stays dumb')
    // dusk without jax: locked
    s.inventory.crop = 1
    delete s.crew.jax
    expect(interact(s, cache)).toContain('stays dumb')
    // all three agreements: open
    s.crew.jax = 0
    const opened = interact(s, cache)
    expect(opened).not.toContain('stays dumb')
    expect(s.sites.mirrorbell).toBe('recovered')
  })

  it('advises mirrormere clear nights on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.mirrormere = 'charted'
    s.scannedDay = s.day
    s.time = 4 * 60
    const out = interact(s, { type: 'forecast' })
    if (out.includes('Mirrormere:')) expect(out).toContain('read the stars')
    s.sites.mirrormere = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Mirrormere:')
  })

  it('advises waystation storm hours on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.waystationnine = 'charted'
    s.scannedDay = s.day
    s.time = 4 * 60
    const out = interact(s, { type: 'forecast' })
    if (out.includes('Waystation Nine:')) expect(out).toContain('storm hours')
    s.sites.waystationnine = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Waystation Nine:')
  })

  it('advises emberward dusty dusks on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.emberward = 'charted'
    s.scannedDay = s.day
    s.time = 4 * 60
    s.inventory.alloy = 0
    const out = interact(s, { type: 'forecast' })
    if (out.includes('Emberward stone:') && !out.includes('waits for weather')) expect(out).toContain('carry one alloy weight')
    s.inventory.alloy = 1
    const out2 = interact(s, { type: 'forecast' })
    if (out2.includes('Emberward stone:') && !out2.includes('waits for weather')) expect(out2).toContain('premium weight is ready')
    s.sites.emberward = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Emberward stone:')
  })

  it('opens the stormcount pillar only when the three counts agree, and charts the counter\'s rest', () => {
    const s = newState()
    s.sites.stormcount = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'stormcount' })
    let guard = 0
    while (!((s.day - 3) % 7 === 0 && s.day >= 3 && weatherAt('dunes', s.day, s.time).kind === 'ember-dust') && guard++ < 900) s.day++
    s.inventory.crop = 0
    expect(open()).toContain('finds them disagreeing')
    s.inventory.crop = 1
    const out = open()
    expect(out).toContain('hollow foot')
    expect(s.sites.stormcount).toBe('recovered')
    expect(out).toContain('counter\'s rest in the lee')
    expect(s.sites.countersrest).toBe('charted')
  })

  it('advises stormcount dusty due days on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.stormcount = 'charted'
    s.scannedDay = s.day
    s.time = 4 * 60
    s.inventory.crop = 0
    const out = interact(s, { type: 'forecast' })
    if (out.includes('Stormcount pillar:')) expect(out).toContain('carry a waxed lumenleaf ration')
    s.inventory.crop = 1
    const out2 = interact(s, { type: 'forecast' })
    if (out2.includes('Stormcount pillar:')) expect(out2).toContain('ration pack is ready')
    s.sites.stormcount = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Stormcount pillar:')
  })

  it('opens the wardsmith anvil only at dusk with the price and the craft, and charts the smith\'s lean', () => {
    const s = newState()
    s.sites.wardsmith = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'wardsmith' })
    s.time = 12 * 60
    s.inventory.alloy = 2
    s.inventory.circuit = 1
    expect(open()).toContain('the account short')
    s.time = 18 * 60
    s.inventory.circuit = 0
    expect(open()).toContain('the account short')
    s.inventory.circuit = 1
    s.inventory.alloy = 0
    expect(open()).toContain('the account short')
    s.inventory.alloy = 2
    const out = open()
    expect(out).toContain('quench trough')
    expect(out).toContain('anvil keeps one alloy weight')
    expect(s.sites.wardsmith).toBe('recovered')
    expect(out).toContain('smith\'s lean down the shore')
    expect(s.sites.smithslean).toBe('charted')
  })

  it('opens the glasswright furnace only with life and wire, then fires daily for circuit', () => {
    const s = newState()
    s.sites.glasswright = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'glasswright' })
    s.inventory.seed = 0
    s.inventory.circuit = 1
    expect(open()).toContain('life and wire carried together')
    s.inventory.seed = 1
    s.inventory.circuit = 0
    expect(open()).toContain('life and wire carried together')
    s.inventory.circuit = 1
    const out = open()
    expect(out).toContain('annealing arch')
    expect(s.sites.glasswright).toBe('recovered')
    // repeatable furnace economy
    s.inventory.alloy = 0
    expect(open()).toContain('empty hands')
    s.inventory.alloy = 1
    const circuits = s.inventory.circuit
    const fired = open()
    expect(fired).toContain('breathes orange')
    expect(s.inventory.circuit).toBe(circuits + 2)
    expect(s.inventory.alloy).toBe(0)
    expect(s.inventory.seed).toBe(1)
    expect(open()).toContain('already lit today')
    s.day++
    s.inventory.alloy = 1
    s.inventory.seed = 1
    expect(open()).toContain('breathes orange')
  })

  it('opens the dawnlighter cache only on a rain-dark due-day dawn, and charts the lamptender cot', () => {
    const s = newState()
    s.sites.dawnlighter = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'dawnlighter' })
    // wrong time of day on a valid day fails
    s.time = 6.5 * 60
    let guard = 0
    while (!((s.day - 3) % 7 === 0 && s.day >= 3 && weatherAt('coast', s.day, s.time).kind === 'neon-rain') && guard++ < 900) s.day++
    s.time = 12 * 60
    expect(open()).toContain('reads the morning and finds no agreement')
    // right day, right weather, wrong hour already failed; now the full agreement
    s.time = 6.5 * 60
    if (weatherAt('coast', s.day, s.time).kind !== 'neon-rain') {
      let g2 = 0
      while (weatherAt('coast', s.day, s.time).kind !== 'neon-rain' && g2++ < 900) s.day++
    }
    if (!((s.day - 3) % 7 === 0 && s.day >= 3)) {
      let g3 = 0
      while (!((s.day - 3) % 7 === 0 && s.day >= 3) && g3++ < 30) s.day++
      let g4 = 0
      while (weatherAt('coast', s.day, s.time).kind !== 'neon-rain' && g4++ < 900) s.day += 7
    }
    const out = open()
    expect(out).toContain('ignition case')
    expect(s.sites.dawnlighter).toBe('recovered')
    expect(out).toContain('lamptender\'s cot below the lamp')
    expect(s.sites.lamptender).toBe('charted')
  })

  it('advises dawnlighter rain-dawn due days on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.dawnlighter = 'charted'
    s.scannedDay = s.day
    s.time = 4 * 60
    expect(interact(s, { type: 'forecast' })).toContain('Dawnlighter:')
    s.sites.dawnlighter = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Dawnlighter:')
  })

  it('opens the prism shelf cache only under aurora with seed and alloy, and keeps one alloy', () => {
    const s = newState()
    s.sites.prismshelf = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'prismshelf' })
    s.time = 21 * 60
    let clearGuard = 0
    while (weatherAt('coast', s.day, s.time).kind === 'aurora' && clearGuard++ < 600) s.day++
    expect(open()).toContain('prism shelf drinks only darkness')
    let guard = 0
    while (weatherAt('coast', s.day, s.time).kind !== 'aurora' && guard++ < 600) s.day++
    s.inventory.seed = 0
    s.inventory.alloy = 2
    expect(open()).toContain('prism shelf drinks only darkness')
    s.inventory.seed = 1
    const before = s.inventory.alloy
    const out = open()
    expect(out).toContain('tuning case')
    expect(out).toContain('shelf keeps one alloy weight')
    expect(s.inventory.alloy).toBe(before - 1 + 3)
    expect(s.sites.prismshelf).toBe('recovered')
    expect(out).toContain("tuner\'s rest down the shore")
    expect(s.sites.tunersrest).toBe('charted')
  })

  it('opens the eelgrasslamp cache only in strand neon-rain after dark', () => {
    const s = newState()
    s.sites.eelgrasslamp = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'eelgrasslamp' })
    expect(open()).toContain('sealed glass')
    s.time = 21 * 60
    let guard = 0
    while (weatherAt('strand', s.day, s.time).kind !== 'neon-rain' && guard++ < 600) s.day++
    expect(guard).toBeLessThan(600)
    const out = open()
    expect(out).toContain('keeper stores')
    expect(s.sites.eelgrasslamp).toBe('recovered')
  })

  it('opens the wardenswharf cache only on a drum day and keeps one alloy', () => {
    const s = newState()
    s.sites.wardenswharf = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'wardenswharf' })
    s.inventory.alloy = 2
    expect(open()).toContain('landing crane')
    s.day = 10
    const before = s.inventory.alloy
    const out = open()
    expect(out).toContain('crane-lifted stores')
    expect(out).toContain('keeps one alloy weight')
    expect(s.inventory.alloy).toBe(before - 1 + 3)
    expect(s.sites.wardenswharf).toBe('recovered')
  })

  it('opens the raincatch cache only while neon-rain falls on the dunes', () => {
    const s = newState()
    s.sites.raincatch = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'raincatch' })
    let clearGuard = 0
    while (weatherAt('dunes', s.day, s.time).kind === 'neon-rain' && clearGuard++ < 600) s.day++
    expect(open()).toContain('catchment gates')
    let guard = 0
    while (weatherAt('dunes', s.day, s.time).kind !== 'neon-rain' && guard++ < 600) s.day++
    expect(guard).toBeLessThan(600)
    const out = open()
    expect(out).toContain('catchment cistern')
    expect(s.sites.raincatch).toBe('recovered')
  })

  it('charts the lightkeeper stair when the strandwarden cache is recovered', () => {
    const s = newState()
    s.sites.strandwarden = 'charted'
    s.day = 10
    s.inventory.crop = 1
    expect(s.sites.lightstair).toBeUndefined()
    const out = interact(s, { type: 'site-cache', id: 'strandwarden' })
    expect(s.sites.lightstair).toBe('charted')
    expect(out).toContain('lightkeeper')
  })

  it('opens the strandwarden cache only on a drum day with a ration in the pack', () => {
    const s = newState()
    s.sites.strandwarden = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'strandwarden' })
    s.inventory.crop = 0
    expect(open()).toContain('stores hatch')
    s.inventory.crop = 1
    expect(open()).toContain('stores hatch')
    s.day = 10
    const out = open()
    expect(out).toContain('stores hatch')
    expect(s.sites.strandwarden).toBe('recovered')
  })

  it('opens the seedstock cache only for Nova carrying a living glowseed', () => {
    const s = newState()
    s.sites.seedstock = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'seedstock' })
    s.inventory.seed = 0
    expect(open()).toContain('seed vault stays shut')
    s.crew.nova = 0
    expect(open()).toContain('seed vault stays shut')
    s.inventory.seed = 1
    const out = open()
    expect(out).toContain('seed vault')
    expect(s.sites.seedstock).toBe('recovered')
  })

  it('opens the verdantwall cache only after the deep-south trio is recovered', () => {
    const s = newState()
    s.sites.verdantwall = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'verdantwall' })
    expect(open()).toContain('gate resin')
    s.sites.countinghouse = 'recovered'
    s.sites.pumphouse = 'recovered'
    expect(open()).toContain('gate resin')
    s.sites.caravanrest = 'recovered'
    const out = open()
    expect(out).toContain('seed vault')
    expect(s.sites.verdantwall).toBe('recovered')
  })

  it('opens the pumphouse cache only for Kael at first light', () => {
    const s = newState()
    s.sites.pumphouse = 'charted'
    s.time = 6 * 60
    const open = () => interact(s, { type: 'site-cache', id: 'pumphouse' })
    expect(open()).toContain('pump brake')
    s.crew.kael = 0
    s.time = 10 * 60
    expect(open()).toContain('pump brake')
    s.time = 6 * 60
    const out = open()
    expect(out).toContain('morning shift')
    expect(s.sites.pumphouse).toBe('recovered')
    s.crew.kael = 0
  })

  it('forecasts countinghouse due days on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.countinghouse = 'charted'
    s.scannedDay = s.day = 4
    expect(interact(s, { type: 'forecast' })).toContain('recruit Lyra first')
    s.crew.lyra = 0
    expect(interact(s, { type: 'forecast' })).toContain('Lyra keeps the count')
    s.day = 10
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).toContain('due day today')
    s.sites.countinghouse = 'recovered'
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).not.toContain('Counting house')
  })

  it('opens the countinghouse cache only for Lyra on a caravan due day', () => {
    const s = newState()
    s.sites.countinghouse = 'charted'
    s.day = 10
    const open = () => interact(s, { type: 'site-cache', id: 'countinghouse' })
    expect(open()).toContain('counting house door')
    s.crew.lyra = 0
    s.day = 11
    expect(open()).toContain('counting house door')
    s.day = 10
    const out = open()
    expect(out).toContain('final balance')
    expect(s.sites.countinghouse).toBe('recovered')
  })

  it('lands eastern travelers at the east strand stop', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'strand', 'coast']
    s.x = 46 * 16 + 8
    s.y = 29 * 16 + 8
    interact(s, { type: 'travel', zone: 'strand' })
    expect(Math.floor(s.x / 16)).toBe(120)
    expect(Math.floor(s.y / 16)).toBe(200)
    // travel back out, then approach from the east
    s.x = 250 * 16 + 8
    s.y = 120 * 16 + 8
    s.time = 8 * 60
    interact(s, { type: 'travel', zone: 'strand' })
    expect(Math.floor(s.x / 16)).toBe(250)
    expect(Math.floor(s.y / 16)).toBe(200)
  })

  it('advises the tidemill dusk window on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.tidemill = 'charted'
    s.scannedDay = s.day
    s.time = 10 * 60
    s.inventory.alloy = 0
    expect(interact(s, { type: 'forecast' })).toContain('carry two alloy')
    s.inventory.alloy = 2
    expect(interact(s, { type: 'forecast' })).toContain('your alloy weight is ready')
    s.sites.tidemill = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Tidemill')
  })

  it('advises the duneanchor ember-dust windows on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.duneanchor = 'charted'
    s.scannedDay = s.day
    s.time = 6 * 60
    s.inventory.alloy = 0
    expect(interact(s, { type: 'forecast' })).toContain('carry alloy')
    s.inventory.alloy = 1
    expect(interact(s, { type: 'forecast' })).toContain('storm due is in the pack')
    s.sites.duneanchor = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Dune anchor')
  })

  it('advises the stormwatch due-day dusk windows on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.stormwatch = 'charted'
    s.scannedDay = s.day
    s.time = 6 * 60
    s.inventory.seed = 0
    expect(interact(s, { type: 'forecast' })).toContain('carry a glowseed')
    s.inventory.seed = 1
    expect(interact(s, { type: 'forecast' })).toContain('your wall seed is ready')
    s.sites.stormwatch = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Stormwatch')
  })

  it('advises the wrecklight rain-dark windows on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.wrecklight = 'charted'
    s.scannedDay = s.day
    s.time = 6 * 60
    expect(interact(s, { type: 'forecast' })).toContain('bring Jax')
    s.crew.jax = 0
    expect(interact(s, { type: 'forecast' })).toContain('your rigger reads')
    s.sites.wrecklight = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Wrecklight')
  })

  it('advises the prism shelf aurora windows on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.prismshelf = 'charted'
    s.scannedDay = s.day
    s.time = 6 * 60
    s.inventory.seed = 0
    expect(interact(s, { type: 'forecast' })).toContain('carry a glowseed')
    s.inventory.seed = 1
    s.inventory.alloy = 0
    expect(interact(s, { type: 'forecast' })).toContain('carry alloy')
    s.inventory.alloy = 1
    expect(interact(s, { type: 'forecast' })).toContain('tuning weight are ready')
    s.sites.prismshelf = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Prism shelf')
  })

  it('forecasts eelgrass lamp rain-dark windows on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.eelgrasslamp = 'charted'
    s.scannedDay = s.day
    let guard = 0
    while (guard++ < 40) {
      const out = interact(s, { type: 'forecast' })
      if (out.includes('Eelgrass lamp')) {
        expect(out).toContain('the lamp unseals')
        break
      }
      s.day++
      s.scannedDay = s.day
    }
    expect(guard).toBeLessThan(40)
    s.sites.eelgrasslamp = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Eelgrass lamp')
  })

  it('forecasts raincatch neon-rain windows on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.raincatch = 'charted'
    s.scannedDay = s.day
    let guard = 0
    while (guard++ < 40) {
      const out = interact(s, { type: 'forecast' })
      if (out.includes('Raincatch repeater')) {
        expect(out).toContain('the tower drinks')
        break
      }
      s.day++
      s.scannedDay = s.day
    }
    expect(guard).toBeLessThan(40)
    s.sites.raincatch = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Raincatch repeater')
  })

  it('forecasts strandwarden due days on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.sites.strandwarden = 'charted'
    s.scannedDay = s.day = 8
    s.inventory.crop = 0
    const out = interact(s, { type: 'forecast' })
    expect(out).toContain('Strandwarden bothy')
    expect(out).toContain('in 2 days')
    expect(out).toContain('carry a lumenleaf')
    s.inventory.crop = 1
    expect(interact(s, { type: 'forecast' })).toContain('your ration pack is ready')
    s.sites.strandwarden = 'recovered'
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).not.toContain('Strandwarden bothy')
  })

  it('forecasts caravanrest dusk due days on the planning board', () => {
    const s = newState()
    s.structures.push('observatory')
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).not.toContain('wheeltop shrine')
    s.sites.caravanrest = 'charted'
    s.day = 4
    s.scannedDay = s.day
    const out = interact(s, { type: 'forecast' })
    expect(out).toContain('wheeltop shrine')
    expect(out).toMatch(/in \d+ days/)
    s.day = 10
    s.time = 8 * 60
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).toContain('today—be at the wheeltop shrine at dusk')
    s.time = 20 * 60
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).toMatch(/in 7 days/)
    s.sites.caravanrest = 'recovered'
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).not.toContain('wheeltop shrine')
  })

  it('opens the caravanrest cache only at dusk on a caravan due day', () => {
    const s = newState()
    s.sites.caravanrest = 'charted'
    const open = () => interact(s, { type: 'site-cache', id: 'caravanrest' })
    s.day = 10 // due day
    s.time = 12 * 60
    expect(open()).toContain('wheeltop shrine')
    expect(s.sites.caravanrest).toBe('charted')
    s.time = 18 * 60
    s.day = 11 // not due
    expect(open()).toContain('wheeltop shrine')
    s.day = 10
    s.time = 18 * 60
    const out = open()
    expect(out).toContain('oilskin wrap')
    expect(s.sites.caravanrest).toBe('recovered')
  })

  it('gives settlers a second arc beat on every sixth supply delivery', () => {
    const s = newState()
    s.caravan.arrived = true
    s.caravan.requests.mira = 'done'
    s.caravan.supplies.mira = { count: 5, readyDay: s.day, accepted: true }
    s.inventory.circuit = 1
    const xp = s.xp
    const sixth = interact(s, { type: 'settler', id: 'mira' })
    expect(sixth).toContain('quartermaster')
    expect(sixth).toContain('+40 XP')
    expect(sixth).not.toContain('permanent column')
    expect(s.xp).toBe(xp + 40)
    expect(s.caravan.supplies.mira!.count).toBe(6)
    s.caravan.requests.tobin = 'done'
    s.caravan.supplies.tobin = { count: 5, readyDay: s.day, accepted: true }
    s.inventory.emberRoot = 1
    const tobinSixth = interact(s, { type: 'settler', id: 'tobin' })
    expect(tobinSixth).toContain('oldest rim')
    expect(tobinSixth).toContain('+40 XP')
    s.caravan.requests.ila = 'done'
    s.caravan.supplies.ila = { count: 5, readyDay: s.day, accepted: true }
    s.inventory.crop = 1
    const ilaSixth = interact(s, { type: 'settler', id: 'ila' })
    expect(ilaSixth).toContain('full circle')
    expect(ilaSixth).toContain('+40 XP')
  })

  it('gives settlers a third arc beat on every ninth supply delivery', () => {
    const s = newState()
    s.caravan.arrived = true
    s.caravan.requests.mira = 'done'
    s.caravan.supplies.mira = { count: 8, readyDay: s.day, accepted: true }
    s.inventory.circuit = 5
    s.inventory.crop = 5
    s.inventory.seed = 5
    s.inventory.alloy = 5
    s.inventory.emberRoot = 5
    const xp = s.xp
    const ninth = interact(s, { type: 'settler', id: 'mira' })
    expect(ninth).toContain('second volume')
    expect(ninth).toContain('+60 XP')
    expect(s.xp).toBe(xp + 60)
    expect(s.caravan.supplies.mira!.count).toBe(9)
    s.caravan.requests.tobin = 'done'
    s.caravan.supplies.tobin = { count: 8, readyDay: s.day, accepted: true }
    const tobinNinth = interact(s, { type: 'settler', id: 'tobin' })
    expect(tobinNinth).toContain('wheelwright\'s sign')
    expect(tobinNinth).toContain('+60 XP')
    s.caravan.requests.ila = 'done'
    s.caravan.supplies.ila = { count: 8, readyDay: s.day, accepted: true }
    const ilaNinth = interact(s, { type: 'settler', id: 'ila' })
    expect(ilaNinth).toContain('second row')
    expect(ilaNinth).toContain('+60 XP')
  })

  it('grants the weekly cartographer review at the overlook after frontier completion', () => {
    const s = newState()
    s.sites.overlook = 'charted'
    s.logDays.overlook = 1
    const read = () => interact(s, { type: 'site-log', id: 'overlook' })
    expect(read()).toBe(SITES.overlook.log.text)
    const complete = { ...s.sites }
    for (const id of Object.keys(complete) as (keyof typeof complete)[]) complete[id] = 'recovered'
    s.sites = complete
    s.frontierCompleteDay = 2
    s.day = 8
    const xpBefore = s.xp
    const first = read()
    expect(first).toContain('review')
    expect(first).toContain('+10 XP')
    expect(s.xp).toBe(xpBefore + 10)
    expect(read()).toContain('fresh eyes')
    s.day = 15
    expect(read()).toContain('+10 XP')
    s.day = 15
    expect(s.reviewDay).toBe(15)
  })

  it('adds frontier campfire stories to the rotation as strand caches are recovered', () => {
    const s = newState()
    s.story = 'epilogue'
    s.caravan.arrived = true
    s.time = 21 * 60
    // find the campfire action and listen across enough days to see the whole rotation
    const listen = () => interact(s, { type: 'campfire' })
    const baseDays = new Set<string>()
    for (let d = 0; d < 3; d++) { s.day = d; baseDays.add(listen()) }
    expect([...baseDays].some(t => t.includes('saltern'))).toBe(false)
    s.sites.drainagepans = 'recovered'
    const seen = new Set<string>()
    for (let d = 0; d < 8; d++) { s.day = d; seen.add(listen()) }
    expect([...seen].some(t => t.includes('saltern'))).toBe(true)
  })

  it('awards crew practice for east affinity sites', () => {
    const s = newState()
    s.crew.jax = 0
    s.crew.kael = 0
    s.crew.lyra = 0
    const recover = (id: 'wardenswharf' | 'raincatch' | 'eelgrasslamp') => {
      s.sites[id] = 'charted'
      s.day = 10
      s.inventory.alloy = 2
      s.time = 21 * 60
      let guard = 0
      while ((id === 'raincatch' ? weatherAt('dunes', s.day, s.time).kind : weatherAt('strand', s.day, s.time).kind) !== 'neon-rain' && guard++ < 600) s.day++
      interact(s, { type: 'site-cache', id })
    }
    const beforeJax = s.crew.jax
    s.sites.wardenswharf = 'charted'
    s.day = 10
    s.inventory.alloy = 2
    interact(s, { type: 'site-cache', id: 'wardenswharf' })
    expect(s.sites.wardenswharf).toBe('recovered')
    expect(s.crew.jax).toBe(beforeJax + 55)
    const beforeKael = s.crew.kael
    recover('raincatch')
    expect(s.crew.kael).toBe(beforeKael + 55)
    const beforeLyra = s.crew.lyra
    recover('eelgrasslamp')
    expect(s.crew.lyra).toBe(beforeLyra + 55)
    s.sites.tidemill = 'charted'
    s.time = 18 * 60
    s.inventory.alloy = 2
    const beforeKael2 = s.crew.kael
    interact(s, { type: 'site-cache', id: 'tidemill' })
    expect(s.crew.kael).toBe(beforeKael2 + 55)
    s.sites.verdantwall = 'charted'
    s.sites.countinghouse = 'recovered'
    s.sites.pumphouse = 'recovered'
    s.sites.caravanrest = 'recovered'
    s.crew.nova = 0
    const beforeNova = s.crew.nova
    interact(s, { type: 'site-cache', id: 'verdantwall' })
    expect(s.sites.verdantwall).toBe('recovered')
    expect(s.crew.nova).toBe(beforeNova + 55)
    s.sites.prismshelf = 'charted'
    s.time = 21 * 60
    {
      let guard = 0
      while (weatherAt('coast', s.day, s.time).kind !== 'aurora' && guard++ < 600) s.day++
    }
    s.inventory.seed = 1
    s.inventory.alloy = 2
    const beforeNova2 = s.crew.nova
    interact(s, { type: 'site-cache', id: 'prismshelf' })
    expect(s.crew.nova).toBe(beforeNova2 + 55)
    s.sites.dawnlighter = 'charted'
    s.time = 6.5 * 60
    {
      let guard = 0
      while (!((s.day - 3) % 7 === 0 && s.day >= 3 && weatherAt('coast', s.day, s.time).kind === 'neon-rain') && guard++ < 900) s.day++
    }
    const beforeKael4 = s.crew.kael
    interact(s, { type: 'site-cache', id: 'dawnlighter' })
    expect(s.crew.kael).toBe(beforeKael4 + 55)
    s.sites.glasswright = 'charted'
    s.inventory.seed = 1
    s.inventory.circuit = 1
    const beforeKael5 = s.crew.kael
    interact(s, { type: 'site-cache', id: 'glasswright' })
    expect(s.crew.kael).toBe(beforeKael5 + 55)
    s.sites.wardsmith = 'charted'
    s.time = 18 * 60
    s.inventory.alloy = 2
    s.inventory.circuit = 1
    const beforeKael6 = s.crew.kael
    interact(s, { type: 'site-cache', id: 'wardsmith' })
    expect(s.crew.kael).toBe(beforeKael6 + 55)
    s.sites.stormcount = 'charted'
    {
      let guard = 0
      while (!((s.day - 3) % 7 === 0 && s.day >= 3 && weatherAt('dunes', s.day, s.time).kind === 'ember-dust') && guard++ < 900) s.day++
    }
    s.inventory.crop = 1
    const beforeLyra3 = s.crew.lyra
    interact(s, { type: 'site-cache', id: 'stormcount' })
    expect(s.crew.lyra).toBe(beforeLyra3 + 55)
    s.sites.emberward = 'charted'
    s.time = 18 * 60
    {
      let guard = 0
      while (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust' && guard++ < 900) s.day++
    }
    s.inventory.alloy = 2
    const beforeJax4 = s.crew.jax
    interact(s, { type: 'site-cache', id: 'emberward' })
    expect(s.crew.jax).toBe(beforeJax4 + 55)
    s.sites.pilgrimcache = 'charted'
    s.inventory.alloy = 0
    s.inventory.circuit = 0
    s.inventory.seed = 0
    s.inventory.crop = 0
    const beforeLyra4 = s.crew.lyra
    interact(s, { type: 'site-cache', id: 'pilgrimcache' })
    expect(s.crew.lyra).toBe(beforeLyra4 + 55)
    s.sites.glassmirage = 'charted'
    const beforeLyra5 = s.crew.lyra
    interact(s, { type: 'site-cache', id: 'glassmirage' })
    expect(s.crew.lyra).toBe(beforeLyra5 + 55)
    s.sites.brinebarge = 'charted'
    const beforeJaxBarge = s.crew.jax
    interact(s, { type: 'site-cache', id: 'brinebarge' })
    expect(s.crew.jax).toBe(beforeJaxBarge + 55)
    s.sites.mirrormere = 'charted'
    s.time = 21 * 60
    let mereGuard = 0
    while (weatherAt('coast', s.day, s.time).kind !== 'clear' && mereGuard++ < 900) s.day++
    const beforeKaelMere = s.crew.kael
    interact(s, { type: 'site-cache', id: 'mirrormere' })
    expect(s.crew.kael).toBe(beforeKaelMere + 55)
    s.sites.duneanchor = 'charted'
    s.time = 12 * 60
    s.inventory.alloy = 2
    let anchorGuard = 0
    while (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust' && anchorGuard++ < 600) s.day++
    const beforeJax2 = s.crew.jax
    interact(s, { type: 'site-cache', id: 'duneanchor' })
    expect(s.sites.duneanchor).toBe('recovered')
    expect(s.crew.jax).toBe(beforeJax2 + 55)
    s.sites.scalehouse = 'charted'
    s.inventory.alloy = 2
    const beforeKael3 = s.crew.kael
    interact(s, { type: 'site-cache', id: 'scalehouse' })
    expect(s.sites.scalehouse).toBe('recovered')
    expect(s.crew.kael).toBe(beforeKael3 + 55)
    s.sites.wrecklight = 'charted'
    s.time = 21 * 60
    let wreckGuard = 0
    while (weatherAt('strand', s.day, s.time).kind !== 'neon-rain' && wreckGuard++ < 600) s.day++
    const beforeJax3 = s.crew.jax
    interact(s, { type: 'site-cache', id: 'wrecklight' })
    expect(s.sites.wrecklight).toBe('recovered')
    expect(s.crew.jax).toBe(beforeJax3 + 55)
    s.sites.mourninglight = 'charted'
    const beforeLyra2 = s.crew.lyra
    interact(s, { type: 'site-cache', id: 'mourninglight' })
    expect(s.sites.mourninglight).toBe('recovered')
    expect(s.crew.lyra).toBe(beforeLyra2 + 55)
  })

  it('surfaces settler east reactions once the east caches are recovered', () => {
    const s = newState()
    s.story = 'epilogue'
    s.caravan.arrived = true
    s.caravan.requests.mira = 'done'
    s.caravan.requests.tobin = 'done'
    s.caravan.requests.ila = 'done'
    s.sites.lightstair = 'recovered'
    s.sites.seedstock = 'recovered'
    s.sites.verdantwall = 'recovered'
    const mira = new Set<string>()
    const tobin = new Set<string>()
    const ila = new Set<string>()
    for (let d = 0; d < 40; d++) {
      s.day = d
      mira.add(interact(s, { type: 'settler', id: 'mira' }))
      tobin.add(interact(s, { type: 'settler', id: 'tobin' }))
      ila.add(interact(s, { type: 'settler', id: 'ila' }))
    }
    expect([...mira].some(t => t.includes('never once let the light go out'))).toBe(true)
    expect([...tobin].some(t => t.includes('Six wagons of seedstock'))).toBe(true)
    s.sites.tidemill = 'recovered'
    const tobin2 = new Set<string>()
    for (let d = 40; d < 80; d++) { s.day = d; tobin2.add(interact(s, { type: 'settler', id: 'tobin' })) }
    expect([...tobin2].some(t => t.includes('ground for every crew but its own'))).toBe(true)
    s.sites.duneanchor = 'recovered'
    const mira2 = new Set<string>()
    for (let d = 80; d < 120; d++) { s.day = d; mira2.add(interact(s, { type: 'settler', id: 'mira' })) }
    expect([...mira2].some(t => t.includes('jealous of a rock'))).toBe(true)
    s.sites.stormwatch = 'recovered'
    const ila2 = new Set<string>()
    for (let d = 120; d < 160; d++) { s.day = d; ila2.add(interact(s, { type: 'settler', id: 'ila' })) }
    expect([...ila2].some(t => t.includes('never once not keeping them'))).toBe(true)
    s.sites.wrecklight = 'recovered'
    const tobin3 = new Set<string>()
    for (let d = 160; d < 200; d++) { s.day = d; tobin3.add(interact(s, { type: 'settler', id: 'tobin' })) }
    expect([...tobin3].some(t => t.includes('only honest witnesses left'))).toBe(true)
    expect([...ila].some(t => t.includes('read and kept before it opens'))).toBe(true)
  })

  it('surfaces countinghouse and pumphouse epilogue lines for Lyra and Kael', () => {
    const s = newState()
    s.story = 'epilogue'
    s.crew.lyra = 0
    s.crew.kael = 0
    s.crew.nova = 0
    s.crew.jax = 0
    s.sites.countinghouse = 'recovered'
    s.sites.pumphouse = 'recovered'
    const lyraLines = new Set<string>()
    const kaelLines = new Set<string>()
    for (let d = 0; d < 40; d++) {
      s.day = d
      lyraLines.add(interact(s, { type: 'crew', id: 'lyra' }))
      kaelLines.add(interact(s, { type: 'crew', id: 'kael' }))
    }
    expect([...lyraLines].some(t => t.includes('balanced to the gram'))).toBe(true)
    expect([...kaelLines].some(t => t.includes('only frees at first light'))).toBe(true)
    s.sites.wardenswharf = 'recovered'
    s.sites.raincatch = 'recovered'
    s.sites.eelgrasslamp = 'recovered'
    const jaxLines = new Set<string>()
    for (let d = 40; d < 80; d++) {
      s.day = d
      lyraLines.add(interact(s, { type: 'crew', id: 'lyra' }))
      kaelLines.add(interact(s, { type: 'crew', id: 'kael' }))
      jaxLines.add(interact(s, { type: 'crew', id: 'jax' }))
    }
    expect([...jaxLines].some(t => t.includes('honest weight'))).toBe(true)
    expect([...kaelLines].some(t => t.includes('schedule written in weather'))).toBe(true)
    expect([...lyraLines].some(t => t.includes('charted it in rain-dark'))).toBe(true)
    s.sites.tidemill = 'recovered'
    for (let d = 80; d < 120; d++) {
      s.day = d
      kaelLines.add(interact(s, { type: 'crew', id: 'kael' }))
    }
    expect([...kaelLines].some(t => t.includes('patience into the sluice'))).toBe(true)
  })

  it('adds east-frontier campfire stories to the rotation as east caches are recovered', () => {
    const s = newState()
    s.story = 'epilogue'
    s.caravan.arrived = true
    s.time = 21 * 60
    const listen = () => interact(s, { type: 'campfire' })
    for (const id of ['verdantwall', 'seedstock', 'strandwarden'] as const) s.sites[id] = 'recovered'
    const seen = new Set<string>()
    for (let d = 0; d < 24; d++) { s.day = d; seen.add(listen()) }
    expect([...seen].some(t => t.includes('warden-general'))).toBe(true)
    expect([...seen].some(t => t.includes('convoy nursery hands'))).toBe(true)
    expect([...seen].some(t => t.includes('shore watch'))).toBe(true)
    s.sites.lightstair = 'recovered'
    s.sites.raincatch = 'recovered'
    const seen2 = new Set<string>()
    for (let d = 0; d < 30; d++) { s.day = d; seen2.add(listen()) }
    expect([...seen2].some(t => t.includes('forty-one years of oil measurements'))).toBe(true)
    expect([...seen2].some(t => t.includes('water tower in a desert'))).toBe(true)
    s.sites.wardenswharf = 'recovered'
    s.sites.eelgrasslamp = 'recovered'
    const seen3 = new Set<string>()
    for (let d = 0; d < 30; d++) { s.day = d; seen3.add(listen()) }
    expect([...seen3].some(t => t.includes('never once lifted for a short weight'))).toBe(true)
    expect([...seen3].some(t => t.includes('glass outlives keepers'))).toBe(true)
    s.sites.tidemill = 'recovered'
    const seen4 = new Set<string>()
    for (let d = 0; d < 30; d++) { s.day = d; seen4.add(listen()) }
    expect([...seen4].some(t => t.includes('never once for herself'))).toBe(true)
    s.sites.duneanchor = 'recovered'
    s.sites.gristkeeper = 'recovered'
    const seen5 = new Set<string>()
    for (let d = 0; d < 34; d++) { s.day = d; seen5.add(listen()) }
    expect([...seen5].some(t => t.includes('stormmasters moored whole wagon trains'))).toBe(true)
    expect([...seen5].some(t => t.includes('the wheel does the work and the keeper does the watching'))).toBe(true)
    s.sites.scalehouse = 'recovered'
    s.sites.bondhouse = 'recovered'
    s.sites.stormwatch = 'recovered'
    const seen6 = new Set<string>()
    for (let d = 0; d < 40; d++) { s.day = d; seen6.add(listen()) }
    expect([...seen6].some(t => t.includes('let the beam speak'))).toBe(true)
    expect([...seen6].some(t => t.includes('two-proof bond'))).toBe(true)
    expect([...seen6].some(t => t.includes('never missed a drum day'))).toBe(true)
    s.sites.wrecklight = 'recovered'
    const seen7 = new Set<string>()
    for (let d = 0; d < 44; d++) { s.day = d; seen7.add(listen()) }
    expect([...seen7].some(t => t.includes('read a lying light'))).toBe(true)
    s.sites.mourninglight = 'recovered'
    const seen8 = new Set<string>()
    for (let d = 0; d < 48; d++) { s.day = d; seen8.add(listen()) }
    expect([...seen8].some(t => t.includes('what a map is for'))).toBe(true)
  })

  it('offers a walkable campfire story target only after caravan arrival in the evening', () => {
    const s = newState()
    s.time = 20 * 60
    expect(targets(s).some(target => target.type === 'campfire')).toBe(false)
    s.caravan.arrived = true
    const target = targets(s).find(target => target.type === 'campfire')!
    expect(target).toMatchObject({ x: CAMP.x + 2, y: CAMP.y })
    expect(walkable(target.x, target.y)).toBe(true)
    s.time = 12 * 60
    expect(targets(s).some(target => target.type === 'campfire')).toBe(false)
  })

  it('rotates deterministic colony-aware stories once per day without resources', () => {
    const s = newState()
    s.caravan.arrived = true
    s.day = 4
    s.time = 20 * 60
    s.decorations.push('waylights')
    const before = { ...s.inventory }
    const first = interact(s, { type: 'campfire' })
    expect(s.campfireStoryDay).toBe(4)
    expect(first.length).toBeGreaterThan(90)
    expect(first).toContain('lantern')
    expect(s.inventory).toEqual(before)
    expect(interact(s, { type: 'campfire' })).toContain('finished for tonight')

    s.day = 5
    const second = interact(s, { type: 'campfire' })
    expect(second).not.toBe(first)
    s.day = 4
    s.campfireStoryDay = 0
    expect(interact(s, { type: 'campfire' })).toBe(first)
  })

  it('migrates version 14 saves with campfire story repetition available', () => {
    const legacy = { ...newState(), saveVersion: 14 } as Partial<State>
    delete legacy.campfireStoryDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.campfireStoryDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Weather preparation', () => {
  it('secures habitat shelters once per day for one alloy', () => {
    const s = newState()
    expect(interact(s, { type: 'secure' })).toContain('Field Habitat is not online')
    s.structures.push('habitat')
    s.inventory.alloy = 1
    s.day = Array.from({ length: 40 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day + 1, 8 * 60).kind !== weatherAt('flats', day + 1, 22 * 60).kind)!
    const energy = s.energy
    const text = interact(s, { type: 'secure' })
    const morning = weatherAt('flats', s.day + 1, 8 * 60).label.toLowerCase()
    expect(text).toBe(`Shelters secured against tomorrow’s ${morning}.`)
    expect(s.inventory.alloy).toBe(0)
    expect(s.energy).toBe(energy)
    expect(s.securedDay).toBe(s.day)
    expect(interact(s, { type: 'secure' })).toContain('already secured')
  })

  it('turns correct preparation before severe weather into colony XP without helping on clear days', () => {
    const severeDay = Array.from({ length: 30 }, (_, i) => i + 1)
      .find(day => day > 1 && ['neon-rain', 'ember-dust'].includes(weatherAt('flats', day, 8 * 60).kind))!
    const clearDay = Array.from({ length: 30 }, (_, i) => i + 1)
      .find(day => day > 1 && weatherAt('flats', day, 8 * 60).kind === 'clear')!

    const prepared = newState()
    prepared.structures.push('habitat')
    prepared.inventory.alloy = 1
    prepared.day = severeDay - 1
    interact(prepared, { type: 'secure' })
    const xp = prepared.xp
    interact(prepared, { type: 'camp' })
    expect(prepared.day).toBe(severeDay)
    expect(prepared.xp).toBe(xp + 30)

    const unprepared = newState()
    unprepared.structures.push('habitat')
    unprepared.day = severeDay - 1
    const unpreparedXp = unprepared.xp
    interact(unprepared, { type: 'camp' })
    expect(unprepared.xp).toBe(unpreparedXp)

    const clear = newState()
    clear.structures.push('habitat')
    clear.inventory.alloy = 1
    clear.day = clearDay - 1
    interact(clear, { type: 'secure' })
    const clearXp = clear.xp
    interact(clear, { type: 'camp' })
    expect(clear.xp).toBe(clearXp)
  })

  it.each([
    ['neon-rain', 'crop', '+1 Lumenleaf preserved behind secured rain shutters'],
    ['ember-dust', 'alloy', '+1 Alloy recovered from sealed dust filters'],
  ] as const)('turns secured shelters before %s into a bounded morning supply', (weather, item, productionText) => {
    const severeDay = Array.from({ length: 80 }, (_, i) => i + 1)
      .find(day => day > 1 && weatherAt('flats', day, 8 * 60).kind === weather)!

    const prepared = newState()
    prepared.structures.push('habitat')
    prepared.inventory.alloy = 1
    prepared.inventory.crop = 0
    prepared.day = severeDay - 1
    interact(prepared, { type: 'secure' })
    const before = prepared.inventory[item]
    const morning = interact(prepared, { type: 'camp' })
    expect(prepared.inventory[item]).toBe(before + 1)
    expect(morning).toContain(productionText)

    const unprepared = newState()
    unprepared.structures.push('habitat')
    unprepared.inventory.alloy = 0
    unprepared.inventory.crop = 0
    unprepared.day = severeDay - 1
    const unpreparedBefore = unprepared.inventory[item]
    const unpreparedMorning = interact(unprepared, { type: 'camp' })
    expect(unprepared.inventory[item]).toBe(unpreparedBefore)
    expect(unpreparedMorning).not.toContain(productionText)
  })

  it('exposes a same-day shelter shutter state that clears after the protected night', () => {
    const s = newState()
    s.structures.push('habitat')
    s.inventory.alloy = 1
    expect(sheltersSecured(s)).toBe(false)
    interact(s, { type: 'secure' })
    expect(sheltersSecured(s)).toBe(true)
    interact(s, { type: 'camp' })
    expect(sheltersSecured(s)).toBe(false)
  })

  it('migrates version 7 saves with shelter preparation available', () => {
    const legacy = { ...newState(), saveVersion: 7 } as Partial<State>
    delete legacy.securedDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.securedDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

it('uses station feedback rather than denial for informational cooldown interactions', () => {
  const s = newState()
  s.structures.push('condenser', 'relay', 'habitat', 'refinery')
  s.inventory.alloy = 4
  s.condensedDay = s.day
  s.tunedDay = s.day
  s.securedDay = s.day
  s.smeltedDay = s.day
  const effects = new Map<string, string>()
  for (const type of ['condense', 'tune', 'secure', 'smelt'] as const) {
    interact(s, { type }, effect => { effects.set(type, effect) })
  }
  expect(Object.fromEntries(effects)).toEqual({
    condense: 'water',
    tune: 'signal',
    secure: 'build',
    smelt: 'build',
  })
})

describe('Foundry conversion station', () => {
  it('requires the Scrap Foundry before converting alloy', () => {
    const s = newState()
    s.inventory.alloy = 4
    expect(interact(s, { type: 'smelt' })).toContain('Scrap Foundry is not online')
    expect(s.inventory.alloy).toBe(4)
  })

  it('converts surplus alloy into tier-scaled circuits once per day', () => {
    const s = newState()
    s.structures.push('refinery')
    s.inventory.alloy = 6
    s.inventory.circuit = 0
    const energy = s.energy
    const text = interact(s, { type: 'smelt' })
    expect(text).toContain('Converted 2 Alloy into 1 circuit')
    expect(s.inventory).toMatchObject({ alloy: 4, circuit: 1 })
    expect(s.energy).toBe(energy - 1)
    expect(s.smeltedDay).toBe(s.day)
    expect(interact(s, { type: 'smelt' })).toContain('cooling')
    expect(s.inventory).toMatchObject({ alloy: 4, circuit: 1 })
    s.day++
    s.upgrades.refinery = 2
    interact(s, { type: 'smelt' })
    expect(s.inventory).toMatchObject({ alloy: 2, circuit: 3 })
  })

  it('migrates version 6 saves with the foundry cooldown available', () => {
    const legacy = { ...newState(), saveVersion: 6 } as Partial<State>
    delete legacy.smeltedDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.smeltedDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Sky scanner station', () => {
  it('shows the weather-dependent sky scan reward before interacting', () => {
    const s = newState()
    s.structures.push('observatory')
    expect(actionLabel(s, { type: 'scan' })).toBe('Scan sky currents · +1 Circuit')
    s.day = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 22 * 60).kind === 'aurora')!
    s.time = 22 * 60
    expect(actionLabel(s, { type: 'scan' })).toContain('+2 Circuits')
  })


  it("shows tomorrow's forecast on a completed sky scan action", () => {
    const s = newState()
    s.structures.push('observatory')
    s.scannedDay = s.day
    const tomorrow = weatherAt('flats', s.day + 1, 22 * 60).label
    expect(actionLabel(s, { type: 'scan' })).toBe(`Sky scan mapped · ${tomorrow} tomorrow`)
  })

  it('scans once per day and rewards extra circuits during aurora', () => {
    const s = newState()
    s.structures.push('observatory')
    s.inventory.circuit = 0
    const result = interact(s, { type: 'scan' })
    const tomorrow = weatherAt('flats', s.day + 1, 22 * 60).label
    expect(result).toContain(`Scanner forecast: ${tomorrow} tomorrow.`)
    expect(s.inventory.circuit).toBe(1)
    expect(s.scannedDay).toBe(s.day)
    expect(interact(s, { type: 'scan' })).toContain(`already mapped. Scanner forecast: ${tomorrow} tomorrow.`)
    let cooldownEffect: string | undefined
    interact(s, { type: 'scan' }, effect => { cooldownEffect = effect })
    expect(cooldownEffect).toBe('signal')

    const auroraDay = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => day !== s.day && weatherAt('flats', day, 22 * 60).kind === 'aurora')!
    s.day = auroraDay
    s.time = 22 * 60
    interact(s, { type: 'scan' })
    expect(s.inventory.circuit).toBe(3)
  })



  it('adds one bounded circuit when a calibrated relay steadies same-day scanning', () => {
    const s = newState()
    s.structures.push('observatory', 'relay')
    s.inventory.circuit = 0
    s.calibratedDay = s.day
    expect(actionLabel(s, { type: 'scan' })).toBe('Scan sky currents · +2 Circuits')
    const result = interact(s, { type: 'scan' })
    expect(s.inventory.circuit).toBe(2)
    expect(result).toContain('calibrated relay phase')
    expect(result).toContain('+1 extra circuit')
    const after = interact(s, { type: 'scan' })
    expect(after).toContain('already mapped')
    expect(s.inventory.circuit).toBe(2)
  })

  it('turns rare stormglass nights into bounded charged scanning opportunities', () => {
    const day = Array.from({ length: 240 }, (_, i) => i + 1)
      .find(candidate => weatherAt('flats', candidate, 22 * 60).kind === 'stormglass')!
    const s = newState()
    s.structures.push('observatory')
    s.inventory.circuit = 0
    s.day = day
    s.time = 22 * 60
    const result = interact(s, { type: 'scan' })
    expect(s.inventory.circuit).toBe(2)
    expect(result).toContain('Stormglass charge')
    expect(result).toContain('+2 circuits')
  })

  it('adds stormglass preparation advice to the weather planning board', () => {
    const day = Array.from({ length: 240 }, (_, i) => i + 1)
      .find(candidate => weatherAt('flats', candidate + 1, 22 * 60).kind === 'stormglass')!
    const s = newState()
    s.structures.push('observatory')
    s.day = day
    interact(s, { type: 'scan' })
    const board = interact(s, { type: 'forecast' })
    expect(board).toContain('Stormglass night tomorrow')
    expect(board).toContain('stormglass charge')
  })

  it('lets crew and settlers recognize stormglass weather directly', () => {
    const day = Array.from({ length: 240 }, (_, i) => i + 1)
      .find(candidate => weatherAt('flats', candidate, 22 * 60).kind === 'stormglass')!
    const s = newState()
    s.day = day
    s.time = 22 * 60
    s.crew.lyra = 0
    expect(interact(s, { type: 'crew', id: 'lyra' })).toContain('stormglass')

    s.caravan.arrived = true
    s.caravan.requests.ila = 'done'
    expect(interact(s, { type: 'settler', id: 'ila' })).toContain('stormglass')
  })

  it('uses the restored signal archive for extra circuits and two-night forecasts', () => {
    const s = newState()
    s.structures.push('observatory')
    s.arkProjects.push('signalArchive')
    s.inventory.circuit = 0
    expect(actionLabel(s, { type: 'scan' })).toBe('Scan sky currents · +2 Circuits')
    const result = interact(s, { type: 'scan' })
    expect(s.inventory.circuit).toBe(2)
    expect(result).toContain('tomorrow')
    expect(result).toContain('the next night')
    expect(actionLabel(s, { type: 'scan' })).toBe('Sky scan mapped · 2-night forecast')
  })


  it('combines scanner tier II zones with the archive’s second-night forecast', () => {
    const s = newState()
    s.structures.push('observatory')
    s.upgrades.observatory = 2
    s.discovered = ['flats', 'coast']
    s.arkProjects.push('signalArchive')
    const result = interact(s, { type: 'scan' })
    const flatsNext = weatherAt('flats', s.day + 2, 22 * 60).label
    const coastNext = weatherAt('coast', s.day + 2, 22 * 60).label
    expect(result).toContain(`Ember Flats: ${flatsNext}`)
    expect(result).toContain(`Ion Coast: ${coastNext}`)
    expect(result).toContain('the next night')
    expect(actionLabel(s, { type: 'scan' })).toBe('Sky scan mapped · 2-zone, 2-night forecast')
  })

  it('turns the weather planning board into deterministic preparation advice after scanning', () => {
    const s = newState()
    s.structures.push('observatory')
    expect(actionLabel(s, { type: 'forecast' })).toBe('Weather planning board · scan needed')
    const closed = interact(s, { type: 'forecast' })
    expect(closed).toContain('Scan today’s sky currents first')
    expect(s.inventory.circuit).toBe(0)

    interact(s, { type: 'scan' })
    expect(actionLabel(s, { type: 'forecast' })).toBe('Read weather planning board')
    const board = interact(s, { type: 'forecast' })
    const tomorrow = weatherAt('flats', s.day + 1, 22 * 60)
    expect(board).toContain('Weather planning board:')
    expect(board).toContain(`${tomorrow.label} tomorrow`)
    if (tomorrow.kind === 'neon-rain') expect(board).toContain('fill canteens')
    else if (tomorrow.kind === 'ember-dust') expect(board).toContain('exposed salvage')
    else if (tomorrow.kind === 'aurora') expect(board).toContain('aurora scanning')
    else expect(board).toContain('Clear nights favor travel')
    expect(board).toBe(interact(s, { type: 'forecast' }))
  })

  it('forecasts six-sign alignment nights only after both triads are complete', () => {
    const alignment = Array.from({ length: 90 }, (_, i) => i + 2)
      .find(value => grandPatternNight(value))!
    const s = newState()
    s.structures.push('observatory')
    s.day = alignment - 1
    s.time = 8 * 60
    s.scannedDay = s.day
    expect(interact(s, { type: 'forecast' })).not.toContain('Six-sign alignment')

    s.frontierTriadDay = 1
    s.outerTriadDay = 1
    const board = interact(s, { type: 'forecast' })
    expect(board).toContain('Six-sign alignment: tomorrow night')
    expect(board).toContain('Sunspire first light')
    expect(board).toContain('after dark')

    s.day = alignment
    s.scannedDay = alignment
    expect(interact(s, { type: 'forecast' })).toContain('Six-sign alignment: tonight')

    s.grandPatternDay = alignment
    const completeBoard = interact(s, { type: 'forecast' })
    expect(completeBoard).toContain('Grand frontier pattern complete')
    expect(completeBoard).toContain('next renewal alignment')
  })

  it('derives deterministic Dustglass windows inside a bounded morning horizon', () => {
    expect(weatherAt('dunes', 2, 8 * 60).kind).toBe('ember-dust')
    expect(nextDustglassMorning(2, 8 * 60)).toBe(2)
    expect(nextDustglassMorning(2, 13 * 60)).toBe(3)
    expect(nextDustglassMorning(5, 8 * 60)).toBe(7)
    expect(nextDustglassMorning(2, 8 * 60, 0)).toBe(2)
    expect(nextDustglassMorning(2, 13 * 60, 0)).toBe(0)
  })

  it('forecasts Dustglass windows only while the heliograph cache is unfinished', () => {
    const s = newState()
    s.structures.push('observatory')
    s.day = 2
    s.time = 8 * 60
    s.scannedDay = 2
    expect(interact(s, { type: 'forecast' })).not.toContain('Dustglass window')

    s.sites.heliograph = 'charted'
    const board = interact(s, { type: 'forecast' })
    expect(board).toContain('Dustglass window: this morning')

    s.time = 13 * 60
    expect(interact(s, { type: 'forecast' })).toContain('Dustglass window: tomorrow morning')

    s.sites.heliograph = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Dustglass window')
  })

  it('forecasts maglev dust jams only while the line is powered and clear', () => {
    const s = newState()
    s.structures.push('observatory')
    s.day = 2
    s.time = 8 * 60
    s.scannedDay = 2
    expect(interact(s, { type: 'forecast' })).not.toContain('Rail report')

    s.structures.push('maglev')
    const dusty = Array.from({ length: 30 }, (_, i) => i + 3).find(day => weatherAt('flats', day, 8 * 60).kind === 'ember-dust')!
    s.day = dusty - 2
    s.scannedDay = s.day
    const board = interact(s, { type: 'forecast' })
    expect(board).toContain('Rail report: ember dust drifts in 2 mornings')

    s.maglevJammed = true
    expect(interact(s, { type: 'forecast' })).toContain('Rail report: the line is jammed')
    expect(interact(s, { type: 'forecast' })).not.toContain('ember dust drifts')
  })

  it('forecasts caravan due days only while the milepost cache is unfinished', () => {
    const s = newState()
    s.structures.push('observatory')
    s.day = 8
    s.time = 8 * 60
    s.scannedDay = 8
    expect(interact(s, { type: 'forecast' })).not.toContain('Caravan drum')

    s.sites.milepost = 'charted'
    expect(interact(s, { type: 'forecast' })).toContain('Caravan drum: due in 2 days')

    s.day = 10
    s.scannedDay = 10
    expect(interact(s, { type: 'forecast' })).toContain('Caravan drum: due today')

    s.day = 11
    s.scannedDay = 11
    expect(interact(s, { type: 'forecast' })).toContain('Caravan drum: due in 6 days')

    s.sites.milepost = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Caravan drum')
  })

  it('shows multi-zone planning-board forecasts without duplicating scan cooldown copy', () => {
    const s = newState()
    s.structures.push('observatory')
    s.upgrades.observatory = 2
    s.discovered = ['flats', 'coast']
    interact(s, { type: 'scan' })
    const board = interact(s, { type: 'forecast' })
    expect(board).toContain('Ember Flats:')
    expect(board).toContain('Ion Coast:')
    expect(board).not.toContain('already mapped')
  })

  it('routes charged dune nights toward unfinished Sunspire Array expeditions', () => {
    const day = Array.from({ length: 240 }, (_, i) => i + 1)
      .find(candidate => weatherAt('dunes', candidate + 1, 22 * 60).kind === 'aurora')!
    const s = newState()
    s.structures.push('observatory')
    s.upgrades.observatory = 2
    s.discovered = ['flats', 'dunes']
    s.day = day
    interact(s, { type: 'scan' })
    const board = interact(s, { type: 'forecast' })
    expect(board).toContain('Sunspire Array')
    expect(board).toContain('aurora')

    s.sites.solarspur = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Sunspire Array')
  })

  it('routes rainy canopy nights toward unfinished Rootvault Greenhouse expeditions', () => {
    const day = Array.from({ length: 240 }, (_, i) => i + 1)
      .find(candidate => weatherAt('canopy', candidate + 1, 22 * 60).kind === 'neon-rain')!
    const s = newState()
    s.structures.push('observatory')
    s.upgrades.observatory = 2
    s.discovered = ['flats', 'canopy']
    s.day = day
    interact(s, { type: 'scan' })
    const board = interact(s, { type: 'forecast' })
    expect(board).toContain('Rootvault Greenhouse')
    expect(board).toContain('neon rain')

    s.sites.rootvault = 'recovered'
    expect(interact(s, { type: 'forecast' })).not.toContain('Rootvault Greenhouse')
  })

  it('expands scan feedback to discovered zones at scanner tier II', () => {
    const s = newState()
    s.structures.push('observatory')
    s.upgrades.observatory = 2
    s.discovered = ['flats', 'coast']
    const result = interact(s, { type: 'scan' })
    const flats = weatherAt('flats', s.day + 1, 22 * 60).label
    const coast = weatherAt('coast', s.day + 1, 22 * 60).label
    expect(result).toContain(`Ember Flats: ${flats}`)
    expect(result).toContain(`Ion Coast: ${coast}`)
    expect(interact(s, { type: 'scan' })).toContain(`Ion Coast: ${coast}`)
    expect(actionLabel(s, { type: 'scan' })).toBe('Sky scan mapped · 2-zone forecast')
  })

  it('migrates version 4 saves with the scanner cooldown available', () => {
    const legacy = { ...newState(), saveVersion: 4 } as Partial<State>
    delete legacy.scannedDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.scannedDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Signal relay station', () => {
  it('tunes the relay once per day for a circuit and persists the cooldown', () => {
    const s = newState()
    s.structures.push('relay')
    s.inventory.circuit = 0
    const xp = s.xp
    const text = interact(s, { type: 'tune' })
    expect(text).toContain('+1 circuit')
    expect(s.inventory.circuit).toBe(1)
    expect(s.xp).toBe(xp + 10)
    expect(s.tunedDay).toBe(s.day)
    expect(interact(s, { type: 'tune' })).toContain('already tuned')
    expect(s.inventory.circuit).toBe(1)
    s.day++
    interact(s, { type: 'tune' })
    expect(s.inventory.circuit).toBe(2)

    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      save(s)
      expect(load()!.tunedDay).toBe(s.day)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('migrates version 3 saves with the relay tuning cooldown available', () => {
    const legacy = { ...newState(), saveVersion: 3 } as Partial<State>
    delete legacy.tunedDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.tunedDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Water condenser station', () => {
  it('restores a small amount of energy once per day and persists the cooldown', () => {
    const s = newState()
    s.structures.push('condenser')
    s.day = 8
    s.energy = 4
    const xp = s.xp
    const text = interact(s, { type: 'condense' })
    expect(text).toContain('+2 energy')
    expect(s.energy).toBe(6)
    expect(s.xp).toBe(xp + 10)
    expect(s.condensedDay).toBe(s.day)
    expect(interact(s, { type: 'condense' })).toContain('still recharging')
    expect(s.energy).toBe(6)
    s.day++
    s.energy = 4
    interact(s, { type: 'condense' })
    expect(s.energy).toBe(6)

    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      save(s)
      expect(load()!.condensedDay).toBe(s.day)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('collects extra water during neon rain', () => {
    const s = newState()
    s.structures.push('condenser')
    s.energy = 4
    s.day = Array.from({ length: 20 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 8 * 60).kind === 'neon-rain')!
    expect(actionLabel(s, { type: 'condense' })).toContain('+3 energy')
    const text = interact(s, { type: 'condense' })
    expect(text).toContain('+3 energy')
    expect(s.energy).toBe(7)
  })

  it('migrates version 2 saves with the condenser cooldown available', () => {
    const legacy = { ...newState(), saveVersion: 2 } as Partial<State>
    delete legacy.condensedDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.condensedDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Epilogue guidance', () => {
  it('offers concrete optional activities instead of only story completion', () => {
    const s = newState()
    s.story = 'epilogue'
    s.caravan.arrived = true
    const text = objective(s)
    expect(text).toContain('repair caravan brakes')
    expect(text).toContain('place decorations (0/8)')
    expect(text).toContain('restore Ark (0/5)')
    expect(text).toContain('recover caches')
    expect(text).not.toBe('Story complete. Build, farm, train your crew, or explore the sector.')
    s.caravan.requests.mira = 'done'
    expect(objective(s)).not.toContain('caravan brakes')
    expect(objective(s)).toContain('help settlers')
    for (const id of ['tobin', 'ila'] as const) s.caravan.requests[id] = 'done'
    expect(objective(s)).not.toContain('help settlers')
  })
})

describe('Settler requests', () => {
  it('accepts, completes and persists Mira’s alloy request for a migrated save', () => {
    const legacy = { ...newState(), story: 'sample', saveVersion: 1 } as Partial<State>
    delete legacy.caravan
    const storage = new Map([[SAVE_KEY, JSON.stringify(legacy)]])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      const s = load()!
      expect(s.caravan.requests.mira).toBeUndefined()
      const first = interact(s, { type: 'settler', id: 'mira' })
      expect(first).toContain('wagon brakes')
      expect(s.caravan.requests.mira).toBe('accepted')
      expect(actionLabel(s, { type: 'settler', id: 'mira' })).toContain('Alloy')

      expect(interact(s, { type: 'settler', id: 'mira' })).toContain('still need')
      expect(s.caravan.requests.mira).toBe('accepted')
      s.inventory.alloy = 1
      const xp = s.xp
      const completed = interact(s, { type: 'settler', id: 'mira' })
      expect(completed).toContain('+40 XP')
      expect(s.caravan.requests.mira).toBe('done')
      expect(s.inventory.alloy).toBe(0)
      expect(s.xp).toBe(xp + 40)

      save(s)
      const restored = load()!
      expect(restored.caravan.requests.mira).toBe('done')
      restored.inventory.alloy = 1
      const restoredXp = restored.xp
      interact(restored, { type: 'settler', id: 'mira' })
      expect(restored.inventory.alloy).toBe(1)
      expect(restored.xp).toBe(restoredXp)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it.each(Object.keys(CARAVAN_SETTLERS) as (keyof typeof CARAVAN_SETTLERS)[])('accepts and completes %s’s request exactly once', id => {
    const s = newState()
    s.story = 'sample'
    s.caravan.arrived = true
    const settler = CARAVAN_SETTLERS[id]
    const first = interact(s, { type: 'settler', id })
    expect(first).toContain('Request accepted')
    expect(s.caravan.requests[id]).toBe('accepted')
    expect(actionLabel(s, { type: 'settler', id })).toContain(settler.request.label.split(' ')[1])

    expect(interact(s, { type: 'settler', id })).toContain('still open')
    s.inventory[settler.request.item] = settler.request.amount
    const xp = s.xp
    const completed = interact(s, { type: 'settler', id })
    expect(completed).toContain('+40 XP')
    expect(s.caravan.requests[id]).toBe('done')
    expect(s.inventory[settler.request.item]).toBe(0)
    expect(s.xp).toBe(xp + 40)

    s.inventory[settler.request.item] = settler.request.amount
    const repeatXp = s.xp
    interact(s, { type: 'settler', id })
    expect(s.inventory[settler.request.item]).toBe(settler.request.amount)
    expect(s.xp).toBe(repeatXp)
  })
  it('adds settler strand reactions to epilogue dialogue once the southern caches are recovered', () => {
    const s = newState()
    s.story = 'epilogue'
    s.time = 8 * 60
    s.caravan.arrived = true
    s.caravan.requests.mira = 'done'
    const clearDays = Array.from({ length: 30 }, (_, i) => i + 1).filter(day => weatherAt('flats', day, 8 * 60).kind === 'clear')
    // mira is index 0; with only the chapter line the rotation always hits it
    s.day = clearDays[0]
    expect(interact(s, { type: 'settler', id: 'mira' })).not.toContain('frontier ledger')
    s.sites.beachedbuoy = 'recovered'
    // now lines = [chapter, strand]; odd clear days hit index 1
    const strandDay = clearDays.find(day => day % 2 === 1)!
    s.day = strandDay
    expect(interact(s, { type: 'settler', id: 'mira' })).toContain('frontier ledger')
    const chapterDay = clearDays.find(day => day % 2 === 0)!
    s.day = chapterDay
    expect(interact(s, { type: 'settler', id: 'mira' })).not.toContain('frontier ledger')
  })

  it('pays a settler arc milestone every third supply delivery', () => {
    const s = newState()
    s.story = 'sample'
    s.caravan.arrived = true
    interact(s, { type: 'settler', id: 'mira' })
    s.inventory.alloy = 1
    interact(s, { type: 'settler', id: 'mira' })
    for (let round = 0; round < 3; round++) {
      s.day = s.caravan.supplies.mira!.readyDay
      interact(s, { type: 'settler', id: 'mira' })
      s.inventory.crop = 1
      s.inventory.circuit = 1
      s.inventory.seed = 1
      s.inventory.alloy = 1
      s.inventory.emberRoot = 1
    }
    // complete the three deliveries
    s.caravan.supplies.mira = { count: 2, readyDay: s.day, accepted: true }
    const xp = s.xp
    s.inventory.crop = 1
    s.inventory.circuit = 1
    const out = interact(s, { type: 'settler', id: 'mira' })
    expect(out).toContain('permanent column')
    expect(out).toContain('+30 XP')
    expect(s.xp).toBe(xp + 30)
  })

  it('offers Mira recurring low-pressure supply requests on a three-day cadence', () => {
    const s = newState()
    s.story = 'sample'
    s.caravan.arrived = true
    interact(s, { type: 'settler', id: 'mira' })
    s.inventory.alloy = 1
    interact(s, { type: 'settler', id: 'mira' })
    expect(s.caravan.requests.mira).toBe('done')
    expect(s.caravan.supplies.mira).toEqual({ count: 0, readyDay: s.day + 3, accepted: false })
    expect(actionLabel(s, { type: 'settler', id: 'mira' })).toBe('Talk to Mira Sen')

    s.day += 3
    expect(actionLabel(s, { type: 'settler', id: 'mira' })).toBe('Accept supply · one Lumenleaf for caravan stew')
    const offered = interact(s, { type: 'settler', id: 'mira' })
    expect(offered).toContain('supply request')
    expect(s.caravan.supplies.mira?.accepted).toBe(true)
    s.day += 10
    expect(s.caravan.supplies.mira?.accepted).toBe(true)
    expect(interact(s, { type: 'settler', id: 'mira' })).toContain('still open')

    s.inventory.crop = 1
    const xp = s.xp
    const completed = interact(s, { type: 'settler', id: 'mira' })
    expect(completed).toContain('+15 XP')
    expect(s.inventory.crop).toBe(0)
    expect(s.xp).toBe(xp + 15)
    expect(s.caravan.supplies.mira).toEqual({ count: 1, readyDay: s.day + 3, accepted: false })
    expect(actionLabel(s, { type: 'settler', id: 'mira' })).toBe('Talk to Mira Sen')

    const storage = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      save(s)
      expect(load()?.caravan.supplies.mira).toEqual({ count: 1, readyDay: s.day + 3, accepted: false })
    } finally {
      vi.unstubAllGlobals()
    }

    s.day += 3
    expect(actionLabel(s, { type: 'settler', id: 'mira' })).toBe('Accept supply · one Circuit for the ledger lamps')
  })

  it('migrates version 11 saves with recurring settler supply state', () => {
    const legacy = { ...newState(), saveVersion: 11 } as Partial<State>
    legacy.caravan = { arrived: true, requests: { mira: 'done' } } as unknown as State['caravan']
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.caravan.supplies.mira).toEqual({ count: 0, readyDay: 1, accepted: false })
    } finally {
      vi.unstubAllGlobals()
    }
  })

})

describe('Ark restoration projects', () => {
  it('restores the medbay once for a permanent energy benefit', () => {
    const s = newState()
    s.story = 'epilogue'
    s.inventory.emberRoot = 2
    s.inventory.circuit = 1
    expect(targets(s)).toContainEqual(expect.objectContaining({ type: 'restore', id: 'medbay' }))
    expect(actionLabel(s, { type: 'restore', id: 'medbay' })).toContain('Restore Ark medbay')
    const energy = maxEnergy(s)
    const text = interact(s, { type: 'restore', id: 'medbay' })
    expect(text).toContain('+2 maximum energy')
    expect(s.arkProjects).toEqual(['medbay'])
    expect(s.inventory).toMatchObject({ emberRoot: 0, circuit: 0 })
    expect(maxEnergy(s)).toBe(energy + 2)
    s.inventory.emberRoot = 2
    s.inventory.circuit = 1
    interact(s, { type: 'restore', id: 'medbay' })
    expect(s.inventory).toMatchObject({ emberRoot: 2, circuit: 1 })
  })

  it('restarts Ark hydroponics for a bounded morning crop benefit', () => {
    const s = newState()
    s.story = 'epilogue'
    s.inventory.crop = 2
    s.inventory.seed = 1
    interact(s, { type: 'restore', id: 'hydroponics' })
    expect(s.arkProjects).toEqual(['hydroponics'])
    s.inventory.crop = 0
    interact(s, { type: 'camp' })
    expect(s.inventory.crop).toBe(1)
  })

  it('guides epilogue players toward unplaced colony decorations', () => {
    const s = newState()
    s.story = 'epilogue'
    expect(objective(s)).toContain('place decorations (0/8)')
    s.decorations.push('waylights')
    expect(objective(s)).toContain('place decorations (1/8)')
    s.decorations.push('memorialPlanter', 'signalBanner', 'memoryBench', 'beaconWindchime', 'arkMemoryArch', 'seedTapestry', 'tideGlassLantern')
    expect(objective(s)).not.toContain('place decorations')
  })

  it('guides epilogue players toward unfinished restoration projects', () => {
    const s = newState()
    s.story = 'epilogue'
    expect(objective(s)).toContain('restore Ark (0/5)')
    s.arkProjects.push('medbay')
    expect(objective(s)).toContain('restore Ark (1/5)')
    s.arkProjects.push('hydroponics')
    expect(objective(s)).toContain('restore Ark (2/5)')
    s.arkProjects.push('fabricator', 'signalArchive', 'shuttleBay')
    expect(objective(s)).not.toContain('restore Ark (')
  })

  it('restores the Ark fabricator once and improves foundry smelting', () => {
    const s = newState()
    s.story = 'epilogue'
    s.structures.push('refinery')
    s.inventory.alloy = 5
    s.inventory.circuit = 3
    expect(targets(s)).toContainEqual(expect.objectContaining({ type: 'restore', id: 'fabricator' }))
    expect(actionLabel(s, { type: 'restore', id: 'fabricator' })).toContain('Restore Ark fabricator')
    const text = interact(s, { type: 'restore', id: 'fabricator' })
    expect(text).toContain('foundry smelting')
    expect(s.arkProjects).toEqual(['fabricator'])
    expect(s.inventory).toMatchObject({ alloy: 3, circuit: 1 })
    expect(interact(s, { type: 'restore', id: 'fabricator' })).toContain('already restored')

    expect(interact(s, { type: 'smelt' })).toContain('Converted 2 Alloy into 2 circuits')
    expect(s.inventory).toMatchObject({ alloy: 1, circuit: 3 })
  })


  it('restores the Ark signal archive for deeper sky scans', () => {
    const s = newState()
    s.story = 'epilogue'
    s.inventory.alloy = 1
    s.inventory.circuit = 2
    expect(targets(s)).toContainEqual(expect.objectContaining({ type: 'restore', id: 'signalArchive' }))
    expect(actionLabel(s, { type: 'restore', id: 'signalArchive' })).toContain('Restore Ark signal archive')
    const text = interact(s, { type: 'restore', id: 'signalArchive' })
    expect(text).toContain('+1 Circuit from sky scans')
    expect(text).toContain('two-night scanner forecasts')
    expect(s.arkProjects).toEqual(['signalArchive'])
    expect(s.inventory).toMatchObject({ alloy: 0, circuit: 0 })
    expect(interact(s, { type: 'restore', id: 'signalArchive' })).toContain('already restored')
  })


  it('restores the Ark shuttle bay for faster relay-guided travel', () => {
    const s = newState()
    s.story = 'epilogue'
    s.inventory.alloy = 2
    s.inventory.circuit = 1
    expect(targets(s)).toContainEqual(expect.objectContaining({ type: 'restore', id: 'shuttleBay' }))
    expect(actionLabel(s, { type: 'restore', id: 'shuttleBay' })).toContain('Restore Ark shuttle bay')
    const text = interact(s, { type: 'restore', id: 'shuttleBay' })
    expect(text).toContain('Relay-guided travel costs 30 minutes')
    expect(s.arkProjects).toEqual(['shuttleBay'])
    expect(s.inventory).toMatchObject({ alloy: 0, circuit: 0 })
    expect(interact(s, { type: 'restore', id: 'shuttleBay' })).toContain('already restored')
  })

  it('keeps restoration stations unavailable before the epilogue', () => {
    const s = newState()
    s.story = 'arkOpen'
    expect(targets(s).some(target => target.type === 'restore')).toBe(false)
    expect(interact(s, { type: 'restore', id: 'medbay' })).toContain('not ready')
  })

  it('offers the Ark reflection only after restoration and decorations are complete', () => {
    const s = newState()
    s.story = 'epilogue'
    s.arkProjects = ['medbay', 'hydroponics', 'fabricator', 'signalArchive', 'shuttleBay']
    expect(targets(s).some(target => target.type === 'reflect')).toBe(false)
    expect(interact(s, { type: 'reflect' })).toContain('not ready')

    s.decorations = ['waylights', 'memorialPlanter', 'signalBanner', 'memoryBench', 'beaconWindchime', 'arkMemoryArch', 'seedTapestry', 'tideGlassLantern']
    expect(targets(s)).toContainEqual(expect.objectContaining({ type: 'reflect', x: 73, y: 53 }))
    expect(actionLabel(s, { type: 'reflect' })).toBe('Reflect aboard the Ark')
  })

  it('records the Ark completion reflection once without ending freeplay', () => {
    const s = newState()
    s.story = 'epilogue'
    s.arkProjects = ['medbay', 'hydroponics', 'fabricator', 'signalArchive', 'shuttleBay']
    s.decorations = ['waylights', 'memorialPlanter', 'signalBanner', 'memoryBench', 'beaconWindchime', 'arkMemoryArch', 'seedTapestry', 'tideGlassLantern']
    const xp = s.xp
    const text = interact(s, { type: 'reflect' })
    expect(s.arkReflection).toBe(true)
    expect(s.story).toBe('epilogue')
    expect(s.xp).toBe(xp)
    expect(text).toContain('home is large enough')
    expect(text).toContain('both ship and settlement')

    const repeat = interact(s, { type: 'reflect' })
    expect(repeat).toContain('Ship and settlement no longer feel like separate endings')
    expect(s.arkReflection).toBe(true)
  })

  it('migrates version 13 saves with the completion reflection unplayed', () => {
    const legacy = { ...newState(), saveVersion: 13 } as Partial<State>
    delete legacy.arkReflection
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.arkReflection).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('migrates version 9 saves with restoration state available', () => {
    const legacy = { ...newState(), saveVersion: 9 } as Partial<State>
    delete legacy.arkProjects
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.arkProjects).toEqual([])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Settler colony jobs', () => {
  it('adds bounded deterministic dawn bonuses from completed requests and high comfort', () => {
    const s = newState()
    s.structures.push('habitat', 'condenser', 'greenhouse')
    s.upgrades.habitat = 2
    s.caravan.arrived = true
    s.caravan.requests = { mira: 'done', tobin: 'done', ila: 'done' }
    s.inventory = { ...s.inventory, alloy: 0, circuit: 0, seed: 0, crop: 0 }
    s.day = 1

    const first = interact(s, { type: 'camp' })
    expect(s.day).toBe(2)
    expect(s.inventory.alloy).toBe(1)
    expect(s.inventory.crop).toBe(1)
    expect(s.xp).toBe(5)
    expect(first).toContain('+1 Alloy hauled by the caravan')
    expect(first).toContain('comfortable colony')

    const second = interact(s, { type: 'camp' })
    expect(s.day).toBe(3)
    expect(s.inventory.crop).toBe(3)
    expect(s.inventory.seed).toBe(1)
    expect(second).toContain('preserved Lumenleaf')
    expect(second).toContain('propagated Glowseed')
  })

  it('does not grant settler job bonuses before their requests are complete', () => {
    const s = newState()
    s.caravan.arrived = true
    s.day = 1
    interact(s, { type: 'camp' })
    expect(s.inventory.alloy).toBe(0)
    expect(s.inventory.crop).toBe(0)
    expect(s.inventory.seed).toBe(1)
  })
})

describe('Saved positions', () => {
  it.each([
    ...structureOrder.map(id => ({ kind: STRUCTURES[id].name, tile: STRUCTURES[id] })),
    { kind: 'a solid landmark', tile: { x: 23, y: 15 } },
  ])('relocates a saved Warden inside $kind without losing progress', ({ tile }) => {
    const s = newState()
    buildThroughCondenser(s)
    interact(s, { type: 'crew', id: 'lyra' })
    interact(s, { type: 'crew', id: 'jax' })
    interact(s, { type: 'salvage', id: 2 })
    interact(s, { type: 'build', id: 'relay' })
    const blocked = world(tile)
    Object.assign(s, blocked)
    const storage = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      save(s)
      const restored = load()!
      expect(restored).not.toBeNull()
      expect(restored.structures).toEqual(s.structures)
      expect(restored.xp).toBe(s.xp)
      expect(canOccupy(restored, restored.x, restored.y)).toBe(true)
      expect(Math.hypot(restored.x - blocked.x, restored.y - blocked.y)).toBe(TILE)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Emberroot nursery', () => {
  it('uses greenhouse harvests to seed the Emberroot nursery', () => {
    const s = newState()
    s.structures.push('greenhouse')
    s.plot = 'ripe'
    interact(s, { type: 'crop' })
    expect(s.inventory.emberSeed).toBe(1)
  })

  it('grows, waters, ripens and harvests Emberroot through the nursery cycle', () => {
    const s = newState()
    s.structures.push('greenhouse', 'condenser')
    interact(s, { type: 'nursery' })
    expect(s.nursery).toBe('tilled')
    expect(interact(s, { type: 'nursery' })).toContain('No Emberseed')
    s.inventory.emberSeed = 1
    interact(s, { type: 'nursery' })
    expect(s.nursery).toBe('planted')
    expect(s.inventory.emberSeed).toBe(0)
    interact(s, { type: 'nursery' })
    expect(s.nursery).toBe('watered')
    interact(s, { type: 'camp' })
    expect(s.nursery).toBe('ripe')
    interact(s, { type: 'nursery' })
    expect(s.nursery).toBe('bare')
    expect(s.inventory.emberRoot).toBe(2)
    expect(s.inventory.emberSeed).toBe(1)
  })
})

describe('Emberroot weather pairing', () => {
  const emberDustDay = () => Array.from({ length: 30 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 12 * 60).kind === 'ember-dust')!

  it('explains normal planting and improves harvest only when Emberseed is paired with ember dust', () => {
    const normal = newState()
    normal.structures.push('greenhouse', 'condenser')
    normal.inventory.emberSeed = 1
    interact(normal, { type: 'nursery' })
    const normalPlanting = interact(normal, { type: 'nursery' })
    expect(normalPlanting).toContain('cool and clear')
    expect(normal.nurseryPaired).toBe(false)
    interact(normal, { type: 'nursery' })
    interact(normal, { type: 'camp' })
    const rootsBefore = normal.inventory.emberRoot
    interact(normal, { type: 'nursery' })
    expect(normal.inventory.emberRoot).toBe(rootsBefore + 2)

    const paired = newState()
    paired.structures.push('greenhouse', 'condenser')
    paired.inventory.emberSeed = 1
    paired.day = emberDustDay()
    paired.time = 12 * 60
    interact(paired, { type: 'nursery' })
    const pairing = interact(paired, { type: 'nursery' })
    expect(pairing).toContain('dust-static')
    expect(pairing).toContain('Emberseed planted')
    expect(paired.inventory.emberSeed).toBe(0)
    expect(paired.nurseryPaired).toBe(true)
    interact(paired, { type: 'nursery' })
    interact(paired, { type: 'camp' })
    const harvest = interact(paired, { type: 'nursery' })
    expect(harvest).toContain('Dust-paired roots')
    expect(paired.inventory.emberRoot).toBe(3)
    expect(paired.nurseryPaired).toBe(false)
  })

  it('migrates version 18 saves with unpaired nursery state', () => {
    const legacy = { ...newState(), saveVersion: 18 } as Partial<State>
    delete legacy.nurseryPaired
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.nurseryPaired).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
  })


  it('migrates version 19 saves with bounded puzzle hint attempts', () => {
    const legacy = { ...newState(), saveVersion: 19 } as Partial<State>
    delete legacy.puzzleAttempts
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.puzzleAttempts).toEqual({})
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Lumenleaf rain pairing', () => {
  const weatherDay = (kind: 'clear' | 'neon-rain') => Array.from({ length: 30 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 12 * 60).kind === kind)!

  it('grants one bounded Lumenleaf only when watering is paired with neon rain', () => {
    for (const [kind, pairedExpected, cropExpected] of [['clear', false, 1], ['neon-rain', true, 2]] as const) {
      const s = newState()
      s.structures.push('condenser')
      s.inventory.seed = 1
      s.plot = 'planted'
      s.day = weatherDay(kind)
      s.time = 12 * 60
      const watering = interact(s, { type: 'crop' })
      expect(s.plotPaired).toBe(pairedExpected)
      if (pairedExpected) expect(watering).toContain('rain-charged')
      interact(s, { type: 'camp' })
      const harvest = interact(s, { type: 'crop' })
      expect(s.inventory.crop).toBe(cropExpected)
      expect(s.plotPaired).toBe(false)
      if (pairedExpected) expect(harvest).toContain('Rain-paired leaves')
    }
  })

  it('migrates version 21 saves with empty frontier triad progress', () => {
    const legacy = { ...newState(), saveVersion: 21 } as Partial<State>
    delete legacy.frontierSynergy
    delete legacy.frontierTriadDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.frontierSynergy).toEqual({})
      expect(restored.frontierTriadDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('migrates version 22 saves with empty outer triad progress', () => {
    const legacy = { ...newState(), saveVersion: 22 } as Partial<State>
    delete legacy.outerTriadDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.outerTriadDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })


  it('migrates version 23 saves with empty grand-pattern progress', () => {
    const legacy = { ...newState(), saveVersion: 23 } as Partial<State>
    delete legacy.grandPatternDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.grandPatternDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('migrates version 24 saves with zero grand-pattern renewals', () => {
    const legacy = { ...newState(), saveVersion: 24 } as Partial<State>
    delete legacy.grandPatternRenewals
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.grandPatternRenewals).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('migrates version 20 saves with unpaired Lumenleaf state', () => {
    const legacy = { ...newState(), saveVersion: 20 } as Partial<State>
    delete legacy.plotPaired
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.plotPaired).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Emberroot colony meals', () => {
  it('migrates version 5 saves with ember farming stock and nursery state', () => {
    const legacy = { ...newState(), saveVersion: 5 } as Partial<State>
    delete legacy.nursery
    legacy.inventory = { alloy: 2, circuit: 1, seed: 3, crop: 1 } as State['inventory']
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.nursery).toBe('bare')
      expect(restored.inventory).toMatchObject({ alloy: 2, circuit: 1, seed: 3, crop: 1, emberSeed: 0, emberRoot: 0 })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('shares Emberroot as a crew meal instead of duplicating Lumenleaf energy food', () => {
    const s = newState()
    s.crew = { kael: 10, nova: 20 }
    s.inventory.emberRoot = 1
    s.energy = 4
    const xp = s.xp
    const text = interact(s, { type: 'meal' })
    expect(text).toContain('shared meal')
    expect(s.inventory.emberRoot).toBe(0)
    expect(s.energy).toBe(4)
    expect(s.xp).toBe(xp + 20)
    expect(s.crew.kael).toBe(30)
    expect(s.crew.nova).toBe(40)
    expect(interact(s, { type: 'meal' })).toContain('No Emberroot')
  })
})

describe('Hydroponics', () => {
  it('needs clean water, then grows overnight and restores energy', () => {
    const s = newState()
    const clearDay = Array.from({ length: 30 }, (_, i) => i + 1)
      .find(day => weatherAt('flats', day, 8 * 60).kind === 'clear')!
    s.day = clearDay
    interact(s, { type: 'crop' })
    interact(s, { type: 'crop' })
    expect(s.inventory.seed).toBe(0)
    expect(s.plot).toBe('planted')
    interact(s, { type: 'crop' })
    expect(s.plot).toBe('planted')
    buildThroughCondenser(s)
    interact(s, { type: 'crop' })
    expect(s.plot).toBe('watered')
    interact(s, { type: 'camp' })
    expect(s.plot).toBe('ripe')
    expect(s.day).toBe(clearDay + 1)
    interact(s, { type: 'crop' })
    expect(s.plot).toBe('bare')
    expect(s.inventory.crop).toBe(1)
    eatCrop(s)
    expect(s.inventory.crop).toBe(0)
    expect(s.energy).toBe(maxEnergy(s))
  })
})

describe('Sector map', () => {
  it('rewards a region discovery once', () => {
    const s = newState()
    expect(discover(s)).toBeUndefined()
    Object.assign(s, world({ x: 21, y: 16 }))
    expect(discover(s)).toMatch(/Glassline Ruins/)
    expect(discover(s)).toBeUndefined()
    expect(s.xp).toBe(20)
  })

  it('connects all six regions and points of interest by foot', () => {
    const queue = [{ ...START } as { x: number; y: number }]
    const seen = new Set([START.x + START.y * WIDTH])
    const regions = new Set()
    for (let i = 0; i < queue.length; i++) {
      const { x, y } = queue[i]
      regions.add(zoneAt(x, y))
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const xx = x + dx
        const yy = y + dy
        const key = xx + yy * WIDTH
        if (!seen.has(key) && walkable(xx, yy)) {
          seen.add(key)
          queue.push({ x: xx, y: yy })
        }
      }
    }
    expect(queue.length).toBeGreaterThan(WIDTH * HEIGHT * .6)
    expect(regions.size).toBe(6)
    for (const point of [...Object.values(CREW), ...Object.values(STRUCTURES), ...WRECKS]) {
      expect(queue.some(p => Math.abs(p.x - point.x) + Math.abs(p.y - point.y) <= 1)).toBe(true)
    }
    expect(zoneAt(ARCHIVES.glassline.x, ARCHIVES.glassline.y)).toBe('ruins')
    expect(zoneAt(ARCHIVES.vault.x, ARCHIVES.vault.y)).toBe('canopy')
    for (const point of [...Object.values(ARCHIVES), CAMP, PLOT, SUPPLY]) {
      expect(queue.some(p => Math.abs(p.x - point.x) + Math.abs(p.y - point.y) <= 1)).toBe(true)
    }
    expect(new Set(siteIds.map(id => SITES[id].zone)).size).toBe(6)
    for (const { x, y, zone, log, cache } of Object.values(SITES)) {
      expect(zoneAt(x, y)).toBe(zone)
      expect(walkable(x, y)).toBe(false)
      for (const point of [log, cache]) {
        expect(zoneAt(point.x, point.y)).toBe(zone)
        expect(seen.has(point.x + point.y * WIDTH)).toBe(true)
      }
    }
  })
})

describe('Landmark expeditions', () => {
  it('plays distinct cues for charting a landmark, recovering supplies and retrying', () => {
    const s = newState()
    const feedback = vi.fn()
    const log = { type: 'site-log', id: 'lantern' } as const
    const cache = { type: 'site-cache', id: 'lantern' } as const
    interact(s, cache, feedback)
    interact(s, log, feedback)
    interact(s, cache, feedback)
    interact(s, log, feedback)
    expect(feedback.mock.calls.flat()).toEqual(['denied', 'discover', 'salvage', 'talk'])
  })

  it.each(siteIds)('reveals and awards the %s cache only once', id => {
    const s = newState()
    const { log, cache } = SITES[id]
    Object.assign(s, world(cache))
    expect(currentTarget(s)).toBeUndefined()
    expect(interact(s, { type: 'site-cache', id })).toContain('No cache located')
    const before = { ...s.inventory }

    Object.assign(s, world(log))
    const terminal = currentTarget(s)!
    expect(terminal).toMatchObject({ type: 'site-log', id })
    expect(interact(s, terminal)).toBe(log.text)
    expect(s.sites[id]).toBe('charted')
    expect(s.inventory).toEqual(before)

    if (id === 'signalhive') s.calibratedDay = s.day
    if (id === 'rootvault') s.frontierCare.rootvault = s.day
    if (id === 'sporeloom') { s.day = 2; s.time = 12 * 60 }
    if (id === 'tidewell') { s.day = 4; s.time = 22 * 60 }
    if (id === 'reefpost') s.time = 21 * 60
    if (id === 'heliograph') {
      s.time = 8 * 60
      while (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust') s.day++
    }
    if (id === 'bloomvault') {
      s.nurseryPaired = true
      s.plotPaired = true
    }
    if (id === 'terminus') {
      s.structures.push('maglev')
      s.maglevRideDay = s.day
    }
    if (id === 'viaduct') {
      s.maglevRideDay = s.day || 1
    }
    if (id === 'eastreach') {
      s.time = 18 * 60
    }
    if (id === 'caravanrest') {
      s.time = 18 * 60
      s.day = 3 + 7 * Math.ceil(Math.max(1, s.day - 3) / 7)
      if ((s.day - 3) % 7 !== 0) s.day = 10
    }
    if (id === 'countinghouse') {
      s.crew.lyra = 0
      s.day = 10
    }
    if (id === 'pumphouse') {
      s.crew.kael = 0
      s.time = 6 * 60
    }
    if (id === 'tidemill') {
      s.time = 18 * 60
      before.alloy = s.inventory.alloy = 2
    }
    if (id === 'eelgrasslamp') {
      s.time = 21 * 60
      let guard = 0
      while (weatherAt('strand', s.day, s.time).kind !== 'neon-rain' && guard++ < 600) s.day++
    }
    if (id === 'wardenswharf') {
      s.day = 10
      before.alloy = s.inventory.alloy = 2
    }
    if (id === 'duneanchor') {
      let guard = 0
      while (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust' && guard++ < 600) s.day++
      before.alloy = s.inventory.alloy = 2
    }
    if (id === 'scalehouse') {
      s.crew.kael = 0
      before.alloy = s.inventory.alloy = 2
    }
    if (id === 'bondhouse') {
      before.alloy = s.inventory.alloy = 2
      before.seed = s.inventory.seed = 1
    }
    if (id === 'stormwatch') {
      s.day = 10
      s.time = 18 * 60
      before.seed = s.inventory.seed = 1
    }
    if (id === 'wrecklight') {
      s.crew.jax = 0
      s.time = 21 * 60
      let guard = 0
      while (weatherAt('strand', s.day, s.time).kind !== 'neon-rain' && guard++ < 600) s.day++
    }
    if (id === 'prismshelf') {
      s.time = 21 * 60
      let guard = 0
      while (weatherAt('coast', s.day, s.time).kind !== 'aurora' && guard++ < 600) s.day++
      before.seed = s.inventory.seed = 1
      before.alloy = s.inventory.alloy = 2
    }
    if (id === 'waystationnine') {
      s.time = 21 * 60
      let guard = 0
      while (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust' && guard++ < 900) s.day++
    }
    if (id === 'mirrormere') {
      s.time = 21 * 60
      let guard = 0
      while (weatherAt('coast', s.day, s.time).kind !== 'clear' && guard++ < 900) s.day++
    }
    if (id === 'fogwhistle') {
      s.crew.kael = 0
      before.alloy = s.inventory.alloy = 3
      let guard = 0
      while (!(s.day >= 3 && (s.day - 3) % 7 === 0) && guard++ < 60) s.day++
    }
    if (id === 'saltwrightbarge') {
      let guard = 0
      while (weatherAt('coast', s.day, s.time).kind !== 'clear' && guard++ < 900) s.day++
    }
    if (id === 'mirrorbell') {
      s.crew.jax = 0
      s.time = 18 * 60
      before.crop = s.inventory.crop = 1
    }
    if (id === 'dawnlighter') {
      s.time = 6.5 * 60
      let guard = 0
      while (!((s.day - 3) % 7 === 0 && s.day >= 3 && weatherAt('coast', s.day, s.time).kind === 'neon-rain') && guard++ < 900) s.day++
    }
    if (id === 'glasswright') {
      before.seed = s.inventory.seed = 1
      before.circuit = s.inventory.circuit = 1
    }
    if (id === 'wardsmith') {
      s.time = 18 * 60
      before.alloy = s.inventory.alloy = 2
      before.circuit = s.inventory.circuit = 1
    }
    if (id === 'stormcount') {
      let guard = 0
      while (!((s.day - 3) % 7 === 0 && s.day >= 3 && weatherAt('dunes', s.day, s.time).kind === 'ember-dust') && guard++ < 900) s.day++
      before.crop = s.inventory.crop = 1
    }
    if (id === 'emberward') {
      s.time = 18 * 60
      let guard = 0
      while (weatherAt('dunes', s.day, s.time).kind !== 'ember-dust' && guard++ < 900) s.day++
      before.alloy = s.inventory.alloy = 2
    }
    if (id === 'pilgrimcache') {
      before.alloy = s.inventory.alloy = 0
      before.circuit = s.inventory.circuit = 0
      before.seed = s.inventory.seed = 0
      before.crop = s.inventory.crop = 0
    }
    if (id === 'raincatch') {
      let guard = 0
      while (weatherAt('dunes', s.day, s.time).kind !== 'neon-rain' && guard++ < 600) s.day++
    }
    if (id === 'strandwarden') {
      s.day = 10
      before.crop = s.inventory.crop = 1
    }
    if (id === 'seedstock') {
      s.crew.nova = 0
      s.inventory.seed = 1
    }
    if (id === 'verdantwall') {
      s.sites.countinghouse = 'recovered'
      s.sites.pumphouse = 'recovered'
      s.sites.caravanrest = 'recovered'
    }
    if (id === 'mirrorcrag') {
      s.time = 12 * 60
    }
    if (id === 'tidepools') {
      s.sites.mirrorcrag = 'charted'
    }
    if (id === 'tithehouse') {
      s.inventory.seed = 1
      s.inventory.crop = 1
    }
    if (id === 'switchtower') {
      s.logTrail = ['terminus', 'switchtower']
    }
    if (id === 'keepermark') {
      s.crew.nova = 0
    }
    if (id === 'milepost') {
      s.day = 10
    }
    if (id === 'wainwright') {
      s.day = 10
      before.seed = s.inventory.seed = 1
      before.crop = s.inventory.crop = 1
    }
    if (id === 'tollgate') before.alloy = s.inventory.alloy = 2
    if (id === 'shrine') for (const cid of ['mira', 'tobin', 'ila'] as const) s.caravan.requests[cid] = 'done'
    if (id === 'bargereserve') s.tithedDay = 1
    if (id === 'sumplight') {
      s.time = 21 * 60
      while (weatherAt('coast', s.day, s.time).kind !== 'neon-rain') s.day++
    }
    if (id === 'auroralmirror') {
      s.time = 21 * 60
      let guard = 0
      while (weatherAt('strand', s.day, s.time).kind !== 'aurora' && guard++ < 600) s.day++
    }
    if (id === 'sunkendome') {
      while (weatherAt('canopy', s.day, s.time).kind !== 'neon-rain') s.day++
      before.seed = s.inventory.seed = 1
    }
    if (id === 'gloamlamp') {
      s.time = 18 * 60
      before.crop = s.inventory.crop = 1
    }
    if (id === 'stormglassspine') {
      s.time = 21 * 60
      let scan = 0
      while (weatherAt('coast', s.day, s.time).kind !== 'stormglass' && scan++ < 600) s.day++
    }
    if (id === 'riggersroost') {
      s.crew = { jax: 1 }
      while (weatherAt('coast', s.day, s.time).kind !== 'neon-rain') s.day++
    }
    if (id === 'canopylattice') s.calibratedDay = s.day
    if (id === 'duewaterbell') {
      while (!(weatherAt('coast', s.day, s.time).kind === 'neon-rain' && s.day >= 3 && (s.day - 3) % 7 === 0)) s.day++
    }
    if (id === 'tidesap') s.day += 3
    if (id === 'sunkengalley') s.logTrail = ['milepost', 'tithehouse', 'sunkengalley']
    if (id === 'overlook') {
      s.sites.mirrorcrag = 'charted'
      s.sites.tidepools = 'charted'
      s.sites.eastreach = 'charted'
      s.sites.heliograph = 'charted'
    }
    Object.assign(s, world(cache))
    const hatch = currentTarget(s)!
    expect(hatch).toMatchObject({ type: 'site-cache', id })
    expect(interact(s, hatch)).toContain(cache.text)
    expect(s.sites[id]).toBe('recovered')
    for (const [item, amount] of Object.entries(cache.loot)) {
      const key = item as keyof State['inventory']
      const tithe = (id === 'wardenswharf' || id === 'tidemill' || id === 'duneanchor' || id === 'scalehouse' || id === 'bondhouse' || id === 'prismshelf' || id === 'wardsmith' || id === 'emberward' || id === 'fogwhistle') && key === 'alloy' ? 1 : 0
      expect(s.inventory[key]).toBe(before[key] + amount - tithe)
    }
    const restCamps = ['tunersrest', 'lamptender', 'smithslean', 'countersrest', 'wardkeepershollow', 'pilgrimrest', 'gristkeeper', 'fleetanchorage']
    if (id === 'tithehouse' || id === 'glasswright' || id === 'waystationnine' || id === 'saltwrightbarge' || restCamps.includes(id)) {
      expect(currentTarget(s)).toMatchObject({ type: 'site-cache', id })
      expect(interact(s, hatch)).not.toBe('The cache is empty.')
    } else {
      expect(currentTarget(s)).toBeUndefined()
      expect(interact(s, hatch)).toBe('The cache is empty.')
    }
    const recovered = { ...s.inventory }
    const xpAfterRecovery = s.xp
    interact(s, terminal)
    expect(s.inventory).toEqual(recovered)
    expect(s.sites[id]).toBe('recovered')
    expect(s.xp).toBe(xpAfterRecovery)
    expect(s.xp).toBe(id === 'tithehouse' ? 40 : id === 'glasswright' ? 45 : id === 'waystationnine' ? 40 : id === 'saltwrightbarge' ? 40 : restCamps.includes(id) ? 35 : 30)
  })

  it('uses concise clue-domain labels for locked outer caches without changing open behavior', () => {
    const s = newState()
    s.sites.solarspur = 'charted'
    s.sites.rootvault = 'charted'
    s.sites.reefpost = 'charted'
    s.day = 5
    s.time = 15 * 60
    expect(actionLabel(s, { type: 'site-cache', id: 'solarspur' })).toBe('Sunspire cache · panel sign')
    expect(actionLabel(s, { type: 'site-cache', id: 'rootvault' })).toBe('Rootvault cache · arch sign')
    expect(actionLabel(s, { type: 'site-cache', id: 'reefpost' })).toBe('Reeflight cache · tide flashes')
    s.sites.signalhive = 'charted'
    s.sites.sporeloom = 'charted'
    s.sites.tidewell = 'charted'
    expect(actionLabel(s, { type: 'site-cache', id: 'signalhive' })).toBe('Signal Hive cache · phase handshake')
    expect(actionLabel(s, { type: 'site-cache', id: 'sporeloom' })).toBe('Sporeloom cache · rain valves')
    expect(actionLabel(s, { type: 'site-cache', id: 'tidewell' })).toBe('Tidewell cache · charged lens')
    s.sites.heliograph = 'charted'
    expect(actionLabel(s, { type: 'site-cache', id: 'heliograph' })).toBe('Heliograph cache · dusty first light')
    s.sites.bloomvault = 'charted'
    expect(actionLabel(s, { type: 'site-cache', id: 'bloomvault' })).toBe('Bloomvault cache · paired crops')
    s.time = 8 * 60
    expect(actionLabel(s, { type: 'site-cache', id: 'solarspur' })).toBe('Recover hidden cache')
    s.frontierCare.rootvault = s.day
    expect(actionLabel(s, { type: 'site-cache', id: 'rootvault' })).toBe('Recover hidden cache')
    s.time = 21 * 60
    expect(actionLabel(s, { type: 'site-cache', id: 'reefpost' })).toBe('Recover hidden cache')
    expect(actionLabel(newState(), { type: 'site-cache', id: 'solarspur' })).toBe('Recover hidden cache')
  })

  it('keeps outer caches clue-locked until their inferred opening condition is met', () => {
    const s = newState()
    s.sites.solarspur = 'charted'
    s.time = 15 * 60
    const xp = s.xp
    const inventory = { ...s.inventory }
    expect(interact(s, { type: 'site-cache', id: 'solarspur' })).toContain('eastern panels')
    expect(s.puzzleAttempts['cache-solarspur']).toBe(1)
    expect(interact(s, { type: 'site-cache', id: 'solarspur' })).toContain('maintenance plate')
    expect(s.puzzleAttempts['cache-solarspur']).toBe(2)
    expect(s.inventory).toEqual(inventory)
    expect(s.xp).toBe(xp)
    expect(s.sites.solarspur).toBe('charted')
    s.time = 8 * 60
    expect(interact(s, { type: 'site-cache', id: 'solarspur' })).toContain(SITES.solarspur.cache.text)

    const vault = newState()
    vault.sites.rootvault = 'charted'
    expect(interact(vault, { type: 'site-cache', id: 'rootvault' })).toContain('irrigation arch')
    expect(vault.sites.rootvault).toBe('charted')
    vault.frontierCare.rootvault = vault.day
    expect(interact(vault, { type: 'site-cache', id: 'rootvault' })).toContain(SITES.rootvault.cache.text)

    const reef = newState()
    reef.sites.reefpost = 'charted'
    reef.time = 12 * 60
    expect(interact(reef, { type: 'site-cache', id: 'reefpost' })).toContain('green flashes')
    reef.time = 21 * 60
    expect(interact(reef, { type: 'site-cache', id: 'reefpost' })).toContain(SITES.reefpost.cache.text)
  })

  it('opens the Glassline signal-hive cache only with same-day relay calibration', () => {
    const s = newState()
    s.sites.signalhive = 'charted'
    expect(SITES.signalhive.zone).toBe('ruins')
    expect(interact(s, { type: 'site-cache', id: 'signalhive' })).toContain('relay phase')
    expect(s.sites.signalhive).toBe('charted')
    s.calibratedDay = s.day
    expect(interact(s, { type: 'site-cache', id: 'signalhive' })).toContain(SITES.signalhive.cache.text)
    expect(s.sites.signalhive).toBe('recovered')
  })

  it('opens the Verdant sporeloom cache only during local neon rain', () => {
    const s = newState()
    s.sites.sporeloom = 'charted'
    s.day = 5
    s.time = 12 * 60
    expect(SITES.sporeloom.zone).toBe('canopy')
    expect(weatherAt('canopy', s.day, s.time).kind).toBe('clear')
    expect(interact(s, { type: 'site-cache', id: 'sporeloom' })).toContain('neon rain')
    expect(s.sites.sporeloom).toBe('charted')
    s.day = 2
    expect(weatherAt('canopy', s.day, s.time).kind).toBe('neon-rain')
    expect(interact(s, { type: 'site-cache', id: 'sporeloom' })).toContain(SITES.sporeloom.cache.text)
    expect(s.sites.sporeloom).toBe('recovered')
  })

  it('opens the Ion tidewell cache only beneath aurora or stormglass skies', () => {
    const locked = newState()
    locked.sites.tidewell = 'charted'
    locked.day = 13
    locked.time = 22 * 60
    expect(SITES.tidewell.zone).toBe('coast')
    expect(weatherAt('coast', locked.day, locked.time).kind).toBe('clear')
    expect(interact(locked, { type: 'site-cache', id: 'tidewell' })).toContain('charged sky')
    expect(locked.sites.tidewell).toBe('charted')

    const aurora = newState()
    aurora.sites.tidewell = 'charted'
    aurora.day = 4
    aurora.time = 22 * 60
    expect(weatherAt('coast', aurora.day, aurora.time).kind).toBe('aurora')
    expect(interact(aurora, { type: 'site-cache', id: 'tidewell' })).toContain(SITES.tidewell.cache.text)
    expect(aurora.sites.tidewell).toBe('recovered')

    const stormglass = newState()
    stormglass.sites.tidewell = 'charted'
    stormglass.day = 10
    stormglass.time = 22 * 60
    expect(weatherAt('coast', stormglass.day, stormglass.time).kind).toBe('stormglass')
    expect(interact(stormglass, { type: 'site-cache', id: 'tidewell' })).toContain(SITES.tidewell.cache.text)
  })

  it('opens the Dustglass heliograph cache only when first light crosses ember dust', () => {
    let dustyDay = 0
    for (let day = 1; day <= 60; day++) {
      if (weatherAt('dunes', day, 8 * 60).kind === 'ember-dust') {
        dustyDay = day
        break
      }
    }
    expect(dustyDay).toBeGreaterThan(0)

    const s = newState()
    s.sites.heliograph = 'charted'
    s.day = dustyDay
    s.time = 8 * 60
    expect(SITES.heliograph.zone).toBe('dunes')
    expect(weatherAt('dunes', s.day, s.time).kind).toBe('ember-dust')
    expect(cacheLockOpen(s, 'heliograph')).toBe(true)
    expect(interact(s, { type: 'site-cache', id: 'heliograph' })).toContain(SITES.heliograph.cache.text)
    expect(s.sites.heliograph).toBe('recovered')

    const afternoon = newState()
    afternoon.sites.heliograph = 'charted'
    afternoon.day = dustyDay
    afternoon.time = 13 * 60
    expect(cacheLockOpen(afternoon, 'heliograph')).toBe(false)
    expect(interact(afternoon, { type: 'site-cache', id: 'heliograph' })).toContain('first light')
    expect(afternoon.sites.heliograph).toBe('charted')

    let clearDay = 0
    for (let day = 1; day <= 60; day++) {
      if (weatherAt('dunes', day, 8 * 60).kind !== 'ember-dust') {
        clearDay = day
        break
      }
    }
    const clearMorning = newState()
    clearMorning.sites.heliograph = 'charted'
    clearMorning.day = clearDay
    clearMorning.time = 8 * 60
    expect(weatherAt('dunes', clearMorning.day, clearMorning.time).kind).not.toBe('ember-dust')
    expect(cacheLockOpen(clearMorning, 'heliograph')).toBe(false)
    expect(interact(clearMorning, { type: 'site-cache', id: 'heliograph' })).toContain('ember dust')
  })

  it('opens the Bloomvault cipher only while both charged crops remain alive', () => {
    const s = newState()
    s.sites.bloomvault = 'charted'
    expect(SITES.bloomvault.zone).toBe('canopy')
    expect(cacheLockOpen(s, 'bloomvault')).toBe(false)
    expect(interact(s, { type: 'site-cache', id: 'bloomvault' })).toContain('dust-paired Emberroot')
    expect(s.sites.bloomvault).toBe('charted')

    s.nurseryPaired = true
    expect(cacheLockOpen(s, 'bloomvault')).toBe(false)
    s.nurseryPaired = false
    s.plotPaired = true
    expect(cacheLockOpen(s, 'bloomvault')).toBe(false)

    s.nurseryPaired = true
    s.nursery = 'ripe'
    s.plot = 'ripe'
    expect(cacheLockOpen(s, 'bloomvault')).toBe(true)
    const inventoryBefore = { ...s.inventory }
    expect(interact(s, { type: 'site-cache', id: 'bloomvault' })).toContain(SITES.bloomvault.cache.text)
    expect(s.sites.bloomvault).toBe('recovered')
    expect(s.nurseryPaired).toBe(true)
    expect(s.plotPaired).toBe(true)
    expect(s.nursery).toBe('ripe')
    expect(s.plot).toBe('ripe')
    expect(s.inventory.crop).toBe(inventoryBefore.crop + 2)
    expect(s.inventory.emberRoot).toBe(inventoryBefore.emberRoot + 1)

    const harvested = newState()
    harvested.sites.bloomvault = 'charted'
    harvested.nurseryPaired = true
    harvested.plotPaired = false
    expect(cacheLockOpen(harvested, 'bloomvault')).toBe(false)
  })

  it('continues pre-expedition saves and persists recovered cache progress', () => {
    const { sites, ...legacy } = newState()
    legacy.xp = 60
    const storage = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      save(legacy as State)
      const restored = load()!
      expect(restored).toMatchObject({ xp: 60, sites })
      interact(restored, { type: 'site-log', id: 'station' })
      interact(restored, { type: 'site-cache', id: 'station' })
      save(restored)
      expect(load()).toMatchObject({ xp: 90, sites: { station: 'recovered' } })
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

function finishFirstContact(s: State) {
  buildThroughRelay(s)
  interact(s, { type: 'activate' })
}

describe('Visible construction stages', () => {
  it('keeps a new facility usable while visibly finishing construction until morning', () => {
    const s = newState()
    finishFirstContact(s)
    s.inventory = { ...s.inventory, alloy: 4, circuit: 2 }
    const day = s.day
    interact(s, { type: 'build', id: 'refinery' })
    expect(structureTier(s, 'refinery')).toBe(1)
    expect(s.construction.refinery).toBe(day + 1)
    const text = interact(s, { type: 'camp' })
    expect(s.construction.refinery).toBeUndefined()
    expect(text).toContain('Scrap Foundry construction complete')
  })

  it('migrates version 8 saves with construction state available', () => {
    const legacy = { ...newState(), saveVersion: 8 } as Partial<State>
    delete legacy.construction
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.construction).toEqual({})
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Colony projects', () => {
  it('emits construction and rest cues for facility upgrades and dawn production', () => {
    const s = newState()
    finishFirstContact(s)
    s.inventory = { ...s.inventory, alloy: 4, circuit: 2 }
    const feedback = vi.fn()
    interact(s, { type: 'build', id: 'refinery' }, feedback)
    expect(interact(s, { type: 'camp' }, feedback)).toContain('+1 Alloy from the foundry')
    interact(s, { type: 'build', id: 'refinery' }, feedback)
    expect(structureTier(s, 'refinery')).toBe(2)
    expect(feedback.mock.calls.flat()).toEqual(['build', 'rest', 'build'])
  })

  it('can bootstrap renewable building materials from the main story route', () => {
    const s = newState()
    const build = (id: Structure) => interact(s, { type: 'build', id })
    expect(build('refinery')).toMatch(/answer the signal relay/i)
    finishFirstContact(s)
    build('refinery')
    expect(s.inventory).toMatchObject({ alloy: 1, circuit: 0 })
    expect(interact(s, { type: 'camp' })).toContain('+1 Alloy from the foundry')
    build('observatory')
    expect(s.inventory.alloy).toBe(0)
    tick(s, 160)
    expect(s.inventory).toMatchObject({ alloy: 1, circuit: 1 })
    expect(s.day).toBe(3)
    interact(s, { type: 'camp' })
    build('greenhouse')
    s.plot = 'ripe'
    interact(s, { type: 'crop' })
    expect(s.inventory.crop).toBe(2)
  })

  it.each(facilityOrder)('advances %s from Tier I to III and checks resources and energy', id => {
    const s = newState()
    finishFirstContact(s)
    interact(s, { type: 'crew', id: 'lyra' })
    interact(s, { type: 'archive', id: 'glassline' })
    interact(s, { type: 'crew', id: 'kael' })
    const action = { type: 'build' as const, id }
    if (structureTier(s, id) === 0) {
      s.inventory = { ...s.inventory, alloy: 10, circuit: 10 }
      interact(s, action)
    }
    expect(structureTier(s, id)).toBe(1)
    s.inventory = { ...s.inventory, alloy: 0, circuit: 0 }
    expect(interact(s, action)).toContain('Required')
    s.inventory = { ...s.inventory, alloy: 7, circuit: 3 }
    s.energy = 0
    expect(interact(s, action)).toContain('energy')
    expect(structureTier(s, id)).toBe(1)
    s.energy = 4
    expect(interact(s, action)).toContain(' II online')
    expect(interact(s, action)).toContain(' III online')
    expect(interact(s, action)).toContain('highest tier')
    expect(structureTier(s, id)).toBe(3)
    expect(s.inventory).toMatchObject({ alloy: 0, circuit: 0 })
    expect(s.energy).toBe(0)
    expect(s.structures.filter(value => id === value)).toHaveLength(1)
  })

  it('applies the upgraded Habitat, Condenser and Relay effects', () => {
    const s = newState()
    finishFirstContact(s)
    s.upgrades = { habitat: 3, condenser: 2, relay: 2 }
    expect(maxEnergy(s)).toBe(18)
    s.energy = 0
    s.plot = 'planted'
    interact(s, { type: 'crop' })
    expect(s.plot).toBe('watered')
    s.upgrades.condenser = 3
    s.plot = 'planted'
    interact(s, { type: 'crop' })
    expect(s.plot).toBe('ripe')
    const previous = s.crew.jax!
    interact(s, { type: 'camp' })
    expect(s.crew.jax).toBe(previous + 10)
    s.upgrades.relay = 3
    interact(s, { type: 'camp' })
    expect(s.crew.jax).toBe(previous + 30)
  })

  it('migrates an existing save and persists new tiers and purchased skills', () => {
    const s = newState()
    finishFirstContact(s)
    s.story = 'heartbeat'
    s.sites.station = 'recovered'
    const { upgrades: _upgrades, crewSkills: _skills, ...legacy } = s
    let raw = JSON.stringify(legacy)
    vi.stubGlobal('localStorage', {
      getItem: () => raw,
      setItem: (_key: string, value: string) => { raw = value },
    })
    try {
      const restored = load()!
      expect(restored).toEqual(s)
      expect(structureTier(restored, 'relay')).toBe(1)
      restored.upgrades.relay = 2
      expect(trainCrew(restored, 'kael', 'metalwork')).toBe(true)
      save(restored)
      expect(load()).toEqual(restored)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('keeps the caravan’s last alloy available during Chapter 2 and prioritizes the final signal on the upgraded relay', () => {
    const s = newState()
    finishFirstContact(s)
    s.inventory = { ...s.inventory, alloy: 3, circuit: 2 }
    const relay = { type: 'build', id: 'relay' } as const
    expect(interact(s, relay)).toContain('Keep 1 Alloy for the caravan')
    expect(structureTier(s, 'relay')).toBe(1)
    interact(s, { type: 'build', id: 'refinery' })
    s.inventory.alloy = 0
    interact(s, { type: 'crew', id: 'lyra' })
    interact(s, { type: 'archive', id: 'glassline' })
    expect(storyTarget(s)).toMatchObject({ type: 'camp', ...CAMP })
    interact(s, { type: 'camp' })
    interact(s, { type: 'crew', id: 'kael' })
    s.inventory.alloy = 3
    expect(interact(s, relay)).toContain(' II online')
    Object.assign(s, world({ x: STRUCTURES.relay.x, y: STRUCTURES.relay.y + 1 }))
    expect(currentTarget(s)).toMatchObject(relay)
    s.inventory.crop = 1
    interact(s, { type: 'crew', id: 'nova' })
    interact(s, { type: 'archive', id: 'vault' })
    expect(currentTarget(s)).toMatchObject({ type: 'activate' })
    expect(interact(s, currentTarget(s)!)).toContain('forty-seven cabin lights')
    expect(currentTarget(s)).toMatchObject(relay)
    expect(structureTier(s, 'relay')).toBe(2)
  })

  it('preserves colony tiers and training when migrating a completed Chapter 1 save from PR #4', () => {
    const s = newState()
    finishFirstContact(s)
    expect(trainCrew(s, 'kael', 'metalwork')).toBe(true)
    s.upgrades.habitat = 2
    const { story, sites, saveVersion: _saveVersion, ...progress } = s
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ ...progress, complete: true }) })
    try {
      expect(load()).toEqual({ ...progress, saveVersion: SAVE_VERSION, story, sites })
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Crew branches', () => {
  it('offers a meaningful branch choice with individual points and level and prerequisite gates', () => {
    const s = newState()
    expect(trainCrew(s, 'kael', 'reclamation')).toBe(false)
    s.crew = { kael: 120, nova: 120 }
    expect(trainCrew(s, 'nova', 'reclamation')).toBe(false)
    expect(trainCrew(s, 'kael', 'fieldKit')).toBe(false)
    expect(trainCrew(s, 'kael', 'reclamation')).toBe(true)
    expect(trainCrew(s, 'kael', 'reclamation')).toBe(false)
    expect(trainCrew(s, 'kael', 'metalwork')).toBe(false)
    expect(crewSkillPoints(s, 'nova')).toBe(1)
    s.crew.kael = 240
    expect(trainCrew(s, 'kael', 'masterBuilder')).toBe(false)
    expect(trainCrew(s, 'kael', 'fieldKit')).toBe(true)
    s.energy = 0
    interact(s, { type: 'salvage', id: 0 })
    expect(s.inventory.circuit).toBe(WRECKS[0].circuit + 1)
    expect(s.crew.kael).toBe(275)
  })

  it('uses learned perks in construction, dawn production, exploration and farming', () => {
    const s = newState()
    finishFirstContact(s)
    s.crew = { kael: 480, nova: 480, lyra: 480, jax: 480 }
    expect(trainCrew(s, 'kael', 'metalwork')).toBe(true)
    expect(trainCrew(s, 'kael', 'masterBuilder')).toBe(true)
    expect(projectCost(s, 'habitat', 2).alloy).toBe(2)
    expect(trainCrew(s, 'jax', 'rigging')).toBe(true)
    expect(trainCrew(s, 'jax', 'mobileForge')).toBe(true)
    s.energy = 0
    interact(s, { type: 'build', id: 'refinery' })
    expect(structureTier(s, 'refinery')).toBe(1)
    const alloy = s.inventory.alloy
    interact(s, { type: 'camp' })
    expect(s.inventory.alloy).toBe(alloy + 2)
    expect(trainCrew(s, 'lyra', 'pathfinder')).toBe(true)
    expect(trainCrew(s, 'lyra', 'fieldArchive')).toBe(true)
    Object.assign(s, world({ x: 21, y: 16 }))
    const previousXp = s.crew.lyra!
    expect(discover(s)).toContain('+35 XP')
    expect(s.crew.lyra).toBe(previousXp + 50)
    expect(s.inventory.circuit).toBe(1)
    expect(trainCrew(s, 'nova', 'botany')).toBe(true)
    expect(trainCrew(s, 'nova', 'seedBank')).toBe(true)
    s.plot = 'ripe'
    interact(s, { type: 'crop' })
    expect(s.inventory).toMatchObject({ crop: 2, seed: 3 })
  })

  it('points resource-short Wardens toward the closest useful wreck', () => {
    const s = newState()
    interact(s, { type: 'crew', id: 'kael' })
    Object.assign(s, world(WRECKS[2]))
    expect(storyTarget(s)).toMatchObject({ type: 'salvage', id: 2 })
    interact(s, { type: 'salvage', id: 2 })
    expect(storyTarget(s)).toMatchObject({ type: 'build', id: 'habitat' })
  })
})

describe('Save backup recovery', () => {
  function storage() {
    const map = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => map.get(key),
      setItem: (key: string, value: string) => map.set(key, value),
    })
    return map
  }

  it('keeps the previous valid autosave as a backup and loads it after corruption', () => {
    const map = storage()
    try {
      const first = newState()
      first.day = 2
      save(first)
      const second = { ...first, day: 4 }
      save(second)
      expect(JSON.parse(map.get(`${SAVE_KEY}.backup`)!)).toMatchObject({ day: 2 })
      map.set(SAVE_KEY, '{interrupted')
      expect(load()).toMatchObject({ day: 2, saveVersion: SAVE_VERSION })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('migrates a legacy backup when the primary autosave is corrupt', () => {
    const legacy = newState() as Partial<State>
    delete legacy.saveVersion
    const map = storage()
    map.set(SAVE_KEY, '{interrupted')
    map.set(`${SAVE_KEY}.backup`, JSON.stringify(legacy))
    try {
      expect(load()).toMatchObject({ saveVersion: SAVE_VERSION, story: 'landing' })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('fails safely when autosave primary and backup are both corrupt', () => {
    const map = storage()
    map.set(SAVE_KEY, '{primary')
    map.set(`${SAVE_KEY}.backup`, '{backup')
    try {
      expect(load()).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('protects save slots with independent backups and metadata fallback', () => {
    const map = storage()
    try {
      const first = newState()
      first.day = 3
      saveSlot(first, 2)
      const second = { ...first, day: 6 }
      saveSlot(second, 2)
      const key = `${SAVE_KEY}.slot.2`
      expect(JSON.parse(map.get(`${key}.backup`)!)).toMatchObject({ day: 3 })
      map.set(key, '{interrupted')
      expect(loadSlot(2)).toMatchObject({ day: 3 })
      expect(listSlots()[1]).toMatchObject({ slot: 2, day: 3 })
      expect(listSlots()[1]!.savedAt).toBeGreaterThan(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Save slots', () => {
  function storage() {
    const map = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => map.get(key),
      setItem: (key: string, value: string) => map.set(key, value),
    })
    return map
  }

  it('stores and restores independent slots with metadata', () => {
    storage()
    try {
      expect(listSlots()).toEqual([null, null, null])
      const a = newState()
      a.day = 3
      a.xp = 140
      const b = newState()
      b.day = 9
      saveSlot(a, 1)
      saveSlot(b, 3)
      expect(loadSlot(1)).toEqual(a)
      expect(loadSlot(2)).toBeNull()
      expect(loadSlot(3)).toEqual(b)
      const slots = listSlots()
      expect(slots[0]).toMatchObject({ slot: 1, day: 3 })
      expect(slots[1]).toBeNull()
      expect(slots[2]).toMatchObject({ slot: 3, day: 9 })
      expect(slots[0]!.savedAt).toBeGreaterThan(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('keeps slots separate from the autosave key', () => {
    const map = storage()
    try {
      const s = newState()
      saveSlot(s, 2)
      expect(map.has(SAVE_KEY)).toBe(false)
      expect(load()).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

it('round-trips a portable exported expedition state', () => {
  const s = newState()
  s.day = 7
  s.inventory.alloy = 4
  s.structures.push('habitat')
  const serialized = exportPortableState(s)
  expect(JSON.parse(serialized).format).toBe('neonstead-save')
  const restored = importPortableState(serialized)
  expect(restored?.day).toBe(7)
  expect(restored?.inventory.alloy).toBe(4)
  expect(restored?.structures).toEqual(['habitat'])
})

it('rejects malformed or foreign portable expedition exports', () => {
  expect(importPortableState('not json')).toBeNull()
  expect(importPortableState(JSON.stringify({ format: 'other', state: newState() }))).toBeNull()
  expect(importPortableState(JSON.stringify({ format: 'neonstead-save', exportVersion: 999, state: newState() }))).toBeNull()
})

it('exports and imports portable save slots without touching autosave', () => {
  const map = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => map.get(key),
    setItem: (key: string, value: string) => map.set(key, value),
  })
  try {
    const s = newState()
    s.day = 11
    saveSlot(s, 1)
    const exported = exportSlot(1)
    expect(exported).toBeTruthy()
    expect(importSlot(exported!, 3)).toMatchObject({ day: 11 })
    expect(loadSlot(3)?.day).toBe(11)
    expect(load()).toBeNull()
    expect(importSlot('{bad', 2)).toBeNull()
    expect(loadSlot(2)).toBeNull()
  } finally {
    vi.unstubAllGlobals()
  }
})

it('rejects oversized portable expedition imports before parsing', () => {
  const oversized = JSON.stringify({ format: 'neonstead-save', exportVersion: 1, state: newState(), padding: 'x'.repeat(300000) })
  expect(importPortableState(oversized)).toBeNull()
})

it('rejects portable saves with invalid core numeric or inventory values', () => {
  const invalidDay = { format: 'neonstead-save', exportVersion: 1, state: { ...newState(), day: Number.NaN } }
  const invalidInventory = { format: 'neonstead-save', exportVersion: 1, state: { ...newState(), inventory: { ...newState().inventory, alloy: -1 } } }
  expect(importPortableState(JSON.stringify(invalidDay))).toBeNull()
  expect(importPortableState(JSON.stringify(invalidInventory))).toBeNull()
})

it('rejects portable saves with invalid enum collections', () => {
  const invalidStructure = { format: 'neonstead-save', exportVersion: 1, state: { ...newState(), structures: ['castle'] } }
  const invalidPlot = { format: 'neonstead-save', exportVersion: 1, state: { ...newState(), plot: 'exploded' } }
  const invalidSite = { format: 'neonstead-save', exportVersion: 1, state: { ...newState(), sites: { beacon: 'looted' } } }
  const invalidVariant = { format: 'neonstead-save', exportVersion: 1, state: { ...newState(), decorationVariants: { waylights: 'neon' } } }
  expect(importPortableState(JSON.stringify(invalidStructure))).toBeNull()
  expect(importPortableState(JSON.stringify(invalidPlot))).toBeNull()
  expect(importPortableState(JSON.stringify(invalidSite))).toBeNull()
  expect(importPortableState(JSON.stringify(invalidVariant))).toBeNull()
})

it('rejects portable saves with malformed nested progression records', () => {
  const invalidCrew = { format: 'neonstead-save', exportVersion: 1, state: { ...newState(), crew: { nova: -5 } } }
  const invalidUpgrade = { format: 'neonstead-save', exportVersion: 1, state: { ...newState(), upgrades: { habitat: 9 } } }
  const invalidCaravan = { format: 'neonstead-save', exportVersion: 1, state: { ...newState(), caravan: { arrived: 'yes', requests: { mira: 'done' } } } }
  expect(importPortableState(JSON.stringify(invalidCrew))).toBeNull()
  expect(importPortableState(JSON.stringify(invalidUpgrade))).toBeNull()
  expect(importPortableState(JSON.stringify(invalidCaravan))).toBeNull()
})

it('explains the effect when a crew member learns a skill', () => {
  expect(crewTrainingText('kael', 'reclamation')).toBe('Kael Vance learned Reclamation. +1 circuit from each wreck.')
  expect(crewTrainingText('nova', 'reserveCell')).toBe('Nova 7 learned Reserve Cell. +4 maximum energy.')
})

it('explains the mechanical perk when recruiting crew', () => {
  const s = newState()
  s.structures.push('habitat')
  const message = interact(s, { type: 'crew', id: 'kael' })
  expect(message).toContain(CREW.kael.intro)
  expect(message).toContain('Salvager · +1 alloy from wrecks at Lv. 2')
})

it('lets settled caravan members react to neon rain', () => {
  const s = newState()
  s.caravan.arrived = true
  s.caravan.requests.mira = 'done'
  s.day = Array.from({ length: 20 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 8 * 60).kind === 'neon-rain')!
  expect(interact(s, { type: 'settler', id: 'mira' })).toMatch(/rain/i)
  s.day = 8
  expect(interact(s, { type: 'settler', id: 'mira' })).toBe(CARAVAN_SETTLERS.mira.dialogue[chapter(s) - 1])
})


it('rotates crew logic reactions into epilogue dialogue without replacing weather reactions', () => {
  const clearDay = Array.from({ length: 29 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 12 * 60).kind === 'clear' && weatherAt('flats', day + 1, 12 * 60).kind === 'clear')!

  const lyra = newState()
  lyra.story = 'epilogue'
  lyra.crew.lyra = 0
  lyra.day = clearDay
  lyra.time = 12 * 60
  lyra.calibratedDay = clearDay
  const lyraLines = Array.from({ length: 2 }, (_, day) => interact({ ...lyra, day: clearDay + day, calibratedDay: clearDay + day }, { type: 'crew', id: 'lyra' }))
  expect(lyraLines.some(line => line.includes('relay phase'))).toBe(true)
  expect(lyraLines.some(line => !line.includes('relay phase'))).toBe(true)

  const renewalLyra = newState()
  renewalLyra.story = 'epilogue'
  renewalLyra.crew.lyra = 0
  renewalLyra.day = clearDay
  renewalLyra.time = 12 * 60
  renewalLyra.grandPatternDay = clearDay - 2
  renewalLyra.grandPatternRenewals = 2
  const renewalLines = Array.from({ length: 3 }, (_, day) => interact({ ...renewalLyra, day: clearDay + day }, { type: 'crew', id: 'lyra' }))
  expect(renewalLines.some(line => line.includes('held again'))).toBe(true)

  const nova = newState()
  nova.story = 'epilogue'
  nova.crew.nova = 0
  nova.day = clearDay
  nova.time = 12 * 60
  nova.nurseryPaired = true
  const novaLines = Array.from({ length: 2 }, (_, day) => interact({ ...nova, day: clearDay + day }, { type: 'crew', id: 'nova' }))
  expect(novaLines.some(line => line.includes('Emberroot'))).toBe(true)
  expect(novaLines.some(line => !line.includes('Emberroot'))).toBe(true)

  const kael = newState()
  kael.story = 'epilogue'
  kael.crew.kael = 0
  kael.day = clearDay
  kael.time = 12 * 60
  kael.sites.tidewell = 'recovered'
  kael.frontierTriadDay = clearDay
  const clearDays = Array.from({ length: 40 }, (_, i) => i + 1)
    .filter(day => weatherAt('flats', day, 12 * 60).kind === 'clear')
  const kaelLine = (remainder: number) => interact({ ...kael, day: clearDays.find(day => day % 3 === remainder)! }, { type: 'crew', id: 'kael' })
  expect(kaelLine(1)).toContain('clue-locked cache')
  expect(kaelLine(2)).toContain('outer pattern')
  expect(kaelLine(0)).not.toContain('clue-locked cache')
  expect(kaelLine(0)).not.toContain('outer pattern')

  const outerKael = newState()
  outerKael.story = 'epilogue'
  outerKael.crew.kael = 0
  outerKael.time = 12 * 60
  outerKael.sites.solarspur = 'recovered'
  outerKael.outerTriadDay = clearDay
  outerKael.day = clearDays.find(day => day % 3 === 2)!
  expect(interact(outerKael, { type: 'crew', id: 'kael' })).toContain('First light')

  const grandLyra = newState()
  grandLyra.story = 'epilogue'
  grandLyra.crew.lyra = 0
  grandLyra.time = 12 * 60
  grandLyra.grandPatternDay = clearDay
  grandLyra.day = clearDays.find(day => day % 2 === 1)!
  expect(interact(grandLyra, { type: 'crew', id: 'lyra' })).toContain('Six signs')

  const railKael = newState()
  railKael.story = 'epilogue'
  railKael.crew.kael = 0
  railKael.day = clearDay
  railKael.time = 12 * 60
  railKael.structures.push('maglev')
  const railKaelLines = Array.from({ length: 3 }, (_, day) => interact({ ...railKael, day: clearDay + day }, { type: 'crew', id: 'kael' }))
  expect(railKaelLines.some(line => line.includes('back on its hum'))).toBe(true)

  const riderJax = newState()
  riderJax.story = 'epilogue'
  riderJax.crew.jax = 0
  riderJax.day = clearDay
  riderJax.time = 12 * 60
  riderJax.maglevRideDay = clearDay - 1
  const jaxLines = Array.from({ length: 3 }, (_, day) => interact({ ...riderJax, day: clearDay + day }, { type: 'crew', id: 'jax' }))
  expect(jaxLines.some(line => line.includes('tea cooled'))).toBe(true)

  const viaductLyra = newState()
  viaductLyra.story = 'epilogue'
  viaductLyra.crew.lyra = 0
  viaductLyra.day = clearDay
  viaductLyra.time = 12 * 60
  viaductLyra.sites.viaduct = 'recovered'
  const viaductLines = Array.from({ length: 3 }, (_, day) => interact({ ...viaductLyra, day: clearDay + day }, { type: 'crew', id: 'lyra' }))
  expect(viaductLines.some(line => line.includes('moving capsule window'))).toBe(true)

  const overlookKael = newState()
  overlookKael.story = 'epilogue'
  overlookKael.crew.kael = 0
  overlookKael.day = clearDay
  overlookKael.time = 12 * 60
  overlookKael.sites.overlook = 'recovered'
  const overlookLines = Array.from({ length: 3 }, (_, day) => interact({ ...overlookKael, day: clearDay + day }, { type: 'crew', id: 'kael' }))
  expect(overlookLines.some(line => line.includes('read the whole frontier'))).toBe(true)

  const rainy = newState()
  rainy.story = 'epilogue'
  rainy.crew.lyra = 0
  rainy.day = Array.from({ length: 30 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 12 * 60).kind === 'neon-rain')!
  rainy.time = 12 * 60
  rainy.calibratedDay = rainy.day
  expect(interact(rainy, { type: 'crew', id: 'lyra' })).toBe(CREW.lyra.rain)
})

it('rotates settler decoration reactions into epilogue dialogue without replacing weather reactions', () => {
  const cases = [
    ['mira', 'waylights', 'caravan rest stop', 0],
    ['tobin', 'memoryBench', 'good joinery', 1],
    ['ila', 'memorialPlanter', 'flowers opened', 2],
  ] as const
  for (const [settler, decoration, phrase, index] of cases) {
    const s = newState()
    s.story = 'epilogue'
    s.time = 8 * 60
    s.caravan.arrived = true
    s.caravan.requests[settler] = 'done'
    const clearDays = Array.from({ length: 30 }, (_, i) => i + 1).filter(day => weatherAt('flats', day, 8 * 60).kind === 'clear')
    const chapterDay = clearDays.find(day => (day + index) % 2 === 0)!
    const reactionDay = clearDays.find(day => (day + index) % 2 === 1)!
    s.day = reactionDay
    expect(interact(s, { type: 'settler', id: settler })).toBe(CARAVAN_SETTLERS[settler].dialogue[4])
    s.decorations.push(decoration)
    expect(interact(s, { type: 'settler', id: settler })).toContain(phrase)
    s.day = chapterDay
    expect(interact(s, { type: 'settler', id: settler })).toBe(CARAVAN_SETTLERS[settler].dialogue[4])
  }

  const rainy = newState()
  rainy.story = 'epilogue'
  rainy.caravan.arrived = true
  rainy.caravan.requests.mira = 'done'
  rainy.decorations.push('waylights')
  rainy.day = Array.from({ length: 30 }, (_, i) => i + 1).find(day => weatherAt('flats', day, 8 * 60).kind === 'neon-rain')!
  rainy.time = 8 * 60
  expect(interact(rainy, { type: 'settler', id: 'mira' })).toBe(CARAVAN_SETTLERS.mira.rain)
})


it('rotates settler rail reactions into epilogue dialogue', () => {
  const cases = [
    ['mira', 'powered', 'timetable'],
    ['tobin', 'ride', 'rocking wagon'],
    ['ila', 'eastreach', 'last lamp'],
  ] as const
  for (const [settler, trigger, phrase] of cases) {
    const s = newState()
    s.story = 'epilogue'
    s.time = 8 * 60
    s.day = Array.from({ length: 30 }, (_, i) => i + 1).find(day => weatherAt('flats', day, 8 * 60).kind === 'clear')!
    s.caravan.arrived = true
    s.caravan.requests[settler] = 'done'
    if (trigger === 'powered') s.structures.push('maglev')
    if (trigger === 'ride') s.maglevRideDay = 1
    if (trigger === 'eastreach') s.sites.eastreach = 'charted'
    const clearDays = Array.from({ length: 40 }, (_, i) => i + 1).filter(day => weatherAt('flats', day, 8 * 60).kind === 'clear').slice(0, 3)
    const lines = clearDays.map(day => interact({ ...s, day }, { type: 'settler', id: settler }))
    expect(lines.some(line => line.includes(phrase))).toBe(true)
  }
})

it('rotates settler Ark restoration reactions into epilogue dialogue without replacing weather reactions', () => {
  const cases = [
    ['mira', 'fabricator', 'steadier rhythm', 0],
    ['tobin', 'hydroponics', 'green racks', 1],
    ['ila', 'medbay', 'clean light', 2],
  ] as const
  for (const [settler, project, phrase, index] of cases) {
    const s = newState()
    s.story = 'epilogue'
    s.time = 8 * 60
    s.caravan.arrived = true
    s.caravan.requests[settler] = 'done'
    const clearDays = Array.from({ length: 30 }, (_, i) => i + 1).filter(day => weatherAt('flats', day, 8 * 60).kind === 'clear')
    const chapterDay = clearDays.find(day => (day + index) % 2 === 0)!
    const reactionDay = clearDays.find(day => (day + index) % 2 === 1)!
    s.day = reactionDay
    expect(interact(s, { type: 'settler', id: settler })).toBe(CARAVAN_SETTLERS[settler].dialogue[4])
    s.arkProjects.push(project)
    expect(interact(s, { type: 'settler', id: settler })).toContain(phrase)
    s.day = chapterDay
    expect(interact(s, { type: 'settler', id: settler })).toBe(CARAVAN_SETTLERS[settler].dialogue[4])
  }

  const rainy = newState()
  rainy.story = 'epilogue'
  rainy.caravan.arrived = true
  rainy.caravan.requests.tobin = 'done'
  rainy.arkProjects.push('hydroponics')
  rainy.day = Array.from({ length: 30 }, (_, i) => i + 1).find(day => weatherAt('flats', day, 8 * 60).kind === 'neon-rain')!
  rainy.time = 8 * 60
  expect(interact(rainy, { type: 'settler', id: 'tobin' })).toBe(CARAVAN_SETTLERS.tobin.rain)
})

it('lets recruited crew react to neon rain shelter routines', () => {
  const s = newState()
  s.crew.kael = 0
  s.day = Array.from({ length: 20 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 8 * 60).kind === 'neon-rain')!
  expect(interact(s, { type: 'crew', id: 'kael' })).toMatch(/rain/i)
  s.day = 8
  expect(interact(s, { type: 'crew', id: 'kael' })).toBe(CREW.kael.dialogue[chapter(s) - 1])
})

it('lets recruited crew react to aurora nights', () => {
  const s = newState()
  s.crew.lyra = 0
  s.time = 22 * 60
  s.day = Array.from({ length: 20 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 22 * 60).kind === 'aurora')!
  expect(interact(s, { type: 'crew', id: 'lyra' })).toMatch(/aurora/i)
})

it('lets settled caravan members react to aurora nights', () => {
  const s = newState()
  s.caravan.arrived = true
  s.caravan.requests.ila = 'done'
  s.time = 22 * 60
  s.day = Array.from({ length: 20 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 22 * 60).kind === 'aurora')!
  expect(interact(s, { type: 'settler', id: 'ila' })).toMatch(/aurora/i)
})

it('lets ember dust expose extra alloy while salvaging', () => {
  const s = newState()
  s.day = Array.from({ length: 20 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 8 * 60).kind === 'ember-dust')!
  const text = interact(s, { type: 'salvage', id: 0 })
  expect(s.inventory.alloy).toBe(WRECKS[0].alloy + 1)
  expect(text).toMatch(/ember dust/i)
  expect(text).toContain(`${WRECKS[0].alloy + 1} Alloy`)
})

it('previews the ember dust salvage bonus in the action label', () => {
  const s = newState()
  s.day = Array.from({ length: 20 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 8 * 60).kind === 'ember-dust')!
  expect(actionLabel(s, { type: 'salvage', id: 0 })).toBe('Salvage wreck · +1 Alloy dust bonus')
  s.day = 8
  expect(actionLabel(s, { type: 'salvage', id: 0 })).toBe('Salvage wreck')
})

it('uses the wreck biome weather for dust salvage bonuses', () => {
  const id = 5
  const zone = zoneAt(WRECKS[id].x, WRECKS[id].y)
  const day = Array.from({ length: 40 }, (_, i) => i + 1)
    .find(candidate => weatherAt('flats', candidate, 8 * 60).kind === 'ember-dust'
      && weatherAt(zone, candidate, 8 * 60).kind !== 'ember-dust')
  expect(day).toBeDefined()
  const s = newState()
  s.day = day!
  interact(s, { type: 'salvage', id })
  expect(s.inventory.alloy).toBe(WRECKS[id].alloy)
})

it('previews tomorrow’s weather in the camp rest action', () => {
  const s = newState()
  s.day = 8
  const forecast = weatherAt('flats', 9, 8 * 60).label.toLowerCase()
  expect(actionLabel(s, { type: 'camp' })).toBe(`Rest until morning · ${forecast} tomorrow`)
})

it('describes the weather after resting until morning', () => {
  const s = newState()
  s.day = 8
  expect(interact(s, { type: 'camp' })).toContain('clear skies')
})

it('records the app version in portable save exports', () => {
  const s = newState()
  const exported = JSON.parse(exportPortableState(s))
  expect(exported.gameVersion).toBe(APP_VERSION)
})

it('restores the previous save slot backup as a reversible swap', () => {
  const map = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => map.get(key),
    setItem: (key: string, value: string) => map.set(key, value),
  })
  try {
    const original = newState()
    original.day = 3
    saveSlot(original, 1)
    expect(hasSlotBackup(1)).toBe(false)
    const imported = newState()
    imported.day = 11
    saveSlot(imported, 1)
    expect(hasSlotBackup(1)).toBe(true)
    expect(restoreSlotBackup(1)?.day).toBe(3)
    expect(loadSlot(1)?.day).toBe(3)
    expect(restoreSlotBackup(1)?.day).toBe(11)
    expect(loadSlot(1)?.day).toBe(11)
  } finally {
    vi.unstubAllGlobals()
  }
})

it('lets settled caravan members react to ember dust', () => {
  const s = newState()
  buildThroughRelay(s)
  s.caravan.arrived = true
  s.caravan.requests.mira = 'done'
  s.day = Array.from({ length: 40 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 8 * 60).kind === 'ember-dust')!
  expect(interact(s, { type: 'settler', id: 'mira' })).toMatch(/dust/i)
})

it('lets recruited crew react to ember dust', () => {
  const s = newState()
  buildThroughRelay(s)
  s.day = Array.from({ length: 40 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 8 * 60).kind === 'ember-dust')!
  expect(interact(s, { type: 'crew', id: 'jax' })).toMatch(/dust/i)
})

describe('Relay phase calibration', () => {
  const dayForWeather = (kind: ReturnType<typeof weatherAt>['kind']) => Array.from({ length: 120 }, (_, i) => i + 1)
    .find(day => weatherAt('flats', day, 22 * 60).kind === kind)!

  it('maps deterministic coming-night weather to the inferable relay phase', () => {
    const s = newState()
    s.day = dayForWeather('neon-rain')
    expect(correctCalibrationPhase(s)).toBe('cyan')
    s.day = dayForWeather('ember-dust')
    expect(correctCalibrationPhase(s)).toBe('amber')
    s.day = dayForWeather('clear')
    expect(correctCalibrationPhase(s)).toBe('violet')
  })

  it('explains wrong calibration without cost and rewards correct calibration once per day', () => {
    const s = newState()
    s.structures.push('relay')
    s.day = dayForWeather('neon-rain')
    const xp = s.xp
    const wrong = interact(s, { type: 'calibrate', id: 'amber' })
    expect(wrong).toContain('drifts')
    expect(wrong).toContain('weather-shaped')
    expect(wrong).not.toContain('Scanner casebook')
    expect(s.xp).toBe(xp)
    expect(s.calibratedDay).toBe(0)
    expect(s.puzzleAttempts['relay-phase']).toBe(1)
    const hinted = interact(s, { type: 'calibrate', id: 'amber' })
    expect(hinted).toContain('Scanner casebook')
    expect(hinted).toContain('rain static')
    expect(s.puzzleAttempts['relay-phase']).toBe(2)
    expect(interact(s, { type: 'calibrate', id: 'amber' })).toContain('Scanner casebook')
    expect(s.puzzleAttempts['relay-phase']).toBe(2)

    const right = interact(s, { type: 'calibrate', id: 'cyan' })
    expect(right).toContain('cyan phase locks')
    expect(s.xp).toBe(xp + 5)
    expect(s.calibratedDay).toBe(s.day)
    expect(interact(s, { type: 'calibrate', id: 'cyan' })).toContain('already calibrated')
    expect(s.xp).toBe(xp + 5)
  })

  it('requires the relay and migrates version 17 saves', () => {
    const s = newState()
    expect(interact(s, { type: 'calibrate', id: 'cyan' })).toContain('Signal Relay')

    const legacy = { ...newState(), saveVersion: 17 } as Partial<State>
    delete legacy.calibratedDay
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.calibratedDay).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('Relay road fast travel', () => {
  it('stays offline before the relay or a second discovered zone', () => {
    const s = newState()
    s.discovered = ['flats', 'ruins']
    expect(interact(s, { type: 'travel' })).toContain('road beacon is offline')
    s.structures.push('relay')
    s.discovered = ['flats']
    expect(interact(s, { type: 'travel' })).toContain('road beacon is offline')
  })

  it('cycles between discovered zones on safe road stops for forty-five minutes', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'coast']
    const time = s.time
    expect(actionLabel(s, { type: 'travel' })).toBe('Travel to Ion Coast · 45m')
    expect(interact(s, { type: 'travel' })).toContain('Ion Coast')
    expect(zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))).toBe('coast')
    expect(canOccupy(s, s.x, s.y)).toBe(true)
    expect(s.time).toBe(time + 45)
    expect(actionLabel(s, { type: 'travel' })).toBe('Travel to Ember Flats · 45m')
    expect(interact(s, { type: 'travel' })).toContain('Ember Flats')
    expect(zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))).toBe('flats')
  })


  it('reduces relay-guided travel to thirty minutes after restoring the shuttle bay', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'coast']
    s.arkProjects.push('shuttleBay')
    const time = s.time
    expect(actionLabel(s, { type: 'travel' })).toBe('Travel to Ion Coast · 30m')
    expect(interact(s, { type: 'travel' })).toContain('30 minutes pass')
    expect(s.time).toBe(time + 30)
  })

  it('uses safe road stops in every sector', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'ruins', 'dunes', 'canopy', 'coast']
    for (const zone of ['ruins', 'dunes', 'canopy', 'coast', 'flats'] as const) {
      expect(interact(s, { type: 'travel' })).toContain(zone === 'flats' ? 'Ember Flats' : zone === 'ruins' ? 'Glassline Ruins' : zone === 'dunes' ? 'Copper Expanse' : zone === 'canopy' ? 'Verdant Vault' : 'Ion Coast')
      expect(zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))).toBe(zone)
      expect(canOccupy(s, s.x, s.y)).toBe(true)
    }
  })

  it('lists direct destinations in sector order without the current zone', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['coast', 'flats', 'ruins']
    expect(travelDestinations(s)).toEqual(['ruins', 'coast'])
    Object.assign(s, world({ x: 73, y: 48 }))
    expect(travelDestinations(s)).toEqual(['flats', 'ruins'])
  })

  it('travels directly to a chosen discovered destination', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'ruins', 'coast']
    const time = s.time
    expect(interact(s, { type: 'travel', zone: 'coast' })).toContain('Ion Coast')
    expect(zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))).toBe('coast')
    expect(canOccupy(s, s.x, s.y)).toBe(true)
    expect(s.time).toBe(time + 45)
  })

  it('lets correct same-day relay calibration shorten route guidance by five minutes', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'coast']
    expect(travelTimeMinutes(s)).toBe(45)
    s.calibratedDay = s.day
    expect(travelTimeMinutes(s)).toBe(40)
    expect(actionLabel(s, { type: 'travel' })).toBe('Travel to Ion Coast · 40m')
    expect(travelRoutePreview(s, 'coast')!.minutes).toBe(40)
    s.arkProjects.push('shuttleBay')
    expect(travelTimeMinutes(s)).toBe(25)
    s.calibratedDay = 0
    expect(travelTimeMinutes(s)).toBe(30)
  })

  it('previews deterministic destination night weather and correct travel time', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'ruins', 'coast']
    s.day = 7
    const preview = travelRoutePreview(s, 'coast')!
    expect(preview).toMatchObject({
      zone: 'coast',
      minutes: 45,
      weather: weatherAt('coast', 8, 22 * 60).kind,
      label: weatherAt('coast', 8, 22 * 60).label,
    })
    expect(travelTimeMinutes(s)).toBe(45)
    s.arkProjects.push('shuttleBay')
    expect(travelRoutePreview(s, 'coast')!.minutes).toBe(30)
    expect(travelTimeMinutes(s)).toBe(30)
  })

  it('previews charted patrol care readiness and active signs by destination', () => {
    const day = Array.from({ length: 90 }, (_, i) => i + 1).find(value => grandPatternNight(value))!
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'canopy', 'coast']
    s.day = day
    s.time = 22 * 60
    s.sites.rootvault = 'recovered'
    s.sites.sporeloom = 'charted'
    s.sites.reefpost = 'charted'
    s.sites.tidewell = 'charted'
    s.frontierCare.tidewell = day

    const canopy = travelRoutePreview(s, 'canopy')!
    expect(canopy.careReady).toBe(2)
    expect(canopy.careActive).toBe(2)
    const coast = travelRoutePreview(s, 'coast')!
    expect(coast.careReady).toBe(1)
    expect(coast.careActive).toBe(1)
    expect(zoneCarePatrol(s, 'coast').ready).toEqual(['reefpost'])
  })

  it('projects patrol previews to arrival time rather than departure time', () => {
    const day = Array.from({ length: 90 }, (_, i) => i + 1).find(value => grandPatternNight(value))!
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'dunes', 'coast']
    s.day = day
    s.time = 18.8 * 60
    s.sites.reefpost = 'charted'
    const coast = travelRoutePreview(s, 'coast')!
    expect(coast.careActive).toBe(1)

    s.time = 11.5 * 60
    s.sites.solarspur = 'charted'
    expect(careSynergyKind(s, 'solarspur')).toBe('dawn')
    const dunes = travelRoutePreview(s, 'dunes')!
    expect(dunes.careReady).toBe(1)
    expect(dunes.careActive).toBe(0)
  })

  it('derives open clue-cache opportunities without base or recovered caches', () => {
    const s = newState()
    s.day = 2
    s.time = 8 * 60
    s.sites.heliograph = 'charted'
    s.sites.lantern = 'charted'
    expect(zoneCacheOpportunities(s, 'dunes')).toEqual(['heliograph'])
    expect(zoneCacheOpportunities(s, 'flats')).toEqual([])

    s.time = 13 * 60
    expect(zoneCacheOpportunities(s, 'dunes')).toEqual([])
    s.time = 8 * 60
    s.sites.heliograph = 'recovered'
    expect(zoneCacheOpportunities(s, 'dunes')).toEqual([])
    delete s.sites.heliograph
    expect(zoneCacheOpportunities(s, 'dunes')).toEqual([])
  })

  it('projects open clue-cache opportunities to route arrival time', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'dunes']
    s.day = 2
    s.time = 11.2 * 60
    s.sites.heliograph = 'charted'
    expect(travelRoutePreview(s, 'dunes')!.cacheOpen).toBe(1)

    s.time = 11.3 * 60
    expect(cacheLockOpen(s, 'heliograph')).toBe(true)
    expect(travelRoutePreview(s, 'dunes')!.cacheOpen).toBe(0)

    s.time = 11.2 * 60
    s.sites.heliograph = 'recovered'
    expect(travelRoutePreview(s, 'dunes')!.cacheOpen).toBe(0)
  })

  it('reports active or ready patrol care after travel time advances', () => {
    const day = Array.from({ length: 90 }, (_, i) => i + 1).find(value => grandPatternNight(value))!
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'canopy']
    s.day = day
    s.time = 21.8 * 60
    s.sites.rootvault = 'recovered'
    s.sites.sporeloom = 'charted'
    const message = interact(s, { type: 'travel', zone: 'canopy' })
    expect(message).toContain('Active care signs: Rootvault Greenhouse and Sporeloom Terraces')

    const cacheRoute = newState()
    cacheRoute.structures.push('relay')
    cacheRoute.discovered = ['flats', 'dunes']
    cacheRoute.day = 2
    cacheRoute.time = 11.2 * 60
    cacheRoute.sites.heliograph = 'charted'
    expect(interact(cacheRoute, { type: 'travel', zone: 'dunes' })).toContain('Open cache signs: Dustglass Heliograph')

    const quiet = newState()
    quiet.structures.push('relay')
    quiet.discovered = ['flats', 'canopy']
    quiet.day = day
    quiet.time = 21.8 * 60
    quiet.sites.rootvault = 'recovered'
    quiet.frontierCare.rootvault = day
    expect(interact(quiet, { type: 'travel', zone: 'canopy' })).not.toContain('care')
  })

  it('withholds route previews for offline or unavailable destinations', () => {
    const s = newState()
    s.discovered = ['flats', 'coast']
    expect(travelRoutePreview(s, 'coast')).toBeNull()
    s.structures.push('relay')
    expect(travelRoutePreview(s, 'flats')).toBeNull()
    expect(travelRoutePreview(s, 'dunes')).toBeNull()
  })

  it('rejects direct routes to undiscovered or current zones without moving', () => {
    const s = newState()
    s.structures.push('relay')
    s.discovered = ['flats', 'ruins']
    const start = { x: s.x, y: s.y, time: s.time }
    expect(interact(s, { type: 'travel', zone: 'coast' })).toContain('cannot chart that route')
    expect(interact(s, { type: 'travel', zone: 'flats' })).toContain('cannot chart that route')
    expect({ x: s.x, y: s.y, time: s.time }).toEqual(start)
  })
})


describe('Colony decorations', () => {
  it('keeps decoration plots unavailable before the caravan arrives', () => {
    const s = newState()
    expect(targets(s).some(target => target.type === 'decorate')).toBe(false)
    expect(interact(s, { type: 'decorate', id: 'waylights' })).toContain('caravan has not reached')
  })

  it('offers walkable decoration plots once the caravan arrives', () => {
    const s = newState()
    s.caravan.arrived = true
    for (const id of decorationOrder) {
      expect(targets(s)).toContainEqual({ type: 'decorate', id, x: DECORATIONS[id].x, y: DECORATIONS[id].y })
      const point = world(DECORATIONS[id])
      expect(walkable(DECORATIONS[id].x, DECORATIONS[id].y)).toBe(true)
      expect(canOccupy(s, point.x, point.y)).toBe(true)
    }
  })

  it('places a decoration once, charges its cost and keeps it inspectable', () => {
    const s = newState()
    s.caravan.arrived = true
    s.inventory.alloy = 2
    s.inventory.circuit = 2
    const xp = s.xp
    expect(actionLabel(s, { type: 'decorate', id: 'waylights' })).toBe('Place Waylight string · 1 Alloy + 1 Circuit')
    const feedback = vi.fn()
    expect(interact(s, { type: 'decorate', id: 'waylights' }, feedback)).toContain('Waylight string placed')
    expect(feedback).toHaveBeenCalledWith('decorate')
    expect(s.decorations).toEqual(['waylights'])
    expect(s.inventory.alloy).toBe(1)
    expect(s.inventory.circuit).toBe(1)
    expect(s.xp).toBe(xp + 20)
    expect(targets(s)).toContainEqual({ type: 'decorate', id: 'waylights', x: DECORATIONS.waylights.x, y: DECORATIONS.waylights.y })
    const beforeXp = s.xp
    const memory = interact(s, { type: 'decorate', id: 'waylights' })
    expect(memory).toContain('caravan brakes cooled')
    expect(memory).not.toContain('placed')
    expect(interact(s, { type: 'decorate', id: 'waylights' })).toBe(memory)
    expect(s.xp).toBe(beforeXp)
    expect(canOccupy(s, world(DECORATIONS.waylights).x, world(DECORATIONS.waylights).y)).toBe(true)
  })


  it('unlocks persistent decoration palette previews in a comfortable colony', () => {
    const s = newState()
    s.caravan.arrived = true
    s.structures.push('habitat', 'condenser', 'greenhouse')
    s.decorations.push('waylights')
    expect(colonyVitals(s).comfort).toBeGreaterThanOrEqual(4)
    expect(actionLabel(s, { type: 'decorate', id: 'waylights' })).toBe('Restyle Waylight string · Tide')

    const first = interact(s, { type: 'decorate', id: 'waylights' })
    expect(first).toContain('Palette preview: Tide')
    expect(first).toContain('caravan brakes cooled')
    expect(s.decorationVariants.waylights).toBe('tide')
    expect(actionLabel(s, { type: 'decorate', id: 'waylights' })).toBe('Restyle Waylight string · Bloom')

    interact(s, { type: 'decorate', id: 'waylights' })
    expect(s.decorationVariants.waylights).toBe('bloom')
    expect(actionLabel(s, { type: 'decorate', id: 'waylights' })).toBe('Restyle Waylight string · Ember')
    interact(s, { type: 'decorate', id: 'waylights' })
    expect(s.decorationVariants.waylights).toBeUndefined()

    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      s.decorationVariants.waylights = 'tide'
      save(s)
      expect(load()?.decorationVariants.waylights).toBe('tide')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('cycles palette previews on second-wave decorations without bespoke state', () => {
    const s = newState()
    s.caravan.arrived = true
    s.structures.push('habitat', 'condenser', 'greenhouse')
    s.decorations.push('tideGlassLantern')
    expect(actionLabel(s, { type: 'decorate', id: 'tideGlassLantern' })).toBe('Restyle Tide-glass lantern · Tide')
    interact(s, { type: 'decorate', id: 'tideGlassLantern' })
    expect(s.decorationVariants.tideGlassLantern).toBe('tide')
  })

  it('keeps placed decorations inspectable without palette controls below high comfort', () => {
    const s = newState()
    s.caravan.arrived = true
    s.decorations.push('waylights')
    expect(colonyVitals(s).comfort).toBeLessThan(4)
    expect(actionLabel(s, { type: 'decorate', id: 'waylights' })).toBe('Waylight string · placed')
    const memory = interact(s, { type: 'decorate', id: 'waylights' })
    expect(memory).toContain('caravan brakes cooled')
    expect(memory).not.toContain('Palette preview:')
    expect(memory).toContain('Comfortable or Thriving colonies unlock palette previews')
    expect(s.decorationVariants.waylights).toBeUndefined()
  })

  it('migrates version 12 saves with empty decoration variants', () => {
    const legacy = { ...newState(), saveVersion: 12 } as Partial<State>
    delete legacy.decorationVariants
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.decorationVariants).toEqual({})
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('gives every decoration a distinct inspectable memory vignette', () => {
    const memories = decorationOrder.map(id => DECORATIONS[id].memory)
    expect(new Set(memories).size).toBe(decorationOrder.length)
    for (const memory of memories) expect(memory.length).toBeGreaterThan(60)
  })


  it('defines the second wave of distinct cosmetic plots in the colony square', () => {
    expect(decorationOrder).toEqual(['waylights', 'memorialPlanter', 'signalBanner', 'memoryBench', 'beaconWindchime', 'arkMemoryArch', 'seedTapestry', 'tideGlassLantern'])
    expect(DECORATIONS.memoryBench).toMatchObject({ x: 44, y: 34, cost: { crop: 1, alloy: 1 } })
    expect(DECORATIONS.beaconWindchime).toMatchObject({ x: 47, y: 28, cost: { alloy: 1, circuit: 1 } })
    expect(DECORATIONS.memoryBench.name).not.toBe(DECORATIONS.beaconWindchime.name)
    expect(DECORATIONS.arkMemoryArch).toMatchObject({ name: 'Ark memory arch', x: 45, y: 27, cost: { alloy: 1, circuit: 1 } })
    expect(DECORATIONS.seedTapestry).toMatchObject({ name: 'Seed tapestry', x: 52, y: 35, cost: { crop: 1, emberRoot: 1 } })
    expect(DECORATIONS.tideGlassLantern).toMatchObject({ name: 'Tide-glass lantern', x: 43, y: 31, cost: { alloy: 1, crop: 1 } })
    expect(new Set(decorationOrder.map(id => DECORATIONS[id].name)).size).toBe(8)
  })

  it('accepts second-wave decorations in validated saves while rejecting unknown ids', () => {
    const s = newState()
    s.caravan.arrived = true
    s.decorations.push('arkMemoryArch', 'seedTapestry', 'tideGlassLantern')
    s.decorationVariants.arkMemoryArch = 'tide'
    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      save(s)
      const restored = load()!
      expect(restored.decorations).toEqual(['arkMemoryArch', 'seedTapestry', 'tideGlassLantern'])
      expect(restored.decorationVariants.arkMemoryArch).toBe('tide')
      const corrupt = JSON.parse(storage.get(SAVE_KEY)!)
      corrupt.decorations.push('not-a-decoration')
      storage.set(SAVE_KEY, JSON.stringify(corrupt))
      expect(load()).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects decoration placement without materials', () => {
    const s = newState()
    s.caravan.arrived = true
    expect(interact(s, { type: 'decorate', id: 'signalBanner' })).toContain('Still needed')
    expect(s.decorations).toEqual([])
  })

  it('migrates legacy saves with an empty decoration collection', () => {
    const legacy = { ...newState(), saveVersion: 10 } as Partial<State>
    delete legacy.decorations
    const map = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => map.get(key),
      setItem: (key: string, value: string) => map.set(key, value),
    })
    map.set(SAVE_KEY, JSON.stringify(legacy))
    try {
      const restored = load()!
      expect(restored.saveVersion).toBe(SAVE_VERSION)
      expect(restored.decorations).toEqual([])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
