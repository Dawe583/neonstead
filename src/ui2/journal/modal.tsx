import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Minimal accessible modal shell for L19 panels (the L16 component barrel did
 * not exist when this lane was built). Provides:
 *  - role="dialog" + aria-modal + labelled title
 *  - Escape to close (capture phase, so the game's window key handler does not
 *    also receive it while a panel is open)
 *  - a simple Tab / Shift+Tab focus trap
 *  - focus move into the dialog on open and focus restoration on close
 *  - backdrop mouse-down to dismiss
 */
export interface ModalProps {
  titleId: string
  label: string
  onClose?: () => void
  children: ReactNode
  className?: string
  /** When false the backdrop does not dismiss (default true). */
  dismissOnBackdrop?: boolean
}

const FOCUSABLE = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function Modal({ titleId, label, onClose, children, className = '', dismissOnBackdrop = true }: ModalProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null)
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
        .filter(el => el.offsetParent !== null || el === document.activeElement)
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
      ref={overlayRef}
      className="nj-overlay"
      onMouseDown={event => {
        if (dismissOnBackdrop && event.target === event.currentTarget) onCloseRef.current?.()
      }}
    >
      <div
        ref={panelRef}
        className={`nj-modal ${className}`.trim()}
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
