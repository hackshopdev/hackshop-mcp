"""Original exterior studies for handhelds, tablets and small computers."""
from math import cos, pi, sin, radians
import bpy
from mathutils import Matrix, Vector
from studio import box, cyl, sphere, text, mat

FRONT = (pi/2, 0, 0)
SIDE = (0, pi/2, 0)


def paint(name, color):
    return mat(name, color)


def black():
    return mat("Molded graphite", "#30363c", .03, .38)


def cavity():
    return mat("Socket shadow", "#101419", .03, .52)


def steel():
    return mat("Machined aluminum", "#bac2ca", .64, .31)


def lens(x, y, z, r):
    cyl("Camera bezel", (x,y,z),r,.035,mat("Lens barrel","#30343b",.58,.24))
    cyl("Front lens element",(x,y,z+.021),r*.79,.018,mat("Blue-black optic","#182b3d",.44,.17))
    cyl("Optical center",(x,y,z+.033),r*.43,.012,mat("Coated optic","#234451",.45,.22))
    cyl("Lens highlight",(x-r*.22,y+r*.2,z+.04),r*.108,.006,paint("Optical reflection","#708b9b"))


def plate(name, location, width, length, height, radii, material, shoulder=.016):
    """Rounded injection-molded slab with broad plan radii and a fine edge bevel."""
    if isinstance(radii,(int,float)):
        radii=(radii,)*4
    points=[]
    for j,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        r=radii[j]
        for k in range(9):
            a=(j+k/8)*pi/2
            points.append((sx*(width/2-r)+r*cos(a), sy*(length/2-r)+r*sin(a)))
    n=len(points)
    depth=min(shoulder,height*.36)
    levels=[(-height/2,.0),(-height/2+depth,depth),(height/2-depth,depth),(height/2,0)]
    verts=[]
    for z,offset in levels:
        for x,y in points:
            verts.append((x*(1+(offset-depth)*2/width),y*(1+(offset-depth)*2/length),z))
    faces=[tuple(reversed(range(n))),tuple(range(3*n,4*n))]
    for z in range(3):
        for j in range(n):
            a=z*n+j; b=z*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces);mesh.update()
    for face in list(mesh.polygons)[2:]:
        face.use_smooth=True
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location=location;mesh.materials.append(material)
    return obj


def word(body,x,y,z,size=.12,medium=None,ang=0):
    return text("Legend "+body,body,(x,y,z),size,medium or paint("Printed silver","#c4c9ca"),rotation=(0,0,ang))


def port(x,y,z,w,h,insert=None,side=False):
    """Recess and tongue of a visible I/O opening on front or right panel."""
    outer=((.012,w,h) if side else (w,.012,h))
    inner=((.018,w*.84,h*.72) if side else (w*.84,.018,h*.72))
    box("Connector shield",(x,y,z),outer,steel(),.015)
    box("Connector cavity",(x+.008 if side else x,y if side else y-.008,z),inner,cavity(),.012)
    if insert:
        tongue=((.022,w*.68,h*.19) if side else (w*.68,.022,h*.19))
        box("Connector insert",(x+.016 if side else x,y if side else y-.016,z-h*.08),tongue,insert,.006)


def rotate_group(previous, angle, pivot=(0,0,0)):
    trans=Matrix.Translation(Vector(pivot))
    world=trans @ Matrix.Rotation(angle,4,"X") @ trans.inverted()
    bpy.context.view_layer.update()
    for ob in set(bpy.context.scene.objects)-previous:
        ob.matrix_world=world @ ob.matrix_world


def screen(x,y,z,w,h,r=.04):
    return plate("Dark LCD glass",(x,y,z),w,h,.022,r,mat("Inactive glass","#19282c",.20,.22))


def tablet_dashboard(x,y,z,w,h):
    frame=mat("Display field","#203c40",.05,.35)
    plate("Illustrative desk dashboard",(x,y,z),w,h,.013,.025,frame)
    word("09:41",x-w*.19,y+h*.10,z+.012,h*.28,paint("Clock text","#d7ebd9"))
    word("DESK CLOCK",x-w*.19,y-h*.18,z+.012,h*.067,paint("Screen accent","#a6d4bb"))
    for i,size in enumerate((.33,.52,.41,.66,.57,.79)):
        box("Activity trace",(x+w*.065+i*w*.047,y-h*.17+size*h*.18,z+.012),
            (w*.026,size*h*.36,.01),paint("Activity mint","#7fb99c"),.005)


