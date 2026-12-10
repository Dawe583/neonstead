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
- [x] Each recruited crew member has at least one work anchor and one rest anchor.
- [x] Unrecruited crew remain stationary at their existing rescue positions.
- [x] Crew movement is deterministic, weather-aware, bounded and not persisted as hidden simulation state.
- [x] Crew interaction targets follow the visible crew position without breaking recruitment or dialogue.
- [x] Movement preserves the bounded NPC/rendering budget.

**Verification:**
- [x] Crew schedule unit tests pass.
- [x] Target synchronization regression tests pass.
- [x] `npm run ci` passes.
- [x] Manual gameplay check at work and rest times.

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
- [x] Habitat tier and occupied crew/settler count produce a clear capacity value.
- [x] Colony comfort is derived transparently from existing structures/people rather than manually managed.
- [x] Comfort affects at least one small renewable bonus or request outcome.
- [x] HUD exposes the values compactly without blocking gameplay.
- [x] Derived state does not require new save fields unless necessary.

**Verification:**
- [x] Colony state unit tests pass.
- [x] HUD/unit tests cover compact display logic where practical.
- [x] `npm run ci` passes.
- [x] Manual check with sparse and developed colonies.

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
- [x] Signal Relay interior is enterable and exitable when built.
- [x] At least one relay station performs a real game action without duplicating the main-story activation incorrectly.
- [x] Collision prevents trapping or unreachable stations.
- [x] Existing interiors continue to pass layout tests.

**Verification:**
- [x] Interior tests pass.
- [x] Full tests pass.
- [x] Manual gameplay check of entry, station and exit.

**Dependencies:** Task 9

**Files likely touched:**
- `src/data/interiors.ts`
- `src/scenes/interiorArt.ts`
- `src/systems/state.ts`
- `src/systems/interiors.test.ts`

**Estimated scope:** Medium: 3–5 files


---

## Task 13: Add the Sky Scanner interior and weather-charged scanning

**Description:** Make the Sky Scanner enterable and give it a scanning station whose reward reacts to sky/weather conditions, reinforcing weather preparation rather than duplicating the relay exactly.

**Acceptance criteria:**
- [x] Sky Scanner interior is enterable and exitable when built.
- [x] A scan station performs a real game action with a bounded once-per-day cooldown.
- [x] Aurora or another readable sky condition can improve the scan reward.
- [x] Cooldown state migrates and survives save/load.
- [x] Collision prevents trapping or unreachable stations.

**Verification:**
- [x] Scan state tests pass.
- [x] Interior tests pass.
- [x] `npm run ci` passes.
- [x] Manual gameplay check of entry, station and exit.

**Dependencies:** Task 12

**Files likely touched:**
- `src/data/interiors.ts`
- `src/scenes/interiorArt.ts`
- `src/systems/state.ts`
- `src/systems/interiors.test.ts`

**Estimated scope:** Medium: 4–6 files

---

## Task 14: Harden saves against interrupted writes

**Description:** Add backup/ recovery behavior around localStorage saves so a crashed or partial write does not destroy the player's expedition.

**Acceptance criteria:**
- [x] Save writes retain a valid previous backup before replacing the primary save.
- [x] Loading falls back to the backup when the primary save is missing or corrupt.
- [x] Save slots receive the same protection as the autosave.
- [x] Backup data still passes versioned migrations.
- [x] Corrupt primary and corrupt backup both fail safely without crashing.

**Verification:**
- [x] Save corruption/fallback regression tests pass.
- [x] Existing migration tests pass.
- [x] `npm run ci` passes.
- [x] Manual browser save/continue check.

**Dependencies:** Task 2

**Files likely touched:**
- `src/systems/state.ts`
- `src/systems/state.test.ts`

**Estimated scope:** Small/Medium: 2 files

---

## Task 15: Add a second crop with a distinct colony use

**Description:** Expand farming beyond Lumenleaf with one additional crop that has a clear non-duplicate use in colony preparation, settler requests or restoration.

**Acceptance criteria:**
- [x] The new crop has seed, growth, harvest and inventory behavior covered by tests.
- [x] Its use is distinct from Lumenleaf energy restoration.
- [x] Existing Lumenleaf behavior and saves migrate safely.
- [x] HUD inventory remains compact and readable.
- [x] Farming does not become required grinding for main-story completion.

**Verification:**
- [x] Farming/economy unit tests pass.
- [x] Migration tests pass.
- [x] `npm run ci` passes.
- [x] Manual gameplay check of plant, water, harvest and use.

**Dependencies:** Task 11

**Files likely touched:**
- `src/data/colony.ts`
- `src/systems/state.ts`
- `src/ui/HudScene.ts`
- `src/scenes/ColonyScene.ts`

**Estimated scope:** Large: 5–8 files


---

## Task 16: Add a foundry conversion station for surplus alloy

**Description:** Give the Scrap Foundry an active interior station that converts surplus alloy into circuits once per day, with higher tiers improving the conversion output without replacing passive production.

**Acceptance criteria:**
- [x] The conversion cost, output, cooldown and energy cost are covered by tests.
- [x] The station requires a built Scrap Foundry and higher tiers improve output.
- [x] Existing saves migrate safely with the new conversion cooldown.
- [x] The interaction is available inside the Scrap Foundry interior.
- [x] Passive dawn production remains unchanged.

**Verification:**
- [x] Economy unit tests pass.
- [x] Migration tests pass.
- [x] Interior tests pass.
- [x] `npm run ci` passes.
- [x] Manual gameplay check of the conversion station.

**Dependencies:** Task 15

**Files likely touched:**
- `src/systems/state.ts`
- `src/data/interiors.ts`
- `src/systems/state.test.ts`
- `src/systems/interiors.test.ts`

**Estimated scope:** Small/Medium: 4 files

---

## Task 17: Add weather preparation choices with meaningful tradeoffs

**Description:** Use existing weather and camp systems to create a small preparation decision before severe weather, such as securing shelters for comfort or exposing collectors for extra resources.

**Acceptance criteria:**
- [x] At least one preparation choice persists per day and is covered by tests.
- [x] Weather state affects the result in a predictable deterministic way.
- [x] The choice has a tradeoff rather than a strictly dominant outcome.
- [x] Existing weather schedules and migration behavior remain safe.

**Verification:** weather/economy tests, migration tests, `npm run ci`, manual gameplay check.

