"""Exterior studies of home hardware. Coordinate lengths are studio units."""
from math import atan, cos, sin, pi
import bpy
from mathutils import Vector
from studio import box, cyl, sphere, text, mat


def surface(name, verts, faces, material, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    return obj


def lathe(name, rings, material, center=(0, 0, 0), tilt=0):
    """Smooth surface of revolution from radius/height stations."""
    n = 80
    vertices = []
    for radius, z in rings:
        for i in range(n):
            a = 2*pi*i/n
            x, y = radius*cos(a), radius*sin(a)
            vertices.append((center[0]+x,center[1]+y*cos(tilt)-z*sin(tilt),
                             center[2]+y*sin(tilt)+z*cos(tilt)))
    faces = [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n,(j+1)*n+i)
             for j in range(len(rings)-1) for i in range(n)]
    faces += [tuple(reversed(range(n))), tuple(range(len(vertices)-n,len(vertices)))]
    return surface(name,vertices,faces,material,True)


def pill(name, center, size, radius, material):
    """Slab with a rounded plan, independent corner radius and shallow edge bevel."""
    w,d,h = size
    r = min(radius,w*.49,d*.49)
    outline=[]
    for i,(cx,cy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
        for j in range(9):
            a=(i+j/8)*pi/2
            outline.append((cx*(w/2-r)+r*cos(a),cy*(d/2-r)+r*sin(a)))
    n=len(outline)
    vertices=[(center[0]+x,center[1]+y,center[2]+z) for z in (-h/2,h/2) for x,y in outline]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,n+i) for i in range(n))
    obj=surface(name,vertices,faces,material)
    bevel=obj.modifiers.new("Molded shoulder","BEVEL")
    bevel.width=min(h*.28,r*.3)
    bevel.segments=3
    obj.modifiers.new("Face normals","WEIGHTED_NORMAL")
    return obj


def bar(name, a, b, width, depth, material):
    vec=Vector(b)-Vector(a)
    obj=box(name,tuple((Vector(a)+Vector(b))*.5),(width,depth,vec.length),material,min(width,depth)*.38)
    obj.rotation_euler=vec.to_track_quat('Z','Y').to_euler()
    return obj


def screw_base():
    silver=mat("Nickel screw cap","#bcbbc1",.85,.25)
    lathe("Insulating foot",[(.12,.02),(.20,.04),(.31,.10),(.34,.17)],
          mat("Vitreous insulator","#282529"))
    lathe("Contact disc",[(.135,.015),(.145,.026),(.12,.049)],silver)
    lathe("Screw sleeve",[(.31,.12),(.365,.17),(.38,.72),(.34,.80)],silver)
    # A continuous rolled helix rather than a stack of disconnected washers.
    rings=150
    verts=[]
    tube=.047
    for j in range(rings):
        a=2*pi*3.35*j/(rings-1)
        for k in range(8):
            b=2*pi*k/8
            r=.37+tube*cos(b)
            verts.append((r*cos(a),r*sin(a),.19+.50*j/(rings-1)+tube*sin(b)))
    faces=[(j*8+k,j*8+(k+1)%8,(j+1)*8+(k+1)%8,(j+1)*8+k) for j in range(rings-1) for k in range(8)]
    surface("Rolled Edison thread",verts,faces,silver,True)


