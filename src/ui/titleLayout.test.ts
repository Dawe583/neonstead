import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contains, hudLayout } from './hudLayout'
import { PLATE, titleLayout } from './titleLayout'

describe('Ember Flats title composition', () => {
  it.each([[320, 568], [390, 844], [844, 390], [768, 1024], [1024, 768], [1440, 900], [1920, 1080], [3440, 1440], [3840, 1080]])(
    'keeps the call to action, exit and beacon inside a %i×%i viewport', (width, height) => {
      for (const scale of [80, 100, 120]) for (const dpr of [1, 1.25]) {
        const { w, h, scale: unit } = hudLayout(width * dpr, height * dpr, dpr, scale)
        for (const count of [1, 2, 3]) {
          const { menu, actions, art, beacon } = titleLayout(w, h, count, dpr / unit)
          expect(actions).toHaveLength(count)
          expect(menu.x).toBeGreaterThan(0)
          expect(menu.y).toBeGreaterThan(0)
          expect(menu.x + menu.w).toBeLessThan(w)
          expect(menu.y + menu.h).toBeLessThan(h)
          expect(art.w / art.h).toBeCloseTo(16 / 9)
          expect(beacon.x).toBeGreaterThan(0)
          expect(beacon.x).toBeLessThan(w)
          expect(beacon.y).toBeGreaterThan(0)
          expect(beacon.y).toBeLessThan(h)
          expect(contains(menu, beacon.x, beacon.y)).toBe(false)
          for (const [i, button] of actions.entries()) {
            expect(contains(menu, button.x + button.w / 2, button.y)).toBe(true)
            expect(contains(menu, button.x + button.w - 1, button.y + button.h - 1)).toBe(true)
            expect(button.h * unit / dpr).toBeGreaterThanOrEqual(44 - .01)
            if (i) expect(button.y).toBeGreaterThan(actions[i - 1].y + actions[i - 1].h)
          }
        }
      }
    },
  )

  it('keeps touch targets readable in portrait and does not change hit targets between scales', () => {
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      const byScale = [80, 100, 120].map(scale => {
        const hud = hudLayout(width, height, 1, scale)
        const button = titleLayout(hud.w, hud.h, 2, 1 / hud.scale).actions[0]
        expect(button.h * hud.scale).toBeGreaterThanOrEqual(44 - .01)
        return button.x * hud.scale
      })
      expect(Math.max(...byScale) - Math.min(...byScale)).toBeLessThan(1)
    }
  })
})

it('ships the authored dimensions without Blender workstation metadata', () => {
  const png = readFileSync('src/ui/art/ember-flats.png')
  expect(png.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
  expect(png.readUInt32BE(16)).toBe(PLATE.w)
  expect(png.readUInt32BE(20)).toBe(PLATE.h)
  expect(png.length).toBeLessThan(80 * 1024)
  for (let cursor = 8; cursor < png.length; cursor += png.readUInt32BE(cursor) + 12) {
    const tag = png.toString('ascii', cursor + 4, cursor + 8)
    expect(['tEXt', 'iTXt', 'zTXt', 'tIME']).not.toContain(tag)
  }
})
