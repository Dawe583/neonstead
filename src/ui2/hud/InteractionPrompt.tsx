import type { HudPromptVM } from '../hudViewModel'
import { Icon } from './primitives'

export interface InteractionPromptProps {
  prompt: HudPromptVM
  onInteract(): void
}

/** Bottom-center interaction pill: key cap + action label. A real button. */
export function InteractionPrompt({ prompt, onInteract }: InteractionPromptProps) {
  const keyHint = prompt.keyHint?.trim() || 'E'
  return (
    <button
      type="button"
      className="n3d-prompt n3d-h-prompt"
      onClick={onInteract}
      aria-label={`Interact: ${prompt.label}`}
      aria-keyshortcuts={keyHint}
      data-hud-prompt
    >
      <span className="n3d-prompt__key" aria-hidden="true">
        {keyHint}
      </span>
      <span className="n3d-prompt__label">{prompt.label}</span>
      <Icon name="arrow-right" className="n3d-h-prompt__arrow" />
    </button>
  )
}
