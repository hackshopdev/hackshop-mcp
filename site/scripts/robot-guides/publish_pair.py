"""Build English, print-ready documents and bundles from the same data as the web guides.
Run with Python 3.12, ReportLab and Pillow. Argument 1 is the studio.py output folder.
Name one or more guides after it to rebuild only those.
"""
from reportlab.graphics import renderSVG,renderPDF
from reportlab.graphics.shapes import Drawing, Rect, Circle, Line, String, Polygon
from reportlab.lib.colors import HexColor
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import simpleSplit
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import csv,json,sys,shutil
script=Path(__file__).resolve().parent
site=script.parents[1]
src=site/'lib/robot-guides'
public=site/'public/robot-guides'
studio=Path(sys.argv[1])
def read(p):return json.loads(p.read_text())
ink,sub,orange,green,fog,white,blue=map(HexColor,['#132932','#415D68','#D95317','#036B62','#E5EEEE','#FFFFFF','#1866DC'])
def diagram(code,title,note):
    global dr
    dr=Drawing(1040,620)
    def rect(x,y,w,h,c=fog,s=ink):dr.add(Rect(x,y,w,h,fillColor=c,strokeColor=s,strokeWidth=2.5))
    def line(x,y,u,v,c=ink,width=2):dr.add(Line(x,y,u,v,strokeColor=c,strokeWidth=width))
    def dot(x,y,r,c=white,s=ink):dr.add(Circle(x,y,r,fillColor=c,strokeColor=s,strokeWidth=2))
    def text(x,y,s,size=20,c=ink,center=False):dr.add(String(x,y,s,fontName='Helvetica-Bold',fontSize=size,fillColor=c,textAnchor='middle' if center else 'start'))
    def dim(x,y,u,v,t):
        h=y==v
        line(x,y,u,v,orange)
        for a,b in [(x,y),(u,v)]:line(a-6,b-6,a+6,b+6,orange)
        text((x+u)/2+(0 if h else 12),(y+v)/2+(9 if h else -7),t,20,orange,h)
    rect(1,1,1038,618,white,white)
    text(40,562,title,31)
    text(776,564,'HACKSHOP    /    MM',17,green)
    line(40,532,1000,532,sub,1)
    line(40,80,1000,80,sub,1)
    text(40,40,note,18,sub)
    if code=='specimen':
        rect(85,195,360,240,fog)
        rect(115,225,120,180,orange)
        dot(340,345,60,orange)
        rect(302.5,232.5,105,45,orange)
        dim(85,465,445,465,'24');dim(53,195,53,435,'16')
        rect(570,122,360,60,fog)
        rect(600,182,120,270,orange)
        rect(765,182,120,150,fog)
        rect(787.5,182,105,60,orange)
        dim(552,122,552,452,'22');dim(948,122,948,332,'14')
        text(267,135,'PLAN    /    Ø8 boss',18,green,True)
        text(808,389,'4 base',19,green);text(808,357,'8 step',19,green)
    elif code=='drive':
        from math import sin,cos,radians
        for j in range(140,341,2):
            a,b=radians(j),radians(j+2)
            line(283+173*cos(a),359+173*sin(a),283+173*cos(b),359+173*sin(b),blue,24)
        rect(183,103,208,67,blue)
        rect(275,155,16,164,sub)
        rect(253,318,60,8,blue)
        rect(259,327,48,44,orange)
        dot(386,269,22,fog);dot(386,269,6,sub)
        rect(426,301,28,122,fog)
        for y,x,label in [(445,438,'01    Swing ring and light'),(355,294,'05b  Turntable and gauge'),(263,388,'06    Pinion on large motor'),(141,390,'02    Base and guide')]:
            line(x,y,527,y,sub);dot(x,y,4,green);text(550,y-6,label,21)
    elif code in ('shield','portb'):
        rows=([('Turntable','13 Ncm','Small motor','Vertical shaft'),('Rotor','40 Ncm','Large motor','Pinion 06'),('Lamp','50 cm / 3P','Ring light','Guide slot'),('Pi CSI','50 cm ribbon','IMX519','Check contacts'),('V1 input','12 V / 2.5 A','Kit supply','Power last')] if code=='shield' else [('Black','GND','Ground','Common return'),('Red','5 V','VCC','Kit cable'),('White','G8','Sensor output','Analog input'),('Yellow','G9','PUMP_EN','LOW is off')])
        text(54,479,'PI / SHIELD' if code=='shield' else 'PORT.B WIRE',17,green)
        text(572,479,'DESTINATION' if code=='shield' else 'U101',17,green)
        for i,(a,b,c,d) in enumerate(rows):
            y=420-i*(71 if code=='shield' else 91)
            rect(50,y-25,207,50);text(153,y-6,a,19,ink,True)
            line(257,y,535,y,green,3);dot(258,y,4,green);dot(535,y,4,green)
            text(398,y+10,b,18,green,True)
            rect(535,y-25,206,50);text(638,y-6,c,19,ink,True);text(760,y-6,d,18,sub)
    elif code=='rays':
        from math import cos,sin,pi
        for i in range(12):
            a=i*pi/6
            x,y=264+152*cos(a),300+152*sin(a)
            line(264,300,x,y,sub,1);dot(x,y,10,green)
        rect(239,282,50,36,orange)
        text(264,492,'PLAN    /    30° intervals',18,green,True)
        text(728,492,'SIDE    /    2 passes',18,green,True)
        line(548,216,927,216,sub,2);rect(568,178,22,38,blue)
        rect(554,211,50,34,orange)
        line(580,228,945,228,green,3);line(580,228,875,435,green,3)
        for x,y,lab in [(945,228,'0°'),(875,435,'35°')]:
            dot(x,y,16,blue);text(x-11,y-48,lab)
        text(690,271,'35° rise',19,green)
        text(554,120,'Remount to see the underside.',19,sub)
    elif code=='scalecheck':
        rect(76,196,384,256,fog);dim(76,473,460,473,'24 nominal');dim(53,196,53,452,'16')
        rect(108,228,128,192,orange);dot(348,356,64,orange);rect(308,236,112,48,orange)
        text(80,129,'Measure both edges before scanning.',18,sub)
        for i,(a,b) in enumerate([('01    Record caliper spans','Example     24.0 × 16.0'),('02    Set uniform scale','24.0 / 30.0 = 0.800'),('03    Check other edge','20.2 × 0.800 = 16.16'),('04    Keep the residual','16.16 - 16.0 = +0.16 mm')]):
            text(543,466-i*98,a,21,green);text(543,432-i*98,b,20)
    elif code=='plumbing':
        rect(69,132,210,124,white);rect(75,138,198,79,fog,blue)
        rect(421,134,308,156,fog);rect(427,140,296,118,sub)
        rect(600,300,92,131,white);rect(635,189,20,111,green)
        for x,y,a,b in [(140,154,140,470),(140,470,612,470),(612,470,612,432)]:line(x,y,a,b,blue,8)
        for x,y,a,b in [(673,432,673,498),(673,498,497,498),(497,498,497,308)]:line(x,y,a,b,orange,8)
        text(228,435,'IN  /  submerged',20,blue)
        text(449,335,'OUT',18,orange);text(618,354,'U101',18)
        rect(819,151,146,72,white);text(892,181,'K128',20,ink,True)
        line(693,361,889,361);line(889,361,889,223)
        text(764,380,'20 cm lead',18,green)
        text(71,99,'Lower reservoir',18,green);text(423,99,'Pot in spill tray',18,green);text(814,99,'Dry side',18,green)
    elif code=='stake':
        dr.add(Polygon([170,489,250,489,250,176,217,96,203,96,170,176],fillColor=fog,strokeColor=ink,strokeWidth=2))
        for x in (180,226.666):
            for y in (372.33,442.33):rect(x,y,13.33,20,white)
        dim(142,96,142,489,'118');dim(170,505,250,505,'24')
        text(273,439,'4 × 6 slots',18,green);text(273,409,'14 centers',18)
        text(273,372,'21 pitch',18)
        text(280,213,'4 thick',18,green)
        rect(531,146,380,350,fog);rect(566,181,310,280,white,white)
        for x in [566,821]:
            for y in [166,421]:rect(x,y,55,55,orange,orange)
        rect(581,181,280,280,white)
        dim(531,121,911,121,'76');dim(938,146,938,496,'70')
        dim(581,317,861,317,'56 clear')
        text(721,260,'4 floor + 5 lip',18,green,True)
    elif code=='pulse':
        for i in range(3):
            x=76+i*151
            rect(x,210,104,206,white);rect(x+4,214,96,94,blue,blue)
            for n in range(1,10):line(x,210+20*n,x+(24 if n%5==0 else 11),210+20*n)
            text(x+52,169,'Test '+str(i+1),19,green,True)
        text(73,464,'3 equal pulses   /   after priming',21)
        for i,(a,b) in enumerate([('Start with 500 ms','Arm each pulse separately.'),('Example total     75 mL','Mean = 75 / 3 = 25 mL'),('Use your own result','Repeat after moving the hoses.')]):
            text(559,448-i*127,a,22,green);text(559,409-i*127,b,20)
    elif code=='week':
        text(88,472,'Usable water in cup   /   mL',21,green)
        line(96,156,947,156)
        for i,amount in enumerate([100,100,75,75,50,25,25,0]):
            x=110+i*105
            rect(x,156,69,max(1,amount*2.36),green,green)
            text(x+34,176+amount*2.36,str(amount),20,ink,True)
            text(x+34,122,'Day '+str(i),16,sub,True)
        text(556,472,'25 mL per dose   /   16 mL daily loss',19)
    elif code=='seat':
        rect(158,124,496,344)
        rect(206,196,400,200,orange)
        rect(218,208,376,176,white)
        for x in (356,436):rect(x,412,20,40,white)
        dim(158,487,654,487,'124');dim(128,124,128,468,'86')
        dim(218,292,594,292,'94 clear');dim(618,208,618,384,'44')
        text(707,440,'Section A',23,green)
        rect(710,299,254,24,orange);rect(710,323,18,36,orange);rect(946,323,18,36,orange)
        text(746,365,'6 deep');text(720,260,'4 floor   /   10 overall')
        text(708,198,'2 slots   5 × 10');text(708,162,'20 center to center')
    elif code=='stack':
        for y,h,col in [(117,20,orange),(184,13,ink),(201,141,fog),(346,14,ink),(385,11,ink),(445,12,green)]:
            rect(195 if y==117 else 241,y,494 if y==117 else 402,h,col)
        for x in (280,587):rect(x,169,18,15,sub)
        for x in (300,530):rect(x,362,52,21,sub)
        for x in (262,505):rect(x,398,13,45,orange)
        rect(545,427,86,16,ink);rect(619,421,38,16,sub)
        for x in (565,601):rect(x,457,20,8,fog)
        dot(440,272,59,sub);dot(440,272,47,ink);dot(440,272,18,fog)
        for a,y,t in [(643,451,'Mic board, Usr and Mute'),(657,429,'XIAO and BOOT, face down'),(518,408,'M2 x 10 studs'),(643,390,'Small plate'),(582,372,'Foam blocks'),(643,270,'Speaker enclosure'),(643,183,'Feet / lower panel'),(689,127,'Printed plinth')]:
            v={451:490,429:456,408:422,390:388,372:354}.get(y,y)
            line(a,y,700,y,green);line(700,y,726,v,green);text(736,v-7,t)
        dim(155,184,155,465,'88.4')
    elif code=='marker':
        rect(110,110,296,12.8,orange);rect(166,123,184,364,orange)
        rect(190,123,136,337,white)
        rect(176,459,164,31,white)
        rect(181,460,154,33,blue)
        dim(110,89,406,89,'74');dim(425,110,425,459,'114.2 seat')
        text(88,505,'Section through stand',18,sub)
        rect(633,152,276,276,orange);rect(647,166,248,248,white);rect(669,188,204,204,fog)
        dim(647,451,895,451,'41.2 pocket');dim(669,285,873,285,'34 through')
        text(613,110,'46 outside    /    7 lip height')
    elif code=='axes':
        rect(227,109,286,12,ink);rect(253,139,235,18,green);rect(253,197,235,19,green)
        for x in (282,440):rect(x,216,10,81,sub)
        rect(326,224,87,75,ink);rect(300,299,137,21,orange);rect(352,320,32,99,sub)
        rect(300,399,132,100,ink);dot(366,430,24,blue);dot(366,430,14,ink)
        line(368,90,368,519,orange);line(169,430,555,430,orange)
        dim(185,109,185,430,'~134')
        for y,t in [(430,'Tilt axis   /   ID 1'),(309,'Pan axis   /   ID 2'),(204,'Driver and host stack'),(115,'Base on level desk')]:
            line(520,y,650,y,green);text(661,y-7,t)
    elif code=='balance':
        for x,w,angle in [(272,148,'23.0°'),(750,301,'40.7°')]:
            rect(x-74,179,148,289,fog)
            if w>148:rect(x-w/2,166,w,13,orange)
            line(x-185,165,x+185,165);dot(x,341,9,green)
            line(x,341,x,166,green);line(x,341,x+w/2,166,orange,4)
            text(x+18,342,'h = 50');dim(x-w/2,143,x+w/2,143,'42.4' if w<150 else '86')
            text(x,490,'Tip at '+angle,21,green,True)
    elif code=='sweep':
        dot(337,138,31,ink);line(337,138,337,462,sub)
        line(337,138,499,462,orange,4);rect(482,445,34,34,blue)
        dim(337,485,499,485,'200');dim(271,138,271,462,'400')
        text(355,250,'26.6°',20,orange);text(550,450,'Cube center',21,blue)
        text(615,332,'TOP VIEW',18,green);text(615,280,'Angle = atan(200 / 400)',22)
        text(615,227,'Start at the pan axis.');text(615,190,'Leave room for cables.')
        text(380,111,'Camera')
    elif code=='detect':
        rect(69,149,531,326,fog)
        line(334,149,334,475,sub,1);line(69,312,600,312,sub,1)
        dot(441,353,52,white,green);rect(406,318,70,70,blue);dot(441,353,4,white)
        line(334,312,441,353,orange,4)
        text(643,435,'1    LOCK',24,green);text(643,385,'2    COLOR',24,green)
        text(643,313,'One blue region');text(643,270,'Detection radius > 12 px')
        text(643,199,'3    UNLOCK',24,orange);text(643,158,'Only after a stable lock')
        text(69,110,'Orange line = image error')
    else:
        rows={
          'ports':[('Computer','USB data','Small XIAO','Muse firmware'),('Computer','Seeed update','XMOS port','Audio firmware'),('Speaker','Keyed lead','Speaker socket','Unplug first')],
          'flow':[('Microphones','Audio','XMOS','16 kHz I2S'),('XMOS','I2S','XIAO','Hold BOOT'),('XIAO','Wi-Fi','Muse','Phone text reply')],
          'host':[('Matched supply','12 V / 5 A','Driver','Power off to wire'),('Driver','Servo bus','PAN 2 / TILT 1','Set PAN alone first'),('Camera','Ribbon','Pi 4B CSI','Check latch')]}[code]
        for i,(a,b,c,hint) in enumerate(rows):
            y=429-132*i
            rect(47,y-35,231,70,fog);text(162,y-7,a,20,ink,True)
            line(278,y,508,y,orange,3);dot(278,y,4,orange,orange);dot(508,y,4,orange,orange)
            text(393,y+14,b,20,orange,True)
            rect(508,y-35,224,70,fog);text(620,y-7,c,20,ink,True)
            text(754,y-7,hint,20,green)
    return dr

