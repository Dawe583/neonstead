import titleArt from '../../ui/art/ember-flats.png'
import { Button } from './controls'

export interface TitleScreenProps {
  /** Whether a resumable autosave/expedition exists. */
  hasSave: boolean
  onContinue: () => void
  onNew: () => void
  /** Open the save-slot archive. */
  onLoad: () => void
  /** Optional visual-preview colony entry (dev/showcase). */
  onPreview?: () => void
  /** App version without leading "v"; the orchestrator can pass APP_VERSION. */
  version?: string
  /** Optional one-line progress summary shown above the actions. */
  continueSummary?: string | null
  /** Transient warning/notice (e.g. save changed / storage blocked). */
  notice?: string | null
}

const KEY_HINTS: ReadonlyArray<{ keys: string; label: string }> = [
  { keys: 'WASD / ←↑↓→', label: 'walk' },
  { keys: 'E', label: 'interact' },
  { keys: 'Space', label: 'jump' },
  { keys: 'Esc', label: 'menu' },
]

export function TitleScreen({
  hasSave,
  onContinue,
  onNew,
  onLoad,
  onPreview,
  version,
  continueSummary,
  notice,
}: TitleScreenProps) {
  return (
    <section className="n3d-m-title" aria-label="Neonstead title screen">
      <img className="n3d-m-title__bg" src={titleArt} alt="" aria-hidden="true" draggable={false} />
      <div className="n3d-m-title__scrim" aria-hidden="true" />

      <div className="n3d-m-title__scroll">
        <div className="n3d-m-title__content">
          <p className="n3d-m-title__kicker">Frontier Colony RPG · 2.5D Remake</p>
          <h1 className="n3d-m-title__wordmark">NEONSTEAD</h1>
          <p className="n3d-m-title__tag">Build a home. Hear the signal.</p>
          <p className="n3d-m-title__intro">
            The Ark went dark at dawn. You wake at Ember Flats with a cracked beacon and a four-person
            landing manifest. Find Kael Vance and give the survivors a reason to stay.
          </p>

          {continueSummary ? <p className="n3d-m-title__progress">{continueSummary}</p> : null}
          {notice ? (
            <p className="n3d-m-title__notice" role="alert">
              {notice}
            </p>
          ) : null}

          <div className="n3d-m-title__actions">
            <Button
              variant="primary"
              size="lg"
              block
              onClick={onContinue}
              disabled={!hasSave}
              aria-label={hasSave ? 'Continue expedition' : 'Continue expedition (no saved game)'}
              title={hasSave ? undefined : 'No saved expedition yet'}
            >
              <span>Continue expedition</span>
              <span className="n3d-m-title__arrow" aria-hidden="true">→</span>
            </Button>

            <Button size="lg" block onClick={onNew}>
              <span>{hasSave ? 'New expedition' : 'Start expedition'}</span>
              <span className="n3d-m-title__arrow" aria-hidden="true">✦</span>
            </Button>

            <Button variant="ghost" size="lg" block onClick={onLoad}>
              <span>Load / Save slots</span>
              <span className="n3d-m-title__arrow" aria-hidden="true">▤</span>
            </Button>

            {onPreview ? (
              <Button variant="ghost" size="md" block onClick={onPreview}>
                Open visual preview colony
                <span aria-hidden="true">◈</span>
              </Button>
            ) : null}
          </div>

          <footer className="n3d-m-title__foot">
            <ul className="n3d-m-title__hints" aria-label="Keyboard controls">
              {KEY_HINTS.map(hint => (
                <li key={hint.label}>
                  <kbd className="n3d-m-keycap">{hint.keys}</kbd>
                  <span>{hint.label}</span>
                </li>
              ))}
            </ul>
            {version ? <span className="n3d-m-title__version">v{version}</span> : null}
          </footer>
        </div>
      </div>
    </section>
  )
}
