import { afterEach, expect, it, vi } from 'vitest'
import { exportPortableState, hasSlotBackup, importSlot, load, loadSlot, newState, restoreSlotBackup, save, SAVE_KEY, saveSlot, slotKey, slotSavedAt } from './state'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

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

it('rejects a story array that coerces to a real chapter without rotating either slot generation', () => {
  const storage = quotaStore()
  const key = slotKey(1)
  saveSlot({ ...newState(), day: 3 }, 1)
  saveSlot({ ...newState(), day: 7 }, 1)
  const current = storage.getItem(key)
  const older = storage.getItem(`${key}.backup`)
  const file = JSON.parse(exportPortableState({ ...newState(), day: 9, story: 'vault' }))
  file.state.story = ['vault']

  expect(importSlot(JSON.stringify(file), 1)).toBeNull()
  expect(storage.getItem(key)).toBe(current)
  expect(storage.getItem(`${key}.backup`)).toBe(older)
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

it.each([2000, 3000])('retains the previous distinct slot when saving again at %i', timestamp => {
  const storage = quotaStore()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
  saveSlot({ ...newState(), day: 3 }, 1)
  clock.mockReturnValue(2000)
  saveSlot({ ...newState(), day: 7 }, 1)
  const older = storage.getItem(`${slotKey(1)}.backup`)
  clock.mockReturnValue(timestamp)
  expect(saveSlot(loadSlot(1)!, 1)).toBe(true)
  expect(slotSavedAt(1)).toBe(timestamp)
  expect(storage.getItem(`${slotKey(1)}.backup`)).toBe(older)
  expect(restoreSlotBackup(1)?.day).toBe(3)
  expect(slotSavedAt(1)).toBe(1000)
  expect(restoreSlotBackup(1)?.day).toBe(7)
  expect(slotSavedAt(1)).toBe(timestamp)
})

it('preserves the prior autosave through repeated lifecycle writes and corruption', () => {
  const storage = quotaStore()
  save({ ...newState(), day: 3 })
  const current = { ...newState(), day: 7 }
  save(current)
  save(current)
  storage.setItem(SAVE_KEY, '{interrupted')
  expect(load()?.day).toBe(3)
})

it('ignores object key order on import, but rotates for real same-day inventory changes', () => {
  quotaStore()
  saveSlot({ ...newState(), day: 3 }, 2)
  const current = { ...newState(), day: 7 }
  saveSlot(current, 2)
  const { crop, ...others } = current.inventory
  const reordered = { ...current, inventory: { crop, ...others } }
  expect(importSlot(exportPortableState(reordered), 2)?.day).toBe(7)
  expect(restoreSlotBackup(2)?.day).toBe(3)
  expect(restoreSlotBackup(2)?.day).toBe(7)
  current.inventory.alloy++
  expect(saveSlot(current, 2)).toBe(true)
  expect(restoreSlotBackup(2)?.inventory.alloy).toBe(0)
  expect(restoreSlotBackup(2)?.inventory.alloy).toBe(1)
})

it('repairs a corrupt backup, but still reports a rejected duplicate primary write', () => {
  const storage = quotaStore()
  const current = { ...newState(), day: 7 }
  saveSlot(current, 1)
  storage.setItem(`${slotKey(1)}.backup`, '{interrupted')
  expect(saveSlot(current, 1)).toBe(true)
  expect(hasSlotBackup(1)).toBe(true)
  storage.blocked = slotKey(1)
  expect(saveSlot(current, 1)).toBe(false)
})

it('keeps an explicit Restore reversible even with identical progress and different dates', () => {
  quotaStore()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
  saveSlot(newState(), 1)
  clock.mockReturnValue(2000)
  saveSlot(newState(), 1)
  expect(restoreSlotBackup(1)).not.toBeNull()
  expect(slotSavedAt(1)).toBe(1000)
  expect(restoreSlotBackup(1)).not.toBeNull()
  expect(slotSavedAt(1)).toBe(2000)
})
