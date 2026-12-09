import { afterEach, expect, it, vi } from 'vitest'
import { actionLabel, chapterText, crewRole, eatCrop, formatCost, interact, itemDisplayName, newState, objective, structureDisplayName } from './state'

function czechStorage() {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => key === 'neonstead.settings.v1' ? JSON.stringify({ language: 'cs' }) : null,
    setItem: () => undefined,
  })
}

afterEach(() => vi.unstubAllGlobals())

it('localizes high-frequency crop labels and feedback into Czech', () => {
  czechStorage()
  const s = newState()
  expect(actionLabel(s, { type: 'camp' })).toBe('Odpočinout do rána')
  expect(actionLabel(s, { type: 'supply' })).toBe('Otevřít zásobní bednu')
  expect(actionLabel(s, { type: 'crop' })).toBe('Připravit hydroponický záhon')
  expect(interact(s, { type: 'crop' })).toContain('Záhon připraven')
  expect(actionLabel(s, { type: 'crop' })).toBe('Zasadit zářivé semínko')
  expect(interact(s, { type: 'crop' })).toContain('Zářivé semínko zasazeno')
  expect(actionLabel(s, { type: 'crop' })).toBe('Zalít zářivé semínko')
})

it('localizes eating, costs and early objectives into Czech', () => {
  czechStorage()
  const s = newState()
  s.inventory.crop = 1
  s.energy = 4
  expect(eatCrop(s)).toBe('Lumenleaf sněden. +4 energie.')
  expect(formatCost({ alloy: 2, circuit: 1 })).toBe('2× slitina + 1× obvody')
  expect(itemDisplayName('seed')).toBe('zářivé semínko')
  expect(structureDisplayName('habitat')).toBe('Polní habitat')
  expect(objective(s)).toBe('Najdi Kaela Vancea u západní cesty.')
})

it('localizes epilogue activity guidance into Czech', () => {
  czechStorage()
  const s = newState()
  s.story = 'epilogue'
  s.caravan.arrived = true
  const text = objective(s)
  expect(text).toContain('Epilog:')
  expect(text).toContain('obnov systémy Arku (0/2)')
  expect(text).toContain('pomoz Miře opravit brzdy karavanu')
})

it('localizes facility and interaction prompts into Czech', () => {
  czechStorage()
  const s = newState()
  s.structures.push('habitat', 'condenser', 'relay', 'refinery', 'observatory', 'greenhouse')
  s.crew.kael = 0
  expect(actionLabel(s, { type: 'build', id: 'habitat' })).toBe('Prohlédnout Polní habitat')
  expect(actionLabel(s, { type: 'crew', id: 'kael' })).toBe('Promluvit · Kael Vance')
  expect(actionLabel(s, { type: 'activate' })).toBe('Odpovědět na signál')
  expect(actionLabel(s, { type: 'condense' })).toBe('Naplnit láhev · +2 energie')
  expect(actionLabel(s, { type: 'tune' })).toBe('Vyladit relé · +1 obvody')
  expect(actionLabel(s, { type: 'scan' })).toBe('Skenovat proudy oblohy')
  expect(actionLabel(s, { type: 'meal' })).toBe('Žádné jídlo z Emberrootu')
  expect(actionLabel(s, { type: 'smelt' })).toBe('Přetavit přebytečnou slitinu · −2 slitina +1 obvody')
  expect(actionLabel(s, { type: 'nursery' })).toBe('Připravit školku Emberrootu')
  expect(actionLabel(s, { type: 'site-cache', id: 'lantern' })).toBe('Vyzvednout skrytou zásobu')
})

it('localizes representative story objectives into Czech', () => {
  czechStorage()
  const s = newState()
  s.story = 'triangulate'
  expect(objective(s)).toBe('Lyra Voss: promluv na hřebeni o signálu.')
  s.story = 'sample'
  s.plot = 'planted'
  expect(objective(s)).toBe('Zalij zářivé semínko v hydroponickém záhonu.')
  s.story = 'arkPower'
  expect(objective(s)).toBe('Připoj pobřežní energii u vstupu do Arku na Ion Coast.')
})

it('localizes camp, supply and salvage feedback into Czech', () => {
  czechStorage()
  const s = newState()
  s.structures.push('refinery')
  const morning = interact(s, { type: 'camp' })
  expect(morning).toContain('Nad Ember Flats začíná ráno. Energie obnovena.')
  expect(morning).toContain('+1 slitina')
  expect(interact(s, { type: 'supply' })).toBe('Zapečetěný balíček přežil přistání. +2 zářivá semínka.')
  s.inventory.alloy = 0
  const salvage = interact(s, { type: 'salvage', id: 0 })
  expect(salvage).toContain('Získáno')
  expect(salvage).toContain('+25 XP')
})

it('localizes chapter completion card text', () => {
  czechStorage()
  expect(chapterText(1, 'name')).toBe('Světlo v prachu')
  expect(chapterText(1, 'next')).toBe('Pokračovat ke kapitole 02')
  expect(chapterText(5, 'unlocked')).toContain('volná epilogová hra')
  expect(chapterText(5, 'ending')).toContain('čtyřiceti sedmi hlasy')
})

it('localizes crew roles in the manifest', () => {
  czechStorage()
  expect(crewRole('kael')).toBe('Terénní inženýr')
  expect(crewRole('nova')).toBe('Systémový medik')
  expect(crewRole('lyra')).toBe('Kartografka signálu')
  expect(crewRole('jax')).toBe('Rigger a pilot')
})
