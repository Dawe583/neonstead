# Neonstead product
### R195 · the fleet muster — completed

The graveyard milestone now spans all six vessels including the longboat. Jax\'s campfire story of the nine who carried sixteen oars ("the only verdict the basin ever gave anyone") and Tobin\'s reaction—the wheelwright who finally met sailors he understood ("a vehicle is a promise that the journey matters more than the cargo").

- **Files**: `src/systems/state.ts`, `src/data/caravan.ts`, `src/systems/state.test.ts`

### R194 · the Longboat — completed

The graveyard\'s coda and the frontier\'s first catch-up mechanic: the fleet\'s longboat, hull-up on the basin\'s eastern slope—the nine crew who refused to wait and carried sixteen oars toward a sea already gone. Lock-free; recovering the bow locker uses the rowing master\'s chart to reveal **every uncharted graveyard hull** on the sector map ("they are wrong, but they are ours. Tell them we rowed.").

- **Files**: `src/data/expedition.ts`, `src/systems/state.ts`, `src/scenes/expeditionArt.ts`, `src/scenes/expeditionLights.ts`, `src/systems/journal.ts`

### R193 · fleet completion — completed

The graveyard milestone now spans all five hulls (anchorage, fogwhistle, saltwright, commodore, mirrorbell). Depth layer: fogwhistle due-day advisory with machinist/tithe readiness variants, Kael\'s fogwhistle epilogue ("no crew ever sailed the white morning uncounted"), two campfire stories (the berth-master\'s one-way chalkboard, the whistle-keeper\'s echo-reading), Ila\'s anchorage reaction and Mira\'s whistle reaction ("an inventory system with a voice").

- **Files**: `src/systems/state.ts`, `src/data/caravan.ts`, `src/systems/state.test.ts`

### R192 · the Fleet Anchorage + the Fogwhistle — completed

