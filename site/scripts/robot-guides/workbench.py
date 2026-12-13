"""Hackshop · workbench light study. Blender 5.3. Run from a copy of the original guide .blend before relighting.
blender -b <scene.blend> -P light-study.py -- <project-slug> <output-folder> <width> <samples> [detail]
The output contains imagery only. The original scene and all fabrication files are read-only inputs.
"""
import bpy, sys, os, math, random
from mathutils import Vector, Euler
from math import sin,cos,pi,sqrt
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
name,out,w,spp=args[:4]
out=Path(out); w=int(w); spp=int(spp)
detail='detail' in args
arm=name=='twin-arm-table'; camkit=name=='tracking-camera'; voice=name=='voice-assistant'; rover=name=='camera-rover'
scan=name=='3d-scanner'; plant=name=='plant-caretaker'
random.seed(63)
sc=bpy.context.scene
def place(x,y,z):
    return Vector((x,y,z))*.001
def rgb(s):
    if type(s)!=str: return s
    return tuple(((x/255+.055)/1.055)**2.4 for x in bytes.fromhex(s))+(1,)
def orient(ob,target):
    ob.rotation_euler=(target-ob.location).to_track_quat('-Z','Y').to_euler()
models=[]
for ob in list(sc.objects):
    if ob.type in ('CAMERA','LIGHT') or (ob.type=='MESH' and max(ob.dimensions)>2900):
        bpy.data.objects.remove(ob,do_unlink=True)
    else:models.append(ob)
root=bpy.data.objects.new('Millimeter assembly',None)
sc.collection.objects.link(root)
for ob in models:
    if not ob.parent: ob.parent=root
root.scale=(.001,)*3
floor=-130 if arm else 0
sc.unit_settings.scale_length=1
sc.unit_settings.length_unit='METERS'
sc.render.engine='CYCLES';sc.cycles.samples=spp;sc.cycles.use_denoising=True
sc.cycles.max_bounces=6;sc.cycles.diffuse_bounces=3;sc.cycles.glossy_bounces=3;sc.cycles.transparent_max_bounces=5
sc.cycles.sample_clamp_indirect=6;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.022
sc.render.resolution_percentage=100
sc.render.resolution_x=w;sc.render.resolution_y=round(w*9/16)
sc.render.film_transparent=False;sc.render.use_compositing=False
sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=97
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=-1.08;sc.view_settings.gamma=1
sc.world=bpy.data.worlds.new('Daylight');sc.world.use_nodes=True
sky=sc.world.node_tree.nodes.get('Background');sky.inputs['Color'].default_value=rgb('cbdaf1');sky.inputs['Strength'].default_value=.18
coords=bpy.data.objects.new('Texture referent',None);sc.collection.objects.link(coords)
def mat(n,c,rough=.45,metal=0,coat=0):
    m=bpy.data.materials.new(n);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=rgb(c);p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal;p.inputs['Coat Weight'].default_value=coat
    return m
def tex(m,typ):
    return m.node_tree.nodes.new('ShaderNode'+typ)
def link(m,a,b):m.node_tree.links.new(a,b)
def mapping(m,scale=(1,1,1)):
    t=tex(m,'TexCoord');t.object=coords
    a=tex(m,'VectorMath');a.operation='MULTIPLY';a.inputs[1].default_value=scale
    link(m,t.outputs['Object'],a.inputs[0]);return a.outputs[0]
def noise(m,frequency,scale=(1,1,1),detail=3,warp=.16):
    t=tex(m,'TexNoise')
    t.inputs['Scale'].default_value=frequency;t.inputs['Detail'].default_value=detail
    t.inputs['Distortion'].default_value=warp
    link(m,mapping(m,scale),t.inputs['Vector']);return t.outputs['Fac']
def ramp(m,v,stops):
    q=tex(m,'ValToRGB')
    q.color_ramp.elements.remove(q.color_ramp.elements[-1])
    for i,(loc,col) in enumerate(stops):
        el=q.color_ramp.elements.new(loc) if i else q.color_ramp.elements[0];el.position=loc;el.color=rgb(col)
    link(m,v,q.inputs['Fac']);return q.outputs['Color']
def bumpy(m,v,amp,depth):
    a=tex(m,'Bump');a.inputs['Strength'].default_value=amp;a.inputs['Distance'].default_value=depth
    link(m,v,a.inputs['Height']);link(m,a.outputs['Normal'],m.node_tree.nodes.get('Principled BSDF').inputs['Normal'])
def grain(m,freq=5100,amp=.21,d=.000051):
    bumpy(m,noise(m,freq,detail=2,warp=0),amp,d)
