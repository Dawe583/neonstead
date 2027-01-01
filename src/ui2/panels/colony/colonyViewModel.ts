/**
 * Colony panels view-model (L19).
 *
 * Pure derivation for the three colony surfaces:
 *  - ColonyPlansPanel: all 8 facilities, tiers, next-tier cost/effect, build
 *    eligibility and disabled reasons.
 *  - CrewPanel: roster, levels/SP and the real skill-branch statuses.
 *  - FieldPackPanel: inventory, eat / share-meal availability, decorations.
 *
 * All rules reuse the simulation selectors (projectCost, canAfford,
 * constructionEnergy, reservesShelterAlloy, readyToBuild, crewSkillStatus…);
 * this module never mutates State.
 */
import {
  CREW,
  DECORATIONS,
  FACILITIES,
  ITEMS,
  STRUCTURES,
  crewOrder,
  decorationOrder,
  facilityOrder,
  structureOrder,
  tierLabel,
} from '../../../data/colony'
import type { Cost, CrewId, DecorationId, Item, Structure, Tier } from '../../../data/colony'
import { SKILLS, skillBranches } from '../../../data/skills'
import type { SkillId } from '../../../data/skills'
import {
  canAfford,
  colonyUnlocked,
  colonyVitals,
  constructionEnergy,
  crewLevel,
  crewSkillPoints,
  crewSkillStatus,
  maxEnergy,
  nextTier,
  projectCost,
  readyToBuild,
  reservesShelterAlloy,
  skillLevel,
  structureTier,
} from '../../../systems/state'
import type { State } from '../../../systems/state'

/* ------------------------------------------------------------------ */
/* Shared cost formatting                                              */
/* ------------------------------------------------------------------ */

/** Mirrors the shipped singularization ("1 Circuit" vs "2 Circuits"). */
export function itemLabel(id: Item, count = 1): string {
  if (id === 'circuit' && count === 1) return 'Circuit'
  return ITEMS[id].name
}

export interface CostRowVM {
  item: Item
  label: string
  color: string
  need: number
  have: number
  enough: boolean
}

export function costRows(state: State, cost: Cost): CostRowVM[] {
  return (Object.keys(cost) as Item[]).map(item => {
    const need = cost[item] ?? 0
    const have = state.inventory[item] ?? 0
    return {
      item,
      label: itemLabel(item, need),
      color: ITEMS[item].color,
      need,
      have,
      enough: have >= need,
    }
  })
}

export function costText(rows: readonly CostRowVM[]): string {
  return rows.map(row => `${row.need} ${row.label}`).join(' + ')
}

/* ------------------------------------------------------------------ */
/* Facilities / colony plans                                           */
/* ------------------------------------------------------------------ */

export type FacilityStatus = 'unbuilt' | 'active' | 'max'

export interface FacilityVM {
  id: Structure
  name: string
  tier: 0 | Tier
  tierRoman: string | null
  status: FacilityStatus
  statusLabel: string
  /** Effect at the current tier (null when unbuilt). */
  currentEffect: string | null
  nextTier: Tier | null
  nextTierRoman: string | null
  nextEffect: string | null
  costRows: CostRowVM[]
  costText: string | null
  energyCost: number
  affordable: boolean
  energyReady: boolean
  reserveBlocked: boolean
  storyReady: boolean
  /** Which controller action the CTA performs. */
  action: 'build' | 'upgrade' | null
  ctaLabel: string
  enabled: boolean
  /** Human-readable reasons the CTA is disabled (priority order). */
  blockers: string[]
}

/** Best-effort story/crew gate explanation; `readyToBuild` remains the authority. */
function gateReason(state: State, id: Structure, tier: 0 | Tier): string {
  if (tier > 0) {
    return 'Answer the Signal Relay and advance the story to unlock upgrades.'
  }
  if (!structureOrder.includes(id)) {
    return 'Answer the Signal Relay to unlock colony projects and upgrades.'
  }
  const requiredCrew: CrewId[] = []
  if (id === 'habitat' && state.crew.kael === undefined) requiredCrew.push('kael')
  if (id === 'condenser' && state.crew.nova === undefined) requiredCrew.push('nova')
  if (id === 'relay') {
    if (state.crew.lyra === undefined) requiredCrew.push('lyra')
    if (state.crew.jax === undefined) requiredCrew.push('jax')
  }
  const previous = structureOrder
    .slice(0, structureOrder.indexOf(id))
    .find(prev => !state.structures.includes(prev))

  const parts: string[] = []
  if (previous) parts.push(`Build the ${STRUCTURES[previous].name} first.`)
  if (requiredCrew.length > 0) {
    const names = requiredCrew.map(crewId => CREW[crewId].name).join(' and ')
    parts.push(`Recruit ${names} first.`)
  }
  if (parts.length > 0) return parts.join(' ')
  return 'This construction pad is not available yet.'
}

