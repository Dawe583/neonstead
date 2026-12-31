# Neonstead 2.5D realistic remake — 20-lane swarm graph

Worktree: `/Users/dawe/Developer/neonstead/.worktrees/3d-remake` · branch `3d-remake` · base `main@aecba71`.

## Mission

Replace the procedural pixel-art renderer with a **high-detail, crisp, stylized-realistic 2.5D**
client: **Three.js** orthographic 2:1 dimetric camera + **React 19 + TypeScript + CSS** HUD/UI.
Nothing may look pixelated or blurry: all world art is real 3D geometry with PBR materials,
high-resolution procedural textures, soft shadows and AO-style contact shading. The simulation,
save format, story and all game systems are REUSED unchanged (`src/systems`, `src/data`).
The shipped Phaser client (`index.html` → `src/main.ts`) stays intact and playable until parity;
the new client is `3d.html` → `src/entry3d.tsx`.

## Proven foundation (do not rewrite)

- `src/render3d/coords.ts` — exact 2:1 dimetric math + tests.
- `src/render3d/contracts.ts` — `WorldSnapshot`, `ActorView`, `BuildingDesc`, `WorldLayer`, `LayerDeps`, `ModelContext`, `BuiltModel`, `ModelFactory`, lane path map.
- `src/render3d/core/Engine3D.ts` — renderer (ACES, PCFSoft shadows, DPR cap 2), ortho iso camera (30° elev), ground/object picking, frame loop, resize.
- `src/render3d/core/MaterialLibrary.ts` — tracked PBR materials + high-res canvas textures.
- `src/render3d/core/ModelRegistry.ts` — `registerModel(kind, factory)` / `createModel`.
- `src/render3d/core/palette.ts` — shared palette (mirrored by `src/ui2/theme/tokens.css`).
- `src/render3d/snapshot.ts` — pure `buildWorldSnapshot(state, view, revision)`.
- `src/render3d/World3D.ts` — integration layer (temporary ground/lights/pads/fallback actors); orchestrator owns it.
- `src/render3d/models/buildings/habitat.ts` — REFERENCE quality bar (curved barrel roof, ribs, caps, lit windows, door, solar, beacon, tier extras, anchors, animation).
- `src/render3d/models/buildings/buildingKit.ts` — shared building helpers (use for L07/L08/L09).
- `src/game3d/GameController3D.ts` — owns State, movement via `canOccupy` + `screenMoveToGround`, `currentTarget`/`fieldAction`/`interact`, `tick`, `save`, React external store, `frame(dt)`.
- `src/ui2/hudViewModel.ts` — pure `selectHud(state, transient)` + tests.
- `src/ui2/App.tsx`, `src/ui2/shell.css`, `src/ui2/theme/tokens.css` — working React shell + HUD (orchestrator owns App/shell/tokens).

Baseline gate at foundation: `npm test` = 88 files / 1125 tests pass; `npm run build` OK (both entries).
Live verification: dev server `http://localhost:5200/3d.html` → "Open visual preview colony" shows the colony.

## Coordinate rule (critical)

Simulation state uses TOP-DOWN PIXELS with `TILE = 16` (`src/systems/state.ts`).
Colony `data/colony.ts` coordinates are TILE indices; convert with `world({x,y})` (= `x*16+8`) then
`pxToU(px) = px/16` to get 3D tile units. Expedition/site coordinates: read `src/data/expedition.ts`
and check how `src/scenes/expeditionArt.ts` + `ColonyScene` consume them before assuming px vs tiles.
3D world: X = east, Z = south, Y = up; one tile = one unit. Place models at `(px/16, 0, py/16)`.

## HARD AGENT CONTRACT (every lane)

1. Work ONLY inside your owned paths (see lane table). Do NOT edit `contracts.ts`, `coords.ts`,
   `Engine3D.ts`, `World3D.ts`, `snapshot.ts`, `GameController3D.ts`, `App.tsx`, `shell.css`,
   `tokens.css`, `hudViewModel.ts`, `models/index.ts`, `package.json`, `vite.config.ts`, `tsconfig.json`,
   or any other lane's files. If you need a shared change, DO NOT make it — report it as an integration request.
2. Do NOT run `npm install`, git (add/commit/push/merge), `npm test` (full), `npm run build`,
   `npm run ci`, `npm run perf:smoke`, start dev servers, or open browsers. Orchestrator runs all gates.
