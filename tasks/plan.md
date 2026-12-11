# Implementation Plan: Neonstead complete-game roadmap

Source spec: [`docs/ROADMAP.md`](../docs/ROADMAP.md)

## Overview

The main five-chapter quest spine is already playable. The immediate plan is to stabilize the current build, make persistent state safe to evolve, and then close the largest narrative/systemic gap: the promised caravan and the living colony around the finished story.

## Architecture Decisions

- Keep gameplay state serializable in `src/systems/state.ts`; all new persistent fields must pass through explicit migration/restore logic.
- Keep world and NPC data declarative in `src/data`; scene code should render and synchronize state rather than own game rules.
- Implement the caravan as a small bounded NPC layer, not a general-purpose simulation framework.
- Preserve the performance budget: pooled sprites/graphics, exact culling, no unbounded per-frame allocations.
- Use vertical slices. Each task must leave the game playable and testable.

## Task List

### Phase 1: Foundation and truthful baseline

- [x] Task 1: Align design/tooling documentation with the implemented game
- [x] Task 2: Add versioned save migrations with regression coverage
- [x] Task 3: Add caravan state, data model and persistence foundation

### Checkpoint: Foundation

- [x] `npm test` passes
- [x] `npm run build` passes
- [x] Existing saves still load
- [x] New save fields survive save/load round-trips

### Phase 2: Visible caravan slice

- [x] Task 4: Render the caravan camp and settler NPCs after Chapter 2
- [x] Task 5: Add settler dialogue, interaction targeting and chapter-aware presence
- [x] Task 6: Add a small settler request or colony-comfort interaction

### Checkpoint: Living colony slice

- [x] Caravan appears only when story state says it arrived
- [x] At least three settlers persist and have distinct dialogue/interactions
- [x] Settler interactions do not break existing story objectives
- [x] `npm run ci` passes locally

### Phase 3: Story-complete polish

- [x] Task 7: Improve chapter completion messaging and epilogue guidance
- [x] Task 8: Add lightweight crew/settler schedule movement
- [x] Task 9: Expand interiors where they reinforce the living-colony loop

### Phase 4: Living colony depth

- [x] Task 10: Give recruited crew lightweight daily routines
- [x] Task 11: Make habitat capacity and colony comfort visible
- [x] Task 12: Add the Signal Relay interior

### Phase 5: Weather, resilience and economy depth

- [x] Task 13: Add the Sky Scanner interior and weather-charged scanning
- [x] Task 14: Harden saves against interrupted writes
- [x] Task 15: Add a second crop with a distinct colony use

### Phase 6: Economy and preparation depth

- [x] Task 16: Add a foundry conversion station for surplus alloy
- [x] Task 17: Add weather preparation choices with meaningful tradeoffs
- [x] Task 18: Add visible construction stages for colony projects

### Phase 7: Presentation and accessibility depth

- [x] Task 19: Add separate music and effects mixing controls
- [x] Task 20: Add scalable HUD text and colorblind-safe objective markers

### Phase 8: Living colony completion

- [x] Task 21: Complete all caravan settler request chains
- [x] Task 22: Add settler job and comfort renewable bonuses

### Phase 9: Epilogue restoration and access

- [x] Task 23: Add epilogue Ark restoration projects
- [x] Task 24: Add remappable core input bindings

### Phase 10: English copy and release readiness

- [x] Task 25: Add an English-ready text pipeline for the UI shell
- [x] Task 26: Move core gameplay guidance and feedback into the text pipeline
- [x] Task 27: Add release versioning, changelog and launch verification docs


### Checkpoint: Story-complete polish

- [x] Ending a chapter clearly states what changed in the colony
- [x] The epilogue suggests meaningful continuing activities
- [x] NPC movement is bounded and preserves 60 FPS
- [x] Full local CI and a manual gameplay pass complete

### Phase 11: Onboarding, launch hardening and regression confidence

- [x] Task 28: Reproduce and fix the desktop packaging matrix
- [x] Task 29: Replace static controls documentation with contextual onboarding hints
- [x] Task 30: Add chapter completion cards with colony unlock summaries
- [x] Task 31: Polish settler and crew English dialogue for the main loop
- [x] Task 32: Add an automated renderer performance smoke budget
- [x] Task 33: Add portable save export and import recovery
- [x] Task 34: Complete launch dependency and release automation hardening

