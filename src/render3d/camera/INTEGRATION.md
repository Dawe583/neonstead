# W12 — Responsive camera rig

## Exports (`src/render3d/camera/index.ts`)
- `CameraRig`, `CameraRigOptions`, `CameraRigState`
- `responsiveFrustum`, `applyFrustum`, `clampCameraZoom`, `focusLead`, `followAlpha`,
  `smoothFocus`, `smoothScalar`, `cameraPositionFor`
- Constants: `CAMERA_BASE_FRUSTUM_HEIGHT`, `CAMERA_MIN_WORLD_WIDTH`,
  `CAMERA_MIN_FRUSTUM_HEIGHT`, `CAMERA_MAX_FRUSTUM_HEIGHT`, `CAMERA_DISTANCE`,
  `CAMERA_FOLLOW_RATE`, `CAMERA_ZOOM_MIN`, `CAMERA_ZOOM_MAX`, `CAMERA_LEAD_MAX`,
  `CAMERA_LEAD_GAIN`
- Types: `ViewportSize`, `WorldFocus`, `VelocityXZ`, `ResponsiveFrustum`

## Wire into `Engine3D.ts` (orchestrator-owned)
```ts
import { CameraRig } from './camera'

// field:
private readonly rig = new CameraRig()

// constructor (after creating this.camera):
this.rig.setViewport(container.clientWidth, container.clientHeight)
this.rig.applyToCamera(this.camera)

// setFocus(x, z, immediate):
this.rig.setFocus(x, z, immediate)
if (immediate) this.rig.applyToCamera(this.camera)

// resize():
this.rig.setViewport(w, h)
this.rig.applyToCamera(this.camera)

// start() frame loop, before frameHandler/render (velocity in tile units/s):
this.rig.setLead({ x: velocityX, z: velocityZ })
this.rig.update(dt)
const focus = this.rig.applyToCamera(this.camera)
this.focus.copy(new THREE.Vector3(focus.x, 0, focus.z))
```
Keep the existing public `Engine3D` API (`camera`, `setFocus`, `getFocus`, `pickGround`,
`resize`, `start`) unchanged. `World3D.sync` can keep calling `engine.setFocus(pxToU(player.px), pxToU(player.py) - 2.2)`.

## Shared change requested
- `Engine3D.resize()` currently uses a fixed `frustumHeight = 21.5`; delegate to
  `CameraRig` as above for 16:9 + tall aspect support. Velocity lead needs the
  controller's per-frame player delta (`GameController3D.frame`), exposed as an
  optional `setCameraVelocity(x, z)` or passed into `engine.onFrame`.
