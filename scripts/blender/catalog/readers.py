"""Original catalog study meshes, drawn in the front elevation (X/Z)."""
from functools import lru_cache
from math import cos, pi, sin

import bpy
from studio import box, cyl, mat, text


@lru_cache(maxsize=None)
def pigment(name, color, metal=0.0, rough=.52):
    return mat(name, color, metal, rough)


def mesh(name, verts, faces, materials):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    for material in materials:
        data.materials.append(material)
    return obj


def slab(name, x, y, z, w, d, h, radius, material, edge=.008):
    """Independent plan and edge radii preserve shallow molded corner profiles."""
    points = []
    for sx, sz, start in [(1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)]:
        for i in range(9):
            a = (start + i * 90/8) * pi/180
            points.append((x + sx*(w/2-radius) + radius*cos(a),
                           z + sz*(h/2-radius) + radius*sin(a)))
    n = len(points)
    verts = [(u, yy, v) for yy in (y-d/2, y+d/2) for u, v in points]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2*n)))]
    faces += [(i, i+n, (i+1)%n+n, (i+1)%n) for i in range(n)]
    obj = mesh(name, verts, faces, [material])
    if edge:
        bevel = obj.modifiers.new('Edge highlights', 'BEVEL')
        bevel.width = min(edge, d*.45)
        bevel.segments = 3
        obj.modifiers.new('Plane normals', 'WEIGHTED_NORMAL')
    return obj


def face(name, coords, y, material):
    return mesh(name, [(x, y, z) for x, z in coords], [tuple(range(len(coords)))], [material])


def disk(name, x, y, z, r, material):
    return cyl(name, (x,y,z), r, .005, material, rotation=(pi/2,0,0))


def stroke(name, coords, y, width, material):
    verts, faces = [], []
    for (x,z),(u,v) in zip(coords,coords[1:]):
        dx,dz = u-x,v-z
        length = (dx*dx+dz*dz)**.5
        if length == 0:
            continue
        a,b = -dz/length*width/2,dx/length*width/2
        base = len(verts)
        verts.extend([(x-a,y,z-b),(u-a,y,v-b),(u+a,y,v+b),(x+a,y,z+b)])
        faces.append(tuple(range(base,base+4)))
    return mesh(name, verts, faces, [material])


def label(name, body, x, y, z, size, material, align='CENTER'):
    return text(name, body, (x,y,z),size,material,rotation=(pi/2,0,0),align=align)


def eo1():
    dark = pigment('Black powder coat','#24252a',.32)
    graphite = pigment('Shadow recess','#131820')
    slab('EO1 portrait perimeter',0,0,0,3.30,.31,5.53,.025,dark)
    slab('Panel shadowline',0,-.158,0,3.19,.011,5.42,.012,graphite)
    slab('23-inch matte art screen',0,-.168,0,2.86,.014,5.08,.008,pigment('Dusk sky','#ec987f'))
    # Original dusk print composed of layered ridgelines, no sourced image or UV asset.
    y = -.180
    disk('Setting sun',.38,y,1.01,.48,pigment('Pale sun','#ffe7ae'))
    for index,(ridge,color) in enumerate([
        ([(-1.43,-.03),(-1.19,.16),(-.79,.07),(-.29,.50),(.15,.11),(.53,.24),(1.0,-.09),(1.43,.22)],'#a56978'),
        ([(-1.43,-.43),(-1.07,-.18),(-.55,-.36),(-.18,-.15),(.16,-.48),(.76,-.10),(1.13,-.25),(1.43,-.16)],'#634d6e'),
        ([(-1.43,-.63),(-.91,-.83),(-.27,-.55),(.23,-.75),(.69,-.48),(1.13,-.56),(1.43,-.37)],'#39435d')]):
        face('Layered landscape %s'%index,[(-1.43,-2.54),(1.43,-2.54)]+list(reversed(ridge)),y-.012*(index+1),pigment('Ridge '+color,color))
    for i in range(9):
        t=i/8
        stroke('Twilight water reflection',[(-.45+t*.15,-.91-i*.14),(.72-t*.20,-.91-i*.14)],-.228,.014,pigment('Muted reflection','#a47b81'))
    slab('Rear hanging rail',0,.19,.68,1.76,.08,.20,.028,graphite)


