"""Original exterior studies of development boards. Units are centimetres."""
from math import pi
from contextlib import contextmanager
import bpy
from mathutils import Matrix, Vector
from studio import box, cyl, mat, sphere, text

def materials():
    global mask, black, ink, steel, gold, white, tan, green, red, blue, copper, glass, paper
    mask = mat("Charcoal solder mask", "#222B32", 0.16)
    black = mat("Moulded black polymer", "#181B20")
    ink = mat("Connector recess", "#101419")
    steel = mat("Nickel and tin", "#BCC3C4", 0.78, 0.27)
    gold = mat("Gold contact", "#D6A04B", 0.73, 0.30)
    white = mat("Silkscreen ivory", "#E2E2D5")
    tan = mat("Ceramic capacitor", "#A88563")
    green = mat("Green PCB", "#21584B", 0.13)
    red = mat("Olimex red solder mask", "#992B30", 0.15)
    blue = mat("Arduino teal", "#078690", 0.14)
    copper = mat("Amber flex", "#C3832C", 0.42)
    glass = mat("Display cover glass", "#151B20", 0.21, 0.18)
    paper = mat("E-paper film", "#CACBC0", 0.03, 0.58)

def tile(name,x,y,z,w,h,d,m,r=.012):
    return box(name,(x,y,z),(w,h,d),m,bevel=r)

def round_top(name,x,y,z,r,d,m):
    return cyl(name,(x,y,z),r,d,m,vertices=24)

def legend(body,x,y,z,size=.10,color=None):
    return text(body,body,(x,y,z),size,color or white)

def pads(x,y,count,pitch,along_y=True):
    for i in range(count):
        cx=x+(0 if along_y else i*pitch)
        cy=y+(i*pitch if along_y else 0)
        round_top("Annular pad",cx,cy,.104,.074,.013,gold)
        round_top("Plated bore",cx,cy,.112,.038,.011,ink)

def hole(x,y,z=.093,r=.14):
    round_top("Mounting pad",x,y,z,r,.016,steel)
    round_top("Mount bore",x,y,z+.011,r*.63,.012,ink)

def usb(x,y,z=0.24,kind="C"):
    widths={"C":.89,"micro":.76,"B":1.22,"A":1.38}
    heights={"C":.32,"micro":.26,"B":1.06,"A":.56}
    depths={"C":.70,"micro":.58,"B":1.53,"A":1.30}
    w,h,d=widths[kind],heights[kind],depths[kind]
    tile("USB "+kind+" outer shell",x,y,z,w,d,h,steel,.06)
    tile("USB opening",x,y-d/2-.007,z,w-.10,.021,h-.075,ink,.018)
    tile("USB insulating tongue",x,y-d/2-.022,z-.007,w*.59,.018,min(.075,h*.21),black,.01)
    for side in (-1,1):
        tile("Connector hold-down",x+side*w*.54,y,z-h*.44,.13,.23,.045,steel)

def chip(name,x,y,z,w,h):
    tile(name,x,y,z,w,h,.115,black,.024)
    for end in (-1,1):
        for j in range(5):
            tile("Package leads",x+(j-2)*w*.175,y+end*(h/2+.024),z-.032,.047,.08,.035,steel,.002)
    round_top("Package index",x-w*.31,y+h*.30,z+.060,.035,.008,white)

def smd(x,y,z=.134,vertical=False):
    w,h=(.09,.20) if vertical else (.20,.09)
    tile("Passive terminations",x,y,z,w,h,.055,steel,.007)
    tile("Ceramic dielectric",x,y,z+.010,w*(1 if vertical else .57),h*(.57 if vertical else 1),.06,tan,.007)

def button(x,y,title,z=.17):
    tile("Tact switch case",x,y,z,.38,.31,.16,steel,.025)
    round_top("Switch actuator",x,y,z+.10,.105,.09,black)
    if title: legend(title,x,y+.25,z-.062,.085)

def rf_module(x,y,w=1.68,h=1.70,label="ESP32"):
    tile("RF daughterboard",x,y,.15,w+.12,h+.09,.12,green)
    tile("Shield can",x,y-.05,.27,w,h-.05,.21,steel,.045)
    legend(label,x,y+.03,.38,.19,mask)
    legend("RF MODULE",x,y-.26,.38,.08,mask)
    for s in (-1,1):
        for i in range(8):
            tile("Module castellations",x+s*(w/2+.043),y+(i-3.5)*.18,.18,.10,.065,.061,gold,.003)

def antenna(x,y,w,h):
    tile("Antenna laminate",x,y,.151,w,h,.103,green)
    for i in range(6):
        a=x-w*.41+i*w*.145
        tile("Meander trace",a,y,.207,.026,h*.58,.01,gold,.001)
        if i<5:
            tile("Meander return",a+w*.072,y+(-1)**i*h*.28,.207,w*.16,.028,.011,gold,.002)

def male_header(x,y,count,pitch=.254):
    size=(count-1)*pitch+.24
    tile("Header spacer",x,y+size/2-.12,-.175,.244,size,.29,black,.018)
    for i in range(count):
        cy=y+i*pitch
        tile("Square header pin",x,cy,-.20,.07,.07,.84,steel,.009)
        round_top("Pin solder fillet",x,cy,.105,.083,.055,steel)

