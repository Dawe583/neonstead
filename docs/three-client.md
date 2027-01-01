# Neonstead 2.5D

The default web and desktop entry now uses Three.js with an orthographic camera
and a React interface. The classic client remains available at `classic.html`.
The same origin shares saves. The classic performance harness still uses
`?perf=1` and does not benchmark WebGL.

## Playing

- WASD or arrows move. Drag on the world to steer on a touch screen.
- E uses the current target. Enter open facilities at the doorway.
  Inside, floor rings identify stations and the mint strip marks the exit.
- Space jumps. J opens the journal, M the atlas, I the pack, C the crew,
  B colony plans, Esc the pause menu and F8 photo mode.
- In photo mode move the camera with the arrows, zoom with + or -,
  reset with 0 and return with Esc.
- Select Sharp in Settings before entering for the highest terrain detail.
  Software WebGL uses the lighter terrain and disables real-time shadow maps.

## Source art and geometry

The three-dimensional runtime model factories are the source for the GLB and
Blender exports. The editable .blend files in art-src/models contain the same
base geometry with non-destructive subdivision and procedural surface relief.
Each actor is a posed hierarchy. The runtime controls articulation in code.
Facility files show the finished tier-three model. Room files are complete
cutaway sets. The count in triangles.json is the sum for each evaluated set,
including hidden surfaces. It does not apply to each chair, plant or lamp.
These exports do not include the live shaders, motion or weather.

To regenerate from the repository root with Node.js, npm and Blender 4.3:

```sh
npm ci --ignore-scripts
node tools/export-models.mjs
blender -b --python-exit-code 1 -P tools/model-masters.py
```

The intermediate GLB files are local. Blender verifies the evaluated
triangle count before saving each file. Rebuilding replaces the procedural
masters. Save manual work separately before regenerating.

The runtime uses lighter meshes, instancing, visibility by district and
distance-based terrain detail. For example, the high tier uses 128 by 128
quads per nearby chunk. Far chunks share a flat mesh. Rendering full Blender
meshes in the browser would require a separate asset streaming implementation.
