# Neonstead UE5 companion · Ember Flats

**First playable goal:** Start beside the campfire, find the Field Habitat by its porch light, bring the condenser online, then hear the first reply at the relay. The player should know where to go without a map and be able to replay the sequence from the start. This is a short, standalone interpretation of [A Light in the Dust](../GAME_DESIGN.md), not a port of the whole colony RPG.

**Boundary:** Keep the existing Phaser game, Electron package, Vercel release, saves and [web roadmap](../ROADMAP.md) independent. Use [colony anchors](../../src/data/colony.ts) and [chapter text](../../src/data/story.ts) as references, not a shared runtime. No web dependencies, save migration, paid packs or engine install are part of the art handoff.

An automatic Vercel preview on a UE-only PR represents the **web branch**, never the Unreal study. Keep the private desktop package separate from the personal, non-commercial web deployment. If previews waste capacity, review [branch-specific suppression](https://vercel.com/docs/project-configuration/git-configuration) separately for dedicated prototype branches; leave main and web previews alone.

## Starting point · 12 December 2026

| Evidence | Status | What it establishes |
| --- | --- | --- |
| Main `320b9a4` | Web game only | No tracked Unreal project, map or UE assets. The web title illustration is not a playable 3D scene. |
| [PR #208](https://github.com/Dawe583/neonstead/pull/208) · [source at 6a2afb5](https://github.com/Dawe583/neonstead/tree/6a2afb5dacf50865947983ba7393f9104361ef3a/prototypes/ember-flats) | Open, not in this main snapshot | Blender generator, placement manifest recipe, static route and [UE handoff](https://github.com/Dawe583/neonstead/blob/6a2afb5dacf50865947983ba7393f9104361ef3a/prototypes/ember-flats/UE5.md). No GLBs are checked in. |
| Fresh Blender 4.3.2 export of #208 | Reproduced | 30 placements, 17 meshes, 22,500 unique / 26,644 placed triangles. Full GLB: 1,490,112 bytes. Five file checks and three static route checks passed. |
| Fresh Blender scene import | Smoke check only | Import finished with 30 objects / 17 meshes. This count cannot prove material links, orientation or loose pivots survived. |
| Unreal Editor, Play In Editor (PIE), packaged application | **Not verified** | No editor available for this baseline. A Blender preview, web build or geometric path check cannot close these gates. |

## Order and ownership

**U0 → U1 → U2 → U3 → U4 → U5 → U6.** U0–U1 are portable; U2 and later require a real UE environment. Treat each milestone as independently reviewable. Mark a gate complete only with the named evidence at a specific revision. If art changes, repeat U0–U2 before trusting later results.

### U0 · Rebuild from source — verified on #208

Paths through U1 are relative to `prototypes/ember-flats/` in the pinned source above. From an isolated checkout containing #208, use Blender 4.3.2 and Python 3.10+:

```sh
cd prototypes/ember-flats
blender -b --factory-startup --threads 2 --python-exit-code 1 -P tools/bake.py --
python3 -B tests/check.py
python3 -B tests/route.py
```

- [x] Rebuild the scene, placements, two palette maps and 17 loose GLBs from `tools/{bake,colony,forge,land}.py` into ignored `out/`. Use an empty output folder so stale modules cannot mask omissions.
- [x] Confirm the five structural checks and three route checks, including the failing campfire and lamp shortcuts. Keep the scene below 3 MiB and 60,000 placed triangles. These are interchange limits, not a frame-time estimate.

### U1 · Portable art handoff — next, depends on U0

- [ ] **First slice:** add `tests/reimport.py` and update `README.md`. Start an empty background Blender session, import the assembled scene, then import each module in isolation. Compare named placements and dimensions against `out/EmberFlats.json` within 0.1 cm; require origin pivots on the loose assets, matching local triangles and UVs, and correct colour/emissive links to the two 128 × 128 palettes.
- [ ] Prove the test can fail: shift a placement, swap a material connection and damage a loose module in disposable fixtures. Require nonzero exit with the affected name. Re-run U0 and the clean importer using an output path with spaces. Never clear an interactive Blender scene.
- [ ] **Separate export slice:** add `tools/package.py` and `tests/package.py`. Allowlist the full GLB, modules, manifest, maps, `Route.json`, handoff and provenance. Emit sorted SHA-256 checksums. Extract in a clean folder and run all checks there. Reject stale or missing modules and tampering; exclude working scenes, local paths, caches and preview metadata.

**Done:** a second person can unpack the private art kit and independently verify the scene and all modules. Label it “Blender / glTF assets”, not an Unreal build.

### U2 · Prove the import in Unreal — requires U1 and an editor

- [ ] Qualify the editor host before proposing any install. An M2 chip alone is not a pass. Confirm actual unified memory, macOS version and available storage against the chosen engine build. The [UE 5.9 development requirements](https://dev.epicgames.com/documentation/en-us/unreal-engine/macos-development-requirements-for-unreal-engine) list 16 GB minimum RAM and macOS Sonoma 14.5 or later; verify the toolchain separately for code builds. These are development requirements, not measured player requirements. If the host falls short, keep U2 open and retain the portable kit.
- [ ] Record the exact engine build, OS and importer settings. Create an isolated project outside the web checkout: proposed `NeonsteadStudy/NeonsteadStudy.uproject` and `Content/EmberFlats/Maps/L_EmberFlats.umap`. In an empty level, [import the full GLB as a scene](https://dev.epicgames.com/documentation/en-us/unreal-engine/importing-gltf-files-into-unreal-engine) into `/Game/EmberFlats/Study01`. Do not add a second copy from the loose kit.
- [ ] Reconcile all 30 placements to the manifest, documenting any importer-created wrappers. Align north to +X and east to +Y once at the common root. Check Warden height 186 cm, Habitat width 760 cm, Relay height 819 cm and anchor positions within 1 cm. Inspect the base/glow texture connections and palette seams.
- [ ] Reimport, save, reopen and compare the same anchors. In a separate scratch level place a loose Habitat and Waypost, checking pivots against their assembled counterparts.

**Done:** retain a sanitised import log, Outliner evidence and measured bounds. No missing textures, accidental duplicates or drift after reopen. A working import is not yet a playable build.

### U3 · Movement and camera — requires U2

- [ ] Under `/Game/EmberFlats/Player`, create `BP_Warden`, `IMC_Field` and `IA_Move`. Remove the static stand-in when the pawn spawns. Spawn at floor (−450, 0, 0) cm, capsule radius 42 cm, half-height 93 cm, centre 93 cm above floor. Use four-direction movement, keyboard and stick, with a dead zone and a reset-to-camp action.
- [ ] Use a fixed [orthographic Camera Actor](https://dev.epicgames.com/documentation/en-us/unreal-engine/orthographic-camera-in-unreal-engine) from the manifest: width 4,000 cm, pitch −33°, yaw −14°. Protect the 16:9 composition at 16:10 and ultrawide. Block the rim, architecture, campfire and individual posts, not the gaps between posts.
- [ ] In PIE, walk the 12-point, 37.78 m route in `Route.json` in both directions. Its diagonal segments are a geometric reference: verify playable four-direction turns separately. Check the campfire blocks entry and the northern detour preserves visor visibility past the lamp. Pause, release input, resume and reset.

**Done:** one possessed Warden, no clipping, stuck movement, falls or lost camera. Record a complete run per supported input. Touch is a separate device gate, not implied by gamepad support.

### U4 · A readable settlement — requires U3

- [ ] In `L_EmberFlats` and `/Game/EmberFlats/Materials/M_Enamel`, separate the amber entrance and hearth from the cool condenser columns. Start with fixed exposure, one sun and a skylight. Keep the relay silhouette distinct from the ridge. Add dust and moving lamps only after a still view reads clearly.
- [ ] Capture camp, steps, condenser and relay on the walk at 1280 × 720 and 1920 × 1080. Repeat with motion effects off. If the Warden disappears, move the obstruction or fade the foreground rather than making a brighter HUD.

**Done:** a reviewer can point out the Warden and next destination at each stop with effects disabled; no clipped tip, unreadable sign, flashing cue or colour-only objective.

### U5 · Onboarding and first contact — requires U3 and U4

- [ ] Add `/Game/EmberFlats/Field/BP_FieldSequence`, `BP_FieldContact`, `IA_Interact` and `UI/WBP_FieldPrompt`. Begin with a movement hint at camp; retire it on first movement. Show just the nearest reachable action within 95 cm of its **contact**, not the building origin.
- [ ] Use a session-only sequence: light the Habitat → start the water flow → answer the Relay. Give each action a visible change and text confirmation. Use the existing chapter-one reply, then offer replay or exit. No recruitment, inventory grind or writes to web slots in this slice.
- [ ] Exercise early relay access, leaving range, blocked sight, a held button, switching devices, pause/resume, muted audio and replay. Early access explains the prerequisite; repeating a completed action never advances another step.

**Done:** a new player reaches the first reply unaided. Two consecutive runs start clean and produce exactly one reply each. Record the route in PIE and repeat in standalone mode.

### U6 · Performance, packaging and private handoff — requires U5

- [ ] Set the game default map in `Config/DefaultEngine.ini`. [Build, cook, stage and package](https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project) a Development build for one declared desktop target. Launch offline outside the project with neither Blender sources nor the editor open. Verify materials, prompts, replay, quit and relaunch.
- [ ] [Profile frame time](https://dev.epicgames.com/documentation/en-us/unreal-engine/introduction-to-performance-profiling-and-configuration-in-unreal-engine) on the target machine, initially a MacBook Air M2 if available. Record OS, memory, resolution, quality, cold-start time, peak memory and package size. After warm-up, sample three 60-second routes and a ten-minute repeat for thermal slowdown. Proposed 1280 × 720 target: p95 ≤ 16.7 ms; a p95 ≤ 33.3 ms fallback must be labelled 30 fps. Report p99 and investigate hitches over 100 ms.
- [ ] If over budget, isolate lights, shadows and particles one change at a time; repeat U4 and the same profile. Package a private candidate only after the clean-launch test. Include build ID, checksum, controls, test results and known limits, separately from the U1 art archive.

**Done:** a second machine on the declared platform launches the exact package, completes and replays the loop, and meets the stated performance tier. A different platform, signing, public distribution and a full game migration each need their own decision. No web deployment follows from this milestone.

## Evidence to retain per run

Record revision, art checksum, tool/engine version, environment, commands or input sequence, expected versus observed result and a pass/fail/not-run verdict. Attach sanitised screenshots or traces privately. Distinguish Blender render, editor viewport, PIE and packaged footage in every caption. Leave an untested gate open rather than inferring success from a previous one.
