"""Independent GLB contract checks for Blender's *exported files*, not an in-memory mesh."""
from pathlib import Path
from hashlib import sha256
import json
import math
import struct
import sys
import unittest

OUT = Path(sys.argv.pop(1) if len(sys.argv) > 1 else 'out')
EXPECTED = {
    'FieldHabitat': (42, 25), 'WaterCondenser': (51, 25), 'SignalRelay': (55, 30),
    'Campfire': (45, 31), 'Warden': (47, 31), 'Waylights': (48, 26),
    'MemoryBench': (44, 34), 'Lumenleaf': (49, 33),
}


def glb(path):
    raw = path.read_bytes()
    assert struct.unpack_from('<4sII', raw) == (b'glTF', 2, len(raw))
    size, tag = struct.unpack_from('<I4s', raw, 12)
    assert tag == b'JSON'
    payload = json.loads(raw[20:20 + size])
    header = 20 + size
    length, tag = struct.unpack_from('<I4s', raw, header)
    assert tag == b'BIN\0' and length == len(raw) - header - 8
    return payload, raw[header + 8:]


def values(doc, binary, index):
    acc = doc['accessors'][index]
    view = doc['bufferViews'][acc['bufferView']]
    shape = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[acc['type']]
    fmt = '<' + str(shape) + {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}[acc['componentType']]
    size = struct.calcsize(fmt)
    stride = view.get('byteStride', size)
    assert acc.get('byteOffset', 0) + (acc['count'] - 1) * stride + size <= view['byteLength']
    start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    return [struct.unpack_from(fmt, binary, start + i * stride) for i in range(acc['count'])]


