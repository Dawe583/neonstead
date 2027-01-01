import { describe, expect, it } from 'vitest'
import { newState } from '../systems/state'
import { formatClock, selectHud } from './hudViewModel'

describe('formatClock', () => {
  it('formats minutes into a 12h clock', () => {
    expect(formatClock(8 * 60)).toBe('8:00 AM')
    expect(formatClock(17 * 60 + 20)).toBe('5:20 PM')
    expect(formatClock(0)).toBe('12:00 AM')
    expect(formatClock(12 * 60)).toBe('12:00 PM')
  })
})

describe('selectHud', () => {
  it('derives a complete HUD view model from a fresh state', () => {
    const s = newState()
    const hud = selectHud(s, { mode: 'play', prompt: null, message: null, toast: null })
    expect(hud.day).toBe(1)
    expect(hud.clock).toBe('8:00 AM')
    expect(hud.zoneName).toBe('Ember Flats')
    expect(hud.energy).toBe(12)
    expect(hud.energyMax).toBeGreaterThanOrEqual(12)
    expect(hud.crewCount).toBe(0)
    expect(hud.crewMax).toBe(4)
    expect(hud.alloy).toBe(0)
    expect(hud.objective.length).toBeGreaterThan(10)
  })

  it('passes through transient prompt and message', () => {
    const s = newState()
    const msg = { id: 1, speaker: 'Kael', text: 'Hold the weld.' }
    const hud = selectHud(s, {
      mode: 'play',
      prompt: { label: 'Talk to Kael', keyHint: 'E' },
      message: msg,
      toast: 'New region',
    })
    expect(hud.prompt?.label).toBe('Talk to Kael')
    expect(hud.message?.text).toBe('Hold the weld.')
    expect(hud.toast).toBe('New region')
  })

  it('reflects inventory and crew from state', () => {
    const s = newState()
    s.inventory.alloy = 7
    s.crew.kael = 10
    const hud = selectHud(s, { mode: 'play', prompt: null, message: null, toast: null })
    expect(hud.alloy).toBe(7)
    expect(hud.crewCount).toBe(1)
  })
})
