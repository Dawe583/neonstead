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

### Task 68: Add a Sky Scanner weather planning board — completed

The Sky Scanner interior now has a second station at the chalkboard. Before the daily scan it asks the player to map today’s sky currents; after scanning it reports deterministic one-or-two-night forecasts using the same tier-II multi-zone/archive rules as the scanner and adds concise preparation advice for neon rain, ember dust, aurora or clear travel windows. It needs no new save fields and remains repeatable without duplicating scan-cooldown copy.

### Task 69: Give shelter preparation clear next-day consequences — completed

Secure shelters now has bounded, deterministic supply consequences in addition to its existing +30 XP severe-weather reward. A prepared neon-rain morning preserves +1 Lumenleaf behind rain shutters; a prepared ember-dust morning recovers +1 Alloy from sealed dust filters. Morning feedback explicitly credits the preparation, unprepared colonies lose nothing and no new persistent fields were needed.

### Task 70: Add rare hybrid stormglass weather — completed

Stormglass is now a rare, deterministic night-only hybrid weather state derived from zone/day inputs without changing save schema or normal weather probabilities. It receives a distinct cyan-amber renderer treatment, HUD/weather labels, scanner forecasting and crew/settler reactions. Sky scans during stormglass yield a bounded +2 circuits like aurora, while scanner-board advice treats it as a rare charge opportunity rather than replacing rain, dust or aurora planning.

### Task 71: Add a compact colony photo mode — completed

Photo mode is now available from the compact top HUD or F8. It hides nonessential floating HUD cards behind a minimal frame and one exit chip, blocks movement/interactions without stopping world animation or time simulation, exits through F8/Escape/button or any menu overlay, avoids extra animation in reduced-motion setups and remains strictly runtime-only rather than persisted UI state.

### Task 72: Add a second wave of expressive colony decorations — completed

The colony square now has eight fixed-plot decorations. The new Ark memory arch, Seed tapestry and Tide-glass lantern each have distinct costs, positions, pixel-art rendering, memory vignettes, journal entries and palette-aware lighting. They participate automatically in epilogue decoration progress, full-completion milestones and Ark reflection gating; save validation accepts the new ids and continues rejecting unknown decoration ids, while Ember/Tide/Bloom variants use the existing persistent palette system without bespoke state.


## Phase 17 backlog briefs

### Task 73: Add scanner expedition routing advice — completed

The weather planning board now appends deterministic outer-site routing advice when scanner coverage, discovered zones and unfinished frontier knowledge align. Charged aurora/stormglass dunes forecasts point toward Sunspire Array, neon-rain canopy forecasts point toward Rootvault Greenhouse and clear coast windows point toward Reeflight Mooring. Recovered sites drop out of the advice automatically and no save fields were added.

### Task 74: Show secured shelter shutters in the colony — completed

Secure shelters now has an immediate readable colony visual: built structures gain braced shutter/tarp overlays for the protected day, derived entirely from the existing `securedDay` state. The overlays clear automatically after the protected night because the state is same-day only, require no migration or extra persistence and remain cached static sprites within the renderer budget.

### Task 75: Add settler campfire story evenings — completed

After caravan arrival, evening and night now expose a walkable campfire story target beside the lantern camp. Mira, Tobin and Ila rotate deterministic short road stories by day, with a closing line that acknowledges decorations, Ark restoration or the still-unfolding colony. A migration-safe `campfireStoryDay` bounds repetition to one story per day, grants no resources and never blocks progression.

### Task 76: Add renewable frontier care opportunities — completed

Sunspire Array, Rootvault Greenhouse and Reeflight Mooring now expose small care interactions after their field records are found. Each walkable site target has a thematic action, bounded +1 material and +10 XP reward, concise field feedback and an independent migration-safe three-day cooldown stored in `frontierCare`. Care remains optional and cannot replace primary exploration.

### Task 77: Add photo-mode composition controls — completed

Photo mode now exposes discoverable pixel-styled zoom in, zoom out and reset controls in its compact overlay, with matching +/−/0 keyboard controls. Composition zoom is runtime-only, clamped between 75% and 150%, uses no animation when reduced motion is enabled and restores the captured gameplay zoom and camera center exactly when photo mode exits.

### Task 78: Add relay route weather previews — completed

Sector-map road beacon destinations now include concise deterministic coming-night weather abbreviations, while the road beacon header shows the true 45-minute or shuttle-bay-reduced 30-minute travel time. Fast travel behavior, arrival stops and offline states are unchanged.

### Task 79: Add frontier care commendations — completed

Repeated care at each outer expedition site now increments migration-safe site-specific `frontierCareStats`. The second completed care awards a once-only stewardship commendation in concise field feedback and adds a permanent thematic expedition-journal entry without extra resources or required progression. Counts keep incrementing for feedback but commendations never duplicate, and malformed stats are rejected by save validation.

### Task 80: Rotate settler night-watch positions — completed

Mira, Tobin and Ila now rotate through deterministic walkable night-watch positions around the caravan tents during evening and deep-night hours. Daytime work/commute behavior is unchanged, neon-rain sheltering still takes precedence, no persistent state was added and settler interaction targets derive from the same `settlerPosition` positions as the rendered sprites.

### Task 81: Make decoration lighting weather-reactive — completed

Decoration lights now use deterministic `decorationLightScale` multipliers: aurora and especially stormglass nights subtly enlarge and brighten decoration glows, neon rain slightly softens them and ember dust visibly dims/tightens them. The light cache keys the current flats weather kind, so changes are deterministic without extra allocations or persistent state; all other colony lighting and renderer behavior remain unchanged.

### Task 82: Add bounded photo-mode framing pan controls — completed

Photo mode now includes discoverable directional pan buttons plus arrow-key controls alongside zoom and reset. Panning moves in 24-world-pixel steps clamped to 96 pixels from the captured composition, reset restores both zoom and pan, and exiting photo mode restores the exact captured gameplay zoom/center. The camera no longer re-centers on the player while photo composition is active, but all pan/zoom state remains runtime-only.

### Task 83: Add relay phase calibration puzzles — completed

The Signal Relay interior now has three reachable Amber/Cyan/Violet calibration stations. The correct phase derives deterministically from coming-night flats weather—cyan for neon rain, amber for ember dust and violet for clear or charged skies—and correct calibration grants a bounded once-per-day +5 XP reward through migration-safe `calibratedDay` state. Wrong attempts cost nothing and use non-punitive explanatory feedback; the original Tune relay station and behavior are unchanged.

### Task 84: Add clue-driven expedition cache locks — completed

Sunspire Array, Rootvault Greenhouse and Reeflight Mooring caches now require light in-world deduction rather than a single click: Sunspire opens with first light after the eastern panels wake, Rootvault opens only after the irrigation arch has been cared for and Reeflight opens after dark beside the green flashes. Failed attempts cost no loot or XP, preserve charted status and explain the mechanism; successful openings keep the existing loot tables, recovered state and legacy five-site cache behavior unchanged.

### Task 85: Add a scanner deduction casebook — completed

