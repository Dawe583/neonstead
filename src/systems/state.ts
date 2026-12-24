import { applyShoreAction, footwayOpen, isFootwayTile, shoreTargets, type ShoreAction } from './shoreSurvey'
import { CAMP, CREW, DECORATIONS, DECORATION_VARIANTS, ITEMS, PLOT, START, STRUCTURES, SUPPLY, WRECKS, crewOrder, decorationOrder, decorationVariantOrder, facilityOrder, structureOrder, tierLabel } from '../data/colony'
import type { Cost, CrewId, DecorationId, DecorationVariantId, Inventory, Structure, Tier } from '../data/colony'
import { CARAVAN_SETTLERS, CAMPFIRE_STORIES, caravanOrder, type CaravanState } from '../data/caravan'
import type { SettlerId } from '../data/caravan'
import { CACHE_LOCKS, FRONTIER_CARE, SITES, frontierCareSiteIds, siteIds } from '../data/expedition'
import type { FrontierCareSiteId, SiteId } from '../data/expedition'
import type { CalibrationPhase } from '../data/puzzles'
import { SKILLS, skillBranches } from '../data/skills'
import type { SkillId } from '../data/skills'
import { ARCHIVES, ARK_PROJECTS, ARK_STATIONS, CHAPTERS, NIGHT_LINE, RELIEF_MINUTES, SLEDS, STORY_CHAPTER, WARD_DESK, arkProjectOrder } from '../data/story'
import type { ArkProjectId, ArkStation, Chapter, SledId, StoryStep } from '../data/story'
import { HEIGHT, WIDTH, ZONES, walkable, zoneAt } from '../data/world'
import { APP_VERSION } from '../version'
import { translate } from './i18n'
import { bindingLabel } from './input'
import { crewPosition, settlerPosition } from './schedules'
import { loadSettings } from './settings'
import { weatherAt } from './weather'
import type { Zone } from '../data/world'

export type Action = { type: 'crew'; id: CrewId } | { type: 'settler'; id: SettlerId } | { type: 'build'; id: Structure }
  | { type: 'salvage'; id: number } | { type: 'archive'; id: keyof typeof ARCHIVES }
  | { type: 'activate'; via?: 'wardDesk' }
  | { type: 'night-line'; id: keyof typeof NIGHT_LINE; day: number }
  | { type: 'sled'; id: SledId; day: number }
  | { type: 'galley'; id: 'radio' | 'box' | 'bell' }
  | { type: 'galley'; id: 'fit'; x: number; y: number; day: number }
  | { type: 'crop' | 'camp' | 'campfire' | 'supply' | 'condense' | 'tune' | 'scan' | 'forecast' | 'nursery' | 'meal' | 'smelt' | 'secure' }
  | { type: 'decorate'; id: DecorationId }
  | { type: 'travel'; zone?: Zone }
  | { type: 'maglev'; x?: number; y?: number }
  | { type: 'sweep' }
  | { type: 'ark'; id: ArkStation } | { type: 'restore'; id: ArkProjectId } | { type: 'reflect' }
  | { type: 'site-log' | 'site-cache'; id: SiteId }
  | { type: 'site-care'; id: FrontierCareSiteId }
  | { type: 'calibrate'; id: CalibrationPhase }
  | ShoreAction
export type InteractionEffect = 'talk' | 'recruit' | 'rest' | 'salvage' | 'build' | 'signal'
  | 'tend' | 'water' | 'harvest' | 'denied' | 'discover' | 'decorate'
export type Plot = 'bare' | 'tilled' | 'planted' | 'watered' | 'ripe'
export type State = {
  x: number; y: number; day: number; time: number; energy: number
  inventory: Inventory; xp: number; spent: number
  crew: Partial<Record<CrewId, number>>; structures: Structure[]; wrecks: number[]
  plot: Plot; supply: boolean; story: StoryStep; discovered: Zone[]
  sites: Partial<Record<SiteId, 'charted' | 'recovered'>>
  upgrades: Partial<Record<Structure, 2 | 3>>
  construction: Partial<Record<Structure, number>>; crewSkills: SkillId[]
  arkProjects: ArkProjectId[]
  caravan: CaravanState
  condensedDay: number
  tunedDay: number
  scannedDay: number
  smeltedDay: number
  securedDay: number
  campfireStoryDay: number
  calibratedDay: number
  frontierCare: Partial<Record<FrontierCareSiteId, number>>
  frontierCareStats: Partial<Record<FrontierCareSiteId, { count: number; commended: boolean }>>
  frontierSynergy: Partial<Record<FrontierSynergySiteId, number>>
  frontierTriadDay: number
  outerTriadDay: number
  grandPatternDay: number
  grandPatternRenewals: number
  maglevRideDay: number
  maglevJammed: boolean
  tithedDay: number
  furnaceDay: number
  logTrail: string[]
  railArcDay: number
  eastArcDay: number
  coastArcDay: number
  rimArcDay: number
  interiorArcDay: number
  stationDay: number
  saltDay: number
  graveyardArcDay: number
  strandArcDay: number
  frontierCompleteDay: number
  reviewDay: number
  logDays: Partial<Record<SiteId, number>>
  nursery: Plot
  nurseryPaired: boolean
  plotPaired: boolean
  puzzleAttempts: Record<string, number>
  decorations: DecorationId[]
  decorationVariants: Partial<Record<DecorationId, DecorationVariantId>>
  arkReflection: boolean
  saveVersion: number
  shoreSurvey?: unknown // Optional v42 extension; validate before authorizing any action or deck tile.
}
export type FrontierTriadSiteId = 'signalhive' | 'sporeloom' | 'tidewell'
export type OuterTriadSiteId = 'solarspur' | 'rootvault' | 'reefpost'
export type FrontierSynergySiteId = FrontierTriadSiteId | OuterTriadSiteId
export const frontierTriadSiteIds: FrontierTriadSiteId[] = ['signalhive', 'sporeloom', 'tidewell']
export const outerTriadSiteIds: OuterTriadSiteId[] = ['solarspur', 'rootvault', 'reefpost']
export const frontierSynergySiteIds: FrontierSynergySiteId[] = [...frontierTriadSiteIds, ...outerTriadSiteIds]
export type Point = { x: number; y: number }
export const TILE = 16
export const SAVE_KEY = 'neonstead.save.v1'
export const SAVE_VERSION = 42
export const SLOT_COUNT = 3
export const slotKey = (slot: number) => `${SAVE_KEY}.slot.${slot}`
export const world = ({ x, y }: Point) => ({ x: x * TILE + 8, y: y * TILE + 8 })

export function newState(): State {
  return {
    ...world(START), day: 1, time: 8 * 60, energy: 12,
    inventory: { alloy: 0, circuit: 0, seed: 1, crop: 0, emberSeed: 0, emberRoot: 0 }, xp: 0, spent: 0,
    crew: {}, structures: [], wrecks: [], plot: 'bare', supply: false, story: 'landing', discovered: ['flats'], sites: {},
    upgrades: {}, construction: {}, crewSkills: [], arkProjects: [], caravan: { arrived: false, requests: {}, supplies: {} }, condensedDay: 0, tunedDay: 0, scannedDay: 0, smeltedDay: 0, securedDay: 0, campfireStoryDay: 0, calibratedDay: 0, frontierCare: {}, frontierCareStats: {}, frontierSynergy: {}, frontierTriadDay: 0, outerTriadDay: 0, grandPatternDay: 0, grandPatternRenewals: 0, maglevRideDay: 0, maglevJammed: false, tithedDay: 0, furnaceDay: 0, logTrail: [], railArcDay: 0, eastArcDay: 0, strandArcDay: 0, coastArcDay: 0, rimArcDay: 0, interiorArcDay: 0, stationDay: 0, saltDay: 0, graveyardArcDay: 0, frontierCompleteDay: 0, reviewDay: 0, logDays: {}, nursery: 'bare', nurseryPaired: false, plotPaired: false, puzzleAttempts: {}, decorations: [], decorationVariants: {}, arkReflection: false, saveVersion: SAVE_VERSION,
  }
}

export function canOccupy(s: State, px: number, py: number) {
  if (!Number.isFinite(px) || !Number.isFinite(py)) return false
  const x = Math.floor(px / TILE)
  const y = Math.floor(py / TILE)
  return (walkable(x, y) || (isFootwayTile(x, y) && footwayOpen(s)))
    && !s.structures.some(id => STRUCTURES[id].x === x && STRUCTURES[id].y === y)
}

function relocateIfBlocked(s: State) {
  if (canOccupy(s, s.x, s.y)) return
  let nearest = world(START)
  let bestDistance = Infinity
  for (let y = 1; y < HEIGHT - 1; y++) for (let x = 1; x < WIDTH - 1; x++) {
    const position = world({ x, y })
    const distance = (s.x - position.x) ** 2 + (s.y - position.y) ** 2
    if (distance < bestDistance && canOccupy(s, position.x, position.y)) {
      nearest = position
      bestDistance = distance
    }
  }
  Object.assign(s, nearest)
}

export const playerLevel = (s: State) => 1 + Math.floor(s.xp / 100)
export const crewLevel = (xp: number) => 1 + Math.floor(xp / 60)
const hasCrew = (s: State, id: CrewId) => s.crew[id] !== undefined
const perk = (s: State, id: CrewId) => crewLevel(s.crew[id] ?? 0) >= 2
const trained = (s: State, id: SkillId) => s.crewSkills.includes(id)
export const caravanArrived = (s: State) => s.caravan.arrived || chapter(s) >= 3
export const maxEnergy = (s: State) => 12 + 2 * s.spent + (perk(s, 'nova') ? 2 : 0)
  + 2 * Math.max(0, structureTier(s, 'habitat') - 1) + (trained(s, 'reserveCell') ? 4 : 0)
  + (s.arkProjects.includes('medbay') ? 2 : 0)

export function colonyVitals(s: State) {
  const habitat = structureTier(s, 'habitat')
  const residents = Object.keys(s.crew).length + (caravanArrived(s) ? caravanOrder.length : 0)
  const capacity = habitat ? 3 + habitat * 2 : 0
  let comfort = 0
  if (habitat) {
    comfort = 1
    if (capacity >= residents) comfort++
    if (structureTier(s, 'condenser')) comfort++
    if (structureTier(s, 'greenhouse')) comfort++
    if (habitat >= 2) comfort++
    if (residents > capacity) comfort--
  }
  comfort = Math.max(0, Math.min(5, comfort))
  const label = ['Exposed', 'Strained', 'Settled', 'Settled', 'Comfortable', 'Thriving'][comfort]
  return { capacity, residents, comfort, label }
}
export const decorationRestyleUnlocked = (s: State) => colonyVitals(s).comfort >= 4
export const arkReflectionUnlocked = (s: State) => s.story === 'epilogue'
  && arkProjectOrder.every(id => s.arkProjects.includes(id))
  && decorationOrder.every(id => s.decorations.includes(id))
export const decorationVariant = (s: State, id: DecorationId) => s.decorationVariants[id] ?? 'ember'
export function nextDecorationVariant(s: State, id: DecorationId) {
  const index = decorationVariantOrder.indexOf(decorationVariant(s, id))
  return decorationVariantOrder[(index + 1) % decorationVariantOrder.length]
}

export const skillPoints = (s: State) => playerLevel(s) - 1 - s.spent
export const skillLevel = (rank: number) => rank === 0 ? 3 : 5

export function crewSkillPoints(s: State, crew: CrewId) {
  const earned = Math.max(0, Math.floor((crewLevel(s.crew[crew] ?? 0) - 1) / 2))
  const spent = skillBranches[crew].flatMap(branch => branch.skills).filter(id => trained(s, id)).length
  return Math.min(4, earned) - spent
}

export function crewSkillStatus(s: State, crew: CrewId, id: SkillId) {
  const branch = skillBranches[crew].find(branch => branch.skills.includes(id))
  if (!branch || !hasCrew(s, crew)) return 'locked'
  if (trained(s, id)) return 'learned'
  const rank = branch.skills.indexOf(id)
  if (crewLevel(s.crew[crew]!) < skillLevel(rank) || (rank > 0 && !trained(s, branch.skills[0]))) return 'locked'
  return crewSkillPoints(s, crew) > 0 ? 'available' : 'no-points'
}

export function trainCrew(s: State, crew: CrewId, id: SkillId) {
  if (crewSkillStatus(s, crew, id) !== 'available') return false
  const previousMax = maxEnergy(s)
  s.crewSkills.push(id)
  s.energy += maxEnergy(s) - previousMax
  return true
}

export function spendSkill(s: State) {
  if (skillPoints(s) < 1) return false
  s.spent++
  s.energy += 2
  return true
}

export function canAfford(inv: Inventory, cost: Cost) {
  return (Object.keys(cost) as (keyof Inventory)[]).every(id => inv[id] >= cost[id]!)
}

function transfer(inv: Inventory, cost: Cost, direction: 1 | -1) {
  for (const id of Object.keys(cost) as (keyof Inventory)[]) inv[id] += cost[id]! * direction
}

function reward(s: State, xp: number) {
  s.xp += xp
  for (const id of crewOrder) if (hasCrew(s, id)) s.crew[id]! += xp
}

function practice(s: State, id: CrewId, xp: number) {
  if (hasCrew(s, id)) s.crew[id]! += xp
}

export function discover(s: State) {
  const id = zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))
  if (s.discovered.includes(id)) return
  s.discovered.push(id)
  const xp = trained(s, 'pathfinder') ? 35 : 20
  const archive = trained(s, 'fieldArchive')
  reward(s, xp)
  practice(s, 'lyra', 15)
  if (archive) s.inventory.circuit++
  return ZONES[id].name + ' charted. ' + ZONES[id].text + ` +${xp} XP.` + (archive ? ' +1 circuit.' : '')
}

export function buildCost(s: State, id: Structure): Cost {
  if (id === 'relay' && perk(s, 'lyra')) {
    const cost = STRUCTURES.relay.cost
    return { ...cost, circuit: cost.circuit - 1 }
  }
  return STRUCTURES[id].cost
}

function text(key: string, values: Record<string, string | number> = {}) {
  return translate(loadSettings().language, key, values)
}

function packShortcut(action: 'food' | 'meal') {
  const { language, bindings } = loadSettings()
  return translate(language, 'feedback.packShortcut', {
    pack: translate(language, 'hud.fieldPack'),
    item: translate(language, action === 'food' ? 'item.crop' : 'item.emberRoot'),
    key: bindingLabel(bindings[action]),
  })
}

export function itemDisplayName(id: keyof Inventory) {
  return text('item.' + id)
}

export function structureDisplayName(id: Structure) {
  return text('structure.' + id)
}

export function chapterText(id: Chapter, field: 'name' | 'title' | 'ending' | 'unlocked' | 'next') {
  return text(`chapter.${id}.${field}`)
}

export function crewRole(id: CrewId) {
  return text(`crew.${id}.role`)
}

export function crewTrainingText(id: CrewId, skill: SkillId) {
  return `${CREW[id].name} learned ${SKILLS[skill].name}. ${SKILLS[skill].effect}`
}

function itemCountName(id: keyof Inventory, count: number) {
  return count === 1 && id === 'circuit' ? 'Circuit' : itemDisplayName(id)
}

export function formatCost(cost: Cost) {
  return (Object.keys(cost) as (keyof Inventory)[]).map(id => cost[id] + ' ' + itemCountName(id, cost[id]!)).join(' + ')
}

const built = (s: State, id: Structure) => s.structures.includes(id)
export const structureTier = (s: State, id: Structure): 0 | Tier => built(s, id) ? s.upgrades[id] ?? 1 : 0
export const nextTier = (s: State, id: Structure): Tier | undefined => {
  const tier = structureTier(s, id)
  return tier === 0 ? 1 : tier === 1 ? 2 : tier === 2 ? 3 : undefined
}
export function projectCost(s: State, id: Structure, tier: Tier): Cost {
  if (tier === 1) return buildCost(s, id)
  return { alloy: tier + 1 - Number(trained(s, 'masterBuilder')), circuit: tier - 1 }
}
export const constructionEnergy = (s: State) => trained(s, 'mobileForge') ? 0 : trained(s, 'rigging') ? 1 : 2

function condenseEnergy(s: State) {
  return 1 + structureTier(s, 'condenser') + Number(weatherAt('flats', s.day, s.time).kind === 'neon-rain')
}

const TRAVEL_STOPS: Record<Zone, Point> = {
  flats: { x: 46, y: 29 },
  ruins: { x: 14, y: 10 },
  dunes: { x: 78, y: 12 },
  canopy: { x: 18, y: 48 },
  coast: { x: 73, y: 48 },
  strand: { x: 120, y: 200 },
}
export const REST_CAMPS = ['tunersrest', 'lamptender', 'smithslean', 'countersrest', 'wardkeepershollow', 'pilgrimrest', 'gristkeeper', 'fleetanchorage'] as const

const travelOrder: Zone[] = ['flats', 'ruins', 'dunes', 'canopy', 'coast', 'strand']

export const canFastTravel = (s: State) => built(s, 'relay') && s.discovered.length > 1

export function travelDestinations(s: State) {
  if (!canFastTravel(s)) return []
  const current = zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))
  return travelOrder.filter(zone => s.discovered.includes(zone) && zone !== current)
}

function nextTravelZone(s: State) {
  if (!canFastTravel(s)) return undefined
  const destinations = travelOrder.filter(zone => s.discovered.includes(zone))
  const current = zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))
  const index = destinations.indexOf(current)
  return destinations[(index + 1) % destinations.length]
}

export function travelTimeMinutes(s: State) {
  return (s.arkProjects.includes('shuttleBay') ? 30 : 45) - Number(s.calibratedDay === s.day) * 5
}

export function zoneCacheOpportunities(s: State, zone: Zone) {
  return siteIds.filter(id => SITES[id].zone === zone && s.sites[id] === 'charted' && CACHE_LOCKS[id] && cacheLockOpen(s, id))
}

export function zoneCarePatrol(s: State, zone: Zone) {
  const charted = frontierCareSiteIds.filter(id => SITES[id].zone === zone && s.sites[id])
  const ready = charted.filter(id => frontierCareReadyIn(s, id) === 0)
  const active = ready.filter(id => careSynergyKind(s, id))
  return { charted, ready, active }
}

export function travelRoutePreview(s: State, zone: Zone) {
  if (!travelDestinations(s).includes(zone)) return null
  const minutes = travelTimeMinutes(s)
  const report = weatherAt(zone, s.day + 1, 22 * 60)
  const arrival = { ...s, time: s.time + minutes }
  while (arrival.time >= 1440) {
    arrival.time -= 1440
    arrival.day++
  }
  const patrol = zoneCarePatrol(arrival, zone)
  const cacheOpen = zoneCacheOpportunities(arrival, zone).length
  return { zone, minutes, weather: report.kind, label: report.label, careReady: patrol.ready.length, careActive: patrol.active.length, cacheOpen }
}

function scanCircuits(s: State) {
  return (['aurora', 'stormglass'].includes(weatherAt('flats', s.day, s.time).kind) ? 2 : 1)
    + (s.arkProjects.includes('signalArchive') ? 1 : 0)
    + Number(s.calibratedDay === s.day)
}

function smeltCircuits(s: State) {
  return Math.max(1, structureTier(s, 'refinery')) + (s.arkProjects.includes('fabricator') ? 1 : 0)
}


function scanForecast(s: State) {
  const zones = scanZones(s)
  const describe = (offset: number) => {
    if (zones.length === 1) return weatherAt(zones[0], s.day + offset, 22 * 60).label
    return zones.map(zone => `${ZONES[zone].name}: ${weatherAt(zone, s.day + offset, 22 * 60).label}`).join(' · ')
  }
  const nights = [`${describe(1)} tomorrow`]
  if (s.arkProjects.includes('signalArchive')) nights.push(`${describe(2)} the next night`)
  return nights.join('; ')
}

function scanZones(s: State): Zone[] {
  return structureTier(s, 'observatory') >= 2 ? s.discovered : ['flats']
}

function scanAdvice(s: State) {
  const nights = s.arkProjects.includes('signalArchive') ? [1, 2] : [1]
  const zones = scanZones(s)
  const reports = zones.flatMap(zone => nights.map(offset => weatherAt(zone, s.day + offset, 22 * 60).kind))
  const zoneReports = (zone: Zone) => nights.map(offset => weatherAt(zone, s.day + offset, 22 * 60).kind)
  const pendingSite = (id: SiteId) => s.sites[id] !== 'recovered' && zones.includes(SITES[id].zone)
  const advice: string[] = []
  if (reports.includes('neon-rain')) advice.push('secure shelters before dark and use the rain to fill canteens')
  if (reports.includes('ember-dust')) advice.push('expect exposed salvage in the dust and secure shelters before expeditions')
  if (reports.includes('aurora')) advice.push('reserve energy for aurora scanning and relay work')
  if (reports.includes('stormglass')) advice.push('watch for stormglass charge and reserve energy for rare scanning opportunities')
  if (pendingSite('solarspur') && zoneReports('dunes').some(kind => kind === 'aurora' || kind === 'stormglass')) advice.push('route aurora charge toward Sunspire Array')
  if (pendingSite('rootvault') && zoneReports('canopy').includes('neon-rain')) advice.push('use neon rain cover to reach Rootvault Greenhouse')
  if (pendingSite('reefpost') && zoneReports('coast').includes('clear')) advice.push('use clear coast weather to reach Reeflight Mooring')
  if (!advice.length) return 'Clear nights favor travel, building and expedition work.'
  return advice.map((part, index) => `${index ? part : part[0].toUpperCase() + part.slice(1)}`).join('; ') + '.'
}

function grandPatternAdvice(s: State) {
  if (!s.frontierTriadDay || !s.outerTriadDay) return ''
  const target = nextGrandPatternNight(s.day, s.time)
  const complete = s.grandPatternDay ? 'Grand frontier pattern complete; ' : ''
  if (!target) return `${complete}No six-sign alignment appears in the next 14 nights.`
  const delta = target - s.day
  const when = delta === 0 ? 'tonight' : delta === 1 ? 'tomorrow night' : `in ${delta} nights`
  const label = s.grandPatternDay ? 'next renewal alignment' : 'Six-sign alignment'
  return `${complete}${label}: ${when}. Sunspire first light; relay, caches and night signs after dark.`
}

function dustglassAdvice(s: State) {
  if (!s.sites.heliograph || s.sites.heliograph === 'recovered') return ''
  const target = nextDustglassMorning(s.day, s.time)
  if (!target) return 'No dusty first light appears in the next 14 mornings.'
  const delta = target - s.day
  const when = delta === 0 ? 'this morning' : delta === 1 ? 'tomorrow morning' : `in ${delta} mornings`
  return `Dustglass window: ${when}.`
}

function maglevDustAdvice(s: State) {
  if (structureTier(s, 'maglev') < 1) return ''
  if (s.maglevJammed) return 'Rail report: the line is jammed — sweep the drifts off the rail bed to restart freight.'
  for (let offset = 1; offset <= 7; offset++) {
    if (weatherAt('flats', s.day + offset, 8 * 60).kind === 'ember-dust') {
      const when = offset === 1 ? 'tomorrow morning' : `in ${offset} mornings`
      return `Rail report: ember dust drifts ${when} — plan a sweep visit before the freight runs stall.`
    }
  }
  return ''
}

function milepostAdvice(s: State) {
  if (!s.sites.milepost || s.sites.milepost === 'recovered') return ''
  const delta = ((3 - s.day) % 7 + 7) % 7
  const when = delta === 0 ? 'due today' : delta === 1 ? 'due tomorrow' : `due in ${delta} days`
  return `Caravan drum: ${when}.`
}

function auroraAdvice(s: State) {
  if (!s.sites.auroralmirror || s.sites.auroralmirror === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    const dancing = Array.from({ length: 24 }, (_, h) => weatherAt('strand', day, h * 60)).some(w => w.kind === 'aurora')
    if (!dancing) continue
    return `Auroral mirror: the sky dances ${offset === 0 ? 'tonight' : offset === 1 ? 'tomorrow night' : `in ${offset} days`}.`
  }
  return ''
}

