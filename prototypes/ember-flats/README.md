# Ember Flats · A Light in the Dust

An independent 2.5D look-development kit for **Neonstead**. Keep the four-direction colony game readable while replacing flat scenery with actual geometry, a fixed orthographic view and pockets of warm light. This is a static 3D scene, **not** a new executable, gameplay capture, packaged UE5 project or engine migration. It neither reads nor writes game saves. The Phaser and Electron entry points do not import anything here.

## Open the kit

After generating the package from source, or extracting it locally, use Blender → **File → Import → glTF 2.0** and choose `out/EmberFlats.glb`. Switch to Material Preview and frame all objects. For Unreal Engine 5 follow [UE5.md](UE5.md). This repository ships only the generator and checks, not the binaries. The editable shapes, colours, placements and studio rig are in the four source files under `tools/`; the kit does not require external texture packs.

| File | Purpose |
| --- | --- |
| `out/EmberFlats.glb` | Portable full set; 17 unique meshes, 30 placed objects, one PBR material and both 128 × 128 atlases embedded. |
| `out/Modules/*.glb` | The same 17 modules at their own pivots. Import the scene **or** the single modules, not both. |
| `out/EmberFlats.json` | Measured bounds, node/module names, centimetre coordinates, camera and GLB hash. |
| `out/T_Flats_Color.png`, `out/T_Flats_Glow.png` | Standalone copies of the embedded maps. Needed for verification, not to open the GLB. |
| `Route.json` | Proposed floor path from the Warden to the three chapter-one buildings. Static geometry checks only. |
| `Preview.png` | When provided, a first-pass **Blender** study, 960 × 540 at 5 samples. Its grain, stage and lighting are not baked into the GLB and do not show UE5 graphics. |

## Rebuild locally

From this directory, with Blender 4.3.2 and Python 3.10+; no npm, pip or external model downloads:

```sh
blender -b --factory-startup --threads 2 --python-exit-code 1 -P tools/bake.py --
python3 -B tests/check.py
python3 -B tests/route.py
blender -b --factory-startup --threads 2 --disable-autoexec --python-exit-code 1 -P tests/reimport.py --
```

On macOS, if Blender is installed in Applications, replace `blender` with `/Applications/Blender.app/Contents/MacOS/Blender`. To render the camera as well as exporting the scene, append `--render --width 960 --samples 5` **after** the final `--` in the `tools/bake.py` command. A higher sample count is slower. Only the bake writes to the ignored `out/` directory, replacing same-named generated files. Work on a copy of the generated `.blend` if you want to keep edits.

For a separate output directory, append `--out "Field kit"` to the bake command, `"Field kit"` to the Python checks and `"Field kit"` after the final `--` in the reimport command. Use only a trusted, locally generated kit. The importer refuses to reset an interactive Blender scene.

To test the check itself, run `python3 -B tests/test_reimport.py` from this directory. It starts Blender on temporary copies, including a path with spaces. Set `BLENDER` to the executable if it is not on PATH, for example:

```sh
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender python3 -B tests/test_reimport.py
```

- `tools/forge.py`: geometry, UV swatches and both PNG palettes. One shared, opaque enamel material.
- `tools/colony.py`: the Warden, pressure hull, water columns, dish and chapter-one props. The tile anchors use the same positions as [colony.ts](https://github.com/Dawe583/neonstead/blob/38bce3197cc3d3455874d3771653b207ee039c24/src/data/colony.ts).
- `tools/land.py`: deterministic mesa, track, stone strata, crystals and plants. Meshes for trees and wayposts are reused across placements.
- `tools/bake.py`: portable assembly, loose props, dimensions, optional Blender lighting and fixed camera. The Blender source can be regenerated locally. Keep working .blend files and studio renders out of version control; Blender can embed absolute file paths in both.

## Private handoff · Blender / glTF assets

**Producer.** From a clean, trusted checkout, bake as above, then run:

```sh
python3 -B tools/package.py pack "Ember Flats.zip"
```

For another bake directory, append `--out "Field kit"`. Set `BLENDER` to an absolute executable path if needed. The command compares all 21 portable files with a fresh Blender bake, then checks the ZIP in an empty temporary directory before writing it. A stale module, edited asset or failed check stops the handoff. Keep local edits elsewhere; rebuild from source instead of overwriting them.

**Recipient.** Use the same trusted source revision and tools. Get the printed ZIP SHA-256 separately from the producer. Replace `DIGEST` below with its 64 hex characters; do not calculate the expected value from the received ZIP.

```sh
python3 -B tools/package.py unpack "Ember Flats.zip" "Verified kit" --sha256 DIGEST
```

Both commands require a new destination. The recipient checks the external digest, file list, ZIP metadata and sorted `SHA256SUMS`, then reruns the five file checks, three route checks and 18 Blender imports on the extracted data. Only the trusted checkout supplies test scripts. Open `Verified kit/out/EmberFlats.glb` after success. To exercise broken handoffs on temporary copies, run `python3 -B tests/package.py` after baking.

The archive contains just the scene, 17 loose GLBs, two palettes, placement manifest, `Route.json`, `UE5.md`, `PROVENANCE.md` and `SHA256SUMS`. Fixed timestamps, paths, permissions and uncompressed ZIP entries give identical bytes for identical inputs. The ZIP is **not encrypted or signed**. Keep it private; do not commit, publish or re-zip it. No working scene, preview, log, executable or local folder name is part of the kit.

## Scope of verification

The reference build contains **22,500 unique / 26,644 placed triangles**, 1,490,112 bytes in the scene GLB. The GLB is the portable interchange asset; Blender stage, camera and lights are deliberately outside it. Run the tests on the exported files rather than relying on these reference numbers:

- `check.py` reads GLB chunks and accessors independently of Blender. It checks the expected named anchors, measured bounds, triangle area, normals, winding, per-face UV swatches, embedded PNGs, size budget, camera angles and bit-equivalence to each loose prop's geometry.
- `route.py` checks the projected scene bounds and a continuous swept path against conservative triangle boxes. It includes a failing shortcut past a lamp and a route into the fire as negative controls. It does **not** implement Unreal collisions, animation, interaction or AI.
- `reimport.py` starts with an empty Blender scene for each of the 18 GLBs. It verifies the 30 assembled placements, dimensions and 17 loose pivots within 0.1 cm; checks material assignments, active colour/emission links and packed palette bytes; and compares imported triangle corners directly to the assembled GLB. Blender 4.3.2 preserves this kit’s corner order. Tolerances are 10⁻⁶ m for positions, 10⁻⁶ for UVs and 10⁻³ in unit-vector distance for quantised normals. A different importer version may require review, not simply a larger tolerance.
- `test_reimport.py` runs the clean case plus deliberately damaged copies: shifted placement, incorrect manifest size, swapped palette links, moved pivot, changed UV, moved vertex, missing normals and missing module. Each damaged case must fail with its own diagnostic. The original kit stays untouched.
- The expected last check reads `Blender import passed: 30 placements, 17 loose modules`. This is a Blender export/import check, **not** Unreal Editor import, game playback, device profiling or a packaged release.

## Provenance

See [the source and rights note](PROVENANCE.md), also included in the private art kit.
