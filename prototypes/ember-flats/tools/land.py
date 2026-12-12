"""Wind-carved sandstone strata, road, scrub and mineral gardens at Ember Flats."""
from math import cos, sin, tau
from random import Random

from forge import Prop, circle, corners, ring

# Every fine-grained variation comes from a local fixed seed, not Blender's state.
RIM = [(-12.4,-12),(-7.4,-12.1),(-6.3,-11.7),(-1.3,-12.2),(4.5,-11.75),
       (10.4,-12.0),(13.7,-10.65),(16.8,-7.4),(17.2,-2.1),(16.8,2.1),
       (16.9,6.6),(14.2,9.5),(7.7,10.6),(2.3,10.35),(-4.3,10.7),
       (-12.7,10.3),(-16.5,7.6),(-16.7,3.8),(-17.2,.7),(-16.6,-7.1)]


def mesa():
    m = Prop('RoseMesa')
    layers = [(-2.01,.939),(-1.72,.967),(-1.27,.974),(-1.17,.980),(-.78,.982),
              (-.71,.985),(-.32,1),(-.175,.995),(0,.978)]
    m.loft([ring((0,0,z), RIM, s, s) for z,s in layers],
           ['basalt','shale','rust','marl','copper','clay','marl','dust'],('basalt','blush'))
    return m


def tracks():
    m, rng = Prop('CaravanTrack'), Random(3117)
    # The north road is one tile west of the chapter-one spawn. Offset seams
    # are part of the track, not painted lines that cross the whole diorama.
    for i in range(-10,11):
        x = i*1.50
        m.slab(x,-1.5,.001,1.485,2.83+rng.uniform(-.17,.16),.017,
               'path' if rng.random()<.78 else 'peach',.14)
        for side in (-1,1):
            m.slab(x,-1.5+side*.92,.018,.96,.064,.007,'sand')
    for j in (*range(-6,-1),*range(1,7)):
        y = 1.5*j
        m.slab(-1.5,y,.001,2.74+rng.uniform(-.11,.16),1.48,.016,
               'path' if j%4 else 'peach',.14)
        for side in (-1,1):
            m.slab(-1.5+side*.91,y,.017,.06,1.16,.007,'sand')
    for i in range(6):
        x = -7.5+i*1.15
        m.slab(x,-.035,.001,.89,.67,.042,'tram',.08,'rose')
    for i in range(5):
        y = .05+i*.46
        m.slab(6,y,.001,1.67,.41,.037,'tram',.06,'rose')
    for x, y in ((-9.15,-7.08),(4.89,-4.41),(13.32,2.79),(-1.57,6.78)):
        for i in range(4):
            m.slab(x+.27*i,y+.18*i,.001,.43,.12,.021,'peach')
    # Ground details stop at the edge and stay flat, so they cannot conceal the player.
    for i in range(192):
        x, y = rng.uniform(-14.65,14.65), rng.uniform(-10.31,9.26)
        if abs(x+1.50)<1.70 or abs(y+1.50)<1.58:
            continue
        m.slab(x,y,.001,rng.uniform(.064,.41),rng.uniform(.044,.12),.016,
               rng.choice(('peach','clay','dust','path')))
    return m


def stack(m, x, y, width, depth, h, phase, rng):
    shape = [(u*rng.uniform(.84,1.12), v*rng.uniform(.86,1.13)) for u,v in circle(7,phase)]
    bands = [(0,1.13),(.36,.98),(.44,1),(.48,.91),(.81,.85),(.90,.90),(1,.73)]
    m.loft([ring((x+z*.13,y+z*.17,h*z),shape,width*r,depth*r) for z,r in bands],
           ['shale','clay','copper','marl','burnt','clay'],('basalt','peach'))


def ridge():
    m, rng = Prop('SunsetRidge'), Random(9232)
    for x,y,w,d,h in [(-14,6,2.08,1.56,4.7),(-12.65,7.7,1.26,1.24,2.47),
                      (-14.69,3.72,1.51,1.12,2.46),(-11.82,5.74,.71,.83,1.13),
                      (-6.2,8.48,2.11,1.03,1.65),(-3.48,8.58,1.15,1.09,2.31),
                      (1.45,8.95,1.44,.92,1.55),(3.3,8.58,1.18,.87,2.28),
                      (9.67,7.38,1.82,1.77,3.76),(11.93,6.75,1.86,1.69,5.13),
                      (14.10,5.43,1.62,1.56,3.14),(12.47,4.35,1.06,1.09,1.45),
                      (15.25,2.13,.91,1.14,1.27),(-14.53,-6.47,1.55,1.42,1.82),
                      (-12.77,-7.46,1.36,1.19,.92),(11.77,-9.41,1.35,1.14,1.61),
                      (13.58,-8.60,.91,.98,1.21),(-9.24,-10.11,1.19,.72,.84)]:
        stack(m,x,y,w,d,h,rng.random(),rng)
    return m


