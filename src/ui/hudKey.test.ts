import { describe, expect, it } from 'vitest'
import { newState } from '../systems/state'
import { hudKey } from './hudKey'

describe('hudKey', () => {
  it('ignores movement smaller than one minimap pixel and small clock drift', () => {
    const a = newState()
    const b = { ...a, x: a.x + 3, y: a.y + 3, time: a.time + 9.9 }
    expect(hudKey(b)).toBe(hudKey(a))
  })

  it('changes when visible position, time, inventory, or structures change', () => {
    const a = newState()
    const bucketed = { ...a, x: Math.floor(a.x / 64) * 64 + 1 }
    expect(hudKey({ ...bucketed, x: bucketed.x + 8 })).toBe(hudKey(bucketed))
    expect(hudKey({ ...bucketed, x: bucketed.x + 32 })).toBe(hudKey(bucketed))
    expect(hudKey({ ...bucketed, x: bucketed.x + 64 })).not.toBe(hudKey(bucketed))
    expect(hudKey({ ...a, x: a.x + 128 }, false)).toBe(hudKey(a, false))
    expect(hudKey({ ...a, time: a.time + 10 })).toBe(hudKey(a))
    expect(hudKey({ ...a, time: a.time + 30 })).not.toBe(hudKey(a))
    expect(hudKey({ ...a, inventory: { ...a.inventory, alloy: a.inventory.alloy + 1 } })).not.toBe(hudKey(a))
    expect(hudKey({ ...a, structures: [...a.structures, 'habitat'] })).not.toBe(hudKey(a))
  })
})