def tablet(device):
    ipad=device=="ipad-2"
    w,l,h=(6.03,4.63,.22) if ipad else (5.22,3.29,.25)
    shell=steel() if ipad else paint("Surf blue shell","#537692")
    plate("Tapered rear housing",(0,0,h*.48),w-.055,l-.055,h*.94,.24,shell,.06)
    plate("Perimeter rim",(0,0,h*.87),w,l,h*.23,.24,shell,.022)
    front=paint("White ceramic-look frame","#e2e1d9") if ipad else cavity()
    plate("Front bezel",(0,0,h),w-.043,l-.043,.041,.23,front)
    sw,sh=(4.92,3.69) if ipad else (4.34,2.55)
    tablet_dashboard(0,0,h+.028,sw,sh)
    if ipad:
        cyl("Circular home key",(w*.451,0,h+.031),.148,.023,mat("Home key","#c4c5c1",.16,.3))
        for xx,yy,ww,hh in [(-.055,0,.007,.097),(.055,0,.007,.097),(0,.049,.113,.008),(0,-.049,.113,.008)]:
            box("Home icon",(w*.451+xx,yy,h+.048),(ww,hh,.004),paint("Home icon","#f0f0e8"),.002)
        lens(-w*.455,0,h+.026,.047)
        port(w*.5,0,h*.6,.63,.095,cavity(),True)
    else:
        lens(-w*.449,0,h+.037,.048)
        word("onn.",0,0,-.018,.51,paint("Rear print","#d5e3de"))
        port(w*.5,.43,.15,.37,.075,cavity(),True)
    for off,size in [(.52,.48),(1.20,.26)]:
        box("Side control",(off,l*.502,h*.66),(size,.047,.08),black(),.03)


def handset(kind):
    p={
        "google-pixel-3a":(3.5,7.39,.41,"#e6dfed","G"),
        "oneplus-5t":(3.75,7.80,.37,"#34383b","1+"),
        "samsung-galaxy-s9":(3.44,7.38,.43,"#827997","SAMSUNG"),
        "google-nexus-5x":(3.63,7.35,.40,"#a9d4d1","nexus"),
    }[kind]
    w,l,h,color,name=p
    plate("Face glass underneath",(0,0,.042),w,l,.08,.34,mat("Front glass","#161e24",.18,.20))
    body=mat("Colored rear housing",color,.44 if kind=="oneplus-5t" else .14,
             .21 if kind=="samsung-galaxy-s9" else .39)
    plate("Curved back and rail",(0,0,h*.5+.039),w,l,h,.34,body,.085)
    z=h+.038
    for yy,hh in [(l*.16,.68),(l*.31,.35)]:
        key=paint("Colored power key","#ced174") if name=="G" and hh<.5 else body
        box("Side control",(w*.503,yy,z*.56),(.077,hh,.081),key,.033)
    port(0,-l/2,h*.56,.38,.095,cavity())
    for xx in [-.70,-.56,-.42,.42,.56,.70]:
        cyl("Speaker perforation",(xx,-l/2-.006,h*.56),.028,.013,cavity(),FRONT,16)
    if name=="G":
        plate("Glossy upper camera band",(0,l*.371,z+.002),w-.076,l*.251,.023,(.29,.29,.065,.065),mat("Gloss lilac","#d3cada",.12,.23))
        lens(-w*.335,l*.406,z+.055,.173)
        cyl("Flash",(-w*.184,l*.406,z+.038),.085,.02,paint("Flash diffuser","#f4e9cb"))
        cx,cy=0,l*.15
        word(name,0,-l*.338,z+.013,.42,paint("Google grey","#8d8794"))
    elif name=="nexus":
        lens(0,l*.31,z+.08,.25)
        plate("Infrared and flash housing",(-.80,l*.31,z+.03),.59,.225,.067,.105,cavity())
        for xx in [-.94,-.81]:
            cyl("Dual LED",(xx,l*.31,z+.075),.061,.017,paint("Warm flash","#ffe4b0"))
        cx,cy=0,l*.145
        word("nexus",0,-.40,z+.015,.66,paint("Nexus print","#656e75"),pi/2)
        word("LG",0,-l*.355,z+.015,.31,paint("LG print","#718081"))
    elif name=="1+":
        plate("Twin camera pod",(-w*.27,l*.403,z+.065),.99,.48,.14,.23,black())
        for xx in [-w*.27-.237,-w*.27+.237]: lens(xx,l*.403,z+.148,.168)
        cyl("Rear flash",(-.27,l*.402,z+.024),.095,.025,paint("Flash ceramic","#f6daa4"))
        for yy in [-l*.426,l*.447]:
            box("Antenna separator",(0,yy,z+.012),(w-.26,.055,.014),cavity(),.011)
        box("Alert slider",(-w*.508,l*.28,h*.65),(.08,.31,.084),steel(),.02)
        cx,cy=0,l*.20
        word(name,0,l*.058,z+.021,.44,paint("Logo gray","#8c9194"))
    else:
        plate("Stacked camera surround",(0,l*.278,z+.043),.79,1.28,.075,.24,mat("Camera frame","#777282",.48,.26))
        plate("Rounded single-camera window",(0,l*.308,z+.096),.66,.60,.059,.18,cavity())
        lens(0,l*.308,z+.145,.185)
        plate("Flash and pulse sensor",(.70,l*.308,z+.04),.37,.64,.076,.12,body)
        cyl("LED",(.7,l*.327,z+.09),.11,.017,paint("Light diffuser","#f5e2c0"))
        box("Pulse window",(.7,l*.280,z+.08),(.20,.14,.025),mat("Sensor","#512c3a",.10,.2),.045)
        plate("Fingerprint window",(0,l*.23,z+.105),.59,.32,.032,.12,body)
        word(name,0,l*.060,z+.013,.29,mat("Brand silver","#b9b2c1",.48,.38))
        return
    cyl("Fingerprint lip",(cx,cy,z+.019),.272,.026,mat("Fingerprint rim","#85878b",.24,.32))
    cyl("Fingerprint sensor",(cx,cy,z+.032),.235,.016,body)