sheets={
'drive':('S.01    Mini drive axes','Functional layout only. Check motor positions against the V1 photographs.'),
'specimen':('S.02    Scale gauge','Measure the long and short sides on the actual print. Use a matte finish.'),
'shield':('S.03    V1 connections','Power down before wiring. Follow the camera-specific photos for latch and ribbon orientation.'),
'rays':('S.04    Camera coverage','Illustrative pass angles. Confirm clearance and ribbon travel before moving real hardware.'),
'scalecheck':('S.05    Check the mesh','Worked example only. A single known distance sets scale. A second tests the result.'),
'plumbing':('P.01    Water path','Keep the waterline below OUT. Only the inlet hose enters the reservoir. Keep the board dry.'),
'stake':('P.02    Stake and dock','Tie centers on stake at 11 and 32 from the top. Dock has four corner stops.'),
'portb':('P.03    CoreS3 to U101','Signal map only. Use the keyed four-wire cable in black PORT.B. Check labels before power.'),
'pulse':('P.04    Calibrate the dose','Keep the inlet submerged. Stop on leaks or missing flow. Never leave a powered pump unattended.'),
'week':('P.05    Reservoir drawdown','Example model. Start with 108 mL in the soil and a 45% threshold. Check once after each daily loss.'),
'stack':('V.01    Speaker assembly','Not to scale. Order and the 88.4 height follow the assembly drawing. The plinth is ours.'),
'seat':('V.02    Plinth and pocket','Plan view. Slots at rear. Measure the actual feet and case before printing.'),
'ports':('V.03    Connecting the board','Connection map only. Connect one USB port at a time for the indicated operation.'),
'flow':('V.04    Voice path','Release BOOT to send. A text reply verifies the request path. Speaker output is separate.'),
'balance':('V.05    Stability threshold','Centered rigid body. Tip angle = atan(half depth / center height). Sliding can happen first.'),
'axes':('C.01    Pan and tilt reference','Front layout, simplified from PT v6.step. Verify your brackets and servo IDs before motion.'),
'marker':('C.02    Marker and stand','40 mm blue cube. Seat + half the cube = 134.2 mm center. Section is schematic.'),
'host':('C.03    Connection map','Use the vendor photo for ribbon orientation, power switch and the host connection.'),
'detect':('C.04    Detection check','Example camera image. Values refer to the linked software revision. Keep the desk clear.'),
'sweep':('C.05    Tracking angle','Geometric example only. The simulator uses a rate limit and known marker position.')}

