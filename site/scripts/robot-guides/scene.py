"""Tessellate supplier CAD and add our parts. Usage: python scene.py /path/to/references [voice-only|wave-only].
Supply the exact voice.step and wave.step revisions in sources. The scenes use Z up, mm.
"""
import sys,json,hashlib,gzip
from pathlib import Path
from build123d import *
from print_parts import plinth,tower,slab
base=Path(sys.argv[1])
public=Path(__file__).resolve().parents[2]/'public/robot-guides'
sources={
 'voice':('https://files.seeedstudio.com/wiki/respeakerv3/ReSpeakerLitev1.1.step','4a9585d0177dbcfc0efa7d740c8731d0848484c89ee47e4a0cc919afd65d1528'),
 'wave':('https://www.waveshare.net/w/upload/8/87/2-Axis_Pan-Tilt_Camera_Module_STEP.zip','fd724ab8fb017635f793d6db7c763ad034b6f719931f8bf7df30a94da55e4f33')}
def source(name):
    p=base/(name+'.step')
    assert hashlib.sha256(p.read_bytes()).hexdigest()==sources[name][1]
    return import_step(p)
pieces=[]
def add(label,shape,color,group,stage,role='illustration',angle=.30):
    from OCP.BRepMesh import BRepMesh_IncrementalMesh
    from OCP.BRep import BRep_Tool
    from OCP.TopLoc import TopLoc_Location
    from OCP.TopAbs import TopAbs_REVERSED
    verts,faces=[],[]
    BRepMesh_IncrementalMesh(shape.wrapped, .035, False, angle, True)
    for face in shape.faces():
        loc=TopLoc_Location()
        mesh=BRep_Tool.Triangulation_s(face.wrapped,loc)
        if mesh is None:
            BRepMesh_IncrementalMesh(face.wrapped,.002,False,.13,False)
            mesh=BRep_Tool.Triangulation_s(face.wrapped,loc)
        if mesh is None:
            print('unmeshed',label,round(face.area,5),flush=True)
            continue
        start=len(verts)-1
        rev=face.wrapped.Orientation()==TopAbs_REVERSED
        tr=loc.Transformation()
        for i in range(1,mesh.NbNodes()+1): verts.append(mesh.Node(i).Transformed(tr).Coord())
        for i in range(1,mesh.NbTriangles()+1):
            a,b,c=mesh.Triangle(i).Get()
            if rev:b,c=c,b
            faces.append((start+a,start+b,start+c))
    if not faces: raise ValueError(label)
    pieces.append([label,color,group,stage,role,[[round(x,4) for x in v] for v in verts],faces])
def save(name,slug,model,notes):
    folder=public/slug
    info={'url':sources[name][0],'step_sha256':sources[name][1],'assembly':model.label or model.children[0].label,
          'units':'mm','size':[round(x,3) for x in model.bounding_box().size], 'scope':notes,'physicalVerification':False}
    (folder/'cad.json').write_text(json.dumps(info,indent=2)+'\n')
    with gzip.open(base/(slug+'.mesh.gz'),'wt') as output:
        json.dump(pieces,output,separators=(',',':'))
    print(slug,len(pieces),sum(len(t[-1]) for t in pieces),flush=True)
    pieces.clear()

