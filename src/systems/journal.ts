import { activeSideQuest, unlockedChronicles } from '../data/chronicles'
import { SHORE_STATION, WALL_COPY_STATION, shoreProgress, wallCopyProgress } from './shoreSurvey'
import { CARAVAN_SETTLERS, caravanOrder } from '../data/caravan'
import { CREW, DECORATIONS, crewOrder, decorationOrder, structureOrder } from '../data/colony'
import { FRONTIER_CARE, SITES, frontierCareSiteIds, siteIds } from '../data/expedition'
import { ARK_PROJECTS, CHAPTERS, FIRST_JOURNAL, GALLEY, NIGHT_LINE, SLEDS, arkProjectOrder } from '../data/story'
import { ZONES } from '../data/world'
import type { Zone } from '../data/world'
import { settlerArkShift } from './schedules'
import {
  TILE, actionLabel, arkReflectionUnlocked, buildCost, cacheLockOpen, carbonCopyLead, careSynergyKind, caravanArrived, chapter as storyChapter,
  constructionEnergy, rowedRecorded, formatCost, frontierCareReadyIn, frontierNetworkActive, frontierNetworkResonance, frontierSynergySiteIds,
  frontierTriadSiteIds, fullNetworkResonance, galleyOpen, grandPatternNight, lastLightLead, nightLineChoice, nightLineOpen, objective, sledsOpen, storyTarget, structureDisplayName,
} from './state'
import type { Point, State } from './state'

export type JournalKind = 'journal' | 'chapter' | 'sector' | 'site' | 'colony' | 'clue'
export const journalFilters = ['all', 'journal', 'chapter', 'sector', 'site', 'colony', 'clue'] as const
export type JournalFilter = typeof journalFilters[number]

export type JournalEntry = {
  id: string
  kind: JournalKind
  title: string
  meta: string
  body: string
}

export const sectorOrder: readonly Zone[] = Object.keys(ZONES) as Zone[]

export type EpilogueNextStop = {
  category: 'ark' | 'caravan' | 'site' | 'campfire'
  title: string
  meta: string
  body: string
}

export function epilogueNextStop(s: State): EpilogueNextStop | null {
  if (s.story !== 'epilogue') return null

  const nextArk = arkProjectOrder.find(id => !s.arkProjects.includes(id))
  if (nextArk) {
    const project = ARK_PROJECTS[nextArk]
    return {
      category: 'ark',
      title: `Next stop · ${project.label}`,
      meta: 'Epilogue · Ark restoration',
      body: `${project.effect}. Board the Ark on Ion Coast when you have the materials ready.`,
    }
  }

  if (caravanArrived(s)) {
    const nextSettler = caravanOrder.find(id => s.caravan.requests[id] !== 'done')
    if (nextSettler) {
      const settler = CARAVAN_SETTLERS[nextSettler]
      const shift = settlerArkShift(nextSettler, s.time, s.day, s.arkProjects)
      const location = shift === 'outbound' ? 'heading to Ark hydroponics on Ion Coast'
        : shift === 'work' ? 'at Ark hydroponics on Ion Coast'
        : shift === 'returning' ? 'returning to camp in Ember Flats'
        : undefined
      return {
        category: 'caravan',
        title: `Next stop · ${settler.name}`,
        meta: shift === 'outbound' || shift === 'work' ? 'Epilogue · Ion Coast' : 'Epilogue · Caravan camp',
        body: location
          ? `${settler.name} is ${location}. Bring ${settler.request.label}.`
          : `${settler.name} (${settler.role}) is waiting in Ember Flats for ${settler.request.label}.`,
      }
    }
  }

  const openSite = siteIds.find(id => s.sites[id] === 'charted' && cacheLockOpen(s, id))
  const chartedSite = openSite ?? siteIds.find(id => s.sites[id] === 'charted')
  if (chartedSite) {
    const site = SITES[chartedSite]
    return {
      category: 'site',
      title: `Next stop · ${site.name}`,
      meta: `Epilogue · ${ZONES[site.zone].name}`,
      body: openSite
        ? `The field record for ${site.name} is charted, and its supply cache is still waiting in ${ZONES[site.zone].name}.`
        : `The supply cache at ${site.name} is locked. Check its field record for a clue before heading out.`,
    }
  }

  const unchartedSite = siteIds.find(id => !s.sites[id])
  if (unchartedSite) {
    const site = SITES[unchartedSite]
    return {
      category: 'site',
      title: `Next stop · ${site.name}`,
      meta: `Epilogue · ${ZONES[site.zone].name}`,
      body: `An uncharted frontier landmark remains in ${ZONES[site.zone].name}. Follow the sector map to locate its field record.`,
    }
  }

  return {
    category: 'campfire',
    title: 'Next stop · Ember Flats campfire',
    meta: 'Epilogue · Quiet return',
    body: 'Every Ark restoration project, caravan promise and frontier site is complete. Return to the lantern campfire in Ember Flats whenever you want a quiet evening with the colony.',
  }
}

function mapBearing(s: State, goal: Point) {
  // This is a bearing to the map marker, not a path through obstacles or a door.
  const dx = goal.x - Math.floor(s.x / TILE)
  const dy = goal.y - Math.floor(s.y / TILE)
  const tiles = (n: number) => Math.abs(n) === 1 ? '1 tile' : Math.abs(n) + ' tiles'
  return [
    dx && tiles(dx) + (dx > 0 ? ' east' : ' west'),
    dy && tiles(dy) + (dy > 0 ? ' south' : ' north'),
  ].filter(Boolean).join(', ') || 'on your tile'
}