3. You MAY run ONLY your focused tests: `cd /Users/dawe/Developer/neonstead/.worktrees/3d-remake && nice -n 19 npx vitest run <your test file>`.
   You MAY run `npx tsc --noEmit` but the tree has other lanes' in-progress files: only fix errors whose path is inside YOUR owned globs; ignore all others.
4. New 3D code imports only: `three`, `src/render3d/contracts`, `src/render3d/core/*`, `src/render3d/coords`,
   `src/systems/*`, `src/data/*`, and your own files. NEVER import `phaser` or anything from `src/scenes`
   at runtime (you may READ `src/scenes/**` and `src/entities/**` as the visual/content reference).
   New UI code imports only `react`, `src/ui2/hudViewModel` (types/selectors), `src/systems/*`, `src/data/*`,
   `src/render3d/contracts` (types), and your own folder.
5. Quality bar: real geometry, not placeholder boxes for hero assets; PBR via `ctx.materials`;
   `castShadow/receiveShadow` on meshes; named anchors for door/glow/beacon/label; deterministic seeds
   (no `Math.random` in model construction — use `hash01`/`seedFromId`); textures ≥ 256px (prefer 512);
   NO pixel-art, NO `NearestFilter` upscaled low-res textures, NO external URLs/assets/network.
   Triangle budgets per instance: building ≤ 60k, prop ≤ 8k, actor ≤ 25k, site ≤ 40k; use `InstancedMesh`
   for repeated scatter. Reuse geometries/materials; never allocate per-frame.
6. Every lane ships tests for pure logic / factory coverage: model builds without throwing, expected
   anchor names exist, no NaN positions, deterministic output, and budget where cheap to assert.
7. TypeScript strict, 2-space indent, single quotes, semicolons (match `habitat.ts`). No `@ts-ignore`.
8. Return a report: files created, exact focused-test result (pass counts), exported symbols +
   `registerModel` kind ids / layer factory name / UI barrel exports, integration notes for the orchestrator,
   and any blocker/shared-request. Do not claim browser verification you did not do.

## Integration model

- Model lanes call `registerModel('kind:id', factory)` at module bottom AND export the factory.
  Orchestrator adds side-effect imports to `src/render3d/models/index.ts` and extends `World3D` sync.
- Layer lanes export `createXxxLayer(deps: LayerDeps): WorldLayer` from their folder `index.ts`.
  Orchestrator mounts layers in `World3D`.
- UI lanes export a barrel (`index.ts`) of their top-level components + view-model selectors.
  Orchestrator composes them into `App.tsx` and wires controller callbacks.

## Lane table (20)

