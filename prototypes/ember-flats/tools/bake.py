"""Build the portable Ember Flats kit with Blender 4.3.2, without touching any open file.

blender -b --factory-startup --threads 2 --python-exit-code 1 -P tools/bake.py -- --render
"""
import argparse
import hashlib
import json
from math import cos, radians, sin
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import colony
import forge
import land

PITCH, YAW, WIDTH, DISTANCE = 33.0, 14.0, 40.0, 46.0
TARGET = Vector((0, 0, .35))
DIRECTION = Vector((sin(radians(YAW))*cos(radians(PITCH)),
                    -cos(radians(YAW))*cos(radians(PITCH)),sin(radians(PITCH))))
EYE = TARGET + DIRECTION * DISTANCE
LAMPS = [
    ('Hearth', (-3,-4.5,1.49), (1,.214,.042), 430, .76),
    ('Habitat', (-7.5,1.12,2.52), (1,.454,.16), 185, .91),
    ('Condenser', (5.70,2.55,2.62), (.12,.81,1), 141, 1.0),
    ('Link', (12,-5.27,1.65), (.07,.84,1), 92, .54),
    ('Waylights', (.12,3,2.15), (1,.49,.15), 220, 1.51),
]


def ue(v):
    """Authoring target after aligning north to UE +X and east to UE +Y."""
    return [round(100*t, 4) for t in (v[1], v[0], v[2])]


def export(path, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.update()
    result = bpy.ops.export_scene.gltf(
        filepath=str(path), export_format='GLB', use_selection=True,
        export_yup=True, export_animations=False, export_lights=False, export_cameras=False,
        export_extras=False, export_tangents=False, export_vertex_color='NONE',
        export_image_format='AUTO', export_skins=False, export_morph=False)
    if 'FINISHED' not in result:
        raise RuntimeError(f'Export failed: {path.name}')


def kit(out):
    if not bpy.app.background:
        raise RuntimeError('Run in an isolated Blender background process, not in an open project.')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1
    scene.name = 'Ember Flats'
    mat = forge.palette(out)
    placed, modules = {}, {}
    for group, parts in (('Colony', colony.collection()), ('Frontier', land.collection())):
        bucket = bpy.data.collections.new(group)
        scene.collection.children.link(bucket)
        for part in parts:
            obj = part.finish(mat, bucket)
            modules[part.name] = obj
            if part.name not in land.INSTANCES:
                placed[part.name] = obj
                continue
            for i, (x, y) in enumerate(land.INSTANCES[part.name]):
                item = obj if i == 0 else bpy.data.objects.new(f'{part.name}_{i:02d}',obj.data)
                if i:
                    bucket.objects.link(item)
                item.location = x, y, 0
                placed[item.name] = item

    assembled = out / 'EmberFlats.glb'
    export(assembled, list(placed.values()))
    info = {'sha256':hashlib.sha256(assembled.read_bytes()).hexdigest(),
            'camera':{'ue_cm':ue(EYE), 'aim_cm':ue(TARGET), 'pitch':-PITCH, 'yaw':-YAW,
                      'width_cm': WIDTH*100, 'aspect':[16,9]},
            'objects':{}}
    for name,obj in placed.items():
        rec = {'module':obj.data.name, 'ue_cm':ue(obj.location), 'size_cm':ue(obj.dimensions)}
        if name in colony.TILES:
            rec['tile'] = colony.TILES[name]
        info['objects'][name] = rec
    (out / 'EmberFlats.json').write_text(json.dumps(info, indent=2)+'\n', encoding='utf8')
    # Loose files retain the same local vertices but deliberately drop scene translation.
    directory = out / 'Modules'
    directory.mkdir(exist_ok=True)
    for name,obj in modules.items():
        pos = obj.location.copy()
        try:
            obj.location = (0,0,0)
            export(directory / f'{name}.glb', [obj])
        finally:
            obj.location = pos
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.update()
    return scene


def rig(scene, out, width, samples):
    """A detachable presentation rig. The GLBs never contain lights, camera or backdrop."""
    stage = bpy.data.collections.new('Preview only')
    scene.collection.children.link(stage)
    cam = bpy.data.cameras.new('Fixed 2.5D')
    cam.type, cam.ortho_scale, cam.clip_end = 'ORTHO', WIDTH, 150
    scene.camera = bpy.data.objects.new('Ember Flats camera', cam)
    stage.objects.link(scene.camera)
    scene.camera.location = EYE
    scene.camera.rotation_euler = (-DIRECTION).to_track_quat('-Z','Y').to_euler()
    world = bpy.data.worlds.new('Afterglow')
    world.use_nodes = True
    scene.world = world
    sky = world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value = (.31,.37,.65,1)
    sky.inputs['Strength'].default_value = .79

    # A matte photographic plinth below the real rock strata. No environment maps.
    mat = bpy.data.materials.new('Backdrop')
    mat.use_nodes = True
    surface = mat.node_tree.nodes['Principled BSDF']
    surface.inputs['Base Color'].default_value = (.052,.041,.092,1)
    surface.inputs['Roughness'].default_value = 1
    plinth = forge.Prop('Twilight')
    plinth.slab(0,0,-2.29,110,110,.25,'ink')
    plinth.finish(mat, stage)

    def light(name, kind, loc, color, watts, size):
        lamp = bpy.data.lights.new(name, kind)
        lamp.energy, lamp.color = watts, color
        if kind == 'AREA':
            lamp.shape = 'DISK'
            lamp.size = size
        if kind == 'POINT':
            lamp.shadow_soft_size = size
        item = bpy.data.objects.new(name, lamp)
        stage.objects.link(item)
        item.location = loc
        if kind in ('AREA','SUN'):
            item.rotation_euler = (-Vector(loc)).to_track_quat('-Z','Y').to_euler()
        return item
    sun = light('Amber sun','SUN',(-9,-5,9), (1,.69,.43), 2.2, .19)
    sun.data.angle = radians(8)
    light('Violet rim','AREA',(7,10,12),(.48,.62,1), 3900, 8)
    light('Window fill','AREA',(-3,-8,16),(1,.65,.53), 2450, 10)
    for name, pos, color, watts, size in LAMPS:
        light(name,'POINT',pos,color,watts,size)
    for i, (x,y) in enumerate(land.INSTANCES['Waypost']):
        light(f'Path light {i+1}','POINT',(x,y-.16,2.54), (1,.43,.09), 52, .43)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.seed = 910
    scene.render.resolution_x = width
    scene.render.resolution_y = width * 9 // 16
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.compression = 85
    scene.render.use_stamp = False
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .38
    scene.render.filepath = '//EmberFlats.png'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=Path('out'))
    parser.add_argument('--render', action='store_true')
    parser.add_argument('--width', type=int, default=1600)
    parser.add_argument('--samples', type=int, default=32)
    opts = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    out = opts.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    scene = kit(out)
    rig(scene, out, opts.width, opts.samples)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(out / 'EmberFlats.blend'),compress=True,
                               relative_remap=False)
    if opts.render:
        bpy.ops.render.render(write_still=True)
    print(f'Ember Flats build complete: {out.name}')


if __name__ == '__main__':
    main()
