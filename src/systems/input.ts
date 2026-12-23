export const inputActions = ['up', 'left', 'down', 'right', 'jump', 'action', 'food', 'meal', 'menu'] as const
export type InputAction = typeof inputActions[number]
export type InputBindings = Record<InputAction, string>

export const defaultBindings: InputBindings = { up: 'W', left: 'A', down: 'S', right: 'D', jump: 'SPACE', action: 'E', food: '4', meal: '5', menu: 'ESCAPE' }

const KEYCODES: Record<string, number> = {
  SPACE: 32, ENTER: 13, TAB: 9, SHIFT: 16, CONTROL: 17, ALT: 18, ESCAPE: 27,
  UP: 38, LEFT: 37, DOWN: 40, RIGHT: 39,
}
for (let i = 0; i < 26; i++) KEYCODES[String.fromCharCode(65 + i)] = 65 + i
for (let i = 0; i <= 9; i++) KEYCODES[String(i)] = 48 + i

const FALLBACK_KEYS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('')

function validKey(value: unknown) {
  return typeof value === 'string' && KEYCODES[value.toUpperCase()] !== undefined ? value.toUpperCase() : undefined
}

function freeKey(preferred: string, used: Set<string>) {
  if (!used.has(preferred)) return preferred
  return FALLBACK_KEYS.find(key => !used.has(key)) ?? preferred
}

export function parseBindings(raw: unknown): InputBindings {
  const source = raw && typeof raw === 'object' ? raw as Partial<Record<InputAction, unknown>> : {}
  const custom = new Map<InputAction, string>()
  for (const action of inputActions) {
    const key = validKey(source[action])
    if (key && !custom.has(action) && ![...custom.values()].includes(key)) custom.set(action, key)
  }
  const used = new Set<string>()
  const parsed = {} as InputBindings
  for (const [action, key] of custom) {
    parsed[action] = key
    used.add(key)
  }
  for (const action of inputActions) {
    if (parsed[action]) continue
    parsed[action] = freeKey(defaultBindings[action], used)
    used.add(parsed[action])
  }
  return parsed
}

export function rebindAction(bindings: InputBindings, action: InputAction, key: string): InputBindings {
  const normalized = validKey(key)
  if (!normalized) return { ...bindings }
  const next = { ...bindings, [action]: normalized }
  const displaced = inputActions.find(candidate => candidate !== action && next[candidate] === normalized)
  if (!displaced) return next
  const used = new Set(inputActions.filter(candidate => candidate !== displaced).map(candidate => next[candidate]))
  next[displaced] = freeKey(defaultBindings[displaced], used)
  return next
}

export function keyCode(name: string) {
  return KEYCODES[name] ?? KEYCODES[name.toUpperCase()] ?? 0
}

export function normalizeKeyEvent(event: KeyboardEvent) {
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3)
  if (/^Digit\d$/.test(event.code)) return event.code.slice(5)
  return { Space: 'SPACE', Enter: 'ENTER', Tab: 'TAB', ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', ControlLeft: 'CONTROL', ControlRight: 'CONTROL', AltLeft: 'ALT', AltRight: 'ALT', ArrowUp: 'UP', ArrowLeft: 'LEFT', ArrowDown: 'DOWN', ArrowRight: 'RIGHT', Escape: 'ESCAPE' }[event.code]
}

export function bindingLabel(name: string) {
  return { SPACE: 'Space', ENTER: 'Enter', TAB: 'Tab', SHIFT: 'Shift', CONTROL: 'Ctrl', ALT: 'Alt', UP: '↑', LEFT: '←', DOWN: '↓', RIGHT: '→', ESCAPE: 'Esc' }[name] ?? name
}
