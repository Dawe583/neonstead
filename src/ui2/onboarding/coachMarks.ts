/**
 * W26 — Pure first-run coach-mark view model.
 *
 * Reuses `systems/hints` (the shipped game's contextual hint state machine)
 * and `systems/i18n` copy, with remapped binding labels from `systems/input`.
 */
import { activeHint, hintMessage, hintIds, movementComplete, type HintId } from '../../systems/hints'
import { translate, type Language } from '../../systems/i18n'
import { bindingLabel, defaultBindings, type InputBindings } from '../../systems/input'
import type { State } from '../../systems/state'

export { hintIds }
export type { HintId }

export const COACH_MARK_ORDER: readonly HintId[] = hintIds

const TITLES: Record<HintId, string> = {
  move: 'Move through Ember Flats',
  interact: 'Use the nearby action',
  quickUse: 'Field supplies',
  menu: 'Menu and settings',
  fastTravel: 'Relay fast travel',
  decorate: 'Place a decoration',
}

export interface CoachMarkVM {
  id: HintId
  title: string
  movementComplete: boolean
  message: string
  step: number
  total: number
  touch: boolean
}

export interface CoachMarkOptions {
  language?: Language
  bindings?: InputBindings
  touch?: boolean
}

export interface ControlRowVM {
  id: string
  label: string
  keys: string
  detail: string
}

export function coachMarkTitle(id: HintId): string {
  return TITLES[id]
}

/** Contextual first-run hint for the current State, or null once dismissed. */
export function selectCoachMark(
  s: State,
  dismissedHints: readonly string[],
  opts: CoachMarkOptions = {},
): CoachMarkVM | null {
  const id = activeHint(s, dismissedHints)
  if (!id) return null
  const language: Language = opts.language ?? 'en'
  const bindings = opts.bindings ?? defaultBindings
  const touch = opts.touch ?? false
  return {
    id,
    title: TITLES[id],
    movementComplete: movementComplete(s),
    message: hintMessage(id, language, bindings, touch),
    step: COACH_MARK_ORDER.indexOf(id) + 1,
    total: COACH_MARK_ORDER.length,
    touch,
  }
}

/** All controls shown by the dismissible help modal, including touch guidance. */
export function selectControlRows(opts: CoachMarkOptions = {}): ControlRowVM[] {
  const language: Language = opts.language ?? 'en'
  const bindings = opts.bindings ?? defaultBindings
  const key = (action: keyof InputBindings) => bindingLabel(bindings[action])
  return [
    {
      id: 'move',
      label: 'Walk',
      keys: `${key('up')}/${key('left')}/${key('down')}/${key('right')} or arrow keys`,
      detail: translate(language, 'touch.move'),
    },
    { id: 'jump', label: 'Jump', keys: key('jump'), detail: 'Hop over low obstacles.' },
    { id: 'interact', label: 'Interact', keys: key('action'), detail: 'Talk, salvage, build or enter.' },
    { id: 'quickUse', label: 'Quick use', keys: `${key('food')} / ${key('meal')}`, detail: 'Eat a crop or share a meal.' },
    { id: 'menu', label: 'Menu', keys: key('menu'), detail: 'Pause, settings and saves.' },
    { id: 'photo', label: 'Photo mode', keys: 'F8', detail: 'Frame the colony without HUD clutter.' },
    { id: 'help', label: 'Interface', keys: 'H', detail: 'Hide or show the compact panels.' },
    { id: 'touch', label: 'Touch', keys: 'Drag / tap', detail: translate(language, 'touch.controls') },
  ]
}

/** Immutable dismissal append; avoids duplicate ids. */
export function dismissCoachMark(dismissed: readonly string[], id: HintId): string[] {
  return dismissed.includes(id) ? [...dismissed] : [...dismissed, id]
}

/** True only before the player has completed the opening movement milestone. */
export function isFirstRun(s: State, dismissedHints: readonly string[]): boolean {
  return !movementComplete(s) && !dismissedHints.includes('move')
}
