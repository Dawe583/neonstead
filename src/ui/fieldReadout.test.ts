import { describe, expect, it } from 'vitest'
import { SITES } from '../data/expedition'
import { FIRST_JOURNAL } from '../data/story'
import { sunShadowOffset } from '../scenes/depth'
import { fieldLayout, fieldPage, fieldRows, hudShadowOffset, HUD_SUN_MINUTES, raisedDepthRects, recessedDepthRects } from './fieldReadout'
import type { DepthRect } from './fieldReadout'
import { hudLayout } from './hudLayout'

const alphaOf = (color: string) => Number(color.match(/,([\d.]+)\)$/)![1])
const within = (band: DepthRect, box: { x: number; y: number; w: number; h: number }) => {
  expect(Number.isInteger(band.x) && Number.isInteger(band.y) && Number.isInteger(band.w) && Number.isInteger(band.h)).toBe(true)
  expect(band.w).toBeGreaterThan(0)
  expect(band.h).toBeGreaterThan(0)
  expect(band.x).toBeGreaterThanOrEqual(box.x)
  expect(band.y).toBeGreaterThanOrEqual(box.y)
  expect(band.x + band.w).toBeLessThanOrEqual(box.x + box.w)
  expect(band.y + band.h).toBeLessThanOrEqual(box.y + box.h)
  expect(alphaOf(band.color)).toBeGreaterThan(0)
  expect(alphaOf(band.color)).toBeLessThanOrEqual(.5)
}

describe('field readout', () => {
  it.each([[320, 568], [390, 844], [568, 320], [844, 390], [1024, 648], [1280, 720], [1920, 1080]])(
    'keeps text and paging inside the playfield at %i×%i', (width, height) => {
      for (const dpr of [1, 1.25]) for (const preset of [80, 100, 120] as const) {
        const layout = hudLayout(width * dpr, height * dpr, dpr, preset)
        const f = fieldLayout(layout, dpr, preset, true)
        const rows = fieldRows(SITES.mirrormere.log.text, f.wrapWidth, word => word.length * f.font * .56)
        const sample = fieldPage(f, rows, f.font + 3, 0)
        expect(f.font / dpr).toBeGreaterThanOrEqual(12)
        expect(f.x).toBeGreaterThan(0)
        expect(f.x + f.width).toBeLessThan(layout.w)
        expect(f.bottom).toBeLessThan(layout.pack.y)
        if (f.x < layout.vitals.x + layout.vitals.w) expect(f.bottom).toBeLessThan(layout.crew.y)
        expect(f.promptWidth).toBeLessThan(layout.map.x - layout.mission.x - layout.mission.w)
        const restored: string[] = []
        for (let i = 0; i < sample.pages; i++) {
          const page = fieldPage(f, rows, f.font + 3, i)
          expect(page.y).toBeGreaterThan(layout.h / 2)
          const lineCount = page.text.split('\n').length
          const height = lineCount * (f.font + 3) + (lineCount - 1) * f.spacing
          expect((f.bottom - page.y - f.header) * layout.scale).toBeGreaterThan(height)
          restored.push(page.text)
        }
        expect(restored.join('\n')).toBe(rows.join('\n'))
        expect(restored.join(' ').replace(/\s/g, '')).toBe(SITES.mirrormere.log.text.replace(/\s/g, ''))
        expect(fieldPage(f, rows, f.font + 3, 999).index).toBe(sample.pages - 1)
      }
    },
  )

  it('fits the opening journal and a 44px dismissal control on a small portrait phone', () => {
    const f = fieldLayout(hudLayout(320, 568), 1, 100, false)
    const rows = fieldRows(FIRST_JOURNAL, f.wrapWidth, text => text.length * 8)
    const journal = fieldPage(f, rows, 17, 0)
    expect(journal.pages).toBe(1)
    expect(journal.text.split('\n').join(' ')).toBe(FIRST_JOURNAL)
    expect(f.header / f.unit - 10).toBeGreaterThanOrEqual(44)
  })

  it('keeps explicit line breaks and splits long filenames without losing characters', () => {
    const rows = fieldRows('Crew log\nVeryLongFileName.json', 7, text => text.length)
    expect(rows[0]).toBe('Crew')
    expect(rows[1]).toBe('log')
    expect(rows.slice(2).join('')).toBe('VeryLongFileName.json')
    expect(rows.every(row => row.length <= 7)).toBe(true)
  })

  it('keeps body text independent of the tiny minimap scale, but honors the HUD preset', () => {
    const sizes = ([80, 100, 120] as const).map(preset => fieldLayout(hudLayout(390, 844, 1, preset), 1, preset, false).font)
    expect(sizes[0]).toBeLessThan(sizes[1])
    expect(sizes[1]).toBeGreaterThanOrEqual(14)
    expect(sizes[1]).toBeLessThan(sizes[2])
  })
})