**Dependencies:** Task 16

**Estimated scope:** Medium: 4–6 files

---

## Task 18: Add visible construction stages for colony projects

**Description:** Replace instant appearance-only construction with lightweight visible project stages for at least one colony structure while preserving current instant build mechanics where needed.

**Acceptance criteria:**
- [x] Project state serializes and migrates safely.
- [x] Construction has a visible intermediate state in the world.
- [x] The main quest cannot soft-lock during staged construction.
- [x] Tests cover completion and save/load behavior.

**Verification:** state/scene tests, migration tests, `npm run ci`, manual gameplay check.

**Dependencies:** Task 17

**Estimated scope:** Large: 6–9 files


---

## Task 19: Add separate music and effects mixing controls

**Description:** Split the current single audio volume control into master, music and effects mixing controls while preserving existing music on/off behavior and reduced-motion settings.

**Acceptance criteria:**
- [x] Master, music and effects volumes persist independently.
- [x] Existing settings load safely with defaults for missing values.
- [x] Music mute still does not mute interaction cues.
- [x] Settings UI remains compact and readable.
- [x] Audio tests cover independent gain scaling.

**Verification:** settings/audio unit tests pass, `npm run ci` passes, manual settings check.

**Dependencies:** Task 18

**Files likely touched:** `src/systems/settings.ts`, `src/systems/audio.ts`, `src/ui/HudScene.ts`

**Estimated scope:** Medium: 4–6 files

---

## Task 20: Add scalable HUD text and colorblind-safe objective markers

**Description:** Add a player-facing HUD scale setting and make objective markers distinguishable by shape/icon rather than color alone.

**Acceptance criteria:**
- [x] HUD scale persists and changes canvas HUD layout legibly.
- [x] Objective/target markers remain distinguishable without relying on hue.
- [x] Compact HUD panels still fit small windows.
- [x] Settings and layout behavior are covered by tests where practical.

**Verification:** HUD/layout tests pass, `npm run ci` passes, manual small/large window check.

**Dependencies:** Task 19

**Estimated scope:** Large: 5–8 files


---

## Task 21: Complete all caravan settler request chains

**Description:** Generalize Mira’s one-off request flow so Tobin and Ila can also accept, progress, complete and persist their item requests using their existing data and dialogue.

**Acceptance criteria:**
- [x] All three settlers expose accept/complete states through interactions.
- [x] Each request consumes the correct distinct item and rewards completion exactly once.
- [x] Completed requests persist through save/load.
- [x] Epilogue guidance accounts for unfinished settler requests.
- [x] Existing Mira behavior remains compatible with migrated saves.

**Verification:** settler/economy tests pass, migration tests pass, `npm run ci` passes, manual gameplay check.

**Dependencies:** Task 20

**Files likely touched:** `src/systems/state.ts`, `src/systems/state.test.ts`

**Estimated scope:** Small/Medium: 2–3 files

---

## Task 22: Add settler job and comfort renewable bonuses

**Description:** Use completed settler requests and colony comfort to create small deterministic dawn bonuses that feel like colony jobs without adding micromanagement.

**Acceptance criteria:**
- [x] Completed settler requests unlock distinct useful bonuses.
- [x] Colony comfort affects at least one additional non-food bonus.
- [x] Dawn income remains bounded and deterministic.
- [x] Saves migrate safely and tests cover the bonuses.

**Verification:** economy/state tests pass, migration tests pass, `npm run ci` passes, manual dawn check.

**Dependencies:** Task 21

**Estimated scope:** Medium: 3–5 files


---

## Task 23: Add epilogue Ark restoration projects

**Description:** Add optional post-story restoration stations aboard the Ark that use late-game resources, persist completion and provide useful continuing effects.

**Acceptance criteria:**
- [x] At least two distinct restoration projects are available only in the epilogue.
- [x] Costs, one-time completion, rewards and persistence are covered by tests.
- [x] Medbay restoration uses Emberroot in a way distinct from shared meals.
- [x] Hydroponics restoration creates a bounded renewable benefit.
- [x] Completed projects are visible on or around the Ark.
- [x] Existing story station behavior remains unchanged before the epilogue.

**Verification:** state/story tests pass, migration tests pass, `npm run ci` passes, manual epilogue gameplay check.

**Dependencies:** Task 22

**Files likely touched:** `src/data/story.ts`, `src/systems/state.ts`, `src/scenes/expeditionArt.ts`, tests

**Estimated scope:** Large: 5–7 files

---

## Task 24: Add remappable core input bindings

**Description:** Persist player-configurable bindings for movement, interaction, menu and quick-use actions while preserving current defaults.

**Acceptance criteria:**
- [x] Defaults match the current controls exactly.
- [x] Bindings persist and invalid saved values fall back safely.
- [x] Core gameplay actions use configurable bindings.
- [x] Settings UI explains or supports changing bindings without blocking keyboard input.
- [x] Tests cover parsing and collision behavior.

**Verification:** input/settings tests pass, `npm run ci` passes, manual gameplay check.

**Dependencies:** Task 23

**Estimated scope:** Large: 6–9 files


---

## Task 25: Add an English-ready text pipeline for the UI shell

**Description:** Add a translation lookup and move the title, pause, settings and core shell controls out of hardcoded rendering as the first vertical slice. The launch UI is English-only; the pipeline only keeps future localization possible.

**Acceptance criteria:**
- [x] English remains the default and exact fallback for missing translations.
- [x] English is enforced for the launch UI, including older stored settings.
- [x] Title, pause and settings shell labels render through the shared text pipeline.
- [x] Invalid stored language values fall back safely to English.
- [x] Tests cover translation fallback, interpolation where present and settings parsing.

**Verification:** i18n/settings tests pass, `npm run ci` passes, manual English UI check.

**Dependencies:** Task 24

**Files likely touched:** `src/systems/i18n.ts`, `src/systems/settings.ts`, `src/ui/HudScene.ts`, tests

**Estimated scope:** Medium: 4–6 files

---

## Task 26: Move core gameplay guidance and feedback into the text pipeline

**Description:** Extract the highest-frequency gameplay feedback, objectives, item/structure names and interaction prompts without changing game behavior, with consistent English launch copy.

