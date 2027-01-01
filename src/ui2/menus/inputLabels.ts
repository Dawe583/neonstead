import type { InputAction } from '../../systems/input'

/**
 * English action labels mirroring systems/i18n.ts keys `input.*`.
 * The new React client is English-first (same as the current App.tsx); if the
 * orchestrator wires i18n later, replace this map with translate() calls.
 */
export const ACTION_LABELS: Record<InputAction, string> = {
  up: 'Move up',
  left: 'Move left',
  down: 'Move down',
  right: 'Move right',
  jump: 'Jump',
  action: 'Interact',
  food: 'Eat Lumenleaf',
  meal: 'Share meal',
  menu: 'Menu / back',
}
