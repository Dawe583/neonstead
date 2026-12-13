import { describe, expect, it } from 'vitest'
import { SITES } from '../data/expedition'
import { FIRST_JOURNAL } from '../data/story'
import { fieldLayout, fieldPage, fieldRows, guideCoversProp } from './fieldReadout'
import { hudLayout } from './hudLayout'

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

describe('field guide and room art', () => {
  const prop = { x: 166, y: 52, w: 65, h: 30 }
  const camera = { width: 568, height: 320, scrollX: -156, scrollY: -46.81, zoom: 1 }

  it.each([80, 100, 120])('detects the covered nursery in landscape at %i%%', preset => {
    const layout = hudLayout(568, 320, 1, preset)
    const { action, unit } = fieldLayout(layout, 1, preset, false)
    const guide = { ...action, y: action.y + action.h + 5 * unit, h: 38 * unit }
    expect(guideCoversProp(action, layout.scale, prop, camera)).toBe(false)
    expect(guideCoversProp(guide, layout.scale, prop, camera)).toBe(true)
  })

  it('leaves room for an unobstructed guide and accounts for zoom and the shadow', () => {
    const camera2 = { width: 1024, height: 768, scrollX: -384, scrollY: -280.33, zoom: 2 }
    const guide = { x: 317, y: 96, w: 390, h: 38 }
    expect(guideCoversProp(guide, 1, prop, camera2)).toBe(false)
    // Projected plot starts at (588, 282). The edge at 278 clears it; 279 casts a shadow.
    expect(guideCoversProp({ ...guide, y: 240 }, 1, prop, camera2)).toBe(false)
    expect(guideCoversProp({ ...guide, y: 241 }, 1, prop, camera2)).toBe(true)
    expect(guideCoversProp({ ...guide, y: 280, x: 0 }, 1, prop, camera2)).toBe(false)
  })
})
