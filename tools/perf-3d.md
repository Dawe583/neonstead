# 3D client performance measurement (W23)

This is a **manual measurement procedure** for the Three.js + React client (`3d.html`).
No browser numbers are claimed in this document: this lane ran focused unit/jsdom tests only
and did not launch a dev server or browser.

## Live overlay

1. In `.worktrees/3d-remake`: `npm run dev -- --port 5200`.
2. Open `http://127.0.0.1:5200/3d.html?perf=1` in a single headless/regular tab.
3. Choose **Open visual preview colony** (or start a new expedition).
4. Mount `PerfStats` + `PerfOverlay` per `src/render3d/perf/INTEGRATION.md`.
5. Read `3D <FPS> FPS · <ms> ms (p95 …) · <calls> calls · <tris> tris · <geo> geo · <tex> tex`.
   `over budget: …` lists each exceeded guardrail from `PERF_3D_BUDGET`.

`PerfStats.sample(dt, engine.renderer.info)` must run **once per frame after**
`renderer.render(scene, camera)`, because `WebGLRenderer.info.render` is reset by
each `render()` call. The rolling window is 60 frames by default.

## Guardrails (`PERF_3D_BUDGET`)

| Metric | Guardrail | Source |
| --- | ---: | --- |
| Rolling FPS | ≥ 30 | mean of rolling frame-time window |
| Mean frame time | ≤ 33.34 ms | same window |
| Draw calls | ≤ 400 | `renderer.info.render.calls` |
| Triangles | ≤ 400 000 | `renderer.info.render.triangles` |
| Geometries | ≤ 300 | `renderer.info.memory.geometries` |
| Textures | ≤ 128 | `renderer.info.memory.textures` |

These are investigation guardrails, not a hardware FPS guarantee. GPU, display DPR
(Engine3D caps pixel ratio at 2) and scene density all move the numbers.

## Recommended scenarios (single tab, ~10 s each)

| Scenario | Action |
| --- | --- |
| Idle colony | Preview colony, no input, 10 s settled |
| Moving | Hold `D`/`W` through Ember Flats, 10 s |
| Night / weather | Advance to evening or neon rain if reachable from the preview |
| UI dense | Open Journal / Colony / Atlas overlays; confirm sim freezes (`uiOpen`) |

Record FPS, p95 frame ms, calls, triangles, geometries and textures per scenario,
plus browser/GPU and viewport size. Compare against the guardrails; investigate
`calls` first (draw-call batching), then `triangles` (density/LOD), then
`geometries`/`textures` (disposal leaks across state reloads).

## Relationship to the shipped Phaser smoke

`npm run perf:smoke` (`tools/perf-smoke.mjs`) drives the **shipped Phaser client**
with its own `BUDGET` (minFrames 75, maxFlushesPerFrame 10, maxVisibleObjects 280,
maxHudVisibleObjects 30, maxEffectCommands 300, maxBloomArea 150000,
maxTypewriterRepaints 8, maxWalkingRepaints 2). It does **not** measure `3d.html`
and must not be quoted as 3D evidence. The 3D client has no automated browser
smoke yet; W23 provides the instrumentation hook to build one.
