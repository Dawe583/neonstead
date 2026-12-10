import { describe, expect, it } from 'vitest'
import { nextPhotoPan, nextPhotoZoom, playerInputBlocked, worldSimulationActive } from './photoMode'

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

  it('bounds photo zoom composition controls and reset', () => {
    expect(nextPhotoZoom(1, 'in')).toBeCloseTo(1.2)
    expect(nextPhotoZoom(1, 'out')).toBeCloseTo(.8)
    expect(nextPhotoZoom(1.5, 'in')).toBe(1.5)
    expect(nextPhotoZoom(.75, 'out')).toBe(.75)
    expect(nextPhotoZoom(1.4, 'reset')).toBe(1)
  })

  it('bounds photo pan composition controls in every direction', () => {
    expect(nextPhotoPan({ x: 0, y: 0 }, 'left')).toEqual({ x: -24, y: 0 })
    expect(nextPhotoPan({ x: 0, y: 0 }, 'right')).toEqual({ x: 24, y: 0 })
    expect(nextPhotoPan({ x: 0, y: 0 }, 'up')).toEqual({ x: 0, y: -24 })
    expect(nextPhotoPan({ x: 0, y: 0 }, 'down')).toEqual({ x: 0, y: 24 })
    expect(nextPhotoPan({ x: 96, y: -96 }, 'right')).toEqual({ x: 96, y: -96 })
    expect(nextPhotoPan({ x: -96, y: 96 }, 'left')).toEqual({ x: -96, y: 96 })
  })
})