function stormglassAdvice(s: State) {
  if (!s.sites.stormglassspine || s.sites.stormglassspine === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    const charged = Array.from({ length: 24 }, (_, h) => weatherAt('coast', day, h * 60)).some(w => w.kind === 'stormglass')
    if (!charged) continue
    return `Stormglass spine: green fire on the water ${offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : `in ${offset} days`}.`
  }
  return ''
}

function duewaterAdvice(s: State) {
  if (!s.sites.duewaterbell || s.sites.duewaterbell === 'recovered') return ''
  for (let offset = 0; offset < 28; offset++) {
    const day = s.day + offset
    if (day < 3 || (day - 3) % 7 !== 0) continue
    const rainy = Array.from({ length: 24 }, (_, h) => weatherAt('coast', day, h * 60)).some(w => w.kind === 'neon-rain')
    if (!rainy) continue
    return `Duewater bell: drum and rain agree ${offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : `in ${offset} days`}.`
  }
  return ''
}

function caravanrestAdvice(s: State) {
  if (!s.sites.caravanrest || s.sites.caravanrest === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    if (day < 3 || (day - 3) % 7 !== 0) continue
    if (offset === 0 && s.time >= 19.5 * 60) continue
    return `Caravaner's rest: the drum counts a due day ${offset === 0 ? 'today—be at the wheeltop shrine at dusk' : offset === 1 ? 'tomorrow—be at the wheeltop shrine at dusk' : `in ${offset} days; plan to be at the wheeltop shrine at dusk`}.`
  }
  return ''
}

function tidemillAdvice(s: State) {
  if (!s.sites.tidemill || s.sites.tidemill === 'recovered') return ''
  if (s.time / 60 >= 17 && s.time / 60 < 19.5) return ''
  if (s.time / 60 < 17) return s.inventory.alloy >= 1
    ? 'Tidemill: the strait turns at dusk today—your alloy weight is ready for the wheel.'
    : 'Tidemill: the strait turns at dusk today, but the wheel wants its due—carry two alloy.'
  return 'Tidemill: the strait turns at dusk tomorrow—the wheel waits for its due.'
}

function eelgrassAdvice(s: State) {
  if (!s.sites.eelgrasslamp || s.sites.eelgrasslamp === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    for (const hours of [20, 22, 2, 4]) {
      const t = hours * 60
      if (weatherAt('strand', day, t).kind !== 'neon-rain') continue
      if (offset === 0 && s.time >= t && hours >= 20) continue
      const when = offset === 0 ? 'tonight' : offset === 1 ? 'tomorrow night' : `in ${offset} nights`
      return `Eelgrass lamp: rain on the eelgrass after sundown ${when}—the lamp unseals.`
    }
  }
  return ''
}

function raincatchAdvice(s: State) {
  if (!s.sites.raincatch || s.sites.raincatch === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    for (const hours of [8, 12, 16, 20]) {
      if (weatherAt('dunes', day, hours * 60).kind !== 'neon-rain') continue
      if (offset === 0 && s.time >= hours * 60) continue
      const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : `in ${offset} days`
      return `Raincatch repeater: neon-rain on the dunes ${when}—the tower drinks.`
    }
  }
  return ''
}

function duneanchorAdvice(s: State) {
  if (!s.sites.duneanchor || s.sites.duneanchor === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    for (const hours of [8, 12, 16, 20]) {
      if (weatherAt('dunes', day, hours * 60).kind !== 'ember-dust') continue
      if (offset === 0 && s.time >= hours * 60) continue
      const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : `in ${offset} days`
      return (s.inventory.alloy ?? 0) >= 1
        ? `Dune anchor: ember-dust on the dunes ${when}—your storm due is in the pack.`
        : `Dune anchor: ember-dust on the dunes ${when}, but the stone wants its storm due—carry alloy.`
    }
  }
  return ''
}

function prismshelfAdvice(s: State) {
  if (!s.sites.prismshelf || s.sites.prismshelf === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    for (const hours of [21, 23]) {
      if (weatherAt('coast', day, hours * 60).kind !== 'aurora') continue
      if (offset === 0 && s.time >= hours * 60) continue
      const when = offset === 0 ? 'tonight' : offset === 1 ? 'tomorrow night' : `in ${offset} nights`
      if ((s.inventory.seed ?? 0) < 1) return `Prism shelf: the sky dances ${when}, but the shelf tunes toward living things—carry a glowseed.`
      if ((s.inventory.alloy ?? 0) < 1) return `Prism shelf: the sky dances ${when}, but the shelf wants its tuning weight—carry alloy.`
      return `Prism shelf: the sky dances ${when}—your seed and tuning weight are ready.`
    }
  }
  return ''
}


function dawnlighterAdvice(s: State) {
  if (!s.sites.dawnlighter || s.sites.dawnlighter === 'recovered') return ''
  for (let ahead = 0; ahead < 28; ahead++) {
    const day = s.day + ahead
    if (day < 3 || (day - 3) % 7 !== 0) continue
    // skip today's dawn window if it already passed
    if (ahead === 0 && s.time / 60 >= 8) continue
    if (weatherAt('coast', day, 6.5 * 60).kind !== 'neon-rain') continue
    const when = ahead === 0 ? 'the drum counts a due day today, and the sky promises rain at dawn' : ahead === 1 ? 'the drum counts a due day tomorrow, and the sky promises rain at dawn' : `in ${ahead} days the drum and the rain agree at dawn`
    return `Dawnlighter: ${when}—be at the lamp at first light.`
  }
  return 'Dawnlighter: no rain-dawn due day in the next four weeks—the lamp waits for the sky.'
}


function stormcountAdvice(s: State) {
  if (!s.sites.stormcount || s.sites.stormcount === 'recovered') return ''
  for (let ahead = 0; ahead < 28; ahead++) {
    const day = s.day + ahead
    if (day < 3 || (day - 3) % 7 !== 0) continue
    let ember = false
    for (const h of [8, 12, 16, 20]) {
      if (ahead === 0 && h * 60 <= s.time) continue
      if (weatherAt('dunes', day, h * 60).kind === 'ember-dust') { ember = true; break }
    }
    if (!ember) continue
    const when = ahead === 0 ? 'the drum counts a due day today, and ember-dust is blowing' : ahead === 1 ? 'the drum counts a due day tomorrow, and ember-dust is blowing' : `in ${ahead} days the drum and the dust agree`
    const ration = s.inventory.crop >= 1 ? 'your ration pack is ready' : 'carry a waxed lumenleaf ration'
    return `Stormcount pillar: ${when}—${ration}.`
  }
  return 'Stormcount pillar: no dusty due day in the next four weeks—the pillar keeps its own count.'
}


function emberwardAdvice(s: State) {
  if (!s.sites.emberward || s.sites.emberward === 'recovered') return ''
  for (let ahead = 0; ahead < 14; ahead++) {
    const day = s.day + ahead
    if (ahead === 0 && s.time / 60 >= 19.5) continue
    if (weatherAt('dunes', day, 18 * 60).kind !== 'ember-dust') continue
    const when = ahead === 0 ? 'ember-dust is blowing today and dusk is coming' : ahead === 1 ? 'ember-dust blows tomorrow—be at the stone at dusk' : `in ${ahead} days the dust and the dusk agree`
    const premium = s.inventory.alloy >= 1 ? 'your premium weight is ready' : 'carry one alloy weight'
    return `Emberward stone: ${when}—${premium}.`
  }
  return 'Emberward stone: no dusty dusk in the next two weeks—the stone waits for weather.'
}

function wrecklightAdvice(s: State) {
  if (!s.sites.wrecklight || s.sites.wrecklight === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    for (const hours of [21, 23]) {
      if (weatherAt('strand', day, hours * 60).kind !== 'neon-rain') continue
      if (offset === 0 && s.time >= hours * 60) continue
      const when = offset === 0 ? 'tonight' : offset === 1 ? 'tomorrow night' : `in ${offset} nights`
      return hasCrew(s, 'jax')
        ? `Wrecklight: rain on the strand after dark ${when}—your rigger reads the lying light.`
        : `Wrecklight: rain on the strand after dark ${when}, but the lamp door wants a reader of rigging—bring Jax.`
    }
  }
  return ''
}

function mirrormereAdvice(s: State) {
  if (!s.sites.mirrormere || s.sites.mirrormere === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    for (const hours of [21, 23]) {
      if (weatherAt('coast', day, hours * 60).kind !== 'clear') continue
      if (offset === 0 && s.time >= hours * 60) continue
      const when = offset === 0 ? 'tonight' : offset === 1 ? 'tomorrow night' : `in ${offset} nights`
      return `Mirrormere: a clear night sky over the basin ${when}—the mere will read the stars.`
    }
  }
  return ''
}

function fogwhistleAdvice(s: State) {
  if (!s.sites.fogwhistle || s.sites.fogwhistle === 'recovered') return ''
  for (let offset = 0; offset < 21; offset++) {
    const day = s.day + offset
    if (day < 3 || (day - 3) % 7 !== 0) continue
    const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : `in ${offset} days`
    const crew = s.crew.kael !== undefined
    const alloy = (s.inventory.alloy ?? 0) >= 1
    if (!crew) return `Fogwhistle: the drum counts a due day ${when}, but the whistle valve wants a machinist\'s hands—Kael has never rigged it.`
    if (!alloy) return `Fogwhistle: the drum counts a due day ${when}, but the valve wants one alloy of tuning tithe—carry the plate.`
    return `Fogwhistle: the drum counts a due day ${when}—the whistle valve is ready for your machinist and your tithe.`
  }
  return ''
}

function saltwrightAdvice(s: State) {
  if (s.sites.saltwrightbarge !== 'recovered') return ''
  for (let offset = 0; offset < 7; offset++) {
    const day = s.day + offset
    if (weatherAt('coast', day, 12 * 60).kind !== 'clear') continue
    if (offset === 0 && s.saltDay === s.day) return 'Saltwright\'s Barge: clear sky over the basin today, but the hoppers are already emptied—they refill at dawn.'
    const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : `in ${offset} days`
    return `Saltwright\'s Barge: clear sky over the basin ${when}—the condensers will distill a day\'s yield.`
  }
  return ''
}

function waystationAdvice(s: State) {
  if (!s.sites.waystationnine || s.sites.waystationnine === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    for (const hours of [21, 23, 2, 4]) {
      if (weatherAt('dunes', day, hours * 60).kind !== 'ember-dust') continue
      if (offset === 0 && s.time >= hours * 60 && hours > 12) continue
      const when = offset === 0 ? 'tonight' : offset === 1 ? 'tomorrow night' : `in ${offset} nights`
      return `Waystation Nine: ember-dust on the dunes after dark ${when}—the station keeps storm hours.`
    }
  }
  return ''
}

function stormwatchAdvice(s: State) {
  if (!s.sites.stormwatch || s.sites.stormwatch === 'recovered') return ''
  for (let offset = 0; offset < 21; offset++) {
    const day = s.day + offset
    if (day < 3 || (day - 3) % 7 !== 0) continue
    if (offset === 0 && s.time >= 19.5 * 60) continue
    const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : `in ${offset} days`
    return (s.inventory.seed ?? 0) >= 1
      ? `Stormwatch redoubt: the drum counts a due day ${when}—be at the gate at dusk, your wall seed is ready.`
      : `Stormwatch redoubt: the drum counts a due day ${when}, but the gate wants living seed for the wall—carry a glowseed.`
  }
  return ''
}

function strandwardenAdvice(s: State) {
  if (!s.sites.strandwarden || s.sites.strandwarden === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    if (day < 3 || (day - 3) % 7 !== 0) continue
    const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : `in ${offset} days`
    return (s.inventory.crop ?? 0) >= 1
      ? `Strandwarden bothy: the drum counts a due day ${when}—your ration pack is ready for the watch.`
      : `Strandwarden bothy: the drum counts a due day ${when}, but the hatch wants a provision ration—carry a lumenleaf.`
  }
  return ''
}

function countinghouseAdvice(s: State) {
  if (!s.sites.countinghouse || s.sites.countinghouse === 'recovered') return ''
  for (let offset = 0; offset < 14; offset++) {
    const day = s.day + offset
    if (day < 3 || (day - 3) % 7 !== 0) continue
    const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : `in ${offset} days`
    return hasCrew(s, 'lyra')
      ? `Counting house: the drum counts a due day ${when}—Lyra keeps the count.`
      : `Counting house: the drum counts a due day ${when}, but the door wants a keeper of counts—recruit Lyra first.`
  }
  return ''
}

function tidesapAdvice(s: State) {
  if (!s.sites.tidesap || s.sites.tidesap === 'recovered') return ''
  const read = s.logDays.tidesap
  if (typeof read !== 'number') return ''
  const left = read + 3 - s.day
  if (left <= 0) return 'Tidesap seal: cured—the sap knows you now.'
  return `Tidesap seal: cures in ${left} ${left === 1 ? 'dawn' : 'dawns'}.`
}

function sumplightAdvice(s: State) {
  if (!s.sites.sumplight || s.sites.sumplight === 'recovered') return ''
  for (let offset = 0; offset <= 7; offset++) {
    if (weatherAt('coast', s.day + offset, 21 * 60).kind !== 'neon-rain') continue
    const when = offset === 0 ? 'tonight' : offset === 1 ? 'tomorrow night' : `in ${offset} nights`
    return `Sump light: rain on the water after dark ${when}.`
  }
  return 'Sump light: no rain on the water expected within 7 nights.'
}

function wreckInDust(s: State, id: number) {
  const wreck = WRECKS[id]
  return !!wreck && weatherAt(zoneAt(wreck.x, wreck.y), s.day, s.time).kind === 'ember-dust'
}
const crewReady = (s: State, id: CrewId) => id === 'kael'
  || (id === 'nova' && built(s, 'habitat'))
  || ((id === 'lyra' || id === 'jax') && built(s, 'condenser'))
const nextStoryStructure = (s: State) => structureOrder.find(id => !built(s, id))
export const colonyUnlocked = (s: State) => s.story !== 'landing'
export const sheltersSecured = (s: State) => s.securedDay === s.day
export const campfireStoryAvailable = (s: State) => {
  const hours = s.time / 60
  return caravanArrived(s) && (hours < 5.5 || hours >= 19.5)
}

const CREW_CAMPFIRE_STORIES: [CrewId, string][] = [
  ['lyra', 'Lyra tells how she charted the frontier by lantern light before the relay existed, one triangulation at a time, and how the worst nights for weather were always the best nights for measurements.'],
  ['nova', 'Nova tells how her grandmother numbered the nursery rows after vault combinations, so that anyone who knew the family trade would always know where the strongest seedlings slept.'],
  ['kael', 'Kael tells how he stripped his first relay cabinet at twelve and put it back with three screws left over, and how his mentor made him carry those screws in his pocket for a year as a lesson in attention.'],
  ['jax', 'Jax tells how a rigging crew in the old port could read a storm in the sound of taut rope, and how the best winch hands never looked at the load—they listened to it.'],
  ['kael', 'Kael admits he spent his first quiet night after the Ark opened checking every roof seam twice—not because anything leaked, he says, but because his hands didn’t yet know how to rest in a finished house.'],
  ['nova', 'Nova reads aloud the forty-eighth line she added to her clinic log this morning: “Atmosphere: holding. Outlook: worth planting twice.” She shuts the file before anyone can tease her about poetry.'],
  ['lyra', 'Lyra traces a new contour line in the ash beside the fire. “Old maps ended at the cliff edge,” she says. “Ours starts where people decided to climb down and build a lamp anyway.”'],
  ['jax', 'Jax laughs about jumping the low cable conduit on the way back from Ion Coast. “Gravity’s still rude out here,” he says, “but at least the dust catches you softly.”'],
]

const FRONTIER_CAMPFIRE_STORIES: [SiteId, string][] = [
  ['caravanrest', 'Someone heard the wheeltop shrine lamp still lights itself on due dusks, though no warden has walked the strand in forty years. The road remembers its own count.'],
  ['countinghouse', 'The tally-masters weighed the salt harvest in caravan weeks because every other calendar drowned with the sea. When the last pan dried, the counting house ledger still balanced to the gram. Nobody ever found a mistake in it.'],
  ['pumphouse', 'The pump crews swore the brine lay calmest in the first hour of light, and that a brake freed at dawn sang like a hull in a following sea. They timed their whole lives to a noise most people never hear.'],
  ['drainagepans', 'Ila tells how the saltern crews counted the sea in inches of retreat, and how the last pan harvest was banked not for profit but for whoever walked the strand after the argument ended.'],
  ['sunkendome', 'Tobin tells how the first dome did not fail—the trees simply outvoted it, and the wardens had the good grace to leave the nursery stocked for whoever the rain would bring.'],
  ['auroralmirror', 'Mira tells how the survey teams spent their last vanity on mirrors for the dancing sky, and how the quartermaster of that expedition wrote the cost down as worth it, once, in green ink.'],
  ['sunkengalley', 'Ila tells how the galley\'s sister ship still keeps the reading order of the road, and how the bargemasters trusted sequence more than any lock-smith\'s metal.'],
  ['verdantwall', 'Nova tells how the warden-general planted the wall as a windbreak and ended by raising a judge—how the wall was never meant to keep anyone out, only to ask whether the land behind you was read and kept before it let you through.'],
  ['seedstock', 'Nova tells how the convoy nursery hands fed their seedstock before themselves on the march, and how the vault was taught to know them by what they carried—because a seed, she says, is the one passenger that never gets off the wagon.'],
  ['strandwarden', 'Jax tells how the shore watch stood their rotation in all weathers for one reason: the strand lights were the only stars the small boats ever trusted. Being mistaken for weather, he says, is the oldest insult on the water.'],
  ['lightstair', 'Someone counted the lightkeeper\'s ledger once: forty-one years of oil measurements, and not one entry missed. The stair wore smooth in the middle because she climbed it in every weather the sea could invent.'],
  ['raincatch', 'Kael tells how the east line survey built a water tower in a desert that rains maybe twice a year, and how the keepers logged a century of dust without ever writing the word pointless. That, he says, is what faith looks like with a torque wrench.'],
  ['wardenswharf', 'Jax tells how the harbormaster\'s crane never once lifted for a short weight in forty years, and how the boat crews used to say you could calibrate your own scales against it. Nobody ever tried to cheat it twice.'],
  ['eelgrasslamp', 'Lyra tells how the southern watch hung their last lamp in the eelgrass because glass outlives keepers, and how the tenders swore the lamp knew the difference between weather and noise. The small boats are gone, but the lamp still keeps their hours.'],
  ['tidemill', 'Kael tells how the miller ground for every crew on the shore and never once for herself, and how the wheelbook\'s last measure was left unground on purpose—for whoever the tide would bring. Some people, he says, keep faith by leaving the machine ready.'],
  ['duneanchor', 'Jax tells how the stormmasters moored whole wagon trains against the ember-dust with nothing but deadman irons and honest weight, and how no crew that paid its storm due ever lost a wagon to the wind. The stone, he says, was the only ledger the desert ever balanced.'],
  ['gristkeeper', 'Someone heard the gristkeeper never minded the waiting—that she said the wheel does the work and the keeper does the watching, and a shore watched honestly is never wasted hours. The bench faces the strait to this day.'],
  ['scalehouse', 'Kael tells how the weightmaster never once corrected a boat crew\'s arithmetic in public—she just let the beam speak, and the crews corrected themselves. The best machines, he says, are the ones that make honest people out of everyone who uses them.'],
  ['bondhouse', 'Mira tells how the bondmasters invented the two-proof bond because a single proof is only a promise wearing a uniform. She checked the colony\'s manifests twice after hearing it, and found them honest—but thinner than she liked.'],
  ['stormwatch', 'Someone heard the relief watches never missed a drum day in a hundred years, not once, and that the wall seed they carried at dusk is why anything green survives east of the strait at all. Three proofs, every time, no exceptions—until the sea took the shore road and there was nobody left to carry them.'],
  ['wrecklight', 'Jax tells how a rigger can read a lying light by what it does not do—true beacons sweep, because they are watched; false ones glare, because they are only lit. The wreckers\' tower glared for forty years, he says, and the sea never once mistook it for company.'],
  ['mourninglight', 'Lyra tells how the families of the wrecked did the only thing cartography has ever really been: they put a true mark where the false one stood, and kept it true, and read the names until the reading was the point. That, she says, is what a map is for.'],
  ['prismshelf', 'Nova tells how the tuners swore the prisms could tell a living seed from a dead one at a hundred paces, and how the shelf never once tuned toward stone or steel or anything that was not growing. The aurora, she says, only ever aimed at life—it just needed someone to build the lens.'],
  ['dawnlighter', 'Kael tells how the lamp-keepers trusted no clock and no calendar but the drum and the sky, and how the head lit itself only when all three agreed—because a lamp that lights for less, he says, teaches the shore to stop watching. The best ignition he ever saw, and it never once fired early.'],
  ['glasswright', 'Kael tells how the glasswright never blew the same prism twice, because glass remembers the hands that made it, and sloppy hands make glass that lies about the light. The furnace, he says, fired for ninety years because somebody respected it—and respect is the only fuel that never runs out.'],
  ['wardsmith', 'Kael tells how the wardsmith poured only at dusk because metal remembers the hour it was born, and how the shore crews swore they could tell a dawn-poured nail from a dusk-poured one by the ring. The anvil never once rang for free, he says, and nothing it made ever once broke.'],
  ['stormcount', 'Lyra tells how the storm-counters never once wrote down a number they had not stood inside, and how the pillar\'s hundred years of tally bands are the only honest history of the desert that exists. A count, she says, is a map of time—and this one was drawn in weather, not ink.'],
  ['emberward', 'Jax tells how the caravan masters cursed the toll stone for a hundred years and paid it anyway, because the crews who paid learned to read the dust and the crews who did not are still out there somewhere, uninsured. The stone, he says, was the cheapest weather teacher the desert ever had.'],
  ['burnedwaystation', 'Mira tells the one about the third keeper, who burned her own station plank by plank to keep forty-one strangers warm, and when the caravan companies offered to rebuild it with interest, asked only that they stock the ninth instead—because a waystation is for the night you do not survive without it. Everything else, she says, is bookkeeping.'],
  ['brinebarge', 'Jax tells the one about the last basin crossing—how the bargemasters read the mirrorland not by the sky but by its reflection, because the water held the stars steadier than the air did, and how the helmsmen swore the barge sailed itself on clear nights, the crew just agreed with it.'],
  ['commodorebarge', 'Lyra tells the one about the commodore of the mirrorland fleet—how she followed the water down as it withdrew, deeper every season, because a flagship\'s place is the deepest water left; and how on the last chart she never once wrote the word end, just drew the next sounding and the next, until the ink ran out where the water did.'],
  ['longboat', 'Jax tells the one about the longboat—nine crew, sixteen oars, six days carried over the dry floor, and never once did the hull touch water. The fleet called them deserters for a hundred years, and the rowing master\'s entry calls them neither right nor wrong, just ours. Some nights he says that is the only verdict the basin ever gave anyone.'],
  ['fleetanchorage', 'Lyra tells the one about the fleet anchorage—how the berth-master chalked every hull in and out for forty years, and how on the last morning the board held forty-one departure marks and not one return, because the fleet had scattered after the water, and the berth-master still chalked the board every evening for a year, just in case.'],
  ['fogwhistle', 'Kael tells the one about the fogwhistle—how the mirrorland\'s white mornings were so thick the convoys sailed by sound alone, position called hull to hull, and how the whistle-keeper swore she could tell which barge was answering by the echo, and was never once wrong in forty years.'],
  ['saltwrightbarge', 'Nova tells the one about the saltwright of the mirrorland fleet—how she was the only crewmember who never once looked at the horizon, because her work was the water itself, not where it went; and how on the last day she wrote in the evaporation log: the sea is a delivery mechanism, the salt is the cargo, and cargo does not mourn trucks.'],
  ['mirrorbell', 'Kael tells the one about the convoy bell of the mirrorland fleet—how it called forty years of evening convoys home across the water, rung always by a fed hand at the dusk hour, because the fleet held that a hungry hand rings a thin hour and a thin hour loses boats. Nobody ever once proved it wrong.'],
  ['mirrormere', 'Kael holds his hands flat and level, like a surface. The lens at the mere\'s heart is the oldest instrument on the frontier, he says, and it was never built—only aimed. The pool does the work. You just have to be there when the sky agrees to be read.'],
  ['glassmirage', 'Lyra unrolls no map at all tonight—she just points at the heat-shimmer on the horizon. The glass out there, she says, holds every sky it ever reflected: a hundred years of weather, layered. The first cartographers did not need instruments. They needed somewhere that remembered.'],
  ['waystationnine', 'Mira tells the one about the ninth stationkeeper, who stocked the locker for forty years against storms that came maybe nine times, and wrote in the clock card that the loneliness was the easy part—the hard part was never once being tempted to open the stores on a clear night, for a friend.'],
  ['pilgrimcache', 'Lyra tells how the first charts were walked, not drawn—that the walkers measured the frontier in foot-aches and counted distance in water gourds, and how every map since is just their walking written down. The empty-hands vow, she says, was not poverty. It was the only way to feel the road honestly.'],






]