The expedition archive now has a compact CLUES filter and scanner-casebook entries for relay phase signs, greenhouse weather pairing and outer-cache mechanisms. Clues unlock only from relevant existing knowledge—scanning plus the relay/greenhouse or charting each outer site—so the archive stays deterministic, concise and free of repeated entries. Journal filtering, counts, compact pixel-styled filter buttons and cyan clue-card accents were updated without adding save state.

### Task 86: Add greenhouse seed pairing logic — completed

Emberseed planting now records migration-safe `nurseryPaired` state when planted during deterministic ember-dust weather. Correct dust pairing explains the warmed greenhouse glass, never destroys seeds and adds one bounded bonus Emberroot at harvest; planting in other weather keeps the normal loop and harvest. Version 18 saves migrate to unpaired nursery state, malformed values fail validation and scanner-casebook guidance explains the mechanism without requiring it for progression.

### Task 87: Add layered puzzle hint feedback — completed

Wrong relay calibration and outer-cache attempts now use bounded two-step hint escalation stored in migration-safe `puzzleAttempts`. First failures stay atmospheric and non-punitive; repeated failures point to the scanner casebook, field record or mechanism source with more explicit guidance. Attempt counts cap at two, wrong answers never consume resources and accessibility remains compatible because no puzzle uses timing pressure, motion-dependent input or irreversible failure.

## Phase 20 backlog briefs

### Task 88: Reward calibrated relay and scanner synergy — completed

Correct same-day relay phase calibration now steadies Sky Scanner reception for exactly one additional Circuit on that day’s scan. The pre-scan action label includes the bonus, scan feedback explicitly credits the calibrated relay phase, scan cooldowns prevent repetition and existing aurora, stormglass and signal-archive bonuses remain additive but bounded.

### Task 89: Visualize dust-paired Emberroot growth — completed

Dust-paired Emberroot nursery growth now shows warm amber/ivory dust-static cues around the Glowhouse nursery bed before harvest. Unpaired growth keeps the existing look, reduced-motion mode avoids moving particles and the effect is derived from existing `nurseryPaired` state with no extra persistence or renderer-budget cost.

### Task 90: Clarify outer cache lock states in labels — completed

Locked outer caches now use concise clue-domain labels—panel sign, arch sign or tide flashes—while openable and legacy caches keep the existing recovery label. Because cache targets only appear after field records are charted, these labels orient the player without replacing the longer clue text or changing recovery behavior.

### Task 91: Add colony reactions to solved logic mechanisms — completed

Lyra, Nova and Kael now rotate concise epilogue reactions to calibrated relay phases, dust-paired Emberroot and carefully recovered clue-locked caches. Reactions are deterministic alternatives to normal epilogue dialogue, remain subordinate to weather reactions, require no persistent state and never block progression.

### Task 92: Align logic feedback docs and regression checks — completed

R12 documentation, changelog and task records now match the implemented logic-feedback systems. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 21 backlog briefs

### Task 93: Add neon-rain Lumenleaf watering logic — completed

Lumenleaf watering during deterministic neon rain now records migration-safe `plotPaired` state and yields exactly one bounded bonus crop at harvest. Ordinary watering keeps existing yields, feedback explains whether a rain charge was kept, scanner-casebook copy covers both crop pairings and version 20 saves migrate to version 21.

### Task 94: Reward calibrated relay route guidance — completed

Correct same-day relay phase calibration now shortens relay-guided travel by exactly five minutes. The bonus is reflected in action labels and sector-map route previews, combines predictably with the shuttle-bay improvement and disappears without penalty when the relay is not calibrated.

### Task 95: Visualize cache lock readiness in target rings — completed

Locked clue-driven cache targets now use a cyan interaction ring with small cyan glints, while openable or legacy cache targets retain the standard warm gold treatment. The state is derived at render time, adds no persistent data or world objects and was verified in a production-browser screenshot.

### Task 96: Add scanner casebook coverage milestone — completed

The scanner casebook now adds a deterministic “Casebook coverage complete” clue entry only after relay, crop-pairing and all three outer-cache clue families are unlocked. It is non-punitive, explicitly optional, adds no persistent state and disappears naturally when coverage is incomplete.

### Task 97: Complete weather-logic docs and CI verification — completed

R13 documentation, changelog and task records now match the implemented weather-logic systems. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 22 backlog briefs

### Task 98: Add Glassline signal-hive expedition — completed

Glassline Signal Hive now appears in the outer ruins frontier with deterministic reused station-style art, collision, a field record and a hidden repeater cache. The cache opens only when `calibratedDay` matches the current day; wrong attempts use bounded plaque hints and recoverable progression is covered by tests.

### Task 99: Add Verdant sporeloom expedition — completed

Sporeloom Terraces now appear in the outer Verdant frontier with deterministic greenhouse-style art, collision, a field record and a moss-basket cache. The cache opens only during local neon rain, remains closed in dry weather and uses bounded growth-chart hints without penalties.

### Task 100: Add Ion tidewell expedition — completed

Tidewell Receiver now appears in the outer Ion frontier with deterministic listening-post-style art, collision, a field record and a prismatic cache. The cache opens beneath local aurora or stormglass skies, remains closed under clear or otherwise uncharged weather and uses bounded lens-card hints.

### Task 101: Extend casebook clues and cache labels — completed

Scanner-casebook cache clues now cover Signal Hive, Sporeloom and Tidewell alongside the existing outer caches. Locked labels now identify phase handshake, rain-valve and charged-lens clue domains concisely, while casebook completion requires all six outer-cache clue families and remains explicitly optional.

### Task 102: Complete outer-expedition docs and CI verification — completed

R14 documentation, changelog and task records now match the implemented expedition systems. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 23 backlog briefs

### Task 103: Add Signal Hive repeater care — completed

Glassline Signal Hive now offers repeatable “Align repeater crystals” care after its field record is charted. Care grants one bounded Alloy, uses the existing three-day cooldown and repeated stewardship adds exactly one journal commendation through existing frontier-care state.

### Task 104: Add Sporeloom growth care — completed

Sporeloom Terraces now offers repeatable “Thin sporeloom threads” care after charting. Care grants one bounded Lumenleaf, follows the existing cooldown and commendation rules and explicitly leaves the neon-rain cache lock unchanged.

### Task 105: Add Tidewell lens care — completed

Tidewell Receiver now offers repeatable “Clean receiver lens” care after charting. Care grants one bounded Circuit, follows the existing cooldown and commendation rules and explicitly leaves aurora/stormglass charged-sky cache logic unchanged.

### Task 106: Extend stewardship reactions and coverage — completed

Coverage now verifies walkable care targets for all six stewardship sites, exactly one journal commendation per commended site and Kael’s clue-locked-cache reaction using one of the new expedition caches. Existing reaction selection required no new persistent state or behavior changes.

### Task 107: Complete outer-stewardship docs and CI verification — completed

R15 documentation, changelog and task records now match the implemented stewardship systems. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 24 backlog briefs

### Task 108: Create unique Signal Hive pixel art — completed

Glassline Signal Hive now uses a unique hard-edged pixel-art silhouette with a tall repeater mast, stepped crossbars, violet crystal contacts, maintenance platform, control hut and local accent lighting instead of reused station art. The work remains inside the static expedition bake.