export function selectFacilities(state: State): FacilityVM[] {
  return facilityOrder.map(id => {
    const name = STRUCTURES[id].name
    const tier = structureTier(state, id)
    const next = nextTier(state, id) ?? null
    const energyCost = constructionEnergy(state)

    if (next === null) {
      // nextTier is undefined only at tier III.
      return {
        id,
        name,
        tier,
        tierRoman: tierLabel[3],
        status: 'max' as const,
        statusLabel: `Tier ${tierLabel[3]} · Max`,
        currentEffect: FACILITIES[id][2],
        nextTier: null,
        nextTierRoman: null,
        nextEffect: null,
        costRows: [],
        costText: null,
        energyCost,
        affordable: true,
        energyReady: true,
        reserveBlocked: false,
        storyReady: true,
        action: null,
        ctaLabel: 'Fully upgraded',
        enabled: false,
        blockers: [],
      }
    }

    const storyReady = readyToBuild(state, id)
    const cost = projectCost(state, id, next)
    const rows = costRows(state, cost)
    const affordable = canAfford(state.inventory, cost)
    const energyReady = state.energy >= energyCost
    const reserveBlocked = reservesShelterAlloy(state, id, cost)

    const blockers: string[] = []
    if (!storyReady) blockers.push(gateReason(state, id, tier))
    if (!affordable) {
      const missing = rows
        .filter(row => !row.enough)
        .map(row => `${Math.max(0, row.need - row.have)} ${row.label}`)
        .join(', ')
      blockers.push(`Missing materials: ${missing}.`)
    }
    if (reserveBlocked) blockers.push('Keep 1 Alloy in reserve for the caravan.')
    if (!energyReady) {
      blockers.push(`Requires ${energyCost} energy — ${Math.floor(state.energy)} available.`)
    }

    const action = tier === 0 ? 'build' as const : 'upgrade' as const
    const ctaLabel = tier === 0
      ? `Build ${name}`
      : `Upgrade to Tier ${tierLabel[next]}`

    return {
      id,
      name,
      tier,
      tierRoman: tier === 0 ? null : tierLabel[tier],
      status: tier === 0 ? 'unbuilt' as const : 'active' as const,
      statusLabel: tier === 0 ? 'Unbuilt' : `Tier ${tierLabel[tier]}`,
      currentEffect: tier === 0 ? null : FACILITIES[id][tier - 1],
      nextTier: next,
      nextTierRoman: tierLabel[next],
      nextEffect: FACILITIES[id][next - 1],
      costRows: rows,
      costText: costText(rows),
      energyCost,
      affordable,
      energyReady,
      reserveBlocked,
      storyReady,
      action,
      ctaLabel,
      enabled: blockers.length === 0,
      blockers,
    }
  })
}

/* ------------------------------------------------------------------ */
/* Crew + skills                                                       */
/* ------------------------------------------------------------------ */

export type SkillStatus = 'learned' | 'available' | 'no-points' | 'locked'

const SKILL_CTA: Record<SkillStatus, string> = {
  available: 'Learn · 1 SP',
  'no-points': 'Needs 1 SP',
  locked: 'Locked',
  learned: 'Learned',
}

export interface SkillVM {
  id: SkillId
  name: string
  effect: string
  rank: number
  levelRequirement: number
  prerequisite: string | null
  status: SkillStatus
  ctaLabel: string
  enabled: boolean
}

export interface CrewBranchVM {
  name: string
  skills: SkillVM[]
}

export interface CrewCardVM {
  id: CrewId
  name: string
  role: string
  color: string
  perk: string
  recruited: boolean
  level: number
  xp: number
  xpIntoLevel: number
  xpForNext: number
  skillPoints: number
  branches: CrewBranchVM[]
}

