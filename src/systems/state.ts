import { CAMP, CHAPTER, CREW, ITEMS, PLOT, START, STRUCTURES, SUPPLY, WRECKS, crewOrder, structureOrder } from '../data/colony'
import type { Cost, CrewId, Inventory, Structure } from '../data/colony'
import { HEIGHT, WIDTH, ZONES, walkable, zoneAt } from '../data/world'
import type { Zone } from '../data/world'

export type Action = { type: 'crew'; id: CrewId } | { type: 'build'; id: Structure }
  | { type: 'salvage'; id: number } | { type: 'crop' | 'camp' | 'supply' | 'activate' }
export type InteractionEffect = 'talk' | 'recruit' | 'rest' | 'salvage' | 'build' | 'signal'
  | 'tend' | 'water' | 'harvest' | 'denied'
export type Plot = 'bare' | 'tilled' | 'planted' | 'watered' | 'ripe'
export type State = {
  x: number; y: number; day: number; time: number; energy: number
  inventory: Inventory; xp: number; spent: number
  crew: Partial<Record<CrewId, number>>; structures: Structure[]; wrecks: number[]
  plot: Plot; supply: boolean; complete: boolean; discovered: Zone[]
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
export const maxEnergy = (s: State) => 12 + 2 * s.spent + (perk(s, 'nova') ? 2 : 0)
export const skillPoints = (s: State) => playerLevel(s) - 1 - s.spent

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

export function discover(s: State) {
  const id = zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))
  if (s.discovered.includes(id)) return
  s.discovered.push(id)
  reward(s, 20)
  return ZONES[id].name + ' charted. ' + ZONES[id].text + ' +20 XP.'
}

export function buildCost(s: State, id: Structure): Cost {
  const cost = STRUCTURES[id].cost
  return id === 'relay' && perk(s, 'lyra') ? { ...cost, circuit: cost.circuit - 1 } : cost
}

export function formatCost(cost: Cost) {
  return (Object.keys(cost) as (keyof Inventory)[]).map(id => cost[id] + ' ' + ITEMS[id].name).join(' + ')
}

const built = (s: State, id: Structure) => s.structures.includes(id)
const crewReady = (s: State, id: CrewId) => id === 'kael'
  || (id === 'nova' && built(s, 'habitat'))
  || ((id === 'lyra' || id === 'jax') && built(s, 'condenser'))
const readyToBuild = (s: State, id: Structure) => structureOrder[s.structures.length] === id
  && hasCrew(s, id === 'habitat' ? 'kael' : id === 'condenser' ? 'nova' : 'lyra')
  && (id !== 'relay' || hasCrew(s, 'jax'))

export function objective(s: State) {
  if (s.complete) return 'Chapter complete · Freeroam'
  if (needsRest(s, chapterTarget(s))) {
    return s.inventory.crop
      ? 'Low energy. Rest at the lantern camp or eat Lumenleaf (4).'
      : 'Low energy. Rest at the lantern camp to continue.'
  }
  if (!hasCrew(s, 'kael')) return 'Find Kael Vance by the west road.'
  for (const id of structureOrder) {
    if (built(s, id)) continue
    if (id === 'condenser' && !hasCrew(s, 'nova')) return 'Recruit Nova 7 near the north road.'
    if (id === 'relay' && !hasCrew(s, 'lyra')) return 'Recruit Lyra Voss on the ridge.'
    if (id === 'relay' && !hasCrew(s, 'jax')) return 'Recruit Jax Calder by the southeast landing pad.'
    const cost = buildCost(s, id)
    return canAfford(s.inventory, cost)
      ? 'Build the ' + STRUCTURES[id].name + ' at its marked pad.'
      : 'Still needed for the ' + STRUCTURES[id].name + ': ' + formatCost(shortfall(s.inventory, cost)) + '. Salvage wrecks.'
  }
  return 'Return to the Signal Relay and answer the transmission.'
}

