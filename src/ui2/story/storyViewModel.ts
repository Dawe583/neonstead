/**
 * W27 — Pure story / ending / dialogue view-model selectors.
 *
 * All narrative copy comes from the real `src/data/story.ts` tables
 * (`CHAPTERS`, `STORY_CHAPTER`, `INTRO`, `FIRST_JOURNAL`) via `chapterText`,
 * so the 2.5D client never forks story content.
 */
import {
  CHAPTERS,
  FIRST_JOURNAL,
  INTRO,
  STORY_CHAPTER,
  type Chapter,
  type StoryStep,
} from '../../data/story'
import { chapter, chapterText, objective, type State } from '../../systems/state'

export const CHAPTER_NUMBERS = [1, 2, 3, 4, 5] as const
export type ChapterNumber = typeof CHAPTER_NUMBERS[number]

export interface EndingVM {
  chapter: ChapterNumber
  name: string
  kicker: string
  title: string
  body: string
  unlocked: string
  nextLabel: string
}

export interface StoryProgressVM {
  chapter: ChapterNumber
  name: string
  title: string
  objective: string
  intro: string
  firstJournal: string
  isEpilogue: boolean
  step: StoryStep | null
}

export interface DialogueMessage {
  id: number
  speaker: string
  text: string
}

export interface DialogueVM extends DialogueMessage {
  visibleText: string
  done: boolean
}

export function isChapterNumber(value: number): value is ChapterNumber {
  return Number.isInteger(value) && value >= 1 && value <= CHAPTER_NUMBERS.length
}

export function clampChapter(value: number): ChapterNumber {
  if (!Number.isFinite(value)) return 1
  return Math.min(CHAPTER_NUMBERS.length, Math.max(1, Math.floor(value))) as ChapterNumber
}

/** Next chapter number, or null after the fifth (epilogue) chapter. */
export function nextChapter(value: number): ChapterNumber | null {
  const current = clampChapter(value)
  return current < CHAPTER_NUMBERS.length ? (current + 1) as ChapterNumber : null
}

export function chapterForStep(step: StoryStep): ChapterNumber {
  return STORY_CHAPTER[step]
}

export function stepFromState(s: State): StoryStep | null {
  return s.story in STORY_CHAPTER ? (s.story as unknown as StoryStep) : null
}

/** Build exact EndingCard props from `CHAPTERS` / `chapterText`. */
export function selectEnding(value: number): EndingVM {
  const num = clampChapter(value)
  const id = String(num) as unknown as Chapter
  return {
    chapter: num,
    name: chapterText(id, 'name'),
    kicker: `✦ Chapter ${CHAPTERS[id].number} complete`,
    title: chapterText(id, 'title'),
    body: chapterText(id, 'ending'),
    unlocked: chapterText(id, 'unlocked'),
    nextLabel: chapterText(id, 'next'),
  }
}

export function selectEndingForStep(step: StoryStep): EndingVM {
  return selectEnding(STORY_CHAPTER[step])
}

export function selectStoryProgress(s: State): StoryProgressVM {
  const num = clampChapter(chapter(s))
  const id = String(num) as unknown as Chapter
  return {
    chapter: num,
    name: chapterText(id, 'name'),
    title: chapterText(id, 'title'),
    objective: objective(s),
    intro: INTRO,
    firstJournal: FIRST_JOURNAL,
    isEpilogue: s.story === 'epilogue',
    step: stepFromState(s),
  }
}

/** Typewriter prefix for a dialogue message; reduced motion reveals at once. */
export function typewriterVisibleText(
  text: string,
  ticks: number,
  charsPerTick = 2,
  reducedMotion = false,
): string {
  if (reducedMotion) return text
  const safeTicks = Number.isFinite(ticks) ? Math.max(0, Math.floor(ticks)) : 0
  const step = Number.isFinite(charsPerTick) ? Math.max(1, Math.floor(charsPerTick)) : 1
  return text.slice(0, Math.min(text.length, safeTicks * step))
}

export function selectDialogue(
  message: DialogueMessage | null,
  ticks = 0,
  opts: { charsPerTick?: number; reducedMotion?: boolean } = {},
): DialogueVM | null {
  if (!message) return null
  const visibleText = typewriterVisibleText(
    message.text,
    ticks,
    opts.charsPerTick ?? 2,
    opts.reducedMotion ?? false,
  )
  return {
    ...message,
    visibleText,
    done: visibleText.length >= message.text.length,
  }
}
