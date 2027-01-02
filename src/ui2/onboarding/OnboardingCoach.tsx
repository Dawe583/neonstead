import { Button } from '../components'
import type { State } from '../../systems/state'
import { selectCoachMark, type CoachMarkOptions } from './coachMarks'
import { ControlsHelpModal } from './ControlsHelpModal'

export interface OnboardingCoachProps extends CoachMarkOptions {
  state: State
  dismissedHints: readonly string[]
  onDismiss: (id: string) => void
  helpOpen?: boolean
  onOpenHelp?: () => void
  onCloseHelp?: () => void
}

/**
 * First-run contextual coach mark. Driven by `systems/hints.activeHint`, so a
 * hint disappears naturally when its condition resolves or the player dismisses
 * it. `aria-live="polite"` announces new hints without stealing keyboard focus.
 */
export function OnboardingCoach({
  state,
  dismissedHints,
  onDismiss,
  helpOpen = false,
  onOpenHelp,
  onCloseHelp,
  ...opts
}: OnboardingCoachProps) {
  const mark = selectCoachMark(state, dismissedHints, opts)
  return (
    <>
      {mark && (
        <aside
          className="n3d-coach"
          role="status"
          aria-live="polite"
          aria-label="Field guide hint"
          data-coach-id={mark.id}
        >
          <div className="n3d-coach__head">
            <span className="n3d-coach__kicker">FIELD GUIDE · {mark.step}/{mark.total}</span>
            <span className="n3d-coach__title">{mark.title}</span>
          </div>
          <p className="n3d-coach__body">{mark.message}</p>
          <div className="n3d-coach__actions">
            <Button size="sm" variant="ghost" onClick={() => onDismiss(mark.id)}>
              Got it
            </Button>
            {onOpenHelp && (
              <Button size="sm" variant="primary" onClick={onOpenHelp}>
                Controls
              </Button>
            )}
          </div>
        </aside>
      )}
      <ControlsHelpModal
        open={helpOpen}
        onClose={onCloseHelp ?? (() => {})}
        language={opts.language}
        bindings={opts.bindings}
        touch={opts.touch}
      />
    </>
  )
}