function shortfall(inv: Inventory, cost: Cost): Cost {
  const missing: Cost = {}
  for (const id of Object.keys(cost) as (keyof Inventory)[]) {
    if (inv[id] < cost[id]!) missing[id] = cost[id]! - inv[id]
  }
  return missing
}

function needsRest(s: State, target: Action | undefined) {
  if (target?.type === 'build') return s.energy < 2
  if (target?.type === 'salvage' || (target?.type === 'activate' && !perk(s, 'jax'))) return s.energy < 1
  return false
}

export function storyTarget(s: State): (Action & Point) | undefined {
  const target = chapterTarget(s)
  return needsRest(s, target) ? { type: 'camp', ...CAMP } : target
}

function chapterTarget(s: State): (Action & Point) | undefined {
  if (s.complete) return
  const crew = (id: CrewId): Action & Point => ({ type: 'crew', id, ...CREW[id] })
  if (!hasCrew(s, 'kael')) return crew('kael')
  const structure = structureOrder[s.structures.length]
  if (!structure) return { type: 'activate', ...STRUCTURES.relay }
  if (structure === 'condenser' && !hasCrew(s, 'nova')) return crew('nova')
  if (structure === 'relay' && !hasCrew(s, 'lyra')) return crew('lyra')
  if (structure === 'relay' && !hasCrew(s, 'jax')) return crew('jax')
  if (!canAfford(s.inventory, buildCost(s, structure))) {
    const id = WRECKS.findIndex((_, i) => !s.wrecks.includes(i))
    if (id >= 0) return { type: 'salvage', id, ...WRECKS[id] }
  }
  return { type: 'build', id: structure, ...STRUCTURES[structure] }
}

export function actionLabel(s: State, a: Action): string {
  if (a.type === 'crew') return (crewReady(s, a.id) && !hasCrew(s, a.id) ? 'Recruit ' : 'Talk to ') + CREW[a.id].name
  if (a.type === 'build') return (readyToBuild(s, a.id) ? 'Build ' : 'Inspect ') + STRUCTURES[a.id].name
  if (a.type === 'salvage') return 'Salvage wreck'
  if (a.type === 'camp') return 'Rest until morning'
  if (a.type === 'supply') return 'Open supply crate'
  if (a.type === 'activate') return 'Answer the signal'
  return { bare: 'Till hydroponic bed', tilled: 'Plant Glowseed', planted: 'Water Glowseed', watered: 'Inspect seedling', ripe: 'Harvest Lumenleaf' }[s.plot]
}