export function selectCrew(state: State): CrewCardVM[] {
  return crewOrder.map(id => {
    const member = CREW[id]
    const xp = state.crew[id]
    const recruited = xp !== undefined
    const level = recruited ? crewLevel(xp) : 1

    const branches: CrewBranchVM[] = skillBranches[id].map(branch => ({
      name: branch.name,
      skills: branch.skills.map((skillId, rank) => {
        const status = crewSkillStatus(state, id, skillId) as SkillStatus
        return {
          id: skillId,
          name: SKILLS[skillId].name,
          effect: SKILLS[skillId].effect,
          rank,
          levelRequirement: skillLevel(rank),
          prerequisite: rank > 0 ? SKILLS[branch.skills[0]].name : null,
          status,
          ctaLabel: SKILL_CTA[status],
          enabled: status === 'available',
        }
      }),
    }))

    return {
      id,
      name: member.name,
      role: member.role,
      color: member.color,
      perk: member.perk,
      recruited,
      level,
      xp: xp ?? 0,
      xpIntoLevel: recruited ? xp % 60 : 0,
      xpForNext: 60,
      skillPoints: recruited ? crewSkillPoints(state, id) : 0,
      branches,
    }
  })
}

/* ------------------------------------------------------------------ */
/* Field pack + food                                                   */
/* ------------------------------------------------------------------ */

export interface PackItemVM {
  item: Item
  label: string
  color: string
  count: number
}

export interface PackVM {
  items: PackItemVM[]
  energy: number
  energyMax: number
  canEat: boolean
  eatReason: string | null
  canShareMeal: boolean
  mealReason: string | null
}

export function selectPack(state: State): PackVM {
  const energyMax = maxEnergy(state)
  const crop = state.inventory.crop ?? 0
  const emberRoot = state.inventory.emberRoot ?? 0
  const eatReason = crop < 1
    ? 'No Lumenleaf in the pack.'
    : state.energy >= energyMax
      ? 'Energy is already full.'
      : null
  const mealReason = emberRoot < 1 ? 'No Emberroot in the pack.' : null

  return {
    items: (Object.keys(ITEMS) as Item[]).map(item => ({
      item,
      label: itemLabel(item, state.inventory[item]),
      color: ITEMS[item].color,
      count: state.inventory[item] ?? 0,
    })),
    energy: Math.max(0, Math.round(state.energy)),
    energyMax,
    canEat: eatReason === null,
    eatReason,
    canShareMeal: mealReason === null,
    mealReason,
  }
}

/* ------------------------------------------------------------------ */
/* Decorations progress                                                */
/* ------------------------------------------------------------------ */

export interface DecorationVM {
  id: DecorationId
  name: string
  detail: string
  placed: boolean
  costRows: CostRowVM[]
}

export interface DecorationsVM {
  items: DecorationVM[]
  placed: number
  total: number
  pct: number
  complete: boolean
}

export function selectDecorations(state: State): DecorationsVM {
  const items: DecorationVM[] = decorationOrder.map(id => ({
    id,
    name: DECORATIONS[id].name,
    detail: DECORATIONS[id].detail,
    placed: state.decorations.includes(id),
    costRows: costRows(state, DECORATIONS[id].cost),
  }))
  const placed = items.filter(item => item.placed).length
  return {
    items,
    placed,
    total: items.length,
    pct: items.length === 0 ? 0 : Math.round((placed / items.length) * 100),
    complete: placed === items.length,
  }
}

/* ------------------------------------------------------------------ */
/* Colony summary + aggregate                                          */
/* ------------------------------------------------------------------ */

export interface ColonySummaryVM {
  unlocked: boolean
  residents: number
  capacity: number
  comfort: number
  comfortLabel: string
  builtCount: number
  totalCount: number
  energy: number
  energyMax: number
}

export function selectSummary(state: State): ColonySummaryVM {
  const vitals = colonyVitals(state)
  return {
    unlocked: colonyUnlocked(state),
    residents: vitals.residents,
    capacity: vitals.capacity,
    comfort: vitals.comfort,
    comfortLabel: vitals.label,
    builtCount: facilityOrder.filter(id => structureTier(state, id) > 0).length,
    totalCount: facilityOrder.length,
    energy: Math.max(0, Math.round(state.energy)),
    energyMax: maxEnergy(state),
  }
}

export interface ColonyViewModel {
  summary: ColonySummaryVM
  facilities: FacilityVM[]
  crew: CrewCardVM[]
  pack: PackVM
  decorations: DecorationsVM
}

export function selectColony(state: State): ColonyViewModel {
  return {
    summary: selectSummary(state),
    facilities: selectFacilities(state),
    crew: selectCrew(state),
    pack: selectPack(state),
    decorations: selectDecorations(state),
  }
}
