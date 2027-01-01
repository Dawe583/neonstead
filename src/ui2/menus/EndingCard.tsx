import { Button, Modal } from './controls'

export interface EndingCardProps {
  /** Chapter number 1..5 (rendered zero-padded in the kicker). */
  chapter: number
  /** Chapter title, e.g. "Somebody heard us." */
  title: string
  /** Ending narrative paragraph. */
  body: string
  /** "What changed" / unlocked summary paragraph. */
  unlocked: string
  /** Primary button label; defaults to "Continue". */
  nextLabel?: string
  /** Override the kicker; defaults to "✦ CHAPTER 0N COMPLETE" (zero-padded). */
  kicker?: string
  /** Override the unlocked heading; defaults to "What changed". */
  unlockedHeading?: string
  onContinue: () => void
}

function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value) || 0)).padStart(2, '0')
}

export function EndingCard({
  chapter,
  title,
  body,
  unlocked,
  nextLabel = 'Continue',
  kicker,
  unlockedHeading = 'What changed',
  onContinue,
}: EndingCardProps) {
  const chapterLabel = pad2(chapter)
  return (
    <Modal
      onClose={onContinue}
      label={`Chapter ${chapterLabel} complete`}
      dialogClassName="n3d-m-ending"
      closeOnBackdrop={false}
    >
      <div className="n3d-m-ending__scroll">
        <p className="n3d-m-ending__kicker">{kicker ?? `✦ Chapter ${chapterLabel} complete`}</p>
        <h2 className="n3d-m-ending__title">{title}</h2>
        <p className="n3d-m-ending__body">{body}</p>

        <section className="n3d-m-ending__unlocked">
          <h3 className="n3d-m-ending__unlocked-title">{unlockedHeading}</h3>
          <p className="n3d-m-ending__unlocked-body">{unlocked}</p>
        </section>
      </div>

      <div className="n3d-m-ending__actions">
        <Button variant="primary" size="lg" block onClick={onContinue} data-autofocus>
          {nextLabel}
          <span aria-hidden="true">→</span>
        </Button>
      </div>
    </Modal>
  )
}
