"""Read the current UE5 import study; do not spawn, modify or save any actors."""
from datetime import datetime, timezone
from hashlib import sha256
import json
from math import dist, isfinite
from pathlib import Path
import re

TOLERANCE_CM = 1.0


def require(condition, message):
    if not condition:
        raise ValueError(message)


def reference(root):
    folder = root / 'SourceArt' / 'out'
    hashes = json.loads((root / 'Tools' / 'reference.json').read_text(encoding='utf8'))
    manifest = (folder / 'EmberFlats.json').read_bytes()
    require(sha256(manifest).hexdigest() == hashes['EmberFlats.json'], 'Manifest changed; restage')
    info = json.loads(manifest)
    actual = sha256((folder / 'EmberFlats.glb').read_bytes()).hexdigest()
    require(actual == hashes['EmberFlats.glb'] == info['sha256'], 'Scene changed; restage')
    objects = info['objects']
    require(len(objects) == 30 and len({o['module'] for o in objects.values()}) == 17,
            'Expected the original 30 placements and 17 modules')
    return info


def vector(values, description):
    require(len(values) == 3 and all(type(x) in (float, int) and isfinite(x) for x in values),
            f'{description}: expected three finite values')
    return values


def validate(info, rows):
    """Compare world-space mesh pivots and full extents, not a wrapper or local bounds."""
    expected = info['objects']
    measured, meshes, materials = {}, {}, set()
    for row in rows:
        label = row['label']
        require(label in expected, f'{label}: unexpected mesh; use the isolated study level')
        require(label not in measured, f'{label}: duplicate placement')
        record = expected[label]
        mesh, material = row['mesh'], row['material']
        require(mesh and material, f'{label}: missing mesh or material')
        require(meshes.setdefault(record['module'], mesh) == mesh,
                f'{label}: instances of {record["module"]} no longer share a mesh')
        materials.add(material)
        position = vector(row['ue_cm'], label + ' position')
        size = vector(row['size_cm'], label + ' size')
        offset = dist(position, record['ue_cm'])
        require(offset <= TOLERANCE_CM, f'{label}: world pivot off by {offset:.3f} cm')
        for axis, value, target in zip('XYZ', size, record['size_cm']):
            require(value > 0 and abs(value - target) <= TOLERANCE_CM,
                    f'{label}: {axis} size {value:.3f} cm, expected {target:.3f} cm')
        measured[label] = {'ue_cm': list(position), 'size_cm': list(size)}
    missing = expected.keys() - measured.keys()
    require(not missing, 'Missing: ' + ', '.join(sorted(missing)))
    require(len(set(meshes.values())) == 17, 'Expected 17 distinct mesh assets')
    require(len(materials) == 1, 'Expected one shared material; inspect overrides')
    return measured


def inspect_level(ue):
    """Ignore non-mesh wrappers. Do not silently flatten combined or instanced imports."""
    actors = ue.get_editor_subsystem(ue.EditorActorSubsystem).get_all_level_actors()
    for actor in actors:
        components = actor.get_components_by_class(ue.StaticMeshComponent)
        if not components:
            continue
        label = actor.get_actor_label(False)
        require(len(components) == 1, f'{label}: keep each static mesh in its own actor')
        component = components[0]
        require(not isinstance(component, ue.InstancedStaticMeshComponent),
                f'{label}: instanced components need a separate per-instance check')
        mesh = component.get_editor_property('static_mesh')
        require(mesh is not None, f'{label}: missing mesh')
        require(component.get_num_materials() == 1, f'{label}: expected one material slot')
        material = component.get_material(0)
        require(material is not None, f'{label}: missing material')
        position = component.get_world_location()
        _, extent, _ = ue.SystemLibrary.get_component_bounds(component)
        yield {'label': label, 'mesh': mesh.get_path_name(), 'material': material.get_path_name(),
               'ue_cm': [position.x, position.y, position.z],
               'size_cm': [extent.x * 2, extent.y * 2, extent.z * 2]}


def audit(ue, root):
    project = ue.Paths.convert_relative_path_to_full(ue.Paths.project_dir())
    require(Path(project).resolve().samefile(root),
            'Open this study project, not another checkout')
    version = re.match(r'^5\.\d+(?:\.\d+)?', ue.SystemLibrary.get_engine_version())
    require(version, 'Expected Unreal Engine 5')
    info = reference(root)
    measured = validate(info, inspect_level(ue))
    # No user names, project paths, source content or OS details in the report.
    report = {'check': 'placement-and-bounds-only', 'engine': version.group(),
              'source_glb_sha256': info['sha256'], 'tolerance_cm': TOLERANCE_CM,
              'objects': measured}
    out = root / 'Saved' / 'Neonstead'
    out.mkdir(parents=True, exist_ok=True)
    name = datetime.now(timezone.utc).strftime('placement-%Y%m%dT%H%M%S-%fZ.json')
    with (out / name).open('x', encoding='utf8') as stream:
        json.dump(report, stream, indent=2, sort_keys=True, allow_nan=False)
    ue.log(f'Ember Flats: 30 placements, 17 meshes, one material. Saved/Neonstead/{name}')
    return out / name


if __name__ == '__main__':
    import unreal
    audit(unreal, Path(__file__).resolve().parents[1])
