# W13 — Photo mode rig

## Exports (`src/render3d/photo/index.ts`)
- `PhotoRig` with `enter`, `exit`, `setZoom`, `stepZoom`, `panBy`, `setPan`, `reset`,
  `tick`, `getEffectiveFocus`, `applyTo` / `applyToCamera`, `frameComposition`
- `clampZoom`, `zoomStep`, `clampPan`, `panIntentToWorld`, `frameComposition`
- Constants `PHOTO_RIG_ZOOM_MIN/MAX/STEP`, `PHOTO_RIG_PAN_STEP/LIMIT`,
  `PHOTO_RIG_CAMERA_DISTANCE`, `PHOTO_RIG_SMOOTHING`
- Types `WorldFocus`, `PanOffset`, `CompositionLine`, `FrameComposition`

## Wire into `App.tsx` / `Engine3D` (orchestrator-owned)
```ts
const photoRigRef = useRef(new PhotoRig())

// On photo overlay open/close:
photoRigRef.current.enter(engineRef.current?.getFocus() ?? { x: 0, z: 0 }) // or .exit()

// In engine.onFrame(dt, elapsed), AFTER Engine3D positions its camera for base focus:
photoRigRef.current.tick(dt)
photoRigRef.current.applyToCamera(engineRef.current.camera, engineRef.current.getFocus())

// PhotoControls callbacks:
onZoom: z => setPhotoZoom(photoRigRef.current.setZoom(z)),
onPan: (dx, dy) => setPhotoPan(photoRigRef.current.panBy(dx, dy)),
onReset: () => { const p = photoRigRef.current.reset(); setPhotoZoom(1); setPhotoPan({ x: 0, y: 0 }) },
```
`PhotoModeOverlay` zoom/pan intents match the rig (`PHOTO_ZOOM_MIN/MAX` 0.6–2.4 vs
rig 0.75–2.5; pass `minZoom={PHOTO_RIG_ZOOM_MIN} maxZoom={PHOTO_RIG_ZOOM_MAX}`
to keep the slider in sync). The rig layers its pan on top of `World3D`'s live
follow focus, so no `World3D` change is needed.

## Shared change requested
- Replace App's local `applyCameraZoom` / `handlePhotoPan` state-only pan with the
  `PhotoRig` calls above; expose the rig's effective focus if effects need to follow.
