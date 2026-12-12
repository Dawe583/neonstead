"""Exercise the private handoff CLI on real GLBs. Mutate only temporary copies."""
from copy import copy
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

KIT = Path('out')
ROOT = Path(__file__).resolve().parents[1]


def run(*args, env=None):
    return subprocess.run([sys.executable, '-B', ROOT / 'tools' / 'package.py', *args],
                          text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=120, env=env)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


class Handoff(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory(prefix='Field handoff ')
        cls.addClassCleanup(temp.cleanup)
        cls.root = Path(temp.name)
        cls.archive = cls.root / 'Art kit.zip'
        cls.build = run('pack', cls.archive, '--out', KIT)

    def setUp(self):
        self.assertEqual(self.build.returncode, 0, self.build.stdout)
        temp = tempfile.TemporaryDirectory(dir=self.root)
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.target = self.folder / 'Clean kit'

    def copy_assets(self):
        folder = self.folder / 'Second build'
        (folder / 'Modules').mkdir(parents=True)
        for name in ('EmberFlats.glb', 'EmberFlats.json', 'T_Flats_Color.png', 'T_Flats_Glow.png'):
            shutil.copyfile(KIT / name, folder / name)
        for path in (KIT / 'Modules').glob('*.glb'):
            shutil.copyfile(path, folder / 'Modules' / path.name)
        return folder

    def test_only_the_kit_survives_and_an_independent_recipient_can_check_it(self):
        result = run('unpack', self.archive, self.target, '--sha256', digest(self.archive))
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn(digest(self.archive), self.build.stdout)
        for log in (self.build.stdout, result.stdout):
            self.assertIn('Ran 5 tests', log)
            self.assertIn('Ran 3 tests', log)
            self.assertIn('Blender import passed: 30 placements, 17 loose modules', log)
        if os.name == 'posix':
            self.assertFalse(self.archive.stat().st_mode & 0o077)
            self.assertFalse(self.target.stat().st_mode & 0o077)
        scene = json.loads((KIT / 'EmberFlats.json').read_bytes())
        modules = {item['module'] for item in scene['objects'].values()}
        expected = {'Route.json', 'UE5.md', 'PROVENANCE.md', 'out/EmberFlats.json',
                    'out/EmberFlats.glb', 'out/T_Flats_Color.png', 'out/T_Flats_Glow.png'}
        expected.update(f'out/Modules/{name}.glb' for name in modules)
        with ZipFile(self.archive) as archive:
            names = archive.namelist()
            self.assertEqual(names, sorted(expected | {'SHA256SUMS'}))
            self.assertEqual({p.relative_to(self.target).as_posix()
                              for p in self.target.rglob('*') if p.is_file()}, set(names))
            for name in expected:
                source = KIT / name[4:] if name.startswith('out/') else ROOT / name
                extracted = self.target / name
                self.assertEqual(extracted.read_bytes(), source.read_bytes(), name)
                if os.name == 'posix':
                    self.assertFalse(extracted.stat().st_mode & 0o077)
            sums = ''.join(f'{digest(self.target / name)}  {name}\n' for name in sorted(expected))
            self.assertEqual(archive.read('SHA256SUMS'), sums.encode())

    def test_no_source_paths_timestamps_working_files_or_caches(self):
        folder = self.copy_assets()
        for file in folder.rglob('*'):
            os.utime(file, (1600000000, 1600000000))
        for name in ('Preview.png', 'EmberFlats.blend', 'Modules/.DS_Store', 'debug.log'):
            (folder / name).write_bytes(b'private-marker')
        second = self.folder / 'Second.zip'
        result = run('pack', second, '--out', folder)
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(digest(second), digest(self.archive))
        for marker in (b'private-marker', bytes(folder), bytes(KIT.resolve()), bytes(ROOT)):
            self.assertNotIn(marker, second.read_bytes())

    def assert_rejected(self, folder, affected):
        result = run('pack', self.target, '--out', folder)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(affected, result.stdout)
        self.assertFalse(self.target.exists())

    def test_missing_stale_and_substituted_modules_stop_publication(self):
        folder = self.copy_assets()
        old = folder / 'Modules' / 'Campfire.glb'
        stale = old.with_name('Abandoned.GLB')
        stale.write_bytes(old.read_bytes())
        self.assert_rejected(folder, stale.name)
        stale.unlink()
        old.unlink()
        self.assert_rejected(folder, old.name)
        old.write_bytes((folder / 'Modules' / 'Warden.glb').read_bytes())
        self.assert_rejected(folder, old.name)

    def test_extra_metadata_in_a_valid_manifest_is_not_shipped(self):
        folder = self.copy_assets()
        manifest = folder / 'EmberFlats.json'
        data = json.loads(manifest.read_bytes())
        data['private'] = str(self.folder)
        manifest.write_text(json.dumps(data))
        self.assert_rejected(folder, manifest.name)

    @unittest.skipUnless(os.name == 'posix', 'needs local symlink support')
    def test_symlink_even_to_a_matching_file_is_not_a_source(self):
        folder = self.copy_assets()
        file = folder / 'T_Flats_Glow.png'
        file.unlink()
        file.symlink_to((KIT / file.name).resolve())
        self.assert_rejected(folder, file.name)

    def test_wrong_external_digest_and_existing_destinations_fail_closed(self):
        result = run('unpack', self.archive, self.target, '--sha256', '0' * 64)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('SHA-256', result.stdout)
        self.assertFalse(self.target.exists())
        self.target.mkdir()
        self.assertNotEqual(run('unpack', self.archive, self.target,
                                '--sha256', digest(self.archive)).returncode, 0)
        self.assertFalse(list(self.target.iterdir()))
        self.assertNotEqual(run('pack', self.archive, '--out', KIT).returncode, 0)
        self.assertIn(digest(self.archive), self.build.stdout)

    @unittest.skipUnless(shutil.which('true'), 'requires an executable that exits 0 without importing')
    def test_zero_exit_without_an_import_is_not_a_pass(self):
        result = run('unpack', self.archive, self.target, '--sha256', digest(self.archive),
                     env={**os.environ, 'BLENDER': shutil.which('true')})
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('reimport.py', result.stdout)
        self.assertFalse(self.target.exists())

    def test_tampering_even_with_a_new_outer_digest(self):
        for fault in ('bad sums', 'unexpected file', 'symlink', 'wrong route'):
            with self.subTest(fault=fault):
                changed = self.folder / 'Changed.zip'
                with ZipFile(self.archive) as source, ZipFile(changed, 'w') as archive:
                    original = source.read('Route.json')
                    route = json.loads(original)
                    route['points'][0]['at'][0] += 1
                    damaged = json.dumps(route).encode()
                    for entry in source.infolist():
                        info, data = copy(entry), source.read(entry)
                        if info.filename == 'Route.json':
                            if fault in ('bad sums', 'wrong route'):
                                data = damaged
                            elif fault == 'symlink':
                                info.external_attr = (stat.S_IFLNK | 0o777) << 16
                        if info.filename == 'SHA256SUMS' and fault == 'wrong route':
                            old = sha256(original).hexdigest()
                            data = data.replace(old.encode(), sha256(damaged).hexdigest().encode())
                        archive.writestr(info, data)
                    if fault == 'unexpected file':
                        archive.writestr('../outside', b'not art')
                result = run('unpack', changed, self.target, '--sha256', digest(changed))
                self.assertNotEqual(result.returncode, 0, result.stdout)
                if fault == 'wrong route':
                    self.assertIn('test_floor_route_and_view', result.stdout)
                self.assertFalse(self.target.exists())
                self.assertFalse((self.folder / 'outside').exists())


if __name__ == '__main__':
    if len(sys.argv) > 1 and not sys.argv[1].startswith('-'):
        KIT = Path(sys.argv.pop(1))
    unittest.main(verbosity=2)