def devkit(device):
    classic=device=="esp32-devkit-c"
    c6=device=="espressif-esp32-c6-devkitc-1"
    label="ESP-WROOM-32" if classic else ("ESP32-C6" if c6 else "ESP32-S3")
    # Espressif's J1/J3 tables, in order from antenna to USB.
    if classic:
        headers=("3V3 EN VP VN 34 35 32 33 25 26 27 14 12 G 13 D2 D3 CMD 5V","G 23 22 TX RX 21 G 19 18 5 17 16 4 0 2 15 D1 D0 CLK")
    elif c6:
        headers=("3V3 RST 4 5 6 7 0 1 8 10 11 2 3 5V G NC","G TX RX 15 23 22 21 20 19 18 9 G 13 12 G NC")
    else:
        headers=("3V3 3V3 RST 4 5 6 7 15 16 17 18 8 3 46 9 10 11 12 13 14 5V G","G TX RX 1 2 42 41 40 39 38 37 36 35 0 45 48 47 21 20 19 G G")
    width=2.76 if classic else 2.54
    length=5.40 if classic else 5.87 if c6 else 6.08
    tile("DevKitC PCB",0,0,0,width,length,.17,mask,.055)
    for side,labels in zip((-1,1),headers):
        names=labels.split()
        x=side*(width/2-.16)
        top=(len(names)-1)*.127+(.22 if c6 else 0)
        male_header(x,top-(len(names)-1)*.254,len(names))
        for j,name in enumerate(names):
            legend(name,x*.846,top-j*.254,.091,.064)
    rf_module(0,length*.22,label=label)
    antenna(0,length*.448,1.8,.70)
    y=-length/2+.32
    if classic:
        usb(0,y,kind="micro")
        button(-.83,y,"EN"); button(.83,y,"BOOT")
    else:
        for x in (-.55,.55): usb(x,y,.26,"C" if c6 else "micro")
        button(-.62,y+.81,"RST"); button(.62,y+.81,"BOOT")
        tile("Addressable RGB LED",-.55 if c6 else .55,-1.06 if c6 else -.24,.162,.34,.34,.137,white,.028)
    chip("USB serial bridge",.27 if c6 else -.22,-.92,.178,.51,.52)
    for j in range(5):
        smd(-.72,-.74+j*.26,vertical=(j%2==0))
    for j in range(4): smd(.69,.15+j*.19)
    legend("DEVKITC",-.06,-.31,.091,.105)
    if c6:
        tile("Current header jumper",-.48,-.04,.29,.53,.25,.28,black,.025)
        for x in (-.61,-.36):round_top("J5 test post",x,-.04,.441,.067,.034,gold)

def uno():
    tile("Uno R3 PCB",0,0,.002,6.86,5.34,.16,blue,.11)
    for x,y in [(-2.96,2.12),(-2.90,-2.14),(2.34,2.08),(2.33,-2.10)]: hole(x,y)
    # Female sockets for digital pins, POWER and analog inputs along the long edges.
    for x,y,n in [(-.35,2.31,10),(2.15,2.31,8),(-.04,-2.30,8),(2.22,-2.30,6)]:
        tile("Female pin header",x,y,.50,n*.254,.28,.82,black)
        for i in range(n):
            tile("Socket",x+(i-(n-1)/2)*.254,y,.917,.115,.12,.019,ink,.004)
    # Type-B connector and power barrel open at the left edge.
    box("Type B shield",(-2.84,1.0,.66),(1.65,1.19,1.10),steel,bevel=.075)
    tile("Type B mouth",-3.673,1.00,.65,.026,.91,.75,black)
    tile("Type B tongue",-3.692,1.00,.66,.026,.57,.32,white)
    cyl("DC barrel",(-2.87,-1.76,.53),.43,1.5,black,rotation=(0,pi/2,0))
    cyl("DC barrel lining",(-3.632,-1.76,.53),.26,.025,steel,rotation=(0,pi/2,0))
    cyl("DC bore",(-3.653,-1.76,.53),.19,.029,ink,rotation=(0,pi/2,0))
    tile("28-pin DIP socket",1.10,-.90,.24,3.44,.85,.27,black)
    tile("ATmega328P",1.10,-.90,.45,3.35,.69,.20,mask)
    for side in (-1,1):
        for i in range(14): tile("DIP legs",-.55+i*.254,-.90+side*.48,.24,.071,.22,.22,steel,.01)
    legend("ATMEGA328P",1.03,-.90,.56,.21,white)
    chip("ATmega16U2",-1.87,1.00,.18,.51,.52)
    button(-2.38,2.19,"")
    for x in (-1.86,-1.36): round_top("Aluminium electrolytic",x,-1.54,.49,.21,.79,steel)
    legend("UNO",1.06,.74,.09,.53); legend("DIGITAL",1.1,1.88,.09,.15); legend("ANALOG IN",2.18,-1.83,.09,.14)
    for i in range(5): smd(-1.10,i*.25-.42)
    for i in range(3):
        for j in range(2): tile("ICSP",2.94+i*.14,j*.20-.25,.36,.077,.078,.51,steel,.01)

