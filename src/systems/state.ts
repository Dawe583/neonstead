import { CAMP, CHAPTER, CREW, ITEMS, PLOT, START, STRUCTURES, SUPPLY, WRECKS, crewOrder, facilityOrder, structureOrder, tierLabel } from '../data/colony'
import type { Cost, CrewId, Inventory, Structure, Tier } from '../data/colony'
import { skillBranches } from '../data/skills'
import type { SkillId } from '../data/skills'
import { HEIGHT, WIDTH, ZONES, walkable, zoneAt } from '../data/world'
import type { Zone } from '../data/world'

export type Action = { type: 'crew'; id: CrewId } | { type: 'build'; id: Structure }
  | { type: 'salvage'; id: number } | { type: 'crop' | 'camp' | 'supply' | 'activate' }
export type Plot = 'bare' | 'tilled' | 'planted' | 'watered' | 'ripe'
export type State = {
  x: number; y: number; day: number; time: number; energy: number
  inventory: Inventory; xp: number; spent: number
  crew: Partial<Record<CrewId, number>>; structures: Structure[]; wrecks: number[]
  plot: Plot; supply: boolean; complete: boolean; discovered: Zone[]
  upgrades: Partial<Record<Structure, 2 | 3>>; crewSkills: SkillId[]
}
export type Point = { x: number; y: number }
export const TILE = 16
export const SAVE_KEY = 'neonstead.save.v1'
export const world = ({ x, y }: Point) => ({ x: x * TILE + 8, y: y * TILE + 8 })

export function newState(): State {
  return {
    ...world(START), day: 1, time: 8 * 60, energy: 12,
    inventory: { alloy: 0, circuit: 0, seed: 1, crop: 0 }, xp: 0, spent: 0,
    crew: {}, structures: [], wrecks: [], plot: 'bare', supply: false, complete: false, discovered: ['flats'],
    upgrades: {}, crewSkills: [],
  }
}

