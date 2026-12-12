"""Bake Neonstead's relay from original Blender geometry to a game sprite.

Run with Blender 4.3.2 and --factory-startup; use -- --scene ./relay.blend
for an editable source copy or -- --output ./relay.png for a comparison bake.
The 64×84 canvas has its ground anchor at (32, 74) and beacon at (32, 17).
"""

import argparse
from math import cos, radians, sin, tau
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector


def arguments():
    script = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=script / 'src/scenes/assets/signal-relay.png')
    parser.add_argument('--scene', type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if args.output.suffix.lower() != '.png' or (args.scene and args.scene.suffix != '.blend'):
        parser.error('Output must be PNG and the optional scene must be .blend.')
    if args.scene and args.scene.exists():
        parser.error('Choose an unused path for the editable scene.')
    return args


def material(name, color):
    def linear(rgb):
        value = rgb / 255
        return value / 12.92 if value <= .04045 else ((value + .055) / 1.055) ** 2.4

    ink = (*[linear(v) for v in bytes.fromhex(color)], 1)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = ink
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    shade = nodes.new('ShaderNodeEmission')
    shade.inputs['Color'].default_value = ink
    out = nodes.new('ShaderNodeOutputMaterial')
    mat.node_tree.links.new(shade.outputs['Emission'], out.inputs['Surface'])
    return mat


def box(name, origin, size, colors, rotation=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=origin)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    if rotation is not None:
        obj.rotation_mode = 'QUATERNION'
        obj.rotation_quaternion = rotation
    for shade in colors:
        obj.data.materials.append(shade)
    for face in obj.data.polygons:
        n = face.normal
        face.material_index = 2 if n.z > .5 else 0 if n.x > .5 or n.y > .5 or n.z < -.5 else 1
    return obj


def beam(name, a, b, width, colors):
    a, b = Vector(a), Vector(b)
    delta = b - a
    return box(name, (a + b) / 2, (width, width, delta.length), colors,
               delta.to_track_quat('Z', 'Y'))


def dish(colors, bracket):
    # A segmented reflector, rather than a billboard, readable from the game camera.
    points, faces, shades = [], [], []
    bands = (0.03, .35, .68, .90, .965, 1)
    segments = 20
    for r in bands:
        for i in range(segments):
            a = tau * i / segments
            points.append((r * 15 * cos(a), -2 + r * 9 * sin(a) - r * r * 4,
                           47 - r * 6 * sin(a) + r * r * 6))
    for row in range(len(bands) - 1):
        for i in range(segments):
            a = row * segments + i
            b = row * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
            shades.append((2 if i < 10 else 1) if row == 4 else (i + row % 2) % 3)
    mesh = bpy.data.meshes.new('Segmented parabolic reflector')
    mesh.from_pydata(points, [], faces)
    mesh.update()
    for mat in colors:
        mesh.materials.append(mat)
    for face, shade in zip(mesh.polygons, shades):
        face.material_index = shade
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('Reflector', mesh))
    for x in (-10, 10):
        beam('Feed horn stay', (x, -2, 50), (0, -6.5, 58), .65, bracket)


def scene_setup():
    if not bpy.app.background:
        raise RuntimeError('Use background mode; this script resets the open scene.')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 1
    scene.cycles.max_bounces = 0
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = 64, 84
    scene.render.resolution_percentage = 100
    scene.render.filter_size = .01
    scene.render.dither_intensity = 0
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.compression = 100
    scene.view_settings.view_transform = 'Standard'
    cam_data = bpy.data.cameras.new('Relay · pixel orthographic')
    cam_data.type = 'ORTHO'
    cam_data.sensor_fit = 'HORIZONTAL'
    cam_data.ortho_scale = 64
    camera = bpy.data.objects.new('Gameplay camera', cam_data)
    scene.collection.objects.link(camera)
    elevation = radians(16)
    forward = Vector((0, cos(elevation), -sin(elevation)))
    up = Vector((0, sin(elevation), cos(elevation)))
    camera.location = up * 32 - forward * 200
    camera.rotation_euler = forward.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = camera
    return scene


def build_relay():
    def paint(names):
        return tuple(material(name, color) for name, color in names)

    steel = paint([('Steel shade', '313449'), ('Steel face', '586681'), ('Steel edge', '95acc7')])
    hull = paint([('Casement shade', '352c44'), ('Casement face', '6f5374'), ('Casement edge', 'c28a8e')])
    dish_ink = paint([('Reflector lilac', '71658d'), ('Reflector nickel', '9c99bb'), ('Reflector glint', 'c5d6e0')])
    signal = paint([('Signal plum', '9b4b8e'), ('Signal rose', 'fd9dd0'), ('Signal hot', 'ffe3ec')])
    teal = paint([('Status shadow', '39776f'), ('Status teal', '8fe5c6'), ('Status hot', 'd4ffe5')])
    box('Foundation plinth', (0, 0, 1.25), (30, 12, 2.5), steel)
    box('Service cabinet', (0, 0, 5), (26, 10, 7), hull)
    box('Cabinet front band', (0, -5.2, 6), (24, .8, 3.2), steel)
    for x, colors in [(-8, teal), (8, signal)]:
        box('Telemetry bezel', (x, -5.8, 6), (7, .8, 3.7), hull)
        box('Telemetry glass', (x, -6.4, 6.3), (4.8, .9, 2.1), colors)
    for x in (-1.5, 1.5):
        box('Cabinet seam', (x, -5.8, 3.75), (.5, .5, 2), steel)
    for sign in (-1, 1):
        beam('Lattice upright', (sign * 6.8, .4, 8), (sign * 2.6, .4, 46), 1.6, steel)
        beam('Rear lattice', (sign * 4, 3.6, 8), (sign * 1.8, 1.1, 44), 1.1, hull)
    for z in range(11, 45, 5):
        span = 6.8 - (z - 8) * (4.2 / 38)
        beam('Lattice bridge', (-span, .33, z), (span, .33, z), .85, steel)
        beam('Cross brace', (-span, 1, z), (span - .55, 1, z + 4.4), .63, steel)
    beam('Central feed', (0, .7, 9), (0, .7, 49), .9, hull)
    box('Turntable', (0, 0, 45.5), (9, 5, 3), steel)
    dish(dish_ink, steel)
    box('Emitter collar', (0, -6.5, 58), (4.6, 4, 2.6), steel)
    box('Emitter lamp', (0, -6.5, 60), (3.4, 3.3, 2.7), signal)
    beam('Emitter aerial', (0, -6.5, 61), (0, -6.5, 64), .8, signal)


def scrub_stamps(input_path, output_path):
    source = input_path.read_bytes()
    cleaned = bytearray(source[:8])
    cursor = 8
    while cursor < len(source):
        end = cursor + int.from_bytes(source[cursor:cursor + 4], 'big') + 12
        if source[cursor + 4:cursor + 8] not in (b'tEXt', b'zTXt', b'iTXt', b'tIME'):
            cleaned.extend(source[cursor:end])
        cursor = end
    output_path.write_bytes(cleaned)


def main():
    args = arguments()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    scene = scene_setup()
    build_relay()
    if args.scene:
        scene.render.filepath = '//signal-relay.png'
        bpy.ops.wm.save_as_mainfile(filepath=str(args.scene.resolve()), compress=True)
    with TemporaryDirectory(prefix='neonstead-relay-') as scratch:
        raw = Path(scratch) / 'signal-relay.png'
        scene.render.filepath = str(raw)
        bpy.ops.render.render(write_still=True)
        scrub_stamps(raw, args.output)


if __name__ == '__main__':
    main()
