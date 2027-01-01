# Neonstead 2.5D remake — Wave 2: 30-lane swarm graph

Worktree: `/Users/dawe/Developer/neonstead/.worktrees/3d-remake` · branch `3d-remake` · PR #220 (draft).
Wave 1 committed `2841597`: **tsc 0 · 125 files / 1879 tests · build OK · 0 browser console errors**.
Wave 1 graph/contracts: `tasks/3d-remake-swarm.md` (READ IT FIRST). Wave 1 UI/world components are live.

## Wave 2 mission

Close the remaining parity, visual-fit and performance gaps between the new Three.js + React
client and the shipped Phaser game, WITHOUT breaking Wave 1 or changing the save format.
Priority order: **3D interiors → scale/framing/perf → gameplay wiring → mobile/a11y → docs/parity**.

## HARD AGENT CONTRACT (all 30 lanes)

1. Work ONLY in the git worktree `/Users/dawe/Developer/neonstead/.worktrees/3d-remake`.
   Never touch `/Users/dawe/Developer/neonstead` (main checkout).
2. Create/edit ONLY your owned paths from the table. FORBIDDEN shared files (orchestrator-owned):
   `Engine3D.ts`, `World3D.ts`, `GameController3D.ts`, `App.tsx`, `contracts.ts`, `coords.ts`,
   `snapshot.ts`, `models/index.ts`, `core/*`, `3d.html`, `index.html`, `src/main.ts`,
   `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `tasks/**`.
   Do NOT edit another lane's folder. If a shared change is needed, report it in INTEGRATION.md — do NOT make it.
3. FORBIDDEN: `npm install`, any git mutation, full `npm test` / `npm run build` / `ci` / `perf`,
   dev servers, browsers. Verify ONLY your focused tests:
   `cd /Users/dawe/Developer/neonstead/.worktrees/3d-remake && nice -n 19 npx vitest run <your test paths> --maxWorkers=1`.
   You MAY run `npx tsc --noEmit`: fix only errors in YOUR owned paths; ignore transient sibling errors.
4. Write `<your main owned folder>/INTEGRATION.md`: exact exports, mount/wire snippet for the
   orchestrator (World3D / GameController3D / App), and any shared change requested. Keep it short.
5. Reuse existing pure systems (`src/systems/*`, `src/data/*`) and Wave 1 modules (READ allowed,
   import only your allowed dependencies + shared `render3d/{contracts,coords,core/*,materials,textures}`).
   NEVER import `phaser` or `src/scenes/*` at runtime (read them as the gameplay/art source of truth).
   New React code may import `react`, `src/ui2/{components,hudViewModel}`, `src/systems/*`, `src/data/*`, own files.
6. Quality: strict TS, 2-space, single quotes, semicolons, no `@ts-ignore`, no `Math.random` in
   model generation (use `hash01`/`seedFromId`), deterministic tests, no tiny/pixelated textures,
   no external URLs/assets, cast/receive shadows on 3D meshes, disposal discipline.
   Keep Wave 1 exported APIs and tests green if you own an existing folder (W20/W21/W22/W25).
7. FINAL REPORT (concise): files created/edited, exact focused test command + pass counts,
   exported symbols, INTEGRATION.md path, blockers/shared requests. No browser/visual claims.

## Canonical facts

- Simulation = top-down pixels, `TILE=16`, `world({x,y}) = x*16+8`, `pxToU(px)=px/16`.
  3D = tile units, X=east, Z=south, Y=up; camera 30° elev / 45° az (exact 2:1 dimetric).
- `State` fields: `x,y,day,time,energy,inventory,crew,structures,wrecks,plot,nursery,sites,
  upgrades,construction,caravan,arkProjects,decorations,decorationVariants,securedDay,...`
- `INTERIORS` (`src/data/interiors.ts`) has **11 rooms**: habitat, condenser, refinery,
  greenhouse, relay, observatory, maglev, lodge, galley, watchroom, lantern.
  Room logic: `src/systems/interiors.ts` (`enteringInterior`, `nearbyInterior`, `interiorTarget`,
  `canOccupyInterior`, `leavingInterior`, `exteriorDoor`, `interiorOpen`); `ROOM_SIZE`, `ROOM_SPAWN`.
- `src/systems/jump.ts` exports `createJumpState, resetJumpState, requestJump, stepJump,
  jumpHeightRatio, jumpShadow, JUMP, COYOTE`; `stepJump` returns `{jumped,landed,z,squashX,squashY,...}`.
- `src/systems/pathfinding.ts` exports `tilePath`. `src/systems/schedules.ts` exports
  `crewPosition, settlerPosition`. `src/systems/weather.ts` exports `weatherAt, weatherParticleCount, crittersFor`.
- `src/systems/audio.ts`: `GameAudio` with `play(cue: Cue)`, `setVolume/setMusicVolume/setEffectsVolume` (0–100).
- `src/systems/settings.ts`: `loadSettings, storeSettings`, `Settings` (volumes 0–100,
  `quality:'auto'|'fast'|'sharp'`, `motion:'auto'|'on'|'off'`, `hudScale:80|100|120`, `bindings`).
- `src/systems/input.ts`: `inputActions, keyCode, bindingLabel`. `src/systems/saveFiles.ts`: save slots.
- `src/systems/state.ts`: `sheltersSecured(s)` = `securedDay===day`; `construction[id]` = completion day.
- `src/render3d/snapshot.ts` produces `WorldSnapshot`; `World3D.sync(snap,dt)` mounts layers;
  `GameController3D.frame(dt)` drives movement/interact/tick and exposes public `state`.

## 30-lane table

### A. 3D Interiors (W01–W05) — biggest missing gameplay surface

Shared room contract: each lane exports `build<Group>Interior(id: InteriorId, ctx: ModelContext): BuiltModel`
and `create<Group>InteriorsLayer(deps: LayerDeps): WorldLayer` with `rooms: Record<InteriorId, BuiltModel>`
(or a `group` containing named `room:<id>` roots). Room root origin at (0,0,0), floor = `ROOM_SIZE` in
tile units, floor at y=0, walls around perimeter with a clear door opening at **+Z**, named anchors
`door`, `spawn`, `label`, and `station:<...>` on interactive furniture. No `canvasTexture` in tests
(node env). Read `src/data/interiors.ts` (exact room furniture/station coords) and `src/scenes/interiorArt.ts`
for visual identity. Each room must be a detailed, lit, stylized-realistic interior (walls, trim,
floor material, furniture, props, emissive lamps), not an empty box; ≤50k tris/room.

| # | Lane | Owned paths | Rooms |
|---|---|---|---|
| W01 | Interiors: living | `src/render3d/interiors/living/**` | `habitat`, `galley` |
| W02 | Interiors: life | `src/render3d/interiors/life/**` | `condenser`, `greenhouse` |
| W03 | Interiors: industry | `src/render3d/interiors/industry/**` | `refinery`, `relay` |
| W04 | Interiors: tech | `src/render3d/interiors/tech/**` | `observatory`, `maglev` |
| W05 | Interiors: social | `src/render3d/interiors/social/**` | `lodge`, `watchroom`, `lantern` |

### B. Gameplay wiring modules (W06–W11) — new self-contained modules; orchestrator wires shared files

| # | Lane | Owned paths | Deliverable |
|---|---|---|---|
| W06 | Jump / locomotion | `src/game3d/locomotion/**` | `createLocomotion()` wrapping `systems/jump`: `step(dt, wantsJump, reducedMotion)` → `{airZ, squashX, squashY, jumped, landed, grounded}`; tests flight/squash/coyote/reset. |
| W07 | Interaction feedback | `src/game3d/feedback/**` | Pure `InteractionEffect → {burstKind, cue, tone}` table matching old `sparkColors`/audio; `targetFromState(s)` helper; tests all 12 effects. |
| W08 | Audio bridge + cues | `src/game3d/audio/**` | `createAudioSession(gameAudioLike)` normalizing 0–1 ↔ 0–100, `playEffect(effect)`, unlock/mute, weather ambience intent; mock-audio tests. |
| W09 | Click/tap-to-move | `src/game3d/pointermove/**` | `planWalkTo(s, targetPx)` using `tilePath` + `canOccupy` → waypoint queue; `stepWaypoints(dt)`; tests reachable/unreachable/cancel. |
| W10 | Save parity + injection | `src/game3d/saveParity/**` | Helpers + tests verifying old saves (`newState`, migrations) load cleanly into the 3D client's `State` and survive slot save/load/export/import invariants (no save schema edits). |
| W11 | Keybinding runtime | `src/game3d/input/**` | `buildActionMap(settings)` mapping `loadSettings().bindings` + arrow/touch fallbacks to actions; collision-safe remap helper; tests defaults + custom + invalid fallback. |

### C. Camera / photo / projected labels (W12–W14)

| # | Lane | Owned paths | Deliverable |
|---|---|---|---|
| W12 | Responsive camera rig | `src/render3d/camera/**` | `CameraRig` computing ortho frustum by aspect (16:9 and tall), zoom limits/clamp, smooth focus + lead, resize; pure math + tests; INTEGRATION.md shows how to apply to `Engine3D.camera`. |
| W13 | Photo mode rig | `src/render3d/photo/**` | `PhotoRig` state (zoom/pan/frame reset, clamp, thirds/composition helpers), `applyToCamera(camera, focus)`; pure tests. |
| W14 | World labels layer | `src/ui2/world-labels/**` | Pure `projectToScreen(worldPos, camera, viewport)` + React `WorldLabels` reading anchors/markers (interact prompt, objective, crew name labels); crisp DOM/SVG, a11y; projection + jsdom tests. |

### D. Mobile / touch (W15–W16)

| # | Lane | Owned paths | Deliverable |
|---|---|---|---|
| W15 | Touch controls | `src/ui2/touch/**` | `TouchControls`: left virtual joystick (multi-touch, deadzone, normalized vector) + right Interact/Jump buttons; React + pointer events + tests; `INTEGRATION.md` shows wiring to controller. |
| W16 | Mobile responsive CSS | `src/ui2/mobile/**` | `mobile.css` (scoped `.n3d-app` overrides for ≤900px/≤600px, safe-area, no HUD overlap, 44px targets) + `useMediaQuery` hook + tests; orchestrator imports CSS. |

### E. State-driven visibility & actor schedules (W17–W19)

| # | Lane | Owned paths | Deliverable |
|---|---|---|---|
| W17 | Site/decor visibility | `src/render3d/sync/siteVisibility.ts`, `src/render3d/sync/siteVisibility.test.ts` | Pure `selectSiteVisibility(s)` → map of `site:<id>` visibility/glow intensity + `selectDecorVisibility(s)` for the 8 decorations + variant; tests for charted/recovered/built/variant states. |
| W18 | Build/shutter/plot state | `src/render3d/sync/buildState.ts`, `src/render3d/sync/buildState.test.ts` | Pure `selectOverlayState(s)` → per-structure construction stage (`0..1` from `construction[id]` day), shutter visibility (`sheltersSecured`), crop stage for `PLOT` + `nursery`; tests. |
| W19 | Crew/settler schedules | `src/render3d/sync/actorSchedule.ts`, `src/render3d/sync/actorSchedule.test.ts` | Pure `buildActorViews(s)` using `crewPosition`, `settlerPosition`, `caravanArrived`, day/time/weather → `ActorView[]` (facing, moving, positions in px); tests day/night/rain/pre-arrival. |

### F. Performance / instancing / budgets (W20–W23)

| # | Lane | Owned paths | Deliverable |
|---|---|---|---|
| W20 | Props draw-call perf | `src/render3d/models/props/**` | Reduce draw calls (merge/instance repeated crates/barrels/crop bulbs/studs) while PRESERVING `createPropsLayer` API + 14 existing tests green; report before/after mesh counts. |
| W21 | Nature LOD/density | `src/render3d/models/nature/**` | Quality-tier density scaling, chunked frustum culling / instanced hero parts, keep `createNatureLayer` API + 39 tests green; report triangles/draw calls before/after. |
| W22 | Expedition sites perf | `src/render3d/models/expeditions/**` | Merge static meshes per site / LOD for far sites, keep L10+L11 APIs + 160 tests green; report before/after mesh/tri counts. |
| W23 | Perf stats module | `src/render3d/perf/**`, `tools/perf-3d.md` | `PerfStats` reading `WebGLRenderer.info` (calls/triangles/geometries/textures) with rolling FPS, `?perf=1` DOM overlay component/module, budget assertions + tests; manual measurement procedure doc. |

### G. UI completeness / a11y / docs (W24–W30)

| # | Lane | Owned paths | Deliverable |
|---|---|---|---|
| W24 | Settings runtime | `src/ui2/settings-runtime/**` | `applySettings(s, ctx)` applying `hudScale` CSS var, `motion` data attribute, `quality`→renderer DPR cap, volumes→audio bridge; pure + jsdom tests; INTEGRATION.md wiring for App/Engine. |
| W25 | HUD responsive + a11y | `src/ui2/hud/**` | Fix resource-bar/minimap overflow, small-screen layout, focus/ARIA contrast in `HudRoot` and subcomponents; keep 23 existing HUD tests green + add responsive/a11y tests. |
| W26 | Onboarding + help | `src/ui2/onboarding/**` | First-run control coach marks + dismissible contextual help modal using existing `systems/hints` + controls copy; React + VM tests, a11y. |
| W27 | Story / ending / dialogue host | `src/ui2/story/**` | Controlled `EndingHost` (chapter → `CHAPTERS`, `chapterText` title/ending/unlocked/next → `EndingCard`) + `DialogueCard` (message + typewriter + dismiss); VM + jsdom tests. |
| W28 | A11y audit + utilities | `src/ui2/a11y/**` | Reusable focus/contrast/keyboard utilities + a static audit test/report (`a11y-report.md`) over Wave 1 UI source (aria labels, 44px targets, focus rings, reduced motion); no edits outside own folder. |
| W29 | Gameplay parity matrix | `src/game3d/parity/**` | Headless (`// @vitest-environment jsdom`) tests of new controller movement/collision/interact/build/train/eat/meal/save/load/slot injection against real systems; parity matrix doc `parity.md`; no shared edits. |
| W30 | Docs + changelog | `docs/3d/**`, `CHANGELOG.md` | `docs/3d/README.md` (how to run/build/test the 3D client), `docs/3d/ARCHITECTURE.md` (layer map, coordinates, integration), `docs/3d/PARITY.md` (feature matrix vs shipped game, wave-2 roadmap), and an `Unreleased` 3D entry in `CHANGELOG.md`. Evidence-based only. |

## Orchestrator integration after Wave 2

For each returning lane: read report + INTEGRATION.md, run its focused test, check owned diff.
Then batch-integrate shared wiring (World3D layers/visibility/shutters, GameController actions/input/
jump/feedback, App dock/labels/touch/settings/story/photo, Engine camera/perf), run full
`tsc` + `npm test` + `npm run build`, single-head-tab browser QA of every surface, fix bounded,
commit and push to PR #220. No merge to main without user approval.

## Wave 2 launch status (2027-01-01, honest record)

All 30 wave-2 agents were dispatched in 6 batches of 5; **all 30 terminated with
`Free usage limit reached. Connect a provider or subscribe to OpenCode Go...`** (account
quota, not a code failure). Retrying the same dispatch is blocked until quota/model changes.

Partial files written before the limit (~4 860 LOC) were KEPT, inspected and repaired:
- `src/game3d/locomotion/**` (W06, complete incl. 9 passing tests; discrete-peak assertion fixed),
- `src/game3d/feedback/index.ts` (W07), `src/game3d/audio/**` (W08), `src/game3d/input/actionMap.ts` (W11),
  `src/game3d/saveParity/saveParity.ts` (W10), `src/render3d/photo/photoRig.ts` (W13),
  `src/ui2/touch/**` (W15) — modules present, **tests/INTEGRATION.md still missing** for most.
- `src/render3d/interiors/{living,life,industry,tech,social}/**` (W01–W05 kits/shells only;
  room factories + tests not finished; 2 tsc errors fixed, `condenser.ts` + `roomShell.ts`).
- W20's temporary `props/_probe.test.ts` deleted.

Green checkpoint after repair: `tsc --noEmit` 0 errors; `npm test` **126 files / 1888 tests**;
`npm run build` OK; pushed to `3d-remake` (PR #220). None of these partial modules is wired
into World3D / GameController3D / App yet — they are additive and do not affect the shipped
Wave-1 client. Resume W01–W30 after quota reset (or continue directly in the main session).