### Task 109: Create unique Sporeloom pixel art — completed

Sporeloom Terraces now uses a unique hard-edged pixel-art silhouette with stepped growing terraces, hanging luminous spore threads, mushroom clusters, moss baskets and green accent lighting instead of reused greenhouse art. The work remains inside the static expedition bake.

### Task 110: Create unique Tidewell pixel art — completed

Tidewell Receiver now uses a unique hard-edged pixel-art silhouette with a stepped prismatic lens, receiver cradle, support pylons, tide-line glints, buoys and cyan accent lighting instead of reused listening-post art. The work remains inside the static expedition bake.

### Task 111: Verify expedition art and renderer budget — completed

Production-browser screenshots verified all three new expedition silhouettes and their cache targeting. The renderer smoke budget remained unchanged at 4.00 WebGL flushes per frame with the existing object and HUD limits.

### Task 112: Complete expedition-identity docs and CI verification — completed

R16 documentation, changelog and task records now match the implemented visual identity pass. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 25 backlog briefs

### Task 113: Add calibrated Signal Hive care synergy — completed

Signal Hive care now grants exactly one bonus Alloy when performed while the relay is correctly calibrated for the current day. The ordinary reward, cooldown, XP and commendation behavior remain unchanged.

### Task 114: Add neon-rain Sporeloom care synergy — completed

Sporeloom care now grants exactly one bonus Lumenleaf when performed during local neon rain. The ordinary reward, cooldown, XP and cache-lock behavior remain unchanged outside that weather window.

### Task 115: Add charged-sky Tidewell care synergy — completed

Tidewell care now grants exactly one bonus Circuit beneath local aurora or stormglass skies. The ordinary reward, cooldown, XP and cache-lock behavior remain unchanged outside charged weather.

### Task 116: Clarify active stewardship synergy labels — completed

Ready care labels now gain a compact `· +1 bonus` suffix while their relevant synergy condition is active. The live target prompt also surfaces the current action label and remapped interaction key, so the synergy is visible in the compact HUD without opening a panel. Production-browser verification showed the active Signal Hive label without overflow.

### Task 117: Complete stewardship-synergy docs and CI verification — completed

R17 documentation, changelog and task records now match the implemented synergy pass. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 26 backlog briefs

### Task 118: Add live outer-cache sign states — completed

The six outer-cache casebook clues now append concise `Current sign: open`, `closed` or `recovered` status derived from the existing `cacheLockOpen` logic. Uncharted sites still emit no cache clue and journal ordering remains stable.

### Task 119: Add live crop-pairing states — completed

The crop-pairing casebook clue now reports whether Emberroot and Lumenleaf currently carry their weather pairings. Status is derived only from the existing persistent booleans and requires no migration.

### Task 120: Add live stewardship synergy summary — completed

A scanner-casebook stewardship clue now appears once Signal Hive, Sporeloom or Tidewell is charted. It summarizes active bonuses, ready states and cooldowns using the same care and synergy helpers as gameplay.

### Task 121: Verify casebook journal presentation — completed

Journal regression tests confirm all live-sign entries remain in the `clue` kind and ordering. A production-browser journal screenshot verified the live clue copy wraps without overflow, and renderer smoke remained at 4.00 WebGL flushes per frame.

### Task 122: Complete casebook-live-signs docs and CI verification — completed

R18 documentation, changelog and task records now match the implemented live casebook pass. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 27 backlog briefs

### Task 123: Record correct stewardship signs — completed

Signal Hive, Sporeloom and Tidewell now independently record the first day their care action is performed under the correct synergy condition. Ordinary care records nothing, repeated correct care preserves the first day, and save version 22 migrates and validates the new records.

### Task 124: Recognize completed frontier triad — completed

Recording all three correct stewardship signs in any order now completes the frontier triad once per save. Completion adds a modest one-time +25 XP reward and a permanent scanner-casebook recognition entry without changing ordinary care loot or cooldowns.

### Task 125: Surface triad progress in casebook and dialogue — completed

The stewardship casebook now distinguishes recorded and unrecorded signs alongside availability and cooldown state. Kael can also recognize the completed outer pattern in epilogue dialogue rotation without replacing existing logic reactions.

### Task 126: Verify triad migration and gameplay flow — completed

Version 21 saves migrate with empty triad progress, malformed sign records are rejected, cooldowns preserve recorded signs, and a production-browser path verified correct calibrated Signal Hive care recording its sign with the expected feedback. Renderer smoke remained at 4.00 WebGL flushes per frame.

### Task 127: Complete frontier-triad docs and CI verification — completed

R19 documentation, changelog and task records now match the implemented triad pass. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 28 backlog briefs

### Task 128: Add calibrated Signal Hive glow — completed

Glassline Signal Hive now keeps only a dim violet mechanism glow by default, while correct same-day relay calibration strengthens the light inside the existing batched dynamic-light path. The state key invalidates the cache when calibration validity changes.

### Task 129: Add neon-rain Sporeloom glow — completed

Sporeloom Terraces now keeps only a dim green growth glow by default, while local neon rain strengthens the light using the same `weatherAt` canopy condition as gameplay. The effect stays inside the existing batched dynamic-light path.

### Task 130: Add charged-sky Tidewell glow — completed

Tidewell Receiver now keeps only a dim cyan receiver glow by default, while local aurora or stormglass skies strengthen the light using the same `weatherAt` coast condition as gameplay. The effect stays inside the existing batched dynamic-light path.

### Task 131: Verify expedition lighting and renderer budget — completed

Production-browser screenshots verified dim versus active Signal Hive lighting plus active Sporeloom and Tidewell glow states. Dynamic-light cache state changed correctly across condition changes, and renderer smoke remained at 4.00 WebGL flushes per frame.

### Task 132: Complete expedition-lighting docs and CI verification — completed

R20 documentation, changelog and task records now match the implemented lighting pass. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 29 backlog briefs

### Task 133: Refresh correct stewardship signs — completed

Correct care now refreshes the relevant `frontierSynergy` record to the latest correct-care day. The record still means “sign recorded” for triad progress, ordinary care records nothing, and no migration or save-version increase was needed.

### Task 134: Add triad network dawn production — completed

After frontier-triad completion, recently maintained sites now contribute one bounded dawn resource through the existing rest production path: Signal Hive alloy, Sporeloom crop and Tidewell circuit. Links older than the three-day care cycle go dormant and incomplete triads produce nothing.

### Task 135: Surface network links in casebook — completed

The stewardship casebook now reports `network active` or `network dormant` after triad completion. Status is derived through the shared `frontierNetworkActive` helper rather than duplicated date arithmetic.

### Task 136: Verify network utility and renderer budget — completed

Focused state/journal coverage passed, production-browser verification showed the active network link in the English journal UI, and renderer smoke remained at 4.00 WebGL flushes per frame.

### Task 137: Complete frontier-network docs and CI verification — completed

R21 documentation, changelog and task records now match the implemented network pass. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 30 backlog briefs

### Task 138: Add maintained Signal Hive network glow — completed

Signal Hive now uses a medium violet glow when its frontier-network link is active but same-day calibration is not. Correct calibration keeps the stronger R20 glow, stale or incomplete networks keep the dim baseline, and cache invalidation includes network-link state.

