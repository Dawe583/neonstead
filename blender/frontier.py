"""Entry point for a fresh Blender process launched by run.mjs."""
import atexit
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import textwrap
import time

import bpy
import blf
import gpu
from gpu_extras.batch import batch_for_shader

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'out'
sys.path[:0] = [str(ROOT),str(ROOT.parent/'prototypes/ember-flats/tools')]
from world import Frontier
mode = sys.argv[sys.argv.index('--')+1]
if '--factory-startup' not in sys.argv or bpy.data.filepath or set(bpy.data.objects.keys()) != {'Cube','Light','Camera'}:
    raise RuntimeError('Launch a fresh instance with node blender/run.mjs')
if mode == 'check':
    sandbox = tempfile.TemporaryDirectory()
    os.environ['NEONSTEAD_SAVE'] = str(Path(sandbox.name)/'test.json')
bridge = subprocess.Popen([os.environ['NEONSTEAD_NODE'],str(OUT/'engine.mjs')],
                          stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding='utf8')
atexit.register(bridge.terminate)


def request(cmd='',dx=0,dy=0,dt=0):
    bridge.stdin.write(json.dumps(dict(cmd=cmd,dx=dx,dy=dy,dt=dt))+'\n')
    bridge.stdin.flush()
    reply = json.loads(bridge.stdout.readline())
    if 'error' in reply:
        raise RuntimeError(reply['error'])
    return reply


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.view.show_splash = False
game = Frontier(request('map'),OUT)
state = request()
game.sync(state,0)


def panel(x,y,w,h):
    shader = gpu.shader.from_builtin('UNIFORM_COLOR')
    shader.bind()
    shader.uniform_float('color',(.045,.037,.103,.90))
    batch_for_shader(shader,'TRI_FAN',{'pos':[(x,y),(x+w,y),(x+w,y+h),(x,y+h)]}).draw(shader)


def label(x,y,text,size=16,color=(.98,.93,.8,1)):
    blf.position(0,x,y,0)
    blf.size(0,size)
    blf.color(0,*color)
    blf.draw(0,text)


