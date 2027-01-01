import { useState } from 'react'
import type { State } from '../../systems/state'
import {
  JOURNAL_FILTER_TAB_LABEL,
  JOURNAL_KIND_META,
  JOURNAL_PAGE_SIZE,
  journalFilters,
  selectJournal,
  type JournalFilter,
} from './journalViewModel'
import { CasebookView } from './CasebookPanel'
import { Modal } from './modal'
import './journal.css'

export interface JournalModalProps {
  state: State
  onClose: () => void
  initialFilter?: JournalFilter
  pageSize?: number
}

type View = 'archive' | 'casebook'
type PageItem = number | 'ellipsis-left' | 'ellipsis-right'

/** Compact numbered page list with ellipses around the current page. */
function pageItems(current: number, count: number): PageItem[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i)
  const wanted = new Set([0, 1, count - 2, count - 1, current - 1, current, current + 1])
  const pages = [...wanted].filter(p => p >= 0 && p < count).sort((a, b) => a - b)
  const items: PageItem[] = []
  let previous = -1
  for (const page of pages) {
    if (previous >= 0 && page - previous > 1) {
      items.push(page - previous === 2 ? previous + 1 : `ellipsis-${page < current ? 'left' : 'right'}` as PageItem)
    }
    items.push(page)
    previous = page
  }
  return items
}

function EntryBody({ body }: { body: string }) {
  const paragraphs = body.split(/\n{2,}/)
  return (
    <>
      {paragraphs.map((paragraph, i) => (
        <p key={i} className="nj-card__body">{paragraph}</p>
      ))}
    </>
  )
}

/**
 * Warden's archive: filter tabs with live counts, text search, paginated
 * entry cards and an in-place scanner casebook view.
 *
 * The component is intentionally uncontrolled apart from `state`/`onClose`:
 * filter/page/query are local UI state. The orchestrator mounts it
 * conditionally and passes the live State object; the VM is recomputed during
 * render (State is mutated in place by the controller, so memoizing on its
 * identity would go stale).
 */