def csvfile(f,rows):
    with f.open('w',newline='') as out:csv.writer(out).writerows(rows)

def print_pack(folder):
    report=read(folder/'print.json')
    notes=read(src/'printing.json')
    with ZipFile(folder/'print.zip','w',ZIP_DEFLATED) as z:
        z.write(folder/'print.json','print.json')
        for i,lang in enumerate(['en','ja']):
            intro=['Hackshop / '+folder.name,
                'Select ONE geometry format per part. Center on the bed at 100% in mm. 3MF and STL are the same geometry. STEP is for editing. Quantities are for one complete project.',
                'Test slice only. PrusaSlicer 2.9.8, 0.4 mm nozzle, rectilinear infill, equal first layer height, no supports. Select your own compatible machine and filament profiles. Check your preview and print one trial first. No physical qualification.',
                'Use the SHA-256 list in print.json to check file revisions.'] if not i else ['Hackshop / '+folder.name,'部品ごとに1種類のファイルを選び、mm単位・原寸で中央に配置。3MFとSTLは同じ形状です。編集にはSTEPを使用。数量は1台分です。','PrusaSlicer 2.9.8で試験。ノズル0.4 mm、直線充填、初層は同じ高さ、サポートなし。機種と材料の設定を確認し、まず1個試作してください。実機未検証。ハッシュはprint.jsonにあります。']
            if folder.name=='3d-scanner':
                intro.append('Above settings apply to the gauge only. For the V1 body see V1.csv and FRAME.txt. Original STLs are linked individually.' if not i else '上記設定は試験片専用です。本体はV1.csvの公式ファイルと個別設定を使用。')
            for p in report['parts']:
                name=p['id']
                title,how,check=notes[name][i]
                intro.extend(['',f'{name} / {title} × {p["quantity"]} / {p["material"]}', ' × '.join(map(str,p['bounds']))+' mm',
                     (f'{p["layer"]} mm layers / {p["walls"]} walls / {p["infill"]}% infill / {p["grams"]} g each (estimate)' if not i else f'積層{p["layer"]} mm / 外周{p["walls"]}本 / 充填{p["infill"]}% / 1個約{p["grams"]} g'),how,check])
                if not i:
                    for ext in ['3mf','stl','step']:
                        f=folder/(name+'.'+ext)
                        z.write(f,f.name)
                    z.write(folder/('print-'+name+'.jpg'),name+'.jpg')
            intro.append('\nhttps://www.hackshop.dev/'+('ja/' if i else '')+'guides/'+folder.name+'#printing')
            z.writestr('PRINT-'+lang+'.txt','\n'.join(intro)+'\n')
        if folder.name in ('tracking-camera','voice-assistant','3d-scanner','plant-caretaker'):z.write(script/'print_parts.py','print_parts.py')
        if folder.name in ('3d-scanner','plant-caretaker'):z.write(script/'fixtures.py','fixtures.py')
        if folder.name=='3d-scanner':
            z.write(folder/'cad.json','cad.json')
            z.write(folder/'V1.csv','V1.csv')
            z.write(script/'fetch_v1.py','fetch_v1.py')
            z.writestr('FRAME.txt','Open V1.csv for the original STL links, settings and component checks. Use the supplied frame if present. For self-printing run python fetch_v1.py with Python 3 from this folder. Add --filter only if replacing the polarizer. The supplier files are downloaded separately. Keep your V1 kit and source revision together.\n')


