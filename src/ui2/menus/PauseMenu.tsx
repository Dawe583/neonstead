import { bindingLabel, defaultBindings, inputActions } from '../../systems/input'
import type { InputBindings } from '../../systems/input'
import { ACTION_LABELS } from './inputLabels'
import { Button, Modal } from './controls'

export interface PauseMenuProps {
  day: number
  /** Chapter number 1..5. */
  chapter: number
  /** Optional pre-formatted chapter label (e.g. "02"); derived when omitted. */
  chapterLabel?: string
  /** Whether photo mode is currently active (drives aria-pressed). */
  photoActive?: boolean
  /** Bindings for the controls summary; defaults to the shipped bindings. */
  bindings?: InputBindings
  version?: string
  onResume: () => void
  onSettings: () => void
  /** Primary Save action — orchestrator may quick-save or open SaveSlotsPanel. */
  onSave: () => void
  /** Save progress (the controller autosaves) and return to the title. */
  onExitToTitle: () => void
  onTogglePhoto: () => void
  /** Optional explicit "Load / manage slots" entry. */
  onOpenSaves?: () => void
}

function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value) || 0)).padStart(2, '0')
}

export function PauseMenu({
  day,
  chapter,
  chapterLabel,
  photoActive = false,
  bindings,
  version,
  onResume,
  onSettings,
  onSave,
  onExitToTitle,
  onTogglePhoto,
  onOpenSaves,
}: PauseMenuProps) {
  const activeBindings = bindings ?? defaultBindings
  const chapterText = chapterLabel ?? pad2(chapter)

  return (
    <Modal
      onClose={onResume}
      label="Pause menu"
      dialogClassName="n3d-m-pause"
      closeOnBackdrop
    >
      <header className="n3d-m-pause__head">
        <p className="n3d-m-eyebrow">Field menu · Day {pad2(day)} · Chapter {chapterText} / 05</p>
        <h2 className="n3d-m-pause__title">NEONSTEAD</h2>
      </header>

      <div className="n3d-m-pause__actions">
        <Button variant="primary" size="lg" block onClick={onResume} data-autofocus>
          <span>Resume expedition</span>
          <kbd className="n3d-m-keycap n3d-m-keycap--on-accent">Esc</kbd>
        </Button>
        <Button size="lg" block onClick={onSettings}>
          <span>Settings</span>
          <span className="n3d-m-pause__glyph" aria-hidden="true">↗</span>
        </Button>
        <Button size="lg" block onClick={onSave}>
          <span>Save expedition</span>
          <span className="n3d-m-pause__glyph" aria-hidden="true">▾</span>
        </Button>
        {onOpenSaves ? (
          <Button variant="ghost" size="md" block onClick={onOpenSaves}>
            Load / manage save slots
          </Button>
        ) : null}
        <Button
          size="lg"
          block
          onClick={onTogglePhoto}
          aria-pressed={photoActive}
          className={photoActive ? 'is-active' : undefined}
        >
          <span>{photoActive ? 'Exit photo mode' : 'Photo mode'}</span>
          <span className="n3d-m-pause__glyph" aria-hidden="true">◉</span>
        </Button>
        <Button variant="ghost" size="lg" block onClick={onExitToTitle}>
          Save &amp; return to title
          <span className="n3d-m-pause__glyph" aria-hidden="true">⏏</span>
        </Button>
      </div>

      <section className="n3d-m-pause__controls" aria-label="Keyboard controls summary">
        <h3 className="n3d-m-pause__controls-title">Controls</h3>
        <ul className="n3d-m-pause__grid">
          {inputActions.map(action => (
            <li key={action} className="n3d-m-pause__control">
              <span className="n3d-m-pause__control-label">{ACTION_LABELS[action]}</span>
              <kbd className="n3d-m-keycap">{bindingLabel(activeBindings[action])}</kbd>
            </li>
          ))}
        </ul>
        <p className="n3d-m-pause__hint">
          Esc resumes or backs out · H toggles the interface · M toggles music
        </p>
      </section>

      {version ? <span className="n3d-m-pause__version">v{version}</span> : null}
    </Modal>
  )
}