def speaker():
    board=source('voice')
    add('print-plinth',plinth(),'orange','plinth',2,'print')
    # The stack follows Seeed's enclosure drawing. Plate and foam sizes that the drawing does not
    # give are chosen so the total matches its 88.4 mm height. Illustrative except board and print.
    foot,plate,wall,foam,small,stud,pcb=1.6,2.5,60,8,2.3,10,1.5
    z0=4                        # floor of the printed tray
    bottom=z0+foot
    shell=bottom+plate          # M3 x 60 studs stand between the two case plates
    lid=shell+wall
    case=lid+plate
    small_z=case+foam
    studs=small_z+small
    under=studs+stud            # underside of the microphone board
    mid=shell+wall/2
    def at(x,y,z,shape): return Pos(x,y,z)*shape
    def slab(x,y,z,w,d,h): return Pos(x,y,z+h/2)*Box(w,d,h)
    def rod(x,y,z,r,h): return Pos(x,y,z+h/2)*Cylinder(r,h)
    def wire(points,r):
        path=Spline(*points)
        return sweep(Plane(origin=path@0,z_dir=path%0)*Circle(r),path=path)
    lead_x=-34
    for x in (-38,38):
        for y in (-15,15):
            add('foot',rod(x,y,z0,4.6,foot),'rubber','feet',7)
    m3=[(x,y) for x in (-39,39) for y in (-11,11)]
    base=slab(0,0,bottom,91.1,42.4,plate)
    add('bottom-plate',base,'acrylic','bottom',6)
    for x,y in m3:
        add('m3-stud',Pos(x,y,shell+wall/2)*extrude(RegularPolygon(2.8,6),wall/2,both=True),'metal','m3-studs',6)
        add('m3-screw',rod(x,y,case,2.9,1.9),'metal','top',6)
    for x in (-14,14): add('foam-pad',slab(x,0,shell,12,12,4),'foam','pads',6)
    body=slab(0,1.5,shell+4,62,29,wall-8)
    add('speaker-body',body,'graphite','driver',6)
    def ring(r,d,y): return Pos(0,y,mid)*Rot(90,0,0)*Cylinder(r,d)
    add('speaker-rim',ring(21,6,-15.5)-ring(18.6,9,-15.5),'rubber','driver',6)
    add('speaker-surround',Pos(0,-17.4,mid)*Rot(90,0,0)*Torus(16.6,2.1),'rubber','driver',6)
    cone=Pos(0,-14.6,mid)*Rot(90,0,0)*Cone(6.5,15.2,5)-Pos(0,-15.4,mid)*Rot(90,0,0)*Cone(5.7,14.4,5)
    add('speaker-cone',cone,'slate','driver',6)
    add('speaker-cap',Pos(0,-14.4,mid)*scale(Sphere(6.6),(1,.55,1)),'ink','driver',6)
    # Tabbed walls inside, outer panels taped over them.
    def slots(shape,xs,ys,along):
        for u in xs:
            for h in ys: shape-=Pos(*((0,u,h) if along=='y' else (u,0,h)))*Box(*((200,6.5,2.4) if along=='y' else (9,200,2.4)))
        return shape
    rows=[mid+k*9 for k in (-2,-1,0,1,2)]
    # The voice node page (site/lib/models/assemblies/respeaker-voice-node.ts) loads these pieces as STL.
    cad=public.parent/'cad/seeed-respeaker-lite-xiao-esp32s3/case'
    cad.mkdir(exist_ok=True)
    def side(label,shape):
        add(label,shape,'acrylic',label,6)
        export_stl(shape,str(cad/(label+'.stl')))
    hole=Pos(0,0,mid)*Rot(90,0,0)*Cylinder(21.4,200)
    front=lambda y,t,w: Pos(0,y,mid)*Box(w,t,wall-.2)-hole
    side('wall-front',front(-18,2,82))
    side('panel-front',front(-20.2,2,91.1))
    for tag,y,w in (('wall',18,82),('panel',20.2,91.1)):
        side(tag+'-back',slots(Pos(0,y,mid)*Box(w,2,wall-.2),(-24,0,24),rows,'x'))
    for end,k in (('left',-1),('right',1)):
        for tag,x,w in (('wall',42.2,33.6),('panel',44.55,38.2)):
            side(tag+'-'+end,slots(Pos(k*x,0,mid)*Box(2,w,wall-.2),(-6.5,6.5),rows,'y'))
    lid_shape=slab(0,0,lid,91.1,42.4,plate)-slab(lead_x,0,lid-1,8,5,9)
    add('top-plate',lid_shape,'acrylic','top',6)
    # Small plate: the front-left and rear-right studs meet the two board holes.
    m2=[(-18.4,-14.34),(39.31,14.58),(-26.5,14.5),(38.6,-14.3)]
    for x in (-21,25): add('foam-block',slab(x,0,case,10,10,foam),'foam','blocks',7)
    carrier=fillet(slab(0,0,small_z,84,35,small).edges().filter_by(Axis.Z),2)-slab(lead_x,0,small_z-1,9,6,9)
    add('small-plate',carrier,'acrylic','small-plate',7)
    for x,y in m2:
        add('m2-stud',Pos(x,y,studs+stud/2)*extrude(RegularPolygon(2.1,6),stud/2,both=True),'metal','small-plate',7)
        add('m2-screw',rod(x,y,small_z-1.4,1.8,1.4),'metal','small-plate',7)
    # Microphones and buttons face up, XIAO and speaker socket face down. Usr and Mute sit at the front right.
    top=under+pcb
    loc=Pos(0,0,top)*Rot(0,0,180)*Rot(180,0,0)*Pos(-82.039,90.9535,0)
    for i,o in enumerate(board.children[0].children):
        if not o.solids(): continue
        color={212:'pcb',67:'metal',176:'cream',207:'cyan',209:'orange',206:'metal',208:'metal',210:'ink',211:'ink'}.get(i,'metal' if 'LEAD' in o.label else 'graphite' if 'R_' in o.label else 'sand' if 'C_' in o.label else 'rubber')
        add('board-'+str(i),loc*Compound([o]),color,'board',5,'supplier',.5)
    # XIAO ESP32S3, 21 x 17.8 mm, soldered under the carrier. Its pads line up with the two pin rows
    # beside MIC 2, and its USB-C port faces out of the short end. BOOT is on the rear side of the port.
    cx=31.5
    add('xiao',fillet(slab(cx,0,under-1.2,21,17.8,1.2).edges().filter_by(Axis.Z),1.6),'pcb','xiao',5)
    add('xiao-shield',fillet(slab(cx-1.4,0,under-3.1,12.4,11.2,1.9).edges().filter_by(Axis.Z),.6),'metal','xiao',5)
    port=Pos(cx+8.2,0,under-1.2-1.6)*Rot(0,90,0)*extrude(SlotOverall(8.9,3.2,rotation=90),3.7,both=True)
    port-=Pos(cx+11.4,0,under-1.2-1.6)*Rot(0,90,0)*extrude(SlotOverall(7.9,2.2,rotation=90),2.2,both=True)
    add('xiao-usb',port,'metal','xiao',5)
    for k,name in ((1,'xiao-boot'),(-1,'xiao-reset')):
        add(name,slab(cx+8.1,k*6.5,under-2.1,2.6,1.7,.9),'orange' if k>0 else 'cream','xiao',5)
    add('xiao-antenna-socket',rod(cx-8.9,-6.3,under-2.5,1.3,1.3),'brass','xiao',5)
    for i in range(7):
        for y in (-8.35,8.35): add('xiao-pad',slab(cx+2.54*(i-3),y,under-1.3,1.5,1.3,.3),'brass','xiao',5)
    # Two routes for the antenna: loose on the bench (steps 4 and 5) and resting on the small plate.
    u=(cx-8.9,-6.3,under-2.9)
    add('antenna-plug',rod(u[0],u[1],under-3.2,1.6,.7),'metal','antenna',5)
    add('antenna-lead',wire([u,(14,-8,studs+3),(4,-6,studs+1.1),(-1,-3,studs+1)],.55),'rubber','antenna-seated',8)
    add('antenna-strip',slab(-9,-2,studs+.05,20,7,.5),'pcb','antenna-seated',8)
    add('antenna-lead-loose',wire([u,(17,-13,under-4),(9,-23,top+.3),(3,-29,top+.6)],.55),'rubber','antenna-loose',5)
    add('antenna-strip-loose',slab(-6,-31,top+.05,20,7,.5),'pcb','antenna-loose',5)
    px=cx+10.4
    add('usb-plug',fillet((Pos(px+9,0,under-2.8)*Box(14,11,6)).edges(),1.6),'rubber','usb',5)
    add('usb-lead',wire([(px+15.5,0,under-2.8),(px+26,1,under-4),(px+38,7,under-7),(px+48,18,under-8)],1.8),'rubber','usb',5)
    # Speaker lead: up through both slots, ending in the keyed plug under the board.
    for k,col in ((-1,'orange'),(1,'ink')):
        add('speaker-lead',wire([(lead_x,k*1.1,lid-2),(lead_x-.6,k*1.1,case+4),(lead_x,k*1.1,studs),(lead_x-1,k*1.1,under-8)],.55),col,'lead',6)
    add('speaker-plug',slab(-35.6,0,under-9.2,5.6,6.6,3.4),'cream','lead',6)
    for x,y in m2[:2]:
        add('board-screw',rod(x,y,top,1.9,1.4),'metal','screws',9)
    save('voice','voice-assistant',board,'The v1.1 board comes from Seeed STEP. The case, plates, studs and foam follow the order and the 88.4 mm height of Seeed\'s enclosure drawing, but their other sizes are estimates. The XIAO sits under the board at its published outline. The antenna and cable routes are illustrative. The plinth is the printable solid. Wiring, fastener fit, actual weight and acoustic response require a bench check.')

