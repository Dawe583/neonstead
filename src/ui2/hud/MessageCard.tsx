import { useEffect, useState } from 'react'
import { VisuallyHidden } from '../components'
import type { HudMessageVM } from '../hudViewModel'
import { Button, Icon, Panel } from './primitives'

export interface MessageCardProps {
  message: HudMessageVM
  onDismiss(): void
  /** Reveal the text one character at a time. Defaults to true; reduced-motion shows all. */
  typewriter?: boolean
  /** Characters appended per tick. */
  charsPerTick?: number
  /** Tick interval in milliseconds (the legacy Phaser HUD revealed ~1 char / 16ms). */
  tickMs?: number
}

/** Reactive reduced-motion flag; safe in non-DOM test environments. */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduced
}

/**
 * Dialogue / field-message card.
 *
 * The typewriter is visual-only: the complete text is always present for
 * assistive technology (visually-hidden mirror), so screen readers and tests
 * see the full message immediately.
 */
export function MessageCard({
  message,
  onDismiss,
  typewriter = true,
  charsPerTick = 1,
  tickMs = 18,
}: MessageCardProps) {
  const reducedMotion = usePrefersReducedMotion()
  const animate = typewriter && !reducedMotion
  const fullText = message.text
  const [count, setCount] = useState<number>(() => (animate ? 0 : fullText.length))
  const done = count >= fullText.length

  // Restart the reveal for a new message. The parent also keys this component
  // by message id, but the effect keeps direct usage correct too.
  useEffect(() => {
    setCount(animate ? 0 : fullText.length)
  }, [message.id, fullText, animate])

  useEffect(() => {
    if (!animate || done) return
    const id = window.setInterval(() => {
      setCount(current => Math.min(fullText.length, current + charsPerTick))
    }, tickMs)
    return () => window.clearInterval(id)
  }, [animate, done, fullText.length, charsPerTick, tickMs])

  const speakerId = `n3d-h-msg-speaker-${message.id}`
  const textId = `n3d-h-msg-text-${message.id}`

  return (
    <Panel
      className="n3d-message n3d-h-message"
      role="dialog"
      aria-modal="false"
      aria-labelledby={speakerId}
      aria-describedby={textId}
      aria-live="polite"
      data-hud-message={message.id}
    >
      <div className="n3d-message__speaker" id={speakerId}>
        {message.speaker}
      </div>
      <p className="n3d-message__text" id={textId}>
        {animate ? (
          <>
            <span aria-hidden="true">
              {fullText.slice(0, count)}
              {!done && <span className="n3d-h-caret" aria-hidden="true" />}
            </span>
            <VisuallyHidden>{fullText}</VisuallyHidden>
          </>
        ) : (
          fullText
        )}
      </p>
      <div className="n3d-message__hint">Press Esc to dismiss</div>
      <Button
        variant="icon"
        className="n3d-h-message__close"
        onClick={onDismiss}
        aria-label="Dismiss message"
        title="Dismiss (Esc)"
        data-hud-message-close
      >
        <Icon name="close" />
      </Button>
    </Panel>
  )
}
