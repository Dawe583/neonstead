/**
 * KeyboardEvent.code -> game action runtime for the 3D client.
 *
 * The simulation's persisted bindings are key NAMES (`'W'`, `'SPACE'`, `'UP'`,
 * …) from `systems/input`. Browsers deliver physical `KeyboardEvent.code`
 * values (`'KeyW'`, `'Space'`, `'ArrowUp'`, …). This module bridges the two
 * and preserves the old `ColonyScene.gameKeys()` rule: arrows are movement
 * shortcuts only while no binding claims their code.
 */
import type { Settings } from '../../systems/settings'
import {
  defaultBindings,
  inputActions,
  keyCode,
  parseBindings,
  rebindAction,
  type InputAction,
  type InputBindings,
} from '../../systems/input'

export type ArrowAxis = 'arrowX' | 'arrowY'
export type MappedAction = InputAction | ArrowAxis
export type ArrowDirection = { axis: ArrowAxis; sign: -1 | 1 }
export type CaptureBindingResult = {
  ok: boolean
  bindings: InputBindings
  conflict?: InputAction
  reason?: 'invalid' | 'reserved' | 'unchanged'
}

/** Unclaimed arrow keys contribute to a movement axis; their sign comes from the code. */
export const ARROW_AXES: Readonly<Record<string, ArrowAxis>> = {
  ArrowUp: 'arrowY',
  ArrowDown: 'arrowY',
  ArrowLeft: 'arrowX',
  ArrowRight: 'arrowX',
}

/** Keys reserved for browser/UI navigation; never claimable by a game action. */
export const RESERVED_KEYS: ReadonlySet<string> = new Set(['ESCAPE', 'TAB'])

const CODE_TO_NAME: Readonly<Record<string, string>> = {
  Space: 'SPACE',
  Enter: 'ENTER',
  NumpadEnter: 'ENTER',
  Tab: 'TAB',
  ShiftLeft: 'SHIFT',
  ShiftRight: 'SHIFT',
  ControlLeft: 'CONTROL',
  ControlRight: 'CONTROL',
  AltLeft: 'ALT',
  AltRight: 'ALT',
  Escape: 'ESCAPE',
  ArrowUp: 'UP',
  ArrowLeft: 'LEFT',
  ArrowDown: 'DOWN',
  ArrowRight: 'RIGHT',
}

/** Translate a persisted binding name into every KeyboardEvent.code that produces it. */
export function codesForKey(name: string): string[] {
  if (!name || keyCode(name) === 0) return []
  const upper = name.toUpperCase()
  if (/^[A-Z]$/.test(upper)) return [`Key${upper}`]
  if (/^\d$/.test(upper)) return [`Digit${upper}`]
  const codes = Object.entries(CODE_TO_NAME)
    .filter(([, value]) => value === upper)
    .map(([code]) => code)
  return codes
}

/** Translate a KeyboardEvent.code (or a bare binding name) into a binding name. */
export function codeToKeyName(code: string): string | undefined {
  if (typeof code !== 'string' || !code) return undefined
  if (/^Key[A-Z]$/.test(code)) return code.slice(3)
  if (/^Digit\d$/.test(code)) return code.slice(5)
  if (/^Numpad\d$/.test(code)) return code.slice(6)
  if (CODE_TO_NAME[code]) return CODE_TO_NAME[code]
  if (keyCode(code) !== 0) return code.toUpperCase()
  return undefined
}

/**
 * Sanitize saved bindings: valid, unique key names stay; anything invalid,
 * duplicated, missing or non-object falls back to the shipped defaults.
 * Pure and deterministic; never mutates its input.
 */
export function defaultBindingsSafe(saved?: unknown): InputBindings {
  try {
    return saved && typeof saved === 'object' ? parseBindings(saved) : { ...defaultBindings }
  } catch {
    return { ...defaultBindings }
  }
}