**Acceptance criteria:**
- [x] Objectives, common feedback and action labels render in consistent English.
- [x] Dynamic numbers/resources interpolate correctly.
- [x] Missing strings visibly fall back to English rather than crashing.
- [x] Tests cover representative English interactions and old stored-language recovery.

**Verification:** state/i18n tests pass, `npm run ci` passes, manual gameplay check.

**Dependencies:** Task 25

**Estimated scope:** Large: 8–12 files

---

## Task 27: Add release versioning, changelog and launch verification docs

**Description:** Establish versioned release metadata, changelog format and a documented manual launch verification matrix matching the roadmap.

**Acceptance criteria:**
- [x] The app has a clear semantic version baseline and visible/debug-accessible version metadata.
- [x] Changelog entries describe player-facing changes accurately.
- [x] Launch verification covers web, desktop, migration, epilogue, resize/fullscreen and performance.
- [x] Docs do not claim unverified platform support.

**Verification:** docs/version tests where practical, `npm run ci` passes.

**Dependencies:** Task 26

**Estimated scope:** Small/Medium: 3–5 files


---


## Task 42: Add placeable colony decorations

Goal: let players personalize the settled colony with small, visible decorations without adding a full freeform placement system.

Behavior:

- Add three fixed decoration plots around the colony once the caravan arrives: Waylight string, Memorial planter, and Signal banner.
- Each plot shows a ghost marker before placement, charges a small thematic material cost once, then remains permanently placed and visible.
- Decorations are cosmetic and do not block movement or alter collision.
- Decoration state persists through versioned saves, portable saves, and migrations.
- Interaction prompts and feedback are English-only and fit the compact interaction label.

Verification:

- Unit tests cover eligibility, cost charging, permanent placement, duplicate-placement rejection, target positions, nonblocking movement, migration, and validation.
- Production browser verification confirms ghost and placed variants render in the pixel-art style.
- Local `npm run ci` passes.

Steps:

- Extend colony data/state and save validation.
- Add interaction targets and cost/feedback handling.
- Render cached decoration art variants in the world object layer.
- Verify production behavior and update roadmap/changelog.

---


## Task 43: Archive living-colony milestones in the expedition journal

Goal: make the journal remember post-story colony growth as well as expedition lore.

Behavior:

- Add deterministic journal entries when the caravan arrives.
- Add one entry for each completed settler request using that settler’s completion fiction.
- Add one compact entry for each placed colony decoration.
- Entries derive entirely from existing save state and require no new save fields.
- Entry order stays deterministic: opening, sectors, sites, then living-colony milestones.

Verification:

- Unit tests cover empty, caravan-arrived, completed-request and decorated states.
- Production browser check confirms the new entries paginate inside the existing journal UI.
- Local `npm run ci` passes.

Steps:

- Extend journal entry derivation and fixtures.
- Verify pagination and compact card presentation.
- Update roadmap and changelog.

---


## Task 44: Preserve completed chapter endings in the expedition journal

Goal: keep the main story rereadable after its one-time chapter completion cards disappear.

Behavior:

- Add deterministic journal entries for every completed main-story chapter.
- Chapter entries use the existing English chapter name, number and ending prose; no duplicated copy or new save fields.
- The current unfinished chapter is not archived early; the epilogue counts Chapter 05 as complete.
- Chapter entries appear after the opening entry and before sector/site/colony reference entries.

Verification:

- Unit tests cover a new game, mid-story progression and epilogue completion.
- Production browser check confirms chapter entries paginate cleanly.
- Local `npm run ci` passes.

Steps:

- Extend journal derivation from story state.
- Verify pagination and archive ordering.
- Update roadmap and changelog.

---


## Task 45: Surface colony decoration progress in the epilogue objective

Goal: make the new decoration system discoverable instead of hiding it behind unexplained ghost plots.

Behavior:

- While any decoration plot remains unplaced in the epilogue, the objective includes decoration progress as `placed/total`.
- The progress hint disappears once all decorations are placed.
- Existing settler, Ark, cache, upgrade and training priorities remain intact.
- Objective copy stays English-only and compact enough for the mission card.

Verification:

- Unit tests cover no decorations, partial progress and complete placement.
- Production browser check confirms the mission card fits the copy.
- Local `npm run ci` passes.

Steps:

- Add the objective translation and progress selection logic.
- Verify mission-card text fitting.
- Update roadmap and changelog.

---


## Task 46: Add contextual decoration placement guidance

Goal: teach decoration placement through the existing dismissible field-guidance system rather than static documentation.

Behavior:

- Standing near an unplaced decoration plot can show a decoration-specific interaction hint.
- The hint uses the player’s remapped interaction binding and is dismissible like other onboarding hints.
- The decoration hint takes priority over the generic interaction hint only for decoration targets.
- No hint appears after the decoration is placed because the target disappears.

Verification:

- Unit tests cover priority, dismissal, remapped binding text and post-placement disappearance.
- Production browser check confirms the compact field guidance card fits.
- Local `npm run ci` passes.

Steps:

- Extend hint detection and translation copy.
- Verify field guidance presentation.
- Update roadmap and changelog.

---


## Task 47: Add the Ark fabricator restoration project

Goal: deepen the epilogue restoration loop with a third project that changes a recurring production action instead of only adding lore.

Behavior:

- Add a Restore Ark fabricator station to the epilogue Ark restoration project set.
- Restoration charges 2 Alloy + 2 Circuits once, grants the existing restoration XP flow and persists through the existing `arkProjects` save collection.
- Once restored, each Scrap Foundry smelt produces one additional Circuit.
- Smelt labels and feedback accurately show the improved yield; duplicate restoration remains impossible.
- The project has distinct pixel-art station/icon detail on the Ark exterior.

Verification:

- Unit tests cover restoration cost/persistence, objective counts, duplicate rejection, smelt yield before/after and validation of the expanded project set.
- Production browser verification confirms target interaction and Ark art render.
- Local `npm run ci` passes.

Steps:

- Extend story project data and smelt yield logic.
- Add Ark exterior project art.
- Verify production interaction and update roadmap/changelog.

---


## Task 48: Add expedition journal entry filters

Goal: make the growing journal archive navigable once colony, chapter and site entries accumulate.

Behavior:

