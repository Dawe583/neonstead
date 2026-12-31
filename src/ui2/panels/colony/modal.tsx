import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Accessible modal shell for the L19 colony panels. Mirrors the journal
 * shell locally because lanes may only import their own folder + the
 * not-yet-present L16 component barrel.
 */
export interface ColonyModalProps {
  titleId: string
  label: string
  onClose?: () => void
  children: ReactNode
  className?: string
}

const FOCUSABLE = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function ColonyModal({ titleId, label, onClose, children, className = '' }: ColonyModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    const closeButton = panel?.querySelector<HTMLElement>('[data-modal-close]')
    ;(closeButton ?? panel)?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current?.()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (focusables.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement as HTMLElement | null
      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      previouslyFocused?.focus?.()
    }
  }, [])

  return (
    <div
      className="ncp-overlay"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onCloseRef.current?.()
      }}
    >
      <div
        ref={panelRef}
        className={`ncp-modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-label={titleId ? undefined : label}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  )
}

export function ModalHeader({ kicker, titleId, title, onClose, closeLabel }: {
  kicker: string
  titleId: string
  title: string
  onClose?: () => void
  closeLabel: string
}) {
  return (
    <header className="ncp-modal__head">
      <div className="ncp-modal__heading">
        <div className="ncp-eyebrow">{kicker}</div>
        <h2 id={titleId} className="ncp-modal__title">{title}</h2>
      </div>
      {onClose && (
        <button type="button" className="ncp-close" data-modal-close onClick={onClose} aria-label={closeLabel}>
          <span aria-hidden>×</span>
        </button>
      )}
    </header>
  )
}