/**
 * Build the full KeyboardEvent.code -> action table for a bindings record.
 * Configured bindings win first; unclaimed arrows are added as `'arrowX'` /
 * `'arrowY'` movement shortcuts. Claiming an arrow disables its shortcut so
 * a rebound arrow never also moves the player.
 */
export function buildActionMap(bindings: InputBindings | Pick<Settings, 'bindings'>): Map<string, MappedAction> {
  const source = 'bindings' in bindings && typeof bindings.bindings === 'object'
    ? bindings.bindings
    : bindings as InputBindings
  const safe = defaultBindingsSafe(source)
  const map = new Map<string, MappedAction>()
  for (const action of inputActions) {
    for (const code of codesForKey(safe[action])) {
      if (!map.has(code)) map.set(code, action)
    }
  }
  for (const [code, axis] of Object.entries(ARROW_AXES)) {
    if (!map.has(code)) map.set(code, axis)
  }
  return map
}

/** Resolve one KeyboardEvent.code against the current bindings. */
export function resolveInput(code: string, bindings: InputBindings | Pick<Settings, 'bindings'>): MappedAction | undefined {
  return buildActionMap(bindings).get(code)
}

/** Axis + sign of an arrow code (`ArrowUp` is screen-up, i.e. positive iy). */
export function arrowDirection(code: string): ArrowDirection | undefined {
  switch (code) {
    case 'ArrowLeft': return { axis: 'arrowX', sign: -1 }
    case 'ArrowRight': return { axis: 'arrowX', sign: 1 }
    case 'ArrowUp': return { axis: 'arrowY', sign: 1 }
    case 'ArrowDown': return { axis: 'arrowY', sign: -1 }
    default: return undefined
  }
}

/**
 * Virtual touch control fallbacks (W15 TouchControls emits these three
 * channels directly, independent of any key rebinding).
 */
export const TOUCH_ACTION_FALLBACKS = Object.freeze({
  move: 'arrows',
  interact: 'action',
  jump: 'jump',
} as const)

/** Reduce held KeyboardEvent.code values to screen-space movement axes. */
export function inputAxes(heldCodes: Iterable<string>, bindings: InputBindings | Pick<Settings, 'bindings'>): { ix: number; iy: number } {
  const map = buildActionMap(bindings)
  let ix = 0
  let iy = 0
  for (const code of heldCodes) {
    const action = map.get(code)
    if (action === 'right') ix += 1
    else if (action === 'left') ix -= 1
    else if (action === 'up') iy += 1
    else if (action === 'down') iy -= 1
    else if (action === 'arrowX' || action === 'arrowY') {
      const dir = arrowDirection(code)
      if (dir?.axis === 'arrowX') ix += dir.sign
      else if (dir?.axis === 'arrowY') iy += dir.sign
    }
  }
  return { ix: Math.max(-1, Math.min(1, ix)), iy: Math.max(-1, Math.min(1, iy)) }
}

/**
 * Validate and apply a captured key (KeyboardEvent.code or binding name).
 * Invalid codes and reserved UI keys are rejected without changing bindings;
 * a collision reassigns the displaced action to a free key (via `rebindAction`)
 * and reports it as `conflict`, matching the L20 settings panel's behavior.
 */
export function captureBinding(
  current: InputBindings,
  action: InputAction,
  code: string,
): CaptureBindingResult {
  const safe = defaultBindingsSafe(current)
  const key = codeToKeyName(code)
  if (!key || codesForKey(key).length === 0) {
    return { ok: false, bindings: safe, reason: 'invalid' }
  }
  if (RESERVED_KEYS.has(key)) {
    return { ok: false, bindings: safe, reason: 'reserved' }
  }
  if (safe[action] === key) {
    return { ok: false, bindings: safe, reason: 'unchanged' }
  }
  const conflict = inputActions.find(candidate => candidate !== action && safe[candidate] === key)
  const bindings = rebindAction(safe, action, key)
  return conflict ? { ok: true, bindings, conflict } : { ok: true, bindings }
}