### Phase 12: Weather readability and post-launch foundation

- [x] Task 35: Surface Sky Scanner weather forecasts
- [x] Task 36: Add multi-zone scanner forecasts at tier II
- [x] Task 37: Complete character reactions for ember dust
- [x] Task 38: Add relay-guided fast travel between discovered sectors

### Phase 13: Expedition knowledge and travel readability

- [x] Task 39: Add an expedition journal archive
- [x] Task 40: Add direct fast-travel destination selection
- [x] Task 41: Add ambient settler camp activity details

### Phase 14: Post-launch customization and replayability

- [x] Task 42: Add placeable colony decorations
- [x] Task 43: Archive living-colony milestones in the expedition journal
- [x] Task 44: Preserve completed chapter endings in the expedition journal
- [x] Task 45: Surface colony decoration progress in the epilogue objective
- [x] Task 46: Add contextual decoration placement guidance
- [x] Task 47: Add the Ark fabricator restoration project
- [x] Task 48: Add expedition journal entry filters
- [x] Task 49: Archive completed Ark restoration projects
- [x] Task 50: Give decoration placement distinct feedback
- [x] Task 51: Show journal filter entry counts
- [x] Task 52: Expand placeable colony decorations
- [x] Task 53: Archive a completed decoration square
- [x] Task 54: Let settlers react to meaningful decorations
- [x] Task 55: Make placed decorations inspectable memory objects
- [x] Task 56: Move crew work into restored Ark spaces
- [x] Task 57: Let Ila tend restored Ark hydroponics
- [x] Task 58: Archive a completed Ark restoration
- [x] Task 59: Let settlers react to Ark restoration

### Phase 15: Expanded frontier depth

- [x] Task 60: Expand the world map to the performance-safe frontier maximum
- [x] Task 61: Populate the new frontier with expedition sites and road loops
- [x] Task 62: Add light 3D depth to terrain, buildings and props
- [x] Task 63: Restore the Ark signal archive for Lyra
- [x] Task 64: Restore the Ark shuttle bay for Jax
- [x] Task 65: Add renewable settler supply requests
- [x] Task 66: Unlock decoration color variants through colony comfort
- [x] Task 67: Add a completion reflection aboard the restored Ark

### Phase 16: Epilogue mastery and colony expression

- [x] Task 68: Add a Sky Scanner weather planning board
- [x] Task 69: Give shelter preparation clear next-day consequences
- [x] Task 70: Add rare hybrid stormglass weather
- [x] Task 71: Add a compact colony photo mode
- [x] Task 72: Add a second wave of expressive colony decorations

### Phase 17: Frontier stewardship and shared stories

- [x] Task 73: Add scanner expedition routing advice
- [x] Task 74: Show secured shelter shutters in the colony
- [x] Task 75: Add settler campfire story evenings
- [x] Task 76: Add renewable frontier care opportunities
- [x] Task 77: Add photo-mode composition controls

### Phase 18: Route mastery and living frontier polish

- [x] Task 78: Add relay route weather previews
- [x] Task 79: Add frontier care commendations
- [x] Task 80: Rotate settler night-watch positions
- [x] Task 81: Make decoration lighting weather-reactive
- [x] Task 82: Add bounded photo-mode framing pan controls

### Phase 19: Light logic of the frontier

- [x] Task 83: Add relay phase calibration puzzles
- [x] Task 84: Add clue-driven expedition cache locks
- [x] Task 85: Add a scanner deduction casebook
- [x] Task 86: Add greenhouse seed pairing logic
- [x] Task 87: Add layered puzzle hint feedback

### Phase 20: Logic legibility and meaningful feedback

- [x] Task 88: Reward calibrated relay and scanner synergy
- [x] Task 89: Visualize dust-paired Emberroot growth
- [x] Task 90: Clarify outer cache lock states in labels
- [x] Task 91: Add colony reactions to solved logic mechanisms
- [x] Task 92: Align logic feedback docs and regression checks

### Phase 21: Weather-logic depth

- [x] Task 93: Add neon-rain Lumenleaf watering logic
- [x] Task 94: Reward calibrated relay route guidance
- [x] Task 95: Visualize cache lock readiness in target rings
- [x] Task 96: Add scanner casebook coverage milestone
- [x] Task 97: Complete weather-logic docs and CI verification

### Phase 22: Outer frontier expedition logic

