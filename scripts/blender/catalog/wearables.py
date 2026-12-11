"""Exterior studies of wearables, cameras, and mobile hardware for the catalog."""
import math
import bpy
from studio import box, cyl, sphere, text, mat

PI = math.pi
FRONT = (PI/2, 0, 0)
SIDE = (0, PI/2, 0)


def face(name, xyz, w, h, d, radius, material, soften=.014):
    """Rounded rectangle in X/Z with a continuous rim independent of depth."""
    pts = []
    r = min(radius, w/2, h/2)
    for corner, (sx, sz) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        for i in range(9):
            a = (corner + i/8)*PI/2
            pts.append((sx*(w/2-r)+r*math.cos(a), sz*(h/2-r)+r*math.sin(a)))
    n = len(pts)
    verts = [(x, y, z) for y in (-d/2, d/2) for x,z in pts]
    sides = [(i, i+n, (i+1)%n+n, (i+1)%n) for i in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], [tuple(range(n)), tuple(reversed(range(n,2*n)))] + sides)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = xyz
    mesh.materials.append(material)
    if soften:
        mod = obj.modifiers.new("Edge roll", "BEVEL")
        mod.width = min(soften, d*.35); mod.segments = 3
        obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return obj


def ink(name, body, xyz, size, material):
    return text(name, body, xyz, size, material, rotation=FRONT)


def disc(name, xyz, radius, depth, material):
    return cyl(name, xyz, radius, depth, material, rotation=FRONT, vertices=64)


def track(name, coords, radius, material):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"; curve.bevel_depth = radius; curve.bevel_resolution = 3
    spline = curve.splines.new("POLY")
    spline.points.add(len(coords)-1)
    for p, xyz in zip(spline.points, coords):
        p.co = (*xyz, 1)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    curve.materials.append(material)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj.select_set(False)
    return obj


def strap_point(angle, depth=0):
    return (-(.90+depth)*math.cos(angle), 1.38+(1.31+depth)*math.sin(angle))


def strap(name, width, material, hole_color, perforated=False):
    # The band is continuous in depth, with an underside and a visible buckle at the rear.
    start, stop = .44, 2*PI-.44
    n = 100
    verts=[]
    for i in range(n+1):
        a=start+(stop-start)*i/n
        taper = (1 - .10*math.sin(PI*i/n))*width
        for layer in [0, .085]:
            y,z=strap_point(a,layer)
            for x in [-taper/2,taper/2]: verts.append((x,y,z))
    quads=[]
    for i in range(n):
        o=i*4
        quads.extend([(o,o+1,o+5,o+4),(o+2,o+6,o+7,o+3),
                      (o,o+4,o+6,o+2),(o+1,o+3,o+7,o+5)])
    quads += [(0,2,3,1),(4*n,4*n+1,4*n+3,4*n+2)]
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(verts,[],quads);mesh.update()
    band=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(band)
    mesh.materials.append(material)
    for poly in mesh.polygons: poly.use_smooth=True
    mod=band.modifiers.new("Moulded strap edges","BEVEL");mod.width=.016;mod.segments=2
    band.modifiers.new("Band normals","WEIGHTED_NORMAL")
    # Dark recesses follow the curved band, with transverse holes on the sport model.
    angles = [1.16+i*.15 for i in range(29)] if perforated else [2.9+i*.20 for i in range(11)]
    for a in angles:
        y,z=strap_point(a,.089)
        xs=[-.21,0,.21] if perforated else [0]
        for x in xs:
            hole=face("Band perforation",(x,y,z),.101 if perforated else .18,.065,.007,.03,hole_color,0)
            hole.rotation_euler.x=-a
    a=2.45
    y,z=strap_point(a,.102)
    buckle=face("Buckle rim",(0,y,z),width*1.08,.38,.047,.065,mat("Buckle steel","#8b9495",.70,.27))
    buckle.rotation_euler.x=-a
    y,z=strap_point(a,.133)
    opening=face("Strap through buckle",(0,y,z),width*.84,.245,.01,.035,material)
    opening.rotation_euler.x=-a