- The journal offers compact filter controls for all entries and each journal kind: journal, chapter, sector, site and colony.
- Filters affect pagination counts and visible cards without changing save data.
- Opening the journal starts at the complete archive; changing a filter returns to that filter’s first page.
- Empty categories show a compact English empty-state instead of blank space.
- Filter controls use the same pixel-art button system and do not overlap existing cards or pagination.

Verification:

- Unit tests cover filtering, ordering preservation, empty filters and the all-entry passthrough.
- Production browser verification confirms filter layout, active state and pagination counts.
- Local `npm run ci` passes.

Steps:

- Add pure journal filtering helpers and translations.
- Integrate pixel-art filter controls into the journal modal.
- Verify production layout and update roadmap/changelog.

---


## Task 49: Archive completed Ark restoration projects

Goal: make the expedition journal remember permanent epilogue restoration milestones alongside settler and decoration history.

Behavior:

- Each restored Ark project appears as a colony journal entry in `arkProjectOrder`, regardless of restoration order.
- Entries use the project label as the title, identify the restoration as complete and combine the project response with its mechanical effect.
- Unrestored projects do not appear.
- No additional save fields are introduced.

Verification:

- Unit tests cover deterministic ordering, omission before restoration and response/effect copy.
- Production journal verification confirms the entries render in the colony filter.
- Local `npm run ci` passes.

Steps:

- Derive entries from the existing `arkProjects` save collection.
- Verify colony-filter presentation.
- Update roadmap and changelog.

---


## Task 50: Give decoration placement distinct feedback

Goal: make cosmetic colony placement feel like a celebratory settlement action instead of a generic construction sound/effect.

Behavior:

- Successful decoration placement emits a dedicated decoration interaction cue rather than generic build feedback.
- The cue has its own warm visual spark color and lightweight musical motif while preserving the existing success text/XP flow.
- Denied or duplicate interactions still use the existing non-success cues.
- Reduced-motion behavior remains unchanged.

Verification:

- Unit tests cover the decoration-specific interaction cue.
- Audio state tests cover persistence/playback of the new cue.
- Production browser verification confirms sparks and no runtime errors.
- Local `npm run ci` passes.

Steps:

- Extend the interaction cue union and decoration interaction.
- Add audio motif and spark color.
- Verify production feedback and update roadmap/changelog.

---


## Task 51: Show journal filter entry counts

Goal: make journal filters communicate archive breadth before the player opens each category.

Behavior:

- Each journal filter label includes the current count for that kind, while All shows the total archive count.
- Counts derive live from save-derived journal entries and update as chapters, sites and colony milestones are unlocked.
- Filtering behavior, ordering and pagination remain unchanged.
- Count labels stay compact enough for the pixel filter row.

Verification:

- Unit tests cover counts for a mixed archive, empty kinds and live derivation.
- Production browser verification confirms the row still fits and counts update after filtering.
- Local `npm run ci` passes.

Steps:

- Add a pure journal filter-count helper.
- Render compact counts in filter buttons.
- Verify production layout and update roadmap/changelog.

---


## Task 52: Expand placeable colony decorations

Goal: give the living colony a broader cosmetic personalization set without adding progression pressure.

Behavior:

- Add a Memory bench and Beacon windchime as fixed-place decorations after caravan arrival.
- Both use thematic material costs, persistent save state, journal entries, ghost/placed art variants and epilogue objective progress automatically.
- Both plots are walkable, nonblocking and visually distinct from existing structures/decorations.
- The Beacon windchime contributes subtle nighttime lighting; the Memory bench remains a quieter low-profile object.

Verification:

- Unit tests cover target positions, placement costs/persistence, objective totals and migration validation through the expanded decoration set.
- Production browser verification confirms overview/close-up art, targeting and lighting.
- Local `npm run ci` passes.

Steps:

- Extend decoration data and expectations.
- Add pixel-art variants and lighting.
- Verify production placement/art and update roadmap/changelog.

---


## Task 53: Archive a completed decoration square

Goal: recognize full cosmetic completion in the journal without turning decorations into a progression requirement.

Behavior:

- When every decoration in `decorationOrder` is placed, the journal derives one additional colony milestone entry.
- The milestone appears after individual decoration entries, uses English copy and requires no additional save fields.
- Incomplete decoration sets do not show the milestone.
- Existing colony entry ordering and filter counts remain deterministic.

Verification:

- Unit tests cover incomplete, complete and deterministic milestone ordering.
- Production journal verification confirms the milestone in the colony filter.
- Local `npm run ci` passes.

Steps:

- Derive the completion entry from existing decoration state.
- Verify colony-filter presentation.
- Update roadmap and changelog.

---


## Task 54: Let settlers react to meaningful decorations

Goal: make cosmetic placement visibly matter to the people living in Neonstead without adding save state or progression pressure.

Behavior:

- Mira can react to the Waylight string, Tobin to the Memory bench and Ila to the Memorial planter after those decorations are placed.
- Decoration reactions rotate deterministically with the settler’s normal epilogue dialogue by day, so they enrich rather than permanently replace existing dialogue.
- Weather-specific dialogue still takes priority.
- No additional save fields are introduced; reactions derive from persistent decoration state.

Verification:

- Unit tests cover pre/post placement dialogue, deterministic rotation and weather priority for all relevant settlers.
- Production browser verification confirms a settler reaction renders in the dialogue card.
- Local `npm run ci` passes.

Steps:

- Add settler-specific decoration reaction copy.
- Rotate reactions in epilogue settler dialogue.
- Verify production dialogue and update roadmap/changelog.

---


## Task 55: Make placed decorations inspectable memory objects

Goal: turn placed decorations from static cosmetic art into small pieces of readable colony history.

Behavior:

- Decoration plots remain interaction targets after placement.
- Interacting with an unplaced decoration preserves the existing placement flow.
- Interacting with a placed decoration reveals a short memory vignette distinct from its placement detail.
- Inspection is repeatable, grants no XP and never changes inventory or save state.
- All five current decorations have English memory vignettes.

Verification:

- Unit tests cover target persistence, placement first, post-placement inspection, repeatability and memory-copy data integrity.
- Production browser verification confirms the memory vignette renders in the dialogue card.
- Local `npm run ci` passes.

Steps:

- Add memory vignette data to every decoration.
- Keep placed decorations in the interaction target list and branch inspection in interaction handling.
- Verify production dialogue and update roadmap/changelog.

---


## Task 56: Move crew work into restored Ark spaces