export function interact(s: State, a: Action, feedback?: (effect: InteractionEffect) => void): string {
  const report = (text: string, effect: InteractionEffect = 'denied') => {
    feedback?.(effect)
    return text
  }
  if (a.type === 'crew') {
    const c = CREW[a.id]
    if (hasCrew(s, a.id)) return report(c.idle, 'talk')
    if (!crewReady(s, a.id)) return report(a.id === 'nova'
      ? 'Build the Field Habitat first. My patients need shelter.'
      : 'Build the Water Condenser first. We can’t settle without water.')
    s.crew[a.id] = 0
    reward(s, 30)
    return report(c.intro, 'recruit')
  }
  if (a.type === 'camp') {
    s.day++
    s.time = 8 * 60
    s.energy = maxEnergy(s)
    if (s.plot === 'watered') s.plot = 'ripe'
    return report('Morning breaks over Ember Flats. Energy restored.', 'rest')
  }
  if (a.type === 'supply') {
    if (s.supply) return report('The crate is empty.')
    s.supply = true
    transfer(s.inventory, { seed: 2 }, 1)
    return report('A sealed packet survived the landing. +2 Glowseed.', 'salvage')
  }
  if (a.type === 'salvage') {
    if (s.wrecks.includes(a.id)) return report('Nothing usable left.')
    const wreck = WRECKS[a.id]
    if (!wreck) return report('No wreck here.')
    if (!s.energy) return report('Too tired. Rest at the lantern camp.')
    s.energy--
    s.wrecks.push(a.id)
    const loot = { alloy: wreck.alloy + (perk(s, 'kael') ? 1 : 0), circuit: wreck.circuit }
    transfer(s.inventory, loot, 1)
    reward(s, 25)
    return report('Recovered ' + formatCost(loot) + '. +25 XP.', 'salvage')
  }
  if (a.type === 'build') {
    const { id } = a
    if (built(s, id)) return report(STRUCTURES[id].name + ' is online.', 'talk')
    if (!readyToBuild(s, id)) return report(objective(s))
    const cost = buildCost(s, id)
    if (!canAfford(s.inventory, cost)) return report('Still needed: ' + formatCost(shortfall(s.inventory, cost)) + '.')
    if (s.energy < 2) return report('Building takes 2 energy. Rest at the lantern camp.')
    transfer(s.inventory, cost, -1)
    s.energy -= 2
    s.structures.push(id)
    relocateIfBlocked(s)
    reward(s, 60)
    return report(STRUCTURES[id].name + ' online. Colony upgraded. +60 XP.', 'build')
  }
  if (a.type === 'activate') {
    if (s.complete || !built(s, 'relay')) return report('No new signal.')
    if (!perk(s, 'jax') && !s.energy) return report('Too tired. Rest at the lantern camp.')
    if (!perk(s, 'jax')) s.energy--
    s.complete = true
    reward(s, 100)
    return report(CHAPTER.ending, 'signal')
  }
  if (s.plot === 'watered') return report('The seedling will be ready after you rest at camp.', 'talk')
  if (s.plot === 'tilled' && !s.inventory.seed) return report('No Glowseed. Check the supply crate southeast of the camp.')
  if (s.plot === 'planted' && !built(s, 'condenser')) return report('Build the Water Condenser to water this bed.')
  if (!s.energy) return report('Too tired. Rest at the lantern camp.')
  s.energy--
  if (s.plot === 'bare') {
    s.plot = 'tilled'
    return report('Bed tilled. Plant Glowseed here.', 'tend')
  }
  if (s.plot === 'tilled') {
    s.inventory.seed--
    s.plot = 'planted'
    return report('Glowseed planted. Water it from the condenser.', 'tend')
  }
  if (s.plot === 'planted') {
    s.plot = 'watered'
    return report('Seedling watered. Rest at camp to advance to morning.', 'water')
  }
  s.plot = 'bare'
  transfer(s.inventory, { crop: 1, seed: 1 }, 1)
  reward(s, 40)
  return report('Harvested Lumenleaf and a Glowseed. +40 XP. Press 4 to eat.', 'harvest')
}

export function eatCrop(s: State) {
  if (!s.inventory.crop) return 'No Lumenleaf in your pack.'
  if (s.energy === maxEnergy(s)) return 'Energy already full.'
  s.inventory.crop--
  s.energy = Math.min(maxEnergy(s), s.energy + 4)
  return 'Lumenleaf eaten. Up to 4 energy restored.'
}

export function targets(s: State): Array<Action & Point> {
  return [
    ...crewOrder.map(id => ({ type: 'crew' as const, id, x: CREW[id].x, y: CREW[id].y })),
    ...structureOrder.filter(id => id !== 'relay' || !s.complete)
      .map(id => ({ ...(id === 'relay' && built(s, id) ? { type: 'activate' as const } : { type: 'build' as const, id }), x: STRUCTURES[id].x, y: STRUCTURES[id].y })),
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
  if (s.time >= 1440) nextDay(s)
}

function nextDay(s: State) {
  s.time %= 1440
  s.day++
  if (s.plot === 'watered') s.plot = 'ripe'
}

export function save(s: State) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)) } catch { /* storage unavailable */ }
}

export function load(): State | null {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null')
    if (!data || !Object.keys(newState()).every(key => Object.hasOwn(data, key))) return null
    relocateIfBlocked(data)
    return data
  } catch {
    return null
  }
}
