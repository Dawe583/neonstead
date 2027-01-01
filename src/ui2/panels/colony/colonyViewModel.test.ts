import { describe, expect, it } from 'vitest'
import {
  eatCrop,
  interact,
  newState,
  trainCrew,
} from '../../../systems/state'
import { facilityOrder } from '../../../data/colony'
import {
  costText,
  selectColony,
  selectCrew,
  selectDecorations,
  selectFacilities,
  selectPack,
  selectSummary,
} from './colonyViewModel'

describe('colony view-model counts', () => {
  it('covers all 8 facilities, 4 crew, 6 inventory items and 8 decorations', () => {
    const vm = selectColony(newState())
    expect(vm.facilities).toHaveLength(8)
    expect(vm.facilities.map(f => f.id)).toEqual(facilityOrder)
    expect(vm.crew).toHaveLength(4)
    expect(vm.pack.items).toHaveLength(6)
    expect(vm.decorations.items).toHaveLength(8)
    expect(vm.summary.totalCount).toBe(8)
  })
})

describe('selectFacilities', () => {
  it('marks every structure unbuilt in a fresh state with story-gated reasons', () => {
    const facilities = selectFacilities(newState())
    const habitat = facilities.find(f => f.id === 'habitat')!
    expect(habitat.status).toBe('unbuilt')
    expect(habitat.tier).toBe(0)
    expect(habitat.tierRoman).toBeNull()
    expect(habitat.currentEffect).toBeNull()
    expect(habitat.nextTier).toBe(1)
    expect(habitat.nextEffect).toContain('Shelters the crew')
    expect(habitat.action).toBe('build')
    expect(habitat.enabled).toBe(false)
    expect(habitat.blockers.join(' ')).toContain('Kael Vance')

    // Non-core facilities wait for the Signal Relay.
    const refinery = facilities.find(f => f.id === 'refinery')!
    expect(refinery.enabled).toBe(false)
    expect(refinery.blockers.join(' ')).toContain('Signal Relay')
  })

  it('computes exact build cost rows and enables habitat once crew + materials + energy exist', () => {
    const s = newState()
    s.crew.kael = 0
    s.inventory.alloy = 3
    s.inventory.circuit = 1
    s.energy = 12

    const habitat = selectFacilities(s).find(f => f.id === 'habitat')!
    expect(habitat.storyReady).toBe(true)
    expect(habitat.affordable).toBe(true)
    expect(habitat.energyReady).toBe(true)
    expect(habitat.enabled).toBe(true)
    expect(habitat.costText).toBe('3 Alloy + 1 Circuit')
    expect(habitat.costRows.map(r => [r.item, r.need, r.have, r.enough])).toEqual([
      ['alloy', 3, 3, true],
      ['circuit', 1, 1, true],
    ])
  })

  it('reports missing materials and disables the CTA when unaffordable', () => {
    const s = newState()
    s.crew.kael = 0
    s.inventory.alloy = 1
    s.inventory.circuit = 0

    const habitat = selectFacilities(s).find(f => f.id === 'habitat')!
    expect(habitat.affordable).toBe(false)
    expect(habitat.enabled).toBe(false)
    expect(habitat.blockers[0]).toContain('Missing materials')
    expect(habitat.blockers[0]).toContain('2 Alloy')
    expect(habitat.blockers[0]).toContain('1 Circuit')
    expect(habitat.costRows.find(r => r.item === 'alloy')?.enough).toBe(false)
  })

  it('mirrors the real build action: builds, then offers tier II/III costs and labels', () => {
    const s = newState()
    s.crew.kael = 0
    s.inventory.alloy = 20
    s.inventory.circuit = 20

    expect(interact(s, { type: 'build', id: 'habitat' })).toContain('Field Habitat I online')
    expect(s.structures).toContain('habitat')

    const tier1 = selectFacilities(s).find(f => f.id === 'habitat')!
    expect(tier1.status).toBe('active')
    expect(tier1.tier).toBe(1)
    expect(tier1.tierRoman).toBe('I')
    expect(tier1.statusLabel).toBe('Tier I')
    expect(tier1.currentEffect).toContain('Shelters the crew')
    expect(tier1.nextTier).toBe(2)
    expect(tier1.nextTierRoman).toBe('II')
    expect(tier1.nextEffect).toContain('+2 maximum energy')
    expect(tier1.action).toBe('upgrade')
    // Tier II project cost: alloy 3, circuit 1 (no Master Builder).
    expect(tier1.costText).toBe('3 Alloy + 1 Circuit')

    // Upgrades require the story gate (colony unlocked).
    expect(tier1.enabled).toBe(false)
    expect(tier1.blockers.join(' ')).toContain('Signal Relay')

    s.story = 'triangulate'
    const upgrade = selectFacilities(s).find(f => f.id === 'habitat')!
    expect(upgrade.enabled).toBe(true)
    expect(interact(s, { type: 'build', id: 'habitat' })).toContain('II online')
    expect(s.upgrades.habitat).toBe(2)

    const tier2 = selectFacilities(s).find(f => f.id === 'habitat')!
    expect(tier2.tierRoman).toBe('II')
    expect(tier2.nextTier).toBe(3)
    // Tier III project cost: alloy 4, circuit 2.
    expect(tier2.costText).toBe('4 Alloy + 2 Circuits')

    expect(interact(s, { type: 'build', id: 'habitat' })).toContain('III online')
    const maxed = selectFacilities(s).find(f => f.id === 'habitat')!
    expect(maxed.status).toBe('max')
    expect(maxed.statusLabel).toBe('Tier III · Max')
    expect(maxed.enabled).toBe(false)
    expect(maxed.ctaLabel).toBe('Fully upgraded')
    expect(maxed.nextEffect).toBeNull()
  })

  it('flags the chapter-2 shelter alloy reserve', () => {
    const s = newState()
    s.story = 'triangulate'
    s.crew.kael = 0
    s.inventory.alloy = 3 // exact habitat cost leaves 0 reserve
    s.inventory.circuit = 1
    const habitat = selectFacilities(s).find(f => f.id === 'habitat')!
    expect(habitat.reserveBlocked).toBe(true)
    expect(habitat.blockers.join(' ')).toContain('reserve for the caravan')
  })

  it('exposes energy shortfall as a blocker', () => {
    const s = newState()
    s.crew.kael = 0
    s.inventory.alloy = 10
    s.inventory.circuit = 10
    s.energy = 0
    const habitat = selectFacilities(s).find(f => f.id === 'habitat')!
    expect(habitat.energyReady).toBe(false)
    expect(habitat.blockers.join(' ')).toContain('2 energy')
  })

  it('buildCost helper text joins rows with the shipped format', () => {
    expect(costText([
      { item: 'alloy', label: 'Alloy', color: '', need: 4, have: 0, enough: false },
      { item: 'circuit', label: 'Circuits', color: '', need: 2, have: 0, enough: false },
    ])).toBe('4 Alloy + 2 Circuits')
  })
})