Goal: make Ark restoration visibly change daily colony life instead of only modifying numbers.

Behavior:

- Once the Ark medbay is restored, recruited Nova works at the medbay during clear work hours.
- Once the Ark fabricator is restored, recruited Kael works at the fabricator during clear work hours.
- Rain sheltering, night rest positions, unrecruited crew positions and the existing deterministic commute behavior remain unchanged.
- Ark work positions derive from project data rather than duplicated coordinates.

Verification:

- Schedule unit tests cover restored/unrestored, unrecruited, rainy, day and night behavior.
- Production browser verification confirms Nova visibly stands at the restored medbay during work hours.
- Local `npm run ci` passes.

Steps:

- Extend crew schedule evaluation with restored-project-aware work stations.
- Add regression coverage for the new routines.
- Verify production positioning and update roadmap/changelog.

---


## Task 57: Let Ila tend restored Ark hydroponics

Goal: make the hydroponics restoration visibly matter to the caravan settlers as well as the hero crew.

Behavior:

- Once Ark hydroponics is restored, Ila works at the hydroponics station during clear work hours.
- Neon rain sheltering, night rest positions and the deterministic commute behavior remain unchanged.
- Mira and Tobin keep their existing work anchors.
- The work position derives from Ark project data rather than duplicated coordinates.

Verification:

- Schedule unit tests cover restored/unrestored, rainy, day and night behavior for Ila plus unchanged behavior for the other settlers.
- Production browser verification confirms Ila visibly stands at restored hydroponics during work hours.
- Local `npm run ci` passes.

Steps:

- Extend settler schedule evaluation with restored hydroponics awareness.
- Pass Ark restoration state through targeting and actor animation.
- Verify production positioning and update roadmap/changelog.

---


## Task 58: Archive a completed Ark restoration

Goal: give the expedition journal the same completion memory for the Ark restoration arc that decorations already have.

Behavior:

- When every project in `arkProjectOrder` is restored, the journal derives one colony-kind completion milestone.
- The entry appears after the individual Ark restoration entries and is omitted for incomplete sets.
- No additional save fields are introduced; the milestone derives from persistent project state.
- Entry ordering, filter counts and pagination remain deterministic.

Verification:

- Unit tests cover incomplete/complete state, ordering, kind/count behavior and repeat derivation.
- Production browser verification confirms the final completion entry renders in the colony filter.
- Local `npm run ci` passes.

Steps:

- Add the completion entry derivation and regression coverage.
- Verify production journal rendering.
- Update roadmap/changelog.

---


## Task 59: Let settlers react to Ark restoration

Goal: connect the restoration projects back to the people whose colony life they change.

Behavior:

- Mira can react to the restored fabricator, Tobin to restored hydroponics and Ila to the restored medbay.
- Ark reactions rotate deterministically with chapter dialogue and any available decoration reaction by day.
- Weather-specific dialogue still takes priority.
- Reactions derive from persistent Ark project state and add no save fields.

Verification:

- Unit tests cover pre/post restoration dialogue, deterministic rotation and weather priority.
- Production browser verification confirms an Ark reaction renders in the dialogue card.
- Local `npm run ci` passes.

Steps:

- Add settler-specific Ark reaction copy.
- Rotate reactions in epilogue settler dialogue.
- Verify production dialogue and update roadmap/changelog.

---



## Task 60: Expand the world map to the performance-safe frontier maximum

Status: complete — world expanded to 256×176 tiles with outer road/causeway loops, deterministic reachability coverage, production screenshots and renderer smoke within budget.

Goal: substantially enlarge the playable world without moving existing colony/story coordinates or regressing the renderer budget.

Behavior:

- Existing colony, expedition, Ark, NPC and save coordinates remain valid at their current positions.
- The world expands east and south with connected dunes, canopy, coast and water frontier regions.
- New road/causeway loops make the expansion traversable on foot and compatible with zone discovery/fast travel logic.
- World generation remains deterministic and the reachable-area/pathing regression tests continue to pass.
- Ground rendering stays inside the renderer smoke budget; if the largest tested size misses budget, reduce only after measuring.

Verification:

- World tests cover expanded dimensions, zone continuity, road connectivity, walkability and existing interaction reachability.
- Renderer smoke measures the expanded production map.
- Production browser verification shows previously unreachable frontier terrain and the minimap/camera bounds correctly.
- Local `npm run ci` passes.

Steps:

- Expand dimensions/zone continuation/road network in thin commits.
- Measure generation/runtime and adjust only based on evidence.
- Verify production browser/minimap and update roadmap/changelog.

## Task 61: Populate the new frontier with expedition sites and road loops

Status: complete — Sunspire Array, Rootvault Greenhouse and Reeflight Mooring occupy the outer dunes/canopy/coast frontier with records, caches, journal integration and production visual verification.

Goal: make the expanded frontier playable content rather than empty scenery.

Behavior:

- Add new deterministic landmarks/decor density across the expansion.
- Add new expedition sites in the new dunes/canopy/coast frontier, each with a field record, hidden cache, journal entry and zone-correct placement.
- Reuse or extend the expedition art system deliberately so new sites remain visually distinct but performant.
- Existing five sites and saves remain unchanged.

Verification:

- Unit tests cover site count/zone coverage/reachability/cache interactions/journal derivation.
- Production browser verification reaches at least one new frontier site and shows its art/prompt.
- Local `npm run ci` passes.

## Task 62: Add light 3D depth to terrain, buildings and props

Status: complete — terrain relief, directional sprite shadows, building side-face lighting and the expanded-coast waterline are implemented without changing collision or exceeding the renderer budget.

Goal: make the pixel-art map feel slightly more dimensional while keeping its top-down readability and performance.

Behavior:

- Add consistent directional contact shadows and side-face shading to major blocks, landmarks, structures and large props.
- Add subtle terrain relief/bevel cues around roads, water edges and elevation-like color bands without changing collision.
- Preserve exact sprite depth ordering and avoid visual noise in the colony core.
- Respect reduced-motion/accessibility settings; depth must not rely on animation.

Verification:

- Visual production screenshots compare colony, ruins/dunes frontier, canopy/coast frontier and water edges.
- Renderer smoke remains within budget.
- Local `npm run ci` passes.

---

## Phase 15 backlog briefs

### Task 63: Restore the Ark signal archive for Lyra — completed