DIGITS = {'1':['010','110','010','010','111'],'2':['110','001','010','100','111'],
          '4':['101','101','111','001','001'],'7':['111','001','010','010','010'],
          ':':['0','1','0','1','0']}


def tidbyt():
    walnut=pigment('Oiled walnut','#764a30',0,.48)
    slab('Walnut enclosure',0,0,0,4.16,1.02,2.22,.12,walnut,.045)
    slab('Rear insert',0,.51,0,3.95,.025,2.01,.095,pigment('Back finish','#45362f'))
    slab('Matrix mask',0,-.512,0,3.91,.026,1.963,.024,pigment('Black pixel lattice','#181c20'))
    # 2048 individually addressable packages share a single mesh.
    lit = {}
    left = 7
    for glyph in '12:47':
        for row,line in enumerate(DIGITS[glyph]):
            for col,bit in enumerate(line):
                if bit=='1':
                    for ox in range(2):
                        for oy in range(2):
                            lit[(left+col*2+ox, 9+row*2+oy)] = 1
        left+=len(DIGITS[glyph][0])*2+2
    for row in range(32):
        for col in range(64):
            if (col-51)**2+(row-10)**2<=13:
                lit[(col,row)]=2
            if 46<=col<=56 and row==20 or 48<=col<=54 and row==22:
                lit[(col,row)]=3
    colors=[pigment('Unlit LED packages','#30363b'),pigment('Aqua LED','#72efe4'),
            pigment('Golden LED','#ffd265'),pigment('Amber LED','#e29250')]
    verts,faces,indices=[],[],[]
    pitch=.0606
    for row in range(32):
        for col in range(64):
            x,z=(col-31.5)*pitch,(15.5-row)*pitch
            s=.0178; k=len(verts)
            verts.extend([(x-s,-.529,z-s),(x+s,-.529,z-s),(x+s,-.529,z+s),(x-s,-.529,z+s)])
            faces.append((k,k+1,k+2,k+3)); indices.append(lit.get((col,row),0))
    matrix=mesh('64 by 32 RGB matrix',verts,faces,colors)
    for polygon,index in zip(matrix.data.polygons,indices):
        polygon.material_index=index
    # Fine longitudinal growth lines across the top and side of the perimeter.
    for i in range(11):
        y=-.40+i*.077
        b=pigment('Walnut growth lines','#573927')
        top=[(-1.99+j*.25,y+.017*sin(j*.58+i),1.111) for j in range(17)]
        vs=[(x,dy+side*.004,z) for x,dy,z in top for side in (-1,1)]
        mesh('Top grain',vs,[(p,p+2,p+3,p+1) for p in range(0,len(vs)-2,2)],[b])
    slab('Rear power port',.98,.529,-.63,.18,.025,.075,.02,pigment('Power opening','#161719'))


def build(device_id):
    pigment.cache_clear()
    return MODELS[device_id]()


MODELS = {
    'electric-objects-eo1': eo1,
    'tidbyt-gen1': tidbyt,
}