WATCH = {
    "pebble-time": ("#464c54","#627078","#34383d",1.45,1.57,.92,1.02,"pebble"),
    "pinetime": ("#252a2d","#48505a","#303639",1.41,1.59,1.00,.99,"PINE"),
    "banglejs-2": ("#191d24","#272c39","#393d48",1.38,1.54,.98,.96,"Bangle.js"),
    "amazfit-bip": ("#cc613d","#e16a40","#e57b54",1.40,1.52,.96,.96,"AMAZFIT"),
    "garmin-forerunner-235": ("#282b30","#373a40","#d95142",1.58,1.59,1.08,1.06,"GARMIN"),
    "fitbit-versa": ("#8f7168","#b79382","#ad8598",1.44,1.47,1.03,.97,"fitbit"),
}


def watch(device):
    shell, bezel, band, width, height, dw, dh, maker=WATCH[device]
    body=mat("Case",shell,.08);metal=mat("Bezel",bezel,.35)
    rubber=mat("Silicone",band,0,.63);shade=mat("Cutout","#191d20")
    glass=mat("Lens","#11191e",.10,.22);bright=mat("LCD ivory","#ecf0d9")
    inkblack=mat("Polarizer","#263833")
    sport=device=="garmin-forerunner-235"
    strap("Curved silicone band",.81 if not sport else .88,rubber,shade,sport)
    z=1.38
    for sign in (-1,1):
        for x in (-.39,.39):
            face("Strap lug",(x,-.79,z+sign*(height*.43)),.17,.24,.28,.06,body)
    if sport:
        disc("Round fibre-reinforced case",(0,-.88,z),.80,.36,body)
        disc("Red bezel edge",(0,-1.05,z),.757,.055,mat("Race red","#cc493c"))
        disc("Timing bezel",(0,-1.085,z),.726,.052,metal)
        disc("Glass",(0,-1.119,z),.630,.025,glass)
        disc("Running display",(0,-1.137,z),.515,.011,inkblack)
        for i in range(48):
            a=i*2*PI/48
            if abs(math.sin(a))<.33: continue
            mark=box("Minute index",(.67*math.cos(a),-1.12,z+.67*math.sin(a)),(.035,.007,.012),bright,.002)
            mark.rotation_euler.y=-a
        ink("Brand",maker,(0,-1.124,z+.654),.112,bright)
        ink("Lap","PACE",(0,-1.147,z+.22),.103,bright)
        ink("Pace","5:18",(0,-1.147,z),.315,bright)
        ink("Kilometres","/ KM",(0,-1.147,z-.24),.11,bright)
    else:
        radii={"pebble-time":.26,"pinetime":.23,"banglejs-2":.22,"amazfit-bip":.28,"fitbit-versa":.39}
        r=radii[device]
        face("Moulded case",(0,-.88,z),width,height,.38,r,body,.07)
        face("Front bezel",(0,-1.065,z),width*.982,height*.975,.095,r*.9,metal,.035)
        face("Crystal",(0,-1.116,z),width*.875,height*.867,.028,r*.70,glass)
        bgcolor={"pebble-time":"#d9ddaf","pinetime":"#12282c","banglejs-2":"#cccfa9",
                 "amazfit-bip":"#282a31","fitbit-versa":"#15202b"}
        display=mat("Illustrative watch face",bgcolor[device],0,.60)
        fg=inkblack if device in ("pebble-time","banglejs-2") else bright
        face("Display",(0,-1.137,z+.042),dw,dh,.012,.036,display,.002)
        if device in ("pebble-time","fitbit-versa"):
            color=mat("Minute hand","#d66851")
            for i in range(12):
                a=i*PI/6
                obj=face("Dial index",(.365*math.sin(a),-1.15,z+.04+.365*math.cos(a)),.032,.062,.006,.008,fg,0)
                obj.rotation_euler.y=a
            for name,end,m in [("Hours",(-.14,.12),fg),("Minutes",(.22,.20),color)]:
                track(name,[(0,-1.165,z+.04),(end[0],-1.165,z+.04+end[1])],.019,m)
            disc("Hand pin",(0,-1.185,z+.04),.032,.008,color)
        else:
            accent=mat("Dial accent","#efaa5f" if device=="amazfit-bip" else "#65c6a9")
            ink("Hours","10",(0,-1.15,z+.26),.42,fg)
            ink("Minutes","24",(0,-1.15,z-.105),.40,accent if device!="banglejs-2" else fg)
            ink("Date","FRI  11",(0,-1.15,z-.314),.096,fg)
        if device in ("pebble-time","amazfit-bip","fitbit-versa"):
            ink("Chin lettering",maker,(0,-1.139,z-height*.385),.082,bright)
    for side,positions in ((-1, [0] if device in ("pebble-time","fitbit-versa") else [-.3,0,.32] if sport else []),
                           (1, [-.34,0,.34] if device=="pebble-time" else [-.26,.29] if sport or device=="fitbit-versa" else [.08])):
        for zz in positions:
            if device in ("amazfit-bip","pinetime","banglejs-2") or sport:
                cyl("Side key",(side*(width*.50+.008),-.88,z+zz),.095,.095,metal,rotation=SIDE)
            else:
                face("Side key",(side*(width*.50+.020),-.86,z+zz),.078,.195,.155,.036,metal)
    if device!="pebble-time":
        back=disc("Optical sensor puck",(0,-.678,z),.28,.035,glass)
        for x in [-.095,.095]: disc("Optical element",(x,-.655,z),.054,.015,mat("Sensor","#387650"))
    for i in range(4):
        disc("Charging contact",((i-1.5)*.087,-.66,z-.49),.028,.016,mat("Gold contacts","#c69e52",.56))