def manual(folder,copy,report,connections,images):
    width,height=A4
    voice=folder.name=='voice-assistant'
    pdf=canvas.Canvas(str(folder/'guide.pdf'),pagesize=A4)
    pdf.setTitle('Hackshop / '+copy['title'])
    url='https://www.hackshop.dev/guides/'+folder.name
    def words(x,y,txt,size=12,bold=False,color=ink):
        pdf.setFillColor(color)
        pdf.setFont('Helvetica-Bold' if bold else 'Helvetica',size)
        pdf.drawString(x,y,txt)
    def para(y,txt,size=12,color=ink):
        for txtline in simpleSplit(txt,'Helvetica',size,507):
            words(43,y,txtline,size,False,color)
            y-=size*1.35
        assert y>38,(txt,y)
        return y-9
    def page(title,tag):
        words(43,797,'hackshop     /     '+copy['title'].upper(),10,True,green)
        words(491,797,'%02d / 21'%pdf.getPageNumber(),10,True,green)
        words(43,752,tag.upper(),11,True,orange)
        words(43,717,title,23,True)
        words(43,26,'Digital prototype   /   Physical verification pending',9,False,sub)
        words(462,26,'Open 3D guide',10,True,green)
        pdf.linkURL(url,(457,18,550,40))
    def pic(name):pdf.drawImage(str(folder/(name+'.jpg')),43,400,508,286,preserveAspectRatio=True)
    page(copy['title'],'Field guide   /   '+copy['subject']);pic('poster')
    y=para(367,copy['activity'],15)
    y=para(y-8,copy['note'])
    y=para(y-10,copy['scope'])
    para(y-10,'02   Checklist    /    03-12   Assembly    /    13-17   Drawings\n18   Printing    /    19   Test    /    20   References    /    21   Full-size template',11,green)
    pdf.showPage()
    page('Prepare the kit','01   /   Tools and parts')
    y=675
    for k,(q,title,note,href) in copy['parts'].items():
        words(43,y,'[    ]   '+title+'    /    '+q,12,True,green)
        if href: pdf.linkURL(href,(42,y-3,530,y+11))
        y=para(y-18,note,10)
    for k,(t,d) in copy['tools'].items():
        words(43,y,'[    ]   '+t,12,True)
        y=para(y-18,d,10)
    pdf.showPage()
    for n,step in enumerate(copy['steps'],1):
        page(step['title'],f'Assembly   /   {n:02} of 10');pic(step['view'])
        words(43,372,'  /  '.join(copy['tools'][k][0] for k in step['tools']),10,True,green)
        y=342
        for a in step['actions']: y=para(y,a)
        words(43,y-8,'CHECK BEFORE CONTINUING',10,True,orange)
        y=para(y-31,step['check'])
        sheet=sheets[step['plate']][0]
        words(43,105,sheet,11,True,green)
        pdf.linkRect('',step['plate'],(40,100,320,124),relative=0)
        if step['link']:
            words(43,74,step['link'][0]+'   /   Open source',11,True,green)
            pdf.linkURL(step['link'][1],(40,68,520,88))
        pdf.showPage()
    for key,img in images.items():
        pdf.bookmarkPage(key);page(sheets[key][0],'Reference drawing   /   Schematic')
        pdf.saveState();pdf.translate(34,364);pdf.scale(.505,.505);renderPDF.draw(img,pdf,0,0);pdf.restoreState()
        y=para(331,sheets[key][1],13,green)
        for i,s in enumerate(copy['steps'],1):
            if s['plate']==key:
                words(43,y-12,f'Step {i:02}    /    '+s['title'],12,True)
                y=para(y-30,s['check'],11)
        pdf.showPage()
    page('3D print library','Fabrication   /   mm')
    y=para(664,'Open one format per part. Use 3MF or STL for slicing and STEP for editing. Center the model at 100%. Select your machine and filament profile. Use a 0.4 mm nozzle, rectilinear infill, no supports and equal first layer height. The slice is a digital check only.')
    for p in report['parts']:
        title,how,check=read(src/'printing.json')[p['id']][0]
        words(43,y-22,f'{title}   /   {p["id"]}.3mf   ×   {p["quantity"]}',14,True,green)
        y=para(y-46,' × '.join(map(str,p['bounds']))+f' mm   /   {p["material"]}   /   {p["layer"]} mm   /   {p["walls"]} walls   /   {p["infill"]}%   /   ~{p["grams"]} g each',11)
        y=para(y,how);y=para(y,check)
    if folder.name=='3d-scanner':
        y=para(y-14,'V1 body only if absent. Use the V1.csv links for 01, 02, 03, 04, 05b and 06. If replacing the polarizer, add 07a translucent and 07b opaque black. Slice original orientations in PLA with 0.2 mm layers, 3 walls and 20% infill. Use supports on 01 (long bridges) and 07b. Inspect all bridges and remove support from the track.',11)
    words(43,87,'Download the print pack',12,True,green);pdf.linkURL(url+'#printing',(40,78,350,103))
    pdf.showPage()
    page('Run a comparison','Test   /   Simulation only')
    y=para(662,copy['limits'])
    for t,res,d in copy['results']:
        words(43,y-25,t+'   /   '+res,15,True,green)
        y=para(y-50,d)
    y=para(y-22,'Bench record   /   Complete only after testing real hardware.',13,orange)
    for t in ['Kit revision and date','Filament and measured dimensions','Observed result','Changes needed before another trial']:
        words(43,y-17,t,10,True)
        pdf.line(43,y-53,550,y-53);y-=67
    pdf.showPage()
    page('Connections and references','Open the linked manufacturer documents')
    y=674
    for row in connections[1:]: y=para(y,'    /    '.join(row),11)
    y=para(y-16,copy['match'])
    y=para(y-10,copy['scope'])
    for t,href in copy['sources']:
        words(43,y-20,t+'   >',12,True,green);pdf.linkURL(href,(40,y-25,550,y-5));y-=32
    pdf.showPage()
    def actual():
        page('Full-size fit check','A4    /    Print at 100%    /    Disable fit to page')
        words(43,674,'Verify this 100 mm line with a ruler before using the outlines.',12)
        pdf.setStrokeColor(ink);pdf.setLineWidth(.6)
        pdf.line(43,643,43+100*mm,643)
        for x in (43,43+100*mm):pdf.line(x,638,x,648)
        def box(x,y,w,h,col=ink):
            pdf.setStrokeColor(col);pdf.rect((x-w/2)*mm,(y-h/2)*mm,w*mm,h*mm)
        if folder.name=='3d-scanner':
            words(43,584,'Plan   /   24 × 16 gauge on a 30 mm holder',13,True,green)
            pdf.circle(65*mm,162*mm,15*mm)
            box(65,162,24,16,orange)
            box(59,162,8,12)
            pdf.circle(70*mm,164*mm,4*mm)
            box(71,158,7,3)
            box(139,153,24,4,orange)
            box(133,164,8,18)
            box(144,160,8,10)
            para(354,'Left, top view over holder 05b. Right, elevation. Measure 22 mm to the highest point. Record the actual long and short edges before scaling your mesh.')
        elif folder.name=='plant-caretaker':
            words(43,584,'Stake and dock   /   Compare the foot with the 56 mm square',12,True,green)
            pdf.roundRect(24*mm,114*mm,76*mm,70*mm,6*mm)
            box(62,149,56,56,orange)
            a=pdf.beginPath()
            a.moveTo(130*mm,197*mm)
            for x,y in [(154,197),(154,103),(144,79),(140,79),(130,103)]:a.lineTo(x*mm,y*mm)
            a.close();pdf.drawPath(a)
            for x in (135,149):
                for y in (186,165):box(x,y,4,6)
            para(174,'Dock footprint and clear area at left. Stake profile and tie slots at right. The four rim stops rise 5 mm above the dock floor.')
        elif voice:
            words(43,580,'124 × 86 plinth   /   94 × 44 seat   /   92 × 42.4 check envelope',11,True,green)
            pdf.roundRect(43*mm,103*mm,124*mm,86*mm,9*mm)
            box(105,146,94,44);box(105,146,92,42.4,orange)
            for x in (95,115):pdf.roundRect((x-2.5)*mm,175*mm,5*mm,10*mm,1.5*mm)
            para(236,'Top view. The two slots mark the back edge. The inner orange rectangle combines the larger dimensions from both Seeed references. Compare the feet and case before printing.')
        else:
            words(43,586,'Stand footprint and pocket   /   Cube face',12,True,green)
            box(65,151,74,74);box(65,151,46,46);box(65,151,41.2,41.2,orange)
            box(151,151,40,40,blue)
            para(245,'Left to right: 74 mm square base, 46 mm tower with 41.2 mm square recess, separate 40 mm cube. Check the 114.2 mm seat height on the real print.')
        pdf.showPage()
    actual()
    assert pdf.getPageNumber()==22
    pdf.save()
    pdf=canvas.Canvas(str(folder/'template.pdf'),pagesize=A4)
    actual();pdf.save()


