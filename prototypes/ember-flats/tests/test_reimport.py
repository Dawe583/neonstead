"""Exercise the Blender importer gate on copies of a generated Ember Flats kit."""
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest

from glb_reader import glb

SCRIPT = Path(__file__).with_name('reimport.py').resolve()
KIT = Path('out')


def patch_glb(path, edit):
    """Rewrite one glTF payload, keeping valid chunk sizes and the scene checksum."""
    doc, binary = glb(path)
    payload = bytearray(binary)
    edit(doc, payload)
    data = json.dumps(doc, separators=(',', ':')).encode()
    data += b' ' * (-len(data) % 4)
    header = struct.pack('<4sIII4s', b'glTF', 2, 28 + len(data) + len(payload), len(data), b'JSON')
    path.write_bytes(header + data + struct.pack('<I4s', len(payload), b'BIN\0') + payload)
    if path.name == 'EmberFlats.glb':
        manifest = path.with_suffix('.json')
        info = json.loads(manifest.read_text(encoding='utf8'))
        info['sha256'] = sha256(path.read_bytes()).hexdigest()
        manifest.write_text(json.dumps(info), encoding='utf8')


class Reimport(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.kit = Path(temp.name) / 'Field kit'
        self.kit.mkdir()
        for name in ('EmberFlats.glb', 'EmberFlats.json', 'T_Flats_Color.png', 'T_Flats_Glow.png'):
            shutil.copyfile(KIT / name, self.kit / name)
        modules = self.kit / 'Modules'
        modules.mkdir()
        for path in (KIT / 'Modules').glob('*.glb'):
            shutil.copyfile(path, modules / path.name)
        self.scene = self.kit / 'EmberFlats.glb'
        self.loose = self.kit / 'Modules' / 'Campfire.glb'

    def check_run(self, error=None):
        cmd = [os.environ.get('BLENDER', 'blender'), '-b', '--factory-startup', '--threads', '2',
               '--disable-autoexec', '--python-exit-code', '1', '-P', str(SCRIPT), '--', str(self.kit)]
        run = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                             text=True, timeout=90)
        if error is None:
            self.assertEqual(run.returncode, 0, run.stdout)
            self.assertIn('30 placements, 17 loose modules', run.stdout)
        else:
            self.assertNotEqual(run.returncode, 0, run.stdout)
            self.assertIn(error, run.stdout)

    def test_clean_kit(self):
        self.check_run()

    def test_moved_warden_even_with_updated_checksum(self):
        def move(doc, _):
            warden = next(n for n in doc['nodes'] if n['name'] == 'Warden')
            warden['translation'][0] += .25
        patch_glb(self.scene, move)
        self.check_run('Warden: placement')

    def test_swapped_palette_links(self):
        def swap(doc, _):
            mat = doc['materials'][0]
            base = mat['pbrMetallicRoughness']['baseColorTexture']
            glow = mat['emissiveTexture']
            base['index'], glow['index'] = glow['index'], base['index']
        patch_glb(self.loose, swap)
        self.check_run('Campfire.glb: Base Color')

    def test_loose_pivot_shift(self):
        def shift(doc, _):
            doc['nodes'][0]['translation'] = [0, .01, 0]
        patch_glb(self.loose, shift)
        self.check_run('Campfire: pivot')

    def change_first_component(self, key, delta):
        def change(doc, binary):
            attr = doc['meshes'][0]['primitives'][0]['attributes'][key]
            acc = doc['accessors'][attr]
            view = doc['bufferViews'][acc['bufferView']]
            offset = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
            value, = struct.unpack_from('<f', binary, offset)
            struct.pack_into('<f', binary, offset, value + delta)
        patch_glb(self.loose, change)

    def test_loose_uv_drift_with_unchanged_bounds(self):
        self.change_first_component('TEXCOORD_0', .01)
        self.check_run('Campfire: UV differs')

    def test_loose_vertex_drift_below_bounds_tolerance(self):
        self.change_first_component('POSITION', .0001)
        self.check_run('Campfire: position differs')

    def test_manifest_dimensions(self):
        manifest = self.scene.with_suffix('.json')
        info = json.loads(manifest.read_text(encoding='utf8'))
        info['objects']['SignalRelay']['size_cm'][2] += 1
        manifest.write_text(json.dumps(info), encoding='utf8')
        self.check_run('SignalRelay: dimensions')

    def test_missing_source_normals_even_if_both_imports_match(self):
        def drop_normal(doc, _):
            mesh = next(m for m in doc['meshes'] if m['name'] == 'Campfire')
            del mesh['primitives'][0]['attributes']['NORMAL']
        patch_glb(self.scene, drop_normal)
        patch_glb(self.loose, drop_normal)
        self.check_run('Campfire: missing NORMAL')

    def test_missing_module(self):
        self.loose.unlink()
        self.check_run("module list: missing ['Campfire']")


if __name__ == '__main__':
    if len(sys.argv) > 1 and not sys.argv[1].startswith('-'):
        KIT = Path(sys.argv.pop(1))
    unittest.main(verbosity=2)
