"""Chapter one architecture. Every part is built from original 3D geometry."""
from math import cos, sin, tau

from mathutils import Vector

from forge import Prop, circle, corners, ring

# Map tiles: src/data/colony.ts. Positive map Y runs south, Blender +Y runs north.
TILES = {
    'FieldHabitat': (42, 25), 'WaterCondenser': (51, 25), 'SignalRelay': (55, 30),
    'Campfire': (45, 31), 'Warden': (47, 31), 'Waylights': (48, 26),
    'MemoryBench': (44, 34), 'Lumenleaf': (49, 33),
}


def at(name):
    x, y = TILES[name]
    return Prop(name, ((x-47)*1.5, (28-y)*1.5, 0))


def habitat():
    m = at('FieldHabitat')
    box, drum = m.slab, m.drum
    # Pressure hull, flared footing, wrapped crash skirt and amber clerestory.
    box(0,0,0, 7.6,4.9,.26, 'ink',.57)
    box(0,0,.26, 7.4,4.75,.28, 'steel',.51)
    box(0,0,.54, 7.25,4.54,.56, 'rust',.4)
    box(0,0,1.10, 7.18,4.5,1.77, 'linen',.39)
    box(0,0,2.87, 7.26,4.57,.19, 'hood',.45)
    box(0,0,3.06, 7.57,4.82,.21, 'night',.57)
    m.loft([ring((0,0,3.27), corners(7.5,4.8,.58)), ring((0,0,3.89), corners(6.7,4,.46))],
           'burnt', ('rust','copper'))
    box(0,0,3.89, 6.69,3.99,.11, 'copper',.45, 'peach')
    # Ribbed roof and a recessed array of photothermal cells.
    for x in (-2.85,-1.47,1.47,2.85):
        box(x,0,3.99,.115,3.95,.10,'sand',.03)
        for side in (-1,1):
            m.beam((x,side*1.95,4.035),(x,side*2.39,3.27),.089,'sand',4)
    box(-.15,.42,4, 2.45,2.38,.13, 'iron',.16)
    box(-.15,.42,4.13, 2.26,2.19,.05, 'night',.09)
    for i in range(3):
        for j in range(4):
            box(-.86+.71*i,-.37+.53*j,4.18,.645,.461,.025,'lake' if (i+j)%3 else 'blue',.028)
    for x in (-2.19,2.17):
        drum(x,.68,4,.59,.22,'night',12)
        drum(x,.68,4.22,.55,.09,'ash',12)
        drum(x,.68,4.31,.45,.06,'ink',12)
        for j in range(-2,3):
            box(x,.68+.145*j,4.37,.82-abs(j)*.11,.064,.04,'steel')
        box(x,-.86,4,.84,.53,.18, 'rust',.12, 'sand')
    # Twin port windows and a sealed entry; wide steps read at gameplay size.
    for side in (-1,1):
        for x in (side*1.55, side*2.66):
            box(x,-2.27,1.32,1.02,.16,1.25,'iron',.055)
            box(x,-2.36,1.45,.84,.05,1,'lamp')
            box(x,-2.385,2.10,.85,.06,.25,'halo')
            box(x,-2.405,1.48,.06,.052,.96,'rust')
            box(x,-2.39,1.33,1.06,.22,.11,'copper')
        for x in (side*1.02,side*3.13):
            box(x,-2.315,.5,.16,.29,2.47,'zinc',.04)
            box(x,-2.48,1.05,.17,.025,.17,'sand')
        for y in (-1.38,0,1.38):
            box(side*3.60,y,1.30,.16,1.16,1.30,'iron',.054)
            box(side*3.69,y,1.47,.05,.97,.99,'halo')
            box(side*3.74,y,1.89,.06,1.0,.085,'rust')
        for y in (-.68,.68):
            box(side*3.63,y,.54,.22,.15,2.38,'rust')
    box(0,-2.36,.41,1.91,.54,2.41,'rust',.12)
    box(0,-2.63,.43,1.58,.08,2.17,'ink')
    for s in (-1,1):
        box(s*.337,-2.69,.46,.625,.084,2,'steel')
        box(s*.337,-2.74,1.55,.44,.03,.49,'ice')
        box(s*.25,-2.74,1.14,.20,.032,.05,'brass')
    box(0,-2.65,2.68,1.78,.11,.12,'lamp')
    box(0,-2.64,2.83,2.51,1.05,.17,'scarlet',.19,'flag')
    for i in range(3):
        box(0,-3.38+i*.32,0,2.4-i*.08,.39,.15*(i+1),'iron',.065,'tin')
        for side in (-1,1):
            box(side*.95,-3.54+i*.32,.15*(i+1),.31,.049,.015,'halo')
    drum(-2.87,.91,4,.12,1.23,'iron',8,.078)
    drum(-2.87,.91,5.23,.115,.18,'beacon',8)
    return m