field=('plant-caretaker','3d-scanner')
only=[a for a in sys.argv[2:] if a!='field']
for folder in public.iterdir():
    if (folder.name in field) != ('field' in sys.argv):continue
    if only and folder.name not in only:continue
    if folder.name=='3d-scanner':
        refs=read(folder/'cad.json')['references']
        csvfile(folder/'V1.csv',[['V1 part','Filename','Choice','Original STL','X mm','Y mm','Z mm','Material','Layer mm','Nozzle mm','Walls','Infill','Support','Mass g','Check','確認','SHA256']]+
         [[p['en'],p['file'],p['selection'],p['href'],*p['bounds'],'translucent PLA' if p['id']=='07a' else 'opaque black PLA' if p['id']=='07b' else 'opaque PLA',.2,.4,3,'20% rectilinear',p['support'],p['grams'],p['how'],p['howJa'],p['sha256']] for p in refs])
    if not (folder/'print.json').exists():continue
    print_pack(folder)
    if folder.name not in ('voice-assistant','tracking-camera',*field):continue
    name=folder.name
    book=read(src/(name+'.json'))['en']
    (folder/'sequence.json').write_text(json.dumps(book,ensure_ascii=False,indent=2)+'\n')
    for srcname,dest in [('lab.html','viewer.html')]:shutil.copyfile(script/srcname,folder/dest)
    shutil.copyfile(studio/(name+'.mesh.gz'),folder/'model.bin')
    items=[['Ready','Item','Count','Check']]
    items.extend(['',t,q,d] for q,t,d,url in book['parts'].values())
    items.extend(['',t,'1',d] for t,d in book['tools'].values())
    csvfile(folder/'checklist.csv',items)
    rows=[['From','To','Check']]+([['USB data','XIAO','SDK build and flash'],['Audio processor','XIAO','16 kHz I2S v1.0.9'],['Enclosed speaker','Keyed speaker socket','Power disconnected'],['XIAO','Muse app','Wi-Fi and pairing']] if name=='voice-assistant' else [['Kit supply','Driver board','Check 12 V / 5 A variant and board label'],['Driver','Pan','ID 2'],['Driver','Tilt','ID 1'],['Camera','Pi 4B CSI','Ribbon orientation per vendor'],['Pi 4B','Browser','Local address port 5000']])
    if name=='3d-scanner':rows=[rows[0],['Pi CSI','IMX519','50 cm ribbon, check latch photo'],['Small motor','Turntable','13 Ncm'],['Large motor','Rotor','40 Ncm'],['3P lead','Ring light','Seat in guide channel'],['Kit supply','Pi Shield V1','12 V 2.5 A, connect last']]
    if name=='plant-caretaker':rows=[rows[0],['Black PORT.B','U101','Use intact 20 cm HY2.0-4P lead'],['White','G8','ADC input'],['Yellow','G9','Pump enable, LOW off'],['Red / black','5 V / GND','Never connect loose wires'],['IN / OUT','Cup / stake','Submerge inlet only']]
    csvfile(folder/'connections.csv',rows)
    images={}
    for code,(title,note) in sheets.items():
        if not any(s['plate']==code for s in book['steps']):continue
        img=diagram(code,title,note)
        images[code]=img
        renderSVG.drawToFile(img,str(folder/(code+'.svg')))
    manual(folder,book,read(folder/'print.json'),rows,images)
    (folder/'notices.txt').write_text('Hackshop digital prototype. No physical test or manufacturer endorsement.\nReference hardware geometry belongs to its respective manufacturer. The Blender and viewer scenes use reduced display meshes with illustrative placement, materials and motion groups. Use supplier drawings to verify your revision.\nOriginal printable accessories and instructions by Hackshop.\n\n'+book['scope']+'\n\n'+'\n'.join(t+' — '+url for t,url in book['sources'])+'\n')
    with ZipFile(folder/'kit.zip','w',ZIP_DEFLATED) as z:
        for path in folder.iterdir():
            if path.suffix in {'.pdf','.3mf','.step','.stl','.csv','.svg','.json','.txt'}:z.write(path,path.name)
        z.write(script/'print_parts.py','print_parts.py')
        if name in field:z.write(script/'fixtures.py','fixtures.py')
        if name=='plant-caretaker':z.write(folder/'Caretaker.ino','Caretaker/Caretaker.ino')
        if name=='3d-scanner':z.write(script/'fetch_v1.py','fetch_v1.py')
        z.write(studio/(name+'.blend'),name+'.blend')
        for lang in ['en','ja']:
            file='PRINT-'+lang+'.txt'
            with ZipFile(folder/'print.zip') as prints:z.writestr(file,prints.read(file))
        z.writestr('START-HERE.txt','Open guide.pdf first. Print template.pdf on A4 at 100%. Use one geometry format per part. The Blender scene is for inspection only. See PRINT-en.txt or PRINT-ja.txt.\nhttps://www.hackshop.dev/guides/'+name)
    print(name,'done')