it('keeps the action inside the open lane with a 44 CSS px hit height at every HUD density', () => {
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390], [1280, 720]]) {
    for (const ratio of [1, 1.25]) for (const preset of [80, 100, 120]) {
      const layout = hudLayout(width * ratio, height * ratio, ratio, preset)
      const { action, unit } = fieldLayout(layout, ratio, preset, false)
      expect(action).toBeDefined()
      expect(action.x).toBeGreaterThan(layout.mission.x + layout.mission.w)
      expect(action.x + action.w).toBeLessThan(layout.map.x)
      expect(action.y).toBeGreaterThan(64)
      expect(action.h / unit).toBeCloseTo(44)
      expect(action.y + action.h).toBeLessThan(layout.h / 2)
    }
  }
})

describe('baked 2.75D readout depth', () => {
  it('derives the HUD contact shadow from the single sun vector', () => {
    const sun = sunShadowOffset(HUD_SUN_MINUTES)
    expect(sun.dy).toBeGreaterThan(0)
    expect(hudShadowOffset.dx).toBe(Math.max(1, Math.round(sun.dx * 2 + 1)))
    expect(hudShadowOffset.dy).toBe(Math.max(1, Math.round(sun.dy * 2 + 1)))
    expect(hudShadowOffset.dx).toBeGreaterThanOrEqual(1)
    expect(hudShadowOffset.dy).toBeGreaterThanOrEqual(1)
  })

  it('bakes deterministic, bounded bevel bands inside raised card bounds', () => {
    const box = { x: 20, y: 78, w: 232, h: 284 }
    const bands = raisedDepthRects(box, 8)
    expect(bands).toEqual(raisedDepthRects(box, 8))
    expect(bands.length).toBe(5)
    for (const band of bands) within(band, box)
    expect(bands.some(b => b.y === box.y + 1 && b.color.startsWith('rgba(255,244,224'))).toBe(true)
    expect(bands.some(b => b.x === box.x + 1 && b.color.startsWith('rgba(255,244,224'))).toBe(true)
    expect(bands.some(b => b.y === box.y + box.h - 2 && b.color.startsWith('rgba(20,15,30'))).toBe(true)
    expect(bands.some(b => b.x === box.x + box.w - 2 && b.color.startsWith('rgba(20,15,30'))).toBe(true)
    // Bands are disjoint: no top/bottom row overlaps a west/east column.
    const horizontal = bands.filter(b => b.h === 1)
    const vertical = bands.filter(b => b.w === 1)
    expect(horizontal.length + vertical.length).toBe(bands.length)
    expect(raisedDepthRects({ x: 0, y: 0, w: 4, h: 4 }, 2)).toEqual([])
    expect(raisedDepthRects(box, 8, 0)).toEqual([])
    expect(raisedDepthRects(box, 8, Number.NaN)).toEqual([])
  })

  it('bakes a deterministic inverse bevel for the recessed map well', () => {
    const well = { x: 12, y: 42, w: 208, h: 152 }
    const bands = recessedDepthRects(well)
    expect(bands).toEqual(recessedDepthRects(well))
    expect(bands).toHaveLength(5)
    for (const band of bands) within(band, well)
    expect(bands[0].y).toBe(well.y)
    expect(bands[0].color.startsWith('rgba(20,15,30')).toBe(true)
    expect(bands[3].y).toBe(well.y + well.h - 1)
    expect(bands[3].color.startsWith('rgba(255,244,224')).toBe(true)
    expect(recessedDepthRects({ x: 0, y: 0, w: 3, h: 3 })).toEqual([])
    expect(recessedDepthRects(well, Number.NaN)).toEqual([])
  })
})