function campfireStory(s: State) {
  const pool = [...CAMPFIRE_STORIES, ...CREW_CAMPFIRE_STORIES.filter(([id]) => hasCrew(s, id)).map(([, text]) => text), ...FRONTIER_CAMPFIRE_STORIES.filter(([id]) => s.sites[id] === 'recovered').map(([, text]) => text)]
  const story = pool[(s.day + 2) % pool.length]
  if (s.decorations.length) return `${story} Outside, lantern light from the colony decorations makes the ending feel less like survival and more like a home people chose.`
  if (s.arkProjects.length) return `${story} From the restored Ark, a clean answering light makes the ending feel less like escape and more like care.`
  return `${story} Beyond the fire, the unfinished colony listens like another settlement learning how to begin.`
}

export const readyToBuild = (s: State, id: Structure) => built(s, id)
  ? colonyUnlocked(s) && nextTier(s, id) !== undefined
  : !structureOrder.includes(id) ? colonyUnlocked(s)
  : nextStoryStructure(s) === id
  && hasCrew(s, id === 'habitat' ? 'kael' : id === 'condenser' ? 'nova' : 'lyra')
  && (id !== 'relay' || hasCrew(s, 'jax'))

export const chapter = (s: State) => STORY_CHAPTER[s.story]
const crewTarget = (s: State, id: CrewId): Action & Point => ({ type: 'crew', id, ...crewPosition(id, s.time, s.day, hasCrew(s, id), s.arkProjects) })
const archiveTarget = (id: keyof typeof ARCHIVES): Action & Point => ({ type: 'archive', id, ...ARCHIVES[id] })
const relayTarget = (): Action & Point => ({ type: 'activate', ...STRUCTURES.relay })
const shelterCost = { alloy: 1 }
const sampleCost = { crop: 1 }

export function reservesShelterAlloy(s: State, id: Structure, cost: Cost) {
  return chapter(s) === 2 && id !== 'refinery' && !built(s, 'refinery')
    && s.inventory.alloy - (cost.alloy ?? 0) < shelterCost.alloy
}

function salvageTarget(s: State, cost: Cost): (Action & Point) | undefined {
  let nearest: (Action & Point) | undefined
  let distance = Infinity
  for (const [id, wreck] of WRECKS.entries()) {
    if (s.wrecks.includes(id) || !((cost.alloy ?? 0) > s.inventory.alloy && wreck.alloy
      || (cost.circuit ?? 0) > s.inventory.circuit && wreck.circuit)) continue
    const point = world(wreck)
    const delta = Math.hypot(s.x - point.x, s.y - point.y)
    if (delta < distance) {
      distance = delta
      nearest = { type: 'salvage', id, ...wreck }
    }
  }
  return nearest
}

export const onlyVaultSample = (s: State) => s.story === 'sample' && s.inventory.crop === 1

export function objective(s: State) {
  if (needsRest(s, chapterTarget(s))) {
    return s.inventory.crop ? text('objective.lowEnergyCrop', { food: packShortcut('food') }) : text('objective.lowEnergy')
  }
  switch (s.story) {
    case 'triangulate': return text('objective.triangulate')
    case 'glassline': return text('objective.glassline')
    case 'shelter': return canAfford(s.inventory, shelterCost)
      ? text('objective.shelterBring')
      : built(s, 'refinery') ? text('objective.shelterRest')
      : text('objective.shelterSalvage')
    case 'sample':
      if (s.inventory.crop) return text('objective.sampleBring')
      if (s.plot === 'watered') return text('objective.sampleRest')
      if (s.plot === 'ripe') return text('objective.sampleHarvest')
      if (s.plot === 'planted') return text('objective.sampleWater')
      if (s.plot === 'tilled') return s.inventory.seed
        ? text('objective.samplePlant')
        : text('objective.sampleSupply')
      return text('objective.sampleTill')
    case 'vault': return text('objective.vault')
    case 'heartbeat': return text(wardDeskReady(s) ? 'objective.heartbeatDesk' : 'objective.heartbeat')
    case 'secondSignal': return text('objective.secondSignal')
    case 'shoreLog': return text('objective.shoreLog')
    case 'rig': return text('objective.rig')
    case 'sunspoke': return text('objective.sunspoke')
    case 'shoreLink': return text('objective.shoreLink')
    case 'briefing': return text('objective.briefing')
    case 'arkPower': return text('objective.arkPower')
    case 'arkManifest': return text('objective.arkManifest')
    case 'arkOpen': return text('objective.arkOpen')
    case 'epilogue': {
      const activities: string[] = []
      if (caravanArrived(s)) {
        const openRequests = caravanOrder.filter(id => s.caravan.requests[id] !== 'done')
        if (openRequests.includes('mira')) activities.push(text('objective.helpMira'))
        else if (openRequests.length) activities.push(text('objective.helpSettlers', { done: caravanOrder.length - openRequests.length, total: caravanOrder.length }))
      }
      const decorated = decorationOrder.filter(id => s.decorations.includes(id)).length
      if (decorated < decorationOrder.length) activities.push(text('objective.placeDecorations', { done: decorated, total: decorationOrder.length }))
      const restored = arkProjectOrder.filter(id => s.arkProjects.includes(id)).length
      if (restored < arkProjectOrder.length) activities.push(text('objective.restoreArk', { done: restored, total: arkProjectOrder.length }))
      const caches = siteIds.filter(id => s.sites[id] === 'recovered').length
      if (caches < siteIds.length) activities.push(text('objective.recoverCaches', { done: caches, total: siteIds.length }))
      if (facilityOrder.some(id => structureTier(s, id) < 3)) activities.push(text('objective.upgradeStructures'))
      if (skillPoints(s) > 0 || crewOrder.some(id => crewSkillPoints(s, id) > 0)) activities.push(text('objective.trainCrew'))
      if (!activities.length) activities.push(text('objective.explore'))
      return text('objective.epiloguePrefix') + activities.slice(0, 4).join(' · ') + '.'
    }
  }
  if (!hasCrew(s, 'kael')) return text('objective.findKael')
  for (const id of structureOrder) {
    if (built(s, id)) continue
    if (id === 'condenser' && !hasCrew(s, 'nova')) return text('objective.recruitNova')
    if (id === 'relay' && !hasCrew(s, 'lyra')) return text('objective.recruitLyra')
    if (id === 'relay' && !hasCrew(s, 'jax')) return text('objective.recruitJax')
    const cost = buildCost(s, id)
    return canAfford(s.inventory, cost)
      ? text('objective.buildStructure', { name: structureDisplayName(id) })
      : text('objective.structureShortfall', { name: structureDisplayName(id), cost: formatCost(shortfall(s.inventory, cost)) })
  }
  return text('objective.returnRelay')
}

function shortfall(inv: Inventory, cost: Cost): Cost {
  const missing: Cost = {}
  for (const id of Object.keys(cost) as (keyof Inventory)[]) {
    if (inv[id] < cost[id]!) missing[id] = cost[id]! - inv[id]
  }
  return missing
}

function needsRest(s: State, target: Action | undefined) {
  if (target?.type === 'build') return s.energy < constructionEnergy(s)
  if (s.energy > 0) return false
  if (target?.type === 'salvage') return !trained(s, 'fieldKit')
  if (target?.type === 'activate') return !perk(s, 'jax')
  return target?.type === 'crop' && (s.plot !== 'tilled' || s.inventory.seed > 0) && !freeCropAction(s)
}

function freeCropAction(s: State) {
  return (s.plot === 'planted' && structureTier(s, 'condenser') >= 2)
    || (s.plot === 'bare' && trained(s, 'fieldcraft')) || (s.plot === 'ripe' && trained(s, 'logistics'))
}

function freeNurseryAction(s: State) {
  return (s.nursery === 'planted' && structureTier(s, 'condenser') >= 2)
    || (s.nursery === 'bare' && trained(s, 'fieldcraft')) || (s.nursery === 'ripe' && trained(s, 'logistics'))
}

export function storyTarget(s: State): (Action & Point) | undefined {
  const target = chapterTarget(s)
  return needsRest(s, target) ? { type: 'camp', ...CAMP } : target
}

// The optional 04:12 route follows existing permanent station records. Neither a
// new save flag nor a detour is required to bring the caravan home.
function trolleyAvailable(s: State) {
  return s.story === 'shelter' && s.sites.station === 'recovered'
    && zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE)) === 'ruins'
}

export function lastLightLead(s: State) {
  if (s.story !== 'shelter') return
  const station = SITES.station
  if (!s.sites.station) return {
    name: station.name, point: station.log,
    hint: 'Power the departure board at Last Light Station, northwest of the dispatch tower in Glassline Ruins.',
  }
  if (s.sites.station === 'charted') return {
    name: 'Fallen ticket gate', point: station.cache,
    hint: 'The conductor held the 04:12 for families from Tunnel B. Check the spares behind the fallen ticket gate.',
  }
  if (trolleyAvailable(s)) return {
    name: ARCHIVES.tunnelB.name, point: ARCHIVES.tunnelB,
    hint: `Kael can brace the shutters with these spares. A one-way trolley at the Tunnel B tower runs to camp in ${RELIEF_MINUTES} minutes.`,
  }
  return { name: 'The last bunk', hint: 'Kael can brace the shutters with the station spares when he fits the last bunk.' }
}

// The west dome uses the existing relay. Let an older expedition resume from
// its real Fernwake records without treating a visit as a completed broadcast.
function wardDeskReady(s: State) {
  return s.story === 'heartbeat' && s.sites.nursery === 'recovered' && built(s, 'relay')
}

export function carbonCopyLead(s: State) {
  if (s.story !== 'heartbeat' || !built(s, 'relay')) return
  const site = SITES.nursery
  if (!s.sites.nursery) return {
    name: site.name, point: site.log,
    hint: 'Nova: “Philippa unpicked her name on the blanket. I want to know what she chose.” Cycle Fernwake Nursery’s airlock south of the recorder.',
  }
  if (s.sites.nursery === 'charted') return {
    name: 'Fernwake planter', point: site.cache,
    hint: 'Find the carbon copy of Philippa’s ward sheet in the planter southwest of Fernwake Nursery.',
  }
  return {
    name: 'West dome', point: WARD_DESK,
    hint: 'Philippa wrote “Pip. Call it loud.” Send the roll call from the ward desk at the west dome.',
  }
}

export const galleyOpen = (s: State) => s.story === 'arkManifest' || s.story === 'arkOpen' || s.story === 'epilogue'

// A chart can mark an entire fleet. Only a personal reading stamps the record.
export const sledsOpen = (s: State) => s.story === 'epilogue' && s.sites.tide === 'recovered' && !!s.sites.fogwhistle && !!s.logDays?.fogwhistle
export const rowedRecorded = (s: State) => !!s.logDays?.fleetanchorage && !!s.logDays.longboat
const sledClosed = (s: State, id: SledId) => s.time + SLEDS[id].minutes >= 1440

function fleetReply(s: State, id: SiteId) {
  if (s.story !== 'epilogue' || (id !== 'tide' && id !== 'fogwhistle' && id !== 'fleetanchorage' && id !== 'longboat')) return ''
  if (id === 'tide' && s.sites.tide !== 'recovered') return ' Mira: “That’s no echo. Check the names under the tide tables in that locker.”'
  if (id === 'tide' && !sledsOpen(s)) return ' Mira: “Nine names, all marked DESERTERS. The tables point to the Fogwhistle southeast. Read the tuning card. Leave the valve alone.”'
  if (!sledsOpen(s)) return ''
  if (rowedRecorded(s)) return ' Mira rubs out DESERTERS. “What do I put instead?” Jax reads from the oar. “Tell them we rowed.” She writes it nine times.'
  if (id === 'fleetanchorage' || id === 'longboat') {
    return id === 'fleetanchorage'
      ? ' Mira: “Nine hooks for coats. A berth kept for every one of them. Find the Longboat.”'
      : ' Mira: “They carried her for six days. Did anyone keep their places? Try the Fleet Anchorage.”'
  }
  return ` Mira: “Two land sleds below the tuning card. Four tiles south: lamp to the Anchorage for shelter, ${SLEDS.fleetanchorage.minutes} min. Four more east: oar to the Longboat to trace the fleet, ${SLEDS.longboat.minutes} min. One way. Finish before midnight.”`
}

// The shore link borrows the same daily dial as the indoor relay, only
// between decoding the map and handing it to Jax. No second cooldown.
export const nightLineOpen = (s: State) => s.story === 'rig' && built(s, 'relay')

export function nightLineChoice(s: State) {
  if (s.tunedDay === s.day) return 'Relay tuned today. Try tomorrow before Jax rewires it, or take the map straight to him.'
  return 'One daily tune, shared with camp: reel for 1 Circuit and 10 XP, or listen at the horn for 30 XP instead.'
}

function activeFieldTarget(step: StoryStep): (Action & Point) | undefined {
  switch (step) {
    case 'glassline': case 'vault': case 'shoreLog': case 'sunspoke': return archiveTarget(step)
    case 'arkPower': case 'arkManifest': case 'arkOpen': return { type: 'ark', id: step, ...ARK_STATIONS[step] }
  }
}

function chapterTarget(s: State): (Action & Point) | undefined {
  switch (s.story) {
    case 'triangulate': return crewTarget(s, 'lyra')
    case 'shelter':
      if (canAfford(s.inventory, shelterCost)) return crewTarget(s, 'kael')
      if (built(s, 'refinery')) return { type: 'camp', ...CAMP }
      return salvageTarget(s, shelterCost) ?? crewTarget(s, 'kael')
    case 'sample':
      if (s.inventory.crop) return crewTarget(s, 'nova')
      if (s.plot === 'watered') return { type: 'camp', ...CAMP }
      if (s.plot === 'tilled' && !s.inventory.seed && !s.supply) return { type: 'supply', ...SUPPLY }
      return { type: 'crop', ...PLOT }
    case 'heartbeat': return relayTarget()
    case 'secondSignal': return crewTarget(s, 'lyra')
    case 'rig': return crewTarget(s, 'jax')
    case 'shoreLink': return crewTarget(s, 'kael')
    case 'briefing': return crewTarget(s, 'nova')
    case 'glassline': case 'vault': case 'shoreLog': case 'sunspoke':
    case 'arkPower': case 'arkManifest': case 'arkOpen': return activeFieldTarget(s.story)
    case 'epilogue': return
  }
  if (!hasCrew(s, 'kael')) return crewTarget(s, 'kael')
  const structure = nextStoryStructure(s)
  if (!structure) return relayTarget()
  if (structure === 'condenser' && !hasCrew(s, 'nova')) return crewTarget(s, 'nova')
  if (structure === 'relay' && !hasCrew(s, 'lyra')) return crewTarget(s, 'lyra')
  if (structure === 'relay' && !hasCrew(s, 'jax')) return crewTarget(s, 'jax')
  const cost = buildCost(s, structure)
  if (!canAfford(s.inventory, cost)) {
    const salvage = salvageTarget(s, cost)
    if (salvage) return salvage
  }
  return { type: 'build', id: structure, ...STRUCTURES[structure] }
}

export function correctCalibrationPhase(s: State): CalibrationPhase {
  const weather = weatherAt('flats', s.day, 22 * 60).kind
  if (weather === 'neon-rain') return 'cyan'
  if (weather === 'ember-dust') return 'amber'
  return 'violet'
}

export function cacheLockOpen(s: State, id: SiteId) {
  const hours = s.time / 60
  if (id === 'solarspur') return hours >= 5.5 && hours < 12
  if (id === 'signalhive') return s.calibratedDay === s.day
  if (id === 'rootvault') return Boolean(s.frontierCare.rootvault)
  if (id === 'sporeloom') return weatherAt(SITES[id].zone, s.day, s.time).kind === 'neon-rain'
  if (id === 'tidewell') return ['aurora', 'stormglass'].includes(weatherAt(SITES[id].zone, s.day, s.time).kind)
  if (id === 'reefpost') return hours < 5.5 || hours >= 19.5
  if (id === 'heliograph') return hours >= 5.5 && hours < 12 && weatherAt('dunes', s.day, s.time).kind === 'ember-dust'
  if (id === 'bloomvault') return s.nurseryPaired && s.plotPaired
  if (id === 'terminus') return structureTier(s, 'maglev') >= 3 || (s.structures.includes('maglev') && s.maglevRideDay === s.day)
  if (id === 'viaduct') return s.maglevRideDay > 0
  if (id === 'eastreach') return hours >= 17 && hours < 19.5
  if (id === 'mirrorcrag') return hours >= 10 && hours < 14
  if (id === 'tidepools') return Boolean(s.sites.mirrorcrag)
  if (id === 'milepost') return s.day >= 3 && (s.day - 3) % 7 === 0
  if (id === 'wainwright') return s.day >= 3 && (s.day - 3) % 7 === 0 && s.inventory.seed >= 1 && s.inventory.crop >= 1
  if (id === 'keepermark') return hasCrew(s, 'nova')
  if (id === 'switchtower') {
    const last = s.logTrail.lastIndexOf('switchtower')
    return last > 0 && s.logTrail.slice(0, last).includes('terminus')
  }
  if (id === 'tithehouse') return s.inventory.seed >= 1 && s.inventory.crop >= 1
  if (id === 'tollgate') return s.inventory.alloy >= 2
  if (id === 'shrine') return caravanOrder.every(cid => s.caravan.requests[cid] === 'done')
  if (id === 'bargereserve') return s.tithedDay > 0
  if (id === 'sumplight') return weatherAt('coast', s.day, s.time).kind === 'neon-rain' && (hours < 5.5 || hours >= 19.5)
  if (id === 'tidesap') {
    const read = s.logDays[id]
    return typeof read === 'number' && s.day >= read + 3
  }
  if (id === 'auroralmirror') return weatherAt('strand', s.day, s.time).kind === 'aurora'
  if (id === 'sunkendome') return weatherAt('canopy', s.day, s.time).kind === 'neon-rain' && s.inventory.seed >= 1
  if (id === 'gloamlamp') {
    const hours = s.time / 60
    return hours >= 17 && hours < 19.5 && s.inventory.crop >= 1
  }
  if (id === 'stormglassspine') return weatherAt('coast', s.day, s.time).kind === 'stormglass'
  if (id === 'riggersroost') return weatherAt('coast', s.day, s.time).kind === 'neon-rain' && hasCrew(s, 'jax')
  if (id === 'canopylattice') return s.calibratedDay === s.day
  if (id === 'duewaterbell') {
    return weatherAt('coast', s.day, s.time).kind === 'neon-rain' && s.day >= 3 && (s.day - 3) % 7 === 0
  }
  if (id === 'sunkengalley') {
    const last = s.logTrail.lastIndexOf('sunkengalley')
    if (last <= 0) return false
    const before = s.logTrail.slice(0, last)
    const tithe = before.lastIndexOf('tithehouse')
    return tithe >= 0 && before.slice(0, tithe).includes('milepost')
  }
  if (id === 'caravanrest') {
    const hours = s.time / 60
    return hours >= 17 && hours < 19.5 && s.day >= 3 && (s.day - 3) % 7 === 0
  }
  if (id === 'pumphouse') {
    const hours = s.time / 60
    return hours >= 5.5 && hours < 8 && hasCrew(s, 'kael')
  }
  if (id === 'countinghouse') return hasCrew(s, 'lyra') && s.day >= 3 && (s.day - 3) % 7 === 0
  if (id === 'tidemill') return s.time / 60 >= 17 && s.time / 60 < 19.5 && s.inventory.alloy >= 1
  if (id === 'eelgrasslamp') return (s.time < 5.5 * 60 || s.time >= 19.5 * 60) && weatherAt('strand', s.day, s.time).kind === 'neon-rain'
  if (id === 'wardenswharf') return s.day >= 3 && (s.day - 3) % 7 === 0 && s.inventory.alloy >= 1
  if (id === 'waystationnine') { const h = s.time / 60; return weatherAt('dunes', s.day, s.time).kind === 'ember-dust' && (h < 5.5 || h >= 19.5) }
  if (id === 'fogwhistle') { return s.day >= 3 && (s.day - 3) % 7 === 0 && hasCrew(s, 'kael') && s.inventory.alloy >= 1 }
  if (id === 'mirrorbell') { const h = s.time / 60; return h >= 17 && h < 19.5 && hasCrew(s, 'jax') && s.inventory.crop >= 1 }
  if (id === 'mirrormere') { const h = s.time / 60; return weatherAt('coast', s.day, s.time).kind === 'clear' && (h < 5.5 || h >= 19.5) }
  if (id === 'pilgrimcache') return s.inventory.alloy <= 0 && s.inventory.circuit <= 0 && s.inventory.seed <= 0 && s.inventory.crop <= 0
  if (id === 'emberward') return weatherAt('dunes', s.day, s.time).kind === 'ember-dust' && s.time / 60 >= 17 && s.time / 60 < 19.5 && s.inventory.alloy >= 1
  if (id === 'stormcount') return (s.day - 3) % 7 === 0 && s.day >= 3 && weatherAt('dunes', s.day, s.time).kind === 'ember-dust' && s.inventory.crop >= 1
  if (id === 'wardsmith') return s.time / 60 >= 17 && s.time / 60 < 19.5 && s.inventory.alloy >= 1 && s.inventory.circuit >= 1
  if (id === 'glasswright') return s.inventory.seed >= 1 && s.inventory.circuit >= 1
  if (id === 'dawnlighter') {
    const h = s.time / 60
    return (s.day - 3) % 7 === 0 && s.day >= 3 && h >= 5.5 && h < 8 && weatherAt('coast', s.day, s.time).kind === 'neon-rain'
  }
  if (id === 'prismshelf') return weatherAt('coast', s.day, s.time).kind === 'aurora' && s.inventory.seed >= 1 && s.inventory.alloy >= 1
  if (id === 'wrecklight') return (s.time < 5.5 * 60 || s.time >= 19.5 * 60) && weatherAt('strand', s.day, s.time).kind === 'neon-rain' && hasCrew(s, 'jax')
  if (id === 'stormwatch') return s.day >= 3 && (s.day - 3) % 7 === 0 && s.time / 60 >= 17 && s.time / 60 < 19.5 && s.inventory.seed >= 1
  if (id === 'bondhouse') return s.inventory.alloy >= 1 && s.inventory.seed >= 1
  if (id === 'scalehouse') return hasCrew(s, 'kael') && s.inventory.alloy >= 1
  if (id === 'duneanchor') return weatherAt('dunes', s.day, s.time).kind === 'ember-dust' && s.inventory.alloy >= 1
  if (id === 'raincatch') return weatherAt('dunes', s.day, s.time).kind === 'neon-rain'
  if (id === 'strandwarden') return s.day >= 3 && (s.day - 3) % 7 === 0 && s.inventory.crop >= 1
  if (id === 'seedstock') return hasCrew(s, 'nova') && s.inventory.seed >= 1
  if (id === 'verdantwall') {
    return s.sites.countinghouse === 'recovered' && s.sites.pumphouse === 'recovered' && s.sites.caravanrest === 'recovered'
  }
  if (id === 'overlook') return Boolean(s.sites.mirrorcrag && s.sites.tidepools && s.sites.eastreach && s.sites.heliograph)
  return true
}

