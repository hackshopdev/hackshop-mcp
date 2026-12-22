"""Shared Blender helpers for the concept films: PBR materials, geometry, light, camera, render loop.

Metres everywhere. The material recipes follow scripts/blender/photoreal_scenes.py (its helpers are
closures inside one function, so the ones the films need live here), with macro-scale detail added:
the films look at 55-90 mm objects from 30-60 cm away.
"""

from __future__ import annotations

import math
import os
import time
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
CACHE = Path(os.environ.get("HACKSHOP_SCENE_CACHE", "/tmp/hackshop-scene-assets"))
PH = CACHE / "polyhaven"
LOADED: list[Path] = []  # non-image files a scene reads, for --list-files


def V(*a):
    return Vector(a)


def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def lin(h):
    if not isinstance(h, str):
        return tuple(h) if len(h) == 4 else tuple(h) + (1.0,)
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


# ---------------------------------------------------------------- easing


def clamp01(x):
    return min(1.0, max(0.0, x))


def smoother(x):
    x = clamp01(x)
    return x * x * x * (x * (6 * x - 15) + 10)


def ramp(t, a, b):
    return smoother((t - a) / (b - a))


# ---------------------------------------------------------------- materials


class Mat:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.nt = self.mat.node_tree
        self.bsdf = self.nt.nodes["Principled BSDF"]

    def node(self, kind, **props):
        n = self.nt.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.nt.links.new(a, b)

    def set(self, **kw):
        for k, v in kw.items():
            self.bsdf.inputs[k.replace("_", " ")].default_value = v
        return self

    def to(self, sock, name):
        self.link(sock, self.bsdf.inputs[name])
        return self

    # -- small node vocabulary
    def coord(self, kind="Object", scale=1.0, rot=(0, 0, 0), loc=(0, 0, 0)):
        tc = self.node("ShaderNodeTexCoord")
        mp = self.node("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (scale,) * 3 if isinstance(scale, (int, float)) else scale
        mp.inputs["Rotation"].default_value = rot
        mp.inputs["Location"].default_value = loc
        self.link(tc.outputs[kind], mp.inputs["Vector"])
        return mp.outputs["Vector"]

    def noise(self, vec, scale, detail=4.0, rough=0.5, dist=0.0):
        n = self.node("ShaderNodeTexNoise")
        for k, v in (("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", dist)):
            n.inputs[k].default_value = v
        self.link(vec, n.inputs["Vector"])
        return n.outputs[0]

    def rng(self, val, a, b, c, d):
        r = self.node("ShaderNodeMapRange")
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = a, b
        r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = c, d
        self.link(val, r.inputs["Value"])
        return r.outputs["Result"]

    def math(self, op, a, b=0.0, c=0.0):
        n = self.node("ShaderNodeMath", operation=op)
        for i, x in enumerate((a, b, c)):
            if isinstance(x, (int, float)):
                n.inputs[i].default_value = x
            else:
                self.link(x, n.inputs[i])
        return n.outputs["Value"]

    def mix(self, fac, a, b, blend="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        for s, x in (("Factor", fac), ("A", a), ("B", b)):
            sock = n.inputs[s] if s == "Factor" else n.inputs[{"A": 6, "B": 7}[s]]
            if isinstance(x, (int, float)) and s == "Factor":
                sock.default_value = x
            elif isinstance(x, (str, tuple)):
                sock.default_value = lin(x)
            else:
                self.link(x, sock)
        return n.outputs[2]

    def bump(self, height, strength, distance, normal=None):
        b = self.node("ShaderNodeBump")
        b.inputs["Strength"].default_value = strength
        b.inputs["Distance"].default_value = distance
        self.link(height, b.inputs["Height"])
        if normal is not None:
            self.link(normal, b.inputs["Normal"])
        return b.outputs["Normal"]

    def image(self, path, cs="sRGB", vec=None, proj="FLAT", ext="REPEAT", interp="Cubic"):
        t = self.node("ShaderNodeTexImage")
        t.image = bpy.data.images.load(str(path), check_existing=True)
        t.image.colorspace_settings.name = cs
        t.projection, t.extension, t.interpolation = proj, ext, interp
        if proj == "BOX":
            t.projection_blend = 0.15
        if vec is not None:
            self.link(vec, t.inputs["Vector"])
        return t.outputs["Color"]

    def dust(self, base, amount, scale=60.0):
        """Uneven sheen: broad handling smudges times fine dust. Returns a roughness socket."""
        v = self.coord("Object", scale)
        broad = self.rng(self.noise(v, 1.0, 5.0, 0.6), 0.42, 0.72, 0.0, 1.0)
        fine = self.rng(self.noise(v, 40.0, 3.0, 0.7), 0.35, 0.7, 0.35, 1.0)
        return self.rng(self.math("MULTIPLY", broad, fine), 0.0, 1.0, base, base + amount)


def plastic(name, color, rough=0.42, var=0.08, grain=9000.0, grain_depth=0.00001, sss=0.0, coat=0.0):
    """Moulded plastic with a fine spark-eroded grain and uneven sheen."""
    m = Mat(name)
    m.set(Base_Color=lin(color), Coat_Weight=coat, Coat_Roughness=0.2)
    m.to(m.dust(rough - var / 2, var * 1.5), "Roughness")
    v = m.coord("Object")
    m.to(m.bump(m.noise(v, grain, 2.0), 0.35, grain_depth), "Normal")
    if sss:
        m.set(Subsurface_Weight=sss, Subsurface_Radius=(0.002, 0.0015, 0.001), Subsurface_Scale=0.002)
    return m


def metal(name, color, rough=0.3, var=0.12, blast=0.0):
    m = Mat(name)
    m.set(Base_Color=lin(color), Metallic=1.0)
    m.to(m.dust(rough, var), "Roughness")
    if blast:
        v = m.coord("Object")
        m.to(m.bump(m.noise(v, 14000.0, 2.0), blast, 0.00001), "Normal")
    return m


def spun(name, color, rough=0.26, radial=True, depth=0.35):
    """Aluminium turned about its local Z: concentric streaks on faces, hoops round the side."""
    m = Mat(name)
    m.set(Base_Color=lin(color), Metallic=1.0, Anisotropic=0.6)
    tc = m.node("ShaderNodeTexCoord")
    sep = m.node("ShaderNodeSeparateXYZ")
    m.link(tc.outputs["Object"], sep.inputs[0])
    x, y, z = sep.outputs
    r = m.math("SQRT", m.math("ADD", m.math("MULTIPLY", x, x), m.math("MULTIPLY", y, y)))
    ang = m.math("ARCTAN2", y, x)
    # streaks vary fast across the lathe marks (r, z) and slowly along them (angle)
    cmb = m.node("ShaderNodeCombineXYZ")
    m.link(m.math("MULTIPLY", r, 9000.0), cmb.inputs[0])
    m.link(m.math("MULTIPLY", z, 9000.0), cmb.inputs[1])
    m.link(m.math("MULTIPLY", ang, 2.2), cmb.inputs[2])
    st = m.noise(cmb.outputs[0], 1.0, 6.0, 0.7)
    base = m.dust(rough, 0.10, 45.0)
    m.to(m.math("ADD", base, m.rng(st, 0.3, 0.7, -0.05, 0.07)), "Roughness")
    m.to(m.bump(st, depth, 0.000004), "Normal")
    t = m.node("ShaderNodeTangent", direction_type="RADIAL", axis="Z")
    m.to(t.outputs["Tangent"], "Tangent")
    return m


def pla(name, color, layer=0.0002, axis="X", rough=0.42):
    """FDM print: 0.2 mm layers stacked along `axis`, each laid down a little differently."""
    m = Mat(name)
    tc = m.node("ShaderNodeTexCoord")
    sep = m.node("ShaderNodeSeparateXYZ")
    m.link(tc.outputs["Object"], sep.inputs[0])
    a = sep.outputs["XYZ".index(axis)]
    wob = m.noise(tc.outputs["Object"], 180.0, 2.0)  # beads are never perfectly straight
    s = m.math("ADD", m.math("DIVIDE", a, layer), m.math("MULTIPLY", wob, 0.6))
    ridge = m.math("POWER", m.math("ABSOLUTE", m.math("SINE", m.math("MULTIPLY", s, math.pi))), 0.55)
    wn = m.node("ShaderNodeTexWhiteNoise", noise_dimensions="1D")
    m.link(m.math("FLOOR", s), wn.inputs["W"])
    per = wn.outputs["Value"]
    slow = m.node("ShaderNodeTexNoise", noise_dimensions="1D")  # temperature drift bands over many layers
    m.link(m.math("MULTIPLY", a, 700.0), slow.inputs["W"])
    slow.inputs["Detail"].default_value = 3.0
    band = slow.outputs[0]
    h = m.math("ADD", ridge, m.math("MULTIPLY", per, 0.8))
    n1 = m.bump(h, 0.6, 0.00003)
    fuzz = m.noise(tc.outputs["Object"], 2600.0, 3.0)
    m.to(m.bump(fuzz, 0.22, 0.00004, n1), "Normal")
    m.to(m.math("ADD", m.dust(rough, 0.16, 50.0), m.math("ADD", m.rng(per, 0, 1, -0.04, 0.04), m.rng(band, 0.3, 0.7, -0.03, 0.03))),
         "Roughness")
    c = lin(color)
    m.to(m.mix(m.rng(band, 0.25, 0.75, 0.0, 1.0), tuple(x * 0.95 for x in c[:3]), tuple(x * 1.05 for x in c[:3])), "Base Color")
    m.set(Specular_IOR_Level=0.45)
    return m


def cover_glass(name, tint=(0.0015, 0.0016, 0.002)):
    m = Mat(name)
    m.set(Base_Color=tint + (1,), IOR=1.52, Specular_IOR_Level=0.5)
    m.to(m.dust(0.02, 0.10, 70.0), "Roughness")
    return m


LOOK = "AgX - Medium High Contrast"
SCREEN_PEAK = 5.0  # orb_screens.PEAK


def lit_screen(name, first_frame: Path, frames: int, exposure: float):
    """AMOLED behind bonded glass: emission of the UI plus the glass's own reflection and faint smudges.
    The art is pre-inverted through AgX (orb_screens.encode), so it reads as designed at `exposure`."""
    m = Mat(name)
    t = m.node("ShaderNodeTexImage")
    img = bpy.data.images.load(str(first_frame))
    img.source = "SEQUENCE"
    img.colorspace_settings.name = "Non-Color"
    t.image, t.interpolation, t.extension = img, "Cubic", "EXTEND"
    t.image_user.frame_duration = frames
    t.image_user.frame_start = 1
    t.image_user.frame_offset = -1  # scene frame 1 shows s0000.png
    t.image_user.use_cyclic = True
    t.image_user.use_auto_refresh = True
    uv = m.node("ShaderNodeUVMap")
    m.link(uv.outputs["UV"], t.inputs["Vector"])
    g = m.node("ShaderNodeGamma")
    g.inputs["Gamma"].default_value = 4.0
    m.link(t.outputs["Color"], g.inputs["Color"])
    m.to(g.outputs["Color"], "Emission Color")
    m.set(Base_Color=(0.0015, 0.0016, 0.002, 1), Emission_Strength=SCREEN_PEAK / 2 ** exposure, IOR=1.52)
    m.to(m.dust(0.02, 0.10, 70.0), "Roughness")
    return m


def wood(name, pid, diff, small, size_m, rot=0.0, loc=(0, 0, 0), gain=1.0, sat=1.0, rough=(0.25, 0.75), coat=0.0,
         pores=0.35, scratches=0.0, normal=0.7):
    """Poly Haven wood scan on object XY plus fine pores (and scratches) the scan is too coarse to hold."""
    m = Mat(name)
    d = PH / pid
    v = m.coord("Object", 1.0 / size_m, (0, 0, rot), loc)
    col = m.image(d / f"{pid}_diff_{diff}.jpg", "sRGB", v)
    hsv = m.node("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value, hsv.inputs["Value"].default_value = sat, gain
    m.link(col, hsv.inputs["Color"])
    col = hsv.outputs["Color"]
    r = m.image(d / f"{pid}_rough_{small}.jpg", "Non-Color", v)
    nm = m.node("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = normal
    m.link(m.image(d / f"{pid}_nor_gl_{small}.jpg", "Non-Color", v), nm.inputs["Color"])
    n = nm.outputs["Normal"]
    # pores: short dark flecks stretched along the grain (texture U or V, chosen by `grain`)
    pv = m.coord("Object", (260.0, 5200.0, 260.0), (0, 0, rot))
    flecks = m.rng(m.noise(pv, 1.0, 2.0, 0.6), 0.60, 0.72, 0.0, 1.0)
    fibre = m.noise(m.coord("Object", (60.0, 9000.0, 60.0), (0, 0, rot)), 1.0, 3.0, 0.6)
    col = m.mix(m.math("MULTIPLY", flecks, pores), col, (0.10, 0.045, 0.016), "MIX")
    col = m.mix(0.5, col, m.mix(m.rng(fibre, 0.3, 0.7, 0, 1), (0.82, 0.80, 0.77), (1.12, 1.12, 1.12)), "MULTIPLY")
    rr = m.math("ADD", m.rng(r, 0, 1, rough[0], rough[1]), m.rng(m.noise(m.coord("Object", 9.0), 1.0, 5.0, 0.6), 0.35, 0.7, -0.05, 0.09))
    height = m.math("SUBTRACT", m.math("MULTIPLY", fibre, 0.25), flecks)
    if scratches:
        # a few directions of thin, long, broken scratches
        tot = None
        for k, (ang, w) in enumerate(((0.35, 1.0), (1.25, 0.8), (2.3, 0.9), (2.9, 0.6))):
            sv = m.coord("Object", (7.0, 420.0, 7.0), (0, 0, ang), (3.1 * k, 7.7 * k, 0))
            s = m.rng(m.noise(sv, 1.0, 1.0, 0.4, 0.35), 0.735, 0.76, 0.0, w)
            tot = s if tot is None else m.math("MAXIMUM", tot, s)
        tot = m.math("MULTIPLY", tot, scratches)
        col = m.mix(tot, col, (0.60, 0.42, 0.25), "MIX")
        stain = m.rng(m.noise(m.coord("Object", 14.0, loc=(4, 2, 0)), 1.0, 6.0, 0.65, 0.6), 0.58, 0.78, 0.0, 0.42 * scratches)
        col = m.mix(stain, col, (0.16, 0.085, 0.04), "MIX")
        dots = m.rng(m.noise(m.coord("Object", 95.0), 1.0, 2.0, 0.5), 0.76, 0.80, 0.0, 0.7 * scratches)
        col = m.mix(dots, col, (0.05, 0.03, 0.02), "MIX")
        height = m.math("SUBTRACT", height, m.math("MULTIPLY", tot, 1.5))
        rr = m.math("ADD", rr, m.math("MULTIPLY", tot, 0.15))
    m.to(col, "Base Color").to(rr, "Roughness").to(m.bump(height, 0.35, 0.00005, n), "Normal")
    m.set(Coat_Weight=coat, Coat_Roughness=0.28)
    return m


# ---------------------------------------------------------------- geometry


def mesh_obj(name, bm, mat=None, smooth=False, sharp=40):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for m in mat if isinstance(mat, (list, tuple)) else [mat]:
        if m is not None:
            me.materials.append(m.mat if hasattr(m, "mat") else m)
    o = link(bpy.data.objects.new(name, me))
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(sharp))
    return o


def rbox(name, size, loc, mat, bevel=0.002, seg=4, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = V(v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.49), segments=seg, profile=0.5,
                        affect="EDGES")
    o = mesh_obj(name, bm, mat, smooth=bevel > 0)
    o.location, o.rotation_euler = loc, rot
    return o


def rounded_outline(w, h, r, seg=12):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180),
                       (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def slab(name, outline, t, mat, bevel=0.0, seg=3):
    """Extruded outline from z = 0 to t, both rims bevelled."""
    bm = bmesh.new()
    bot = [bm.verts.new((x, y, 0)) for x, y in outline]
    top = [bm.verts.new((x, y, t)) for x, y in outline]
    bm.faces.new(list(reversed(bot)))
    bm.faces.new(top)
    n = len(outline)
    for i in range(n):
        bm.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i]))
    if bevel:
        rim = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-9]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=seg, profile=0.5, affect="EDGES")
    return mesh_obj(name, bm, mat, smooth=True, sharp=50)