function firstSignalStop(s: State): JournalEntry | undefined {
  if (s.story !== 'landing' || s.crew.kael === undefined) return
  const goal = storyTarget(s)
  if (!goal) return

  const name = goal.type === 'crew' ? CREW[goal.id].name
    : goal.type === 'salvage' ? 'Salvage wreck'
    : goal.type === 'camp' ? 'Lantern camp'
    : structureDisplayName(goal.type === 'build' ? goal.id : 'relay')
  const detail = goal.type === 'build' ? ` Cost: ${formatCost(buildCost(s, goal.id))} and ${constructionEnergy(s)} energy.`
    : goal.type === 'activate' ? ` Stand outside on the west side and choose “${actionLabel(s, goal)}”.`
    : ''
  const crew = crewOrder.filter(id => s.crew[id] !== undefined).length
  const built = structureOrder.filter(id => s.structures.includes(id)).length
  return {
    id: 'first-signal-next-stop',
    kind: 'journal',
    title: `Next stop · ${name}`,
    meta: `Crew ${crew}/${crewOrder.length} · Built ${built}/${structureOrder.length}`,
    body: `${objective(s)}${detail} Gold marker: ${mapBearing(s, goal)}.`,
  }
}

function galleyEntry(s: State): JournalEntry {
  const status = s.caravan.requests.tobin
  const door = mapBearing(s, { x: GALLEY.x, y: GALLEY.y + 1 })
  const hint = status === 'done' ? 'Ring the dinner bell on the right, then join Nova at the table.'
    : (status ? '' : 'Accept the job on the middle radio. ') + 'Fit 1 Circuit on the left. ' +
      (s.inventory.circuit ? 'You have one.' : s.sites.tide === 'recovered' ? 'Bring one from camp.'
        : s.sites.tide ? 'Check Tidemark’s locker southeast of the post.' : 'Try the tide recorder at Tidemark, south of the Ark.')
  let body = `Tobin saved Nova a seat in his Ion Coast galley. Door: ${door}. ${hint}`
  if (status === 'done' && sledsOpen(s) && rowedRecorded(s) && s.sites.mirrorbell !== 'recovered') {
    const charted = s.sites.mirrorbell === 'charted'
    const target = charted ? SITES.mirrorbell.cache : SITES.mirrorbell.log
    body = `Galley door: ${door}. Ring for Nova, then join her at the table. Mirrorbell ${charted ? 'cache' : 'card'}: ${mapBearing(s, target)}. Ring at the cache with Jax and 1 Lumenleaf. Opens 17:00, closes 19:30.`
  }
  return {
    id: 'galley', kind: 'journal', title: 'The Ringer Eats First · Tobin Vale', meta: 'Ch. 05 · Optional',
    body,
  }
}

function watchroomEntry(s: State): JournalEntry {
  const nine = SITES.waystationnine
  const body = !s.logDays.burnedwaystation
    ? `Mira: “What did the third keeper charge for a night under her roof?” Read the scorched tally in the Copper Expanse: ${mapBearing(s, SITES.burnedwaystation.log)}.`
    : !s.logDays.waystationnine
      ? `Mira: “She burned the roof for them.” Read the clock card outside Waystation Nine: ${mapBearing(s, nine.log)}. No need to open the locker.`
      : `Waystation Nine’s south door: ${mapBearing(s, { x: nine.x, y: nine.y + 1 })}. Enter and use the middle radio to guide Pell. Night watch: 19:30 to 05:30. You can wait inside.`
  return { id: 'keep-door', kind: 'journal', title: 'Keep the Door · Mira Sen', meta: 'Optional', body }
}

function rowedEntry(s: State): JournalEntry {
  const recorded = sledsOpen(s) && rowedRecorded(s)
  let body: string
  if (!s.sites.tide) body = `Three knocks on Mira’s radio. Play the tide recorder at Tidemark, south of the Ark: ${mapBearing(s, SITES.tide.log)}.`
  else if (s.sites.tide !== 'recovered') body = `Find the crew list under the tide tables in Tidemark’s mooring locker: ${mapBearing(s, SITES.tide.cache)}.`
  else if (!sledsOpen(s)) body = `Nine names struck from the roll. Read the Fogwhistle tuning card: ${mapBearing(s, SITES.fogwhistle.log)}. The valve can stay locked.`
  else if (recorded) body = 'Mira has crossed out DESERTERS. Beside each of the nine names: “Tell them we rowed.” The land sleds still run south of the Fogwhistle.'
  else {
    const berth = SITES.fleetanchorage.log, oar = SITES.longboat.log
    const clue = s.logDays.fleetanchorage ? `Find the Longboat record: ${mapBearing(s, oar)}.`
      : s.logDays.longboat ? `Find the berth board: ${mapBearing(s, berth)}.`
        : `Find both records. Anchorage: ${mapBearing(s, berth)}. Longboat: ${mapBearing(s, oar)}.`
    body = `${clue} One-way sleds: lamp (${mapBearing(s, SLEDS.fleetanchorage)}) to Anchorage, ${SLEDS.fleetanchorage.minutes} min. Oar 4 east of lamp to Longboat, ${SLEDS.longboat.minutes} min. Arrive before midnight.`
  }
  return { id: 'rowed', kind: 'journal', title: 'Tell Them We Rowed · Mira Sen', meta: recorded ? 'Recorded' : 'Optional', body }
}

function wallCopyEntry(s: State): JournalEntry | undefined {
  const progress = wallCopyProgress(s)
  if (!progress) return
  const isSurvey = progress.startsWith('survey-')
  const name = isSurvey ? 'Survey Copy' : 'Keeper’s Note'
  const recorded = progress === 'survey-filed' || progress === 'keeper-filed'
  let body: string
  if (progress === 'unstarted') body = `Renn’s bench: ${mapBearing(s, SHORE_STATION.keeper)}. Ask what the survey left blank.`
  else if (progress === 'invited') body = 'Walk along the north side of the Wall. Read the green standard and inspect the east tip.'
  else if (progress === 'standard-read') body = `Follow the north side to the east tip: ${mapBearing(s, WALL_COPY_STATION.east)}.`
  else if (progress === 'growth-read') body = `Find the green standard on the north side: ${mapBearing(s, WALL_COPY_STATION.standard)}.`
  else if (progress === 'compared') body = 'Draft a Survey Copy at the green standard or a Keeper’s Note at the east tip. Neither is filed there.'
  else if (recorded) body = isSurvey
    ? 'Filed: Survey Copy. The public sheet fixes a reference point. Recheck it from the north side of the green standard.'
    : 'Filed: Keeper’s Note. The public sheet leaves the shoots unmarked. The keeper’s margin is at the east tip.'
  else {
    const bench = mapBearing(s, SHORE_STATION.keeper)
    const action = progress.endsWith('-preview') ? 'File' : 'Preview'
    body = `Unfiled: ${name}. ${action} at Renn’s bench (${bench}), or change drafts at the ${isSurvey ? 'east tip' : 'green standard'}.`
  }
  return { id: 'wall-copy', kind: 'journal', title: 'The Other Side of the Line', meta: recorded ? 'Recorded · Ion Coast' : 'Optional · Ion Coast', body }
}