function puzzleAttempt(s: State, key: string) {
  const next = Math.min(2, (s.puzzleAttempts[key] ?? 0) + 1)
  s.puzzleAttempts[key] = next
  return next
}

export function frontierTriadComplete(s: State) {
  return Boolean(s.frontierTriadDay)
}

export function frontierCareCooldown(s: State, id: FrontierCareSiteId) {
  return Math.max(1, FRONTIER_CARE[id].cooldown - (structureTier(s, 'lodge') >= 2 ? 1 : 0))
}

export function frontierCareReadyIn(s: State, id: FrontierCareSiteId) {
  const last = s.frontierCare[id]
  if (!last) return 0
  return Math.max(0, last + frontierCareCooldown(s, id) - s.day)
}

export function frontierNetworkActive(s: State, id: FrontierSynergySiteId) {
  const signDay = s.frontierSynergy[id]
  const triadDay = (frontierTriadSiteIds as string[]).includes(id) ? s.frontierTriadDay : s.outerTriadDay
  return Boolean(triadDay && signDay && s.day >= signDay && s.day - signDay < FRONTIER_CARE[id].cooldown)
}

export function frontierNetworkResonance(s: State, group: 'frontier' | 'outer') {
  const ids = group === 'frontier' ? frontierTriadSiteIds : outerTriadSiteIds
  const triadDay = group === 'frontier' ? s.frontierTriadDay : s.outerTriadDay
  return Boolean(triadDay && ids.every(id => frontierNetworkActive(s, id)))
}

export function fullNetworkResonance(s: State) {
  return frontierNetworkResonance(s, 'frontier') && frontierNetworkResonance(s, 'outer')
}

export function careSynergyKind(s: State, id: FrontierCareSiteId) {
  const hours = s.time / 60
  if (id === 'solarspur' && hours >= 5.5 && hours < 12) return 'dawn'
  if (id === 'rootvault' && s.sites.rootvault === 'recovered') return 'sequence'
  if (id === 'reefpost' && (hours < 5.5 || hours >= 19.5)) return 'night'
  if (id === 'signalhive' && s.calibratedDay === s.day) return 'signal'
  if (id === 'sporeloom' && weatherAt('canopy', s.day, s.time).kind === 'neon-rain') return 'rain'
  if (id === 'tidewell' && ['aurora', 'stormglass'].includes(weatherAt('coast', s.day, s.time).kind)) return 'charged'
  return undefined
}

export function grandPatternNight(day: number) {
  return weatherAt('canopy', day, 22 * 60).kind === 'neon-rain'
    && ['aurora', 'stormglass'].includes(weatherAt('coast', day, 22 * 60).kind)
}

export function nextGrandPatternNight(day: number, time: number, horizon = 14) {
  const start = time < 12 * 60 ? 0 : 1
  for (let offset = start; offset <= horizon; offset++) {
    if (grandPatternNight(day + offset)) return day + offset
  }
  return 0
}

export function dustglassMorning(day: number) {
  return weatherAt('dunes', day, 8 * 60).kind === 'ember-dust'
}

export function nextDustglassMorning(day: number, time: number, horizon = 14) {
  const start = time < 12 * 60 ? 0 : 1
  for (let offset = start; offset <= horizon; offset++) {
    if (dustglassMorning(day + offset)) return day + offset
  }
  return 0
}

function maglevPairs(s: State) {
  const colonyWest = { x: STRUCTURES.maglev.x - 2, y: STRUCTURES.maglev.y }
  const colonyEast = { x: STRUCTURES.maglev.x + 2, y: STRUCTURES.maglev.y }
  const sidingWest = { x: 68, y: 31 }
  const sidingEast = { x: 70, y: 31 }
  const eastreach = { x: 97, y: 31 }
  const east = s.sites.tithehouse === 'recovered'
    ? [
        {
          a: colonyEast,
          b: sidingWest,
          out: 'east to the siding platform',
          back: 'west to the colony station',
        },
        {
          a: sidingEast,
          b: eastreach,
          out: 'east to Eastreach Halt',
          back: 'west to the siding platform',
        },
      ]
    : [
        {
          a: colonyEast,
          b: eastreach,
          out: 'east to Eastreach Halt',
          back: 'west to the colony station',
        },
      ]
  return [
    {
      a: colonyWest,
      b: { x: 10, y: 25 },
      out: 'west to the terminus',
      back: 'east to the colony station',
    },
    ...east,
  ]
}


export function actionLabel(s: State, a: Action): string {
  if (a.type === 'shore-survey') return a.label
  // A held conversation must not spend supplies that arrived at midnight.
  if (a.type === 'crew' && a.id === 'kael' && hasCrew(s, a.id) && s.story === 'shelter' && canAfford(s.inventory, shelterCost)) {
    return text('action.give', { cost: formatCost(shelterCost) })
  }
  if (a.type === 'crew' && a.id === 'nova' && hasCrew(s, a.id) && s.story === 'sample' && s.inventory.crop) {
    return text('action.give', { cost: formatCost(sampleCost) })
  }
  if (a.type === 'crew') return text(crewReady(s, a.id) && !hasCrew(s, a.id) ? 'action.recruit' : 'action.talk', { name: CREW[a.id].name })
  if (a.type === 'galley') {
    const status = s.caravan.requests.tobin
    if (a.id === 'radio') return status ? 'Call Tobin' : 'Accept Tobin’s job'
    if (a.id === 'bell') return status === 'done' ? 'Ring for Nova' : 'Check dinner bell'
    if (a.id === 'fit') return 'Fit 1 Circuit · +40 XP'
    return status === 'done' ? 'Check cold box' : status ? 'Find 1 Circuit' : 'Inspect cold box'
  }
  if (a.type === 'settler') {
    const settler = CARAVAN_SETTLERS[a.id]
    const status = s.caravan.requests[a.id]
    const cost: Cost = { [settler.request.item]: settler.request.amount }
    if (!status) return text('action.acceptRequest', { request: settler.request.label })
    if (status === 'accepted') return `${text(canAfford(s.inventory, cost) ? 'action.completeRequest' : 'action.findRequest')} · ${formatCost(cost)}`
    const supply = s.caravan.supplies[a.id]
    if (supply && s.day >= supply.readyDay) {
      const offer = settler.supply[supply.count % settler.supply.length]
      const supplyCost: Cost = { [offer.item]: offer.amount }
      if (!supply.accepted) return text('action.acceptSupply', { request: offer.label })
      return `${text(canAfford(s.inventory, supplyCost) ? 'action.completeRequest' : 'action.findRequest')} · ${formatCost(supplyCost)}`
    }
    return text('action.talk', { name: settler.name })
  }
  if (a.type === 'build') {
    const tier = nextTier(s, a.id)
    const name = STRUCTURES[a.id].name
    if (!tier || !readyToBuild(s, a.id)) return text('action.inspect', { name: structureDisplayName(a.id) })
    return text(tier === 1 ? 'action.build' : 'action.upgrade', { name: structureDisplayName(a.id), tier: tierLabel[tier], cost: formatCost(projectCost(s, a.id, tier)) })
  }
  if (a.type === 'salvage') return text(wreckInDust(s, a.id) ? 'action.salvageDust' : 'action.salvage')
  if (a.type === 'camp') return text('action.camp', { forecast: text('weather.' + weatherAt('flats', s.day + 1, 8 * 60).kind) })
  if (a.type === 'supply') return text('action.supply')
  if (a.type === 'archive') return ARCHIVES[a.id].label
  if (a.type === 'reflect') return 'Reflect aboard the Ark'
  if (a.type === 'restore') {
    const project = ARK_PROJECTS[a.id]
    return s.arkProjects.includes(a.id) ? `${project.label} · restored` : `${project.label} · ${formatCost(project.cost)}`
  }
  if (a.type === 'ark') return ARK_STATIONS[a.id].label
  if (a.type === 'activate' && a.via === 'wardDesk') {
    if (perk(s, 'jax')) return text('action.sendPip')
    return text(s.energy ? 'action.sendPipCost' : 'action.deskTired')
  }
  if (a.type === 'activate') return text(s.story === 'heartbeat' ? 'action.activateRollCall' : 'action.activateAnswer')
  if (a.type === 'condense') return s.condensedDay === s.day ? text('action.condenseCooldown') : text('action.condenseReady', { energy: condenseEnergy(s) })
  if (a.type === 'night-line' || (a.type === 'tune' && nightLineOpen(s))) {
    if (s.tunedDay === s.day) return text('action.tuneCooldown')
    return text(a.type === 'night-line' && a.id === 'horn' ? 'action.tuneListen' : 'action.tuneCircuit')
  }
  if (a.type === 'tune') return text(s.tunedDay === s.day ? 'action.tuneCooldown' : 'action.tuneReady')
  if (a.type === 'scan') {
    if (s.scannedDay === s.day) {
      const zones = structureTier(s, 'observatory') >= 2 ? s.discovered : ['flats' as const]
      if (s.arkProjects.includes('signalArchive')) {
        return zones.length > 1
          ? text('action.scanArchiveZones', { count: zones.length })
          : text('action.scanArchiveCooldown')
      }
      return zones.length > 1
        ? text('action.scanZones', { count: zones.length })
        : text('action.scanCooldown', { forecast: weatherAt('flats', s.day + 1, 22 * 60).label })
    }
    return text('action.scanReady', { reward: formatCost({ circuit: scanCircuits(s) }) })
  }
  if (a.type === 'forecast') return s.scannedDay === s.day ? 'Read weather planning board' : 'Weather planning board · scan needed'
  if (a.type === 'meal') return text(s.inventory.emberRoot ? 'action.mealReady' : 'action.mealMissing')
  if (a.type === 'sweep') return 'Sweep the maglev line · 15 min'
  if (a.type === 'maglev') {
    if (!s.structures.includes('maglev')) return 'Maglev line offline'
    const tier = structureTier(s, 'maglev')
    const minutes = (tier >= 2 ? 10 : 20) + (s.maglevJammed ? 10 : 0)
    const energy = tier >= 2 ? 0 : 2
    let direction = 'the maglev line'
    if (a.x !== undefined) for (const pair of maglevPairs(s)) {
      if (pair.a.x === a.x && pair.a.y === a.y) direction = pair.out
      if (pair.b.x === a.x && pair.b.y === a.y) direction = pair.back
    }
    return `Ride ${direction} · ${minutes} min${energy ? ` · ${energy} energy` : ''}${s.maglevJammed ? ' · dust drifts' : ''}`
  }
  if (a.type === 'travel') {
    const zone = a.zone ?? nextTravelZone(s)
    return zone && travelDestinations(s).includes(zone) ? text('action.travelReady', { zone: ZONES[zone].name, minutes: travelTimeMinutes(s) }) : text('action.travelOffline')
  }
  if (a.type === 'campfire') return s.campfireStoryDay === s.day ? 'Campfire stories · tomorrow' : 'Listen to campfire story'
  if (a.type === 'calibrate') return `Calibrate ${a.id} phase`
  if (a.type === 'site-care') {
    const care = FRONTIER_CARE[a.id]
    if (!s.sites[a.id]) return `${care.label} · field record needed`
    const readyIn = frontierCareReadyIn(s, a.id)
    if (readyIn) return `${care.label} · ready in ${readyIn} day${readyIn === 1 ? '' : 's'}`
    return careSynergyKind(s, a.id) ? `${care.label} · +1 bonus` : care.label
  }
  if (a.type === 'secure') {
    if (sheltersSecured(s)) return text('action.secureCooldown')
    const forecast = text('weather.' + weatherAt('flats', s.day + 1, 8 * 60).kind)
    return text('action.secureReady', { forecast })
  }
  if (a.type === 'decorate') {
    const decoration = DECORATIONS[a.id]
    if (s.decorations.includes(a.id)) {
      if (decorationRestyleUnlocked(s)) return `Restyle ${decoration.name} · ${DECORATION_VARIANTS[nextDecorationVariant(s, a.id)].name}`
      return `${decoration.name} · placed`
    }
    return `Place ${decoration.name} · ${formatCost(decoration.cost)}`
  }
  if (a.type === 'smelt') return s.smeltedDay === s.day ? text('action.smeltCooldown') : text('action.smeltReady', { circuits: smeltCircuits(s) })
  if (a.type === 'nursery') return text('nursery.' + s.nursery)
  if (a.type === 'sled') {
    const run = SLEDS[a.id]
    return sledClosed(s, a.id) ? run.name + ' · closed' : `Ride: ${run.name} · ${run.minutes} min`
  }
  if (a.type === 'site-log') return SITES[a.id].log.name
  if (a.type === 'site-cache') {
    if (a.id === 'tithehouse' && s.sites[a.id] === 'recovered') return s.tithedDay === s.day ? 'Tithe chest · paid today' : 'Offer a tithe · 1 Glowseed + 1 Lumenleaf'
    if ((REST_CAMPS as readonly string[]).includes(a.id) && s.sites[a.id] === 'recovered') return s.time / 60 >= 5.5 && s.time / 60 < 17 ? 'Rest until dusk' : 'Rest until first light'
    if (a.id === 'waystationnine' && s.sites[a.id] === 'recovered') {
      if (s.stationDay === s.day) return 'Stores · taken tonight'
      const h = s.time / 60
      return weatherAt('dunes', s.day, s.time).kind === 'ember-dust' && (h < 5.5 || h >= 19.5) ? 'Take the storm stores' : 'The station keeps storm hours'
    }
    if (a.id === 'glasswright' && s.sites[a.id] === 'recovered') return s.furnaceDay === s.day ? 'Furnace · lit today' : 'Fire the furnace · 1 Alloy + 1 Glowseed'
    if (a.id === 'saltwrightbarge' && s.sites[a.id] === 'recovered') {
      if (s.saltDay === s.day) return 'Hoppers · taken today'
      return weatherAt('coast', s.day, s.time).kind === 'clear' ? 'Lift the day\'s yield' : 'The pans wait for a clear sky'
    }
    if (s.sites[a.id] === 'charted' && !cacheLockOpen(s, a.id)) {
      if (a.id === 'solarspur') return 'Sunspire cache · panel sign'
      if (a.id === 'signalhive') return 'Signal Hive cache · phase handshake'
      if (a.id === 'rootvault') return 'Rootvault cache · arch sign'
      if (a.id === 'sporeloom') return 'Sporeloom cache · rain valves'
      if (a.id === 'reefpost') return 'Reeflight cache · tide flashes'
      if (a.id === 'tidewell') return 'Tidewell cache · charged lens'
      if (a.id === 'heliograph') return 'Heliograph cache · dusty first light'
      if (a.id === 'bloomvault') return 'Bloomvault cache · paired crops'
      // The label also keys a held field action. An inspection must not become a recovery.
      return text('action.lockedCache')
    }
    return text('action.siteCache')
  }
  if (s.plot === 'planted' && !built(s, 'condenser')) return text('crop.needsCondenser')
  return text('crop.' + s.plot)
}