### Task 139: Add maintained Sporeloom network glow — completed

Sporeloom now uses a medium green glow when its frontier-network link is active outside local neon rain. Active rain keeps the stronger R20 glow and stale or incomplete networks keep the dim baseline.

### Task 140: Add maintained Tidewell network glow — completed

Tidewell now uses a medium cyan glow when its frontier-network link is active outside aurora or stormglass skies. Charged skies keep the stronger R20 glow and stale or incomplete networks keep the dim baseline.

### Task 141: Verify network lighting and renderer budget — completed

Production-browser verification captured dim, maintained and strong Signal Hive lighting states with expected dynamic-light radii/intensities. Renderer smoke remained at 4.00 WebGL flushes per frame.

### Task 142: Complete network-lighting docs and CI verification — completed

R22 documentation, changelog and task records now match the implemented lighting pass. Full local cloud CI verifies the final phase state, including tests, typecheck/build, production audit and the automated renderer smoke budget.

## Phase 31 backlog briefs

### Task 143: Add first-light Sunspire care synergy — completed

Sunspire care now grants one bounded bonus Alloy during the existing first-light cache window. Ordinary care remains unchanged outside the window, and the shared synergy logic supplies the compact active-bonus label.

### Task 144: Add sequence Rootvault care synergy — completed

Rootvault care now grants one bounded bonus Glowseed after the cache has been recovered, representing mastery of the irrigation-arch sequence. Ordinary care remains unchanged before recovery.

### Task 145: Add night Reeflight care synergy — completed

Reeflight care now grants one bounded bonus Circuit during the existing nighttime green-flash cache window. Ordinary care remains unchanged in daylight.

### Task 146: Record and complete outer triad signs — completed

Correct care at Sunspire, Rootvault and Reeflight now records migration-safe signs in the expanded synergy record without disturbing the existing frontier triad. Completing all three in any order sets `outerTriadDay`, grants one bounded +25 XP completion reward and is covered by save v23 migration and validation tests.

### Task 147: Surface outer triad progress and complete CI verification — completed

The scanner casebook now summarizes all six stewardship signs without confusing outer signs with frontier-network links, adds a permanent outer-triad completion clue, and Kael can react to the completed border-patrol pattern. Production-browser verification showed the outer-triad casebook entries without overflow, and renderer smoke remained at 4.00 WebGL flushes per frame.

## Phase 32 backlog briefs

### Task 148: Generalize triad network activation — completed

`frontierNetworkActive` now requires `frontierTriadDay` for the three frontier sites and `outerTriadDay` for Sunspire, Rootvault and Reefpost. Existing frontier-network behavior remains unchanged, while outer signs no longer become network links merely because the frontier triad is complete.

### Task 149: Add outer network dawn production — completed

After outer-triad completion, active Sunspire, Rootvault and Reeflight links now add one bounded dawn Circuit, Lumenleaf and Glowseed respectively. Stale links and incomplete outer triads produce nothing.

### Task 150: Surface outer network links in casebook — completed

The stewardship casebook now reports network status for outer sites only after outer-triad completion. Frontier and outer links share the same freshness helper while requiring their own triad completion day.

### Task 151: Verify outer network utility and renderer budget — completed

Focused tests covered activation, dawn production, stale links, incomplete triads and casebook copy. Production-browser verification showed the outer network summary without overflow, and renderer smoke remained at 4.00 WebGL flushes per frame.

### Task 152: Complete outer-network docs and CI verification — completed

Changelog, roadmap, plan and task records were aligned with implementation. Full local cloud CI passed before the merge-focused PR was opened.

## Phase 33 backlog briefs

### Task 153: Light first-light Sunspire conditions — completed

Sunspire now uses a strong amber-white glow during first light, a medium maintained-network glow when its outer sign is fresh outside that window, and a restrained dim state otherwise.

### Task 154: Light mastered Rootvault conditions — completed

Rootvault now uses a strong green glow after the irrigation cache sequence has been mastered through recovery, a medium maintained-network glow for fresh outer signs before recovery, and a restrained dim state otherwise.

### Task 155: Light night Reeflight conditions — completed

Reeflight now uses a strong cyan-green glow during the nighttime green-flash window, a medium maintained-network glow when its outer sign is fresh in daylight, and a restrained dim state otherwise.

### Task 156: Verify outer lighting states and renderer budget — completed

Focused tests distinguished dim, maintained and strong states for all three outer sites. Expedition glows marked as maintained or strong now remain readable in daylight through the existing bloom render target without making dim states cost an extra daytime pass; production-browser verification captured all nine states, and renderer smoke returned to 4.00 WebGL flushes per frame.

### Task 157: Complete outer-lighting docs and CI verification — completed

Changelog, roadmap, plan and task records were aligned with implementation. Full local cloud CI passed before the merge-focused PR was opened.

## Phase 34 backlog briefs

### Task 158: Record grand-pattern completion state — completed

`grandPatternDay` is now part of save schema v24 with versioned migration from v23 and validation coverage. Older saves initialize with no grand-pattern completion while preserving both triad days.

### Task 159: Reward same-day six-sign mastery — completed

Recording the sixth distinct correct sign on the same in-game day now completes the Grand Frontier Pattern exactly once, grants a bounded +50 XP reward and explains the whole-map pattern in care feedback. Later repeated care does not retrigger it.

### Task 160: Surface grand-pattern progress in casebook — completed

The scanner casebook now shows current-day progress as `n/6 signs recorded today` once progress begins, using only same-day signs, and replaces that progress card with a permanent Grand frontier completion clue afterward.

### Task 161: Add grand-pattern crew reaction — completed

Lyra can now recognize the whole-map six-sign pattern in epilogue dialogue without replacing weather, calibration or triad reactions.

### Task 162: Complete grand-pattern verification and docs — completed

Exact-once completion, migration, validation, casebook progress and dialogue were covered by focused tests. Production-browser verification showed the `3/6 signs recorded today` casebook card without overflow, renderer smoke stayed within budget, and documentation/changelog/tasks were aligned before full local cloud CI.

## Phase 35 backlog briefs

### Task 163: Add deterministic six-sign alignment helper — completed

Add a pure helper that determines whether a given night has both canopy neon rain and charged coastal skies, plus a bounded next-alignment search that respects whether tonight is still available.

### Task 164: Surface alignment forecasts on the planning board — completed

After scanning, a player with both triads complete should see the next six-sign alignment within 14 nights and concise route guidance: Sunspire first light, relay calibration, then the night signs after dark.

### Task 165: Distinguish locked, complete and no-alignment states — completed

The planning board should hide grand-pattern forecasting before both triads are complete, acknowledge completion afterward and clearly state when no alignment appears inside the forecast horizon.

### Task 166: Verify grand-pattern forecasts in production UI — completed

Focused tests should cover tonight, tomorrow, later, none, locked and complete states. Production-browser or deterministic evaluation should verify the board copy without overflow, and renderer smoke must remain within budget.

### Task 167: Complete grand-pattern forecast docs and CI — completed