def stones():
    m, rng = Prop('Fireglass'), Random(42)
    for x,y,h in ((-12.72,3.1,1.1),(14.33,3.39,1.26),(-10.79,-7.14,1.5),
                  (-6.4,8.1,.69),(10.17,-8.44,.88),(2.5,7.97,.71)):
        for i,(dx,dy) in enumerate(((-.36,.18),(.12,0),(.43,.11))):
            a,b = x+dx,y+dy
            size = h * (.71 if i!=1 else 1.21)
            r = rng.uniform(.14,.28)
            shape = circle(5,.45*i)
            m.loft([ring((a+dx*f,b,f*size),shape,r*t,r*t)
                    for f,t in ((0,1.22),(.27,.97),(.81,1),(.99,.06))],
                   ['grape', ['orchid','lilac','berry','plum','dusk'],'beacon'],('ink','lilac'))
    return m


def agave(m,x,y,h,seed):
    shade,tip = [('lagoon','mint'),('fern','sage'),('rust','sun')][seed%3]
    for i,(dx,dy) in enumerate(circle(6,seed)):
        tall = h*(.63 if i%2 else .91)
        m.beam((x,y,.088),(x+dx*h*.59,y+dy*h*.59,tall),h*.17,shade,4,.015)
    m.beam((x,y,.02),(x+.076,y,h*1.23),h*.134,tip,5,.026)
    if seed%4==0:
        m.drum(x+.076,y,h*1.23,.093,.122,'lamp',6,.051)


def scrub():
    m, rng = Prop('SaltGarden'), Random(2805)
    beds = [(-14.77,-4.2),(-11.11,-4.7),(-6.97,-7.26),(-9.26,-9.97),
            (-10.37,.68),(7.39,.45),(9.71,3.7),(1.54,6.11),(-11.88,2.9),
            (10.15,-6.66),(6.37,-8.77),(-.4,-9.95),(12.29,1.69),(4.1,-4.79)]
    for i,(x,y) in enumerate(beds):
        m.drum(x,y,.001,1.28,.05,'dust',8,1.19)
        for j in range(3):
            agave(m,x+rng.uniform(-.72,.72),y+rng.uniform(-.73,.73),rng.uniform(.38,.93),i+j)
        for j in range(4):
            r = rng.uniform(.11,.33)
            m.drum(x+rng.uniform(-1.13,1.10),y+rng.uniform(-.89,.94),.02,r,.7*r,'marl',5,.67*r,'clay')
    return m


def lantern_tree():
    m = Prop('LanternTree')
    for a,b in circle(4,.3):
        m.beam((a*.55,b*.55,.077),(0,0,.59),.095,'rust',5,.18)
    m.drum(0,0,0,.32,1.94,'wine',7,.18)
    for i,(x,y) in enumerate(circle(3,.5)):
        m.beam((0,0,1.12),(x*.85,y*.85,2.15),.14,'rust',5,.094)
        x,y = x*.77,y*.77
        m.drum(x,y,1.65,.53,.58,'pine',8,.73)
        m.drum(x,y,2.23,.75,.44,'lagoon',8,.27,'mint')
        m.drum(x*1.48,y*1.48,1.84,.104,.18,'lamp',6)
    m.drum(0,0,2.02,.73,.47,'marine',8,.87)
    m.drum(0,0,2.49,.89,.72,'lagoon',8,.57)
    m.drum(0,0,3.21,.57,.37,'mint',8,.19,'aqua')
    return m


INSTANCES = {
    'LanternTree': [(-12.84,-4.68),(-10.12,-6.35),(-6.25,-8.25),(1.17,7.57),(9.34,4.83),
                    (14.5,-6.51),(-11.89,6.92),(-5.36,8.47)],
    'Waypost': [(-11.9,-.08),(-4.7,-.02),(3.1,-3.06),(8.44,-.13),
                (-.06,-6.8),(-5.94,-4.25),(14.58,-3.18)],
}


def collection():
    return [mesa(), tracks(), ridge(), stones(), scrub(), lantern_tree()]
