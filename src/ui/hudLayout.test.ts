import { describe, expect, it } from 'vitest'
import { contains, escapeAction, escapeOverlay, hudLayout, initialCollapsedPanels, objectiveIndicator, patrolMarker, routeMarkerLegend } from './hudLayout'
import type { Bounds } from './hudLayout'

const overlap = (a: Bounds, b: Bounds) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

describe('canvas HUD', () => {
  it.each([[3840, 2160], [2560, 1440], [1920, 1080], [1280, 800], [800, 600], [360, 720], [3440, 1440]])(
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
    expect(escapeOverlay('settings')).toBe('pause')
    expect(escapeOverlay('saves')).toBe('pause')
    expect(escapeOverlay('journal')).toBe('pause')
    expect(escapeOverlay('title')).toBe('title')
    expect(escapeOverlay('ending')).toBe('ending')
  })

  it('dismisses the field message before pausing without intercepting overlays', () => {
    expect(escapeAction(undefined, true)).toBe('dismiss')
    expect(escapeAction(undefined, false)).toBe('pause')
    expect(escapeAction('skills', true)).toBeUndefined()
    expect(escapeAction('ending', true)).toBe('ending')
  })

  it('points toward covered or offscreen objectives without putting the arrow behind HUD cards', () => {
    const { mission, map, objectiveArea: area } = hudLayout(1024, 648)
    expect(objectiveIndicator(area, 512, 220)).toBeUndefined()
    expect(objectiveIndicator(area, mission.x, 180)).toMatchObject({ x: area.x })
    expect(objectiveIndicator(area, map.x + map.w, 180)).toMatchObject({ x: area.x + area.w })
    const cx = area.x + area.w / 2
    expect(objectiveIndicator(area, cx, 900)).toEqual({ x: cx, y: area.y + area.h, ux: 0, uy: 1 })
  })

  it('starts all gameplay cards collapsed so only compact menu rows cover the game', () => {
    expect([...initialCollapsedPanels(null)].sort()).toEqual(['crew', 'map', 'mission', 'pack', 'vitals'])
    expect([...initialCollapsedPanels('{"collapsed":["map"]}')]).toEqual(['map'])
    expect(initialCollapsedPanels('{"hidden":true}').size).toBe(5)
  })
})

describe('HUD scaling density', () => {
  it('keeps panels compact instead of filling the screen at high resolutions', () => {
    // Physical size should grow much slower than resolution: 4K must not double 1080p panels.
    const fullhd = hudLayout(1920, 1080).scale
    const qhd = hudLayout(2560, 1440).scale
    const uhd = hudLayout(3840, 2160).scale
    expect(fullhd).toBeLessThanOrEqual(.9)
    expect(uhd).toBeLessThanOrEqual(1)
    expect(uhd / fullhd).toBeLessThan(1.6)
    expect(qhd).toBeGreaterThanOrEqual(fullhd)
  })

  it('keeps the same physical size on HiDPI screens when the pixel ratio is passed', () => {
    const standard = hudLayout(1920, 1080, 1).scale
    const retina = hudLayout(3840, 2160, 2).scale
    expect(retina / standard).toBeCloseTo(2, 1)
  })


  it('scales the interface up and down from the player HUD scale preset', () => {
    const compact = hudLayout(1920, 1080, 1, 80).scale
    const standard = hudLayout(1920, 1080, 1, 100).scale
    const large = hudLayout(1920, 1080, 1, 120).scale
    expect(compact).toBeLessThan(standard)
    expect(large).toBeGreaterThan(standard)
    expect(hudLayout(1920, 1080, 1).scale).toBe(standard)
  })


  it('keeps enlarged HUD cards inside standard desktop windows', () => {
    for (const [width, height] of [[1920, 1080], [1280, 800], [1024, 768]]) {
      const layout = hudLayout(width, height, 1, 120)
      for (const card of [layout.mission, layout.vitals, layout.crew, layout.map, layout.pack]) {
        expect((card.x + card.w) * layout.scale).toBeLessThanOrEqual(width)
        expect((card.y + card.h) * layout.scale).toBeLessThanOrEqual(height)
      }
    }
  })

  it.each([[320, 568], [390, 844], [568, 320], [640, 480], [768, 1024], [1024, 768], [1920, 1080]])(
    'never exposes Training or Crew Skills through the Field Pack at %i×%i', (width, height) => {
      for (const ratio of [1, 1.25]) for (const preset of [80, 100, 120]) {
        const { mission, map, pack, crew, vitals, w, h } = hudLayout(width * ratio, height * ratio, ratio, preset)
        // The pack paints last but the earlier buttons win pointer hit-tests.
        // Even a disabled Alloy slot must not spend an endurance point.
        expect(overlap(pack, vitals)).toBe(false)
        expect(overlap(pack, crew)).toBe(false)
        expect(overlap(mission, vitals)).toBe(false)
        expect(pack.x + pack.w / 2).toBeCloseTo(w / 2)
        expect(pack.y + pack.h).toBeLessThan(h)
        if (height > width) {
          expect(pack.w).toBe(492)
          expect(overlap(map, crew)).toBe(false)
        }
        if (preset <= 100 || w >= 1024) {
          expect(pack.w).toBe(492)
          expect(crew.y + crew.h).toBe(h - 20)
          expect(vitals.y + vitals.h).toBe(h - 20)
        }
      }
    },
  )

  it('prioritizes active patrol signs over merely ready care in compact markers', () => {
    expect(patrolMarker(0, 0)).toBe('')
    expect(patrolMarker(2, 0)).toBe('+')
    expect(patrolMarker(2, 1)).toBe('!')
    expect(patrolMarker(0, 0, 1)).toBe('*')
    expect(patrolMarker(2, 0, 1)).toBe('+')
    expect(patrolMarker(2, 1, 1)).toBe('!')
    expect(routeMarkerLegend()).toBe('!SIGN +CARE *CACHE')
  })

  it('still shrinks to fit small windows', () => {
    expect(hudLayout(800, 600).scale).toBeLessThanOrEqual(Math.min(800 / 1024, 600 / 648))
  })
})
