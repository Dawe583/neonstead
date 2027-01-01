import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { IconButton } from './IconButton';
import { cx } from './utils';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  /** Optional action row rendered at the bottom. */
  footer?: ReactNode;
  /** Extra description linked via aria-describedby. */
  description?: ReactNode;
  /** Element to focus when the dialog opens. Defaults to the first focusable / close button. */
  initialFocusRef?: { readonly current: HTMLElement | null };
  /** Click on the dimmed backdrop closes the dialog. Defaults to true. */
  closeOnBackdrop?: boolean;
  closeLabel?: string;
  className?: string;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusable(container: HTMLElement): HTMLElement[] {
  // The selector already excludes disabled controls and tabindex="-1".
  // (No offsetParent filter: it is null in jsdom and for some fixed ancestors.)
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

/**
 * Modal dialog following the WAI-ARIA dialog pattern:
 * role="dialog" + aria-modal, labelled title, Esc to close, Tab focus trap,
 * initial focus and focus restoration on close. Rendered inline (no portal)
 * so it stays inside the React tree owned by the composing lane.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  description,
  initialFocusRef,
  closeOnBackdrop = true,
  closeLabel = 'Close dialog',
  className,
}: ModalProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const titleId = `nc-modal-title-${uid}`;
  const descriptionId = `nc-modal-desc-${uid}`;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;

    const initialTarget =
      initialFocusRef?.current ??
      dialog?.querySelector<HTMLElement>('[data-autofocus]') ??
      (dialog ? getFocusable(dialog)[0] : undefined) ??
      dialog;
    initialTarget?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;

      const items = getFocusable(dialog);
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const inside = active ? dialog.contains(active) : false;

      if (event.shiftKey) {
        if (active === first || !inside) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !inside) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      // Restore focus to the control that opened the dialog, if still mounted.
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [open, initialFocusRef]);

  if (!open) return null;

  const onBackdropMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (closeOnBackdrop && event.target === event.currentTarget) {
      onCloseRef.current();
    }
  };

  return (
    <div className="nc-modal-overlay" onMouseDown={onBackdropMouseDown}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cx('nc-modal', className)}
      >
        <header className="nc-modal__header">
          <h2 id={titleId} className="nc-modal__title">
            {title}
          </h2>
          <IconButton
            icon="x"
            variant="ghost"
            size="sm"
            aria-label={closeLabel}
            onClick={() => onCloseRef.current()}
          />
        </header>
        {description ? (
          <p id={descriptionId} className="nc-modal__description">
            {description}
          </p>
        ) : null}
        <div className="nc-modal__body">{children}</div>
        {footer ? <footer className="nc-modal__footer">{footer}</footer> : null}
      </div>
    </div>
  );
}