Added the fourth Ark restoration project at the Ark signal archive. Lyra now works there during clear daytime hours after restoration; sky scans yield one additional Circuit and report second-night forecasts, including multi-zone tier-II scanner output. Objective counts, journal completion, dedicated station art and regression coverage are included.

### Task 64: Restore the Ark shuttle bay for Jax — completed

Added the fifth Ark restoration project at the shuttle bay. Jax now works there during clear daytime hours after restoration; relay-guided travel costs 30 minutes instead of 45. Objective counts, journal completion, dedicated station art, action labels and regression coverage are included.

### Task 65: Add renewable settler supply requests — completed

After each settler’s one-time request is complete, small rotating supply requests become available every three in-game days. They have no deadline, cost one thematic resource, reward +15 XP, persist through save migration and never block main-story progress.

### Task 66: Unlock decoration color variants through colony comfort — completed

Comfortable or Thriving colonies can restyle placed decorations through persistent Ember, Tide and Bloom palettes. Inspection copy explains the unlock, palette previews cycle in place, accent colors pass contrast checks against the dark pixel outline, saves migrate cleanly and the renderer smoke budget still passes.

### Task 67: Add a completion reflection aboard the restored Ark — completed

After every Ark restoration project and colony decoration is complete, a golden reflection marker appears beneath the open gangway. The optional scene acknowledges the restored ship, decorated settlement, crew and caravan without ending post-game play or granting progression pressure; witnessing it once persists through migrated saves and adds the “Home large enough” finale to the expedition journal.

---

## Phase 16 backlog briefs

### Task 68: Add a Sky Scanner weather planning board

Turn the scanner interior into a practical planning surface: after scanning, players can inspect a compact English-only board with the next two nights, per-zone forecasts when tier II is available, and plain preparation advice tied to neon rain, aurora and ember dust. The board must derive entirely from deterministic state, remain readable at compact HUD scales and require no new save fields.

**Acceptance criteria:**
- [ ] Scanner interior exposes a forecast board interaction or panel after the daily scan.
- [ ] Before scanning, the board clearly asks the player to map today’s sky currents.
- [ ] Tier II/scanner-archive behavior matches existing scanForecast zone and night rules exactly.
- [ ] Advice is deterministic and does not duplicate the action-bar cooldown text.
- [ ] Focused HUD/state tests cover scanned, unscanned and multi-zone cases.

**Verification:** focused tests, typecheck, `npm run ci`, production browser screenshot.

**Dependencies:** Tasks 22, 38, 63

**Files likely touched:** `src/systems/state.ts`, `src/scenes/ColonyScene.ts`, `src/ui/HudScene.ts`, tests

**Estimated scope:** Medium: 4–5 files

### Task 69: Give shelter preparation clear next-day consequences

Make the existing Secure shelters action meaningfully protect the colony: when the next morning brings neon rain or ember dust, a secured colony should preserve or improve parts of the settler dawn bonus and produce specific morning feedback. Keep bonuses bounded, deterministic and friendly rather than punitive.

**Acceptance criteria:**
- [ ] Secured shelters alter at least one concrete next-morning production outcome during adverse weather.
- [ ] Morning feedback explicitly credits the preparation.
- [ ] Unprepared colonies never lose existing items; adverse weather only limits bonus upside.
- [ ] Save migration and validation cover any added persistent field, or the design demonstrably needs none.
- [ ] Regression tests cover rain, dust, clear weather and same-day repeat securing.

**Verification:** focused state tests, `npm run ci`.

**Dependencies:** Task 19

**Files likely touched:** `src/systems/state.ts`, `src/systems/state.test.ts`, possibly `src/systems/i18n.ts`

**Estimated scope:** Small/medium: 2–3 files

### Task 70: Add rare hybrid stormglass weather

Add a rare deterministic hybrid weather state where aurora charge catches ember dust, creating a distinctive cyan-amber “stormglass” night. It should have unique visual/lighting treatment, a small positive scan/salvage opportunity and scanner forecasting support without invalidating existing deterministic weather saves.

**Acceptance criteria:**
- [ ] Stormglass occurs rarely and deterministically from zone/day/night inputs.
- [ ] It has distinct world lighting/weather visuals within the renderer budget.
- [ ] Scanner labels, forecasts and relevant reactions recognize it.
- [ ] Its gameplay bonus is bounded and does not replace aurora or ember-dust identity.
- [ ] Tests cover determinism, labels and at least one gameplay consequence.

**Verification:** focused weather/state tests, renderer smoke, `npm run ci`, production browser screenshot.

**Dependencies:** Tasks 22, 68

**Files likely touched:** `src/systems/weather.ts`, `src/systems/state.ts`, `src/scenes/ColonyScene.ts`, `src/systems/i18n.ts`, tests

**Estimated scope:** Medium: 4–6 files

### Task 71: Add a compact colony photo mode

Add an optional photo/pause mode that hides nonessential floating HUD cards, pauses player input without ending simulation visuals and frames the colony for screenshots. It must be easy to exit, respect reduced motion, never persist accidental UI state and keep critical interaction hinting minimal.

**Acceptance criteria:**
- [ ] Player can enter/exit photo mode through a discoverable compact control.
- [ ] Nonessential HUD cards hide while the game world remains visible.
- [ ] Movement/interactions are disabled while active and restore cleanly afterward.
- [ ] State is runtime-only and reduced-motion mode avoids extra animation.
- [ ] Browser verification captures the same scene before/after with HUD visibly reduced.

**Verification:** HUD tests where practical, typecheck, `npm run ci`, production browser screenshots.

**Dependencies:** Tasks 29–31

**Files likely touched:** `src/ui/HudScene.ts`, `src/scenes/ColonyScene.ts`, `src/systems/settings.ts`, tests

**Estimated scope:** Medium: 3–5 files

### Task 72: Add a second wave of expressive colony decorations

Add three additional fixed-plot decorations that extend colony storytelling after the first wave: an Ark memory arch, a seed tapestry and a tide-glass lantern. They must use the existing cost/palette/memory/journal systems, receive variant rendering automatically and preserve accessible contrast and renderer budgets.

**Acceptance criteria:**
- [ ] Three new decorations have unique names, costs, fixed plots, memory vignettes and details.
- [ ] They appear in epilogue decoration counts and journal completion only after placement.
- [ ] Ember/Tide/Bloom palette variants render without bespoke lighting bugs.
- [ ] Save migration/validation accept them while rejecting unknown decoration ids.
- [ ] Renderer smoke remains within budget.

