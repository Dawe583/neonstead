# W14 — Projected world labels

## Exports (`src/ui2/world-labels/index.ts`)
- `WorldLabels`, `WorldLabelsProps`
- `deriveMarkers`, `objectiveLabelFor`, `MarkerInput`, `MarkerTarget`
- `projectToScreen`, `projectPxMarker`, `markerWorldPosition`, `layoutWorldLabels`,
  `CameraLike`, `ViewportSize`, `WorldPosition`, `ScreenPoint`, `ProjectedLabel`
- re-export of the `WorldMarker` type from `render3d/contracts`

## Wire into `App.tsx` (orchestrator-owned)
```tsx
import { WorldLabels, deriveMarkers } from './ui2/world-labels'
import { currentTarget } from './systems/state'

const markers = useMemo(
  () => deriveMarkers({ hud, state: controller.state, target: currentTarget(controller.state) }),
  [hud, controller],
)

{entered && (
  <WorldLabels
    markers={markers}
    getCamera={() => engineRef.current?.camera ?? null}
    onInteract={() => controller.interact()}
  />
)}
```
Mount as a sibling of `.n3d-world` inside `.n3d-app`. The layer is `z-index: 19`
(above the world, below HUD/overlays/rail), click-through except for the
interactive `E` prompt tag. Import order: `shell.css` → `hud.css` →
`worldLabels.css` (or let `WorldLabels.tsx` import its own CSS as written).

## Shared change requested
- `App.tsx` must pass `getCamera` because `engineRef` is created in an effect;
  `WorldLabels` polls at ~20 Hz via `requestAnimationFrame`-free `setInterval`
  and updates transforms without React re-renders of the scene.
- Optional: expose `currentTarget(controller.state)` from `GameController3D`
  so the gold objective marker tracks the same target as the `E` interaction.