def disc(name, r, mat, seg=160):
    bm = bmesh.new()
    vs = [bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), 0)) for i in range(seg)]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new("UVMap")
    for lp in f.loops:
        lp[uv].uv = (lp.vert.co.x / (2 * r) + 0.5, lp.vert.co.y / (2 * r) + 0.5)
    return mesh_obj(name, bm, mat)


def lathe(name, profile, mat, seg=192, loc=(0, 0, 0), rot=(0, 0, 0), sharp=35):
    """Revolve (r, z) around Z. A repeated point makes a hard edge."""
    bm = bmesh.new()
    rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in profile])
    for i in range(seg):
        a, b = rings[i], rings[(i + 1) % seg]
        for j in range(len(profile) - 1):
            if profile[j][0] < 1e-7 and profile[j + 1][0] < 1e-7:
                continue
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = mesh_obj(name, bm, mat, smooth=True, sharp=sharp)
    o.location, o.rotation_euler = loc, rot
    return o


def arc(cx, cz, r, a0, a1, n=8):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
            for i in range(n + 1)]


def tube(name, pts, r, mat, res=16, order=4, ring=6):
    """Cable along a NURBS through control points `pts`. Points can be moved per frame with set_tube."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = r, ring, True
    sp = cu.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (*c, 1)
    sp.use_endpoint_u, sp.order_u, sp.resolution_u = True, order, res
    cu.materials.append(mat.mat)
    return link(bpy.data.objects.new(name, cu))


def set_tube(o, pts, frame=None):
    for p, c in zip(o.data.splines[0].points, pts):
        p.co = (*c, 1)
        if frame is not None:
            p.keyframe_insert("co", frame=frame)


def boolean(target, cutter, op="DIFFERENCE", solver="EXACT"):
    mod = target.modifiers.new("b", "BOOLEAN")
    mod.operation, mod.solver, mod.object = op, solver, cutter
    with bpy.context.temp_override(object=target, active_object=target, selected_objects=[target]):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


def edge_bevel(o, width, angle=30, seg=3):
    b = o.modifiers.new("edge", "BEVEL")
    b.width, b.segments, b.limit_method, b.angle_limit = width, seg, "ANGLE", math.radians(angle)
    b.use_clamp_overlap, b.harden_normals = True, True
    return b


def rig(name, objs, loc=(0, 0, 0), rot=(0, 0, 0)):
    e = link(bpy.data.objects.new(name, None))
    for o in objs:
        o.parent = e
    e.location, e.rotation_euler = loc, rot
    return e


def ph_model(pid, tier="2k", keep=None):
    """A Poly Haven glTF as [meshes], transforms applied to world, unparented."""
    before = set(bpy.data.objects)
    LOADED.append(PH / pid / f"{pid}_{tier}.gltf")
    bpy.ops.import_scene.gltf(filepath=str(LOADED[-1]))
    new = [o for o in bpy.data.objects if o not in before]
    out = []
    for o in [o for o in new if o.type == "MESH"]:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        if keep is None or keep(o.name):
            out.append(o)
    for o in new:
        if o not in out:
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.update()
    return out


def bounds(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])


# ---------------------------------------------------------------- props


def pencil(name, length=0.172, r=0.0036, colour="#a7683c"):
    """Hexagonal cedar pencil along +X from the tip: graphite, scalloped cone, ferrule, eraser."""
    paint = plastic(name + "-paint", colour, 0.38, coat=0.35)
    cedar = Mat(name + "-cedar")
    v = cedar.coord("Object", (40, 900, 900))
    cedar.to(cedar.mix(cedar.noise(v, 1.0, 3.0), "#c99463", "#e2b685"), "Base Color").set(Roughness=0.7)
    lead = metal(name + "-lead", "#3a3b3d", 0.42)
    lead.set(Metallic=0.5)
    ferr = metal(name + "-ferrule", "#c9ccce", 0.24)
    rub = plastic(name + "-rubber", "#c9736b", 0.75, sss=0.1)
    parts = []
    cone = 0.019
    body = lathe(name + "-hex", [(0.0009, 0.0045), (r * 1.02, cone), (r * 1.02, length - 0.019), (0, length - 0.019)], paint, seg=6)
    edge_bevel(body, 0.0005, 25)
    # sharpened cone: a round cone that cuts the hexagon, so the paint line scallops by itself
    c = lathe(name + "-cone", [(0.0008, 0.0035), (r * 0.985, cone + 0.0012), (r * 0.5, cone + 0.0015)], cedar, seg=64)
    t = lathe(name + "-tip", [(0.0, 0.0), (0.00035, 0.0002), (0.00095, 0.0040), (0.0002, 0.0042)], lead, seg=32)
    fz = length - 0.0205
    prof = [(0.0037, fz)]
    for k in range(4):
        prof += [(0.00395, fz + 0.001 + k * 0.0022), (0.00365, fz + 0.0021 + k * 0.0022)]
    prof += [(0.0039, fz + 0.011), (0.0039, fz + 0.0125), (0.0036, fz + 0.0127)]
    f = lathe(name + "-ferr", prof, ferr, seg=64, sharp=60)
    e = lathe(name + "-eraser", [(0.0035, fz + 0.012), (0.0035, fz + 0.0185)] + arc(0.0025, fz + 0.0185, 0.001, 0, 90, 5) + [(0, fz + 0.0195)], rub, seg=64)
    parts = [body, c, t, f, e]
    for o in parts:
        o.rotation_euler = (0, math.radians(90), 0)
    return rig(name, parts)


def mug(name, colour="#b9b3a4", raw="#a8846a", h=0.088, r=0.041):
    """Hand-thrown stoneware: glaze that thins at the rim and stops short of a raw clay foot."""
    m = Mat(name + "-glaze")
    tc = m.node("ShaderNodeTexCoord")
    sep = m.node("ShaderNodeSeparateXYZ")
    m.link(tc.outputs["Object"], sep.inputs[0])
    z = sep.outputs[2]
    wav = m.math("MULTIPLY", m.noise(m.coord("Object", 45.0), 1.0, 3.0), 0.004)
    zz = m.math("ADD", z, wav)
    foot = m.rng(zz, h * 0.25, h * 0.27, 1.0, 0.0)
    rim = m.rng(zz, h * 0.965, h * 1.01, 0.0, 0.75)
    spk = m.rng(m.noise(m.coord("Object", 750.0), 1.0, 1.0), 0.70, 0.74, 0.0, 0.65)
    cloud = m.rng(m.noise(m.coord("Object", 38.0), 1.0, 5.0), 0.3, 0.7, 0.0, 1.0)
    g = m.mix(cloud, tuple(c * 0.86 for c in lin(colour)[:3]), tuple(c * 1.08 for c in lin(colour)[:3]))
    g = m.mix(spk, g, "#5d4a3a")
    g = m.mix(rim, g, "#8a5f43")
    m.to(m.mix(foot, g, raw), "Base Color")
    m.to(m.rng(foot, 0, 1, 0.24, 0.85), "Roughness")
    rings = m.math("SINE", m.math("MULTIPLY", z, 1500.0))  # throwing rings
    m.to(m.bump(m.math("ADD", m.math("MULTIPLY", rings, 0.10), m.noise(m.coord("Object", 90.0), 1.0, 4.0)), 0.25, 0.0005), "Normal")
    t = 0.0042
    prof = [(0, 0.0012), (r * 0.72, 0.0012), (r * 0.76, 0.0), (r * 0.82, 0.0004), (r * 0.90, 0.004), (r * 0.965, 0.012), (r, 0.026),
            (r * 1.005, h * 0.6), (r * 0.985, h - 0.003)] + arc(r * 0.985 - t / 2, h - 0.002, t / 2, 0, 180, 8) + \
           [(r * 0.985 - t, h - 0.01), (r - t, h * 0.5), (r * 0.93 - t, 0.012), (r * 0.7, 0.007), (0, 0.0065)]
    body = lathe(name + "-body", prof, m, seg=128, sharp=70)
    # strap handle: an ellipse swept along a C, thicker where it joins
    bm = bmesh.new()
    rows = []
    n, ring = 48, 20
    path = [V(r * 0.96, 0, h * 0.82), V(r * 1.30, 0, h * 0.93), V(r * 1.78, 0, h * 0.84), V(r * 1.80, 0, h * 0.50),
            V(r * 1.52, 0, h * 0.27), V(r * 0.97, 0, h * 0.22)]

    def bez(u):
        # uniform clamped B-spline by repeated averaging is overkill: Bernstein of degree 5
        q = path[:]
        while len(q) > 1:
            q = [a.lerp(b, u) for a, b in zip(q, q[1:])]
        return q[0]
    for i in range(n + 1):
        u = i / n
        c, d = bez(u), (bez(min(1, u + 0.01)) - bez(max(0, u - 0.01))).normalized()
        side, up = V(0, 1, 0), d.cross(V(0, 1, 0))
        k = 1 + 0.5 * (abs(2 * u - 1) ** 6)
        rows.append([bm.verts.new(c + side * (0.0078 * k * math.cos(2 * math.pi * j / ring)) + up * (0.0042 * k * math.sin(2 * math.pi * j / ring)))
                     for j in range(ring)])
    for i in range(n):
        for j in range(ring):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % ring], rows[i + 1][(j + 1) % ring], rows[i + 1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hd = mesh_obj(name + "-handle", bm, m, smooth=True, sharp=80)
    # a little coffee
    cof = Mat(name + "-coffee")
    cof.set(Base_Color=(0.012, 0.005, 0.002, 1), Roughness=0.06)
    lq = disc(name + "-coffee", r * 0.95 - t, cof)
    lq.location.z = h * 0.74
    return rig(name, [body, hd, lq])


def notebook(name, w=0.135, h=0.205, t=0.011):
    """Open notebook, spine along Y at x = 0: black cover, two swelling page blocks, blank faintly dotted paper."""
    paper = Mat(name + "-paper")
    paper.set(Subsurface_Weight=0.08, Subsurface_Radius=(0.002, 0.002, 0.002), Subsurface_Scale=0.001, Roughness=0.8)
    tc = paper.node("ShaderNodeTexCoord")
    sep = paper.node("ShaderNodeSeparateXYZ")
    paper.link(tc.outputs["UV"], sep.inputs[0])

    def cell(a, pitch):
        return paper.math("ABSOLUTE", paper.math("SUBTRACT", paper.math("FRACT", paper.math("DIVIDE", a, pitch)), 0.5))
    d = paper.math("ADD", paper.math("POWER", cell(sep.outputs[0], 0.005), 2.0), paper.math("POWER", cell(sep.outputs[1], 0.005), 2.0))
    dot = paper.rng(d, 0.0025, 0.0045, 0.45, 0.0)
    mott = paper.noise(paper.coord("Object", 25.0), 1.0, 4.0)
    base = paper.mix(mott, "#ece6d6", "#f4efe2")
    paper.to(paper.mix(dot, base, "#a9a496"), "Base Color")
    paper.to(paper.bump(paper.noise(paper.coord("Object", 3000.0), 1.0, 5.0), 0.2, 0.00003), "Normal")
    edge = Mat(name + "-edge")
    ev = edge.coord("Object", (30, 30, 9000))
    en = edge.noise(ev, 1.0, 2.0)
    edge.to(edge.mix(edge.rng(en, 0.35, 0.65, 0, 1), "#b9b09a", "#efe8d8"), "Base Color").set(Roughness=0.9)
    edge.to(edge.bump(en, 0.6, 0.0001), "Normal")
    cov = plastic(name + "-cover", "#17181a", 0.55, grain=1600.0, grain_depth=0.00006)
    parts = [rbox(name + "-cover", (2 * w + 0.008, h + 0.006, 0.0022), (0, 0, 0.0011), cov, bevel=0.0008)]
    N, M = 60, 24
    for side in (-1, 1):
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new("UVMap")

        def z(x):  # page block height over the spread: dives into the gutter, relaxes to the fore edge
            u = x / w
            return 0.0024 + t * (1 - math.exp(-u * 9.0)) * (1 - 0.32 * u ** 1.6) + (0.0035 if side > 0 else 0.0) * math.sin(math.pi * min(1, u * 1.1)) ** 2 * 0.5
        rows = [[bm.verts.new((side * (w * i / N), h * (j / M - 0.5), z(w * i / N))) for j in range(M + 1)] for i in range(N + 1)]
        for i in range(N):
            for j in range(M):
                f = bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]))
                for lp in f.loops:
                    lp[uv].uv = (lp.vert.co.x, lp.vert.co.y)
        low = 0.0023
        fore = [bm.verts.new((side * (w - 0.0015), v.co.y, low)) for v in rows[N]]
        for j in range(M):
            bm.faces.new((rows[N][j], fore[j], fore[j + 1], rows[N][j + 1])).material_index = 1
        for j in (0, M):
            base_row = [bm.verts.new((rows[i][j].co.x, rows[i][j].co.y, low)) for i in range(N + 1)]
            for i in range(N):
                bm.faces.new((rows[i][j], rows[i + 1][j], base_row[i + 1], base_row[i])).material_index = 1
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        parts.append(mesh_obj(name + "-pages", bm, [paper, edge], smooth=True, sharp=30))
    return rig(name, parts)


def usbc_plug(name, body="#1c1d20", length=0.019, ribs=5):
    """USB-C plug: tip at the origin, cable leaving along +X. Returns (rig, x where the cable starts)."""
    st = metal(name + "-shell", "#c6c8ca", 0.22)
    bl = plastic(name + "-grip", body, 0.5, grain=5000)
    parts = []

    def stadium(w, h, x0, x1, mat, bevel):
        o = slab(name + "-s", rounded_outline(h, w, h / 2 - 1e-6, 10), x1 - x0, mat, bevel)
        o.rotation_euler = (0, math.radians(90), 0)
        o.location = (x0, 0, 0)
        return o
    parts.append(stadium(0.00834, 0.00256, 0.0, 0.0072, st, 0.0002))
    parts.append(stadium(0.0112, 0.0060, 0.0066, 0.0066 + length, bl, 0.0009))
    x = 0.0066 + length
    prof = [(0.0030, x - 0.0005)]
    for k in range(ribs):
        a = x + k * 0.0021
        rr = 0.0029 - k * 0.00015
        prof += [(rr, a), (rr, a + 0.0013), (rr - 0.0006, a + 0.0014), (rr - 0.0006, a + 0.0020)]
    prof += [(0.0018, x + ribs * 0.0021 + 0.0006)]
    s = lathe(name + "-relief", prof, bl, seg=48, sharp=40)
    s.rotation_euler = (0, math.radians(90), 0)
    parts.append(s)
    return rig(name, parts), x + ribs * 0.0021


# ---------------------------------------------------------------- light, camera, render


def world_hdri(pid, strength, rot=0.0, tint=None, sat=1.0):
    w = bpy.data.worlds.new(pid)
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(PH / pid / f"{pid}_2k.hdr"))
    tc, mp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(rot))
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    hs = nt.nodes.new("ShaderNodeHueSaturation")
    hs.inputs["Saturation"].default_value = sat
    nt.links.new(env.outputs["Color"], hs.inputs["Color"])
    col = hs.outputs["Color"]
    if tint:
        mx = nt.nodes.new("ShaderNodeMix")
        mx.data_type, mx.blend_type = "RGBA", "MULTIPLY"
        mx.inputs["Factor"].default_value = 1.0
        nt.links.new(col, mx.inputs[6])
        mx.inputs[7].default_value = tuple(tint) + (1,)
        col = mx.outputs[2]
    nt.links.new(col, bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength


def aim(o, target):
    o.rotation_euler = (Vector(target) - Vector(o.location)).to_track_quat("-Z", "Y").to_euler()


def area(name, loc, target, size, energy, color=(1, 1, 1), spread=180, camera=False, glossy=True):
    d = bpy.data.lights.new(name, "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color, d.spread = "RECTANGLE", size[0], size[1], energy, color, math.radians(spread)
    o = link(bpy.data.objects.new(name, d))
    o.location = loc
    aim(o, target)
    o.visible_camera, o.visible_glossy = camera, glossy
    return o


def sun(name, az, el, energy, color, angle=1.5):
    """az: where the light comes from, degrees clockwise from -Y (the viewer), seen from above... +X is 90."""
    d = bpy.data.lights.new(name, "SUN")
    d.energy, d.color, d.angle = energy, color, math.radians(angle)
    o = link(bpy.data.objects.new(name, d))
    a, e = math.radians(az), math.radians(el)
    dirn = V(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
    o.location = dirn * 2
    aim(o, (0, 0, 0))
    return o, dirn


def gobo_window(dirn, dist, w, h, panes=(2, 3), bar=0.03, centre=(0, 0, 0.03), margin=1.2):
    """A window-shaped mask between a sun and the subject: camera never sees it, only its shadow."""
    m = Mat("gobo")
    m.set(Base_Color=(0.02, 0.02, 0.02, 1))
    objs = []

    def bar_(x, y, sx, sy):
        objs.append(rbox("gobo", (sx, sy, 0.02), (x, y, 0), m, bevel=0))
    for i in range(1, panes[0]):
        bar_(-w / 2 + w * i / panes[0], 0, bar, h)
    for j in range(1, panes[1]):
        bar_(0, -h / 2 + h * j / panes[1], w, bar)
    for s in (-1, 1):
        bar_(s * (w / 2 + margin / 2), 0, margin, h + 2 * margin)
        bar_(0, s * (h / 2 + margin / 2), w, margin)
    r = rig("gobo", objs)
    r.location = Vector(centre) + dirn * dist
    r.rotation_euler = (-dirn).to_track_quat("-Z", "Y").to_euler()
    for o in objs:
        o.visible_camera = o.visible_glossy = o.visible_diffuse = o.visible_transmission = False
    return r


def softbox(loc, target, panes, size, strength, color=(0.9, 0.95, 1.0), roll=0.0):
    """Window panes that only reflections can see: the streak across a cover glass."""
    m = Mat("softbox")
    v = m.coord("Object", 1.0)
    n = m.rng(m.noise(v, 5.0, 3.0), 0.3, 0.7, 0.65, 1.1)
    m.link(n, m.bsdf.inputs["Emission Strength"])
    m.set(Base_Color=(0, 0, 0, 1), Emission_Color=tuple(c * strength for c in color) + (1,), Specular_IOR_Level=0.0)
    w, h = size
    objs = []
    for i in range(panes[0]):
        for j in range(panes[1]):
            objs.append(rbox("pane", (w * 0.92, h * 0.94, 0.001), ((i - (panes[0] - 1) / 2) * w, (j - (panes[1] - 1) / 2) * h, 0), m, bevel=0))
    r = rig("softbox", objs, loc)
    aim(r, target)
    r.rotation_euler.rotate_axis("Z", roll)
    for o in objs:
        o.visible_camera = o.visible_diffuse = o.visible_shadow = False
    return r


def make_camera(lens, fstop):
    d = bpy.data.cameras.new("Camera")
    d.lens, d.sensor_width, d.sensor_fit = lens, 36.0, "HORIZONTAL"
    d.clip_start, d.clip_end = 0.01, 40
    d.dof.use_dof = True
    d.dof.aperture_fstop, d.dof.aperture_blades, d.dof.aperture_rotation = fstop, 9, 0.2
    o = link(bpy.data.objects.new("Camera", d))
    bpy.context.scene.camera = o
    return o


def orbit(cam, target, az, el, dist, focus):
    a, e = math.radians(az), math.radians(el)
    t = Vector(target)
    cam.location = t + dist * V(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
    aim(cam, t)
    fwd = (t - cam.location).normalized()
    cam.data.dof.focus_distance = (Vector(focus) - cam.location).dot(fwd)


def add_args(p):
    p.add_argument("--out", required=True, help="folder for f0001.jpg ...")
    p.add_argument("--frames", default="1", help="'1', '1-96', '1-144:4', or a comma list")
    p.add_argument("--samples", type=int, default=80)
    p.add_argument("--scale", type=int, default=100)
    p.add_argument("--png", action="store_true")
    p.add_argument("--budget", type=float, default=280, help="stop starting frames after this many seconds")
    p.add_argument("--exposure", type=float, default=None)
    p.add_argument("--cpu", action="store_true", help="for small motion checks on a machine without a GPU")
    p.add_argument("--list-files", action="store_true", help="print every outside file the scene uses, then stop")


def frame_list(s):
    out = []
    for part in s.split(","):
        rngp, _, step = part.partition(":")
        a, _, b = rngp.partition("-")
        out += list(range(int(a), int(b or a) + 1, int(step or 1)))
    return out


def use_gpu():
    """OptiX, then CUDA, then Metal. No CPU fallback: a farm that lost its cards should say so, not crawl."""
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "METAL"):
        try:
            prefs.compute_device_type = kind
        except TypeError:  # this build of Blender has no such backend
            continue
        prefs.refresh_devices()
        cards = [d for d in prefs.devices if d.type == kind]
        if cards:
            for d in prefs.devices:
                d.use = d.type == kind
            print(f"[film] {kind}: {', '.join(d.name for d in cards)}", flush=True)
            return kind
    raise SystemExit("[film] no OptiX, CUDA or Metal device found")


def list_files():
    files = {Path(bpy.path.abspath(i.filepath)).resolve() for i in bpy.data.images if i.filepath}
    seq = [i for i in bpy.data.images if i.source == "SEQUENCE"]
    for i in seq:
        files |= set(Path(bpy.path.abspath(i.filepath)).resolve().parent.glob("s*.png"))
    files |= {f.resolve() for f in LOADED}
    for f in list(files):
        if f.suffix == ".gltf":
            files |= set(f.parent.glob("*.bin"))
    for f in sorted(files):
        print("[file]", f.stat().st_size if f.exists() else "MISSING", f, flush=True)


def whole(path):
    """A JPEG cut short by a full disk has no end marker: count it as missing."""
    if not path.exists():
        return False
    b = path.read_bytes()
    return len(b) > 1000 and (path.suffix != ".jpg" or b[-2:] == b"\xff\xd9")


def render(args, exposure=0.0, look=LOOK, blur=False, bounces=(8, 4, 6, 8)):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    if args.list_files:
        list_files()
        return
    c = sc.cycles
    if args.cpu:
        c.device = "CPU"
    else:
        use_gpu()
        c.device = "GPU"
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.adaptive_min_samples = args.samples, True, 0.03, 16
    c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
    c.denoising_input_passes, c.denoising_prefilter, c.denoising_quality = "RGB_ALBEDO_NORMAL", "ACCURATE", "HIGH"
    c.denoising_use_gpu = not args.cpu
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = bounces
    c.blur_glossy, c.sample_clamp_indirect = 0.5, 6.0
    c.caustics_reflective = c.caustics_refractive = False
    c.use_animated_seed = True
    r = sc.render
    r.use_persistent_data = True
    r.resolution_x, r.resolution_y, r.resolution_percentage, r.fps = 1920, 1080, args.scale, 24
    r.use_motion_blur = blur
    r.motion_blur_shutter = 0.45
    vs = sc.view_settings
    vs.view_transform, vs.look = "AgX", look
    vs.exposure = exposure if args.exposure is None else args.exposure
    ims = r.image_settings
    ims.file_format = "PNG" if args.png else "JPEG"
    ims.color_mode = "RGB"
    ims.quality = 95
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    ext = "png" if args.png else "jpg"
    t0 = time.time()
    done = 0
    for f in frame_list(args.frames):
        dest = out / f"f{f:04d}.{ext}"
        if whole(dest):
            continue
        if done and time.time() - t0 > args.budget:
            print(f"[film] budget reached before frame {f}", flush=True)
            break
        t1 = time.time()
        sc.frame_set(f)
        tmp = out / f"tmp-{f:04d}.{ext}"
        r.filepath = str(tmp)
        for attempt in range(6):
            try:
                bpy.ops.render.render(write_still=True)
                break
            except RuntimeError as e:  # a full disk clears again: keep the slot, try the frame once more
                tmp.unlink(missing_ok=True)
                print("[film] retry", f, str(e).strip()[:120], flush=True)
                time.sleep(8)
        else:
            raise SystemExit("[film] could not write frames")
        if not whole(tmp):
            print("[film] short file, left for the next run", f, flush=True)
            continue
        tmp.replace(dest)
        done += 1
        print(f"[film] frame {f} {time.time() - t1:.1f}s", flush=True)
    print(f"[film] {done} frames in {time.time() - t0:.0f}s", flush=True)
