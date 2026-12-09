# Neonstead implementation tasks

## Task 1: Align design/tooling documentation with the implemented game

**Description:** Update stale documentation so future work starts from the real five-chapter implementation and current dependency set rather than the older three-chapter plan.

**Acceptance criteria:**
- [x] `docs/GAME_DESIGN.md` says Chapters 1–5 are playable and accurately describes epilogue/freeroam state.
- [x] `docs/TOOLBELT.md` no longer claims removed runtime dependencies are integrated.
- [x] `README.md` links the roadmap.

**Verification:**
- [x] `npm test` passes.
- [x] Documentation contains no stale “Chapters 4 and 5 are design intent” claim.

**Dependencies:** None

**Files likely touched:**
- `docs/GAME_DESIGN.md`
- `docs/TOOLBELT.md`
- `README.md`

**Estimated scope:** Small: 1–3 files

---

## Task 2: Add versioned save migrations with regression coverage

**Description:** Introduce an explicit `saveVersion` field and migration pipeline so future persistent systems can evolve without breaking existing expeditions.

**Acceptance criteria:**
- [x] New saves include a numeric save version.
- [x] Existing unversioned saves load through a migration path.
- [x] Unknown future versions fail safely rather than corrupting runtime state.
- [x] Migration preserves story, crew, structures, caches, upgrades and crew skills.

**Verification:**
- [x] Focused tests pass: `npm test -- src/systems/state.test.ts`
- [x] Full tests pass: `npm test`
- [x] Build succeeds: `npm run build`

**Dependencies:** None

**Files likely touched:**
- `src/systems/state.ts`
- `src/systems/state.test.ts`

**Estimated scope:** Small: 1–2 files

---

## Task 3: Add caravan state, data model and persistence foundation

**Description:** Define the first caravan settlers as data and extend game state with a small persistent record of their presence, request progress and dialogue-relevant flags.

**Acceptance criteria:**
- [x] At least three named settlers are defined in data with role, color, position/camp anchor and dialogue lines.
- [x] State tracks caravan arrival and per-settler request completion without large nested mutable objects.
- [x] Caravan state round-trips through save/load.
- [x] Caravan arrival is derived from story progress for existing saves where possible.

**Verification:**
- [x] Focused tests pass: `npm test -- src/systems/state.test.ts src/data/colony.test.ts` if present, otherwise the nearest affected tests.
- [ ] Full tests pass: `npm test`

**Dependencies:** Task 2

**Files likely touched:**
- `src/data/colony.ts` or new `src/data/caravan.ts`
- `src/systems/state.ts`
- `src/systems/state.test.ts`

**Estimated scope:** Medium: 3–5 files

---

## Task 4: Render the caravan camp and settler NPCs after Chapter 2

**Description:** Add a compact visible caravan camp near the Field Habitat/road and render settler sprites only after the caravan arrives.

**Acceptance criteria:**
- [x] Caravan camp is visible in the world after Chapter 2 completion.
- [x] At least three settler sprites appear at deterministic positions.
- [x] No caravan objects appear before arrival.
- [x] New static art uses the atlas/caching/performance conventions.

**Verification:**
- [x] Tests pass: `npm test`
- [x] Build succeeds: `npm run build`
- [x] Manual check: Chapter 2-completed save shows the camp; a new game does not.

**Dependencies:** Task 3

**Files likely touched:**
- `src/scenes/ColonyScene.ts`
- `src/scenes/art.ts` or new caravan art module
- `src/entities/sprites.ts` or `src/entities/pixelArt.ts`

**Estimated scope:** Medium: 3–5 files

---

## Task 5: Add settler dialogue, interaction targeting and chapter-aware presence

**Description:** Make settlers interactable through the existing target/interact pipeline, with dialogue reflecting the current chapter and epilogue state.

**Acceptance criteria:**
- [x] Each settler can be targeted and interacted with using the normal interaction system.
- [x] Dialogue varies by story chapter or major progression state.
- [x] Settlers do not block main story targets or pathfinding.
- [x] Interaction effects use existing feedback/audio conventions.

**Verification:**
- [x] Focused tests pass: `npm test -- src/systems/state.test.ts`
- [x] Full tests pass: `npm test`
- [x] Manual gameplay check confirms prompt and message card.

**Dependencies:** Task 4

**Files likely touched:**
- `src/systems/state.ts`
- `src/systems/state.test.ts`
- `src/scenes/ColonyScene.ts`

**Estimated scope:** Medium: 3–5 files

---

## Task 6: Add a small settler request or colony-comfort interaction

**Description:** Add one concrete non-main-story interaction that makes the caravan systemic rather than decorative, such as a blanket repair, food-sharing, or habitat comfort request.

**Acceptance criteria:**
- [x] One settler request can be accepted, completed and persisted.
- [x] Completion grants a visible reward or small colony bonus.
- [x] The request cannot be repeated accidentally.
- [x] Completion works for migrated saves.

**Verification:**
- [x] New regression tests cover accept/complete/reload behavior.
- [x] `npm run ci` passes.

**Dependencies:** Task 5

**Files likely touched:**
- `src/data/caravan.ts`
- `src/systems/state.ts`
- `src/systems/state.test.ts`
- possibly `src/ui/HudScene.ts`

**Estimated scope:** Medium: 3–5 files

---

## Task 7: Improve chapter completion messaging and epilogue guidance

**Description:** Make chapter endings explain what changed mechanically and give the player a clear continuing thread after the Ark wakes.

