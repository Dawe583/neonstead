import { describe, expect, it } from 'vitest'
import { playerInputBlocked, worldSimulationActive } from './photoMode'

describe('photo mode input separation', () => {
  it('blocks player input only while photo mode or a panel is active', () => {
    expect(playerInputBlocked(false, false)).toBe(false)
    expect(playerInputBlocked(true, false)).toBe(true)
    expect(playerInputBlocked(false, true)).toBe(true)
  })

  it('keeps the world simulation active independently of photo mode', () => {
    expect(worldSimulationActive(true, false, false)).toBe(true)
    expect(worldSimulationActive(true, true, false)).toBe(false)
    expect(worldSimulationActive(true, false, true)).toBe(false)
  })
})