def build(device_id):
    if device_id in ("google-pixel-3a","samsung-galaxy-s9","google-nexus-5x","oneplus-5t"):
        return handset(device_id)
    if device_id in ("ipad-2","onn-7-2024-kiosk"):
        return tablet(device_id)
    return BUILDERS[device_id]()


def jack(x,y,z,r=.095):
    cyl("Socket surround",(x,y,z),r,.028,steel(),FRONT)
    cyl("Socket bore",(x,y-.021,z),r*.68,.018,cavity(),FRONT)


def front_word(label,x,y,z,size=.13):
    text("Panel legend",label,(x,y,z),size,paint("Warm white lettering","#cbd0cb"),rotation=FRONT)


def chromecast():
    dark=mat("Dark graphite cap","#323235",.05,.36)
    plate("Rounded cast tail",(.02,.34,.23),1.47,2.52,.44,(.65,.65,.24,.24),dark,.065)
    plate("Connector collar",(.02,-.89,.23),1.03,.50,.32,.12,black())
    box("Exposed HDMI shell",(.02,-1.42,.23),(.91,.79,.22),steel(),.045)
    port(.02,-1.82,.23,.80,.15,paint("HDMI dielectric","#242326"))
    plate("Mold seam",(.02,.34,.225),1.481,2.529,.019,(.655,.655,.24,.24),cavity())
    word("chrome",.02,.30,.46,.23,paint("Silvery gray printing","#a4a7a9"),pi/2)
    cyl("Cast emblem",(.02,.95,.46),.19,.014,mat("Cast silver","#959a9d",.30,.41))
    cyl("Emblem inner disc",(.02,.95,.471),.072,.012,dark)
    for i in range(3):
        a=2*pi*i/3
        box("Emblem segment",(.02+cos(a)*.122,.95+sin(a)*.122,.473),(.14,.018,.009),dark,0,(0,0,a+.45))
    box("Reset key",(.757,.51,.24),(.035,.22,.082),paint("Side key","#646469"),.025)
    box("Micro-USB recess",(.02,1.6,.22),(.41,.033,.132),cavity(),.03)
    box("Micro-USB tongue",(.02,1.62,.213),(.28,.017,.035),steel(),.007)


