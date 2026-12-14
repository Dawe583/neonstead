import { afterEach, expect, it, vi } from 'vitest'
import { frontierCareSiteIds } from '../data/expedition'
import { GameAudio } from '../systems/audio'
import { filterJournalEntries, journalEntries } from '../systems/journal'
import { interact, newState } from '../systems/state'
import { HudScene } from './HudScene'

vi.mock('phaser', () => ({ default: { Scene: class {} } }))
afterEach(() => vi.unstubAllGlobals())

it.each([
  { recorded: false, wide: false },
  { recorded: true, wide: false },
  { recorded: false, wide: true },
  { recorded: true, wide: true },
])('fits both journal cards at their drawn weights (recorded: $recorded, wide glyphs: $wide)', ({ recorded, wide }) => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  const s = newState()
  s.day = s.scannedDay = 33
  s.frontierTriadDay = s.outerTriadDay = 7
  s.structures.push('relay')
  for (const id of frontierCareSiteIds) {
    s.sites[id] = 'recovered'
    s.frontierSynergy[id] = 7
  }
  s.frontierCare.solarspur = 32
  if (recorded) interact(s, { type: 'site-care', id: 'sporeloom' })

  const clues = filterJournalEntries(journalEntries(s), 'clue')
  const page = Math.floor(clues.findIndex(e => e.id === 'clue-grand-checklist') / 2)
  const cards = clues.slice(page * 2, page * 2 + 2)
  expect(cards.map(e => e.id)).toEqual(['clue-care-synergy', 'clue-grand-checklist'])

  // A 400-weight line that just fits can overflow when painted in semibold.
  const drawn: { text: string; width: number; weight: number; size: number }[] = []
  const ctx = {
    font: '',
    measureText(text: string) {
      const weight = parseInt(this.font)
      const width = weight === 650 ? 7 : weight === 500 ? 6 : 5
      const size = parseInt(this.font.split(' ')[1])
      return { width: text.length * width * size / 13 * (wide ? 1.09 : 1) }
    },
    fillText(text: string) {
      const size = parseInt(this.font.split(' ')[1])
      if (size === 13 || size === 12) drawn.push({ text, width: this.measureText(text).width, weight: parseInt(this.font), size })
    },
  }
  const ui = new HudScene(null, new GameAudio())
  const noop = () => {}
  Object.assign(ui, { ctx, journalFilter: 'clue', journalPage: page, panel: noop, accentDiamond: noop, button: noop, fitText: noop, rect: noop })
  ui['journalModal'](s, 0, 0, 672)
  expect(drawn.filter(row => row.weight === 650).map(row => row.size)).toEqual([wide ? 12 : 13, 13])
  expect(drawn.some(row => row.weight === 500)).toBe(true)
  expect(Math.max(...drawn.map(row => row.width))).toBeLessThanOrEqual(590)
  expect(drawn.map(row => row.text).join(' ')).toBe(cards.map(card => card.body).join(' '))
})
