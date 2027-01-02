# W27 integration — story host + dialogue

Owned: `src/ui2/story/**`. No shared files modified.

## Exports (`src/ui2/story/index.ts`)

`EndingHost`, `DialogueCard`, `selectEnding`, `selectEndingForStep`, `selectStoryProgress`, `selectDialogue`, `typewriterVisibleText`, `chapterForStep`, `stepFromState`, `nextChapter`, `clampChapter`, `isChapterNumber`, `CHAPTER_NUMBERS`, types `EndingVM`, `StoryProgressVM`, `DialogueVM`, `DialogueMessage`, `ChapterNumber`, `EndingHostProps`, `DialogueCardProps`.

## Wire into App / OverlayHost (orchestrator)

```tsx
import { EndingHost, DialogueCard, selectStoryProgress } from './story'

// Controlled chapter-ending card (mount when the story step completes):
{endingOpen && (
  <EndingHost
    storyStep={controller.state.story as StoryStep}
    onContinue={() => { setEndingOpen(false); controller.setUiOpen(false) }}
  />
)}

// Field dialogue; controller already exposes hud.message:
{hud.message && !endingOpen && (
  <DialogueCard
    message={hud.message}
    reducedMotion={settings.motion === 'off' || prefersReducedMotion}
    onDismiss={() => controller.dismissMessage()}
  />
)}
```

`selectStoryProgress(controller.state)` exposes the real `INTRO`, `FIRST_JOURNAL`,
chapter name/title and `objective(state)` for title/journal/objective surfaces.
`EndingHost` wraps the existing `src/ui2/menus/EndingCard` with live `CHAPTERS` /
`chapterText` data and an optional `overrides` prop.

## Shared change requested

None. If `DialogueCard` replaces the existing `MessageCard` in `HudRoot`, the
orchestrator should keep one visible dialogue surface at a time to avoid
duplicate `role="dialog"` announcements.