def bulb(device):
    screw_base()
    classic=device=="philips-hue-a19-diyhue"
    lifx=device=="lifx-a19-aiolifx"
    high=device=="philips-hue-lca006-hueble"
    housing=mat("Lamp housing", "#b5b6b6" if classic else "#eeefea",.48 if classic else .03,.33)
    if lifx:
        lathe("LIFX tapered heatsink",[(.35,.72),(.40,.81),(.47,1.09),(.63,1.57),(.77,1.86),(.86,1.99),(.87,2.34)],housing)
        optics=[(.87,2.33),(.89,2.43),(.90,2.63),(.88,2.74),(.83,2.79),(.42,2.835),(.02,2.845)]
        lathe("Neck band",[(.405,.82),(.414,.85),(.407,.87)],mat("Rim","#bdbeba",.5))
    else:
        z=2.09 if high else 1.95
        rad=.77 if classic else .79
        lathe("Driver shell",[(.34,.73),(.39,.80),(.42,.96),(.49,1.15),(.62,1.43),(rad-.04,z-.18),(rad,z)],housing)
        optics=[(rad,z-.004),(rad+.054,z+.13),(.83,z+.29),(.80,z+.48),(.71,z+.66),(.50,z+.80),(.29,z+.87),(.014,z+.9)]
    optical=mat("Opal diffuser","#f2edda" if classic else "#f2f2ee",0,.28)
    lathe("Frosted diffuser",optics,optical)
    # Follow the taper and circumference. A single flat line of type intersects
    # the curved driver shell in the middle of the word.
    base_radius, base_z = (.47,1.09) if lifx else (.62,1.43)
    slope = (.63-.47)/(1.57-1.09) if lifx else (rad-.04-.62)/(z-.18-1.43)
    label_z=1.53
    radius=base_radius+(label_z-base_z)*slope+.010
    word="LIFX" if lifx else "PHILIPS"
    grey=mat("Subtle grey print","#727776")
    for i,glyph in enumerate(word):
        a=(i-(len(word)-1)*.5)*.082/radius
        text("Factory wordmark",glyph,(radius*sin(a),-radius*cos(a),label_z),
             .109,grey,(pi/2+atan(slope),0,a))


def hue_go():
    shell=mat("Pearlescent bowl","#e4e3d9",.025,.31)
    # A tipped hemisphere rests on its curved lower housing.
    tilt=.69
    center=(0,0,.94)
    lathe("Diffusing bowl",[(.19,-1.16),(.44,-1.10),(.71,-.94),(.99,-.66),(1.19,-.32),(1.27,-.04),(1.27,.015)], shell,center,tilt)
    lathe("Luminous face",[(1.265,0),(1.263,.052),(1.19,.092),(.85,.124),(.4,.14),(.008,.145)],
          mat("Rose tinted opal","#f2b6b0",0,.29),center,tilt)
    pill("Rest foot",(0,.42,.11),(.77,.53,.22),.18,shell)


def camera(device):
    v2=device.startswith("wyze-cam-v2")
    atom=device.startswith("atom-")
    white=mat("Molded ivory","#edeee9",0,.33)
    black=mat("Lens surround","#141719",.06,.23)
    seam=mat("Case seam","#baBFbe",.04,.44)
    glass=mat("Optical glass","#142333",.51,.12)
    bezel=mat("Lens barrel","#30383c",.45,.26)
    z=1.66
    pill("Magnetic foot",(0,-.04,.11),(1.69,1.50,.22),.18,white)
    pill("Grippy base",(0,-.04,.038),(1.55,1.38,.075),.16,seam)
    bar("Rear hinge arm",(-.41,.04,.18),(-.41,.37,.89),.21,.24,white)
    bar("Front hinge arm",(.41,.04,.18),(.41,.37,.89),.21,.24,white)
    cyl("Tilt axle",(0,.32,.86),.13,.97,bezel,(0,pi/2,0))
    width=1.82 if v2 else 1.90
    box("Camera enclosure",(0,0,z),(width,1.58,1.76),white,.09 if v2 else .19)
    if v2:
        cyl("Round black face",(0,-.798,z+.10),.675,.055,black,(pi/2,0,0),72)
        # A red-tinted IR window is faintly visible in the optical face.
        for i in range(4):
            a=i*pi/2+pi/4
            cyl("Emitter window",(.49*cos(a),-.833,z+.10+.49*sin(a)),.055,.009,mat("IR window","#261e24"),(pi/2,0,0))
    else:
        plate=pill("Inset black faceplate",(0,0,0),(1.71,1.57,.09),.19,black)
        plate.rotation_euler.x=pi/2
        plate.location=(0,-.797,z+.025)
        for x in (-.51,.51):
            cyl("Under-glass emitter",(x,-.846,z+.05),.042,.010,mat("IR tint","#242132"),(pi/2,0,0))
    for name,rad,y,dep,m in [("Lens shoulder",.34,-.845,.105,bezel),("Optical retaining ring",.275,-.897,.045,black),("Front element",.205,-.922,.027,glass)]:
        cyl(name,(0,y,z+.08),rad,dep,m,(pi/2,0,0),64)
    sphere("Lens reflection",(-.066,-.943,z+.16),(.067,.013,.032),mat("Optic glint","#738ba2",.2,.19))
    # The two camera records for v2 intentionally depict the same hardware.
    text("Lower enclosure mark","ATOM" if atom else "WYZE",(0,-.850 if not v2 else -.798,z-.65),
         .115,mat("Wordmark","#84908e"),(pi/2,0,0))
    for i in range(5):
        box("Rear speaker slot",((i-2)*.115,.795,z-.28),(.045,.016,.38),seam,.009)


