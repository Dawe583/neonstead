# Changelog

All notable player-facing changes are documented here. This project uses semantic versioning while it remains in pre-1.0 development.

## Unreleased

- The Sector Atlas shows all six sectors, tomorrow’s forecast and every available road stop on small and large displays. Saltstrand and Ember Flats weather no longer depends on the order in which you check forecasts.
- The expedition archive reports storage failures instead of claiming that a blocked save, backup or import worked.
- The Signal Relay now uses an original Blender-baked pixel sprite that keeps the existing shadow, beacon, selection and upgrade positions.
- The title has distinct action and keyboard-focus cues, and the game can start offline even when optional effect textures are absent.
- Drag on open ground to walk on touchscreens. Release to stop. A small compass follows your direction, and the field guide explains the gesture.
- Tap or click the named field action to talk, salvage, build or use an interior. Doorways and indoor stations now show the action available there. Keyboard bindings still work.

## [0.4.0] - 2026-12-11

### Added

- **The map grows to 320×256 tiles**—about 1.8× the original game—with the deep southern reach, the eastern strait, a new eastern shore and a causeway ring road crossing the sea lanes.
- **The eastern frontier**: nine new expeditions completing the deduction grid's compound pairs—the Verdant Wall (cross-regional synthesis), the Seedstock Convoy (crew+inventory), the Strandwarden Bothy (calendar+inventory) chaining to the Lightkeeper's Stair, the Raincatch Repeater (dunes neon-rain), the Warden's Wharf (cost+calendar tithe), the Eelgrass Lamp (strand rain-dark) and the Tidemill (cost+time turning tide)—each with custom pixel art, signal lights, casebook clues and planning-board advisories.
- **Crew and settler depth**: affinity practice, epilogue lines and campfire stories spanning the deep south and eastern arcs; Tobin's tidemill reaction and Nova's verdant wall lineage.
- **Post-completion rituals**: the cartographer's weekly review at the overlook and the frontier completion milestone.
- **Quality of life**: position-aware fast travel landing eastern explorers at the east strand stop.

### Performance

- **Chunked ground baking** into 2048px tiles and **per-site expedition bakes**—GPU texture memory down ~90% (67MB to ~6MB) and the GPU texture-dimension ceiling lifted, unblocking map expansion in both directions. The renderer holds the 60 FPS harness ceiling at the larger map size.

## [0.3.0] - 2026-12-11

### Added

- **The deduction grid is complete**: over thirty expedition caches across the frontier now open through every dimension pair of the deduction design space—weather, time windows, calendar, inventory, colony progress, deeds, reading sequences, crew, cross-site discovery chains, patience, calibration and powered-line states—each with scanner casebook clues and live open/closed signs.
- **The maglev frontier**: buildable colony station, western terminus, eastern line to Eastreach Halt, hollow viaduct, freight economy, dust-jam maintenance, a visible capsule on a deterministic timetable and the tithehouse siding reactivation with hop rides.
- **The Southern Strand**: the map grows southward by 48 rows of procedurally generated frontier where the Ion Coast shallows dry out, with new roads, the Beached Buoy, Drainage Pans, Sunken Dome and Auroral Mirror expeditions.
- **Interiors everywhere**: every colony structure is now enterable, including the maglev station and the surveyor's lodge with its frontier bunk.
- **Settler depth**: arc milestones every third supply delivery, rail reactions, frontier campfire stories and crew affinity moments at the expedition caches.
- **Performance**: the renderer reached the local harness ceiling—vector effects virtually eliminated, lighting CPU down three quarters, adaptive HiDPI with a player-facing quality override.

## [0.2.0] - 2026-12-09

### Added