def wood(label,tones,scale=1):
    m=mat(label,tones[2],.42,0,.13)
    long=noise(m,scale*4.6,(1.2,15,23),5,.24)
    small=noise(m,scale*17.9,(3.2,41,57),4,.18)
    v=tex(m,'MixRGB');v.inputs['Fac'].default_value=.42;link(m,long,v.inputs[1]);link(m,small,v.inputs[2])
    col=ramp(m,v.outputs[0],list(zip([.12,.30,.43,.55,.68,.8],tones)))
    p=m.node_tree.nodes.get('Principled BSDF');link(m,col,p.inputs['Base Color'])
    bumpy(m,small,.49,.00022)
    return m
def lines(m):
    texco=mapping(m)
    z=tex(m,'SeparateXYZ');link(m,texco,z.inputs[0])
    freq=tex(m,'Math');freq.operation='MULTIPLY';freq.inputs[1].default_value=2*pi/.0002
    link(m,z.outputs['Z'],freq.inputs[0])
    a=tex(m,'Math');a.operation='SINE';link(m,freq.outputs[0],a.inputs[0])
    bumpy(m,a.outputs[0],.46,.000046)
def update(m,c=None,r=.4,mx=.02,coat=.05):
    if not m or not m.node_tree:return
    p=m.node_tree.nodes.get('Principled BSDF')
    if not p:return
    if c:p.inputs['Base Color'].default_value=rgb(c)
    p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=mx;p.inputs['Coat Weight'].default_value=coat
for m in list(bpy.data.materials):
    if not m.node_tree or not m.node_tree.nodes.get('Principled BSDF'):continue
    k=m.name
    if k in ('orange','Tangerine','Signal orange','Cobalt','blue'):
        update(m,'1648c9' if k in ('Cobalt','blue') else 'ff5c13',.42,.015,.1)
        lines(m)
    elif k in ('Steel','metal','brass','Turned edge','Chamfer'):
        update(m,'edb85e' if k=='brass' else 'c5c9ca',.26,.85,.05);grain(m,3600,.14)
    elif k in ('Carbon','Motor','ink','slate','graphite','Textured ABS'):
        update(m,{'Motor':'282c32','slate':'526275','ink':'23292f','graphite':'353a41'}.get(k,'1b2027'),.37 if k!='Motor' else .49,.27 if k=='slate' or camkit else .06)
        grain(m,4600,.27,.00009)
    elif k in ('Ceramic','Frost','Worktop','Shell'):
        update(m,'dad4c5' if k=='Worktop' else 'eeeeec',.48,.01,.08);grain(m,2100,.41,.00011)
    elif k in ('lens','Optics','Smoked lens','OLED','Phone glass'):
        update(m,'0e202c' if k=='lens' else None,.095,.14,.46)
    elif k in ('board','green','Phone back'):
        update(m,'134f40' if k=='board' else None,.32,.09,.16);grain(m)
    elif k in ('rubber','Rubber','Tire'):
        update(m,'11151b',.62,0);grain(m,4000,.25)
# Low-contrast finish variation on the enclosure and anodized components.
for m in list(bpy.data.materials):
    if m.name not in ('Motor','ink','slate','graphite','Textured ABS','lens','metal','Ceramic','Steel','Smoked lens','orange','Tangerine','Cobalt','blue','Shell','Phone glass'):continue
    p=m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
    if not p:continue
    val=p.inputs['Roughness'].default_value
    var=noise(m,146,(1.6,1,1),4,.17)
    stops=[(.18,(val*.72,)*3+(1,)),(.84,(val*1.24,)*3+(1,))]
    link(m,ramp(m,var,stops),p.inputs['Roughness'])
# Use a surface treatment for the CAD lens, which is supplied as a single shape.
if camkit:
    m=bpy.data.materials.get('lens')
    if m:
        p=m.node_tree.nodes.get('Principled BSDF')
        offset=tex(m,'VectorMath');offset.operation='SUBTRACT'
        offset.inputs[1].default_value=(-.000791,-.0564,.13829)
        link(m,mapping(m),offset.inputs[0])
        mul=tex(m,'VectorMath');mul.operation='MULTIPLY';mul.inputs[1].default_value=(142.85,0,142.85)
        link(m,offset.outputs[0],mul.inputs[0])
        mag=tex(m,'VectorMath');mag.operation='LENGTH';link(m,mul.outputs[0],mag.inputs[0])
        lensColor=ramp(m,mag.outputs['Value'],[(0,'06131d'),(.30,'06131d'),(.38,'274959'),(.405,'061425'),(.51,'12202e'),(.525,'193843'),(.54,'03050b'),(.62,'061322'),(.64,'555f5f'),(.68,'202225'),(.79,'1e2122'),(.82,'0c0d0e'),(.95,'242324')])
        link(m,lensColor,p.inputs['Base Color'])
        haze=ramp(m,mag.outputs['Value'],[(.12,(.055,)*3+(1,)),(.56,(.095,)*3+(1,)),(.64,(.38,)*3+(1,))])
        link(m,haze,p.inputs['Roughness'])
        p.inputs['Coat Weight'].default_value=.15
        p.inputs['Metallic'].default_value=.38
