import { STORY_CHAPTER, type StoryStep } from '../../data/story'
import { chapter, type State } from '../../systems/state'
import { EndingCard } from '../menus/EndingCard'
import { selectEnding, type EndingVM } from './storyViewModel'

export interface EndingHostProps {
  /** Explicit chapter number 1..5. */
  chapter?: number
  /** Resolve chapter from a real `STORY_CHAPTER` step. */
  storyStep?: StoryStep
  /** Resolve chapter from live `State` (`chapter(state)`). */
  state?: State
  /** Called by EndingCard's Continue button / Esc. */
  onContinue: () => void
  /** Optional overrides on top of the real story copy. */
  overrides?: Partial<Pick<EndingVM, 'kicker' | 'title' | 'body' | 'unlocked' | 'nextLabel'>>
}

/**
 * Controlled host for Wave 1's `EndingCard`. The caller decides when to mount
 * it and owns `onContinue`; all narrative fields come from `CHAPTERS` /
 * `chapterText` via `selectEnding`.
 */
export function EndingHost({ chapter: chapterNum, storyStep, state, onContinue, overrides }: EndingHostProps) {
  const resolved = storyStep
    ? STORY_CHAPTER[storyStep]
    : chapterNum ?? (state ? chapter(state) : 1)
  const vm = selectEnding(resolved)
  return (
    <EndingCard
      chapter={vm.chapter}
      title={overrides?.title ?? vm.title}
      body={overrides?.body ?? vm.body}
      unlocked={overrides?.unlocked ?? vm.unlocked}
      nextLabel={overrides?.nextLabel ?? vm.nextLabel}
      kicker={overrides?.kicker ?? vm.kicker}
      onContinue={onContinue}
    />
  )
}