**Verification:** data/state/journal tests, typecheck, `npm run ci`, production browser screenshot.

**Dependencies:** Tasks 42, 54, 66

**Files likely touched:** `src/data/colony.ts`, `src/systems/state.ts`, `src/scenes/art.ts`, `src/scenes/ColonyScene.ts`, tests

**Estimated scope:** Medium: 4–6 files

---

## Task 28: Reproduce and fix the desktop packaging matrix

**Description:** Reproduce the Linux AppImage and Windows NSIS packaging failures in controlled environments, identify the exact failing step, and apply the smallest workflow/package fix.

**Acceptance criteria:**
- [x] Linux AppImage packaging is reproduced locally in a Linux container or VM.
- [x] Windows packaging failure is either reproduced or narrowed to a documented platform-specific step.
- [x] The fix is isolated in the desktop packaging PR.
- [x] Artifact names match the upload paths.
- [x] Release docs accurately state what is verified.

**Verification:** local Linux package build passes, `npm run ci` passes, GitHub packaging matrix status is checked.

**Dependencies:** Task 27

**Files likely touched:** `.github/workflows/desktop.yml`, `package.json`, `docs/RELEASE.md`

**Estimated scope:** Medium: 3–5 files

---

## Task 29: Replace static controls documentation with contextual onboarding hints

**Description:** Teach controls through small contextual hint toasts/markers instead of the removed permanent bottom instruction panel.

**Acceptance criteria:**
- [x] Movement/interaction hints appear only when relevant during the first minutes or first new contexts.
- [x] Hints respect remapped bindings and the English-only launch UI.
- [x] Hints are compact and do not cover the player or objective.
- [x] Hint completion/dismissal persists without adding unstable save fields.
- [x] Reduced-motion mode avoids animated distraction.

**Verification:** input/i18n/state tests pass, `npm run ci` passes, manual new-game check.

**Dependencies:** Task 26

**Files likely touched:** `src/ui/HudScene.ts`, `src/systems/settings.ts`, `src/systems/i18n.ts`, tests

**Estimated scope:** Medium: 3–5 files

---

## Task 30: Add chapter completion cards with colony unlock summaries

**Description:** Replace brief chapter transition text with a compact card that states what changed in the colony, which system unlocked, and what the player can do next.

**Acceptance criteria:**
- [x] Every chapter transition has accurate unlock/consequence text.
- [x] Cards are dismissible, keyboard accessible and respect reduced motion.
- [x] Epilogue guidance remains available after dismissal.
- [x] English launch text is accurate and consistent.
- [x] Existing chapter progression tests still pass.

**Verification:** state/i18n tests pass, `npm run ci` passes, manual chapter-transition check.

**Dependencies:** Task 29

**Files likely touched:** `src/data/story.ts`, `src/ui/HudScene.ts`, `src/systems/i18n.ts`, tests

**Estimated scope:** Medium: 3–5 files

---

## Task 31: Polish settler and crew English dialogue for the main loop

**Description:** Polish high-frequency settler requests, crew branch prompts and common dialogue feedback in consistent launch English while preserving exact behavior.

**Acceptance criteria:**
- [x] Settler request acceptance/completion feedback uses consistent English.
- [x] Crew recruitment/training prompts use consistent English.
- [x] Dynamic names, resources and quantities interpolate correctly.
- [x] Long prose dialogue stays readable in the compact message cards.
- [x] Tests cover representative English flows.

**Verification:** state/i18n tests pass, `npm run ci` passes, manual gameplay check.

**Dependencies:** Task 26

**Files likely touched:** `src/systems/i18n.ts`, `src/systems/state.ts`, `src/data/colony.ts`, tests

**Estimated scope:** Medium: 3–5 files

---

## Task 32: Add an automated renderer performance smoke budget

**Description:** Add a repeatable local smoke check that detects severe renderer regressions using stable proxy metrics such as texture flush count, visible sprite count and production bundle/runtime counters.

**Acceptance criteria:**
- [x] The check runs locally without manual browser interaction.
- [x] Thresholds are documented as regression guards rather than exact FPS promises.
- [x] The check is integrated into `npm run ci` only if fast and reliable.
- [x] Failure output names the regressed metric.
- [x] Docs explain how to run and interpret it.

**Verification:** performance smoke passes on current build, intentional test fixture or dry-run demonstrates failure detection, `npm run ci` passes.

**Dependencies:** Task 28

**Files likely touched:** `tools/perf-smoke.mjs`, `tools/ci-local.sh`, `docs/RELEASE.md`, tests/config

**Estimated scope:** Medium: 3–5 files

---

## Task 33: Add portable save export and import recovery

**Description:** Let players export a save slot as a small portable file/text payload and import it into another browser or desktop install with validation, migration and backup preservation.

**Acceptance criteria:**
- [x] Export contains no unrelated localStorage data.
- [x] Import validates shape/version before touching existing saves.
- [x] Imported saves pass through the normal migration path.
- [x] Existing slot backups are not overwritten before successful validation.
- [x] Errors are understandable in English.

**Verification:** save migration/import tests pass, `npm run ci` passes, manual export/import check.

**Dependencies:** Task 27

**Files likely touched:** `src/systems/save.ts`, `src/ui/HudScene.ts`, `src/systems/i18n.ts`, tests

**Estimated scope:** Large: 5–6 files

---

## Task 34: Complete launch dependency and release automation hardening

**Description:** Close the remaining dependency audit posture, artifact naming, release tagging and documented rollback/retry flow without claiming unverified platform support.

**Acceptance criteria:**
- [x] Dependency audit has either zero actionable high-severity production issues or documented accepted dev-only risk.
- [x] Release artifacts use consistent platform/arch/version naming.
- [x] Release docs include exact local CI commands and known GitHub/Vercel limitations.
- [x] A release checklist links changelog, version, tests and manual matrix.
- [x] No release automation publishes artifacts without explicit human triggering.

**Verification:** audit evidence is recorded, `npm run ci` passes, docs/version tests pass.

**Dependencies:** Tasks 28, 32 and 33

**Files likely touched:** `docs/RELEASE.md`, `CHANGELOG.md`, `package.json`, workflows

