import { afterEach, expect, it, vi } from 'vitest'
import { actionLabel, chapterText, crewRole, formatCost, interact, itemDisplayName, newState, objective, structureDisplayName } from './state'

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

it.each([
  ['4', '5', '4', '5'],
  ['5', '4', '5', '4'],
  ['SPACE', 'LEFT', 'Space', '←'],
])('names the Field pack items before the saved %s/%s keyboard shortcuts', (food, meal, eatKey, mealKey) => {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => key === 'neonstead.settings.v1' ? JSON.stringify({ bindings: { food, meal } }) : null,
  })
  const s = newState()
  interact(s, { type: 'crew', id: 'kael' })
  s.structures.push('greenhouse')
  s.plot = s.nursery = 'ripe'
  s.energy = 2
  const eat = `Field pack → Lumenleaf (keyboard: ${eatKey})`
  expect(interact(s, { type: 'crop' })).toContain(`Eat: ${eat}.`)
  expect(interact(s, { type: 'nursery' })).toContain(`Share a meal: Field pack → Emberroot (keyboard: ${mealKey}).`)
  expect(objective(s)).toBe(`Low energy: camp or ${eat}.`)
})
