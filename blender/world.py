"""Camera-local Blender geometry sourced from the actual colony grid."""
from math import floor, sin, cos, radians
from random import Random

import bpy
from mathutils import Vector
import colony
import land
import forge
from forge import Prop
from bake import rig

SOIL = dict(flats=('dust','marl'), ruins=('iron','carbon'), dunes=('oat','copper'),
            canopy=('fern','pine'), coast=('steel','marine'), strand=('zinc','ash'))
FACADE = dict(flats='burnt', ruins='grape', dunes='bronze', canopy='marine',
              coast='suit', strand='tin')
FACILITY = dict(habitat='FieldHabitat', condenser='WaterCondenser', relay='SignalRelay',
                refinery='WaterCondenser', greenhouse='FieldHabitat', observatory='SignalRelay',
                lodge='FieldHabitat', maglev='Waylights')


def pos(x, y, z=0):
    return Vector(((x-47)*1.5, (28-y)*1.5, z))


def roof(m, x, y, w, d, zone, variant):
    h = (2.1, 2.8, 3.6, 4.2)[variant % 4] * (1.45 if zone == 'ruins' else 1)
    color = FACADE[zone]
    light = 'signal' if zone in ('canopy','coast') else 'beacon' if zone == 'ruins' else 'lamp'
    m.slab(x,y,0,w,d,.38,'ink',.19)
    m.slab(x,y,.38,w-.14,d-.14,h,color,.22)
    m.slab(x,y,h+.38,w,d,.21,'night',.18,'steel')
    m.slab(x,y,h+.59,w-.4,d-.4,.12,'iron',.16)
    for i in range(int(w)-1):
        for j in range(max(1, int(h/1.6))):
            a, b = x-w/2+.83+i, y-d/2
            m.slab(a,b,.8+j*1.45,.76,.19,.88,'night')
            m.slab(a,b-.1,1+j*1.45,.57,.04,.5,light if (i+j+variant)%3 else 'lake')
    m.slab(x,y-d/2,h+.21,w-.6,.16,.09,light)
    m.drum(x+w*.23,y,h+.71,.62,.47,'night',8,top='tin')
    m.drum(x+w*.23,y,h+1.18,.38,.04,'carbon')
    if variant % 2:
        m.drum(x-w*.23,y,h+.7,.05,1.3,'iron')
        m.drum(x-w*.23,y,h+2,.09,.18,light)


def kit():
    yield from colony.collection()
    yield land.lantern_tree()
    for name, coat, trim in [('kael','burnt','brass'),('nova','pine','ice'),
                              ('lyra','berry','lilac'),('jax','suit','straw')]:
        person = colony.warden()
        person.name = name
        colors = {forge.SLOT['lagoon']:forge.SLOT[coat],forge.SLOT['mint']:forge.SLOT[trim]}
        person.ids = [colors.get(slot,slot) for slot in person.ids]
        if name == 'kael':
            person.slab(0,-.08,1.76,.81,.82,.08,'mustard',.1)
            person.slab(0,0,1.84,.6,.54,.11,'brass',.12)
        elif name == 'nova':
            person.slab(0,-.31,1.7,.64,.06,.12,'linen')
            person.slab(0,-.35,1.7,.14,.05,.14,'scarlet')
        elif name == 'lyra':
            person.beam((.19,.31,.89),(.36,.31,2.1),.027,'iron')
            person.drum(.36,.31,2.1,.07,.11,'beacon')
        else:
            person.slab(0,.35,1.21,.86,.24,.71,'bronze',.06)
        yield person
    m = Prop('Marker')
    m.drum(0,0,0,.03,.43,'halo',4,.31)
    m.drum(0,0,.43,.31,.38,'signal',4,.02)
    yield m
    m = Prop('Glass')
    for x, h in [(-.32,.82),(0,1.42),(.28,.65)]:
        m.drum(x,0,0,.19,h,'lagoon',5,.15)
        m.drum(x,0,h,.15,.35,'ice',5,.01)
    yield m
    m = Prop('Terminal')
    m.slab(0,0,0,.85,.66,1.3,'ink',.12,'steel')
    m.slab(0,-.34,.53,.62,.04,.56,'signal')
    for j in range(3):
        m.slab(-.1,-.38,.68+j*.12,.39-j*.05,.03,.04,'marine')
    yield m