Update changelog/roadmap/plans/tasks, run full local cloud CI including tests, typecheck/build, production audit and renderer smoke. Push the focused branch, open a PR and merge it to `main`.

## Phase 36 backlog briefs

### Task 168: Design same-day six-sign checklist states — completed

Define deterministic journal-facing states for each Grand Pattern sign: recorded, open, pending or missed where appropriate. Use existing day/time, synergy records, relay calibration, site recovery and weather alignment without adding save state.

### Task 169: Surface the checklist in the scanner casebook — completed

Show a compact live six-sign checklist only on unlocked alignment days before Grand Pattern completion. Keep each line short enough for the casebook and avoid duplicating long completion lore.

### Task 170: Verify alignment checklist in production UI — completed

Cover hidden ordinary days, hidden locked days, mixed progress states, night-open states and post-completion hiding with focused tests. Verify the rendered journal card in production browser without overflow and keep renderer smoke within budget.

### Task 171: Complete alignment checklist docs and CI — completed

Update changelog/roadmap/plans/tasks, run full local cloud CI including tests, typecheck/build, production audit and renderer smoke. Push the focused branch, open a PR and merge it to `main`.

## Phase 37 backlog briefs

### Task 172: Record migration-safe grand-pattern renewals — completed

Add a nonnegative integer renewal count to state, initialize it to zero, migrate older saves and validate malformed values. Do not alter the original `grandPatternDay` completion record.

### Task 173: Reward later same-day pattern renewals — completed

When all six correct signs are recorded inside a later day after first completion, increment the renewal count once and award a smaller bounded XP reward. The same day must never retrigger and first-completion behavior must stay unchanged.

### Task 174: Surface renewal progress in the scanner casebook — completed

The permanent Grand Pattern completion clue should acknowledge how many times the pattern has been renewed while preserving the original lore and compact journal presentation.

### Task 175: Verify renewal behavior and complete docs/CI — completed

Cover first completion, no same-day retrigger, later renewal, migration, validation and journal copy. Run full local cloud CI, push the focused branch, open a PR and merge it to `main`.

## Phase 38 backlog briefs

### Task 176: Derive care states in route previews — completed

Extend route previews with deterministic counts for charted destination-zone stewardship sites that are ready now and sites whose correct-sign bonus is currently active. Invalid or offline destinations must still return no preview.

### Task 177: Add compact care markers to sector destinations — completed

Use the existing destination button width and header copy to show a restrained patrol marker: active signs should outrank merely ready care, and zones without charted care should remain unchanged.

### Task 178: Report patrol opportunities after travel — completed

After travel advances time and moves the player, feedback should name active correct-sign opportunities first, otherwise ready care opportunities in the destination zone. Cooldown or uncharted sites stay silent.

### Task 179: Verify patrol routing and complete docs/CI — completed

Cover preview counts, marker priority, post-travel feedback, cooldown silence and uncharted-site silence. Run full local cloud CI, push the focused branch, open a PR and merge it to `main`.

## Phase 39 backlog briefs

### Task 180: Derive frontier and outer network resonance — completed

Add pure helpers that return true only when the relevant triad is complete and all three of its network links are currently active under the existing sign freshness rules.

### Task 181: Add bounded resonance dawn production — completed

Frontier resonance adds one Circuit at dawn; outer resonance adds one Glowseed at dawn. Production report lines must be explicit and partial networks must not trigger resonance.

### Task 182: Surface resonance states in the scanner casebook — completed

Stewardship casebook copy should summarize frontier and outer resonance as active or dormant without obscuring per-site sign and cooldown details.

### Task 183: Verify network resonance and complete docs/CI — completed

Cover dormant pre-completion networks, partial networks, frontier resonance, outer resonance, simultaneous resonance, production copy and casebook copy. Run full local cloud CI, push the focused branch, open a PR and merge it to `main`.

## Phase 40 backlog briefs

### Task 184: Add synchronized resonance light modulation — completed

When frontier or outer resonance is active, modulate the three relevant expedition lights with a restrained synchronized pulse and small radius/intensity lift. Do not create additional light objects or alter dim unlinked sites.

### Task 185: Verify resonance glow states and renderer budget — completed

Focused tests should compare inactive, partial, frontier-resonant and outer-resonant states; production browser screenshots should confirm readability; renderer smoke must remain at the existing flush budget without extra light objects.

### Task 186: Complete resonance glow docs and CI — completed

Update changelog/roadmap/plans/tasks, run full local cloud CI including tests, typecheck/build, production audit and renderer smoke. Push the focused branch, open a PR and merge it to `main`.

## Phase 41 backlog briefs

### Task 187: Derive full network resonance — completed

Add a pure helper that is true only when both frontier and outer network resonance are active. It must derive from the existing network freshness rules and must not introduce save state.

### Task 188: Add bounded full-network dawn production — completed

When full network resonance is active, dawn production adds +1 Lumenleaf crop in addition to the existing per-triad Circuit and Glowseed resonance rewards. Partial networks and single-triad resonance must not receive this crop.

### Task 189: Surface full resonance in the scanner casebook — completed

Extend stewardship casebook copy with a compact full-resonance active or dormant summary beside the existing frontier and outer resonance summaries without hiding per-site cooldown/sign state.

### Task 190: Verify full resonance and complete docs/CI — completed

Cover dormant, one-triad, simultaneous-triad and production-report behavior with focused tests. Update changelog/roadmap/plans/tasks, run full local cloud CI, push the branch, open a PR and merge it to `main`.

## Phase 42 backlog briefs

### Task 191: Add Dustglass Heliograph expedition content and art — completed

Add the far-dunes site, field record, cache loot/copy, accent color and distinctive hard-edged pixel-art mirrorfield silhouette. Keep it consistent with existing expedition scale and renderer batching.

### Task 192: Implement first-light ember-dust cache logic — completed

The cache lock should open only when local dunes weather is ember dust during first light. Ordinary first light, ember-dust afternoons and other weather must stay closed; repeated wrong attempts should escalate the existing hint.

### Task 193: Surface the heliograph clue in the scanner casebook — completed

Extend cache clues and compact cache labels so charted players can tell the current sign is open, closed or recovered without changing scanner coverage or triad logic.

### Task 194: Verify heliograph production rendering and complete docs/CI — completed

Cover deterministic lock states and cache recovery with tests, inspect the new site in a production browser screenshot, update changelog/roadmap/plans/tasks, run full local cloud CI, push the branch, open a PR and merge it to `main`.

## Phase 43 backlog briefs

### Task 195: Add conditional heliograph expedition glow — completed

Add a restrained warm/cyan light to the Dustglass Heliograph only while first light crosses local ember dust. Include the relevant dunes weather state in cache invalidation and add no light objects beyond the existing dynamic light list.

### Task 196: Verify heliograph glow states and renderer budget — completed

Focused tests should prove dusty first light glows while clear mornings, afternoons and non-dust weather remain dim. Inspect production rendering and keep renderer smoke inside the existing budget.

### Task 197: Complete heliograph glow docs and CI — completed

Update changelog/roadmap/plans/tasks, run full local cloud CI, push the branch, open a PR and merge it to `main`.

## Phase 44 backlog briefs

