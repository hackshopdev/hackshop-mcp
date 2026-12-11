"""Render an illustrative iPad mini 4 with a screenshot of Hackshop's dashboard.

Run Blender in background with -P <this script> -- <screen.png> <hero.webp|model.glb>.
For the screen, capture site/public/samples/ipad-mini-4/dashboard.html in a 4:3 viewport.
Enclosure proportions: https://support.apple.com/en-us/112002 (203.2 × 134.8 × 6.1 mm).
"""
import math
import sys
import bpy
from mathutils import Vector

screen_path, output = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def finish(name, rgb, roughness=.4, metal=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = roughness
    return mat


def panel(name, width, height, radius, bottom, top, mat):
    outline = []
    for i, (cx, cy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for step in range(17):
            angle = (i + step / 16) * math.pi / 2
            outline.append((cx * (width / 2 - radius) + radius * math.cos(angle),
                            cy * (height / 2 - radius) + radius * math.sin(angle)))
    n = len(outline)
    mesh = bpy.data.meshes.new(name)
    verts = [(x, y, z) for z in (bottom, top) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    faces.extend((i, (i+1) % n, (i+1) % n + n, i+n) for i in range(n))
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    bevel = obj.modifiers.new("Machined edge", "BEVEL")
    bevel.width = min(.85, (top-bottom)/3)
    bevel.segments = 5
    obj.modifiers.new("Normals", "WEIGHTED_NORMAL")


def disk(name, x, radius, z, mat):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=radius, depth=.12, location=(x, 0, z))
    bpy.context.object.name = name
    bpy.context.object.data.materials.append(mat)


def aim(obj):
    obj.rotation_euler = (Vector((0, 0, 2)) - obj.location).to_track_quat('-Z', 'Y').to_euler()


aluminum = finish("Space gray aluminum", (.19,.20,.22), .31, .83)
glass = finish("Graphite glass border", (.011,.014,.017), .20, .18)
panel("Case",203.2,134.8,9.8,0,5.64,aluminum)
panel("Cover glass",202.4,134,9.35,5.45,6.1,glass)
disk("Touch ID rim",90.2,5.8,6.16,aluminum)
disk("Home key",90.2,5.14,6.25,glass)
disk("Front camera",-90.8,1.25,6.17,finish("Lens",(.02,.055,.085),.14,.55))

display = bpy.data.materials.new("Actual sample dashboard")
display.use_nodes = True
nodes = display.node_tree.nodes
screen = nodes.new("ShaderNodeTexImage")
screen.image = bpy.data.images.load(screen_path)
shader = nodes.get("Principled BSDF")
display.node_tree.links.new(screen.outputs["Color"], shader.inputs["Base Color"])
display.node_tree.links.new(screen.outputs["Color"], shader.inputs["Emission Color"])
shader.inputs["Emission Strength"].default_value = .75
shader.inputs["Roughness"].default_value = .37
shader.inputs["Specular IOR Level"].default_value = .09
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,0,6.13))
bpy.context.object.dimensions = (160.5,120.4,0)
bpy.context.object.data.materials.append(display)

if output.lower().endswith(".glb"):
    from mathutils import Matrix
    bpy.context.object.name = "Sample dashboard"
    # Model dimensions above are in mm. glTF uses metres.
    bpy.context.view_layer.update()
    for obj in scene.objects:
        obj.matrix_world = Matrix.Scale(.001, 4) @ obj.matrix_world
    bpy.ops.export_scene.gltf(filepath=output, export_format="GLB", export_apply=True,
                              export_yup=True, export_animations=False)
    sys.exit(0)

bpy.ops.mesh.primitive_plane_add(size=1400,location=(0,0,-.08))
bpy.context.object.data.materials.append(finish("Sage work surface",(.11,.16,.145),.66))
for pos, power, size in [((-135,95,275),450000,220),((180,-50,140),180000,125),((0,260,140),280000,120)]:
    bpy.ops.object.light_add(type="AREA",location=pos)
    lamp=bpy.context.object
    lamp.data.energy, lamp.data.size = power, size
    aim(lamp)
scene.world=bpy.data.worlds.new("Studio")
scene.world.color=(.26,.26,.26)
bpy.ops.object.camera_add(location=(58,-118,259))
cam=bpy.context.object
aim(cam)
cam.data.type,cam.data.ortho_scale="ORTHO",273
scene.camera=cam
scene.render.engine="CYCLES"
scene.cycles.samples=40
scene.cycles.use_denoising=True
scene.render.resolution_x,scene.render.resolution_y,scene.render.resolution_percentage=1440,1080,100
scene.render.image_settings.file_format="WEBP"
scene.render.image_settings.quality=90
scene.render.filepath=output
bpy.ops.render.render(write_still=True)
