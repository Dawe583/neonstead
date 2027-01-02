# W23 integration — 3D perf stats

Owned: `src/render3d/perf/**`, `tools/perf-3d.md`. No shared files modified.

## Exports (`src/render3d/perf/index.ts`)

`PerfStats`, `PerfOverlay`, `createPerfOverlay`, `checkPerfBudget`, `perfQueryEnabled`, `PERF_3D_BUDGET`, `PERF_QUERY_KEY`, types `PerfSample`, `PerfBudget`, `RendererInfoLike`, `PerfOverlayProps`.

## Wire into App / Engine3D (orchestrator)

```tsx
import { PerfOverlay, PerfStats } from '../render3d/perf'
import './perf.css' // already imported by the barrel

const statsRef = useRef(new PerfStats())
// in Engine3D frame callback (after renderer.render(scene, camera)):
engine.onFrame(dt => {
  controller.frame(dt)
  statsRef.current.sample(dt, engine.renderer.info)
})
// in App's <div className="n3d-app"> JSX:
<PerfOverlay stats={statsRef.current} />
```

For a non-React host, use `createPerfOverlay(mountRef.current, stats)` and call `.update()` per frame, `.dispose()` on teardown. Both read `?perf=1` by default.

## Shared change requested

None. `Engine3D` already exposes `renderer.info`; sampling after `renderer.render` in `engine.onFrame` is sufficient. `WebGLRenderer.info.render` resets on each render call, so sample once per rendered frame.