def condenser():
    m = at('WaterCondenser')
    box, drum = m.slab, m.drum
    box(0,0,0,5.45,4.42,.26,'iron',.69,'steel')
    box(0,0,.26,5.18,4.16,.22,'pine',.62,'marine')
    # Honeycomb condenser columns with a visible water line, copper manifolds and cooling bows.
    for x, y, r, h in ((-.45,.47,1.32,3.35),(1.60,.55,.60,2.04),(-1.73,-.84,.56,1.32)):
        drum(x,y,.48,r*1.1,.24,'night',12)
        drum(x,y,.72,r*1.05,.18,'copper',12)
        drum(x,y,.90,r,h,'teal',12)
        drum(x,y,.91,r*1.01,h*.57,'lagoon',12)
        drum(x,y,.91+h*.57,r*1.018,.14,'signal',12)
        for iz in (.09,.80,.97):
            drum(x,y,.91+h*iz,r*1.045,.123,'marine',12)
        for a,b in circle(8,tau/16):
            m.beam((x+a*r,y+b*r,.86),(x+a*r,y+b*r,h+.90),.075,'linen',5)
        drum(x,y,h+.90,r*1.1,.21,'ink',12)
        drum(x,y,h+1.11,r*1.075,.15,'ice',12)
        drum(x,y,h+1.26,r*1.13,.53*r,'zinc',12,r*.65,'ash')
        drum(x,y,h+1.26+.53*r,r*.69,.14,'marine',12)
        drum(x,y,h+1.40+.53*r,r*.54,.03,'pine',12)
        for a,b in circle(6):
            m.beam((x,y,h+1.46+.53*r),(x+a*r*.53,y+b*r*.53,h+1.46+.53*r),.045,'tin',4)
    for y in (-.11,.11):
        m.beam((1.56,y,2.96),(1.56,y,4.08),.105,'copper')
        m.beam((1.56,y,4.08),(.52,y,4.08),.105,'brass')
    for side in (-1,1):
        m.beam((.71+side*.49,-1.77,.48),(.71+side*.49,-1.77,1.44),.08,'iron')
    box(.71,-1.77,1.20,1.43,.44,.84,'night',.08)
    box(.71,-2.00,1.35,1.15,.045,.58,'pine')
    for j in range(5):
        box(.28+j*.21,-2.031,1.43,.115,.022,.22+.06*j,'ice' if j<4 else 'teal')
    box(-.40,-1.54,.45,.56,1.06,.07,'tin',.04)
    return m


