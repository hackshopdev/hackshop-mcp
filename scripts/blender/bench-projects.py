"""Build the Counter and Signal bench media. Run from the repository root:
python3 scripts/blender/bench-projects.py [counter|signal]
Requires Pillow, NumPy, Blender CLI and FFmpeg. Set BENCH_STL to the official C152 case:
https://raw.githubusercontent.com/m5stack/M5_Hardware/58c395cc375090179de89389dbd74b2b558e4f3c/Products/C152_StopWatch/Structures/StopWatch.stl
Example: BENCH_STL=/path/to/StopWatch.stl python3 scripts/blender/bench-projects.py
Model in mm in Blender; export in meters, glTF +Y up, front +Z.
Counter uses M5Stack/M5_Hardware C152, revision 58c395cc375090179de89389dbd74b2b558e4f3c.
See stopwatch-LICENSE.txt. Studio scenes and motion graphics are concept illustrations.
"""
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'site/public/bench'
STL = Path(os.getenv('BENCH_STL', '/tmp/hackshop-counter-case.stl'))
W, H, PANEL, FPS = 1920, 1080, 700, 24
MINT, ORANGE, IVORY = '#adf4d7', '#ff9959', '#f4f4df'
INK, MUTED = '#132523', '#a7b8a9'


def make_scene(name, scratch):
    import bpy
    from bpy_extras.object_utils import world_to_camera_view
    from mathutils import Vector

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    def material(label, rgb, rough=.38, metallic=0):
        m = bpy.data.materials.new(label)
        m.use_nodes = True
        s = m.node_tree.nodes.get('Principled BSDF')
        s.inputs['Base Color'].default_value = (*rgb, 1)
        s.inputs['Roughness'].default_value = rough
        s.inputs['Metallic'].default_value = metallic
        return m

    graphite = material('Graphite polymer', (.018, .022, .025))
    black = material('Black elastomer', (.009, .013, .014), .54)
    bezel = material('Satin black bezel', (.022, .029, .030), .24)
    yellow = material('Marigold ABS', (.94, .51, .014), .32)
    orange = material('Amber A', (.98, .48, .009))
    blue = material('Cobalt B', (.012, .16, .76))
    red = material('Vermilion power', (.68, .035, .012))
    metal = material('Nickel connector', (.50, .55, .54), .23, .78)

    def finish(o, label, mat, bevel=0):
        o.name = label
        o.data.materials.append(mat)
        if bevel:
            mod = o.modifiers.new('Tool radius', 'BEVEL')
            mod.width, mod.segments = bevel, 8
        for f in o.data.polygons:
            f.use_smooth = True
        o.modifiers.new('Surface normals', 'WEIGHTED_NORMAL').keep_sharp = True
        return o

    def box(label, xyz, dims, mat, bevel):
        bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
        o = bpy.context.object
        o.dimensions = dims
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        return finish(o, label, mat, bevel)

    def disk(label, y, z, radius, thick, mat):
        bpy.ops.mesh.primitive_cylinder_add(vertices=192, radius=radius, depth=thick,
                                            rotation=(math.pi/2, 0, 0), location=(0, y, z))
        return finish(bpy.context.object, label, mat, min(.12, thick/3))

    def cord(points):
        data = bpy.data.curves.new('Flexible PVC lead', 'CURVE')
        data.dimensions, data.bevel_depth, data.bevel_resolution = '3D', 1.45, 5
        sp = data.splines.new('BEZIER')
        sp.bezier_points.add(len(points)-1)
        for p, co in zip(sp.bezier_points, points):
            p.co = co
            p.handle_left_type = p.handle_right_type = 'AUTO'
        o = bpy.data.objects.new('USB cable • schematic length', data)
        scene.collection.objects.link(o)
        data.materials.append(black)
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.convert(target='MESH')
        o.select_set(False)

    def plug(x, y, z, sign, exposed):
        # Local longitudinal axis Y. Tip faces -sign Y.
        box('USB-C overmold', (x, y, z), (9.4, 10, 5.5), graphite, 1.6)
        box('Strain relief', (x, y+sign*5.9, z), (5.1, 3.8, 4.4), black, 1.2)
        if exposed:
            box('USB-C metal shell', (x, y-sign*7.8, z), (8.3, 6, 2.6), metal, 1.15)
            box('USB-C insulator', (x, y-sign*10.81, z), (6.6, .12, 1.55), black, .055)
            box('Receptacle tongue', (x, y-sign*10.9, z), (4.8, .18, .42), graphite, .07)

    if name == 'counter':
        bpy.ops.wm.stl_import(filepath=str(STL), forward_axis='Y', up_axis='Z')
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.separate(type='LOOSE')
        bpy.ops.object.mode_set(mode='OBJECT')
        for obj in list(scene.objects):
            vs = obj.data.vertices
            if min(v.co.z for v in vs) < -30:
                bpy.data.objects.remove(obj, do_unlink=True)
                continue
            mid = sum((v.co for v in vs), Vector()) / len(vs)
            label, mat = ('C152 factory enclosure', graphite) if len(obj.data.polygons)>1000 else (
                ('Power', red) if mid.y<0 else ('A • increment', orange) if mid.z>0 else ('B • decrement', blue))
            for v in vs:
                x,y,z = v.co
                v.co = (-z, 7.5-x, y+26)
            finish(obj, label, mat)
        disk('Cover glass', -7.63, 26, 24.78, .50, bezel)
        disk('OLED backing', -7.93, 26, 22.3, .16, black)
        cy, cz, size = -8.03, 26, 44.5
        plug(27, -10, 2.8, -1, True)
        cord([(27,-17,2.8),(29,-22,1.55),(39,-26,1.48),(49,-24,1.48),(56,-17,1.48)])
        target, eye, width = (4,-2,25), (27,-138,68), 81
    else:
        box('SmallTV • rounded cabinet', (0,0,20.9), (45,35,38.2), yellow, 4.1)
        for x in (-15,15):
            for y in (-10,10):
                box('Rubber foot', (x,y,1.5), (7,6,3), black, 1.25)
        box('Front fascia', (0,-16.64,21.2), (42.5,3.9,35.4), graphite, 1.93)
        box('Display surround', (0,-18.12,21.5), (31.6,1.65,31.6), bezel, .8)
        cy, cz, size = -18.98, 21.5, 28.8
        box('Rear USB-C surround', (0,17.45,8), (11.3,1.1,5.7), bezel, .53)
        plug(0,22.7,8,1,False)
        cord([(0,29,8),(1.5,33,7),(11,38,2.4),(24,39,1.48),(32,35,1.48),(40,32,1.48)])
        target, eye, width = (2,0,19), (67,-145,63), 75

    # Screen face with square UV mapping, clipped to a disk on the C152.
    circular = name=='counter'
    n = 192 if circular else 4
    start = 0 if circular else math.pi/4
    radius = size/2 if circular else size/math.sqrt(2)
    uv = [(radius*math.cos(start+i*2*math.pi/n), radius*math.sin(start+i*2*math.pi/n)) for i in range(n)]
    mesh = bpy.data.meshes.new('Display aperture')
    mesh.from_pydata([(x,cy,cz+z) for x,z in uv], [], [list(range(n))])
    layer = mesh.uv_layers.new()
    for loop in mesh.loops:
        x,z = uv[loop.vertex_index]
        layer.data[loop.index].uv = (.5+x/size,.5+z/size)
    face = bpy.data.objects.new('Counter face' if circular else '240 × 240 IPS', mesh)
    scene.collection.objects.link(face)
    m = material('Embedded interface', (.01,.01,.01), .65)
    tex = m.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(str(scratch/'face.png'))
    tex.image.pack()
    shader = m.node_tree.nodes.get('Principled BSDF')
    m.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
    m.node_tree.links.new(tex.outputs['Color'], shader.inputs['Emission Color'])
    shader.inputs['Emission Strength'].default_value = .55
    mesh.materials.append(m)

    if not circular:
        # Morph both radii of each annulus. Stroke width diminishes as a pulse
        # expands; the zero-width endpoints hide its reset. Both tracks share a clip.
        pulse = material('Amber phosphor', (1,.30,.055), .8)
        bsdf = pulse.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Emission Color'].default_value = (1,.26,.045,1)
        bsdf.inputs['Emission Strength'].default_value = .8
        scene.render.fps, scene.frame_start, scene.frame_end = FPS, 1, 49
        segments = 96
        for number, offset in enumerate((.25,.75),1):
            def ring_coordinates(phase):
                r = (58+142*phase)*size/720
                w = 10*size/720*min(phase*10,1)*(1-phase)
                return [(radius*math.cos(a),cy-.03,cz+53*size/720+radius*math.sin(a))
                        for i in range(segments) for a in [2*math.pi*i/segments]
                        for radius in (r,r-w)]
            quads = [(2*i,2*((i+1)%segments),2*((i+1)%segments)+1,2*i+1)
                     for i in range(segments)]
            ring_mesh = bpy.data.meshes.new('Phosphor annulus')
            ring_mesh.from_pydata(ring_coordinates(offset),[],quads)
            ring = bpy.data.objects.new(f'Pulse {number}',ring_mesh)
            scene.collection.objects.link(ring)
            ring_mesh.materials.append(pulse)
            ring.shape_key_add(name='Rest')
            phases = (0,.1,.5,1)
            keys = []
            for phase in phases:
                key = ring.shape_key_add(name=f'Wave {phase:g}')
                for v,co in zip(key.data,ring_coordinates(phase)):
                    v.co = co
                keys.append(key)
            for f in range(49):
                t = (offset+f/48)%1
                for k,key in enumerate(keys):
                    if t<phases[k]:
                        mix = 0 if k==0 else (t-phases[k-1])/(phases[k]-phases[k-1])
                    else:
                        mix = 0 if k==3 else (phases[k+1]-t)/(phases[k+1]-phases[k])
                    key.value = max(0,min(mix,1))
                    key.keyframe_insert(data_path='value',frame=f+1)
        scene.frame_set(1)

    # Group at manufacturing scale for a meter-based glTF. Studio stays in mm.
    products = list(scene.objects)
    assembly = bpy.data.objects.new(name.title(), None)
    scene.collection.objects.link(assembly)
    for obj in products:
        obj.parent = assembly
    assembly.scale = (.001,)*3
    credit = (ROOT/'scripts/blender/stopwatch-LICENSE.txt').read_text() if circular else ''
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT/name/'model.glb'), export_format='GLB',
                              export_apply=True, export_copyright=credit, export_animations=not circular,
                              export_animation_mode='ACTIVE_ACTIONS')
    assembly.scale = (1,1,1)
    studio = material('Celadon sweep', (.22,.31,.27), .82)
    box('Studio cyclorama', (0,0,-4.04), (1500,1500,8), studio, 0)

    def aim(o, at):
        o.rotation_euler = (Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()

    for label,pos,energy,span,tint in [
        ('Key',(-64,-75,106),175000,84,(1,.95,.83)),
        ('Edge',(53,52,82),190000,62,(.87,1,.96)),
        ('Card',(45,-67,46),50000,53,(.83,.89,1))]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        o=bpy.context.object
        o.name, o.data.energy, o.data.size, o.data.color = label,energy,span,tint
        aim(o,(0,0,18))
    scene.world = bpy.data.worlds.new('Ambient')
    scene.world.color=(.21,.21,.21)
    bpy.ops.object.camera_add(location=eye)
    cam=bpy.context.object
    scene.camera=cam
    cam.data.type, cam.data.ortho_scale, cam.data.clip_end='ORTHO',width,2000
    scene.render.engine='CYCLES'
    scene.cycles.samples=18
    scene.cycles.use_denoising=True
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage=W-PANEL,H,100

    def shot(label,at):
        aim(cam,at)
        bpy.context.view_layer.update()
        def pixel(co):
            v=world_to_camera_view(scene,cam,Vector(co))
            return [v.x*(W-PANEL),(1-v.y)*H]
        corners=[pixel((x*size/2,cy,cz+z*size/2)) for x,z in [(-1,1),(1,1),(-1,-1)]]
        info={'screen':corners,'A':pixel((-18,-2,44)),'B':pixel((18,-2,44)),
              'plug':pixel((0,24,8))}
        (scratch/(label+'.json')).write_text(json.dumps(info))
        scene.render.filepath=str(scratch/(label+'.png'))
        bpy.ops.render.render(write_still=True)
    shot('hero',target)
    if not circular:
        cam.location=(74,126,70)
        cam.data.ortho_scale=86
        shot('rear',(4,6,18))


def font(size, bold=False, mono=False):
    from PIL import ImageFont
    from functools import lru_cache
    if not hasattr(font,'load'):
        font.load=lru_cache(maxsize=48)(ImageFont.truetype)
    choices=(['Andale Mono.ttf','DejaVuSansMono.ttf'] if mono else
             ['Arial Bold.ttf','DejaVuSans-Bold.ttf'] if bold else ['Arial.ttf','DejaVuSans.ttf'])
    for choice in choices:
        try:
            return font.load(str(Path('/System/Library/Fonts/Supplemental')/choice),size)
        except OSError:
            try: return font.load(choice,size)
            except OSError: pass
    raise RuntimeError('Install Arial or DejaVu Sans')


def display(name, count=1, phase=.3, rings=True):
    from PIL import Image,ImageDraw
    n=720
    img=Image.new('RGB',(n,n),'#091414')
    d=ImageDraw.Draw(img)
    def centered(y,text,size,color,mono=False):
        d.text((360,y),text,font=font(size,True,mono),fill=color,anchor='mm')
    if name=='counter':
        for i in range(60):
            a=math.radians(i*6-90)
            r=314 if i%5==0 else 330
            d.line([(360+r*math.cos(a),360+r*math.sin(a)),(360+340*math.cos(a),360+340*math.sin(a))],
                   fill=MINT if i%5==0 else '#516a62',width=5 if i%5==0 else 2)
        centered(192,'T A L L Y',48,MINT)
        centered(343,str(count),256,IVORY)
        d.line((274,491,446,491),fill='#59766b',width=3)
        centered(545,'A +   B −',44,MINT,True)
    else:
        centered(98,'S I G N A L',42,'#84a49a')
        for frac in ((phase,(phase+.5)%1) if rings else ()):
            rad=58+frac*142
            c=tuple(round(a+(b-a)*(1-frac)**.7) for a,b in zip((9,20,20),(255,149,74)))
            d.ellipse((360-rad,307-rad,360+rad,307+rad),outline=c,width=10)
        d.ellipse((345,292,375,322),fill=ORANGE)
        centered(558,'FOCUS',125,MINT)
        for x in range(294,429,24):
            d.ellipse((x,650,x+9,659),fill='#627c71')
    return img


def compose(name,scratch):
    import numpy as np
    from PIL import Image, ImageDraw
    from functools import lru_cache
    circular=name=='counter'
    half=W-PANEL
    meta=json.loads((scratch/'hero.json').read_text())
    base=Image.open(scratch/'hero.png').convert('RGB')
    rear=None if circular else Image.open(scratch/'rear.png').convert('RGB')
    rearinfo=None if circular else json.loads((scratch/'rear.json').read_text())
    corners=np.array(meta['screen'])
    edges=(corners[1:]-corners[0]).T/720
    corner4=corners[1]+corners[2]-corners[0]
    xy=np.floor(np.min([*corners,corner4],axis=0)-2).astype(int)
    extent=tuple((np.ceil(np.max([*corners,corner4],axis=0)+2).astype(int)-xy).tolist())
    inv=np.linalg.inv(edges)
    coeff=np.column_stack((inv, inv@(xy-corners[0]))).flatten()
    mask=Image.new('L',(720,720))
    draw=ImageDraw.Draw(mask)
    if circular: draw.ellipse((1,1,718,718),fill=255)
    else: draw.rectangle((0,0,719,719),fill=255)
    mask=mask.transform(extent,Image.Transform.AFFINE,coeff,Image.Resampling.BICUBIC)
    @lru_cache(maxsize=64)
    def projected(count,frame):
        return display(name,count,frame/48).transform(extent,Image.Transform.AFFINE,coeff,Image.Resampling.BICUBIC)

    steps=([('Battery power','Start at zero.','The upload cable is detached.'),('Button A','Add one.','The tally moves from 0 to 1.'),
            ('Button A','Add again.','The tally moves from 1 to 2.'),('Button B','Take one off.','The tally returns to 1.')]
           if circular else [('Rear connection','Plug in.','USB-C supplies power.'),('Display mode','Show focus.','Read the status on the front.'),
                             ('Pulse cycle','Watch the ring.','Each pulse expands and fades.'),('Repeat','Keep focus.','The two-second cycle repeats.')])

    def frame(i,poster=False):
        step=min(3,i//96)
        n=(0,1,2,1)[step]
        isrear=not circular and step==0 and not poster
        img=Image.new('RGB',(W,H),INK)
        panel=rear if isrear else base.copy()
        if not isrear:
            panel.paste(projected(n,i%48),tuple(xy),mask)
        img.paste(panel,(PANEL,0))
        d=ImageDraw.Draw(img)
        def t(x,y,s,size,col=IVORY,b=False,mono=False):
            d.text((x,y),s,font=font(size,b,mono),fill=col,anchor='lt')
        accent=MINT if circular else ORANGE
        t(58,66,'HACKSHOP   /   BENCH',28,accent,mono=True)
        d.line((58,129,642,129),fill='#48615a',width=2)
        t(56,186,'Counter' if circular else 'Signal',111,b=True)
        t(61,328,'M5Stack StopWatch C152' if circular else 'GeekMagic SmallTV Ultra',38,MUTED)
        d.line((58,464,642,464),fill='#48615a',width=2)
        tag,head,body=steps[step]
        if poster:
            tag='Project function'
            head='Pocket tally.' if circular else 'Focus beacon.'
            body='A adds one. B removes one.' if circular else 'A repeating pulse on USB power.'
        t(60,535,tag.upper(),30,accent,mono=True)
        t(56,614,head,74,b=True)
        # Short lines preserve the mobile viewing size.
        words=body.split(); lines=['']
        for word in words:
            trial=(lines[-1]+' '+word).strip()
            if d.textlength(trial,font=font(36))>578: lines.append(word)
            else: lines[-1]=trial
        for j,line in enumerate(lines): t(60,728+45*j,line,36)
        for j in range(4):
            left=60+147*j
            d.rectangle((left,902,left+130,909),fill='#3c544c')
            progress=1 if poster or j<step else (i%96+1)/96 if j==step else 0
            if progress: d.rectangle((left,902,left+129*progress,909),fill=accent)
        t(60,965,'CONCEPT ANIMATION',29,MUTED,mono=True)
        if not poster and ((circular and step) or isrear):
            pt=meta['A' if step in (1,2) else 'B'] if circular else rearinfo['plug']
            x,y=PANEL+pt[0],pt[1]
            direction=-1 if (circular and step in (1,2)) else 1
            if isrear: direction=-1
            ex,ey=x+direction*100,y-95
            label=('A  +1' if step in (1,2) else 'B  −1') if circular else 'USB-C'
            d.line((x,y,ex,ey,ex+direction*35,ey),fill=INK,width=5)
            d.ellipse((x-7,y-7,x+7,y+7),fill=accent,outline=INK,width=2)
            lx=ex+direction*35-(136 if direction<0 else 0)
            d.rounded_rectangle((lx,ey-29,lx+136,ey+29),12,fill=INK)
            d.text((lx+68,ey),label,anchor='mm',font=font(31,True),fill=IVORY)
        return img

    dest=OUTPUT/name
    frame(144,True).save(dest/'poster.webp',quality=93,method=6)
    def encode(encoder):
        cmd=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}',
             '-r',str(FPS),'-i','-','-an','-c:v',encoder]
        cmd+=['-crf','18','-preset','fast'] if encoder=='libx264' else ['-b:v','8M']
        cmd+=['-pix_fmt','yuv420p','-movflags','+faststart',str(dest/'demo.mp4')]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            try:
                for i in range(16*FPS):
                    proc.stdin.write(frame(i).tobytes())
            finally:
                proc.stdin.close()
        if proc.returncode: raise RuntimeError(f'{encoder} failed')
    try: encode('libx264')
    except (BrokenPipeError,RuntimeError): encode('h264_videotoolbox')


if __name__=='__main__':
    if '--' in sys.argv:
        project,folder=sys.argv[sys.argv.index('--')+1:]
        make_scene(project,Path(folder))
    else:
        projects=sys.argv[1:] or ['counter','signal']
        for project in projects:
            if project not in ('counter','signal'): raise SystemExit('Expected counter or signal')
            (OUTPUT/project).mkdir(parents=True,exist_ok=True)
            with tempfile.TemporaryDirectory(prefix='bench-'+project+'-') as folder:
                tmp=Path(folder)
                img=display(project, rings=False)
                if project=='signal': img=img.resize((240,240),resample=1)
                img.save(tmp/'face.png')
                subprocess.run(['blender','-b','-t','6','--python-exit-code','1','-P',__file__,'--',project,folder],check=True)
                compose(project,tmp)
