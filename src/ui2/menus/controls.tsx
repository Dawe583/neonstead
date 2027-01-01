/**
 * L20 local control kit.
 *
 * The L16 design-system barrel (src/ui2/components) did not exist when this
 * lane was built, so menus/system panels ship their own minimal accessible
 * primitives here. If L16 lands compatible Button/Modal/Slider components,
 * the orchestrator can swap these imports — the prop contracts on the
 * exported screens stay the same.
 */
import { useEffect, useRef } from 'react'
import type {
  ButtonHTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
} from 'react'
import './menus.css'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------

export type ButtonVariant = 'primary' | 'default' | 'ghost' | 'danger'
export type ButtonSize = 'md' | 'sm' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
}

export function Button({
  variant = 'default',
  size = 'md',
  block = false,
  className,
  type,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type ?? 'button'}
      className={cx(
        'n3d-m-btn',
        `n3d-m-btn--${variant}`,
        `n3d-m-btn--${size}`,
        block && 'n3d-m-btn--block',
        className,
      )}
      {...rest}
    />
  )
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
}

export function IconButton({ label, className, children, type, ...rest }: IconButtonProps) {
  return (
    <button
      type={type ?? 'button'}
      aria-label={label}
      className={cx('n3d-m-btn', 'n3d-m-iconbtn', className)}
      {...rest}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  )
}

// ---------------------------------------------------------------------------
// Modal shell: backdrop, focus trap, Esc, focus restore.
// Screens are mounted conditionally, so the mount effect runs per open.
// ---------------------------------------------------------------------------

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]'

export interface ModalProps {
  children: ReactNode
  onClose?: () => void
  labelledBy?: string
  label?: string
  describedBy?: string
  className?: string
  dialogClassName?: string
  /** Click on the dimmed backdrop closes. Defaults to true. */
  closeOnBackdrop?: boolean
  /** Esc closes. Disable while a child captures a key binding. Defaults true. */
  closeOnEsc?: boolean
}

export function Modal({
  children,
  onClose,
  labelledBy,
  label,
  describedBy,
  className,
  dialogClassName,
  closeOnBackdrop = true,
  closeOnEsc = true,
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const node = dialogRef.current
    if (!node) return
    // Remember the opener so focus can be restored when the modal closes.
    const previouslyFocused = document.activeElement as HTMLElement | null
    const autofocus = node.querySelector<HTMLElement>('[data-autofocus]')
    // Focus the preferred control, else the dialog itself so screen readers
    // announce its label before Tab moves through controls.
    ;(autofocus ?? node).focus()
    return () => {
      if (
        previouslyFocused &&
        previouslyFocused.isConnected &&
        typeof previouslyFocused.focus === 'function'
      ) {
        previouslyFocused.focus()
      }
    }
  }, [])

  const focusableItems = (): HTMLElement[] => {
    const node = dialogRef.current
    if (!node) return []
    return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(el => {
      if (el.hasAttribute('disabled')) return false
      if (el.getAttribute('aria-hidden') === 'true') return false
      // tabindex="-1" elements (hidden file input, programmatically-focused
      // containers) stay out of the Tab ring.
      return el.tabIndex >= 0
    })
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // The modal owns keyboard input: stop every key (WASD, Space, …) from
    // reaching the game controller's window listener, while keeping default
    // behavior (button activation, slider stepping) intact.
    event.stopPropagation()

    if (event.key === 'Escape' && closeOnEsc) {
      onClose?.()
      return
    }
    if (event.key !== 'Tab') return
    const node = dialogRef.current
    if (!node) return
    const items = focusableItems()
    if (items.length === 0) {
      event.preventDefault()
      node.focus()
      return
    }
    const active = document.activeElement as HTMLElement | null
    const index = items.indexOf(active as HTMLElement)
    if (event.shiftKey) {
      if (index <= 0) {
        event.preventDefault()
        items[items.length - 1].focus()
      }
    } else if (index === -1 || index === items.length - 1) {
      event.preventDefault()
      items[0].focus()
    }
  }

  const handleOverlayMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (closeOnBackdrop && event.target === event.currentTarget) onClose?.()
  }

  return (
    <div className={cx('n3d-m-overlay', className)} onMouseDown={handleOverlayMouseDown}>
      <div
        ref={dialogRef}
        className={cx('n3d-m-modal', dialogClassName)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={label}
        aria-describedby={describedBy}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        {children}
      </div>
    </div>
  )
}