if voice:
    # Soften the low-poly driver cap and lip without changing the spacers or fit.
    for o in models:
        if o.name.startswith(('speaker-cone','driver-ring')):
            for f in o.data.polygons: f.use_smooth=True
# Keep the assembly transforms. Add only material and edge finishing in this unsaved scene.
for o in models:
    if o.type!='MESH':continue
    if o.name.startswith('pt-') and o.name not in ('pt-22','pt-23') and not o.name.startswith(('pt-22-','pt-23-')):
        e=o.modifiers.new('Fine edge','BEVEL'); e.segments=2;e.width=.11;e.limit_method='ANGLE';e.angle_limit=.75;e.harden_normals=True
walnut=wood('Waxed oak',['4f3527','684432','79523a','a07955','b69070','dcbd96'])
maple=wood('Pale maple',['997249','b78956','c4a178','c9ae89','dac29f','edd2a8'],1.12)
for o in models:
    if o.type!='MESH':continue
    for slot in o.material_slots:
        if slot.material and slot.material.name=='Birch':slot.material=maple
char=mat('Blackened brass','272924',.38,.4);rub=mat('Rubber trim','141816',.68)
brushed=mat('Steel','b8b8ae',.27,.76);gold=mat('Aged brass','d39d4b',.32,.65)
chalk=mat('Eggshell','e2e1d7',.76); white=mat('Paper','f6ecd7',.65)
ink=mat('Indigo cover','233744',.81);grain(ink,2100,.48,.00015)
slate=mat('Night green','31443e',.48);apricot=mat('Persimmon','d95a2c',.39)
stone=mat('Salt glaze','d1c7af',.46);grain(stone,1400,.39,.00024)
def objfinish(ob,m,bevel=0):
    if m:ob.data.materials.append(m)
    if bevel:
        a=ob.modifiers.new('Roundover','BEVEL');a.width=bevel*.001;a.segments=3;a.limit_method='ANGLE';a.harden_normals=True
        n=ob.modifiers.new('Normals','WEIGHTED_NORMAL')
    return ob
def box(c,d,m,b=0,angle=0,tilt=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=place(*c));ob=bpy.context.object
    ob.data.transform(__import__('mathutils').Matrix.Diagonal((*[i*.001 for i in d],1)))
    ob.rotation_euler=tilt or (0,0,angle)
    return objfinish(ob,m,b)
def cyl(c,r,h,m,b=0,rot=(0,0,0),n=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r*.001,depth=h*.001,location=place(*c),rotation=rot)
    return objfinish(bpy.context.object,m,b)
def pipe(pts,rad,m):
    cu=bpy.data.curves.new('Cable','CURVE');cu.dimensions='3D';cu.resolution_u=12;cu.bevel_depth=rad*.001;cu.bevel_resolution=4
    spline=cu.splines.new('BEZIER');spline.bezier_points.add(len(pts)-1)
    for pt,k in zip(spline.bezier_points,pts):
        pt.co=place(*k);pt.handle_left_type=pt.handle_right_type='AUTO'
    ob=bpy.data.objects.new('Line',cu);sc.collection.objects.link(ob);cu.materials.append(m);return ob
def glow(c,strength):
    m=mat('Softbox',c)
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=rgb(c);p.inputs['Emission Strength'].default_value=strength
    return m
def area(pt,target,energy,color,sizex,sizey):
    a=bpy.data.lights.new('Soft light','AREA');a.energy=energy;a.color=rgb(color)[:3];a.shape='RECTANGLE'
    a.size=sizex*.001;a.size_y=sizey*.001
    o=bpy.data.objects.new('Light',a);sc.collection.objects.link(o);o.location=place(*pt);orient(o,place(*target));return o