export function JournalModal({ state, onClose, initialFilter = 'all', pageSize = JOURNAL_PAGE_SIZE }: JournalModalProps) {
  const [filter, setFilter] = useState<JournalFilter>(initialFilter)
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const [view, setView] = useState<View>('archive')

  const vm = selectJournal(state, filter, page, query, pageSize)
  const pages = pageItems(vm.page, vm.pageCount)
  const hasActiveQuery = query.trim().length > 0

  const chooseFilter = (next: JournalFilter) => {
    setFilter(next)
    setPage(0)
  }
  const changeQuery = (next: string) => {
    setQuery(next)
    setPage(0)
  }
  const resetAll = () => {
    setQuery('')
    setFilter('all')
    setPage(0)
  }

  return (
    <Modal titleId="nj-journal-title" label="Warden's archive" onClose={onClose} className="nj-modal--journal">
      <header className="nj-modal__head">
        <div className="nj-modal__heading">
          <div className="nj-eyebrow">✦ Expedition journal</div>
          <h2 id="nj-journal-title" className="nj-modal__title">
            {view === 'casebook' ? 'Scanner casebook' : 'Warden’s archive'}
          </h2>
        </div>
        <div className="nj-modal__actions">
          {view === 'archive' ? (
            <button type="button" className="nj-btn nj-btn--ghost nj-btn--sm" onClick={() => setView('casebook')}>
              <span aria-hidden>◎</span> Casebook
            </button>
          ) : (
            <button type="button" className="nj-btn nj-btn--ghost nj-btn--sm" onClick={() => setView('archive')}>
              ← Back to archive
            </button>
          )}
          <button type="button" className="nj-close" data-modal-close onClick={onClose} aria-label="Close journal">
            <span aria-hidden>×</span>
          </button>
        </div>
      </header>

      {view === 'casebook' ? (
        <div className="nj-modal__body">
          <CasebookView state={state} />
        </div>
      ) : (
        <>
          <div className="nj-journal__toolbar">
            <div className="nj-tabs" role="group" aria-label="Filter journal entries by kind">
              {journalFilters.map(tab => {
                const selected = filter === tab
                const label = JOURNAL_FILTER_TAB_LABEL[tab]
                return (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`${label}, ${vm.counts[tab]} entries`}
                    className={`nj-tab${selected ? ' nj-tab--active' : ''}`}
                    onClick={() => chooseFilter(tab)}
                  >
                    <span className="nj-tab__label" aria-hidden="true">{label}</span>
                    <span className="nj-tab__count" aria-hidden="true">{vm.counts[tab]}</span>
                  </button>
                )
              })}
            </div>
            <div className="nj-journal__searchrow">
              <label className="nj-search">
                <span className="nj-search__icon" aria-hidden>⌕</span>
                <input
                  type="search"
                  value={query}
                  onChange={event => changeQuery(event.target.value)}
                  placeholder="Search titles, notes and clues…"
                  aria-label="Search journal entries"
                  autoComplete="off"
                />
                {hasActiveQuery && (
                  <button
                    type="button"
                    className="nj-search__clear"
                    aria-label="Clear search"
                    onClick={() => changeQuery('')}
                  >
                    ×
                  </button>
                )}
              </label>
              <span className="nj-journal__count" aria-live="polite">
                {vm.total} {vm.total === 1 ? 'entry' : 'entries'}
                {hasActiveQuery ? ` for “${query.trim()}”` : ''}
              </span>
            </div>
          </div>

          <div
            id="nj-journal-panel"
            className="nj-modal__body nj-journal__body"
          >
            {vm.isEmpty ? (
              <div className="nj-empty" role="status">
                <div className="nj-empty__glyph" aria-hidden>❒</div>
                <h3>{hasActiveQuery ? 'No entries match your search' : 'Nothing archived here yet'}</h3>
                <p>
                  {hasActiveQuery
                    ? `No journal entries contain “${query.trim()}”. Try a different word or clear the search.`
                    : filter === 'all'
                      ? 'The frontier has not been written into the archive yet.'
                      : 'No entries in this archive section yet. Explore the colony and frontier to fill it.'}
                </p>
                {(hasActiveQuery || filter !== 'all') && (
                  <button type="button" className="nj-btn nj-btn--primary nj-btn--sm" onClick={resetAll}>
                    Clear search &amp; filters
                  </button>
                )}
              </div>
            ) : (
              <div className="nj-card-list">
                {vm.entries.map(entry => {
                  const meta = JOURNAL_KIND_META[entry.kind]
                  return (
                    <article key={entry.id} className={`nj-card nj-card--${meta.accent}`}>
                      <header className="nj-card__head">
                        <span className={`nj-badge nj-badge--${meta.accent}`}>{meta.badge}</span>
                        <span className="nj-card__meta">{entry.meta}</span>
                      </header>
                      <h3 className="nj-card__title">{entry.title}</h3>
                      <EntryBody body={entry.body} />
                    </article>
                  )
                })}
              </div>
            )}
          </div>

          <footer className="nj-journal__footer">
            <span className="nj-journal__range" aria-live="polite">
              {vm.total === 0
                ? 'Entries 0 / 0'
                : `Entries ${vm.rangeStart}–${vm.rangeEnd} / ${vm.total}`}
            </span>
            <nav className="nj-pager" aria-label="Journal pagination">
              <button
                type="button"
                className="nj-btn nj-btn--ghost nj-btn--sm"
                onClick={() => setPage(vm.page - 1)}
                disabled={!vm.hasPrev}
                aria-label="Previous page"
              >
                ← Prev
              </button>
              <span className="nj-pager__pages">
                {pages.map((item, index) =>
                  typeof item === 'number' ? (
                    <button
                      key={item}
                      type="button"
                      className={`nj-pager__page${item === vm.page ? ' nj-pager__page--current' : ''}`}
                      aria-label={`Page ${item + 1}`}
                      aria-current={item === vm.page ? 'page' : undefined}
                      onClick={() => setPage(item)}
                    >
                      {item + 1}
                    </button>
                  ) : (
                    <span key={`${item}-${index}`} className="nj-pager__ellipsis" aria-hidden>…</span>
                  ),
                )}
              </span>
              <button
                type="button"
                className="nj-btn nj-btn--ghost nj-btn--sm"
                onClick={() => setPage(vm.page + 1)}
                disabled={!vm.hasNext}
                aria-label="Next page"
              >
                Next →
              </button>
            </nav>
          </footer>
        </>
      )}
    </Modal>
  )
}