def build(device_id):
    if device_id=="philips-hue-go":
        return hue_go()
    if device_id.startswith(("wyze-cam", "atom-cam")):
        return camera(device_id)
    if device_id.startswith(("philips-hue-", "lifx-")):
        return bulb(device_id)
    if device_id=="logitech-harmony-hub-aioharmony":
        return harmony()
    if device_id.startswith(("sonoff-", "shelly-")):
        return automation(device_id)
    if device_id.startswith("glinet-"):
        return travel_router(device_id=="glinet-gl-mt3000-beryl-ax")
    return router(device_id)


def harmony():
    # Rounded, offset contours give the Harmony its tapered pebble profile.
    n=72
    shell=mat("Harmony polished top","#161719",.14,.16)
    smoked=mat("Dark infrared window","#2e1c22",.10,.20)
    def contour(name,stations,material):
        verts=[]
        for s,z in stations:
            for i in range(n):
                a=2*pi*i/n
                x=cos(a); y=sin(a)
                x=(abs(x)**.77)*(1 if x>=0 else -1)
                y=(abs(y)**.79)*(1 if y>=0 else -1)
                verts.append((s*(1.66*x+.10*y),s*(1.25*y+.065*x*y),z))
        faces=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(stations)-1) for i in range(n)]
        faces.extend([tuple(reversed(range(n))),tuple(range((len(stations)-1)*n,len(verts)))])
        return surface(name,verts,faces,material,True)
    contour("Infrared transparent band",[(.85,.05),(.97,.16),(1,.24),(1.002,.34)],smoked)
    contour("Domed glossy shell",[(1,.34),(.995,.43),(.95,.51),(.78,.585),(.54,.62),(.14,.634)],shell)
    text("Top wordmark","Logitech",(-.04,-.04,.635),.16,mat("Silver marking","#a3a5a6"))
    sphere("Status lamp",(0,-1.248,.29),(.14,.025,.043),mat("Soft status green","#729940"))
    for x in (-.39,-.15):
        cyl("IR blaster socket",(x,1.20,.26),.075,.08,mat("Port rim","#444442"),(pi/2,0,0))
    box("Micro USB socket",(.2,1.21,.26),(.25,.07,.105),mat("USB opening","#272927"),.032)