def leafpot(x,y,z,scale=1):
    green=[mat('Chlorophyll',c,.46) for c in ('264128','466334','334728','57703a','162e1c')]
    s=scale
    cyl((x,y,z+59*s),68*s,118*s,stone,5*s)
    cyl((x,y,z+118*s),60*s,2*s,char)
    for i in range(26):
        a=random.random()*6.28;h=random.uniform(70,275)*s
        d=random.uniform(64,173)*s
        verts=[];faces=[]
        for k in range(13):
            t=k/12;W=math.sin(pi*t)**.73*random.uniform(18,24)*s
            ax=x+d*math.cos(a)*t;ay=y+d*math.sin(a)*t
            az=z+114*s+h*t+69*s*math.sin(t*pi)
            for j in (-1,0,1):
                verts.append(tuple(place(ax-j*W*sin(a),ay+j*W*cos(a),az-abs(j)*W*.4)))
            if k:
                j=k*3
                faces.extend([(j-3,j-2,j+1,j),(j-2,j-1,j+2,j+1)])
        mesh=bpy.data.meshes.new('Foliage');mesh.from_pydata(verts,[],faces)
        o=bpy.data.objects.new('Foliage',mesh);sc.collection.objects.link(o);mesh.materials.append(random.choice(green))
def notebook(x,y,angle,size):
    def point(u,v,z):
        return (x+size*(u*cos(angle)-v*sin(angle)),y+size*(v*cos(angle)+u*sin(angle)),floor+size*z)
    for z,W,H,D,col in [(1.1,147,209,2.2,ink),(10,143,205,15.6,white),(19,147,209,2.4,ink)]:
        box(point(0,0,z),(W*size,H*size,D*size),col,1.05*size,angle)
    box(point(-72,0,10),(5*size,209*size,19*size),ink,1.9*size,angle)
    box(point(49,0,20.7),(7*size,209*size,.95*size),rub,.28*size,angle)
    box(point(49,-104.6,10.4),(7*size,1.1*size,20*size),rub,.3*size,angle)
    for z in (4.5,6,10.5,11.5,16):
        box(point(0,-102.5,z),(140*size,.13*size,.19*size),maple,0,angle)
    # Mechanical pencil with a metal nose.
    r=(pi/2,0,angle)
    for v,R,L,m in [(17,4.2,103,apricot),(-46,4.25,23,brushed),(-61,2.9,7,brushed),(-66,1.1,4,char),(74,4.1,10,brushed),(81,3,4.5,apricot)]:
        cyl(point(-32,v,24.5),R*size,L*size,m,.27*size,r,24)
    for v in range(-53,-37,3):
        cyl(point(-32,v,24.5),4.3*size,.65*size,char,0,r,24)
    box(point(-32,53,29.2),(2.7*size,38*size,.8*size),brushed,.33*size,angle)
# An oak workbench in a small electronics studio.
box((0,-145,floor-23),(3400,1500,46),walnut,4)
if rover:
    for y in range(-650,600,146):box((0,y,floor-.05),(3300,.58,.15),char)
wall=mat('Mineral wall','939487',.86);grain(wall,350,.24,.0008)
box((0,930,540),(4200,60,2270),wall)
box((0,770,floor+21),(3300,300,65),maple,3)
box((0,765,floor+488),(3300,260,34),walnut,3)
lit=glow('e6f3ff',3.8)
strip=glow('ffcf81',6)
box((-873,605,534),(1070,12,1210),lit)
for x in (-1410,-1050,-700,-344):box((x,589,536),(32,39,1230),chalk,3)
for z in (28,618):box((-880,590,z),(1100,43,25),chalk,2)
box((0,650,floor+463),(1800,22,10),strip,2)
for k in range(3):
    y=780;x=-84+465*k
    box((x,y,floor+232),(451,248,350),slate,5)
    for i in range(4):
        for j in range(2):
            u=x-109+j*218;z=floor+106+84*i
            box((u,650,z),(212,19,79),char,3)
            box((u,636,z),(77,7,29),char,2)
            box((u,632,z+3),(68,2,15),stone,1)
            for j2 in range(5): box((u-24+j2*8,630,z+2),(3+j2*.4,1,5),rub)
            box((u,625,z-13),(80,23,4),char,1.4)
for x in (-260,110,395):
    box((x,731,floor+670),(272,211,269),stone,20)
    box((x,620,floor+671),(76,8,21),char,6)
