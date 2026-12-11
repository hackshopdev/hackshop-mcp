"""Render the M5Stack StopWatch C152 with an illustrative stopwatch face.

blender -b -P scripts/blender/stopwatch.py -- /path/to/StopWatch.stl /tmp/stopwatch.png
Manufacturer geometry: M5Stack/M5_Hardware @ 58c395cc375090179de89389dbd74b2b558e4f3c,
Products/C152_StopWatch/Structures/StopWatch.stl. See stopwatch-LICENSE.txt.
"""
import sys
from math import cos, pi, sin

import bpy
from mathutils import Vector

stl, output = sys.argv[sys.argv.index("--") + 1:]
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
for i in range(60):
    a = i * pi / 30
    inner = 19.6 if i % 5 == 0 else 20.6
    line("Minute mark", [(r*sin(a),r*cos(a),15.52) for r in (inner,21.2)], .13 if i%5==0 else .065, mint if i%5==0 else tick)
line("Elapsed time", [(18.6*sin(i*pi/180),18.6*cos(i*pi/180),15.52) for i in range(3, 163, 2)], .22, mint)
lettering("S T O P W A T C H",0,8.4,1.9,mint)
lettering("00:42",0,.75,9.0,white)
lettering("L A P   0 1",0,-7.4,1.7,mint)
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
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath=output
bpy.ops.render.render(write_still=True)