def page_art(kind, x, z, width, height, y):
    """Linework and typesetting are original and kept inside the active area."""
    ink=pigment('Carbon ink','#383a37')
    pencil=pigment('Light graphite','#797c71')
    left=x-width*.43
    if kind in ('logbook','tides','map'):
        titles={'logbook':'FIELD NOTES','tides':'TIDAL ATLAS','map':'TRAIL INDEX'}
        label('Book heading',titles[kind],left,y,z+height*.32,width*.106,ink,'LEFT')
        label('Section kicker','VOL. 01   /   FIELD EDITION',left,y,z+height*.425,width*.041,pencil,'LEFT')
        stroke('Running rule',[(left,z+height*.29),(x+width*.43,z+height*.29)],y,.012,ink)
        for i in range(14):
            wave=[]
            for j in range(41):
                t=j/40
                if kind=='logbook':
                    v=(.18*sin(6*t)+.10*sin(16*t+i*.13)+.035*sin(29*t))*(1+.025*i)
                elif kind=='tides':
                    v=.12*sin(7*t+i*.32)+.08*sin(12*t-i*.15)
                else:
                    v=.18*sin(5*t+i*.11)+.05*sin(23*t+i*.35)
                wave.append((left+t*width*.86,z+height*(.098-i*.019+v*.52)))
            stroke('Ink contour',wave,y,.011,ink if i%3==0 else pencil)
        label('Plate identifier',{'tides':'04  /  Tidal range','map':'02  /  Ridge line','logbook':'01  /  Landforms'}[kind],
              left,y,z-height*.30,width*.055,ink,'LEFT')
    elif kind in ('chapter','dictionary'):
        heading='The night ferry' if kind=='chapter' else 'Signals at sea'
        label('Section number','CHAPTER II' if kind=='chapter' else 'A POCKET READER',left,y,z+height*.39,width*.045,pencil,'LEFT')
        label('Chapter title',heading,left,y,z+height*.27,width*.107,ink,'LEFT')
        copy=(
            ['A light appeared above the','far bank. We waited by the','water as the ferry turned.',
             'Its wake drew a single line','across the dark river.']
            if kind=='chapter' else
            ['We kept a small lamp on','the deck. Each evening the','light traced a narrow path',
             'across the harbor wall.','The last boat followed it.'])
        for i,line in enumerate(copy):
            label('Book text',line,left,y,z+height*(.13-.068*i),width*.060,ink,'LEFT')
        stroke('Book footer',[(left,z-height*.36),(x+width*.43,z-height*.36)],y,.008,pencil)
        label('Folio','12' if kind=='chapter' else '27',x,y,z-height*.42,width*.046,pencil)
    else:
        label('Notebook heading','Tangent study' if kind=='tangent' else 'Three vessels',left,y,z+height*.35,width*.090,ink,'LEFT')
        for i in range(9):
            stroke('Notebook ruling',[(left,z+height*(.28-i*.065)),(x+width*.43,z+height*(.28-i*.065))],y,.004,pencil)
        if kind=='tangent':
            for i in range(5):
                coords=[]
                for j in range(100):
                    a=j*2*pi/99
                    coords.append((x+width*(.26*cos(a)+.035*i*sin(a)),z+height*(.14*sin(a)+.025*i*cos(a))))
                stroke('Pencil orbits',coords,y-.003,.012,ink)
            stroke('Pencil baseline',[(left,z-height*.19),(x+width*.38,z+height*.15)],y-.003,.014,ink)
        else:
            for i in range(3):
                cx=x+width*(-.27+.26*i); base=z-height*.17
                for j in range(2):
                    scale=1-j*.07
                    path=[(-.078,.0),(-.095,.10),(-.075,.18),(-.045,.20),(-.042,.23),(.042,.23),
                          (.045,.20),(.075,.18),(.095,.10),(.078,0),(-.078,0)]
                    stroke('Ceramic vessel sketch',[(cx+width*ox*scale,base+height*oz*(.82+i*.10)) for ox,oz in path],y-.003-j*.002,.012 if j==0 else .005,ink)


