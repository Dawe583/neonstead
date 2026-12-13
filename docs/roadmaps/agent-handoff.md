# Neonstead — Portable Agent & Harness Handoff

**Repository:** `Dawe583/neonstead` (`https://github.com/Dawe583/neonstead`)  
**Verified `main` HEAD:** `32f1e4c` (`v0.4.0`) — 2026-12-13  
**Verified local checks on `main`:** `npm test` (54 test files, 836 tests passed), `npm run build` (`tsc --noEmit && vite build` passed)

Drop this file into any agent or harness (Devin, ChatGPT/Dots, Codex, Claude Code, Cursor) to continue work safely without duplicating already-shipped features or conflicting with parallel branches. Every status claim below was verified directly against `main` at `32f1e4c` (not taken from older roadmap baselines).

---

## 1. What Is Already Completed on `main`

### Earlier Devin Game Developer work (PRs #1–#18, merged)
Built the playable foundation and core RPG loops before the ChatGPT/Dots parallel wave:
- **Narrative & world:** Story Chapters 2–3 (**PR #3**), Chapters 4–5 (**PR #11**), colony & crew depth (**PR #4**), building interiors (**PR #13**).
- **Art, rendering & feel:** Pixel art overhaul (**PR #7**), detailed characters (**PR #8**), bigger structures (**PR #10**), crisp HiDPI rendering (**PR #16**), opening hook & game feel (**PR #17**), playtest & audio polish (**PR #5**).
- **Systems, UI & delivery:** Weather, manual save slots & settings (**PR #12**), HUD scaling & collapsible panels (**PR #18**), game-dev toolbelt (**PR #9**), PWA offline shell (**PR #14**), Vercel deployment setup (**PR #15**).
- **Standalone FPS optimization:** Deferred (not independently verified); see Section 4 for overlap with subsequent `main` commits and active branches.

### ChatGPT / Dots agent wave already merged on `main` (before `32f1e4c`)
- **World & content:** 320×256 world with **6 zones** (`flats`, `ruins`, `dunes`, `canopy`, `coast`, `strand` / Saltstrand Flats) and **83 expedition sites** (`src/data/expedition.ts`), schema-42 saves with backup reads and portable export/import, Ember Flats Blender/glTF prototype (`prototypes/ember-flats/`).
- **Touch & pointer controls (W1 in source):** `src/ui/fieldPointer.ts` (`FieldPointer`) wired in `src/ui/HudScene.ts` drives single-contact ground drag steering (10 CSS-px dead zone, 8-way direction snapping, control vs. field ownership, safe resets) and action prompt clicks/taps; already documented in `README.md`.
- **Sector counter & HUD layout:** `src/ui/sectorMap.ts` (`sectorProgress`) already derives `zoneCount = Object.keys(ZONES).length` (`06`). Note: `CH. ${activeChapter.number} / 05` in `src/ui/HudScene.ts` is the **5-chapter** counter, not sectors.
- **PWA & release docs:** `public/sw.js` already scopes to `neonstead-v1`, verifies entry/assets before publishing `index.html`, falls back to the previous valid shell, and leaves unrelated origin caches untouched. `README.md` and `docs/RELEASE.md` already reflect `0.4.0` and `tools/perf-smoke.mjs` budgets.
- **Performance on `main`:** Terrain bake speedup (PR #213), exact camera scenery culling (PR #215), shoreline render reduction (`9c04a9a`), batched HUD map fills (`86f93b6`), deferred Photo-mode HUD work (`0209d7d`), aurora deduplication (`eb76770`, `b91c6b1`), skipping transparent room overlays (`72bc943`).

### Completed & merged in this session (all on `main`)
1. **[PR #217](https://github.com/Dawe583/neonstead/pull/217) (merged)** — Added `docs/roadmaps/concurrent-dev-plan.md`: 7-layer architecture map from Understand Anything, active branch conflict map, FPS overlap analysis, and merge-safe Wave A / Wave B plan.
2. **[PR #218](https://github.com/Dawe583/neonstead/pull/218) (merged)** — `src/systems/journal.ts` + `src/systems/journal.test.ts`:
   - Derived `sectorOrder` dynamically from `ZONES` so the 6th zone (`strand` / Saltstrand Flats) appears in the journal.
   - Added `epilogueNextStop(s)` and the `epilogue-next-stop` journal entry prioritizing Ark restoration projects → caravan requests → charted sites → uncharted sites → Ember Flats campfire return.
3. **[PR #219](https://github.com/Dawe583/neonstead/pull/219) (merged)** — `src/systems/saveFiles.ts`, `src/systems/saveFiles.test.ts`, `src/systems/storyJourney.test.ts`:
   - Added non-mutating `inspectPortableSave(serialized)` validating byte size (`<= 128 KB`), JSON, envelope format/version, future schema rejection (`> 42`), legacy migration detection, and returning a typed preview (`day`, `chapter`, `story`, `crewCount`, `structuresCount`, `schemaVersion`, `migrated`, `gameVersion`, `exportedAt`).
   - Added deterministic 5-chapter story journey suite (`src/systems/storyJourney.test.ts`) playing Chapters 1 → 5 → Epilogue via real `interact()` calls with portable-save export/inspect/reload round-trips at every chapter boundary.
4. **Codebase indexing & environment:**
   - Indexed with Understand Anything (`173` files, `807` nodes, `980` edges, `7` layers, `0` validation issues). `.ua/` is untracked (not in git), so fresh VMs need to re-index; the approved Devin repo blueprint now installs `pnpm` automatically during `initialize`.
   - Saved durable project findings in Bot shared memory (`neonstead.md`).

---

## 2. Verified Roadmap Status (Against Source at `32f1e4c`)

Reference docs: `docs/roadmaps/neonstead-web.md` (W1–W7; note its baseline table predates `32f1e4c`), `docs/roadmaps/concurrent-dev-plan.md`, `docs/roadmaps/neonstead-ue5.md` (U0–U6), `docs/RELEASE.md`.

| Track | Verified Status at `32f1e4c` | Already in Source | Actually Remaining |
| --- | --- | --- | --- |
| **Wave A** (`concurrent-dev-plan.md`) | **Done** | PRs #217, #218, #219 merged | None |
| **W1** Touch & pointer playability | **Implemented in source; device QA open** | `FieldPointer` drag steering + action tap/click in `src/ui/fieldPointer.ts` & `src/ui/HudScene.ts`; documented in `README.md` | Physical touchscreen & WebKit E2E verification (part of W7 release gate) |
| **W2** Small-screen layout & focus | **In progress on unmerged branches** | `hudLayout.ts`, `fieldReadout.ts`, `hudKey.ts` in `main`; `neonstead-gameplay-controls` & `glowhouse-handoff-2026-12-13` actively edit HUD/focus | Wait for those branches to merge, then verify short-screen dossier reflow, 44px touch targets, Tab/Shift+Tab order, and screen-reader/status labels |
| **W3** Storage-failure protection & save preview | **Partial** | `saveSlot()` returns `boolean` (used by `HudScene.ts`); backup reads/restore; `inspectPortableSave()` (**PR #219**) | `save()` (`src/systems/state.ts:2443`) still swallows storage errors and returns `void`; no persistent unsaved indicator/retry in `ColonyScene`/`HudScene`; `HudScene.ts:1723` (`importPortableSlot`) still calls `importSlot()` directly without showing `inspectPortableSave()` preview/overwrite confirmation |
| **W4** First shelter & readable frontier | **Mostly done** | 6 zones (`ZONES`), `sectorProgress()` uses `zoneCount`, 6-zone journal `sectorOrder` (**PR #218**) | Verify first-shelter shortage/exhaustion flow; ensure site lock & next-opportunity consistency in journal/map; update 2 stale prose lines in `README.md` (lines 38 & 42 still say "four regions beyond Ember Flats" and "five frontier landmarks") |
| **W5** Story proof & epilogue return point | **Mostly done** | Deterministic 5-chapter journey suite with save round-trips (**PR #219**) and `epilogueNextStop()` (**PR #218**) | Add migrated late-save fixture reaching the same ending, alternate-order/scarce-resource journey cases, and post-Ark expedition recording |
| **W6** Visual identity & lighting legibility | **In progress on unmerged branches** | Active work on `graphics/signal-dusk`, `dots-david-1213/neonstead-render-safety`, `dots/glowhouse-handoff-2026-12-13`, `blender/living-frontier` | Do not edit scene/lighting/interior art until those branches merge; then run day/night/storm legibility + reduced-motion checks |
| **W7** Web release evidence & QA gate | **Open** | `tools/ci-local.sh`, `tools/perf-smoke.mjs`, safe `public/sw.js`, `0.4.0` `docs/RELEASE.md` | Execute full manual playtest matrix in `docs/RELEASE.md`, responsive viewport matrix (320×568 to 1920×1080), Chromium + WebKit + real touch tests, and offline/upgrade SW E2E checks |
| **UE5 track** (`neonstead-ue5.md`, U0–U6) | **Separate track** | Planning doc + `prototypes/ember-flats/` | Keep isolated from web Phaser PRs |

---

## 3. Do-Not-Touch Hot Files (Active Unmerged Branches)

Always run `git fetch origin && git branch -r --no-merged origin/main` before editing. **Avoid modifying these files until the corresponding branch merges or closes:**

| Unmerged Branch | Hot Files (Avoid Concurrent Edits) |
| --- | --- |
| `origin/dots-david-1213/neonstead-render-safety` | `src/scenes/lighting.ts`, `src/scenes/lightingMask.test.ts`, `tools/perf-smoke.mjs`, `tools/perf-smoke.test.mjs` |
| `origin/dots-david-1213/neonstead-gameplay-controls` | `src/ui/HudScene.ts`, `src/ui/atlasInput.test.ts`, `src/ui/journalFocus.test.ts` |
| `origin/dots/glowhouse-handoff-2026-12-13` | `src/scenes/interiorArt.ts`, `src/ui/HudScene.ts`, `src/ui/fieldReadout.ts`, `src/ui/hudSurface.test.ts` |
| `origin/graphics/signal-dusk` | `src/scenes/ColonyScene.ts`, `src/scenes/buildings.ts`, `src/scenes/ground.ts`, `src/scenes/lighting.ts`, `src/scenes/interiorArt.ts`, `src/scenes/expeditionArt.ts`, `src/scenes/pixels.ts`, `src/entities/sprites.ts`, `src/ui/HudScene.ts`, `src/ui/dusk.ts`, `src/main.ts` |
| `origin/blender/living-frontier` | `blender/*`, `prototypes/ember-flats/*`, `src/scenes/ColonyScene.ts`, `src/ui/HudScene.ts` |
| Open PRs #210 & #211 | `prototypes/ember-flats/*` (commits `4d79d29`, `e36bd67` are already integrated on `main` via `9c2ba83`) |

---

## 4. Paused FPS Work (Overlap & Resume Condition)

- **Status:** Deferred / not independently verified.
- **Overlap:** Already-merged perf work on `main` (Section 1) plus active unmerged `origin/dots-david-1213/neonstead-render-safety` (`src/scenes/lighting.ts`, `tools/perf-smoke.mjs`) and `origin/graphics/signal-dusk`.
- **When to resume:** Only after `neonstead-render-safety` and `signal-dusk` merge or close. Re-baseline on `main` with `npm run perf:smoke` against `tools/perf-smoke.mjs` budgets before making new FPS changes.

---

## 5. Recommended Next Steps (Verified, Zero Duplicate Work)

### Immediate — Merge-Safe Right Now (`src/systems/`, tests, docs)
1. **W3 autosave error surfacing (`src/systems/state.ts` + `src/systems/state.test.ts`):**
   - **Important API invariant:** `saveSlot(s, slot)` already returns `boolean` and callers (`HudScene.ts:1778`) check truthiness directly — **do not** change `saveSlot()` to return an object (a truthy error object would break callers).
   - Keep `saveSlot(): boolean` intact; have `save(s)` return `boolean` (or add separate `trySave` / `trySaveSlot` helpers returning typed failure reasons `'quota' | 'denied' | 'unknown'`) and add unit tests for denied storage, quota failure on backup/primary writes, and corrupt primary + valid backup recovery.
2. **W5 migrated late-save & edge-case journey tests (`src/systems/storyJourney.test.ts`):**
   - Add regression tests proving a migrated pre-42 late save reaches the same epilogue state, alternate resource/rest ordering does not soft-lock, and completed-fleet / repeatable-care cooldown invariants hold.
3. **W4/W7 `README.md` factual alignment (`README.md` lines 38 & 42):**
   - Update only the two stale prose counts ("four regions beyond Ember Flats" → five regions beyond Ember Flats / six zones total; "five frontier landmarks" → current frontier site registry). Keep `0.4.0` and the already-accurate touch control table untouched.

### Wave B — After Active UI & Render Branches Merge
1. **W3 UI wiring (`src/ui/HudScene.ts`, `src/scenes/ColonyScene.ts`):**
   - Wire `inspectPortableSave()` into `importPortableSlot()` (`src/ui/HudScene.ts:1723`) to show a day/chapter/migration preview and overwrite confirmation before calling `importSlot()`.
   - Surface a persistent, non-spamming unsaved indicator + retry path when `save()` fails.
2. **W2 & W6 verification:** After `neonstead-gameplay-controls`, `glowhouse-handoff-2026-12-13`, `neonstead-render-safety`, and `signal-dusk` merge, audit short-screen dossier layout, keyboard focus order, and lighting/reduced-motion legibility.
3. **W7 release gate & FPS re-baseline:** Run `npm run ci`, `npm run perf:smoke`, the `docs/RELEASE.md` manual playtest matrix, responsive viewports, real touchscreen + WebKit checks, and offline/upgrade SW tests.

---

## 6. Agent Working Rules & Verification Commands

- **Branch & merge hygiene:** Always branch from fresh `origin/main`. Never force-push or overwrite remote branches. Keep commits small and atomic, grouped into focused PRs (David wants frequent GitHub contributions, while staying within the **Vercel Hobby 100 deployments / 24h** preview quota).
- **Authoritative local verification:**
  ```sh
  npm test            # Vitest suite (54 files, 836 tests at 32f1e4c)
  npm run build       # tsc --noEmit && vite build
  npm run perf:smoke  # Chromium renderer smoke (when touching render/UI)
  npm run ci          # Full local CI wrapper (tools/ci-local.sh)
  ```
- **Known pre-existing warnings (not regressions):** Vite >500 kB chunk warning on `phaser`/`index` bundles; 11 moderate advisories reported by `npm ci`.
- **Devin-specific constraints from David:** Maximum **1** child session at a time (sequential work, no fan-out) and use the least expensive capable model per task.