def build(device_id):
    if device_id in WATCH:
        return watch(device_id)
    return DEVICES[device_id]()


def gopro(silver):
    rubber = mat("Camera overmold", "#242727", 0, .72)
    shell = mat("Front fascia", "#b8bcba" if silver else "#3a3b3d", .48 if silver else 0)
    nickel = mat("Lens barrel", "#3b3b3a", .62)
    lens = mat("Objective coating", "#19324a", .48, .12)
    dark = mat("Socket", "#101416", .1, .29)
    label = mat("Printed white", "#e0e2dd")
    red = mat("Tally", "#d34e49")
    face("Rubber-covered frame", (0,0,.68), 1.88,1.34,.79,.13,rubber,.065)
    face("Front plate", (0,-.393,.68),1.85,1.31,.083,.12,shell)
    face("Rear glass surround", (0,.401,.68),1.68,1.17,.045,.068,dark)
    face("Touchscreen", (0,.43,.68),1.51,.97,.019,.045,mat("Rear panel","#28363b",.28,.13))
    if silver:
        for r, y in ((.438,-.452),(.406,-.508),(.354,-.547)):
            disc("Machined barrel",(.456,y,.915),r,.075,nickel if r==.406 else dark)
        disc("Mode key edge",(-.45,-.44,.386),.153,.04,nickel)
        disc("Mode key",(-.45,-.467,.386),.130,.021,rubber)
        ink("Power legend","mode",(-.45,-.48,.38),.066,label)
    else:
        face("Removable lens guard",(.465,-.468,.916),.87,.82,.20,.107,dark,.040)
        face("Beveled lens cover",(.465,-.567,.916),.786,.749,.034,.097,nickel)
        disc("Lens mask",(.465,-.591,.916),.315,.024,dark)
        box("Mode switch",(.943,-.035,.814),(.043,.253,.169),rubber,.031)
        text("Generation mark","7",(.948,.044,.43),.225,label,rotation=(PI/2,0,PI/2))
    ly=-.602
    sphere("Curved lens glass",(.456,ly,.915),(.483,.079,.483),lens)
    disc("Inner optics",(.456,ly-.037,.915),.12,.008,mat("Deep aperture","#112128",.46,.10))
    face("Status window",(-.454,-.444,.938),.57,.51,.033,.03,dark)
    face("Reflective mono LCD",(-.454,-.467,.938),.498,.43,.013,.012,mat("Mono LCD","#929888"))
    ink("Status time","00:24",(-.454,-.481,.994),.135,dark)
    ink("Image mode","4K  /  30",(-.454,-.481,.831),.073,dark)
    ink("Model legend","HERO4" if silver else "GoPro",(.46,-.446,.221),.15,label if not silver else dark)
    box("Recording LED",(-.82,-.444,.99),(.036,.021,.132),red,.006)
    cyl("Record button",( .455,0,1.355),.174,.048,nickel)
    cyl("Shutter red ring",(.455,0,1.383),.134,.014,red)
    cyl("Shutter center",(.455,0,1.394),.103,.014,rubber)
    for row in range(2):
        for col in range(5):
            cyl("Side microphone",(.937,.12+col*.046,.40+row*.052),.013,.014,dark,rotation=SIDE,vertices=10)
    box("Battery door",(0,.08,.014),(1.31,.44,.024),dark,.008)


