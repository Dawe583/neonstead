"""Small faceted modelling primitives. Coordinates are Blender metres, Z up.

One indexed mesh per reusable prop. All faces sample centres of a shared pair of
palette atlases; random UV padding and per-part materials are both unnecessary.
"""
from math import cos, sin, tau
import binascii
import struct
import zlib

import bpy
from mathutils import Vector

# Each row occupies eight swatches in the same 128 px texture. Bands echo the
# warm glass, rose dust and cool slate of the game's Ember Flats district.
PIGMENTS = {
    'ink':'211F36', 'night':'303149', 'iron':'44445A', 'carbon':'57516A',
    'tin':'767087', 'zinc':'9596A0', 'ash':'B8BDCB', 'linen':'EBE2CD',
    'wine':'6A3F51', 'rust':'904E46', 'clay':'B06652', 'burnt':'D37C56',
    'copper':'E3986A', 'brass':'F0B877', 'sand':'F9D59B', 'chalk':'FFF0CF',
    'basalt':'493448', 'shale':'704451', 'marl':'9C5C60', 'dust':'BE7771',
    'blush':'D88A75', 'peach':'EA9C7D', 'tram':'A56059', 'path':'E9AD88',
    'pine':'193F4D', 'marine':'245769', 'lagoon':'337B83', 'mint':'6AB9A6',
    'aqua':'91DAC2', 'fern':'476D5F', 'leaf':'83AB72', 'sage':'BDCD88',
    'grape':'553D68', 'dusk':'785783', 'orchid':'B17498', 'coral':'EA7678',
    'flag':'F49A78', 'scarlet':'C34146', 'teal':'3CA4AB', 'blue':'6384A0',
    'bronze':'8E673E', 'oat':'BE9659', 'sun':'FFCA6F', 'mustard':'D68B31',
    'snow':'E7F5E9', 'hood':'DD613F', 'suit':'4A5C77', 'boots':'282E41',
    'lamp':'FFCA6E', 'halo':'FFE1A8', 'amber':'FF8137', 'fire':'FF4526',
    'ice':'8CF6EE', 'signal':'46E6DE', 'beacon':'FF5D87', 'nova':'FFF1D4',
    'plum':'836381', 'steel':'64738C', 'berry':'B74D76', 'lilac':'E5ABC1',
    'lake':'397E9D', 'straw':'DBAF62', 'rose':'FAC0A1', 'lumen':'C5EE81',
}
LIGHT = {'lamp', 'halo', 'amber', 'fire', 'ice', 'signal', 'beacon', 'nova', 'lumen'}
SLOT = {key: i for i, key in enumerate(PIGMENTS)}
assert len(SLOT) == 64


def swatch_image(folder, emission):
    """Write deterministic RGB8 sRGB PNGs, no author paths or ancillary data."""
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', binascii.crc32(tag + data))

    colors = [bytes.fromhex(c if not emission or k in LIGHT else '000000') for k, c in PIGMENTS.items()]
    rows = [(b'\0' + b''.join(c * 16 for c in colors[k:k+8])) * 16 for k in range(0, 64, 8)]
    raw = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 128, 128, 8, 2, 0, 0, 0))
    path = folder / ('T_Flats_Glow.png' if emission else 'T_Flats_Color.png')
    path.write_bytes(raw + chunk(b'IDAT', zlib.compress(b''.join(rows), 9)) + chunk(b'IEND', b''))
    image = bpy.data.images.load(str(path))
    image.pack()
    image.filepath = '//' + path.name
    return image


def palette(folder):
    mat = bpy.data.materials.new('M_EmberEnamel')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    surface = nodes.get('Principled BSDF')
    surface.inputs['Metallic'].default_value = .07
    surface.inputs['Roughness'].default_value = .70
    surface.inputs['Emission Strength'].default_value = 1.0
    for i, target in enumerate(('Base Color', 'Emission Color')):
        texture = nodes.new('ShaderNodeTexImage')
        texture.image = swatch_image(folder, bool(i))
        texture.interpolation = 'Closest'
        texture.location = (-500, 300 - 350 * i)
        mat.node_tree.links.new(texture.outputs['Color'], surface.inputs[target])
    return mat


