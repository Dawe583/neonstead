import { afterEach, expect, it, vi } from 'vitest'
import { actionLabel, chapterText, crewRole, formatCost, itemDisplayName, newState, objective, structureDisplayName } from './state'

function czechStorage() {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => key === 'neonstead.settings.v1' ? JSON.stringify({ language: 'cs' }) : null,
    setItem: () => undefined,
  })
}

afterEach(() => vi.unstubAllGlobals())

it('keeps gameplay text English even when an old save stored Czech', () => {
  czechStorage()
  const s = newState()
  expect(actionLabel(s, { type: 'camp' })).toMatch(/^Rest until morning · .+ tomorrow$/)
  expect(actionLabel(s, { type: 'supply' })).toBe('Open supply crate')
  expect(actionLabel(s, { type: 'crop' })).toBe('Till hydroponic bed')
  expect(itemDisplayName('seed')).toBe('Glowseed')
  expect(structureDisplayName('habitat')).toBe('Field Habitat')
  expect(formatCost({ alloy: 2, circuit: 1 })).toBe('2 Alloy + 1 Circuit')
  expect(objective(s)).toBe('Find Kael Vance by the west road.')
  expect(chapterText(1, 'name')).toBe('A Light in the Dust')
  expect(crewRole('kael')).toBe('Field engineer')
})
