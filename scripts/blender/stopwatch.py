"""Render the M5Stack StopWatch C152 with an illustrative screen.

blender -b -P scripts/blender/stopwatch.py -- /path/to/StopWatch.stl /tmp/stopwatch.png
Append counter, trackpad or globe after the output path for a 960x720 project WebP.
Manufacturer geometry: M5Stack/M5_Hardware @ 58c395cc375090179de89389dbd74b2b558e4f3c,
Products/C152_StopWatch/Structures/StopWatch.stl. See stopwatch-LICENSE.txt.
"""
import sys
from math import cos, pi, sin

import bpy
from mathutils import Vector

stl, output, *options = sys.argv[sys.argv.index("--") + 1:]
face = options[0] if options else "stopwatch"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def material(name, color, roughness, metal=0.0, glow=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metal
    if glow:
        shader.inputs["Emission Color"].default_value = (*color, 1)
        shader.inputs["Emission Strength"].default_value = glow
    return mat

case = material("Graphite shell", (.032, .035, .038), .34)
keys = [material("Yellow A", (.99, .48, .008), .30),
        material("Blue B", (.018, .18, .81), .32),
        material("Power", (.69, .044, .018), .31)]
glass = material("Polished rim", (.012, .017, .020), .18, .26)
screen = material("AMOLED", (.004, .009, .013), .24, .12)
mint = material("Dial phosphor", (.63, .97, .82), .42, glow=.65)
white = material("Readout", (.90, .97, 1), .4, glow=.85)
tick = material("Dial ticks", (.22, .38, .38), .42, glow=.22)

# The vendor STL has an assembled unit at the origin and its loose parts below it.
bpy.ops.wm.stl_import(filepath=stl, forward_axis='Y', up_axis='Z')
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.separate(type='LOOSE')
bpy.ops.object.mode_set(mode='OBJECT')
for obj in list(scene.objects):
    verts = [v.co.copy() for v in obj.data.vertices]
    low = min(v.z for v in verts)
    if low < -30:
        bpy.data.objects.remove(obj, do_unlink=True)
        continue
    midpoint = sum(verts, Vector((0,0,0))) / len(verts)
    mat = case if len(obj.data.polygons) > 1000 else (
        keys[2] if midpoint.y < 0 else keys[0] if midpoint.z > 0 else keys[1])
    obj.data.materials.append(mat)
    for v in obj.data.vertices:
        x, y, z = v.co
        v.co = (-z, y, x)
    for p in obj.data.polygons:
        p.use_smooth = True
    mod = obj.modifiers.new("Keep manufactured edges", "WEIGHTED_NORMAL")
    mod.keep_sharp = True

def disk(name, radius, height, z, mat):
    bpy.ops.mesh.primitive_cylinder_add(vertices=240, radius=radius, depth=height, location=(0, 0, z))
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    bevel = obj.modifiers.new("Polished edge", "BEVEL")
    bevel.width = min(.28, height * .42)
    bevel.segments = 4
    obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj

def line(name, coords, radius, mat):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = radius
    data.bevel_resolution = 2
    path = data.splines.new("POLY")
    path.points.add(len(coords) - 1)
    for p, xyz in zip(path.points, coords):
        p.co = (*xyz, 1)
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    data.materials.append(mat)

def lettering(body, x, y, size, mat):
    data = bpy.data.curves.new(body, "FONT")
    data.body = body
    data.size = size
    data.align_x, data.align_y = "CENTER", "CENTER"
    obj = bpy.data.objects.new(body, data)
    scene.collection.objects.link(obj)
    obj.location = (x, y, 15.52)
    data.materials.append(mat)

disk("Cover glass", 24.8, .55, 15.10, glass)
disk("Active display", 22.23, .12, 15.43, screen)
def arc(label, x, y, r, start, end, width, mat):
    angles = range(start, end + 1, 2)
    line(label, [(x+r*cos(i*pi/180), y+r*sin(i*pi/180), 15.55) for i in angles], width, mat)

if face == "stopwatch":
    for i in range(60):
        a = i * pi / 30
        inner = 19.6 if i % 5 == 0 else 20.6
        line("Minute mark", [(r*sin(a),r*cos(a),15.52) for r in (inner,21.2)], .13 if i%5==0 else .065, mint if i%5==0 else tick)
    line("Elapsed time", [(18.6*sin(i*pi/180),18.6*cos(i*pi/180),15.52) for i in range(3, 163, 2)], .22, mint)
    lettering("S T O P W A T C H",0,8.4,1.9,mint)
    lettering("00:42",0,.75,9.0,white)
    lettering("L A P   0 1",0,-7.4,1.7,mint)
elif face == "counter":
    for i in range(60):
        a = i * pi / 30
        major = i % 5 == 0
        line("Graduation", [(r*sin(a), r*cos(a),15.55) for r in (19.45 if major else 20.15,20.6)], .15 if major else .08, mint if major else tick)
    lettering("T A L L Y",0,8.2,2.9,mint)
    lettering("12",0,.2,12,white)
    lettering("A +1     B -1",0,-8.1,2.2,white)
elif face == "trackpad":
    aqua = material("Neon aqua", (.04,.80,.89), .34, glow=1)
    pink = material("Neon magenta", (.92,.12,.55), .32, glow=.65)
    arc("Touch rim",0,0,19.6,0,360,.21,tick)
    arc("Scroll sector",0,0,19.65,20,98,.52,aqua)
    arc("Feedback",0,0,19.65,194,236,.46,pink)
    for r in [3.2,5.6,8.5]:
        arc("Touch ripple",-2,1,r,0,360,.17,aqua)
    line("Gesture trail",[(-2,1,15.58),(1,3,15.58),(5,4.5,15.58),(8,4.9,15.58)],.28,pink)
elif face == "globe":
    ocean = material("Ocean grid", (.045,.37,.64), .38, glow=.8)
    land = material("Coast", (.20,.81,.93), .35, glow=.9)
    amber = material("Route", (1,.47,.08), .35, glow=1)
    R = 15.4
    def project(lon, lat):
        lo, la = (lon-100)*pi/180, lat*pi/180
        tilt = 22*pi/180
        return (R*cos(la)*sin(lo), 1.3+R*(sin(la)*cos(tilt)-cos(la)*cos(lo)*sin(tilt)), 15.58)
    arc("Planet limb",0,1.3,R,0,360,.19,land)
    for meridian in range(25,180,25):
        line("Meridian",[project(meridian,v) for v in range(-54,84,3)],.07,ocean)
    for latitude in [-35,-10,15,40,65]:
        line("Parallel",[project(v,latitude) for v in range(20,181,3)],.07,ocean)
    for coast in [[(60,25),(66,24),(72,20),(77,8),(80,11),(81,17),(87,22),(92,21),(97,16),(99,10),(103,2),(101,14),(105,11),(107,10),(109,15),(106,20),(110,21),(116,23),(122,30),(121,34),(118,37),(122,41),(125,39),(128,35),(130,37),(127,42),(133,43),(139,48)],[(129,32),(132,34),(136,35),(140,36),(142,40)],[(140,42),(143,45),(145,44),(143,42),(140,42)],[(113,-22),(119,-18),(123,-17),(130,-12),(137,-13),(142,-10),(147,-18),(153,-27),(150,-36),(141,-38),(133,-32),(125,-32),(116,-35),(113,-22)]]:
        line("Illustrative coastline",[project(*pt) for pt in coast],.16,land)
    for start,end,bend in [((139,36),(104,1),4),((104,1),(78,23),3)]:
        x,y,_=project(*start); xx,yy,_=project(*end)
        line("Example route",[(x+(xx-x)*t/24, y+(yy-y)*t/24+bend*sin(pi*t/24),15.68) for t in range(25)],.16,amber)
        arc("Node",x,y,.52,0,360,.16,amber)
    lettering("D E M O",0,-17.2,1.65,mint)
else:
    raise ValueError(f"Unknown screen: {face}")
bpy.ops.mesh.primitive_plane_add(size=1400, location=(0,0,-.14))
bpy.context.object.data.materials.append(material("Studio surface", (.080,.108,.106), .65))

def point(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()

def light(name, position, power, size, color):
    data = bpy.data.lights.new(name, "AREA")
    data.energy, data.shape, data.size, data.color = power, "DISK", size, color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = position
    point(obj,(0,0,6))

light("Daylight softbox", (-55,-35,100), 115000, 75, (.90,.96,1))
light("Broad fill", (60,-20,55), 80000, 68, (1,.92,.80))
light("Edge strip", (0,65,75), 145000, 48, (.76,1,.96))
scene.world = bpy.data.worlds.new("Studio")
scene.world.color = (.20,.20,.20)
bpy.ops.object.camera_add(location=(-43,-70,108))
cam=bpy.context.object
point(cam,(0,0,7))
cam.data.type,cam.data.ortho_scale = 'ORTHO',76
scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.use_denoising=True
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage=1440,1080,100
if options:
    scene.render.resolution_x, scene.render.resolution_y = 960,720
    scene.cycles.samples = 40
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.quality = 90
else:
    scene.render.image_settings.file_format = 'PNG'
scene.render.filepath=output
bpy.ops.render.render(write_still=True)