| # | Lane | Owned paths (create files here) | Primary data/reference |
|---|---|---|---|
| L01 | Terrain | `src/render3d/terrain/**` | `data/world.ts` (WIDTH/HEIGHT/ZONES/zoneAt/noise/roads/walkable), current `World3D` ground, `scenes/ground.ts` |
| L02 | Water + coast | `src/render3d/water/**` | `data/world.ts` coast/strand, `systems/shoreSurvey.ts`, `scenes/ground.ts` shoreline, iso cliff skirt commit |
| L03 | Sky + lighting rig | `src/render3d/environment/**` | `systems/weather.ts` (Weather/weatherAt), `core/palette.ts`, `World3D` temp lights |
| L04 | PBR textures + materials | `src/render3d/textures/**`, `src/render3d/materials/**` | `core/MaterialLibrary.ts`, `core/palette.ts`, `scenes/pixels.ts` palette reference |
| L05 | Props/camp/farm/decor | `src/render3d/models/props/**` | `data/colony.ts` CAMP/PLOT/SUPPLY/DECORATIONS/ITEMS, `data/caravan.ts`, `scenes/art.ts` |
| L06 | Nature + scatter | `src/render3d/models/nature/**` | `data/world.ts` noise/zones, `scenes/art.ts` flora, `scenes/critters` refs |
| L07 | Buildings: condenser/relay/refinery | `src/render3d/models/buildings/condenser.ts`,`relay.ts`,`refinery.ts`,`buildingsCore.test.ts` | `data/colony.ts` STRUCTURES/FACILITIES, `habitat.ts` + `buildingKit.ts` |
| L08 | Buildings: observatory/greenhouse/maglev/lodge | `src/render3d/models/buildings/observatory.ts`,`greenhouse.ts`,`maglev.ts`,`lodge.ts`,`buildingsFacilities.test.ts` | same + `scenes/isoFacilities.ts` |
| L09 | Construction stages + shutters | `src/render3d/models/buildings/construction.ts`,`construction.test.ts` | grep construction/scaffold/shutter in `scenes/ColonyScene.ts`,`scenes/isoFacilities.ts` |
| L10 | Expedition sites A (core 8 + outer 3) | `src/render3d/models/expeditions/sitesCore.ts`,`sitesCore.test.ts` | `data/expedition.ts` SITES, `scenes/expeditionArt.ts` |
| L11 | Expedition sites B (frontier/fleet/coast) | `src/render3d/models/expeditions/sitesFrontier.ts`,`sitesFrontier.test.ts` | `data/expedition.ts` (all later sites), `scenes/expeditionArt.ts` |
| L12 | Ark + landmarks | `src/render3d/models/ark/**`,`src/render3d/models/landmarks/**` | `data/story.ts` ARK/ARK_PROJECTS/ARK_STATIONS, `scenes/ColonyScene.ts` bakeArk, `scenes/buildings.ts` |
| L13 | Transport: rail/capsule/boats | `src/render3d/models/transport/**` | `systems/maglev.ts` capsulePose, rail path in `data/world.ts`, `scenes/ColonyScene.ts` updateCapsule |
| L14 | Actors rig + animation | `src/render3d/actors/**` | `data/colony.ts` CREW colors, `data/caravan.ts` settlers, `entities/sprites.ts`+`pixelArt.ts` identity, `systems/jump.ts` |
| L15 | Effects + weather particles | `src/render3d/effects/**` | `systems/weather.ts` particle counts, `scenes/effectsMath.ts`, `scenes/d275/effects.ts`, ColonyScene weather/effects |
| L16 | React design system | `src/ui2/components/**` | `ui2/theme/tokens.css`, `ui2/shell.css`, existing `ui/HudScene.ts` patterns |
| L17 | Gameplay HUD + dialogue + vitals | `src/ui2/hud/**` | `ui2/hudViewModel.ts`, current `ui2/App.tsx` inline HUD, `systems/i18n.ts` (English copy) |
| L18 | Minimap + sector atlas | `src/ui2/map/**` | `ui/sectorMap.ts`(+test), `data/world.ts` ZONES, state sites/discovered |
| L19 | Journal + casebook + colony plans | `src/ui2/journal/**`,`src/ui2/panels/colony/**` | `systems/journal.ts`, casebook grep, `data/colony.ts` FACILITIES, `ui/HudScene.ts` modals |
| L20 | Menus: title/pause/settings/saves/ending/photo | `src/ui2/menus/**`,`src/ui2/panels/system/**` | `systems/settings.ts`,`systems/input.ts`,`systems/audio.ts`,`systems/saveFiles.ts`,`systems/state.ts` slots, `ui/HudScene.ts` |

## Wave plan

- Wave 1 (this swarm): all 20 lanes produce modules + focused tests against the frozen contracts.
- Integration (orchestrator, serial): add model/barrel imports; mount layers in `World3D`; compose UI in `App`;
  run full `npm test`, `npx tsc --noEmit`, `npm run build`; browser-verify with the single headless tab; screenshot.
- Wave 2: fix integration findings, state-driven visibility (built/recovered/weather/time), parity gaps,
  performance pass (instancing/chunking/LOD), then push/PR only after user authorization.

## Wave 1 dispatch record (2026-12-31 ~01:20 CET)

Foundation commit `9b78c19` green (1125 tests, dual-entry build). 20 general agents launched in parallel,
background sessions below. Each owns exactly the lane paths above; orchestrator integrates on idle.

| Lane | Session | Lane | Session |
|---|---|---|---|
| L01 terrain | ses_d3687ea3effdki0f3P0SjjUqkv | L11 sites B | ses_d36850608ffe8Mo3rVE3Pq0njh |
| L02 water | ses_d3687ea3dffdj1ErDHBkZpE6Jy | L12 ark+landmarks | ses_d36850604ffeN4UsvkBpKLsamp |
| L03 environment | ses_d3687ea3affebV3H8EroD7H764 | L13 transport | ses_d36850604ffdJptzhghIRGTxca |
| L04 textures/materials | ses_d3687ea3affdFIZm35dJffBtSZ | L14 actors | ses_d36850604ffc7r9BbAPsWc6YWT |
| L05 props/camp/farm | ses_d3687ea39ffeSnGPjEsiA2krPM | L15 effects | ses_d36850603ffdN6p2b4NxP5Kny2 |
| L06 nature | ses_d36868f0affetl2V4RAhw5oIO4 | L16 design system | ses_d36839041ffdXiiB1WmpDcuo5P |
| L07 buildings core | ses_d36868f07ffeI4bOI9LYjSxZrs | L17 gameplay HUD | ses_d36839041ffbekm5NVkWfAievf |
| L08 facilities | ses_d36868f07ffdQ1AmXShCcPS3Ei | L18 map/atlas | ses_d3683903fffeplZPXWs1nkywFm |
| L09 construction | ses_d36868f07ffczOB2VCl6CEGhlS | L19 journal/colony | ses_d3683903fffdL57HlV8TgHE652 |
| L10 sites A | ses_d36868f05ffeZaq2Cbdp1g0dQ5 | L20 menus/settings | ses_d3683903effeyYmThsremtmFUR |

