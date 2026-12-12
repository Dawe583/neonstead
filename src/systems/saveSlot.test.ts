import { afterEach, expect, it, vi } from 'vitest'
import { exportPortableState, importSlot, loadSlot, newState, saveSlot, slotKey } from './state'

afterEach(() => { vi.unstubAllGlobals() })

// An isolated quota fixture. Neither a browser profile nor a real slot is used.
function quotaStore() {
  const values = new Map<string, string>()
  const storage = {
    blocked: '',
    getItem: (key: string) => values.get(key) ?? null,
    setItem(key: string, value: string) {
      if (key === storage.blocked) throw new DOMException('Full', 'QuotaExceededError')
      values.set(key, value)
    },
  }
  vi.stubGlobal('localStorage', storage)
  return storage
}

it.each(['', '.backup'])('reports a rejected slot%s write and keeps the previous expedition', suffix => {
  const storage = quotaStore()
  saveSlot({ ...newState(), day: 3 }, 2)
  storage.blocked = slotKey(2) + suffix
  const next = { ...newState(), day: 7 }
  expect(saveSlot(next, 2)).toBe(false)
  expect(loadSlot(2)?.day).toBe(3)
  storage.blocked = ''
  expect(saveSlot(next, 2)).toBe(true)
  expect(loadSlot(2)?.day).toBe(7)
})

it('does not acknowledge a parsed import when quota prevents the slot write', () => {
  const storage = quotaStore()
  const file = exportPortableState({ ...newState(), day: 9 })
  storage.blocked = slotKey(1)
  expect(importSlot(file, 1)).toBeNull()
  expect(loadSlot(1)).toBeNull()
  storage.blocked = ''
  expect(importSlot(file, 1)?.day).toBe(9)
  expect(loadSlot(1)?.day).toBe(9)
})