- [x] Task 98: Add Glassline signal-hive expedition
- [x] Task 99: Add Verdant sporeloom expedition
- [x] Task 100: Add Ion tidewell expedition
- [x] Task 101: Extend casebook clues and cache labels
- [x] Task 102: Complete outer-expedition docs and CI verification

### Phase 23: Outer frontier stewardship

- [x] Task 103: Add Signal Hive repeater care
- [x] Task 104: Add Sporeloom growth care
- [x] Task 105: Add Tidewell lens care
- [x] Task 106: Extend stewardship reactions and coverage
- [x] Task 107: Complete outer-stewardship docs and CI verification

### Phase 24: Expedition visual identity

- [x] Task 108: Create unique Signal Hive pixel art
- [x] Task 109: Create unique Sporeloom pixel art
- [x] Task 110: Create unique Tidewell pixel art
- [x] Task 111: Verify expedition art and renderer budget
- [x] Task 112: Complete expedition-identity docs and CI verification

### Phase 25: Stewardship logic synergy

- [x] Task 113: Add calibrated Signal Hive care synergy
- [x] Task 114: Add neon-rain Sporeloom care synergy
- [x] Task 115: Add charged-sky Tidewell care synergy
- [x] Task 116: Clarify active stewardship synergy labels
- [x] Task 117: Complete stewardship-synergy docs and CI verification

### Phase 26: Casebook live signs

- [x] Task 118: Add live outer-cache sign states
- [x] Task 119: Add live crop-pairing states
- [x] Task 120: Add live stewardship synergy summary
- [x] Task 121: Verify casebook journal presentation
- [x] Task 122: Complete casebook-live-signs docs and CI verification

### Phase 27: Frontier triad mastery

- [x] Task 123: Record correct stewardship signs
- [x] Task 124: Recognize completed frontier triad
- [x] Task 125: Surface triad progress in casebook and dialogue
- [x] Task 126: Verify triad migration and gameplay flow
- [x] Task 127: Complete frontier-triad docs and CI verification

### Phase 28: Expedition signal lighting

- [x] Task 128: Add calibrated Signal Hive glow
- [x] Task 129: Add neon-rain Sporeloom glow
- [x] Task 130: Add charged-sky Tidewell glow
- [x] Task 131: Verify expedition lighting and renderer budget
- [x] Task 132: Complete expedition-lighting docs and CI verification

### Phase 29: Frontier network utility

- [x] Task 133: Refresh correct stewardship signs
- [x] Task 134: Add triad network dawn production
- [x] Task 135: Surface network links in casebook
- [x] Task 136: Verify network utility and renderer budget
- [x] Task 137: Complete frontier-network docs and CI verification

### Phase 30: Frontier network lighting

- [x] Task 138: Add maintained Signal Hive network glow
- [x] Task 139: Add maintained Sporeloom network glow
- [x] Task 140: Add maintained Tidewell network glow
- [x] Task 141: Verify network lighting and renderer budget
- [x] Task 142: Complete network-lighting docs and CI verification

### Phase 31: Outer triad mastery

- [x] Task 143: Add first-light Sunspire care synergy
- [x] Task 144: Add sequence Rootvault care synergy
- [x] Task 145: Add night Reeflight care synergy
- [x] Task 146: Record and complete outer triad signs
- [x] Task 147: Surface outer triad progress and complete CI verification

### Phase 32: Outer network utility

- [x] Task 148: Generalize triad network activation
- [x] Task 149: Add outer network dawn production
- [x] Task 150: Surface outer network links in casebook
- [x] Task 151: Verify outer network utility and renderer budget
- [x] Task 152: Complete outer-network docs and CI verification

### Phase 33: Outer network lighting

- [x] Task 153: Light first-light Sunspire conditions
- [x] Task 154: Light mastered Rootvault conditions
- [x] Task 155: Light night Reeflight conditions
- [x] Task 156: Verify outer lighting states and renderer budget
- [x] Task 157: Complete outer-lighting docs and CI verification

### Phase 34: Grand frontier pattern

- [x] Task 158: Record grand-pattern completion state
- [x] Task 159: Reward same-day six-sign mastery
- [x] Task 160: Surface grand-pattern progress in casebook
- [x] Task 161: Add grand-pattern crew reaction
- [x] Task 162: Complete grand-pattern verification and docs

### Phase 35: Grand-pattern forecasting

