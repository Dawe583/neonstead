import type { HudViewModel } from '../hudViewModel'
import { ControlsHint } from './ControlsHint'
import { InteractionPrompt } from './InteractionPrompt'
import { MessageCard } from './MessageCard'
import { Toast } from './Toast'
import { TopBar } from './TopBar'
import { VitalsStack } from './VitalsStack'
import { promptVisible } from './hudLogic'
import './hud.css'

export interface HudRootProps {
  hud: HudViewModel
  /** Primary interaction (E / prompt pill click). */
  onInteract(): void
  /** Dismiss the current dialogue/message card (Esc / close button). */
  onDismissMessage(): void
  /** Open the field/system menu (hamburger button). */
  onMenu(): void
  /** Optional photo-mode toggle; the button only renders when supplied. */
  onTogglePhoto?(): void
  /** Optional HUD visibility toggle; the button only renders when supplied. */
  onToggleHud?(): void
}

/**
 * Full gameplay HUD overlay.
 *
 * Layout regions mirror the original inline HUD in `src/ui2/App.tsx`:
 * top 3-column grid, bottom-left vitals, bottom-center message + prompt,
 * bottom-right control hints. Render as a sibling of the `.n3d-world` mount
 * inside `.n3d-app`; the global `.n3d-hud` / `.n3d-*` classes come from
 * `src/ui2/shell.css` (already imported by App).
 */
export function HudRoot({
  hud,
  onInteract,
  onDismissMessage,
  onMenu,
  onTogglePhoto,
  onToggleHud,
}: HudRootProps) {
  return (
    <div className="n3d-hud n3d-h-root" data-hud-root>
      <TopBar
        hud={hud}
        onMenu={onMenu}
        onTogglePhoto={onTogglePhoto}
        onToggleHud={onToggleHud}
      />

      <Toast toast={hud.toast} />

      <VitalsStack hud={hud} />

      <div className="n3d-bottom n3d-h-bottom" data-hud-region="center-bottom">
        {hud.message && (
          <MessageCard
            key={hud.message.id}
            message={hud.message}
            onDismiss={onDismissMessage}
          />
        )}
        {promptVisible(hud) && (
          <InteractionPrompt prompt={hud.prompt} onInteract={onInteract} />
        )}
      </div>

      <ControlsHint />
    </div>
  )
}
