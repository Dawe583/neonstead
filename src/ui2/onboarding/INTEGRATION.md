# W26 integration — onboarding + controls help

Owned: `src/ui2/onboarding/**`. No shared files modified.

## Exports (`src/ui2/onboarding/index.ts`)

`OnboardingCoach`, `ControlsHelpModal`, `selectCoachMark`, `selectControlRows`, `dismissCoachMark`, `isFirstRun`, `coachMarkTitle`, `COACH_MARK_ORDER`, types `CoachMarkVM`, `CoachMarkOptions`, `ControlRowVM`, `OnboardingCoachProps`, `ControlsHelpModalProps`, `HintId`.

## Wire into App.tsx (orchestrator)

```tsx
import { useState } from 'react'
import { OnboardingCoach, dismissCoachMark } from './onboarding'
import { loadSettings } from '../systems/settings'

const [dismissed, setDismissed] = useState<string[]>([])
const [helpOpen, setHelpOpen] = useState(false)
const settings = loadSettings()
// inside <div className="n3d-app">, after HudRoot:
<OnboardingCoach
  state={controller.state}
  dismissedHints={dismissed}
  bindings={settings.bindings}
  touch={isTouchDevice}
  helpOpen={helpOpen}
  onOpenHelp={() => setHelpOpen(true)}
  onCloseHelp={() => setHelpOpen(false)}
  onDismiss={id => setDismissed(prev => dismissCoachMark(prev, id as HintId))}
/>
```

Dismissal is runtime-only (no save-schema change). Set `controller.setUiOpen(helpOpen || ...)` while the help modal is open to freeze the simulation, matching the existing overlay gate.

## Shared change requested

None. Hints copy and state machine come unchanged from `src/systems/hints.ts` and `src/systems/i18n.ts`.