def thin_client(hp):
    w,d,h=(1.62,4.81,4.64) if hp else (.98,4.59,4.5)
    base=mat("Charcoal ABS","#35383b",.05,.41)
    plate("Stability stand",(0,0,.13),w*1.53,d*.76,.23,.17,base)
    box("Thin-client shell",(0,0,h/2+.20),(w,d,h),base,.105)
    y=-d/2-.012
    box("Front bezel",(0,y,h/2+.21),(w*.98,.07,h*.967),black(),.08)
    side=w/2+.005
    if hp:
        for j in range(19):
            box("Cooling louver",(-w*.27,y-.047,.58+j*.181),(w*.32,.038,.056),cavity(),.01)
        for row in range(2):
            for col in range(2):
                port(w*.066+col*.257,y-.043,1.89+row*.753,.19,.48,
                     paint("Blue USB insert","#3564a3") if row else black())
        for i in range(2): jack(.10+i*.38,y-.059,1.13)
        front_word("hp",.24,y-.063,h-.27,.24)
        for yy in [-1.5,-1.23,-.96,-.69,-.42,-.15,.12,.39,.66,.93,1.20,1.47]:
            box("Side cooling slit",(side,yy,3.67),(.018,.092,.63),cavity(),.012)
        box("PLUS expansion bracket",(0,d/2+.008,3.63),(w*.65,.035,.42),steel(),.028)
    else:
        for row in range(7):
            for col in range(16):
                cyl("Perforated side panel",(side,-d*.355+col*.215,2.63+row*.19),.070,.014,cavity(),SIDE,12)
        for zz in [2.11,2.76]: port(.04,y-.043,zz,.44,.168,paint("USB blue","#2e699a"))
        port(.04,y-.043,3.3,.34,.11,black())
        for zz in [1.09,1.47]: jack(.04,y-.063,zz)
        front_word("DELL",0,y-.065,.69,.16)
    cyl("Front power key",(w*.13,y-.054,h-.45),.125,.036,base,FRONT)
    cyl("Power indicator",(w*.13,y-.078,h-.45),.035,.018,paint("Power LED","#b2c9db"),FRONT)


def desktop(tiny):
    w,d,h=(5.30,5.13,1.03) if tiny else (3.47,3.37,1.47)
    if tiny:
        box("Powder-coated one-liter shell",(0,0,h/2),(w,d,h),mat("ThinkCentre black","#333538",.16,.40),.078)
        box("Inset fascia",(0,-d/2-.018,h/2),(w*.986,.09,h*.95),black(),.035)
        for col in range(22):
            box("Front ventilation cutout",(-2.43+col*.112,-d/2-.07,.53),(.052,.012,.70),cavity(),.018)
        box("Lenovo badge",(-1.84,-d/2-.092,.69),(.67,.025,.22),paint("Think red","#b82132"),.013)
        front_word("Lenovo",-1.84,-d/2-.111,.69,.126)
        jack(.34,-d/2-.076,.53,.085);jack(.69,-d/2-.076,.53,.085)
        port(1.22,-d/2-.076,.53,.42,.145,paint("USB blue","#336da5"))
        port(1.78,-d/2-.076,.53,.32,.095)
        cyl("Power key",(2.22,-d/2-.072,.55),.136,.04,black(),FRONT)
        word("ThinkCentre",1.50,-1.82,h+.008,.245,paint("Gray lid lettering","#969b9f"))
    else:
        plate("Silver wraparound chassis",(0,0,h/2),w,d,h,.19,mat("NUC alloy","#adb3b8",.54,.31),.07)
        plate("Black lid",(0,0,h-.015),w+.013,d+.013,.119,.19,mat("NUC lid","#292b2d",.14,.24))
        cyl("Corner power button",(1.28,1.27,h+.053),.182,.033,steel())
        box("Black I/O inset",(0,-d/2-.013,.66),(w*.93,.045,.855),black(),.060)
        port(-.94,-d/2-.047,.65,.46,.165,paint("Charging USB yellow","#dca647"))
        port(-.36,-d/2-.047,.65,.46,.165,paint("SuperSpeed USB blue","#2f68ab"))
        jack(.55,-d/2-.056,.65,.097)
        box("Infrared receiver",(.99,-d/2-.048,.65),(.24,.025,.137),cavity(),.039)
        for row in range(3):
            for col in range(12):
                box("Side vent",(w/2+.005,-1.10+col*.20,.63+row*.19),(.018,.105,.097),cavity(),.011)


