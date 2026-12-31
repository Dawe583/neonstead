/**
 * L19 — Journal + scanner casebook lane barrel.
 * Orchestrator imports the modal components and pure selectors from here.
 */
export { JournalModal } from './JournalModal'
export type { JournalModalProps } from './JournalModal'

export { CasebookPanel, CasebookView } from './CasebookPanel'
export type { CasebookPanelProps, CasebookViewProps } from './CasebookPanel'

export { Modal } from './modal'
export type { ModalProps } from './modal'

export {
  JOURNAL_PAGE_SIZE,
  JOURNAL_KIND_META,
  JOURNAL_FILTER_TAB_LABEL,
  journalFilters,
  selectJournal,
  filterCounts,
  selectCasebook,
} from './journalViewModel'
export type {
  JournalViewModel,
  JournalKindMeta,
  JournalFilterCounts,
  CasebookViewModel,
  CasebookSignVM,
  CacheSignStatus,
} from './journalViewModel'
export type { JournalEntry, JournalFilter, JournalKind } from './journalViewModel'