def relay():
    m = at('SignalRelay')
    box, drum = m.slab, m.drum
    drum(0,0,0,2.37,.24,'night',8)
    drum(0,0,.24,2.19,.32,'zinc',8,2.08,'steel')
    drum(0,0,.56,1.83,.21,'hood',8)
    drum(0,0,.77,1.60,.22,'ink',8)
    drum(0,0,.99,.35,5.18,'wine',8,.22)
    for side in (-1,1):
        for back in (-1,1):
            m.beam((1.16*side,1.16*back,.46),(.37*side,.37*back,5.61),.155,'copper',6,.095)
        for i in range(3):
            bot, top = 1.10+i*1.41, 2.51+i*1.41
            r, r2 = 1.06-i*.217, 1.06-(i+1)*.217
            m.beam((side*r,-r,bot),(-side*r2,-r2,top),.064,'rust',5)
            m.beam((side*r,side*r,bot),(side*r2,-side*r2,top),.064,'burnt',5)
    for j, r in enumerate((1.31,1.05,.90)):
        drum(0,0,2.35+1.43*j,r,.12,'night',8)
        drum(0,0,2.47+1.43*j,r*.94,.07,'lamp' if j<2 else 'signal',8)
    drum(0,0,5.41,.84,.46,'linen',10,.48)
    drum(0,0,5.87,.55,.34,'ink',10)
    # A true concave dish: front/back profiles, bevelled rim, receiver and three supports.
    axis = Vector((-.62,-.54,.64)).normalized()
    orient = axis.to_track_quat('Z','Y')
    center = Vector((-.05,0,6.20))
    def point(x, y, z):
        return tuple(center + orient @ Vector((x,y,z)))
    shape = circle(18)
    profile = [(.24,-.31),(.95,-.10),(1.82,.36),(1.89,.51),(1.85,.61),(1.74,.61),
               (1.55,.44),(.92,.10),(.23,-.074)]
    m.loft([[point(x*r,y*r,h) for x,y in shape] for r,h in profile],
           ['night','steel','rust','brass','halo','sand','linen','ash'],('iron','night'))
    for a,b in circle(3):
        m.beam(point(a*1.74,b*1.74,.60),point(0,0,1.75),.035,'rust',5)
    m.beam(point(0,0,-.1),point(0,0,1.80),.093,'iron')
    m.beam(point(0,0,1.70),point(0,0,2.07),.19,'signal',8,.12)
    # Separate beacon on a short outrigger, not a floating light.
    m.beam((.63,.62,3.81),(1.56,.84,4.23),.11,'iron')
    m.beam((1.56,.84,4.12),(1.56,.84,7.88),.083,'ink',6,.055)
    for z in (5.0,6.7,7.4):
        drum(1.56,.84,z,.113,.17,'chalk',8)
    drum(1.56,.84,7.88,.16,.31,'beacon',8,.11)
    box(0,-1.54,.51,1.74,.50,1.16,'iron',.11)
    box(0,-1.815,1.02,1.46,.065,.49,'pine')
    for i,h in enumerate((.1,.22,.36,.25,.13,.30,.15)):
        box(-.55+i*.18,-1.86,1.26-h/2,.095,.028,h,'ice')
    for x in (-.61,.61):
        box(x,-1.833,.73,.11,.04,.11,'lamp')
    return m



def warden():
    """The Warden's sweep, teal half-visor, coat and beacon pack in miniature."""
    m = at('Warden')
    box = m.slab
    for side in (-1,1):
        x = .157*side
        box(x,-.035,0,.24,.39,.18,'boots',.04)
        box(x,0,.18,.21,.25,.48,'iron',.035)
        box(x,0,.19,.228,.28,.082,'wine',.038)
        box(.39*side,0,.76,.19,.30,.45,'mint',.048)
        box(.39*side,-.04,.61,.18,.26,.17,'boots',.04)
        box(.39*side,-.04,.80,.20,.31,.043,'signal',.045)
    box(0,0,.51,.63,.40,.72,'lagoon',.085)
    box(0,0,.71,.67,.43,.105,'boots',.075)
    box(0,-.013,1.08,.72,.47,.16,'mint',.1)
    box(0,.27,.76,.54,.27,.57,'night',.08)
    box(0,.42,.90,.21,.06,.12,'signal',.01)
    m.beam((-.31,.27,1.33),(.31,.27,1.33),.095,'rust',8)
    m.beam((-.23,-.241,1.21),(.23,-.241,.79),.048,'rust',4)
    box(.17,-.278,1.08,.11,.04,.12,'ice')
    box(0,-.017,1.22,.58,.54,.48,'copper',.09)
    box(0,-.045,1.39,.66,.57,.17,'pine',.09)
    box(0,-.331,1.444,.45,.04,.073,'ice',.012)
    box(0,.043,1.56,.69,.66,.22,'ink',.10)
    box(-.04,.056,1.775,.56,.52,.085,'grape',.08)
    box(-.16,-.254,1.60,.36,.15,.13,'grape',.053)
    return m


def campfire():
    m = at('Campfire')
    m.drum(0,0,0,1.1,.09,'shale',10)
    m.drum(0,0,.09,.82,.16,'basalt',10,.9,'amber')
    for i,(a,b) in enumerate(circle(11)):
        m.drum(a*.88,b*.88,.06,.27,.27,['iron','tin','marl'][i%3],6,.21)
    for i,(a,b) in enumerate(circle(6)):
        m.beam((.72*a,.72*b,.19),(-.11*a,-.11*b,.69),.118,'rust',6,.087)
        m.beam((.38*a,.38*b,.31),(.27*a,.28*b,.99+.17*(i%3)),.23,'amber' if i%2 else 'fire',6,.024)
    m.beam((0,-.16,.33),(.18,-.13,1.56),.27,'halo',7,.02)
    for x,y,z in ((.1,.07,1.95),(-.19,0,1.49),(.51,-.14,1.72)):
        m.drum(x,y,z,.037,.123,'lamp',5,.011)
    return m