def steam_link():
    w,d=4.72,3.45
    plate("Asymmetric lower housing",(0,0,.29),w,d,.54,(.24,.24,.28,1.0),black(),.11)
    plate("Upper molding",(0,0,.58),w,d,.26,(.25,.25,.28,1.01),mat("Fine matte molded ABS","#373a3b",.06,.36),.064)
    tone=paint("Steam mark","#717778")
    for x,y,r in [(.95,-.71,.14),(1.53,-.35,.23)]:
        cyl("Steam linkage ring",(x,y,.716),r,.014,tone)
        cyl("Steam linkage opening",(x,y,.726),r*.65,.012,black())
    box("Steam connecting arm",(1.24,-.53,.717),(.59,.080,.012),tone,.021,(0,0,.55))
    port(w/2+.003,.07,.36,.48,.165,black(),True)
    for xx,ww,hh in [(-1.68,.33,.24),(-1.11,.56,.34),(-.37,.53,.18),(.38,.50,.195),(1.04,.50,.195)]:
        box("Rear I/O opening",(xx,d/2+.007,.36),(ww,.033,hh),cavity(),.025)


BUILDERS={
    "chromecast-1st-gen":chromecast, "dell-wyse-5070":lambda:thin_client(False),
    "hp-t620-plus":lambda:thin_client(True),"intel-nuc":lambda:desktop(False),
    "lenovo-thinkcentre-tiny":lambda:desktop(True),"valve-steam-link":steam_link,
}


def cross_pad(x,y,z,r):
    """Single cross-shaped control with softened outside edges."""
    a=r*.36
    pts=[(-a,r),(-a,a),(-r,a),(-r,-a),(-a,-a),(-a,-r),(a,-r),(a,-a),(r,-a),(r,a),(a,a),(a,r)]
    verts=[(xx,yy,zz) for zz in (0,.085) for xx,yy in pts]
    n=len(pts)
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new("D-pad")
    mesh.from_pydata(verts,[],faces);mesh.update();mesh.materials.append(black())
    ob=bpy.data.objects.new("One-piece four-way rocker",mesh)
    bpy.context.collection.objects.link(ob);ob.location=(x,y,z)
    mod=ob.modifiers.new("Tumbled outside edges","BEVEL");mod.width=.026;mod.segments=2
    for angle in (0,pi/2,pi,3*pi/2):
        box("D-pad grip groove",(x+.65*r*cos(angle),y+.65*r*sin(angle),z+.09),
            (.14*r,.32*r,.009),cavity(),.005,(0,0,angle))


def face_key(x,y,z,r,col,letter=None):
    cyl("Key well",(x,y,z),r*1.10,.027,cavity())
    cyl("Face key",(x,y,z+.045),r,.087,col)
    if letter:
        word(letter,x,y,z+.092,r*.73,paint("Face-key legend","#c1c5c5"))


def hand_screen(x,y,z,w,h,label):
    """An original contrast pattern, also showing the glass boundaries."""
    screen(x,y,z,w,h)
    word(label,x,y+.105*h,z+.025,.09*h,paint("Screen lettering","#bad1c6"))
    for i,v in enumerate([.31,.52,.39,.72,.58,.83,.67,.92]):
        box("Display test column",(x+(i-3.5)*w*.060,y-.22*h+v*h*.084,z+.022),
            (w*.039,v*h*.163,.009),paint("Display phosphor","#799d95"),.006)