def automation(device):
    white=mat("Flame-retardant enclosure","#eceeea",0,.35)
    black=mat("Dark polymer","#232829",0,.35)
    grey=mat("Printed legend","#72777a")
    metal=mat("Contact metal","#b4b8b2",.8,.29)
    if device=="sonoff-basic-r2":
        # The thin long base exposes two mounting ears beyond the lids.
        pill("Mounting flange",(0,0,.075),(3.72,1.39,.15),.22,white)
        for x in (-1.67,1.67):
            cyl("Mounting opening",(x,.0,.151),.085,.008,black)
        pill("Relay shell",(0,0,.37),(3.27,1.4,.56),.14,white)
        box("Main raised lid",(0,0,.66),(1.93,1.38,.14),white,.065)
        for direction in (-1,1):
            x=direction*1.30
            box("Wire cover",(x,0,.625),(.64,1.37,.14),white,.061)
            for y in (-.30,.30):
                box("Wire entry",(direction*1.632,y,.34),(.018,.31,.22),black,.04)
        cyl("Manual push button",(-.70,0,.733),.099,.035,black)
        cyl("Indicator",(-.43,0,.73),.033,.021,mat("Pale green LED","#93aa77"))
        text("Case legend","SONOFF",(.28,.10,.736),.16,grey)
        text("Case model","BASICR2",(.28,-.09,.736),.075,grey)
        return
    if device=="shelly-1":
        # D-profile of the first-generation case, flattened along the terminal edge.
        blue=mat("Shelly blue","#197bca",0,.33)
        green=mat("Terminal block","#529650",0,.36)
        n=52
        points=[(1.23*cos(i*pi/n),-.28+1.03*sin(i*pi/n)) for i in range(n+1)]
        points.extend([(-1.16,-.76),(-.93,-.94),(.94,-.94),(1.16,-.76)])
        vertices=[(x,y,z) for z in (.03,.83) for x,y in points]; k=len(points)
        faces=[tuple(reversed(range(k))),tuple(range(k,2*k))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
        obj=surface("Shelly D casing",vertices,faces,blue)
        b=obj.modifiers.new("Edge radii","BEVEL"); b.width=.09; b.segments=4
        obj.modifiers.new("Flat panel normals","WEIGHTED_NORMAL")
        box("Five-way screw terminal",(0,-.84,.42),(1.92,.47,.71),green,.045)
        for i,label in enumerate(("O","I","SW","L","N")):
            x=(i-2)*.36
            cyl("Screw pocket",(x,-.86,.783),.117,.02,black)
            cyl("Screw head",(x,-.86,.795),.082,.014,metal)
            box("Screw slot",(x,-.86,.803),(.127,.021,.005),black,.001)
            box("Wire port",(x,-1.08,.39),(.214,.018,.27),black,.023)
            text("Terminal mark",label,(x,-.50,.84),.103,white)
        text("Maker logo","Shelly",(0,.12,.847),.35,white)
        text("Model label","1",(0,-.14,.848),.16,white)
        return
    silver=mat("Brushed aluminium","#aeb5b6",.78,.29)
    gold=mat("Brass SMA connector","#c49d58",.72,.32)
    box("Extruded adapter sleeve",(-.05,0,.36),(2.17,.88,.58),silver,.084)
    for x in (-1.15,1.055):
        box("Shell end cap",(x,0,.36),(.095,.86,.57),black,.042)
    box("USB type A shell",(-1.46,0,.36),(.55,.58,.23),metal,.019)
    for y in (-.128,.128):
        box("Retention hole",(-1.49,y,.479),(.115,.090,.008),black,.009)
    box("Plug insulator",(-1.741,0,.36),(.012,.48,.135),black,.012)
    cyl("SMA hex nut",(1.155,0,.36),.183,.14,gold,(0,pi/2,0),6)
    cyl("Coax coupling",(1.33,0,.36),.17,.24,black,(0,pi/2,0))
    cyl("Antenna pivot",(1.50,0,.37),.169,.24,black,(pi/2,0,0))
    bar("Swivel antenna",(1.50,0,.39),(1.70,.06,2.06),.20,.20,black)
    text("Series name","SONOFF",(-.23,-.035,.655),.225,grey)
    text("Adapter label","Zigbee 3.0 USB Dongle Plus",(-.09,-.27,.655),.064,black)


def slot_grid(name, corner, counts, spacing, slot, material):
    """A single mesh of recessed-looking vent mouths on a horizontal panel."""
    x,y,z=corner
    nx,ny=counts
    w,d=slot
    verts=[]; faces=[]
    for row in range(ny):
        for col in range(nx):
            a=x+col*spacing[0]; b=y+row*spacing[1]
            n=len(verts)
            verts.extend([(a-w/2,b-d/2,z),(a+w/2,b-d/2,z),(a+w/2,b+d/2,z),(a-w/2,b+d/2,z)])
            faces.append((n,n+1,n+2,n+3))
    return surface(name,verts,faces,material)


def sockets(xs,y,z,width=.36,wan_index=-1):
    """Rear-facing Ethernet jack bezels, openings and contacts."""
    dark=mat("RJ45 recess","#181b1e")
    for index,x in enumerate(xs):
        rim=mat("WAN blue","#346c93") if index==wan_index else mat("Ethernet bezel","#697572",.31,.43)
        box("Ethernet frame",(x,y,z),(width,.08,width*.82),rim,.019)
        box("Eight-contact opening",(x,y+.044,z-.017),(width*.77,.012,width*.53),dark,.005)
        box("Cable latch relief",(x,y+.048,z+width*.21),(width*.35,.01,width*.16),dark,.003)
        for j in range(8):
            box("RJ contact",(x+width*(j-3.5)*.076,y+.051,z-width*.20),(width*.037,.006,width*.12),
                mat("Contact gold","#be9961",.66),.001)


def antenna(x,y,z,dx,dy,height,paddle=False,color=None):
    plastic=color or mat("Antenna polymer","#292b2d",0,.38)
    rubber=mat("Pivot rubber","#262626")
    cyl("Swivel collar",(x,y,z+.08),.14,.20,rubber)
    cyl("Pivot axle",(x,y,z+.21),.125,.285,plastic,(0,pi/2,0))
    start=Vector((x,y,z+.20)); end=Vector((x+dx,y+dy,z+height))
    vec=end-start
    if paddle:
        # A blade with molded shoulders and a subtly narrowed rounded tip.
        verts=[]; faces=[]
        for ht,w,d in ((0,.08,.057),(.09,.14,.085),(.24,.155,.084),(.92,.114,.058),(1,.085,.047)):
            c=start+ht*vec
            for ox,oy in ((-w,-d),(w,-d),(w,d),(-w,d)):
                verts.append((c.x+ox,c.y+oy,c.z))
        for i in range(4):
            for j in range(4):
                faces.append((4*i+j,4*i+(j+1)%4,4*(i+1)+(j+1)%4,4*(i+1)+j))
        faces.extend([(3,2,1,0),(16,17,18,19)])
        blade=surface("Tapered antenna paddle",verts,faces,plastic)
        b=blade.modifiers.new("Rounded blade edges","BEVEL"); b.width=.035; b.segments=3
        blade.modifiers.new("Blade normals","WEIGHTED_NORMAL")
    else:
        obj=cyl("Whip",(start+end)*.5,.068,vec.length,plastic)
        obj.rotation_euler=vec.to_track_quat('Z','Y').to_euler()
        sphere("Whip tip",end,(.138,.138,.138),plastic)


def travel_router(beryl):
    color=mat("Beryl sky blue","#8bb7cc") if beryl else mat("Slate polymer","#3a3c3c")
    black=mat("Recesses","#242b2c")
    ink=mat("Travel router mark","#d9e5e4" if beryl else "#c4c5bc")
    w,d,h=(2.68,1.85,.77) if beryl else (2.42,1.63,.68)
    pill("Molded bottom",(0,0,.10),(w-.05,d-.04,.20),.20,color)
    pill("Parting line",(0,0,.185),(w-.02,d-.02,.025),.20,black)
    pill("Enclosure",(0,0,(h+.19)/2),(w,d,h-.19),.20 if beryl else .105,color)
    for side in (-1,1):
        x=side*(w/2+.015)
        # The flat external hinges and broad ears fold down against the sides.
        cyl("Side folding hinge",(x,.45,.39),.174,.17,color,(0,pi/2,0))
        obj=box("Fold-up side antenna",(x,.52,1.03),(.16,.43,1.44 if beryl else 1.31),color,.074,(-.12,0,0))
        for row in range(3 if beryl else 2):
            for j in range(9):
                box("Side cooling slit",(side*(w/2+.002),-.68+j*.095,.30+row*.105),
                    (.012,.051,.052),black,.008)
    if beryl:
        slot_grid("Lid vent rows",(-1.02,.61,h+.002),(21,2),(.101,.08),(.052,.042),black)
        text("Router brand","GL.iNet",(0,-.05,h+.009),.22,ink)
        box("Blue status bar",(0,-d/2-.01,.43),(.47,.018,.027),mat("Blue status pipe","#9cd6e3"),.010)
        sockets([-.51,.12],d*.5,.42,.405,0)
        box("USB-A receptacle",(.77,d*.5,.47),(.43,.07,.216),mat("USB frame","#a9b6b6",.72),.024)
        box("USB insert",(.77,d*.5+.042,.47),(.34,.013,.112),mat("USB blue","#316d9e"),.013)
        box("USB-C power",(-1.02,d*.5,.46),(.33,.055,.14),black,.055)
    else:
        text("Router brand","GL.iNet",(-.01,-.01,h+.009),.24,ink)
        for j in range(3):
            box("Status dot",(-.39+j*.39,-d/2,.43),(.052,.016,.043),ink,.013)
        sockets([-.32,.18,.68],d*.5,.36,.40,0)
        box("Micro USB power",(-.90,d*.5,.38),(.26,.07,.14),black,.025)
        box("Card slot",(w/2,-.34,.26),(.018,.62,.045),black,.014)
    for x in (-w*.34,w*.34):
        for y in (-d*.33,d*.33):
            cyl("Rubber foot",(x,y,.033),.11,.066,black)


def contour_panel(name,outline,z,height,material,bevel=.045):
    n=len(outline)
    verts=[(x,y,h) for h in (z,z+height) for x,y in outline]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    obj=surface(name,verts,faces,material)
    if bevel:
        b=obj.modifiers.new("Panel edges","BEVEL"); b.width=bevel; b.segments=3
        obj.modifiers.new("Panel normals","WEIGHTED_NORMAL")
    return obj


def led_strip(y,z,count,span,light=None):
    if light is None: light=mat("Powered status","#83ae78")
    for i in range(count):
        x=(i/(count-1)-.5)*span if count>1 else 0
        box("Front light pipe",(x,y,z),(.081,.027,.031),light if i in (0,2,3) else mat("Dormant light pipe","#555d5a"),.012)


def ellipse_ring(name,center,rx,ry,radius,material):
    n=80
    verts=[]; faces=[]
    for i in range(n):
        a=2*pi*i/n
        for j in range(6):
            b=2*pi*j/6
            verts.append((center[0]+(rx+radius*cos(b))*cos(a),
                          center[1]+(ry+radius*cos(b))*sin(a),center[2]+radius*sin(b)))
        for j in range(6):
            faces.append((i*6+j,((i+1)%n)*6+j,((i+1)%n)*6+(j+1)%6,i*6+(j+1)%6))
    return surface(name,verts,faces,material,True)


def hap_ac2():
    rubber=mat("hAP soft-touch black","#303130",0,.57)
    dark=mat("Socket opening","#181d1e")
    pale=mat("Hinge stand","#a2abad",.34,.26)
    w,d,h=(.75,2.43,2.89)
    # Upright on the supplied convertible table stand, port edge toward viewer.
    pill("Upright stand",(0,0,.105),(1.55,2.01,.16),.23,pale)
    box("Support neck",(0,0,.20),(.60,.72,.21),pale,.07)
    box("Router shell",(0,0,.23+h/2),(w,d,h),rubber,.13)
    for i in range(5):
        z=.63+i*.398
        box("RJ45 bezel",(0,-d*.5,z),(.414,.058,.305),mat("Ethernet outline","#969992",.42),.02)
        box("Socket void",(0,-d*.5-.035,z),(.35,.016,.23),dark,.01)
        for j in range(8):
            box("RJ contacts",((j-3.5)*.035,-d*.5-.044,z-.078),(.014,.012,.048),mat("RJ contacts","#b19662",.65),.001)
        text("Port number",str(i+1),(.277,-d*.5-.008,z),.074,mat("Port text","#a1aaa4"),(pi/2,0,0))
    cyl("Barrel power inlet",(0,-d*.5-.013,2.62),.093,.05,dark,(pi/2,0,0))
    # Discreet side branding, legible with the model standing on its bracket.
    text("Side wordmark","MikroTik",(w*.5+.005,-.04,1.70),.276,mat("Silkscreen","#a5a6a0"),(pi/2,0,pi/2))
    for i in range(14):
        box("Upper vent",(0,-.84+i*.129,3.115),(.43,.041,.011),dark,.009)


def classic_tplink(c7):
    shell=mat("Outer molding","#202226" if c7 else "#e5e5df",0,.24 if c7 else .37)
    seam=mat("Body seam","#36393b" if c7 else "#b3b7b5")
    ink=mat("Printed logo","#aeb7b7" if c7 else "#939692")
    w,d,h=(3.72,2.49,.58) if c7 else (3.31,2.25,.51)
    pill("Underside",(0,0,.23),(w-.09,d-.09,.39),.30,seam)
    pill("Top shell",(0,0,.38),(w,d,h-.17),.32,shell)
    top=.38+(h-.17)/2
    if c7:
        pill("Inset fascia",(0,0,top+.014),(w-.25,d-.23,.042),.26,mat("Dark chrome surround","#63676a",.7,.27))
        pill("Glossy field",(0,0,top+.043),(w-.30,d-.28,.039),.24,shell)
        peak=top+.071
        for i in range(3):
            ellipse_ring("Gloss molded oval",(0,.07,peak),1.32-.13*i,.77-.115*i,.012,mat("Molded ridges","#33363a",.07,.23))
        for x in (-1.28,0,1.28):
            antenna(x,.98,.48,x*.12,.17,2.18)
        sockets([-.94,-.47,0,.47,.94],d*.5,h*.54,.355,4)
        led_strip(-d*.5,.37,10,2.64)
    else:
        peak=top+.012
        for i in range(3):
            ellipse_ring("White concentric raised oval",(0,.025,peak),1.34-.138*i,.79-.121*i,.017,shell)
        pill("Inset indicator band",(0,-.810,peak+.001),(2.21,.216,.030),.10,mat("Status recess","#545c57",.18,.33))
        for i in range(10):
            box("Indicator glyph",((i-4.5)*.176,-.809,peak+.020),(.055,.067,.009),
                mat("Status ink","#b3c0ac" if i>2 else "#9bc584"),.012)
        for x in (-1.20,1.20):
            antenna(x,.87,.43,x*.14,.14,1.99)
        sockets([-.94,-.47,0,.47,.94],d*.5,.31,.352,4)
    text("TP-Link logo","tp-link",(0,.02,peak+.024),.233,ink)
    for x in (-w*.34,w*.34):
        for y in (-d*.33,d*.33):
            cyl("Foot",(x,y,.05),.125,.10,seam)


def router(device):
    if device=="mikrotik-hap-ac2":
        return hap_ac2()
    if device in ("tp-link-tl-wr841n","tp-link-archer-c7-v5"):
        return classic_tplink(device=="tp-link-archer-c7-v5")
    if device=="linksys-wrt3200acm":
        return linksys()
    if device=="netgear-r7800":
        return nighthawk()
    if device=="tp-link-archer-c2600":
        return c2600()
    raise ValueError("Unsupported home router: "+device)


def linksys():
    blue=mat("WRT cobalt","#1250a5",.05,.32)
    coal=mat("Molded black","#292d2e",.02,.43)
    grille=mat("Vent openings","#131719")
    for x in (-1.46,1.46):
        for y in (-.86,.86):
            box("Stacking foot",(x,y,.15),(.39,.43,.30),blue if y<0 else coal,.07)
    pill("Lower housing",(0,.025,.43),(3.84,2.52,.41),.10,coal)
    box("Rear housing",(0,.36,.71),(3.78,1.73,.64),coal,.074)
    contour_panel("Cobalt front molding",[(-1.90,-1.05),(-1.68,-1.28),(1.68,-1.28),(1.90,-1.05),
                                        (1.90,-.46),(-1.90,-.46)],.29,.73,blue,.064)
    box("Front status glass",(0,-1.283,.64),(3.19,.052,.42),grille,.043)
    text("Linksys mark","LINKSYS",(-1.12,-1.316,.72),.129,mat("Front print","#c1c6bf"),(pi/2,0,0))
    for i in range(10):
        box("Status indicator",(-.58+i*.20,-1.315,.61),(.065,.014,.04),
            mat("Ice indicator","#b3d6e7" if i in (0,2,4) else "#656b6a"),.012)
    for x in (-1.55,1.55):
        for y in (-.17,.93):
            antenna(x,y,.89,.18*(1 if x>0 else -1),.10 if y>0 else -.08,1.89,True)
    slot_grid("Rectangular top perforations",(-1.46,-.19,1.033),(21,10),(.145,.137),(.080,.071),grille)
    sockets([-.95,-.48,0,.48,.95],1.23,.56,.36,4)
    box("USB A frame",(1.45,1.23,.58),(.38,.074,.16),mat("Nickel frame","#949b9b",.69),.016)
    box("USB A opening",(1.45,1.273,.58),(.29,.014,.093),grille,.008)


def nighthawk():
    coal=mat("Nighthawk graphite","#2b2e32",.06,.36)
    dark=mat("Nighthawk vents","#16191c")
    outline=[(-1.94,-.94),(-1.57,-1.28),(1.57,-1.28),(1.94,-.94),
             (1.94,.63),(1.69,1.16),(-1.69,1.16),(-1.94,.63)]
    contour_panel("Underside",[(.97*x,.96*y) for x,y in outline],.09,.25,dark,.058)
    contour_panel("Angular chassis",outline,.27,.35,coal,.058)
    contour_panel("Raised center lid",[(-1.07,-.89),(1.07,-.89),(1.35,.93),(-1.35,.93)],
                  .60,.086,mat("Center panel","#33373b",.06,.36),.035)
    for side in (-1,1):
        for j in range(12):
            y=-.76+j*.13
            box("Side cooling louver",(side*1.57,y,.627),(.26,.053,.013),dark,.011,(0,0,side*-.27))
    text("Lid brand","NETGEAR",(0,.13,.694),.265,mat("Chassis logo","#b4b9b9",.53,.30))
    for i in range(10):
        x=(i-4.5)*.24
        box("Top indicator",(x,-1.01,.626),(.064,.086,.013),
            mat("White status","#d8dfdc" if i in (0,3,5) else "#6b7372"),.012)
    for side in (-1,1):
        antenna(side*1.82,-.08,.51,side*.41,-.12,2.06,True)
        antenna(side*1.26,.93,.52,side*.17,.23,2.13,True)
    sockets([-.98,-.49,0,.49,.98],1.17,.43,.365,4)


def c2600():
    matte=mat("Archer dark graphite","#323638",0,.48)
    gloss=mat("Archer piano black","#202124",.16,.17)
    chrome=mat("Archer silver band","#aeb4b4",.75,.24)
    dark=mat("Cooling grille","#171a1b")
    pill("Lower shell",(0,0,.25),(3.65,2.35,.43),.22,dark)
    pill("Top molding",(0,0,.42),(3.76,2.42,.37),.20,matte)
    # Rear vent zone and forward reflective panel, divided by a bright trim.
    contour_panel("Gloss front panel",[(-1.85,-.96),(-1.70,-1.185),(1.70,-1.185),
                                      (1.85,-.96),(1.85,-.06),(-1.85,-.06)],.59,.048,gloss,.031)
    box("Transition trim",(0,-.065,.640),(3.62,.048,.040),chrome,.019)
    slot_grid("Rear ventilation",(-1.52,.122,.612),(33,7),(.095,.12),(.059,.067),dark)
    text("TP-Link wordmark","tp-link",(0,-.64,.645),.218,mat("Logo silver","#a1a7a8",.45))
    for x in (-1.47,-.51,.51,1.47):
        antenna(x,.99,.50,x*.13,.10,1.95,True)
    sockets([-.97,-.48,0,.48,.97],1.195,.38,.35,4)
    for y in (-.55,-.17):
        box("Side USB",(1.876,y,.365),(.025,.32,.15),chrome,.013)
        box("USB 3 insert",(1.894,y,.365),(.011,.26,.087),mat("Archer USB blue","#38618a"),.007)
    led_strip(-1.209,.44,8,1.65)


CAMERAS = {
    "philips-hue-go": (1.43,-1.10,.66),
    "logitech-harmony-hub-aioharmony": (.62,-1.43,.78),
    "glinet-gl-mt3000-beryl-ax": (.67,-1.55,.91),
    "glinet-gl-ar750s-slate": (.64,-1.55,.91),
    "sonoff-basic-r2": (.66,-1.20,1.39),
    "shelly-1": (.56,-1.20,1.34),
    "tp-link-archer-c2600": (.60,-1.44,.98),
    "netgear-r7800": (.52,-1.46,.97),
    "tp-link-tl-wr841n": (.57,-1.42,.99),
    "tp-link-archer-c7-v5": (.57,-1.42,.99),
    "linksys-wrt3200acm": (.61,-1.44,.97),
}
