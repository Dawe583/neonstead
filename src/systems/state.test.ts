import { describe, expect, it, vi } from 'vitest'
import { CREW, START, STRUCTURES, WRECKS, structureOrder } from '../data/colony'
import { ARCHIVES } from '../data/story'
import type { Structure } from '../data/colony'
import { HEIGHT, WIDTH, walkable, zoneAt } from '../data/world'
import { SAVE_KEY, TILE, buildCost, canAfford, canOccupy, chapter, crewLevel, currentTarget, discover, eatCrop, interact, load, maxEnergy, newState, objective, playerLevel, save, skillPoints, spendSkill, storyTarget, world } from './state'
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

describe('The Ark story', () => {
  it('opens both archives in sequence and uses shelter, farming, and the relay to reach freeroam', () => {
    const s = newState()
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
    expect(storyTarget(s)).toMatchObject({ type: 'salvage', id: 3 })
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
    expect(objective(s)).toContain('Chapter complete')
    expect(storyTarget(s)).toBeUndefined()
  })

  it.each([false, true])('migrates a v1 save with Chapter 1 complete = %s and round-trips new progress', complete => {
    const legacy = newState()
    buildThroughRelay(legacy)
    if (complete) interact(legacy, { type: 'activate' })
    const { story, ...progress } = legacy
    const storage = new Map([[SAVE_KEY, JSON.stringify({ ...progress, complete })]])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    try {
      const restored = load()!
      expect(restored).toEqual({ ...progress, story })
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