leafpot(-711 if arm else -495 if camkit else -349 if not voice else -500,464,floor,1.13 if arm else .86)
notebook(598 if arm else 305 if rover or plant or scan else 192 if camkit else 136,165 if arm else 80 if rover else 59 if camkit else 79,-.32,.96 if arm else .84 if rover else .64)
# Meters outside the subject's envelope.
xx=456 if scan else 220 if plant else 542 if arm else 280 if rover else 115 if camkit else 100
yy=374 if arm else 325 if rover else 318
cyl((xx,yy,floor+60),45,120,stone,5)
cyl((xx,yy,floor+119.8),40.7,1.0,rub)
for i in range(12):
    a=random.uniform(-.21,.19);b=random.uniform(-.17,.17)
    h=random.uniform(150,226)
    cyl((xx+random.uniform(-20,20),yy+random.uniform(-21,21),floor+h*.59),random.uniform(3,7),h,random.choice([brushed,slate,apricot,maple,ink,rub]),1,(a,b,0),12)
# Soft-edged mullion shadows from the window, out of camera.
for i,edge in enumerate((-560,-438,312,594)):
    ob=box((-1510,edge+420,1170),(42,32 if i!=0 else 106,2860),char)
    ob.visible_camera=False
for z in (864,1639):
    ob=box((-1510,310,z),(55,2450,78),char)
    ob.visible_camera=False
# Dark flags to keep contrast in the glossy edges.
flag=box((1020,22,441),(16,1100,910),rub)
flag.visible_camera=False
area((510,20,320),(0,0,50),3.4,'e6f4ff',90,638)
# Directional window and soft bounce sources.
area((-615,-115,535),(0,0,50),8,'e0f1ff',610,720)
area((315,405,550),(0,0,55),8,'fff1d8',360,155)
area((480,-530,335),(0,0,55),3,'ccdfff',390,380)
area((-80,-550,86),(0,0,70),2.1,'f7fcff',360,340)
area((-305,-260,225),(0,0,75),2.9 if voice or camkit else 1.05,'d5e6ff',96,320)
area((150,542,floor+417),(150,576,floor+220),2.4,'ffbb79',840,75)
sun=bpy.data.lights.new('Morning','SUN');sun.energy=7.65;sun.angle=.044;sun.color=rgb('ffebcf')[:3]
so=bpy.data.objects.new('Morning',sun);sc.collection.objects.link(so);so.location=place(-1090,285,907);orient(so,place(0,0,0))
if scan:
    target=(1,0,109);direction=(-.42,-1,.31);width=551;f=64;aperture=7
elif plant:
    target=(0,0,119);direction=(.26,-1,.45);width=635;f=61;aperture=7.5
elif arm:
    target=(0,-20,52);direction=(.21,-1,.42);width=1060;f=59;aperture=2.4
elif camkit:
    target=(-58,-11,74);direction=(.40,-1,.29);width=414;f=65;aperture=6.0
elif voice:
    target=(0,-6,41);direction=(.595,-1,.42);width=267;f=64;aperture=9.5
else:
    target=(0,0,63);direction=(.67,-1,.45);width=562;f=59;aperture=5.5
if detail:
    if scan:target=(34,0,164);direction=(-.84,-1,.43);width=216;f=79;aperture=12
    if plant:target=(0,-25,164);direction=(.35,-1,.5);width=284;f=82;aperture=11
    if arm: target=(-135,-61,82);direction=(.61,-1,.21);width=342;f=84;aperture=6.3
    if camkit: target=(0,-31,125);direction=(.59,-1,.19);width=180;f=78;aperture=8.8
    if voice:target=(0,-2,71);direction=(.49,-1,.72);width=155;f=76;aperture=9
    if rover:target=(0,0,115);direction=(.92,-.53,.51);width=296;f=78;aperture=8.3
camera=bpy.data.cameras.new('Optics')
ob=bpy.data.objects.new('Workbench camera',camera);sc.collection.objects.link(ob);sc.camera=ob
camera.lens=f;camera.sensor_width=36;camera.clip_start=.005;camera.clip_end=50
camera.dof.use_dof=True;camera.dof.aperture_fstop=aperture;camera.dof.aperture_blades=9
distance=width*f/36*.001
ob.location=place(*target)+Vector(direction).normalized()*distance
orient(ob,place(*target))
camera.dof.focus_distance=distance-((.018 if camkit else .005 if voice else .012 if arm else .013) if detail else (.032 if camkit else .011 if voice else .057 if arm else .043))
sc.render.filepath=str(out/(name+('-detail' if detail else '')+'.jpg'))
if 'cuda' in args:
    settings=bpy.context.preferences.addons['cycles'].preferences
    settings.compute_device_type='CUDA'
    settings.get_devices()
    assert any(d.type=='CUDA' for d in settings.devices)
    for d in settings.devices:
        d.use=d.type=='CUDA'
        if d.use:print('GPU',d.name)
    sc.cycles.device='GPU'
bpy.ops.render.render(write_still=True)