def handheld(model):
    # Width, depth and height are hundredths of representative millimeters.
    if model=='nook':
        w,h,d,r,sw,sh,sz,body,kind=3.30,4.125,.30,.32,2.29,3.05,.06,'#4a4b4c','map'
    elif model=='clara':
        w,h,d,r,sw,sh,sz,body,kind=2.775,3.99,.209,.21,2.29,3.05,.14,'#292b2c','tides'
    elif model=='poke':
        w,h,d,r,sw,sh,sz,body,kind=2.675,3.825,.170,.16,2.29,3.05,.11,'#34383a','logbook'
    else:
        w,h,d,r,sw,sh,sz,body,kind=2.925,4.225,.228,.21,2.29,3.05,.16,'#303133',('chapter' if model=='pw2' else 'dictionary')
    shell=pigment('Reader housing '+model,body)
    shadow=pigment('Recess shadow','#15191c')
    screen=pigment('Matte e-paper','#dddccc',0,.83)
    slab('Molded rear case',0,.014,0,w,d-.028,h,r,shell,.035)
    y=-d/2
    slab('Front bezel',0,y+.022,0,w-.023,.044,h-.025,r*.93,shell,.014)
    # The flush glass Poke has a single front lens; the others have a molded lip.
    if model=='poke':
        slab('Full face cover lens',0,y-.001,.02,w-.045,.016,h-.065,r*.93,pigment('Anti-glare glass','#272b2d',0,.28))
    else:
        slab('Screen aperture',0,y-.008,sz,sw+.06,.022,sh+.066,.041,shadow)
    slab('Paper surface',0,y-.021,sz,sw,.012,sh,.018,screen,.003)
    page_art(kind,0,sz,sw,sh,y-.032)
    if model=='nook':
        # Paired physical forward/back buttons are molded into both side grips.
        for sign in (-1,1):
            for z in (.43,-.18):
                slab('Page turn ridge',sign*1.405,y-.012,z,.077,.056,.50,.036,pigment('Satin rubber','#353738'),.014)
        slab('Home key',0,y-.012,-1.78,.30,.037,.24,.095,pigment('Home key','#383a3b'))
        label('Home emblem','∩',0,y-.038,-1.83,.17,pigment('Silver lettering','#b1b4b0'))
        slab('Rear center grip',0,d/2+.001,0,w*.76,.04,h*.78,.29,pigment('Grip finish','#434546'))
        slab('Rear power key',0,d/2+.033,h*.37,.28,.032,.18,.06,shadow)
    else:
        brand={'clara':'kobo','poke':'BOOX','pw2':'kindle','pw3':'kindle'}[model]
        color={'clara':'#7f8280','poke':'#9ea09e','pw2':'#bcbfbc','pw3':'#454649'}[model]
        label('Lower bezel wordmark',brand,0,y-.023,(-h/2+sz-sh/2)/2-.060,.23 if model!='poke' else .18,pigment('Bezel print '+model,color))
        if model=='clara':
            # A single mesh contains the molded dot field on the rear shell.
            verts,faces=[],[]
            for row in range(32):
                for col in range(18):
                    x=(col-8.5+(row%2)*.36)*.14; z=(row-15.5)*.114
                    k=len(verts); s=.019; yy=d/2+.006
                    verts.extend([(x+s*cos(t*pi/3),yy,z+s*sin(t*pi/3)) for t in range(6)])
                    faces.append(tuple(reversed(range(k,k+6))))
            mesh('Kobo stippled back',verts,faces,[pigment('Grip dimples','#202223')])
        if model in ('pw2','pw3'):
            for x in (-1,1):
                stroke('Back facet seam',[(x*(w*.48),-h*.26),(x*(w*.38),-h*.45)],d/2+.006,.012,shadow)
        if model=='poke':
            box('Top-edge wake key',(w*.31,0,h*.5),(.24,.08,.024),shadow,bevel=.01)
    box('Lower charge opening',(0,-.002,-h*.5),(.165,.076,.030),shadow,bevel=.012)


