import { afterEach, expect, it, vi } from 'vitest'
import { exportPortableState, hasSlotBackup, importSlot, load, loadSlot, newState, restoreSlotBackup, save, SAVE_KEY, saveSlot, slotKey } from './state'

afterEach(() => { vi.unstubAllGlobals() })

// An isolated quota fixture. Neither a browser profile nor a real slot is used.
function quotaStore() {
  const values = new Map<string, string>()
  const storage = {
    blocked: '',
    getItem: (key: string) => values.get(key) ?? null,
    removeItem: (key: string) => values.delete(key),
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
  expect(hasSlotBackup(2)).toBe(false)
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

it.each(['save', 'import', 'restore'])('keeps both generations after a denied %s and lets the player retry recovery', operation => {
  const storage = quotaStore()
  const key = slotKey(1)
  const backup = `${key}.backup`
  saveSlot({ ...newState(), day: 3 }, 1)
  saveSlot({ ...newState(), day: 7 }, 1)
  const current = storage.getItem(key)
  const older = storage.getItem(backup)
  const next = { ...newState(), day: 9 }
  storage.blocked = key
  if (operation === 'save') expect(saveSlot(next, 1)).toBe(false)
  if (operation === 'import') expect(importSlot(exportPortableState(next), 1)).toBeNull()
  if (operation === 'restore') expect(restoreSlotBackup(1)).toBeNull()
  expect(storage.getItem(key)).toBe(current)
  expect(storage.getItem(backup)).toBe(older)
  storage.blocked = ''
  expect(restoreSlotBackup(1)?.day).toBe(3)
  expect(loadSlot(1)?.day).toBe(3)
  expect(storage.getItem(backup)).toBe(current)
})

it('preserves the older autosave if a denied write is followed by corruption', () => {
  const storage = quotaStore()
  save({ ...newState(), day: 3 })
  save({ ...newState(), day: 7 })
  storage.blocked = SAVE_KEY
  save({ ...newState(), day: 9 })
  expect(load()?.day).toBe(7)
  storage.blocked = ''
  storage.setItem(SAVE_KEY, '{interrupted')
  expect(load()?.day).toBe(3)
})

it('does not undo a competing save that already committed its primary', () => {
  const storage = quotaStore()
  const key = slotKey(1)
  saveSlot({ ...newState(), day: 3 }, 1)
  saveSlot({ ...newState(), day: 7 }, 1)
  const write = storage.setItem
  storage.setItem = (target, value) => {
    if (target !== key) return write(target, value)
    // A second tab rotates day 7 into backup and commits day 8 before our write fails.
    write(`${key}.backup`, storage.getItem(key)!)
    write(key, JSON.stringify({ ...newState(), day: 8 }))
    throw new DOMException('Full', 'QuotaExceededError')
  }
  expect(saveSlot({ ...newState(), day: 9 }, 1)).toBe(false)
  expect(loadSlot(1)?.day).toBe(8)
  storage.setItem = write
  expect(restoreSlotBackup(1)?.day).toBe(7)
})