def poe():
    tile("ESP32-POE PCB",0,0,0,2.81,7.99,.16,red,.075)
    for x in (-1.20,1.2):
        for y in (-3.68,3.68): hole(x,y,.09,.115)
    y=-3.08
    tile("Shielded Ethernet jack",-.27,y,.82,1.66,2.03,1.48,steel,.055)
    tile("8P8C jack opening",-.27,y-1.026,.84,1.40,.035,.93,ink,.045)
    for i in range(8):tile("Ethernet contact",-.78+i*.14,y-1.055,.89,.044,.039,.28,gold)
    for x in (-.89,.35):tile("Link indicator",x,y-1.05,1.35,.20,.055,.11,green)
    usb(.96,-2.56,.23,"micro")
    rf_module(0,2.65,label="ESP32"); antenna(0,3.72,1.82,.50)
    for s in (-1,1): pads(s*1.15,-1.74,15,.254)
    chip("Ethernet PHY",-.44,.89,.19,.58,.55)
    round_top("PoE inductor",.15,-.83,.43,.54,.67,black)
    legend("330",.15,-.83,.77,.24,white)
    for x in (-.85,.89):
        round_top("Bulk capacitor",x,.06,.44,.27,.68,steel)
        round_top("Cap top",x,.06,.791,.23,.015,white)
    for i in range(6): smd(.66,.48+i*.20)
    legend("OLIMEX",-.05,1.57,.087,.18,white)

def build(device_id):
    materials()
    if device_id in ("esp32-devkit-c","espressif-esp32-s3-devkitc-1","espressif-esp32-c6-devkitc-1"):
        devkit(device_id)
    elif device_id=="arduino-uno-r3":
        uno()
    elif device_id=="olimex-esp32-poe":
        poe()
    else:
        DISPLAY_BUILDERS[device_id]()

