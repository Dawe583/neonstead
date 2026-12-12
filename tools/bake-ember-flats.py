"""Neonstead · the relay at Ember Flats, an original orthographic title plate.

    blender -b --factory-startup --python-exit-code 1 -P tools/bake-ember-flats.py

Built from native geometry; no external models, fonts or textures. Keep the lamp
at (524, 87) in sync with titleLayout.ts. Optional: append "-- path/to/scene.blend"
to keep an editable scene outside the shipped game. Tested with Blender 4.3.
"""

from math import cos, sin, sqrt, pi
from pathlib import Path
from random import Random
import sys
import bpy

if not bpy.app.background:
    raise RuntimeError('Run the generator in a fresh background process; it creates a new scene.')

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/ui/art/ember-flats.png'
W, H = 640, 360
rand = Random(54681)
pick, roll = rand.choice, rand.randint
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 1
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 0
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.resolution_percentage = 100
scene.render.filter_size = .01
scene.view_settings.view_transform = 'Standard'
scene.render.dither_intensity = 0
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.compression = 100
scene.render.filepath = str(OUT)
camera = bpy.data.cameras.new('640 px · orthographic')
camera.type, camera.ortho_scale, camera.clip_end = 'ORTHO', W, 4000
scene.camera = bpy.data.objects.new('Ember Flats', camera)
scene.collection.objects.link(scene.camera)
scene.camera.location = (W / 2, -1100, H / 2)
scene.camera.rotation_euler = (pi / 2, 0, 0)

# Every face carries a flat palette swatch; no real-time lighting is needed.
mat = bpy.data.materials.new('Frontier ink')
mat.use_nodes = True
nodes = mat.node_tree.nodes
nodes.clear()
paint = nodes.new('ShaderNodeVertexColor')
paint.layer_name = 'Ink'
light = nodes.new('ShaderNodeEmission')
out = nodes.new('ShaderNodeOutputMaterial')
mat.node_tree.links.new(paint.outputs['Color'], light.inputs['Color'])
mat.node_tree.links.new(light.outputs['Emission'], out.inputs['Surface'])


def rgb(c):
    return tuple(bytes.fromhex(c))


def mix(a, b, t):
    return bytes(round(x + (y - x) * t) for x, y in zip(rgb(a), rgb(b))).hex()


def linear(n):
    v = n / 255
    return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4


verts, faces, colors = [], [], []
depth = 900