- [x] Task 163: Add deterministic six-sign alignment helper
- [x] Task 164: Surface alignment forecasts on the planning board
- [x] Task 165: Distinguish locked, complete and no-alignment states
- [x] Task 166: Verify grand-pattern forecasts in production UI
- [x] Task 167: Complete grand-pattern forecast docs and CI

### Phase 36: Alignment checklist

- [x] Task 168: Design same-day six-sign checklist states
- [x] Task 169: Surface the checklist in the scanner casebook
- [x] Task 170: Verify alignment checklist in production UI
- [x] Task 171: Complete alignment checklist docs and CI

### Phase 37: Grand-pattern renewal

- [x] Task 172: Record migration-safe grand-pattern renewals
- [x] Task 173: Reward later same-day pattern renewals
- [x] Task 174: Surface renewal progress in the scanner casebook
- [x] Task 175: Verify renewal behavior and complete docs/CI

### Phase 38: Frontier patrol routing

- [x] Task 176: Derive care states in route previews
- [x] Task 177: Add compact care markers to sector destinations
- [x] Task 178: Report patrol opportunities after travel
- [x] Task 179: Verify patrol routing and complete docs/CI

### Phase 39: Triad network resonance

- [x] Task 180: Derive frontier and outer network resonance
- [x] Task 181: Add bounded resonance dawn production
- [x] Task 182: Surface resonance states in the scanner casebook
- [x] Task 183: Verify network resonance and complete docs/CI

### Phase 40: Resonance glow

- [x] Task 184: Add synchronized resonance light modulation
- [x] Task 185: Verify resonance glow states and renderer budget
- [x] Task 186: Complete resonance glow docs and CI

### Phase 41: Full network resonance

- [x] Task 187: Derive full network resonance
- [x] Task 188: Add bounded full-network dawn production
- [x] Task 189: Surface full resonance in the scanner casebook
- [x] Task 190: Verify full resonance and complete docs/CI

### Phase 42: Dustglass Heliograph

- [x] Task 191: Add Dustglass Heliograph expedition content and art
- [x] Task 192: Implement first-light ember-dust cache logic
- [x] Task 193: Surface the heliograph clue in the scanner casebook
- [x] Task 194: Verify heliograph production rendering and complete docs/CI

### Phase 43: Heliograph signal glow

- [x] Task 195: Add conditional heliograph expedition glow
- [x] Task 196: Verify heliograph glow states and renderer budget
- [x] Task 197: Complete heliograph glow docs and CI

### Phase 44: Bloomvault Seed Cipher

- [x] Task 198: Add Bloomvault Seed Cipher expedition content and art
- [x] Task 199: Implement paired-crop cache logic
- [x] Task 200: Surface the bloomvault clue in the scanner casebook
- [x] Task 201: Verify bloomvault production rendering and complete docs/CI

### Phase 45: Dustglass window forecasting

- [x] Task 202: Derive deterministic Dustglass windows
- [x] Task 203: Surface Dustglass forecasts on the planning board
- [x] Task 204: Verify Dustglass forecasting and complete docs/CI

### Phase 46: Bloomvault paired-crop glow

- [x] Task 205: Add conditional bloomvault expedition glow
- [x] Task 206: Verify bloomvault glow states and renderer budget
- [x] Task 207: Complete bloomvault glow docs and CI

### Phase 47: Cache-aware patrol routing

- [x] Task 208: Derive open clue-cache opportunities by zone
- [x] Task 209: Project cache opportunities in route previews and travel feedback
- [x] Task 210: Add compact cache markers to sector destinations
- [x] Task 211: Verify cache-aware routing and complete docs/CI

### Phase 48: Route marker legend

- [x] Task 212: Add compact route marker legend
- [x] Task 213: Verify legend rendering and complete docs/CI

### Phase 49: Native frame pacing and effect batching

- [x] Task 214: Remove redundant frame pacing skips
- [x] Task 215: Scale and sparse-out dynamic effect particles
- [x] Task 216: Guard frame and effect budgets in renderer smoke

### Phase 50: Cached dynamic effect sprites

- [x] Task 217: Batch neon rain and ambient motes into scrolling textures
- [x] Task 218: Replace tessellated pulse rings with cached pixel sprites
- [x] Task 219: Remove redundant campfire vector flames and tighten renderer guards
- [x] Task 220: Verify cached effects production rendering and complete docs/CI