def theta():
    enamel = mat("Powder blue case","#adcbd9",.10,.39)
    dark = mat("Soft-touch cap","#383d42",.12)
    glass = mat("Fisheye coating","#25394c",.43,.12)
    edge = mat("Shutter surround","#a0b8c4",.53)
    face("Camera body",(0,0,1.45),1.00,2.90,.48,.18,enamel,.11)
    for s in [-1,1]:
        disc("Optical surround",(0,s*.245,2.404),.403,.07,dark)
        disc("Optical collar",(0,s*.285,2.404),.34,.048,mat("Lens collar","#1c2226",.40))
        sphere("Hemispherical fisheye",(0,s*.312,2.404),(.565,.22,.565),glass)
    disc("Release ring",(0,-.245,1.473),.178,.037,edge)
    disc("Release",(0,-.267,1.473),.152,.023,enamel)
    for z in (1.092,.962,.832):
        disc("Mode lamp",(0,-.247,z),.023,.011,mat("Status","#7b9fae"))
    ink("Product name","THETA",(0,-.247,.342),.132,mat("Brand ink","#536a77"))
    for z in (1.71,1.448,1.20):
        cyl("Side control",(.5,0,z),.066,.029,edge,rotation=SIDE)
    cyl("Tripod socket",(0,.04,-.01),.097,.021,dark)
    box("USB socket",(0,-.116,-.009),(.188,.075,.022),dark,.008)


def rabbit():
    orange=mat("Safety orange","#f45b26",.04,.43)
    black=mat("Black polymer","#22201f",0,.42)
    glass=mat("Black display glass","#151819",.21,.17)
    face("R1 shell",(0,0,.932),1.865,1.865,.46,.145,orange,.052)
    face("Touch panel",(-.225,-.239,.923),1.22,1.59,.028,.078,glass)
    face("Camera bay",(.642,-.236,1.365),.40,.605,.047,.118,black)
    cyl("Rotating camera drum",(.642,-.251,1.365),.185,.331,black,rotation=SIDE)
    disc("Camera bezel",(.642,-.435,1.365),.109,.037,mat("Camera metal","#434544",.57))
    disc("Camera eye",(.642,-.456,1.365),.077,.012,mat("Lens coating","#233443",.55,.13))
    face("Wheel channel",(.642,-.243,.585),.392,.615,.043,.092,black)
    cyl("Scroll wheel",(.642,-.241,.585),.26,.297,mat("Wheel rubber","#33312e",0,.68),rotation=SIDE)
    for i in range(28):
        a=2*PI*i/28
        cyl("Raised wheel rib",(.642,-.241-.26*math.cos(a),.585+.26*math.sin(a)),
            .011,.293,black,rotation=SIDE,vertices=8)
    box("Push-to-talk",( .943,-.010,.966),(.047,.188,.38),orange,.022)
    # Compact original idle-screen rabbit pictogram.
    silver=mat("Screen pixels","#f3f0df")
    face("Head",(-.22,-.259,.94),.28,.25,.004,.10,silver,0)
    for xx,tilt in ((-.300,-.11),(-.170,.11)):
        ear=face("Ear",(xx,-.259,1.105),.072,.22,.004,.035,silver,0); ear.rotation_euler.y=tilt
    for x in [-.26,-.18]:
        disc("Eye",(x,-.264,.975),.014,.003,black)
    for i in range(5):
        disc("Rear speaker",(-.53+i*.077,.237,.445),.022,.018,black)
    box("USB-C",( -.94,.005,.817),(.018,.17,.064),black,.015)


DEVICES = {
    "gopro-hero4": lambda: gopro(True),
    "gopro-hero567": lambda: gopro(False),
    "rabbit-r1": rabbit,
    "ricoh-theta-sc": theta,
}


def ribbon(name, centers, widths, material, thickness):
    vertices=[]
    for center, width in zip(centers,widths):
        for sign in (-.5,.5):
            vertices.append(tuple(c + sign*w for c,w in zip(center,width)))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(centers)-1)])
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth=True
    solid=obj.modifiers.new("Flexible rubber section","SOLIDIFY")
    solid.thickness=thickness
    bevel=obj.modifiers.new("Edge round","BEVEL")
    bevel.width=thickness*.32; bevel.segments=3
    return obj