def paper_tablet(second):
    w,h,d=(3.74,4.92,.094) if second else (3.54,5.12,.134)
    sw,sh=3.14,4.19
    x,z=(.110,.075) if second else (0,.21)
    shell=pigment('Warm white coated case','#e6e5df')
    edge=pigment('Machined aluminum','#9a9b94',.65)
    y=-d/2
    slab('Notebook tablet shell',0,0,0,w,d,h,.085,edge,.013)
    slab('White face surround',0,y-.002,0,w-.025,.015,h-.024,.075,shell)
    if second:
        slab('Aluminum binding spine',-w*.5+.105,0,0,.212,d+.025,h-.02,.037,edge)
        for i in range(14):
            stroke('Spine texture',[(-w*.5+.023+i*.012,-h*.48),(-w*.5+.023+i*.012,h*.48)],y-.018,.003,pigment('Binding grain','#898b87',.38))
    slab('Canvas display',x,y-.015,z,sw,.012,sh,.013,pigment('E-ink film','#d6d4c6',0,.82))
    page_art('tangent' if second else 'vessels',x,z,sw,sh,y-.028)
    if not second:
        for xx,glyph in ((-.46,'‹'),(0,'○'),(.46,'›')):
            slab('Tactile navigation control',xx,y-.011,-h*.426,.35,.027,.12,.034,pigment('Ivory keys','#d6d7d0'))
            label('Key legend',glyph,xx,y-.030,-h*.434,.082,pigment('Grey ink','#83867e'))
    markerx=w/2+.095
    marker=pigment('Marker body','#888a85' if second else '#e1e1d7',0,.59)
    cyl('Pen barrel',(markerx,0,.05),.068,h*.71,marker)
    tipbase=.05-h*.355
    bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=.007,radius2=.068,depth=.23,location=(markerx,0,tipbase-.115))
    bpy.context.object.name='Tapered writing tip'
    bpy.context.object.data.materials.append(marker)
    cyl('Graphite nib',(markerx,0,tipbase-.23),.009,.05,pigment('Stylus nib','#474944'))
    box('Power key',(-w*.39,0,h*.5),(.19,d*.70,.023),edge,bevel=.007)


MODELS.update({
    'barnes-noble-nook-touch':lambda:handheld('nook'),
    'kobo-clara-hd':lambda:handheld('clara'),
    'boox-poke-3':lambda:handheld('poke'),
    'amazon-kindle-paperwhite-gen2':lambda:handheld('pw2'),
    'kindle-paperwhite-7th-gen-koreader':lambda:handheld('pw3'),
    'remarkable-1-toltec':lambda:paper_tablet(False),
    'remarkable-2':lambda:paper_tablet(True),
})


def rear_header(x,y,z,width):
    body=pigment('Header housing','#1a1d1d')
    brass=pigment('Header contacts','#b19960',.63)
    slab('2 by 20 GPIO socket',x,y,z,width,.19,.16,.015,body)
    for row in (-1,1):
        for i in range(20):
            px=x-width*.467+width*.934*i/19
            box('Pin contact',(px,y+.098,z+row*.038),(.025,.008,.020),brass,bevel=.001)


def pcb(name,x,y,z,w,h,color):
    board=pigment(name+' soldermask',color)
    metal=pigment('Plated annulus','#b6a16d',.60)
    dark=pigment('Drill center','#25262a')
    slab(name,x,y,z,w,.036,h,.038,board)
    for sx in (-1,1):
        for sz in (-1,1):
            xx,zz=x+sx*(w/2-.068),z+sz*(h/2-.069)
            for side in (-1,1):
                disk('Plated mounting eye',xx,y+side*.021,zz,.047,metal)
                disk('Eye opening',xx,y+side*.027,zz,.029,dark)


def flex_tail(x,z,width,length,y,fold=.0):
    copper=pigment('Amber polyimide','#c78131',.16)
    stroke('Flexible panel tail',[(x,z),(x,z-length*.53),(x+fold,z-length)],y,width,copper)
    for i in range(12):
        u=x+(i-5.5)*width/15
        stroke('FPC conductor',[(u,z-.015),(u,z-length*.53),(u+fold,z-length+.01)],y-.002,.004,pigment('Etched copper','#e3b363',.53))


