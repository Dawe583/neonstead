# Neonstead field models

Run `python tools/bake-field.py` from the repository root with Pillow and g++.
Commit both WebP files under src/scenes/assets. Vite hashes them on build.
The source is procedural. No external model licenses or runtime mesh downloads are required.

The offline rasterizer projects displaced superellipsoids at 30 degrees.
It counts submitted triangles before backface and visibility tests and aborts
below two million per pose or prop. This is a tessellation budget, not a
measure of sculpted detail. The game uses flat frames and existing depth sorting.

- Actor rows follow CHARACTER_PALETTES in pixelArt.ts. Each has four directions
  and five slots, including a repeated neutral stride. Each frame is 64 × 96.
- Props use three variants per row ordered as propRows in art.ts.
  Each 80 × 104 cell contains a tree or a top-left aligned 56 × 64 object.
- Old art is the fallback on a failed image load. Portraits, buildings,
  terrain and remaining props are independent artwork.
