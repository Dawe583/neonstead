import { describe, expect, it, vi } from 'vitest'
import { CREW, START, STRUCTURES, WRECKS, facilityOrder, structureOrder } from '../data/colony'
import type { Structure } from '../data/colony'
import { HEIGHT, WIDTH, walkable, zoneAt } from '../data/world'
import { TILE, buildCost, canAfford, canOccupy, crewLevel, crewSkillPoints, currentTarget, discover, eatCrop, interact, load, maxEnergy, newState, objective, playerLevel, projectCost, save, skillPoints, spendSkill, storyTarget, structureTier, tick, trainCrew, world } from './state'
import type { State } from './state'

function buildThroughCondenser(s: State) {
  interact(s, { type: 'crew', id: 'kael' })
  interact(s, { type: 'salvage', id: 0 })
  interact(s, { type: 'build', id: 'habitat' })
  interact(s, { type: 'crew', id: 'nova' })
  interact(s, { type: 'salvage', id: 1 })
  interact(s, { type: 'build', id: 'condenser' })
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
    expect(s.complete).toBe(false)
    s.energy = 0
    expect(interact(s, { type: 'activate' })).toMatch(/we saw your light/i)
    expect(s.complete).toBe(true)
    expect(objective(s)).toContain('Chapter complete')
    expect(storyTarget(s)).toBeUndefined()
    expect(crewLevel(s.crew.jax!)).toBeGreaterThan(1)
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

describe('Hydroponics', () => {
  it('needs clean water, then grows overnight and restores energy', () => {
    const s = newState()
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
    expect(s.day).toBe(2)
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

  it('connects all five regions and points of interest by foot', () => {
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
    expect(regions.size).toBe(5)
    for (const point of [...Object.values(CREW), ...Object.values(STRUCTURES), ...WRECKS]) {
      expect(queue.some(p => Math.abs(p.x - point.x) + Math.abs(p.y - point.y) <= 1)).toBe(true)
    }
  })
})

function finishChapter(s: State) {
  buildThroughCondenser(s)
  interact(s, { type: 'crew', id: 'lyra' })
  interact(s, { type: 'crew', id: 'jax' })
  interact(s, { type: 'salvage', id: 2 })
  interact(s, { type: 'build', id: 'relay' })
  interact(s, { type: 'activate' })
}

describe('Colony projects', () => {
  it('can bootstrap renewable building materials from the main story route', () => {
    const s = newState()
    const build = (id: Structure) => interact(s, { type: 'build', id })
    expect(build('refinery')).toMatch(/answer the signal relay/i)
    finishChapter(s)
    build('refinery')
    expect(s.inventory).toMatchObject({ alloy: 1, circuit: 0 })
    expect(interact(s, { type: 'camp' })).toContain('+1 alloy')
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
    finishChapter(s)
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
    finishChapter(s)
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
    finishChapter(s)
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
    finishChapter(s)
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