def waylights():
    m = at('Waylights')
    for x in (-3.72,1.12):
        m.drum(x,0,0,.21,.55,'iron',8,.16)
        m.drum(x,0,.52,.085,2.77,'rust',6,.066)
        m.drum(x,0,3.27,.14,.2,'brass',8)
        m.drum(x,0,3.47,.112,.14,'lamp',8,.06)
    cable = m.wire((-3.72,0,3.2),(1.12,0,3.2),.65,.029,steps=12)
    for i in range(1,12):
        x,y,z = cable(i/12)
        m.drum(x,y,z-.13,.059,.13,'night',6)
        m.drum(x,y,z-.31,.093,.19,'halo' if i%2 else 'amber',6,.067)
    return m


def bench():
    m = at('MemoryBench')
    for x in (-1.07,1.07):
        m.slab(x,0,0,.18,.60,.48,'iron',.04)
        m.slab(x,-.31,.45,.16,.13,.69,'iron',.038)
    for y in (-.22,0,.22):
        m.slab(0,y,.48,2.7,.19,.13,'rust',.04,'copper')
    for z in (.72,.99):
        m.slab(0,-.28,z,2.7,.135,.19,'burnt',.03,'sand')
    m.slab(.76,-.355,.76,.29,.03,.107,'brass')
    return m


def plot():
    m = at('Lumenleaf')
    m.slab(0,0,0,3.45,2.45,.21,'iron',.27)
    m.slab(0,0,.21,3.27,2.26,.19,'rust',.19,'wine')
    for x in (-1.58,1.58):
        m.slab(x,0,.40,.08,1.93,.035,'ice')
    for i in range(-1,2):
        for j in range(4):
            x,y = (j-1.5)*.76, i*.68
            height = .29+((i-j)%3)*.10
            for a,b in circle(4,.55*j):
                m.beam((x,y,.37),(x+a*.27,y+b*.27,.39+height),.103,'mint' if a>0 else 'leaf',4,.018)
            m.drum(x,y,.39,.131,height+.07,'lumen' if (i+j)%3==0 else 'sage',5,.037)
    return m


def waypost():
    m = Prop('Waypost')
    m.drum(0,0,0,.31,.12,'night',8)
    m.drum(0,0,.12,.19,.44,'steel',8,.14)
    m.drum(0,0,.56,.082,1.74,'iron',8)
    m.drum(0,0,2.28,.19,.12,'brass',8)
    m.drum(0,0,2.40,.23,.47,'lamp',8,.27)
    m.drum(0,0,2.87,.34,.19,'rust',8,.15,'brass')
    return m


def pennant():
    m = Prop('SignalBanner',(9,1.5,0))
    m.drum(0,0,0,.26,.27,'iron',8)
    m.drum(0,0,.27,.067,3.47,'iron',8)
    m.drum(0,0,3.74,.092,.13,'brass',8)
    for i in range(8):
        y = .117*sin(i*1.1)
        m.slab(.082+i*.151,y,2.35+.08*i,.16,.115,1.29-.108*i,
               'chalk' if i in (1,4) else 'scarlet')
    return m


def stores():
    m = Prop('SupplyCache', (7.5,-10.5,0))
    for x,y,z in ((-.69,-.04,0),(.69,0,0),(-.69,0,.93)):
        m.slab(x,y,z,1.28,1.06,.87,'marine',.11,'teal')
        m.slab(x,y,z+.80,1.31,1.09,.13,'iron',.11,'zinc')
        for s in (-1,1):
            m.slab(x+.39*s,y,z+.04,.105,1.125,.90,'oat',.028)
        m.slab(x,y-.548,z+.43,.33,.06,.18,'lamp')
    return m


def collection():
    return [habitat(), condenser(), relay(), warden(), campfire(), waylights(), bench(),
            plot(), waypost(), pennant(), stores()]
