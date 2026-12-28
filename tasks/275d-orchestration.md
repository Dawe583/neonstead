# 2.75D complete conversion — orchestration graph

Worktree: `.worktrees/275d-complete` (branch `275d-complete`, forked from `main` @ `17fdb39`).

## Baseline evidence (2026-12-25)
- `npm test`: 70 files / 977 tests passed.
- `npm run build`: passed (601 kB app chunk + 1208 kB Phaser chunk).
- `npm run perf:smoke`: `90 frames, 4.33 flushes/frame, 204 visible objects, 3 HUD objects, 20 effect commands, 81696 bloom area, 0 typewriter repaints, 2 walking repaints`.

## Visual contract (2.75D)
Top-down pixel art stays readable; depth comes from baked, deterministic cues:
- Single consistent sun vector (`depth.ts:sunShadowOffset`) drives contact shadows, rim highlights and facade shading.
- Beveled parapets/cornices, roof overhang AO, wall plinth AO, floor/corner AO.
- Grounded elliptical contact shadows for props, actors, structures and expedition sites.
- Directional rim light + emissive bounce halos for lit windows, neon and expedition glow.
- Depth-sorted shadow casts; jump height scales shadow offset/blur/alpha.
- Static cues baked once (paint/cache), no per-frame vector tessellation, respect reduced-motion.

## Orchestration rules
- 40 distinct agent lanes; **one writer per path**, no shared files between concurrent agents.
- Agents may read anything, write only their owned paths, and must not run repo-wide gates (`npm test` full, `npm run build`, `npm run ci`, `npm run perf:smoke`) or git state-changing commands while peers write.
- New `src/scenes/d275/*` kit modules are standalone in wave 1; orchestrator wires them after verification.
- Route branches only on observed evidence; stop a lane after one targeted repair for the same failed check.
- Each wave ends with orchestrator-run `npm test`, `npm run build`, `npm run perf:smoke`, then a diff review.

## Lanes
| # | Lane | Owned paths | Dependencies |
|---|---|---|---|
| A1 | sun vector | `src/scenes/d275/sun.ts`, `sun.test.ts` | none |
| A2 | bevel primitives | `src/scenes/d275/bevel.ts`, `bevel.test.ts` | none |
| A3 | AO primitives | `src/scenes/d275/ao.ts`, `ao.test.ts` | none |
| A4 | shadow primitives | `src/scenes/d275/shadow.ts`, `shadow.test.ts` | none |
| A5 | rim + halo | `src/scenes/d275/rim.ts`, `rim.test.ts` | none |
| A6 | 2.75D palettes | `src/scenes/d275/palette.ts`, `palette.test.ts` | none |
| B1 | ground terrain | `src/scenes/ground.ts` | depth.ts/pixels.ts existing API |
| B2 | buildings | `src/scenes/buildings.ts` | existing API |
| B3 | world props | `src/scenes/art.ts` | existing API |
| B4 | depth helpers | `src/scenes/depth.ts`, `depth.test.ts` | none |
| B5 | paint primitives | `src/scenes/pixels.ts` | none |
| B6 | scenery culling | `src/scenes/sceneryVisibility.ts`, `.test.ts` | none |
| B7 | atlas | `src/scenes/atlas.ts`, `.test.ts` | none |
| B8 | wayfinding | `src/scenes/wayfinding.ts`, `.test.ts` | none |
| C1 | expedition sites | `src/scenes/expeditionArt.ts` | existing API |
| C2 | expedition lights | `src/scenes/expeditionLights.ts`, `.test.ts` | existing API |
| C3 | interiors | `src/scenes/interiorArt.ts`, `.test.ts` | existing API |
| C4 | shore survey | `src/scenes/shoreSurveyArt.ts`, `.test.ts` | existing API |
| C5 | night lighting | `src/scenes/lighting.ts`, `.test.ts` | existing API |
| C6 | lighting math | `src/scenes/lightingMath.ts`, `.test.ts` | none |
| C7 | effects math | `src/scenes/effectsMath.ts`, `.test.ts` | none |
| C8 | cached 2.75D effects | `src/scenes/d275/effects.ts`, `effects.test.ts` | none |
| D1 | main scene | `src/scenes/ColonyScene.ts`, `ColonyScene.test.ts` | existing API |
| D2 | actor sprites | `src/entities/sprites.ts`, `characters.test.ts` | existing API |
| D3 | pixel art helpers | `src/entities/pixelArt.ts` | none |
| D4 | portraits | `src/entities/portraits.ts` | none |
| D5 | HUD | `src/ui/HudScene.ts`, `hudLayout.ts`, `hudCells.ts`, `hud*.test.ts`, `hudSurface.test.ts` | existing API |
| D6 | title art | `src/ui/titleArt.ts`, `titleLayout.ts`, `title*.test.ts` | existing API |
| D7 | sector map + readout | `src/ui/sectorMap.ts`, `sectorMap.test.ts`, `fieldReadout.ts`, `fieldReadout.test.ts` | none |
| D8 | boot + HiDPI | `src/main.ts`, `src/canvas.css`, `src/systems/renderResolution.ts`, `.test.ts` | none |
| E1 | landmark bases | `src/scenes/d275/landmarkBases.ts`, `.test.ts` | none |
| E2 | prop shelf | `src/scenes/d275/propShelf.ts`, `.test.ts` | none |
| E3 | interior shelves | `src/scenes/d275/interiorShelves.ts`, `.test.ts` | none |
| E4 | rail depth | `src/scenes/d275/railDepth.ts`, `.test.ts` | none |
| E5 | weather depth | `src/scenes/d275/weatherDepth.ts`, `.test.ts` | none |
| E6 | invariant audit | `src/systems/d275Audit.ts`, `.test.ts` | none |
| E7 | visual check tool | `tools/d275-visual-check.mjs` | none |
| E8 | rendering spec | `docs/275d-rendering.md` | none |
| E9 | release docs | `CHANGELOG.md`, `README.md`, `docs/ROADMAP.md` | orchestrator, after integration |
| E10 | production visual QA | read-only screenshots/console | orchestrator, after integration |

## Wave log
| Wave | Lanes | Result | Evidence |
|---|---|---|---|
| 0 | discovery (3 explore agents), baseline | passed | 977 tests, 4.33 flushes |
| 1 | 4 parallel agents: B1 ground, B2 buildings, B3 art, C1 expeditionArt | running | subagent targets only |
| 1 | C3 interiors (orchestrator), B2 buildings (agent) | passed | interiorArt.test 17 tests, buildings.test 6 tests |
| 1 | foundation tests A1/A5/E2/E3/E4/E6 (orchestrator) | passed | d275 + d275Audit 11 files / 66 tests |
