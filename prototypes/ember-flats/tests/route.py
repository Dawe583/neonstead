"""Conservative, static playfield checks on the actual GLB. Not a game or an engine test."""
import json
from math import cos, dist, radians, sin
from pathlib import Path
import unittest

from check import OUT
from glb_reader import glb, values


def swept(a, b, rect):
    """Segment versus a closed axis-aligned rectangle; also handles a == b."""
    lo, hi = 0.0, 1.0
    for start, end, (minimum, maximum) in zip(a, b, rect):
        if start == end:
            if not minimum <= start <= maximum:
                return False
            continue
        t1 = (minimum - start) / (end - start)
        t2 = (maximum - start) / (end - start)
        lo, hi = max(lo, min(t1,t2)), min(hi, max(t1,t2))
        if hi < lo:
            return False
    return True


def bounds(points, extra=0):
    return tuple((min(row)-extra, max(row)+extra) for row in zip(*points))


def above(triangle, height):
    """Clip the near-facing half-space before projecting: lower faces cannot hide the visor."""
    for a,b in zip(triangle, triangle[1:]+triangle[:1]):
        if a[2] >= height:
            yield a
        if (a[2] < height) != (b[2] < height):
            t = (height-a[2]) / (b[2]-a[2])
            yield tuple(x + t*(y-x) for x,y in zip(a,b))


def world_triangles(doc, binary):
    for node in doc['nodes']:
        mesh = doc['meshes'][node['mesh']]['primitives'][0]
        pts = values(doc,binary,mesh['attributes']['POSITION'])
        shift = node.get('translation',(0,0,0))
        # glTF (+X east, +Y up, +Z south) to the handoff's aligned UE centimetres.
        xyz = [(-100*(p[2]+shift[2]),100*(p[0]+shift[0]),100*(p[1]+shift[1])) for p in pts]
        idx = [i[0] for i in values(doc,binary,mesh['indices'])]
        for j in range(0,len(idx),3):
            yield node['name'], [xyz[i] for i in idx[j:j+3]]


class Route(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = json.loads((Path(__file__).resolve().parents[1] / 'Route.json').read_text())
        info = json.loads((OUT / 'EmberFlats.json').read_text())
        cam = info['camera']
        yaw, pitch = radians(cam['yaw']), radians(-cam['pitch'])
        def screen(x,y,z):
            return (-x*sin(yaw)+y*cos(yaw),
                    (x*cos(yaw)+y*sin(yaw))*sin(pitch)+z*cos(pitch))
        cls.eye = staticmethod(lambda p: screen(*p,spec['eye_cm']))
        cls.path = spec['points']
        cls.width = cam['width_cm']
        cls.height = cls.width * cam['aspect'][1] / cam['aspect'][0]
        cls.center = screen(*cam['aim_cm'])
        cls.objects = info['objects']
        cls.walk,cls.sight,cls.edges = [],[],[]
        for name, tri in world_triangles(*glb(OUT / 'EmberFlats.glb')):
            projected = [screen(*point) for point in tri]
            cls.edges.append((name,bounds(projected)))
            if name == 'Warden':
                continue
            low,high = min(p[2] for p in tri),max(p[2] for p in tri)
            if high > spec['step_cm'] and low < spec['height_cm']:
                cls.walk.append((name,bounds([p[:2] for p in tri],spec['radius_cm'])))
            if high >= spec['eye_cm']:
                facing = [screen(*point) for point in above(tri,spec['eye_cm'])]
                cls.sight.append((name,bounds(facing)))

    def test_subjects_fit_the_fixed_camera(self):
        for name, box in self.edges:
            for (lo,hi), span, center in zip(box, (self.width,self.height), self.center):
                self.assertGreater(lo,center-.5*span,name)
                self.assertLess(hi,center+.5*span,name)

    def test_floor_route_and_view(self):
        stops = [p for p in self.path if 'stop' in p]
        self.assertEqual([p['stop'] for p in stops],
                         ['Warden','FieldHabitat','WaterCondenser','SignalRelay'])
        self.assertEqual(stops[0]['at'],self.objects['Warden']['ue_cm'][:2])
        for p in stops[1:]:
            name = p['stop']
            self.assertLessEqual(dist(p['at'],p['contact_cm']),95,name)
            self.assertLess(dist(p['contact_cm'],self.objects[name]['ue_cm'][:2]),360,name)
        for start,end in zip(self.path,self.path[1:]):
            a,b = start['at'],end['at']
            walk = {name for name,rect in self.walk if swept(a,b,rect)}
            self.assertFalse(walk,(a,b,walk))
            u,v = self.eye(a),self.eye(b)
            blocked = {name for name,rect in self.sight if swept(u,v,rect)}
            self.assertFalse(blocked,(a,b,blocked))

    def test_known_bad_shortcuts_are_rejected(self):
        self.assertTrue(any(name == 'Campfire' and swept((-450,0),(-450,-540),rect)
                            for name,rect in self.walk))
        self.assertTrue(any(name == 'Waypost_02' and swept(self.eye((-150,-750)),self.eye((-150,600)),rect)
                            for name,rect in self.sight))


if __name__ == '__main__':
    unittest.main(verbosity=2)
