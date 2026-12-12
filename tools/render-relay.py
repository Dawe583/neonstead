"""Run blender -b -t 2 -P tools/render-relay.py from the project root."""
from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 128
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new('Twilight')
scene.world.color = (.28, .29, .45)
scene.view_settings.view_transform = 'Standard'


def material(name, color, glow=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = .38
    if glow:
        shader.inputs['Emission Color'].default_value = (*color, 1)
        shader.inputs['Emission Strength'].default_value = 2
    return m


frame = material('Gunmetal', (.052, .044, .092))
metal = material('Ceramic', (.57, .51, .49))
copper = material('Copper', (.63, .21, .075))
glass = material('Glass', (.017, .085, .15))
cyan = material('Plasma', (.08, .95, .82), True)
gold = material('Beacon', (1, .32, .06), True)


def shape(pos, size, mat, cylinder=False, bevel=.05):
    if cylinder:
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.5, depth=1, location=pos)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    edge = obj.modifiers.new('Rim', 'BEVEL')
    edge.width = bevel
    edge.segments = 2
    return obj


shape((0, 0, .18), (4.8, 2.8, .36), frame)
shape((0, 0, .72), (4.4, 2.4, 1), copper, bevel=.17)
shape((0, -1.2, .78), (3.8, .12, .57), frame)
for i in range(8):
    shape((-1.65 + i * .29, -1.28, .78), (.13, .12, .48), metal)
shape((1.28, -1.31, .82), (.9, .13, .18), cyan)
shape((0, 0, 1.26), (4.55, 2.56, .28), metal)
for z, radius, height, mat in [(1.52, 2.3, .3, frame), (1.78, 1.94, .35, copper),
                               (2.12, 1.66, .5, glass), (2.36, 1.92, .16, cyan),
                               (2.63, 2.13, .4, frame), (2.87, 1.82, .24, metal),
                               (3.1, 1, .3, copper), (4, .18, 2, frame), (5, .28, .34, gold)]:
    shape((.72, 0, z), (radius, radius, height), mat, True)
for z in [3.7, 4.22]:
    shape((.72, 0, z), (1.35, .18, .16), metal)
for x in [-1.76, -1.12]:
    shape((x, .25, 1.9), (.5, .5, 1.2), frame, True)
    shape((x, .25, 2.32), (.53, .53, .18), gold, True)
for pos, energy, color in [((-4, -4, 7), 720, (1, .78, .54)), ((4, 2, 4), 550, (.36, .72, 1))]:
    bpy.ops.object.light_add(type='AREA', location=pos)
    light = bpy.context.object
    light.data.energy = energy
    light.data.size = 4
    light.data.color = color
    light.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.camera_add(location=(3, -15, 11))
camera = scene.camera = bpy.context.object
camera.rotation_euler = (Vector((0, 0, 2.3)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 6.35
scene.render.filepath = str(Path('public/assets/relay.png').resolve())
bpy.ops.render.render(write_still=True)
