import { describe, expect, it } from 'vitest'
import { newState } from '../systems/state'
import { hudKey } from './hudKey'

describe('hudKey', () => {
  it('ignores walking movement inside a sector and small clock drift', () => {
    const a = newState()
    const b = { ...a, x: a.x + 64, y: a.y + 3, time: a.time + 9.9 }
    expect(hudKey(b)).toBe(hudKey(a))
  })

  it('changes when sector, time, inventory, or structures change', () => {
    const a = newState()
    expect(hudKey({ ...a, x: a.x + 320 })).not.toBe(hudKey(a))
    expect(hudKey({ ...a, time: a.time + 10 })).toBe(hudKey(a))
    expect(hudKey({ ...a, time: a.time + 30 })).toBe(hudKey(a))
    expect(hudKey({ ...a, time: 19.5 * 60 })).not.toBe(hudKey(a))
    expect(hudKey({ ...a, inventory: { ...a.inventory, alloy: a.inventory.alloy + 1 } })).not.toBe(hudKey(a))
    expect(hudKey({ ...a, structures: [...a.structures, 'habitat'] })).not.toBe(hudKey(a))
  })
})