export function interact(s: State, a: Action, feedback?: (effect: InteractionEffect) => void): string {
  const report = (text: string, effect: InteractionEffect = 'denied') => {
    feedback?.(effect)
    return text
  }
  if (a.type === 'shore-survey') {
    const target = currentTarget(s)
    if (target?.type !== 'shore-survey' || target.id !== a.id || target.stamp !== a.stamp) return report('The survey action has changed. Check the current marker.')
    return report(applyShoreAction(s, target), 'talk')
  }
  if (a.type === 'sled') {
    const here = currentTarget(s)
    if (here?.type !== 'sled' || here.id !== a.id || a.day !== s.day) return report('No sled waiting here.')
    const run = SLEDS[a.id]
    if (sledClosed(s, a.id)) return report(`The ${run.name} run takes ${run.minutes} min. Too late to finish before midnight. Try again after 00:00.`)
    const log = SITES[a.id].log
    const arrival = world({ x: log.x, y: log.y + 2 })
    if (!canOccupy(s, arrival.x, arrival.y)) return report('The landing is blocked.')
    advanceMinutes(s, run.minutes)
    Object.assign(s, arrival)
    const clue = a.id === 'fleetanchorage' ? 'Read the berth board' : 'Read the rowing master’s entry'
    return report(`The sled skims dry salt for ${run.minutes} min. ${clue} 2 tiles north. Return on foot.`, 'signal')
  }
  if (a.type === 'site-log') {
    const firstVisit = !s.sites[a.id]
    if (firstVisit) s.sites[a.id] = 'charted'
    if (typeof s.logDays[a.id] !== 'number') s.logDays[a.id] = s.day
    s.logTrail.push(a.id)
    if (s.logTrail.length > 4) s.logTrail.splice(0, s.logTrail.length - 4)
    if (a.id === 'overlook' && !firstVisit && s.frontierCompleteDay > 0) {
      if (s.day - s.reviewDay < 7 && s.reviewDay > 0) {
        return report(`The cartographer's slate is still fair-copying this week's review. It will want fresh eyes in ${7 - (s.day - s.reviewDay)} days.`, 'talk')
      }
      s.reviewDay = s.day
      reward(s, 10)
      const reviews = [
        'You take the cartographer’s review. The frontier you mapped is holding: rail swept, tithes counted, vaults read. The slate adds one fair copy to the archive and pays the review stipend. +10 XP.',
        'You take the cartographer’s review. This week you trace how the water sits lower in the pans, how the lanternfish shoal drifts a length further out. The frontier is a living document; the slate pays for the errata. +10 XP.',
        'You take the cartographer’s review. You correct two contour lines the wind redrew in the dunes and note the auroral mirror’s patient arithmetic still holds. The archive grows by one honest page. +10 XP.',
        'You take the cartographer’s review. Some weeks there is nothing new to write, and writing exactly that is the job. The slate accepts the blank truth and pays the stipend. +10 XP.',
      ]
      return report(reviews[Math.floor(s.day / 7) % reviews.length], 'salvage')
    }
    const reply = a.id === 'station' && s.story === 'shelter' && s.sites.station === 'charted'
      ? ' Lyra: “Held. Not cancelled. Someone stayed.”'
      : a.id === 'nursery' && s.story === 'heartbeat' && s.sites.nursery === 'charted'
        ? ' Nova: “Bed twelve. That’s her row. Look inside the planter for the carbon copy.”' : ''
    return report(SITES[a.id].log.text + reply + fleetReply(s, a.id), firstVisit ? 'discover' : 'talk')
  }
  if (a.type === 'site-cache') {
    if (!s.sites[a.id]) return report('No cache located. Check the landmark’s field record.')
    if (s.sites[a.id] === 'recovered') {
      if ((REST_CAMPS as readonly string[]).includes(a.id)) {
        const hours = s.time / 60
        if (hours >= 5.5 && hours < 17) {
          s.time = 17 * 60
          s.energy = maxEnergy(s)
          reward(s, 5)
          return report('You rest in the keeper\'s camp until dusk—the fire low, the watch honest, the road patient. You wake restored. The waiting was the craft. +5 XP.', 'rest')
        }
        if (hours >= 17) {
          const production = nextDay(s)
          s.time = 5.5 * 60
          s.energy = maxEnergy(s)
          reward(s, 5)
          return report('You rest in the keeper\'s camp until first light—the fire low, the watch honest, the road patient. You wake restored. The waiting was the craft. +5 XP.' + (production ? ' ' + production : ''), 'rest')
        }
        s.time = 5.5 * 60
        s.energy = maxEnergy(s)
        reward(s, 5)
        return report('You rest in the keeper\'s camp until first light—the fire low, the watch honest, the road patient. You wake restored. The waiting was the craft. +5 XP.', 'rest')
      }
      if (a.id === 'waystationnine') {
        const h = s.time / 60
        const stormNight = weatherAt('dunes', s.day, s.time).kind === 'ember-dust' && (h < 5.5 || h >= 19.5)
        if (!stormNight) return report('The station keeps storm hours—the locker only opens when ember-dust falls on the dunes after dark.')
        if (s.stationDay === s.day) return report('The locker stands open but empty tonight—the station dispenses once a storm, no more. The clock card is exact about it.')
        s.stationDay = s.day
        s.inventory.crop += 1
        s.inventory.seed += 1
        reward(s, 10)
        return report('The clockwork locker turns over for the storm night: one waxed lumenleaf ration and one glowseed of the station\'s keeping, dispensed exact as the clock card promised. The station was built for the desperate. +10 XP.', 'salvage')
      }
      if (a.id === 'saltwrightbarge') {
        const clear = weatherAt('coast', s.day, s.time).kind === 'clear'
        if (!clear) return report('The evaporation pans lie dull under the weather—the saltwright\'s log is exact: the brine only gives on a clear day, same as it did on the water.')
        if (s.saltDay === s.day) return report('The hoppers stand empty until tomorrow—the saltwright\'s rule, painted on the pan rims: a hopper emptied twice in a day is a hopper emptied forever.')
        s.saltDay = s.day
        s.inventory.alloy += 1
        s.inventory.seed += 1
        reward(s, 10)
        return report('You lift the day\'s yield from the condenser hoppers—reagent salt pressed into an alloy ingot\'s worth of trade plate and a glowseed\'s worth of condensed brine-crystal, the day\'s clear sky distilled and weighed. The pans are already refilling themselves from the brined floor. +1 alloy, +1 glowseed, +10 XP.')
      }
      if (a.id === 'glasswright') {
        if (s.furnaceDay === s.day) return report('The furnace is already lit today—glass anneals on its own hours, not yours.')
        if (s.inventory.alloy < 1 || s.inventory.seed < 1) return report('The furnace mouth reads empty hands. It still fires for the old charge: one alloy weight and one living glowseed together, no more often than once a day.')
        s.inventory.alloy -= 1
        s.inventory.seed -= 1
        s.inventory.circuit += 2
        s.furnaceDay = s.day
        reward(s, 15)
        return report('You feed the furnace its old charge—one alloy weight, one living glowseed—and the brick mouth breathes orange for the first time in a century. By the annealing arch, two fresh-wound circuit spools cool in the ash-felt, exact as the batch book promised. +15 XP.', 'salvage')
      }
      if (a.id !== 'tithehouse') return report('The cache is empty.')
      if (s.tithedDay === s.day) return report('The tithe chest has already paid out today. Its resin seal is recharging the count.')
      if (s.inventory.crop < 1 || s.inventory.seed < 1) return report('The tithe chest reads empty hands. It still pays for honest tithes: one Lumenleaf and one Glowseed together, no more often than once a day.')
      s.inventory.crop -= 1
      s.inventory.seed -= 1
      s.inventory.alloy += 2
      s.inventory.circuit += 1
      s.tithedDay = s.day
      reward(s, 10)
      return report('You lay a fresh tithe on the resin seal—one Lumenleaf, one Glowseed—and the chest pays out two rail-braced alloy straps and a circuit spool, exact as any ledger. +10 XP.', 'salvage')
    }
    if (!cacheLockOpen(s, a.id)) {
      const lock = CACHE_LOCKS[a.id]
      if (!lock) return report('The cache lock does not answer yet.')
      const attempt = puzzleAttempt(s, `cache-${a.id}`)
      return report(attempt >= 2 || structureTier(s, 'lodge') >= 1 ? `${lock.closed} ${lock.hint}` : lock.closed)
    }
    s.sites[a.id] = 'recovered'
    const { loot, text } = SITES[a.id].cache
    transfer(s.inventory, loot, 1)
    let bonus = ''
    if (structureTier(s, 'lodge') >= 3) {
      const first = Object.keys(loot)[0] as keyof Cost
      s.inventory[first] += 1
      bonus = ` The lodge survey notes reveal one bonus ${ITEMS[first].name.toLowerCase()}.`
    }
    if (a.id === 'keepermark' && hasCrew(s, 'nova')) practice(s, 'nova', 25)
    if (a.id === 'dredgerfloat' && hasCrew(s, 'jax')) practice(s, 'jax', 25)
    if (a.id === 'switchtower' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'mirrorcrag' && hasCrew(s, 'lyra')) practice(s, 'lyra', 25)
    if (a.id === 'sunkendome' && hasCrew(s, 'nova')) practice(s, 'nova', 25)
    if (a.id === 'beachedbuoy' && hasCrew(s, 'lyra')) practice(s, 'lyra', 25)
    if (a.id === 'drainagepans' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'pumphouse' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'auroralmirror' && hasCrew(s, 'jax')) practice(s, 'jax', 25)
    if (a.id === 'wardenswharf' && hasCrew(s, 'jax')) practice(s, 'jax', 25)
    if (a.id === 'mourninglight' && hasCrew(s, 'lyra')) practice(s, 'lyra', 25)
    if (a.id === 'prismshelf' && hasCrew(s, 'nova')) practice(s, 'nova', 25)
    if (a.id === 'dawnlighter' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'glasswright' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'wardsmith' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'stormcount' && hasCrew(s, 'lyra')) practice(s, 'lyra', 25)
    if (a.id === 'emberward' && hasCrew(s, 'jax')) practice(s, 'jax', 25)
    if (a.id === 'brinebarge' && hasCrew(s, 'jax')) practice(s, 'jax', 25)
    if (a.id === 'mirrorbell' && hasCrew(s, 'jax')) practice(s, 'jax', 25)
    if (a.id === 'mirrormere' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'glassmirage' && hasCrew(s, 'lyra')) practice(s, 'lyra', 25)
    if (a.id === 'pilgrimcache' && hasCrew(s, 'lyra')) practice(s, 'lyra', 25)
    if (a.id === 'wrecklight' && hasCrew(s, 'jax')) practice(s, 'jax', 25)
    if (a.id === 'scalehouse' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'duneanchor' && hasCrew(s, 'jax')) practice(s, 'jax', 25)
    if (a.id === 'raincatch' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'eelgrasslamp' && hasCrew(s, 'lyra')) practice(s, 'lyra', 25)
    if (a.id === 'tidemill' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'verdantwall' && hasCrew(s, 'nova')) practice(s, 'nova', 25)
    let toll = ''
    if (a.id === 'tollgate') {
      s.inventory.alloy -= 2
      toll = ' The toll scale keeps two alloy, exact as the plate promised.'
    }
    if (a.id === 'wardenswharf') {
      s.inventory.alloy -= 1
      toll = ' The crane keeps one alloy weight, exact as the slate promised.'
    }
    if (a.id === 'tidemill') {
      s.inventory.alloy -= 1
      toll = ' The wheel keeps one alloy weight, exact as the wheelbook promised.'
    }
    if (a.id === 'duneanchor') {
      s.inventory.alloy -= 1
      toll = ' The anchor stone keeps one alloy weight, exact as the mooring log promised.'
    }
    if (a.id === 'fogwhistle') {
      s.inventory.alloy -= 1
      toll = ' The whistle valve keeps one alloy weight, exact as the tuning card promised.'
    }
    if (a.id === 'fogwhistle' && hasCrew(s, 'kael')) practice(s, 'kael', 25)
    if (a.id === 'scalehouse') {
      s.inventory.alloy -= 1
      toll = ' The great scale keeps one alloy weight, exact as the ledger promised.'
    }
    if (a.id === 'bondhouse') {
      s.inventory.alloy -= 1
      toll = ' The bondhouse holds one alloy bond, exact as the bond book promised.'
    }
    if (a.id === 'prismshelf') {
      s.inventory.alloy -= 1
      toll = ' The prism shelf keeps one alloy weight, exact as the prism book promised.'
    }
    if (a.id === 'wardsmith') {
      s.inventory.alloy -= 1
      toll = ' The anvil keeps one alloy weight, exact as the tally iron promised.'
    }
    if (a.id === 'emberward') {
      s.inventory.alloy -= 1
      toll = ' The stone keeps one alloy weight, exact as the toll plate promised.'
    }
    reward(s, 30)
    let chain = ''
    if (a.id === 'nursery' && s.story === 'heartbeat') {
      chain = ' In green pencil under PHILIPPA: “Pip. Call it loud.” Nova: “The ward desk at the west dome can patch us into the relay.”'
    }
    if (a.id === 'tide') chain = fleetReply(s, a.id)
    if (a.id === 'station' && s.story === 'shelter') {
      chain = ' Kael: “Those pins will brace the shutters. There’s a relief trolley at the Tunnel B tower south of the gate.”'
    }
    if (a.id === 'tithehouse') chain = ' The tollkeepers\' platform coupling hums back to life—the siding is a maglev stop again, west end for the colony, east end for the halt.'
    if (a.id === 'dredgerfloat' && !s.sites.sumplight) {
      s.sites.sumplight = 'charted'
      chain = ' The tarred tide-chart marks the sump light southeast—it is charted on your sector map now.'
    }
    if (a.id === 'beachedbuoy' && !s.sites.drainagepans) {
      s.sites.drainagepans = 'charted'
      chain = ' The salt-crusted survey peg marks the drainage pans further south—they are charted on your sector map now.'
    }
    if (a.id === 'prismshelf' && !s.sites.tunersrest) {
      s.sites.tunersrest = 'charted'
      chain = ' The prism book\'s back cover marks the tuner\'s rest down the shore—it is charted on your sector map now.'
    }
    if (a.id === 'longboat') {
      const hulls = ['fleetanchorage', 'fogwhistle', 'saltwrightbarge', 'commodorebarge', 'mirrorbell'] as const
      const uncharted = hulls.filter(id => !s.sites[id])
      if (uncharted.length) {
        for (const id of uncharted) s.sites[id] = 'charted'
        chain = ' The rowing master\'s chart marks every hull of the fleet they passed on the way out—' + uncharted.length + (uncharted.length === 1 ? ' hull is' : ' hulls are') + ' charted on your sector map now.'
      }
    }
    if (a.id === 'saltwrightbarge' && !s.sites.fleetanchorage) {
      s.sites.fleetanchorage = 'charted'
      chain = ' The saltwright\'s evaporation log ends with a berth note—the fleet\'s night anchorage southeast is charted on your sector map now.'
    }
    if (a.id === 'mirrorbell' && !s.sites.fogwhistle) {
      s.sites.fogwhistle = 'charted'
      chain = ' The ringing card\'s margin lists the fleet\'s signals in order—and the last entry, the fog-signal tender in the west basin, is charted on your sector map now.'
    }
    if (a.id === 'commodorebarge' && !s.sites.mirrorbell) {
      s.sites.mirrorbell = 'charted'
      chain = ' The last chart\'s margin marks the bell barge southeast across the deep floor—it is charted on your sector map now.'
    }
    if (a.id === 'waystationnine' && !s.sites.burnedwaystation) {
      s.sites.burnedwaystation = 'charted'
      chain = ' The clock card\'s margin marks the ruin of waystation three west along the old crossing—it is charted on your sector map now.'
    }
    if (a.id === 'brinebarge' && !s.sites.mirrormere) {
      s.sites.mirrormere = 'charted'
      chain = ' The star chart in the strongbox marks the mirrormere east across the basin—it is charted on your sector map now.'
    }
    if (a.id === 'glassmirage' && !s.sites.waystationnine) {
      s.sites.waystationnine = 'charted'
      chain = ' The waybill in the copper tube marks Waystation Nine east across the interior—it is charted on your sector map now.'
    }
    if (a.id === 'pilgrimcache' && !s.sites.pilgrimrest) {
      s.sites.pilgrimrest = 'charted'
      chain = ' The vow stone\'s underside marks the pilgrim\'s rest in the lee of the next dune—it is charted on your sector map now.'
    }
    if (a.id === 'emberward' && !s.sites.wardkeepershollow) {
      s.sites.wardkeepershollow = 'charted'
      chain = ' The toll plate\'s underside marks the wardkeeper\'s hollow in the stone\'s lee—it is charted on your sector map now.'
    }
    if (a.id === 'stormcount' && !s.sites.countersrest) {
      s.sites.countersrest = 'charted'
      chain = ' The tally stone\'s underside marks the counter\'s rest in the lee of the pillar—it is charted on your sector map now.'
    }
    if (a.id === 'wardsmith' && !s.sites.smithslean) {
      s.sites.smithslean = 'charted'
      chain = ' The tally iron\'s back face marks the smith\'s lean down the shore—it is charted on your sector map now.'
    }
    if (a.id === 'dawnlighter' && !s.sites.lamptender) {
      s.sites.lamptender = 'charted'
      chain = ' The rota\'s back page marks the lamptender\'s cot below the lamp—it is charted on your sector map now.'
    }
    if (a.id === 'wrecklight' && !s.sites.mourninglight) {
      s.sites.mourninglight = 'charted'
      chain = ' A victim\'s manifest in the strongbox marks the mourning light north along the strand—it is charted on your sector map now.'
    }
    if (a.id === 'tidemill' && !s.sites.gristkeeper) {
      s.sites.gristkeeper = 'charted'
      chain = ' The wheelbook\'s margin marks the gristkeeper\'s rest up the shore—it is charted on your sector map now.'
    }
    if (a.id === 'strandwarden' && !s.sites.lightstair) {
      s.sites.lightstair = 'charted'
      chain = ' The rota\'s final margin note marks the lightkeeper\'s stair east along the strand—it is charted on your sector map now.'
    }
    if (a.id === 'lanternshoal' && !s.sites.sunkengalley) {
      s.sites.sunkengalley = 'charted'
      chain = ' The tarred tide-table marks the sunken galley southeast—it is charted on your sector map now.'
    }
    let completion = ''
    const railArcSites = ['viaduct', 'eastreach', 'switchtower', 'tithehouse', 'milepost', 'keepermark', 'wainwright'] as const
    if (!s.railArcDay && railArcSites.every(id => s.sites[id] === 'recovered')) {
      s.railArcDay = s.day
      reward(s, 50)
      completion = ' Every lock on the old line has now answered you—the frontier reads you as a circuit rider. +50 XP.'
    }
    const eastArcSites = ['verdantwall', 'seedstock', 'strandwarden', 'lightstair', 'raincatch', 'wardenswharf', 'eelgrasslamp', 'tidemill', 'gristkeeper', 'duneanchor', 'scalehouse', 'bondhouse', 'stormwatch'] as const
    if (!s.eastArcDay && eastArcSites.every(id => s.sites[id] === 'recovered')) {
      s.eastArcDay = s.day
      reward(s, 75)
      completion += ' Every cache on the eastern shore has now answered you—wall to redoubt, anchor to bondhouse. The frontier reads you as a shore warden. +75 XP.'
    }
    const coastArcSites = ['prismshelf', 'tunersrest', 'dawnlighter', 'lamptender', 'glasswright', 'wardsmith', 'smithslean'] as const
    if (!s.coastArcDay && coastArcSites.every(id => s.sites[id] === 'recovered')) {
      s.coastArcDay = s.day
      reward(s, 50)
      completion += ' Every cache on the keeper\'s coast has now answered you—shelf to anvil, lamp to lean. The shore reads you as a coast keeper. +50 XP.'
    }
    const rimArcSites = ['stormcount', 'countersrest', 'emberward', 'wardkeepershollow', 'pilgrimcache', 'pilgrimrest'] as const
    if (!s.rimArcDay && rimArcSites.every(id => s.sites[id] === 'recovered')) {
      s.rimArcDay = s.day
      reward(s, 50)
      completion += ' Every cache on the pilgrim\'s rim has now answered you—pillar to hollow, stone to rest. The frontier reads you as a rim walker. +50 XP.'
    }
    const interiorArcSites = ['glassmirage', 'waystationnine', 'brinebarge', 'mirrormere'] as const
    if (!s.interiorArcDay && interiorArcSites.every(id => s.sites[id] === 'recovered')) {
      s.interiorArcDay = s.day
      reward(s, 50)
      completion += ' Every cache in the interior basin has now answered you—crater to waystation, barge to mere. The mirrorland reads you as a basin walker. +50 XP.'
    }
    const graveyardArcSites = ['longboat', 'fleetanchorage', 'fogwhistle', 'saltwrightbarge', 'commodorebarge', 'mirrorbell'] as const
    if (!s.graveyardArcDay && graveyardArcSites.every(id => s.sites[id] === 'recovered')) {
      s.graveyardArcDay = s.day
      reward(s, 50)
      completion += ' Every hull in the graveyard has answered you—anchorage to whistle, working barge to flagship to bell, and the longboat that refused to wait. The fleet that never admitted its ending has admitted you instead. The basin reads you as a graveyard walker. +50 XP.'
    }
    const strandArcSites = ['beachedbuoy', 'drainagepans', 'sunkendome', 'auroralmirror', 'caravanrest', 'countinghouse', 'pumphouse', 'gristkeeper', 'wrecklight', 'mourninglight'] as const
    if (!s.strandArcDay && strandArcSites.every(id => s.sites[id] === 'recovered')) {
      s.strandArcDay = s.day
      reward(s, 75)
      completion += ' Every cache on the saltstrand has now answered you—buoy to mourning light, pans to pump house. The frontier reads you as a strand keeper. +75 XP.'
    }
    if (!s.frontierCompleteDay && siteIds.every(id => s.sites[id] === 'recovered')) {
      s.frontierCompleteDay = s.day
      reward(s, 100)
      completion += ' Every cache on the frontier has answered you—depot to sump light, first winter to this dawn. The map is complete, and it is yours. +100 XP.'
    }
    return report(text + ' Recovered ' + formatCost(loot) + '. +30 XP.' + toll + chain + bonus + completion, 'salvage')
  }
  if (a.type === 'galley') {
    if (!galleyOpen(s)) return report('The galley needs shore power.')
    const status = s.caravan.requests.tobin
    if (status === 'done') {
      if (a.id === 'bell') return report('Three knocks. Tobin hands Nova the bell. “House rule. Ringer eats first.” “I don’t eat.” “Then what do we do first?” Nova puts the bell down. “Five minutes. Sit with me.”', 'signal')
      return report('The cold box hums. Two bowls wait by the lamp. Tobin: “Ring the bell on the right. Tell Nova it’s her turn.”', 'talk')
    }
    if (!status) {
      if (a.id !== 'radio') return report('A note in axle grease: “Call Tobin on the middle radio first.”', 'talk')
      interact(s, { type: 'settler', id: 'tobin' })
      return report('Tobin: “Nova set forty-seven places, then went back on duty. Help me set one for her.” Job accepted. Fit 1 Circuit to the cold box on the left.', 'talk')
    }
    if (a.id === 'fit' && s.inventory.circuit && a.x === s.x && a.y === s.y && a.day === s.day) {
      if (s.day + 3 > 100000 || s.xp + 40 > 1000000 || crewOrder.some(id => (s.crew[id] ?? 0) + 40 > 1000000)) {
        return report('Job would exceed save limits. You keep the Circuit.')
      }
      return interact(s, { type: 'settler', id: 'tobin' }, feedback) + ' Ring the bell on the right for Nova.'
    }
    if (s.inventory.circuit) return report('Tobin: “Fit 1 Circuit to the cold box on the left. Then we can call Nova in.”', 'talk')
    return report(s.sites.tide === 'recovered'
      ? 'Tobin: “Locker’s empty. Bring 1 Circuit from camp for the cold box.”'
      : 'Tobin: “Tidemark’s locker has two Circuits. Play the tide recorder southwest of here, then look southeast of the post.”', 'talk')
  }
  if (a.type === 'settler') {
    if (!caravanArrived(s)) return report('The caravan has not reached Neonstead yet.')
    const settler = CARAVAN_SETTLERS[a.id]
    const status = s.caravan.requests[a.id]
    const cost: Cost = { [settler.request.item]: settler.request.amount }
    if (!status) {
      s.caravan.requests[a.id] = 'accepted'
      return report(`${settler.name} shows you the work. “If you can spare ${settler.request.label}, we can settle properly.” Request accepted.`, 'talk')
    }
    if (status === 'accepted') {
      if (!canAfford(s.inventory, cost)) return report(`${settler.name}’s request is still open. You still need ${formatCost(cost)}.`)
      transfer(s.inventory, cost, -1)
      s.caravan.requests[a.id] = 'done'
      s.caravan.supplies[a.id] = { count: 0, readyDay: s.day + 3, accepted: false }
      reward(s, 40)
      return report(`${settler.request.complete} +40 XP.`, 'build')
    }
    const supply = s.caravan.supplies[a.id]
    if (supply && s.day >= supply.readyDay) {
      const offer = settler.supply[supply.count % settler.supply.length]
      const supplyCost: Cost = { [offer.item]: offer.amount }
      if (!supply.accepted) {
        supply.accepted = true
        return report(`${settler.name} has a small supply request: “If you can spare ${offer.label}, the camp can keep its rhythm.” There is no deadline.`, 'talk')
      }
      if (!canAfford(s.inventory, supplyCost)) return report(`${settler.name}’s supply request is still open. You still need ${formatCost(supplyCost)}.`)
      transfer(s.inventory, supplyCost, -1)
      supply.count++
      supply.readyDay = s.day + 3
      supply.accepted = false
      const milestone = supply.count % 3 === 0
      const arc2 = supply.count % 6 === 0
      const arc3 = supply.count % 9 === 0
      const arc3Text = (settler as { arcBeat3?: string }).arcBeat3
      reward(s, arc3 && arc3Text ? 60 : arc2 ? 40 : milestone ? 30 : 15)
      if (arc3 && arc3Text) return report(`${offer.complete} ${arc3Text} +60 XP.`, 'build')
      if (arc2 && settler.arcBeat2) return report(`${offer.complete} ${settler.arcBeat2} +40 XP.`, 'build')
      if (milestone) return report(`${offer.complete} ${settler.arcBeat} +30 XP.`, 'build')
      return report(`${offer.complete} +15 XP.`, 'build')
    }
    const weather = weatherAt('flats', s.day, s.time).kind
    if (weather === 'neon-rain') return report(settler.rain, 'talk')
    if (weather === 'ember-dust') return report(settler.dust, 'talk')
    if (weather === 'aurora') return report(settler.aurora, 'talk')
    if (weather === 'stormglass') return report(settler.stormglass, 'talk')
    const chapterLine = settler.dialogue[chapter(s) - 1]
    if (s.story === 'epilogue') {
      const lines: string[] = [chapterLine]
      if (s.decorations.includes(settler.decorationReaction.id)) lines.push(settler.decorationReaction.text)
      if (s.arkProjects.includes(settler.arkReaction.id)) lines.push(settler.arkReaction.text)
      const rail = (settler as { railReaction?: { id: 'powered' | 'ride' | 'eastreach'; text: string } }).railReaction
      if (rail && (rail.id === 'powered' ? built(s, 'maglev') : rail.id === 'ride' ? s.maglevRideDay > 0 : Boolean(s.sites.eastreach))) lines.push(rail.text)
      const strand = (settler as { strandReaction?: string }).strandReaction
      const strandSite = a.id === 'mira' ? 'beachedbuoy' : a.id === 'tobin' ? 'drainagepans' : 'auroralmirror'
      if (strand && s.sites[strandSite] === 'recovered') lines.push(strand)
      if (a.id === 'mira') {
        const storm = (settler as { stormReaction?: string }).stormReaction
        if (storm && s.sites.duneanchor === 'recovered') lines.push(storm)
      }
      if (a.id === 'ila') {
        const watch = (settler as { watchReaction?: string }).watchReaction
        if (watch && s.sites.stormwatch === 'recovered') lines.push(watch)
      }
      if (a.id === 'tobin') {
        const wreck = (settler as { wreckReaction?: string }).wreckReaction
        if (wreck && s.sites.wrecklight === 'recovered') lines.push(wreck)
      }
      if (a.id === 'tobin') {
        const dawn = (settler as { dawnReaction?: string }).dawnReaction
        if (dawn && s.sites.dawnlighter === 'recovered') lines.push(dawn)
      }
      if (a.id === 'mira') {
        const furnace = (settler as { furnaceReaction?: string }).furnaceReaction
        if (furnace && s.sites.glasswright === 'recovered') lines.push(furnace)
        const station = (settler as { stationReaction?: string }).stationReaction
        if (station && s.sites.waystationnine === 'recovered') lines.push(station)
        const burned = (settler as { burnedReaction?: string }).burnedReaction
        if (burned && s.sites.burnedwaystation === 'recovered') lines.push(burned)
        const commodore = (settler as { commodoreReaction?: string }).commodoreReaction
        if (commodore && s.sites.commodorebarge === 'recovered') lines.push(commodore)
        const whistle = (settler as { whistleReaction?: string }).whistleReaction
        if (whistle && s.sites.fogwhistle === 'recovered') lines.push(whistle)
      }
      if (a.id === 'tobin') {
        const anvil = (settler as { anvilReaction?: string }).anvilReaction
        if (anvil && s.sites.wardsmith === 'recovered') lines.push(anvil)
        const barge = (settler as { bargeReaction?: string }).bargeReaction
        if (barge && s.sites.brinebarge === 'recovered') lines.push(barge)
        const bell = (settler as { bellReaction?: string }).bellReaction
        if (bell && s.sites.mirrorbell === 'recovered') lines.push(bell)
        const longboat = (settler as { longboatReaction?: string }).longboatReaction
        if (longboat && s.sites.longboat === 'recovered') lines.push(longboat)
      }
      if (a.id === 'ila') {
        const counter = (settler as { counterReaction?: string }).counterReaction
        if (counter && s.sites.stormcount === 'recovered') lines.push(counter)
        const salt = (settler as { saltReaction?: string }).saltReaction
        if (salt && s.sites.saltwrightbarge === 'recovered') lines.push(salt)
        const anchorage = (settler as { anchorageReaction?: string }).anchorageReaction
        if (anchorage && s.sites.fleetanchorage === 'recovered') lines.push(anchorage)
      }
      if (a.id === 'mira') {
        const ward = (settler as { wardReaction?: string }).wardReaction
        if (ward && s.sites.emberward === 'recovered') lines.push(ward)
      }
      if (a.id === 'tobin') {
        const pilgrim = (settler as { pilgrimReaction?: string }).pilgrimReaction
        if (pilgrim && s.sites.pilgrimcache === 'recovered') lines.push(pilgrim)
      }
      const east = (settler as { eastReaction?: string }).eastReaction
      const eastSite = a.id === 'mira' ? 'lightstair' : a.id === 'tobin' ? 'seedstock' : 'verdantwall'
      if (east && s.sites[eastSite] === 'recovered') lines.push(east)
      const mill = (settler as { millReaction?: string }).millReaction
      if (mill && s.sites.tidemill === 'recovered') lines.push(mill)
      return report(lines[(s.day + caravanOrder.indexOf(a.id)) % lines.length], 'talk')
    }
    return report(chapterLine, 'talk')
  }
  if (a.type === 'crew') {
    const c = CREW[a.id]
    if (hasCrew(s, a.id)) {
      if (s.story === 'triangulate' && a.id === 'lyra') {
        s.story = 'glassline'
        return report('Three breaths. The old Glassline maglev call sign. Hear the knocks after it? My maps end at that platform. I need to know who’s still there. Find the dispatch tower.', 'discover')
      }
      if (s.story === 'shelter' && a.id === 'kael') {
        if (!canAfford(s.inventory, shelterCost)) return report('One strip of alloy and I can brace the last bunk. Tell them we’ll leave the porch light on.')
        transfer(s.inventory, shelterCost, -1)
        s.story = 'sample'
        s.caravan.arrived = true
        if (s.sites.station === 'recovered' && built(s, 'habitat')) s.securedDay = s.day
        reward(s, 100)
        return report('I can make room. Might have to move my tools. Don’t tell anyone I said that.', 'build')
      }
      if (s.story === 'sample' && a.id === 'nova') {
        if (!s.inventory.crop) return report('The blanket has living green fibers. A fresh Lumenleaf will let me calibrate the Vault’s old recorder. I prescribe gardening.')
        transfer(s.inventory, sampleCost, -1)
        s.story = 'vault'
        return report('The Lumenleaf matches the fibers on the blanket. I’ve loaded the calibration into your beacon. Try it at the research dome. And Warden? Don’t let the recorder tell you who counts as a patient.', 'discover')
      }
      if (s.story === 'secondSignal' && a.id === 'lyra') {
        s.story = 'shoreLog'
        return report('The reply came from an Ion Coast beacon, not the Ark. Same three-breath gap as the maglev signal. Whoever taught the coast to listen wanted us to find that beacon.', 'discover')
      }
      if (s.story === 'rig' && a.id === 'jax') {
        s.story = 'sunspoke'
        return report('That shore link needs clean power, not more power. The solar field in Copper Expanse has a Sunspoke regulator. Take the spare; it’s the one with my lousy paint job.', 'talk')
      }
      if (s.story === 'shoreLink' && a.id === 'kael') {
        s.story = 'briefing'
        reward(s, 100)
        return report(CHAPTERS[4].ending, 'signal')
      }
      if (s.story === 'briefing' && a.id === 'nova') {
        s.story = 'arkPower'
        return report('Power first, names second, hatch last. The Ark will load the old manifest when you power it up. Replace it with our roll call before you touch the lock. I’ll stay on your radio.', 'talk')
      }
      if (a.id === 'kael' && s.story === 'sample') return report('Nova found green threads in the blanket. Go ask what they’ve made of it.', 'talk')
      if (a.id === 'jax' && s.story === 'heartbeat') return report('Forget clearance. I’ve got the relay pointed straight at the Ark. You read the names; I’ll hold the dish.', 'talk')
      const weather = weatherAt('flats', s.day, s.time).kind
      if (weather === 'neon-rain') return report(c.rain, 'talk')
      if (weather === 'ember-dust') return report(c.dust, 'talk')
      if (weather === 'aurora') return report(c.aurora, 'talk')
      if (weather === 'stormglass') return report(c.stormglass, 'talk')
      if (s.story === 'epilogue') {
        const lines: string[] = [c.dialogue[chapter(s) - 1]]
        if (a.id === 'lyra' && s.calibratedDay === s.day) lines.push('The relay phase you calibrated is holding the scan carrier steady. Weather is not noise when you know how to read it.')
        if (a.id === 'lyra' && s.grandPatternDay) lines.push('Six signs in one day is not luck. It means you listened to the whole frontier grammar before touching any single lock.')
        if (a.id === 'lyra' && s.grandPatternRenewals) lines.push('The grammar held again because you treated the pattern as maintenance, not a monument. That is how a frontier stays readable.')
        if (a.id === 'nova' && s.nurseryPaired) lines.push('That Emberroot pairing is sound practice. Warm dust-static before watering, stronger roots after morning.')
        if (a.id === 'nova' && s.sites.keepermark === 'recovered') lines.push('My grandmother drilled vault combinations into me before she taught me seeds. I never told anyone why the nursery rows are numbered the way they are. You opened her vault, so now you know.')
        if (a.id === 'kael' && frontierCareSiteIds.some(id => s.sites[id] === 'recovered')) lines.push('You opened a clue-locked cache the careful way. The frontier leaves signs for people who slow down.')
        if (a.id === 'kael' && s.frontierTriadDay) lines.push('You read the whole outer pattern, not just one cache. Repeater, rain and charged lens—that is frontier logic done properly.')
        if (a.id === 'kael' && s.outerTriadDay) lines.push('First light, irrigation memory and the green tide flashes—you read the border patrol signs in the order they were meant to be kept.')
        if (a.id === 'kael' && built(s, 'maglev')) lines.push('You put the old maglev back on its hum. Freight by rail beats freight by back, every dawn the capsule runs.')
        if (a.id === 'kael' && s.sites.overlook === 'recovered') lines.push('You read the whole frontier before the overlook would open for you. The cartographers trusted memory over force; so did you.')
        if (a.id === 'jax' && s.maglevRideDay) lines.push('Halfway across the flats before your tea cooled. If the caravans ever learn what that line can do, we will be running tickets instead of salvage.')
        if (a.id === 'lyra' && s.sites.viaduct === 'recovered') lines.push('A lock you can only read from a moving capsule window—the survey crews designed the answer into the journey itself. That is the neatest sign on the frontier.')
      if (a.id === 'lyra' && s.sites.mourninglight === 'recovered') lines.push('They put a true mark where the false one stood and kept it true for a hundred years. Every chart I have ever drawn is the same act, smaller. The mourning light is the whole of cartography in one lamp.')
        if (a.id === 'nova' && s.sites.prismshelf === 'recovered') lines.push('The prisms tuned only toward living things. My grandmother numbered her nursery rows the same way—everything in the vaultkeeper\'s craft points at life, or it points at nothing. The shelf knew its own.')
        if (a.id === 'kael' && s.sites.dawnlighter === 'recovered') lines.push('A lamp that reads the drum, the rain and the light before it fires—three witnesses or darkness. I have spent my whole life around machines that forgive sloppiness. That one never did, and the shore was safer for it.')
        if (a.id === 'kael' && s.sites.glasswright === 'recovered') lines.push('Ninety years of melt arithmetic and the furnace never once fired for empty hands. I have repaired a thousand machines that ran on neglect. That one ran on respect—and respect, it turns out, is a renewable fuel.')
        if (a.id === 'kael' && s.sites.wardsmith === 'recovered') lines.push('Dusk hour, forge price, family wire—three proofs before the anvil rings. People think craft is skill. The wardsmith knew better: craft is refusing to pour when the hour is wrong, even when nobody is watching. Especially then.')
        if (a.id === 'lyra' && s.sites.stormcount === 'recovered') lines.push('A hundred years of tally bands, and not one number written down that the counter did not stand inside. That is the only kind of data I have ever trusted. The pillar is a map of time, drawn in weather.')
        if (a.id === 'jax' && s.sites.emberward === 'recovered') lines.push('Insurance that only ever paid out in education—I have rigged through enough storms to know that is the only kind worth buying. The stone never once paid a claim, because nobody who paid the premium ever needed one. That is not a racket. That is craft.')
        if (a.id === 'jax' && s.sites.brinebarge === 'recovered') lines.push('Fifty miles from water and she still sits level. That is the best grounding I have ever seen on anything with a hull. The basin crews did not abandon her when the sea left—they just ran out of water to give her. There is a difference, and it is the whole difference.')
        if (a.id === 'kael' && s.sites.fogwhistle === 'recovered') lines.push('A valve that only opens for the day, the hands and the tithe—the fleet did not blow that whistle for fog. They blew it for each other, position by position, hull by hull, so no crew ever sailed the white morning uncounted. I have never heard of a better use for noise.')
        if (a.id === 'jax' && s.sites.mirrorbell === 'recovered') lines.push('I have rigged bells on three working waters and I am telling you: nobody rigs a clapper like a halyard unless they expect the ringer to be one of theirs. That bell was not a fixture. It was a post, with a watchbill, and the fleet fed whoever stood it. Fourteen hundred mornings I have eaten standing a rope. I know exactly what that arrangement means.')
        if (a.id === 'kael' && s.sites.mirrormere === 'recovered') lines.push('The lens is copper and glass and nothing else—no power, no gears, no cleverness. It just sits in the middle of still water and waits for the sky to be honest. I have been building machines my whole life to do what that pool does by not moving.')
        if (a.id === 'lyra' && s.sites.glassmirage === 'recovered') lines.push('Every sky that crater ever held is still in the glass, layered a hundred years deep. It is the only weather archive on the frontier and nobody built it—it just remembered. I have started checking my forecasts against it. The glass is more honest than my instruments.')
        if (a.id === 'lyra' && s.sites.pilgrimcache === 'recovered') lines.push('I charted this frontier with a pack full of instruments and I thought that made me thorough. The walkers did it with empty hands and they missed nothing. The vow stone is right: the walking was the wealth. Everything I carry is just footnotes.')
        if (a.id === 'lyra' && s.sites.mirrorcrag === 'recovered') lines.push('I charted those survey mirrors years ago and never knew they voted. True midday is the only hour a hundred faces agree—cartography by consensus. I wish I had thought of it.')
        if (a.id === 'jax' && s.sites.dredgerfloat === 'recovered') lines.push('That crane arm was rigged proper—swage-locked, not knotted. Whoever ran those rafts knew load lines the way I do. I checked the float locker twice, the way you check a good splice.')
        if (a.id === 'nova' && s.sites.sunkendome === 'recovered') lines.push('The vault trees did not escape that dome—they graduated from it. I found my grandmother\'s row numbers in the nursery cradle pattern. The first wardens taught the trees, and the trees taught us.')
        if (a.id === 'lyra' && s.sites.beachedbuoy === 'recovered') lines.push('A channel marker moored in forty fathoms, beached in forty years—the sea redrew that chart faster than any survey team could. The keeper left the light cage stocked anyway. That is cartography by faith.')
        if (a.id === 'kael' && s.sites.drainagepans === 'recovered') lines.push('Salt-cured circuits, forty years in a sluice crib, still sound. Brine is the worst corrosion there is, and those saltern crews beat it with patience and wax. I am copying their wrap recipe.')
        if (a.id === 'jax' && s.sites.auroralmirror === 'recovered') lines.push('Mirrors on gimbals waiting for a sky that only dances sometimes—rigged to catch light, not cargo. First rig I ever saw that was patient instead of strong. The mirror keeper knew the difference.')
        if (a.id === 'kael' && s.sites.switchtower === 'recovered') lines.push('An interlock that reads the order of your reading—the switchkeepers built proof of attention into the hardware. I have stripped a hundred cabinets and never seen one trust the operator that much.')
        if (a.id === 'lyra' && s.sites.countinghouse === 'recovered') lines.push('A ledger that balanced to the gram for forty years of nobody reading it—the tally-masters kept accounts the way surveyors keep datums: not for credit, but because a true count is its own kind of map. I checked their closing column twice. There is not a mistake in it.')
        if (a.id === 'kael' && s.sites.pumphouse === 'recovered') lines.push('A flywheel brake that only frees at first light—those pump crews timed their whole maintenance to the calmest water of the day. I have fought a hundred stuck brakes. None of them ever asked me to be patient before.')
        if (a.id === 'jax' && s.sites.wardenswharf === 'recovered') lines.push('A crane that keeps its own count and lifts only for honest weight—I have seen a hundred harbor crews try to build that into a ledger and fail. The harbormaster built it into the hardware instead.')
      if (a.id === 'jax' && s.sites.duneanchor === 'recovered') lines.push('Deadman irons and storm due, weight against weather—anchoring is the oldest rigging problem there is, and the stormmasters solved it with nothing but honesty and iron. I have never seen cleaner work.')
      if (a.id === 'jax' && s.sites.wrecklight === 'recovered') lines.push('A lying light is still rigging, whatever it was lit for—and the tower kept honest count of what its crew never would. I have untied a lot of bad knots in my time. Opening that door felt like finally cutting one.')
        if (a.id === 'kael' && s.sites.raincatch === 'recovered') lines.push('A catchment tower with no key but the rain itself—that is not a lock, that is a schedule written in weather. The survey crews trusted the desert to keep their stores better than any metal could.')
        if (a.id === 'lyra' && s.sites.eelgrasslamp === 'recovered') lines.push('A lamp that unseals only in the weather it was hung for—the southern watch did not chart their light on paper. They charted it in rain-dark, and the chart still reads true a hundred years on.')
        if (a.id === 'kael' && s.sites.tidemill === 'recovered') lines.push('A mill wheel that only grinds for the turning tide, and exacts its due in honest weight—no gears stripped, no bearings fought. The miller built patience into the sluice itself. I have never respected a machine more.')
      if (a.id === 'kael' && s.sites.scalehouse === 'recovered') lines.push('A beam scale that keeps its own due and balances nothing but truth—a machine that cannot be argued with, only answered. The weightmaster understood what I have always known: the best mechanism is the one that makes honesty effortless.')
        if (a.id === 'nova' && s.sites.verdantwall === 'recovered') lines.push('The wall was a windbreak once—my grandmother\'s seed lists had its row numbers in the margin. It stopped being a hedge a hundred years ago and became a keeper. The seed vault knew its own lines, the way the nursery rows know theirs.')
        return report(lines[(s.day + crewOrder.indexOf(a.id)) % lines.length], 'talk')
      }
      return report(c.dialogue[chapter(s) - 1], 'talk')
    }
    if (!crewReady(s, a.id)) return report(c.waiting)
    s.crew[a.id] = 0
    reward(s, 30)
    return report(`${c.intro} ${c.perk}.`, 'recruit')
  }
  if (a.type === 'archive') {
    if (a.id === 'tunnelB') {
      const stop = currentTarget(s)
      if (stop?.type !== 'archive' || stop.id !== 'tunnelB') return report('The relief trolley is not boarding here.')
      advanceMinutes(s, RELIEF_MINUTES)
      Object.assign(s, world(TRAVEL_STOPS.flats))
      return report(`The trolley coasts into Ember Flats after ${RELIEF_MINUTES} minutes. Three knocks come over the radio. Kael answers with his hammer. “Tell them we heard.”`, 'signal')
    }
    if (a.id === 'glassline' && s.story === 'glassline') {
      s.story = 'shelter'
      reward(s, 40)
      const lead = lastLightLead(s)!
      return report(`“Caravan seven, Ark evacuees. Cold car. No berth.” Three knocks. Lyra: “04:12. I know that train.” ${lead.hint} Or take 1 Alloy straight to Kael.`, 'discover')
    }
    if (a.id === 'vault' && s.story === 'vault') {
      s.story = 'heartbeat'
      reward(s, 60)
      const lead = carbonCopyLead(s)
      const route = lead ? ` ${lead.hint} Or use the Signal Relay at camp.` : ''
      return report('Captain: “I cut the main aerial. The Ark was about to seal the Vault passengers out. Forty-seven alive. Call them by name.”' + route, 'discover')
    }
    if (a.id === 'shoreLog' && s.story === 'shoreLog') {
      s.story = 'rig'
      reward(s, 40)
      const line = nightLineOpen(s) ? ' Ila: “That’s Mum counting! Can we try the drowned beacon south of here before Jax rewires it?” ' + nightLineChoice(s) : ''
      return report('Captain: “I grounded the ship behind the beacons. It won’t answer on the main channel. Use the shore link.” Take her wiring map to Jax.' + line, 'discover')
    }
    if (a.id === 'sunspoke' && s.story === 'sunspoke') {
      s.story = 'shoreLink'
      reward(s, 60)
      return report('The spare is still in its rack, under a crooked arrow painted in yellow. You free the regulator without cutting power to the field. Kael can fit it to the shore link.', 'salvage')
    }
    return report('There’s no new entry in this archive.')
  }
  if (a.type === 'camp') {
    const production = nextDay(s)
    s.time = 8 * 60
    s.energy = maxEnergy(s)
    return report(text('feedback.morning', { weather: text('weather.' + weatherAt('flats', s.day, 8 * 60).kind) }) + (production ? ' ' + production : ''), 'rest')
  }
  if (a.type === 'supply') {
    if (s.supply) return report(text('feedback.supplyEmpty'))
    s.supply = true
    transfer(s.inventory, { seed: 2 }, 1)
    return report(text('feedback.supplyFound'), 'salvage')
  }
  if (a.type === 'salvage') {
    if (s.wrecks.includes(a.id)) return report('Nothing usable left.')
    const wreck = WRECKS[a.id]
    if (!wreck) return report('No wreck here.')
    if (!trained(s, 'fieldKit')) {
      if (!s.energy) return report('Too tired. Rest at the lantern camp.')
      s.energy--
    }
    s.wrecks.push(a.id)
    const dust = wreckInDust(s, a.id)
    const loot = { alloy: wreck.alloy + Number(perk(s, 'kael')) + Number(dust), circuit: wreck.circuit + Number(trained(s, 'reclamation')) }
    transfer(s.inventory, loot, 1)
    reward(s, 25)
    practice(s, 'kael', 10)
    const recovered = text('feedback.salvageRecovered', { loot: formatCost(loot) })
    return report(dust ? `Ember dust peels back from the wreckage and exposes bright seams. ${recovered}` : recovered, 'salvage')
  }
  if (a.type === 'build') {
    const { id } = a
    const tier = nextTier(s, id)
    const name = STRUCTURES[id].name
    if (!tier) return report(name + ' is at its highest tier.', 'talk')
    if (!readyToBuild(s, id)) {
      if (tier > 1) return report(name + ' is online. Answer the Signal Relay to unlock upgrades.', 'talk')
      if (!structureOrder.includes(id)) return report('Answer the Signal Relay to unlock colony projects and upgrades.')
      return report(objective(s))
    }
    const cost = projectCost(s, id, tier)
    if (!canAfford(s.inventory, cost)) {
      return report((tier === 1 ? 'Still needed: ' : 'Required to upgrade: ') + formatCost(shortfall(s.inventory, cost)) + '.')
    }
    if (reservesShelterAlloy(s, id, cost)) return report('Keep 1 Alloy for the caravan. Build the Scrap Foundry first for a renewable supply.')
    const energy = constructionEnergy(s)
    if (s.energy < energy) return report(`Building takes ${energy} energy. Rest at the lantern camp.`)
    transfer(s.inventory, cost, -1)
    s.energy -= energy
    if (tier === 1) s.structures.push(id)
    else s.upgrades[id] = tier
    s.construction[id] = s.day + 1
    relocateIfBlocked(s)
    const xp = tier === 1 ? 60 : 40 + tier * 10
    reward(s, xp)
    practice(s, 'jax', 15)
    return report(`${name} ${tierLabel[tier]} online. +${xp} XP.`, 'build')
  }
  if (a.type === 'condense') {
    const tier = structureTier(s, 'condenser')
    if (!tier) return report('The Water Condenser is not online.')
    if (s.condensedDay === s.day) return report('The condenser reservoir is still recharging.', 'water')
    if (s.energy === maxEnergy(s)) return report('You are already fully rested.')
    const rain = weatherAt('flats', s.day, s.time).kind === 'neon-rain'
    const amount = condenseEnergy(s)
    s.energy = Math.min(maxEnergy(s), s.energy + amount)
    s.condensedDay = s.day
    reward(s, 10)
    return report(rain
      ? `Neon rain beads across the condenser plates. +${amount} energy. +10 XP.`
      : `You fill a canteen with cold distilled water. +${amount} energy. +10 XP.`, 'water')
  }
  if (a.type === 'night-line' || a.type === 'tune') {
    if (!built(s, 'relay')) return report('The Signal Relay is not online.')
    if (a.type === 'night-line') {
      const stop = currentTarget(s)
      if (stop?.type !== 'night-line' || stop.id !== a.id || a.day !== s.day) return report('Check the line again from shore.')
    }
    if (s.tunedDay === s.day) return report('The relay is already tuned for today.', 'signal')
    const listen = a.type === 'night-line' && a.id === 'horn'
    const xp = listen ? 30 : 10
    if (!listen && s.inventory.circuit >= 9999) return report('No room for another Circuit. Today’s tune is still yours.')
    if (s.xp + xp > 1000000 || crewOrder.some(id => (s.crew[id] ?? 0) + xp + (id === 'lyra' ? 5 : 0) > 1000000)) {
      return report('XP limit reached. Today’s tune is still yours.')
    }
    s.tunedDay = s.day
    if (!listen) s.inventory.circuit++
    reward(s, xp)
    practice(s, 'lyra', 5)
    if (listen) return report('“One, two, three, four, five…” A child on the recording shouts “Six!” Ila laughs. “That’s me. She always left a gap so I’d have a part.” +30 XP. Relay tuned for today.', 'signal')
    if (a.type === 'night-line') return report('Ila winds the reel to her mother’s count. On the silent sixth beat you slip a clean loop free. “She taught us to do that with mittens on.” +1 Circuit. +10 XP. Relay tuned for today.', 'signal')
    return report('You narrow the relay band until the static clicks into phase. +1 circuit. +10 XP.', 'signal')
  }
  if (a.type === 'sweep') {
    if (!s.maglevJammed) return report('The maglev line already runs clear.')
    s.maglevJammed = false
    advanceMinutes(s, 15)
    reward(s, 5)
    return report('You sweep the dust drifts off the rail bed until the line hums again. +5 XP.', 'signal')
  }
  if (a.type === 'maglev') {
    if (!s.structures.includes('maglev')) return report('The maglev line is quiet. Build the colony Maglev Station first.')
    const tier = structureTier(s, 'maglev')
    const energyCost = tier >= 2 ? 0 : 2
    if (s.energy < energyCost) return report('You are too tired to ride the maglev line. Recover some energy first.')
    const minutes = (tier >= 2 ? 10 : 20) + (s.maglevJammed ? 10 : 0)
    const pairs = maglevPairs(s)
    let best: { pair: typeof pairs[number], fromA: boolean, distance: number } | undefined
    for (const pair of pairs) {
      for (const [end, fromA] of [[pair.a, true], [pair.b, false]] as const) {
        const point = world(end)
        const distance = Math.hypot(s.x - point.x, s.y - point.y)
        if (!best || distance < best.distance) best = { pair, fromA, distance }
      }
    }
    if (!best || best.distance >= 5 * TILE) return report('Stand at a maglev platform to ride the line.')
    s.energy -= energyCost
    advanceMinutes(s, minutes)
    const destination = best.fromA ? best.pair.b : best.pair.a
    Object.assign(s, world(destination))
    s.maglevRideDay = s.day
    const direction = best.fromA ? best.pair.out : best.pair.back
    const hum = cacheLockOpen(s, 'terminus') && s.sites.terminus === 'charted' ? ' The platform cache is listening.' : ''
    const drift = s.maglevJammed ? ' The capsule pushes through low dust drifts.' : ''
    return report(`The maglev capsule glides ${direction}. ${minutes} minutes pass.${drift}${hum}`, 'signal')
  }
  if (a.type === 'travel') {
    const zone = a.zone ?? nextTravelZone(s)
    if (!zone) return report('The relay-guided road beacon is offline. Build the Signal Relay and chart another sector first.')
    if (!travelDestinations(s).includes(zone)) return report('The relay-guided road beacon cannot chart that route.')
    const minutes = travelTimeMinutes(s)
    advanceMinutes(s, minutes)
    const stop = zone === 'strand' && s.x / TILE >= 200 ? { x: 250, y: 200 } : TRAVEL_STOPS[zone]
    Object.assign(s, world(stop))
    const patrol = zoneCarePatrol(s, zone)
    const cacheOpen = zoneCacheOpportunities(s, zone)
    const names = (ids: SiteId[]) => ids.map(id => SITES[id].name).join(' and ')
    const patrolReport = patrol.active.length
      ? ` Active care signs: ${names(patrol.active)}.`
      : patrol.ready.length
        ? ` Care ready: ${names(patrol.ready)}.`
        : ''
    const cacheReport = cacheOpen.length ? ` Open cache signs: ${names(cacheOpen)}.` : ''
    return report(`The relay-guided road beacon carries you to ${ZONES[zone].name}. ${minutes} minutes pass.${patrolReport}${cacheReport}`, 'signal')
  }
  if (a.type === 'decorate') {
    if (!caravanArrived(s)) return report('The caravan has not reached Neonstead yet.')
    const decoration = DECORATIONS[a.id]
    if (s.decorations.includes(a.id)) {
      if (decorationRestyleUnlocked(s)) {
        const next = nextDecorationVariant(s, a.id)
        if (next === 'ember') delete s.decorationVariants[a.id]
        else s.decorationVariants[a.id] = next
        return report(`${decoration.name} · Palette preview: ${DECORATION_VARIANTS[next].name}. ${decoration.memory}`, 'decorate')
      }
      return report(`${decoration.name}. ${decoration.memory} Comfortable or Thriving colonies unlock palette previews.`, 'discover')
    }
    if (!canAfford(s.inventory, decoration.cost)) return report('Still needed: ' + formatCost(shortfall(s.inventory, decoration.cost)) + '.')
    transfer(s.inventory, decoration.cost, -1)
    s.decorations.push(a.id)
    reward(s, 20)
    return report(`${decoration.name} placed. ${decoration.detail} +20 XP.`, 'decorate')
  }
  if (a.type === 'calibrate') {
    if (!built(s, 'relay')) return report('The Signal Relay is not online.')
    if (s.calibratedDay === s.day) return report('The relay phase is already calibrated for today.', 'signal')
    const correct = correctCalibrationPhase(s)
    if (a.id !== correct) {
      const attempt = puzzleAttempt(s, 'relay-phase')
      const clue = attempt >= 2
        ? correct === 'cyan'
          ? 'Check the Scanner casebook: rain static belongs to cyan, dust drag to amber and clear or charged air to violet.'
          : correct === 'amber'
            ? 'Check the Scanner casebook: dust drag belongs to amber, rain static to cyan and clear or charged air to violet.'
            : 'Check the Scanner casebook: clear or charged air belongs to violet, rain static to cyan and dust drag to amber.'
        : 'Static gathers in weather-shaped beads around the cradle.'
      return report(`The ${a.id} phase drifts out of tune. ${clue}`, 'denied')
    }
    s.calibratedDay = s.day
    reward(s, 5)
    return report(`The ${correct} phase locks into the relay cradle. The road beacon steadies for tonight. +5 XP.`, 'signal')
  }

  if (a.type === 'site-care') {
    const care = FRONTIER_CARE[a.id]
    if (!s.sites[a.id]) return report(`Read the ${SITES[a.id].name} field record before caring for this frontier site.`)
    const readyIn = frontierCareReadyIn(s, a.id)
    if (readyIn) return report(`${care.label} is already done. The site is ready in ${readyIn} day${readyIn === 1 ? '' : 's'}.`, 'talk')
    transfer(s.inventory, care.reward, 1)
    const synergyKind = careSynergyKind(s, a.id)
    let synergy = ''
    if (synergyKind === 'dawn') {
      transfer(s.inventory, { alloy: 1 }, 1)
      synergy = ' The first light charges the panel frame: +1 bonus alloy.'
    }
    if (synergyKind === 'sequence') {
      transfer(s.inventory, { seed: 1 }, 1)
      synergy = ' The mastered irrigation sequence releases an extra cutting: +1 bonus seed.'
    }
    if (synergyKind === 'night') {
      transfer(s.inventory, { circuit: 1 }, 1)
      synergy = ' The green flashes answer along the beacon chain: +1 bonus circuit.'
    }
    if (synergyKind === 'signal') {
      transfer(s.inventory, { alloy: 1 }, 1)
      synergy = ' The calibrated relay sharpens the handshake: +1 bonus alloy.'
    }
    if (synergyKind === 'rain') {
      transfer(s.inventory, { crop: 1 }, 1)
      synergy = ' The neon rain opens extra growth threads: +1 bonus crop.'
    }
    if (synergyKind === 'charged') {
      transfer(s.inventory, { circuit: 1 }, 1)
      synergy = ' The charged sky brightens the lens pattern: +1 bonus circuit.'
    }
    let triad = ''
    if (synergyKind && frontierSynergySiteIds.includes(a.id as FrontierSynergySiteId)) {
      s.frontierSynergy[a.id as FrontierSynergySiteId] = s.day
      if (!s.frontierTriadDay && frontierTriadSiteIds.every(id => s.frontierSynergy[id])) {
        s.frontierTriadDay = s.day
        reward(s, 25)
        triad = ' The frontier triad answers together: repeater, rain threads and charged lens now form one readable pattern. +25 XP.'
      }
      if (!s.outerTriadDay && outerTriadSiteIds.every(id => s.frontierSynergy[id])) {
        s.outerTriadDay = s.day
        reward(s, 25)
        triad += ' The outer triad answers in sequence: first light, irrigation memory and green tide flashes now form one border patrol pattern. +25 XP.'
      }
      if (frontierSynergySiteIds.every(id => s.frontierSynergy[id] === s.day)) {
        if (!s.grandPatternDay) {
          s.grandPatternDay = s.day
          reward(s, 50)
          triad += ' The grand frontier pattern aligns: all six signs answer inside one day, linking border patrol and weather logic into a single frontier grammar. +50 XP.'
        } else if (s.grandPatternDay !== s.day) {
          s.grandPatternRenewals++
          reward(s, 15)
          triad += ' The grand frontier pattern renews: all six signs answer together again, keeping the border patrol grammar warm. +15 XP.'
        }
      }
    }
    s.frontierCare[a.id] = s.day
    const stats = s.frontierCareStats[a.id] ?? { count: 0, commended: false }
    stats.count++
    let commendation = ''
    if (stats.count >= 2 && !stats.commended) {
      stats.commended = true
      commendation = ' Stewardship commendation recorded in the expedition journal.'
    }
    s.frontierCareStats[a.id] = stats
    reward(s, 10)
    return report(`${SITES[a.id].name}: ${care.text} ${care.rewardText}.${synergy} +10 XP.${commendation}${triad}`, 'tend')
  }
  if (a.type === 'campfire') {
    if (!caravanArrived(s)) return report('The caravan campfire has not been lit here yet.')
    if (!campfireStoryAvailable(s)) return report('The campfire circle is quiet until evening.')
    if (s.campfireStoryDay === s.day) return report('The campfire stories are finished for tonight. Tomorrow may bring another road memory.', 'talk')
    s.campfireStoryDay = s.day
    return report(campfireStory(s), 'talk')
  }
  if (a.type === 'secure') {
    if (!built(s, 'habitat')) return report('The Field Habitat is not online.')
    if (sheltersSecured(s)) return report('The shelters are already secured for tonight.', 'build')
    if (!s.inventory.alloy) return report('You need 1 Alloy for braces, seals and shutter pins.')
    s.inventory.alloy--
    s.securedDay = s.day
    const forecast = weatherAt('flats', s.day + 1, 8 * 60).label.toLowerCase()
    return report(`Shelters secured against tomorrow’s ${forecast}.`, 'build')
  }
  if (a.type === 'smelt') {
    const tier = structureTier(s, 'refinery')
    if (!tier) return report('The Scrap Foundry is not online.')
    if (s.smeltedDay === s.day) return report('The foundry crucible is still cooling.', 'build')
    if (s.inventory.alloy < 2) return report('You need 2 spare Alloy for the crucible.')
    if (!s.energy) return report('Too tired. Rest at the lantern camp.')
    s.energy--
    s.inventory.alloy -= 2
    const circuits = smeltCircuits(s)
    s.inventory.circuit += circuits
    s.smeltedDay = s.day
    reward(s, 10)
    practice(s, 'jax', 5)
    return report(`Converted 2 Alloy into ${circuits} circuit${circuits === 1 ? '' : 's'}. +10 XP.`, 'build')
  }
  if (a.type === 'meal') {
    if (!s.inventory.emberRoot) return report('No Emberroot in your pack.')
    s.inventory.emberRoot--
    reward(s, 20)
    return report('You slice the Emberroot into a shared meal. +20 XP for you and each recruit.', 'rest')
  }
  if (a.type === 'forecast') {
    if (!built(s, 'observatory')) return report('The Sky Scanner is not online.')
    if (s.scannedDay !== s.day) return report('The weather planning board is still blank. Scan today’s sky currents first.')
    const patternAdvice = grandPatternAdvice(s)
    const dustAdvice = dustglassAdvice(s)
    const railAdvice = maglevDustAdvice(s)
    const drumAdvice = milepostAdvice(s)
    const sumpAdvice = sumplightAdvice(s)
    const tideAdvice = tidesapAdvice(s)
    const dueAdvice = duewaterAdvice(s)
    const restAdvice = caravanrestAdvice(s)
    const countAdvice = countinghouseAdvice(s)
    const wardenAdvice = strandwardenAdvice(s)
    const prismAdvice = prismshelfAdvice(s)
    const dawnAdvice = dawnlighterAdvice(s)
    const stormcountAdv = stormcountAdvice(s)
    const emberwardAdv = emberwardAdvice(s)
    const wreckAdvice = wrecklightAdvice(s)
    const watchAdvice = stormwatchAdvice(s)
    const anchorAdvice = duneanchorAdvice(s)
    const rainAdvice2 = raincatchAdvice(s)
    const eelAdvice = eelgrassAdvice(s)
    const millAdvice = tidemillAdvice(s)
    const stormAdvice = stormglassAdvice(s)
    const mirrormereAdv = mirrormereAdvice(s)
    const waystationAdv = waystationAdvice(s)
    const auroraWindow = auroraAdvice(s)
    const saltAdv = saltwrightAdvice(s)
    const fogAdv = fogwhistleAdvice(s)
    return report(`Weather planning board: ${scanForecast(s)}. ${scanAdvice(s)}${patternAdvice ? ' ' + patternAdvice : ''}${dustAdvice ? ' ' + dustAdvice : ''}${railAdvice ? ' ' + railAdvice : ''}${drumAdvice ? ' ' + drumAdvice : ''}${sumpAdvice ? ' ' + sumpAdvice : ''}${tideAdvice ? ' ' + tideAdvice : ''}${dueAdvice ? ' ' + dueAdvice : ''}${restAdvice ? ' ' + restAdvice : ''}${stormcountAdv ? ' ' + stormcountAdv : ''}${emberwardAdv ? ' ' + emberwardAdv : ''}${wardenAdvice ? ' ' + wardenAdvice : ''}${prismAdvice ? ' ' + prismAdvice : ''}${dawnAdvice ? ' ' + dawnAdvice : ''}${countAdvice ? ' ' + countAdvice : ''}${wreckAdvice ? ' ' + wreckAdvice : ''}${watchAdvice ? ' ' + watchAdvice : ''}${anchorAdvice ? ' ' + anchorAdvice : ''}${rainAdvice2 ? ' ' + rainAdvice2 : ''}${eelAdvice ? ' ' + eelAdvice : ''}${millAdvice ? ' ' + millAdvice : ''}${stormAdvice ? ' ' + stormAdvice : ''}${mirrormereAdv ? ' ' + mirrormereAdv : ''}${waystationAdv ? ' ' + waystationAdv : ''}${auroraWindow ? ' ' + auroraWindow : ''}${saltAdv ? ' ' + saltAdv : ''}${fogAdv ? ' ' + fogAdv : ''}`, 'signal')
  }
  if (a.type === 'scan') {
    if (!built(s, 'observatory')) return report('The Sky Scanner is not online.')
    const forecast = scanForecast(s)
    if (s.scannedDay === s.day) return report(`Today’s sky currents are already mapped. Scanner forecast: ${forecast}.`, 'signal')
    const weather = weatherAt('flats', s.day, s.time).kind
    const circuits = scanCircuits(s)
    s.scannedDay = s.day
    s.inventory.circuit += circuits
    reward(s, 10)
    practice(s, 'lyra', 5)
    const scanReport = weather === 'stormglass'
      ? 'Stormglass charge threads cyan light through the dust and floods the scanner capacitors. +2 circuits. +10 XP.'
      : weather === 'aurora'
      ? 'Aurora charge floods the scanner capacitors. +2 circuits. +10 XP.'
      : 'You map the upper-air currents and recover a charged capacitor. +1 circuit. +10 XP.'
    const calibration = s.calibratedDay === s.day ? ' The calibrated relay phase steadies the receiver for +1 extra circuit.' : ''
    return report(`${scanReport}${calibration} Scanner forecast: ${forecast}.`, 'signal')
  }
  if (a.type === 'activate') {
    if ((s.story !== 'landing' && s.story !== 'heartbeat') || !built(s, 'relay')) return report('No new signal.')
    if (a.via === 'wardDesk') {
      const stop = currentTarget(s)
      if (stop?.type !== 'activate' || stop.via !== 'wardDesk') return report('The ward desk is not connected here.')
    }
    if (!perk(s, 'jax') && !s.energy) return report(a.via === 'wardDesk'
      ? 'The ward desk needs 1 energy. ' + objective(s) : 'Too tired. Rest at the lantern camp.')
    if (!perk(s, 'jax')) s.energy--
    const finished = chapter(s)
    s.story = s.story === 'landing' ? 'triangulate' : 'secondSignal'
    reward(s, 100)
    return report(a.via === 'wardDesk' ? text('chapter.3.carbonCopy') : CHAPTERS[finished].ending, 'signal')
  }
  if (a.type === 'reflect') {
    if (!arkReflectionUnlocked(s)) return report('The Ark reflection is not ready.')
    if (s.arkReflection) return report('The Ark’s restored rooms answer the colony lights outside. Ship and settlement no longer feel like separate endings.', 'discover')
    s.arkReflection = true
    return report('You gather Nova, Kael, Lyra, Jax and the caravan beneath the open gangway. The medbay hums, leaves turn in hydroponics, the fabricator clicks, the archive maps tomorrow and the shuttle cradle holds a road home. Outside, every lantern, flower, banner, bench and chime answers in colony colors. The Ark does not take you away. For the first time, home is large enough to hold both ship and settlement.', 'signal')
  }
  if (a.type === 'restore') {
    if (s.story !== 'epilogue') return report('That restoration station is not ready.')
    if (s.arkProjects.includes(a.id)) return report(ARK_PROJECTS[a.id].label + ' is already restored.', 'talk')
    const project = ARK_PROJECTS[a.id]
    if (!canAfford(s.inventory, project.cost)) return report('Required to restore: ' + formatCost(shortfall(s.inventory, project.cost)) + '.')
    transfer(s.inventory, project.cost, -1)
    s.arkProjects.push(a.id)
    reward(s, 100)
    return report(`${project.response} ${project.effect}. +100 XP.`, 'build')
  }
  if (a.type === 'ark') {
    if (s.story !== a.id) return report('That station isn’t ready.')
    if (a.id === 'arkPower') {
      s.story = 'arkManifest'
      return report(ARK_STATIONS.arkPower.response + ' Tobin: “You just lit my galley east of Tidemark. When you have a minute, call me from inside.”', 'signal')
    }
    if (a.id === 'arkManifest') {
      s.story = 'arkOpen'
      return report(ARK_STATIONS.arkManifest.response, 'signal')
    }
    s.story = 'epilogue'
    reward(s, 150)
    return report(CHAPTERS[5].ending, 'signal')
  }
  if (a.type === 'nursery') {
    if (!built(s, 'greenhouse')) return report('Build the Glowhouse before tending the Emberroot nursery.')
    if (s.nursery === 'watered') return report('The Emberroot will be ready after you rest at camp.', 'talk')
    if (s.nursery === 'tilled' && !s.inventory.emberSeed) return report('No Emberseed. Harvest Lumenleaf in a working Glowhouse first.')
    if (s.nursery === 'planted' && !built(s, 'condenser')) return report('Build the Water Condenser to water this nursery.')
    if (!freeNurseryAction(s)) {
      if (!s.energy) return report('Too tired. Rest at the lantern camp.')
      s.energy--
    }
    if (s.nursery === 'bare') {
      s.nursery = 'tilled'
      return report('Nursery tilled. Plant Emberseed here.', 'tend')
    }
    if (s.nursery === 'tilled') {
      s.inventory.emberSeed--
      s.nursery = 'planted'
      s.nurseryPaired = weatherAt('flats', s.day, s.time).kind === 'ember-dust'
      if (s.nurseryPaired) return report('Emberseed planted. dust-static warms the nursery glass and the seed settles deep. Water it from the condenser.', 'tend')
      return report('Emberseed planted. The seed rests normally; the greenhouse glass is cool and clear instead of dust-warmed. Water it from the condenser.', 'tend')
    }
    if (s.nursery === 'planted') {
      if (structureTier(s, 'condenser') === 3) {
        s.nursery = 'ripe'
        return 'The advanced condenser ripened the Emberroot. Ready to harvest.'
      }
      s.nursery = 'watered'
      return report('Emberseed watered. Rest at camp to advance to morning.', 'water')
    }
    s.nursery = 'bare'
    const paired = s.nurseryPaired
    s.nurseryPaired = false
    const root = 1 + structureTier(s, 'greenhouse') + Number(trained(s, 'botany')) + Number(paired)
    const seeds = 1 + Number(trained(s, 'seedBank'))
    transfer(s.inventory, { emberRoot: root, emberSeed: seeds }, 1)
    reward(s, 40)
    practice(s, 'nova', 15)
    const pairing = paired ? ' Dust-paired roots thickened under the warmed glass.' : ''
    return report(`Harvested ${root} Emberroot and ${seeds} Emberseed.${pairing} +40 XP. Share a meal: ${packShortcut('meal')}.`, 'harvest')
  }
  if (s.plot === 'watered') return report('The seedling will be ready after you rest at camp.', 'talk')
  if (s.plot === 'tilled' && !s.inventory.seed) return report('No Glowseed. Check the supply crate southeast of the camp.')
  if (s.plot === 'planted' && !built(s, 'condenser')) return report('Build the Water Condenser to water this bed.')
  if (!freeCropAction(s)) {
    if (!s.energy) return report('Too tired. Rest at the lantern camp.')
    s.energy--
  }
  if (s.plot === 'bare') {
    s.plot = 'tilled'
    return report(text('feedback.cropTilled'), 'tend')
  }
  if (s.plot === 'tilled') {
    s.inventory.seed--
    s.plot = 'planted'
    return report(built(s, 'condenser') ? text('feedback.cropPlanted')
      : text('feedback.cropPlantedDry', { name: structureDisplayName('condenser') }), 'tend')
  }
  if (s.plot === 'planted') {
    s.plotPaired = weatherAt('flats', s.day, s.time).kind === 'neon-rain'
    if (structureTier(s, 'condenser') === 3) {
      s.plot = 'ripe'
      return report(`The advanced condenser ripened the Lumenleaf.${s.plotPaired ? ' Rain-charged droplets stay folded into the leaves.' : ''} Ready to harvest.`, 'water')
    }
    s.plot = 'watered'
    const pairing = s.plotPaired ? ' rain-charged droplets glow faintly inside the leaf veins.' : ' The soil accepts it without keeping a rain charge.'
    return report(`${text('feedback.cropWatered')}${pairing}`, 'water')
  }
  s.plot = 'bare'
  const paired = s.plotPaired
  s.plotPaired = false
  const crop = 1 + structureTier(s, 'greenhouse') + Number(trained(s, 'botany')) + Number(paired)
  const seed = 1 + Number(trained(s, 'seedBank'))
  transfer(s.inventory, { crop, seed }, 1)
  if (built(s, 'greenhouse')) s.inventory.emberSeed++
  reward(s, 40)
  practice(s, 'nova', 15)
  const pairing = paired ? ' Rain-paired leaves stayed bright after watering.' : ''
  const next = onlyVaultSample(s) ? text('objective.sampleBring') : text('feedback.cropEat', { food: packShortcut('food') })
  return report(`${text('feedback.cropHarvested', { crop, seed, next })}${pairing}`, 'harvest')
}

