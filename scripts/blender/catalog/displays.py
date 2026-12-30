"""Original exterior studies of network speakers, display boards and wall controls."""
from math import cos, pi, sin, sqrt

import bpy
from mathutils import Matrix
from studio import box, cyl, mat, sphere, text

FRONT = (pi / 2, 0, 0)
PALETTE = {
    "abs": ("#32343a", 0, .34), "rubber": ("#17191c", 0, .72),
    "fabric": ("#515760", 0, .94),
    "hole": ("#101317", 0, .85), "glass": ("#111a24", .18, .14),
    "navy": ("#183443", 0, .29), "ink": ("#334e5c", 0, .37),
    "ivory": ("#edeadf", 0, .36), "mint": ("#75e7b9", .05, .38),
    "amber": ("#ffc771", .05, .38), "clay": ("#f18a76", 0, .4),
    "blue": ("#4c99c5", .03, .38), "silver": ("#c1c2bf", .72, .34),
    "pale": ("#d5d8d4", .18, .48), "board": ("#243d3c", .05, .56),
    "gold": ("#d3aa56", .72, .29), "socket": ("#232831", 0, .56),
    "epaper": ("#d6d6cc", 0, .62), "graphite": ("#2b2d2f", 0, .45),
    "leaf": ("#3e9b5c", 0, .4),
    "shell": ("#26282b", 0, .46), "coverglass": ("#07090c", 0, .16), "night": ("#132a3a", 0, .30),
    "orange": ("#d98a2f", 0, .42), "red": ("#c8372f", 0, .42), "violet": ("#77529b", 0, .42), "indigo": ("#5068ad", 0, .42),
}
# The key and card-slot edge is on the left, and USB-C is on top.
CAMERAS = {"waveshare-esp32-c5-touch-lcd-3-5": (-.86,-1.48,.66)}


def m(key):
    return mat("Display studio " + key, *PALETTE[key])


def block(name, loc, size, color, bevel=.03, rotation=None):
    return box(name, loc, size, m(color), bevel, rotation=rotation)


def disk(name, x, y, z, radius, depth, color, rot=FRONT):
    return cyl(name, (x, y, z), radius, depth, m(color), rotation=rot)


def label(name, body, x, y, z, size, color="ivory", rot=FRONT):
    return text(name, body, (x, y, z), size, m(color), rotation=rot)


