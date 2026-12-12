"""Import generated Ember Flats GLBs in Blender 4.3.2, never in an open editor."""
import argparse
from hashlib import sha256
import json
from math import dist, isclose
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from glb_reader import glb, values


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_names(actual, expected, label):
    missing, extra = sorted(expected - actual), sorted(actual - expected)
    require(not missing and not extra, f'{label}: missing {missing}, unexpected {extra}')


def import_empty(path):
    # Discard even orphaned meshes and images between files. A loose GLB must stand alone.
    if not bpy.app.background:
        raise RuntimeError('Run in a separate Blender background process, not in an open editor.')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    result = bpy.ops.import_scene.gltf(filepath=str(path))
    require('FINISHED' in result, f'{path.name}: import failed')
    bpy.context.view_layer.update()
    return {obj.name: obj for obj in bpy.context.scene.objects}


def upstream(node, socket, kind, output, label):
    links = node.inputs[socket].links
    require(len(links) == 1 and links[0].from_node.type == kind
            and links[0].from_socket.name == output, f'{label}: {socket} link')
    return links[0].from_node


def check_material(label, palettes):
    require(len(bpy.data.materials) == 1, f'{label}: expected one shared material')
    mat = bpy.data.materials[0]
    require(mat.name == 'M_EmberEnamel' and mat.use_nodes, f'{label}: enamel material')
    output = mat.node_tree.get_output_node('ALL')
    require(output is not None, f'{label}: no active material output')
    surface = upstream(output, 'Surface', 'BSDF_PRINCIPLED', 'BSDF', label)
    for socket, (name, data) in palettes.items():
        node = upstream(surface, socket, 'TEX_IMAGE', 'Color', label)
        image = node.image
        require(image and image.name == name and tuple(image.size) == (128, 128)
                and image.colorspace_settings.name == 'sRGB' and node.interpolation == 'Closest'
                and image.packed_file and image.packed_file.data == data,
                f'{label}: {socket} must use packed {name} with nearest filtering')
    for socket, value in [('Metallic', .07), ('Roughness', .70), ('Emission Strength', 1.)]:
        port = surface.inputs[socket]
        require(not port.is_linked and isclose(port.default_value, value, abs_tol=1e-5),
                f'{label}: {socket} should be {value}')
    return mat


def check_cm(name, label, vector, expected):
    # Blender metres (+Y north, +X east) to the handoff's aligned centimetres.
    actual = (100 * vector.y, 100 * vector.x, 100 * vector.z)
    require(len(expected) == 3 and all(isclose(a, b, abs_tol=.1) for a, b in zip(actual, expected)),
            f'{name}: {label} {actual} cm, expected {expected}')


def check_object(obj, record, material, loose=False):
    name = obj.name
    require(obj.type == 'MESH' and obj.data.name == record['module'], f'{name}: wrong mesh')
    require(len(obj.material_slots) == 1 and obj.material_slots[0].material == material,
            f'{name}: material assignment')
    world = obj.matrix_world
    require(all(isclose(world[i][j], float(i == j), abs_tol=1e-6)
                for i in range(3) for j in range(3)), f'{name}: unexpected rotation or scale')
    check_cm(name, 'pivot' if loose else 'placement', world.translation,
             (0, 0, 0) if loose else record['ue_cm'])
    check_cm(name, 'dimensions', obj.dimensions, record['size_cm'])


def check_triangles(mesh, prim, doc, binary):
    """Blender 4.3.2 preserves this kit's indexed triangle corner order."""
    name = mesh.name
    require(len(mesh.uv_layers) == 1 and mesh.polygons, f'{name}: missing triangles or UVs')
    require(all(p.loop_total == 3 and p.material_index == 0 for p in mesh.polygons),
            f'{name}: non-kit face')
    attrs = prim['attributes']
    for key in ('POSITION', 'NORMAL', 'TEXCOORD_0'):
        require(key in attrs, f'{name}: missing {key}')
    positions, normals, coords = (values(doc, binary, attrs[key])
                                  for key in ('POSITION', 'NORMAL', 'TEXCOORD_0'))
    indices = values(doc, binary, prim['indices'])
    require(len(mesh.loops) == len(indices), f'{name}: local triangle count')
    uv = mesh.uv_layers.active.data
    imported_normals = mesh.corner_normals
    for i, (index,) in enumerate(indices):
        # glTF is Y-up; Blender is Z-up and has the opposite texture V origin.
        x, y, z = positions[index]
        nx, ny, nz = normals[index]
        u, v = coords[index]
        vertex = mesh.vertices[mesh.loops[i].vertex_index]
        # Blender encodes custom normals with limited precision. Compare unit vectors.
        for field, actual, expected, tolerance in (
                ('position', vertex.co, (x, -z, y), 1e-6),
                ('normal', imported_normals[i].vector, (nx, -nz, ny), 1e-3),
                ('UV', uv[i].uv, (u, 1 - v), 1e-6)):
            require(dist(actual, expected) <= tolerance,
                    f'{name}: {field} differs from assembled GLB at corner {i}')


def verify(folder):
    scene = folder / 'EmberFlats.glb'
    info = json.loads((folder / 'EmberFlats.json').read_text(encoding='utf8'))
    require(sha256(scene.read_bytes()).hexdigest() == info['sha256'], 'EmberFlats.glb: stale manifest')
    records = info['objects']
    modules = {item['module'] for item in records.values()}
    require(len(records) == 30 and len(modules) == 17, 'Expected 30 placements and 17 modules')
    files = {path.stem: path for path in (folder / 'Modules').glob('*.glb')}
    check_names(files.keys(), modules, 'module list')
    palettes = {socket: (name, (folder / (name + '.png')).read_bytes())
                for socket, name in [('Base Color', 'T_Flats_Color'), ('Emission Color', 'T_Flats_Glow')]}

    objects = import_empty(scene)
    check_names(objects.keys(), records.keys(), 'scene placements')
    check_names(set(bpy.data.meshes.keys()), modules, 'scene meshes')
    material = check_material(scene.name, palettes)
    for name, obj in objects.items():
        check_object(obj, records[name], material)

    # Use the assembled binary, not a second Blender import, as the geometry reference.
    doc, binary = glb(scene)
    reference = {mesh['name']: mesh['primitives'][0] for mesh in doc['meshes']}
    check_names(reference.keys(), modules, 'source meshes')
    for mesh in bpy.data.meshes:
        check_triangles(mesh, reference[mesh.name], doc, binary)
    for name, path in sorted(files.items()):
        loose = import_empty(path)
        check_names(loose.keys(), {name}, path.name)
        material = check_material(path.name, palettes)
        obj = loose[name]
        check_object(obj, records[name], material, loose=True)
        check_triangles(obj.data, reference[name], doc, binary)
    print(f'Blender import passed: {len(records)} placements, {len(files)} loose modules')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path, nargs='?', default=Path('out'))
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    verify(args.folder.resolve())
