# Ember Flats · A Light in the Dust

An independent 2.5D look-development kit for **Neonstead**. Keep the four-direction colony game readable while replacing flat scenery with actual geometry, a fixed orthographic view and pockets of warm light. This is a static 3D scene, **not** a new executable, gameplay capture, packaged UE5 project or engine migration. It neither reads nor writes game saves. The Phaser and Electron entry points do not import anything here.

## Open the kit

After generating the package from source, or extracting it locally, use Blender → **File → Import → glTF 2.0** and choose `out/EmberFlats.glb`. Switch to Material Preview and frame all objects. For Unreal Engine 5 follow [UE5.md](UE5.md). This repository ships only the generator and checks, not the binaries. The editable shapes, colours, placements and studio rig are in the four source files under `tools/`; the kit does not require external texture packs.

| File | Purpose |
| --- | --- |
| `out/EmberFlats.glb` | Portable full set; 17 unique meshes, 30 placed objects, one PBR material and both 128 × 128 atlases embedded. |
| `out/Modules/*.glb` | The same 17 modules at their own pivots. Import the scene **or** the single modules, not both. |
| `out/EmberFlats.json` | Measured bounds, node/module names, centimetre coordinates, camera and GLB hash. |
| `out/T_Flats_Color.png`, `out/T_Flats_Glow.png` | Optional standalone copies of the embedded colour and emissive maps. |
| `Route.json` | Proposed floor path from the Warden to the three chapter-one buildings. Static geometry checks only. |
| `Preview.png` | When provided, a first-pass **Blender** study, 960 × 540 at 5 samples. Its grain, stage and lighting are not baked into the GLB and do not show UE5 graphics. |

## Rebuild locally

From this directory, with Blender 4.3.2 and Python 3.10+; no npm, pip or external model downloads:

```sh
blender -b --factory-startup --threads 2 --python-exit-code 1 -P tools/bake.py --
python3 -B tests/check.py
python3 -B tests/route.py
```

On macOS, if Blender is installed in Applications, replace `blender` with `/Applications/Blender.app/Contents/MacOS/Blender`. To render the camera as well as exporting the scene, append `--render --width 960 --samples 5` **after** the final `--` in the Blender command. A higher sample count is slower. These commands start a fresh background session and write to the ignored `out/` directory, replacing same-named generated files. Use `--out another-folder` after the separator for a clean comparison build, then pass the same folder to each test script. Work on a copy of the generated `.blend` if you want to keep edits.

- `tools/forge.py`: geometry, UV swatches and both PNG palettes. One shared, opaque enamel material.
- `tools/colony.py`: the Warden, pressure hull, water columns, dish and chapter-one props. The tile anchors use the same positions as [colony.ts](https://github.com/Dawe583/neonstead/blob/38bce3197cc3d3455874d3771653b207ee039c24/src/data/colony.ts).
- `tools/land.py`: deterministic mesa, track, stone strata, crystals and plants. Meshes for trees and wayposts are reused across placements.
- `tools/bake.py`: portable assembly, loose props, dimensions, optional Blender lighting and fixed camera. The Blender source can be regenerated locally. Keep working .blend files and studio renders out of version control; Blender can embed absolute file paths in both.

## Scope of verification

The reference build contains **22,500 unique / 26,644 placed triangles**, 1,490,112 bytes in the scene GLB. The GLB is the portable interchange asset; Blender stage, camera and lights are deliberately outside it. Run the tests on the exported files rather than relying on these reference numbers:

- `check.py` reads GLB chunks and accessors independently of Blender. It checks the expected named anchors, measured bounds, triangle area, normals, winding, per-face UV swatches, embedded PNGs, size budget, camera angles and bit-equivalence to each loose prop's geometry.
- `route.py` checks the projected scene bounds and a continuous swept path against conservative triangle boxes. It includes a failing shortcut past a lamp and a route into the fire as negative controls. It does **not** implement Unreal collisions, animation, interaction or AI.
- No Unreal Editor import, engine build, Mac performance test, storefront release or commercial approval is implied. Blender importer round-trip is also an outstanding check; this kit has been **exported** and structurally checked.

## Provenance

The geometry, colour atlas and emissive atlas are procedurally authored here for Neonstead. Chapter names, placements, Warden costume cues and palette direction come from the supplied project, specifically [Game design](https://github.com/Dawe583/neonstead/blob/38bce3197cc3d3455874d3771653b207ee039c24/docs/GAME_DESIGN.md), [pixel palette](https://github.com/Dawe583/neonstead/blob/38bce3197cc3d3455874d3771653b207ee039c24/src/entities/pixelArt.ts) and [district art](https://github.com/Dawe583/neonstead/blob/38bce3197cc3d3455874d3771653b207ee039c24/src/scenes/buildings.ts). No third-party meshes, fonts, marketplace packs, image services or paid content were included. This note does not add a public licence, change the project’s existing rights or assert legal clearance for distribution.