def handheld(kind):
    odroid=kind=="odroid-go"; twin=kind=="anbernic-rg353v"
    w,l,h=(3.56,4.86,.63) if odroid else ((3.72,5.66,.83) if twin else (3.62,5.21,.74))
    body=mat("Smoke clear outer kit","#808f91",.15,.24) if odroid else paint("Cool gray shell","#a8b1b5" if twin else "#c6c4ba")
    if odroid:
        body.node_tree.nodes.get("Principled BSDF").inputs["Transmission Weight"].default_value=.25
    plate("Molded handheld lower shell",(0,0,h*.35),w,l,h*.68,(.19,.19,.34,.34),body,.065)
    plate("Case join",(0,0,h*.62),w+.007,l+.011,.025,(.19,.19,.34,.34),black())
    plate("Front shell",(0,0,h*.82),w,l,h*.35,(.19,.19,.34,.34),body,.064)
    z=h; display_y=l*.215; display_w=w*(.77 if odroid else .82); display_h=display_w*.75
    plate("Dark display surround",(0,display_y,z+.012),display_w+.32,display_h+.27,.050,.095,black())
    hand_screen(0,display_y,z+.044,display_w,display_h,"DISPLAY TEST")
    y=-.77 if not twin else -.71
    cross_pad(-w*.276,y,z+.046,.40)
    if odroid:
        for i in range(4):
            x=(i-1.5)*.37
            face_key(x,-.182,z+.018,.074,black())
        for i,(x,yy) in enumerate(((w*.217,y-.11),(w*.337,y+.14))):
            face_key(x,yy,z+.037,.18,black(),("B","A")[i])
        for x in [-w*.42,w*.42]:
            for yy in [-l*.409,l*.423]:
                cyl("Visible case fastener",(x,yy,z+.009),.085,.026,steel())
                box("Fastener recess",(x,yy,z+.023),(.089,.017,.009),cavity(),.004,(0,0,.55))
        for i in range(6):
            box("Speaker opening",(.67+i*.116,-l*.344+i*.022,z+.01),(.035,.29,.013),cavity(),.01)
        word("ODROID-GO",0,-l*.424,z+.013,.21,black())
    else:
        palette=["#4c81aa","#bc615a","#ddd39f","#729a75"] if twin else ["#70454f"]*4
        for i,(dx,dy,letter) in enumerate(((0,.25,"X"),(.25,0,"A"),(0,-.25,"B"),(-.25,0,"Y"))):
            face_key(w*.275+dx,y+dy,z+.025,.145,paint("Action "+palette[i],palette[i]),letter)
        if twin:
            face_key(0,-.35,z+.015,.105,black(),"F")
            for x in [-w*.266,w*.266]:
                cyl("Analogue stick well",(x,-l*.288,z+.01),.353,.032,cavity())
                cyl("Analogue stick shaft",(x,-l*.288,z+.084),.18,.12,black())
                cyl("Thumbstick cap",(x,-l*.288,z+.167),.291,.11,black())
                cyl("Thumbstick inset",(x,-l*.288,z+.225),.218,.012,cavity())
        else:
            for i in range(6):
                box("Slanted speaker grille",(.57+i*.125,-1.73+i*.04,z+.009),
                    (.045,.285,.014),cavity(),.014,(0,0,-.50))
        for i,label in enumerate(("SELECT","START")):
            x=(i-.5)*.57
            yy=-.91 if twin else -1.51
            plate("Function key",(x,yy,z+.051),.27,.118,.08,.05,black())
            word(label,x,yy-.17,z+.021,.081,black())
        word("ANBERNIC",0,display_y-display_h/2-.093,z+.048,.085)
        for x in [-w*.27,w*.27]:
            box("Shoulder key",(x,l*.416,h*.25),(.76,.70,h*.42),black(),.11)
    port(0,-l/2-.005,h*.48,.40,.12)


