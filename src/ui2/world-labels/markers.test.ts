import { describe, expect, it } from 'vitest'
import { newState } from '../../systems/state'
import { selectHud } from '../hudViewModel'
import { deriveMarkers, objectiveLabelFor } from './markers'

describe('deriveMarkers', () => {
  it('derives prompt, objective and crew-name markers from live state', () => {
    const state = newState()
    state.x = 39 * 16 + 8
    state.y = 30 * 16 + 8
    state.crew.kael = 0
    const hud = selectHud(state, {
      mode: 'play',
      prompt: { label: 'Talk to Kael Vance', keyHint: 'E' },
      message: null,
      toast: null,
    })
    const markers = deriveMarkers({
      hud,
      state,
      target: { type: 'site-log', id: 'lantern', x: 42, y: 33 },
    })

    expect(markers.map(m => m.kind)).toEqual(['interact', 'objective', 'name'])
    expect(markers[0]).toMatchObject({
      id: 'interact:prompt',
      text: 'Talk to Kael Vance',
      tone: 'mint',
    })
    expect(markers[1]).toMatchObject({
      kind: 'objective',
      tone: 'gold',
      px: 42 * 16 + 8,
      py: 33 * 16 + 8,
    })
    expect(markers[2]).toMatchObject({ id: 'name:kael', text: 'Kael Vance', tone: 'cyan' })
    expect(markers.every(m => Number.isFinite(m.px) && Number.isFinite(m.py))).toBe(true)
  })

  it('adds a damage marker only at critically low energy', () => {
    const state = newState()
    const low = selectHud(state, { mode: 'play', prompt: null, message: null, toast: null })
    low.energy = 1
    expect(deriveMarkers({ hud: low, state })[0]).toMatchObject({ kind: 'damage', tone: 'pink' })
    low.energy = low.energyMax
    expect(deriveMarkers({ hud: low, state })).toEqual([])
  })

  it('omits gameplay markers in title mode and respects crew label limit', () => {
    const state = newState()
    state.crew.kael = 0
    state.crew.nova = 0
    const title = selectHud(state, {
      mode: 'title',
      prompt: { label: 'Talk', keyHint: 'E' },
      message: null,
      toast: null,
    })
    expect(deriveMarkers({ hud: title, state, target: { type: 'crew:kael', x: 1, y: 1 } })).toEqual([])
    const play = { ...title, mode: 'play' as const }
    expect(deriveMarkers({ hud: play, state, maxCrewLabels: 1 })).toHaveLength(2) // interact + 1 crew
  })

  it('maps target types to objective labels', () => {
    expect(objectiveLabelFor('site-log')).toBe('Expedition site')
    expect(objectiveLabelFor('wreck-salvage')).toBe('Salvage')
    expect(objectiveLabelFor('crew:kael')).toBe('Survivor')
    expect(objectiveLabelFor('build:refinery')).toBe('Construction')
    expect(objectiveLabelFor('other')).toBe('Objective')
  })
})