def quest():
    shell=mat("Front graphite","#353638",.03,.52)
    trim=mat("Textile surround","#27272b",0,.87)
    band=mat("Rubber headband","#353437",0,.73)
    pad=mat("Facial interface","#262629",0,.92)
    optical=mat("Fresnel coating","#283748",.46,.13)
    dark=mat("Black bezel","#151719",.14,.37)
    face("Covered visor",(0,-.49,1.03),2.80,1.40,.89,.41,trim,.12)
    face("Air gap",(0,-.943,1.03),2.70,1.32,.046,.365,dark)
    face("Molded front",(0,-.968,1.035),2.70,1.32,.116,.365,shell,.045)
    for x in (-1.145,1.145):
        for z in (.56,1.51):
            disc("Tracking camera ferrule",(x,-1.031,z),.114,.028,dark)
            sphere("Tracking camera",(x,-1.051,z),(.139,.032,.139),optical)
    ink("Brand mark","oculus",(0,-1.032,1.53),.092,mat("Visor print","#b9b7ba"))
    face("Facial interface tray",(0,-.05,1.04),2.57,1.29,.23,.34,pad)
    for x in (-.54,.54):
        disc("Eyepiece housing",(x,.099,1.10),.445,.164,dark)
        disc("Eye lens",(x,.188,1.10),.357,.023,optical)
        for r in [.13,.20,.27,.34]:
            coords=[(x+r*math.cos(i*PI/24),.210,1.10+r*math.sin(i*PI/24)) for i in range(49)]
            track("Fresnel zone",coords,.003,mat("Optic rings","#54606c",.33,.22))
    coords=[]
    for i in range(57):
        a=PI*i/56
        coords.append((1.31*math.cos(a),-.34+2.32*math.sin(a),1.05-.27*math.sin(a)))
    ribbon("Side and rear harness",coords,[(0,0,.29)]*len(coords),band,.068)
    coords=[]
    for i in range(45):
        t=i/44
        coords.append((0,-.39+t*2.24,1.635+.75*math.sin(PI*t)-.85*t))
    ribbon("Crown strap",coords,[(.29,0,0)]*len(coords),band,.055)
    for x in (-1.33,1.33):
        box("Side strap tongue",(x,-.15,1.08),(.129,.81,.315),band,.055)
        cyl("Strap pivot",(x*1.053,-.4,1.075),.125,.044,shell,rotation=SIDE)
    box("USB-C",(-1.409,-.63,.97),(.022,.177,.067),dark,.011)
    for x in (-1.393,1.393):
        cyl("Audio jack",(x,-.23,.79),.045,.035,dark,rotation=SIDE)


def chumby():
    leather=mat("Latte leather","#a57046",0,.67)
    piping=mat("Rolled piping","#825534",0,.7)
    cream=mat("Cream bezel","#ded8c6",0,.49)
    dark=mat("Display gasket","#302e2a",0,.41)
    # A soft, tapered superellipsoid, broader across the base and sloped at its front.
    def signed(x,exponent):
        return math.copysign(abs(x)**exponent,x)
    def skin(a,b):
        v=signed(math.sin(b),.68)
        ring=abs(math.cos(b))**.58
        x=1.29*ring*signed(math.cos(a),.56)*(1-.065*v)
        y=.81*ring*signed(math.sin(a),.61)+.17*v
        z=.917+.89*v+.014*math.cos(3*a)*ring
        return (x,y,z)
    rings=36; segments=64
    verts=[skin(2*PI*i/segments,-PI/2+PI*(j+.01)/(rings+.02))
           for j in range(rings+1) for i in range(segments)]
    polygons=[(j*segments+i,j*segments+(i+1)%segments,(j+1)*segments+(i+1)%segments,
               (j+1)*segments+i) for j in range(rings) for i in range(segments)]
    polygons.extend([tuple(reversed(range(segments))),tuple(range(segments*rings,segments*(rings+1)))])
    mesh=bpy.data.meshes.new("Leather enclosure");mesh.from_pydata(verts,[],polygons);mesh.update()
    obj=bpy.data.objects.new("Soft leather body",mesh);bpy.context.collection.objects.link(obj)
    mesh.materials.append(leather)
    for poly in mesh.polygons:poly.use_smooth=True
    for a in (PI*.03,PI*.97,PI*1.17,PI*1.83):
        track("Side panel piping",[skin(a,-PI*.46+i*PI*.90/38) for i in range(39)],.015,piping)
    for sign in (-1,1):
        for i in range(3):
            for j in range(4):
                yy=-.14+(j-1.5)*.092;zz=.92+(i-1)*.085
                cyl("Side speaker opening",(sign*1.294,yy,zz),.018,.019,dark,rotation=SIDE,vertices=12)
    # Tilt the bezel, glass, and widget together into the soft housing.
    slope=-.21
    pivot=(0,-.762,.96)
    def place(y,z):
        return (0,pivot[1]+y*math.cos(slope)-z*math.sin(slope),pivot[2]+y*math.sin(slope)+z*math.cos(slope))
    for name,y,w,h,d,r,m in [
        ("Display bezel",-.05,1.98,1.58,.195,.244,cream),
        ("Display gasket",-.15,1.618,1.235,.034,.047,dark),
        ("Widget screen",-.175,1.553,1.165,.016,.029,mat("LCD background","#295066",.12,.35))]:
        o=face(name,place(y,0),w,h,d,r,m);o.rotation_euler.x=slope
    for name,body,z,size in [("Clock","10:24",.078,.44),("Day widget","FRIDAY",-.265,.128)]:
        p=place(-.189,z)
        text(name,body,p,size,cream,rotation=(PI/2+slope,0,0))
    face("Rear connector panel",(0,.82,.85),1.13,.59,.12,.079,dark)
    for x in (-.26,.26):
        box("USB socket",(x,.894,.91),(.257,.038,.096),mat("Plated socket","#b1b0a4",.70),.009)
        box("USB slot",(x,.916,.91),(.208,.012,.052),dark,.006)
    # Loose power lead rests behind the beanbag.
    track("DC lead",[(0,.88,.664),(.04,1.02,.61),(.19,1.16,.39),
                     (.46,1.19,.12),(.65,1.24,.05),(.88,1.38,.04)],.027,dark)


