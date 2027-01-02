# W16 — Mobile responsive CSS + media-query hook

## Exports (`src/ui2/mobile/index.ts`)
- `useMediaQuery(query, initial?)`, `getMediaMatch`, `MOBILE_QUERY`, `useMobileLayout`,
  `MobileLayoutFlags`
- CSS: `mobile.css` (orchestrator imports once; NOT auto-imported by the hook)

## Wire into `App.tsx` (orchestrator-owned)
```tsx
import './shell.css'
import './app/app.css'
import './mobile/mobile.css'

// Optional runtime flags (e.g. to reduce FX density or show TouchControls):
const { phone, coarsePointer, reducedMotion } = useMobileLayout()
```
Import `mobile.css` LAST among layout stylesheets so its `.n3d-app`-scoped
overrides win over `shell.css`, `app.css`, `hud.css`, `touch.css` and
`worldLabels.css`.

## Layout contract
- ≤900px: single-row compact top bar, center objective hidden, minimap 150px,
  dock icon-only, 44px icon targets, safe-area right/bottom.
- ≤600px: stacked top bar, minimap 122px, bottom-center prompt/message raised
  130px above the bottom edge so the left joystick + right Interact/Jump buttons
  never overlap HUD content.
- Honors `env(safe-area-inset-*)` and `prefers-reduced-motion`.

## Shared change requested
- `App.tsx` should import `mobile.css` after `app/app.css`.
- Optional: pass `reducedMotion` into the FX/Lighting rigs and `CameraRig`.
