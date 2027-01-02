import { Button, Modal } from '../components'
import { selectControlRows, type CoachMarkOptions } from './coachMarks'

export interface ControlsHelpModalProps extends CoachMarkOptions {
  open: boolean
  onClose: () => void
}

/** Dismissible controls reference; focus-trapped and Esc-closable via the design-system Modal. */
export function ControlsHelpModal({ open, onClose, ...opts }: ControlsHelpModalProps) {
  if (!open) return null
  const rows = selectControlRows(opts)
  return (
    <Modal
      open
      onClose={onClose}
      title="Field controls"
      description="Keyboard, mouse and touch controls for the 2.5D colony. Press Escape to close."
      className="n3d-coach-modal"
      footer={
        <Button variant="primary" onClick={onClose} data-autofocus>
          Back to colony
        </Button>
      }
    >
      <dl className="n3d-coach-help">
        {rows.map(row => (
          <div className="n3d-coach-help__row" key={row.id}>
            <dt>
              <span className="n3d-coach-help__label">{row.label}</span>
              <kbd className="n3d-coach-help__keys">{row.keys}</kbd>
            </dt>
            <dd>{row.detail}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}