DEVICES.update({"oculus-quest-1":quest,"chumby":chumby})


def arc_wall(name,radius,zlo,zhi,thickness,start,end,material):
    count=72
    verts=[]
    for i in range(count+1):
        angle=start+(end-start)*i/count
        for r,z in [(radius-thickness,zlo),(radius,zlo),(radius,zhi),(radius-thickness,zhi)]:
            verts.append((r*math.cos(angle),r*math.sin(angle),z))
    quads=[]
    for i in range(count):
        for j in range(4):
            k=(j+1)%4
            quads.append((4*i+j,4*(i+1)+j,4*(i+1)+k,4*i+k))
    quads.extend([(3,2,1,0),tuple(range(4*count,4*count+4))])
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],quads);mesh.update()
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    mesh.materials.append(material)
    for poly in mesh.polygons:poly.use_smooth=True
    bevel=obj.modifiers.new("Part edge","BEVEL");bevel.width=.014;bevel.segments=2
    obj.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    return obj


def vacuum(dreame):
    charcoal=mat("Chassis","#2a2a2d",.1,.53)
    dark=mat("Dark optical window","#181c20",.15,.22)
    trim=mat("Body finish","#35373c" if dreame else "#675a50",.23,.39)
    chrome=mat("Control ring","#b9bbba",.68,.30)
    tread=mat("Wheel tread","#242527",.0,.8)
    optic=mat("Sensor optic","#253f49",.40,.13)
    stroke=mat("Silk print","#c6c6bf")
    cyl("Lower chassis",(0,0,.33),1.40,.39,charcoal,vertices=112)
    cyl("Upper enclosure",(0,0,.53),1.47,.40,trim,vertices=112)
    cyl("Edge gasket",(0,0,.746),1.452,.040,charcoal,vertices=112)
    cyl("Top plate",(0,0,.767),1.416,.035,trim,vertices=112)
    arc_wall("Sprung front bumper",1.503,.22,.74,.085,PI*.95,PI*2.05,charcoal)
    arc_wall("Bumper rubbing strip",1.514,.32,.40,.026,PI,2*PI,tread)
    # Wheel treads and brush roll can be inspected by turning the assembly over.
    for x in (-.87,.87):
        cyl("Drive wheel",(x,.062,.249),.247,.205,tread,rotation=SIDE)
        for i in range(17):
            a=2*PI*i/17
            bar=box("Wheel cleat",(x,.062+.248*math.cos(a),.249+.248*math.sin(a)),
                    (.200,.045,.034),charcoal,.006)
            bar.rotation_euler.x=a-PI/2
    sphere("Caster",(0,-.89,.165),(.281,.22,.253),dark)
    for i,yy in enumerate((.41,) if dreame else (.315,.545)):
        brushcolor=mat("Roller", "#ca5a43" if dreame else ["#706b61","#99958a"][i])
        cyl("Extractor roll",(0,yy,.162),.105,1.22,brushcolor,rotation=SIDE)
        for j in range(6):
            a=2*PI*j/6
            coords=[]
            for k in range(25):
                x=-.60+1.20*k/24
                b=a+abs(x)*2.1
                coords.append((x,yy+.103*math.cos(b),.162+.103*math.sin(b)))
            track("Chevron vane",coords,.014,tread)
    sidebrush=mat("Side brush","#484849" if dreame else "#be9857")
    cx,cy=.91,-.71
    cyl("Side brush hub",(cx,cy,.120),.095,.058,sidebrush)
    for j in range(3):
        a=2*PI*j/3
        for k in (-1,0,1):
            coords=[]
            for n in range(9):
                r=.045+n*.048
                b=a+.28*n/8+k*.032*n/8
                coords.append((cx+r*math.cos(b),cy+r*math.sin(b),.108-.022*n/8))
            track("Sweeper bristles",coords,.011,sidebrush)
    if dreame:
        cyl("Lidar plinth",(0,.24,.80),.422,.076,charcoal,vertices=72)
        cyl("Scanner window",(0,.24,.895),.362,.168,dark,vertices=72)
        for i in range(4):
            a=PI*i/2+.41
            box("Turret support",(.337*math.cos(a),.24+.337*math.sin(a),.899),
                (.105,.110,.17),trim,.026)
        cyl("Laser turret cap",(0,.24,1.003),.414,.083,trim,vertices=80)
        cyl("Lidar ring",(0,.24,1.047),.338,.008,mat("Turret inset","#42454a",.34),vertices=72)
        text("Brand on turret","dreame",(0,.24,1.055),.092,stroke)
        for x,symbol in ((-.164,"O"),(0,"I"),(.164,"H")):
            cyl("Control key",(x,-.533,.79),.079,.024,charcoal)
            text("Button mark",symbol,(x,-.533,.803),.066,stroke)
        track("Rear cover seam",[(-1.30,.56,.789),(1.30,.56,.789)],.008,charcoal)
        for x in (-.32,.32):
            y=-math.sqrt(1.503**2-x**2)
            port=face("Obstacle sensor window",(x,y-.002,.528),.410,.147,.03,.047,dark)
            port.rotation_euler.z=math.asin(x/1.503)
            disc("Structured light optics",(x,y-.029,.535),.047,.018,optic)
    else:
        box("Central navigation panel",(0,.013,.794),(.90,1.70,.047),charcoal,.023)
        box("VSLAM window",(0,.14,.826),(.547,.53,.039),dark,.016)
        sensor=cyl("VSLAM lens",(0,.14,.853),.120,.032,optic)
        sensor.rotation_euler.x=.3
        cyl("Clean button rim",(0,-.512,.825),.193,.043,chrome)
        cyl("Clean button",(0,-.512,.850),.160,.018,charcoal)
        text("Clean marking","CLEAN",(0,-.510,.863),.072,stroke)
        for x,s in ((-.311,"H"),(.311,"+")):
            cyl("Secondary key",(x,-.512,.823),.075,.015,dark)
            text("Secondary legend",s,(x,-.512,.834),.060,stroke)
        text("Brand","iRobot",(0,.60,.822),.125,stroke)
        text("Name","Roomba",(0,.452,.822),.063,stroke)
        rim=[(1.025*math.cos(a),.10+.91*math.sin(a),.793)
             for a in [i*PI/60 for i in range(61)]]
        track("Carry handle seam",rim,.016,charcoal)
        cyl("Docking receiver",(0,-1.28,.827),.107,.089,dark)
        sphere("Receiver cap",(0,-1.28,.869),(.214,.214,.08),dark)
        arc_wall("Bin release insert",1.48,.30,.60,.032,.265*PI,.735*PI,dark)


DEVICES.update({
    "irobot-roomba-980-dorita":lambda:vacuum(False),
    "dreame-l10-pro-valetudo":lambda:vacuum(True),
})
CAMERAS={
    "irobot-roomba-980-dorita":(.46,-1.38,1.23),
    "dreame-l10-pro-valetudo":(.36,-1.30,1.04),
    "oculus-quest-1":(.89,-1.50,.72),
}