### Task 198: Add Bloomvault Seed Cipher expedition content and art — completed

Add the deep-canopy site, field record, cache loot/copy, accent color and distinctive hard-edged pixel-art seed-vault silhouette. Keep it consistent with existing expedition scale and renderer batching.

### Task 199: Implement paired-crop cache logic — completed

The cache lock should open only while `nurseryPaired` and `plotPaired` are both true, representing living unharvested charged crops. It must not consume, harvest or alter either crop; repeated wrong attempts should escalate the existing hint.

### Task 200: Surface the bloomvault clue in the scanner casebook — completed

Extend cache clues and compact cache labels so charted players can tell the current sign is open, closed or recovered without changing scanner coverage or triad logic.

### Task 201: Verify bloomvault production rendering and complete docs/CI — completed

Cover missing, single-paired, dual-paired and recovery states with tests; inspect the new site in a production browser screenshot; update changelog/roadmap/plans/tasks; run full local cloud CI; push the branch, open a PR and merge it to `main`.

## Phase 45 backlog briefs

### Task 202: Derive deterministic Dustglass windows — completed

Add pure helpers identifying whether a given day has ember dust in the dunes during first light and finding the next such morning inside a bounded 14-day horizon. Same-day windows count before noon and not afterward.

### Task 203: Surface Dustglass forecasts on the planning board — completed

After a same-day scan, the weather planning board should concisely report the next Dustglass window while the heliograph cache is charted and unrecovered. Omit the line for uncharted or recovered states.

### Task 204: Verify Dustglass forecasting and complete docs/CI — completed

Cover same-day, future, post-noon, horizon, uncharted and recovered behavior. Verify production board copy, update changelog/roadmap/plans/tasks, run full local cloud CI, push the branch, open a PR and merge it to `main`.

## Phase 46 backlog briefs

### Task 205: Add conditional bloomvault expedition glow — completed

Add a restrained green/amber light to the Bloomvault Seed Cipher only while dust-paired Emberroot and rain-paired Lumenleaf both remain alive. Include both paired-crop booleans in cache invalidation and add no extra dynamic-light objects.

### Task 206: Verify bloomvault glow states and renderer budget — completed

Focused tests should prove dual-paired crops glow while missing, harvested or single-crop pairings remain dim. Inspect production rendering and keep renderer smoke inside the existing budget.

### Task 207: Complete bloomvault glow docs and CI — completed

Update changelog/roadmap/plans/tasks, run full local cloud CI, push the branch, open a PR and merge it to `main`.

## Phase 47 backlog briefs

### Task 208: Derive open clue-cache opportunities by zone — completed

Add a pure helper listing charted, unrecovered, clue-locked caches in a zone whose opening condition is true in the supplied state. Base always-open caches and recovered caches must be excluded.

### Task 209: Project cache opportunities in route previews and travel feedback — completed

Extend route previews and post-travel feedback with cache opportunities evaluated at arrival time, including day rollover, without changing travel cost or cache rules.

### Task 210: Add compact cache markers to sector destinations — completed

Extend compact destination markers with `*` for open cache signs when no active or ready care marker has higher priority. Keep the sector map compact and English-only.

### Task 211: Verify cache-aware routing and complete docs/CI — completed

Cover closed/open/recovered states, arrival projection across time boundaries, travel feedback and marker priority. Verify production UI, update changelog/roadmap/plans/tasks, run full local cloud CI, push the branch, open a PR and merge it to `main`.

## Phase 48 backlog briefs

### Task 212: Add compact route marker legend — completed

Add a reusable compact legend (`!SIGN +CARE *CACHE`) and place it inside the existing road-beacon header without adding rows or changing marker priority.

### Task 213: Verify legend rendering and complete docs/CI — completed

Cover the legend helper, inspect production sector-map rendering, update changelog/roadmap/plans/tasks, run full local cloud CI, push the branch, open a PR and merge it to `main`.

## Phase 49 completion notes

### Task 214: Remove redundant frame pacing skips — completed

Removed Phaser's redundant 60 FPS limiter so the browser's native animation-frame cadence drives rendering. Production smoke improved from about 59 to 90 frames per 1.5 seconds in the local 60 Hz harness.

### Task 215: Scale and sparse-out dynamic effect particles — completed

Scaled rain, ember-dust and stormglass particles by visible world area, then reduced animated water sparkles and ambient motes to deterministic sparse subsets. Visual weather remains present while dynamic effect commands dropped from roughly 2,100 to under 1,000 in the measured baseline.

### Task 216: Guard frame and effect budgets in renderer smoke — completed

Renderer smoke now records effect command counts and enforces minimum frame production plus maximum dynamic effect command generation in addition to the existing WebGL flush and object-count budgets.

## Phase 50 completion notes

### Task 217: Batch neon rain and ambient motes into scrolling textures — completed

Neon rain moved from dozens of per-frame streak rectangles to camera-compensated scrolling tile layers, and ambient motes moved from per-cell vector generation to subtle scrolling day/night mote textures. Reduced-motion mode preserves static offsets.

### Task 218: Replace tessellated pulse rings with cached pixel sprites — completed

Rain ripples, relay pulses, interaction target rings and story markers now reuse cached pixel-ring sprites that are repositioned, tinted and scaled instead of tessellating ellipse strokes every frame.

### Task 219: Remove redundant campfire vector flames and tighten renderer guards — completed

The animated campfire sprite now carries the flame without duplicate vector rectangles; only sparse ember/smoke accents remain. Renderer smoke medians three consecutive frame-production windows, samples peak dynamic effect commands each frame and enforces a stricter 300-command budget.

### Task 220: Verify cached effects production rendering and complete docs/CI — completed

Production rendering was inspected in the rain-heavy baseline. Renderer smoke measures 89–91 frames per 1.5 seconds, 4.00 WebGL flushes/frame and 87 peak dynamic effect commands locally; documentation, changelog, full local cloud CI, PR and merge complete the phase.

## Phase 51 completion notes

### Task 221: Add sustained-low-FPS adaptive HiDPI resolution fallback — completed

The renderer keeps the sharper 1.25 backing-store cap while frame production is healthy, then falls back one-way to 1.0 after sustained low FPS. Hidden-tab sampling gaps are ignored. Browser validation at emulated devicePixelRatio 2 confirmed the canvas backing width falling from 1600 to 1280 CSS-width pixels under forced sustained low frame production.

### Task 222: Omit unnecessary walking position from HUD repaint keys — completed

Walking position no longer invalidates the HUD key when the minimap is collapsed, hidden or in photo mode. Expanded minimaps use coarser 32-world-pixel movement buckets, while target, inventory, structure and time changes still repaint immediately.

### Task 223: Measure HUD repaint reduction and complete docs/CI — completed

Production movement profiling reduced full-screen HUD repaints from 19 to 5 per 2.5 seconds and measured HUD paint CPU time from 39.1 ms to 16.7 ms (-57%). Full local cloud CI passed 409 tests, production audit, build and renderer smoke; documentation, changelog, PR and merge complete the phase.


## Phase 52 completion notes

### Task 224: Batch remaining weather particles and reduce overlay fill — completed

