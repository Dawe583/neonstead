import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { Button } from '../components'
import { selectDialogue, type DialogueMessage } from './storyViewModel'

export interface DialogueCardProps {
  message: DialogueMessage
  onDismiss?: () => void
  /** Milliseconds between typewriter ticks. */
  tickMs?: number
  /** Characters revealed per tick. */
  charsPerTick?: number
  /** Reveal the whole message immediately (reduced motion). */
  reducedMotion?: boolean
}

/**
 * Field dialogue card with a typewriter reveal. The full message stays in the
 * DOM for screen readers (`VisuallyHidden`-style mirror) while the animated
 * prefix is `aria-hidden`, so assistive tech never waits on animation.
 */
export function DialogueCard({
  message,
  onDismiss,
  tickMs = 32,
  charsPerTick = 2,
  reducedMotion = false,
}: DialogueCardProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const speakerId = `n3d-dlg-speaker-${uid}`
  const [ticks, setTicks] = useState(0)
  const vm = selectDialogue(message, ticks, { charsPerTick, reducedMotion })!
  const done = vm.done

  useEffect(() => {
    setTicks(0)
  }, [message.id, message.text])

  useEffect(() => {
    if (done || reducedMotion) return
    const id = window.setInterval(() => setTicks(t => t + 1), tickMs)
    return () => window.clearInterval(id)
  }, [done, reducedMotion, tickMs, message.id, message.text])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape' && onDismiss) {
      event.stopPropagation()
      onDismiss()
    }
  }

  return (
    <section
      className="n3d-dlg"
      role="dialog"
      aria-live="polite"
      aria-labelledby={speakerId}
      onKeyDown={onKeyDown}
      data-dialogue-id={message.id}
    >
      <header className="n3d-dlg__head">
        <span id={speakerId} className="n3d-dlg__speaker">{message.speaker}</span>
        {onDismiss && (
          <Button size="sm" variant="ghost" aria-label="Dismiss message" onClick={onDismiss}>
            Dismiss
          </Button>
        )}
      </header>
      <p className="n3d-dlg__text">
        <span className="n3d-dlg__sr">{message.text}</span>
        <span aria-hidden="true" className="n3d-dlg__visible">
          {vm.visibleText}
          {!done && <span className="n3d-dlg__caret" aria-hidden="true" />}
        </span>
      </p>
    </section>
  )
}