describe('selectCrew', () => {
  it('shows all crew away in a fresh state', () => {
    const crew = selectCrew(newState())
    expect(crew.every(c => !c.recruited)).toBe(true)
    expect(crew.map(c => c.id)).toEqual(['kael', 'nova', 'lyra', 'jax'])
    expect(crew[0].branches).toHaveLength(2)
    expect(crew[0].branches[0].skills).toHaveLength(2)
  })

  it('derives level, SP and skill status, and reflects real training', () => {
    const s = newState()
    s.crew.kael = 120 // level 3, 0/60 into level
    const before = selectCrew(s).find(c => c.id === 'kael')!
    expect(before.recruited).toBe(true)
    expect(before.level).toBe(3)
    expect(before.xpIntoLevel).toBe(0)
    expect(before.skillPoints).toBe(1)

    const reclamation = before.branches[0].skills[0]
    expect(reclamation.name).toBe('Reclamation')
    expect(reclamation.status).toBe('available')
    expect(reclamation.enabled).toBe(true)
    expect(reclamation.ctaLabel).toBe('Learn · 1 SP')

    expect(trainCrew(s, 'kael', 'reclamation')).toBe(true)
    const after = selectCrew(s).find(c => c.id === 'kael')!
    expect(after.skillPoints).toBe(0)
    expect(after.branches[0].skills[0].status).toBe('learned')
    expect(after.branches[0].skills[0].enabled).toBe(false)
    // Rank 1 still needs level 5 and the prerequisite.
    const fieldKit = after.branches[0].skills[1]
    expect(fieldKit.status).toBe('locked')
    expect(fieldKit.prerequisite).toBe('Reclamation')
    expect(fieldKit.levelRequirement).toBe(5)
  })
})

describe('selectPack', () => {
  it('disables eating and meals when supplies are missing', () => {
    const pack = selectPack(newState())
    expect(pack.canEat).toBe(false)
    expect(pack.eatReason).toContain('No Lumenleaf')
    expect(pack.canShareMeal).toBe(false)
    expect(pack.mealReason).toContain('No Emberroot')
  })

  it('enables eating with crop + missing energy and flips after the real eat action', () => {
    const s = newState()
    s.inventory.crop = 2
    s.energy = 6
    const before = selectPack(s)
    expect(before.canEat).toBe(true)
    expect(before.eatReason).toBeNull()

    eatCrop(s)
    expect(s.inventory.crop).toBe(1)
    expect(selectPack(s).energy).toBeGreaterThan(6)
  })

  it('blocks eating at full energy even with crops', () => {
    const s = newState()
    s.inventory.crop = 3
    // newState energy equals maxEnergy (12).
    expect(selectPack(s).canEat).toBe(false)
    expect(selectPack(s).eatReason).toContain('already full')
  })

  it('enables sharing a meal with Emberroot', () => {
    const s = newState()
    s.inventory.emberRoot = 1
    const pack = selectPack(s)
    expect(pack.canShareMeal).toBe(true)
    expect(pack.mealReason).toBeNull()
  })
})

describe('selectDecorations + selectSummary', () => {
  it('tracks decoration progress percentage and completion', () => {
    const s = newState()
    expect(selectDecorations(s)).toMatchObject({ placed: 0, total: 8, pct: 0, complete: false })

    s.decorations = ['waylights', 'signalBanner', 'memoryBench']
    const three = selectDecorations(s)
    expect(three.placed).toBe(3)
    expect(three.pct).toBe(38)
    expect(three.items.find(d => d.id === 'waylights')?.placed).toBe(true)
    expect(three.items.find(d => d.id === 'tideGlassLantern')?.placed).toBe(false)

    s.decorations = [...three.items.map(d => d.id)]
    const all = selectDecorations(s)
    expect(all.placed).toBe(8)
    expect(all.pct).toBe(100)
    expect(all.complete).toBe(true)
  })

  it('summarizes colony capacity and built count', () => {
    const fresh = selectSummary(newState())
    expect(fresh).toMatchObject({ unlocked: false, residents: 0, capacity: 0, builtCount: 0, totalCount: 8 })

    const s = newState()
    s.crew.kael = 0
    s.structures.push('habitat')
    const built = selectSummary(s)
    expect(built.unlocked).toBe(false) // story still landing
    expect(built.residents).toBe(1)
    expect(built.capacity).toBe(5)
    expect(built.builtCount).toBe(1)
    expect(built.comfort).toBeGreaterThanOrEqual(1)
  })
})
