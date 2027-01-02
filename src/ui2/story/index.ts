import './story.css'

export { EndingHost, type EndingHostProps } from './EndingHost'
export { DialogueCard, type DialogueCardProps } from './DialogueCard'
export {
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
  type ChapterNumber,
  type DialogueMessage,
  type DialogueVM,
  type EndingVM,
  type StoryProgressVM,
} from './storyViewModel'
