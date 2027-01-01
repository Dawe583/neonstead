import type { State } from '../../systems/state'
import { selectCasebook, type CacheSignStatus } from './journalViewModel'
import { Modal } from './modal'

export interface CasebookViewProps {
  state: State
}

const STATUS_LABEL: Record<CacheSignStatus, string> = {
  open: 'Open now',
  closed: 'Closed',
  recovered: 'Recovered',
}

/**
 * Scanner deduction casebook content. Reuses the exact journal clue derivation
 * plus `cacheLockOpen` sign classification. Exported separately so the
 * Journal modal can switch to it in-place without stacking two dialogs.
 */
export function CasebookView({ state }: CasebookViewProps) {
  const cb = selectCasebook(state)

  return (
    <div className="nj-casebook">
      <div className="nj-casebook__summary" aria-label="Casebook summary">
        <span className={`nj-sign-pill nj-sign-pill--${cb.scannedToday ? 'on' : 'off'}`}>
          {cb.scannedToday ? 'Today’s scan recorded' : 'No scan today'}
        </span>
        <span className="nj-sign-pill nj-sign-pill--open">{cb.signCounts.open} open</span>
        <span className="nj-sign-pill nj-sign-pill--closed">{cb.signCounts.closed} closed</span>
        <span className="nj-sign-pill nj-sign-pill--recovered">{cb.signCounts.recovered} recovered</span>
        <span className="nj-sign-pill nj-sign-pill--total">{cb.records.length} records</span>
      </div>

      {cb.empty ? (
        <div className="nj-empty" role="status">
          <div className="nj-empty__glyph" aria-hidden>◎</div>
          <h3>No scanner signs indexed yet</h3>
          <p>
            Chart frontier sites, scan the sky from a Sky Scanner, and calibrate the Signal Relay.
            Cache-lock deductions and weather signs are recorded here as you discover them.
          </p>
        </div>
      ) : (
        <>
          {cb.signs.length > 0 && (
            <section className="nj-casebook__section" aria-labelledby="nj-casebook-signs">
              <h3 id="nj-casebook-signs" className="nj-section-title">Cache-lock signs</h3>
              <div className="nj-sign-grid">
                {cb.signs.map(sign => (
                  <article key={sign.key} className={`nj-sign nj-sign--${sign.status}`}>
                    <header className="nj-sign__head">
                      <h4>{sign.name}</h4>
                      <span className={`nj-badge nj-badge--sign-${sign.status}`}>
                        <span className="nj-badge__dot" aria-hidden />
                        {STATUS_LABEL[sign.status]}
                      </span>
                    </header>
                    <p className="nj-sign__clue">{sign.clue}</p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {cb.records.length > 0 && (
            <section className="nj-casebook__section" aria-labelledby="nj-casebook-records">
              <h3 id="nj-casebook-records" className="nj-section-title">Deductions &amp; records</h3>
              <div className="nj-record-list">
                {cb.records.map(entry => (
                  <article key={entry.id} className="nj-record">
                    <header className="nj-record__head">
                      <h4>{entry.title}</h4>
                      <span className="nj-record__meta">{entry.meta}</span>
                    </header>
                    <p className="nj-record__body">{entry.body}</p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}

export interface CasebookPanelProps {
  state: State
  onClose: () => void
}

/** Standalone accessible casebook dialog for direct HUD wiring. */
export function CasebookPanel({ state, onClose }: CasebookPanelProps) {
  return (
    <Modal titleId="nj-casebook-title" label="Scanner casebook" onClose={onClose} className="nj-modal--wide">
      <header className="nj-modal__head">
        <div className="nj-modal__heading">
          <div className="nj-eyebrow">✦ Scanner archive</div>
          <h2 id="nj-casebook-title" className="nj-modal__title">Casebook signs</h2>
        </div>
        <button type="button" className="nj-close" data-modal-close onClick={onClose} aria-label="Close casebook">
          <span aria-hidden>×</span>
        </button>
      </header>
      <div className="nj-modal__body">
        <CasebookView state={state} />
      </div>
    </Modal>
  )
}
