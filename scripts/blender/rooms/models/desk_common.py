"""Shared by the desk scene's device models: solids from step_mesh.py OBJs, screens, small connectors. Millimetres in, metres out."""

import math

import bpy
import film_lib as F
from mathutils import Matrix, Vector


def solids(path, axes):
    """{solid id: object} from an OBJ written by step_mesh.py. axes maps STEP axes to ours (3x3 rows)."""
    before = set(bpy.data.objects)
    bpy.ops.wm.obj_import(filepath=str(path), forward_axis="Y", up_axis="Z")
    m = Matrix.Scale(0.001, 4) @ Matrix(axes).to_4x4()
    out = {}
    for o in [o for o in bpy.data.objects if o not in before]:
        o.data.transform(m @ o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
        weld(o)
        out[int(o.name.split("_")[0][1:])] = o
    return out


def weld(o, dist=2e-6):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bm.to_mesh(o.data)
    bm.free()


def dress(o, mat, name, angle=30, bevel=0.0):
    """Material and smooth shading that keeps the CAD's real edges; an optional hairline bevel catches light."""
    o.name = name
    o.data.materials.clear()
    o.data.materials.append(mat.mat)
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(angle))
    if bevel:
        F.edge_bevel(o, bevel, angle, 2)
    return o


def panel(name, w, h, mat, x=0.0, y=0.0, z=0.0):
    """Upright UV-mapped rectangle facing -Y, metres, centred on x, z."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x - w / 2, y, z - h / 2), (x + w / 2, y, z - h / 2), (x + w / 2, y, z + h / 2), (x - w / 2, y, z + h / 2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for lp, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp.uv = c
    me.materials.append(mat.mat)
    return F.link(bpy.data.objects.new(name, me))


def lit(name, path, strength, rough=0.06, smudge=0.10, base=None):
    """A backlit panel bonded under glass: the art as light, plus the glass's own reflection and faint smudges."""
    m = F.Mat(name)
    m.to(m.image(path, "sRGB", ext="EXTEND"), "Emission Color")
    m.set(Base_Color=(0.004, 0.004, 0.0045, 1), Emission_Strength=strength, IOR=1.5)
    if base:
        m.to(m.image(base, "sRGB", ext="EXTEND"), "Base Color")
    m.to(m.dust(rough, smudge, 55.0), "Roughness")
    return m


def glass(name, rough=0.05, smudge=0.10, tint=(0.004, 0.004, 0.0045)):
    m = F.Mat(name)
    m.set(Base_Color=tint + (1,), IOR=1.5)
    m.to(m.dust(rough, smudge, 55.0), "Roughness")
    return m


def upright_slab(name, w, h, r, t, mat, bevel, y=0.0, x=0.0, z=0.0):
    """Rounded rectangle standing up, its front face at y and t deep behind it (metres)."""
    o = F.slab(name, F.rounded_outline(w, h, r, 14), t, mat, bevel)
    o.data.transform(Matrix.Rotation(math.radians(90), 4, "X"))  # z -> -y
    o.data.transform(Matrix.Translation((x, y + t, z)))
    return o


def rig(objs, name):
    e = F.link(bpy.data.objects.new(name, None))
    for o in objs:
        o.parent = e
    return e


def support(objs):
    """Lean (degrees about X) at which the parts rest on a table on two lines, from the hull of their side view."""
    pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
    pts = sorted({(round(p.y, 5), round(p.z, 5)) for p in pts})
    low = []
    for p in pts:  # lower hull
        while len(low) > 1 and (low[-1][0] - low[-2][0]) * (p[1] - low[-2][1]) - (low[-1][1] - low[-2][1]) * (p[0] - low[-2][0]) <= 0:
            low.pop()
        low.append(p)
    return [(a, b, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))) for a, b in zip(low, low[1:])]


def lowest(objs):
    bpy.context.view_layer.update()
    return min((o.matrix_world @ v.co).z for o in objs for v in o.data.vertices)


__all__ = ["solids", "dress", "panel", "lit", "glass", "upright_slab", "rig", "support", "lowest", "weld", "Vector"]