def inky_art(x,z,w,h,y):
    palette=[pigment('EPD yellow','#dbc852'),pigment('EPD orange','#c87846'),pigment('EPD red','#b35253'),
             pigment('EPD green','#54775b'),pigment('EPD blue','#4f6582')]
    label('Poster title','BOTANICAL  /  07',x-w*.44,y,z+h*.405,w*.046,pigment('E-ink black','#333531'),'LEFT')
    def petal(name,cx,cz,axis_x,axis_z,angle,layer,material):
        # Print shapes are single-sided ink. Closed, intersecting disks create
        # dark self-shadow artifacts where neighboring petals touch.
        coords=[]
        for j in range(32):
            t=j*2*pi/32
            u,v=axis_x*cos(t),axis_z*sin(t)
            coords.append((cx+u*cos(angle)-v*sin(angle),cz+u*sin(angle)+v*cos(angle)))
        face(name,coords,layer,material)

    colors=(0,1,2,4,2)
    for i,color in enumerate(colors):
        bx=x+w*(-.35+i*.175); by=z-h*.36
        tip=z+h*(.075+.085*sin(2*i+.2)); dx=w*.035*sin(i+1)
        stroke('Botanical stem',[(bx,by),(bx+dx,tip)],y,.013,palette[3])
        for j in range(3):
            v=(j+1)/4; sx=bx+dx*v; sz=by+(tip-by)*v
            sign=(-1)**(i+j)
            leaf=[(sx,sz),(sx+.040*w*sign,sz+h*.014),(sx+.073*w*sign,sz+h*.073),(sx+.032*w*sign,sz+h*.062)]
            face('Pointed leaf',leaf if sign>0 else leaf[::-1],y-.001*(j+1),palette[3])
        for j in range(5):
            a=j*2*pi/5
            petal('Flower petal',bx+dx+.036*w*cos(a),tip+.036*w*sin(a),
                  w*.035,w*.020,a,y-.007-j*.001,palette[color])
        petal('Flower center',bx+dx,tip,w*.015,w*.015,0,y-.014,palette[0] if color else palette[1])



