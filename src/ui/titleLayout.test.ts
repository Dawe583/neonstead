import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { translate } from '../systems/i18n'
import { paintMasthead, paintTitleAction } from './titleArt'
import { contains, hudLayout } from './hudLayout'
import { PLATE, titleLayout } from './titleLayout'

const viewports = [
  [320, 568], [390, 844], [568, 320], [844, 390], [768, 1024], [1024, 648],
  [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [3440, 1440], [3840, 1080],
]

describe('Ember Flats title composition', () => {
  it.each(viewports)(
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

describe('title keyboard cues and compact action labels', () => {
  // The shipped Press Start 2P font has a one-em advance. Capture the actual
  // drawing calls so canvas maxWidth cannot silently squeeze a label to fit.
  function recorder() {
    const rows: { text: string; size: number; width: number; max: number }[] = []
    const fills: { x: number; y: number; w: number; h: number; color: string }[] = []
    let scale = 1
    const ctx = {
      font: '', fillStyle: '',
      save() {}, restore() {}, translate() {},
      fillRect(x: number, y: number, w: number, h: number) {
        fills.push({ x, y, w, h, color: String(this.fillStyle) })
      },
      scale(value: number) { scale = value },
      measureText(text: string) {
        const em = Number(this.font.match(/([\d.]+)px/)![1])
        return { width: text.length * em * (this.font.includes('pixel') ? 1 : .6) }
      },
      fillText(text: string, _x: number, _y: number, max = Infinity) {
        const size = Number(this.font.match(/([\d.]+)px/)![1]) * scale
        rows.push({ text, size, width: this.measureText(text).width * scale, max: max * scale })
      },
    }
    return { ctx: ctx as unknown as CanvasRenderingContext2D, rows, fills }
  }

  it('shows Tab navigation only when the title has a choice', () => {
    for (const count of [1, 2, 3]) {
      const { ctx, rows } = recorder()
      paintMasthead(ctx, titleLayout(1280, 720, count, 1), 'NEW EXPEDITION', 'pixel')
      expect(rows.some(row => row.text.includes('Tab'))).toBe(count > 1)
    }
  })

  it('keeps the activation key visible without advertising a remapped menu key', () => {
    const layout = titleLayout(1280, 720, 2, 1)
    for (const menu of ['ESCAPE', 'ENTER', 'TAB', 'SPACE']) {
      const { ctx, rows } = recorder()
      const box = layout.actions[1]
      const key = menu === 'ENTER' ? 'Space' : 'Enter'
      for (const focused of [false, true]) {
        rows.length = 0
        paintTitleAction(ctx, box, 'New expedition', false, focused, false, 'pixel', menu)
        expect(rows.some(row => row.text === key)).toBe(focused)
      }
    }
  })

  it('paints complete commands at 12 CSS px or larger without squeezing the labels', () => {
    const menus = [
      ['title.start'], ['title.continue', 'title.new'], ['confirm.keep', 'confirm.replace'], ['confirm.keep', 'confirm.hold'],
      ['title.continue', 'title.new', 'title.quit'],
    ]
    for (const [width, height] of viewports) {
      for (const dpr of [1, 1.25]) for (const preset of [80, 100, 120]) {
        const { w, h, scale } = hudLayout(width * dpr, height * dpr, dpr, preset)
        for (const menu of menus) {
          const layout = titleLayout(w, h, menu.length, dpr / scale)
          menu.forEach((key, index) => {
            const { ctx, rows } = recorder()
            const label = translate('en', key)
            paintTitleAction(ctx, layout.actions[index], label, !index, true, key === 'confirm.replace', 'pixel', 'ESCAPE')
            for (const row of rows) {
              expect(row.size * scale / dpr).toBeGreaterThanOrEqual(12 - .01)
              expect(row.width).toBeLessThanOrEqual(row.max + .01)
            }
            const lines = rows.filter(row => row.text !== 'Enter')
            expect(lines.map(line => line.text).join(' ')).toBe(label)
            expect(lines.length).toBeLessThanOrEqual(2)
            rows.length = 0
            paintTitleAction(ctx, layout.actions[index], label, !index, false, key === 'confirm.replace', 'pixel', 'ESCAPE')
            expect(rows).toEqual(lines)
          })
        }
      }
    }
  })

  it('bakes deterministic bounded depth on title actions without moving labels or keycaps', () => {
    const layout = titleLayout(1280, 720, 3, 1)
    for (const [index, box] of layout.actions.entries()) {
      const first = recorder(), second = recorder()
      const args = ['New expedition', index === 0, index === 1, false, 'pixel', 'ESCAPE'] as const
      paintTitleAction(first.ctx, box, ...args)
      paintTitleAction(second.ctx, box, ...args)
      expect(first.fills).toEqual(second.fills)
      expect(first.rows).toEqual(second.rows)
      const localW = box.w / (box.h / 60)
      let depthBands = 0
      for (const fill of first.fills) {
        expect(fill.w).toBeGreaterThan(0)
        expect(fill.h).toBeGreaterThan(0)
        if (fill.color.startsWith('rgba(')) {
          const alpha = Number(fill.color.match(/,\s*([\d.]+)\)$/)![1])
          expect(alpha).toBeGreaterThan(0)
          expect(alpha).toBeLessThanOrEqual(.85)
          if (fill.color.startsWith('rgba(20,15,30') || fill.color.startsWith('rgba(255,244,224')) depthBands++
        }
        expect(fill.x).toBeGreaterThanOrEqual(-4)
        expect(fill.x + fill.w).toBeLessThanOrEqual(localW + 4)
        expect(fill.y).toBeGreaterThanOrEqual(-4)
        expect(fill.y + fill.h).toBeLessThanOrEqual(64)
      }
      expect(depthBands).toBeGreaterThanOrEqual(5)
    }
  })
})
