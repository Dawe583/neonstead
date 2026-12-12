# Ember Flats · UE5 scene handoff

**Status: ready for import testing, not tested in Unreal Editor.** Begin in an empty level of a separate local UE5 project. Do not replace the game’s existing main branch, saves or production assets. No plugin install, Python execution in UE, C++ build or network account is needed to inspect this file in Blender.

## 1. Import the stage

1. In an isolated UE5 project, create an empty level, then use **File → Import Into Level**. Choose `out/EmberFlats.glb`, a single self-contained binary glTF 2.0 scene. Pick a dedicated destination such as `/Game/EmberFlats/Study01`. Use the scene workflow, not drag-and-drop of all 17 loose GLBs.
2. In Interchange, retain static meshes, material and textures. Turn **Combine Static Meshes** off where available. Keep uniform scale at 1 initially; no skeleton, animation, collision naming convention or source camera is required. Do not automatically create collision for every panel, cable or clump of grass. The loose modules are an alternative if you want to place pieces manually.
3. Inspect the Outliner and mesh bounds. The source has **30 placed mesh nodes, 17 mesh definitions and a single material**. UE may add a root or duplicate instances during import. Confirm the Warden is **186 cm** tall, the Field Habitat is **760 cm** wide and the tower is **819 cm** high before adding blocking volumes. If scale is off, determine one consistent scene conversion from these measures rather than resizing individual actors.
4. Check orientation: Field Habitat is west of Water Condenser, the entrance faces south, and Signal Relay is east of the Warden. The imported GLB uses glTF metres (+Y up). The handoff normalizes north to Unreal **+X**, east to **+Y**, up to **+Z**. For a glTF vector `(x,y,z)`, the aligned target in centimetres is `(-100z, 100x, 100y)`. Different editor versions can choose different scene-root rotations: calibrate the common root once against the table instead of applying this conversion twice.

| Anchor | Game tile | UE position X, Y, Z in cm |
| --- | --- | --- |
| Field Habitat | 42, 25 | 450, −750, 0 |
| Water Condenser | 51, 25 | 450, 600, 0 |
| Signal Relay | 55, 30 | −300, 1200, 0 |
| Campfire | 45, 31 | −450, −300, 0 |
| Warden | 47, 31 | −450, 0, 0 |
| Waylight string | 48, 26 | 300, 150, 0 |

Each map tile spans 150 cm. The playable surface is at Z=0; the cut-away rock beneath it is intentional. For any tile `(tx,ty)`, the aligned floor point is `(150 × (28 − ty), 150 × (tx − 47), 0)`.

## 2. Set the view, colour and light

- Place a regular **Camera Actor**, not a Cine Camera. Choose **Orthographic**, enable automatic ortho planes, use a **4,000 cm** ortho width and a **16:9** aspect ratio. Set the actor location to **(−3743.29, 933.31, 2540.34)** cm and rotation **Pitch −33°, Yaw −14°, Roll 0°**. It aims at **(0, 0, 35)** cm. Pilot the actor, then verify the entire rock rim and relay tip remain in the frame. For wider or taller screens protect this frame before deciding whether to show more of the environment.
- Check the shared opaque material: sRGB colour texture into Base Color, sRGB glow texture into Emissive Color, Metallic **0.07**, Roughness **0.70**. If the editor drops these links, rebuild from the two included PNGs, not from a screen capture. Nearest filtering and no mipmaps are an initial diagnostic for these tiny palette maps. Never use overlapping palette UV0 as baked lightmap UVs; generate a separate, non-overlapping UV channel if static lighting is needed.
- Start with one warm directional light casting simple shadows, a cool skylight and fixed exposure. For the Blender study the sun points from the southwest toward the raised ridge. The hero, entrance and crop bed should read separately. Add only a few small unshadowed accent lights, e.g. hearth **(−450, −300, 149)**, entrance **(112, −750, 252)** and condenser **(255, 570, 262)** cm. Blender lamp energies are not directly portable to Unreal. There is no dependency on Lumen, ray tracing or Nanite.
- The model is a 3D diorama. To test a true mixed-media look later, replace **only** the static Warden placeholder with a camera-facing Paper 2D sprite/flipbook at the same floor anchor. Preserve its foot pivot and keep the original sprite scale easy to read. Do not let the sprite and placeholder draw at the same time.

## 3. Check the first walk

`Route.json` supplies **12 floor points** and three optional interaction contacts. It is a suggested greybox test route, not a save, quest rewrite or functioning input system. The first stretch begins at the Warden, turns onto the central track and visits the Field Habitat steps. The return goes slightly north of the direct line to avoid a lamp crossing the visor; after the condenser it finishes at the relay’s west footing rather than squeezing through the southern herb bed.

For an editor test, use a temporary pawn with a 42 cm collision radius, 93 cm capsule half-height and the capsule centre 93 cm above each listed floor point. Set eye height to 147 cm above the floor. Start with one level walkable surface and simple blockers around architecture, garden beds and posts. Use separate pole blockers for the waylights, not a solid wall between the poles. Mesh decorations below the 8 cm study threshold are treated as flush trim, not deliberate stair gameplay.

The independent route test projects every GLB triangle against this fixed camera and checks continuous horizontal segments against triangle bounding boxes inflated by 42 cm. Geometry below eye height is clipped away before testing the projected eye centre. This is intentionally conservative about intersections but only tests the specified line of sight; it does not guarantee visibility of the entire body. The configured contacts are within 95 cm of the stops. The route is **37.78 m** long. Verify these numbers again in Play In Editor after applying real collision, navigation, input and any camera-follow changes.

**Acceptance gates still open:** full-scene reimport and loose-pivot checks in the intended editor version; orientation and texture filtering; comparison with the Blender study; Play In Editor with camera possession, movement, collision and readable interaction; gamepad and mobile controls; frame profiling on the target hardware; build packaging. Do not use the Blender reference as gameplay footage or claim an Unreal release until these steps have passed.

### Primary references

[Epic: import a complete glTF scene](https://dev.epicgames.com/documentation/en-us/unreal-engine/importing-gltf-files-into-unreal-engine) · [Interchange settings](https://dev.epicgames.com/documentation/en-us/unreal-engine/interchange-import-reference-in-unreal-engine) · [Coordinate system](https://dev.epicgames.com/documentation/en-us/unreal-engine/coordinate-system-and-spaces-in-unreal-engine) · [Orthographic camera](https://dev.epicgames.com/documentation/en-us/unreal-engine/orthographic-camera-in-unreal-engine) · [Paper 2D](https://dev.epicgames.com/documentation/unreal-engine/2d-in-unreal-engine?lang=en-US) · [Blender 4.3 glTF export](https://docs.blender.org/manual/en/4.3/addons/import_export/scene_gltf2.html).