export function canOccupy(s: State, px: number, py: number) {
  if (!Number.isFinite(px) || !Number.isFinite(py)) return false
  const x = Math.floor(px / TILE)
  const y = Math.floor(py / TILE)
  return walkable(x, y) && !s.structures.some(id => STRUCTURES[id].x === x && STRUCTURES[id].y === y)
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
export const maxEnergy = (s: State) => 12 + 2 * s.spent + (perk(s, 'nova') ? 2 : 0)
  + 2 * Math.max(0, structureTier(s, 'habitat') - 1) + (trained(s, 'reserveCell') ? 4 : 0)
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

export function formatCost(cost: Cost) {
  return (Object.keys(cost) as (keyof Inventory)[]).map(id => cost[id] + ' ' + ITEMS[id].name).join(' + ')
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
const crewReady = (s: State, id: CrewId) => id === 'kael'
  || (id === 'nova' && built(s, 'habitat'))
  || ((id === 'lyra' || id === 'jax') && built(s, 'condenser'))
const nextStoryStructure = (s: State) => structureOrder.find(id => !built(s, id))
export const readyToBuild = (s: State, id: Structure) => built(s, id)
  ? s.complete && nextTier(s, id) !== undefined
  : !structureOrder.includes(id) ? s.complete
  : nextStoryStructure(s) === id
  && hasCrew(s, id === 'habitat' ? 'kael' : id === 'condenser' ? 'nova' : 'lyra')
  && (id !== 'relay' || hasCrew(s, 'jax'))

export function objective(s: State) {
  if (s.complete) return 'Chapter complete · Grow your colony from the marked pads.'
  if (!hasCrew(s, 'kael')) return 'Find Kael Vance by the west road.'
  for (const id of structureOrder) {
    if (built(s, id)) continue
    if (id === 'condenser' && !hasCrew(s, 'nova')) return 'Recruit Nova 7 near the north road.'
    if (id === 'relay' && !hasCrew(s, 'lyra')) return 'Recruit Lyra Voss on the ridge.'
    if (id === 'relay' && !hasCrew(s, 'jax')) return 'Recruit Jax Calder by the southeast landing pad.'
    const cost = buildCost(s, id)
    return canAfford(s.inventory, cost)
      ? 'Build the ' + STRUCTURES[id].name + ' at its marked pad.'
      : 'Salvage wrecks for the ' + STRUCTURES[id].name + ': ' + formatCost(cost) + '.'
  }
  return 'Return to the Signal Relay and answer the transmission.'
}

export function storyTarget(s: State): (Action & Point) | undefined {
  if (s.complete) return
  const crew = (id: CrewId): Action & Point => ({ type: 'crew', id, ...CREW[id] })
  if (!hasCrew(s, 'kael')) return crew('kael')
  const structure = nextStoryStructure(s)
  if (!structure) return { type: 'activate', ...STRUCTURES.relay }
  if (structure === 'condenser' && !hasCrew(s, 'nova')) return crew('nova')
  if (structure === 'relay' && !hasCrew(s, 'lyra')) return crew('lyra')
  if (structure === 'relay' && !hasCrew(s, 'jax')) return crew('jax')
  const cost = buildCost(s, structure)
  if (!canAfford(s.inventory, cost)) {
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
    if (nearest) return nearest
  }
  return { type: 'build', id: structure, ...STRUCTURES[structure] }
}

export function actionLabel(s: State, a: Action): string {
  if (a.type === 'crew') return (crewReady(s, a.id) && !hasCrew(s, a.id) ? 'Recruit ' : 'Talk to ') + CREW[a.id].name
  if (a.type === 'build') {
    const tier = nextTier(s, a.id)
    const name = STRUCTURES[a.id].name
    if (!tier || !readyToBuild(s, a.id)) return 'Inspect ' + name
    return `${tier === 1 ? 'Build' : 'Upgrade'} ${name} ${tierLabel[tier]} · ${formatCost(projectCost(s, a.id, tier))}`
  }
  if (a.type === 'salvage') return 'Salvage wreck'
  if (a.type === 'camp') return 'Rest until morning'
  if (a.type === 'supply') return 'Open supply crate'
  if (a.type === 'activate') return 'Answer the signal'
  return { bare: 'Till hydroponic bed', tilled: 'Plant Glowseed', planted: 'Water Glowseed', watered: 'Inspect seedling', ripe: 'Harvest Lumenleaf' }[s.plot]
}

export function interact(s: State, a: Action): string {
  if (a.type === 'crew') {
    const c = CREW[a.id]
    if (hasCrew(s, a.id)) return c.idle
    if (!crewReady(s, a.id)) return a.id === 'nova'
      ? 'Build the Field Habitat first. My patients need shelter.'
      : 'Build the Water Condenser first. We can’t settle without water.'
    s.crew[a.id] = 0
    reward(s, 30)
    return c.intro
  }
  if (a.type === 'camp') {
    const production = nextDay(s)
    s.time = 8 * 60
    s.energy = maxEnergy(s)
    return 'Morning breaks over Ember Flats. Energy restored.' + (production ? ' ' + production : '')
  }
  if (a.type === 'supply') {
    if (s.supply) return 'The crate is empty.'
    s.supply = true
    transfer(s.inventory, { seed: 2 }, 1)
    return 'A sealed packet survived the landing. +2 Glowseed.'
  }
  if (a.type === 'salvage') {
    if (s.wrecks.includes(a.id)) return 'Nothing usable left.'
    const wreck = WRECKS[a.id]
    if (!wreck) return 'No wreck here.'
    if (!trained(s, 'fieldKit')) {
      if (!s.energy) return 'Too tired. Rest at the lantern camp.'
      s.energy--
    }
    s.wrecks.push(a.id)
    const loot = { alloy: wreck.alloy + Number(perk(s, 'kael')), circuit: wreck.circuit + Number(trained(s, 'reclamation')) }
    transfer(s.inventory, loot, 1)
    reward(s, 25)
    practice(s, 'kael', 10)
    return 'Recovered ' + formatCost(loot) + '. +25 XP.'
  }
  if (a.type === 'build') {
    const { id } = a
    const tier = nextTier(s, id)
    const name = STRUCTURES[id].name
    if (!tier) return name + ' is at its highest tier.'
    if (!readyToBuild(s, id)) {
      if (tier > 1 || !structureOrder.includes(id)) return 'Answer the Signal Relay to unlock colony projects and upgrades.'
      return objective(s)
    }
    const cost = projectCost(s, id, tier)
    if (!canAfford(s.inventory, cost)) return 'Required: ' + formatCost(cost) + '.'
    const energy = constructionEnergy(s)
    if (s.energy < energy) return `Building takes ${energy} energy. Rest at the lantern camp.`
    transfer(s.inventory, cost, -1)
    s.energy -= energy
    if (tier === 1) s.structures.push(id)
    else s.upgrades[id] = tier
    relocateIfBlocked(s)
    const xp = tier === 1 ? 60 : 40 + tier * 10
    reward(s, xp)
    practice(s, 'jax', 15)
    return `${name} ${tierLabel[tier]} online. +${xp} XP.`
  }
  if (a.type === 'activate') {
    if (s.complete || !built(s, 'relay')) return 'No new signal.'
    if (!perk(s, 'jax') && !s.energy) return 'Too tired. Rest at the lantern camp.'
    if (!perk(s, 'jax')) s.energy--
    s.complete = true
    reward(s, 100)
    return CHAPTER.ending
  }
  if (s.plot === 'watered') return 'The seedling will be ready after you rest at camp.'
  if (s.plot === 'tilled' && !s.inventory.seed) return 'No Glowseed. Check the supply crate southeast of the camp.'
  if (s.plot === 'planted' && !built(s, 'condenser')) return 'Build the Water Condenser to water this bed.'
  const free = (s.plot === 'planted' && structureTier(s, 'condenser') >= 2)
    || (s.plot === 'bare' && trained(s, 'fieldcraft')) || (s.plot === 'ripe' && trained(s, 'logistics'))
  if (!free) {
    if (!s.energy) return 'Too tired. Rest at the lantern camp.'
    s.energy--
  }
  if (s.plot === 'bare') {
    s.plot = 'tilled'
    return 'Bed tilled. Plant Glowseed here.'
  }
  if (s.plot === 'tilled') {
    s.inventory.seed--
    s.plot = 'planted'
    return 'Glowseed planted. Water it from the condenser.'
  }
  if (s.plot === 'planted') {
    if (structureTier(s, 'condenser') === 3) {
      s.plot = 'ripe'
      return 'The advanced condenser ripened the Lumenleaf. Ready to harvest.'
    }
    s.plot = 'watered'
    return 'Seedling watered. Rest at camp to advance to morning.'
  }
  s.plot = 'bare'
  const crop = 1 + structureTier(s, 'greenhouse') + Number(trained(s, 'botany'))
  const seed = 1 + Number(trained(s, 'seedBank'))
  transfer(s.inventory, { crop, seed }, 1)
  reward(s, 40)
  practice(s, 'nova', 15)
  return `Harvested ${crop} Lumenleaf and ${seed} Glowseed. +40 XP. Press 4 to eat.`
}

export function eatCrop(s: State) {
  if (!s.inventory.crop) return 'No Lumenleaf in your pack.'
  if (s.energy === maxEnergy(s)) return 'Energy already full.'
  s.inventory.crop--
  const energy = Math.min(maxEnergy(s) - s.energy, trained(s, 'triage') ? 6 : 4)
  s.energy += energy
  return `Lumenleaf eaten. ${energy} energy restored.`
}

export function targets(s: State): Array<Action & Point> {
  return [
    ...crewOrder.map(id => ({ type: 'crew' as const, id, x: CREW[id].x, y: CREW[id].y })),
    ...(s.complete ? facilityOrder : structureOrder)
      .map(id => ({ ...(id === 'relay' && built(s, id) && !s.complete ? { type: 'activate' as const } : { type: 'build' as const, id }), x: STRUCTURES[id].x, y: STRUCTURES[id].y })),
    ...WRECKS.flatMap((p, id) => s.wrecks.includes(id) ? [] : [{ type: 'salvage' as const, id, x: p.x, y: p.y }]),
    { type: 'camp', ...CAMP }, { type: 'crop', ...PLOT },
    ...(!s.supply ? [{ type: 'supply' as const, ...SUPPLY }] : []),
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

export function tick(s: State, seconds: number) {
  s.time += seconds * 6
  while (s.time >= 1440) {
    s.time -= 1440
    nextDay(s)
  }
}

function nextDay(s: State) {
  s.day++
  if (s.plot === 'watered') s.plot = 'ripe'
  const foundry = structureTier(s, 'refinery')
  const scanner = structureTier(s, 'observatory')
  const alloy = foundry ? foundry + Number(trained(s, 'metalwork')) : 0
  const circuit = scanner ? scanner + Number(trained(s, 'signalSweep')) : 0
  const relay = structureTier(s, 'relay')
  const xp = relay > 1 ? 10 * (relay - 1) + 10 * Number(trained(s, 'uplink')) : 0
  s.inventory.alloy += alloy
  s.inventory.circuit += circuit
  for (const id of crewOrder) practice(s, id, xp)
  return [alloy ? `+${alloy} alloy` : '', circuit ? `+${circuit} circuits` : '', xp ? `+${xp} XP per recruit` : '']
    .filter(Boolean).join(' · ')
}

export function save(s: State) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)) } catch { /* storage unavailable */ }
}

export function load(): State | null {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null')
    if (!data || typeof data !== 'object') return null
    data.upgrades ??= {}
    data.crewSkills ??= []
    if (!Object.keys(newState()).every(key => Object.hasOwn(data, key))) return null
    relocateIfBlocked(data)
    return data
  } catch {
    return null
  }
}
