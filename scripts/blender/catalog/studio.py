"""Primitives for the catalog's original, illustrative Blender exterior models."""
import math
import bpy
import bmesh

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
