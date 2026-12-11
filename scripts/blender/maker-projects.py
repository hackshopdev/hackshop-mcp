"""Three original exterior studies for the Hackshop guide collection.

Run python maker-projects.py [pico|sticky|wave] with Pillow, Blender and fonts installed.
Meshes use millimetres internally and metres in the exported glTF. Display graphics
illustrate the guides. The case and stand geometry is not intended for manufacturing.
References:
https://github.com/clockworkpi/PicoCalc/blob/master/wiki/PicoCalc.png
https://forum.clockworkpi.com/t/dimensions-of-picocalc/16442
https://www.seeedstudio.com/sticky/docs/en/device-guide/hardware-overview/
https://www.waveshare.com/wiki/ESP32-S3-Touch-LCD-4.3B
https://github.com/Kaayoos/clawpal
"""
from pathlib import Path
import math
import os
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
IDS = {"pico": "clockworkpi-picocalc", "sticky": "seeed-reterminal-sticky",
       "wave": "waveshare-esp32-s3-touch-lcd-4-3b"}


def paint_screen(kind, path):
    from PIL import Image, ImageDraw, ImageFont
    base = Path("/System/Library/Fonts")
    regular = str(base / "Supplemental/Arial.ttf")
    bold = str(base / "Supplemental/Arial Bold.ttf")
    mono = str(base / "Menlo.ttc")
    width, height = {"pico": (640, 640), "sticky": (480, 800), "wave": (800, 480)}[kind]
    paper = {"pico": "#071b1b", "sticky": "#d7d5c7", "wave": "#0b1d25"}[kind]
    image = Image.new("RGB", (width, height), paper)
    d = ImageDraw.Draw(image)

    def text(x, y, content, size, color, font=regular):
        d.text((x, y), content, fill=color, font=ImageFont.truetype(font, size), anchor="lt")

    if kind == "pico":
        bright, mint = "#94efa3", "#d2ffd2"
        text(28, 30, "PicoCalc", 43, mint, mono)
        text(28, 93, "MMBasic", 28, bright, mono)
        d.line((28, 150, 610, 150), fill="#526a59", width=2)
        for i, line in enumerate(['> RUN "B:/BARS.BAS"', "POCKET BAR CHART", "A ###", "B #######", "C #####", "D #########"]):
            text(28, 184+i*63, line, 30, mint if i else bright, mono)
    elif kind == "sticky":
        charcoal = "#171916"
        text(31, 40, "HOME ASSISTANT", 23, charcoal, bold)
        d.line((31, 94, 444, 94), fill=charcoal, width=3)
        text(28, 125, "Lights", 78, charcoal, bold)
        for i, (room, on) in enumerate([("Kitchen", True), ("Hall", False), ("Desk", False)]):
            y = 244 + i * 142
            d.rounded_rectangle((27, y, 451, y+109), 12, fill=charcoal if on else paper,
                                outline=charcoal, width=3)
            ink = paper if on else charcoal
            text(53, y+34, room, 37, ink, bold)
            d.rounded_rectangle((335, y+32, 418, y+75), 23, outline=ink, width=3)
            cx = 395 if on else 358
            d.ellipse((cx-14, y+40, cx+14, y+68), fill=ink)
        text(30, 732, "3 ENTITIES", 22, charcoal, mono)
    else:
        text(34, 26, "DESK MONITOR", 25, "#7be4d1", bold)
        text(34, 92, "Workstation", 64, "#f9f1dc", bold)
        d.line((34, 192, 763, 192), fill="#546b72", width=2)
        for i, (label, amount) in enumerate([("CPU", 32), ("MEMORY", 64)]):
            y = 237+i*104
            text(37, y, label, 28, "#c5d6d5", mono)
            text(657, y, str(amount)+"%", 36, "#faf4e0", bold)
            d.rounded_rectangle((38, y+47, 758, y+59), radius=5, fill="#29414a")
            d.rounded_rectangle((38, y+47, 38+int(7.2*amount), y+59), radius=5,
                                fill="#eab172" if i else "#70d8c0")
    image.save(path)


