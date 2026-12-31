import { useCallback, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { chapter, PORTABLE_SAVE_MAX_BYTES } from '../../../systems/state'
import type { SlotInfo, State } from '../../../systems/state'
import { inspectPortableSave } from '../../../systems/saveFiles'
import { Button, IconButton, Modal, cx } from '../../menus/controls'
import { ConfirmDialog } from '../../menus/ConfirmDialog'
import {
  describeAutosave,
  describeSlot,
  portableErrorText,
  slotDeletedMessage,
  slotDeleteFailedMessage,
  slotExportFailedMessage,
  slotExportedMessage,
  slotImportFailedMessage,
  slotImportedMessage,
  slotLoadMissingMessage,
  slotSaveFailedMessage,
  slotSavedMessage,
} from './settingsViewModel'
import {
  downloadSlotJson,
  getAutosave,
  getSlotInfos,
  readImportFile,
  readSlot,
  removeSlot,
  writeImportedSlot,
  writeSlot,
} from './slotStorage'
import './system.css'

/** Where a loaded save came from, handed to the orchestrator to start play. */
export type LoadedSaveSource = { kind: 'slot'; slot: number } | { kind: 'autosave' }

export interface SaveSlotsPanelProps {
  /** Live expedition used by Save buttons; pass null on the title screen. */
  state: State | null
  onClose: () => void
  /** The panel reads/validates the save; the orchestrator starts the game. */
  onLoadState?: (state: State, source: LoadedSaveSource) => void
  /** Fired after any mutation so the parent can refresh hasSave/metadata. */
  onChanged?: () => void
  /** App version for export filenames (falls back to the save envelope version). */
  appVersion?: string
}

type Notice = { text: string; tone: 'ok' | 'warn' } | null

type ConfirmState =
  | { kind: 'delete'; slot: number }
  | { kind: 'overwrite-save'; slot: number }
  | { kind: 'overwrite-import'; slot: number; json: string }

export function SaveSlotsPanel({ state, onClose, onLoadState, onChanged, appVersion }: SaveSlotsPanelProps) {
  const [slots, setSlots] = useState<Array<SlotInfo | null>>(() => getSlotInfos())
  const [autosave, setAutosave] = useState<State | null>(() => getAutosave())
  const [notice, setNotice] = useState<Notice>(null)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const importTargetSlot = useRef<number | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state
  const versionRef = useRef(appVersion)
  versionRef.current = appVersion
  const changedRef = useRef(onChanged)
  changedRef.current = onChanged
  const loadRef = useRef(onLoadState)
  loadRef.current = onLoadState

  const flash = useCallback((text: string, tone: 'ok' | 'warn' = 'ok') => {
    setNotice({ text, tone })
  }, [])

  const refresh = useCallback(() => {
    setSlots(getSlotInfos())
    setAutosave(getAutosave())
    changedRef.current?.()
  }, [])

  // ---- Save ----
  const performSave = useCallback(
    (slot: number) => {
      const current = stateRef.current
      if (!current) {
        flash(slotSaveFailedMessage(slot), 'warn')
        return
      }
      const ok = writeSlot(current, slot)
      flash(ok ? slotSavedMessage(slot) : slotSaveFailedMessage(slot), ok ? 'ok' : 'warn')
      refresh()
    },
    [flash, refresh],
  )

  const requestSave = useCallback(
    (slot: number) => {
      if (!stateRef.current) {
        flash('Start or load an expedition before saving to a slot.', 'warn')
        return
      }
      if (getSlotInfos()[slot - 1]) setConfirm({ kind: 'overwrite-save', slot })
      else performSave(slot)
    },
    [flash, performSave],
  )

  // ---- Load ----
  const loadFromSlot = useCallback(
    (slot: number) => {
      const loaded = readSlot(slot)
      if (!loaded) {
        flash(slotLoadMissingMessage(slot), 'warn')
        return
      }
      loadRef.current?.(loaded, { kind: 'slot', slot })
      onClose()
    },
    [flash, onClose],
  )

  const loadAutosave = useCallback(() => {
    const loaded = getAutosave()
    if (!loaded) {
      flash('Autosave is empty or could not be read.', 'warn')
      return
    }
    loadRef.current?.(loaded, { kind: 'autosave' })
    onClose()
  }, [flash, onClose])

  // ---- Delete ----
  const performDelete = useCallback(
    (slot: number) => {
      const ok = removeSlot(slot)
      flash(ok ? slotDeletedMessage(slot) : slotDeleteFailedMessage(slot), ok ? 'ok' : 'warn')
      setConfirm(null)
      refresh()
    },
    [flash, refresh],
  )

  // ---- Export ----
  const exportSlot = useCallback(
    (slot: number) => {
      const result = downloadSlotJson(slot, versionRef.current)
      if (result.ok) flash(slotExportedMessage(slot, result.filename))
      else flash(slotExportFailedMessage(slot), 'warn')
    },
    [flash],
  )

  // ---- Import ----
  const openImportPicker = useCallback((slot: number) => {
    importTargetSlot.current = slot
    const input = fileInputRef.current
    if (input) {
      input.value = ''
      // Some embedded/restricted webviews block the programmatic picker; the
      // change handler still works when a file is chosen another way.
      try {
        input.click()
      } catch {
        /* picker unavailable */
      }
    }
  }, [])

  const performImport = useCallback(
    (slot: number, json: string) => {
      const imported = writeImportedSlot(json, slot)
      if (!imported) {
        flash(slotImportFailedMessage(), 'warn')
        return
      }
      flash(slotImportedMessage(slot, imported.day, chapter(imported)))
      refresh()
    },
    [flash, refresh],
  )

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      const slot = importTargetSlot.current
      event.target.value = ''
      if (!file || slot === null) return

      if (file.size > PORTABLE_SAVE_MAX_BYTES) {
        flash(portableErrorText('too_large'), 'warn')
        return
      }
      let serialized: string
      try {
        serialized = await readImportFile(file)
      } catch {
        flash(portableErrorText('invalid_json'), 'warn')
        return
      }

      const inspection = inspectPortableSave(serialized)
      if (!inspection.ok) {
        flash(portableErrorText(inspection.reason), 'warn')
        return
      }

      if (getSlotInfos()[slot - 1]) {
        setConfirm({ kind: 'overwrite-import', slot, json: serialized })
      } else {
        performImport(slot, serialized)
      }
    },
    [flash, performImport],
  )

  const handleConfirm = useCallback(() => {
    if (!confirm) return
    if (confirm.kind === 'delete') performDelete(confirm.slot)
    else if (confirm.kind === 'overwrite-save') {
      setConfirm(null)
      performSave(confirm.slot)
    } else if (confirm.kind === 'overwrite-import') {
      const { slot, json } = confirm
      setConfirm(null)
      performImport(slot, json)
    }
  }, [confirm, performDelete, performImport, performSave])

  const autoSummary = describeAutosave(autosave)

  return (
    <>
      <Modal onClose={onClose} labelledBy="n3d-s-slots-title" dialogClassName="n3d-s-slots">
        <header className="n3d-s-head">
          <div>
            <p className="n3d-s-kicker">✦ Expedition Archive</p>
            <h2 id="n3d-s-slots-title" className="n3d-s-title">
              Save slots
            </h2>
          </div>
          <IconButton label="Close save slots" onClick={onClose}>
            ✕
          </IconButton>
        </header>

        <div className="n3d-s-slots__scroll">
          <div className={cx('n3d-s-slot', 'n3d-s-slot--auto', !autoSummary.occupied && 'is-empty')}>
            <div className="n3d-s-slot__info">
              <span className="n3d-s-slot__eyebrow">Autosave</span>
              <span className="n3d-s-slot__title">{autoSummary.title}</span>
              <span className="n3d-s-slot__meta">{autoSummary.detail}</span>
            </div>
            <div className="n3d-s-slot__actions">
              <Button size="sm" onClick={loadAutosave} disabled={!autoSummary.occupied}>
                Load
              </Button>
            </div>
          </div>

          {slots.map((info, index) => {
            const slot = index + 1
            const summary = describeSlot(slot, info)
            return (
              <div key={slot} className={cx('n3d-s-slot', !summary.occupied && 'is-empty')}>
                <div className="n3d-s-slot__info">
                  <span className="n3d-s-slot__eyebrow">{summary.eyebrow}</span>
                  <span className="n3d-s-slot__title">{summary.title}</span>
                  {summary.savedAtLabel ? (
                    <span className="n3d-s-slot__meta">Saved {summary.savedAtLabel}</span>
                  ) : (
                    <span className="n3d-s-slot__meta">Manual slot · keeps a backup of the last save</span>
                  )}
                </div>
                <div className="n3d-s-slot__actions">
                  <Button
                    size="sm"
                    onClick={() => requestSave(slot)}
                    disabled={!state}
                    title={state ? `Save expedition to slot ${slot}` : 'Start or load an expedition first'}
                  >
                    Save
                  </Button>
                  <Button size="sm" onClick={() => loadFromSlot(slot)} disabled={!summary.occupied}>
                    Load
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => exportSlot(slot)} disabled={!summary.occupied}>
                    Export
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openImportPicker(slot)}>
                    Import
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setConfirm({ kind: 'delete', slot })}
                    disabled={!summary.occupied}
                    aria-label={`Delete slot ${slot}`}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            )
          })}

          <p className="n3d-s-slots__footer">
            Manual slots keep a backup of the previous overwrite. Import and export use portable JSON files;
            autosave continues automatically.
          </p>
        </div>

        <footer className="n3d-s-foot">
          <p role="status" aria-live="polite" className={cx('n3d-s-notice', notice?.tone === 'warn' && 'is-warn')}>
            {notice?.text ?? ' '}
          </p>
          <Button variant="primary" onClick={onClose}>
            Close
          </Button>
        </footer>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="n3d-s-file"
          tabIndex={-1}
          aria-label="Import a Neonstead save file"
          onChange={handleFileChange}
        />
      </Modal>

      {confirm?.kind === 'delete' ? (
        <ConfirmDialog
          danger
          title={`Delete Slot ${String(confirm.slot).padStart(2, '0')}?`}
          body="This permanently removes the saved expedition and its rotation backup from this browser. This cannot be undone."
          confirmLabel="Delete slot"
          onConfirm={() => performDelete(confirm.slot)}
          onCancel={() => setConfirm(null)}
        />
      ) : null}

      {confirm?.kind === 'overwrite-save' ? (
        <ConfirmDialog
          title={`Overwrite Slot ${String(confirm.slot).padStart(2, '0')}?`}
          body="This slot already holds an expedition. Saving replaces it; the previous save is kept as a backup."
          confirmLabel="Overwrite & save"
          onConfirm={handleConfirm}
          onCancel={() => setConfirm(null)}
        />
      ) : null}

      {confirm?.kind === 'overwrite-import' ? (
        <ConfirmDialog
          title={`Import into Slot ${String(confirm.slot).padStart(2, '0')}?`}
          body="This replaces the expedition currently in this slot. The previous save is kept as a backup."
          confirmLabel="Import & overwrite"
          onConfirm={handleConfirm}
          onCancel={() => setConfirm(null)}
        />
      ) : null}
    </>
  )
}
