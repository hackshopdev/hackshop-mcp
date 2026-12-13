"""Build English, print-ready documents and bundles from the same data as the web guides.
Run with Python 3.12, ReportLab and Pillow. Argument 1 is the studio.py output folder.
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
    if code=='seat':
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
        for y,h,col in [(117,20,orange),(184,13,ink),(201,141,fog),(346,14,ink),(433,12,green),(469,26,sub)]:
            rect(195 if y==117 else 241,y,494 if y==117 else 402,h,col)
        for x in (280,587):
            rect(x,169,18,15,sub);rect(x,368,15,53,orange)
        dot(440,272,59,sub);dot(440,272,47,ink);dot(440,272,18,fog)
        for y,t in [(479,'XIAO controller'),(439,'Mic board'),(394,'Spacers'),(270,'Speaker enclosure'),(183,'Feet / lower panel'),(127,'Printed plinth')]:
            line(660,y,726,y,green);text(740,y-7,t)
        dim(155,184,155,495,'88.4')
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
'stack':('V.01    Speaker assembly','Exploded view. The 88.4 height is from the assembly drawing, without our plinth.'),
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
        if folder.name in ('tracking-camera','voice-assistant'):z.write(script/'print_parts.py','print_parts.py')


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
        if voice:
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


for folder in public.iterdir():
    if not (folder/'print.json').exists():continue
    print_pack(folder)
    if folder.name not in ('voice-assistant','tracking-camera'):continue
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
        z.write(studio/(name+'.blend'),name+'.blend')
        for lang in ['en','ja']:
            file='PRINT-'+lang+'.txt'
            with ZipFile(folder/'print.zip') as prints:z.writestr(file,prints.read(file))
        z.writestr('START-HERE.txt','Open guide.pdf first. Print template.pdf on A4 at 100%. Use one geometry format per part. The Blender scene is for inspection only. See PRINT-en.txt or PRINT-ja.txt.\nhttps://www.hackshop.dev/guides/'+name)
    print(name,'done')