- Expanded frontier map from 112×80 to 256×176 tiles—about five times the original tile area—with east/south dunes, canopy and coast shelf regions, deterministic outer road and causeway loops, and a 4096-pixel-wide baked ground texture kept inside the renderer smoke budget.
- Three outer expedition sites: Sunspire Array in the deep Copper Expanse, Rootvault Greenhouse in the southern Verdant Vault and Reeflight Mooring beside the expanded Ion Coast shelf, each with a field record, hidden cache and journal archive integration.
- Light pixel-art depth across the world: low-frequency terrain relief shading, directional contact shadows, stronger building side-face lighting and a smoothed expanded-coast waterline.
- Visible caravan camp with persistent settlers, schedules, chapter-aware dialogue, three completable settler requests, rotating low-pressure renewable supply requests on a three-day cadence and deterministic day/night/weather camp ambience.
- Placeable cosmetic colony decorations: a Waylight string, Memorial planter, Signal banner, Memory bench and Beacon windchime with fixed ghost plots, thematic material costs, persistent save state, placed-object lighting, epilogue objective progress, contextual placement guidance, dedicated placement feedback, a derived full-completion journal milestone, settler reactions to meaningful decorations and restored Ark projects, inspectable memory vignettes and persistent Ember/Tide/Bloom palette previews unlocked by Comfortable or Thriving colony comfort.
- Crew routines, colony capacity/comfort, settler dawn jobs and high-comfort bonuses.
- Enterable Water Condenser, Signal Relay, Sky Scanner, Glowhouse, Scrap Foundry and Field Habitat utility stations.
- Relay-guided fast travel between discovered sector road stops, exposed as a compact sector-map destination chooser with a 45-minute base travel cost.
- Expedition journal archive that preserves the opening entry, discovered sector knowledge, landmark field records, cache recovery lore, completed chapter endings, caravan arrival, completed settler requests, placed decorations and completed Ark restoration projects plus their full-completion milestone without adding save fields, navigable through compact kind filters with live entry counts.
- Emberroot farming, shared meals, foundry alloy conversion, shelter weather preparation and visible construction staging. Correctly securing shelters before neon rain now preserves +1 Lumenleaf, while preparing for ember dust recovers +1 Alloy from sealed filters, alongside the existing colony-steadiness XP reward.
- Rare deterministic stormglass nights hybridize aurora charge and ember dust with cyan-amber visuals, scanner forecasting, character reactions and a bounded +2-circuit sky-scan opportunity without invalidating existing weather saves.
- Compact colony photo mode hides nonessential floating HUD cards behind a minimal frame, blocks player input without stopping the living world and exits through F8, Escape or its single runtime-only control.
- The decoration system now has a second expressive wave: Ark memory arch, Seed tapestry and Tide-glass lantern, each with fixed plots, thematic costs, memory vignettes, journal integration, completion progression and persistent Ember/Tide/Bloom palette variants.
- The Sky Scanner weather board now recommends deterministic outer-expedition windows, routing charged dunes weather toward Sunspire Array, rainy canopy weather toward Rootvault Greenhouse and clear coast weather toward Reeflight Mooring until those sites are recovered.
- Securing shelters now immediately adds visible braced shutter overlays to built colony structures for the protected day, clearing automatically after the protected night without extra save state.
- Caravan evenings now offer optional settler campfire stories beside the lantern camp, rotating deterministic Mira/Tobin/Ila road memories once per day with migration-safe repetition and no resource pressure.
- The three outer expedition sites now support optional renewable care actions after their field records are found, with thematic bounded rewards, concise feedback and independent migration-safe three-day cooldowns.
- Photo mode now includes compact zoom in, zoom out and reset composition controls with keyboard shortcuts, clamped runtime-only framing and exact restoration of gameplay zoom and center on exit.
- Relay fast-travel destination buttons now preview deterministic coming-night weather and the road beacon header correctly reflects the shuttle bay’s 30-minute travel time.
- Repeated frontier care now records migration-safe site-specific stewardship counts and unlocks once-only cosmetic commendation entries in the expedition journal without extra resource rewards.
- Settlers now rotate through deterministic walkable night-watch positions around the caravan camp in the evening, with interaction targets matching their rendered positions and no new save state.
- Decoration glows now react subtly to deterministic weather, brightening on aurora and stormglass nights and dimming through ember dust without extra per-frame allocations or save state.
- Photo mode now supports bounded directional framing pan controls with arrow keys, exact reset behavior and exact restoration of gameplay zoom/center on exit while keeping all composition state runtime-only.
- Relay phase calibration now turns deterministic coming-night weather into a low-pressure three-contact deduction puzzle with migration-safe once-per-day rewards.
- Sunspire, Rootvault and Reeflight caches now open through field-record deduction conditions instead of simple one-click recovery, while preserving existing loot and recovered-state behavior.
- The expedition archive now includes a scanner casebook with compact clue filtering for relay phases, outer-cache mechanisms and Emberroot weather pairing.
- Emberroot planting can now be paired with deterministic ember-dust weather for a bounded bonus harvest, with migration-safe state and no penalty for ordinary planting.
- Puzzle failures now escalate through bounded, non-punitive hints that point back to scanner casebook or field-record clue sources without consuming resources.
- Correctly calibrated relay phases now steady same-day sky scans for one bounded additional Circuit, with explicit pre-scan labels and scan feedback.
- Dust-paired Emberroot growth now shows subtle warm dust-static cues inside the Glowhouse before harvest while respecting reduced-motion mode.
- Locked outer-cache interactions now use concise clue-domain labels without replacing field-record deduction or changing recovery behavior.
- Lyra, Nova and Kael can now react in epilogue dialogue to calibrated relay phases, dust-paired Emberroot and carefully opened clue-locked caches.
- Lumenleaf watered during neon rain now keeps a migration-safe rain charge and yields one bounded bonus crop at harvest; scanner-casebook copy explains both crop weather pairings.
- Correct same-day relay calibration now shortens relay-guided travel by five minutes in addition to improving scanner reception.
- Locked clue-driven cache target rings now use a distinct cyan treatment, while openable targets retain the standard gold treatment.
- The scanner casebook now records a compact optional milestone when all current clue families are indexed.
- The expanded frontier now includes Glassline Signal Hive, Sporeloom Terraces and Tidewell Receiver expeditions, each with a field record, hidden cache and deterministic clue-driven opening condition.
- New expedition caches reward same-day relay calibration, local neon-rain reading and aurora/stormglass charged-sky knowledge without adding combat, penalties or persistent save fields.
- Scanner-casebook clues and compact locked-cache labels now cover all six outer logic caches, and casebook completion requires the full set.
- Glassline Signal Hive, Sporeloom Terraces and Tidewell Receiver now support renewable stewardship care with bounded Alloy, Lumenleaf or Circuit rewards, three-day cooldowns and deterministic journal commendations.
- Stewardship coverage now verifies all six outer care sites and keeps new-cache colony reactions regression-tested.
- Glassline Signal Hive, Sporeloom Terraces and Tidewell Receiver now have distinct hard-edged pixel-art silhouettes instead of reused station, greenhouse and listening-post art.
- New expedition art remains inside the static baked layer, preserving the existing renderer smoke budget.
- Signal Hive care now grants +1 bonus Alloy when the relay is correctly calibrated that day.
- Sporeloom care now grants +1 bonus Lumenleaf during local neon rain.
- Tidewell care now grants +1 bonus Circuit beneath local aurora or stormglass skies.
- Nearby interaction targets now show a compact live action prompt using the remapped interaction key, including active care-synergy bonuses.
- Outer-cache casebook clues now report whether their sign is currently open, closed or already recovered.
- Crop-pairing casebook clues now report whether Emberroot and Lumenleaf currently carry weather pairings.
- A stewardship casebook clue now summarizes active care bonuses, ready states and cooldowns for charted outer expeditions.
- Correctly timed Signal Hive, Sporeloom and Tidewell care now records independent frontier-triad signs in save version 22.
- Completing all three stewardship signs awards a one-time +25 XP frontier-triad recognition and permanent scanner-casebook entry.
- The stewardship casebook now distinguishes recorded and unrecorded triad signs, and Kael can react to the completed outer pattern.
- Signal Hive now glows violet more strongly while the relay is correctly calibrated that day.
- Sporeloom Terraces now glows green more strongly during local neon rain.
- Tidewell Receiver now glows cyan more strongly beneath local aurora or stormglass skies.
- Correct outer stewardship now refreshes each frontier sign, allowing completed triad networks to stay active through the current care cycle.
- Recently maintained triad sites now add small bounded dawn resources: Signal Hive alloy, Sporeloom Lumenleaf and Tidewell circuits.
- The scanner casebook now reports whether each frontier network link is active or dormant.
- Active frontier-network links now add a restrained medium glow at Signal Hive, Sporeloom and Tidewell even when their immediate weather or calibration bonus is not active.
- Sunspire, Rootvault and Reeflight stewardship now have their own correct-sign bonuses: first-light alloy, irrigation-sequence Glowseed and nighttime tide-flash circuits.
- Correct care at all three original outer sites now completes a separate outer triad once per save with +25 XP, a casebook entry and a Kael reaction; saves migrate to version 23.
- Once the outer triad is complete, freshly maintained Sunspire, Rootvault and Reeflight links now add bounded dawn Circuit, Lumenleaf and Glowseed production, with active or dormant network status shown in the scanner casebook.
- Sunspire, Rootvault and Reeflight now show distinct dim, maintained-network and strong logic-state glows in the world; maintained or strong expedition glows remain readable in daylight without weakening the renderer budget.
- Correct care at all six frontier sign sites inside the same in-game day now completes the optional Grand Frontier Pattern once per save with +50 XP, live casebook progress, a permanent completion clue and a Lyra reaction; saves migrate to version 24.
- Once both frontier triads are complete, the Sky Scanner planning board now forecasts deterministic six-sign Grand Frontier Pattern alignment nights within a 14-night horizon, distinguishing locked, tonight, tomorrow, later and completed states with compact route guidance.
- On scanned alignment days, the scanner casebook now adds a compact live six-sign checklist showing recorded, open, pending or missed states for first light, relay phase, irrigation memory and the three night signs without adding save state.
- Grand Frontier Pattern completion is now renewable on later alignment days: repeating all six correct signs in one day grants a bounded +15 XP renewal, migration-safe renewal counts appear in the scanner casebook, the planning board keeps forecasting renewal windows, the checklist becomes a renewal checklist and Lyra can react to the pattern holding again; saves migrate to version 25.
- Relay fast travel now supports frontier patrol routing: destination previews project charted care readiness and active correct signs to arrival time, compact sector buttons mark active signs with `!` or ready care with `+`, and post-travel feedback names available stewardship opportunities without changing cooldowns or rewards.
- Complete simultaneous triad networks now resonate at dawn: all three frontier links add +1 Circuit and all three outer links add +1 Glowseed, with active or dormant resonance states summarized in the scanner casebook while partial networks keep only their existing per-link production.
- Fully resonant frontier and outer triads now visibly synchronize their three expedition lights with a restrained shared pulse and small radius or intensity lift, while partial networks and dim unlinked sites remain unchanged.
- Keeping frontier and outer resonance active together now adds +1 Lumenleaf at dawn as full network resonance, separately from the existing per-triad Circuit and Glowseed rewards; the scanner casebook reports full resonance as active or dormant.
- The far Copper Expanse now includes the Dustglass Heliograph expedition: a distinct mirrorfield landmark whose clue-locked cache opens only when first light crosses local ember dust, with scanner-casebook state tracking and no changes to triad resonance rules.
- The Dustglass Heliograph now glows directly in the world only while its first-light ember-dust opening condition is true, making the correct window visible without changing cache or network rules.
- The deep Verdant Vault now includes the Bloomvault Seed Cipher expedition: its cache opens only while a dust-paired Emberroot nursery and rain-paired Lumenleaf bed both remain alive and unharvested, linking frontier exploration to crop-pairing logic without consuming either crop.
- After a same-day scan, the weather planning board now forecasts the next Dustglass Heliograph window within 14 mornings while its cache remains unfinished, using deterministic dunes ember-dust first-light logic.
- The Bloomvault Seed Cipher now glows directly in the world only while both required charged crops remain alive and unharvested, making the paired-crop state visible without changing cache or crop rules.
- Relay fast travel now includes clue-cache opportunities in patrol routing: charted unrecovered caches are projected to arrival time, compact sector buttons mark open cache signs with `*` when no care marker has priority, and post-travel feedback names them.
- The sector-map road-beacon header now includes the compact legend `!SIGN +CARE *CACHE`, clarifying patrol-routing markers without adding another HUD row.
- Renderer performance now uses native animation-frame pacing instead of a redundant Phaser FPS limiter, while weather particles scale by visible world area and water/ambient motes use deterministic sparse subsets; local production smoke reaches the full 90 frames in 1.5 seconds at 4.00 WebGL flushes/frame.
- Neon rain, ambient motes, ripples, relay pulses and interaction rings are now rendered through cached scrolling textures/sprites instead of hundreds of per-frame vector commands, while redundant campfire rectangles were removed in favor of the existing animated flame sprite.
- Production renderer smoke now medians three consecutive frame-production windows, samples peak dynamic effect commands every frame and enforces a 300-command budget; the rain-heavy baseline measures 87 peak commands at 4.00 WebGL flushes/frame while retaining full local 60 Hz frame production.
- HiDPI rendering now uses adaptive resolution: the sharper 1.25 backing-store cap remains while frame production is healthy, then makes a one-way fallback to 1.0 after sustained low FPS, reducing fill cost by 36% on constrained displays.
- Movement-triggered HUD repaints are now minimap-aware: collapsed/hidden/photo-mode HUDs ignore walking position entirely, expanded minimaps use coarser movement buckets, cutting measured walking repaint count from 19 to 5 per 2.5 seconds and HUD paint CPU time by 57% in the production baseline.
- Night lighting now culls static lights through a spatial index, batches bloom through one additive Blitter instead of a full-screen bloom target and redraws the half-resolution darkness mask only when camera, weather or quantized light state changes; measured stationary lighting CPU fell from 0.292 ms to 0.075 ms per frame in the production night probe.
- The full-screen HUD overlay now renders as a sparse continuous-UV mesh over only occupied canvas cells, including a radial vignette clamped to perceptible pixels; measured coverage is about 42% instead of 100%, while fast row-major cell merging keeps repaint CPU near the pre-mesh baseline.
- Interaction-target scans are now cached at pixel-scale movement and short time buckets, cutting measured scan time from 0.031 ms to 0.017 ms per moving frame and avoiding repeated temporary target-list allocation.
- Night-light bloom quads and scrolling darkness masks now reuse cached GPU state during camera pans: measured moving lighting CPU fell another 48% (0.298 ms to 0.154 ms per frame in the production probe), while renderer smoke now runs the heavier deterministic neon-rain night scenario.
- Additive bloom halos now use tighter quads that preserve the visible pixel-art glow while reducing measured additive quad coverage from about 190k to 128k world pixels (-33%) in the night probe; renderer smoke now guards that fill-area budget.
- Moving night lighting now updates on a shared 10 Hz pixel-ambience clock instead of invalidating masks for small per-frame motion, cutting measured shade redraws by about a third; fully invisible night clouds are culled, and HiDPI HUD bitmaps stay at logical resolution to reduce repeated texture-upload bandwidth by about two thirds.
- Typewriter message bodies and the top-bar clock now render as small dynamic text layers instead of forcing full-screen HUD bitmap repaints; a production long-message probe fell from 57 full-HUD repaints in 2.5 seconds to 4 structural repaints across 10 seconds, and renderer smoke guards the typewriter repaint budget.
- The minimap player diamond now renders as a tiny live overlay instead of forcing walking-position HUD bitmap repaints; structural HUD invalidates only for visible zone, weather and route-preview changes, with zero full-HUD repaints in the warmed same-sector moving production probe.
- Coastal water and shoreline sparkles now render through pooled texture-frame Bobs, cutting peak dynamic Graphics command-buffer entries in the deterministic coastal neon-rain smoke scene from 1,650 to 114 per frame (-93%); soft lighting masks are stamped at quarter resolution with correctly scaled margins.
- The Surveyor's Lodge is now enterable: chart table, telescope corner and a bunk to sleep in—every colony structure has an interior.
- The Maglev Station is now enterable: benches, timetable board, line console and an indoor sweep station.
- Frontier campfire stories: recovering strand expeditions adds their stories to the campfire rotation.
- New expedition: the Verdant Wall — a cross-regional synthesis lock on the new eastern shore, plus the eastern causeway ring road.
- Map expansion: 64 new columns east (+25% area) — the Copper Expanse and Saltstrand Flats now reach a full 320×256 tiles, 1.8× the original release.
- Engine: expedition art now bakes into small per-site textures (90%+ less GPU memory), unblocking eastward map expansion.
- Campfire stories for the deep-south caches.
- New expedition: the Pump House — a crew+time compound lock (Kael at first light) in the western deep south.
- Planning board advisory for the Counting House due-day windows.
- New expedition: the Counting House — a crew+calendar compound lock (Lyra + caravan due day) in the deep southern pans, with deep-south roads.
- Map expansion: 32 new rows south — the Saltstrand Flats extend into a deep southern reach (+14% area).
- Engine: the ground bake is now chunked into 2048px tiles, unblocking further map expansion beyond the GPU texture limit.
- Strand drift wreckage: four salvageable wrecks along the southern strand.
- Planning board advisory for the Caravaner's Rest dusk due-day windows.
- New expedition: the Caravaner's Rest — a time+calendar compound lock (dusk on a caravan due day) in the west strand.
- Settler arc second beats: every sixth supply delivery lands a deeper personal milestone (+40 XP).
- Post-completion depth: the overlook offers a weekly cartographer's review (+10 XP, rotating reflections) after frontier completion.
- Crew campfire stories: recruited crew join the evening rotation with their own road stories.
- Fixed: the auroral mirror now reads strand weather after the zone split.
- Crew strand affinities: Nova, Lyra, Kael and Jax have personal moments at the southern caches.
- Saltstrand Flats: the southern strand becomes the sixth zone—own palette, weather, critters, minimap identity and a fast-travel stop.
- Settler strand reactions: Mira, Tobin and Ila comment on the recovered southern caches in epilogue dialogue.
- Settler arc milestones: every third supply delivery triggers the settler's personal arc beat with doubled XP.
- The planning board forecasts auroral mirror windows up to 14 days ahead.
- The Auroral Mirror expedition: the first aurora lock—the charge cell drinks only the dancing sky. South-canopy roads close the southern loop.
- The Sunken Dome expedition: the first weather+inventory compound lock—neon-rain and a living glowseed in the pack.
- The Drainage Pans expedition: the southern strand's discovery chain—the beached buoy's cache charts the saltern pans.
- Strand roads south and the Beached Buoy expedition: a lock-free discovery cache in the dried shallows.
- The Southern Strand: the map grows southward—48 new rows of procedurally generated frontier where the Ion Coast shallows dry out.
- Gloamlamp Anchorage expedition: the first time+inventory compound lock—dusk light plus lumenleaf oil in the pack.
- Stormglass Spine expedition: the first stormglass lock—the charge vault opens only while the rarest weather is in the sky, with a 14-day planning-board forecast.
- Rigger's Roost expedition: the first crew+weather compound lock—coastal neon-rain plus Jax's hand on the winch.
- The maglev capsule now pauses at the siding platform in both directions once the stop is live.
- Scanner casebook frontier cache tally: recovered/charted counts across every expedition cache.
- Tuned Canopy Lattice expedition: the first calibration lock—the hollow opens only while the day's relay tuning holds.
- Duewater Bell expedition: the first weather+calendar compound lock—neon-rain on a caravan due day—with a 28-day intersection forecast on the planning board.
- Lanternfish Shoal and Sunken Galley expeditions: a second chain discovery in the southeast coast and the first three-reading sequence lock.
- Directional maglev ride labels: each platform names its destination in the interaction prompt.
- Siding platform visuals: plank deck and lamp posts along the track at the tithehouse, lit at night once the stop is live.
- Siding platform activation: recovering the tithehouse cache turns the siding into a working two-ended maglev stop, splitting the eastern line into hops.
- Weather planning board tidesap countdown: reports cure progress for the patience seal once the notice has been read.
- Frontier completion milestone: recovering every cache on the frontier awards +100 XP and the closing casebook entry (save v32).
- Tidesap Hollow expedition: first patience lock — the resin seal cures for three dawns after your first reading before it opens (save v31).
- Crew affinity moments: Jax at the dredger float, Kael at the switchtower and Lyra at the mirror crag now grant practice and unlock personal epilogue lines.
- Weather planning board forecasts sump light windows: scans the next 7 nights for neon-rain on the coast after dark.
- Dredger’s Float and Sump Light expeditions: first chain discovery (the float’s cache auto-charts the sump light) and first weather+time compound lock (neon-rain nights only).
- Bargemaster’s Reserve expedition: first deed lock — the reserve opens only after the player has paid a tithe at the siding tithehouse.
- Homestead Shrine expedition: first colony-progress lock — the coffer opens only once every caravan settler’s initial request is paid in full.
- Verdigris Tollgate expedition: first cost lock on the frontier — the scale reads two carried Alloy and keeps them as the toll when the strongbox pays out.
- Settings menu render quality control: Auto / Sharp / Fast backing-store policy, overriding or restoring the adaptive resolution fallback.
- Circuit rider milestone: recovering all seven rail-arc caches grants +50 XP once and a scanner casebook entry (save v30).
- New northern dunes expedition: Wainwright’s Rest — the first compound cache lock, requiring a caravan due day and fresh goods carried together.
- Weather planning board caravan drum advisory: due-day countdown for the milepost calendar lock.
- New western ruins expedition: Milepost Seven — the first calendar cache lock, opening only on the old caravan circuit's due days (every seventh day of the count from the third).
- Opening the Keeper’s Mark vault now grants Nova keeper practice and unlocks her personal epilogue line about her grandmother's vault combinations.
- New northern dunes expedition: the Keeper’s Mark — the first crew-based cache lock, opening only once Nova walks with the colony.
- New ruins expedition: the Glassline Switchtower — the first sequence lock, opened by reading the terminus slate before the switchkeeper's card (save v29).
- The recovered tithehouse now pays a daily renewable tithe: trade 1 Lumenleaf + 1 Glowseed for 2 Alloy + 1 Circuit (save v28).
- New dunes expedition: the Siding Tithehouse — the first inventory-based cache lock, opening only while you carry fresh Glowseed and Lumenleaf together.
- Settler epilogue rail reactions: Mira on timetables, Tobin on the first capsule ride, Ila on the last lamp at Eastreach.
- Crew epilogue reactions to the maglev arc: Kael and Jax on the powered line and first ride, Lyra on the moving-window viaduct cache, Kael on the frontier-spanning overlook.
- Weather planning board rail report: deterministic ember-dust drift warnings for the powered maglev line, plus jam reminders while the line is down.
- Scanner casebook now indexes the five maglev-arc expedition caches with their deduction logic and live open/closed/recovered status.
- New buildable colony facility: the Surveyor’s Lodge — charted caches reveal hints immediately, tier II shortens frontier care cooldowns, tier III adds bonus cache loot.
- New capstone expedition: the Cartographer’s Overlook on the eastern sea causeway — its survey cache opens only once you have charted the mirror crag, fossil pools, eastern halt and heliograph records.
- Two new far-southeast expeditions: the Fossil Tidepools (cache hidden until you chart Mirrorlight Crag) and Mirrorlight Crag (cache opens only at true midday).
- The maglev line now runs east through the colony edge into the dunes: ride the east platform to the new Eastreach Halt, whose lamp-keeper cache opens only at dusk.
- New ruins expedition: the Hollow Viaduct arches over the maglev line — its hidden inspection cache is revealed only by riding the capsule.
- Ember-dust dawns now jam the maglev line: freight stalls and rides take +10 minutes until you sweep the rail bed at the colony station.
- The powered maglev line now hauls terminus salvage: +1 Alloy on even mornings, plus +1 Circuit inspection crates on odd mornings with a tier III station.
- A maglev capsule now glides the powered line between the colony station and the terminus on a steady schedule.
- The dead Glassline rail is now visible in the world from the terminus to the colony station, and cyan glow lights wake along it at night once the station is built.
- The western maglev line is open: a buildable colony Maglev Station, the far ruins Maglev Terminus expedition with a line-powered cache lock, and a ride mechanic whose time and energy costs shrink at tier II (save v26).
- Ambient critters, campfire smoke/embers, condenser steam, footstep puffs and interaction sparks now render through pooled texture-frame particles, reducing coastal smoke dynamic Graphics commands further from 114 to 18 per frame and emptying the general colony `fx`/`glow` vector buffers in the moving production probe.
- Weather-dependent station opportunities: neon rain boosts water condensation, aurora nights visibly double sky-scan rewards and ember dust exposes extra salvage. Crew and settlers also react to neon rain, ember dust and aurora nights, and the Sky Scanner now reports deterministic next-night forecasts after scanning, expanding to discovered zones at tier II, with compact multi-zone cooldown labels in the action bar. A chalkboard planning station inside the scanner turns the same deterministic forecasts into concise preparation advice without requiring extra save state.
- Epilogue Ark restoration projects: the medbay permanently raises maximum energy, hydroponics adds bounded morning crop production, the fabricator improves foundry smelting by one Circuit, the signal archive adds one Circuit to every sky scan plus a second-night scanner forecast and the shuttle bay reduces relay-guided travel to 30 minutes; restored medbay/fabricator/hydroponics/signal-archive/shuttle-bay spaces also become Nova’s, Kael’s, Ila’s, Lyra’s and Jax’s daytime work stations.
- Optional completion reflection aboard the fully restored Ark: after every restoration project and decoration is complete, a non-required gangway scene acknowledges the finished ship and settlement, persists once witnessed and adds the “Home large enough” journal finale without ending post-game play.
- Remappable movement, interaction, quick-use and menu bindings with collision-safe defaults.
- English-only launch copy through a shared text pipeline, with recovery for older stored language settings.
- Adjustable HUD scale, independent music/effects mixing, reduced-motion controls, stronger objective-marker contrast and a unified professional pixel-art floating interface.
- Save versioning, migrations, backup recovery for interrupted writes and validated portable save-slot export/import with versioned filenames, progress confirmation and reversible overwrite backups.
- Visible release version metadata in the pause menu and development/performance-debug runtime.

### Performance

- Rebuilt rendering around texture atlases, baked static vector art, batched lighting, exact sprite culling and a 60 FPS frame cap.
- Reduced representative WebGL flush pressure from hundreds of flushes per frame to single digits in local profiling, guarded by an automated production renderer smoke budget.
- Compressed generated effect sheets as lossless WebP and split Phaser into a cacheable bundle chunk.
- Static pause/settings/archive overlays no longer repaint the full HUD texture every animation frame.

### Fixed

- Packaged desktop builds now serve generated effect assets instead of failing during startup.
- HUD panels are compact, collapsible and scaled to keep the whole game visible.
- Saves inside solid structures are relocated safely when restored.
- Shelter preparation now describes the same next-morning weather that determines its protection bonus.
- Re-reading station cooldowns now uses their station-specific positive feedback instead of denial feedback.

## [0.1.0] - 2026-12-08

### Added

- Initial playable five-chapter Neonstead prototype with the Ark story, recruitable crew, farming, construction, expeditions, caches and epilogue freeroam.
- Web build, Electron desktop shell, local save slots and compact canvas HUD.