export function eatCrop(s: State) {
  if (!s.inventory.crop) return text('feedback.noCrop')
  if (s.energy === maxEnergy(s)) return text('feedback.energyFull')
  s.inventory.crop--
  const energy = Math.min(maxEnergy(s) - s.energy, trained(s, 'triage') ? 6 : 4)
  s.energy += energy
  return text('feedback.cropEaten', { energy })
}

export function targets(s: State): Array<Action & Point> {
  const fieldTarget = trolleyAvailable(s) ? archiveTarget('tunnelB') : activeFieldTarget(s.story)
  return [
    ...crewOrder.map(id => crewTarget(s, id)),
    ...shoreTargets(s, { x: Math.floor(s.x / TILE), y: Math.floor(s.y / TILE) }),
    ...(caravanArrived(s) ? caravanOrder.map(id => ({ type: 'settler' as const, id, ...settlerPosition(id, s.time, s.day, s.arkProjects) })) : []),
    ...(caravanArrived(s) ? decorationOrder.map(id => ({ type: 'decorate' as const, id, x: DECORATIONS[id].x, y: DECORATIONS[id].y })) : []),
    ...(colonyUnlocked(s) ? facilityOrder : structureOrder).map(id => id === 'relay' && built(s, id) && (s.story === 'landing' || s.story === 'heartbeat')
      ? relayTarget()
      : { type: 'build' as const, id, ...STRUCTURES[id] }),
    ...(fieldTarget ? [fieldTarget] : []),
    ...(wardDeskReady(s) ? [{ type: 'activate' as const, via: 'wardDesk' as const, ...WARD_DESK }] : []),
    ...(nightLineOpen(s) ? [
      { type: 'night-line' as const, id: 'reel' as const, ...NIGHT_LINE.reel, day: s.day },
      { type: 'night-line' as const, id: 'horn' as const, ...NIGHT_LINE.horn, day: s.day },
    ] : []),
    ...(sledsOpen(s) ? (['fleetanchorage', 'longboat'] as const).map(id => ({
      type: 'sled' as const, id, day: s.day, x: SLEDS[id].x, y: SLEDS[id].y,
    })) : []),
    ...(s.story === 'epilogue' ? arkProjectOrder.filter(id => !s.arkProjects.includes(id)).map(id => ({ type: 'restore' as const, id, ...ARK_PROJECTS[id] })) : []),
    ...(arkReflectionUnlocked(s) ? [{ type: 'reflect' as const, x: 73, y: 53 }] : []),
    ...WRECKS.flatMap((p, id) => s.wrecks.includes(id) ? [] : [{ type: 'salvage' as const, id, x: p.x, y: p.y }]),
    ...(campfireStoryAvailable(s) ? [{ type: 'campfire' as const, x: CAMP.x + 2, y: CAMP.y }] : []),
    ...(s.structures.includes('maglev') ? [
      { type: 'maglev' as const, x: STRUCTURES.maglev.x - 2, y: STRUCTURES.maglev.y },
      { type: 'maglev' as const, x: STRUCTURES.maglev.x + 2, y: STRUCTURES.maglev.y },
      { type: 'maglev' as const, x: 10, y: 25 },
      { type: 'maglev' as const, x: 97, y: 31 },
      ...(s.sites.tithehouse === 'recovered' ? [{ type: 'maglev' as const, x: 68, y: 31 }, { type: 'maglev' as const, x: 70, y: 31 }] : []),
      ...(s.maglevJammed ? [{ type: 'sweep' as const, x: STRUCTURES.maglev.x, y: STRUCTURES.maglev.y }] : []),
    ] : []),
    { type: 'camp', ...CAMP }, { type: 'crop', ...PLOT },
    ...(!s.supply ? [{ type: 'supply' as const, ...SUPPLY }] : []),
    ...frontierCareSiteIds.flatMap((id): Array<Action & Point> => {
      if (!s.sites[id]) return []
      const site = SITES[id]
      return [{ type: 'site-care' as const, id, x: site.x + 2, y: site.y + 2 }]
    }),
    ...siteIds.flatMap((id): Array<Action & Point> => {
      const { log, cache } = SITES[id]
      const points: Array<Action & Point> = [{ type: 'site-log', id, x: log.x, y: log.y }]
      if (s.sites[id] === 'charted' || ((id === 'tithehouse' || id === 'glasswright' || id === 'waystationnine' || id === 'saltwrightbarge' || (REST_CAMPS as readonly string[]).includes(id)) && s.sites[id] === 'recovered')) points.push({ type: 'site-cache', id, x: cache.x, y: cache.y })
      return points
    }),
  ]
}

