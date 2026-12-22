"""Blender 5.3. Run after scene.py with blender -b -t 4 -P studio.py -- references
Add scene-only to save the voice assistant's .blend without rendering any picture."""
from pathlib import Path
from mathutils import Vector
import bpy, gzip, json, sys, math
data=Path(sys.argv[-1])
still='scene-only' not in sys.argv
pub=Path(__file__).resolve().parents[2]/'public/robot-guides'
palette={'orange':'f65713','ink':'293238','graphite':'404950','rubber':'161b22','metal':'b5c4cc','slate':'61778b','brass':'df9f48','lens':'12263e','green':'3d9872','board':'134b49','cream':'f6f3e8','sand':'c4ac91','blue':'105ad8','cyan':'30bfc5','acrylic':'1c2125','foam':'4a5257','pcb':'2a2320','floor':'edf0ec'}
palette.update(soil='473128',bark='7e502e',glass='c0dee0',water='52b5d9',moss='5f913b',fern='2c6529',lime='95b94b')
def mat(col):
    if col in bpy.data.materials: return bpy.data.materials[col]
    m=bpy.data.materials.new(col)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=tuple((int(palette[col][i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    p.inputs['Metallic'].default_value=.75 if col in ('metal','slate','brass','graphite','lens') else .1
    p.inputs['Roughness'].default_value=.13 if col=='lens' else .39
    if col in ('glass','water'):
        p.inputs['Transmission Weight'].default_value=.8 if col=='glass' else .44
        p.inputs['Roughness'].default_value=.11
        p.inputs['IOR'].default_value=1.46 if col=='glass' else 1.333
    return m

def face(o,pt):
    o.rotation_euler=(Vector(pt)-o.location).to_track_quat('-Z','Y').to_euler()

def setup():
    global scene,cam
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene.unit_settings.scale_length=.001
    scene.render.engine='CYCLES'
    scene.cycles.samples=6
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=4
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='JPEG'
    scene.render.image_settings.quality=93
    scene.world=bpy.data.worlds.new('Studio')
    scene.world.color=(.61,.65,.72)
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    bpy.ops.mesh.primitive_plane_add(size=6000,location=(0,0,-.08))
    bpy.context.object.data.materials.append(mat('floor'))
    for i,(x,y,z,size,energy) in enumerate([(-250,-210,410,260,3100000),(160,160,250,180,2070000),(330,-210,250,170,1740000)]):
        bpy.ops.object.light_add(type='AREA',location=(x,y,z))
        a=bpy.context.object
        a.data.energy=energy
        a.data.shape='DISK'
        a.data.size=size
        if i==0:a.data.color=(1,.91,.81)
        if i==1:a.data.color=(.75,.88,1)
        face(a,(0,0,48))
    bpy.ops.object.camera_add()
    cam=scene.camera=bpy.context.object
    cam.data.type='ORTHO'
    cam.data.clip_end=3000

def shot(folder,name,focus,direction,width,res=1100):
    cam.location=Vector(focus)+Vector(direction).normalized()*800
    face(cam,focus)
    cam.data.ortho_scale=width
    scene.render.resolution_x=res
    scene.render.resolution_y=round(res*9/16)
    scene.render.filepath=str(folder/(name+'.jpg'))
    if still:bpy.ops.render.render(write_still=True)

def model(slug,poses):
    setup()
    folder=pub/slug
    groups={}
    with gzip.open(data/(slug+'.mesh.gz'),'rt') as f:
        for name,col,group,stage,role,verts,tris in json.load(f):
            if group not in groups:
                node=bpy.data.collections.new(group)
                groups[group]=node
                scene.collection.children.link(node)
            mesh=bpy.data.meshes.new(name)
            mesh.from_pydata(verts,[],tris)
            mesh.update()
            mesh.materials.append(mat(col))
            obj=bpy.data.objects.new(name,mesh)
            groups[group].objects.link(obj)
            obj['source']=role
            obj['assembly_step']=stage
            if role in ('illustration','print'):
                bevel=obj.modifiers.new('Edge finish','BEVEL')
                bevel.width=.24
                bevel.segments=3
                bevel.limit_method='ANGLE'
    for i,(name,focus,direc,width,show) in enumerate(poses):
        for key,node in groups.items():node.hide_render=node.hide_viewport=bool(show and key not in show)
        shot(folder,name,focus,direc,width,1440 if not i else 960)
        if not i:
            scene.render.filepath='//studio.jpg'
            bpy.ops.wm.save_as_mainfile(filepath=str(data/(slug+'.blend')),compress=True)

field='field' in sys.argv
if field:
    model('3d-scanner',[
        ('assembly',(2,0,116),(-50,-125,46),470,None),
        ('carrier',(0,0,115),(-50,-115,35),451,['base','rotor']),
        ('motors',(19,0,76),(10,-109,68),253,['base','drive','rotor']),
        ('drivers',(7,-33,33),(-20,-105,23),165,['base','pi']),
        ('eye',(85,0,164),(-100,-60,35),168,['rotor','optics']),
        ('plates',(7,0,42),(65,-127,42),219,['base','pi','case']),
        ('filter',(82,0,164),(-100,-62,17),170,['optics','filter','rotor']),
        ('subject',(0,0,158),(-40,-109,51),124,['gauge','platter'])])
    model('plant-caretaker',[
        ('assembly',(0,0,118),(24,-125,62),565,None),
        ('station',(0,0,81),(24,-129,58),489,['pot','reservoir','dock']),
        ('probe',(40,-20,144),(56,-127,32),414,['probe']),
        ('core',(116,-25,19),(15,-37,91),157,['controller','dock']),
        ('grove',(71,-22,94),(43,-135,31),352,['controller','dock','cable','probe']),
        ('tube',(-28,-25,147),(14,-137,57),212,['fork','hoses','pot']),
        ('inlet',(-95,-7,70),(-12,-65,95),227,['reservoir','hoses']),
        ('nozzle',(-20,-20,140),(-30,-139,46),163,['pot','fork','hoses'])])
elif 'prints' not in sys.argv:
    # The loose antenna and the USB cable belong to the bench steps of the viewer only.
    shell=['bottom','m3-studs','pads','driver','top','lead']+[k+'-'+s for k in ('wall','panel') for s in ('front','back','left','right')]
    seated=['small-plate','board','xiao','antenna','antenna-seated','screws']
    whole=shell+['feet','blocks','plinth']+seated
    model('voice-assistant',[
        ('poster',(0,0,41),(55,-122,60),246,whole),
        ('tray',(0,0,4),(20,-110,167),187,['plinth']),
        ('speaker',(0,0,35),(-50,-115,46),180,shell+['feet','blocks','small-plate']),
        ('board',(0,0,82),(17,-40,103),125,seated),
        ('ports',(0,0,65),(120,54,66),186,whole),
        ('level',(0,0,44),(26,-115,19),215,whole)])
    if still:model('tracking-camera',[
        ('poster',(-55,-12,81),(62,-134,56),383,None),
        ('prints',(-126,-46,77),(78,-135,60),319,['tower','target']),
        ('lower',(0,0,40),(-133,100,64),200,['base']),
        ('drive',(0,0,89),(90,-115,46),253,['base','pan']),
        ('optic',(0,-26,132),(-67,-130,42),161,['tilt','pan']),
        ('wire',(0,0,66),(-100,160,57),270,['base','pan','tilt'])])
for folder in sorted(pub.iterdir()) if still else []:
    if (folder.name in ('plant-caretaker','3d-scanner')) != field:continue
    if not (folder/'print.json').exists():continue
    for part in json.loads((folder/'print.json').read_text())['parts']:
        setup()
        bpy.ops.wm.stl_import(filepath=str(folder/(part['id']+'.stl')))
        obj=bpy.context.object
        obj.data.materials.append(mat('blue' if part['id'] in ('target','block') else 'orange'))
        bevel=obj.modifiers.new('Edge finish','BEVEL')
        bevel.width=.18
        bevel.segments=3
        xs,ys,zs=zip(*obj.bound_box)
        w,h,t=part['bounds']
        shot(folder,'print-'+part['id'],((min(xs)+max(xs))/2,(min(ys)+max(ys))/2,t*.49),
             (1,-.65,.85) if h>w else (.57,-1,.8), max(1.6*max(w,h),2.03*t,1.45*h+1.6*t),640)
