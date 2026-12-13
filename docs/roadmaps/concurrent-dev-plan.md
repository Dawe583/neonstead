# Neonstead · Concurrent Development Plan & Conflict Map

**Indexed baseline:** `main` at `72bc943` (`v0.4.0`), indexed via Understand Anything (`.ua/knowledge-graph.json`: **173 files**, **807 nodes**, **980 edges**, **7 architectural layers**, **7 tour steps**, **0 validation issues**).

This plan coordinates parallel development between **Devin** and **David's ChatGPT / Dots agent** so every branch merges cleanly into `main` without overwriting either agent's work.

## 1. Architecture Map (Understand Anything 7 Layers)

| Layer | Paths | Role |
| --- | --- | --- |
| Entry, Build & Platform Config | `src/main.ts`, `public/sw.js`, `desktop/*`, `vite.config.ts`, `vercel.json` | True-device-pixel Phaser 3.90 boot, PWA offline shell, Electron desktop wrapper |
| Declarative Game Data | `src/data/*` | 320×256 world, 6 zones (`flats`, `ruins`, `dunes`, `canopy`, `coast`, `strand`), 83 expedition sites, colony, crew, caravan, 5 chapters, interiors |
| Simulation, Saves & Systems | `src/systems/*` | Schema-42 serializable state, backup-preserving saves, portable save export/import, journal, hints, fieldAction, settings, i18n, audio |
| Phaser Scenes & Rendering | `src/scenes/*`, `src/entities/*` | `ColonyScene`, chunked terrain baking, exact camera scenery culling, lighting/auroras, buildings, interiors, expedition art, wayfinding |
| In-Canvas HUD & Title UI | `src/ui/*` | `HudScene`, responsive `titleArt`/`titleLayout`, compact `hudLayout`, `fieldReadout`, touch `fieldPointer` |
| Blender 3D Prototypes & Tooling | `prototypes/ember-flats/*`, `tools/*` | Isolated Blender/glTF Ember Flats kit, Signal Relay bake, `perf-smoke.mjs`, `ci-local.sh` |
| Design Docs, Roadmaps & Tasks | `docs/*`, `tasks/*` | `GAME_DESIGN.md`, `ROADMAP.md`, `RELEASE.md`, `neonstead-web.md` (W1–W7), `neonstead-ue5.md` (U0–U6) |

## 2. Active Concurrent Branches & Open PRs (Conflict Map)

Always inspect `git branch -r --no-merged origin/main` before editing hot files.

| Branch / PR | Status | Touched Files (Hot Zones — Avoid Concurrent Edits) |
| --- | --- | --- |
| `origin/dots-david-1213/neonstead-render-safety` | Unmerged branch | `src/scenes/lighting.ts`, `src/scenes/lightingMask.test.ts`, `tools/perf-smoke.mjs`, `tools/perf-smoke.test.mjs` |
| `origin/dots-david-1213/neonstead-gameplay-controls` | Unmerged branch | `src/ui/HudScene.ts`, `src/ui/atlasInput.test.ts`, `src/ui/journalFocus.test.ts` |
| `origin/dots/glowhouse-handoff-2026-12-13` | Unmerged branch | `src/scenes/interiorArt.ts`, `src/ui/HudScene.ts`, `src/ui/fieldReadout.ts`, `src/ui/hudSurface.test.ts` |
| `origin/graphics/signal-dusk` | Unmerged branch | `src/scenes/ColonyScene.ts`, `src/scenes/buildings.ts`, `src/scenes/ground.ts`, `src/scenes/lighting.ts`, `src/scenes/interiorArt.ts`, `src/scenes/expeditionArt.ts`, `src/scenes/pixels.ts`, `src/entities/sprites.ts`, `src/ui/HudScene.ts`, `src/ui/dusk.ts`, `src/main.ts` |
| `origin/blender/living-frontier` | Unmerged branch | `blender/*`, `prototypes/ember-flats/*`, `src/scenes/ColonyScene.ts`, `src/ui/HudScene.ts` |
| PR #210 & PR #211 (`prototype/ember-flats-*`) | Open PRs (commits `4d79d29`, `e36bd67` already integrated into `main` via `9c2ba83`) | `prototypes/ember-flats/*` |

### Paused FPS Work Overlap

The previously paused FPS optimization task **directly overlaps** with:
1. Already-merged `main` work: terrain bake speedup (PR #213), exact camera scenery culling (PR #215), shoreline render reduction (`9c04a9a`), batched HUD map fills (`86f93b6`), deferred Photo-mode HUD work (`0209d7d`), aurora deduplication (`eb76770`, `b91c6b1`), and skipping transparent room overlays (`72bc943`).
2. Active unmerged branches: `origin/dots-david-1213/neonstead-render-safety` (`src/scenes/lighting.ts` steady light mask reuse + `tools/perf-smoke.mjs`) and `origin/graphics/signal-dusk` (`src/scenes/ground.ts`, `src/scenes/lighting.ts`, `src/scenes/ColonyScene.ts`).

**Decision:** Keep standalone FPS work paused until `neonstead-render-safety` and `signal-dusk` are merged or closed, then re-baseline with `npm run perf:smoke` on `main`.

## 3. Merge-Safe Concurrent Development Lanes

While the ChatGPT/Dots agent owns the active UI/rendering/Blender branches above, Devin can safely ship vertical slices with **zero merge overlap** in:

1. **Wave A (Safe Now — `src/systems/` & `src/data/` & tests):**
   - **W4 Sector Discovery:** Include the 6th zone (`strand` / Saltstrand Flats) in `src/systems/journal.ts` (`sectorOrder` derived from `ZONES`).
   - **W5 Epilogue Guidance:** Add `epilogueNextStop(s)` and an actionable epilogue return-point entry in `src/systems/journal.ts` (Ark projects → caravan requests → frontier sites → quiet campfire return).
   - **W3 Portable Save Preview & Validation:** Add `inspectPortableSave(serialized)` in `src/systems/saveFiles.ts` to validate size, JSON, envelope, and schema version (unversioned / older / current / future / corrupt) without touching storage.
   - **W5 Deterministic Story Journey Suite:** Add `src/systems/storyJourney.test.ts` exercising Chapters 1→5→Epilogue through real interactions, saves/reloads, recruitment, caravan arrival, hydroponic growth, and Ark boarding.
2. **Wave B (After ChatGPT/Dots UI & Render Branches Merge):**
   - Wire `inspectPortableSave` preview into Archive import confirmation in `src/ui/HudScene.ts`.
   - Derive the HUD sector counter denominator from `ZONES` (6 zones, not `/ 05`) in `src/ui/HudScene.ts`.
   - Re-run `npm run perf:smoke` and evaluate any remaining FPS bottlenecks.

## 4. Merge & Contribution Protocol

- Fetch `origin/main` before every branch and before every merge; never force-push or overwrite remote commits.
- Keep commits small, atomic, and meaningful; merge with `--merge` (preserving individual commits) once `npm test` and `npm run build` pass locally.
- Group related atomic commits into focused PRs to stay safely under the Vercel Hobby 100-deployments/24h preview rate limit (`api-deployments-free-per-day`).
- Run debugging, diff review against all unmerged remote branches, and local verification (`npm test`, `npm run build`, `npm run perf:smoke`) before merging each substantial slice.
