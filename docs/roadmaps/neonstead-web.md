# Neonstead web · from the west road to the last campfire

**Planning baseline:** [main at 320b9a4](https://github.com/Dawe583/neonstead/commit/320b9a4ba60191a1c1625caf6746257092b0f82a), [Ember Flats #207](https://github.com/Dawe583/neonstead/pull/207). **Scope:** the existing Phaser game in a browser. This plan complements the [production history](../ROADMAP.md) and [release checklist](../RELEASE.md). It neither replaces pixel art with a 3D demo nor depends on the desktop installer, an account or a new save format.

**Release goal:** a first-time player can start on a phone or laptop, find Kael, put up the first shelter, come back to the same colony, finish the Ark story and choose a worthwhile expedition afterwards. The same rules, cost, feedback and progress apply to touch and keyboard. Opening a responsive title screen is not the same as completing this journey.

## Where the game actually stands

| Area | Present in source at the baseline | What still needs work |
| --- | --- | --- |
| Opening | Responsive panorama, Continue summary, hit-box resize fix, camp silhouette, objective glyphs and a paged field reader. | Movement reads only keyboard state. The guide paints the action label but registers no click there. |
| Frontier | Five chapters plus epilogue, crew training, caravan, weather, restoration, interiors, graveyard fleet. The world is 320 × 256 tiles, with six zone keys and 83 entries in `SITES`. | Discovery at this density. The sector counter still says “/ 05”; the README’s five landmarks are not the current site registry. |
| Saves | Schema 42, backup reads, three manual slots, portable export/import and lifecycle autosave hooks. | Both `save` and `saveSlot` swallow storage errors. Failure must not look like success. |
| Delivery | Package and lockfile 0.4.0, Vite, service worker, Vitest and a Chromium performance smoke. | README still says 0.2.0. The prose performance limits disagree with the executable ones. A local pass says nothing about a particular public deployment. |

This table is a code audit, not a claim that the following gates passed. Count from `src/data/world.ts`, `src/data/expedition.ts` and `src/systems/state.ts` when revising it. **Keep the existing story playable after every change.** Use a separate reviewable change for each outcome. Do not make a new map or new quest a prerequisite for fixing input.

## Delivery order

| ID | Priority · status at baseline | Depends on | Player-visible exit |
| --- | --- | --- | --- |
| W1 | P0 · ready first | #207 | Walk, stop and recruit without a hardware keyboard. |
| W2 | P0 · planned | W1 controls and coordinate model | Read and operate menus in portrait and landscape, including with keys alone. |
| W3 | P0 · independent | Existing storage and migration tests | Know whether a save succeeded; recover without losing a healthy slot. |
| W4 | P1 · planned | W1, W2 | Finish the first shelter and plan a route without guessing at symbols or gates. |
| W5 | P1 · planned | W3, W4 | Follow all five chapters and return from the Ark to an understandable endgame. |
| W6 | P1 · planned | W2, W4; profile before adding art | Recognize the settlement, people and paths in every lighting condition. |
| W7 | P0 · release gate | W1–W6; collect baselines from day one | Repeatable, fast, recoverable web build with evidence for the advertised devices. |

**Status vocabulary:** ready = specified, not implemented; in review = branch plus evidence; integrated = merged SHA verified; released = the intended served build verified. If a browser, device or host cannot be checked, mark that row **unverified**. Do not silently downgrade a gate or mark the entire milestone done for a partial slice.

## W1 · Make the first expedition playable without keys

**Decision:** use a short drag on unobstructed ground to steer, not a permanently docked D-pad over the journal or tap-to-autopath through unknown terrain. Keep the existing collision, speed, door, discovery, interaction and save logic. A click on a prompt must work with a mouse too.

1. **Make the action real.** In `src/ui/HudScene.ts` use the displayed action bounds for hit testing, show the configured binding for keyboard players and route activation through `ColonyScene.perform()`. Make the action distinct from the Field Guide close button. Resolve a nearby door, interior exit or station as well as a world target using `src/systems/interiors.ts` and `src/data/interiors.ts`. If the target changes between press and release, cancel rather than spending on a different action.
2. **Add steering.** Put single-contact ownership, a CSS-pixel dead zone and direction math in a small testable helper beside `src/systems/input.ts`. Ignore taps and secondary contacts; reserve HUD buttons, cards and open menus. Feed the direction into the existing normalized movement in `src/scenes/ColonyScene.ts`; never write directly to player coordinates. A small transient touch cue should not invalidate the entire HUD texture on every move.
3. **Reset safely.** Release/cancel, blur, hidden tab, resize, modal/photo entry, scene shutdown, room swap and restart must clear the gesture. Do not let a drag ending over a button activate it. Keep keyboard fallback, rebinding and reduced motion. Update the move/interact hint in `src/systems/hints.ts` and `src/systems/i18n.ts`, and document verified controls in `README.md`.
4. **Prove it.** Add pure cases for ownership, jitter, diagonals, reset, pointer-to-HUD conversion and prompt bounds. Exercise the built game with touch events, not direct writes to the state. From a fresh profile: start → dismiss the first journal → walk west → release → tap Recruit Kael → check one recruitment and the next objective → reload → Continue. Pause mid-drag, rotate mid-drag and drag across a button; no drift or accidental activation. Repeat using WASD and a remapped interaction key. Verify an interior round trip and distinguish tests run on emulation from physical touch.

**First review cut:** land action and steering together if both pass the fresh-start journey. If split, label the first cut “action only”; do not advertise touch play until both pass. No schema or progression changes.

## W2 · Make small-screen commands and focus dependable

- **Field first.** Extract compact layout decisions from `src/ui/HudScene.ts` into `src/ui/hudLayout.ts` and `src/ui/fieldReadout.ts`. On narrow screens prefer one expanded panel over stacking tiny cards. Keep the Warden and objective direction visible. Reserve safe insets from `src/canvas.css`; render and hit-test the same bounds after device scale or orientation changes.
- **Pause and dossiers.** Reflow Pause, Settings, Saves, Journal, Crew skills and Colony plans into readable pages on short screens. A player can always find Resume/Back and the next page. Use 44 CSS px as the target height for primary touch actions, at least 12 CSS px for reading text, with no overlapping tap areas.
- **Access.** Make Tab/Shift+Tab order match visible controls; expose focus on collapsed headers, skip disabled actions, return focus when closing a dossier and avoid two actions for one key. Provide named equivalents for essential canvas controls and a restrained status announcement for objective/save changes in `index.html` / `src/main.ts`. Never announce the clock on every tick.
- **Exit tests:** extend `src/ui/hudLayout.test.ts`, `src/ui/fieldReadout.test.ts` and `src/ui/titleLayout.test.ts`. Run the matrix below with the longest field log, populated save slots and a full crew. Rebind → reload → use → reset; open/close every dossier by keyboard. Check actual spoken labels on a screen reader before claiming screen-reader support.

## W3 · Protect the colony when storage fails

- In `src/systems/state.ts` return explicit write outcomes from autosave and slot writes. In `src/scenes/ColonyScene.ts` and `src/ui/HudScene.ts` show a persistent, non-spamming unsaved indicator and a retry path; never report success, clear the session or replace an older healthy save on a failed operation. Surface backup recovery and its age where available.
- Use `src/systems/saveFiles.ts` and the existing import flow. Validate first, preview day/chapter and destination, then confirm overwrite; allow export of current progress even when storage is unavailable. Use synthetic fixtures only. Do not send player data off-device.
- **Exit tests:** in `src/systems/state.test.ts` / `src/systems/saveFiles.test.ts` cover denied storage, quota failure at backup and primary writes, corrupt primary with valid backup, both invalid, unversioned/previous/current/future versions, cancelled overwrite and portable round-trip. Browser: reload after recovery; verify story, inventory, crew, position, flags, and unrelated slots. A new persistent field requires a keyed migration, old-save fixture and backwards-impact notes in the same change.

## W4 · From the first salvage run to a readable frontier

1. **First shelter:** trace `objective`, `currentTarget` and `interact` in `src/systems/state.ts` against `src/data/colony.ts` and `src/data/story.ts`. At each step show one clear action, missing materials or energy and the nearest useful next stop. Check Kael → salvage → Field Habitat → Nova → water, including an exhausted Warden and a depleted nearby wreck.
2. **Sector map:** derive totals from `ZONES` rather than a fixed denominator. In `src/ui/HudScene.ts`, `src/scenes/wayfinding.ts` and `src/systems/journal.ts` distinguish discovered zone, recovered field record and opened cache. Pair every color with a shape and a readable legend. Reflow all destination buttons and the weather/care preview before adding new markers.
3. **Trip planning:** make the same outstanding lock and next opportunity visible in the journal and at the site; start with the Longboat chart, Fogwhistle and Mirrorbell in `src/data/expedition.ts`. Do not reveal undiscovered reward text or change the calendar rules.
4. **Exit tests:** fixtures for first day, all six zones, full map, previously loaded save and the last unrecovered hull. Check no marker is underneath a panel, each route leads to a reachable tile and repeated recovery cannot pay twice. Test one weather/crew wait through rest and a successful return trip; capture both blocked and ready states.

## W5 · Prove the story and give the epilogue a useful return point

- Build a deterministic journey suite alongside `src/systems/state.test.ts`: use real interactions and chapter transitions, not assignment of end flags. Verify each chapter card names what changed, recruitment persists, the caravan has a home, the required sample can be grown, and Ark boarding returns correctly to free play. Test rest, scarce resources, alternate ordering and reload at each boundary.
- Add a small next-stop entry to the existing journal in `src/systems/journal.ts`. Derive it from outstanding Ark projects, caravan needs and exploration records; prioritize one actionable choice rather than another checklist. Reuse crew voices in `src/data/caravan.ts` and existing completion flags. If nothing remains, offer a quiet campfire return rather than an impossible objective.
- **Exit tests:** a clean playthrough and a migrated late save both reach the same ending. A completed fleet is acknowledged once; repeatable care abides by cooldowns. No lost reward, endless prompt, soft lock or forced new game. Record each chapter transition and at least one post-Ark expedition.

## W6 · Carry the Ember Flats identity through the world

- In `src/scenes/buildings.ts`, `src/scenes/ground.ts`, `src/scenes/interiorArt.ts` and `src/scenes/expeditionArt.ts`, repeat recognizable details from the title: the lantern, canvas roof and west road. A finished shelter, staffed workshop and storm-braced home should read differently by silhouette, not merely tint. Stage first at the shelter and one interior; expand only after measuring.
- In `src/scenes/lighting.ts`, `src/scenes/lightingMath.ts`, `src/scenes/effectsMath.ts` and `src/scenes/wayfinding.ts`, check dusk, midnight, rain, dust and stormglass. Keep actor feet, door threshold and objective glyph legible. Retain reduced-motion alternatives to flashes, pulses and camera zoom; sound cues in `src/systems/audio.ts` must not be the only feedback. Use existing pooled, culled or baked art before adding per-frame effects.
- **Exit tests:** compare fixed-camera before/after captures for camp, a crowded colony, interior and fleet site at day/night, plus normal/reduced motion and mute. Run depth, lighting, atlas and wayfinding tests and W7’s perf gate. Reject decorative changes that obscure interaction, change collision or make a critical route color-only.

## W7 · Web release evidence, not just a successful build

**Repeat for each candidate from a clean checkout** (Node 22.12+; Chromium available via PATH or `NEONSTEAD_BROWSER`):

```sh
npm run ci
npm run preview -- --host 127.0.0.1
```

The wrapper in `tools/ci-local.sh` checks ignored artifacts, installs the lockfile with scripts disabled, runs Vitest, audits production dependencies, type-checks/builds and runs `npm run perf:smoke`. For a narrow iteration use `npm test -- src/ui src/systems/input.test.ts src/systems/interiors.test.ts`, then `npm run build` and the smoke. Serve **dist**, not only the dev server. Use `?perf=1` for instrumentation, then repeat the key journey without that flag. Never lower a threshold to clear a failing run.

| Evidence | Acceptance |
| --- | --- |
| Layout | 320×568, 390×844, 568×320, 844×390, 1024×648, 1280×720 and 1920×1080; HUD 80/100/120%; render ratios 1 and 1.25. Verify targets after resize and orientation changes, not just static screenshots. |
| Interaction | Fresh and returning profiles; keyboard, mouse, touch emulation and a real touch device before advertising phone support. Check Chromium and WebKit separately. Record any missing device/browser explicitly. |
| Perf | `tools/perf-smoke.mjs` is authoritative: ≥75 frames in its sample, ≤10 flushes/frame, ≤280 visible world objects, ≤30 visible HUD objects, ≤300 effect commands, ≤150,000 bloom area, ≤8 typewriter and ≤2 walking repaints. Compare baseline and candidate on the same host/browser. Report proxy numbers, not a promised device FPS. |
| Offline and update | In `public/sw.js` scope cleanup to Neonstead caches, keep a known-good shell when a navigation fails, and avoid mixing old HTML with missing assets. Test first online load, warm reload, offline restart, interrupted update and a successful upgrade with a save. Never clear unrelated origin data. |
| Release | Align README version/counts, `docs/RELEASE.md` thresholds and `CHANGELOG.md` with the tested build. Record SHA, browser and device, commands, results, open risks and evidence links. Keep automated checks, manual tests, merge status and served version separate. |

**Preview policy proposal only.** A 24-hour sample across three projects showed 41 non-production READY deployments, including a Phaser build on the [UE-only PR #208](https://github.com/Dawe583/neonstead/pull/208). This is not a quota counter. Consider [branch-scoped preview suppression](https://vercel.com/docs/project-configuration/git-configuration) only on isolated UE-only branches. Preserve main, mixed changes and normal web PR previews. Test branch matching before any approved configuration change. Keep [Hobby](https://vercel.com/docs/plans/hobby) hosting personal and non-commercial per the [terms](https://vercel.com/legal/terms); review hosting separately before any storefront or commercial distribution. No settings change, upgrade or payment is part of this plan.

**Release hold:** any lost save, blocked story step, stuck input, inaccessible primary action, unresolved functional regression or unexplained budget failure. Compare an identical baseline if the runner is slow. Record the failure even if it predates the change. Batch reviewed changes to conserve preview quota; no repeated pushes to force hosting, manual deployment, publication or tag. Rollback must retain readable player saves and the last known-good web assets.
