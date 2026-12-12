import { describe, expect, it } from 'vitest'
import { HEIGHT, WIDTH, ZONES, type Zone } from '../data/world'
import { newState, travelDestinations } from '../systems/state'
import { escapeAction, hudLayout, type Bounds } from './hudLayout'
import { sectorAtlas, sectorCard, sectorProgress } from './sectorMap'

const zones = Object.keys(ZONES) as Zone[]
const overlap = (a: Bounds, b: Bounds) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

function fits(outer: Bounds, inner: Bounds[]) {
  for (const [i, b] of inner.entries()) {
    expect(b.w > 0 && b.h > 0).toBe(true)
    expect(b.x >= outer.x - .01 && b.y >= outer.y - .01).toBe(true)
    expect(b.x + b.w <= outer.x + outer.w + .01 && b.y + b.h <= outer.y + outer.h + .01).toBe(true)
    expect(inner.slice(i + 1).some(next => overlap(b, next))).toBe(false)
  }
}

describe('sector atlas', () => {
  it('counts Saltstrand as a full sector and includes the fifth road beacon', () => {
    const s = newState()
    expect(sectorProgress(s.discovered)).toBe('01 / 06')
    s.structures.push('relay')
    s.discovered = zones.slice()
    const routes = travelDestinations(s)
    expect(routes).toHaveLength(5)
    expect(routes[4]).toBe('strand')
    expect(sectorProgress(s.discovered)).toBe('06 / 06')
    const rail = sectorCard(hudLayout(1280, 720), routes.length)
    expect(rail.routes).toHaveLength(5)
    expect(rail.terrain.y + rail.terrain.h).toBeLessThan(rail.legend.y)
    fits(rail.card, [rail.terrain, rail.legend, rail.open, ...rail.routes])
  })

  it('returns to the field without discarding a dispatch or opening the pause menu', () => {
    expect(escapeAction('atlas', false)).toBeUndefined()
    expect(escapeAction('atlas', true)).toBeUndefined()
  })

  it.each([[320, 568], [390, 844], [568, 320], [844, 390], [800, 600], [1280, 720], [1920, 1080]])(
    'keeps legends, controls and terrain distinct at %i × %i with every travel count', (width, height) => {
      for (const ratio of [1, 1.25]) for (const preset of [80, 100, 120]) {
        const layout = hudLayout(width * ratio, height * ratio, ratio, preset)
        for (let count = 0; count < zones.length; count++) {
          const rail = sectorCard(layout, count)
          expect(rail.card.y + rail.card.h).toBeLessThan(layout.crew.y)
          expect(rail.routes.length === 0 || rail.routes.length === count).toBe(true)
          fits(rail.card, [rail.terrain, rail.legend, rail.open, ...rail.routes])
          const { frame, terrain, close, legend, road, routes } = sectorAtlas(layout, ratio, count)
          fits({ x: 0, y: 0, w: width * ratio / layout.scale, h: height * ratio / layout.scale }, [frame])
          fits(frame, [terrain, close, legend, road])
          fits(road, routes)
          expect(routes).toHaveLength(count)
          expect(terrain.w / terrain.h).toBeCloseTo(WIDTH / HEIGHT)
          expect(rail.terrain.w / rail.terrain.h).toBeCloseTo(WIDTH / HEIGHT)
          for (const button of [close, ...routes]) {
            expect(Math.min(button.w, button.h) * layout.scale / ratio).toBeGreaterThanOrEqual(44 - .01)
          }
        }
      }
    },
  )
})