def three_ds():
    w,d=5.72,3.27
    blue=mat("CTR aqua metallic","#35a8ad",.43,.31)
    rim=mat("CTR deep teal edge","#137f84",.39,.34)
    ink=paint("Charcoal controls","#35383d")
    plate("Lower shell",(0,0,.145),w,d,.28,.21,rim,.042)
    plate("Metallic control deck",(0,0,.319),w,d,.16,.20,blue,.030)
    hinge=d/2-.13
    for x,span in [(-2.27,.65),(2.27,.65),(0,2.68)]:
        cyl("Hinge barrel",(x,hinge,.39),.17,span,rim,SIDE)
    plate("Touchscreen trim",(0,.10,.42),2.92,2.22,.045,.055,rim)
    hand_screen(0,.10,.455,2.70,2.02,"TOUCH TEST")
    cyl("Circle pad well",(-2.13,.64,.415),.398,.043,rim)
    cyl("Circle pad",(-2.13,.64,.473),.335,.075,mat("Circle pad rubber","#adb8b6",.01,.62))
    cross_pad(-2.13,-.61,.404,.29)
    for dx,dy,char in [(0,.27,"X"),(.27,0,"A"),(0,-.27,"B"),(-.27,0,"Y")]:
        face_key(2.10+dx,.48+dy,.402,.142,ink,char)
    for x,label in [(-.82,"SELECT"),(0,"HOME"),(.82,"START")]:
        plate("Navigation strip button",(x,-1.265,.410),.75,.22,.037,.043,blue)
        word(label,x,-1.265,.435,.075,ink)
    face_key(2.10,-1.13,.408,.11,rim)
    for idx,c in enumerate(["#82d2bf","#eec081"]):
        box("Indicator light",(1.95+idx*.19,-d/2-.003,.194),(.108,.020,.054),paint("Indicator "+c,c),.009)
    previous=set(bpy.context.scene.objects)
    yc=hinge+d*.493
    plate("Upper lid exterior",(0,yc,.35),w,d,.24,.205,rim,.047)
    plate("Glossy black upper bezel",(0,yc,.485),w-.117,d-.10,.072,.18,mat("Gloss black frame","#202727",.17,.25))
    hand_screen(0,yc-.02,.541,3.86,2.31,"DEPTH DISPLAY")
    lens(0,yc+d*.415,.539,.061)
    for x in [-2.37,2.37]:
        for col in range(3):
            for row in range(4):
                cyl("Speaker perforation",(x+(col-1)*.088,yc+(row-1.5)*.090,.529),.024,.011,cavity(),vertices=12)
    box("Depth slider",(2.789,yc+.41,.49),(.071,.24,.073),ink,.017)
    rotate_group(previous,radians(67),(0,hinge,.37))


def flashback():
    x=-.53
    wood=paint("Walnut-look fascia","#966a43")
    deck=mat("Ribbed console plastic","#333638",.06,.40)
    plate("Flashback enclosure",(x,0,.38),4.03,2.65,.66,.195,black(),.13)
    box("Wood veneer fascia",(x,-1.31,.43),(3.71,.075,.35),wood,.062)
    grain=paint("Wood grain","#785537")
    for i in range(6):
        box("Imprinted grain",(x+(i%3-.8)*.37,-1.355,.301+i*.045),(1.37+i*.15,.011,.009),grain,.002)
    plate("Top with gold border",(x,0,.716),3.91,2.48,.064,.14,mat("Gold piping","#b29669",.49,.34))
    plate("Ribbed upper face",(x,0,.755),3.82,2.40,.06,.12,deck)
    for i in range(16):
        box("Raised cooling rib",(x,-.45+i*.098,.79),(3.50,.048,.095),black(),.021)
    for i,label in enumerate(["POWER","RESET","SELECT","L","R"]):
        xx=x-1.37+i*.32
        cyl("Console switch",(xx,-.82,.80),.079,.042,deck)
        word(label,xx,-1.027,.79,.056)
    word("ATARI FLASHBACK",x+.83,-.90,.792,.133)
    for xx in [x-.99,x+.99]:
        box("Controller plug shield",(xx,-1.365,.43),(.72,.038,.219),steel(),.072)
        box("Nine-pin socket",(xx,-1.391,.43),(.625,.025,.158),cavity(),.047)
        for i in range(9):
            row=i>=5
            cyl("Joystick pin",(xx+(i-(5 if row else 0)-(1.5 if row else 2))*.089,-1.413,.43+(.032 if row else -.032)),.012,.016,steel(),FRONT,8)
    joy_x,joy_y=2.36,-.54
    plate("Atari single-stick base",(joy_x,joy_y,.187),1.39,1.50,.35,.155,black(),.065)
    for i in range(4):
        cyl("Flexible joystick boot",(joy_x,joy_y,.37+.046*i),.385-.049*i,.062,deck)
    cyl("Stick shaft",(joy_x,joy_y,.84),.129,.69,black())
    sphere("Rounded hand grip",(joy_x,joy_y,1.11),(.294,.294,.60),black())
    cyl("Single red fire key",(joy_x-.44,joy_y+.44,.395),.150,.095,paint("Fire button red","#b53238"))


BUILDERS.update({
    "nintendo-3ds":three_ds,"atari-flashback":flashback,
    "odroid-go": lambda:handheld("odroid-go"), "anbernic-rg353v":lambda:handheld("anbernic-rg353v"),
    "anbernic-rg35xx":lambda:handheld("anbernic-rg35xx"),
})