class Kit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc, cls.binary = glb(OUT / 'EmberFlats.glb')
        cls.nodes = {n['name']: n for n in cls.doc['nodes']}

    def test_self_contained_shared_atlas(self):
        doc = self.doc
        self.assertEqual(len(doc['buffers']), 1)
        self.assertNotIn('uri', doc['buffers'][0])
        self.assertNotIn('extensionsRequired', doc)
        self.assertNotIn('animations', doc)
        self.assertNotIn('cameras', doc)
        self.assertEqual(len(doc['materials']), 1)
        material = doc['materials'][0]
        self.assertIn('baseColorTexture', material['pbrMetallicRoughness'])
        self.assertIn('emissiveTexture', material)
        self.assertEqual(len(doc['images']), 2)
        for im in doc['images']:
            self.assertNotIn('uri', im)
            view = doc['bufferViews'][im['bufferView']]
            offset = view.get('byteOffset', 0)
            self.assertEqual(self.binary[offset:offset+8], b'\x89PNG\r\n\x1a\n')
            self.assertEqual(struct.unpack_from('>2I', self.binary, offset + 16), (128, 128))
            self.assertEqual(self.binary[offset:offset+view['byteLength']],
                             (OUT / (im['name']+'.png')).read_bytes())
        self.assertLess((OUT / 'EmberFlats.glb').stat().st_size, 3 * 1024**2)

    def test_playfield_anchors(self):
        self.assertEqual(len(self.nodes), len(self.doc['nodes']))
        self.assertTrue(self.nodes.keys() >= EXPECTED.keys())
        for name, (x, y) in EXPECTED.items():
            pos = self.nodes[name].get('translation', [0, 0, 0])
            self.assertEqual(pos, [(x - 47) * 1.5, 0, (y - 28) * 1.5], name)
            self.assertNotIn('scale', self.nodes[name])
            self.assertNotIn('rotation', self.nodes[name])
            self.assertNotIn('matrix', self.nodes[name])
        for node in self.nodes.values():
            self.assertIn('mesh', node)
            self.assertNotIn('children', node)

    def test_origin_and_topology(self):
        triangles = 0
        placed = 0
        for mesh in self.doc['meshes']:
            self.assertEqual(len(mesh['primitives']), 1)
            p = mesh['primitives'][0]
            self.assertEqual(p.get('mode', 4), 4)
            self.assertEqual(p['material'], 0)
            pos, normals, uv = [values(self.doc, self.binary, p['attributes'][name])
                                for name in ('POSITION', 'NORMAL', 'TEXCOORD_0')]
            self.assertTrue(len(pos) == len(normals) == len(uv))
            self.assertTrue(all(math.isfinite(x) and abs(x) < 30 for v in pos for x in v))
            self.assertTrue(all(abs(math.hypot(*v) - 1) < 1e-4 for v in normals))
            self.assertTrue(all(0 < x < 1 for v in uv for x in v))
            if mesh['name'] in EXPECTED:
                self.assertAlmostEqual(min(v[1] for v in pos), 0.0, places=4, msg=mesh['name'])
            idx = [x[0] for x in values(self.doc, self.binary, p['indices'])]
            self.assertEqual(len(idx) % 3, 0)
            self.assertLess(max(idx), len(pos))
            for i in range(0, len(idx), 3):
                a, b, c = (pos[j] for j in idx[i:i+3])
                x, y, z = (j - k for j, k in zip(b, a))
                r, s, t = (j - k for j, k in zip(c, a))
                normal = (y*t-z*s, z*r-x*t, x*s-y*r)
                self.assertGreater(math.hypot(*normal), 1e-9, mesh['name'])
                self.assertGreater(sum(n*o for n,o in zip(normal,normals[idx[i]])), 0, mesh['name'])
                coords = [uv[j] for j in idx[i:i+3]]
                self.assertEqual(len({(int(u*8),int(v*8)) for u,v in coords}),1,mesh['name'])
                (ax,ay),(bx,by),(cx,cy) = coords
                self.assertGreater(abs((bx-ax)*(cy-ay)-(cx-ax)*(by-ay)),1e-10,mesh['name'])
            triangles += len(idx) // 3
        self.assertTrue(500 < triangles < 45000, triangles)
        for node in self.nodes.values():
            p = self.doc['meshes'][node['mesh']]['primitives'][0]
            placed += self.doc['accessors'][p['indices']]['count'] // 3
        self.assertLess(placed, 60000)
        print(f'{len(self.nodes)} objects | {triangles:,} unique, {placed:,} placed triangles | '
              f'{len(self.binary):,} BIN bytes')

    def test_loose_props_match_scene_at_ground(self):
        expected = {mesh['name'] for mesh in self.doc['meshes']}
        self.assertEqual(expected, {p.stem for p in (OUT / 'Modules').glob('*.glb')})
        for name in sorted(expected):
            doc, binary = glb(OUT / 'Modules' / f'{name}.glb')
            self.assertEqual(len(doc['nodes']), 1)
            self.assertEqual(len(doc['meshes']), 1)
            for image in doc['images']:
                view = doc['bufferViews'][image['bufferView']]
                start = view.get('byteOffset', 0)
                self.assertEqual(binary[start:start+view['byteLength']],
                                 (OUT / (image['name']+'.png')).read_bytes())
            node = doc['nodes'][0]
            self.assertEqual(node['name'], name)
            self.assertEqual(node.get('translation', [0, 0, 0]), [0, 0, 0])
            source = self.doc['meshes'][self.nodes[name]['mesh']]['primitives'][0]
            loose = doc['meshes'][node['mesh']]['primitives'][0]
            self.assertEqual(values(doc,binary,loose['indices']),
                             values(self.doc,self.binary,source['indices']))
            for field in ('POSITION', 'NORMAL', 'TEXCOORD_0'):
                self.assertEqual(values(doc, binary, loose['attributes'][field]),
                                 values(self.doc, self.binary, source['attributes'][field]))

    def test_handoff_matches_actual_glb(self):
        manifest = json.loads((OUT / 'EmberFlats.json').read_text())
        self.assertEqual(manifest['sha256'], sha256((OUT / 'EmberFlats.glb').read_bytes()).hexdigest())
        self.assertEqual(set(manifest['objects']), self.nodes.keys())
        for name, node in self.nodes.items():
            x, z, minus_y = node.get('translation', (0, 0, 0))
            anchor = manifest['objects'][name]['ue_cm']
            for actual, expected in zip(anchor, [-100 * minus_y, 100 * x, 100 * z]):
                self.assertAlmostEqual(actual, expected, delta=0.1)
            item = self.doc['meshes'][node['mesh']]['primitives'][0]
            acc = self.doc['accessors'][item['attributes']['POSITION']]
            dims = [100 * (acc['max'][i] - acc['min'][i]) for i in (2,0,1)]
            for a,b in zip(manifest['objects'][name]['size_cm'], dims):
                self.assertAlmostEqual(a,b,delta=.001)
        cam = manifest['camera']
        dx, dy, dz = [b - a for a, b in zip(cam['ue_cm'], cam['aim_cm'])]
        self.assertAlmostEqual(cam['pitch'], math.degrees(math.atan2(dz, math.hypot(dx, dy))), delta=.01)
        self.assertAlmostEqual(cam['yaw'], math.degrees(math.atan2(dy, dx)), delta=.01)


if __name__ == '__main__':
    unittest.main(verbosity=2)
