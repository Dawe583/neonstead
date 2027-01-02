import { describe, expect, it } from 'vitest'
import { CHAPTERS, FIRST_JOURNAL, INTRO, STORY_CHAPTER, type StoryStep } from '../../data/story'
import { chapterText, newState } from '../../systems/state'
import {
  CHAPTER_NUMBERS,
  chapterForStep,
  clampChapter,
  isChapterNumber,
  nextChapter,
  selectDialogue,
  selectEnding,
  selectEndingForStep,
  selectStoryProgress,
  stepFromState,
  typewriterVisibleText,
} from './storyViewModel'

describe('storyViewModel', () => {
  it('derives every ending from real CHAPTERS / chapterText', () => {
    for (const num of CHAPTER_NUMBERS) {
      const id = String(num) as unknown as keyof typeof CHAPTERS
      const vm = selectEnding(num)
      expect(vm.chapter).toBe(num)
      expect(vm.title).toBe(CHAPTERS[id].title)
      expect(vm.title).toBe(chapterText(id, 'title'))
      expect(vm.body).toBe(CHAPTERS[id].ending)
      expect(vm.body).toBe(chapterText(id, 'ending'))
      expect(vm.unlocked).toBe(CHAPTERS[id].unlocked)
      expect(vm.unlocked).toBe(chapterText(id, 'unlocked'))
      expect(vm.nextLabel).toBe(CHAPTERS[id].next)
      expect(vm.kicker).toContain(CHAPTERS[id].number)
    }
  })

  it('resolves chapters from story steps and clamps invalid numbers', () => {
    expect(chapterForStep('arkOpen')).toBe(5)
    expect(selectEndingForStep('landing').chapter).toBe(1)
    expect(clampChapter(0)).toBe(1)
    expect(clampChapter(99)).toBe(5)
    expect(clampChapter(Number.NaN)).toBe(1)
    expect(isChapterNumber(3)).toBe(true)
    expect(isChapterNumber(6)).toBe(false)
    expect(nextChapter(1)).toBe(2)
    expect(nextChapter(5)).toBeNull()
  })

  it('reads intro, first journal, chapter and objective from State', () => {
    const s = newState()
    const vm = selectStoryProgress(s)
    expect(vm.chapter).toBe(1)
    expect(vm.name).toBe(CHAPTERS[1].name)
    expect(vm.title).toBe(CHAPTERS[1].title)
    expect(vm.intro).toBe(INTRO)
    expect(vm.firstJournal).toBe(FIRST_JOURNAL)
    expect(vm.objective).toMatch(/Kael/)
    expect(vm.step).toBe('landing')
    expect(vm.isEpilogue).toBe(false)

    s.story = 'epilogue'
    const epilogue = selectStoryProgress(s)
    expect(epilogue.chapter).toBe(5)
    expect(epilogue.isEpilogue).toBe(true)
    expect(epilogue.step).toBe('epilogue')
    expect(STORY_CHAPTER[epilogue.step!]).toBe(5)
  })

  it('handles legacy story steps absent from STORY_CHAPTER', () => {
    const s = newState()
    ;(s as { story: string }).story = 'freeroam'
    expect(stepFromState(s)).toBeNull()
    expect(selectStoryProgress(s).chapter).toBe(1)
  })

  it('drives typewriter prefixes and reduced-motion bypass', () => {
    const message = { id: 7, speaker: 'Kael Vance', text: 'The condenser is failing.' }
    expect(selectDialogue(message, 0)!.visibleText).toBe('')
    expect(selectDialogue(message, 3, { charsPerTick: 2 })!.visibleText).toBe('The co')
    expect(selectDialogue(message, 3, { charsPerTick: 2 })!.done).toBe(false)
    expect(selectDialogue(message, 100, { charsPerTick: 2 })!.done).toBe(true)
    expect(selectDialogue(message, 0, { reducedMotion: true })!.visibleText).toBe(message.text)
    expect(typewriterVisibleText('abc', -5, 2)).toBe('')
    expect(selectDialogue(null)).toBeNull()
  })
})