Rain, dust and stormglass particles now use sparse batched Blitter quads instead of broad overlay fill or per-particle vector generation, preserving density scaling by viewport area.

### Task 225: Sparse-render the full-screen HUD overlay without seams — completed

The HUD overlay composites into one canvas as before, then uploads only merged occupied backing cells through a continuous-UV mesh. Independent cropped images were rejected because they produced visible seams and text fragmentation.

### Task 226: Restore a perceptual radial vignette with bounded coverage — completed

The vignette remains radial for visual quality, but alpha below perceptibility is clamped away and the resulting occupied regions are scanned once into normalized runs. Gameplay coverage is about 42% rather than the previous full-screen 100%.

### Task 227: Batch bloom lights and cull static lights spatially — completed

Static scene lights are indexed into overlapped spatial cells, exact visibility culling runs over only nearby candidates and bloom glow renders through one additive Blitter fed by a compact frame atlas rather than a full-screen bloom render target.

### Task 228: Throttle static lighting mask redraws and cache interaction scans — completed

The half-resolution darkness mask redraws only when camera, weather or quantized lighting state changes, while flicker/pulse updates use deliberate 50 ms pixel-ambience quantization. Interaction-target scans reuse 4-pixel movement and 150 ms time buckets, cutting measured scan time from 0.031 ms to 0.017 ms per moving frame.

### Task 229: Reduce redundant HUD occupancy regions and accelerate cell merging — completed

Panel/button regions now represent their contained primitives instead of recording hundreds of overlapping primitive rectangles, and complete row-major HUD grids merge through direct index math. Measured occupancy conversion fell from 8.9 ms to 0.8 ms across five structural repaints.

### Task 230: Measure production CPU/coverage, verify screenshots and complete docs/CI — completed

Production night profiling reduced stationary lighting CPU from 0.292 ms to 0.075 ms per frame. Renderer smoke remains at the local 60 Hz ceiling with 90 frames per 1.5 seconds, 4.00 WebGL flushes/frame and 87 peak dynamic effect commands; documentation, changelog, full local cloud CI, PR and merge complete the phase.


## Phase 53 completion notes

### Task 231: Cache batched bloom light state — completed

Bloom quads now rewrite positions, alpha, tint, frame and visibility only when the quantized visible light set or 20 Hz lighting state changes. This reduced moving night lighting from about 0.298 ms to 0.197 ms per frame before the scrolling-mask work.

### Task 232: Reuse scrolling lighting masks during camera pans — completed

The half-resolution darkness mask now carries an 8-world-pixel safety margin. While camera movement stays inside that margin, the mask is counter-translated instead of redrawn, preserving world-aligned light falloff without per-frame render-target flushes.

### Task 233: Coarsen moving-light invalidation without visible lag — completed

Moving lights use coarse positional invalidation because the 20 Hz lighting clock already bounds redraw latency. Measured moving lighting fell to 0.154 ms per frame and total dynamic effects to 0.263 ms per frame in the production probe.

### Task 234: Cover lighting safety margins during camera pans — completed

Static-light culling and lighting visibility now include the same safety margin used by the scrolling mask, while bloom visibility remains exact to avoid unnecessary offscreen quads.

### Task 235: Measure night-rain renderer smoke and complete docs/CI — completed

Renderer smoke now uses deterministic day-2 neon-rain night lighting and counts only effectively visible object hierarchies. The night-calibrated smoke remains at 87–90 frames per 1.5 seconds, about 4.7 WebGL flushes/frame and 87 peak dynamic effect commands; documentation, changelog, full local cloud CI, PR and merge complete the phase.


## Phase 54 completion notes

### Task 236: Measure additive bloom quad coverage in dense night lighting — completed

Production night profiling showed 42 visible additive bloom quads with roughly 190k summed world-pixel quad area, making bloom overdraw one of the largest remaining fill-cost contributors.

### Task 237: Tighten bloom frames without visible lighting regression — completed

Bloom frames now use a 1.1× radius factor rather than 1.4×. Before/after production screenshots remained visually coherent while summed quad area fell to roughly 128k world pixels (-33%).

### Task 238: Guard bloom fill area in renderer smoke and complete docs/CI — completed

Renderer smoke now samples visible bloom quad area every frame and enforces a 150,000-world-pixel night budget. Full local cloud CI, documentation, changelog, PR and merge complete the phase.


## Phase 55 completion notes

### Task 239: Coarsen ambient lighting invalidation without visible animation regression — completed

Ambient lighting and relay pulses now share a 100 ms lighting tick. Small positional changes no longer force extra shade redraws between ticks; moving night measurements showed median lighting CPU down 25% and shade redraws down 34%.

### Task 240: Cull effectively invisible night clouds — completed

Cloud sprites are hidden when darkness reduces their alpha below the imperceptible visibility threshold. At full night they previously remained large transparent fill sources despite zero effective opacity.

### Task 241: Reduce HiDPI HUD texture upload bandwidth and complete docs/CI — completed

The pixel-font HUD now remains at logical resolution and uses nearest-neighbor upscale. In the 3,840×2,160 stress probe the HUD bitmap fell from 8.30 million to 2.78 million pixels (-67%) while remaining visually coherent.


## Phase 56 completion notes

### Task 242: Move typewriter text out of the full-screen HUD bitmap — completed

Message bodies now use a small Phaser text layer over the static card. Typewriter ticks update only that layer instead of re-rasterizing and reuploading the logical-resolution full-screen HUD bitmap.

### Task 243: Move clock text out of the full-screen HUD bitmap — completed

The top-bar clock uses the same small-layer technique, preserving minute-level readability while structural HUD repaints no longer follow every clock change.

### Task 244: Coarsen minimap and clock-driven structural HUD invalidation — completed

Minimap movement buckets now match roughly one visible minimap pixel more closely, and clock-driven structural invalidation uses a coarser half-hour game-time bucket because exact minute text updates independently.

### Task 245: Guard typewriter repaint budgets and complete docs/CI — completed

Renderer smoke injects a long typewriter message and enforces at most eight full-HUD repaints. The final stationary production probe records four structural repaints across ten seconds, compared with fifty-seven repaints in two and a half seconds before the typewriter architecture change.


## Phase 57 completion notes

### Task 246: Move the minimap player marker off the full-screen HUD bitmap — completed

The player diamond is now a tiny nearest-neighbor Phaser image over the static sector-map card. It follows live position independently, so ordinary walking no longer needs a full-HUD canvas repaint.

### Task 247: Invalidate structural HUD only for visible zone/weather/route changes — completed

Structural HUD keys now use the visible zone plus exact weather and route-preview signatures rather than raw movement buckets or clock buckets. Crossing zones or changing visible weather still repaints; same-sector walking does not.

### Task 248: Guard walking repaint budgets and complete docs/CI — completed

Renderer smoke measures repaints while walking during an active typewriter probe and enforces a budget of two, leaving room for legitimate target-prompt changes. The warmed same-sector moving production probe records zero full-HUD paint or occupancy rebuild calls across 150 measured frames.


## Phase 58 completion notes

### Task 249: Batch water and shoreline sparkles — completed