def hat_panel(kind):
    paper=pigment('Display white','#deded0',0,.80)
    black=pigment('Border lamination','#242627',0,.48)
    ic=pigment('Black IC package','#292d31')
    if kind=='inky':
        w,h,sw,sh=4.35,3.075,4.00,2.40
        pcb('Inky support board',0,0,0,w,h,'#282a2a')
        z=.07
        slab('Panel lip',0,-.033,z,sw+.13,.036,sh+.16,.018,black)
        slab('ACeP surface',0,-.058,z,sw,.016,sh,.008,paper)
        inky_art(0,z,sw,sh,-.074)
        for i in range(4):
            zz=.59-i*.38
            box('Side switch housing',(-w/2+.015,.034,zz),(.122,.065,.124),ic,bevel=.010)
            box('Tactile cap',(-w/2-.045,.035,zz),(.067,.051,.082),pigment('Tactile switch','#a3a59b',.35),bevel=.008)
        rear_header(-.19,.10,.40,1.35)
        return
    if kind=='hyper':
        w,h,sw,sh=3.88,2.34,3.456,2.072
        pcb('HyperPixel PCB',0,.008,0,w-.085,h-.060,'#242a28')
        slab('Touch version cover glass',0,-.043,0,w,.073,h,.065,pigment('Cover glass ink','#14191d',0,.24))
        slab('IPS active area',0,-.085,0,sw,.016,sh,.006,pigment('LCD night','#293c53'))
        soft=pigment('LCD seafoam','#62d4b8')
        amber=pigment('LCD gold','#efbc6b')
        label('Interface header','SIGNAL MONITOR',-sw*.44,-.100,sh*.37,.138,soft,'LEFT')
        label('Scale','CH 1    /    2 ms',-sw*.43,-.100,-sh*.37,.095,amber,'LEFT')
        for i in range(9):
            u=sw*(-.43+i*.1075)
            stroke('Waveform vertical grid',[(u,-sh*.255),(u,sh*.22)],-.098,.006,pigment('LCD grid','#486272'))
        for i in range(5):
            v=sh*(-.255+i*.119)
            stroke('Waveform horizontal grid',[(-sw*.43,v),(sw*.43,v)],-.098,.006,pigment('LCD grid','#486272'))
        wave=[(sw*(-.43+.86*i/90),-.01+sh*.143*sin(i/90*4.6*pi)) for i in range(91)]
        stroke('Oscilloscope signal',wave,-.103,.025,soft)
        rear_header(0,.12,h*.33,2.05)
        for sign in (-1,1):
            cyl('Rear mounting spacer',(sign*1.42,.13,-.81),.075,.20,pigment('Brass standoffs','#ac955c',.72),rotation=(pi/2,0,0),vertices=6)
        return
    big=kind=='ten'
    w,h,sw,sh=((4.334,3.488,4.19,3.14) if big else (4.255,2.78,4.08,2.448))
    z=.055
    slab('Glass panel outline',0,0,0,w,.045,h,.022,black)
    slab('Bonded silver margin',0,-.023,z,sw+.086,.014,sh+.068,.016,pigment('Panel margin','#b4b6ae'))
    slab('Active e-paper',0,-.034,z,sw,.015,sh,.008,paper)
    if big:
        page_art('tangent',0,z,sw,sh,-.046)
    else:
        # Original dashboard uses the monochrome palette of the V2 panel.
        ink=pigment('Bistable ink','#303532')
        label('Clock title','STATION  /  03',-sw*.435,-.047,z+sh*.355,.149,ink,'LEFT')
        label('Clock readout','09:41',-sw*.444,-.048,z+sh*.037,.66,ink,'LEFT')
        label('Clock footer','FRIDAY   /   NORTH PIER',-sw*.430,-.049,z-sh*.295,.127,ink,'LEFT')
        for i in range(10):
            amp=.27+.34*(1+sin(i*.7))/2
            slab('Histogram column',sw*(.10+i*.032),-.048,z-sh*.215+amp/2,.079,.010,amp,.003,ink,.001)
    # The separate HAT is placed behind the panel, with an exposed flex fold.
    tailx=.15 if big else .58
    flex_tail(tailx,-h/2+.045,.39 if big else .32,.33,-.016,.05)
    slab('Folded tail return',tailx+.05,.075,-h*.5-.28,.38 if big else .31,.18,.052,.012,pigment('Flex turn','#b27135'))
    boardw,boardh=(1.66,1.12) if big else (1.62,.78)
    cz=-h/2+.02
    pcb('IT8951 controller' if big else 'SPI driver HAT',tailx,.126,cz,boardw,boardh,'#284c82')
    for i in range(5):
        box('Decoupling capacitor',(tailx-.62+i*.13,.155,cz+.11),(.052,.045,.029),pigment('Passives','#b4ac8c'),bevel=.004)
    box('Controller package',(tailx+.32,.156,cz),(.32,.045,.32) if big else (.14,.045,.16),ic,bevel=.009)
    rear_header(tailx,.23,cz+boardh*.31,boardw*.87)
    if big:
        slab('Controller USB shell',tailx+boardw*.47,.20,cz-.21,.21,.16,.19,.018,pigment('USB shell','#b0b4af',.68))


MODELS.update({
    'waveshare-7-5-epaper-hat':lambda:hat_panel('seven'),
    'waveshare-10-3-epaper':lambda:hat_panel('ten'),
    'pimoroni-inky-impression-7-3':lambda:hat_panel('inky'),
    'pimoroni-hyperpixel-4':lambda:hat_panel('hyper'),
})