def hud():
    region = bpy.context.region
    if region.data is None or region.data.view_perspective != 'CAMERA':
        return
    w,h = region.width,region.height
    mint = (.4,1,.91,1)
    gpu.state.blend_set('ALPHA')
    if not state.get('room') and not Play.paused:
        weather = state['weather']
        rain = weather == 'Neon rain'
        if rain or weather in ('Ember dust','Aurora night','Stormglass night'):
            # One batched overlay, independent of world streaming and collisions.
            t = time.monotonic()
            points = []
            for i in range(120):
                x = (i*191.37 + t*(53 if rain else 23)) % w
                y = (i*97.17 + t*(-490 if rain else 14+i%17)) % h
                points.extend([(x,y),(x+1.6,y-15 if rain else y+2)])
            shader = gpu.shader.from_builtin('UNIFORM_COLOR')
            shader.bind()
            color = (1,.56,.27,.54) if weather == 'Ember dust' else (.51,.95,1,.29)
            shader.uniform_float('color',color)
            batch_for_shader(shader,'LINES',{'pos':points}).draw(shader)
    panel(12,h-108,w-24,96)
    mins = int(state['time'])
    label(30,h-40,f"NEONSTEAD    /    {state['zone'].upper()}    /    DAY {state['day']}    {mins//60:02}:{mins%60:02}    /    ENERGY {state['energy']}    /    {state['weather']}",17,mint)
    target = None if state.get('room') else state.get('goal')
    nav = ''
    if target:
        dx,dy = target['x']-state['x'],target['y']-state['y']
        nav = f"    {abs(dx):.0f} {'E' if dx>0 else 'W'}   {abs(dy):.0f} {'S' if dy>0 else 'N'}"
    label(30,h-68,state['objective']+nav)
    label(30,h-92,'     '.join(f'{k.upper()}  {v}' for k,v in state['inventory'].items()),13)
    lines = textwrap.wrap(state['message'] or '',max(32,(w-80)//9))
    panel(12,12,w-24,70+20*len(lines))
    label(30,27,'WASD   Move      E   Use      4   Eat    5   Meal      F5   Save      F9   Load      P   Pause      Esc   End session',14)
    for i,line in enumerate(reversed(lines)):
        label(30,54+20*i,line)
    prompt = 'PAUSED' if Play.paused else ('E   /   '+state['action'] if state['action'] else '')
    label(30,56+20*len(lines),prompt,17,mint)
    gpu.state.blend_set('NONE')


class Play(bpy.types.Operator):
    bl_idname = 'neonstead.play'
    bl_label = 'Play Neonstead'
    paused = False

    def invoke(self,context,event):
        self.held = set()
        self.last = self.start = time.monotonic()
        self.handle = bpy.types.SpaceView3D.draw_handler_add(hud,(), 'WINDOW','POST_PIXEL')
        self.timer = context.window_manager.event_timer_add(1/30, window=context.window)
        context.window_manager.modal_handler_add(self)
        return {'RUNNING_MODAL'}

    def modal(self,context,event):
        global state
        key = event.type
        if key == 'ESC':
            context.window_manager.event_timer_remove(self.timer)
            bpy.types.SpaceView3D.draw_handler_remove(self.handle,'WINDOW')
            bridge.terminate()
            context.area.tag_redraw()
            return {'FINISHED'}
        cmd = ''
        if key == 'WINDOW_DEACTIVATE':
            self.held.clear()
        if event.value == 'PRESS' and not event.is_repeat:
            self.held.add(key)
            if key == 'P':
                self.last = time.monotonic()
                Play.paused = not Play.paused
                context.area.tag_redraw()
            cmd = {'E':'use','FOUR':'eat','FIVE':'meal','F5':'save','F9':'load'}.get(key,'')
        elif event.value == 'RELEASE':
            self.held.discard(key)
        if not Play.paused and (event.type=='TIMER' or cmd):
            now = time.monotonic()
            dx = ('D' in self.held)-('A' in self.held)
            dy = ('S' in self.held)-('W' in self.held)
            if dx or dy:
                game.player.rotation_euler.z = math.atan2(dx,dy)
            state = request(cmd,dx,dy,now-self.last)
            self.last = now
            game.sync(state,now-self.start)
            if dx or dy:
                game.player.location.z += abs(math.sin(now*10))*.09
            context.area.tag_redraw()
        return {'RUNNING_MODAL'}


def maximize():
    area = max((a for a in bpy.context.screen.areas if a.type=='VIEW_3D'),key=lambda a:a.width*a.height)
    with bpy.context.temp_override(area=area,region=next(r for r in area.regions if r.type=='WINDOW')):
        bpy.ops.screen.screen_full_area(use_hide_panels=True)
    bpy.app.timers.register(start,first_interval=.2)


def start():
    area = max((a for a in bpy.context.screen.areas if a.type=='VIEW_3D'),key=lambda a:a.width*a.height)
    view = area.spaces.active
    view.overlay.show_overlays = view.show_gizmo = view.show_region_toolbar = False
    view.shading.type = 'SOLID'
    view.shading.color_type = 'TEXTURE'
    view.shading.show_cavity = view.shading.show_shadows = True
    view.region_3d.view_perspective = 'CAMERA'
    view.region_3d.view_camera_zoom = 41
    with bpy.context.temp_override(area=area,region=next(r for r in area.regions if r.type=='WINDOW')):
        bpy.ops.neonstead.play('INVOKE_DEFAULT')


if mode == 'play':
    bpy.utils.register_class(Play)
    bpy.app.timers.register(maximize,first_interval=.4)
elif mode == 'render':
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Neonstead.blend'),compress=True)
    game.scene.render.filepath = str(OUT/'Frontier.png')
    bpy.ops.render.render(write_still=True)
elif mode == 'check':
    assert state['goal']['id']=='kael'
    request('save')
    # Reach the first reply entirely through the same controls as the viewport.
    for _ in range(11):
        goal = state['goal']
        for axis, value in [('y',29),('x',goal['x']),('y',goal['y']),('x',goal['x'])]:
            for _step in range(45):
                before = state[axis]
                delta = value-before
                if abs(delta)<.15:
                    break
                state = request(**{'d'+axis:1 if delta>0 else -1},dt=min(.25,abs(delta)*16/54))
                if abs(before-state[axis])<.1:
                    break
        assert state['action'],goal
        print(state['action'])
        state = request('use')
        game.sync(state,1)
    assert state['story']=='triangulate' and len(state['crew'])==4
    assert set(state['structures'])=={'habitat','relay','condenser'}
    state = request('load')
    for _ in range(21):
        state = request(dx=-1,dt=.1)
    print(state['x'],state['action'])
    assert state['action']
    state = request('use')
    assert 'kael' in state['crew'],state['message']
    game.sync(state,1)
    request('save')
    request(dx=1,dt=.1)
    loaded = request('load')
    assert loaded['x']==state['x'] and loaded['crew']==state['crew']
    for key in game.data['interiors']:
        game.sync(dict(state,room={'id':key,'point':{'x':128,'y':146}}),1)
        assert game.room and game.player.location.z == 15
        game.sync(state,1)
    print("Verified",len(game.data["interiors"]),"interiors")
    for point in [(14,10),(78,12),(18,48),(73,48),(120,200),(318,254),(0,0)]:
        game.rebuild(*point)
        assert len(game.ground.vertices)>100
    print('PASS: movement, recruitment, save/load, all six biomes and map boundaries')
