/**
 * Slot persistence + portable-file IO for the SaveSlotsPanel.
 *
 * All access to localStorage and the Blob/file APIs for slots is confined to
 * this module. The simulation's own helpers (systems/state.ts) own the key
 * format and migrations; this module only adds the missing delete operation
 * and browser file download/upload plumbing.
 *
 * NOTE (integration request): systems/state.ts has no public deleteSlot.
 * `removeSlot` removes the exact exported `slotKey(n)` plus its rotation
 * backup `${slotKey(n)}.backup` (the same suffix state.ts uses internally and
 * src/ui/archiveFocus.test.ts removes directly). A first-class
 * `deleteSlot` in systems/state would be safer; until then this is the single
 * place that knows the key layout.
 */
import {
  SLOT_COUNT,
  exportSlot,
  importSlot,
  listSlots,
  load,
  loadSlot,
  saveSlot,
  slotKey,
} from '../../../systems/state'
import type { SlotInfo, State } from '../../../systems/state'
import { portableSaveFilename } from '../../../systems/saveFiles'

export { SLOT_COUNT }

export function getSlotInfos(): Array<SlotInfo | null> {
  return listSlots()
}

export function getAutosave(): State | null {
  return load()
}

export function writeSlot(state: State, slot: number): boolean {
  return saveSlot(state, slot)
}

export function readSlot(slot: number): State | null {
  return loadSlot(slot)
}

/** Remove a slot and its rotation backup. Returns false if storage is blocked. */
export function removeSlot(slot: number): boolean {
  try {
    const key = slotKey(slot)
    localStorage.removeItem(key)
    localStorage.removeItem(`${key}.backup`)
    return true
  } catch {
    return false
  }
}

export function writeImportedSlot(serialized: string, slot: number): State | null {
  return importSlot(serialized, slot)
}

export function slotExportJson(slot: number): string | null {
  return exportSlot(slot)
}

export function exportVersionFromJson(serialized: string): string | null {
  try {
    const parsed = JSON.parse(serialized) as { gameVersion?: unknown }
    return typeof parsed.gameVersion === 'string' ? parsed.gameVersion : null
  } catch {
    return null
  }
}

export type DownloadResult = { ok: true; filename: string } | { ok: false; reason: 'empty' | 'failed' }

/** Build the portable JSON for a slot and trigger a browser download. */
export function downloadSlotJson(slot: number, appVersion?: string): DownloadResult {
  const json = exportSlot(slot)
  if (!json) return { ok: false, reason: 'empty' }
  const version = appVersion || exportVersionFromJson(json) || 'unknown'
  const filename = portableSaveFilename(slot, version)
  try {
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { ok: true, filename }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

/** Read a user-picked file as text. */
export function readImportFile(file: File): Promise<string> {
  return file.text()
}
