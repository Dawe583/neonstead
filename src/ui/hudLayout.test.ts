import { describe, expect, it } from 'vitest'
import { contains, escapeOverlay, hudLayout } from './hudLayout'
import type { Bounds } from './hudLayout'

const overlap = (a: Bounds, b: Bounds) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

describe('canvas HUD', () => {
  it.each([[2560, 1440], [1280, 800], [800, 600], [360, 720], [3440, 1440]])(
    'keeps its cards inside a %i×%i canvas and away from the player', (width, height) => {
      const { w, h, scale, mission, vitals, crew, map, pack } = hudLayout(width, height)
      const cards = [mission, vitals, crew, map, pack]
      for (const [i, card] of cards.entries()) {
        expect(card.x).toBeGreaterThanOrEqual(0)
        expect(card.y).toBeGreaterThanOrEqual(0)
        expect((card.x + card.w) * scale).toBeLessThanOrEqual(width)
        expect((card.y + card.h) * scale).toBeLessThanOrEqual(height)
        expect(contains(card, width / (2 * scale), height / (2 * scale))).toBe(false)
        expect(cards.slice(i + 1).some(other => overlap(card, other))).toBe(false)
      }
      expect(w * scale).toBeGreaterThanOrEqual(width)
      expect(h * scale).toBeGreaterThanOrEqual(height)
    },
  )

  it('opens the pause menu, closes active dossiers, and respects title and chapter screens', () => {
    expect(escapeOverlay()).toBe('pause')
    expect(escapeOverlay('pause')).toBeUndefined()
    expect(escapeOverlay('plans')).toBeUndefined()
    expect(escapeOverlay('skills')).toBeUndefined()
    expect(escapeOverlay('confirm')).toBe('title')
    expect(escapeOverlay('title')).toBe('title')
    expect(escapeOverlay('ending')).toBe('ending')
  })
})