def layer(name):
    """Flush one independently editable set of faces into the Blender scene."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    attr = mesh.color_attributes.new(name='Ink', type='FLOAT_COLOR', domain='CORNER')
    attr.data.foreach_set('color', colors)
    scene.collection.objects.link(bpy.data.objects.new(name, mesh))
    verts.clear()
    faces.clear()
    colors.clear()


def face(points, c):
    n = len(verts)
    verts.extend(points)
    faces.append(tuple(range(n, len(verts))))
    colors.extend([*(linear(v) for v in rgb(c)), 1.] * len(points))


def poly(points, c):
    global depth
    depth -= .003
    face([(x, depth, H - y) for x, y in points], c)


def rect(x, y, w, h, c):
    if min(w, h) > 0:
        poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], c)


def line(x, y, a, b, c, size=1):
    dx, dy = a - x, b - y
    sx, sy = (0, size) if abs(dx) >= abs(dy) else (size, 0)
    poly([(x, y), (a, b), (a + sx, b + sy), (x + sx, y + sy)], c)


def oval(x, y, rx, ry, c, steps=32):
    poly([(x + rx * cos(i * 2 * pi / steps), y + ry * sin(i * 2 * pi / steps))
          for i in range(steps)], c)


def spark(x, y, c):
    rect(x - 2, y, 5, 1, c)
    rect(x, y - 2, 1, 5, c)
    rect(x, y, 1, 1, 'fff7d9')


def gradient(stops, stride=3):
    for (y, a), (end, b) in zip(stops, stops[1:]):
        for i in range(y, end, stride):
            c = mix(a, b, (i - y) / (end - y))
            rect(-1, i, W + 2, stride + 1, c)
            for _ in range(60):
                rect(roll(0, W), i - 1, roll(1, 6), 1, c)


gradient([(0, '171831'), (42, '2a2a51'), (90, '635084'), (134, 'bf6c8a'),
          (161, 'f89479'), (194, 'ffcf87'), (222, 'ef8966'), (360, '382446')])
for _ in range(215):
    x, y = roll(0, W), roll(0, 132)
    c = pick(['716293', '9389b0', '8b82b1', 'c9bfcd', 'f7d8ba'])
    if roll(0, 15) == 1:
        spark(x, y, c)
    else:
        rect(x, y, 1, 1, c)
# Two streaks high over the mast, plus a small trailing moon.
for x, y, length in [(568, 24, 24), (546, 33, 12)]:
    line(x, y, x + length, y - length * .41, '8e81ae')
    rect(x, y, 3, 1, 'fff0ca')
oval(320, 52, 8, 8, 'fbc69c')
oval(318, 50, 7, 7, '5e527f')
layer('01 · first light')

# The ring is split at the plane of the planet, not a line drawn over it.
def ring(front):
    for r, width, c in [(117, 1, 'd198a5'), (112, 3, 'ffcf9f'), (105, 2, 'f19c87'),
                        (101, 1, '936586'), (97, 1, 'ffe1af')]:
        def point(i, offset):
            t = (i / 120 + (0 if front else 1)) * pi
            a, b = (r - offset) * cos(t), (r - offset) * .19 * sin(t)
            return 407 + a * .94 + b * .342, 105 - a * .342 + b * .94 - offset * (.24 if front else -.24)
        for i in range(120):
            poly([point(i, 0), point(i + 1, 0), point(i + 1, width), point(i, width)], c)


ring(False)
oval(407, 105, 66, 66, 'ffa584', 120)
oval(407, 105, 64, 64, 'ffdb9a', 120)
for j in range(-63, 64):
    half = int(sqrt(64 ** 2 - j ** 2))
    t = (j + 64) / 128
    y = 105 + j
    ridge = int(3 * sin(j * .17) + 1.7 * sin(j * .42))
    shadow = int(half * (.14 - .75 * t + .26 * sin(t * pi)) + ridge)
    c = mix('ffe8ac', 'ec7a76', round(t * 11) / 11)
    rect(407 - half, y, half * 2, 1, c)
    rect(407 - half, y, half + shadow, 1, mix('df8b87', '9c5278', round(t * 8) / 8))
    rect(407 - half, y, (half + shadow) * .52, 1, mix('a17493', '8b4e79', round(t * 8) / 8))
    for _ in range(2):
        x = roll(407 - half, 407 + half - 2)
        rect(x, y, min(roll(1, 8), 407 + half - x), 1,
             mix('c57b87', '985578', t) if x < 407 + shadow else mix(c, 'ffc589', .5))
    rect(405 + half, y, 2, 1, 'ffe5ad')
ring(True)
layer('02 · ringed planet')

# Illuminated cloud shelves in several depth bands.
def cloud(x, y, w, c, edge):
    for i in range(13):
        px = x + roll(0, w)
        py = y - roll(0, 4)
        width = roll(6, max(8, w // 2))
        rect(px, py, width, roll(1, 4), c)
        if i % 4 == 0:
            rect(px - 8, py + 3, width, 1, edge)
    rect(x - 16, y + 3, w + 10, 1, edge)


for cloud_pos in [(247, 100, 91), (468, 113, 48), (571, 85, 68), (12, 123, 123)]:
    cloud(*cloud_pos, '9c6287', 'de8087')
for cloud_pos in [(293, 145, 78), (436, 137, 67), (517, 153, 94), (129, 165, 94)]:
    cloud(*cloud_pos, 'ed8c7e', 'ffc08c')
for _ in range(68):
    rect(roll(0, 640), roll(154, 185), roll(3, 28), 1, pick(['ffbf89', 'ffa276', 'f3937e']))
layer('03 · coral vapour')


def mesa(x, y, w, h, flank, face_c, edge):
    cut = w * .15
    poly([(x - cut, y), (x, y - h * .42), (x + 2, y - h * .78),
          (x + cut, y - h), (x + w - cut, y - h), (x + w, y - h * .87),
          (x + w + 2, y - h * .35), (x + w + cut, y)], flank)
    poly([(x - cut, y), (x, y - h * .47), (x + 2, y - h * .8), (x + cut, y - h),
          (x + w * .44, y - h), (x + w * .39, y - h * .69),
          (x + w * .26, y - h * .4), (x + w * .22, y)], face_c)
    rect(x + cut, y - h, w - cut * 2, 1, edge)
    for _ in range(max(2, int(w / 5))):
        rect(roll(int(x + 2), int(x + w * .9)), y - h + roll(1, max(2, int(h * .32))),
             roll(1, 2), roll(1, max(2, int(h * .46))), pick([face_c, flank]))


for bottom, c, lit, rim in [(194, 'd47578', 'ec896d', 'ffbd82'), (211, '945474', 'bf6670', 'f48c71')]:
    rect(0, bottom - 4, W, 22, c)
    for x in range(-12, W + 8, 22):
        r = 1 if x < 300 or x > 465 else .45
        mesa(x, bottom, roll(14, 53), int(roll(12, 60) * r), c, lit, rim)
# The viaduct and a short train disappearing into the pass.
for x in range(166, 620, 24):
    rect(x, 191, 6, 40, '754360')
    rect(x, 191, 2, 40, 'cc7466')
    line(x - 8, 191, x + 3, 204, '70425e', 2)
    line(x + 10, 191, x + 4, 201, '70425e', 2)
rect(166, 188, 455, 5, '5a3d60')
rect(166, 187, 455, 1, 'ffd697')
for i in range(3):
    x = 349 + i * 18
    rect(x, 181, 17, 6, '7e455d')
    rect(x + 1, 180, 15, 1, 'f8a276')
    for j in range(4):
        rect(x + j * 4 + 1, 182, 3, 2, 'ffd991')
rect(400, 184, 3, 2, 'fff0b0')
for i in range(8):
    rect(332 - 4 * i, 184, 2, 1, 'ffac79')
for x, y, w, h in [(212, 233, 81, 80), (280, 231, 30, 53), (300, 235, 27, 38),
                    (544, 230, 83, 86), (604, 222, 29, 103), (631, 228, 32, 111)]:
    mesa(x, y, w, h, '51385b', '854862', 'c16969')
layer('04 · copper mesas and maglev')

# The face of the ridge. Long angular ledges catch the last light.
for i, (base, c, edge) in enumerate([(219, '714058', 'b56761'), (246, '452f4f', '935260'),
                                     (273, '27213e', '69405d'), (301, '17172f', '382744')]):
    for x in range(-10, W, 20):
        y = int(base + 13 * sin(x / 60 + i * 2.1) + 4 * sin(x / 24) + roll(-3, 3))
        rect(x, y, 26, H - y + 1, c)
        rect(x, y, 24, 2, edge)
        for _ in range(5):
            rect(x + roll(0, 19), y + roll(1, 18), roll(2, 9), roll(1, 3), edge)
for i in range(62):
    x, y = roll(24, W - 12), roll(205, 244)
    if 280 < x < 480:
        rect(x, y, roll(1, 4), 1, pick(['fca469', 'ffe89e', 'b46e6e']))
# A switchback trail of paired lamps reveals the scale of the valley.
for i in range(27):
    x = 362 + 39 * sin(i / 5)
    y = 208 + i * 2
    rect(x, y, 1 if i < 10 else 2, 1, 'ffcb78')
layer('05 · road to camp')

# Foreground outcrop, dark basalt columns picked out by a red sun.
depth = 520
for x in range(311, 690, 18):
    y = int(246 + max(0, 463 - x) * .47 + 4 * sin(x / 8) + roll(-6, 8))
    w = roll(25, 39)
    poly([(x - 3, y + 4), (x + 5, y), (x + w, y + 6), (x + w - 5, y + 54),
          (x + w + 12, 362), (x - 11, 362)], pick(['31243b', '29203a', '221e35']))
    poly([(x - 3, y + 4), (x + 5, y), (x + 7, y + 51), (x - 9, y + 89)],
         pick(['64405a', '824759', '48314b']))
    for j in range(9):
        rect(x + roll(2, 22), y + roll(8, 77), roll(1, 4), roll(2, 16), '1c1a32')
poly([(334, 309), (378, 279), (422, 263), (460, 243), (640, 220), (641, 298),
      (563, 304), (501, 296), (462, 308), (414, 308), (369, 319)], '935460')
for _ in range(370):
    x = roll(354, 642)
    y = 282 + max(0, 458 - x) * .27 + roll(-10, 11)
    rect(x, y, roll(1, 11), roll(1, 3), pick(['633d54', '7b4454', 'b66a62', 'd87a67']))
layer('06 · sunset basalt')

# Tallest element and visual anchor for the animated signal in Phaser.
dark, edge, rim, amber = '221d34', '614357', 'c87560', 'ffb56b'
depth = 320
for x in (514, 531):
    line(x, 227, 523, 106, dark, 4)
    line(x, 227, 524, 106, rim, 1)
for y in range(117, 223, 11):
    r = (y - 91) // 14 + 2
    rect(524 - r, y, r * 2, 2, dark)
    line(524 - r, y, 524 + r, y + 11, dark, 2)
    line(524 + r, y, 524 - r, y + 11, edge)
rect(523, 88, 3, 43, dark)
rect(523, 88, 1, 36, amber)
for y in (95, 106, 113):
    rect(520, y, 9, 2, dark)
    rect(521, y, 3, 1, 'fe8c63')
rect(521, 85, 7, 6, '642e4d')
rect(522, 85, 5, 4, 'ff695b')
rect(523, 86, 3, 2, 'fff3b1')
# Two tension cables, antenna platforms and a wind flag.
for source, end in [(112, (472, 227)), (118, (633, 234))]:
    line(524, source, *end, '5c3853')
rect(512, 152, 25, 4, dark)
rect(514, 152, 9, 1, amber)
rect(516, 148, 17, 1, dark)
for x in (515, 520, 528, 533):
    rect(x, 147, 1, 7, dark)
poly([(527, 99), (536, 98), (546, 102), (560, 100), (554, 104),
      (559, 109), (544, 111), (535, 107), (527, 108)], 'a64652')
poly([(527, 99), (536, 98), (546, 102), (560, 100), (546, 104),
      (535, 101), (527, 102)], 'ff9464')
rect(532, 99, 2, 7, 'ffce8f')
# A graceful parabolic dish pointing into the pass.
line(525, 144, 506, 141, dark, 6)
line(525, 143, 507, 140, rim, 2)
poly([(479, 142), (486, 141), (511, 118), (517, 110), (519, 124),
      (517, 136), (511, 143), (501, 147), (488, 146)], dark)
poly([(480, 142), (517, 110), (512, 128), (499, 140), (487, 144)], '97555d')
line(479, 142, 517, 109, 'ffbd82', 2)
for x, y in ((483, 139), (499, 126), (513, 115)):
    line(480, 109, x, y, dark)
rect(478, 107, 6, 5, dark)
rect(478, 107, 3, 2, 'aaffea')
# Right-hand water tower on its own scaffold.
for x in (589, 617):
    rect(x, 172, 4, 79, dark)
    rect(x, 176, 1, 68, rim)
line(591, 184, 618, 222, dark, 4)
line(619, 184, 591, 222, dark, 4)
rect(585, 148, 39, 38, dark)
rect(588, 148, 33, 35, edge)
rect(588, 148, 13, 35, 'a65959')
rect(589, 148, 3, 35, amber)
for y in (151, 158, 177):
    rect(585, y, 39, 3, dark)
    rect(587, y, 7, 1, rim)
oval(604, 148, 20, 6, dark)
oval(604, 147, 18, 4, 'b2615c')
rect(598, 137, 13, 9, dark)
rect(600, 139, 5, 2, amber)
for x in (608, 615):
    rect(x, 146, 1, 46, dark)
for y in range(146, 190, 5):
    rect(608, y, 7, 1, dark)
layer('07 · relay and water tower')


# An actual three-dimensional modular habitat with two visible walls and an
# arched shell. This axonometric projection matches the game's pixel diagonals.
def p(x, y, z):
    return 446 + .88 * x + .50 * y, -.50 * x + .88 * y, H - (255 + .22 * x - .37 * y - z)


def block(x, y, z, w, d, h, top, front, side=dark):
    a, b, q = x + w, y + d, z + h
    face([p(x, y, z), p(a, y, z), p(a, y, q), p(x, y, q)], front)
    face([p(a, y, z), p(a, b, z), p(a, b, q), p(a, y, q)], side)
    face([p(x, y, q), p(a, y, q), p(a, b, q), p(x, b, q)], top)


# Steel deck, numbered freight module, vents, access ramp and wind baffles.
block(-12, -24, -10, 149, 98, 10, '73455a', '36243b')
for i in range(-10, 137, 7):
    block(i, -23, 0, 6.5, 22, .5, pick(['784555', '8b5059', '99545b']), dark)
    block(i, -24.4, -8, 2, 1, 8, amber, '69404e')
for i in range(7):
    block(20, -23 - 4.2 * (i + 1), -2 * (i + 1), 34, 4.2, 1.8, 'b56a60', '513346')
block(0, 0, 0, 112, 59, 43, dark, '8e535f', '3b2e47')
block(-.5, -1, 0, 113, 1, 7, 'df8262', '4a3449')
block(-.5, -1, 32, 113, 1, 8, dark, 'cb674f')
for x in (1, 16, 51, 85, 108):
    block(x, -2, 0, 3, 3, 43, amber, '57384f')
    block(x, -2.6, 4, 1, .6, 32, amber, 'd38468')
# Recessed entrance, a step, two strips of backlit glazing.
block(20, -3, 0, 30, 4, 34, 'e99267', dark)
block(23, -3.1, 0, 24, 1, 31, 'd78a64', 'e37648')
block(24, -3.3, 5, 22, 1, 25, 'fff2ac', 'ffb657')
block(24, -3.4, 19, 22, 1, 9, 'ffda72', 'ffdf8d')
block(36, -4, 0, 2, 1, 30, dark, 'a45145')
block(20, -10, 31, 31, 11, 3, rim, '43273d')
block(25, -10.2, 30, 19, .3, 2, amber, 'ffdf8d')
for x, wide in ((56, 27), (89, 17)):
    block(x, -2.3, 13, wide, 3, 16, 'ef9768', dark)
    block(x + 2, -2.5, 15, wide - 4, 1, 11, dark, 'dc6944')
    block(x + 2, -2.6, 18, wide - 4, 1, 8, dark, 'ffbf67')
    block(x + 2, -2.7, 21, wide - 4, 1, 4, dark, 'ffea93')
    for dx in range(7, wide - 2, 6):
        block(x + dx, -3, 15, 1, 1, 11, dark, '6c3949')
    block(x - 1, -4, 27, wide + 2, 4, 2, rim, '653648')
for y in (6, 42):
    block(112, y, 8, 1, 12, 21, rim, dark, '251f33')
    for i in range(6):
        block(113, y + 2, 10 + i * 3, 1, 8, 1, dark, dark, '62506b')
block(112, 21, 0, 2, 18, 33, '6e5671', dark, '282339')
block(114, 24, 25, 1, 12, 3, dark, dark, '74e2d3')
# Barrel-vault roof with narrow structural hoops.
profile = [(-3, 38), (3, 51), (14, 58), (41, 58), (56, 51), (62, 38)]
for x, w, colorset in [(0, 112, ['8e5361', 'e68869', 'f1a474', 'ac6371', '614058'])] + [
        (x, 2, ['39263d', '6f4358', 'ffceb1', 'c9877b', '513449']) for x in range(-1, 113, 14)]:
    offset = 0 if w == 112 else .8
    for i, ((y, z), (b, q)) in enumerate(zip(profile, profile[1:])):
        face([p(x, y, z + offset), p(x + w, y, z + offset), p(x + w, b, q + offset),
              p(x, b, q + offset)], colorset[i])
face([p(112.2, y, z - .25) for y, z in profile], '684157')
for x in (10, 43, 76):
    block(x, 16, 59, 30, 21, 1.4, '563f60', '352641')
    for j in range(4):
        block(x + 2 + j * 7, 18, 60.5, 6, 17, .2, '765575', 'ba696c')
block(4, 43, 49, 12, 9, 22, amber, '614058')
block(3, 42, 70, 14, 11, 3, rim, dark)
# Freight crates and steps under the neon canopy.
for x, y, z in ((76, -20, 1), (91, -20, 1), (84, -19, 13), (114, -8, 1), (119, 8, 1)):
    block(x, y, z, 14, 12, 12, 'bd705e', '653a49', '3c2a43')
    block(x + 2, y - .2, z + 6, 9, .4, 3, amber, 'd78460')
    for i in (0, 11):
        block(x + i, y - .4, z, 2, 1, 12, rim, '422b40')
layer('08 · field habitat and cargo')

# Foreground dressing: wire lanterns, signalling post and a cooking fire.
depth = -200
for x, y in ((418, 225), (574, 229), (632, 207)):
    rect(x - 2, y, 4, 55, dark)
    rect(x - 2, y + 1, 1, 48, rim)
    rect(x - 5, y, 10, 3, dark)
    rect(x - 1, y - 2, 2, 3, amber)


def lights(a, b, sag, count):
    def at(t):
        return a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t + sin(t * pi) * sag
    for i in range(32):
        line(*at(i / 32), *at((i + 1) / 32), dark)
    for i in range(1, count):
        x, y = at(i / count)
        rect(x - 1, y, 2, 3, '392637')
        rect(x - 2, y + 3, 4, 4, 'b35146')
        rect(x - 1, y + 3, 2, 3, 'ffdd83' if i % 3 else '88e2cf')
        rect(x - 1, y + 4, 1, 1, 'ffffc2')


lights((418, 227), (447, 216), 7, 4)
lights((574, 230), (632, 208), 12, 8)
rect(415, 253, 7, 24, dark)
rect(416, 254, 5, 12, '48847d')
rect(417, 255, 3, 9, '97f8d9')
rect(410, 276, 17, 3, dark)
for x, y, size in ((379, 285, 2), (436, 268, 2), (554, 296, 3), (601, 278, 2)):
    rect(x, y, size, size * 3, dark)
    rect(x, y, size, size, '83dfc3')
# Warden sprite from the game is drawn on this ledge at runtime.
oval(390, 293, 15, 3, '4b2f48')
poly([(381, 293), (395, 291), (424, 305), (401, 303)], '60394f')
oval(430, 290, 19, 4, 'a55851')
oval(430, 289, 13, 3, 'df7352')
for x in range(420, 442, 4):
    rect(x, 290 + roll(-1, 0), 3, 2, edge)
line(423, 288, 436, 282, '392539', 3)
line(422, 283, 437, 289, '58304a', 2)
for i in range(7):
    x = 423 + i * 2
    poly([(x, 287), (x + 2, roll(274, 284)), (x + 4, 287)], 'fa8246')
poly([(427, 287), (431, 278), (433, 287)], 'ffea8b')
for _ in range(13):
    rect(roll(428, 437), roll(262, 281), 1, 1, pick(['ff9962', 'fddd8c']))
layer('09 · waylights')

# Pointed succulents and glints provide a cooler frame against the warm habitat.
def agave(x, y, k):
    for i in range(7):
        a = (i - 3) * .39
        d = k * roll(7, 15)
        u, v = x + sin(a) * d, y - cos(a) * d
        c = pick(['284253', '263248', '312843', '3b4e5e'])
        poly([(x - 3 * k, y), (u, v), (x + 3 * k, y)], c)
        line(u, v, x, y, '437271' if i % 2 else '26454e', k * .65)
        if i % 3 == 0:
            rect(u, v, k, k, '95e8c2')


for x in range(0, W + 22, 18):
    y = int(327 + 23 * sin((x - 333) / 52) + roll(-6, 8))
    poly([(x - 6, y + 4), (x + 12, y), (x + 22, y + 4), (x + 25, 364), (x - 7, 364)], '121329')
    for _ in range(13):
        rect(x + roll(-3, 18), y + roll(0, 17), roll(1, 7), roll(1, 3), pick(['302544', '211d37']))
for args in ((607, 306, 2), (635, 290, 3.6), (568, 323, 3), (535, 330, 1.75), (499, 337, 1.35),
             (324, 336, 2.2), (309, 320, 3.4), (361, 345, 1.7), (450, 354, 1.35)):
    agave(*args)
for x, y in [(322, 281), (589, 295), (615, 278), (549, 310), (365, 306), (570, 281)]:
    spark(x, y, '81cfbc')
layer('10 · glowseed')

if '--' in sys.argv:
    output = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
    if output.suffix != '.blend':
        raise ValueError('Optional scene target must be a .blend file')
    scene.render.filepath = '//ember-flats.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)
    scene.render.filepath = str(OUT)
bpy.ops.render.render(write_still=True)

# Blender writes local file paths, timestamps and per-machine timings even with
# the visible render stamp disabled. Copy binary chunks unchanged; omit text.
data = OUT.read_bytes()
asset = bytearray(data[:8])
cursor = 8
while cursor < len(data):
    end = cursor + int.from_bytes(data[cursor:cursor + 4], 'big') + 12
    if data[cursor + 4:cursor + 8] not in (b'tEXt', b'zTXt', b'iTXt', b'tIME'):
        asset.extend(data[cursor:end])
    cursor = end
OUT.write_bytes(asset)