**Acceptance criteria:**
- [x] Chapter completion screens include a concise unlocked/changed summary.
- [x] Epilogue objective text offers concrete optional activities rather than only “story complete”.
- [x] No ending text contradicts the visible caravan/Ark state.

**Verification:**
- [x] Tests pass: `npm test`
- [x] Manual check of at least one chapter ending and epilogue state.

**Dependencies:** Task 5

**Files likely touched:**
- `src/data/story.ts`
- `src/systems/state.ts`
- `src/ui/HudScene.ts`

**Estimated scope:** Small/Medium: 2–4 files

---

## Task 8: Add lightweight crew/settler schedule movement

**Description:** Move a small number of NPCs between deterministic anchors according to day/time/weather without introducing a heavy simulation.

**Acceptance criteria:**
- [x] Crew or settlers use at least two schedule anchors, such as work/rest.
- [x] Movement is deterministic, bounded and saved/loaded safely.
- [x] NPC count and update frequency preserve the 60 FPS budget.
- [x] NPCs do not collide incorrectly with the player or interaction targeting.

**Verification:**
- [x] Schedule unit tests pass.
- [x] `npm run ci` passes.
- [x] Manual gameplay check at day and night.

**Dependencies:** Task 6

**Files likely touched:**
- `src/data/caravan.ts` or new schedule module
- `src/systems/state.ts`
- `src/scenes/ColonyScene.ts`

**Estimated scope:** Medium: 3–5 files

---

## Task 9: Expand interiors where they reinforce the living-colony loop

**Description:** Add one high-value interior or interior station that supports the colony fantasy, prioritizing Water Condenser, Signal Relay or Sky Scanner.

**Acceptance criteria:**
- [x] One additional structure/landmark interior is enterable and exitable.
- [x] At least one interior station performs a real game action.
- [x] Collision prevents trapping or unreachable stations.
- [x] Existing interiors still work.

**Verification:**
- [x] Interior tests pass: `npm test -- src/systems/interiors.test.ts`
- [x] Full tests pass: `npm test`
- [x] Manual gameplay check of entry, station and exit.

**Dependencies:** Task 7

**Files likely touched:**
- `src/data/interiors.ts`
- `src/systems/interiors.ts`
- `src/scenes/interiorArt.ts`
- `src/scenes/ColonyScene.ts`

**Estimated scope:** Medium: 3–5 files
---

## Task 10: Give recruited crew lightweight daily routines

**Description:** Move recruited crew between role-relevant work anchors and shelter/rest anchors using deterministic schedules, while unrecruited crew remain at their rescue positions.

**Acceptance criteria:**
- [ ] Each recruited crew member has at least one work anchor and one rest anchor.
- [ ] Unrecruited crew remain stationary at their existing rescue positions.
- [ ] Crew movement is deterministic, weather-aware, bounded and not persisted as hidden simulation state.
- [ ] Crew interaction targets follow the visible crew position without breaking recruitment or dialogue.
- [ ] Movement preserves the bounded NPC/rendering budget.

**Verification:**
- [ ] Crew schedule unit tests pass.
- [ ] Target synchronization regression tests pass.
- [ ] `npm run ci` passes.
- [ ] Manual gameplay check at work and rest times.

**Dependencies:** Task 8

**Files likely touched:**
- `src/data/colony.ts`
- `src/systems/schedules.ts`
- `src/systems/state.ts`
- `src/scenes/ColonyScene.ts`

**Estimated scope:** Medium: 4–6 files

---

## Task 11: Make habitat capacity and colony comfort visible

**Description:** Represent shelter capacity and colony comfort as readable derived colony state, with one small meaningful effect and no micromanagement.

**Acceptance criteria:**
- [ ] Habitat tier and occupied crew/settler count produce a clear capacity value.
- [ ] Colony comfort is derived transparently from existing structures/people rather than manually managed.
- [ ] Comfort affects at least one small renewable bonus or request outcome.
- [ ] HUD exposes the values compactly without blocking gameplay.
- [ ] Derived state does not require new save fields unless necessary.

**Verification:**
- [ ] Colony state unit tests pass.
- [ ] HUD/unit tests cover compact display logic where practical.
- [ ] `npm run ci` passes.
- [ ] Manual check with sparse and developed colonies.

**Dependencies:** Task 10

**Files likely touched:**
- `src/systems/state.ts`
- `src/ui/HudScene.ts`
- `src/ui/hudLayout.ts`
- possibly `src/data/colony.ts`

**Estimated scope:** Medium: 3–5 files

---

## Task 12: Add the Signal Relay interior

**Description:** Make the Signal Relay enterable with a readable control room and one useful real game action, following the Water Condenser interior pattern.

**Acceptance criteria:**
- [ ] Signal Relay interior is enterable and exitable when built.
- [ ] At least one relay station performs a real game action without duplicating the main-story activation incorrectly.
- [ ] Collision prevents trapping or unreachable stations.
- [ ] Existing interiors continue to pass layout tests.

**Verification:**
- [ ] Interior tests pass.
- [ ] Full tests pass.
- [ ] Manual gameplay check of entry, station and exit.

**Dependencies:** Task 9

**Files likely touched:**
- `src/data/interiors.ts`
- `src/scenes/interiorArt.ts`
- `src/systems/state.ts`
- `src/systems/interiors.test.ts`

**Estimated scope:** Medium: 3–5 files

