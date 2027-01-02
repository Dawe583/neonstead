# W15 — Touch controls

## Exports (`src/ui2/touch/index.ts`)
- `TouchControls`, `TouchControlsProps` (`onMove(x,y)`, `onInteract`, `onJump`, `enabled`, `forceVisible`)
- `joystickVector`, `clampToCircle`, `TOUCH_DEFAULTS`, `createActivePointer`,
  `claimActivePointer`, `isActivePointer`, `releaseActivePointer`,
  `clearActivePointer`, `zeroVector` + `Point`, `Vector2`, `ActivePointerState`
- CSS: `touch.css` (imported by `TouchControls.tsx`)

## Wire into `App.tsx` (orchestrator-owned)
```tsx
import { TouchControls } from './ui2/touch'
import { screenMoveToGround } from './render3d/coords'

const handleTouchMove = useCallback((x: number, y: number) => {
  const dir = screenMoveToGround(x, y)
  controller.setTouchMove(dir.x, dir.z) // or feed GameController3D.inputRef
}, [controller])

{entered && overlay === null && (
  <TouchControls
    onMove={handleTouchMove}
    onInteract={() => controller.interact()}
    onJump={() => controller.jump()}
    enabled={overlay === null}
  />
)}
```
Mount as a direct child of `.n3d-app`; `z-index: 26` sits above HUD (20) and
minimap rail (22), below modal overlays. Auto-detects coarse pointers /
`maxTouchPoints`; first touch also activates controls on hybrid devices.

## Shared change requested
- `GameController3D` needs a touch-move input slot plus `jump()` (delegating to
  `src/systems/jump` via W06's `createLocomotion`) so `onMove` drives the same
  movement path as WASD (`screenMoveToGround`) and `onJump` triggers a jump.