export function currentTarget(s: State) {
  let distance = 27
  let nearest: (Action & Point) | undefined
  for (const candidate of targets(s)) {
    const p = world(candidate)
    const delta = Math.hypot(s.x - p.x, s.y - p.y)
    if (delta < distance) {
      nearest = candidate
      distance = delta
    }
  }
  return nearest
}

function advanceMinutes(s: State, minutes: number) {
  s.time += minutes
  while (s.time >= 1440) {
    s.time -= 1440
    nextDay(s)
  }
}

export function tick(s: State, seconds: number) {
  advanceMinutes(s, seconds * 6)
}

function nextDay(s: State) {
  const secured = sheltersSecured(s)
  s.day++
  if (s.plot === 'watered') s.plot = 'ripe'
  if (s.nursery === 'watered') s.nursery = 'ripe'
  const foundry = structureTier(s, 'refinery')
  const scanner = structureTier(s, 'observatory')
  const alloy = foundry ? foundry + Number(trained(s, 'metalwork')) : 0
  const circuit = scanner ? scanner + Number(trained(s, 'signalSweep')) : 0
  const relay = structureTier(s, 'relay')
  const xp = relay > 1 ? 10 * (relay - 1) + 10 * Number(trained(s, 'uplink')) : 0
  const comfort = colonyVitals(s).comfort
  const meal = comfort >= 4 ? 1 : 0
  const arkGrown = s.arkProjects.includes('hydroponics') ? 1 : 0
  const hauling = s.caravan.requests.mira === 'done' && s.day % 2 === 0 ? 1 : 0
  const preserved = s.caravan.requests.tobin === 'done' && s.day % 2 === 1 ? 1 : 0
  const propagated = s.caravan.requests.ila === 'done' && s.day % 3 === 0 ? 1 : 0
  const comfortXp = comfort >= 4 ? 5 : 0
  const signalNetwork = frontierNetworkActive(s, 'signalhive') ? 1 : 0
  const sporeNetwork = frontierNetworkActive(s, 'sporeloom') ? 1 : 0
  const tideNetwork = frontierNetworkActive(s, 'tidewell') ? 1 : 0
  const sunNetwork = frontierNetworkActive(s, 'solarspur') ? 1 : 0
  const rootNetwork = frontierNetworkActive(s, 'rootvault') ? 1 : 0
  const reefNetwork = frontierNetworkActive(s, 'reefpost') ? 1 : 0
  const frontierResonance = frontierNetworkResonance(s, 'frontier') ? 1 : 0
  const outerResonance = frontierNetworkResonance(s, 'outer') ? 1 : 0
  const fullResonance = fullNetworkResonance(s) ? 1 : 0
  const maglevTier = structureTier(s, 'maglev')
  const jammed = maglevTier > 0 && weatherAt('flats', s.day, 8 * 60).kind === 'ember-dust'
  if (jammed) s.maglevJammed = true
  const lineClear = maglevTier > 0 && !s.maglevJammed
  const freightAlloy = lineClear && s.day % 2 === 0 ? 1 : 0
  const freightCircuit = maglevTier >= 3 && lineClear && s.day % 2 === 1 ? 1 : 0
  s.inventory.alloy += alloy + hauling + signalNetwork + freightAlloy
  s.inventory.circuit += circuit + tideNetwork + sunNetwork + frontierResonance + freightCircuit
  s.inventory.crop += meal + preserved + arkGrown + sporeNetwork + rootNetwork + fullResonance
  s.inventory.seed += propagated + reefNetwork + outerResonance
  for (const id of crewOrder) practice(s, id, xp)
  const completed = facilityOrder.filter(id => s.construction[id] !== undefined && s.construction[id]! <= s.day)
  for (const id of completed) delete s.construction[id]
  const weather = weatherAt('flats', s.day, 8 * 60).kind
  const shelteredRain = secured && weather === 'neon-rain'
  const shelteredDust = secured && weather === 'ember-dust'
  if (shelteredRain) s.inventory.crop++
  if (shelteredDust) s.inventory.alloy++
  const shelterXp = shelteredRain || shelteredDust ? 30 : 0
  if (shelterXp) reward(s, shelterXp)
  if (comfortXp) s.xp += comfortXp
  return [
    alloy ? text('production.alloy', { count: alloy }) : '',
    hauling ? text('production.caravanAlloy') : '',
    circuit ? text('production.circuits', { reward: formatCost({ circuit }) }) : '',
    meal ? text('production.lumenleaf') : '',
    arkGrown ? text('production.arkLumenleaf') : '',
    preserved ? text('production.preservedLumenleaf') : '',
    propagated ? text('production.propagatedGlowseed') : '',
    signalNetwork ? text('production.signalNetwork') : '',
    sporeNetwork ? text('production.sporeNetwork') : '',
    tideNetwork ? text('production.tideNetwork') : '',
    sunNetwork ? text('production.sunNetwork') : '',
    rootNetwork ? text('production.rootNetwork') : '',
    reefNetwork ? text('production.reefNetwork') : '',
    frontierResonance ? text('production.frontierResonance') : '',
    outerResonance ? text('production.outerResonance') : '',
    fullResonance ? text('production.fullResonance') : '',
    jammed ? text('production.maglevJam') : '',
    freightAlloy ? text('production.maglevFreight') : '',
    freightCircuit ? text('production.maglevFreightCircuit') : '',
    xp ? text('production.crewXp', { count: xp }) : '',
    comfortXp ? text('production.comfortXp') : '',
    shelterXp ? text('production.shelterXp') : '',
    shelteredRain ? text('production.shelteredRain') : '',
    shelteredDust ? text('production.shelteredDust') : '',
    ...completed.map(id => text('production.constructionComplete', { name: structureDisplayName(id) })),
  ]
    .filter(Boolean).join(' · ')
}

