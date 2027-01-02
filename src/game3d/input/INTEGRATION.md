# W11 — Keybinding runtime integration

Exports (`src/game3d/input/actionMap.ts`):
- `buildActionMap(bindings | settings)`, `resolveInput(code, bindings | settings)`,
  `inputAxes(heldCodes, bindings | settings)`, `arrowDirection(code)`
- `codesForKey(name)`, `codeToKeyName(code)`, `defaultBindingsSafe(saved)`, `captureBinding(current, action, code)`
- `ARROW_AXES`, `RESERVED_KEYS`, `TOUCH_ACTION_FALLBACKS`
- types `ArrowAxis`, `MappedAction`, `ArrowDirection`, `CaptureBindingResult`

Wire in `GameController3D` / `SettingsPanel`:
```ts
import { buildActionMap, inputAxes, captureBinding } from './input/actionMap'
import { loadSettings } from '../systems/settings'

// keydown/keyup maintain a Set<string> of KeyboardEvent.code
const axes = inputAxes(heldCodes, loadSettings()) // -> { ix, iy }
const action = buildActionMap(loadSettings()).get(event.code)
// 'up' | 'left' | 'down' | 'right' -> movement; 'jump' -> locomotion; 'action' -> interact;
// 'food' | 'meal' -> quick use; 'menu' -> pause; 'arrowX' | 'arrowY' -> arrow fallback axes.
// remap: captureBinding(loadSettings().bindings, action, event.code) -> { ok, bindings, conflict }
```
Esc/Tab are reserved; collisions displace the previous owner to a free key via `rebindAction`.
Touch controls (W15) emit move/interact/jump directly (`TOUCH_ACTION_FALLBACKS`).

Shared changes requested: none.
