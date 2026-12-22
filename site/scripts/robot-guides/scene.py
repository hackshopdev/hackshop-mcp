"""Tessellate supplier CAD and add our parts. Usage: python scene.py /path/to/references.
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
def add(label,shape,color,group,stage,role='illustration'):
    from OCP.BRepMesh import BRepMesh_IncrementalMesh
    from OCP.BRep import BRep_Tool
    from OCP.TopLoc import TopLoc_Location
    from OCP.TopAbs import TopAbs_REVERSED
    verts,faces=[],[]
    BRepMesh_IncrementalMesh(shape.wrapped, .035, False, .30, True)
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
    # Acrylic shell with front grille, feet, vent slots and a speaker. Illustrative except board and print.
    for x in (-36,36):
        for y in (-14,14):
            add('bumper',Pos(x,y,5.2)*Cylinder(3.6,2.4),'rubber','speaker',3)
    add('lower-plate',Pos(0,0,7.9)*Box(91.1,42.4,3),'graphite','speaker',3)
    for x in [-44.05,44.05]:
        panel=Pos(x,0,37)*Box(3,36.4,55.2)
        for h in range(19,58,6): panel-=Pos(x,0,h)*Box(5,23,2.3)
        add('side-vent',panel,'graphite','speaker',3)
    add('back',Pos(0,19.7,37)*Box(91.1,3,55.2),'graphite','speaker',3)
    front=Pos(0,-19.7,37)*Box(91.1,3,55.2)-Pos(0,-19.7,37)*Rot(90,0,0)*Cylinder(20,5)
    add('face',front,'ink','speaker',3)
    for i,(r,d,y,col) in enumerate([(21,3,-16,'metal'),(19.7,3,-17,'rubber'),(17,3,-17.5,'slate'),(15,3,-17.8,'ink'),(8,3,-18,'graphite')]):
        add('speaker-rim'+str(i),Pos(0,y,37)*Rot(90,0,0)*Cylinder(r,d),col,'speaker',3)
    for h in [-1,1]:
        add('driver-ring',Pos(0,-19.6,37)*Rot(90,0,0)*Torus(16.1+h*2.5,1.2),'rubber','speaker',3)
    add('speaker-cone',Pos(0,-19,37)*Sphere(7.1).scale((1,.4,1)),'ink','speaker',3)
    for x in [-35,35]:
        for h in [17,57]:
            add('screw',Pos(x,-21.3,h)*Rot(90,0,0)*Cylinder(1.65,.5),'metal','speaker',3)
    add('deck',Pos(0,0,66.1)*Box(91.1,42.4,3),'graphite','speaker',4)
    # Two studs meet the board's holes. The other two only hold it level.
    holes=[(-18.5,-14.4),(39.3,14.5)]
    for x,y in holes+[(-24.9,14.5),(39.3,-14.4)]:
        add('spacer',Pos(x,y,74.6)*Cylinder(1.75,14),'brass','spacers',4)
    # Flip so microphones and buttons face up, speaker socket on the left as in Seeed's enclosure drawing.
    loc=Rot(0,0,180)*Pos(0,0,83.2)*Rot(180,0,0)*Pos(-82.039,90.9535,0)
    for i,o in enumerate(board.children[0].children):
        if not o.solids(): continue
        color={212:'board',67:'metal',176:'cream',207:'cyan',209:'orange',206:'metal',208:'metal',210:'brass',211:'brass'}.get(i,'metal' if 'LEAD' in o.label else 'graphite' if 'R_' in o.label else 'sand' if 'C_' in o.label else 'rubber')
        add('board-'+str(i),loc*Compound([o]),color,'board',5,'supplier')
    # The XIAO is soldered to the underside, on the CAD's empty 21 x 17.8 mm patch, USB-C out of the right end.
    add('controller',Pos(31.36,-1.16,81.05)*Box(20.96,17.78,1.2),'ink','controller',6)
    add('controller-shield',Pos(28.9,-1.16,79.45)*Box(12,12,2),'metal','controller',6)
    add('data-port',Pos(39.54,-1.16,78.85)*Box(7.4,9,3.2),'metal','controller',6)
    add('boot',Pos(40.2,5.5,80)*Box(1.8,2.6,.9),'cream','controller',6)
    add('reset',Pos(40.2,-7.82,80)*Box(1.8,2.6,.9),'cream','controller',6)
    add('antenna-socket',Pos(22.7,-7.4,79.85)*Cylinder(1.3,1.2),'brass','controller',6)
    for i in range(7):
        for y in [-9.55,7.23]:
            add('pin',Pos(31.36+2.54*(i-3),y,80.45)*Box(1.25,1,.3),'brass','controller',6)
    for x,y in holes:
        add('screw-head',Pos(x,y,83.69)*Cylinder(1.7,1),'metal','board',5)
    save('voice','voice-assistant',board,'The v1.1 board comes from Seeed STEP. The XIAO, speaker stack, feet and spacers illustrate placement. The plinth is the printable solid. Wiring, fastener fit, actual weight and acoustic response require a bench check.')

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
    camera()