def camera():
    doc=source('wave')
    assert len(doc.children)==33
    for i,o in enumerate(doc.children):
        role='tilt' if i in (2,4,5,6) else 'pan' if i in (1,3) else 'base'
        color='brass' if i in range(18,22) or i>=24 and i<=31 else {
            0:'rubber',1:'rubber',2:'ink',3:'slate',4:'slate',5:'cream',6:'graphite',7:'ink',
            12:'metal',13:'graphite',14:'ink',15:'rubber',16:'cyan',17:'rubber',22:'board',23:'green',32:'rubber'
        }.get(i,'metal')
        stage=5 if role=='tilt' else 4 if role=='pan' else 6 if i in (22,23,16,17,15) else 3
        if i in (2,5,22,23):
            for j,c in enumerate(o.children):
                if not c.solids(): continue
                col= ('lens' if j else 'board') if i==2 else ('cream' if j else 'metal') if i==5 else color if 'pcb' in c.label.lower() or c.bounding_box().size.X>50 else 'metal' if any(t in c.label.lower() for t in ['usb','rj45','ethernet','jack','hdmi']) else 'rubber'
                add(f'pt-{i}-{j}', Pos(0,0,80.18)*o.location*Compound([c]),col,role,stage,'supplier')
        else:
            add(f'pt-{i}',Pos(0,0,80.18)*Compound([o]),color,role,stage,'supplier')
    add('print-tower',Pos(-126,-46,0)*tower(),'orange','tower',2,'print')
    add('print-target',Pos(-126,-46,114.2)*slab(40,40,40),'blue','target',2,'print')
    save('wave','tracking-camera',doc,'PT v6.step, internal PT v5 label. The 33 top-level components are tessellated for viewing. The pan and tilt groupings and pivot positions approximate motion. Printed stand and target are independent. Two driver-board faces (each 0.178 mm²) could not be tessellated. No cable or vision model.')

if __name__=='__main__':
    if 'wave-only' not in sys.argv: speaker()
    if 'voice-only' not in sys.argv: camera()