class Frontier:
    def __init__(self, data, out):
        self.data = data
        self.scene = bpy.context.scene
        self.mat = forge.palette(out)
        nodes = self.mat.node_tree.nodes
        nodes.active = next(n for n in nodes if n.type == 'TEX_IMAGE' and 'Color' in n.image.name)
        self.meshes = {}
        for prop in kit():
            obj = prop.finish(self.mat, self.scene.collection)
            self.meshes[prop.name] = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)
        self.fixed, self.dynamic = [], []
        self.center = None
        self.player = self.place(self.dynamic, 'Warden', pos(47,31))
        self.marker = self.place(self.dynamic, 'Marker', pos(39,30,2))
        rig(self.scene, out, 1280, 10)
        self.scene.camera.data.ortho_scale = 32
        self.scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .55
        self.camera_offset = Vector((5,-30,29))
        self.scene.camera.rotation_euler = (-self.camera_offset).to_track_quat('-Z','Y').to_euler()
        self.signature = None
        self.room = None

    def place(self, group, name, location, scale=1):
        o = bpy.data.objects.new(name, self.meshes[name])
        self.scene.collection.objects.link(o)
        o.location = location
        o.scale = (scale,)*3
        group.append(o)
        return o

    def rebuild(self, cx, cy):
        for obj in self.fixed:
            bpy.data.objects.remove(obj, do_unlink=True)
        self.fixed.clear()
        if self.center:
            bpy.data.meshes.remove(self.ground)
        self.center = cx, cy
        m = Prop('Frontier')
        rows = self.data['tiles']
        for j in range(max(0,cy-16),min(len(rows),cy+17)):
            for i in range(max(0,cx-17),min(len(rows[j]),cx+18)):
                t,zone,prop,rail = rows[j][i]
                x,y,_ = pos(i,j)
                rng = Random(i+512*j)
                water = t == 'water'
                road = t == 'road'
                base = ('marine','lake') if water else ('night','iron') if road else SOIL[zone]
                z = -.16 if water else -.01
                first = len(m.verts)
                m.verts.extend([(x+a,y+b,z) for a,b in forge.corners(1.5,1.5)])
                m.face(range(first,first+4),base[int(rng.random()<.19)])
                if road:
                    vertical = i > 0 and rows[j][i-1][0] != 'road' and (i+1==len(rows[j]) or rows[j][i+1][0]!='road')
                    m.slab(x,y,0,.08 if vertical else .75,.75 if vertical else .08,.015,'brass')
                    for side in (-.68,.68):
                        m.slab(x+side*vertical,y+side*(not vertical),0,.07 if vertical else 1.5,
                               1.5 if vertical else .07,.05,'tin')
                elif rng.random() < .44:
                    m.slab(x+rng.uniform(-.45,.45),y,z,.51 if water else .21,.064,.03,
                           'aqua' if water else rng.choice(base),.02)
                if rail:
                    for side in (-.24,.24):
                        if rail != 'v':
                            m.slab(x,y+side,.04,1.5,.1,.07,'steel',top='ice')
                        if rail != 'h':
                            m.slab(x+side,y,.04,.1,1.5,.07,'steel',top='ice')
                if prop:
                    kind = dict(tree='LanternTree', crystal='Glass', console='Terminal',
                                solar='Terminal', crate='SupplyCache', sign='Waypost').get(prop)
                    if kind:
                        self.place(self.fixed,kind,pos(i,j),.78)
                    elif prop in ('rock','barrel','rubble','pipe'):
                        m.drum(x,y,0,.45,.43,'shale',6,.32,'tin')
                    else:
                        land.agave(m,x,y,.32+rng.random()*.42,i+j*512)
        for b in self.data['blocks']:
            i,j = b['x']+(b['w']-1)/2,b['y']+(b['h']-1)/2
            if abs(i-cx)<20 and abs(j-cy)<19:
                x,y,_ = pos(i,j)
                roof(m,x,y,b['w']*1.5-.14,b['h']*1.5-.14,b['zone'],b['v'])
        for p in self.data['sites']+self.data['landmarks']:
            if abs(p['x']-cx)>17 or abs(p['y']-cy)>16:
                continue
            kind = dict(gate='Waylights',tower='SignalRelay',tent='SignalBanner',
                        rig='WaterCondenser',ark='FieldHabitat',solar='Terminal').get(p.get('type'),'SignalRelay')
            self.place(self.fixed,kind,pos(p['x'],p['y']),.62 if 'type' in p else .87)
        if abs(cx-47)<16 and abs(cy-31)<14:
            for name in ['LanternTree','Waypost']:
                for x,y in land.INSTANCES[name]:
                    self.place(self.fixed,name,(x,y,0),.82)
            self.place(self.fixed,'MemoryBench',pos(44,34))
            self.place(self.fixed,'SignalBanner',pos(53,27))
        floor_obj = m.finish(self.mat,self.scene.collection)
        self.fixed.append(floor_obj)
        self.ground = floor_obj.data

    def interior(self, key):
        data = self.data['interiors'][key]
        m = Prop('Room '+key)
        cool = key in ('condenser','relay','observatory')
        m.slab(0,0,-.35,22,12,.33,'night',.18)
        for j in range(12):
            m.slab(0,j-5.5,-.05,21.8,.97,.05,'steel' if cool else 'rust')
        m.slab(0,5.86,0,22,.35,3.8,'marine' if cool else 'wine')
        for x in (-7.5,0,7.5):
            m.slab(x,5.6,1.15,4.6,.2,2.1,'ink')
            m.slab(x,5.47,1.35,4.25,.1,1.7,'ice' if cool else 'halo')
            m.slab(x,5.35,1.35,.15,.1,1.7,'night')
        for item in data['furnishings']:
            kind = item['kind']
            w,d = item['w']*.09375,item['h']*.09375
            x,y = (item['x']-128)*.09375+w/2,(105-item['y'])*.09375-d/2
            if kind in ('barrel','tank','stove'):
                m.drum(x,y,0,min(w,d)*.46,1.68,'steel',12,top='signal')
            elif kind in ('plant','bedCrop','plot'):
                m.slab(x,y,0,w,d,.38,'bronze',.1,'basalt')
                land.agave(m,x,y,1.4,item['x'])
            else:
                h = 2 if kind in ('shelf','console','chalkboard') else .8
                m.slab(x,y,0,w,d,h,'iron',.08,'copper')
                if kind=='bed':
                    m.slab(x,y,h,w-.1,d-.1,.22,'dusk',.1)
                    m.slab(x,y+d*.29,h+.22,w*.8,.67,.15,'linen',.1)
                else:
                    m.slab(x,y-d/2,h*.6,w*.77,.09,.16,'lamp')
        for station in data['stations']:
            m.drum((station['x']-128)*.09375,(105-station['y'])*.09375,0,.39,.04,'signal')
        m.slab(0,-5.75,0,2,.48,.06,'lamp')
        self.room = m.finish(self.mat,self.scene.collection)
        self.room.location.z = 15

    def sync(self, state, elapsed):
        inside = state.get('room')
        if inside:
            if not self.room:
                self.interior(inside['id'])
                for obj in self.fixed+self.dynamic[1:]:
                    obj.hide_render = obj.hide_viewport = True
            point = inside['point']
            self.player.location = ((point['x']-128)*.09375,(105-point['y'])*.09375,15)
            self.scene.camera.location = self.camera_offset + Vector((0,0,16))
            self.scene.camera.data.ortho_scale = 26
            return
        if self.room:
            mesh = self.room.data
            bpy.data.objects.remove(self.room,do_unlink=True)
            bpy.data.meshes.remove(mesh)
            self.room = None
            self.scene.camera.data.ortho_scale = 32
            for obj in self.fixed+self.dynamic[1:]:
                obj.hide_render = obj.hide_viewport = False
        x,y = state['x'],state['y']
        if not self.center or max(abs(x-self.center[0]),abs(y-self.center[1]))>4:
            self.rebuild(round(x),round(y))
        here = pos(x,y)
        self.player.location = here
        self.scene.view_settings.exposure = .14 + .5*cos((state['time']-720)*3.14159/720)
        self.scene.camera.location = here + self.camera_offset + Vector((0,2.4,.6))
        sun = max(0,sin((state['time']/60-6)*3.14159/12))
        bpy.data.objects['Amber sun'].data.energy = .15+sun*3
        self.scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .12+.54*sun
        goal = state.get('goal')
        self.marker.hide_viewport = self.marker.hide_render = not goal
        if goal:
            self.marker.location = pos(goal['x'],goal['y'],2.6+.16*sin(elapsed*3))
        self.marker.rotation_euler.z = elapsed
        sig = (state['around'],state['structures'])
        if sig == self.signature:
            return
        self.signature = sig
        for o in self.dynamic[2:]:
            bpy.data.objects.remove(o, do_unlink=True)
        del self.dynamic[2:]
        for a in state['around']:
            kind = a['type']
            scale = .9
            mesh = dict(crew='Warden',settler='Warden',camp='Campfire',crop='Lumenleaf',
                        salvage='SupplyCache',supply='SupplyCache',**{'site-cache':'SupplyCache'}).get(kind,'Terminal')
            if kind=='crew':
                mesh = a['id']
            if kind=='build':
                mesh = FACILITY[a['id']]
                scale = .84 if a['id'] in state['structures'] else .47
            if kind=='activate':
                mesh = 'SignalRelay'
            self.place(self.dynamic,mesh,pos(a['x'],a['y']),scale)
