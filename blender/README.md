# Neonstead in Blender

Start an expedition from the three-dimensional Ember Flats camp. Walk west along the tracks to the engineer in the yellow hard hat. Recruit him with **E**, salvage the marked wreck, then head north to build the Field Habitat. The turquoise diamond marks the next objective. When the destination is off screen the top bar shows distances in tiles.

![Running the Blender viewport with the game HUD](images/play.png)

## Play

Use Blender 4.3.2 and Node.js 22.12 or newer. From the repository root run `npm ci` once, then `npm run blender`. Set the environment variable `BLENDER` to the Blender executable if it is outside PATH. The launcher opens its own factory-startup process. It leaves existing projects alone.

| Input | Effect |
| --- | --- |
| WASD | Walk, including diagonals |
| E | Use the named action, including recruitment, salvage, construction and indoor stations |
| 4 / 5 | Eat a crop / share a meal |
| P | Pause or resume |
| F5 / F9 | Replace the Blender save / restore it |
| Esc | End play and release the viewport to the editor |

Approach a completed building from the south until its entrance prompt appears. Inside, walk up to the turquoise station markers. Return to the gold threshold to leave. Save before ending the session. The single manual slot is `~/.neonstead-blender.json`. Set `NEONSTEAD_SAVE` to choose another file. Loading restores the outdoor position, including when saved inside. Browser and Electron slots stay separate.

![After recruiting Kael](images/kael.png)

## How it works

The Blender modal operator controls the camera, mesh placement, HUD and weather overlay. A local Node child process runs the repository's existing RPG rules over stdin/stdout, including the world grid, crew schedules, collisions, story objectives, weather, interactions and portable save validation. No game server is required. The viewport draws a moving 35 × 33 tile window over the 320 × 256 map. Blender builds models from the Ember Flats kit and adds distinct crew uniforms, zone materials, buildings, roads, rails and furnishings.

- `npm run blender:check` exercises the opening route, save round trip, all interior layouts, biome samples and map edges in background Blender.
- `npm run blender:render` creates an editable snapshot at `blender/out/Neonstead.blend` and an offline Cycles preview at `blender/out/Frontier.png`. Launch play from npm each time. The snapshot contains the starting area and no auto-running code.
- Interactive play uses Workbench. Cycles uses a separate lighting rig. On CPU-only graphics the viewport can be slow.

The Blender edition is playable in the editor. It still uses shared models for distant expeditions, simplified furnishings and fixed-size building pads. The web journal, skill and plans interfaces, audio, touch controls and full endgame presentation remain in the web build. The late campaign has not been played through in Blender.

## Integration review · 12 December 2026

Compared with the fleet muster baseline 38bce31, main reached 320b9a4 through #207, incorporating #204–206. The new integration branch preserves that opening, objective guidance and field reader. It combines the following work locally without changing the source PRs.

| GitHub work | Result |
| --- | --- |
| #208, #210, #211 | Shared Blender generator, glTF reimport checks and packaging validation. The scene reset guard runs at the start of the background kit builder so the interactive renderer can import its light rig. |
| #209 | UE5 roadmap retained as a separate plan. No UE5 build is claimed. |
| 045c527, 1002b02, cf9464d | Web plan, touch movement and keyboard-friendly title actions. |
| e8df9fb, 5ee5eab | Resilient offline updates and missing FX handling. Combining touch and FX tests exposed an incomplete ColonyUI fixture. Supplied walkDirection and cancelPointer and checked with TypeScript. |
| 5131f63 | Earlier alternative title and Phaser renderer remain on graphics/signal-dusk. The Ember Flats release supplies the integrated web visuals. |

The Blender edition shares the current game's logic. The separate Unreal handoff remains independent.