### Phase 51: Adaptive resolution and HUD repaint reduction

- [x] Task 221: Add sustained-low-FPS adaptive HiDPI resolution fallback
- [x] Task 222: Omit unnecessary walking position from HUD repaint keys
- [x] Task 223: Measure HUD repaint reduction and complete docs/CI

### Phase 52: Sparse HUD and night-lighting fill reduction

- [x] Task 224: Batch remaining weather particles and reduce overlay fill
- [x] Task 225: Sparse-render the full-screen HUD overlay without seams
- [x] Task 226: Restore a perceptual radial vignette with bounded coverage
- [x] Task 227: Batch bloom lights and cull static lights spatially
- [x] Task 228: Throttle static lighting mask redraws and cache interaction scans
- [x] Task 229: Reduce redundant HUD occupancy regions and accelerate cell merging
- [x] Task 230: Measure production CPU/coverage, verify screenshots and complete docs/CI

### Phase 53: Cached scrolling night lighting

- [x] Task 231: Cache batched bloom light state
- [x] Task 232: Reuse scrolling lighting masks during camera pans
- [x] Task 233: Coarsen moving-light invalidation without visible lag
- [x] Task 234: Cover lighting safety margins during camera pans
- [x] Task 235: Measure night-rain renderer smoke and complete docs/CI

### Phase 54: Tight additive bloom fill

- [x] Task 236: Measure additive bloom quad coverage in dense night lighting
- [x] Task 237: Tighten bloom frames without visible lighting regression
- [x] Task 238: Guard bloom fill area in renderer smoke and complete docs/CI

### Phase 55: Lighting ticks and HiDPI HUD bandwidth

- [x] Task 239: Coarsen ambient lighting invalidation without visible animation regression
- [x] Task 240: Cull effectively invisible night clouds
- [x] Task 241: Reduce HiDPI HUD texture upload bandwidth and complete docs/CI

### Phase 56: Dynamic HUD text layers

- [x] Task 242: Move typewriter text out of the full-screen HUD bitmap
- [x] Task 243: Move clock text out of the full-screen HUD bitmap
- [x] Task 244: Coarsen minimap and clock-driven structural HUD invalidation
- [x] Task 245: Guard typewriter repaint budgets and complete docs/CI

### Phase 57: Position-independent structural HUD

- [x] Task 246: Move the minimap player marker off the full-screen HUD bitmap
- [x] Task 247: Invalidate structural HUD only for visible zone/weather/route changes
- [x] Task 248: Guard walking repaint budgets and complete docs/CI

### Phase 58: Batched coastal effects and lower-resolution lighting

- [x] Task 249: Batch water and shoreline sparkles into pooled texture-frame Bobs
- [x] Task 250: Move renderer smoke coverage to the deterministic coastal neon-rain scene
- [x] Task 251: Stamp lighting at quarter resolution, verify screenshots and complete docs/CI

### Phase 59: Vector-free ambient particles

- [x] Task 252: Batch ambient critters into pooled atlas frames
- [x] Task 253: Reduce pooled-effect visibility and frame update overhead
- [x] Task 254: Batch camp, footstep and interaction particles, verify screenshots and complete docs/CI

### Phase 60: Maglev frontier expansion

- [x] Task 255: Buildable maglev station structure with tiered pixel art
- [x] Task 256: Maglev Terminus expedition with line-powered cache lock (save v26)
- [x] Task 257: Maglev ride mechanic with tier-scaled time and energy costs

### Phase 61: Visible maglev rail line

- [x] Task 258: Bake the dead Glassline rail into the ground texture with continuity tests
- [x] Task 259: Wake cyan glow lights along the powered line at night

### Phase 62: Maglev capsule

- [x] Task 260: Deterministic capsule schedule along the rail path with tests
- [x] Task 261: Render the capsule and glow only when the line is powered and on-screen

### Phase 63: Maglev freight logistics

- [x] Task 262: Haul bounded terminus salvage into dawn production with tier scaling

### Phase 64: Dust-jam line maintenance

- [x] Task 263: Jam maglev freight and rides behind ember-dust dawns (save v27)
- [x] Task 264: Sweep-the-line interaction to clear the jam

### Phase 65: Hollow Viaduct

- [x] Task 265: Hollow Viaduct expedition site with capsule-revealed cache lock
- [x] Task 266: Viaduct pixel art and unlock signal light

### Phase 66: Eastern line extension