**Estimated scope:** Medium: 3–5 files


---

## Task 35: Surface Sky Scanner weather forecasts

**Description:** Make the Sky Scanner useful for planning by exposing deterministic next-day weather through scan feedback, repeat cooldown interactions and compact action labels.

**Acceptance criteria:**
- [x] A successful scan reports tomorrow night's Flat weather.
- [x] Reusing a completed scan still recalls the forecast without granting resources again.
- [x] The scan action label shows the forecast after the daily scan is complete.
- [x] Forecast text is deterministic and covered by regression tests.

**Verification:** focused state tests pass, `npm test` passes, production build passes.

**Dependencies:** Task 13

**Files likely touched:** `src/systems/state.ts`, `src/systems/i18n.ts`, `src/systems/state.test.ts`

**Estimated scope:** Small: 2–3 files

---

## Task 36: Add multi-zone scanner forecasts at tier II

**Description:** Make Sky Scanner tier II meaningfully better by expanding its deterministic next-night forecast from Ember Flats to the zones the player has discovered, without changing resource rewards or requiring new save fields.

**Acceptance criteria:**
- [x] Tier I scan feedback keeps the compact Ember Flats forecast.
- [x] Tier II scan feedback names each discovered zone and its next-night weather.
- [x] Scan cooldown recalls the same zone forecast without granting resources again.
- [x] The action label remains compact rather than overflowing the interaction prompt.
- [x] Regression tests cover one-zone and multi-zone forecasts.

**Verification:** focused state tests pass, `npm test` passes, production build passes.

**Dependencies:** Task 35

**Files likely touched:** `src/systems/state.ts`, `src/systems/state.test.ts`

**Estimated scope:** Small: 1–2 files

---

## Task 37: Complete character reactions for ember dust

**Description:** Extend the existing neon-rain and aurora ambient dialogue system so crew and caravan settlers also react to ember-dust weather in consistent English.

**Acceptance criteria:**
- [x] Every recruited crew member has an ember-dust reaction line.
- [x] Every caravan settler has an ember-dust reaction line.
- [x] Completed settler interactions prioritize weather reactions over repeated chapter dialogue.
- [x] Regression tests cover representative crew and settler reactions.

**Verification:** focused state tests pass, `npm test` passes, production build passes.

**Dependencies:** Task 31

**Files likely touched:** `src/data/colony.ts`, `src/data/caravan.ts`, `src/systems/state.ts`, `src/systems/state.test.ts`

**Estimated scope:** Small: 3–4 files

---

## Task 38: Add relay-guided fast travel between discovered sectors

**Description:** Reduce repetitive late-game walking by letting the Signal Relay guide the Warden between safe road stops in discovered zones. Travel should remain diegetic, compact in the HUD, unavailable inside building interiors, and cost in-game time rather than becoming a free teleport debug tool.

**Acceptance criteria:**
- [x] Fast travel unlocks only after the Signal Relay is built.
- [x] Destinations are limited to discovered zones and use safe road stops.
- [x] The sector map exposes the next destination in a compact English action label.
- [x] Travel advances in-game time by 45 minutes and persists through the normal save flow.
- [x] Interiors do not expose or execute outdoor fast travel.
- [x] Regression tests cover offline gating, cycling, time cost, and safe occupancy.

**Verification:** focused state tests pass, production build passes, and a production-browser smoke run confirms the sector-map action and the move from Ember Flats to Ion Coast.

**Dependencies:** Task 13

**Files likely touched:** `src/systems/state.ts`, `src/systems/i18n.ts`, `src/scenes/ColonyScene.ts`, `src/ui/HudScene.ts`, `src/ui/hudLayout.ts`

**Estimated scope:** Medium: 5–6 files


---

## Task 39: Add an expedition journal archive

**Description:** Turn the Warden's journal into a readable archive that collects the opening entry, discovered sector knowledge, landmark field records and cache recovery state without adding new save fields.

**Acceptance criteria:**
- [x] Journal entries are derived deterministically from existing save state.
- [x] The opening journal entry is always available.
- [x] Each discovered sector contributes its name and field description.
- [x] Charted and recovered expedition sites appear with accurate status and lore.
- [x] The journal opens from the pause menu and closes through the existing Escape/focus conventions.
- [x] All player-facing copy is English.

**Verification:** journal derivation tests pass, HUD overlay tests pass, `npm run ci` passes, manual gameplay check.

**Dependencies:** Task 33

**Files likely touched:** `src/systems/journal.ts`, `src/systems/journal.test.ts`, `src/ui/HudScene.ts`, `src/ui/hudLayout.ts`, `src/systems/i18n.ts`

**Estimated scope:** Medium: 4–6 files

---

## Task 40: Add direct fast-travel destination selection

**Description:** Improve relay travel from a single cycling button into a compact destination chooser that still uses only discovered sectors, safe road stops and the existing 45-minute cost.

**Acceptance criteria:**
- [x] The player can choose any discovered destination instead of only cycling to the next zone.
- [x] The current zone is excluded or clearly disabled.
- [x] Offline states, interiors, time cost and safe occupancy remain unchanged.
- [x] The UI remains compact inside the sector-map card.

**Verification:** state tests pass, HUD tests pass where practical, `npm run ci` passes, production browser smoke check.

**Dependencies:** Task 38

**Files likely touched:** `src/systems/state.ts`, `src/scenes/ColonyScene.ts`, `src/ui/HudScene.ts`, tests

**Estimated scope:** Medium: 4–6 files

---

## Task 41: Add ambient settler camp activity details

**Description:** Add small deterministic visual activity details around the caravan camp—such as a cooking fire, drying line, crates and lantern glow—so the settlers feel physically embedded in the colony without increasing the NPC simulation or rendering budget.

**Acceptance criteria:**
- [x] Camp details appear only after caravan arrival.
- [x] Details use cached or atlas-friendly pixel art and do not create per-frame vector redraw pressure.
- [x] At least one detail changes by day/night or weather in a deterministic way.
- [x] Collision, targeting and existing schedules remain unchanged.

**Verification:** scene/state tests pass where practical, renderer smoke remains within budget, `npm run ci` passes, manual visual check.

**Dependencies:** Task 8

**Files likely touched:** `src/scenes/ColonyScene.ts`, `src/scenes/art.ts`, tests

**Estimated scope:** Medium: 3–5 files
