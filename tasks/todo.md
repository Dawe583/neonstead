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
- [ ] New saves include a numeric save version.
- [ ] Existing unversioned saves load through a migration path.
- [ ] Unknown future versions fail safely rather than corrupting runtime state.
- [ ] Migration preserves story, crew, structures, caches, upgrades and crew skills.

**Verification:**
- [ ] Focused tests pass: `npm test -- src/systems/state.test.ts`
- [ ] Full tests pass: `npm test`
- [ ] Build succeeds: `npm run build`

**Dependencies:** None

**Files likely touched:**
- `src/systems/state.ts`
- `src/systems/state.test.ts`

**Estimated scope:** Small: 1–2 files

---

## Task 3: Add caravan state, data model and persistence foundation

**Description:** Define the first caravan settlers as data and extend game state with a small persistent record of their presence, request progress and dialogue-relevant flags.

**Acceptance criteria:**
- [ ] At least three named settlers are defined in data with role, color, position/camp anchor and dialogue lines.
- [ ] State tracks caravan arrival and per-settler request completion without large nested mutable objects.
- [ ] Caravan state round-trips through save/load.
- [ ] Caravan arrival is derived from story progress for existing saves where possible.

**Verification:**
- [ ] Focused tests pass: `npm test -- src/systems/state.test.ts src/data/colony.test.ts` if present, otherwise the nearest affected tests.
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
- [ ] Caravan camp is visible in the world after Chapter 2 completion.
- [ ] At least three settler sprites appear at deterministic positions.
- [ ] No caravan objects appear before arrival.
- [ ] New static art uses the atlas/caching/performance conventions.

**Verification:**
- [ ] Tests pass: `npm test`
- [ ] Build succeeds: `npm run build`
- [ ] Manual check: Chapter 2-completed save shows the camp; a new game does not.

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
- [ ] Each settler can be targeted and interacted with using the normal interaction system.
- [ ] Dialogue varies by story chapter or major progression state.
- [ ] Settlers do not block main story targets or pathfinding.
- [ ] Interaction effects use existing feedback/audio conventions.

**Verification:**
- [ ] Focused tests pass: `npm test -- src/systems/state.test.ts`
- [ ] Full tests pass: `npm test`
- [ ] Manual gameplay check confirms prompt and message card.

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
- [ ] One settler request can be accepted, completed and persisted.
- [ ] Completion grants a visible reward or small colony bonus.
- [ ] The request cannot be repeated accidentally.
- [ ] Completion works for migrated saves.

**Verification:**
- [ ] New regression tests cover accept/complete/reload behavior.
- [ ] `npm run ci` passes.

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
- [ ] Chapter completion screens include a concise unlocked/changed summary.
- [ ] Epilogue objective text offers concrete optional activities rather than only “story complete”.
- [ ] No ending text contradicts the visible caravan/Ark state.

**Verification:**
- [ ] Tests pass: `npm test`
- [ ] Manual check of at least one chapter ending and epilogue state.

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
- [ ] Crew or settlers use at least two schedule anchors, such as work/rest.
- [ ] Movement is deterministic, bounded and saved/loaded safely.
- [ ] NPC count and update frequency preserve the 60 FPS budget.
- [ ] NPCs do not collide incorrectly with the player or interaction targeting.

**Verification:**
- [ ] Schedule unit tests pass.
- [ ] `npm run ci` passes.
- [ ] Manual gameplay check at day and night.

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
- [ ] One additional structure/landmark interior is enterable and exitable.
- [ ] At least one interior station performs a real game action.
- [ ] Collision prevents trapping or unreachable stations.
- [ ] Existing interiors still work.

**Verification:**
- [ ] Interior tests pass: `npm test -- src/systems/interiors.test.ts`
- [ ] Full tests pass: `npm test`
- [ ] Manual gameplay check of entry, station and exit.

**Dependencies:** Task 7

**Files likely touched:**
- `src/data/interiors.ts`
- `src/systems/interiors.ts`
- `src/scenes/interiorArt.ts`
- `src/scenes/ColonyScene.ts`

**Estimated scope:** Medium: 3–5 files