- [x] Task 267: Extend the rail east through the flats into the dunes with continuity tests
- [x] Task 268: Eastreach Halt expedition with the dusk-locked cache
- [x] Task 269: Pairwise east ride logic and the full-line capsule schedule

### Phase 67: Twin frontier

- [x] Task 270: Fossil Tidepools with the cross-site cache chain behind Mirrorlight Crag
- [x] Task 271: Mirrorlight Crag with the midday mirror alignment cache

### Phase 68: Cartographer’s Overlook

- [x] Task 272: Capstone overlook expedition with the multi-site charted cache lock

### Phase 69: Surveyor’s Lodge

- [x] Task 273: Buildable lodge facility with cache-hint, cooldown and loot-bonus tier effects

### Checkpoint: Launch confidence

- [ ] Desktop packaging succeeds in Linux reproduction and GitHub matrix
- [x] New players can learn controls without the removed static instruction panel
- [x] Chapter completions explain unlocks and colony consequences
- [x] Renderer performance regressions fail locally before reaching GitHub
- [x] Saves can be moved between web/desktop installs without corrupting existing slots


## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Save format grows before migration discipline exists | High | Implement Task 2 before persisting settler state. |
| NPC routines hurt performance | Medium | Bounded NPC count, pooled sprites, schedule updates at low frequency. |
| Caravan scope expands into a full colony sim too early | Medium | First slice is visual presence plus dialogue plus one request only. |
| GitHub CI logs remain unavailable | Medium | Continue exact local reproduction; separate packaging diagnosis from gameplay PRs. |
| Roadmap docs drift again | Low | Update `docs/ROADMAP.md` whenever a milestone scope changes. |

## Open Questions

- Should the caravan settlers remain permanent colonists, or should some later join the Ark restoration crew?

## Language Decision

The first complete release is English-only. The runtime enforces English UI text and the settings no longer expose a language switch. Localization can return post-launch after the English copy stabilizes, but it is not a launch blocker.


## Frontier arc status (current)

The deduction-driven frontier layer is implemented and merged through R95:

- **Rail network**: buildable colony station, terminus, eastern line to Eastreach Halt, Hollow Viaduct, freight economy, dust-jam maintenance, visible capsule with a deterministic timetable, tithehouse siding reactivation (two-ended platform, hop rides, capsule dwells).
- **Deduction grid — complete**: every lock dimension pair is now represented across 30+ expedition caches: weather (neon-rain sump light, ember-dust heliograph, stormglass spine), time windows (dusk eastreach, gloaming, midday crag, first-light, dark hours), calendar (milepost due days, compound wainwright, weather+calendar duewater bell), inventory (tithehouse reading, tollgate cost, gloamlamp oil), colony progress (homestead shrine), deeds (bargemaster's reserve), sequence (switchtower two-reading, sunken galley three-reading), crew (keeper's mark, rigger's roost), cross-site (tidepools ledger, cartographer's overlook), chain discovery (dredger→sump, lanternshoal→galley), patience (tidesap hollow), calibration (canopy lattice), powered-line (terminus, viaduct).
- **Support systems**: scanner casebook with live open/closed signs and frontier cache tally, planning-board advisories for every forecastable lock (dustglass, drum, sump windows, rail jams, tidesap cure, duewater intersections, stormglass windows), circuit rider and frontier completion milestones, crew affinity moments.
- **Performance**: renderer at the local harness ceiling (90 frames/1.5s, 4.00 WebGL flushes), vector effects virtually eliminated, adaptive HiDPI with a player-facing quality override.

## Next epic candidates (unscheduled, in priority order)

1. **Map expansion eastward/northward** — the green wall fiction already foreshadows it. Requires: data-driven zone rectangles in `zoneAt`/`world.ts`, extended terrain generation rules beyond x256, road network extension, repositioned map edge artifacts. Largest user-requested item; multi-slice epic.
2. **Freeform decoration placement** — decoration instances with positions, a placement interaction mode, collision validation, save migration. Currently decorations are eight fixed-position singletons.
3. **Post-completion depth** — what changes after the frontier is fully read: renewable high-tier goals, reflection content, possibly prestige/New Game+.
4. **Interior expansion** — maglev station interior with a live timetable board, more enterable colony buildings.
5. **Settler arcs** — personal multi-step storylines for Mira, Tobin and Ila beyond the renewable supply loop.
