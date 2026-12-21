"""Primitives for the catalog's original, illustrative Blender exterior models."""
import math
import bpy
import bmesh
from mathutils import Vector

_meshes = {}
_materials = {}


def reset():
    _meshes.clear()
    _materials.clear()


def mat(name, hexcolor, metallic=0.0, roughness=0.42):
    key = (name, hexcolor, metallic, roughness)
    if key not in _materials:
        value = hexcolor.lstrip("#")
        if len(value) == 3:
            value = "".join(ch * 2 for ch in value)
        srgb = [int(value[n:n+2], 16) / 255 for n in (0, 2, 4)]
        rgba = tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in srgb) + (1,)
        material = bpy.data.materials.new(name)
        material.diffuse_color = rgba
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = rgba
        shader.inputs["Roughness"].default_value = roughness
        shader.inputs["Metallic"].default_value = metallic
        _materials[key] = material
    return _materials[key]


def _mesh_object(name, location, material, rotation, key, make):
    key = key + (material.name,)
    mesh = _meshes.get(key)
    if mesh is None:
        mesh = bpy.data.meshes.new(name)
        bm = bmesh.new()
        make(bm)
        bm.normal_update()
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(material)
        _meshes[key] = mesh
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    if rotation:
        obj.rotation_euler = rotation
    return obj


def box(name, location, size, material, bevel=0.04, rotation=None):
    def make(bm):
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            for axis in range(3):
                v.co[axis] *= size[axis]
        if bevel:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * .46),
                            segments=4, affect="EDGES", profile=.5)
    return _mesh_object(name, location, material, rotation, ("box", tuple(size), bevel), make)


def cyl(name, location, radius, depth, material, rotation=None, vertices=48):
    def make(bm):
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=vertices,
                              radius1=radius, radius2=radius, depth=depth)
        for face in bm.faces:
            face.smooth = len(face.verts) == 4
    return _mesh_object(name, location, material, rotation, ("cylinder", radius, depth, vertices), make)


def sphere(name, location, size, material):
    def make(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=.5)
        for v in bm.verts:
            for axis in range(3):
                v.co[axis] *= size[axis]
        for face in bm.faces:
            face.smooth = True
    return _mesh_object(name, location, material, None, ("sphere", tuple(size)), make)


def text(name, body, location, size, material, rotation=(0, 0, 0), align="CENTER"):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body, curve.size, curve.align_x = body, size, align
    curve.align_y = "CENTER"
    curve.resolution_u = 3
    curve.materials.append(material)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.location, obj.rotation_euler = location, rotation
    return obj


# The pale studio shared by every gallery still: a matte colored sweep, three
# soft disk lamps and an orthographic camera, all scaled to the model's span.
FLOORS = {"readers": "#899791", "boards": "#818f86", "home": "#90978c",
          "computers": "#82929c", "wearables": "#a99a88", "displays": "#929a91"}


def aim(obj, target):
    obj.rotation_euler = (target - obj.location).to_track_quat("-Z", "Y").to_euler()


def sweep(lo, hi, hexcolor):
    """Add the floor, ambient fill and lamps around bounds lo..hi."""
    scene = bpy.context.scene
    mid, span = (lo + hi) / 2, max(hi - lo)
    floor = mat("Studio sweep", hexcolor, roughness=.86)
    bpy.ops.mesh.primitive_plane_add(size=span*180, location=(mid.x,mid.y,lo.z-span*.002))
    plane = bpy.context.object
    plane.data.materials.append(floor)
    scene.world = bpy.data.worlds.new("Neutral ambient fill")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (.65,.71,.75,1)
    bg.inputs["Strength"].default_value = .36
    for pos, energy, size, color in [
        ((-1.15,-1.5,2.2), 135, 1.75, (1,.94,.86)),
        ((1.6,-.6,1.3), 68, 1.25, (.77,.88,1)),
        ((-.35,1.65,1.8), 115, 1.36, (.88,.97,1))]:
        bpy.ops.object.light_add(type="AREA", location=mid + Vector(pos)*span)
        lamp = bpy.context.object
        lamp.data.energy = energy*span*span
        lamp.data.shape = "DISK"
        lamp.data.size = size*span
        lamp.data.color = color
        aim(lamp, mid)
    return plane


def default_direction(lo, hi):
    size = hi - lo
    return (.34,-.68,1.55) if size.z / max(size.x, size.y) < .30 else (.45,-1.48,.76)


def ortho_camera(points, mid, span, direction, margin=1.14):
    """Orthographic camera fitted to world points, centered on their silhouette."""
    bpy.ops.object.camera_add(location=mid + Vector(direction).normalized()*span*4)
    cam = bpy.context.object
    aim(cam, mid)
    cam.data.type = "ORTHO"
    cam.data.clip_start = max(.00005,span*.0001)
    cam.data.clip_end = span*220
    inverse = cam.rotation_euler.to_matrix().inverted()
    projected = [inverse @ (p-mid) for p in points]
    xmin,xmax=min(p.x for p in projected),max(p.x for p in projected)
    ymin,ymax=min(p.y for p in projected),max(p.y for p in projected)
    cam.location += cam.rotation_euler.to_matrix() @ Vector(((xmin+xmax)/2,(ymin+ymax)/2,0))
    cam.data.ortho_scale = max(xmax-xmin,(ymax-ymin)*4/3)*margin
    return cam


def set_view(scene):
    scene.render.engine = "CYCLES"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = -.65
