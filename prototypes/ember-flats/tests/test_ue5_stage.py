"""U2 offline acceptance: real Ember Flats kit plus simulated editor data, never UE evidence."""
from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import ue5_audit as probe


def run(script, *args):
    return subprocess.run([sys.executable, '-B', ROOT / 'tools' / script, *args],
                          capture_output=True, text=True, timeout=100, cwd=ROOT)


def rows(info):
    return [{'label': name, 'mesh': item['module'], 'material': 'Enamel',
             'ue_cm': list(item['ue_cm']), 'size_cm': list(item['size_cm'])}
            for name, item in info['objects'].items()]


def fake_editor(root, objects):
    """Match only the editor calls being tested. No project or graphics runtime is loaded."""
    def vector(v):
        return SimpleNamespace(x=v[0], y=v[1], z=v[2])

    def actor(row):
        mesh = SimpleNamespace(get_path_name=lambda: '/Game/' + row['mesh'])
        material = SimpleNamespace(get_path_name=lambda: '/Game/' + row['material'])
        component = SimpleNamespace(
            get_editor_property=lambda key: mesh if key == 'static_mesh' else None,
            get_world_location=lambda: vector(row['ue_cm']),
            get_num_materials=lambda: 1, get_material=lambda index: material,
            half=vector([v / 2 for v in row['size_cm']]))
        return SimpleNamespace(get_actor_label=lambda create: row['label'],
                               get_components_by_class=lambda cls: [component])

    wrapper = SimpleNamespace(get_components_by_class=lambda cls: [])
    actors = [wrapper] + [actor(row) for row in objects]
    subsystem = SimpleNamespace(get_all_level_actors=lambda: actors)
    return SimpleNamespace(
        Paths=SimpleNamespace(project_dir=lambda: str(root), convert_relative_path_to_full=str),
        SystemLibrary=SimpleNamespace(get_engine_version=lambda: '5.7.1-synthetic-build',
                                      get_component_bounds=lambda c: (None, c.half, None)),
        StaticMeshComponent=object, InstancedStaticMeshComponent=type('Instanced', (), {}),
        EditorActorSubsystem=object, get_editor_subsystem=lambda cls: subsystem, log=lambda s: None)


class Stage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory(prefix='UE5 study ')
        cls.addClassCleanup(temp.cleanup)
        cls.folder = Path(temp.name)
        cls.archive = cls.folder / 'Art kit.zip'
        result = run('package.py', 'pack', cls.archive)
        if result.returncode:
            raise RuntimeError(result.stdout + result.stderr)
        cls.digest = sha256(cls.archive.read_bytes()).hexdigest()
        cls.target = cls.folder / 'Isolated study'
        result = run('ue5_stage.py', cls.archive, cls.target, '--sha256', cls.digest)
        if result.returncode:
            raise RuntimeError(result.stdout + result.stderr)
        cls.info = probe.reference(cls.target)

    def setUp(self):
        self.items = rows(self.info)
        self.by_name = {r['label']: r for r in self.items}

    def reject(self, phrase):
        with self.assertRaisesRegex(ValueError, phrase):
            probe.validate(self.info, self.items)

    def test_scoped_workspace(self):
        root = self.target
        project = json.loads((root / 'NeonsteadStudy.uproject').read_bytes())
        self.assertEqual(project['Plugins'], [{'Name': 'PythonScriptPlugin', 'Enabled': True}])
        self.assertEqual(len(list(root.rglob('*.glb'))), 18)
        self.assertEqual(list((root / 'Content').iterdir()), [])
        self.assertEqual((root / 'Tools/ue5_audit.py').read_bytes(),
                         (ROOT / 'tools/ue5_audit.py').read_bytes())
        self.assertFalse(any((root / 'SourceArt').rglob('*.py')))

    def test_no_overwrites_wrong_digest_or_output_in_game(self):
        for target, digest, text in [
            (self.target, self.digest, 'existing folders'),
            (self.folder / 'Wrong', 'f' * 64, 'SHA-256'),
            (ROOT / 'out/NoProject', self.digest, 'outside the web checkout'),
        ]:
            with self.subTest(reason=text):
                result = run('ue5_stage.py', self.archive, target, '--sha256', digest)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(text, result.stderr)
                if target != self.target:
                    self.assertFalse(target.exists())

    def test_scene_integrity_before_editor_read(self):
        with tempfile.TemporaryDirectory(dir=self.folder) as tmp:
            root = Path(tmp)
            (root / 'Tools').mkdir()
            (root / 'Tools/reference.json').write_bytes((self.target / 'Tools/reference.json').read_bytes())
            source = root / 'SourceArt/out'
            source.mkdir(parents=True)
            manifest = source / 'EmberFlats.json'
            manifest.write_bytes(b'{}')
            with self.assertRaisesRegex(ValueError, 'Manifest changed'):
                probe.reference(root)
            manifest.write_bytes((self.target / 'SourceArt/out/EmberFlats.json').read_bytes())
            (source / 'EmberFlats.glb').write_bytes(b'altered')
            with self.assertRaisesRegex(ValueError, 'Scene changed'):
                probe.reference(root)

    def test_synthetic_capture_is_scoped_and_path_free(self):
        fake = fake_editor(self.target, self.items)
        with self.assertRaisesRegex(ValueError, 'Open this study'):
            probe.audit(fake, self.folder)
        report = probe.audit(fake, self.target)
        raw = report.read_text(encoding='utf8')
        self.assertNotIn(str(self.target), raw)
        self.assertNotIn('/Game/', raw)
        self.assertNotIn('synthetic-build', raw)
        self.assertEqual(json.loads(raw)['objects']['Warden']['size_cm'][2], 186)
        self.assertEqual(len(json.loads(raw)['objects']), 30)
        self.assertEqual(json.loads(raw)['source_glb_sha256'], self.info['sha256'])
        self.by_name['Warden']['ue_cm'][0] += 3
        with self.assertRaisesRegex(ValueError, 'Warden'):
            probe.audit(fake_editor(self.target, self.items), self.target)
        self.assertEqual(list(report.parent.glob('*.json')), [report])

    def test_placement_diagonal_drift_and_tolerance(self):
        self.by_name['Warden']['ue_cm'][0] += 1
        self.assertEqual(len(probe.validate(self.info, self.items)), 30)
        self.by_name['Warden']['ue_cm'][1] += .5
        self.reject('Warden: world pivot')

    def test_swapped_axes_wrong_scale_and_bad_values(self):
        for index, value in [(0, 760), (1, 7.6), (2, float('nan')), (2, float('inf'))]:
            with self.subTest(index=index, value=value):
                self.setUp()
                self.by_name['FieldHabitat']['size_cm'][index] = value
                self.reject('FieldHabitat')

    def test_unexpected_missing_and_duplicate(self):
        item = self.items.pop()
        self.reject('Missing')
        self.items.append(item)
        self.items.append(deepcopy(item))
        self.reject('duplicate placement')
        self.items[-1]['label'] = 'LooseModule'
        self.reject('unexpected mesh')

    def test_missing_or_split_material(self):
        self.by_name['Campfire']['material'] = ''
        self.reject('Campfire: missing')
        self.by_name['Campfire']['material'] = 'Other'
        self.reject('shared material')

    def test_mesh_alias_and_lost_instances(self):
        self.by_name['LanternTree_01']['mesh'] = 'Other'
        self.reject('no longer share')
        self.by_name['LanternTree_01']['mesh'] = 'LanternTree'
        self.by_name['FieldHabitat']['mesh'] = 'Warden'
        self.reject('17 distinct')


if __name__ == '__main__':
    unittest.main(verbosity=2)
