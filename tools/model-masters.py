"""Run blender -b --python-exit-code 1 -P tools/model-masters.py after export-models.mjs."""
from pathlib import Path
import bpy
import json
import sys

folder = Path("art-src/models").resolve()
names = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
files = sorted(folder.glob("*.glb"))
assert files, "Run node tools/export-models.mjs first"
counts = {}
for path in files:
    if names and path.stem not in names:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    actor = path.stem.startswith("actor")
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    # Preserve the game hierarchy. Use finer sampling on physically large parts,
    # leaving signal lights and other tiny fittings at their authored resolution.
    texture = bpy.data.textures.new("Surface grain", type='CLOUDS')
    texture.noise_scale = .018 if actor else .085
    texture.noise_depth = 2
    texture.noise_basis = 'IMPROVED_PERLIN'
    modifiers = []
    for obj in meshes:
        if max(obj.dimensions) < (.08 if actor else .18):
            continue
        sub = obj.modifiers.new("Surface detail", 'SUBSURF')
        sub.subdivision_type = 'SIMPLE'
        sub.levels = sub.render_levels = 1
        grain = obj.modifiers.new("Material relief", 'DISPLACE')
        grain.texture = texture
        grain.texture_coords = 'GLOBAL'
        grain.strength = .0013 if actor else .004
        modifiers.append((obj,sub))
    def measure():
        graph = bpy.context.evaluated_depsgraph_get()
        return sum(len(o.evaluated_get(graph).data.loop_triangles) for o in meshes)
    count = measure()
    # Raise levels in batches until the evaluated geometry crosses the target.
    # Measure after every batch since glTF may contain mixed indexed primitives.
    for level in range(2,7):
        if count >= 2_000_000:
            break
        graph = bpy.context.evaluated_depsgraph_get()
        costs = [(o, m, len(o.evaluated_get(graph).data.loop_triangles)) for o,m in modifiers]
        remaining = 2_000_000-count
        for o,m,n in sorted(costs, key=lambda a: max(a[0].dimensions), reverse=True):
            m.levels = m.render_levels = level
            remaining -= 3*n
            if remaining <= 0:
                break
        count = measure()
    assert count >= 2_000_000, (path, count)
    counts[path.stem] = count
    bpy.context.scene['triangles'] = count
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(path.with_suffix('.blend')), compress=True)
    print(path.stem, count, flush=True)
if not names:
    (folder/'triangles.json').write_text(json.dumps(counts,indent=2)+'\n')