export function journalEntries(s: State): JournalEntry[] {
  const entries: JournalEntry[] = [{
    id: 'opening',
    kind: 'journal',
    title: 'Warden’s journal',
    meta: 'Day 1 · Ember Flats',
    body: FIRST_JOURNAL,
  }]

  const survey = shoreProgress(s)
  if (survey) {
    const found = [1, 2, 4].filter(bit => survey.marks & bit).length
    const body = survey.stage === 'survey'
      ? found === 3 ? 'All three marks agree about the slipped bracket. Use the turn handle west of Renn’s bench, then check the line at the bench.'
        : `${found} of 3 marks. Sight the stone cut north of the lean, the witness nail south of it, and the bolted gauge down the shore.`
      : survey.stage === 'aligned' ? 'The sight is true. Ask Renn to open the Public Footway around Smith’s Lean; the old route stays open.'
      : survey.stage === 'open' ? 'Plant the through sign halfway along the Public Footway. Enter from its north end: the old path is still there.'
      : survey.stage === 'signed' ? 'The through sign is fixed. Step onto dry shore and sign off at the south landing.'
      : 'The slate is corrected. The Ion Coast Public Footway around Smith’s Lean is open in both directions.'
    entries.push({ id: 'honest-marker', kind: 'journal', title: 'An Honest Marker · Renn Marr', meta: survey.stage === 'done' ? 'Recorded · Ion Coast' : 'Optional · Ion Coast', body })
  }

  const wallCopy = wallCopyEntry(s)
  if (wallCopy) entries.push(wallCopy)

  const firstSignal = firstSignalStop(s)
  if (firstSignal) entries.push(firstSignal)

  const lead = lastLightLead(s)
  if (lead) {
    const bearing = lead.point ? ` From here: ${mapBearing(s, lead.point)}.` : ''
    entries.push({
      id: 'last-light', kind: 'journal', title: `The 04:12 · ${lead.name}`,
      meta: lead.point ? 'Ch. 02 · Optional' : 'Ch. 02 · Return',
      body: `${lead.hint}${bearing} ${objective(s)}`,
    })
  }

  const copy = carbonCopyLead(s)
  if (copy) {
    const alternative = storyTarget(s)?.type === 'camp' ? objective(s) : 'Or use the Signal Relay at camp.'
    entries.push({
      id: 'carbon-copy', kind: 'journal', title: `The Carbon Copy · ${copy.name}`, meta: 'Ch. 03 · Optional',
      body: `${copy.hint} From here: ${mapBearing(s, copy.point)}. ${alternative}`,
    })
  }

  if (nightLineOpen(s)) {
    const route = s.tunedDay === s.day ? '' : ` Atlas flag: west reel, ${mapBearing(s, NIGHT_LINE.reel)}. From there walk 4 south, then 4 east to the horn. Or go straight to Jax.`
    entries.push({
      id: 'night-line', kind: 'journal', title: 'The Night Line · Ila Ren', meta: 'Ch. 04 · Optional',
      body: `Ila hears her mother counting. ${nightLineChoice(s)}${route}`,
    })
  }

  if (galleyOpen(s) && s.story !== 'epilogue') entries.push(galleyEntry(s))

  const completedThrough = s.story === 'epilogue' ? storyChapter(s) : storyChapter(s) - 1
  for (const id of [1, 2, 3, 4, 5].filter(id => id <= completedThrough) as Array<keyof typeof CHAPTERS>) {
    const chapter = CHAPTERS[id]
    entries.push({
      id: `chapter-${id}`,
      kind: 'chapter',
      title: `Chapter ${chapter.number} · ${chapter.name}`,
      meta: 'Main story complete',
      body: chapter.ending,
    })
  }

  const nextStop = epilogueNextStop(s)
  if (nextStop) {
    entries.push({
      id: 'epilogue-next-stop',
      kind: 'journal',
      title: nextStop.title,
      meta: nextStop.meta,
      body: nextStop.body,
    })
  }

  if (nextStop) entries.push(galleyEntry(s), rowedEntry(s))
  if (nextStop && (s.sites.burnedwaystation || s.sites.waystationnine || (sledsOpen(s) && rowedRecorded(s)))) {
    entries.push(watchroomEntry(s))
  }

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


  if (s.structures.includes('relay') && s.scannedDay) {
    entries.push({
      id: 'clue-relay-phase',
      kind: 'clue',
      title: 'Relay phase signs',
      meta: 'Scanner casebook',
      body: 'Rain static pulls the relay needle toward the cyan contact. Dust drag points to amber. Clear or charged night air leaves the violet contact ringing cleanest.',
    })
  }

  if (s.structures.includes('greenhouse') && s.scannedDay) {
    entries.push({
      id: 'clue-greenhouse-pairing',
      kind: 'clue',
      title: 'Crop weather pairings',
      meta: 'Scanner casebook',
      body: `Emberseed answers ember-dust static when planted in warmed glass. Lumenleaf instead keeps a rain charge when watered during neon rain. Each correct pairing adds one bounded bonus; ordinary weather keeps the normal harvest. Emberroot pairing: ${s.nurseryPaired ? 'active' : 'inactive'}. Lumenleaf pairing: ${s.plotPaired ? 'active' : 'inactive'}.`,
    })
  }

  const cacheClues = {
    solarspur: 'The striped service pallet follows the eastern array panels. Open it with first light, after the panels wake and before the charge disperses.',
    signalhive: 'The violet repeater cache trusts a living settlement relay, but only while the relay phase is correctly calibrated for the same day.',
    rootvault: 'The cache answer is sequence, not force: clear the old irrigation arch first, then return to the buried cuttings southwest of it.',
    sporeloom: 'The moss basket opens its seed valves only while neon rain reaches the Verdant canopy; dry weather keeps it furled.',
    reefpost: 'The locker belongs to the green flashes under the southern shelf. They are visible in darkness, not daylight.',
    tidewell: 'The receiver lens reads only a charged sky. An aurora is enough, and rare stormglass writes the pattern even more clearly.',
    heliograph: 'The mirror drawer reads only first light crossing ember dust. Clear dawn shows nothing, and afternoon glare blinds the pattern.',
    bloomvault: 'The cipher listens for two living crop charges at once: a dust-paired Emberroot still growing in the nursery and a rain-paired Lumenleaf still growing in the colony bed. Harvest either one and the pattern collapses.',
    terminus: 'The platform drawer listens for the hum of the rails. A maglev ride powers the line for the rest of the day. A master station keeps the pilot signal lit.',
    viaduct: 'The inspection shaft under the Hollow Viaduct was never visible from the ground. Only a moving capsule window reads the service markings stamped across its face.',
    eastreach: 'The crew only ever opened the Eastreach crate when the buffer-stop lamp was lit against the dark: a narrow dusk window before the last lamps went out.',
    tidepools: 'A hundred shell mirrors hide the right one. The mirror ledger kept elsewhere names which shell in which pool — the ledger, not the pools, holds the answer.',
    mirrorcrag: 'Every mirror on the crag tilts at a different hour, but at true midday they agree together for a few hours — the lectern pattern only resolves in that overlap.',
    wainwright: 'The strongbox opens only for a trader running the circuit proper: a due day of the caravan count and fresh goods in the pack together—proof of work, not promises.',
    milepost: 'The brass calendar drum never stopped counting the old caravan circuit: the grate unlatches only on a due day—every seventh day of the count, starting the third.',
    keepermark: 'The vault latch reads blood, not bone: it opens only for a keeper’s kin walking beside you. The colony knows the vaultkeeper’s line better than the dunes do.',
    switchtower: 'The interlock cabinet believes the drilled reading order, not force: the terminus departure slate first, the switchkeeper’s card second. Memory was the only key the switch crews trusted.',
    tithehouse: 'The tollkeepers never counted coin. Their resin lock reads what you carry, not what you promise: fresh glowseed and lumenleaf together in the pack, and the tithe takes nothing.',
    tollgate: 'The east road was never free. The verdigris scale wants two alloy carried in the pack—exact, and forfeit. The gate keeps what you pay; the strongbox pays back what the road owed.',
    tidesap: 'The resin-tappers never used locks at all—sap does the work, and sap cannot be hurried. The seal begins to cure the day you first read the notice; three dawns must cross the water before it will know you.',
    sumplight: 'The dive crews swore by weather no lamp could counterfeit. Their locker opens only when rain is on the water after dark—neon-rain nights on the coast, while the rain is falling.',
    gloamlamp: 'The lamp-lighters lit the anchorage only at gloaming, when the water first reads as glass. The lamp reads the oil you carry: living lumenleaf in the pack at dusk—noon burns the reading off, midnight is too dark to read at all.',
    caravanrest: 'The trail wardens lit the wheeltop shrine not for the dark but for the count: dusk on a caravan due day, when the drum and the folding light agree. Noon caravans read nothing; midnight counts nothing.',
    countinghouse: 'The saltern weighed its harvest in caravan weeks because no other calendar survived the retreat. The counting house door reads the drum\'s due days—and opens only for a counter who keeps counts of their own. Lyra keeps the count.',
    pumphouse: 'The tide pumps were crewed only at first light, when the brine lay calmest—and the brake sets hard an hour past dawn. The flywheel is no landsman\'s machine: bring a mechanic who knows brine-crusted bearings. Kael knows.',
    verdantwall: 'The wall does not open for strength, nor weather, nor any single key. It opens for proof the land is read and kept: the count kept at the counting house, the brake freed at the pump house, the lamp lit at the caravaner\'s rest.',
    seedstock: 'The seed vault answers the way all nursery things answer—it knows its own: a living glowseed carried by hands that raise living things.',
    strandwarden: 'The stores hatch knows a keeper: a drum day, and a provision ration carried for the watch. Come empty or early, and you are weather, not watch.',
    stormglassspine: 'The conductor crews bottled the rarest weather. The charge vault drinks lightning, not lamplight: it opens only while stormglass is in the sky over the coast—green fire, no lesser weather. Sign first, then the vault trusts you.',
    riggersroost: 'The shore riggers trusted rope, not metal: the winch brake only holds wet—rain on the water swells it true. And no winch answers a landsman\'s hand: bring a rigger who knows the hitch. Jax knows.',
    canopylattice: 'The first wardens grew a receiver lattice into the vault trees, and it hears only a relay in tune. Calibrate the signal relay—the hollow opens while that day\'s tuning holds. Drift is drift; yesterday does not count.',
    duewaterbell: 'The tide-caravans kept the same count as the road. The bell opens only when the two counts cross: rain on the water on a due day of the caravan count—every seventh day from the third. The drum and the rain must agree.',
    auroralmirror: 'The survey teams built a mirror array to catch the sky\'s rarest lantern. The charge cell drinks aurora and nothing else—wait for the green-cold curtains, or the mirrors stay dead.',
    sunkendome: 'The first cultivation dome sleeps under its own escaped trees. The resin drinks only in the rain and reads what you carry—a living glowseed is the vault\'s own blood, and the nursery answers blood.',
    drainagepans: 'The saltern crews harvested the sea\'s retreat in evaporation pans. The final harvest waits salt-cured in the sluice crib—no lock but distance, banked against a tide that finished arguing.',
    lightstair: 'The light never once went out on my watch. The lamp stores wait at the top of the stair for the watch that finally comes—no lock but the climb and the keeping.',
    prismshelf: 'The prisms drink only sky-fire, and they tune only toward living things. Three offerings, one night: the aurora overhead, a living glowseed, and one alloy weight—the sky does the work, the seed aims it, the weight pays for the remembering.',
    dawnlighter: 'The lamp is not lit by hand, but by agreement: the drum counting a due day, neon rain on the shore, and first light—caravan morning, rain-dark, first light. The old lamps did not burn for the lazy, the early, or the dry.',
    glasswright: 'Glass reads what the blower carries. Dead hands make dead glass—the furnace opens for life and wire carried together: a living glowseed, because glass is only frozen light, and a wound circuit, because the tuning wire is the furnace\'s own child come home.',
    wardsmith: 'The anvil reads three things or nothing: the hour—dusk, when the true metal was poured; the price—one alloy weight for the forge\'s keeping; and the craft—one wound circuit carried, because the tuning wire was the smith\'s own child.',
    stormcount: 'The pillar opens when three counts agree: the drum\'s count—a due day; the sky\'s count—ember-dust blowing; and the traveler\'s count—one waxed ration carried, because no count was ever taken on an empty stomach.',
    emberward: 'The stone opens when the need is proven three ways: the storm—ember-dust blowing, because insurance is only owed in weather; the hour—dusk, when the caravans counted their losses; and the premium—one alloy weight, because a promise without a price is only a wish.',
    pilgrimcache: 'The cache opens for no storm, no drum, no hour and no price—only for empty hands, for the traveler who arrives carrying nothing but the walking. The walking was the wealth. It still is.',
    pilgrimrest: 'The arriving is not the work; the walking light is—leaving behind everything that makes the road shorter, because the road is the point.',

    wardkeepershollow: 'The paying out is not the work; the never paying is—because the crews who paid the stone learned to read the weather. Insurance is a teacher charging tuition.',

    countersrest: 'The counting is not the work; the standing is—keeping the tally stone dry, the ration unopened, the watch honest, while the desert tries to bury you in arithmetic.',

    smithslean: 'The pour is not the work; the banking is—raking the coals just so, so the dusk fire lights true and the metal pours honest. The waiting was the craft.',


    lamptender: 'The lighting is not the work; the week before is—counting the drum, reading the sky, sleeping in your boots so first light finds you awake.',

    tunersrest: 'The work is the waiting—keeping the fire low, the tea warm, the prism cloth dry. The waiting was never wasted. No lock but the finding.',
    mourninglight: 'A true light is not vengeance. It is the opposite, lit nightly. Sit a while—the names are read, the light is true. No lock but the finding.',
    wrecklight: 'The tower opens only for a reader of rigging, in the rain-dark, when no honest ship would be out—only a rigger can tell a lying light from a true one. Bring Jax when neon-rain falls on the strand after dark.',
    stormwatch: 'The redoubt opens for a watch kept properly: on the drum day, at the dusk turning, carrying living seed for the wall. Three proofs, or no proof at all—due day, dusk, and a glowseed in the pack.',
    bondhouse: 'A bond is two proofs, never one: proof of weight — one alloy held against the bond — and proof of purpose — living cargo in transit. Carry alloy and a living glowseed.',
    scalehouse: 'The scale trusts no ledger but its own beam—weight carried by hands that know machines, and one alloy of due, exact. Bring a keeper of machines, carrying alloy.',
    duneanchor: 'The stone reads only weather and weight. When the ember-dust blows and the crew pays its storm due, the stone keeps what it is given and opens what it guards—come when ember-dust blows over the dunes, carrying alloy.',
    raincatch: 'The tower drinks only when the sky does. There is no other key, because there is no other weather that matters here—come when neon-rain falls on the dunes.',
    wardenswharf: 'The landing crane keeps the count, not the keeper: one alloy weight exact on a drum day, and it lifts the stores as it lifted them for every crew that paid honest weight.',
    eelgrasslamp: 'The lamp drinks weather, not oil. It knows its weather: rain on the eelgrass after sundown, the hiss of it, the green of it. All other nights it is only glass.',
    tidemill: 'The sluice answers the turning tide, and the miller\'s due is one alloy weight, exact. The tide turns twice a day; the wheel was patient. Be patient with it.',
    gristkeeper: 'The wheel does the work and the keeper does the waiting. Sit a while—the strait is honest company. No lock but the finding.',
    glassmirage: 'A crater of heat-fused glass in the deep interior, holding every sky it ever reflected. No lock—the copper tube at the rim carries the waybill to the last standing waystation of the nine.',
    waystationnine: 'The last standing waystation keeps storm hours: the floor locker opens when ember-dust falls on the dunes after dark. Daytime is for the able; the night storm is for the desperate.',
    brinebarge: 'A basin trader\'s barge beached upright fifty miles from water. No lock—the strongbox star chart marks the mirrormere, the last water of the inland sea, east across the basin.',
    mirrormere: 'The last water of the mirrorland reads starlight, nothing else: the lens case opens on a clear night sky over the basin—no rain, no dust, no dancing lights—after dark.',
    burnedwaystation: 'The ruin of waystation three, first of the six the burning took. No lock—the fireproof floor vault outlasted the roof. The third keeper\'s tally is the clue source: the stores went out the door, and nobody once said the word cost.',
    longboat: 'The fleet\'s longboat, rowed and carried east toward a sea that was already gone—the crew that refused to wait. No lock; the bow locker\'s chart marks any hull of the fleet you have not yet found.',
    fleetanchorage: 'The fleet\'s night anchorage—a hull that anchors here is a hull that rests, crews likewise. No lock on the berth-master\'s stores, and the frame still offers rest to dusk or first light.',
    fogwhistle: 'The fleet\'s fog-signal tender. The whistle valve wants three agreements: the drum\'s due day, a machinist\'s hands, and one alloy of tuning tithe—which the valve keeps.',
    saltwrightbarge: 'The fleet\'s salt-harvest barge—the one hull that never noticed the sea leave. No lock on the dry-locker, and the condensers still distill a day\'s yield for any traveler, once per clear day.',
    commodorebarge: 'The flagship of the mirrorland fleet, beached deepest of the graveyard hulls. No lock—the commodore\'s chart chest waits behind the wheel post, and the last chart marks the bell barge southeast.',
    mirrorbell: 'The fleet\'s convoy bell rings only for the three agreements: the dusk hour, a ringer\'s hands that know rigging, and a fed hand—carry a ration. Some things are for the ringing.',
    beachedbuoy: 'The sea left a channel buoy behind when the shallows dried south. No lock, no seal—the keeper banked the last moorage fee for whoever walks the strand the water abandoned.',
    lanternshoal: 'The lightkeepers counted the lanternfish shoals from a tethered float. Their strongbox rides free of any lock—but its tarred tide-table marks where the galley\'s sister ship sank, southeast of the shoal.',
    sunkengalley: 'The galley\'s strongbox answers the reading order of the road, not any key: the milepost roster first, the tithehouse slate second, then her own manifest. Memory was the only crew the bargemasters trusted.',
    bargereserve: 'Where the toll road met the water, the bargemasters ferried the tithe chests across. Their reserve opens only for a traveler the road already trusts: one who has laid a tithe on the siding seal and been paid exact. Deeds, not words.',
    shrine: 'The shrinekeeper swore the camp would never count its own hunger as wealth. Her coffer opens only for a traveler whose camp is kept: every caravan settler’s first promise—Mira’s, Tobin’s and Ila’s—paid in full.',
    overlook: 'The map-room charts close on themselves: the survey scope refuses hands that have not charted the records of the mirror crag, the fossil pools, the eastreach halt and the heliograph first.',
  } as const
  const cacheClueIds = ['solarspur', 'signalhive', 'rootvault', 'sporeloom', 'reefpost', 'tidewell', 'heliograph', 'bloomvault', 'terminus', 'viaduct', 'eastreach', 'tidepools', 'mirrorcrag', 'tithehouse', 'switchtower', 'keepermark', 'milepost', 'wainwright', 'tollgate', 'shrine', 'bargereserve', 'sumplight', 'tidesap', 'overlook', 'lanternshoal', 'sunkengalley', 'duewaterbell', 'canopylattice', 'riggersroost', 'stormglassspine', 'gloamlamp', 'beachedbuoy', 'drainagepans', 'sunkendome', 'auroralmirror', 'caravanrest', 'countinghouse', 'pumphouse', 'verdantwall', 'seedstock', 'strandwarden', 'lightstair', 'raincatch', 'duneanchor', 'scalehouse', 'bondhouse', 'prismshelf', 'tunersrest', 'dawnlighter', 'lamptender', 'glasswright', 'wardsmith', 'smithslean', 'stormcount', 'countersrest', 'emberward', 'wardkeepershollow', 'pilgrimcache', 'pilgrimrest', 'stormwatch', 'wrecklight', 'mourninglight', 'wardenswharf', 'eelgrasslamp', 'tidemill', 'gristkeeper', 'glassmirage', 'waystationnine', 'brinebarge', 'mirrormere', 'burnedwaystation', 'longboat', 'fleetanchorage', 'fogwhistle', 'saltwrightbarge', 'commodorebarge', 'mirrorbell'] as const
  const chartedCaches = siteIds.filter(id => s.sites[id])
  if (chartedCaches.length && cacheClueIds.some(id => s.sites[id])) {
    const recoveredCount = siteIds.filter(id => s.sites[id] === 'recovered').length
    entries.push({
      id: 'clue-cache-progress',
      kind: 'clue',
      title: 'Frontier cache tally',
      meta: 'Scanner casebook',
      body: `The scanner keeps the count the survey teams never finished: ${recoveredCount} of ${siteIds.length} frontier caches recovered, ${chartedCaches.length} charted on your map.${recoveredCount === siteIds.length ? ' The whole frontier has answered you.' : ''}`,
    })
  }
  for (const id of cacheClueIds) {
    if (!s.sites[id]) continue
    entries.push({
      id: `clue-cache-${id}`,
      kind: 'clue',
      title: `${SITES[id].name} cache sign`,
      meta: 'Scanner casebook',
      body: `${cacheClues[id]} Current sign: ${s.sites[id] === 'recovered' ? 'recovered' : cacheLockOpen(s, id) ? 'open' : 'closed'}.`,
    })
  }

  const careClueIds = ['solarspur', 'signalhive', 'rootvault', 'sporeloom', 'reefpost', 'tidewell'] as const
  const chartedCareSites = careClueIds.filter(id => s.sites[id])
  if (chartedCareSites.length) {
    const names = { solarspur: 'Sunspire care', signalhive: 'Signal Hive care', rootvault: 'Rootvault care', sporeloom: 'Sporeloom care', reefpost: 'Reeflight care', tidewell: 'Tidewell care' } as const
    entries.push({
      id: 'clue-care-synergy',
      kind: 'clue',
      title: 'Stewardship weather synergies',
      meta: 'Scanner casebook',
      body: chartedCareSites.map(id => {
        const readyIn = frontierCareReadyIn(s, id)
        const status = readyIn ? `ready in ${readyIn} day${readyIn === 1 ? '' : 's'}` : careSynergyKind(s, id) ? 'bonus active' : 'ready, no bonus'
        const progress = s.frontierSynergy[id] ? 'sign recorded' : 'sign unrecorded'
        const triadDay = frontierTriadSiteIds.includes(id as (typeof frontierTriadSiteIds)[number]) ? s.frontierTriadDay : s.outerTriadDay
        const network = triadDay ? `; network ${frontierNetworkActive(s, id) ? 'active' : 'dormant'}` : ''
        return `${names[id]}: ${status}; ${progress}${network}.`
      }).join(' ') + ` Frontier resonance: ${frontierNetworkResonance(s, 'frontier') ? 'active' : 'dormant'}. Outer resonance: ${frontierNetworkResonance(s, 'outer') ? 'active' : 'dormant'}. Full resonance: ${fullNetworkResonance(s) ? 'active' : 'dormant'}.`,
    })
  }

  if (s.frontierTriadDay && s.outerTriadDay && s.scannedDay === s.day && grandPatternNight(s.day)) {
    const signState = (id: (typeof frontierSynergySiteIds)[number]) => {
      if (s.frontierSynergy[id] === s.day) return 'recorded'
      const days = frontierCareReadyIn(s, id)
      if (days) return `care in ${days} day${days === 1 ? '' : 's'}`
      if (careSynergyKind(s, id)) return 'open'
      return id === 'solarspur' && s.time >= 12 * 60 ? 'missed' : 'pending'
    }
    const states = [
      ['First light', signState('solarspur')],
      ['Relay phase', signState('signalhive')],
      ['Irrigation memory', signState('rootvault')],
      ['Rain threads', signState('sporeloom')],
      ['Charged lens', signState('tidewell')],
      ['Green flashes', signState('reefpost')],
    ]
    entries.push({
      id: 'clue-grand-checklist',
      kind: 'clue',
      title: s.grandPatternDay ? 'Six-sign renewal checklist' : 'Six-sign alignment checklist',
      meta: 'Scanner casebook',
      body: states.map(([label, state]) => `${label}: ${state}`).join('; ') + '.',
    })
  }

  const sameDaySigns = frontierSynergySiteIds.filter(id => s.frontierSynergy[id] === s.day).length
  if (!s.grandPatternDay && sameDaySigns) {
    entries.push({
      id: 'clue-grand-pattern-progress',
      kind: 'clue',
      title: 'Grand frontier pattern',
      meta: 'Scanner casebook',
      body: `${sameDaySigns}/6 signs recorded today. The grand frontier pattern only aligns when all six correct signs are read inside the same day.`,
    })
  }

  if (s.grandPatternDay) {
    entries.push({
      id: 'clue-grand-pattern',
      kind: 'clue',
      title: 'Grand frontier complete',
      meta: 'Scanner casebook',
      body: `All six signs were read correctly inside one day. First light, repeater phase, irrigation memory, rain threads, charged lens and green flashes now form a single frontier grammar instead of isolated puzzles. ${s.grandPatternRenewals ? `It has been renewed ${s.grandPatternRenewals} time${s.grandPatternRenewals === 1 ? '' : 's'}.` : 'It has not yet been renewed.'}`,
    })
  }

  if (s.outerTriadDay) {
    entries.push({
      id: 'clue-outer-triad',
      kind: 'clue',
      title: 'Outer triad complete',
      meta: 'Scanner casebook',
      body: 'The first light, irrigation memory and green tide flashes have all been read correctly. The outer road is no longer three isolated caches; it is a patrol pattern the Warden can maintain.',
    })
  }

  if (s.frontierTriadDay) {
    entries.push({
      id: 'clue-frontier-triad',
      kind: 'clue',
      title: 'Frontier triad complete',
      meta: 'Scanner casebook',
      body: 'Repeater phase, rain-thread timing and charged-lens care have all been read correctly. The outer frontier is not a riddle to brute force; it is a pattern the Warden now knows how to follow.',
    })
  }

  if (s.railArcDay) {
    entries.push({
      id: 'clue-rail-arc',
      kind: 'clue',
      title: 'Circuit rider',
      meta: 'Scanner casebook',
      body: 'Every lock on the old glassline arc has answered: viaduct, halt, switchtower, tithehouse, milepost, keeper’s vault and the wainwright’s box. The line reads you as a circuit rider—the kind of traveler it was built to carry.',
    })
  }
  if (s.eastArcDay) {
    entries.push({
      id: 'clue-east-arc',
      kind: 'clue',
      title: 'Shore warden',
      meta: 'Scanner casebook',
      body: 'Every cache on the eastern shore has answered: the verdant wall, the convoy, the bothy, the stair, the repeater, the wharf, the lamp, the mill and its keeper, the anchor, the scalehouse, the bondhouse and the redoubt. The shore reads you as a warden—the kind of keeper it was built to wait for.',
    })
  }
  if (s.coastArcDay) {
    entries.push({
      id: 'clue-coast-arc',
      kind: 'clue',
      title: 'Coast keeper',
      meta: 'Scanner casebook',
      body: 'Every cache on the keeper\'s coast has answered: the prism shelf, the tuner\'s rest, the dawnlighter, the lamptender\'s cot, the glasswright\'s furnace, the wardsmith\'s anvil and the smith\'s lean. The shore reads you as a coast keeper—the kind of keeper the tuned glass was blown to wait for.',
    })
  }
  if (s.strandArcDay) {
    entries.push({
      id: 'clue-strand-arc',
      kind: 'clue',
      title: 'Strand keeper',
      meta: 'Scanner casebook',
      body: 'Every cache on the saltstrand has answered: the beached buoy, the drainage pans, the sunken dome, the auroral mirror, the caravaner\'s rest, the counting house, the pump house, the gristkeeper\'s rest, the wrecklight and the mourning light. The strand reads you as a keeper—the kind the tide-line was built to wait for.',
    })
  }
  if (s.rimArcDay) {
    entries.push({
      id: 'clue-rim-arc',
      kind: 'clue',
      title: 'Rim walker',
      meta: 'Scanner casebook',
      body: 'Every cache on the pilgrim\'s rim has answered: the stormcount pillar, the counter\'s rest, the emberward stone, the wardkeeper\'s hollow, the pilgrim\'s cache and the pilgrim\'s rest. The rim reads you as a walker—the kind of traveler the standing stones were raised to wait for.',
    })
  }
  if (s.graveyardArcDay) {
    entries.push({
      id: 'clue-graveyard-arc',
      kind: 'clue',
      title: 'Graveyard walker',
      meta: 'Scanner casebook',
      body: 'Every hull in the mirrorland graveyard has answered: the saltwright\'s working barge, the commodore\'s flagship and the fleet\'s convoy bell. The fleet that never admitted its ending has admitted you instead—the basin reads you as a graveyard walker.',
    })
  }
  if (s.interiorArcDay) {
    entries.push({
      id: 'clue-interior-arc',
      kind: 'clue',
      title: 'Basin walker',
      meta: 'Scanner casebook',
      body: 'Every cache in the interior basin has answered: the glassmirage crater, Waystation Nine, the brine barge and the mirrormere. The mirrorland reads you as a walker—the kind of traveler the last water was keeping its stars for.',
    })
  }
  if (s.frontierCompleteDay) {
    entries.push({
      id: 'clue-frontier-complete',
      kind: 'clue',
      title: 'The whole frontier, read',
      meta: 'Scanner casebook',
      body: 'Every cache on the frontier has answered—depot to sump light, first winter to the curing sap. The map is complete, and it is yours. The locks were never keeping you out. They were keeping the frontier ready for whoever learned to read it.',
    })
  }

  if (s.scannedDay && s.structures.includes('relay') && s.structures.includes('greenhouse')
    && (['solarspur', 'signalhive', 'rootvault', 'sporeloom', 'reefpost', 'tidewell', 'heliograph', 'bloomvault'] as const).every(id => s.sites[id])) {
    entries.push({
      id: 'clue-casebook-complete',
      kind: 'clue',
      title: 'Casebook coverage complete',
      meta: 'Scanner casebook',
      body: 'Every current weather sign, crop pairing and outer-cache clue is indexed. The casebook is a reference for curiosity, not a requirement—the frontier still leaves room for unwritten signs.',
    })
  }

  for (const id of frontierCareSiteIds.filter(id => s.frontierCareStats[id]?.commended)) {
    entries.push({
      id: `care-${id}`,
      kind: 'site',
      title: `${SITES[id].name} stewardship`,
      meta: 'Frontier care commendation',
      body: FRONTIER_CARE[id].commendation,
    })
  }

  if (caravanArrived(s)) {
    entries.push({
      id: 'colony-caravan',
      kind: 'colony',
      title: 'The caravan chooses Neonstead',
      meta: 'Living colony · caravan arrived',
      body: 'The caravan that followed the beacon has stopped moving. Forty-seven survivors stepped out of the cold-car era and chose the warm perimeter of Neonstead. The wagons are still wagons, but nobody asks them to be lifeboats anymore.',
    })
    for (const id of caravanOrder.filter(id => s.caravan.requests[id] === 'done')) {
      const settler = CARAVAN_SETTLERS[id]
      entries.push({
        id: `settler-${id}`,
        kind: 'colony',
        title: `${settler.name}’s request`,
        meta: 'Caravan request complete',
        body: settler.request.complete,
      })
    }
  }

  for (const id of arkProjectOrder.filter(id => s.arkProjects.includes(id))) {
    const project = ARK_PROJECTS[id]
    entries.push({
      id: `ark-${id}`,
      kind: 'colony',
      title: project.label,
      meta: 'Ark restoration complete',
      body: `${project.response}

${project.effect}.`,
    })
  }

  if (arkProjectOrder.every(id => s.arkProjects.includes(id))) {
    entries.push({
      id: 'ark-restoration-complete',
      kind: 'colony',
      title: 'The Ark breathes again',
      meta: 'All restoration projects complete',
      body: 'The medbay hums, the hydroponic racks glow, the fabricator clicks through clean circuit traces and the signal archive turns old static into maps and the shuttle cradle holds clean route memory. The Ark is no longer a monument at the edge of camp; people move through it as a place being carefully returned to life.',
    })
  }

  for (const id of decorationOrder.filter(id => s.decorations.includes(id))) {
    entries.push({
      id: `decoration-${id}`,
      kind: 'colony',
      title: DECORATIONS[id].name,
      meta: 'Colony decoration placed',
      body: DECORATIONS[id].detail,
    })
  }

  if (decorationOrder.every(id => s.decorations.includes(id))) {
    entries.push({
      id: 'colony-decorations-complete',
      kind: 'colony',
      title: 'The colony square glows',
      meta: 'All decorations placed',
      body: 'Every fixed decoration plot in Neonstead is filled. The square glows because people chose to make it beautiful, not a requirement because the frontier demanded it.',
    })
  }

  if (s.arkReflection && arkReflectionUnlocked(s)) {
    entries.push({
      id: 'ark-completion-reflection',
      kind: 'colony',
      title: 'Home large enough',
      meta: 'Completion reflection witnessed',
      body: 'Beneath the open gangway, the crew and caravan saw the restored Ark answer every lantern, flower, banner, bench and chime outside. Beauty was not a requirement and departure was not the ending: home became large enough to hold both ship and settlement.',
    })
  }

  return entries
}

export function filterJournalEntries(entries: readonly JournalEntry[], filter: JournalFilter) {
  return filter === 'all' ? [...entries] : entries.filter(entry => entry.kind === filter)
}

export function journalFilterCounts(entries: readonly JournalEntry[]) {
  const counts = { all: entries.length, journal: 0, chapter: 0, sector: 0, site: 0, colony: 0, clue: 0 } as Record<JournalFilter, number>
  for (const entry of entries) counts[entry.kind]++
  return counts
}

/** Returns unlocked Frontier Chronicle entries formatted for the journal panel. */
export function chronicleJournalEntries(s: State): JournalEntry[] {
  return unlockedChronicles(s).map(entry => ({
    id: `chronicle-${entry.id}`,
    kind: 'clue',
    title: entry.title,
    meta: `Chronicle · ${ZONES[entry.zone].name}`,
    body: entry.summary,
  }))
}

/** Returns a concise status line for the next unfinished side-quest arc. */
export function activeSideQuestLine(s: State): string | null {
  const quest = activeSideQuest(s)
  if (!quest) return 'All side quests completed — the frontier remembers Neonstead.'
  const { current, total } = quest.progress(s)
  return `${quest.title} (${current}/${total}) · ${quest.giver}: ${quest.objective}`
}