def cardputer():
    ivory=mat("Adv warm ABS","#DAD9D4")
    coral=mat("Adv coral","#F38054")
    teal=mat("Adv teal","#51C7B9")
    sky=mat("Adv blue","#64A4CE")
    plum=mat("Adv yellow","#E5BF61")
    tile("Rear shell",0,0,.28,8.46,5.41,.56,black,.13)
    tile("Keyboard enclosure",0,0,.65,8.46,5.41,.48,ivory,.14)
    tile("Front case seam",0,-2.66,.49,7.98,.05,.055,mask,.012)
    tile("Raised display surround",-1.03,1.60,.94,2.60,1.43,.15,black,.08)
    tile("LCD",-1.03,1.60,1.025,2.19,1.02,.04,glass,.025)
    for i,color in enumerate((teal,coral,plum)):
        x=-1.69+i*.66
        tile("Launcher card",x,1.60,1.055,.55,.63,.018,ivory,.06)
        tile("App glyph",x,1.63,1.079,.24,.21,.023,color,.025)
        tile("Caption",x,1.40,1.075,.25,.025,.01,mask,.005)
    legend("CARDPUTER",-3.24,1.92,.905,.22,mask)
    legend("ADV",-3.20,1.54,.905,.36,mask)
    tile("Stamp socket",2.62,1.62,.98,2.69,1.61,.26,black,.08)
    tile("StampS3A cap",2.62,1.65,1.15,2.58,1.48,.12,white,.085)
    for i in range(12):
        for s in (-1,1):
            x=1.56+i*.194
            tile("Stamp pin color key",x,1.65+s*.57,1.221,.13,.19,.017,(coral,teal,sky,plum)[(i//3+s)%4],.01)
            round_top("Castellated position",x,1.64+s*.755,1.065,.045,.016,gold)
    legend("StampS3A",2.66,1.71,1.223,.23,mask)
    legend("ESP32-S3",2.68,1.45,1.223,.135,mask)
    for x in (-2.95,1.10):
        round_top("Speaker / switch surround",x,.99,.905,.155,.031,steel)
        round_top("Inset dark cap",x,.99,.925,.090,.022,black)
    keyboards=("1 2 3 4 5 6 7 8 9 0 - = DEL ESC","TAB Q W E R T Y U I O P [ ] BACK","FN A S D F G H J K L ; ' ENTER UP","CTRL OPT ALT Z X C V B N M , . / >")
    keys_x=[-3.83+i*.587 for i in range(14)]
    for row,labels in enumerate(keyboards):
        y=.46-row*.84
        for c,ch in enumerate(labels.split()):
            x=keys_x[c]+(.025 if row%2 else 0)
            tile("Key plunger",x,y-.165,.964,.367,.30,.14,black,.070)
            badge=(teal if row==3 and c==1 else sky if row==2 and c==1 else coral if row==2 and c==0 else None)
            if badge: tile("Modifier ink",x,y+.143,.905,.43,.21,.018,badge,.03)
            legend(ch,x,y+.142,.922,.137 if len(ch)>2 else .212,mask)
    for i in range(3):tile("Microphone grille",-3.95+i*.11,.97,.902,.05,.23,.014,ink,.017)
    for i in range(5):tile("Side speaker vent",4.227,-1.12+i*.21,.27,.025,.10,.19,mask,.022)
    tile("Expansion socket",-4.227,1.45,.32,.032,.97,.25,ink,.03)


def grove(x,y,z,color):
    tile("Grove socket",x,y,z,.78,.48,.38,color,.035)
    tile("Grove recess",x,y-.25,z,.62,.022,.22,ink,.018)
    for pin in range(4):tile("Grove contacts",x+(pin-1.5)*.13,y-.267,z-.033,.044,.032,.09,steel,.004)

def graph_ui(x,y,z,w,h):
    navy=mat("Standby blue-black","#142C3C")
    cyan=mat("Display phosphor","#77CFCD")
    tile("Display field",x,y,z,w,h,.026,navy,.023)
    legend("SENSOR LOG",x-w*.16,y+h*.31,z+.016,w*.071,white)
    for i,r in enumerate((.23,.28,.23,.36,.48,.42,.57,.69,.51,.63,.70,.81)):
        bw=w*.047; bh=h*.48*r
        tile("History sample",x-w*.40+i*w*.073,y-h*.30+bh/2,z+.022,bw,bh,.011,cyan,.013)
    tile("Axis",x,y-h*.33,z+.021,w*.85,.018,.012,steel,.002)

@contextmanager
def transform_parts(transform):
    before=set(bpy.context.scene.objects)
    yield
    bpy.context.view_layer.update()
    for obj in set(bpy.context.scene.objects)-before:
        obj.matrix_world=transform @ obj.matrix_world


def freenove_back():
    # Build from the rear-view board photograph, then turn the parts face down.
    for x,y,w in [(-1.92,2.28,.66),(-.65,2.28,1.04),(1.93,2.28,.98),(-1.98,-2.25,.69),(-.78,-2.27,1.02)]:
        tile("Rear JST housing",x,y,.255,w,.45,.34,white,.04)
        tile("Connector recess",x,y,.433,w*.73,.24,.022,ink,.018)
    tile("MicroSD shell",.86,-1.47,.217,1.50,1.51,.23,steel,.041)
    tile("Card retaining spring",1.57,-1.53,.319,.076,.98,.061,steel,.012)
    tile("Card mouth",.86,-2.238,.19,1.25,.026,.12,ink,.014)
    chip("ESP32-S3 QFN",2.15,-.08,.165,.74,.73)
    chip("Flash memory",1.27,.06,.154,.51,.52)
    for i in range(4):
        x=3.30+(i%2)*.51; y=.59+(i//2)*.43
        tile("Etched PCB antenna",x,y,.098,.55,.055,.016,copper,.004)
        tile("Meander bridge",x+(.25 if i%2==0 else -.25),y+.11,.098,.055,.24,.016,copper,.004)
    for x in (-2.95,-1.05,.36,2.96):
        for i in range(7):smd(x,-1.66+i*.48)
    for y in (-1.14,1.15):button(-3.88,y,None)
    tile("Left USB shell",-4.02,.03,.25,.57,.86,.34,steel,.045)
    tile("USB opening",-4.32,.03,.25,.035,.69,.21,ink,.024)
    tile("LCD flex connector",.06,1.57,.166,1.53,.56,.12,copper,.018)
    tile("Flex latch",.85,1.57,.193,.22,.65,.16,white,.018)
    legend("2.8 LCD",2.24,-1.66,.097,.20,white)

def freenove():
    tile("FNK0104B carrier",0,0,0,8.56,5.05,.16,mask,.095)
    tile("Display frame",0,.015,.16,7.04,4.94,.23,black,.06)
    tile("Cover glass",0,.015,.295,6.84,4.80,.06,glass,.037)
    graph_ui(0,0,.344,5.69,4.2675)
    for x in (-3.94,3.94):
        for y in (-2.19,2.19):hole(x,y,.095,.224)
    for y in (-.66,.56):
        for x in (3.80,4.03):round_top("Test pad",x,y,.093,.049,.012,steel)
    legend("FNK0104B",-3.88,.12,.093,.091)
    tile("Panel flex",3.55,.72,.13,.144,.81,.055,copper)
    with transform_parts(Matrix.Rotation(pi,4,"X")):
        freenove_back()

def m5core(s3, din_base=True, face=False):
    shell=mat("CoreS3 graphite","#46494B") if s3 else mat("Core2 porcelain","#E1E2DE")
    main_h=1.62 if s3 else 1.37
    tile("Housing",0,0,main_h/2,5.4,5.4,main_h,shell,.22)
    tile("Glass cap",0,0,main_h+.025,5.20,5.19,.094,glass,.15)
    z=main_h+.093
    tile("IPS active area",0,.13,z,4.32,3.23,.030,paper if s3 else mask,.035)
    if s3:
        if face:
            # Stack-chan's face: two round eyes and a mouth on a light screen.
            for x in (-1.05,1.05):round_top("Avatar eye",x,.45,z+.030,.27,.02,ink)
            tile("Avatar mouth",0,-.45,z+.030,.95,.12,.02,ink,.05)
        else:
            tile("S3 boot tile",0,-.23,z+.022,1.84,1.04,.018,blue,.078)
            legend("CORE",0,.62,z+.022,.53,mask)
            legend("S3",0,-.23,z+.037,.87,white)
        round_top("Camera barrel",0,-2.035,z+.016,.167,.035,mask)
        round_top("Camera lens",0,-2.035,z+.041,.098,.019,steel)
        round_top("Lens pupil",0,-2.035,z+.056,.063,.015,glass)
        for x in (-.39,.36,.56,.75):round_top("Optical aperture",x,-2.035,z+.024,.041,.012,ink)
        if din_base:
            tile("Battery base",0,.02,-.37,5.26,5.29,.78,mask,.17)
            for x in (-1.54,1.54):
                tile("Mounting lug",x,-2.75,-.66,.76,.93,.26,black,.18)
                hole(x,-2.94,-.513,.155)
            # The DIN base has a separate DC inlet and slide switch below the SD card.
            tile("DIN DC input",-.84,-2.637,-.26,.89,.040,.48,ink,.026)
            tile("DIN slide switch",.88,-2.638,-.27,.50,.046,.23,red,.023)
        for x in (1.30,1.55,1.80): round_top("Front status light",x,-2.31,z+.008,.034,.012,green)
    else:
        legend("CORE",-.28,.12,z+.022,.68,white)
        legend("2",1.09,.28,z+.022,.57,red)
        for x in (-1.38,0,1.38):
            round_top("Touch target",x,-2.08,z+.012,.135,.014,red)
            round_top("Target center",x,-2.08,z+.021,.104,.014,glass)
    with transform_parts(Matrix.Rotation(-pi/2,4,"Z")):
        grove(1.44,-2.47,.73,red)
        tile("USB-C face",0,-2.70,.73,.86,.046,.32,steel,.051)
        tile("USB-C recess",0,-2.728,.73,.69,.024,.21,ink,.05)
        tile("Power key",-1.39,-2.713,.75,.54,.071,.38,black if s3 else shell,.075)
    tile("microSD slot",-.77,-2.70,.79,1.27,.041,.151,ink,.037)
    tile("Reset button",1.42,-2.72,.8,.48,.071,.31,black if s3 else shell,.073)
    tile("Status light",.49,-2.716,.72,.086,.034,.085,green,.019)
    if s3:
        for i in range(11):
            for j in range(3):
                tile("Side speaker grill",2.703,-1.32+i*.223,.84+j*.16,.028,.086,.063,ink,.022)


def paper_clock(x,y,z,w,h):
    tile("Monochrome film",x,y,z,w,h,.027,paper,.012)
    legend("10:24",x,y+h*.08,z+.022,min(w*.28,h*.57),ink)
    tile("Fine separator",x,y-h*.17,z+.021,w*.69,.025,.008,mask,.002)
    legend("FRI   11 DEC",x,y-h*.30,z+.022,min(w*.09,h*.13),mask)

def display_s3():
    tile("T-Display-S3 board",0,0,0,2.55,6.50,.16,mask,.069)
    tile("Glass border",0,.09,.16,2.52,5.24,.21,black,.045)
    tile("TFT",0,.10,.279,2.22,4.19,.05,glass,.021)
    for y,num in ((1.10,"10"),(-.91,"24")):
        tile("Clock cell",0,y,.316,1.92,1.84,.03,mask,.08)
        legend(num,0,y,.337,1.05,white)
    for s in (-1,1):
        hole(s*.99,2.91)
        button(s*.91,-2.98,None)
    tile("Display ribbon",0,-2.58,.151,2.21,.16,.052,copper)
    usb(0,-3.03)
    legend("LILYGO",0,2.95,.10,.25)
    for s in (-1,1): male_header(s*1.13,-2.03,14)
    tile("Rear radio package",.10,.61,-.134,.80,.84,.12,black)

def small_t5():
    tile("T5 V2.3 PCB",0,.27,0,3.675,6.09,.16,mask,.078)
    for s in (-1,1):
        tile("Mount foot",s*1.36,-2.94,0,.95,.76,.16,mask,.039)
        for y in (-3.09,3.09):hole(s*1.59,y,r=.135)
        pads(s*1.60,-1.28,17,.254)
    tile("Panel backing",0,.16,.145,2.98,5.86,.17,black,.018)
    tile("2.13 inch perimeter",0,.16,.26,2.94,5.76,.085,steel,.02)
    tile("Electrophoretic sheet",0,.16,.32,2.74,5.52,.045,paper,.01)
    legend("FIELD LOG",0,1.94,.347,.28,ink)
    for i,(day,temperature) in enumerate((("MON","21.4"),("TUE","22.0"),("WED","20.8"),("THU","22.1"),("FRI","21.7"))):
        y=.98-i*.56
        legend(day,-.78,y,.347,.20,mask);legend(temperature,.70,y,.347,.25,ink)
        tile("Row rule",0,y-.22,.347,2.12,.015,.009,mask,.002)
    tile("Exposed display tail",0,-2.91,.06,1.21,.82,.10,copper,.021)
    for i in range(13):tile("Flex conductor",(i-6)*.074,-3.22,.115,.024,.16,.012,gold,.002)
    tile("Reverse module case",0,2.36,-.216,1.76,1.57,.26,steel)
    tile("Side USB",1.65,-1.58,-.20,.57,.80,.27,steel,.032)
    for y in (-1.22,-1.75):tile("Tactile switch",1.88,y,.02,.20,.27,.2,black,.026)

def long_t5():
    tile("4.7 inch carrier PCB",0,0,0,12.71,6.91,.16,mask,.062)
    tile("Panel support",0,0,.144,12.35,6.75,.145,steel,.043)
    tile("Wide gray glass lip",0,0,.269,12.13,6.58,.15,mat("E-paper silver border","#AFB3AE"),.059)
    tile("Electrophoretic sheet",-.09,0,.36,10.52,5.80,.05,paper,.027)
    legend("DESK ALMANAC",-.12,2.16,.394,.42,ink)
    tile("Top rule",-.10,1.70,.396,9.73,.049,.018,ink,.005)
    legend("10:24",-2.69,.40,.398,1.06,ink)
    legend("FRIDAY  /  11 DEC",-2.67,-.78,.398,.30,mask)
    tile("Column rule",-.17,-.10,.397,.035,3.11,.014,ink)
    for j,(caption,reading) in enumerate((("ROOM","21.8 C"),("LIGHT","410 lx"),("HUMIDITY","48 %"))):
        y=.9-j*.77
        legend(caption,1.23,y,.399,.23,mask);legend(reading,3.39,y,.399,.31,ink)
    for i in range(40):
        for y in (-3.05,-2.80):round_top("Rear expansion pads",-2.76+i*.15,y,-.093,.053,.019,gold)
    tile("RF can",-3.94,-1.40,-.24,1.86,1.72,.31,steel,.038)
    tile("Card socket",.14,2.42,-.20,1.63,1.57,.25,steel,.036)
    for x in (1.66,2.89):tile("Rear JST",x,2.60,-.30,.97,.60,.44,white,.035)
    for x in (-3.42,-2.50,-1.57):tile("Edge switch",x,3.40,-.14,.39,.25,.20,black,.025)
    tile("Side USB shell",-6.27,.06,-.18,.53,.86,.29,steel,.035)
    tile("USB recess",-6.55,.06,-.18,.033,.66,.19,ink,.02)

def coreink():
    shell=mat("CoreInk chalk shell","#E6E4DE")
    tile("CoreInk lower shell",0,0,.43,4.0,5.60,.84,shell,.16)
    tile("Parting seam",0,0,.84,3.98,5.57,.044,steel,.031)
    tile("CoreInk face",0,0,1.19,4.0,5.60,.68,shell,.21)
    tile("Inset display bezel",0,.22,1.535,3.03,3.04,.065,steel,.055)
    paper_clock(0,.22,1.579,2.78,2.78)
    for x in (-1.62,1.62):
        for y in (-2.43,2.43):
            round_top("Mounting recess",x,y,1.547,.228,.025,steel)
            round_top("Through-hole shadow",x,y,1.565,.158,.014,mask)
    legend("M5",0,-1.92,1.546,.76,mat("Emboss shadow","#CAC9C5"))
    tile("Three-way rocker",2.012,.79,.89,.127,1.06,.29,black,.043)
    tile("Power key",2.013,-.99,.88,.114,.42,.28,shell,.07)
    usb(0,-2.50,1.04)
    grove(0,-2.58,.51,black)
    tile("Left branding",-2.01,0,.89,.028,2.88,.76,white,.035)
    text("Housing imprint","CORE INK",(-2.031,0,.89),.31,mask,rotation=(pi/2,0,-pi/2))
    with transform_parts(Matrix.Rotation(pi,4,"X")):
        tile("Printed pin map",0,0,.01,3.66,4.97,.048,white,.095)
        for i in range(8):
            for j in range(2):
                x=-.29+j*.66; y=1.18-i*.315
                tile("Pinout row",x,y,.048,.60,.27,.014,(paper,blue,red,gold,green)[(i+j)%5],.018)
            for j in range(2):
                x=1.05+j*.25; y=.90-i*.26
                tile("M-BUS contact housing",x,y,.073,.25,.26,.095,black)
                tile("M-BUS pin socket",x,y,.131,.095,.098,.029,ink)
        legend("CORE INK",-.14,1.89,.052,.30,mask)


def respeaker():
    tile("ReSpeaker Lite carrier",0,0,0,8.36,3.4,.16,mask,.095)
    for x in (-3.98,3.98):
        for y in (-1.51,1.51):hole(x,y,r=.108)
    for x in (-3.36,3.32):
        tile("MEMS microphone package",x,.99,.14,.36,.28,.12,steel,.015)
        round_top("MEMS acoustic opening",x+.079,.99,.207,.043,.012,ink)
        legend("MIC",x,1.28,.094,.085)
    chip("XMOS audio processor",.12,.13,.178,.97,.93)
    legend("XMOS",.12,.13,.241,.15,white)
    chip("Audio EEPROM",-1.20,-.38,.156,.45,.34)
    for x in (-2.22,-1.84,-.91,.92,1.36):
        for i in range(4):smd(x,-1.04+i*.43)
    tile("XIAO ESP32S3 carrier",2.52,-.19,.251,2.11,1.77,.17,green,.14)
    for s in (-1,1):
        for i in range(7):tile("XIAO castellations",1.79+i*.254,-.19+s*.84,.303,.113,.136,.056,gold,.009)
    tile("XIAO shield",2.18,-.19,.483,1.19,1.20,.30,steel,.049)
    legend("XIAO",2.18,-.10,.644,.19,mask)
    legend("ESP32S3",2.18,-.42,.644,.108,mask)
    tile("XIAO USB-C",3.37,-.18,.455,.72,.88,.34,steel,.05)
    tile("XIAO USB opening",3.739,-.18,.455,.027,.71,.22,ink,.024)
    tile("Codec USB-C",-3.93,-1.01,.239,.64,.89,.33,steel,.046)
    tile("Codec USB recess",-4.27,-1.01,.239,.030,.72,.22,ink,.022)
    tile("Speaker socket",-3.64,.04,.338,.72,.68,.51,white,.037)
    tile("Speaker recess",-4.011,.04,.357,.022,.46,.29,ink,.024)
    tile("Headphone jack",-3.58,1.04,.386,1.12,.66,.60,black,.048)
    cyl("Audio jack sleeve",(-4.16,1.04,.388),.27,.081,gold,rotation=(0,pi/2,0))
    cyl("Audio jack opening",(-4.209,1.04,.388),.177,.022,ink,rotation=(0,pi/2,0))
    legend("ReSpeaker Lite",-.62,1.24,.099,.195)
    tile("User switch",.86,-1.28,.141,.36,.29,.13,white,.025)

def box3():
    cyan=mat("BOX dock cyan","#20ADF0"); shell=mat("BOX-3 white","#E6E6E0")
    tile("BOX-3 dock",-0.02,.07,.37,7.38,3.89,.74,cyan,.24)
    tile("Dock front plinth",0,-.92,.80,6.88,1.27,.31,cyan,.13)
    tile("Rear support",0,.84,1.25,5.30,1.51,1.65,cyan,.24)
    # A face-up layer rotated back onto the cradle's sloped mating surface.
    placement=Matrix.Translation(Vector((0,.08,3.75))) @ Matrix.Rotation(1.20,4,"X")
    with transform_parts(placement):
        tile("Touch console rear",0,0,-.29,7.17,6.64,1.16,shell,.40)
        tile("Face surround",0,0,.31,7.13,6.59,.26,shell,.21)
        tile("Display inset",0,.06,.452,5.18,3.90,.065,black,.055)
        tile("LCD",0,.06,.496,4.90,3.67,.032,glass,.037)
        for i,level in enumerate((.17,.34,.71,1.08,.75,.49,.34,.75,1.28,.89,.50,.24,.13)):
            tile("Illustrative audio meter",(i-6)*.227,.12,.523,.105,level,.021,cyan,.051)
        for x in (-2.17,2.17):round_top("Front MEMS opening",x,2.49,.456,.072,.015,ink)
        round_top("Home ring",0,-2.50,.452,.231,.019,steel)
        round_top("Home touch surface",0,-2.50,.466,.188,.012,shell)
        tile("Side USB bezel",-3.57,.16,-.26,.043,.90,.34,steel,.033)
        tile("USB-C opening",-3.597,.16,-.26,.028,.72,.22,ink,.028)
    for s in (-1,1):
        tile("Dock expansion port",s*1.14,-1.94,.39,1.74,.038,.30,ink,.022)
        for j in range(5):tile("Header contact",s*1.14+(j-2)*.25,-1.970,.39,.066,.022,.123,gold,.008)

def guition():
    tile("Guition case",0,0,.53,9.45,6.20,1.06,mask,.21)
    tile("Front bezel",0,0,1.06,9.32,6.07,.18,black,.14)
    tile("Glass",0,0,1.162,8.53,5.60,.064,glass,.076)
    tile("IPS active area",0,0,1.206,7.34,4.90,.035,mat("Control panel ink","#193D45"),.037)
    for i,(name,val) in enumerate((("ROOM","21.8"),("LIGHT","410"),("AIR","48%"))):
        x=-2.32+i*2.32
        tile("Dashboard card",x,0,1.236,2.07,2.94,.029,mask,.085)
        legend(name,x,.75,1.256,.238,white);legend(val,x,-.09,1.258,.60,white)
        tile("Status line",x,-.87,1.26,1.35,.075,.021,blue,.02)
    with transform_parts(Matrix.Rotation(pi,4,"X")):
        tile("Removable connector panel",0,0,.037,8.37,5.50,.12,black,.12)
        for x in (-4.41,4.41):
            for y in (-2.76,2.76):hole(x,y,.065,.165)
        for x,y,w in [(-3.02,-2.50,.64),(-1.94,-2.50,.84),(.24,-2.50,1.42),(2.14,-2.50,.68),(2.40,2.16,.53)]:
            tile("Rear opening",x,y,.118,w+.19,.52,.067,ink,.042)
            tile("Rear JST",x,y,.173,w,.30,.074,white,.028)
        tile("Recessed USB-C",3.33,.71,.133,.40,.97,.086,steel,.06)
        tile("Rear USB-C opening",3.33,.71,.188,.25,.76,.042,ink,.045)
        for x in (-2.76,2.84):
            for y in (-1.80,1.79):
                round_top("Rear screw",x,y,.114,.132,.031,steel)
                tile("Drive slot",x,y,.134,.13,.029,.012,mask,.007)

def sunton():
    yellow=mat("CYD yellow lacquer","#E3BC34")
    tile("ESP32-2432S028R yellow carrier",0,0,0,8.62,5.02,.16,yellow,.11)
    for x in (-3.96,3.96):
        for y in (-2.17,2.17):hole(x,y,.094,.185)
    tile("Resistive touch assembly",.03,.04,.179,7.12,4.96,.24,black,.063)
    tile("Touch overlay",.03,.04,.317,6.81,4.77,.083,glass,.060)
    tile("Touchscreen",.03,.04,.377,5.70,4.275,.043,mat("CYD display ink","#252C34"),.03)
    legend("TOUCH TEST",.03,1.41,.405,.39,white)
    for i,(x,y) in enumerate([(-1.42,-.12),(.03,-.12),(1.48,-.12)]):
        round_top("Touch target outline",x,y,.416,.474,.019,(red,blue,gold)[i])
        round_top("Touch target field",x,y,.43,.384,.016,black)
        legend(str(i+1),x,y,.444,.33,white)
    tile("Touch ribbon",3.60,-.15,.152,.18,1.45,.075,copper,.012)
    with transform_parts(Matrix.Rotation(pi,4,"X")):
        tile("WROOM carrier",-.21,1.19,.156,2.47,1.70,.12,green,.035)
        tile("ESP32 RF shield",-.48,1.19,.27,1.77,1.61,.20,steel,.053)
        legend("ESP32",-.48,1.20,.379,.22,mask)
        tile("Card reader",-2.97,-1.13,.226,1.83,1.52,.275,steel,.065)
        tile("Card mouth",-3.89,-1.13,.22,.039,1.22,.15,ink,.029)
        for x in (-.45,1.07,2.42):
            tile("White expansion JST",x,-1.95,.266,.87,.55,.37,white,.04)
        tile("Micro-USB shell",4.03,.48,.216,.62,.79,.30,steel,.044)
        tile("Micro-USB opening",4.354,.48,.216,.034,.65,.19,ink,.032)
        for y in (-.26,1.19):button(3.77,y,None)
        for j in range(6):smd(1.81,-.99+j*.30)
        legend("ESP32-2432S028R",.14,-1.13,.096,.202,mask)

def stackchan():
    # A CoreS3 head on a pan/tilt servo body with a ring of RGB LEDs. Illustrative only.
    body=mat("Stack-chan body","#E4E3DE"); servo=mat("Servo case","#2A2D31")
    led=mat("Base LED glow","#7FD6E8",0.05,0.3)
    tile("Body shell",0,0,1.55,5.30,4.90,3.10,body,.55)
    tile("Body top plate",0,0,3.13,4.70,4.30,.10,body,.2)
    tile("Front LED window",0,-2.46,.62,4.40,.03,.34,glass,.05)
    for i in range(12):
        round_top("RGB LED",-1.98+i*.36,-2.48,.62,.075,.02,led).rotation_euler=(pi/2,0,0)
    tile("USB-C opening",2.66,0,.60,.03,.80,.30,ink,.03)
    round_top("Pan servo horn",0,0,3.30,1.05,.26,servo)
    tile("Pan servo",0,0,3.62,2.2,1.2,.46,servo,.08)
    for x in (-2.48,2.48):
        tile("Tilt bracket",x,.30,4.62,.16,1.30,2.40,body,.07)
        round_top("Tilt servo hub",x+(.11 if x>0 else -.11),.30,5.30,.34,.06,servo).rotation_euler=(0,pi/2,0)
    placement=Matrix.Translation(Vector((0,.55,6.05))) @ Matrix.Rotation(pi/2,4,"X")
    with transform_parts(placement):
        m5core(True, din_base=False, face=True)


def bk7258_toy():
    # Beken's AI Toy dev board: two round eye LCDs above three keys, camera, two USB-C ports.
    tile("AI Toy carrier",0,0,0,7.20,4.60,.16,mask,.18)
    for x in (-3.30,3.30):
        for y in (-1.98,1.98):hole(x,y,r=.15)
    for x in (-1.40,1.40):
        round_top("Eye LCD bezel",x,.62,.24,.86,.16,black)
        round_top("Eye LCD glass",x,.62,.33,.78,.03,glass)
        round_top("Iris",x,.62,.355,.40,.02,blue)
        round_top("Pupil",x,.62,.37,.19,.02,ink)
        round_top("Highlight",x+.15,.78,.385,.07,.012,white)
    round_top("Camera barrel",0,1.30,.26,.26,.24,black)
    round_top("Camera lens",0,1.30,.39,.15,.02,glass)
    for i,name in enumerate(("S1","S2","S3")):
        button(-1.0+i*1.0,-1.45,name)
    button(2.55,-1.45,"RST")
    chip("BK7258",0,-.55,.17,.70,.62)
    legend("BK7258",0,-.55,.235,.11,white)
    chip("SD NAND",1.25,-.62,.16,.50,.40)
    tile("Speaker connector",-2.55,-1.45,.24,.60,.40,.30,white,.03)
    for i,y in enumerate((-.55,.55)):
        tile("USB-C shell",-3.48,y,.24,.70,.88,.32,steel,.06)
        tile("USB-C opening",-3.84,y,.24,.02,.72,.21,ink,.02)
    legend("USB TO UART",-2.75,-.20,.087,.09)
    tile("Battery connector",3.05,.10,.22,.42,.58,.26,white,.03)
    round_top("MEMS microphone",2.75,1.55,.15,.11,.04,steel)
    for i in range(4):smd(-1.25,-.85+i*.22)
    legend("AIDK AI TOY",0,1.95,.087,.17)


def xiao_nrf54l15():
    # Thumb-size XIAO module: nRF54L15, PDM microphone, ceramic antenna and USB-C.
    tile("XIAO carrier",0,0,0,2.10,1.78,.12,mask,.14)
    for s in (-1,1):
        for i in range(7):tile("XIAO castellations",-.88+i*.20,s*.84,.05,.11,.12,.06,gold,.009)
    chip("nRF54L15",-.25,.14,.13,.56,.56)
    legend("N54",-.25,.14,.195,.12,white)
    tile("Ceramic antenna",-.88,-.30,.12,.22,.62,.10,white,.02)
    tile("PDM microphone",.25,-.40,.11,.26,.20,.09,steel,.01)
    round_top("Mic port",.25,-.40,.16,.04,.01,ink)
    chip("Debug probe",.25,.38,.12,.30,.30)
    tile("USB-C shell",.82,0,.20,.72,.88,.32,steel,.06)
    tile("USB-C opening",1.19,0,.20,.02,.72,.21,ink,.02)
    for x in (-.45,-.15):
        tile("Tiny key",x,-.52,.10,.18,.13,.10,steel,.01)
    round_top("User LED",.0,-.20,.075,.04,.01,green)
    legend("XIAO nRF54L15",-.20,.62,.065,.08)

CAMERAS={
    "m5stack-core2-v1-0":(-.47,-.67,1.12),
    "m5stack-cores3":(-.48,-.81,1.10),
}

DISPLAY_BUILDERS = {
    "m5stack-cardputer-adv":cardputer,
    "freenove-fnk0104b":freenove,
    "m5stack-core2-v1-0":lambda:m5core(False),
    "m5stack-cores3":lambda:m5core(True),
    "lilygo-t-display-s3":display_s3,
    "lilygo-ttgo-t5-epaper":small_t5,
    "lilygo-t5-epaper-s3":long_t5,
    "m5stack-coreink":coreink,
    "seeed-respeaker-lite-xiao-esp32s3":respeaker,
    "espressif-esp32-s3-box-3":box3,
    "guition-jc3248w535":guition,
    "sunton-esp32-2432s028r":sunton,
    "m5stack-stackchan":stackchan,
    "beken-bk7258-ai-toy-dev-board":bk7258_toy,
    "seeed-xiao-nrf54l15-sense":xiao_nrf54l15,
}