Integration checklist per returning lane: read report → inspect owned diff → run its focused test →
typecheck owned files → after ALL lanes: add barrel/model imports, mount layers in World3D, compose UI in App,
run full `npm test` + `tsc --noEmit` + `npm run build`, then single-head Playwright screenshots and fix wave.

## Wave 1 completion log (orchestrator-maintained)

| Lane | Status | Tests | Key exports / integration |
|---|---|---|---|
| L04 textures+materials | DONE | 39 | `textures` + `materials` barrels; `getTextureLibrary(mats)`, `getPbrMaterials(mats)` WeakMap-cached. Wave-2 visual pass adopts these across model lanes; lanes may import `../../materials` (or `../materials`) — orchestrator-approved shared service. |
| L07 buildings core | DONE | 55 | kinds `building:condenser|relay|refinery`; anchors door/glow/beacon/rotor/dish. Snapshot facility gap FIXED by orchestrator (all 8). |
| L09 construction+shutters | DONE | 13 | `createConstructionOverlay(kind,progress,ctx)`, `createShutterOverlay(kind,ctx)`, `OVERLAY_FOOTPRINT`. State: `construction[id]` = completion DAY (active while present); shutters when `s.securedDay===s.day`. Pad 5.8×4.9 smaller than refinery/condenser/relay plinths → reconcile pad scale in World3D. |
| L10 sites A | DONE | 53 | 11 kinds `site:lantern|station|signalhive|yard|nursery|tide|solarspur|rootvault|sporeloom|reefpost|tidewell`; `createCoreSitesLayer(deps)`. Site x/y are tile indices → world()→/16. |
| L16 design system | DONE | 44 | `src/ui2/components` barrel: Button/IconButton/Panel/GlassPanel/Chip/Badge/Meter/Toggle/Slider/Tabs/Modal/Tooltip/ScrollArea/SegmentedControl/Divider/VisuallyHidden + Icon (32 names). CSS prefix `nc-`. Seam notes: L17/L20 prop mapping; L19 jest-dom matcher issue → use getAttribute or add setup at integration. |

Orchestrator snapshot change committed `ea4178e`: all 8 facilities + `constructionDay`/`underConstruction` + `secured`.

### Wave 1 final evidence (2026-12-31 ~02:25)

ALL 20 LANES DONE. Lane self-reported focused tests all green; orchestrator full gate BEFORE the World3D integration rewrite:
`npm test` → **125 files / 1878 tests passed (34.9s)**; `tsc --noEmit` → **0 errors**.

Orchestrator world integration committed `6a46632` (195 files): `World3D` now mounts
terrain(L01)+water(L02)+props(L05)+nature(L06)+core sites(L10)+frontier sites(L11)+
Ark(L12)+landmarks(L12)+transport(L13)+effects(L15), swaps capsule actors for L14 rigs,
and drives layer updates/dispose. Controller gained `setUiOpen`, `loadState`,
`build/upgrade/train/eat/shareMeal`. Browser smoke (single headless tab, 1600-ish tall
viewport): 0 console errors; screenshot `.pr-shots/3d-integration-full.png` shows textured
terrain+roads+water, all 8 detailed facilities, 83-site layers, nature scatter, rain,
rig actors. Known wave-2 polish: camera frustum widened 18.5→21.5; building models are
large vs the old tile-dense coordinates (scale/spacing pass); shadow frustum ±55;
interaction bursts/target-marker controller hook; jump airZ; audio bridge; photo camera rig.

UI composition: separate integration agent rewrites `src/ui2/App.tsx` + `src/ui2/app/**`
to mount HudRoot(L17), Minimap/Atlas(L18), Journal/Casebook(L19), Colony/Crew/Pack(L19),
Title/Pause/Settings/Saves/Photo(L20) behind an AppDock. After it lands: re-run
`tsc` + full `npm test` + `npm run build`, single-tab browser QA of every overlay,
fix critical seams, then final commit + report. Push/PR only after user authorization.