export function save(s: State) {
  try { writeStored(SAVE_KEY, JSON.stringify(s)) } catch { /* storage unavailable */ }
}

type MutableSave = Record<string, unknown> & { complete?: boolean }

const saveMigrations: Record<number, (state: MutableSave, complete?: boolean) => void> = {
  0: (state, complete) => {
    if (!Object.hasOwn(state, 'story') && typeof complete === 'boolean') {
      state.story = complete ? 'triangulate' : 'landing'
    }
    if (state.story === 'freeroam') state.story = 'secondSignal'
  },
  1: state => {
    const existing = state.caravan as Partial<CaravanState> | undefined
    const chapterNumber = STORY_CHAPTER[state.story as StoryStep] ?? 1
    state.caravan = {
      arrived: existing?.arrived === true || chapterNumber >= 3,
      requests: existing?.requests && typeof existing.requests === 'object' ? existing.requests : {},
      supplies: existing?.supplies && typeof existing.supplies === 'object' ? existing.supplies : {},
    }
  },
  2: state => {
    state.condensedDay = typeof state.condensedDay === 'number' ? state.condensedDay : 0
  },
  3: state => {
    state.tunedDay = typeof state.tunedDay === 'number' ? state.tunedDay : 0
  },
  4: state => {
    state.scannedDay = typeof state.scannedDay === 'number' ? state.scannedDay : 0
  },
  5: state => {
    state.nursery = typeof state.nursery === 'string' ? state.nursery : 'bare'
    state.inventory = { ...newState().inventory, ...(state.inventory as Inventory | undefined) }
  },
  6: state => {
    state.smeltedDay = typeof state.smeltedDay === 'number' ? state.smeltedDay : 0
  },
  7: state => {
    state.securedDay = typeof state.securedDay === 'number' ? state.securedDay : 0
  },
  8: state => {
    state.construction = typeof state.construction === 'object' && state.construction ? state.construction : {}
  },
  9: state => {
    state.arkProjects = Array.isArray(state.arkProjects)
      ? state.arkProjects.filter(id => typeof id === 'string' && id in ARK_PROJECTS)
      : []
  },
  10: state => {
    state.decorations = Array.isArray(state.decorations)
      ? state.decorations.filter(id => typeof id === 'string' && id in DECORATIONS)
      : []
  },
  11: state => {
    const existing = state.caravan as Partial<CaravanState> | undefined
    const requests = existing?.requests && typeof existing.requests === 'object' ? existing.requests : {}
    const supplies = existing?.supplies && typeof existing.supplies === 'object' ? { ...existing.supplies } : {}
    for (const id of caravanOrder) {
      if (requests[id] === 'done' && !supplies[id]) supplies[id] = { count: 0, readyDay: 1, accepted: false }
    }
    state.caravan = {
      arrived: existing?.arrived === true,
      requests,
      supplies,
    }
  },
  12: state => {
    state.decorationVariants = typeof state.decorationVariants === 'object' && state.decorationVariants ? state.decorationVariants : {}
  },
  13: state => {
    state.arkReflection = typeof state.arkReflection === 'boolean' ? state.arkReflection : false
    state.maglevJammed = typeof state.maglevJammed === 'boolean' ? state.maglevJammed : false
  },
  14: state => {
    state.campfireStoryDay = Number.isInteger(state.campfireStoryDay) ? state.campfireStoryDay : 0
  },
  15: state => {
    state.frontierCare = typeof state.frontierCare === 'object' && state.frontierCare ? state.frontierCare : {}
  },
  16: state => {
    state.frontierCareStats = typeof state.frontierCareStats === 'object' && state.frontierCareStats ? state.frontierCareStats : {}
  },
  17: state => {
    state.calibratedDay = Number.isInteger(state.calibratedDay) ? state.calibratedDay : 0
  },
  18: state => {
    state.nurseryPaired = Boolean(state.nurseryPaired)
  },
  19: state => {
    state.puzzleAttempts = typeof state.puzzleAttempts === 'object' && state.puzzleAttempts ? state.puzzleAttempts : {}
  },
  20: state => {
    state.plotPaired = Boolean(state.plotPaired)
  },
  21: state => {
    state.frontierSynergy = typeof state.frontierSynergy === 'object' && state.frontierSynergy ? state.frontierSynergy : {}
    state.frontierTriadDay = Number.isInteger(state.frontierTriadDay) ? state.frontierTriadDay : 0
  },
  22: state => {
    state.outerTriadDay = Number.isInteger(state.outerTriadDay) ? state.outerTriadDay : 0
  },
  23: state => {
    state.grandPatternDay = Number.isInteger(state.grandPatternDay) ? state.grandPatternDay : 0
  },
  24: state => {
    state.grandPatternRenewals = Number.isInteger(state.grandPatternRenewals) ? state.grandPatternRenewals : 0
  },
  25: state => {
    state.maglevRideDay = Number.isInteger(state.maglevRideDay) ? state.maglevRideDay : 0
  },
  26: state => {
    state.maglevJammed = typeof state.maglevJammed === 'boolean' ? state.maglevJammed : false
  },
  27: state => {
    state.tithedDay = typeof state.tithedDay === 'number' ? state.tithedDay : 0
  },
  28: state => {
    state.logTrail = Array.isArray(state.logTrail) ? state.logTrail : []
  },
  29: state => {
    state.railArcDay = typeof state.railArcDay === 'number' ? state.railArcDay : 0
    state.eastArcDay = typeof state.eastArcDay === 'number' ? state.eastArcDay : 0
    state.strandArcDay = typeof state.strandArcDay === 'number' ? state.strandArcDay : 0
  },
  30: state => {
    state.logDays = state.logDays && typeof state.logDays === 'object' ? state.logDays : {}
  },
  31: state => {
    state.frontierCompleteDay = typeof state.frontierCompleteDay === 'number' ? state.frontierCompleteDay : 0
    state.reviewDay = typeof state.reviewDay === 'number' ? state.reviewDay : 0
  },
  32: state => {
    state.reviewDay = typeof state.reviewDay === 'number' ? state.reviewDay : 0
  },
  33: state => {
    state.eastArcDay = typeof state.eastArcDay === 'number' ? state.eastArcDay : 0
  },
  39: state => {
    state.stationDay = typeof state.stationDay === 'number' ? state.stationDay : 0
  },
  40: state => {
    state.saltDay = typeof state.saltDay === 'number' ? state.saltDay : 0
  },
  41: state => {
    state.graveyardArcDay = typeof state.graveyardArcDay === 'number' ? state.graveyardArcDay : 0
  },
  38: state => {
    state.interiorArcDay = typeof state.interiorArcDay === 'number' ? state.interiorArcDay : 0
  },
  37: state => {
    state.rimArcDay = typeof state.rimArcDay === 'number' ? state.rimArcDay : 0
  },
  36: state => {
    state.coastArcDay = typeof state.coastArcDay === 'number' ? state.coastArcDay : 0
  },
  35: state => {
    state.furnaceDay = typeof state.furnaceDay === 'number' ? state.furnaceDay : 0
  },
  34: state => {
    state.strandArcDay = typeof state.strandArcDay === 'number' ? state.strandArcDay : 0
  },
}

const numberInRange = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max

const uniqueKeysIn = (value: unknown, table: object) => Array.isArray(value)
  && new Set(value).size === value.length
  && value.every(id => typeof id === 'string' && Object.hasOwn(table, id))

const plotValues = new Set<Plot>(['bare', 'tilled', 'planted', 'watered', 'ripe'])
const siteStatusValues = new Set(['charted', 'recovered'])
const allSkillIds = new Set(Object.values(skillBranches).flatMap(branches => branches.flatMap(branch => branch.skills)))

function validCollections(state: MutableSave) {
  const sites = state.sites as Record<string, unknown> | undefined
  const sitesValid = sites && typeof sites === 'object'
    && Object.entries(sites).every(([id, status]) => siteIds.includes(id as SiteId) && siteStatusValues.has(status as string))
  return uniqueKeysIn(state.structures, STRUCTURES)
    && Array.isArray(state.wrecks)
    && new Set(state.wrecks).size === state.wrecks.length
    && state.wrecks.every(id => Number.isInteger(id) && id >= 0 && id < WRECKS.length)
    && plotValues.has(state.plot as Plot)
    && plotValues.has(state.nursery as Plot)
    && typeof state.nurseryPaired === 'boolean'
    && typeof state.plotPaired === 'boolean'
    && typeof state.supply === 'boolean'
    && uniqueKeysIn(state.discovered, ZONES)
    && sitesValid
    && Array.isArray(state.crewSkills)
    && new Set(state.crewSkills).size === state.crewSkills.length
    && state.crewSkills.every(id => typeof id === 'string' && allSkillIds.has(id as SkillId))
    && uniqueKeysIn(state.arkProjects, ARK_PROJECTS)
    && uniqueKeysIn(state.decorations, DECORATIONS)
}

function validProgressionRecords(state: MutableSave) {
  const crew = state.crew as Record<string, unknown> | undefined
  const upgrades = state.upgrades as Record<string, unknown> | undefined
  const construction = state.construction as Record<string, unknown> | undefined
  const caravan = state.caravan as Partial<CaravanState> | undefined
  const requests = caravan?.requests as Record<string, unknown> | undefined
  const supplies = caravan?.supplies as Record<string, unknown> | undefined
  const decorationVariants = state.decorationVariants as Record<string, unknown> | undefined
  const crewValid = crew && typeof crew === 'object'
    && Object.entries(crew).every(([id, xp]) => Object.hasOwn(CREW, id) && Number.isInteger(xp) && (xp as number) >= 0 && (xp as number) <= 1000000)
  const upgradesValid = upgrades && typeof upgrades === 'object'
    && Object.entries(upgrades).every(([id, tier]) => Object.hasOwn(STRUCTURES, id) && (tier === 2 || tier === 3))
  const constructionValid = construction && typeof construction === 'object'
    && Object.entries(construction).every(([id, day]) => Object.hasOwn(STRUCTURES, id) && Number.isInteger(day) && (day as number) >= 1 && (day as number) <= 100000)
  const cooldownsValid = ['condensedDay', 'tunedDay', 'scannedDay', 'smeltedDay', 'securedDay', 'campfireStoryDay', 'calibratedDay', 'frontierTriadDay', 'outerTriadDay', 'grandPatternDay', 'grandPatternRenewals', 'maglevRideDay']
    .every(key => Number.isInteger(state[key]) && (state[key] as number) >= 0 && (state[key] as number) <= 100000)
  const caravanValid = caravan && typeof caravan === 'object' && typeof caravan.arrived === 'boolean'
    && requests && typeof requests === 'object'
    && Object.entries(requests).every(([id, status]) => caravanOrder.includes(id as SettlerId) && (status === 'accepted' || status === 'done'))
    && supplies && typeof supplies === 'object'
    && Object.entries(supplies).every(([id, value]) => {
      if (!caravanOrder.includes(id as SettlerId) || !value || typeof value !== 'object') return false
      const supply = value as { count?: unknown; readyDay?: unknown; accepted?: unknown }
      return Number.isInteger(supply.count) && (supply.count as number) >= 0 && (supply.count as number) <= 100000
        && Number.isInteger(supply.readyDay) && (supply.readyDay as number) >= 1 && (supply.readyDay as number) <= 100000
        && typeof supply.accepted === 'boolean'
    })
  const frontierCare = state.frontierCare as Record<string, unknown> | undefined
  const frontierCareValid = frontierCare && typeof frontierCare === 'object'
    && Object.entries(frontierCare).every(([id, day]) => frontierCareSiteIds.includes(id as FrontierCareSiteId)
      && Number.isInteger(day) && (day as number) >= 1 && (day as number) <= 100000)
  const frontierCareStats = state.frontierCareStats as Record<string, unknown> | undefined
  const frontierCareStatsValid = frontierCareStats && typeof frontierCareStats === 'object'
    && Object.entries(frontierCareStats).every(([id, value]) => {
      if (!frontierCareSiteIds.includes(id as FrontierCareSiteId) || !value || typeof value !== 'object') return false
      const stats = value as { count?: unknown; commended?: unknown }
      return Number.isInteger(stats.count) && (stats.count as number) >= 1 && (stats.count as number) <= 100000
        && typeof stats.commended === 'boolean'
    })
  const frontierSynergy = state.frontierSynergy as Record<string, unknown> | undefined
  const frontierSynergyValid = frontierSynergy && typeof frontierSynergy === 'object'
    && Object.entries(frontierSynergy).every(([id, day]) => frontierSynergySiteIds.includes(id as FrontierSynergySiteId)
      && Number.isInteger(day) && (day as number) >= 1 && (day as number) <= 100000)
  const decorationVariantsValid = decorationVariants && typeof decorationVariants === 'object'
    && Object.entries(decorationVariants).every(([id, variant]) => Object.hasOwn(DECORATIONS, id)
      && typeof variant === 'string' && decorationVariantOrder.includes(variant as DecorationVariantId))
  const puzzleAttempts = state.puzzleAttempts as Record<string, unknown> | undefined
  const puzzleAttemptsValid = puzzleAttempts && typeof puzzleAttempts === 'object'
    && Object.values(puzzleAttempts).every(value => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 2)
  return crewValid && upgradesValid && constructionValid && cooldownsValid && caravanValid && decorationVariantsValid && frontierCareValid && frontierCareStatsValid && frontierSynergyValid && puzzleAttemptsValid
}

function validCoreValues(state: MutableSave) {
  const inventory = state.inventory as Inventory | undefined
  const inventoryValid = inventory && typeof inventory === 'object'
    && (Object.keys(newState().inventory) as (keyof Inventory)[]).every(id => Number.isInteger(inventory[id]) && inventory[id] >= 0 && inventory[id] <= 9999)
  return numberInRange(state.x, -1000, WIDTH * TILE + 1000)
    && numberInRange(state.y, -1000, HEIGHT * TILE + 1000)
    && Number.isInteger(state.day) && (state.day as number) >= 1 && (state.day as number) <= 100000
    && numberInRange(state.time, 0, 24 * 60)
    && numberInRange(state.energy, 0, 1000)
    && Number.isInteger(state.xp) && (state.xp as number) >= 0 && (state.xp as number) <= 1000000
    && Number.isInteger(state.spent) && (state.spent as number) >= 0 && (state.spent as number) <= 1000
    && typeof state.arkReflection === 'boolean'
    && inventoryValid
    && validCollections(state)
    && validProgressionRecords(state)
}

function restore(data: unknown): State | null {
  if (!data || typeof data !== 'object') return null
  const { complete, savedAt, ...state } = data as MutableSave
  const rawVersion = state.saveVersion
  if (rawVersion !== undefined && (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 0)) return null
  let version = rawVersion ?? 0
  if (version > SAVE_VERSION) return null
  while (version < SAVE_VERSION) {
    const migrate = saveMigrations[version]
    if (!migrate) return null
    migrate(state, complete)
    version++
    state.saveVersion = version
  }
  if (!Object.hasOwn(STORY_CHAPTER, state.story as string)) return null
  const s = state as State
  s.sites ??= {}
  s.upgrades ??= {}
  s.crewSkills ??= []
  if (!validCoreValues(state)) return null
  if (!Object.keys(newState()).every(key => Object.hasOwn(state, key))) return null
  relocateIfBlocked(s)
  return s
}

const backupKey = (key: string) => `${key}.backup`

function decodeSave(serialized: string | null) {
  if (!serialized) return null
  try {
    const data = JSON.parse(serialized)
    const state = restore(data)
    return state ? { state, data } : null
  } catch {
    return null
  }
}

function readStored(key: string) {
  return decodeSave(localStorage.getItem(key)) ?? decodeSave(localStorage.getItem(backupKey(key)))
}

// Compare persisted JSON, not the live game object. Only the slot's generated
// timestamp is metadata; game time, array order and nested fields all count.
function sameProgress(a: unknown, b: unknown, root = true): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const keys = (value: object) => root ? Object.keys(value).filter(key => key !== 'savedAt') : Object.keys(value)
  const names = keys(a)
  return names.length === keys(b).length && names.every(key =>
    Object.hasOwn(b, key) && sameProgress(Reflect.get(a, key), Reflect.get(b, key), false))
}

function writeStored(key: string, serialized: string, mode: 'save' | 'restore' = 'save') {
  const previous = localStorage.getItem(key)
  const current = decodeSave(previous)
  if (!previous || !current) return localStorage.setItem(key, serialized)

  const backup = backupKey(key)
  const older = localStorage.getItem(backup)
  // Refresh the primary even on repeats, but don't spend a healthy recovery
  // point. Missing or corrupt backups still get a copy; Restore always swaps.
  const repeat = mode === 'save' && older !== null &&
    (previous === serialized || sameProgress(current.data, JSON.parse(serialized)))
  if (repeat && decodeSave(older)) return localStorage.setItem(key, serialized)

  localStorage.setItem(backup, previous)
  try {
    localStorage.setItem(key, serialized)
  } catch (error) {
    // A rejected primary write must not consume the player's recovery point.
    // Undo only our rotation, not another tab's newer backup.
    if (localStorage.getItem(key) === previous && localStorage.getItem(backup) === previous) {
      if (older === null) localStorage.removeItem(backup)
      else localStorage.setItem(backup, older)
    }
    throw error
  }
}

export function load(): State | null {
  try {
    return readStored(SAVE_KEY)?.state ?? null
  } catch {
    return null
  }
}

// Unlike the initial preview, a title action must distinguish an empty
// autosave from a failed read. Compare decoded progress after migration.
export function checkAutosave(shown: State | null) {
  try {
    const current = readStored(SAVE_KEY)?.state ?? null
    return { current, changed: !sameProgress(shown, current) }
  } catch {
    return null
  }
}

export type SlotInfo = {
  slot: number
  day: number
  time: number
  chapter: number
  savedAt: number
}

export function saveSlot(s: State, slot: number): boolean {
  try {
    writeStored(slotKey(slot), JSON.stringify({ ...s, savedAt: Date.now() }))
    return true
  } catch {
    return false
  }
}

export function loadSlot(slot: number): State | null {
  try {
    return readStored(slotKey(slot))?.state ?? null
  } catch {
    return null
  }
}


export function hasSlotBackup(slot: number) {
  try {
    return !!decodeSave(localStorage.getItem(backupKey(slotKey(slot))))
  } catch {
    return false
  }
}

export function restoreSlotBackup(slot: number): State | null {
  try {
    const decoded = decodeSave(localStorage.getItem(backupKey(slotKey(slot))))
    if (!decoded) return null
    writeStored(slotKey(slot), JSON.stringify(decoded.data), 'restore')
    return decoded.state
  } catch {
    return null
  }
}

export function slotSavedAt(slot: number): number {
  try {
    const data = readStored(slotKey(slot))?.data
    return typeof data?.savedAt === 'number' ? data.savedAt : 0
  } catch {
    return 0
  }
}

export function listSlots(): Array<SlotInfo | null> {
  return Array.from({ length: SLOT_COUNT }, (_, i) => {
    const slot = i + 1
    const s = loadSlot(slot)
    if (!s) return null
    return { slot, day: s.day, time: s.time, chapter: chapter(s), savedAt: slotSavedAt(slot) }
  })
}

export const PORTABLE_SAVE_FORMAT = 'neonstead-save'
export const PORTABLE_SAVE_VERSION = 1
export const PORTABLE_SAVE_MAX_BYTES = 128 * 1024

export function exportPortableState(s: State) {
  return JSON.stringify({
    format: PORTABLE_SAVE_FORMAT,
    exportVersion: PORTABLE_SAVE_VERSION,
    gameVersion: APP_VERSION,
    exportedAt: Date.now(),
    state: s,
  })
}

export function importPortableState(serialized: string): State | null {
  if (new Blob([serialized]).size > PORTABLE_SAVE_MAX_BYTES) return null
  try {
    const data = JSON.parse(serialized)
    if (data?.format !== PORTABLE_SAVE_FORMAT || data?.exportVersion !== PORTABLE_SAVE_VERSION) return null
    return restore(data.state)
  } catch {
    return null
  }
}

export function exportSlot(slot: number) {
  const s = loadSlot(slot)
  return s ? exportPortableState(s) : null
}

export function importSlot(serialized: string, slot: number) {
  const s = importPortableState(serialized)
  return s && saveSlot(s, slot) ? s : null
}
