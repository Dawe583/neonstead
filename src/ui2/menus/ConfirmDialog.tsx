import { useId } from 'react'
import type { ReactNode } from 'react'
import { Button, Modal } from './controls'

export interface ConfirmDialogProps {
  /** Defaults to true; pass false (or don't mount) to hide. */
  open?: boolean
  title: string
  body?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** Danger styling + initial focus on the safe (cancel) action. */
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open = true,
  title,
  body,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId()
  const bodyId = useId()
  if (!open) return null
  return (
    <Modal
      onClose={onCancel}
      labelledBy={titleId}
      describedBy={body ? bodyId : undefined}
      dialogClassName="n3d-m-confirm"
      closeOnBackdrop={false}
    >
      <div className="n3d-m-confirm__inner">
        <div className={danger ? 'n3d-m-confirm__icon is-danger' : 'n3d-m-confirm__icon'} aria-hidden="true">
          {danger ? '!' : '?'}
        </div>
        <h2 id={titleId} className="n3d-m-confirm__title">
          {title}
        </h2>
        {body ? (
          <div id={bodyId} className="n3d-m-confirm__body">
            {body}
          </div>
        ) : null}
        <div className="n3d-m-confirm__actions">
          <Button
            variant="ghost"
            onClick={onCancel}
            disabled={busy}
            data-autofocus={danger ? '' : undefined}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={onConfirm}
            disabled={busy}
            data-autofocus={danger ? undefined : ''}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