def render(kind, texture, output):
    import bpy
    from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    def mat(name, rgb, rough=.38, metal=0):
        m = bpy.data.materials.new(name)
        m.diffuse_color = (*rgb, 1)
        m.use_nodes = True
        shader = m.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (*rgb, 1)
        shader.inputs["Roughness"].default_value = rough
        shader.inputs["Metallic"].default_value = metal
        return m

    graphite = mat("Graphite moulded ABS", (.036,.048,.052))
    cavity = mat("Recess", (.006,.009,.011),.59)
    steel = mat("Brushed steel", (.40,.47,.49),.26,.72)
    keycap = mat("Charcoal keys", (.065,.077,.078),.52)
    ivory = mat("Soft ivory shell", (.82,.84,.78),.36)
    silver = mat("Lacquered chassis", (.28,.33,.34),.27,.5)
    glass = mat("Display bezel", (.012,.019,.023),.20,.22)
    chalk = mat("Key legends", (.71,.78,.74),.55)
    jade = mat("Function legends", (.096,.66,.38),.54)
    orange = mat("Ochre print filament", (.78,.235,.063),.51)
    pcb = mat("Circuit board", (.018,.17,.14),.55)
    root = bpy.data.objects.new("Assembled device", None)
    scene.collection.objects.link(root)

    def finish(obj, label, material):
        obj.name = label
        obj.parent = root
        obj.data.materials.append(material)
        return obj

    def plate(label, xyz, w,h,z,r, material, edge=.24):
        corners=[]
        for index,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            for i in range(9):
                a=(index+i/8)*math.pi/2
                corners.append((sx*(w/2-r)+r*math.cos(a), sy*(h/2-r)+r*math.sin(a)))
        n=len(corners)
        verts=[(x,y,d) for d in (-z/2,z/2) for x,y in corners]
        faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
        faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
        mesh=bpy.data.meshes.new(label)
        mesh.from_pydata(verts,[],faces)
        obj=bpy.data.objects.new(label,mesh)
        scene.collection.objects.link(obj)
        obj.location=xyz
        finish(obj,label,material)
        if edge:
            mod=obj.modifiers.new("Edge roll","BEVEL")
            mod.width=min(edge,z*.42);mod.segments=3
            obj.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
        return obj

    def roundel(label,x,y,z,r,thick,material):
        bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=thick,location=(x,y,z))
        return finish(bpy.context.object,label,material)

    def legend(label,xyz,size,material,back=False):
        data=bpy.data.curves.new(label,'FONT')
        data.body=label;data.align_x='CENTER';data.align_y='CENTER';data.size=size
        obj=bpy.data.objects.new(label,data);scene.collection.objects.link(obj)
        obj.location=xyz
        if back: obj.rotation_euler.y=math.pi
        return finish(obj,label,material)

    def display(w,h,x,y,z):
        bpy.ops.mesh.primitive_plane_add(size=1,location=(x,y,z))
        obj=bpy.context.object
        obj.scale=(w,h,1)
        surface=mat("Illustrative display",(.04,.08,.07),.5)
        shader=surface.node_tree.nodes.get("Principled BSDF")
        tex=surface.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image=bpy.data.images.load(str(texture));tex.image.pack()
        surface.node_tree.links.new(tex.outputs["Color"],shader.inputs["Base Color"])
        if kind!="sticky":
            surface.node_tree.links.new(tex.outputs["Color"],shader.inputs["Emission Color"])
            shader.inputs["Emission Strength"].default_value=.5
        shader.inputs["Specular IOR Level"].default_value=.1
        finish(obj,"Display artwork",surface)

    def screw(x,y,z):
        roundel("Captive screw",x,y,z,1.62,.2,steel)
        plate("Driver slot",(x,y,z+.13),1.8,.32,.08,.13,cavity,0)

    if kind=="pico":
        # Owner-measured exterior dimensions; controls laid out from the front reference.
        plate("Rear case",(0,0,10.2),101.5,169,20.4,7.3,graphite,2.0)
        plate("Case split",(0,0,20.6),101.8,169.6,1.1,6.4,cavity)
        plate("Front case",(0,0,25.3),102,170,8.9,6.2,graphite,1.5)
        plate("Black bezel",(0,36.1,29.9),89.8,80.5,.7,1,glass)
        display(71.85,71.85,-.3,36.2,30.34)
        legend("clockwork",(-23.4,80.3,30.0),3.2,chalk)
        legend("PicoCalc",(41.0,38.0,30.34),2.3,chalk).rotation_euler.z=-math.pi/2
        # Separate keys, readable at full size on the interactive model.
        for y,row,left,pitch,width in [
                (-12,["F1","F2","F3","F4","F5"],-11.9,12.55,11.8),
                (-19.7,["Esc","Tab","Caps","Del","Back"],-11.9,12.55,11.8),
                (-27.4,["~","/?","\\","-","+","[","]"],-13.6,8.8,8.15),
                (-36.3,list("1234567890"),-40.8,9.06,8.45),
                (-45.4,list("QWERTYUIOP"),-40.8,9.06,8.45),
                (-54.5,list("ASDFGHJKL;"),-40.8,9.06,8.45),
                (-63.6,list("ZXCVBNM,./"),-40.8,9.06,8.45)]:
            for i,char in enumerate(row):
                x=left+i*pitch
                plate("Key "+char,(x,y,30.3),width,7.35,1.6,1.15,keycap,.45)
                legend(char,(x,y,31.15),3.2 if y>-30 else 4.3,jade if y>-30 else chalk)
        for x,y,char in [(-34,-12,"^"),(-41,-19.7,"<"),(-27,-19.7,">"),(-34,-27.4,"v")]:
            plate("Direction "+char,(x,y,30.4),7.6,6.7,1.65,1.4,keycap)
            legend(char,(x,y,31.3),4.1,chalk)
        for x,w,mark in [(-37,14,"Shift"),(-23,10,"Ctrl"),(-11,10,"Alt"),(5,19,""),(23,12,":"),(37,13,"Enter")]:
            plate("Modifier "+mark,(x,-73,30.4),w,7.7,1.65,1.2,keycap)
            if mark: legend(mark,(x,-73,31.25),2.9,jade if mark=="Shift" else chalk)
        plate("Battery access panel",(0,9,-.13),88,128,.6,5,graphite)
        for x in [-40,40]:
            for y in [-69,69]: roundel("Rear fastener",x,y,-.1,1.6,.35,steel)
        angle=14; background=(.18,.24,.22)
    elif kind=="sticky":
        plate("Magnetic rear cover",(0,0,2.8),65.5,106,5.6,4.15,ivory,.85)
        plate("Front rim seam",(0,0,5.55),65.35,105.85,.4,4.0,silver,.12)
        plate("Glass cover",(0,0,6.4),65.35,105.85,1.8,4.0,ivory,.5)
        plate("Panel gasket",(0,1,7.32),52.9,88,.18,1.4,graphite,.05)
        display(51.9,86.5,0,1,7.44)
        for y in [23,9,-5]:
            plate("Side control",(32.85,y,3.65),1.25,8.6,2.7,.5,silver)
        port=plate("USB-C socket",(0,-52.98,3.55),8.5,2.8,.16,.9,cavity)
        port.rotation_euler.x=math.pi/2
        for x in [-11,11,14]:
            pin=roundel("Bottom aperture",x,-53.04,3.5,.55,.3,graphite)
            pin.rotation_euler.x=math.pi/2
        legend("seeed studio",(0,-31,-.07),3.3,silver,True)
        angle=17; background=(.265,.252,.205)
    else:
        # Board footprint follows the unshelled 4.3B drawing. Stand is our own concept.
        plate("PCB • B revision",(0,0,0),112.4,75.1,1.6,2.3,pcb)
        plate("Rear enclosure",(0,0,-4.8),119.5,83,12,5.3,orange,.95)
        plate("Frame parting line",(0,0,2),119.7,83.1,.65,5.3,cavity)
        plate("Printed front housing",(0,0,4),120,83.5,4.1,5.3,orange,.8)
        plate("Glass front",(0,0,6.1),111.6,72.6,.6,2.0,glass,.15)
        display(94.6,56.76,0,0,6.44)
        for x in [-51.5,51.5]:
            for y in [-32,32]: screw(x,y,6.49)
        for x in range(-28,29,4):
            plate("Rear cooling slot",(x,7,-10.85),1.5,17,.2,.7,cavity,.05)
        for x in [-29,29]:
            arm=plate("Stand leg",(x,-13,-23),6,68,5,1.6,graphite,.8)
            arm.rotation_euler.x=.49
            roundel("Stand hinge",x,15,-9.8,4,4,graphite)
        plate("Rear stand crossbar",(0,-42,-38.8),65,6.3,6.1,2.1,graphite,.6)
        port=plate("USB-C opening",(-59.85,-8,-3),8.2,2.8,.45,.85,cavity)
        port.rotation_euler.y=math.pi/2;port.rotation_euler.x=math.pi/2
        angle=68; background=(.17,.22,.25)

    # Convert type glyphs to meshes so the legends survive a glTF round trip.
    for obj in list(root.children):
        if obj.type=='FONT':
            bpy.context.view_layer.objects.active=obj
            obj.select_set(True);bpy.ops.object.convert(target="MESH");obj.select_set(False)
    root.rotation_euler.x=math.radians(85 if kind!="wave" else angle)
    root.scale=(.001,)*3
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(output/"model.glb"),export_format="GLB",
                              use_selection=True,export_apply=True,export_yup=True)
    root.scale=(1,1,1)
    root.rotation_euler.x=math.radians(angle)
    bpy.context.view_layer.update()
    points=[obj.matrix_world@Vector(corner) for obj in root.children if obj.type=='MESH' for corner in obj.bound_box]
    low=min(p.z for p in points)
    centre=Vector([(min(p[i] for p in points)+max(p[i] for p in points))/2 for i in range(3)])
    bpy.ops.mesh.primitive_plane_add(size=1800, location=(0,0,low-.32))
    bpy.context.object.data.materials.append(mat("Studio sweep",background,.72))
    def aim(obj):
        obj.rotation_euler=(centre-obj.location).to_track_quat('-Z','Y').to_euler()
    for pos,power,size,color in [((-120,-110,240),420000,152,(.90,.96,1)),
                                  ((150,0,205),280000,118,(1,.88,.72)),
                                  ((-60,170,140),350000,130,(.77,.94,.95))]:
        bpy.ops.object.light_add(type="AREA",location=pos)
        lamp=bpy.context.object;lamp.data.energy=power;lamp.data.size=size
        lamp.data.color=color;aim(lamp)
    scene.world=bpy.data.worlds.new("Studio ambient")
    scene.world.color=(.18,.18,.18)
    direction={"pico":(.34,-.5,1.7),"sticky":(-.33,-.38,1.6),"wave":(.46,-1.8,.96)}[kind]
    bpy.ops.object.camera_add(location=centre+Vector(direction)*170)
    cam=bpy.context.object;aim(cam);cam.data.type="ORTHO";cam.data.clip_end=3000
    # Fit all eight corners and keep a consistent margin regardless of orientation.
    M=cam.rotation_euler.to_matrix().inverted()
    uv=[M@(p-centre) for p in points]
    cam.data.ortho_scale=2*max(max(abs(p.x),abs(p.y)*4/3) for p in uv)*1.12
    scene.camera=cam
    scene.render.engine="CYCLES";scene.cycles.samples=22;scene.cycles.use_denoising=True
    scene.render.resolution_x,scene.render.resolution_y,scene.render.resolution_percentage=1280,960,100
    scene.render.image_settings.file_format="WEBP";scene.render.image_settings.quality=92
    scene.render.filepath=str(output/"hero.webp")
    bpy.ops.render.render(write_still=True)


if __name__=="__main__":
    if "--" in sys.argv:
        kind, texture, output = sys.argv[sys.argv.index("--")+1:]
        render(kind, Path(texture), Path(output))
    else:
        from PIL import Image
        for kind in sys.argv[1:] or IDS:
            output=ROOT/"site/public/renders"/IDS[kind]
            output.mkdir(parents=True,exist_ok=True)
            with tempfile.TemporaryDirectory() as scratch:
                texture=Path(scratch)/"screen.png"
                paint_screen(kind,texture)
                blender=os.environ.get("BLENDER","/Applications/Blender.app/Contents/MacOS/Blender")
                subprocess.run([blender,"-b","-t","5","--python-exit-code","1","-P",__file__,
                                "--",kind,str(texture),str(output)],check=True)
            im=Image.open(output/"hero.webp")
            im.thumbnail((720,540),Image.Resampling.LANCZOS)
            im.save(output/"poster.webp",quality=88)