Two more graveyard hulls flesh out the fleet: the Fleet Anchorage (lock-free rest camp—the basin\'s first dusk/first-light rest utility, chained from the saltwright\'s log) and the Fogwhistle, the fleet\'s fog-signal tender with a cost+calendar+crew triple lock (due day + Kael\'s machinist hands + one alloy tuning tithe the valve keeps), chained from the mirrorbell\'s ringing card. The graveyard fleet is now five hulls.

- **Files**: `src/data/expedition.ts`, `src/systems/state.ts`, `src/scenes/expeditionArt.ts`, `src/scenes/expeditionLights.ts`, `src/systems/journal.ts`, `src/systems/state.test.ts`

### R191 · fleet depth + saltwright advisory — completed

The graveyard\'s character and planning layer: Nova\'s campfire story of the saltwright ("the sea is a delivery mechanism, the salt is the cargo, and cargo does not mourn trucks"), Ila\'s settler reaction tying the saltwright to the cold-car blanket rows, and a planning-board advisory that scans seven days ahead for clear skies once the barge is recovered—including the emptied-hoppers note after the day\'s yield is taken.

- **Files**: `src/systems/state.ts`, `src/data/caravan.ts`, `src/systems/state.test.ts`

### R190 · graveyard walker milestone — completed

Recovery of all three graveyard hulls (saltwright, commodore, mirrorbell) completes the graveyard walker milestone: +50 XP, `graveyardArcDay` in save v42 and the "Graveyard walker" casebook entry—the fleet that never admitted its ending admits the player instead.

- **Files**: `src/systems/state.ts`, `src/systems/journal.ts`, `src/systems/state.test.ts`

### R189 · the Saltwright\'s Barge — completed

Third graveyard hull and the frontier\'s first weather-gated repeatable economy: the fleet\'s salt-harvest barge, whose solar condensers still distill the brined basin floor. Lock-free dry-locker cache; post-recovery the hoppers yield +1 alloy +1 glowseed +10 XP once per clear day ("a hopper emptied twice in a day is a hopper emptied forever"). Save v41.

- **Files**: `src/data/expedition.ts`, `src/systems/state.ts`, `src/scenes/expeditionArt.ts`, `src/scenes/expeditionLights.ts`, `src/systems/journal.ts`

### R188 · graveyard depth — completed

The mirrorland graveyard arc gets its character layer: Jax affinity for the Mirrorbell (+25 rigging practice, epilogue about halyard-rigged clappers and fed ringers), campfire stories for the commodore and the convoy bell, Mira\'s commodore reaction ("she never wrote the word end") and Tobin\'s bell reaction ("ringing is steering").

- **Files**: `src/systems/state.ts`, `src/data/caravan.ts`, `src/systems/state.test.ts`

### R187 · the mirrorland graveyard — completed

The deep basin floor gets its own arc: the Commodore\'s Barge (lock-free flagship of the mirrorland fleet, whose last chart chains discovery to the bell barge) and the Mirrorbell, the first time+crew+inventory triple-compound lock—dusk hour, Jax\'s rigging hands, and a fed hand must all agree before the convoy bell rings its cache open.

- **Gameplay**: the fleet bell opens only for three agreements at once; ringing card is the clue source; chain discovery commodore → mirrorbell
- **Files**: `src/data/expedition.ts`, `src/systems/state.ts`, `src/scenes/expeditionArt.ts`, `src/scenes/expeditionLights.ts`, `src/systems/journal.ts`, `src/systems/state.test.ts`
ion roadmap

This roadmap turns the current playable prototype into a polished, complete colony RPG. It is organized around player-visible releases, while the immediate implementation queue lives in [`../tasks/plan.md`](../tasks/plan.md) and [`../tasks/todo.md`](../tasks/todo.md).

## North star

Neonstead should feel like a warm, inhabited frontier settlement rather than a sequence of resource gates. The player rebuilds a home piece by piece, recognizes the people in it, understands why every system matters, and can keep playing meaningfully after the Ark wakes.

## Product pillars

1. **A place that remembers** — buildings, crew, visitors, caches, upgrades and promises visibly persist.
2. **People before resources** — materials matter because they help crew, caravan families and Ark survivors.
3. **Readable pixel-art drama** — important action must remain visible despite weather, lighting, HUD and small sprites.
4. **Cozy colony pressure** — scarcity creates choices, not punishment; rest and preparation are valid play.
5. **Fast and dependable** — stable 60 FPS, quick startup, reliable saves, accessible controls and repeatable packaging.

## Current baseline

Already playable in the repository:

- Five-chapter main arc through `epilogue`, including the Ark boarding sequence.
- Four recruitable crew members with chapter-indexed dialogue, XP, perks and trainable branches.
- Six upgradeable colony structures, finite salvage plus renewable foundry/scanner income.
- Farming loop, energy loop, camp rest, autosaves and three save slots in the UI shell.
- Five sector regions across a 256×176-tile frontier—about five times the original tile area—with connected outer road/causeway loops, weather variants, landmark field records and hidden caches.
- Eight expedition sites with field records and hidden caches, including the outer Sunspire Array, Rootvault Greenhouse and Reeflight Mooring.
- Interior support with several enterable interiors.
- Compact collapsible canvas HUD, objective marker, minimap, pause/settings/save menus.
- Web build, Electron desktop shell and local reproducible CI checks.
- Major renderer optimization: texture atlases, baked static vector art, batched lighting, exact culling and native requestAnimationFrame pacing, plus light terrain relief, directional contact shadows and side-face shading for dimensional pixel-art depth.

The largest gap is no longer the main quest spine or basic colony embodiment. The gap is **depth after restoration**: richer Ark projects, renewable settler goals, decoration mastery, completion reflection and production hardening beyond the now-expanded frontier.

## Release roadmap

### R0 · Merge-ready stabilization — immediate

**Goal:** make the current story-complete prototype safe to merge and easy to continue.

**Scope**

- Keep [PR #19](https://github.com/Dawe583/neonstead/pull/19) focused on performance/HUD stabilization.
- Keep [PR #20](https://github.com/Dawe583/neonstead/pull/20) focused on packaged desktop asset serving.
- Align documentation with the actual five playable chapters and current dependency/tooling reality.
- Write the implementation roadmap and task breakdown that future sessions follow.
- Establish save-schema evolution as an explicit engineering rule before adding more persistent state.

**Exit criteria**

- Docs describe the game as implemented, not as an older three-chapter build.
- `npm run ci` passes locally.
- Open PRs are mergeable with no unresolved code conflicts.
- Future tasks are written with acceptance criteria and verification steps.

### R1 · Story-complete polish — next playable milestone

**Goal:** make the existing five chapters feel intentional, continuous and emotionally complete.

**Player-facing features**

- The Chapter 2 caravan becomes visible in the world after it arrives: a small camp, a few named settlers, ambient dialogue and a clear connection to the Field Habitat.
- Crew placement and dialogue react to chapter progress instead of feeling like static quest terminals.
- Chapter completion cards explain what changed in the colony and what system was unlocked.
- The epilogue has a short “what remains open” summary rather than a hard stop.
- Objective text distinguishes main quest, optional colony work and epilogue freeroam.

**Technical work**

- Add a versioned save migration layer (`saveVersion` plus migrations) before caravan/colonist state is persisted.
- Add regression coverage for chapter transitions, epilogue saves and migration from current saves.
- Add visual/state tests where practical for new interaction targets.

**Exit criteria**

- A player can finish Chapter 5, continue the same save, see the consequences of earlier chapters, and still understand what to do next.
- Existing saves load forward without losing story, crew, structures, caches or skill state.

### R2 · Living colony — first systemic expansion

**Goal:** transform the settlement from static objects into a place with visible daily life.

**Player-facing features**

- Named caravan settlers with lightweight needs, ambient dialogue and simple schedules.
- Crew routines: work near relevant structures by day, return toward shelter at night, react to rain/ember dust/aurora.
- Habitat capacity and colony comfort become visible systems rather than hidden assumptions.
- Colony jobs provide small renewable bonuses without becoming micromanagement.
- Optional settler requests create short side goals using existing resources.

**Technical work**

- Introduce a lightweight NPC entity model independent of the four hero crew objects.
- Add deterministic schedule evaluation from day/time/weather/story state.
- Keep NPC count bounded and pooled for performance.
- Add tests for schedules, capacity, settler persistence and interaction targeting.

**Exit criteria**

- At least three non-crew settlers persist, move or change station by schedule, and can be interacted with.
- Colony comfort/capacity is readable in the HUD and affects at least one meaningful bonus or request.

### R3 · Interiors and places — world-depth milestone

**Goal:** make important places enterable, useful and visually distinct.

**Player-facing features**

- Interiors for Water Condenser, Signal Relay, Sky Scanner and at least one additional landmark.
- Interior utility stations: repair, research, signal tuning, crop storage or lore records.
- Better transitions, door prompts and interior objective guidance.
- Small interior decoration progression as structures upgrade.

**Technical work**

- Generalize interior definitions rather than hand-copying room logic.
- Add collision/layout tests for every room station and exit.
- Keep interior art procedural but cached/baked where static.

**Exit criteria**

- Every Tier I colony structure has either an interior or a clear exterior interactive workspace.
- No interior can trap the player or hide an interaction target.

### R4 · Colony economy and preparation — systems-depth milestone

**Goal:** deepen long-term play without breaking the cozy tone.

**Player-facing features**

- Additional crop types with distinct uses: food, medicine, signal dye, trade or Ark restoration.
- Crafting/repair conversions that turn surplus salvage into useful colony upgrades.
- Weather preparation: certain weather creates opportunities or temporary constraints.
- Colony projects with visible construction stages instead of instant final art only.
- Optional epilogue restoration projects aboard the Ark.

**Technical work**

- Extend `Inventory` and migration support carefully.
- Keep costs data-driven in `src/data`.
- Preserve deterministic simulation and test all economy transformations.

**Exit criteria**

- The player has meaningful choices after the main story, but the main story remains completable without grinding.

### R5 · Presentation, audio and accessibility — polish milestone

**Goal:** raise the game from technically impressive prototype to a complete-feeling pixel-art RPG.

**Player-facing features**

- More expressive portraits, idle poses and small contextual animations.
- Stronger chapter-transition presentation while respecting reduced motion.
- Audio mixing controls for music, ambience and interaction cues.
- Accessibility pass: remappable keys, scalable text, colorblind-safe objective markers, reduced flashing.
- English-only launch text extraction and dialogue consistency, keeping the copy pipeline ready for possible post-launch localization.
- An expedition journal that turns discovered sectors, field records and recovered caches into a readable player-owned archive.

**Technical work**

- Consolidate text outside logic where practical.
- Add settings persistence tests and input-binding tests.
- Profile every visual addition against the 60 FPS budget.

**Exit criteria**

- The game remains readable at small windows and high resolutions.
- A player can complete the main loop with reduced motion and without audio.

### R6 · Production hardening and launch — release milestone

**Goal:** make Neonstead reliably installable, testable and releasable.

**Scope**

- Cross-platform desktop packaging verification for Windows, macOS and Linux.
- CI diagnosis/fixes for the current GitHub `check` and Windows packaging failures.
- Versioned release flow, changelog and artifact naming.
- Crash-safe save write strategy (atomic writes plus backup recovery).
- Final security/dependency audit posture.
- Manual playtest matrix: new game, continue, migration, epilogue, window resize, fullscreen, desktop package.

**Exit criteria**

- A clean machine can install dependencies, run tests, build the web bundle and package the desktop app using documented commands.
- Release artifacts open to the title screen and preserve saves correctly.

### R7 · Post-restoration colony evolution — completed

**Goal:** keep the epilogue meaningfully alive after the Ark breathes again without turning the cozy colony loop into micromanagement.

**Candidate scope**

- Ark restoration now covers the crew-themed medbay, hydroponics, fabricator, signal archive and shuttle bay spaces.
- Renewable low-pressure settler supply requests now rotate on a deterministic three-day cadence.
- Colony comfort now unlocks persistent cosmetic decoration palette variants.
- A reflective completion moment now acknowledges a fully restored Ark and decorated colony while preserving post-game play.

**Exit criteria**

- Every hero crew member and at least one settler have a visible restoration-connected routine.
- Optional epilogue work is renewable but never required for the main story.
- Cosmetic customization remains accessible, persistent and within the renderer budget.

### R8 · Epilogue mastery and colony expression — completed

**Goal:** deepen optional post-restoration play without adding pressure or turning the cozy colony loop into micromanagement.

**Planned scope**

- Sky Scanner weather planning board now provides deterministic multi-zone preparation advice after the daily scan.
- Shelter preparation now has clear next-day supply consequences during adverse weather.
- Rare hybrid stormglass weather now adds deterministic cyan-amber nights, scanner recognition, crew/settler reactions and bounded scan opportunities.
- Compact colony photo mode now hides floating HUD chrome for screenshot-friendly inspection while keeping the living world visible.
- Second wave of expressive fixed-plot decorations now adds the Ark memory arch, Seed tapestry and Tide-glass lantern through the persistent palette/journal system.

**Exit criteria**

- Every addition remains optional and never blocks main-story or post-game completion.
- Forecasting/preparation systems are deterministic, bounded and covered by regression tests.
- New visuals stay within the automated renderer smoke budget.
- Runtime-only UI state cannot corrupt saves.

### R9 · Frontier stewardship and shared stories — completed

**Goal:** connect the expanded outer frontier, deterministic weather preparation and settler life into low-pressure post-game stewardship rather than adding micromanagement.

**Planned scope**

- Scanner expedition routing advice now turns deterministic forecasts and remaining frontier knowledge into practical Sunspire/Rootvault/Reeflight recommendations.
- Visible secured-shelter shutter states now make same-day weather preparation readable directly on built colony structures.
- Settler campfire story evenings now rotate deterministic Mira/Tobin/Ila road stories with migration-safe once-per-day repetition.
- Renewable frontier care opportunities now give the three outer expedition sites optional thematic three-day care interactions.
- Photo-mode composition controls now provide clamped runtime-only screenshot framing without persisted UI state.

**Exit criteria**

- Outer-frontier systems use existing deterministic state wherever possible.
- Repetition is bounded and never required for completion.
- Save schema additions have migrations and validation tests.
- Renderer and HUD budgets remain enforced by local cloud CI.

### R10 · Route mastery and living frontier polish — completed

**Goal:** make deterministic route planning, repeated stewardship and settler presence easier to read while preserving the low-pressure post-game loop.

**Planned scope**

- Relay route previews now surface deterministic destination night weather and correct shuttle-bay travel time before committing.
- Repeated frontier care now earns bounded once-per-site cosmetic stewardship commendations in the expedition journal.
- Settler night presence now rotates deterministically around the caravan camp without extra simulation state.
- Decoration lighting now reacts subtly to deterministic aurora, stormglass, rain and dust weather while staying inside renderer budgets.
- Photo mode now has bounded directional framing pan controls that reset and restore exactly after exit.

**Exit criteria**

- Previews and rotations are deterministic and tested.
- Persistent additions have migrations and validation coverage.
- New visuals remain optional, subtle and renderer-budget safe.
- Runtime-only controls cannot affect saves.

### R11 · Light logic of the frontier — completed

**Goal:** add gentle deduction and mechanism puzzles that reward reading weather, field records and colony feedback without turning Neonstead into a high-pressure puzzle game.

**Design rules**

- Puzzles use deterministic environmental clues already present in the world wherever possible.
- Wrong answers explain the mechanism and never consume rare resources, kill progress or force repetitive punishment.
- Logic systems remain optional or generously hinted; the main story never depends on trial-and-error.
- Puzzle state is bounded, migration-safe and tested like other persistent progression.
- Controls and feedback stay compact, keyboard-accessible and consistent with the pixel-art arcade UI.

**Planned scope**

- Relay phase calibration is now a small weather-deduction mechanism inside the Signal Relay.
- Outer expedition caches now use clue-driven lock mechanisms rather than simple one-click rewards.
- Scanner/journal systems now organize deduction clues in a compact casebook filter.
- Greenhouse growing now has one light seed/weather pairing puzzle loop.
- Puzzle hints now escalate through discoverable, bounded, non-punitive feedback.

**Exit criteria**

- Each puzzle can be solved from in-world information without external notes.
- Wrong attempts are understandable, reversible and low-pressure.
- Rewards are bounded and never required for main-story completion.
- New persistent state has migrations and validation coverage.
- Renderer/HUD budgets remain enforced by local cloud CI.

### R12 · Logic legibility and meaningful feedback — completed

**Goal:** make the light logic systems easier to read in the world and more rewarding without adding pressure, micromanagement or required optimization.

**Planned scope**

- Correct relay calibration now meaningfully cooperates with scanner work on the same day.
- Dust-paired Emberroot is now visible inside the greenhouse before harvest.
- Locked expedition caches now expose concise clue-domain state in their interaction labels.
- Colony characters now acknowledge solved logic mechanisms through lightweight reactive dialogue.
- Logic feedback documentation and regression coverage stay aligned with the implemented systems.

**Exit criteria**

- New rewards remain bounded, optional and deterministic.
- Visual feedback is renderer-budget safe and does not require new animation-heavy systems.
- Interaction labels never become long enough to damage the compact HUD.
- Persistent state reuse is preferred; any new field requires migration and validation coverage.
- Local cloud CI continues to enforce tests, production build, audit and renderer smoke budgets.

### R13 · Weather-logic depth — completed

**Goal:** deepen the light logic loop so weather knowledge changes moment-to-moment farming, relay travel and expedition readability while staying optional and bounded.

**Planned scope**

- Lumenleaf watering now has a neon-rain pairing parallel to Emberroot’s ember-dust logic.
- Correct relay calibration now lightly improves same-day route guidance as well as scan reception.
- Cache target rings now visually distinguish locked clue states from openable recovery targets.
- The scanner casebook now recognizes complete clue coverage with a compact milestone entry.
- Documentation and regression checks stay aligned with the implemented systems.

**Exit criteria**

- All bonuses remain optional, deterministic and bounded.
- Farming mistakes never destroy seeds, crops or progression.
- Visual states do not increase the renderer smoke budget.
- Any persistent additions include migrations and validation coverage.
- Full local cloud CI passes before merge.

### R14 · Outer frontier expedition logic — completed

**Goal:** use the expanded map for three new optional expedition sites whose cache locks reward understanding relay calibration, crop weather and charged-sky conditions rather than adding combat or resource pressure.

**Planned scope**

- Added a Glassline signal-hive expedition whose cache answers same-day relay calibration.
- Added a Verdant sporeloom expedition whose cache answers neon-rain weather knowledge.
- Added an Ion tidewell expedition whose cache answers aurora or stormglass charged-sky conditions.
- Extended scanner-casebook cache clues and concise locked-cache labels to the new sites.
- Kept all new sites deterministic, optional, migration-free and within renderer budgets.

**Exit criteria**

- Each new site has a field record, hidden cache, unique clue lock and compact label state.
- Incorrect interaction attempts use existing bounded layered hint behavior.
- No new persistent save fields are required.
- Full local cloud CI and production-browser verification pass before merge.

### R15 · Outer frontier stewardship — completed

**Goal:** make the three new logic expeditions part of the renewable frontier-care loop so revisiting them supports the colony without turning into grind or punishment.

**Planned scope**

- Added repeatable care for Glassline Signal Hive centered on repeater alignment.
- Added repeatable care for Sporeloom Terraces centered on careful growth maintenance.
- Added repeatable care for Tidewell Receiver centered on lens and tide-line maintenance.
- Extended stewardship journal coverage and regression checks across the full outer-site set.
- Kept care cooldowns, bounded rewards, migration-free stats and renderer budgets intact.

**Exit criteria**

- Each new site has one renewable care action with clear feedback and a bounded reward.
- Repeated care can earn one deterministic journal commendation per site.
- Incorrect timing and cooldown behavior remain non-punitive.
- Full local cloud CI and production-browser verification pass before merge.

### R16 · Expedition visual identity — completed

**Goal:** give the three newest logic expeditions distinct pixel-art silhouettes and readable material language while preserving the static-baked renderer budget.

**Planned scope**

- Replaced reused station art at Glassline Signal Hive with a unique repeater-mast/crystal silhouette.
- Replaced reused greenhouse art at Sporeloom Terraces with terraced luminous growth.
- Replaced reused listening-post art at Tidewell Receiver with a prismatic receiver/lens silhouette.
- Verified expedition art in production-browser screenshots and kept the renderer smoke budget unchanged.
- Documented the completed visual identity pass accurately.

**Exit criteria**

- Each new site is visually distinguishable at map scale.
- Art remains deterministic, hard-edged pixel art and coherent with existing expedition style.
- No additional runtime objects or per-frame drawing are introduced.
- Full local cloud CI passes before merge.

### R17 · Stewardship logic synergy — completed

**Goal:** connect renewable frontier care back to the logic mechanisms players learned at each new expedition, making correct timing or calibration meaningfully rewarding without becoming required.

**Planned scope**

- Signal Hive care yields one bounded extra Alloy when the relay is correctly calibrated that day.
- Sporeloom care yields one bounded extra Lumenleaf during local neon rain.
- Tidewell care yields one bounded extra Circuit beneath local aurora or stormglass skies.
- Care labels and the live target prompt make active synergies legible without cluttering the compact HUD.
- Documentation and regression coverage are aligned with implementation.

**Exit criteria**

- Synergies are optional, deterministic and capped at one extra item per care action.
- Ordinary care rewards and cooldowns remain unchanged when conditions are not met.
- No persistent state is added.
- Full local cloud CI passes before merge.

### R18 · Casebook live signs — completed

**Goal:** turn the scanner casebook from static lore into a compact live reference for the frontier's light logic systems.

**Planned scope**

- Outer-cache clues report whether their sign is currently open, closed or already recovered.
- Crop-pairing clues report whether Emberroot or Lumenleaf currently carries a weather pairing.
- A stewardship clue summarizes active care synergies and cooldowns once relevant sites are charted.
- Existing journal filtering, ordering and English-only copy remain stable.
- Documentation and regression coverage are aligned with implementation.

**Exit criteria**

- Live status is derived from state, not duplicated into persistent data.
- No new save fields or migrations are required.
- Journal entries remain concise enough for the existing UI.
- Full local cloud CI passes before merge.

### R19 · Frontier triad mastery — completed

**Goal:** turn the three new stewardship weather synergies into a light long-term logic mystery rather than isolated numerical bonuses.

**Planned scope**

- Records when the player first performs Signal Hive, Sporeloom and Tidewell care under their correct logic conditions.
- Keeps the records migration-safe, bounded and independent of ordinary care cooldowns.
- Recognizes completion of all three signs with a one-time journal entry and modest XP reward.
- Makes sign progress legible in the existing stewardship casebook summary and crew reactions.
- Documentation and regression coverage are aligned with implementation.

**Exit criteria**

- Ordinary care rewards and synergy bonuses remain unchanged.
- The triad can be completed in any order and only once per save.
- Existing saves migrate without losing care progress.
- Full local cloud CI passes before merge.

### R20 · Expedition signal lighting — completed

**Goal:** make the new outer-expedition logic readable directly in the world through restrained, performance-safe light feedback.

**Planned scope**

- Signal Hive gains a stronger violet glow while the relay is correctly calibrated that day.
- Sporeloom Terraces gains a stronger green glow during local neon rain.
- Tidewell Receiver gains a stronger cyan glow beneath local aurora or stormglass skies.
- Inactive conditions keep only a dim mechanism glow, preserving mystery without noisy UI.
- Dynamic-light caching and renderer budget were explicitly verified.

**Exit criteria**

- Lighting is derived from the same state/weather logic as gameplay rather than duplicated conditions.
- Effects remain within the existing batched lighting path and add no per-frame scene objects.
- Production-browser screenshots verify active and inactive silhouettes.
- Full local cloud CI passes before merge.

### R21 · Frontier network utility — completed

**Goal:** make completed frontier logic mastery useful to the colony without adding micromanagement or a new resource economy.

**Planned scope**

- Correct stewardship refreshes each site's sign record to the latest correct-care day while preserving completion semantics.
- After the frontier triad is complete, recently maintained sites contribute small dawn resources: Signal Hive alloy, Sporeloom crop and Tidewell circuit.
- The scanner casebook explains whether each network link is active or dormant from existing state rather than duplicating persistent data.
- Production remains bounded by the existing three-day care cooldown and does not apply before triad completion.
- Documentation and regression coverage were aligned with implementation.

**Exit criteria**

- Ordinary care loot, synergy bonuses, cooldowns and triad completion remain unchanged.
- Network output is deterministic, capped and derived from existing sign records.
- No new save fields or migrations are required.
- Full local cloud CI passes before merge.

### R22 · Frontier network lighting — completed

**Goal:** make maintained frontier-network links readable in the world without confusing them with immediate weather or calibration bonuses.

**Planned scope**

- Sites with an active network link gain a restrained medium-strength maintained glow when their immediate synergy condition is not active.
- Immediate correct conditions keep the stronger R20 glow, so players can still tell “network maintained” from “bonus available now”.
- Dynamic-light cache invalidation includes triad and latest sign state.
- Production-browser screenshots verified dim, maintained and strong states while renderer smoke remained in budget.
- Documentation and regression coverage were aligned with implementation.

**Exit criteria**

- The visual state is derived through `frontierNetworkActive` rather than duplicated logic.
- No additional scene objects or save fields are introduced.
- Inactive or incomplete-triad sites retain the dim R20 baseline.
- Full local cloud CI passes before merge.

### R23 · Outer triad mastery — completed

**Goal:** bring the original three outer expeditions into the same light logic-mastery structure as Signal Hive, Sporeloom and Tidewell.

**Planned scope**

- Sunspire care gains a bounded bonus when performed during its first-light sign window.
- Rootvault care gains a bounded bonus after the player has mastered its cache sequence by recovering the cache.
- Reeflight care gains a bounded bonus during its nighttime green-flash sign window.
- Correct care at all three records migration-safe signs and completes a separate outer triad once per save.
- Casebook and dialogue surfaced progress without replacing the existing frontier triad.
- Documentation and regression coverage were aligned with implementation.

**Exit criteria**

- Ordinary care loot, cooldowns, cache locks and the existing frontier triad remain unchanged.
- The outer triad can be completed in any order and only once per save.
- Save version increases with migration and validation coverage.
- Full local cloud CI passes before merge.

### R24 · Outer network utility — completed

**Goal:** give outer-triad mastery the same bounded colony utility as frontier-triad mastery while keeping the two logic networks distinct.

**Planned scope**

- Generalize network-link activation so frontier signs require frontier-triad completion and outer signs require outer-triad completion.
- Recently maintained Sunspire, Rootvault and Reeflight links contribute small dawn resources: circuit, crop and seed respectively.
- The scanner casebook reported outer network links only after outer-triad completion, without confusing them with frontier network links.
- Production remained bounded by the existing three-day care cooldown and did not apply before the relevant triad completion.
- Documentation and regression coverage were aligned with implementation.

**Exit criteria**

- Ordinary care loot, synergy bonuses, cooldowns and both triad completion rewards remain unchanged.
- Network output is deterministic, capped and derived from existing sign records.
- No new save fields or migrations are required beyond R23.
- Full local cloud CI passes before merge.

### R25 · Outer network lighting — completed

**Goal:** make outer expedition logic readable directly in the world with the same restrained three-state lighting language as the frontier triad.

**Planned scope**

- Sunspire glows strongly during first light, Rootvault after its irrigation sequence is mastered, and Reeflight during nighttime green flashes.
- Recently maintained outer network links use a medium glow when their immediate condition is not active.
- Inactive or unmastered sites remain dim rather than disappearing, preserving location readability without confusing network state.
- Lighting cache keys accounted for outer immediate conditions and outer network freshness so the correct sprites refresh exactly when state changes.
- Documentation and regression coverage were aligned with implementation.

**Exit criteria**

- Strong, maintained and dim states are visually distinct while respecting the existing pixel-art palette.
- Outer lighting does not change gameplay logic, object counts or the renderer flush budget.
- Full local cloud CI passes before merge.

### R26 · Grand frontier pattern — completed

**Goal:** add one optional late-game logic mastery layer that rewards understanding all six frontier sign systems without adding micromanagement.

**Planned scope**

- Correctly timed care at all six sign sites on the same in-game day completes a one-time Grand Frontier Pattern.
- The pattern requires both independent triad systems but does not replace their separate completion rewards or network utility.
- Completion grants a bounded one-time XP reward and a permanent scanner-casebook clue.
- Save versioning and migration preserve older games with no grand-pattern progress.
- The casebook and at least one crew reaction distinguished this whole-map pattern from either triad alone.
- Documentation and regression coverage were aligned with implementation.

**Exit criteria**

- The pattern is optional, deterministic and theoretically achievable through existing weather/time rules.
- Partial progress is visible without spamming new HUD elements.
- Ordinary care, sign bonuses, network production and lighting remain unchanged.
- Full local cloud CI passes before merge.

### R27 · Grand-pattern forecasting — completed

**Goal:** make the optional six-sign mastery puzzle plannable rather than dependent on lucky weather knowledge.

**Implemented**

- Added deterministic helpers that identify nights when canopy neon rain and charged coastal skies coincide, with tonight excluded after the first-light window has passed.
- After both triads are complete, the Sky Scanner weather planning board forecasts the next six-sign alignment within a bounded 14-night horizon.
- Compact forecast copy explains the logical route without replacing scanner zone forecasts or preparation advice.
- Locked, complete and forecast-ready states are distinguished so the board neither spoils the puzzle early nor nags after completion.
- Regression coverage and production UI verification confirm the complete forecast fits the compact message panel.

**Exit criteria**

- Forecasts are deterministic, bounded and derived from existing weather rules rather than new randomness.
- No cooldown, care, network or grand-pattern completion behavior changes.
- Full local cloud CI passes before merge.

### R28 · Alignment checklist — completed

**Goal:** turn a forecast Grand Frontier Pattern night into a readable same-day logic checklist rather than forcing players to mentally track six separate conditions.

**Implemented**

- On a scanned, unlocked alignment day, the scanner casebook now shows a compact live six-sign checklist.
- Checklist states distinguish recorded, open, pending and missed morning steps using existing save state, time and deterministic weather only.
- The checklist disappears after Grand Pattern completion and stays hidden on ordinary, locked or unscanned days.
- Regression coverage and production journal verification confirm the card remains compact and readable.

**Exit criteria**

- No new save fields, cooldown changes, rewards or weather behavior.
- Journal copy remains compact and does not duplicate the long completion lore.
- Full local cloud CI passes before merge.

### R29 · Grand-pattern renewal — completed

**Goal:** make the completed six-sign grammar a renewable endgame mastery loop without opening an unbounded resource exploit.

**Implemented**

- Added migration-safe counting of Grand Pattern renewals after the first completion; saves now migrate to version 25.
- Completing all six correct signs again on a later same-day alignment grants a bounded +15 XP renewal reward without retriggering that day.
- Scanner-casebook completion copy acknowledges renewal count while preserving the original permanent lore.
- Renewal alignment forecasting, renewal checklist naming and a Lyra reaction keep the repeatable loop plannable and legible.
- Cooldowns, networks, weather, first-completion rewards and existing saves remain unchanged apart from migration validation.

**Exit criteria**

- Renewal cannot trigger twice on the same day and cannot fire before first completion.
- Renewal requires all six signs to be correct again inside one later day.
- Full local cloud CI passes before merge.

### R30 · Frontier patrol routing — completed

**Goal:** make fast travel useful for planning stewardship and Grand Pattern renewal routes rather than only moving between sectors.

**Implemented**

- Route previews derive care readiness and active-sign counts for charted stewardship sites in the destination zone at projected arrival time, including day rollover.
- Sector-map destination buttons show compact `!` active-sign or `+` ready-care markers beside the existing weather preview.
- Travel feedback names active or ready care opportunities after arrival time advances, with active signs taking priority.
- No care cooldowns, rewards, network logic or weather behavior changed.

**Exit criteria**

- Markers and feedback use post-travel state and only charted sites.
- Compact UI remains readable at the current card size.
- Full local cloud CI passes before merge.

### R31 · Triad network resonance — completed

**Goal:** reward maintaining complete frontier or outer network sets at the same time, turning individual care cooldowns into a legible patrol-planning puzzle.

**Implemented**

- Added pure resonance helpers for the frontier and outer triads using existing network activation rules.
- When all three links in a triad are simultaneously active, dawn production gains one bounded thematic resource: Circuit for frontier resonance and Glowseed for outer resonance.
- Scanner-casebook stewardship copy summarizes whether each resonance is active or dormant while retaining per-site cooldown and sign details.
- No save state, cooldown, sign, network activation or Grand Pattern behavior changed.

**Exit criteria**

- Resonance requires the relevant triad completion plus all three links active at once.
- Partial networks remain on their existing per-link production only.
- Full local cloud CI passes before merge.

### R32 · Resonance glow — completed

**Goal:** make complete simultaneous triad networks readable directly in the world rather than only through production text and the casebook.

**Implemented**

- Frontier and outer resonance add a subtle synchronized pulse and restrained radius/intensity lift to their three maintained or strong expedition lights.
- Dim unlinked sites remain dim, and immediate correct-sign strong states remain visually stronger than maintained resonance states.
- Existing light-cache keys include every network state used to derive resonance, avoiding stale lighting without adding objects.
- Renderer smoke remains inside the existing WebGL flush/object budget.

### R33 · Full network resonance — completed

**Goal:** reward synchronized stewardship across both triads without replacing the per-triad economy or the stricter same-day Grand Pattern.

**Implemented**

- Added a pure full-network resonance helper derived only from frontier and outer resonance.
- When both triad networks are simultaneously active, dawn production gains one bounded Lumenleaf crop.
- Scanner-casebook stewardship copy summarizes full resonance as active or dormant beside the two per-triad states.
- No save state, cooldown, sign, network activation or Grand Pattern behavior changed.

### R34 · Dustglass Heliograph — completed

**Goal:** expand the outer frontier with a new standalone logic expedition that combines time-of-day and weather deduction instead of reusing an existing cache rule.

**Implemented**

- Added the Dustglass Heliograph landmark in the far Copper Expanse with a field record, hidden cache, distinctive pixel-art mirrorfield silhouette and compact scanner-casebook clue.
- Its cache opens only while first light crosses local ember dust; ordinary mornings, ember-dust afternoons and clear first light remain closed.
- The site stays outside the existing six-sign triads, expanding exploration without altering network resonance or Grand Pattern behavior.
- Deterministic lock states, recovery, casebook copy and production rendering are covered; renderer budget remains unchanged.

### R35 · Heliograph signal glow — completed

**Goal:** make the Dustglass Heliograph's correct opening window readable directly in the world without weakening the deduction clue.

**Implemented**

- Added a restrained warm expedition light to the heliograph only while first light crosses local ember dust.
- Ordinary mornings, afternoons and clear weather remain dim; no network, cache, save or reward behavior changed.
- The dunes weather condition is included in the expedition light cache key, and renderer smoke remains within budget.

### R36 · Bloomvault Seed Cipher — completed

**Goal:** add a standalone logic expedition that connects frontier exploration to the colony's crop-pairing systems instead of relying only on destination weather.

**Implemented**

- Added the Bloomvault Seed Cipher landmark deep in the Verdant Vault with a field record, hidden cache, distinctive pixel-art seed-vault silhouette and scanner-casebook clue.
- Its cache opens only while both a dust-paired Emberroot nursery and a rain-paired Lumenleaf bed remain alive and unharvested.
- The site stays outside the existing triads/networks; crop yields, save fields and resonance behavior are unchanged.
- Missing, single-paired, dual-paired and recovery states are covered, and production rendering/renderer budget are verified.

### R37 · Dustglass window forecasting — completed

**Goal:** make the Dustglass Heliograph plannable through the Sky Scanner instead of requiring trial-and-error travel.

**Implemented**

- Added a pure deterministic helper for the next dunes morning whose 08:00 weather is ember dust, using the same 14-day planning horizon as Grand Pattern forecasts.
- After scanning, the weather planning board reports the next Dustglass window only while the heliograph cache is charted and unrecovered.
- Recovered or uncharted heliograph states add no noise; cache, weather, save and scanner-tier behavior remain unchanged.
- Same-day windows count before noon and are excluded afterward; production board copy is verified.

### R38 · Bloomvault paired-crop glow — completed

**Goal:** make the Bloomvault Seed Cipher's correct paired-crop state readable directly in the world without weakening its deduction clue.

**Implemented**

- Added a restrained green expedition light to the bloomvault only while both charged crops remain alive and `cacheLockOpen` is true.
- Missing, harvested or single-crop pairings remain dim; no crop, cache, save or reward behavior changed.
- Both paired-crop booleans are included in the expedition light cache key, and renderer smoke remains within budget.

### R39 · Cache-aware patrol routing — completed

**Goal:** make fast-travel route planning surface open clue-cache opportunities with the same arrival-time projection already used for stewardship care.

**Implemented**

- Added a pure zone-cache opportunity helper for charted, unrecovered, clue-locked caches whose opening condition is true in a given state.
- Route previews project cache opportunities to fast-travel arrival time, including day rollover.
- Sector destinations use a compact `*` marker below active/ready care priority, and post-travel feedback names open cache opportunities.
- No cache, weather, care, save or travel-cost behavior changed.

### R40 · Route marker legend — completed

**Goal:** keep compact patrol-routing markers understandable without expanding the HUD.

**Implemented**

- Added a tiny reusable marker legend for active signs, ready care and open cache signs.
- The legend appears inside the existing road-beacon header rather than adding another card or row.
- Compact scaling and route-marker priority are preserved, and production rendering is verified.

### R41 · Native frame pacing and effect batching — completed

**Goal:** remove avoidable frame pacing loss and reduce per-frame software vertex generation without changing gameplay systems.

**Implemented**

- Removed Phaser's redundant 60 FPS limiter so rendering follows native `requestAnimationFrame` timing instead of skipping frames at the 16.67 ms boundary.
- Scaled rain, ember-dust and stormglass particle counts by visible world area, preserving density instead of overdrawing small zoomed views.
- Reduced animated water sparkles and ambient motes to deterministic sparse subsets while retaining visible weather and environmental motion.
- Renderer smoke now guards native frame pacing and dynamic effect command generation in addition to flushes and object counts.

**Measured result**

- Production renderer smoke improved from about 59 frames per 1.5 seconds to 90 frames per 1.5 seconds in the local 60 Hz browser harness.
- Dynamic effect commands in the same rain-heavy baseline fell from roughly 2,100 to under 1,000 per frame while WebGL flushing stayed at 4.00 flushes/frame.

### R42 · Cached dynamic effect sprites — completed

**Goal:** remove the remaining per-frame software vertex generation from weather, ambient particles and pulsing rings without sacrificing the game's pixel-art atmosphere.

**Implemented**

- Replaced individual neon-rain streak rectangles with two camera-compensated scrolling tile layers using a sparse pre-rendered streak texture; reduced-motion mode keeps static offsets.
- Replaced cell-by-cell ambient mote vector generation with subtle scrolling mote textures for daylight dust and nighttime glow layers.
- Replaced repeatedly tessellated ellipse strokes for rain ripples, relay pulses, target rings and story markers with cached pixel-ring sprites that are repositioned, tinted and scaled each frame.
- Removed duplicate campfire vector flames because the animated campfire sprite already carries the flame; only sparse ember and smoke accents remain.
- Renderer smoke now medians three consecutive frame-production windows, tracks peak dynamic effect commands per frame rather than a single end-of-sample value and enforces a stricter 300-command budget.

**Measured result**

- The production rain-heavy baseline now records 89–91 frames per 1.5 seconds in the local 60 Hz harness, 4.00 WebGL flushes/frame and only 87 peak dynamic effect commands.
- Internal shape instrumentation fell from roughly 175 dynamic vector shapes/frame before the optimization series to about 12 shapes/frame in the same baseline.

### R43 · Adaptive resolution and HUD repaint reduction — completed

**Goal:** reduce real-device GPU fill cost and full-screen HUD repaint/upload cost without changing gameplay or visual layout.

**Implemented**

- Added a pure adaptive-resolution controller: the renderer keeps the sharper 1.25 HiDPI backing-store cap while frame production is healthy, then makes a one-way fallback to 1.0 after sustained low FPS.
- The fallback ignores tab-hidden sampling gaps and was browser-validated at emulated devicePixelRatio 2: sustained forced low frame production resized the canvas from 1600px to 1280px CSS-width backing pixels as intended.
- HUD keys now omit walking position whenever the minimap is collapsed, hidden or in photo mode; expanded minimaps use coarser 32-world-pixel movement buckets while target/inventory/time changes still repaint immediately.

**Measured result**

- Moving through the production baseline now repaints the full-screen HUD 5 times per 2.5 seconds instead of 19, reducing measured HUD paint CPU time from 39.1 ms to 16.7 ms (-57%).
- Full local cloud CI passes 409 tests with renderer smoke at 89 frames per 1.5 seconds, 4.00 WebGL flushes/frame and 87 peak dynamic effect commands.

### R44 · Sparse HUD and night-lighting fill reduction — completed

**Goal:** reduce the remaining full-screen canvas/GPU fill and repeated CPU work in weather, HUD and night lighting without changing gameplay or losing the pixel-art atmosphere.

**Implemented**

- Rain, dust and stormglass particles are sparse batched Blitter quads instead of full-screen overlays or per-particle vector generation.
- The HUD canvas composites once per structural repaint but uploads only merged occupied cells through a continuous-UV mesh; redundant primitive regions are coalesced at panel/button level and complete row-major grids merge through direct index math.
- The vignette remains radial, but imperceptible alpha is clamped away and its occupied shape is pre-scanned once instead of forcing full-screen coverage.
- Static scene lights are spatially indexed, dynamic bloom uses one additive Blitter with a small frame atlas, and the half-resolution darkness mask redraws only when camera, weather or quantized lighting state changes.
- Interaction-target scans reuse pixel-scale movement and short time buckets instead of rebuilding target lists every frame.

**Measured result**

- Stationary production night lighting fell from 0.292 ms to 0.075 ms per frame; moving lighting remained about 0.17 ms because camera movement correctly invalidates the mask cache.
- Visible static-light candidates in the measured night view fell from 2,384 collected lights to about 56 input lights before exact culling.
- HUD occupancy conversion fell from 8.9 ms to 0.8 ms across five measured structural repaints after region reduction and fast merging; total measured HUD paint fell from 26.3 ms to 17.0 ms in the same production probe.
- The radial-vignette gameplay HUD covers about 42% of the screen instead of 100%, while preserving the continuous-pixel look without mesh seams.
- Interaction-target scans fell from 0.031 ms to 0.017 ms per moving frame.
- Renderer smoke remains at the local 60 Hz ceiling: 90 frames per 1.5 seconds, 4.00 WebGL flushes/frame and 87 peak dynamic effect commands.

### R45 · Cached scrolling night lighting — completed

**Goal:** reduce the remaining per-frame lighting CPU and render-target work during camera movement without losing world-aligned light falloff.

**Implemented**

- Bloom quads now rewrite position, alpha, tint, frame and visibility only when the quantized visible light set or 20 Hz lighting state changes, instead of updating every visible light every frame.
- The half-resolution darkness mask has an 8-world-pixel safety margin and is counter-translated while the camera moves inside that margin, so existing light cutouts remain world-aligned without forcing a render-target redraw each frame.
- Moving lights use coarse invalidation on top of the 20 Hz lighting clock, while lights inside the safety margin are included so panning edges stay correctly shaded.
- Renderer smoke now measures deterministic day-2 neon-rain night lighting, counts only effectively visible object hierarchies and uses a night-calibrated object budget.

**Measured result**

- Moving production night lighting fell from 0.298 ms to 0.154 ms per frame (-48%) in the local probe; total dynamic effects fell from 0.402 ms to 0.263 ms per frame (-35%).
- Darkness-mask redraws fell from 150 to 87 across 151 measured moving frames while the moving screenshot remained visually coherent.
- Night-rain renderer smoke stays at the local frame ceiling: 87–90 frames per 1.5 seconds, about 4.7 WebGL flushes/frame and 87 peak dynamic effect commands.

### R46 · Tight additive bloom fill — completed

**Goal:** reduce additive glow overdraw, one of the largest remaining fill-cost contributors in dense night scenes, without visibly flattening the pixel-art lighting.

**Implemented**

- Bloom frame sizing now uses a tighter 1.1× radius factor instead of 1.4×, keeping the perceptible halo center while trimming mostly transparent edge texels.
- Renderer smoke measures summed visible additive-bloom quad area each frame and fails if the night scene exceeds a 150,000-world-pixel budget.
- Production night screenshots were compared before and after the tightening; the glow remains coherent and pixel-art lighting is preserved.

**Measured result**

- Summed additive bloom quad area fell from about 190,000 to 128,000 world pixels (-33%) in the deterministic neon-rain night scene.
- Renderer smoke remains at 90 frames per 1.5 seconds, 4.67 WebGL flushes/frame and 87 peak dynamic effect commands.

### R47 · Lighting ticks and HiDPI HUD bandwidth — completed

**Goal:** reduce repeated renderer work in the dense night scene without changing gameplay or the intended pixel-art presentation.

**Implemented**

- Ambient lighting and relay pulses now share a 100 ms `LIGHTING_TICK`; small player/light movement no longer invalidates the cached shade mask between ticks, and the scrolling mask uses a wider 16 px reuse margin.
- Clouds are culled whenever night darkness makes their alpha effectively invisible.
- HUD canvases remain at logical resolution and use nearest-neighbor upscale, preserving the pixel-font look while avoiding HiDPI supersampled bitmap uploads.

**Measured result**

- Moving night shade redraws fell from a median of 83 to 55 across 150 frames (-34%), with light stamps down from 3,924 to 2,943 (-25%) and median lighting CPU from 0.138 ms to 0.104 ms/frame (-25%).
- In the 3,840×2,160 HiDPI stress probe, HUD texture storage/upload size fell from 8.30 million to 2.78 million pixels (-67%) while the production screenshot remained visually coherent.

### R48 · Dynamic HUD text layers — completed

**Goal:** stop small clock and typewriter changes from re-rasterizing and reuploading the logical-resolution full-screen HUD bitmap.

**Implemented**

- Typewriter message bodies now render in a small Phaser text layer positioned over the static message card; typewriter ticks update only that text object.
- The top-bar clock uses the same small-layer approach, while minimap position and clock-driven structural HUD invalidation use coarser buckets.
- Renderer smoke now triggers a long typewriter message and enforces a bounded full-HUD repaint count.

**Measured result**

- In the stationary production probe, injecting a long typewriter message caused 57 full-HUD repaints in 2.5 seconds before the architecture change. The final implementation causes only 4 full-HUD repaints across 10 seconds; remaining repaints come from structural state changes rather than glyph ticks or minute updates.
- HiDPI production screenshots remain aligned and readable, and renderer smoke stays at the local frame ceiling with 2 measured typewriter repaints against a budget of 8.

### R49 · Position-independent structural HUD — completed

**Goal:** remove ordinary walking from the structural HUD invalidation path while keeping the minimap player position live.

**Implemented**

- The minimap player diamond is a tiny nearest-neighbor Phaser image layered over the static sector-map card and updated from live state independently of full-HUD repaints.
- Structural HUD keys no longer bucket raw walking position or clock time; they invalidate on the visible zone, exact weather kind and visible route-preview values instead.
- Renderer smoke now measures full-HUD repaints while walking during an active typewriter probe and enforces a small budget that still allows legitimate target-prompt repaints.

**Measured result**

- In the warmed same-sector moving production probe, full-HUD `paint` and occupancy rebuild calls fell to zero across 150 measured frames; the minimap marker remains live and aligned in the expanded sector map.
- Renderer smoke remains at 90 frames per 1.5 seconds with 1 typewriter repaint and 1 walking repaint against a budget of 2.

### R50 · Batched coastal effects and quarter-resolution lighting — completed

**Goal:** eliminate the remaining heavy vector tessellation in coastal night scenes and reduce intermittent lighting render-target fill without changing the pixel-art presentation.

**Implemented**

- Water sparkles, their night glows and shoreline foam pixels now render through pooled texture-frame Bobs instead of per-frame Graphics rectangles.
- Production renderer smoke now starts in the deterministic neon-rain coastal scene so water, shoreline, rain, lighting and HUD costs are all covered by the same guard.
- Soft lighting masks are stamped at quarter resolution with correctly sized camera-safety margins and upscaled back to the screen.

**Measured result**

- In the same coastal neon-rain smoke scene, peak dynamic Graphics command-buffer entries fell from 1,650 to 114 per frame (-93%), while frame production remained at the 90-frame/1.5-second local ceiling and WebGL flushes stayed near 4.33 per frame.
- The lighting render target fell from about 65.5k to 16.5k pixels at the measured 640×357 world viewport (-75%); production screenshots remain visually coherent.

### R51 · Vector-free ambient particles — completed

**Goal:** remove the remaining per-frame vector tessellation from small ambient and interaction effects while preserving their deterministic pixel-art motion.

**Implemented**

- Drones, moths, fireflies and skimmers now render through pooled frames in a tiny critter atlas; blinking lights, wing pixels and additive firefly halos remain independently animated.
- Campfire embers and smoke, condenser steam, footstep puffs and interaction sparks use the same texture-frame particle path with correctly sized square and wide pixel frames.
- Effect pools now hide only previously used Bobs and cache frame lookups, avoiding a fixed per-frame pool-reset cost.

**Measured result**

- In the deterministic coastal neon-rain smoke scene, peak dynamic Graphics command-buffer entries fell from 114 to 18 per frame (-84%); the remaining entries are the small objective/target marker path, while the general `fx` and `glow` buffers are empty.
- In the colony moving probe, the general `fx` and `glow` command buffers fell from 48/32 entries to zero while production rendering remained at the 90-frame/1.5-second local ceiling.

### R52 · Maglev frontier expansion — completed first slice

**Goal:** open the western maglev line as the first step toward new sector maps: a buildable colony station, a far-frontier terminus expedition and a working ride mechanic.

**Implemented**

- The **Maglev Station** is a late-colony facility (4 alloy, 2 circuits) with Glassline violet platform art, a control booth, rail glow and tier II/III canopy and departure board upgrades.
- The **Maglev Terminus** expedition at the western ruins edge has its own pixel-art platform, buffer stop and departure slate, plus a cache that listens for the powered line: it opens on days the line is ridden, or permanently once the station reaches tier III.
- Riding the maglev costs 20 minutes and 2 energy at tier I, 10 minutes and no energy at tier II+, and carries the warden between the colony platform and the terminus platform.
- Save v26 adds `maglevRideDay` with a migration path.

**Follow-up candidates**


### R107–R108 · Release 0.3.0 — completed

Version bump with curated changelog; annotated git tag `v0.3.0` pushed.

### R186 · Burned waystation depth: story and settler reaction — completed

**Implemented**

- Campfire story: Mira on the third keeper who burned her own station plank by plank for forty-one strangers ("a waystation is for the night you do not survive without it. Everything else is bookkeeping")
- Mira × burnedwaystation settler epilogue reaction: "Some nights the honest answer is not a number. I am still learning how to write that down."

### R185 · The Burned Waystation — completed

**Implemented**

- Chain depth extended: Waystation Nine's cache now chart-discovers **The Burned Waystation** — the ruin of waystation three, first of the six the burning took — a second chain step in the interior crossing arc
- Lock-free lore ruin with the third keeper's scorched tally ("the stores went out the door on the second night, all of them … and nobody once said the word cost") and a fireproof floor vault cache
- Charred-ruin pixel art verified in production screenshot (door frame standing alone in the ash beside the old crossing road), signal light, scanner casebook clue, chain test extension

### R184 · Waystation storm stores repeatable economy — completed

**Implemented**

- Waystation Nine keeps storm hours forever: after cache recovery, the clockwork locker dispenses one lumenleaf ration + one glowseed once per storm night (ember-dust after dark), free — "the station was built for the desperate." The interior crossing now has a provisioning tap exactly where the lore always said it did. Save v40 (`stationDay`, migration 39).

### R183 · Basin walker completion milestone — completed

**Implemented**

- New completionist milestone: recovering all four interior basin caches (glassmirage, waystationnine, brinebarge, mirrormere) completes the **basin walker** arc once per playthrough — +50 XP and the 'Basin walker' scanner casebook entry. Save v39 (`interiorArcDay`, migration 38).

### R182 · Basin depth: affinities, epilogues, stories, advisory — completed

**Implemented**

- Jax × brinebarge affinity (+25 practice) and epilogue ("they just ran out of water to give her. There is a difference, and it is the whole difference"), Kael × mirrormere affinity and epilogue ("I have been building machines my whole life to do what that pool does by not moving")
- Two campfire stories (the last basin crossing; the lens that was never built, only aimed) and Tobin's barge epilogue reaction ("you do not steal from a vehicle that did its job")
- The planning board scans 14 nights ahead for clear basin skies — mirrormere star-reading windows plannable

### R181 · The Brine Barge and the Mirrormere — completed

**Implemented**

- New basin pair in the coast-zone interior: **The Brine Barge** — a basin trader's barge beached upright fifty miles from water; its strongbox star chart chain-discovers **The Mirrormere**, the last water of the inland sea
- The mirrormere is the frontier's first **inverted weather lock**: every other weather lock wants rare bad weather, but the starlight lens opens only on a **clear night sky** — no rain, no dust, no dancing lights — after dark. "The stars were the first cargo. The mere still takes them."
- **Bugfix shipped in this slice**: the Waystation Nine storm-hours lock line was missing from `cacheLockOpen` since R178 (silent insertion failure), so the cache opened unconditionally — now inserted and the lock test strengthened to prove closure at day, closure on clear nights, and opening only in the dusty night storm
- Pixel art verified in production screenshots (beached hull with salt waterline on the dark basin floor), signal lights, scanner casebook clues, chain test and a dedicated inverted-lock test

### R180 · Waystation storm-hours advisory — completed

**Implemented**

- The weather planning board now scans 14 days ahead for ember-dust nights on the dunes and reports waystation storm hours ("ember-dust on the dunes after dark tonight / tomorrow night / in N nights—the station keeps storm hours") — the interior lock is plannable instead of guesswork.

### R179 · Interior depth: affinity, epilogue, stories, settler reaction — completed

**Implemented**

- Lyra × glassmirage affinity (+25 practice) and epilogue line ("the only weather archive on the frontier and nobody built it—it just remembered")
- Two campfire stories: Lyra on the glass that remembers skies, Mira on the ninth stationkeeper who never once opened the stores on a clear night
- Mira × waystationnine settler epilogue reaction ("the best supplier the frontier ever had: it never once sold anything")

### R178 · The Glassmirage and Waystation Nine — completed

**Implemented**

- New deep-interior pair opening the central dunes: **The Glassmirage** — a heat-glassed crater pool holding every sky it ever reflected; its cache carries the waybill that chart-discovers **Waystation Nine**, the last standing waystation of the pre-rail interior crossing
- Waystation Nine is a **weather+time compound lock in the dunes**: the floor locker opens only when ember-dust falls on the dunes after dark — "the station keeps storm hours; daytime is for the able, the night storm is for the desperate"
- Pixel art verified in production screenshots (crater glass with cyan sky reflections; dugout beside the old caravan road), signal lights, scanner casebook clues, chain-discovery test and a dedicated storm-hours lock test

### R177 · Rest camp fire glow at night — completed

**Implemented**

- Recovered rest camps now burn brighter: the seven rest-camp signal lights grow in radius and intensity and gain a fire pulse once the cache is recovered (`.35 → .55`, pulse 2) — a lit camp reads as 'kept' from across the flats at night. Signal key extended with the seven recovery flags so lighting cache invalidates correctly.

### R176 · Keeper camps restore energy and tick the day — completed

**Implemented**

- Rest spots now restore full energy ("You wake restored") — the camps become real waypoints for deep east-coast exploration
- Overnight rests (evening → first light) now tick the colony day through `nextDay` production, consistent with colony sleep — no more skipped harvests/caravan days when camping out east

### R175 · Rim walker completion milestone — completed

**Implemented**

- New completionist milestone: recovering every cache on the pilgrim's rim (stormcount pillar, counter's rest, emberward stone, wardkeeper's hollow, pilgrim's cache, pilgrim's rest) completes the **rim walker** arc once per playthrough — +50 XP and the 'Rim walker' scanner casebook entry. Save v38 (`rimArcDay`, migration 37).

### R174 · Keeper camps become rest spots — completed

**Implemented**

- New gameplay system: all seven lock-free keeper camps (tuner's rest, lamptender's cot, smith's lean, counter's rest, wardkeeper's hollow, pilgrim's rest, gristkeeper's rest) become **rest spots** after cache recovery — rest until dusk (morning/afternoon) or until first light (evening/night), +5 XP. Turns the waiting-theme camps into real utility: players can now skip to lock windows at the camps the lore built for exactly that. "The waiting was the craft."

### R173 · Pilgrim depth: affinity, epilogue, story, settler reaction — completed

**Implemented**

- Lyra × pilgrim cache affinity (+25 practice) with epilogue ("the walkers did it with empty hands and they missed nothing … everything I carry is just footnotes"), campfire story (the first charts were walked, not drawn — distance measured in water gourds) and a Tobin settler reaction about his grandmother walking the rim road before there were wheels on it. Includes the perf smoke metric stabilization + budget recalibration commit from R172.

### R172 · The Pilgrim's Cache and the Pilgrim's Rest — completed

**Implemented**

- Two-site NE-dunes slice with a **new lock dimension inversion**: the waymark cache of the walking years opens for **empty hands** — no storm, drum, hour or price, only a traveler carrying nothing but the walking ("the walking was the wealth. It still is."). First lock that requires carrying nothing rather than something. Chained to **The Pilgrim's Rest**, the shaded scrape where walkers slept between the dunes and the shore ("the arriving is not the work; the walking light is").

### R171 · Settler arcs third beats — completed

**Implemented**

- Every **ninth** supply delivery now triggers a third, deepest arc beat per settler (+60 XP, precedence over the sixth/third beats): Mira closes the ledger's first volume and presses the colony's seal as a settlement that outlives its founders; Tobin chalks the wheelwright's sign on the colony gatepost — fourth post on the whole rim road; Ila ties the ninth thread and starts the blanket's second row in the deep blue she carried unopened since the first winter ("the first row was the counting, the second row is the telling").

### R170 · Emberward depth: affinity, epilogue, story, settler reaction — completed

**Implemented**

- Jax × emberward affinity (+25 practice) with epilogue ("insurance that only ever paid out in education … that is not a racket. That is craft."), campfire story (the cheapest weather teacher the desert ever had) and a Mira settler reaction entering the stone in the colony books as "the best insurance the frontier ever sold".

### R169 · The Emberward Stone and the Wardkeeper's Hollow — completed

**Implemented**

- Two-site NE-dunes slice: **The Emberward Stone**, the waystation where caravans paid storm insurance in the bad years — seventh triple-compound lock, new trio cost+time+weather (ember-dust blowing + dusk + one alloy premium the stone keeps — "a promise without a price is only a wish") — chained to **The Wardkeeper's Hollow**, lock-free dugout where the toll-keeper waited out the storms he insured against ("insurance is a teacher charging tuition"). Advisory scans 14 days for dusty dusks with premium readiness.

### R168 · Stormcount depth: affinity, epilogue, story, settler reaction — completed

**Implemented**

- Lyra × stormcount affinity (+25 practice) with epilogue ("the pillar is a map of time, drawn in weather"), campfire story (counters who never wrote down a number they had not stood inside) and an Ila settler reaction ("the desert keeps honest books. That is rarer than rain.").

### R167 · The Stormcount Pillar and the Counter's Rest — completed

**Implemented**

- Two-site NE-dunes slice: **The Stormcount Pillar**, the caravan waymark that counted ember-dust storms for a hundred years — sixth triple-compound lock, new trio calendar+inventory+weather (drum due day + ember-dust blowing + one waxed ration carried — "no count was ever taken on an empty stomach") — chained to **The Counter's Rest**, lock-free stone windbreak where counters waited out the dust they came to count ("the counting is not the work; the standing is"). Advisory scans 28 days for dusty due days with ration readiness.

### R166 · Coast keeper milestone extended to the smithy chain — completed

**Implemented**

- The coast keeper milestone now spans all seven keeper-coast caches (adding the wardsmith's anvil and the smith's lean, which are the same craft chain — the smithy forged what the shelf tuned). Lore, casebook body and milestone test updated.

### R165 · Anvil depth: affinity, epilogue, story, settler reaction — completed

**Implemented**

- Kael × wardsmith affinity (+25 practice) with epilogue ("craft is refusing to pour when the hour is wrong, even when nobody is watching"), campfire story (dusk-poured nails you can tell by the ring) and a Tobin settler reaction ("I learned to wait for the right hour before I ever learned to strike").

### R164 · The Wardsmith's Anvil and the Smith's Lean — completed

**Implemented**

- Two-site coast slice: **The Wardsmith's Anvil**, the shore smithy where every lamp cage and prism frame on the keeper's coast was forged — fifth triple-compound lock, new trio cost+time+inventory (dusk pour hour + one alloy weight the anvil keeps + one wound circuit carried — "the tuning wire was the smith's own child and the anvil opens only for family") — chained to **The Smith's Lean**, lock-free driftwood shelter where the smith slept between dusk pours ("the pour is not the work; the banking is"). No advisory: dusk is daily, nothing to forecast.

### R163 · Coast keeper completion milestone — completed

**Implemented**

- Completionist capstone for the keeper's coast arc: recovering all five NE-coast caches (prism shelf, tuner's rest, dawnlighter, lamptender's cot, glasswright's furnace) completes the **coast keeper milestone** once per game — +50 XP, `coastArcDay` in save v37 and a casebook entry. Fourth completion milestone after rail/east/strand.

### R162 · Furnace depth: affinity, epilogue, story, settler reaction — completed

**Implemented**

- Kael × glasswright affinity (+25 practice) with epilogue ("I have repaired a thousand machines that ran on neglect. That one ran on respect—and respect, it turns out, is a renewable fuel."), campfire story (the glasswright who never blew the same prism twice) and a Mira settler reaction writing the furnace into the colony ledger as a standing account.

### R161 · The Glasswright's Furnace — completed

**Implemented**

- New coast expedition south of the lamptender's cot: the shore glassworks where every prism on the shelf was blown. Inventory lock with a lore twist — life and wire carried together (glowseed + circuit spool). **Second repeatable post-cache economy** after the tithehouse: fire the furnace once a day with 1 alloy + 1 glowseed → 2 fresh-wound circuit spools + 15 XP ("glass anneals on its own hours"). Save v36 with `furnaceDay` migration.

### R160 · East coast depth: affinities, epilogues, stories — completed

**Implemented**

- Depth web for the coast arc: Nova × prism shelf affinity ("everything in the vaultkeeper's craft points at life, or it points at nothing"), Kael × dawnlighter affinity ("three witnesses or darkness … that one never did, and the shore was safer for it"), two campfire stories (tuners aiming sky-fire at life; the lamp that taught the shore to keep watching) and a Tobin settler reaction ("some machines are just patience with a wick").

### R159 · The Dawnlighter and the Lamptender's Cot — completed

**Implemented**

- Two-site coast slice: **The Dawnlighter**, the east shore rain-fed signal lamp — fourth triple-compound lock, new trio calendar+time+weather (caravan due day, neon rain on the shore, first light 5:30–8:00 — "the drum must count a due day, the sky must weep its neon rain, and the light must be first") — chained to **The Lamptender's Cot**, lock-free shelter of the keeper who waited out due-day nights ("the lighting is not the work; the week before is"). Advisory scans 28 days for rain-dawn due-day agreements.

### R158 · The Prism Shelf and the Tuner's Rest — completed

**Implemented**

- Two-site NE-coast slice: **The Prism Shelf**, the wardens' aurora-tuning shrine — third triple-compound lock, new trio cost+inventory+weather (aurora overhead, living glowseed to tune toward, one alloy weight the shelf keeps) — chained to **The Tuner's Rest**, the lock-free watch camp where tuners waited out dark nights ("the waiting was never wasted"). Art: three angled prism panes glowing aurora-cyan over a stepped pedestal; a-frame tent, fire kettle, prism-cloth drying line. Advisory scans 14 nights with seed/alloy readiness.

### R157 · Strand arc completion milestone — completed

**Implemented**

- Recovering all 10 saltstrand caches (buoy, pans, dome, mirror, caravaner's rest, counting house, pump house, gristkeeper's rest, wrecklight, mourning light) completes the **strand keeper** milestone once per save: +75 XP, `strandArcDay` (save v35), casebook entry. The completionist pattern now spans rail arc, east arc and strand arc beneath the frontier completion capstone.

### R156 · Mourning light depth — completed

**Implemented**

- Lyra affinity × mourninglight (+25 practice, epilogue: "They put a true mark where the false one stood … The mourning light is the whole of cartography in one lamp.")
- Campfire story: "they put a true mark where the false one stood, and kept it true, and read the names until the reading was the point. That is what a map is for."

### R155 · The Mourning Light — completed

**Implemented**

- East-strand chain discovery: the wrecklight strongbox holds a victim's manifest charting **The Mourning Light** — the small true beacon the families of the wrecked lit beside the lying lamp. Lock-free but chained: "A true light is not vengeance. It is the opposite, lit nightly." Art: whitewashed stone column with true blue-white lamp, memorial stones row, tended garden rows, reading bench.

### R154 · Wrecklight depth — completed

**Implemented**

- Jax affinity × wrecklight (+25 practice, epilogue: "I have untied a lot of bad knots in my time. Opening that door felt like finally cutting one.")
- Campfire story: reading a lying light by what it does not do — "true beacons sweep, because they are watched; false ones glare, because they are only lit"
- Tobin wrecklight reaction: "Some doors are the only honest witnesses left."

### R153 · The Wrecklight — completed

**Implemented**

- New east-strand expedition: **The Wrecklight**, a false beacon tower of the bad years — second **triple-compound lock**, new trio weather+time+crew (neon-rain on the strand, after dark, Jax reading the lying light). Art: leaning timber tower with caged lamp room glowing false amber, wreck-salvage heaped at the foot. Advisory scans 14 nights with rigger readiness.

### R152 · East arc completion milestone — completed

**Implemented**

- Recovering all 13 eastern-shore caches (wall, convoy, bothy, stair, repeater, wharf, lamp, mill, gristkeeper, anchor, scalehouse, bondhouse, redoubt) completes the **shore warden** milestone once per save: +75 XP, `eastArcDay` (save v34), casebook entry listing the whole east arc.

### R151 · East-shore depth web — completed

**Implemented**

- Kael affinity × scalehouse (+25 practice, epilogue: "a machine that cannot be argued with, only answered … the best mechanism is the one that makes honesty effortless")
- Campfire stories: the weightmaster who let the beam speak, the two-proof bond (Mira checks her manifests twice), the relief watches who never missed a drum day in a hundred years
- Ila stormwatch reaction: "Some things are only kept by never once not keeping them."

### R150 · The Stormwatch Redoubt — completed

**Implemented**

- New east-shore expedition: **The Stormwatch Redoubt**, the sea-watch fort — the frontier's first **triple-compound lock** (calendar+time+inventory: drum day, dusk turning, living seed for the wall — "three proofs, or no proof at all"). Art: bastion wall with gun-slits, crenellated corner tower with lit lamp room, gate arch. Planning board advisory scans 21 days for due-day dusk windows with wall-seed readiness.

### R149 · The Bondhouse — completed

**Implemented**

- New east-shore expedition: **The Bondhouse**, the bonded warehouse — the final deduction-grid pair, **cost+inventory compound lock** (one alloy bond it holds + living glowseed cargo in transit). Art: long warehouse with pitched roof, sealed vault door with glowing bond seal, bond-posts, crane arm. **The deduction grid is now complete: every pair of lock dimensions exists somewhere on the frontier.**

### R148 · The Scalehouse — completed

**Implemented**

- New east-shore expedition: **The Scalehouse**, the wardens' weigh station — first **cost+crew compound lock** (the great scale answers only weight carried by hands that know machines — Kael — plus one alloy of due it keeps). Art: beam scale mid-weigh with tilted pans, tally posts, stone strong room. Generic loot test covers the beam tithe.

### R147 · Dune anchor depth — completed

**Implemented**

- Jax affinity × duneanchor (+25 rigging practice, epilogue line: "Deadman irons and storm due, weight against weather … I have never seen cleaner work")
- Campfire stories: the stormmasters' desert ledger + the gristkeeper's honest watching
- Mira storm-due reaction: "The desert ran a credit ledger with no paper, no clerk and no defaults. I have never been so jealous of a rock."

### R146 · The Dune Anchor — completed

**Implemented**

- New NE-dunes expedition: **The Dune Anchor**, the caravan storm-mooring ground — first **cost+weather compound lock** (ember-dust on the dunes plus one alloy of storm due the anchor stone keeps). Art: broken wagon, four mooring posts with ember ring eyes, central anchor stone with iron ring and tally scratches. Planning board advisory scans 14 days for ember-dust windows and reports storm-due readiness.

### R144–R145 · Release 0.4.0 and the Gristkeeper's Rest — completed

**Implemented**

- Release **0.4.0** tagged: the eastern frontier arc curated into the changelog.
- East shore chain discovery: the tidemill wheelbook charts **The Gristkeeper's Rest** — the bench and lean-to where the miller's keeper spent the grinding hours. Lock-free but chained: "the wheel does the work and the keeper does the waiting."

### R143 · East strand fast-travel stop — completed

**Implemented**

- Fast travel to the Saltstrand Flats is position-aware: travelers coming from the eastern half of the map land at the east stop (x250 on the lateral road) instead of walking 130 tiles back east.

### R142 · Mill reactions and the verdant wall affinity — completed

**Implemented**

- Tobin gains a settler reaction for the tidemill ("you do not do it for thanks—you do it so that the shore stays a shore") and Nova reads the verdant wall (+25 practice) with an epilogue line tying the wall's row numbers to her grandmother's seed lists.

### R141 · Tidemill depth — completed

**Implemented**

- The tidemill joins the affinity web: Kael reads the wheel (+25 practice) and gains an epilogue line ("I have never respected a machine more"), plus a campfire story about the miller who left the machine ready.

### R140 · The Tidemill — completed

**Implemented**

- East shore expedition **The Tidemill** — a strait-shore tide mill — with the first **cost+time compound lock**: the sluice answers the turning tide at dusk and the wheel keeps one alloy weight as the miller's due. Millhouse-and-waterwheel pixel art, loft signal light, casebook clue, dusk-window advisory on the planning board.

### R139 · East-site crew affinities — completed

**Implemented**

- Crew affinities cover the newest east sites: Jax reads the wharf crane rigging, Kael the raincatch tower, Lyra the eelgrass lamp—each +25 practice with epilogue lines (the crane that keeps its own count, the schedule written in weather, the chart written in rain-dark). Two more campfire stories join the rotation.

### R138 · The Eelgrass Lamp — completed

**Implemented**

- Deep-southeast strand expedition **The Eelgrass Lamp** — the last light of the southern watch — with a zonal **strand neon-rain after dark** weather+time lock ("the lamp drinks weather, not oil"). Lamp pixel art bedded in eelgrass, glow signal light, casebook clue, and a planning-board advisory scanning fourteen nights ahead.

### R137 · The Warden's Wharf — completed

**Implemented**

- East shore expedition **The Warden's Wharf** — the wardens' small-boat landing — with the first **cost+calendar compound lock**: the landing crane lifts the stores only on a drum day and keeps one alloy weight as the mooring tithe ("the drum remembers, the crane counts"). Wharf-and-crane pixel art, signal light, casebook clue.

### R136 · Lightstair and raincatch campfire stories — completed

**Implemented**

- Two more campfire stories join the rotation: the lightkeeper's forty-one years of unmissed oil entries, and Kael on the raincatch keepers' faith with a torque wrench.

### R135 · Settler east reactions — completed

**Implemented**

- The caravan settlers react to the eastern frontier in their epilogue rotation: Mira on the lightkeeper's love of the work itself, Tobin on the convoy whose wagons refuse to forget, Ila on the wall that reads the land behind you—the blanket prickled green the whole way east.

### R134 · The Raincatch Repeater — completed

**Implemented**

- Northeast dunes expedition **The Raincatch Repeater** — a catchment tower "where the dunes almost never drink" — with the first **dunes neon-rain weather lock** (the rarest dunes weather, weight 1): "the tower drinks only when the sky does." Tower pixel art, signal light, casebook clue, and a planning-board advisory scanning fourteen days ahead for dunes rain windows.

### R133 · The Lightkeeper's Stair chain — completed

**Implemented**

- East-strand chain discovery: recovering the strandwarden bothy cache charts **The Lightkeeper's Stair** — the switchback scarp stair to the shore watch's east lamp platform. Lock-free but chained: "no lock but the climb and the keeping." Scarp-and-stair pixel art, warm lamp signal light, casebook clue.

### R132 · Counting house and pump house crew epilogues — completed

**Implemented**

- Lyra and Kael gain epilogue lines for their practice sites: Lyra on the tally-masters' mistake-free ledger ("a true count is its own kind of map"), Kael on the brake that only frees at first light ("none of them ever asked me to be patient before").

### R131 · Strandwarden due-day advisory — completed

**Implemented**

- The planning board scans ahead for strandwarden due days and reports whether the ration pack is ready for the watch ("carry a lumenleaf" vs "your ration pack is ready").

### R130 · East-frontier campfire stories — completed

**Implemented**

- The crew tells east-frontier stories at the campfire once the east caches are recovered: Nova on the warden-general's wall and the convoy nursery hands, Jax on the shore watch and the oldest insult on the water.

### R129 · The Strandwarden Bothy and east-strand wrecks — completed

**Implemented**

- East strand content: expedition **The Strandwarden Bothy** — the shore-watch shelter — with the first **calendar+inventory compound lock**: the stores hatch knows a keeper only on a drum day (caravan due day) carrying a provision ration for the watch. Bothy pixel art, signal light, casebook clue. Two more drift wrecks bring the salvage economy onto the eastern strand.

### R128 · The Seedstock Convoy — completed

**Implemented**

- Northeast dunes expedition **The Seedstock Convoy** — the east line's last train, six wagons of nursery seedstock frozen mid-dune — with the first **crew+inventory compound lock**: the seed vault's nursery logic opens only for a living glowseed carried by hands that raise living things (Nova in the crew + seed in the pack). Three-wagon convoy pixel art, signal light, casebook clue.

### R127 · The Verdant Wall and the eastern shore — completed

**Implemented**

- Eastern content begins: the road network rings the east — the y16 meridian extends to x296, a north–south causeway runs the full eastern reach (y16→y236), and the strand laterals join it. The eastern shore (x286+) rises from the strait as new coast land. New expedition **The Verdant Wall** — the living windbreak the east line was carrying seedstock toward, now wild past all tending — with a **cross-regional synthesis lock**: the gate opens only for proof the deep south is read and kept (counting house + pump house + caravaner's rest all recovered). Wall-and-gate pixel art, signal light, casebook clue. Verified: the causeway reads as a coastal road on the strait's edge, the wall gate glows green.

### R126 · Eastward expansion — completed

**Implemented**

- The map grows 64 columns east (WIDTH 256→320, +25% area; the map is now 320×256 tiles — 1.8× the original release). No terrain changes needed: the expansion is organic — northeast extends the Copper Expanse dunes, the eastern sea fills the middle coast rows as a natural barrier, and the southeast extends the Saltstrand Flats, all walkable around the north and south. Procedural blocks, clutter and terrain fill automatically; every walkability/connectivity test passes unmodified. Verified rendering in production screenshots at the far-east dunes and strand.

### R125 · Per-site expedition bakes — completed

**Implemented**

- The expedition art bake was a single full-map render texture (4096×4096 after the deep-south expansion — ~67MB of GPU memory, and exactly at the texture-size limit: any eastward expansion was impossible). It's now a mosaic of small per-site render textures (200×170 each, ~6MB total — a 90%+ GPU memory reduction) using the same clip-and-translate bake, still keyed on discovery states. Verified pixel-identical rendering at the counting house and the overlook sea bridge in production screenshots. **Eastward expansion is now unblocked.**

### R124 · Deep-south campfire stories — completed

**Implemented**

- The deep-south caches feed the campfire rotation: the self-lighting wheeltop shrine, the tally-masters whose ledger balanced to the gram when the sea drowned every other calendar, and the pump crews who timed their lives to a brake freeing at dawn.

### R123 · The Pump House — completed

**Implemented**

- Second deep-south expedition in the western reach: **The Pump House** — the tide pumps that drained the first pans, crewed only at first light when the brine lay calm. First **crew+time compound lock**: the brake frees only at first light (5:30–8:00) and the flywheel only for a mechanic (Kael in crew). Flywheel pixel art, signal light, casebook clue, Kael affinity practice.

### R122 · Counting house advisory — completed

**Implemented**

- The planning board scans 14 days ahead for the counting house drum-due windows and reports whether Lyra keeps the count or must be recruited first. Every forecastable lock on the frontier again has an advisory.

### R121 · Expedition bake caching — completed

**Implemented**

- The expedition art bake re-rasterized every site's vector art into the full-map render texture on *every* state refresh (every interaction, dawn, travel). The art is fully static and the field records only change when site discovery states do — the bake now caches on the site-state key and skips entirely otherwise, eliminating the per-action rasterization cost for the overwhelming majority of refreshes.

### R120 · The Counting House — completed

**Implemented**

- Deep-south content begins: the x120 meridian road runs to y244 and a deep lateral crosses the southern reach at y236. New expedition **The Counting House** — where the saltern weighed its harvest in caravan weeks — with a **crew+calendar compound lock**: the door opens only on a drum-due day and only for a counter who keeps counts (Lyra in crew). Tally-frame pixel art, signal light, casebook clue.

### R119 · Deep south expansion — completed

**Implemented**

- First dividend of chunked baking: the map grows another 32 rows south (HEIGHT 224→256, +14% area). The Saltstrand Flats extend into a deep southern reach — procedural blocks, clutter and terrain fill automatically. Ground bake height is now exactly 4096px across chunks (no single texture near the limit). Verified walkable and rendering in production screenshots. Content slices for the deep south (roads, sites, lore) come next.

### R118 · Chunked ground baking — completed

**Implemented**

- The ground bake is now a mosaic of 2048px chunk textures instead of one 4096×3584 canvas: the single pixel pass writes into per-chunk ImageData and the details/roads/rails overlay ink runs per chunk with negative offsets, so every texture stays far below the GPU 4096px limit even as the map grows. This unblocks further expansion in both dimensions (width expansion was impossible before — the bake was already exactly at the limit). Verified seamless at chunk boundaries in production screenshots: zone noise, shorelines, road asphalt/lane dashes and crystals all continuous.

### R117 · Strand drift wreckage — completed

**Implemented**

- Four drift wrecks along the southern strand (west crossing, drainage flats, below the pans, east shallows road) extend the salvage economy into the new region — wreckage the sea left behind when the shallows dried. Rendering, clutter avoidance, walkability and the salvage objective all picked them up generically; verified against the strand palette in production screenshots.

### R116 · Caravaner's rest advisory — completed

**Implemented**

- The planning board scans 14 days ahead for due days and reports "the drum counts a due day today/tomorrow/in N days—be at the wheeltop shrine at dusk"; once dusk has passed on a due day it rolls to the next one. Every forecastable lock on the frontier again has an advisory.

### R115 · The Caravaner's Rest — completed

**Implemented**

- New west-strand expedition with the last missing deduction grid cell: a **time+calendar compound lock**. The wheeltop shrine's offering drawer opens only at dusk (17:00–19:30) on a caravan due day — "the lamp is not for the dark, it is for the count". Wheeltop shrine pixel art, signal light, casebook clue.

### R114 · Settler arc second beats — completed

**Implemented**

- Every **sixth** supply delivery lands a second, deeper personal beat (+40 XP): Mira opens a fresh ledger page in the quartermaster's shorthand ("not a camp with a ledger anymore—a ledger with a future"), Tobin hangs the rim that survived the cold car over the colony gate, Ila closes the blanket's edge into a full circle. Alternating with the third-delivery beats, settler arcs now reach indefinitely into the endgame.

### R113 · The cartographer's weekly review — completed

**Implemented**

- Post-completion depth, first slice: after frontier completion, re-reading the overlook slate offers a **weekly cartographer's review** — once per 7 days, +10 XP and a rotating reflection entry (holding frontier, living document errata, wind-redrawn contours, the blank truth). The endgame now has a small recurring ritual instead of silence. Save v33 (`reviewDay`).

### R112 · Crew campfire stories — completed

**Implemented**

- The campfire becomes a full community space: recruited crew members join the evening story rotation — Lyra on lantern-light cartography, Nova on her grandmother's numbered nursery rows, Kael on the three screws of attention, Jax on reading storms in taut rope. Verified the strand expedition visuals against the new zone palette in production screenshots while at it — no contrast fixes needed.

### R111 · Crew strand affinities — completed

**Implemented**

- Crew affinity moments for the southern caches: Nova recognizes her grandmother's row numbers in the sunken dome's nursery cradle, Lyra on the buoy's cartography by faith, Kael copying the saltern brine-proof wrap recipe, Jax on the mirror array's patience instead of strength — each +25 practice on recovery plus epilogue lines.
- Fixed a regression introduced in R110: the auroral mirror lock and advisory now read **strand** weather rather than coast weather after the zone split (caught by the affinity test).

### R110 · Saltstrand Flats — the sixth zone — completed

**Implemented**

- The southern strand is now a proper **sixth zone**: Saltstrand Flats, with its own pale salt-crust ground palette, building style, weather table (windy salt flats—aurora-weighted nights), critters (skimmers and fireflies), minimap shade, clutter set and a fast-travel stop at the strand road junction. The three southern expeditions are declared in the strand. The compiler-enforced `Record<Zone>` completeness made the zone integration exhaustive by construction; the walkability test now expects six connected regions and confirms the strand is reachable on foot from the colony.

### R109 · Settler strand reactions — completed

**Implemented**

- Each settler gains a personal epilogue reaction to the southern frontier once its matching cache is recovered: Mira on the beached buoy's frontier ledger, Tobin on the saltern crews who would have re-rimmed the tide, Ila on the mirror keeper's patience. Lines join the existing deterministic epilogue rotation without disturbing the weather-reaction behavior.

### R106 · Surveyor's Lodge interior — completed

**Implemented**

- The **Surveyor's Lodge** is enterable once built — chart table, survey chalkboard, the telescope corner, supply shelves and a surveyor's bunk with a **sleep station**: a second place to sleep until morning on the colony's east edge, cutting the walk home after long frontier runs. Every colony structure now has an interior.

### R105 · Maglev station interior — completed

**Implemented**

- First slice of the interiors epic: the colony **Maglev Station** is now enterable once built — violet-lit waiting room with benches, a timetable chalkboard, the line console and a sweep station (maintain the rail bed from inside the station house; when the line runs clear it says so). Uses the existing furnishing renderer and door system; entry is gated on the structure being built like every other interior.

### R104 · Frontier campfire stories — completed

**Implemented**

- The campfire story rotation now grows with the frontier: recovering the Drainage Pans, Sunken Dome, Auroral Mirror or Sunken Galley adds a settler-told story about that expedition's people to the evening pool — the frontier's history becomes campfire canon.

### R103 · Settler arc milestones — completed

**Implemented**

- First slice of the settler-arcs epic: every third supply delivery to a caravan settler now triggers their personal **arc beat** — Mira writes you into the ledger's permanent column, Tobin chalks your name on a spare rim, Ila ties a third green thread into the blanket — with a doubled +30 XP reward. Uses the existing persisted supply count, so no save migration is needed.

### R102 · Auroral mirror windows on the planning board — completed

**Implemented**

- The weather planning board now scans 14 days ahead for aurora nights on the coast and reports the next mirror-feeding window while the charge cell is charted and unrecovered — completing the advisory pattern for every forecastable lock.

### R101 · The Auroral Mirror and south-canopy roads — completed

**Implemented**

- **The Auroral Mirror** (southeast strand): first **aurora lock** — the last unused weather kind becomes a deduction plane. The mirror array's charge cell drinks only the aurora; the green-cold curtains or nothing. Custom mirror-petal array art, lock-driven signal light, casebook clue.
- South-canopy road connectivity: the x18 road now runs south to y210 and links into the strand road at y200, closing the southern loop.

### R100 · The Sunken Dome — weather+inventory lock — completed

**Implemented**

- **The Sunken Dome** (deep south canopy): the original cultivation dome the vault trees escaped. First **weather+inventory compound lock** — the resin drinks only in neon-rain and reads what you carry: a living glowseed is the vault's own blood. Custom half-buried dome art (cracked hexagon glass, crawling roots, glow moss), lock-driven signal light, casebook clue.

### R99 · The Drainage Pans — strand chain completion — completed

**Implemented**

- **The Drainage Pans** (deep south strand): the strand's own discovery chain — the Beached Buoy's cache now banks a salt-crusted survey peg that charts the pans. Saltern evaporation pans custom art (dividing-wall grid, salt crust, stilted sluice crib), constant light, lock-free cache: the final harvest of the crews who harvested the sea's retreat.

### R98 · Strand roads and the Beached Buoy — completed

**Implemented**

- The road network reaches the southern strand: a vertical causeway at x120 down to y210 and a cross-strand road at y200.
- **The Beached Buoy** (south strand): a lock-free discovery cache — a channel marker the sea abandoned when the shallows dried, with the channel keeper's plate, custom striped-buoy pixel art and a constant signal light. Loot: alloy, two circuits, a ration.

### R97 · The Southern Strand — map expansion, first slice — completed

**Goal:** begin the map-expansion epic the player asked for: the world grows beyond its original bounds.

**Implemented**

- `HEIGHT` 176 → 224 (+48 rows, +27% map area): the world generation is fully procedural and dimension-agnostic, so the new southern rows generate coast and canopy terrain, scatter blocks, decorations and shoreline automatically. The Ion Coast shallows dry out southward — a new walkable southern strand emerges where the sea ends. Terrain, walkability, pathfinding, minimap and camera bounds all derive from the dimension constants, so no save migration is needed. GPU budget check: the ground canvas stays inside the 4096px texture limit (now 4096×3584); wider expansion will require chunked ground baking, planned as a later slice.

### R95 · Gloamlamp Anchorage — completed

**Goal:** close out the deduction grid with the last unused compound plane.

**Implemented**

- **Gloamlamp Anchorage** (coast shore): first **time+inventory compound lock** — the oil vault opens only at the gloaming hour (dusk, 17:00–19:30) while carrying living lumenleaf: the lamp reads the oil you carry, not the oil you promise. Custom pixel art (fluted lamp standard with glass reservoir, press wheel, oil pot and vault), signal light, casebook clue, lock tests. Every deduction dimension pair in the design grid is now represented somewhere on the frontier.

### R94 · Stormglass Spine — completed

**Goal:** make the rarest weather a deduction input, not just a light show.

**Implemented**

- **Stormglass Spine** (mid-coast reef): the first **stormglass lock** — the charge vault opens only while stormglass is in the sky (night-only, ~8% of coast nights, the rarest weather in the game). The planning board scans 14 days ahead and forecasts green-fire windows. Custom conductor-spine pixel art (insulator rings, discharge whisk, charge vault), signal light, casebook clue, lock tests.

### R93 · Rigger's Roost — completed

**Goal:** bind crew identity into frontier deduction, not just epilogue flavor.

**Implemented**

- **Rigger's Roost** (northeast coast shore): first **crew+weather compound lock** — the winch crib opens only when neon-rain is on the water (the rope brake holds wet, never dry) AND Jax walks with the colony (no winch answers a landsman's hand). Custom tripod-winch pixel art, signal light, casebook clue, lock tests.

### R92 · Capsule dwells at the siding — completed

**Goal:** the live stop should be visible in the world, not just in the interaction prompt.

**Implemented**

- The maglev capsule schedule is rewritten as a generic timeline builder: once the tithehouse siding is live, the capsule **pauses at the siding platform in both directions** like a real local service — endpoint dwells are unchanged and the dead-platform schedule is byte-identical to before. Tests cover both-direction dwells, dead-platform passthrough and determinism.

### R91 · Frontier cache tally — completed

**Goal:** completionists should see the count without tracking it by hand.

**Implemented**

- The scanner casebook now leads with a **Frontier cache tally**: `N of M frontier caches recovered, K charted on your map` — counting every expedition site, shown once any deduction cache is charted, with a completion line when the whole frontier has answered. No new save state.

### R90 · Tuned Canopy Lattice — completed

**Goal:** give the daily calibration ritual a second purpose and fill the empty canopy.

**Implemented**

- **Tuned Canopy Lattice** (deep canopy, southwest vault trees): first **calibration lock** — the receiver lattice opens only while the signal relay's tuning holds (`calibratedDay === day`). Drift is drift: yesterday does not count. Calibration becomes a frontier tool, not just a network chore. Custom pixel art (resin lattice strung between living trunks, glowing tuning nodes, seed hollow), signal light, casebook clue, lock tests.

### R89 · Duewater Bell — completed

**Goal:** a deduction that rewards reading the advisory system itself.

**Implemented**

- **Duewater Bell** (coast shallows): first **weather+calendar compound lock** — the bell float opens only when neon-rain falls on a caravan due day (every seventh from the third): the drum and the rain must agree. Both halves are already forecastable, so the planning board now scans ahead 28 days and reports the intersection directly (`Duewater bell: drum and rain agree in N days`). Custom bell-float pixel art, signal light, casebook clue, lock/advisory/forecast tests.

### R88 · Lanternfish Shoal and the Sunken Galley — completed

**Goal:** fill the empty southeast coast with a second discovery chain and a fresh deduction twist.

**Implemented**

- **Lanternfish Shoal** (coast shallows): a lock-free tethered marker float whose cache holds a tarred tide-table that charts the **Sunken Galley** — second chain discovery after dredger→sump.
- **Sunken Galley**: first **three-reading sequence lock** — the strongbox opens only when the log trail shows the milepost roster read first, the tithehouse slate second, and the galley's own manifest last. A deeper twist on the switchtower's two-reading interlock, no new save state (rides on `logTrail`).
- Custom pixel art for both (lantern float with schooling fish, hull ribs + tilted mast), signal lights, casebook clues, sequence lock and chain tests.

### R87 · Directional ride labels — completed

**Goal:** the two-ended platform system should be legible without guessing.

**Implemented**

- The maglev interaction label now names the destination for the platform you're standing at: `Ride west to the terminus`, `Ride east to the siding platform`, `Ride west to the colony station`, and so on. The pair table is shared between the label and the ride itself (`maglevPairs`), so labels can't drift from behavior; ride reports use the same shortened direction strings.

### R86 · Siding platform visuals — completed

**Goal:** the working stop should be visible in the world, not just a ride target.

**Implemented**

- The tithehouse site art now includes the rail-side platform: plank deck with edge stripe and lamp posts at both ends along the track south of the tollhouse. Once the cache is recovered, a warm platform light glows over the deck at night — the stop reads as live.

### R85 · Siding platform activation — completed

**Goal:** the tithehouse siding returns to the rail network as a working stop.

**Implemented**

- Recovering the tithehouse cache re-energizes the tollkeepers' platform coupling: the siding becomes a two-ended maglev stop (west end rides to the colony, east end rides onward to Eastreach Halt), splitting the eastern line into two hops. Before recovery the direct colony↔Eastreach pair is unchanged. The platform endpoints avoid the cache interaction radius, and boarding is directionally unambiguous — same two-ended pattern as the colony station.

### R84 · Tidesap cure countdown — completed

**Goal:** make the patience lock legible instead of a guessing game.

**Implemented**

- The weather planning board now reports the tidesap cure state while the cache is charted and unrecovered: `Tidesap seal: cures in N dawns` counting down, `Tidesap seal: cured—the sap knows you now` once ready. Derives from `logDays` with no new save state.

### R83 · Frontier completion milestone — completed

**Goal:** the ultimate completionist capstone.

**Implemented**

- Recovering **every cache on the frontier** (all expedition sites, depot to sump light) completes the **frontier completion milestone** once per game: +100 XP, `frontierCompleteDay` in save v32 and the casebook entry "The whole frontier, read" — "The locks were never keeping you out. They were keeping the frontier ready for whoever learned to read it."

### R82 · Tidesap Hollow patience lock — completed

**Goal:** the first patience lock — the one lock that cannot be solved in a single visit.

**Implemented**

- New coast expedition **Tidesap Hollow** on the tide line: leaning tapped resin trunk with amber sap channels, collecting pot and amber-sealed cache stone, amber signal light, casebook entry. Its cache is the frontier’s first **patience lock**: the resin seal begins to cure the day you first read the notice and opens only after **three dawns** — no inventory, weather or deed substitutes. "The hollow reads patience, nothing else." Tracked per-site in the new `logDays` record (save v31), recorded on every field-record read for future mechanics.

### R81 · Crew affinity moments at the new caches — completed

**Goal:** extend the Nova/keepermark pattern to the rest of the crew.

**Implemented**

- Three new crew-cache affinities with +25 practice and personal epilogue lines: **Jax × Dredger’s Float** (the crane arm was "rigged proper—swage-locked, not knotted"), **Kael × Glassline Switchtower** (an interlock that "trusts the operator" reads the order of your reading), **Lyra × Mirrorlight Crag** (survey mirrors that vote—"cartography by consensus"). The crew now has personal history with the deduction frontier beyond Nova’s vault.

### R80 · Sump light weather forecast — completed

**Goal:** make the weather+time compound lock plannable instead of guesswork.

**Implemented**

- The weather planning board now scans the next 7 nights for neon-rain on the coast after dark and reports `Sump light: rain on the water after dark tonight / tomorrow night / in N nights` — or warns when no rain is expected within 7 nights. Visible only while the sump cache is charted and unrecovered. No new save state.

### R79 · Dredger’s Float → Sump Light chain discovery — completed

**Goal:** the first chain discovery — one cache mechanically reveals the next.

**Implemented**

- Two new coast expeditions in the empty southeast shallows. **Dredger’s Float**: lashed raft platform with crane arm and float locker — a lock-free remote cache whose loot is wrapped around a tarred tide-chart. Recovering it **auto-charts the Sump Light** on the sector map: caches can now cascade discovery mechanically, not just narratively.
- **Sump Light**: barnacled lamp raft with dive cage, glowing lamp head and pressure locker. Its cache is the frontier’s first **weather+time compound lock**: it opens only when rain is on the water after dark — neon-rain nights on the coast, a condition no lamp could counterfeit.

### R78 · Bargemaster’s Reserve expedition — completed

**Goal:** the first deed lock — proof of action, not knowledge.

**Implemented**

- New coast expedition **Bargemaster’s Reserve** on the inlet’s north shore where the road causeway meets the water: tarred mooring stone, rope posts, beached skiff and reserve coffer art, teal signal light, casebook entry. Its cache is the frontier’s first **deed lock**: it opens only for a traveler who has already paid a tithe at the siding tithehouse (`tithedDay > 0`) — "Deeds, not words." The optional tithe trade now unlocks further frontier content, and locks can read what the player *has done*, not just what they carry or when they arrive.

### R77 · Homestead Shrine expedition — completed

**Goal:** the first colony-progress lock — a cache that reads the state of the camp, not the traveler.

**Implemented**

- New flats expedition **Homestead Shrine** in the colony’s east field: votive roadstone arch with a vow plate, candlelit niches and the shrine coffer, warm signal light, scanner casebook entry. Its cache is the frontier’s first **colony-progress lock**: it opens only once the initial request of all three caravan settlers—Mira, Tobin and Ila—is paid in full. Expedition deduction now reads colony-building progress, tying the two halves of the game together: “Bring me a kept hearth, not a heavy pack.”

### R76 · Verdigris Tollgate expedition — completed

**Goal:** the first cost lock — inventory locks so far only read the pack; this one collects.

**Implemented**

- New dunes expedition **Verdigris Tollgate** beside the east road: verdigris scale housing, striped barrier beam and bolted toll strongbox art, green signal light, scanner casebook entry. Its cache is the frontier's first **cost lock**: the scale opens only for a traveler carrying at least two Alloy — and *keeps* them as the toll when the strongbox pays out (2 Circuit, 1 Glowseed, 1 Lumenleaf). Alloy becomes a key you spend, not just hold: the player weighs the toll against the back-pay.

### R75 · Player-facing render quality setting — completed

**Goal:** put frame-rate control in the player's hands.

**Implemented**

- New settings-menu **render quality** cycle: **Auto** keeps the adaptive 1.25→1.0 fallback policy, **Sharp** pins the crisp 1.25 backing store with no fallback, **Fast** pins 1.0 for maximum frame rate on weak GPUs. Switching back to Auto restores the crisp cap and re-arms adaptation. Persisted in settings v1 storage alongside volume/motion.

### R74 · Circuit rider milestone — completed

**Goal:** a completionist capstone for the whole rail-arc deduction frontier.

**Implemented**

- Recovering all seven rail-arc caches (Hollow Viaduct, Eastreach Halt, Glassline Switchtower, Siding Tithehouse, Milepost Seven, Keeper’s Mark, Wainwright’s Rest) now completes the **circuit rider** milestone once: +50 XP on the final recovery, persisted as `railArcDay` in save v30, plus a scanner casebook entry.

### R73 · Wainwright’s Rest — completed

**Goal:** prove the deduction system composes — the first compound lock.

**Implemented**

- New northern dunes expedition: **Wainwright’s Rest**, the wagon-maker’s camp. Its strongbox is the frontier's first compound lock, requiring both deduction planes at once: a caravan due day (calendar) and fresh goods in the pack (inventory). Broken wagon, wheel, trestles and strongbox pixel art, signal light, casebook entry.

### R72 · Caravan drum advisory — completed

**Goal:** make the calendar lock plannable.

**Implemented**

- The weather planning board now prints `Caravan drum: due today / tomorrow / in N days` while the milepost cache is charted and unrecovered — the calendar deduction becomes schedulable at a glance.

### R71 · Milepost Seven — completed

**Goal:** a new deduction type — the calendar itself.

**Implemented**

- New far-western ruins expedition: the **Milepost Seven** caravan waystation. Its supply grate is the first calendar lock on the frontier — a brass drum that never stopped counting the old caravan circuit, unlatching only on due days: every seventh day of the count, starting the third (day 3, 10, 17, 24…). Milepost marker, roster lectern and brass drum housing art, signal light, casebook entry.

### R70 · Nova’s keeper inheritance — completed

**Goal:** make the crew lock pay off in character, not just loot.

**Implemented**

- Opening the Keeper’s Mark vault now gives Nova keeper practice (+25 crew XP) and a personal epilogue reaction: she admits her grandmother drilled vault combinations into her before seeds — and that the nursery rows have always been numbered after them.

### R69 · Keeper’s Mark — completed

**Goal:** a new deduction type — who walks with you.

**Implemented**

- New far-northern dunes expedition: the **Keeper’s Mark** shrine. Its vault latch is the first crew-based lock on the frontier — it opens only with the vaultkeeper’s kin in the colony, which means recruiting Nova. Standing stones, sealed vault door and signet standard pixel art, signal light, casebook entry, in previously empty northern terrain.

### R68 · Glassline Switchtower — completed

**Goal:** a new deduction type — reading order as the key.

**Implemented**

- New ruins expedition beside the rail corner: the **Glassline Switchtower**. Its interlock cabinet is the first sequence lock on the frontier — it opens only after the terminus departure slate has been read before the switchkeeper's card, tracked in the new `logTrail` (last four field-record reads, save v29). Reading order is repeatable, so a wrong order is never a dead end. Brick-and-timber tower art, signal light, casebook entry.

### R67 · The tithe still pays — completed

**Goal:** give the tithehouse a post-cache economic life.

**Implemented**

- After recovery the tithe chest keeps its target as a daily renewable trade: lay one Lumenleaf and one Glowseed on the resin seal and it pays out 2 Alloy + 1 Circuit + 10 XP, exact as any ledger. Once per day, persisted as `tithedDay` in save v28; the action label reads as an offer with its cost.

### R66 · Siding Tithehouse — completed

**Goal:** a new deduction type — what you carry, not when you arrive.

**Implemented**

- New dunes expedition beside the eastern line: the rail-age **Siding Tithehouse** toll kiosk. Its cache is the first inventory-based lock on the frontier — the resin seal reads carried cargo and opens only while the pack holds at least one Glowseed and one Lumenleaf together, taking nothing. Stone kiosk, beam gate arm and tithe chest pixel art, active-state signal light, scanner casebook entry.

### R65 · Settler rail reactions — completed

**Goal:** let the caravan notice the rail frontier too.

**Implemented**

- Mira, Tobin and Ila each gained an optional rail reaction in epilogue rotation: the quartermaster on freight timetables once the line is powered, Tobin on the uncanny smoothness of the first capsule ride, Ila on the last lamp burning at Eastreach before the green wall.

### R64 · Crew reactions to the maglev arc — completed

**Goal:** let the colony notice the rail frontier.

**Implemented**

- Epilogue crew dialogue now rotates four maglev-arc reactions: Kael on the powered line and on the frontier-spanning overlook unlock, Jax on the first capsule ride, Lyra on reading the viaduct cache from a moving capsule window.

### R63 · Rail dust advisory — completed

**Goal:** make maglev maintenance plannable instead of reactive.

**Implemented**

- The weather planning board now prints a deterministic rail report once the line is powered: it scans the next seven mornings for ember dust over the flats and warns when a drift is due, and while the line is jammed it reminds the player to sweep before freight resumes.

### R62 · Casebook coverage for the maglev arc — completed

**Goal:** index the five newest deduction sites in the scanner casebook.

**Implemented**

- Hollow Viaduct, Eastreach Halt, Fossil Tidepools, Mirrorlight Crag and the Cartographer’s Overlook now each emit a casebook cache clue with their deduction logic (ride discovery, dusk, cross-site ledger, midday convergence, frontier-spanning requirement) plus a live open/closed/recovered status.

### R61 · Surveyor’s Lodge — completed

**Goal:** give the colony a frontier-side building that rewards expedition play inside the logic systems.

**Implemented**

- New buildable facility **Surveyor’s Lodge** at the colony’s eastern edge, with tiered pixel art (cabin, annex, roof telescope).
- Tier I: charted cache locks reveal their hints immediately — no more guessing twice.
- Tier II: frontier care cooldowns shorten from 3 to 2 days.
- Tier III: recovered caches yield one bonus of their first supply, attributed to the lodge survey notes.

### R60 · Cartographer’s Overlook — completed

**Goal:** give the frontier a capstone that rewards reading the whole world, not just one corner of it.

**Implemented**

- New far-east expedition on the coastal causeway: the **Cartographer’s Overlook** survey tower with a map room, telescope and etched frontier lines.
- Multi-site cache lock: the survey chest opens only once the Mirrorlight Crag, Fossil Tidepools, Eastreach Halt and Dustglass Heliograph records are all charted — the first deduction spanning the whole frontier.
- Generous one-time loot (2 alloy, 2 circuit, 1 seed, 1 crop) fitting the capstone effort.

### R59 · Twin frontier — Fossil Tidepools and Mirrorlight Crag — completed

**Goal:** introduce cross-site deduction — caches that depend on other expeditions, not just weather or time.

**Implemented**

- Two new far-southeast coast expeditions: the terraced **Fossil Tidepools** and the sun-facing **Mirrorlight Crag** shelf with survey mirrors.
- Cross-site cache chain: the tidepools fossil hollow is indistinguishable without the crag's mirror ledger — the cache only answers once Mirrorlight Crag is charted.
- The crag's own cache introduces midday alignment: it opens only between 10:00 and 14:00, when every mirror face agrees.

### R58 · Eastern line extension — completed

**Goal:** extend the maglev fantasy east and open the dunes frontier by rail.

**Implemented**

- The Glassline rail now continues east from the colony station along the northern colony edge through the flats into the dunes, ending at the new **Eastreach Halt** platform above the water inlet — the last stop before the green wall.
- The ride logic is pairwise: west platform ↔ terminus, east platform ↔ Eastreach, inferred from the nearest platform so no menu UI is needed.
- The capsule now glides the full line end to end, terminus to Eastreach, passing the colony mid-line.
- Eastreach cache uses a new deduction dimension — time of day: the lamp keeper's tin opens only at dusk (17:00–19:30), when the halt lamp is lit.

### R57 · Hollow Viaduct — completed

**Goal:** make riding the capsule reveal world content, not just move the player.

**Implemented**

- New ruins expedition **Hollow Viaduct** mid-line: crumbling brick arches carry the west road over the rail cutting, with the inspection plate beside the road and a hatch beneath the arches.
- The cache is a discovery lock: it stays a flush seam in the brickwork until you have ridden the maglev line at least once — the hatch is only readable from the moving capsule.
- Custom pixel art (three arches, piers, crumbled deck, mirror-lamp glint) plus an amber signal light once unlocked.

### R56 · Dust-jam line maintenance — completed

**Goal:** tie the maglev line into the weather logic so it needs occasional care, not just construction.

**Implemented**

- Ember-dust dawns jam the powered line: freight stalls and rides take +10 minutes while the capsule pushes through drifts. Save v27 migrates `maglevJammed`.
- Sweeping the rail bed at the colony station (15 minutes, +5 XP) clears the jam; the sweep target only appears while the line is jammed.
- Dawn feedback names the jam so the stalled freight is attributable.

### R55 · Maglev freight logistics — completed

**Goal:** give the powered line a persistent economic role, not just transport.

**Implemented**

- While the station stands, the capsule hauls terminus salvage overnight: +1 Alloy on even mornings, and a tier-III master station also delivers +1 Circuit inspection crates on odd mornings.
- Dawn feedback names the line so the income is attributable, matching the frontier network production pattern.

### R54 · Maglev capsule — completed

**Goal:** make the powered line feel alive instead of static infrastructure.

**Implemented**

- A violet capsule glides the line on a deterministic schedule: docked at the colony station, a slow glide west to the terminus, a dwell, and the return leg. Corners follow the rail path exactly.
- The capsule is a single batched-cost image with an additive glow, hidden when powered down, off-screen or in reduced-motion mode — effectively free per frame.

### R53 · Visible maglev rail line — completed

**Goal:** make the western line readable in the world instead of implied by the ride mechanic.

**Implemented**

- The dead Glassline rail is baked into the ground texture: rusted rails, ties and ballast run from the terminus platform south beside the western road and east below it to the colony station, crossing the north-south road as a level crossing.
- Once the colony station is built, cyan glow lights wake along the line at night, so powering the line is visible from the map.

### Post-launch expansion candidates

These remain outside the current expansion commitment:

- New sector maps connected by the maglev.
- Vehicles or upgraded fast travel with meaningful repair cost.
- Larger Ark interior restoration campaign.
- Freeform colony decoration placement.
- Steam/cloud-save integration.

## Feature priority matrix

| Priority | Feature | Why first |
| --- | --- | --- |
| P0 | Documentation/roadmap alignment | Prevents future sessions from building against stale design assumptions. |
| P0 | Save migrations | Required before adding persistent settlers, interiors, economy or epilogue state. |
| P1 | Visible caravan settlers | Biggest narrative payoff gap: the game already promises them. |
| P1 | Chapter completion clarity | Makes the existing five-chapter content feel finished. |
| P1 | Crew/NPC routines | Largest “living colony” improvement for relatively contained scope. |
| P2 | Additional interiors | High visual value, but should reuse the NPC/interior foundation. |
| P2 | Expanded farming/crafting | Good longevity, but risky if added before save/economy foundations. |
| P3 | English copy/accessibility expansion | Important for launch, easier after text and UI stabilize; localization is post-launch. |
| P3 | Cross-platform release automation | Essential before launch, not blocking immediate gameplay development. |

## Engineering rules

- Every new persistent field must have a migration path and a regression test.
- Prefer small vertical slices: one visible behavior plus tests plus documentation.
- Do not regress the 60 FPS renderer budget; profile before and after render-heavy features.
- Keep deterministic world generation and seeded effects reproducible.
- Avoid importing large plugin collections when a small custom implementation already exists.
- Keep PRs focused: performance, gameplay systems, packaging and documentation should land separately when possible.