def corners(w, d, cut=0):
    a, b = w/2, d/2
    if not cut:
        return [(-a,-b), (a,-b), (a,b), (-a,b)]
    c = min(cut, a*.90, b*.90)
    return [(-a+c,-b), (a-c,-b), (a,-b+c), (a,b-c),
            (a-c,b), (-a+c,b), (-a,b-c), (-a,-b+c)]


def circle(n, phase=0):
    return [(cos(phase + tau*i/n), sin(phase + tau*i/n)) for i in range(n)]


def ring(center, xy, sx=1, sy=1):
    a, b, h = center
    return [(a+x*sx, b+y*sy, h) for x, y in xy]


class Prop:
    def __init__(self, name, location=(0, 0, 0)):
        self.name, self.location = name, location
        self.verts, self.faces, self.ids = [], [], []

    def face(self, indices, color):
        self.faces.append(tuple(indices))
        self.ids.append(SLOT[color])

    def loft(self, rings, sides, caps=None):
        """Connect counter-clockwise profiles, bottom to top; local right-handed faces."""
        n = len(rings[0])
        base = len(self.verts)
        for pts in rings:
            assert len(pts) == n
            self.verts.extend(pts)
        if isinstance(sides, str):
            sides = [sides] * (len(rings)-1)
        assert len(sides) == len(rings)-1
        if caps is None:
            caps = (sides[0], sides[-1])
        if caps[0]:
            self.face(range(base+n-1, base-1, -1), caps[0])
        for j, color in enumerate(sides):
            for i in range(n):
                a, b = base + j*n+i, base + j*n+(i+1)%n
                self.face((a,b,b+n,a+n), color if isinstance(color,str) else color[i % len(color)])
        if caps[1]:
            top = base + n * (len(rings)-1)
            self.face(range(top, top+n), caps[1])

    def slab(self, x, y, z, w, d, h, color, cut=0, top=None):
        """z is the *bottom* face, not the centre; all pivots rest on the ground."""
        profile = corners(w, d, cut)
        self.loft([ring((x,y,z), profile), ring((x,y,z+h), profile)], color, (color, top or color))

    def drum(self, x, y, z, radius, h, color, n=10, end=None, top=None):
        profile = circle(n, .5*tau/n)
        r2 = radius if end is None else end
        self.loft([ring((x,y,z),profile,radius,radius), ring((x,y,z+h),profile,r2,r2)],
                  color, (color, top or color))

    def beam(self, a, b, radius, color, n=6, end=None):
        """Closed faceted beam from endpoint to endpoint, independently tiltable."""
        direction = Vector(b) - Vector(a)
        assert direction.length > 1e-5
        rot = direction.to_track_quat('Z', 'Y')
        axis = [rot @ Vector((x,y,0)) for x, y in circle(n, .5*tau/n)]
        self.loft([[tuple(Vector(center) + p*size) for p in axis]
                   for center, size in ((a,radius), (b,radius if end is None else end))], color)

    def wire(self, a, b, drop, radius=.025, color='ink', steps=10):
        def at(t):
            return tuple(Vector(a).lerp(Vector(b), t) - Vector((0,0,4*t*(1-t)*drop)))
        for j in range(steps):
            self.beam(at(j/steps), at((j+1)/steps), radius, color, 4)
        return at

    def finish(self, material, collection):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.materials.append(material)
        if mesh.validate():
            raise ValueError(f'Invalid mesh {self.name}')
        uv = mesh.uv_layers.new(name='Swatch')
        # Give each triangle a non-zero UV area for tangent calculation. Even the
        # longest UV diagonal remains inside its 16-pixel swatch, with a guard band.
        coords = []
        for face, slot in zip(mesh.polygons, self.ids, strict=True):
            for i in range(face.loop_total):
                angle = tau*i/face.loop_total
                coords.extend(((slot%8 + .5 + .18*cos(angle))/8,
                               1 - (slot//8 + .5 - .18*sin(angle))/8))
        uv.data.foreach_set('uv', coords)
        mesh.update()
        obj = bpy.data.objects.new(self.name, mesh)
        obj.location = self.location
        collection.objects.link(obj)
        return obj