def poly(name, points, faces, color, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(m(color))
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = True
    return obj


def panel(name, x, y, z, w, h, r, color, d=.018):
    """Rounded rectangular XZ face. Radius is independent of the material thickness."""
    ring = []
    for corner, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        cx, cz = sx * (w / 2 - r), sz * (h / 2 - r)
        for step in range(9):
            a = (corner + step / 8) * pi / 2
            ring.append((cx + r * cos(a), cz + r * sin(a)))
    n = len(ring)
    vertices = [(x + vx, y + dy, z + vz) for dy in (-d/2, d/2) for vx, vz in ring]
    faces = [tuple(range(n)), tuple(reversed(range(n, n*2)))]
    faces.extend([(i, n+i, n+(i+1)%n, (i+1)%n) for i in range(n)])
    return poly(name, vertices, faces, color)


def dots(name, points, color):
    """An efficient single mesh for an array of small physical openings/LED pixels."""
    vertices, faces = [], []
    for x, y, z, rw, rh in points:
        i = len(vertices)
        vertices.extend([(x-rw, y, z-rh),(x+rw, y, z-rh),(x+rw, y, z+rh),(x-rw, y, z+rh)])
        faces.append((i, i+1, i+2, i+3))
    if vertices:
        poly(name, vertices, faces, color)


def clock_face(y, z, radius):
    disk("Circular dark dial", 0, y, z, radius, .012, "navy")
    for i in range(12):
        t = i*pi/6
        block("Applied hour mark", (.86*radius*sin(t),y-.015,z+.86*radius*cos(t)),
              (.023,.016,.094 if i%3==0 else .048), "amber" if i%3==0 else "pale",.004,(0,t,0))
    for t, span, color in [(-.85,.44,"ivory"),(.9,.68,"mint")]:
        length=span*radius
        block("Hand", (length*sin(t)/2,y-.026,z+length*cos(t)/2),
              (.035,.018,length), color,.012,(0,t,0))
    disk("Dial hub",0,y-.045,z,.046,.012,"amber")


def waveshare_c6():
    # The original LCD-only board has a sandwich construction and exposed GPIO castellations.
    panel("Carrier PCB",0,0,0,3.36,1.74,.15,"board",.094)
    for x in (-1.50,1.50):
        for z in (-.70,.70):
            disk("Corner spacer",x,.083,z,.095,.17,"gold")
            disk("Spacer bore",x,.172,z,.043,.008,"hole")
    for i in range(12):
        x=(i-5.5)*.239
        for z in (-.817,.817):
            disk("Plated IO land",x,-.052,z,.063,.016,"gold")
            disk("Header bore",x,-.064,z,.033,.012,"hole")
    panel("Screen package steel rim",0,-.125,.01,3.28,1.53,.15,"silver",.15)
    panel("Laminated LCD cover",0,-.218,.012,3.23,1.49,.14,"glass",.045)
    panel("Active 320 by 172 LCD",0,-.244,.012,2.75,1.35,.04,"navy")
    label("Display heading","SIGNAL LOG",-.69,-.262,.40,.146,"mint")
    label("Run number","06",.97,-.262,.40,.19)
    for i,value in enumerate((.16,.23,.32,.27,.40,.31,.44,.53,.39,.49,.58,.41)):
        x=-1.10+i*.195
        panel("Sample column",x,-.265,-.48+value/2,.123,value,.020,"amber" if i==10 else "blue")
    block("USB C metal shell",(-1.69,.025,.03),(.20,.23,.57),"silver",.035)
    block("USB C inner tongue",(-1.795,.025,.03),(.018,.12,.415),"hole",.015)
    block("Boot switch",(.94,.04,.916),(.22,.14,.12),"abs",.016)
    block("RF package on rear",(.25,.092,.07),(.80,.12,.62),"socket",.018)
    label("C6 package marking","C6",.25,.159,.06,.18,"silver",(-pi/2,0,0))


def waveshare_round():
    # The 1.75 unit has a circular black case and side controls. No C-revision stand.
    disk("Rear cap",0,.15,0,1.12,.34,"rubber")
    disk("Machined black barrel",0,-.055,0,1.145,.33,"abs")
    disk("Front lip",0,-.243,0,1.129,.055,"socket")
    disk("AMOLED cover",0,-.278,0,1.104,.045,"glass")
    clock_face(-.310,0,.959)
    for z, length in ((.44,.20),(-.42,.15)):
        x=sqrt(1.14**2-z*z)
        block("Case side key",(x,.01,z),(.085,.15,length),"rubber",.037)
    block("Type C rim on case",(0,.07,-1.125),(.39,.153,.037),"silver",.013)
    block("Type C opening",(0,.07,-1.148),(.295,.095,.014),"hole",.005)
    for x in (-.29,-.145,0,.145,.29):
        block("Sound opening",(x,.30,-.86),(.045,.07,.17),"hole",.015)


def waveshare_seven():
    panel("Display module metal back",0,.016,0,3.92,2.29,.07,"silver",.085)
    panel("Capacitive face and bezel",0,-.073,0,4.04,2.39,.115,"glass",.12)
    panel("800 by 480 active area",0,-.146,0,3.39,2.03,.013,"navy")
    label("Sample heading","WORKSHOP",-.97,-.163,.74,.158,"mint")
    label("Sample time","08:42",1.05,-.163,.74,.195)
    for i,(head,val,color) in enumerate((("AIR","21.6","amber"),("LIGHT","68%","mint"),("FAN","LOW","blue"))):
        x=(i-1)*1.04
        panel("Readout card",x,-.168,-.17,.93,1.06,.07,"ink")
        label("Channel",head,x,-.185,.105,.13,color)
        label("Current value",val,x,-.185,-.24,.26)
        panel("Signal bar",x,-.185,-.50,.62,.045,.012,color)
    panel("Rear circuit board",0,.111,0,3.70,2.07,.07,"board",.075)
    for side in (-1,1):
        for z in (-.93,.93):
            disk("Rear mounting land",side*1.69,.155,z,.072,.015,"gold")
            disk("Rear through hole",side*1.69,.166,z,.039,.01,"hole")
    block("Terminal block",(-.75,.24,-.78),(1.22,.20,.25),"board",.028)
    for x in (-1.17,-.95,-.73,-.51,-.29):
        disk("Terminal screw",x,.35,-.78,.06,.01,"silver")
    for x in (-1.19,-.50,.18,.86):
        block("Rear JST header",(x,.22,.82),(.48,.16,.22),"ivory",.013)
        for dx in (-.12,0,.12):
            block("Contact window",(x+dx,.312,.82),(.045,.019,.09),"socket",.004)
    block("USB-C socket",(1.77,.20,-.16),(.25,.20,.40),"silver",.029)
    block("USB-C tongue",(1.905,.20,-.16),(.017,.105,.28),"hole",.006)
    block("Radio shielding can",(.41,.188,.05),(.81,.15,.59),"silver",.03)
    for x in (-1.30,-1.02,-.74,-.46):
        block("Discrete capacitor",(x,.172,.09),(.13,.06,.07),"pale",.01)
    label("Rear silkscreen","ESP32-S3  /  LCD 7",.2,.167,-.43,.115,"ivory",(-pi/2,0,0))


def waveshare_p4_43():
    # Portrait 4.3-inch MIPI panel with rounded corners on an ESP32-P4 carrier. Illustrative only.
    REAR = (pi / 2, 0, pi)  # rear markings read upright from behind
    panel("Display module metal back",0,.016,0,2.36,3.94,.16,"silver",.085)
    panel("Rounded capacitive face",0,-.073,0,2.44,4.04,.22,"glass",.12)
    panel("480 by 800 active area",0,-.146,0,2.13,3.55,.12,"navy")
    label("Sample heading","VOICE NOTE",0,-.163,1.42,.15,"mint")
    label("Sample timer","00:12",0,-.163,1.02,.27)
    for i,value in enumerate((.18,.34,.52,.30,.66,.44,.80,.58,.36,.62,.40,.24,.46,.28,.16)):
        x=-.84+i*.12
        panel("Waveform bar",x,-.168,.08,.07,value,.03,"amber" if i==6 else "blue")
    disk("Talk button ring",0,-.166,-1.08,.34,.012,"ink")
    disk("Talk button",0,-.176,-1.08,.25,.012,"clay")
    label("Hint","HOLD TO TALK",0,-.178,-1.56,.10,"pale")
    panel("Rear circuit board",0,.111,0,2.22,3.78,.12,"board",.075)
    for sx in (-1,1):
        for z in (-1.72,1.72):
            disk("Rear mounting land",sx*.94,.155,z,.072,.015,"gold")
            disk("Rear through hole",sx*.94,.166,z,.039,.01,"hole")
    block("40-pin header housing",(-.84,.24,.12),(.25,.13,3.0),"rubber",.015)
    for row in (-.90,-.78):
        for i in range(20):
            block("Header pin",(row,.33,-1.31+i*.1516),(.026,.09,.026),"gold",.004)
    block("ESP32-P4 package",(.26,.18,.55),(.62,.07,.62),"socket",.02)
    label("P4 package marking","P4",.26,.218,.55,.18,"silver",REAR)
    block("ESP32-C6-MINI shielding can",(.42,.19,-.42),(.56,.09,.48),"silver",.02)
    label("C6 can marking","C6",.42,.236,-.42,.15,"socket",REAR)
    block("MIPI CSI camera connector",(.30,.18,1.42),(.92,.09,.16),"ivory",.01)
    block("Audio codec",(-.30,.17,-.92),(.24,.05,.24),"socket",.01)
    block("Echo cancellation ADC",(.12,.17,-.92),(.24,.05,.24),"socket",.01)
    block("MX1.25 battery header",(.62,.19,-1.22),(.28,.12,.14),"ivory",.01)
    block("Speaker header",(.18,.19,-1.22),(.28,.12,.14),"ivory",.01)
    block("TF card slot",(-.34,.18,.02),(.52,.07,.50),"silver",.012)
    for x in (-.30,.30):
        block("USB-C socket",(x,.20,-1.86),(.40,.20,.25),"silver",.029)
        block("USB-C tongue",(x,.20,-1.99),(.28,.105,.017),"hole",.006)
    for z in (.92,.52,.12):
        block("Edge key",(1.19,.14,z),(.08,.12,.22),"abs",.02)
    label("Rear silkscreen","ESP32-P4  /  LCD 4.3",.30,.167,-1.58,.10,"ivory",REAR)


def waveshare_p4_35():
    # 3.5-inch 320x480 portrait panel on an ESP32-P4 carrier, with the optional
    # OV5647 camera module on its MIPI-CSI ribbon at the back. Illustrative only.
    REAR = (pi / 2, 0, pi)
    panel("Display module metal back",0,.016,0,2.30,3.34,.14,"silver",.085)
    panel("Capacitive face",0,-.073,0,2.38,3.44,.18,"glass",.12)
    panel("320 by 480 active area",0,-.146,0,2.02,3.03,.08,"navy")
    label("Sample heading","MUSE",0,-.163,1.18,.17,"mint")
    disk("Avatar face",0,-.166,.38,.52,.012,"ink")
    for x in (-.19,.19):
        disk("Avatar eye",x,-.176,.48,.07,.012,"ivory")
    panel("Avatar smile",0,-.176,.22,.34,.05,.02,"amber")
    label("Status","LISTENING",0,-.168,-.30,.13,"pale")
    for i,value in enumerate((.12,.26,.40,.22,.50,.34,.18,.30,.14)):
        panel("Waveform bar",-.48+i*.12,-.168,-.70,.07,value,.03,"blue")
    disk("Talk button",0,-.176,-1.24,.18,.012,"clay")
    panel("Rear circuit board",0,.111,0,2.16,3.18,.10,"board",.075)
    for sx in (-1,1):
        for z in (-1.42,1.42):
            disk("Rear mounting land",sx*.92,.155,z,.072,.015,"gold")
            disk("Rear through hole",sx*.92,.166,z,.039,.01,"hole")
    block("ESP32-P4 package",(-.40,.18,.62),(.58,.07,.58),"socket",.02)
    label("P4 package marking","P4",-.40,.218,.62,.17,"silver",REAR)
    block("ESP32-C6 shielding can",(-.42,.19,-.30),(.52,.09,.44),"silver",.02)
    label("C6 can marking","C6",-.42,.236,-.30,.14,"socket",REAR)
    block("Audio codec",(.42,.17,-.62),(.24,.05,.24),"socket",.01)
    block("MX1.25 battery header",(.52,.19,-1.10),(.28,.12,.14),"ivory",.01)
    block("Speaker header",(.10,.19,-1.10),(.28,.12,.14),"ivory",.01)
    block("MIPI CSI connector",(.42,.18,1.30),(.80,.09,.14),"ivory",.01)
    block("Camera ribbon",(.42,.20,1.02),(.62,.015,.50),"amber",.004)
    panel("OV5647 camera board",.42,.24,.56,.86,.86,.06,"board",.04)
    disk("Lens housing",.42,.30,.56,.22,.12,"rubber")
    disk("Lens glass",.42,.365,.56,.13,.01,"glass")
    block("USB-C socket",(0,.20,-1.56),(.40,.20,.25),"silver",.029)
    block("USB-C tongue",(0,.20,-1.69),(.28,.105,.017),"hole",.006)
    for z in (.72,.32):
        block("Edge key",(1.17,.14,z),(.08,.12,.22),"abs",.02)
    label("Rear silkscreen","ESP32-P4  /  LCD 3.5",-.30,.167,-1.38,.10,"ivory",REAR)


def rounded_loft(name, cx, cz, sections, color):
    """Closed shell lofted through rounded XZ rectangles (y, width, height, radius)."""
    steps, points = 13, []
    for y, w, h, r in sections:
        for corner, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for step in range(steps):
                a = (corner + step/(steps-1)) * pi/2
                points.append((cx+sx*(w/2-r)+r*cos(a), y, cz+sz*(h/2-r)+r*sin(a)))
    n = steps*4
    faces = [tuple(range(n)), tuple(reversed(range(n*(len(sections)-1), n*len(sections))))]
    for k in range(len(sections)-1):
        faces.extend((k*n+i, (k+1)*n+i, (k+1)*n+(i+1)%n, k*n+(i+1)%n) for i in range(n))
    return poly(name, points, faces, color)


def waveshare_c5_35():
    # Every position is in millimetres from Waveshare's size drawing, scaled once.
    # Portrait, as Waveshare shows it: USB-C on top, keys and card slot on the left.
    k = .0362
    # Rear label text reads with the unit on its side: +X runs down, up points left.
    SIDEWAYS = Matrix(((0,-1,0),(0,0,1),(-1,0,0))).to_euler()
    REAR = 13.5

    def loft(name, x, z, sections, color):
        return rounded_loft(name, x*k, z*k, [tuple(v*k for v in s) for s in sections], color)

    def face(name, x, z, w, h, r, color, y=-.10, d=.06):
        return panel(name, x*k, y*k, z*k, w*k, h*k, r*k, color, d*k)

    def say(name, body, x, z, size, color="ivory", y=-.22):
        return label(name, body, x*k, y*k, z*k, size*k, color)

    def bar(name, x, y, z, w, d, h, color, bevel=.3):
        return block(name, (x*k,y*k,z*k), (w*k,d*k,h*k), color, bevel*k)

    def rear(u, v):
        """Rear drawing coordinates (from the USB-C end, from the key edge) to x, z."""
        return v-63.67/2, 95.11/2-u

    loft("Front rim",0,0,[(.10,61.9,93.35,6.4),(.22,62.7,94.15,6.8),(.7,63.45,94.9,7.2),
         (1.2,63.67,95.11,7.3),(4.5,63.67,95.11,7.3),(5.1,63.2,94.6,7.1),(5.4,62.3,93.7,6.6)],"shell")
    loft("Rear body",0,0,[(5.3,59.5,83.2,4.0),(12.6,59.5,83.2,4.0),(13.2,59.0,82.7,3.8),(REAR,58.0,81.7,3.3)],"shell")
    face("Capacitive glass",0,0,61.5,92.95,6.2,"coverglass",.03,.12)
    face("320 by 480 active area",0,0,48.96,73.44,.3,"night",-.05,.05)

    say("Clock","8:24",-17.6,32.2,4.0,"pale")
    for i in range(3):
        face("Signal bar",15.6+i*1.7,31.4+i*.55,1.0,1.6+i*1.1,.3,"pale")
    say("Temperature","21\u00b0",-11.6,20.6,14.5)
    say("Room","LIVING ROOM",-9.6,11.2,3.3,"pale")
    disk("Dial ring",12.8*k,-.10*k,20.4*k,7.2*k,.10*k,"ink")
    disk("Dial centre",12.8*k,-.17*k,20.4*k,5.3*k,.10*k,"night")
    disk("Dial marker",12.8*k,-.17*k,26.7*k,1.15*k,.10*k,"amber")
    for i,(name,state,color) in enumerate((("LIGHTS","ON","amber"),("FAN","OFF","ink"),("DOOR","LOCKED","mint"),("MUSIC","ON","blue"))):
        x,z = (-11.3,11.3)[i%2], (-.8,-15.2)[i//2]
        lit = color != "ink"
        face("Tile",x,z,20.8,12.6,2.2,color)
        say("Tile name",name,x,z+2.0,3.1,"night" if lit else "ivory")
        say("Tile state",state,x,z-2.7,2.5,"night" if lit else "pale")
    face("Voice bar",0,-29.0,43.4,9.0,4.5,"ink")
    for i,value in enumerate((1.6,3.2,5.2,2.6,6.2,4.2,2.2,3.8,1.6)):
        face("Waveform bar",-15.6+i*1.75,-29.0,.95,value,.45,"mint",-.17)
    say("Voice state","LISTENING",9.6,-29.0,3.1)

    left = -59.5/2
    for u in (22.7,31.5,40.0):
        z = 95.11/2-u
        bar("Key recess",left,8.6,z,.16,4.2,6.5,"hole",.07)
        bar("Side key",left-.25,8.6,z,1.1,3.3,5.6,"rubber",.45)
    bar("Speaker slot",left,11.2,95.11/2-58.4,.16,1.1,7.2,"hole",.07)
    bar("Card slot rim",left,8.9,95.11/2-73.9,.16,2.7,15.4,"rubber",.07)
    bar("Card slot",left-.04,8.9,95.11/2-73.9,.16,1.5,13.6,"hole",.07)

    top = 83.2/2
    def port(name, w, d, z, height, color):
        obj = panel(name,0,0,0,w*k,d*k,d*k/2-.0001,color,height*k)
        obj.rotation_euler = (pi/2,0,0)
        obj.location = (0,9.4*k,z*k)
    port("USB-C shell",9.2,3.5,top,.24,"silver")
    port("USB-C opening",8.4,2.7,top+.05,.24,"hole")
    bar("USB-C tongue",0,9.4,top+.16,6.4,.7,.10,"socket",.04)
    for v in (49.8,42.3,22.0):
        disk("Microphone or light hole",(v-63.67/2)*k,8.4*k,top*k,.55*k,.12*k,"hole",(0,0,0))

    for u in (11.56,83.56):
        for v in (7.59,56.09):
            x,z = rear(u,v)
            disk("Rubber foot base",x*k,(REAR+.05)*k,z*k,3.9*k,.25*k,"hole")
            disk("Rubber foot",x*k,(REAR+.3)*k,z*k,3.5*k,.6*k,"rubber")

    def tag(u, v, w, h, body, color, size=2.5, ink="ivory"):
        x,z = rear(u+w/2, v+h/2)
        panel("Rear label field",x*k,(REAR+.12)*k,z*k,h*k,w*k,.35*k,color,.05*k)
        label("Rear label text",body,x*k,(REAR+.17)*k,z*k,size*k,ink,SIDEWAYS)
    x,z = rear(17.8+61.1/2, 11.3+38.2/2)
    panel("Rear label",x*k,(REAR+.05)*k,z*k,38.2*k,61.1*k,.8*k,"ivory",.1*k)
    tag(18.5,12.0,8.4,4.6,"PWR","red"); tag(27.5,12.0,6.9,4.6,"RST","graphite"); tag(35.0,12.0,9.0,4.6,"BOOT","orange")
    tag(44.6,12.0,14.8,4.6,"SPEAKER","blue"); tag(60.0,12.0,18.2,4.6,"MICRO SD","leaf")
    tag(18.5,17.2,14.6,7.4,"AUDIO","violet"); tag(33.7,17.2,10.3,7.4,"CLOCK","graphite")
    x,z = rear(61.4,20.9)
    label("Rear model name","ESP32-C5 LCD 3.5",x*k,(REAR+.12)*k,z*k,3.7*k,"navy",SIDEWAYS)
    tag(18.5,25.2,8.4,8.2,"USB-C","red",2.2); tag(27.5,25.2,10.4,8.2,"MOTION","blue",2.2); tag(38.5,25.2,11.0,8.2,"CLIMATE","leaf",2.2)
    tag(50.1,25.2,28.1,8.2,"320 x 480 TOUCH","indigo",2.9)
    tag(18.5,34.0,15.4,7.0,"POWER","red"); tag(34.5,34.0,13.6,7.0,"32 MB","leaf"); tag(48.7,34.0,12.0,7.0,"8 MB","leaf"); tag(61.3,34.0,16.9,7.0,"I/O","violet")
    for row,names in enumerate((("5V","G","SWD","NC","NC","NC","NC","0","1","9","28","ADC","SCL","SDA","G","3V3"),
                                ("BAT","G","E8","E9","E10","E11","E12","E13","E14","E15","RST","PWR","TX","RX","G","3V3"))):
        for i,name in enumerate(names):
            color = "red" if name in ("5V","BAT","3V3") else "graphite" if name == "G" else "leaf" if row == 0 else "orange"
            tag(18.5+i*3.74,41.7+row*3.7,3.5,3.5,name,color,1.25)

    x,z = rear(47.9,55.2)
    panel("Header recess",x*k,(REAR+.02)*k,z*k,6.6*k,43.2*k,.4*k,"hole",.1*k)
    panel("Female header",x*k,(REAR+.10)*k,z*k,5.1*k,41.4*k,.2*k,"socket",.2*k)
    # Two rows of 16, matching the names on Waveshare's rear label, on a 2.54 mm pitch.
    dots("Header socket",[((x+side*1.27)*k,(REAR+.215)*k,(z+(i-7.5)*2.54)*k,.46*k,.46*k) for i in range(16) for side in (-1,1)],"hole")


def reterminal_e1003():
    # A 10.3-inch, 4:3 e-paper frame with a green key on the top edge and a fold-out stand.
    panel("Frame shell",0,0,0,5.40,4.26,.20,"graphite",.24)
    panel("Bezel face",0,-.125,0,5.18,4.04,.16,"abs",.02)
    panel("10.3-inch e-paper",0,-.14,0,4.62,3.47,.02,"epaper",.012)
    label("Date heading","MONDAY 21",-1.35,-.152,1.42,.20,"graphite")
    panel("Header rule",0,-.152,1.20,4.20,.025,.005,"graphite",.004)
    for row,(time,what) in enumerate((("08:00","School run"),("12:30","Lunch with Sam"),("17:15","Swim class"),("19:00","Pick up groceries"))):
        z=.86-row*.46
        label("Agenda time",time,-1.70,-.152,z,.15,"graphite")
        label("Agenda item",what,.08,-.152,z,.15,"graphite")
    for i in range(7):
        x=-1.98+i*.66
        panel("Week cell",x,-.150,-1.20,.56,.56,.04,"pale",.004)
        label("Week day","MTWTFSS"[i],x,-.156,-1.20,.16,"graphite")
    block("Green key",( 1.92,0,2.16),(.40,.12,.08),"leaf",.03)
    block("USB-C opening",(2.71,0,-1.20),(.03,.12,.30),"hole",.01)
    for z in (-.30,.10):
        block("Side key",(2.72,0,z),(.04,.10,.24),"abs",.01)
    block("Rear stand",(0,.58,-.52),(2.4,.08,2.6),"graphite",.05,rotation=(.36,0,0))
    block("Stand hinge",(0,.14,.62),(2.5,.10,.12),"abs",.03)


def xy_contour(w, d, cy, radius, corner_samples=9):
    result=[]
    for corner,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        cx=sx*(w/2-radius); y=cy+sy*(d/2-radius)
        for step in range(corner_samples):
            a=(corner+step/(corner_samples-1))*pi/2
            result.append((cx+radius*cos(a),y+radius*sin(a)))
    return result


def housing(name, sections, color):
    """Loft measured-style horizontal sections, with oval or rounded rectangle corners."""
    coords=[]
    for z,w,d,cy,r in sections:
        coords.extend((x,y,z) for x,y in xy_contour(w,d,cy,r))
    n=len(coords)//len(sections)
    faces=[tuple(reversed(range(n))),tuple(range(len(coords)-n,len(coords)))]
    for level in range(len(sections)-1):
        for i in range(n):
            j=(i+1)%n
            faces.append((level*n+i,level*n+j,(level+1)*n+j,(level+1)*n+i))
    return poly(name,coords,faces,color,True)


def echo_dot():
    disk("Rubber non-slip base",0,0,.046,1.04,.092,"rubber",None)
    disk("Lower glossy wall",0,0,.34,1.14,.56,"abs",None)
    disk("Top light guide",0,0,.644,1.136,.058,"blue",None)
    disk("Light ring lit edge",0,0,.669,1.125,.019,"mint",None)
    disk("Soft-touch top",0,0,.686,1.093,.031,"rubber",None)
    # Rear jacks on Gen 2 and speaker vent perforations below the glossy side wall.
    vertices=[];faces=[]
    for row in range(2):
        for col in range(125):
            a=2*pi*(col+.5*(row%2))/125
            if abs(a-pi/2)<.30: continue
            z=.145+row*.062; start=len(vertices)
            vertices.extend((1.144*cos(a+t),1.144*sin(a+t),z+h) for t,h in
                            ((-.010,-.016),(.010,-.016),(.010,.016),(-.010,.016)))
            faces.append(tuple(range(start,start+4)))
    poly("Perforated annulus",vertices,faces,"hole")
    for n in range(6):
        a=2*pi*n/6
        disk("Far-field microphone",.82*cos(a),.82*sin(a),.705,.027,.009,"hole",None)
    disk("Center microphone",0,0,.706,.023,.011,"hole",None)
    for x,y,s in ((0,.50,"+"),(0,-.50,"-"),(-.54,0,"mute"),(.54,0,"action")):
        disk("Top cap "+s,x,y,.708,.215,.022,"abs",None)
        if s=="action":
            disk("Action key dot",x,y,.725,.039,.01,"pale",None)
        elif s=="mute":
            disk("Microphone-off ring",x,y,.725,.083,.01,"pale",None)
            disk("Microphone-off inset",x,y,.732,.063,.007,"abs",None)
            block("Microphone-off slash",(x,y,.739),(.184,.022,.007),"pale",.001,(0,0,pi/4))
        else:
            label("Key print",s,x,y,.726,.24,"pale",(0,0,0))
    block("Rear connector recess",(0,1.123,.285),(.60,.032,.21),"hole",.017)
    block("Micro USB socket",(-.127,1.147,.29),(.213,.025,.092),"silver",.01)
    block("Micro USB opening",(-.127,1.162,.29),(.157,.011,.060),"hole",.003)
    disk("3.5 mm output",.154,1.14,.29,.064,.036,"rubber")


def bose():
    # Bose gives a 211.8 × 141.2 × 87.1 mm SoundTouch 10 enclosure.
    housing("SoundTouch moulded shell",[(.04,1.79,1.10,0,.14),(.14,1.83,1.14,0,.15),
            (2.66,1.83,1.14,0,.15),(2.73,1.78,1.10,.00,.14)],"abs")
    panel("Front grille lip",0,-.577,1.37,1.73,2.53,.12,"rubber",.05)
    panel("Front fabric backing",0,-.613,1.30,1.60,2.22,.08,"fabric")
    perforations=[]
    for j in range(48):
        for i in range(34):
            x=(i-16.5+(j%2)*.37)*.045; z=.246+j*.0445
            if abs(x)>.711 and (z<.27 or z>2.295):continue
            perforations.append((x,-.627,z,.010,.012))
    dots("SoundTouch fabric grille perforations",perforations,"hole")
    panel("Four-indicator window",-.16,-.627,2.49,1.13,.145,.058,"abs")
    for i,(s,c) in enumerate((("W","mint"),("B","pale"),("AUX","pale"),("S","pale"))):
        label("Status "+s,s,-.56+i*.235,-.644,2.49,.068,c)
    panel("Front maker plate",0,-.638,2.16,.48,.13,.025,"rubber")
    label("Speaker family mark","BOSE",0,-.654,2.16,.107,"pale")
    for row,keyset in enumerate((("1","2","3","4","5","6"),("O","AUX","-","+"))):
        for i,k in enumerate(keyset):
            x=(i-(len(keyset)-1)/2)*.236;y=.13-row*.25
            block("Recessed preset pad",(x,y,2.733),(.198,.194,.024),"rubber",.012)
            label("Control print",k,x,y,2.752,.092,"pale",(0,0,0))
    panel("Rear service port plate",0,.57,.44,1.21,.36,.06,"rubber",.055)
    block("AC inlet",(0,.605,.41),(.42,.02,.19),"hole",.009)
    disk("Aux jack",.39,.604,.46,.055,.024,"hole")


def sonos():
    housing("Lower rubber foot",[(.01,1.61,1.63,0,.44),(.08,1.72,1.74,0,.48),
            (.26,1.78,1.80,0,.47)],"pale")
    housing("Play one metal grille",[(.24,1.78,1.80,0,.47),(.32,1.81,1.82,0,.47),
            (2.42,1.81,1.82,0,.47),(2.48,1.76,1.77,0,.47)],"silver")
    housing("Moulded top cap",[(2.47,1.77,1.79,0,.46),(2.54,1.75,1.77,0,.45),
            (2.58,1.65,1.67,0,.42)],"ivory")
    # Sample equal distances on the rounded perimeter for the wraparound grille.
    ring=xy_contour(1.815,1.826,0,.47)
    spans=[];total=0
    for a,b in zip(ring,ring[1:]+ring[:1]):
        length=((b[0]-a[0])**2+(b[1]-a[1])**2)**.5
        if length>.0001: spans.append((total,total+length,a,b));total+=length
    points=[];faces=[]
    for j in range(43):
        index=0
        for i in range(116):
            dist=total*(i+(.5 if j%2 else 0))/116
            while index<len(spans)-1 and dist>spans[index][1]:index+=1
            start,end,a,b=spans[index]; t=(dist-start)/(end-start)
            x=a[0]+(b[0]-a[0])*t;y=a[1]+(b[1]-a[1])*t;z=.345+j*.0488
            tx=(b[0]-a[0])/(end-start);ty=(b[1]-a[1])/(end-start)
            n=len(points)
            for k in range(6):
                u=.015*cos(k*pi/3)
                points.append((x+u*tx,y+u*ty,z+.016*sin(k*pi/3)))
            faces.append(tuple(range(n,n+6)))
    poly("Wraparound punched grille",points,faces,"hole")
    label("Front lower wordmark","SONOS",0,-.894,.148,.112,"abs")
    for i,key in enumerate(("-","II","+")):
        y=.22-i*.235
        block("Play and volume key",(0,y,2.586),(.37,.206,.027),"pale",.013)
        label("Top key",key,0,y,2.605,.115,"abs",(0,0,0))
    disk("Status indicator",0,-.40,2.588,.026,.012,"mint",None)
    block("Rear Ethernet trim",(0,.918,.55),(.43,.026,.31),"rubber",.012)
    block("Ethernet socket",(0,.938,.55),(.28,.02,.19),"hole",.009)


def rest_on_slope(new_objects, pitch, y, z):
    """Place detail parts built on an upright plane onto its tilted housing."""
    from mathutils import Matrix
    transform=Matrix.Translation((0,y,z)) @ Matrix.Rotation(-pitch,4,"X")
    for obj in new_objects:
        obj.matrix_world = transform @ obj.matrix_world


def echo_spot():
    # The 2017 Spot is a truncated globe with a circular face inclined upward.
    pitch=.39; radius=1.07; zc=.938
    rings=36;sides=80; rows=[];faces=[]
    # Axial depth q points toward the viewer. The last latitudinal loop makes the face opening.
    for j in range(rings+1):
        a=.012+(2.247-.012)*j/rings
        q=-radius*cos(a);rr=radius*sin(a)
        for i in range(sides):
            v=sin(2*pi*i/sides)*rr;x=cos(2*pi*i/sides)*rr
            y=-q*cos(pitch)+v*sin(pitch);z=zc+q*sin(pitch)+v*cos(pitch)
            rows.append((x,y,max(.060,z)))
    for j in range(rings):
        for i in range(sides):
            ni=(i+1)%sides;faces.append((j*sides+i,(j+1)*sides+i,(j+1)*sides+ni,j*sides+ni))
    body=poly("Spherical Spot shell",rows,faces,"abs",True)
    # Recalculate winding because rings use the front-normal axis.
    import bmesh
    bm=bmesh.new();bm.from_mesh(body.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(body.data);bm.free()
    before=set(bpy.context.scene.objects)
    q=-radius*cos(2.247)
    disk("Circular glass fascia",0,0,0,radius*sin(2.247),.048,"glass")
    clock_face(-.031,-.049,.602)
    disk("Above-screen camera",0,-.033,.671,.043,.026,"socket")
    disk("Camera lens",0,-.052,.671,.025,.012,"blue")
    bpy.context.view_layer.update()
    rest_on_slope(set(bpy.context.scene.objects)-before,pitch,-q*cos(pitch),zc+q*sin(pitch))
    disk("Speaker foot ring",0,.02,.088,.64,.069,"rubber",None)
    for i,key in enumerate(("-","O","+")):
        x=(i-1)*.237; z=zc+sqrt(radius**2-x*x-.19**2)
        disk("Upper key",x,.19,z,.094,.027,"rubber",None)
        label("Key glyph",key,x,.19,z+.018,.096,"pale",(0,0,0))
    for i in range(15):
        x=(i-7)*.077;y=-sqrt(max(.01,radius**2-x*x-(.235-zc)**2))
        block("Lower speaker vent",(x,y,.235),(.031,.027,.081),"hole",.009)


def ulanzi():
    panel("Pearl clock enclosure",0,.06,.02,3.92,1.37,.15,"ivory",.8)
    panel("Black smoked clock face",0,-.36,.02,3.91,1.365,.14,"glass",.056)
    panel("Matrix mask",0,-.397,.02,3.50,.92,.017,"rubber")
    state={}
    font={
        "0":("111","101","101","101","111"),"4":("101","101","111","001","001"),
        "2":("111","001","111","100","111"),"8":("111","101","111","101","111"),
        ":":("0","1","0","1","0"),
    }
    col=9
    for letter in "08:42":
        glyph=font[letter]
        for r,row in enumerate(glyph):
            for k,c in enumerate(row):
                if c=="1":state[(col+k,1+r)]="ivory"
        col+=len(glyph[0])+1
    for r,row in enumerate(("0011000","0111100","1111110","0111100","0011000")):
        for k,c in enumerate(row):
            if c=="1":state[(k+1,r+1)]="amber" if k<4 else "clay"
    leds={}
    for row in range(8):
        for col in range(32):
            color=state.get((col,row),"abs")
            leds.setdefault(color,[]).append(((col-15.5)*.105,-.417,.02+(3.5-row)*.105,.042,.041))
    for color,pixels in leds.items():dots("Diffused "+color+" pixels",pixels,color)
    for i in range(3):
        block("Top click button",((i-1)*.36,.01,.721),(.24,.135,.035),"pale",.016)
    block("USB C charging rim",(.99,.467,-.16),(.33,.027,.14),"silver",.012)
    block("USB C opening",(.99,.486,-.16),(.238,.02,.084),"hole",.008)


def nspanel():
    # EU original, with two physical rocker switches beneath its landscape display.
    block("Rear wall-box module",(0,.305,-.08),(1.69,.91,1.50),"abs",.12)
    for i in range(8):
        block("Terminal enclosure fin",(0,.27+(i-3.5)*.085,.02),(1.73,.037,1.45),"rubber",.016)
    panel("Square EU wall plate",0,-.265,0,2.43,2.43,.081,"abs",.23)
    panel("Smoked upper fascia",0,-.392,.30,2.34,1.72,.049,"glass",.034)
    panel("3.5 inch landscape display",0,-.417,.32,2.07,1.22,.015,"navy")
    label("Room heading","STUDIO",-.61,-.438,.67,.13,"mint")
    label("Room temperature","21.5",-.48,-.438,.34,.31)
    label("Thermostat target","TARGET 22",-.47,-.438,-.03,.10,"pale")
    for i,col in enumerate(("amber","blue")):
        x=.276+.38*i
        panel("Scene tile",x,-.437,.31,.31,.45,.037,"ink")
        disk("Scene indicator",x,-.455,.31,.078,.013,col)
    for i in (-1,1):
        panel("Independent physical rocker",i*.584,-.398,-.857,1.143,.63,.027,"abs",.059)
        panel("Rocker lower bevel",i*.584,-.430,-1.115,1.08,.027,.011,"rubber")
    block("Rear terminal strip",(0,.78,-.18),(1.23,.1,.42),"board",.02)
    for i in range(4):
        disk("Terminal screw",(i-1.5)*.277,.845,-.18,.076,.015,"silver")


# The Echo range shares hardware families. Keep all variation local to the corresponding builder.
def build(device_id):
    builders = {
        "waveshare-esp32-c6-lcd-1-47": waveshare_c6,
        "waveshare-esp32-s3-touch-amoled-1-75": waveshare_round,
        "waveshare-esp32-s3-touch-lcd-7": waveshare_seven,
        "waveshare-esp32-p4-wifi6-touch-lcd-4-3": waveshare_p4_43,
        "waveshare-esp32-p4-wifi6-touch-lcd-3-5": waveshare_p4_35,
        "waveshare-esp32-c5-touch-lcd-3-5": waveshare_c5_35,
        "seeed-reterminal-e1003": reterminal_e1003,
        "amazon-echo-dot-2nd-gen-echocli": echo_dot,
        "bose-soundtouch-10-api": bose,
        "sonos-play-1-soco": sonos,
        "amazon-echo-spot-1st-gen-techo5": echo_spot,
        "ulanzi-tc001-awtrix-ng": ulanzi,
        "sonoff-nspanel-original": nspanel,
    }
    builders[device_id]()
