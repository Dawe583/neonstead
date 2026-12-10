import { describe, expect, it } from 'vitest'
import { CARAVAN_SETTLERS, caravanOrder } from './caravan'
import { DECORATIONS } from './colony'
import { ARK_PROJECTS } from './story'
import { walkable } from './world'

describe('caravan settlers', () => {
  it('defines three distinct settlers with chapter-aware dialogue', () => {
    expect(caravanOrder).toHaveLength(3)
    expect(new Set(caravanOrder).size).toBe(3)
    for (const id of caravanOrder) {
      expect(CARAVAN_SETTLERS[id].dialogue).toHaveLength(5)
      expect(CARAVAN_SETTLERS[id].name.length).toBeGreaterThan(3)
    }
  })

  it('places the camp on distinct walkable tiles near the colony', () => {
    const positions = caravanOrder.map(id => {
      const settler = CARAVAN_SETTLERS[id]
      expect(walkable(settler.x, settler.y), `${id} at ${settler.x},${settler.y}`).toBe(true)
      expect(walkable(settler.work.x, settler.work.y), `${id} work at ${settler.work.x},${settler.work.y}`).toBe(true)
      return `${settler.x},${settler.y}`
    })
    expect(new Set(positions).size).toBe(positions.length)
  })


  it('defines small rotating supply requests for every settler', () => {
    for (const id of caravanOrder) {
      const supply = CARAVAN_SETTLERS[id].supply
      expect(supply.length).toBeGreaterThanOrEqual(2)
      expect(new Set(supply.map(offer => offer.item)).size).toBe(supply.length)
      for (const offer of supply) {
        expect(offer.amount).toBe(1)
        expect(offer.label.length).toBeGreaterThan(20)
        expect(offer.complete.length).toBeGreaterThan(50)
      }
    }
  })

  it('links every settler decoration reaction to a defined decoration', () => {
    for (const id of caravanOrder) {
      const reaction = CARAVAN_SETTLERS[id].decorationReaction
      expect(DECORATIONS[reaction.id], `${id} reacts to ${reaction.id}`).toBeDefined()
      expect(reaction.text.length).toBeGreaterThan(30)
      const arkReaction = CARAVAN_SETTLERS[id].arkReaction
      expect(ARK_PROJECTS[arkReaction.id], `${id} reacts to ${arkReaction.id}`).toBeDefined()
      expect(arkReaction.text.length).toBeGreaterThan(30)
    }
  })

})