Water sparkles, night water glows and shoreline foam now reuse pooled single/double/triple pixel frames in three Blitters. The deterministic positions, phases, colors and alpha curves are unchanged, but the renderer no longer tessellates hundreds of tiny vector rectangles in coastal scenes.

### Task 250: Move renderer smoke coverage to the coast — completed

Renderer smoke now starts at the deterministic coastal neon-rain night location. Before batching, that scene produced 1,650 peak dynamic Graphics command-buffer entries per frame; after batching it produces 114 while remaining at the local 90-frame/1.5-second ceiling.

### Task 251: Stamp lighting at quarter resolution — completed

Lighting masks now use quarter-resolution render targets with correctly scaled two-sided camera margins. At the measured 640×357 viewport the target falls from roughly 65.5k to 16.5k pixels (-75%), and production night screenshots remain visually coherent.


## Phase 59 completion notes

### Task 252: Batch ambient critters — completed

Drones, moths, fireflies and skimmers now use pooled frames from a tiny generated atlas. Wing flutter, blink color, firefly pulse alpha and directional skimmer glints remain dynamic, but the renderer no longer tessellates their pixels as vector rectangles.

### Task 253: Reduce pooled-effect update overhead — completed

Water, shoreline and critter pools now hide only previously used Bobs instead of iterating their full capacities every frame. Frame changes are cached through Bob data so steady-state particles avoid repeated texture-frame lookups.

### Task 254: Batch camp and interaction particles — completed

Campfire embers and smoke, condenser steam, footstep puffs and interaction sparks now use pooled square/wide pixel frames. In the colony moving production probe both general dynamic-effect command buffers measure zero; only the small objective/target marker vector path remains.


## Phase 60 completion notes

### Task 255: Maglev station — completed

Late-colony facility at the colony's western edge. Tier I is a violet platform with booth and rail glow; tier II adds a canopy and lit departure board; tier III extends the canopy with a signal mast. Facility ordering, construction, upgrades and HUD menus picked it up automatically through the existing facility pipeline.

### Task 256: Maglev Terminus — completed

New ruins-edge expedition with custom platform art. The cache lock reads the departure slate logic: the line must be powered today (a ride) or the station must be tier III. Save version 26 migrates `maglevRideDay`.

### Task 257: Maglev ride — completed

Ride targets sit at the colony platform end and the terminus platform. Tier I costs 20 minutes and 2 energy; tier II halves the time and removes the energy cost. Arriving powers the line for the day, which the terminus cache listens for.


## Phase 61 completion notes

### Task 258: Visible rail — completed

`maglevRailAt` defines the line: the terminus exit west, a southern drop beside the western road and the eastern main line below it. The ground bake draws rusted rails, ties and ballast per tile with a level crossing where the north-south road intersects. Data tests guarantee continuity and that the line never crosses a building block.

### Task 259: Powered line glow — completed

Building the colony Maglev Station now wakes four small cyan pulsing lights along the rail at night, so the line visibly answers the station without any dynamic ground repaint.


## Phase 62 completion notes

### Task 260: Capsule schedule — completed

`capsulePose` in `src/systems/maglev.ts` parametrises the line by arc length: dwell at the colony, outbound glide to the terminus, dwell, inbound return. Unit tests pin docking positions, corner-following motion, the full period and determinism.

### Task 261: Capsule rendering — completed

A single generated-texture image plus one additive copy, repositioned per frame from the deterministic pose. Verified in the production build: the capsule glides westbound along the horizontal line, turns onto the vertical drop and reaches the terminus.


## Phase 63 completion notes

### Task 262: Maglev freight — completed

`nextDay` now adds +1 Alloy on even mornings for any built maglev station and +1 Circuit on odd mornings at tier III, with named dawn feedback. Tests pin the parity gating, the tier requirement and the zero-income baseline without the station.


## Phase 64 completion notes

### Task 263: Dust jam — completed

Ember-dust dawns set `maglevJammed` once the station stands. While jammed, freight parity bonuses are suppressed and rides take +10 minutes with drift flavor in the report and the action label. Jam application precedes freight computation so a dusty dawn immediately stalls that morning's haul. Tests pin jam formation with/without the station, dust-free mornings and the freight interplay.

### Task 264: Sweep interaction — completed

A `sweep` target spawns at the colony station only while jammed: 15 minutes, +5 XP, clears the jam. Tests cover clearing and freight resumption on the next even dust-free morning.


## Phase 65 completion notes

### Task 265: Viaduct site — completed

`viaduct` joins the expedition registry in the ruins mid-line: inspection plate at the road, hatch beneath the arches. `cacheLockOpen` gates the cache on `maglevRideDay > 0` — one capsule ride permanently reveals what only motion shows. Tests pin the lock states and the it.each setup; walkability was re-verified after the site reshuffled the procedural ruins block layout.

### Task 266: Viaduct art — completed

Custom arches/piers/deck silhouette with a warm amber accent and mirror-lamp glint, plus the dim-to-amber signal light once unlocked. Verified in the production build screenshot.


## Phase 66 completion notes

### Task 267: Eastern rail — completed

`maglevRailAt` now runs the horizontal line from x7 to x100 at y31, crossing the flats colony edge into the dunes. The corridor is almost entirely free of procedural blocks; the data tests pin continuity and the no-building-overlap invariant.

### Task 268: Eastreach Halt — completed

New dunes expedition at the line end above the water inlet: lamp card field record, lamp keeper's tin cache, custom platform/mast/windbreak art and a dusk signal light. The cache opens only at dusk hours — the first pure time-of-day deduction in the cache system.

### Task 269: East rides — completed

Ride pairs are inferred from the nearest platform: west platform ↔ terminus, east platform ↔ Eastreach. Capsule waypoints extend to Eastreach, so the gliding capsule now crosses the entire powered line; tests updated for the new endpoints.


## Phase 67 completion notes

### Task 270: Fossil Tidepools — completed

Terraced fossil pools in the far southeast coast with shell-arc detail. The cache is the first cross-site deduction: it stays hidden among the shell mirrors until the Mirrorlight Crag ledger is charted, permanently linking two expeditions into one chain.

### Task 271: Mirrorlight Crag — completed

Sun-facing crag shelf with tilted mirror faces and the ledger lectern. Its cache opens only at true midday (10:00–14:00) — morning and afternoon split the mirror pattern. Both sites verified walkable after the procedural block reshuffle and screenshot-verified in the production build.


## Phase 68 completion notes

### Task 272: Cartographer’s Overlook — completed

The survey tower stands on the coastal causeway in the far east, water on both sides. Its cache is the first frontier-spanning deduction: it opens only when the mirror crag, fossil pools, eastern halt and heliograph records are all charted. Custom tower art with the etched map window and telescope, violet signal light once unlocked, verified in the production build.


## Phase 69 completion notes

### Task 273: Surveyor’s Lodge — completed

The lodge joins `facilityOrder` at (58,33), so construction, upgrades and HUD menus wire automatically. Tier effects touch three systems: cache hint gating in the site-cache interaction, `frontierCareCooldown` shortening, and a first-supply bonus on recovery. Tests pin building unlock, immediate hints, cooldown math and tier-III loot attribution.
