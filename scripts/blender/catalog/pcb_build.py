"""Blender half of pcb.py: component library, studio, camera, renders and GLB export."""
import json
import math
import random
import time
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

import pcb
import pcb_boards as PB
import studio
from pcb_boards import fp, SIZES

MM = .001
LOD = 0          # 1 = light geometry and plain materials for the web GLB
ATLAS = {}
OUT = None

# ===========================================================================
# materials


def lin(c):
    if isinstance(c, str):
        c = [v / 255 for v in pcb._hex(c)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c) + (1,)


# name: color, metallic, roughness, coat, grain (roughness/bump noise), noise scale per mm
MATS = {
    "steel": ("#d2cfc9", 1, .25, 0, .035, 1.2), "tinshield": ("#d3d1cc", 1, .33, 0, .05, .8), "lid": ("#cbc3b6", 1, .36, 0, .05, 3),
    "steeldark": ("#8d8a86", 1, .34, 0, .04, 2), "gold": ("#f2c47c", 1, .22, 0, .02, 2), "brass": ("#c9a24e", 1, .3, 0, .05, 4),
    "tin": ("#cfcfcc", 1, .28, 0, .14, 5), "solder": ("#c4c5c4", 1, .24, 0, .16, 2.5), "alu": ("#c8cacb", 1, .30, 0, .04, 2),
    "epoxy": ("#17171a", 0, .56, 0, .10, 14), "epoxy2": ("#1f1f23", 0, .46, 0, .08, 14), "black": ("#101012", 0, .42, 0, .08, 5), "void": ("#040405", 0, .8, 0, 0, 1),
    "brown": ("#54453c", 0, .5, 0, .08, 5), "white": ("#e6e3da", 0, .42, 0, .05, 5), "cream": ("#e3d6b8", 0, .48, 0, .05, 5),
    "blue": ("#2b86dd", 0, .4, 0, .05, 5), "grey": ("#6f7276", 0, .55, 0, .10, 8), "ferrite": ("#3a3b3e", 0, .62, 0, .12, 8),
    "mlcc": ("#9a7f5e", 0, .42, .2, .06, 6), "mlcc2": ("#b79f7c", 0, .42, .2, .06, 6), "mlcc3": ("#7c6a55", 0, .45, .2, .06, 6), "resist": ("#121216", 0, .30, .4, .04, 6), "alumina": ("#e8e8e4", 0, .5, 0, .05, 6),
    "ledlens": ("#f2efe0", 0, .28, .4, .03, 5), "ledgreen": ("#d8f0b8", 0, .25, .4, 0, 5), "ledred": ("#f0b0a0", 0, .25, .4, 0, 5), "ledamber": ("#f3c860", 0, .25, .4, 0, 5), "phos": ("#e9d36a", 0, .5, 0, 0, 5),
    "orange": ("#d9861d", 0, .3, .5, 0, 5), "glass": ("#08090c", 0, .08, .6, 0, 1), "paper": ("#e9e7e0", 0, .5, 0, .03, 4), "red": ("#b3241c", 0, .45, 0, .05, 5),
    "blasted": ("#808081", .4, .48, 0, .10, 14), "gunmetal": ("#38393b", .55, .50, 0, .08, 10), "thorgrey": ("#77777a", .4, .44, 0, .08, 10), "satin": ("#dcdcdb", .4, .38, 0, .05, 6), "panel": ("#17181a", 0, .42, .15, .05, 6), "anodised": ("#121214", .25, .36, 0, .05, 4), "flexback": ("#a8551c", 0, .4, .3, 0, 5), "substrate": ("#16302a", 0, .42, .2, .05, 6), "fr4sub": ("#2f6f6a", 0, .5, 0, .06, 6), "silicon": ("#3c4048", .6, .16, .3, .02, 2), "powder": ("#292a2d", 0, .52, 0, .22, 3.2), "contact": ("#8f7a50", 1, .36, 0, .05, 4), "tray": ("#212225", 0, .60, 0, .08, 6), "fan": ("#141416", 0, .48, 0, .06, 8), "copper": ("#c07a4e", 1, .32, 0, .05, 3),
    "sleeve": ("#23262e", 0, .4, .2, 0, 5), "fr4": ("#a79a5c", 0, .7, 0, .1, 8), "chipmark": ("#8b8b86", 0, .6, 0, 0, 5), "rubber": ("#1b1b1d", 0, .7, 0, .08, 6),
}
_mat = {}


def principled(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes["Principled BSDF"]


def M(name):
    if name in _mat:
        return _mat[name]
    if name.startswith("pcb:"):
        _mat[name] = board_mat(name[4:])
        return _mat[name]
    if name == "atlas":
        _mat[name] = atlas_mat()
        return _mat[name]
    color, metal, rough, coat, grain, scale = MATS[name]
    m, nt, bs = principled(name)
    bs.inputs["Base Color"].default_value = lin(color)
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = rough
    if coat:
        bs.inputs["Coat Weight"].default_value = coat
        bs.inputs["Coat Roughness"].default_value = .12
    if grain and not LOD:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        # every object gets its own patch of noise, so instances are not clones
        oi = nt.nodes.new("ShaderNodeObjectInfo")
        add = nt.nodes.new("ShaderNodeVectorMath")
        add.operation = "ADD"
        nt.links.new(tc.outputs["Object"], add.inputs[0])
        nt.links.new(oi.outputs["Location"], add.inputs[1])
        nt.links.new(add.outputs[0], mp.inputs["Vector"])
        mp.inputs["Scale"].default_value = (scale / MM * (9 if name in ("steel", "lid", "alu") else 1), scale / MM, scale / MM)
        no = nt.nodes.new("ShaderNodeTexNoise")
        no.inputs["Detail"].default_value = 4
        no.inputs["Scale"].default_value = 1
        nt.links.new(mp.outputs[0], no.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = .3, .7
        mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = max(.03, rough - grain * .7), rough + grain
        nt.links.new(no.outputs[0], mr.inputs["Value"])
        nt.links.new(mr.outputs[0], bs.inputs["Roughness"])
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = .22 if not metal else .025
        bp.inputs["Distance"].default_value = .02 * MM
        nt.links.new(no.outputs[0], bp.inputs["Height"])
        nt.links.new(bp.outputs[0], bs.inputs["Normal"])
        if metal:   # slow drift in tone, like handled plating
            n2 = nt.nodes.new("ShaderNodeTexNoise")
            n2.inputs["Scale"].default_value = .12
            nt.links.new(mp.outputs[0], n2.inputs["Vector"])
            mx = nt.nodes.new("ShaderNodeMix")
            mx.data_type = "RGBA"
            mx.inputs["A"].default_value = lin(color)
            mx.inputs["B"].default_value = tuple(v * .88 for v in lin(color)[:3]) + (1,)
            nt.links.new(n2.outputs[0], mx.inputs["Factor"])
            nt.links.new(mx.outputs["Result"], bs.inputs["Base Color"])
    _mat[name] = m
    return m


def img(path, noncolor=False):
    im = bpy.data.images.load(str(path), check_existing=True)
    if noncolor:
        im.colorspace_settings.name = "Non-Color"
    if LOD and max(im.size) > 2048:
        k = 2048 / max(im.size)
        im.scale(int(im.size[0] * k), int(im.size[1] * k))
    return im


def board_mat(key):
    m, nt, bs = principled("pcb " + key)
    T = lambda f, nc: (lambda t: (setattr(t, "image", img(OUT / f"{key}_{f}.png", nc)), setattr(t, "extension", "EXTEND"), t)[-1])(nt.nodes.new("ShaderNodeTexImage"))
    a, o, n = T("alb", False), T("orm", True), T("nrm", True)
    nt.links.new(a.outputs["Color"], bs.inputs["Base Color"])
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(o.outputs["Color"], sep.inputs[0])
    nt.links.new(sep.outputs["Green"], bs.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bs.inputs["Metallic"])
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 1.0
    nt.links.new(n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs[0], bs.inputs["Normal"])
    bs.inputs["Coat Roughness"].default_value = .16
    bs.inputs["Coat IOR"].default_value = 1.52
    if LOD:
        bs.inputs["Coat Weight"].default_value = .5
    else:
        mu = nt.nodes.new("ShaderNodeMath")
        mu.operation = "MULTIPLY"
        mu.inputs[1].default_value = .55
        nt.links.new(sep.outputs["Red"], mu.inputs[0])
        nt.links.new(mu.outputs[0], bs.inputs["Coat Weight"])
        n2 = nt.nodes.new("ShaderNodeNormalMap")
        n2.inputs["Strength"].default_value = .6
        nt.links.new(n.outputs["Color"], n2.inputs["Color"])
        # mask is never optically flat: a slow ripple breaks up the softbox
        tc = nt.nodes.new("ShaderNodeTexCoord")
        no = nt.nodes.new("ShaderNodeTexNoise")
        no.inputs["Scale"].default_value = 420
        no.inputs["Detail"].default_value = 3
        nt.links.new(tc.outputs["Object"], no.inputs["Vector"])
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = .25
        bp.inputs["Distance"].default_value = .02 * MM
        nt.links.new(no.outputs[0], bp.inputs["Height"])
        nt.links.new(n2.outputs[0], bp.inputs["Normal"])
        nt.links.new(bp.outputs[0], bs.inputs["Coat Normal"])
    e, ent, eb = principled("edge " + key)
    t = ent.nodes.new("ShaderNodeTexImage")
    t.image = img(OUT / f"{key}_edge.png")
    ent.links.new(t.outputs["Color"], eb.inputs["Base Color"])
    eb.inputs["Roughness"].default_value = .72
    _mat["edge:" + key] = e
    return m


def atlas_mat():
    m, nt, bs = principled("markings")
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img(OUT / "atlas.png")
    nt.links.new(t.outputs["Color"], bs.inputs["Base Color"])
    nt.links.new(t.outputs["Alpha"], bs.inputs["Alpha"])
    bs.inputs["Roughness"].default_value = .5
    m.surface_render_method = "BLENDED"
    return m


# ===========================================================================
# geometry


class G:
    """Collects polygons in millimetres; one mesh per kind of part."""

    def __init__(self):
        self.v, self.f, self.mats = [], [], []

    def _m(self, name):
        if name not in self.mats:
            self.mats.append(name)
        return self.mats.index(name)

    def poly(self, pts, mat, smooth=False, uv=None):
        i = len(self.v)
        self.v += [tuple(p) for p in pts]
        self.f.append((tuple(range(i, i + len(pts))), self._m(mat), smooth, uv))

    def box(self, x, y, z, sx, sy, sz, mat, bev=0.0, seg=2, rot=0, taper=0.0):
        """Centred on x, y; z is the underside. taper narrows the top."""
        if LOD:
            seg = 1
            if bev < .12:
                bev = 0
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        put = lambda p: (x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, z + p[2])
        bev = min(bev, min(sx, sy, sz) * .48)
        mi = self._m(mat)
        if bev <= 0:
            t = taper
            P = [(-sx / 2, -sy / 2, 0), (sx / 2, -sy / 2, 0), (sx / 2, sy / 2, 0), (-sx / 2, sy / 2, 0),
                 (-sx / 2 + t, -sy / 2 + t, sz), (sx / 2 - t, -sy / 2 + t, sz), (sx / 2 - t, sy / 2 - t, sz), (-sx / 2 + t, sy / 2 - t, sz)]
            i = len(self.v)
            self.v += [put(p) for p in P]
            for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
                self.f.append((tuple(i + k for k in q), mi, False, None))
            return
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            k = taper if v.co.z > 0 else 0
            v.co = (v.co.x * (sx - 2 * k), v.co.y * (sy - 2 * k), (v.co.z + .5) * sz)
        flat = set()
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=seg, affect="EDGES", profile=.5)
        self._bm(bm, put, mi, big=min(sx, sy, sz) * .1)

    def _bm(self, bm, put, mi, big=0):
        bm.normal_update()
        i = len(self.v)
        bm.verts.index_update()
        self.v += [put(v.co) for v in bm.verts]
        for f in bm.faces:
            n = f.normal
            flat = max(abs(n.x), abs(n.y), abs(n.z)) > .9999
            self.f.append((tuple(i + v.index for v in f.verts), mi, not flat, None))
        bm.free()

    def prism(self, outer, z0, z1, mat, holes=(), axis="z", smooth=False, caps=(True, True), hole_mat=None):
        """Extrude a 2D outline with holes. axis z: (x, y); y: (x, z); x: (y, z)."""
        put = {"z": lambda u, v, w: (u, v, w), "y": lambda u, v, w: (u, w, v), "x": lambda u, v, w: (w, u, v)}[axis]
        flip = axis == "y"
        mi = self._m(mat)

        def area(p):
            return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2
        loops = [list(outer)] + [list(h) for h in holes]
        loops[0] = loops[0] if area(loops[0]) > 0 else loops[0][::-1]
        loops[1:] = [h if area(h) < 0 else h[::-1] for h in loops[1:]]
        flatp = [p for l in loops for p in l]
        i = len(self.v)
        self.v += [put(u, v, z0) for u, v in flatp] + [put(u, v, z1) for u, v in flatp]
        n = len(flatp)
        tris = tessellate_polygon([[Vector((u, v, 0)) for u, v in l] for l in loops]) if holes or len(outer) > 4 else None
        F = lambda q, sm: self.f.append((tuple(q[::-1]) if flip else tuple(q), mi, sm, None))
        if tris is None:
            tris = [tuple(range(len(outer)))]
        for t in tris:
            a = area([flatp[k] for k in t])
            t = tuple(t) if a > 0 else tuple(t)[::-1]
            if caps[1]:
                F([i + n + k for k in t], False)
            if caps[0]:
                F([i + k for k in t[::-1]], False)
        k = 0
        for li, l in enumerate(loops):
            hm = self._m(hole_mat) if li and hole_mat else mi
            for j in range(len(l)):
                a, b = k + j, k + (j + 1) % len(l)
                q = (i + a, i + b, i + n + b, i + n + a)
                self.f.append((q[::-1] if flip else q, hm, smooth or len(l) > 11, None))
            k += len(l)

    def cyl(self, x, y, z, r, h, mat, seg=28, axis="z", r2=None, cap=True, bev=0.0):
        """axis z: base at z, rising h. axis y or x: starts at that coordinate."""
        if LOD:
            seg = max(8, seg // 2)
        r2 = r if r2 is None else r2
        mi = self._m(mat)
        rings = [(0, r), (h, r2)] if not bev else [(0, r - bev), (bev, r), (h - bev, r2), (h - bev * .3, r2 - bev * .3), (h, r2 - bev)]
        put = {"z": lambda u, v, w: (x + u, y + v, z + w), "y": lambda u, v, w: (x + v, y + w, z + u), "x": lambda u, v, w: (x + w, y + u, z + v)}[axis]
        i = len(self.v)
        for w, q in rings:
            self.v += [put(q * math.cos(k * math.tau / seg), q * math.sin(k * math.tau / seg), w) for k in range(seg)]
        for j in range(len(rings) - 1):
            for k in range(seg):
                a, b = i + j * seg + k, i + j * seg + (k + 1) % seg
                self.f.append(((a, b, b + seg, a + seg), mi, True, None))
        if cap:
            self.f.append((tuple(i + k for k in range(seg))[::-1], mi, False, None))
            self.f.append((tuple(i + (len(rings) - 1) * seg + k for k in range(seg)), mi, False, None))

    def tube(self, pts, w, t, mat):
        """A flat strip or square wire along pts (bent leads and contacts). w across, t thick; path in a plane."""
        mi = self._m(mat)
        pts = [Vector(p) for p in pts]
        d0 = (pts[-1] - pts[0])
        up = Vector((0, 0, 1))
        side = d0.cross(up)
        side = side.normalized() if side.length > 1e-6 else Vector((1, 0, 0))
        i = len(self.v)
        for k, p in enumerate(pts):
            a = (pts[k] - pts[k - 1]).normalized() if k else (pts[1] - pts[0]).normalized()
            b = (pts[k + 1] - pts[k]).normalized() if k < len(pts) - 1 else a
            tan = (a + b).normalized()
            n = side.cross(tan).normalized()
            for su, sn in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                self.v.append(tuple(p + side * su * w / 2 + n * sn * t / 2))
        for k in range(len(pts) - 1):
            for e in range(4):
                a, b = i + k * 4 + e, i + k * 4 + (e + 1) % 4
                self.f.append(((a, b, b + 4, a + 4), mi, False, None))
        self.f.append(((i + 3, i + 2, i + 1, i), mi, False, None))
        e = i + (len(pts) - 1) * 4
        self.f.append(((e, e + 1, e + 2, e + 3), mi, False, None))

    def decal(self, key, x, y, z, w, h, rot=0):
        if key not in ATLAS:
            return
        u0, v0, u1, v1 = ATLAS[key]
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        P = [(x + a * c - b * s, y + a * s + b * c, z) for a, b in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]
        self.poly(P, "atlas", uv=((u0, v0), (u1, v0), (u1, v1), (u0, v1)))

    def fillet(self, x, y, w, l, h, side):
        """Solder wetting up a part: a concave wedge. side: direction it runs out to."""
        dx, dy = {"l": (-1, 0), "r": (1, 0), "t": (0, 1), "b": (0, -1)}[side]
        prof = [(0, 0), (l, 0), (l * .55, h * .16), (l * .22, h * .45), (0, h)]
        mi = self._m("solder")
        px, py = -dy, dx
        i = len(self.v)
        n = len(prof)
        for s, k in ((-1, 1.0), (1, 1.0)):
            for a, b in prof:
                hw = w / 2 * (1 - .12 * a / l) * s
                self.v.append((x + dx * a + px * hw, y + dy * a + py * hw, b))
        self.f.append((tuple(range(i, i + n))[::-1], mi, False, None))
        self.f.append((tuple(range(i + n, i + 2 * n)), mi, False, None))
        for k in range(1, n - 1):
            self.f.append(((i + k, i + k + 1, i + n + k + 1, i + n + k), mi, True, None))

    def mesh(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata([(x * MM, y * MM, z * MM) for x, y, z in self.v], [], [f[0] for f in self.f])
        for m in self.mats:
            me.materials.append(M(m))
        for p, (_, mi, sm, _) in zip(me.polygons, self.f):
            p.material_index = mi
            p.use_smooth = sm
        uvl = me.uv_layers.new(name="UVMap")
        for p, f in zip(me.polygons, self.f):
            if f[3]:
                for li, t in zip(p.loop_indices, f[3]):
                    uvl.data[li].uv = t
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-7)   # weld, so round things shade smoothly
        bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if me.materials[f.material_index].name != "markings"])
        bm.to_mesh(me)
        bm.free()
        me.set_sharp_from_angle(angle=math.radians(38))
        return me


def rr(w, h, r, seg=6, x=0, y=0):
    """Rounded rectangle outline, counter-clockwise."""
    if LOD:
        seg = max(2, seg // 2)
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            out.append((x + cx + r * math.cos(a), y + cy + r * math.sin(a)))
    return out


def rc(w, h, x=0, y=0):
    return [(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)]


def circle(x, y, r, n=28):
    if LOD:
        n = max(8, n // 2)
    return [(x + r * math.cos(k * math.tau / n), y + r * math.sin(k * math.tau / n)) for k in range(n)]


# --------------------------------------------------------------------- parts


def smd_ends(g, w, h, t, body, ends="tin", cap=.24, bev=.05):
    e = w * cap
    g.box(0, 0, .02, w - 2 * e * .9, h * .96, t * .95, body, bev * .6)
    for s in (-1, 1):
        g.box(s * (w / 2 - e / 2), 0, .015, e, h, t, ends, bev)
        g.fillet(s * w / 2, 0, h * .96, w * .20 + .05, t * .72, "r" if s > 0 else "l")


def k_c(g, p):
    w, h, t = SIZES[p["size"]]
    smd_ends(g, w, h, t, p.get("body", "mlcc"), cap=.24)


def k_r(g, p):
    w, h, t = SIZES[p["size"]]
    t = min(t * .75, .5)
    smd_ends(g, w, h, t, "alumina", cap=.2, bev=.03)
    g.box(0, 0, t * .93, w * .62, h * .93, .035, "resist", .01)


def k_led(g, p):
    w, h, t = SIZES[p["size"]]
    g.box(0, 0, .02, w, h, .25, "white", .02)
    g.box(0, 0, .25, w * .62, h * .92, .35, {"green": "ledgreen", "red": "ledred", "amber": "ledamber"}.get(p.get("hue"), "ledlens"), .06)
    for s in (-1, 1):
        g.box(s * w * .44, 0, .02, w * .14, h * .9, .27, "gold")
        g.fillet(s * w / 2, 0, h * .9, .25, .25, "r" if s > 0 else "l")


def k_l(g, p):
    w, h, t = SIZES[p["size"]]
    smd_ends(g, w, h, t, "ferrite", cap=.22)


def k_fuse(g, p):
    w, h, t = SIZES[p["size"]]
    smd_ends(g, w, h, t * .6, "brass", cap=.2)


def pin1(g, p, w, h, t):
    if p.get("dot", True):
        r = min(w, h) * .045
        g.cyl(-w / 2 + r * 2.6, h / 2 - r * 2.6, t - .02, r, .024, "epoxy2", 20)


def k_bga(g, p):
    w, h, t = p["w"], p["h"], p["t"]
    g.box(0, 0, .16, w, h, .24, "fr4x" if "fr4x" in MATS else "epoxy2", .02)
    g.box(0, 0, .38, w - .02, h - .02, t - .38 + .2, p.get("body", "epoxy"), .05)
    if not LOD:
        for s in (-1, 1):
            n = int(w / .8)
            for i in range(n):
                g.cyl((i - (n - 1) / 2) * .8, s * (h / 2 - .45), 0, .2, .2, "solder", 8)
    pin1(g, p, w, h, t + .2)
    label(g, p, t + .206)


def label(g, p, z, dx=0, dy=0, rot=0):
    L = p.get("label")
    if L:
        g.decal(p["_key"] + "-label", dx + L.get("dx", 0), dy + L.get("dy", 0), z, L["w"], L["h"], rot + L["rot"])


def k_lid(g, p):
    w, h, t = p["w"], p["h"], p["t"]
    if p.get("style") == "pan":
        return lid_pan(g, p)
    g.box(0, 0, .12, w, h, .55, "epoxy2", .03)
    if p.get("style") == "2712":   # two steps run across the lid
        z0, z1, z2 = .67, t - .35, t
        s = w - .5
        prof = [(-s / 2, z0), (s / 2, z0), (s / 2, z1 - .08), (s / 2 - .1, z1), (5.95, z1), (5.7, z1 - .28), (5.15, z1 - .28), (4.95, z2 - .06), (4.85, z2),
                (-4.45, z2), (-4.55, z2 - .06), (-4.75, z1 - .28), (-5.3, z1 - .28), (-5.55, z1), (-s / 2 + .1, z1), (-s / 2, z1 - .08)]
        g.prism([(y, z) for y, z in prof], -s / 2, s / 2, "lid", axis="x")
        g.cyl(-w / 2 + 1.1, h / 2 - 1.0, z1 - .01, .42, .02, "void", 24)
        label(g, p, z2 + .006, dx=.3, dy=-.3)
    else:   # 2711: a stamped pan with a raised middle
        s = w - .3
        g.box(0, 0, .67, s, s, .55, "lid", .12, 3)
        q = s - 2.0
        for a, b, m in ((rr(s - 1.2, s - 1.2, 1.6), rr(q, q, 1.8), "lid"),):
            pass
        ring(g, s - 1.5, s - 2.3, 1.5, 1.24, .82, "lid")
        ring(g, s - 2.3, s - 3.3, 1.7, .82, t, "lid")
        g.prism(rr(s - 3.3, s - 3.3, 1.5, 8), .82, t, "lid", smooth=False)
        g.poly([(x, y, 1.222) for x, y in rr(s - 1.5, s - 1.5, 1.5, 8)], "steeldark")
        label(g, p, t + .006)


def ring(g, a, b, r, za, zb, mat, seg=8):
    """A sloped rounded-square band from size a at za to size b at zb."""
    A, B_ = rr(a, a, r, seg), rr(b, b, max(.3, r - (a - b) / 2 * .3), seg)
    n = len(A)
    for i in range(n):
        j = (i + 1) % n
        g.poly([(*A[i], za), (*A[j], za), (*B_[j], zb), (*B_[i], zb)], mat, True)


def k_qfn(g, p):
    w, h, t = p["w"], p["h"], p.get("t", .85)
    for x, y, pw, ph, _, _, s in fp(p)[0]:
        if s in "lr":
            sx = 1 if s == "r" else -1
            g.box(sx * (w / 2 - .12), y, .0, .3, ph * .9, .2, "tin")
            g.fillet(sx * (w / 2 + .02), y, ph * .95, .3, .2, s)
        else:
            sy = 1 if s == "t" else -1
            g.box(x, sy * (h / 2 - .12), .0, pw * .9, .3, .2, "tin")
            g.fillet(x, sy * (h / 2 + .02), pw * .95, .3, .2, s)
    g.box(0, 0, .05, w, h, t - .05, p.get("body", "epoxy"), .04)
    pin1(g, p, w, h, t)
    label(g, p, t + .006)


def gull(g, x, y, s, w, out, z, t=.13):
    """One gull-wing lead leaving the body at (x, y) in direction s."""
    d = {"l": (-1, 0), "r": (1, 0), "t": (0, 1), "b": (0, -1)}[s]
    q = [(0, z), (out * .28, z), (out * .5, z * .5), (out * .62, .08), (out * 1.0, .07)]
    g.tube([(x + d[0] * a, y + d[1] * a, b) for a, b in q], w, t, "tin")
    g.fillet(x + d[0] * out, y + d[1] * out, w * 1.25, .28, .14, s)


def k_qfp(g, p):
    w, h, t = p["w"], p["h"], p.get("t", 1.3)
    for x, y, pw, ph, _, _, s in fp(p)[0]:
        if s in "lr":
            gull(g, (w / 2 - .05) * (1 if s == "r" else -1), y, s, min(ph * .75, .27), 1.15, t * .5)
        else:
            gull(g, x, (h / 2 - .05) * (1 if s == "t" else -1), s, min(pw * .75, .27), 1.15, t * .5)
    g.box(0, 0, .1, w, h, t - .1, "epoxy", .07)
    pin1(g, p, w, h, t)
    label(g, p, t + .006)


def k_sop(g, p):
    w, h, t, out = p["w"], p["h"], p.get("t", 1.5), p.get("lead", .8)
    for x, y, pw, ph, _, _, s in fp(p)[0]:
        gull(g, (w / 2 - .03) * (1 if s == "r" else -1), y, s, ph * .8, out + .15, t * .45, .15)
    g.box(0, 0, .08, w, h, t - .08, "epoxy", .06)
    if h > 2.6 and w > 2:
        pin1(g, p, w, h, t)
    label(g, p, t + .006)


def k_sot223(g, p):
    t = 1.65
    for x in (-2.3, 0, 2.3):
        gull(g, x, -1.7, "b", .75, 1.7, .85, .26)
    gull(g, 0, 1.7, "t", 3.0, 1.7, .85, .26)
    g.box(0, 0, .06, 6.5, 3.5, t - .06, "epoxy", .1)
    label(g, p, t + .006)


def k_ind(g, p):
    w, h, t = p["w"], p["h"], p["t"]
    g.box(0, 0, .06, w * .98, h, t, p.get("body", "ferrite"), .1)
    for s in (-1, 1):
        g.box(s * w * .47, 0, .02, w * .10, h * .72, t * .55, "tin", .02)
        g.fillet(s * w * .52, 0, h * .7, .3, t * .3, "r" if s > 0 else "l")
    label(g, p, t + .066)


def k_drum(g, p):
    d, t = p["d"], p["t"]
    g.prism(rr(d, d, d * .28, 5), .06, .5, "epoxy2")
    g.cyl(0, 0, .5, d * .43, t - .9, "ferrite", 40)
    g.cyl(0, 0, t - .55, d * .48, .5, "ferrite", 48, bev=.12)
    for s in (-1, 1):
        g.box(s * d * .45, 0, .03, d * .14, d * .4, .35, "tin", .03)
        g.fillet(s * d * .52, 0, d * .4, .4, .3, "r" if s > 0 else "l")
    label(g, p, t - .044)


def k_diode(g, p):
    w, h, t = p["w"], p["h"], p["t"]
    for s in (-1, 1):
        g.box(s * (w / 2 + .15), 0, .02, .75, h * .6, .16, "tin", .03)
        g.fillet(s * (w / 2 + .5), 0, h * .6, .22, .14, "r" if s > 0 else "l")
    g.box(0, 0, .08, w, h, t - .08, "epoxy", .09, taper=.08)
    if p.get("band", True):
        g.box(-w * .34, 0, t - .002, w * .1, h * .82, .008, "chipmark")
    label(g, p, t + .008)


k_tant = k_diode


def k_xtal(g, p):
    w, h, t = p["w"], p["h"], p["t"]
    g.box(0, 0, .02, w, h, t * .4, "brass", .06)
    g.box(0, 0, t * .4, w * .94, h * .93, t * .6, "tinshield", .12, 3)
    label(g, p, t + .006)


def k_hc49(g, p):
    S = lambda w, h: rr(w, h, h / 2 - .01, 10)
    g.prism(S(12.6, 4.9), .1, .5, "steel")
    g.prism(S(11.4, 4.1), .5, 3.1, "steel", smooth=True)
    a, b = S(11.4, 4.1), S(10.8, 3.5)
    for i in range(len(a)):
        j = (i + 1) % len(a)
        g.poly([(*a[i], 3.1), (*a[j], 3.1), (*b[j], 3.35), (*b[i], 3.35)], "steel", True)
    g.poly([(x, y, 3.35) for x, y in b], "steel")
    for s in (-1, 1):
        g.box(s * 5.8, 0, .02, 2.6, .6, .15, "tin")
    label(g, p, 3.356)


def k_elec(g, p):
    d, t = p["d"], p["t"]
    q = d / 2 + .15
    c = d * .22
    g.prism([(-q, -q), (q - c, -q), (q, -q + c), (q, q - c), (q - c, q), (-q, q)], .05, 1.0, "black")
    r = d / 2
    prof = [(r * .97, .9), (r * .97, 1.2), (r * .89, 1.45), (r * .89, 1.6), (r, 1.85), (r, t - .3), (r * .97, t - .1), (r * .9, t)]
    n = 24 if LOD else 56
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        for i in range(n):
            a, b = i * math.tau / n, (i + 1) * math.tau / n
            g.poly([(r0 * math.cos(a), r0 * math.sin(a), z0), (r0 * math.cos(b), r0 * math.sin(b), z0), (r1 * math.cos(b), r1 * math.sin(b), z1), (r1 * math.cos(a), r1 * math.sin(a), z1)], "alu", True)
    g.poly([(r * .9 * math.cos(i * math.tau / n), r * .9 * math.sin(i * math.tau / n), t) for i in range(n)], "alu")
    seg = [(r * .86 * math.cos(math.radians(a)), r * .86 * math.sin(math.radians(a)), t + .004) for a in range(120, 241, 8)]
    g.poly(seg, "epoxy2")
    for s in (-1, 1):
        g.box(s * (d * .5 + .3), 0, .02, 1.2, .8, .15, "tin")
        g.fillet(s * (d * .5 + .9), 0, .8, .25, .12, "r" if s > 0 else "l")
    label(g, p, t + .006)


def k_tact(g, p):
    w, h, t = p.get("w", 4.2), p.get("h", 3.2), p.get("t", 1.6)
    g.box(0, 0, .05, w, h, t * .7, p.get("base", "black"), .08)
    g.prism(rr(w * .98, h * .96, .5, 4), t * .7, t * .82, "steel", holes=[circle(0, 0, min(w, h) * .33, 32)])
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.tube([(sx * w * .46, sy * h * .33, t * .5), (sx * (w / 2 + .12), sy * h * .33, t * .45), (sx * (w / 2 + .2), sy * h * .33, .1), (sx * (w / 2 + .55), sy * h * .33, .08)], .55, .12, "tin")
            g.fillet(sx * (w / 2 + .55), sy * h * .33, .6, .22, .12, "r" if sx > 0 else "l")
        g.box(0, sx * h * .485, t * .3, w * .4, .12, t * .5, "steel")
    g.cyl(0, 0, t * .6, min(w, h) * .27, t * .75, p.get("cap", "black"), 36, bev=.1)


def k_sidebtn(g, p):
    g.box(0, 1.25, .05, 4.4, 2.5, 1.7, "black", .1)
    g.box(0, 1.35, 1.72, 4.0, 1.9, .12, "steel", .03)
    for s in (-1, 1):
        g.box(s * 2.25, .9, .02, .5, .8, 1.3, "steel", .04)
        g.fillet(s * 2.5, .9, .7, .3, .3, "r" if s > 0 else "l")
    g.box(0, -.35, .5, 2.2, 1.1, .85, "white", .2, 3)


def k_rgb(g, p):
    s = p.get("s", 5.0)
    k = s / 5
    t = 1.55 * k
    c = .55 * k
    o = [(-s / 2, -s / 2), (s / 2 - c, -s / 2), (s / 2, -s / 2 + c), (s / 2, s / 2), (-s / 2, s / 2)]
    g.prism(o, .12, t, "white", holes=[circle(0, 0, s * .37, 40)])
    g.cyl(0, 0, .15, s * .37, t * .55, "ledlens", 40)
    g.box(-.5 * k, .3 * k, t * .55 + .1, .9 * k, .7 * k, .1, "epoxy2")
    for a, b, m in ((.7, .5, "ledred"), (.7, -.3, "ledgreen"), (.4, -.8, "blue")):
        g.box(a * k, b * k, t * .55 + .1, .32 * k, .32 * k, .08, m)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.box(sx * s * .49, sy * s * .32, .02, .5 * k, .95 * k, .5 * k, "tin", .05)
            g.fillet(sx * (s * .49 + .25 * k), sy * s * .32, .9 * k, .4 * k, .35 * k, "r" if sx > 0 else "l")


def k_mic(g, p):
    w, h = p.get("w", 3.76), p.get("h", 2.95)
    g.box(0, 0, .02, w, h, .25, "fr4", .02)
    g.box(0, 0, .25, w * .95, h * .94, .75, p.get("body", "gold"), .16, 3)
    g.cyl(w * .25, 0, .985, .22, .02, "void", 20)


def k_antchip(g, p):
    w, h, t = p["w"], p["h"], p["t"]
    g.box(0, 0, .03, w, h, t, p.get("body", "grey"), .06)
    for s in (-1, 1):
        g.box(s * (w / 2 - .25), 0, .02, .55, h * 1.01, t + .015, "tin", .06)
        g.fillet(s * w / 2, 0, h, .3, t * .5, "r" if s > 0 else "l")


def k_ufl(g, p):
    g.box(0, 0, .02, 2.6, 2.6, .35, "white", .04)
    g.prism(circle(0, 0, 1.0, 36), .3, 1.25, "gold", holes=[circle(0, 0, .78, 36)])
    g.cyl(0, 0, .3, .25, .8, "gold", 18, bev=.08)
    for s in (-1, 1):
        g.box(s * 1.45, 0, .02, .6, 1.8, .15, "gold")
    g.box(0, -1.4, .02, .5, .8, .15, "gold")


def shell(g, outer, inner, d, mat="steel", y0=0.0):
    """A folded sheet-metal tube along y, open at the front."""
    g.prism(outer, y0, y0 + d, mat, holes=[inner], axis="y")


def slot(g, x, y, z, w, l, mat="void"):
    """A stamped window in a flat top: dark recess with a bent finger inside."""
    g.box(x, y, z - .02, w, l, .026, mat, 0)


def k_usbc(g, p):
    d, w, h, t = p.get("d", 7.5), 8.94, 3.16, .28
    zc = h / 2 + .05
    shell(g, rr(w, h, h / 2 - .02, 10, 0, zc), rr(w - 2 * t, h - 2 * t, h / 2 - t - .02, 10, 0, zc), d)
    shell(g, rr(w + .12, h + .10, h / 2 + .02, 10, 0, zc), rr(w - 2 * t, h - 2 * t, h / 2 - t - .02, 10, 0, zc), .35)
    g.box(0, d - .8, .3, w - 1.2, 1.5, h - .55, "black")
    g.prism(rr(w - 2 * t - .1, h - 2 * t - .1, h / 2 - t - .1, 8, 0, zc), d * .55, d * .57, "void", axis="y")
    g.box(0, d * .33, zc - .35, 6.65, d * .5, .7, "black", .08)
    for i in range(12):
        x = (i - 5.5) * .5
        g.box(x, d * .30, zc + .345, .27, d * .40, .02, "gold")
        g.tube([(x, d - .2, .9), (x, d + .15, .75), (x, d + .3, .1), (x, d + .85, .08)], .24, .12, "tin")
        g.fillet(x, d + .85, .25, .15, .1, "t")
    z = h + .055
    if p.get("slots", True):
        for s in (-1, 1):   # stamped latch windows
            slot(g, s * 2.6, d * .62, z, 1.5, .75)
            slot(g, s * 2.05, d * .62 + .55, z, .42, .55)
            g.box(s * 2.75, d * .60, z - .015, .7, .42, .03, "steeldark")
        g.box(0, d * .74, z - .01, 1.0, .34, .035, "steel", .015)
    slot(g, 0, d - .28, z, w - 2.8, .05, "steeldark")   # fold line
    for s in (-1, 1):
        for y in (d - 1.6, d - 5.6):
            g.box(s * (w / 2 + .02), y, -.3, .3, 1.1, 1.5, "steel", .05)
            g.fillet(s * (w / 2 + .12), y, 1.5, .55, .55, "r" if s > 0 else "l")


def k_musb(g, p):
    d, w, h, t = 5.6, 7.5, 2.55, .25
    top, bot = w / 2, w / 2 - 1.0
    O = lambda e, l=0: [(-bot + e, .12 + e), (bot - e, .12 + e), (top - e, 1.15 + e * .4), (top - e, h - e), (-top + e, h - e), (-top + e, 1.15 + e * .4)]
    shell(g, O(0), O(t), d)
    # flared lips
    g.poly([(-3.2, 0, h), (3.2, 0, h), (3.3, -.55, h + .42), (-3.3, -.55, h + .42)], "steel")
    g.poly([(-3.3, -.55, h + .36), (3.3, -.55, h + .36), (3.2, 0, h - .1), (-3.2, 0, h - .1)], "steel")
    for s in (-1, 1):
        g.poly([(s * top, 0, 1.3), (s * top, 0, h - .1), (s * (top + .42), -.5, h - .1), (s * (top + .42), -.5, 1.3)], "steel")
    g.poly([(-2.5, 0, .15), (2.5, 0, .15), (2.6, -.5, -.05), (-2.6, -.5, -.05)], "steel")
    g.prism(O(t + .02), d * .8, d * .82, "void", axis="y")
    g.box(0, d * .45, 1.35, 4.2, d * .7, .55, "black", .05)
    for i in range(5):
        x = (i - 2) * .65
        g.box(x, d * .4, 1.33, .3, d * .55, .03, "gold")
        g.tube([(x, d - .1, .6), (x, d + .2, .5), (x, d + .35, .09), (x, d + .85, .08)], .32, .12, "tin")
        g.fillet(x, d + .85, .34, .15, .1, "t")
    z = h + .005
    for s in (-1, 1):   # the two T-shaped latch windows
        slot(g, s * 2.0, 2.0, z, .62, 1.3)
        slot(g, s * 2.0, 2.75, z, 1.25, .42)
        g.box(s * 2.0, 1.85, z - .012, .3, .95, .03, "steeldark")
        slot(g, s * 2.3, d - .9, z, 1.0, .5)
        for y in (2.4, 4.9):
            g.box(s * (w / 2 + .1), y, .0, .5, 1.1, .7 if y < 3 else 1.1, "steel", .05)
            g.fillet(s * (w / 2 + .3), y, 1.3, .5, .4, "r" if s > 0 else "l")


def hdmi_shell(g, w, h, d, cx, cz, npin, pitch, zoff=.1):
    t = .26
    O = lambda e: [(-w / 2 + cx + e * .5, zoff + e), (w / 2 - cx - e * .5, zoff + e), (w / 2 - e, zoff + cz + e * .5), (w / 2 - e, zoff + h - e), (-w / 2 + e, zoff + h - e), (-w / 2 + e, zoff + cz + e * .5)]
    shell(g, O(0), O(t), d)
    for s in (-1, 1):   # rolled lip on the sides
        g.poly([(s * w / 2, 0, zoff + cz), (s * w / 2, 0, zoff + h - .1), (s * (w / 2 + .14), -.24, zoff + h), (s * (w / 2 + .14), -.24, zoff + cz)], "steel")
    g.poly([(-w / 2 + .3, 0, zoff + h), (w / 2 - .3, 0, zoff + h), (w / 2 - .2, -.24, zoff + h + .13), (-w / 2 + .2, -.24, zoff + h + .13)], "steel")
    g.poly([(-w / 2 + .2, -.24, zoff + h + .06), (w / 2 - .2, -.24, zoff + h + .06), (w / 2 - .3, 0, zoff + h - .08), (-w / 2 + .3, 0, zoff + h - .08)], "steel")
    g.poly([(-w / 2 + cx, 0, zoff), (w / 2 - cx, 0, zoff), (w / 2 - cx, -.22, zoff - .08), (-w / 2 + cx, -.22, zoff - .08)], "steel")
    g.prism(O(t + .02), d * .78, d * .8, "void", axis="y")
    g.box(0, d - .55, .2, w - 1.2, 1.0, h - .5, "black", .05)
    g.box(0, d * .42, zoff + h * .47, w - 2.2, d * .7, h * .2, "black", .05)
    for i in range(npin):
        x = (i - (npin - 1) / 2) * pitch
        g.box(x, d * .38, zoff + h * .665, pitch * .5, d * .55, .02, "gold")
        g.tube([(x, d - .1, .7), (x, d + .15, .6), (x, d + .28, .09), (x, d + .75, .08)], pitch * .5, .1, "tin")
    return zoff + h + .005


def k_uhdmi(g, p):
    z = hdmi_shell(g, 6.6, 3.0, 6.9, .65, 1.0, 19, .32)
    for s in (-1, 1):   # long spring fingers cut from the top
        slot(g, s * 1.55, 1.9, z, 1.05, 3.0)
        g.box(s * 1.55, 1.65, z - .012, .55, 2.5, .035, "steel", .01)
        slot(g, s * 1.75, 5.0, z, 1.2, .8)
        g.box(s * 1.75, 4.95, z - .012, .6, .5, .03, "steeldark")
    for s in (-1, 1):
        for y in (2.2, 5.9):
            g.box(s * 3.42, y, -.1, .32, 1.1, 1.5, "steel", .05)
            g.fillet(s * 3.55, y, 1.5, .5, .5, "r" if s > 0 else "l")


def k_mhdmi(g, p):
    z = hdmi_shell(g, 10.9, 3.25, 7.6, 1.1, 1.25, 19, .5)
    for s in (-1, 1):
        slot(g, s * 2.95, 1.9, z, 1.9, 2.9)
        g.box(s * 2.95, 1.6, z - .012, .75, 2.2, .035, "steel", .01)
        slot(g, s * 2.95, .55, z, 1.9, .3)
        slot(g, s * 3.6, 5.3, z, 1.5, 1.0)
        g.box(s * 3.75, 5.3, z - .012, .7, .6, .03, "steeldark")
        for y in (2.4, 6.6):
            g.box(s * 5.6, y, -.1, .34, 1.3, 1.7, "steel", .05)
            g.fillet(s * 5.74, y, 1.7, .55, .6, "r" if s > 0 else "l")


def spring(g, x, z, y0, L, wf, wr, face, off):
    """A tapered spring finger in a stamped window; face 't' (top) or 'l'/'r' (side). x is the across position."""
    k = .80
    if face == "t":
        P = [(x - wf * k / 2, y0 + .15, z - .38), (x + wf * k / 2, y0 + .15, z - .38), (x + wr * k / 2, y0 + L, z - .02), (x - wr * k / 2, y0 + L, z - .02)]
        g.poly(P, "steel", True)
        g.poly([(a, b, c - .25) for a, b, c in P][::-1], "steel", True)
        g.poly([P[0], P[1], (P[1][0], P[1][1], P[1][2] - .25), (P[0][0], P[0][1], P[0][2] - .25)][::-1], "steel")
    else:
        s = 1 if face == "r" else -1
        P = [(off - s * .38, y0 + .15, x - wf * k / 2), (off - s * .38, y0 + .15, x + wf * k / 2), (off - s * .02, y0 + L, x + wr * k / 2), (off - s * .02, y0 + L, x - wr * k / 2)]
        g.poly(P, "steel", True)
        g.poly([(a - s * .25, b, c) for a, b, c in P][::-1], "steel", True)


def k_usba2(g, p):
    W, Hh, D, t = 13.15, 15.6, 17.5, .32
    zb = .25
    tz = zb + Hh
    trap = lambda x, y0, L, wf, wr: [(x - wf / 2, y0), (x + wf / 2, y0), (x + wr / 2, y0 + L), (x - wr / 2, y0 + L)]
    # top panel with two pairs of windows
    wins = [trap(s * 3.15, 1.0, 5.6, 3.3, 1.75) for s in (-1, 1)] + [rc(1.0, .55, s * 1.9, 10.6) for s in (-1, 1)]
    g.prism(rc(W, D - .4, 0, D / 2 + .2), tz - t, tz, "steel", holes=wins)
    for s in (-1, 1):
        spring(g, s * 3.15, tz, 1.0, 5.6, 3.3, 1.7, "t", 0)
        g.box(s * 1.9, 10.6, tz - .35, .7, .3, .2, "steeldark")
    # sides, one spring per port
    for s in (-1, 1):
        hs = [trap2 for trap2 in [[(1.0, zb + z - 1.5), (6.4, zb + z - .7), (6.4, zb + z + .7), (1.0, zb + z + 1.5)] for z in (4.0, 11.9)]]
        x = s * W / 2
        g.prism([(.4, zb), (D, zb), (D, tz - .02), (.4, tz - .02)], min(x, x - s * t), max(x, x - s * t), "steel", holes=hs, axis="x")
        for z in (4.0, 11.9):
            spring(g, zb + z, 0, 1.0, 5.3, 3.0, 1.4, "r" if s > 0 else "l", x)
        g.box(s * (W / 2 + .02), 6.6, -.4, .36, 2.0, 1.2, "steel", .05)
        g.box(s * (W / 2 + .02), 13.4, -.4, .36, 2.0, 1.2, "steel", .05)
        for y in (6.6, 13.4):
            g.fillet(s * (W / 2 + .2), y, 2.6, .9, .7, "r" if s > 0 else "l")
        g.box(s * (W / 2 + .003), D * .62, zb + .3, .02, .07, Hh - .5, "steeldark")   # folded seam
    g.box(0, D - t / 2, zb, W, t, Hh, "steel", .1)
    g.box(0, D - 3.4, tz - .001, W - .6, .07, .006, "steeldark")
    g.box(0, D / 2 + .2, zb, W - .1, D - .5, t, "steel")
    # front frame: two openings and a rolled lip
    ops = [rc(W - 2 * t - .05, 5.75, 0, zb + 4.05), rc(W - 2 * t - .05, 5.75, 0, zb + 11.75)]
    g.prism(rc(W, Hh, 0, zb + Hh / 2), .4, .75, "steel", holes=ops, axis="y")
    lip = .34
    for z, e in ((tz, 1), (zb, -1)):
        for q in ((0, 1), (-.06 * e, -1)):
            pts = [(-W / 2 + .5, .42, z + q[0]), (W / 2 - .5, .42, z + q[0]), (W / 2 - .3, -.12, z + e * lip + q[0]), (-W / 2 + .3, -.12, z + e * lip + q[0])]
            g.poly(pts if q[1] > 0 else pts[::-1], "steel")
    for s in (-1, 1):
        for z in (4.05, 11.75):
            pts = [(s * W / 2, .42, zb + z - 2.6), (s * W / 2, .42, zb + z + 2.6), (s * (W / 2 + lip), -.12, zb + z + 2.4), (s * (W / 2 + lip), -.12, zb + z - 2.4)]
            g.poly(pts, "steel")
            g.poly([(a - s * .06, b, c) for a, b, c in pts][::-1], "steel")
    # inside: insulator, tongues, contacts
    body = p.get("tongue", "blue")
    g.box(0, D - 4.4, zb + .2, W - 2 * t - .1, 8, Hh - .8, "void")
    g.box(0, 8.2, zb + 7.1, W - 2 * t - .1, 15, 1.5, "steeldark")
    for z in (4.05, 11.75):
        g.box(0, 5.7, zb + z + .35, 11.3, 9.6, 1.9, {"white": "white", "blue": "blue"}.get(body, "black"), .15)
        for i in range(4):
            x = (i - 1.5) * 2.35
            g.box(x, 5.6, zb + z + .27, 1.05, 7.4, .1, "gold")
            g.tube([(x, 1.5, zb + z + .3), (x, .85, zb + z + .4), (x, .82, zb + z + .8)], 1.0, .1, "gold")
        if body == "blue":
            g.box(0, 9.3, zb + z - 2.5, 11.4, 3.2, 1.0, "blue")
    for x, y, w, _, _, _, _ in fp(p)[0][:8]:
        g.cyl(x, y, 0, .75, .35, "solder", 16, r2=.35)


def k_rj45(g, p):
    W, Hh, D, t = 15.95, 13.4, p.get("d", 21.3), .3
    zb = .15
    tz = zb + Hh
    # jack opening, latch towards the board
    o = [(-5.95, zb + 3.6), (-3.1, zb + 3.6), (-3.1, zb + 2.3), (-1.65, zb + 2.3), (-1.65, zb + 1.1), (1.65, zb + 1.1), (1.65, zb + 2.3), (3.1, zb + 2.3), (3.1, zb + 3.6), (5.95, zb + 3.6), (5.95, zb + 11.0), (-5.95, zb + 11.0)]
    leds = [rc(2.9, 2.0, s * 6.05, zb + 1.7) for s in (-1, 1)]
    g.prism(rc(W, Hh, 0, zb + Hh / 2), 0, t, "steel", holes=[o] + leds, axis="y")
    g.prism(rc(W - .7, Hh - .7, 0, zb + Hh / 2), t, 10.5, "black", holes=[[(x * 1.0, z) for x, z in o]], axis="y")
    g.box(0, 11, zb + .4, W - .7, 1, Hh - .8, "void")
    for s, m in ((-1, "ledgreen"), (1, "ledamber")):
        g.box(s * 6.05, .55, zb + .75, 2.75, .9, 1.85, m, .1)
    g.box(0, D / 2, tz - t, W, D, t, "steel", .12)
    g.box(0, D - t / 2, zb, W, t, Hh, "steel", .1)
    for s in (-1, 1):
        x = s * W / 2
        hs = [] if p.get("plain") else [[(3.0, zb + 4.6), (8.4, zb + 5.2), (8.4, zb + 6.8), (3.0, zb + 7.4)]]
        g.prism([(0, zb), (D, zb), (D, tz - .02), (0, tz - .02)], min(x, x - s * t), max(x, x - s * t), "steel", holes=hs, axis="x")
        if not p.get("plain"):
            g.poly([(x + s * .55, 3.2, zb + 5.2), (x + s * .55, 3.2, zb + 6.8), (x, 8.4, zb + 6.6), (x, 8.4, zb + 5.4)], "steel", True)
        g.box(x - s * .5, 6, zb + 4.4, .1, 6, 3.2, "void")
        g.box(s * (W / 2 + .02), 9.5, -.4, .36, 2.0, 1.4, "steel", .05)
        g.fillet(s * (W / 2 + .2), 9.5, 2.4, .8, .7, "r" if s > 0 else "l")
        g.box(s * (W / 2 + .003), D * .7, zb + .3, .02, .07, Hh - .6, "steeldark")
    g.box(0, D * .72, tz - .001, W - .5, .07, .006, "steeldark")
    for s in (-1, 1) if not p.get("plain") else ():   # top grounding fingers
        slot(g, s * 4.0, 3.2, tz + .003, 2.2, 4.6)
        g.box(s * 4.0, 3.1, tz - .01, 1.45, 4.2, .05, "steel", .02)
    for i in range(8):
        x = (i - 3.5) * 1.02
        g.tube([(x, 1.6, zb + 10.4), (x, 2.2, zb + 10.6), (x, 6.2, zb + 7.2), (x, 9.8, zb + 5.9)], .42, .3, "gold")
    label(g, p, tz + .008, dy=D * .55)


def k_usbb(g, p):
    W, Hh, D, t = 12.0, 10.9, 16.2, .32
    zb = .1
    O = lambda e: [(-W / 2 + e, zb + e), (W / 2 - e, zb + e), (W / 2 - e, zb + Hh - 2.3), (W / 2 - 2.3, zb + Hh - e), (-W / 2 + 2.3, zb + Hh - e), (-W / 2 + e, zb + Hh - 2.3)]
    g.prism(rc(W, Hh, 0, zb + Hh / 2), 0, .5, "steel", holes=[O(1.75)], axis="y")
    g.box(0, D / 2, zb + Hh - t, W, D, t, "steel", .12)
    g.box(0, D - t / 2, zb, W, t, Hh, "steel", .1)
    for s in (-1, 1):
        g.box(s * (W / 2 - t / 2), D / 2, zb, t, D, Hh, "steel", .1)
        g.box(s * (W / 2 + .04), 11.3, -.3, .4, 2.4, 1.6, "steel", .05)
        g.fillet(s * (W / 2 + .2), 11.3, 2.6, .8, .8, "r" if s > 0 else "l")
        slot(g, s * 3.2, 4.0, zb + Hh + .004, 1.8, 3.6)
        g.box(s * 3.2, 3.8, zb + Hh - .01, 1.2, 3.0, .05, "steel", .02)
    g.prism(O(.4), .5, 9.5, "white", holes=[O(1.72)], axis="y")
    g.box(0, 9.8, zb + .5, W - 1, .6, Hh - 1, "white")
    g.box(0, 5.4, zb + 3.7, 5.6, 9.0, 3.2, "white", .15)
    for sx in (-1, 1):
        for z in (3.66, 6.86):
            g.box(sx * 1.3, 4.9, zb + z, 1.1, 7.6, .08, "gold")
    g.box(0, D * .7, zb + Hh - .001, W - .5, .08, .006, "steeldark")


def k_dcjack(g, p):
    W, Hh, D = 8.9, 10.8, 14.2
    g.prism(rc(W, Hh - .1, 0, Hh / 2 + .05) if p.get("square") else [(-W / 2, .1), (W / 2, .1), (W / 2, 6.4), (W / 2 - .1, 6.8)] + [(W / 2 * math.cos(a), 6.4 + (Hh - 6.4) * math.sin(a)) for a in [math.radians(k) for k in range(10, 171, 10)]] + [(-W / 2, 6.4)],
            0, 3.4, "black", holes=[circle(0, 6.4, 3.2, 40)], axis="y")
    g.prism([(-W / 2, .1), (W / 2, .1), (W / 2, 6.0)] + [(4.1 * math.cos(a), 6.2 + 4.0 * math.sin(a)) for a in [math.radians(k) for k in range(0, 181, 10)]] + [(-W / 2, 6.0)], 3.4, D, "black", axis="y")
    g.prism(circle(0, 6.4, 3.25, 40), 3.3, 3.42, "void", axis="y")
    g.prism(circle(0, 6.4, 3.24, 40), .5, 3.3, "steeldark", holes=[circle(0, 6.4, 3.12, 40)], axis="y")
    g.cyl(0, .9, 6.4, 1.0, 2.6, "steel", 24, axis="y", bev=.25)
    g.box(0, 13.9, .0, 3.2, .8, 3.0, "tin", .05)
    g.fillet(0, 14.3, 3, .5, .6, "t")


def k_jack35(g, p):
    d = p.get("d", 14.2)
    W, Hh = 6.6, p.get("t", 5.2)
    zc = Hh / 2 + .1
    g.box(0, d / 2 + 1.4, .1, W, d - 2.8, Hh, "black", .15)
    g.prism(circle(0, zc, 3.0, 40), 0, 3.0, "black", holes=[circle(0, zc, 1.8, 40)], axis="y")
    g.prism(circle(0, zc, 1.85, 40), 2.9, 3.0, "void", axis="y")
    if p.get("metal", True):
        g.prism([(-2.3, 2.9), (2.3, 2.9), (2.3, 4.6), (1.1, 6.4), (1.1, 8.0), (3.1, 9.6), (3.1, 12.3), (1.9, 12.3), (1.9, 10.2), (-1.9, 10.2), (-1.9, 12.3), (-3.1, 12.3), (-3.1, 9.6), (-1.1, 8.0), (-1.1, 6.4), (-2.3, 4.6)],
                Hh + .09, Hh + .28, "steel")
        for s in (-1, 1):
            g.box(s * (W / 2 + .1), 10.6, 0, .2, 1.6, Hh, "steel", .04)
    for s in (-1, 1):
        for y in (5, 10.6):
            g.box(s * (W / 2 + .1), y, -.2, .3, 1.1, 1.2, "tin", .04)
            g.fillet(s * (W / 2 + .2), y, 1.4, .5, .5, "r" if s > 0 else "l")


def k_ffc(g, p):
    n, pt, d = p["n"], p.get("pitch", .5), p.get("d", 3.6)
    L, t = p.get("L", (n - 1) * pt + 6), p.get("t", 1.15)
    m = p.get("plastic", "white")
    latch = p.get("latch", m)
    if p.get("tall"):   # 1 mm ZIF: tall body with a pull-up slider
        g.box(0, d * .12, .05, L - .6, d * .7, t * .72, m, .08)
        g.box(0, -d * .27, t * .30, L, d * .42, t * .70, latch, .12)
        for s in (-1, 1):
            g.box(s * (L / 2 - .7), -d * .1, t * .2, 1.4, d * .95, t * .8, latch, .15)
        for i in range(n):
            x = (i - (n - 1) / 2) * pt
            g.box(x, d * .22, t * .72, pt * .42, d * .3, .05, "void")
            g.box(x, d * .30, t * .69, pt * .3, d * .28, .06, "tin")
    else:
        g.box(0, d * .16, .05, L - 2.2, d * .66, t, m, .06)
        g.box(0, -d * .30, .16, L, d * .42, t * .94, latch, .16)
        for s in (-1, 1):
            g.box(s * (L / 2 - .75), d * .04, .05, 1.5, d * .72, t * .92, m, .1)
        for i in range(n):
            x = (i - (n - 1) / 2) * pt
            g.box(x, d * .13, t + .035, pt * .42, d * .50, .025, "void")
            g.box(x, d * .16, t + .03, pt * .26, d * .42, .045, "tin")
    for i in range(n):
        x = (i - (n - 1) / 2) * pt
        g.tube([(x, d / 2 - .1, .35), (x, d / 2 + .15, .3), (x, d / 2 + .25, .08), (x, d / 2 + .75, .07)], pt * .42, .1, "tin")
        g.fillet(x, d / 2 + .75, pt * .45, .2, .1, "t")
        if p.get("both"):
            g.box(x, -d / 2 - .3, .02, pt * .42, .8, .1, "tin")
    for s in (-1, 1):
        g.box(s * (L / 2 - .2), 0, .03, .9, d * .5, .15, "tin")


def k_jst(g, p):
    n, pt, d = p["n"], p.get("pitch", 1.0), p.get("d", 2.9)
    L, t = (n - 1) * pt + p.get("over", 3.0), p.get("t", 2.9 if not p.get("th") else 6.0)
    m = p.get("plastic", "cream")
    w = .45 if not p.get("th") else .8
    g.prism(rc(L, d), .1, t, m, holes=[[(-L / 2 + w, -d / 2 + w), (-L * .18, -d / 2 + w), (-L * .18, -d / 2 + w * .5), (L * .18, -d / 2 + w * .5), (L * .18, -d / 2 + w), (L / 2 - w, -d / 2 + w), (L / 2 - w, d / 2 - w), (-L / 2 + w, d / 2 - w)]])
    g.box(0, 0, .1, L - .2, d - .2, t * .22, m)
    for i in range(n):
        x = (i - (n - 1) / 2) * pt
        g.box(x, 0, .3, .28 if pt < 1.5 else .6, .28 if pt < 1.5 else .6, t * .75, "gold" if pt < 1.5 else "tin", .04)
        if not p.get("th"):
            g.tube([(x, d / 2 - .05, .4), (x, d / 2 + .2, .3), (x, d / 2 + .3, .08), (x, d / 2 + .85, .08)], .32, .12, "tin")
            g.fillet(x, d / 2 + .85, .36, .22, .12, "t")
    if not p.get("th"):
        for s in (-1, 1):
            g.box(s * (L / 2 + .05), -d * .25, .03, .5, 1.1, .5, "tin", .04)
            g.fillet(s * (L / 2 + .3), -d * .25, 1.0, .3, .3, "r" if s > 0 else "l")


def pin(g, x, y, z0, z1, m="gold", s=.64):
    c = .22
    g.box(x, y, z0, s, s, z1 - z0 - c, m)
    i = s / 2
    q = .14
    a = [(x - i, y - i, z1 - c), (x + i, y - i, z1 - c), (x + i, y + i, z1 - c), (x - i, y + i, z1 - c)]
    b = [(x - q, y - q, z1), (x + q, y - q, z1), (x + q, y + q, z1), (x - q, y + q, z1)]
    for k in range(4):
        g.poly([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]], m)
    g.poly(b, m)


def k_hdr(g, p):
    """Male header, pins up. down=True: soldered from above, plastic and pins below the board."""
    nx, ny, pt = p["nx"], p.get("ny", 1), p.get("pitch", 2.54)
    hp = 2.5
    top = p.get("top", 6.0 if p.get("short") else 8.6)
    pm = p.get("pin", "gold")
    bt = p.get("_t", 1.6)
    for i in range(nx):
        for j in range(ny):
            x, y = (i - (nx - 1) / 2) * pt, (j - (ny - 1) / 2) * pt
            c, e = .55, pt / 2 - .02
            o = [(x - e + c, y - e), (x + e - c, y - e), (x + e, y - e + c), (x + e, y + e - c), (x + e - c, y + e), (x - e + c, y + e), (x - e, y + e - c), (x - e, y - e + c)]
            if p.get("down"):
                g.prism(o, -bt - hp, -bt - .02, "black")
                pin(g, x, y, -.2, 1.15, "tin")
                # upside-down long pins
                g.box(x, y, -bt - hp - p.get("tail", 6.0), .64, .64, p.get("tail", 6.0) + .1, "gold", .1)
                n = 10 if LOD else 18
                prof = [(.80, .02), (.72, .16), (.55, .42), (.42, .78), (.36, .95)]
                for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
                    for k in range(n):
                        a, b = k * math.tau / n, (k + 1) * math.tau / n
                        g.poly([(x + r0 * math.cos(a), y + r0 * math.sin(a), z0), (x + r0 * math.cos(b), y + r0 * math.sin(b), z0), (x + r1 * math.cos(b), y + r1 * math.sin(b), z1), (x + r1 * math.cos(a), y + r1 * math.sin(a), z1)], "solder", True)
            else:
                g.prism(o, .12, hp, p.get("plastic", "black"))
                pin(g, x, y, hp - .05, top, pm)
    if not p.get("down"):
        g.box(0, 0, .3, nx * pt - 1.0, ny * pt - 1.0, hp - .5, p.get("plastic", "black"))


def k_pins(g, p):
    p = dict(p)
    k_hdr(g, p)


def k_holes(g, p):
    pass


def k_sock(g, p):
    nx, ny, pt = p["nx"], p.get("ny", 1), 2.54
    t = p.get("t", 8.5)
    W, D = nx * pt - .04, ny * pt - .04
    hs = [rc(.95, 1.15, (i - (nx - 1) / 2) * pt, (j - (ny - 1) / 2) * pt) for i in range(nx) for j in range(ny)]
    g.prism(rc(W, D), t - 3.2, t, "black", holes=hs, hole_mat="void")
    g.box(0, 0, .1, W, D, t - 3.3, "black")
    for i in range(nx):
        for j in range(ny):
            x, y = (i - (nx - 1) / 2) * pt, (j - (ny - 1) / 2) * pt
            for s in (-1, 1):
                g.box(x, y + s * .42, t - 3.1, .6, .12, 2.5, "brass")
        if not LOD:   # moulding relief between the cells
            g.box((i - (nx - 1) / 2) * pt + pt / 2, -D / 2 - .001, .8, .12, .02, t - 1.6, "void")
    label(g, p, t + .004)


def k_boxhdr(g, p):
    nx, ny, pt = p["nx"], 2, 2.54
    L, D, t = nx * pt + 7.6, 8.9, 8.9
    w = 1.15
    g.prism([(-L / 2, -D / 2), (-2.2, -D / 2), (-2.2, -D / 2 + w * .98), (2.2, -D / 2 + w * .98), (2.2, -D / 2), (L / 2, -D / 2), (L / 2, D / 2), (-L / 2, D / 2)], .1, t, "black",
            holes=[[(-L / 2 + w, -D / 2 + w), (L / 2 - w, -D / 2 + w), (L / 2 - w, D / 2 - w), (-L / 2 + w, D / 2 - w)]])
    g.box(0, 0, .1, L - .3, D - 2.2, 1.6, "black")
    for i in range(nx):
        for j in range(2):
            pin(g, (i - (nx - 1) / 2) * pt, (j - .5) * pt, 1.6, 7.6)


def k_dip(g, p):
    n = p["n"] // 2
    L = n * 2.54
    if p.get("socket", True):
        g.prism(rc(L, 9.9), .3, 3.2, "black", holes=[rc(L - 6, 3.6)])
        z = 3.2
    else:
        z = .3
    g.box(0, 0, z + .35, L - .6, 6.6, 3.3, "epoxy", .22, taper=.12)
    g.cyl(-L / 2 + .75, 0, z + 3.52, .9, .14, "epoxy2", 24)
    for i in range(n):
        x = (i - (n - 1) / 2) * 2.54
        for s in (-1, 1):
            g.tube([(x, s * 3.2, z + 1.9), (x, s * 3.72, z + 1.85), (x, s * 3.86, z + 1.5), (x, s * 3.95, z - .2)], 1.45, .25, "tin")
            g.box(x, s * 4.15, z - .02, 1.1, 1.1, .03, "void")
    label(g, p, z + 3.656)


def k_shield(g, p):
    """A drawn RF can: frame, lid, solder at the skirt."""
    w, h, t = p["w"], p["h"], p["t"]
    z = p.get("z", 0)
    m = p.get("body", "tinshield")
    g.box(0, 0, z + .02, w, h, t * .45, m, .15, 3)
    g.box(0, 0, z + t * .42, w - .12, h - .12, t * .58, m, .32, 5)
    if p.get("tabs", True):
        n = max(2, int(h / 3.2))
        for s in (-1, 1):
            for i in range(n):
                y = (i - (n - 1) / 2) * (h / n)
                g.box(s * (w / 2 + .002), y, z + t * .10, .02, 1.0, t * .22, "void")
            for i in range(max(2, int(w / 3.2))):
                k = max(2, int(w / 3.2))
                g.box((i - (k - 1) / 2) * (w / k), s * (h / 2 + .002), z + t * .10, 1.0, .02, t * .22, "void")
    label(g, p, z + t + .008)


def k_module(g, p):
    w, h = p.get("w", 18.0), p.get("h", 25.5)
    bt = .8
    g.box(0, 0, .06, w, h, bt, "epoxy2")
    g.decal(p["_key"] + "-art", 0, 0, .06 + bt + .004, w, h)
    for x, y, pw, ph, _, _, s in fp(p)[0]:   # castellations
        if s in "lr":
            sx = 1 if s == "r" else -1
            g.box(sx * (w / 2 - .42), y, .06 + bt - .005, .86, .86, .03, "gold")
            g.box(sx * (w / 2 + .003), y, .08, .03, .62, bt - .02, "gold")
            g.fillet(sx * (w / 2 + .015), y, .8, .6, .62, s)
        else:
            g.box(x, -h / 2 + .42, .06 + bt - .005, .86, .86, .03, "gold")
            g.box(x, -h / 2 - .003, .08, .62, .03, bt - .02, "gold")
            g.fillet(x, -h / 2 - .015, .8, .6, .62, "b")
    sh = p["shield"]   # (w, h, centre y, height)
    q = dict(p, w=sh[0], h=sh[1], t=sh[3], z=.86, tabs=True)
    g2 = G()
    q.pop("label", None)
    k_shield(g2, q)
    off = len(g.v)
    g.v += [(x, y + sh[2], z) for x, y, z in g2.v]
    for idx, mi, sm, uv in g2.f:
        g.f.append((tuple(off + i for i in idx), g._m(g2.mats[mi]), sm, uv))
    if p.get("vent", True):
        g.cyl(-sh[0] / 2 + 1.3, sh[2] - sh[1] / 2 + 1.3, .86 + sh[3] - .005, .33, .012, "void", 18)
    label(g, p, .86 + sh[3] + .008, dy=sh[2])


def k_sd(g, p):
    w, h, t = p.get("w", 14.0), p.get("h", 14.8), 1.85
    sl = [rc(.85, .55, -4.4 + i * 1.1 * .98, h / 2 - 5.0 + (.35 if i % 2 else 0)) for i in range(8)]
    o = [(-w / 2, -h / 2 + 1.3), (-w / 2 + 2.2, -h / 2 + .2), (w / 2 - 1.4, -h / 2 + .2), (w / 2, -h / 2 + 1.6), (w / 2, h / 2), (-w / 2, h / 2)]
    g.prism(o, t - .2, t, "steel", holes=sl + [circle(-w / 2 + 2.2, -h / 2 + 2.6, .4, 16), rc(1.6, .8, w / 2 - 2.2, -h / 2 + 2.8)])
    g.box(0, .4, .1, w - .5, h - 1.6, t - .5, "black")
    for s in (-1, 1):
        g.box(s * (w / 2 - .1), .5, .02, .2, h - 1.5, t - .05, "steel", .03)
        for y in (-h * .42, h * .4):
            g.box(s * (w / 2 + .3), y, .02, .7, 1.4, .2, "steel", .04)
            g.fillet(s * (w / 2 + .6), y, 1.3, .3, .2, "r" if s > 0 else "l")
    for x, y, pw, ph, _, _, s in fp(p)[0][:8]:
        g.box(x, y - .1, .03, .42, 1.3, .14, "tin")
    label(g, p, t + .006)


def k_pad(g, p):
    if p.get("ball"):
        g.cyl(0, 0, 0, p["w"] * .42, .3, "solder", 18, r2=p["w"] * .2)


def k_lcd(g, p):
    d = p["d"]
    g.cyl(0, 0, .1, d / 2, 1.3, "black", 96, bev=.12)
    g.cyl(0, 0, 1.3, d / 2 - .25, 1.0, "glass", 96, bev=.18)
    g.box(0, -d / 2 - 1.2, .3, d * .42, 4.5, .15, "orange", .02)
    n = 96
    a = p["_key"] + "-art"
    if a in ATLAS:
        u0, v0, u1, v1 = ATLAS[a]
        r = d / 2 - 1.4
        pts = [(math.cos(k * math.tau / n), math.sin(k * math.tau / n)) for k in range(n)]
        g.poly([(x * r, y * r, 2.306) for x, y in pts], "atlas", uv=[((u0 + u1) / 2 + x * (u1 - u0) / 2, (v0 + v1) / 2 + y * (v1 - v0) / 2) for x, y in pts])


def k_cam(g, p):
    g.box(0, 0, .1, 8.5, 8.5, 2.6, "black", .2)
    g.cyl(0, 0, 2.6, 3.3, 1.9, "black", 48, bev=.25)
    g.prism(circle(0, 0, 2.4, 48), 4.4, 4.52, "epoxy2", holes=[circle(0, 0, 1.5, 48)])
    g.cyl(0, 0, 4.3, 1.55, .18, "glass", 40, bev=.05)
    g.box(0, -7, .2, 6, 6, .14, "orange", .02)


def k_btn(g, p):
    w = p.get("w", 6)
    g.box(0, 0, .1, w, w, 3.3, "black", .15)
    g.box(0, 0, 3.4, w * .98, w * .98, .22, "steel", .05)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.cyl(sx * w * .37, sy * w * .37, 3.55, .45, .14, "black", 16)
            g.tube([(sx * w * .5, sy * 2.2, 1.6), (sx * (w * .5 + .4), sy * 2.2, 1.2), (sx * (w * .5 + .5), sy * 2.2, .1), (sx * (w * .5 + 1.2), sy * 2.2, .08)], .7, .16, "tin")
            g.fillet(sx * (w * .5 + 1.2), sy * 2.2, .7, .3, .15, "r" if sx > 0 else "l")
    g.cyl(0, 0, 3.5, w * .29, p.get("cap_h", 1.5), p.get("cap", "black"), 36, bev=.2)


def k_tray(g, p):
    """A moulded base with a pocket the board drops into."""
    w, h, z0 = p["w"], p["h"], p["z0"]
    cw, ch, cx, cy = p["cut"]
    o = rr(w, h, 3.2, 10)
    g.prism(o, z0 + .5, -2.6, "tray", caps=(True, True), smooth=True)
    g.prism(rr(w - .8, h - .8, 2.9, 10), z0, z0 + .5, "tray")
    i = rr(cw, ch, 1.3, 6, cx, cy)
    g.prism(o, -2.6, .0, "tray", holes=[i], caps=(False, False), smooth=True)
    a, q = o, rr(w - .7, h - .7, 2.9, 10)   # softened rim
    for k in range(len(a)):
        n = (k + 1) % len(a)
        g.poly([(*a[k], 0), (*a[n], 0), (*q[n], .35), (*q[k], .35)], "tray", True)
    g.prism(q, .34, .35, "tray", holes=[i], caps=(False, True))
    g.prism(i, 0, .35, "tray", caps=(False, False))


def k_screw(g, p):
    d = p["d"]
    if p.get("post"):
        g.prism(circle(0, 0, d / 2, 6), 0, p["post"], "steeldark")
        return
    g.cyl(0, 0, 0, d / 2, .35, "epoxy2", 40, bev=.08)
    g.cyl(0, 0, .35, d * .40, .75, "black", 40, bev=.22)
    for r in (0, 90):
        g.box(0, 0, 1.085, d * .46, d * .10, .02, "void", rot=r)
        g.box(0, 0, 1.10, d * .30, d * .05, .008, "steeldark", rot=r)


def k_dp(g, p):
    W, Hh, D, t, zb = 16.6, 6.7, 14.2, .3, .1
    tz = zb + Hh
    o = [(-W / 2 + .5, zb + .55), (W / 2 - 2.6, zb + .55), (W / 2 - .5, zb + 2.4), (W / 2 - .5, tz - .5), (-W / 2 + .5, tz - .5)]
    U = lambda s: [(s * 2.95 - 1.0, 1.7), (s * 2.95 + 1.0, 1.7), (s * 2.95 + .62, 7.2), (s * 2.95 - .62, 7.2)]
    top = [U(s) for s in (-1, 1)] + [rc(.55, 2.0, s * 6.3, 5.6) for s in (-1, 1)]
    g.prism(rc(W, D, 0, D / 2), tz - t, tz, "steel", holes=top)
    for s in (-1, 1):   # the two latch springs, joined at the back
        x = s * 2.95
        g.poly([(x - .55, 2.1, tz - .75), (x + .55, 2.1, tz - .75), (x + .5, 7.25, tz - .02), (x - .5, 7.25, tz - .02)], "steel", True)
        g.poly([(x - .55, 2.1, tz - 1.0), (x - .5, 7.25, tz - .27), (x + .5, 7.25, tz - .27), (x + .55, 2.1, tz - 1.0)], "steel", True)
        g.box(s * (W / 2 - t / 2), D / 2, zb, t, D, Hh - .02, "steel", .05)
        g.poly([(s * W / 2, 0, zb + .6), (s * W / 2, 0, tz - .3), (s * (W / 2 + .75), -.35, tz - .3), (s * (W / 2 + .75), -.35, zb + .6)], "steel")
        g.poly([(s * W / 2, .25, zb + .6), (s * (W / 2 + .75), -.1, zb + .6), (s * (W / 2 + .75), -.1, tz - .3), (s * W / 2, .25, tz - .3)], "steel")
        for y in (4.6, 11.0):
            g.box(s * (W / 2 + .05), y, -.3, .35, 1.8, 2.2, "steel", .05)
            g.fillet(s * (W / 2 + .2), y, 2.1, .7, .6, "r" if s > 0 else "l")
    g.prism(rc(W - .02, Hh, 0, zb + Hh / 2), 0, .3, "steel", holes=[o], axis="y")
    g.prism(rc(W - 2 * t, Hh - 2 * t, 0, zb + Hh / 2), .3, 9.4, "steeldark", holes=[o], axis="y")
    g.box(0, 9.7, zb + .3, W - 2 * t, .6, Hh - .6, "void")
    g.box(0, 6.0, zb + 3.3, 12.6, 9.4, 1.25, "black", .1)
    for i in range(10):
        g.box((i - 4.5) * 1.0, 5.4, zb + 4.55, .5, 7.6, .03, "gold")
        g.box((i - 4.5) * 1.0, 5.4, zb + 3.27, .5, 7.6, .03, "gold")
    g.box(0, D - t / 2, zb + .8, W, t, Hh - .8, "steel", .08)
    for i in range(20):
        g.box((i - 9.5) * .5, D + .1, .04, .22, 1.0, .12, "tin")


def k_usba3(g, p):
    """Dual-stacked Type-A with a plain folded shell and a pressed pad on the roof."""
    W, Hh, D, t, zb = 13.2, 16.5, 17.8, .3, .2
    tz = zb + Hh
    wins = [rc(1.5, 1.3, s * 3.45, 15.2) for s in (-1, 1)]
    g.prism(rc(W, D, 0, D / 2), tz - t, tz, "steel", holes=wins)
    for s in (-1, 1):
        g.box(s * 3.45, 15.2, tz - .22, .8, .9, .16, "steel", .04)
    zig = [(-6.5, 13.4), (-1.7, 13.4), (0, 15.4), (1.7, 13.4), (6.5, 13.4)]   # folded flap over the back
    for a, c in zip(zig, zig[1:]):
        L, r = math.dist(a, c), math.degrees(math.atan2(c[1] - a[1], c[0] - a[0]))
        g.box((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, tz - .002, L, .14, .012, "steeldark", rot=r)
    # pressed pad
    lo, hi = rr(9.0, 6.7, 1.0, 6, 0, 4.4), rr(7.9, 5.6, .8, 6, 0, 4.4)
    for k in range(len(lo)):
        n = (k + 1) % len(lo)
        g.poly([(*lo[k], tz), (*lo[n], tz), (*hi[n], tz + .62), (*hi[k], tz + .62)], "steel", True)
    g.poly([(x, y, tz + .62) for x, y in hi], "steel")
    ops = [rc(W - .75, 6.3, 0, zb + z) for z in (4.0, 12.4)]
    g.prism(rc(W, Hh, 0, zb + Hh / 2), 0, .3, "steel", holes=ops, axis="y")
    for s in (-1, 1):
        x = s * W / 2
        g.box(x - s * t / 2, D / 2, zb, t, D, Hh, "steel", .08)
        for z in (4.4, 12.9):   # pressed ribs along the sides
            g.box(x + s * .12, 4.4, zb + z, .5, 6.4, 1.1, "steel", .22, 3)
        g.box(x + s * .02, 13.4, zb + .2, .04, .1, Hh - .4, "steeldark")
        g.box(x + s * .2, 1.8, zb + 7.7, .35, 1.7, 1.2, "steel", .1)
        for y in (6.9, 12.0):
            g.box(x + s * .35, y, -.3, .4, 1.8, 2.6, "steel", .06)
            g.fillet(x + s * .5, y, 2.1, .6, .6, "r" if s > 0 else "l")
    g.box(0, D - t / 2, zb, W, t, Hh, "steel", .08)
    g.box(0, 9.6, zb + .3, W - .7, .5, Hh - .6, "void")
    g.box(0, 5, zb + 7.45, W - .7, 9.6, 1.5, "steel", .1)
    for z in (4.0, 12.4):
        g.box(0, 5.4, zb + z + .75, 11.2, 9.0, 1.9, "black", .12)
        for i in range(4):
            g.box((i - 1.5) * 2.35, 5.2, zb + z + .69, 1.0, 7.4, .08, "gold")
        for s in (-1, 1):   # retention springs rising from the floor of each port
            x = s * 3.1
            P = [(x - .95, 1.2, zb + z - 2.0), (x + .95, 1.2, zb + z - 2.0), (x + .95, 4.2, zb + z - 1.9), (x - .95, 4.2, zb + z - 1.9)]
            g.poly(P, "steel", True)
            g.poly([(x - .95, .7, zb + z - 3.0), (x + .95, .7, zb + z - 3.0), (x + .95, 1.2, zb + z - 2.0), (x - .95, 1.2, zb + z - 2.0)], "steel", True)
        g.box(0, 5, zb + z - 3.15, W - .8, 9, .08, "steeldark")


def k_sodimm(g, p):
    """Right-angle 260-contact socket, 9.2 mm tall, with a latch arm on each side."""
    H = 8.9
    g.prism([(-2.5, .3), (2.4, .3), (2.4, 5.6), (3.6, 5.6), (3.6, 4.6), (4.0, 4.6), (4.0, 6.1), (2.6, 6.1), (2.6, H - .5), (2.2, H), (-1.9, H), (-2.5, H - .8)], -34.3, 34.3, "black", axis="x")
    for x, y, *_ in fp(p)[0][:130]:
        g.tube([(x, -2.35, H - .75), (x, -2.75, H - 1.0), (x, -3.0, H - 2.2), (x, -3.2, 1.0), (x, -3.4, .14), (x, -4.25, .09)], .27, .16, "contact")
        g.box(x, -2.9, .5, .18, .5, H - 2.0, "epoxy2")
    for x, y, *_ in fp(p)[0][130:]:
        g.box(x, 3.2, 7.62, .27, 1.5, .1, "contact")
    g.box(2.85, -2.9, .3, 1.7, .9, H - .8, "black", .1)
    for s in (-1, 1):
        g.box(s * 35.3, 0, .1, 2.7, 7.6, H - .2, "black", .25)
        g.box(s * 35.6, 1.6, H - 1.8, 2.6, 5.2, 1.5, "black", .2)
        g.box(s * 36.0, 9.0, .15, 1.3, 12.0, 5.2, "black", .2)
        g.box(s * 36.45, 12.3, 1.2, .35, 17.0, 6.3, "steel", .08)     # spring arm
        g.box(s * 35.75, 7.2, 7.2, 1.7, 7.0, .32, "steel", .08)
        g.box(s * 35.55, 20.2, 7.1, 1.9, 2.0, 1.0, "steel", .12)
        g.box(s * 37.1, 11.6, .1, 1.2, 3.0, .35, "steel", .08)        # solder tab
        g.box(s * 36.75, 11.6, .1, .35, 3.0, 5.2, "steel", .08)


def k_csi(g, p):
    """22-way 0.5 mm flat-cable socket: metal cover, black flip latch on the cable side."""
    g.box(0, .3, .05, 15.4, 4.3, 1.05, "black", .08)
    g.box(0, -1.75, .1, 16.3, 1.35, 1.25, "black", .18)
    for i in range(22):
        x = (i - 10.5) * .5
        g.box(x, -.55, 1.08, .24, 1.0, .07, "epoxy2")
        g.box(x, 2.1, 1.1, .26, 1.0, .34, "tin", .03)
        g.tube([(x, 2.4, .5), (x, 2.7, .4), (x, 2.85, .09), (x, 3.25, .08)], .2, .1, "tin")
    g.box(0, .85, 1.1, 14.6, 1.7, .32, "tin", .06)
    for s in (-1, 1):
        g.box(s * 7.5, .8, .05, 1.3, 2.2, 1.35, "tin", .1)
        g.box(s * 8.0, 1.2, .03, 1.0, 1.4, .16, "tin")


def k_rahdr(g, p):
    n = p["nx"]
    for i in range(n):
        x = (i - (n - 1) / 2) * 2.54
        g.box(x, 2.9, .1, 2.5, 2.5, 2.5, "black", .15)
        g.box(x, 6.9, 1.0, .64, 6.4, .64, "gold", .1)
        g.tube([(x, 1.8, 1.3), (x, .3, 1.3), (x, 0, 1.0), (x, 0, -1.5)], .64, .64, "gold")


def k_heatsink(g, p):
    """Finned block, fins along x, with a round well and a flush fan. z0/z1 are heights above the board."""
    w, h, z0, z1, R = p["w"], p["h"], p["z0"], p["z1"], p["well"]
    zt, zb = z1 - 1.9, z0 + 2.2
    seg = 24 if LOD else 96
    well = [(R * math.cos(k * math.tau / seg), R * math.sin(k * math.tau / seg)) for k in range(seg)]
    e = .3
    g.prism(rc(w, h), zt, z1 - e, "powder", holes=[well], caps=(True, False))
    a, c = rc(w, h), rc(w - 2 * e, h - 2 * e)
    for k in range(4):
        n = (k + 1) % 4
        g.poly([(*a[k], z1 - e), (*a[n], z1 - e), (*c[n], z1), (*c[k], z1)], "powder")
    r2 = [(x * (R + e) / R, y * (R + e) / R) for x, y in well]
    g.prism(c, z1 - .001, z1, "powder", holes=[r2], caps=(False, True))
    for k in range(seg):
        n = (k + 1) % seg
        g.poly([(*r2[k], z1), (*r2[n], z1), (*well[n], z1 - e), (*well[k], z1 - e)], "powder", True)
    g.box(0, 0, z0, w, h, zb - z0, "powder", .15)
    g.box(.1, -.1, z0 - .8, 37.6, h - .1, .82, "copper", .05)
    # eight channels between nine walls
    for i in range(9):
        th = 1.1 if i in (0, 8) else .75
        y = -h / 2 + .55 + i * (h - 1.1) / 8
        if i in (0, 8):
            g.box(0, y, zb - .01, w, th, zt - zb + .02, "powder")
            continue
        cx = math.sqrt(max(0, (R + .3) ** 2 - y * y)) if abs(y) < R else 0
        L = w / 2 - cx
        for s in (-1, 1):
            g.box(s * (cx + L / 2), y, zb - .01, L, th, zt - zb + .02, "powder")
    g.prism([(x * 1.012, y * 1.012) for x, y in well], zt - 4.0, zt + .01, "powder", holes=[well], caps=(True, False))   # shroud
    g.box(0, 0, zb, w * .60, h * .9, .05, "void")
    for k in range(3):
        t = math.radians(100 + 120 * k)
        g.cyl(15.0 * math.cos(t), 15.0 * math.sin(t), zb, 1.5, 6.0, "steeldark", 20)
    # rotor
    ro, top, n = 11.2, z1 - .75, 9
    g.cyl(0, 0, top - 9, ro, 9, "fan", 72, bev=.55)
    g.cyl(0, 0, top - .02, 1.0, .05, "steeldark", 24)
    g.cyl(0, 0, top + .02, .55, .03, "void", 18)
    g.box(4.6, -5.2, top - .01, 1.7, .7, .02, "void", rot=-40)
    ns, nc = (4, 3) if LOD else (10, 8)
    for k in range(n):
        base = math.tau * k / n
        def pt(i, j, off):
            u, v = i / ns, j / nc
            r = ro - .15 + u * (R - .7 - ro + .15)
            th = base - .52 * u ** 1.25 + (v - .5) * (.50 + .10 * u)      # swept back, wider at the tip
            z = top - .9 - .5 * u - 6.2 * (1 - v) ** 1.25 + off
            return (r * math.cos(th), r * math.sin(th), z)
        for off, fl in ((0, 0), (-.5, 1)):
            for i in range(ns):
                for j in range(nc):
                    q = [pt(i, j, off), pt(i + 1, j, off), pt(i + 1, j + 1, off), pt(i, j + 1, off)]
                    g.poly(q[::-1] if fl else q, "fan", True)
        for i in range(ns):
            for j, d in ((0, 1), (nc, -1)):
                g.poly([pt(i, j, 0), pt(i + 1, j, 0), pt(i + 1, j, -.5), pt(i, j, -.5)][::d], "fan", True)
        for j in range(nc):
            g.poly([pt(ns, j, 0), pt(ns, j + 1, 0), pt(ns, j + 1, -.5), pt(ns, j, -.5)], "fan", True)
    label(g, dict(p, _key=p["_key"], label=None), 0)
    L = p["label"]
    g.decal(p["_key"] + "-label", L["dx"], L["dy"], z1 + .012, L["w"], L["h"])


def k_wires(g, p):
    """A flat bundle of round wires along a smooth path."""
    P = [Vector(q) for q in p["pts"]]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    path = []
    for i in range(1, len(P) - 2):
        for k in range(4 if LOD else 12):
            t = k / (4 if LOD else 12)
            a, b, c, d = P[i - 1:i + 3]
            path.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    path.append(P[-2])
    n, r, seg = p["n"], .5, 6 if LOD else 12
    mi = g._m("rubber")
    for w in range(n):
        i0 = len(g.v)
        for k, q in enumerate(path):
            tan = (path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]).normalized()
            s = Vector((0, 1, 0)) - tan * tan.y
            s.normalize()
            u = tan.cross(s)
            f = k / (len(path) - 1)
            ctr = q + Vector((f * (w - (n - 1) / 2) * 1.25, (1 - f) * (w - (n - 1) / 2) * 1.05, 0))
            for j in range(seg):
                a = j * math.tau / seg
                g.v.append(tuple(ctr + s * r * math.cos(a) + u * r * math.sin(a)))
        for k in range(len(path) - 1):
            for j in range(seg):
                a, b = i0 + k * seg + j, i0 + k * seg + (j + 1) % seg
                g.f.append(((a, b, b + seg, a + seg), mi, True, None))


def k_lands(g, p):
    pass


def k_smdhdr(g, p):
    """2 x n surface-mount socket standing on gull leads; square throats with bright contacts."""
    n, H = p["nx"], 5.2
    X = [(i - (n - 1) / 2) * 2.54 for i in range(n)]
    W = n * 2.54 + .3
    hs = [rc(.95, .95, x, s * 1.27) for x in X for s in (-1, 1)]
    g.prism(rc(W, 5.0), H - 3.2, H, "black", holes=hs, hole_mat="void")
    g.box(0, 0, .55, W, 5.0, H - 3.75, "black")
    for x in X:
        for s in (-1, 1):
            g.prism([(x - .62, s * 1.27 - .62), (x + .62, s * 1.27 - .62), (x + .62, s * 1.27 + .62), (x - .62, s * 1.27 + .62)], H, H + .012, "epoxy2", holes=[rc(.95, .95, x, s * 1.27)])
            g.box(x, s * 1.27 + .30, H - 1.6, .62, .22, 1.2, "steeldark", .05)
            g.box(x, s * 1.27 - .30, H - 1.6, .62, .22, 1.2, "steeldark", .05)
            g.box(x + 1.27, s * 2.501, .9, .5, .03, H - 1.6, "void")
            g.tube([(x, s * 2.3, 1.1), (x, s * 2.75, 1.05), (x, s * 2.95, .7), (x, s * 3.1, .12), (x, s * 4.0, .1)], .64, .3, "tin")
            g.fillet(x, s * 4.0, .8, .25, .22, "t" if s > 0 else "b")


def k_flex(g, p):
    """Flat cable leaving a socket at -y, lifting a little and settling on the table."""
    w, zf = p["w"], -p["_t"] - p.get("drop", 2.0) + .1
    P = [Vector(q) for q in ((0, 1, 1.0), (0, -2.0, 1.0), (0, -5.0, 1.35), (0, -8.5, .9), (0, -12.5, -.9), (0, -16.5, zf + .25), (0, -20.5, zf + .06), (0, -23, zf + .05))]
    path, N = [], 3 if LOD else 8
    for i in range(1, len(P) - 2):
        for k in range(N):
            t = k / N
            a, b, c, d = P[i - 1:i + 3]
            path.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    path.append(P[-2])
    u0, v0, u1, v1 = ATLAS[p["_key"] + "-art"]
    L = len(path) - 1
    for i in range(L):
        a, b = path[i], path[i + 1]
        t0, t1 = v0 + (v1 - v0) * (1 - i / L), v0 + (v1 - v0) * (1 - (i + 1) / L)
        g.poly([(-w / 2, b.y, b.z), (w / 2, b.y, b.z), (w / 2, a.y, a.z), (-w / 2, a.y, a.z)], "atlas", True, uv=((u0, t1), (u1, t1), (u1, t0), (u0, t0)))
        g.poly([(-w / 2, a.y, a.z - .12), (w / 2, a.y, a.z - .12), (w / 2, b.y, b.z - .12), (-w / 2, b.y, b.z - .12)], "flexback", True)
        for s in (-1, 1):
            g.poly([(s * w / 2, a.y, a.z), (s * w / 2, b.y, b.z), (s * w / 2, b.y, b.z - .12), (s * w / 2, a.y, a.z - .12)][::s], "flexback", True)


def k_standoff(g, p):
    d, h = p["d"], p["h"]
    g.prism(circle(0, 0, d / 2, 48), .02, h * .55, "tin", smooth=True)
    g.cyl(0, 0, h * .55 - .01, d / 2, .3, "tin", 48, r2=d / 2 - .55, cap=False)
    g.prism(circle(0, 0, d / 2 - .55, 48), h * .55 + .28, h, "tin", holes=[circle(0, 0, 1.0, 28)], smooth=True, hole_mat="steeldark")
    g.cyl(0, 0, h * .5, 1.0, .05, "void", 24)


def k_strip(g, p):
    g.box(0, 0, .03, p["w"], p["h"], .09, "paper", .02)
    label(g, p, .127)


def k_m2(g, p):
    W, D, H = 22.2, 6.6, 4.1
    g.prism([(-3.3, .15), (3.3, .15), (3.3, H - .5), (2.9, H), (-1.2, H), (-1.5, H - .35), (-3.3, H - .35)], -W / 2, W / 2, "black", axis="x")
    for x, y, *_ in fp(p)[0]:
        s = 1 if y > 0 else -1
        g.tube([(x, s * 2.9, 1.2), (x, s * 3.5, 1.1), (x, s * 3.75, .15), (x, s * 4.8, .1)], .22, .16, "tin")
        if s < 0:
            g.box(x, -2.4, H - .352, .2, 1.5, .02, "contact")
    for s in (-1, 1):
        g.box(s * (W / 2 - .5), -2.2, .1, 1.0, 3.4, H - .1, "black", .12)
        g.box(s * (W / 2 + .1), 1.5, .03, .8, 2.2, .3, "tin", .04)
    label(g, p, H + .004, dy=.8)


def k_usba1(g, p):
    """Single Type-A, folded shell with two hold-down springs on the roof."""
    W, Hh, D, t, zb = 13.1, 6.7, 12.6, .3, .1
    tz = zb + Hh
    U = lambda s: [(s * 3.05 - 1.75, 1.2), (s * 3.05 - 1.25, 1.2), (s * 3.05 - .75, 5.0), (s * 3.05 + .75, 5.0), (s * 3.05 + 1.25, 1.2), (s * 3.05 + 1.75, 1.2), (s * 3.05 + 1.1, 5.4), (s * 3.05 - 1.1, 5.4)]
    g.prism(rc(W, D, 0, D / 2), tz - t, tz, "steel", holes=[U(-1), U(1)])
    g.prism(rc(W, Hh, 0, zb + Hh / 2), 0, .3, "steel", holes=[rc(W - .75, Hh - .8, 0, zb + Hh / 2)], axis="y")
    for s in (-1, 1):
        g.box(s * (W / 2 - t / 2), D / 2, zb, t, D, Hh - .02, "steel", .06)
        g.poly([(s * W / 2, .0, zb + .4), (s * W / 2, .0, tz - .4), (s * (W / 2 + .7), -.4, tz - .4), (s * (W / 2 + .7), -.4, zb + .4)], "steel")
        g.box(s * (W / 2 + .1), 8.0, -.3, .4, 2.0, 2.4, "steel", .06)
        g.fillet(s * (W / 2 + .3), 8.0, 2.4, .7, .6, "r" if s > 0 else "l")
        x = s * 3.05
        g.poly([(x - .75, 1.0, zb + 4.5), (x + .75, 1.0, zb + 4.5), (x + .7, 5.0, tz - t), (x - .7, 5.0, tz - t)], "steel", True)
    g.box(0, D + .35, zb, W - .6, .9, Hh - 1.6, "black", .1)
    g.box(0, D - .1, zb, W, t, Hh, "steel", .06)
    g.box(0, 9.0, zb + .3, W - .7, .5, Hh - .6, "void")
    g.box(0, 5.2, zb + .3, 11.2, 8.6, 1.9 + .6, "black", .12)
    g.box(0, 5, zb + .02, W - .4, D - 1, .25, "steel")
    for i in range(4):
        x = (i - 1.5) * (2.5 if i in (0, 3) else 2.0)
        g.box(x, 5.0, zb + 2.78, 1.0, 7.0, .06, "gold")
        g.tube([(x, D + .5, 2.3), (x, D + 1.0, 2.25), (x, D + 1.35, 1.7), (x, D + 1.3, -1.5)], .95, .3, "tin")


def k_jsth(g, p):
    n, pt, w, d, h = p["n"], p["pitch"], p["w"], p["d"], p["h"]
    e = .65
    if p.get("open"):    # open-topped side-entry shroud
        g.box(0, d / 2, .1, w, d, .8, "cream", .06)
        for s in (-1, 1):
            g.box(s * (w / 2 - .4), d / 2, .1, .8, d, h, "cream", .08)
            g.box(s * w * .28, .35, h - .9, w * .2, .7, .9, "cream", .08)
        g.box(0, d - .5, .1, w, 1.0, h, "cream", .08)
        for i in range(n):
            x = (i - (n - 1) / 2) * pt
            g.box(x, d * .5, h * .45, .6, d * .72, .6, "tin", .1)
    else:
        g.prism(rc(w, h, 0, .1 + h / 2), 0, d * .72, "cream", holes=[rc(w - 2 * e, h - 1.1, 0, .1 + h / 2)], axis="y")
        g.box(0, d * .86 - .01, .1, w, d * .28, h, "cream", .05)
        g.box(0, d * .70, .5, w - 1.2, .1, h - .9, "void")
        for i in range(n):
            g.box((i - (n - 1) / 2) * pt, d * .4, .1 + h * .5, .3, d * .6, .3, "gold", .04)
    for i in range(n):
        x = (i - (n - 1) / 2) * pt
        g.tube([(x, d - .1, .8), (x, d + .25, .7), (x, d + .4, .1), (x, d + 1.0, .08)], .32, .16, "tin")
        g.fillet(x, d + 1.0, .4, .25, .14, "t")
    for s in (-1, 1):
        g.box(s * (w / 2 + .3), 1.6, .03, .8, 1.6, .25, "tin", .04)


def k_die(g, p):
    """Bare silicon on a laminate carrier."""
    w, h, t, d = p["w"], p["h"], p["t"], p["die"]
    g.box(0, 0, .1, w, h, t - .1, "substrate", .03)
    g.prism(rr(d + 1.0, d + 1.0, .7, 6), t, t + .12, "epoxy2")
    g.box(0, 0, t, d, d, .75, "silicon", .03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.box(sx * (w / 2 - .5), sy * (h / 2 - .5), t, .45, .45, .012, "copper")
    label(g, p, t + .757)


def lid_pan(g, p):
    """Nickel-plated spreader: wide flat flange, raised square centre."""
    w, h, t = p["w"], p["h"], p["t"]
    g.box(0, 0, .12, w, h, .55, "fr4sub", .03)
    s, z1 = w - .35, t - .55
    o = rr(s, s, .9, 10)
    g.prism(o, .67, z1 - .15, "lid", smooth=True)
    i = rr(s - .3, s - .3, .8, 10)
    for k in range(len(o)):
        n = (k + 1) % len(o)
        g.poly([(*o[k], z1 - .15), (*o[n], z1 - .15), (*i[n], z1), (*i[k], z1)], "lid", True)
    c = s - 3.0
    rs = [(c, z1, 1.5), (c - .25, z1 + .06, 1.45), (c - .75, t - .1, 1.3), (c - 1.05, t, 1.2)]
    loops = [rr(a, a, r, 10) for a, _, r in rs]
    g.prism(i, z1 - .01, z1, "lid", holes=[loops[0]], caps=(False, True))
    for (la, a), (lb, b_) in zip(zip(loops, rs), zip(loops[1:], rs[1:])):
        for k in range(len(la)):
            n = (k + 1) % len(la)
            g.poly([(*la[k], a[1]), (*la[n], a[1]), (*lb[n], b_[1]), (*lb[k], b_[1])], "lid", True)
    g.poly([(x, y, t) for x, y in loops[-1]], "lid")
    r = math.radians((p.get("label") or {}).get("rot", 0))
    g.cyl(-s / 2 + 1.0, -s / 2 + 1.0, z1 - .005, .24, .012, "void", 20) if (p.get("label") or {}).get("rot") == 90 else g.cyl(s / 2 - 1.0, s / 2 - 1.0, z1 - .005, .24, .012, "void", 20)
    label(g, p, t + .006)


def k_slidebtn(g, p):
    """Low metal-capped push button, 4.7 x 3.4 mm."""
    g.box(0, 0, .05, 4.6, 3.3, .7, "black", .08)
    g.prism(rr(4.7, 3.4, .35), .7, 1.35, "steel", holes=[rc(1.7, 1.2)])
    g.box(0, 0, .75, 1.65, 1.15, .75, "brass", .1)
    g.box(0, 0, 1.45, 1.35, .45, .25, "epoxy2", .08)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.box(sx * 2.85, sy * 1.0, .03, 1.1, .6, .22, "tin", .04)
            g.fillet(sx * 3.4, sy * 1.0, .6, .2, .2, "r" if sx > 0 else "l")


def k_panscrew(g, p):
    d = p["d"]
    g.cyl(0, 0, 0, d / 2, 1.5, "steel", 40, bev=.45)
    for r in (0, 90):
        g.box(0, 0, 1.49, d * .46, d * .11, .02, "void", rot=r + 20)


def k_dphdmi(g, p):
    """HDMI below, DisplayPort above, in one shell; black insulator shows at the sides."""
    W, D, zt = 17.0, 17.0, 17.2
    t = .3
    U = lambda s: [(s * 3.0 - 1.35, .9), (s * 3.0 - .95, .9), (s * 3.0 - .6, 5.0), (s * 3.0 + .6, 5.0), (s * 3.0 + .95, .9), (s * 3.0 + 1.35, .9), (s * 3.0 + .95, 5.4), (s * 3.0 - .95, 5.4)]
    g.prism(rc(W, 13.4, 0, 6.7), zt - t, zt, "steel", holes=[U(-1), U(1), rc(.7, 2.4, -7.2, 3.4), rc(.7, 2.4, 7.2, 3.4)])
    dpo = [(-W / 2 + .9, 10.2), (W / 2 - 2.4, 10.2), (W / 2 - .9, 11.7), (W / 2 - .9, 16.2), (-W / 2 + .9, 16.2)]
    hd = [(-5.2, 2.0), (5.2, 2.0), (7.2, 3.8), (7.2, 6.3), (-7.2, 6.3), (-7.2, 3.8)]
    g.prism(rc(W, 8.0, 0, zt - 4.0), 0, .3, "steel", holes=[dpo], axis="y")
    g.prism(rc(W, 7.4, 0, 3.9), 0, .3, "steel", holes=[hd], axis="y")
    g.box(0, .9, 7.6, W - .4, 1.2, 1.7, "black", .1)
    for s in (-1, 1):
        g.box(s * (W / 2 - t / 2), 6.7, zt - 8.0, t, 13.4, 8.0, "steel", .06)
        g.box(s * (W / 2 - t / 2), 3.6, .2, t, 7.2, 7.4, "steel", .06)
        g.box(s * (W / 2 + .25), 3.0, 4.0, .5, 1.6, .5, "steel", .1)
        g.box(s * (W / 2 + .15), 4.5, -.3, .4, 2.0, 2.4, "steel", .06)
        g.fillet(s * (W / 2 + .3), 4.5, 2.2, .7, .6, "r" if s > 0 else "l")
    g.box(0, 9.4, .1, W - .8, 14.6, zt - .5, "black", .15)      # insulator, starting behind the throats
    g.box(0, 15.7, .1, W - .8, 2.6, zt - 2.0, "black", .15)
    for z0, z1, hole in ((9.3, 17.0, dpo), (.4, 7.4, hd)):
        g.prism(rc(W - .7, z1 - z0, 0, (z0 + z1) / 2), .3, 2.2, "steeldark", holes=[hole], axis="y")
    g.box(0, 1.6, 13.2, 12.4, 1.6, 1.2, "epoxy2", .08)
    g.box(0, 1.6, 4.0, 10.6, 1.6, .9, "epoxy2", .08)
    for i in range(10):
        g.box((i - 4.5) * 1.05, 1.5, 13.14, .5, 1.5, .06, "gold")
        g.box((i - 4.5) * .95, 1.5, 3.95, .45, 1.5, .05, "gold")


def k_nanosink(g, p):
    """Black extrusion: fins run along x and splay; the two outer tall fins carry flat rails for a fan."""
    w, z0, z1 = p["w"], p["z0"], p["z1"]
    zb = z0 + 4.0
    g.box(0, 0, z0, w, 40.0, 4.0, "anodised", .25)
    g.box(0, -.5, z0 - .9, 30, 30, .95, "alu", .05)
    def fin(y0, ya, za, th):
        g.prism([(y0 - th * .75, zb - .2), (y0 + th * .75, zb - .2), (ya + th / 2, za), (ya - th / 2, za)], -w / 2, w / 2, "anodised", axis="x")
    for s in (-1, 1):
        fin(s * 19.0, s * 22.0, zb + 4.6, .9)
        fin(s * 15.8, s * 19.6, zb + 8.6, .9)
        fin(s * 11.6, s * 14.6, z1 - 1.5, 1.5)
        fin(s * 7.0, s * 8.8, z1 - .8, .95)
        fin(s * 2.4, s * 3.0, z1 - .8, .95)
        hs = [circle(sx * 17.1, 0, 1.6, 32) for sx in (-1, 1)]
        yc = s * 17.2
        o = rc(w, 8.8, 0, yc)
        hs = [[(x, y + yc) for x, y in h] for h in hs]
        g.prism(o, z1 - 1.9, z1, "anodised", holes=hs)
    g.decal(p["_key"] + "-art", 1.6, -17.0, z1 + .012, 8.4, 7.4)


def k_cad(g, p):
    """Triangles from a maker's CAD file, one finish per group."""
    import numpy as np
    path = p["file"].replace(".npz", "-web.npz") if LOD else p["file"]   # both come from recomputer_cad.py
    d = np.load(path)
    z = p["z0"]
    for m in d.files:
        T = d[m].reshape(-1, 3)
        i, mi = len(g.v), g._m(m)
        g.v += [(float(a), float(b), float(c) + z) for a, b, c in T]
        g.f += [((i + k, i + k + 1, i + k + 2), mi, True, None) for k in range(0, len(T), 3)]
    P = p.get("panel")
    if P:
        face(g, p, P["x0"], P["x1"], P["y"], P["z0"] + z, P["z1"] + z)


def face(g, p, x0, x1, y, z0, z1):
    """The part's art on an upright plane that faces -y."""
    u0, v0, u1, v1 = ATLAS[p["_key"] + "-art"]
    g.poly([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], "atlas", uv=((u0, v0), (u1, v0), (u1, v1), (u0, v1)))


def rz(x0, z0, x1, z1, r=0):
    """Rounded rectangle given by its corners."""
    return rr(x1 - x0, z1 - z0, r, 8, (x0 + x1) / 2, (z0 + z1) / 2) if r else rc(x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2)


def clip(poly, x0, y0, x1, y1):
    """Convex polygon cut to a rectangle."""
    for ax, lim, sg in ((0, x0, 1), (0, x1, -1), (1, y0, 1), (1, y1, -1)):
        out = []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            da, db = sg * (a[ax] - lim), sg * (b[ax] - lim)
            if da >= 0:
                out.append(a)
            if da * db < 0:
                t = da / (da - db)
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        poly = out
        if len(poly) < 3:
            return None
    return poly


def turned(g, W, D, fn):
    """Run fn in a frame turned half way round the box, so rear faces are drawn like front ones."""
    t = G()
    fn(t)
    i = len(g.v)
    g.v += [(W - x, D - y, z) for x, y, z in t.v]
    for f, mi, sm, uv in t.f:
        g.f.append((tuple(i + k for k in f), g._m(t.mats[mi]), sm, uv))


# ports drawn into a wall at y = 0, looking at the opening from -y. Each returns the hole it needs.


def p_usbc(g, x, z, up=False, y=.5):
    w, h = (3.2, 9.0) if up else (9.0, 3.2)
    g.prism(rr(w, h, 1.6, 10, x, z), y, y + 7, "steel", holes=[rr(w - .55, h - .55, 1.33, 10, x, z)], axis="y", smooth=True)
    g.box(x, y + 3.6, z - (3.1 if up else .35), .7 if up else 6.2, 6.2, 6.2 if up else .7, "epoxy2", .1)
    return rr(w + .7, h + .7, 1.95, 10, x, z)


def p_usba(g, x, z0, z1, y=.6, tongue="black"):
    """Dual stacked Type-A."""
    W, H = 13.3, z1 - z0
    ops = [rz(x - 6.2, z0 + a, x + 6.2, z0 + a + 5.3) for a in (.75, H - 6.05)]
    g.prism(rz(x - W / 2, z0, x + W / 2, z1), y, y + .4, "steel", holes=ops, axis="y")
    g.prism(rz(x - W / 2, z0, x + W / 2, z1), y + .4, y + 8, "steeldark", holes=ops, axis="y")
    for a in (.75, H - 6.05):
        g.box(x, y + 4.6, z0 + a + 2.9, 11.0, 7.6, 1.8, tongue, .1)
        for i in range(4):
            g.box(x + (i - 1.5) * 2.35, y + 4.6, z0 + a + 2.83, 1.0, 7.0, .08, "gold")
        for s in (-1, 1):
            g.poly([(x + s * 3.1 - .8, y + .3, z0 + a + .3), (x + s * 3.1 + .8, y + .3, z0 + a + .3), (x + s * 3.1 + .8, y + 4, z0 + a + 1.2), (x + s * 3.1 - .8, y + 4, z0 + a + 1.2)], "steel", True)
    for s in (-1, 1):
        g.poly([(x + s * W / 2, y, z0 + .8), (x + s * W / 2, y, z1 - .8), (x + s * (W / 2 + .5), y - .35, z1 - .8), (x + s * (W / 2 + .5), y - .35, z0 + .8)], "steel")
    return rz(x - W / 2 - .7, z0 - .6, x + W / 2 + .7, z1 + .5, .7)


def p_rj45(g, x, z0, z1, y=.6, W=15.6):
    op = [(x - 5.9, z0 + 4.0), (x - 3.2, z0 + 4.0), (x - 3.2, z0 + 1.2), (x + 3.2, z0 + 1.2), (x + 3.2, z0 + 4.0), (x + 5.9, z0 + 4.0), (x + 5.9, z1 - 1.9), (x - 5.9, z1 - 1.9)]
    g.prism(rz(x - W / 2, z0, x + W / 2, z1), y, y + .5, "steel", holes=[op], axis="y")
    g.prism(rz(x - W / 2, z0, x + W / 2, z1), y + .5, y + 9, "black", holes=[op], axis="y")
    for i in range(8):
        g.tube([(x + (i - 3.5) * 1.02, y + 1.5, z1 - 2.2), (x + (i - 3.5) * 1.02, y + 6.5, z1 - 5.0)], .4, .2, "gold")
    return rz(x - W / 2 - .5, z0 - .5, x + W / 2 + .5, z1 + .4, .6)


def p_dp(g, x, z0, z1, y=.6, hdmi=False):
    W = 14.6 if hdmi else 16.4
    zt, zb = z1 - .5, z0 + .5
    o = [(x - W / 2 + .5 + (1.9 if hdmi else 0), zb), (x + W / 2 - (2.4 if hdmi else .5), zb), (x + W / 2 - .5, zb + (2.0 if hdmi else 0)), (x + W / 2 - .5, zt - (0 if hdmi else 2.0)),
         (x + W / 2 - (.5 if hdmi else 2.4), zt), (x - W / 2 + .5, zt)] + ([(x - W / 2 + .5, zb + 2.0)] if hdmi else [])
    c = [((u - x) * 1.045 + x, (v - (z0 + z1) / 2) * 1.13 + (z0 + z1) / 2) for u, v in o]
    g.prism(c, y, y + 8, "steel", holes=[o], axis="y")
    g.box(x, y + 4.5, (z0 + z1) / 2 - .5, W - 4, 7.0, 1.1, "black", .08)
    for s in (-1, 1):
        g.poly([(x + s * 3.2 - .7, y + 1.2, zt - 1.2), (x + s * 3.2 + .7, y + 1.2, zt - 1.2), (x + s * 3.2 + .7, y + 6, zt - .1), (x + s * 3.2 - .7, y + 6, zt - .1)], "steel", True)
        g.poly([(x + s * 3.2 - .7, y + .6, zb + .9), (x + s * 3.2 + .7, y + .6, zb + .9), (x + s * 3.2 + .7, y + 6, zb + .05), (x + s * 3.2 - .7, y + 6, zb + .05)], "steel", True)
    return rz(x - W / 2 - .6, z0 - .5, x + W / 2 + .6, z1 + .4, .9)


def button(g, x, z, r, mat="gunmetal"):
    g.cyl(x, -.55, z, r, 3, mat, 36, axis="y", bev=.25)
    g.prism(circle(x, z, r * .58, 28), -.57, -.54, "void", holes=[circle(x, z, r * .44, 28)], axis="y")
    return circle(x, z, r + .3, 36)


def slats(g, x0, y0, x1, y1, slope, pitch, bar, z0, z1, mat, axis, phase=0.0):
    """Diagonal bars filling a window; bar is their width measured along x."""
    H = y1 - y0
    dx = H / slope
    n0 = int((x0 - abs(dx) - x1) / pitch) - 2
    for k in range(n0, -n0):
        a = x0 + phase + k * pitch
        q = clip([(a, y0), (a + bar, y0), (a + bar + dx, y1), (a + dx, y1)] if dx > 0 else [(a, y0), (a + bar, y0), (a + bar + dx, y1), (a + dx, y1)], x0 - .3, y0 - .3, x1 + .3, y1 + .3)
        if q:
            g.prism(q, z0, z1, mat, axis=axis)


def rim(g, outer, z0, z1, e, mat, holes=()):
    """Slab whose top edge is broken by a small chamfer."""
    (x0, y0), (x1, y1) = outer
    a, c = rz(x0, y0, x1, y1), rz(x0 + e, y0 + e, x1 - e, y1 - e)
    g.prism(a, z0, z1 - e, mat, holes=holes, caps=(True, False))
    g.prism(c, z1 - .02, z1, mat, holes=holes, caps=(False, True))
    for k in range(4):
        n = (k + 1) % 4
        g.poly([(*a[k], z1 - e), (*a[n], z1 - e), (*c[n], z1), (*c[k], z1)], mat)


def simple_fan(g, x, y, z, R, hub, n, h=7):
    g.cyl(x, y, z - h, hub, h, "fan", 64, bev=.6)
    ns, nc = (4, 2) if LOD else (9, 5)
    for k in range(n):
        def pt(i, j):
            u, v = i / ns, j / nc
            r, th = hub - .2 + u * (R - hub), math.tau * k / n - .5 * u ** 1.2 + (v - .5) * (.62 - .12 * u)
            return (x + r * math.cos(th), y + r * math.sin(th), z - 1.2 - h * .75 * (1 - v) ** 1.2)
        for i in range(ns):
            for j in range(nc):
                g.poly([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], "fan", True)


def k_agxorin(g, p):
    W, D, H, zs, xs = 110.0, 110.0, 71.65, 23.0, 94.0     # silver starts at zs and ends at xs
    B_, S = "gunmetal", "blasted"
    # top
    rim(g, ((0, 0), (xs, D)), 70.05, H, .28, S, holes=[rz(2.0, 2.0, 92.3, 108.0, .3)])
    slats(g, 2.0, 2.0, 92.3, 108.0, 1.16, 5.75, 3.0, 70.05, H - .05, S, "z", .6)
    g.prism(rz(1.5, 1.5, xs - .1, 108.5), 66.6, 67.6, S, holes=[circle(45.5, 54, 37.0, 96)], hole_mat="void")
    g.box(45.5, 54, 40, 80, 80, 13, "void")
    simple_fan(g, 45.5, 54, 65.5, 35.6, 14.5, 7, 9)
    for k in range(7):     # fan struts
        a = math.tau * k / 7 + .3
        g.box(45.5 + 25 * math.cos(a), 54 + 25 * math.sin(a), 65.7, 23, 1.0, .8, "fan", rot=math.degrees(a) + 12)
    # walls of the silver shell
    fx = p_usbc(g, 18.7, 26.3)
    g.prism(rz(0, zs, xs, 70.06), 0, 1.6, S, holes=[rz(2.0, 47.6, 92.5, 69.0, .3), fx], axis="y")
    slats(g, 2.0, 47.6, 92.5, 69.0, -1.2, 5.83, 2.9, 0.03, 1.6, S, "y", 3.6)
    g.box(xs / 2, 2.5, 24, xs - 4, 1.2, 22, "void")
    g.prism(rz(1.6, zs, D - 1.6, 70.06), 0, 1.6, S, axis="x")
    g.box(xs / 2, 107.0, 67.9, xs - 3, 2.8, .1, "void")
    for i in range(38):    # the cooler's fins, just behind the side grilles
        for y in (6, 104):
            g.box(3.4 + i * 2.38, y, 46, .5, 7.5, 20.4, "fan")
    for y in (10.2, 99.8):
        g.box(xs / 2, y, 45, xs - 4, .6, 21.5, "void")

    def rear(t):
        t.prism(rz(W - xs, zs, W, 70.06), 0, 1.6, S, holes=[rz(17.6, 47.6, 108.0, 69.0, .3)], axis="y")
        slats(t, 17.6, 47.6, 108.0, 69.0, -1.2, 5.83, 2.9, .03, 1.6, S, "y", 4.6)
        t.box(W - xs / 2, 2.5, 24, xs - 4, 1.2, 22, "void")
        h = [p_usbc(t, 7.6, 21.0), p_usba(t, 88.0, 7.0, 22.4), rz(27.4, 16.9, 80.2, 22.6, .5)]
        t.box(53.8, 7.6, 16.5, 53, .6, 6.4, "black")
        for i in range(20):
            for z in (18.5, 21.04):
                t.box(53.8 + (i - 9.5) * 2.54, 4.6, z - .32, .64, 5.6, .64, "gold", .1)
        t.prism(rz(0, 0, W, zs), 0, 8, B_, holes=h, axis="y", hole_mat="void")
    turned(g, W, D, rear)
    # dark strip and base
    g.box((xs + .12 + W) / 2, D / 2, zs + .1, W - xs - .12, D, H - zs - .1, B_, .28)
    sl = rr(8.6, 2.7, .9, 6, 98.6, 21.0)
    hs = [p_usba(g, 52.0, 7.4, 22.6, 1.5), p_rj45(g, 31.6, 10.6, 22.6, 1.5), p_dp(g, 70.4, 16.6, 22.6, 1.5)]
    g.prism(rz(13.6, 13.4, 22.6, 22.5), 1.3, 8, "steel", holes=[circle(18.1, 18.1, 3.25, 40)], axis="y", hole_mat="steel")
    g.cyl(18.1, 2.0, 18.1, .95, 6, "steel", 24, axis="y", bev=.2)
    hs.append(rz(13.2, 13.0, 23.0, 22.7, .3))
    g.box(98.6, 1.6, 20.4, 7.0, .8, 1.0, "steeldark")
    g.prism(rz(0, 0, W, zs), 0, 1.0, B_, holes=[rz(12.9, 6.2, 80.4, 22.98, .5), sl], axis="y")
    g.prism(rz(0, 0, W, zs), 1.0, 8, B_, holes=hs + [sl], axis="y", hole_mat="void")
    for y in (7.9, 102.1):
        g.box(55, y, .5, 108, .2, 22, "void")
    btn = [button_x(g, y, 18.9) for y in (65.2, 55.9, 46.3)]
    g.prism([(8, 0), (36.2, 0), (36.2, 13.6), (37.6, 15), (71.4, 15), (72.8, 13.6), (72.8, 0), (102, 0), (102, zs), (8, zs)], 0, 60, B_, holes=btn + [circle(37.4, 18.9, .45, 16)], axis="x", hole_mat="void")
    g.box(85, 55, 0, 50, 94, zs, B_)
    # engraved logo on the dark strip, read from the button side
    g.decal(p["_key"] + "-art", 103.2, 92.0, H + .012, 26, 4.9, rot=-90)


def button_x(g, y, z, r=2.0, mat="gunmetal"):
    g.cyl(-.9, y, z, r, 4, mat, 36, axis="x", bev=.25)
    g.prism(circle(y, z, r * .58, 28), -.92, -.89, "void", holes=[circle(y, z, r * .42, 28)], axis="x")
    return circle(y, z, r + .3, 36)


def k_agxthor(g, p):
    W, D, H, zs, ys = 112.4, 243.19, 56.88, 26.3, 31.6
    S, B_ = "thorgrey", "gunmetal"
    grille = rr(108.8, 109.4, 17, 14, 56.3, 185.6)
    # upper shell in two pieces with a hairline between them
    rim(g, ((0, 0), (W, ys - .06)), zs, H, .25, S)
    rim(g, ((0, ys + .06), (W, D)), zs, H, .25, S, holes=[grille])
    g.box(W / 2, 185.6, zs + 6, 106, 108, 14, "void")
    # curved fins across the inlet
    n, seg = 45, 10 if LOD else 40
    for i in range(n):
        v0 = 3.4 + i * 2.42           # distance from the far end
        def path(x):
            d = 7.0 * math.exp(-((v0 - 50) / 24) ** 2) * math.cos(max(-1, min(1, (x - 47) / 62)) * math.pi / 2) ** 2
            return D - (v0 + d)
        # stop at the rounded corners
        yy = path(56)
        cy = abs(yy - 185.6) - (54.7 - 17)
        inset = 17 - math.sqrt(max(0, 17 ** 2 - max(0, cy) ** 2)) if cy > 0 else 0
        xa, xb = 1.9 + inset + .1, 110.7 - inset - .1
        xs_ = [xa + (xb - xa) * k / seg for k in range(seg + 1)]
        o = [(x, path(x) - .55) for x in xs_] + [(x, path(x) + .55) for x in xs_[::-1]]
        g.prism(o, zs + 18, H - 1.1, "fan", smooth=True)
        q = [(x, path(x) - .3) for x in xs_] + [(x, path(x) + .3) for x in xs_[::-1]]
        g.prism(q, H - 1.12, H - .8, "fan", smooth=True)
    # lower body
    hs = [p_usba(g, 101.4, 9.0, 23.8), p_rj45(g, 83.4, 11.6, 24.0), p_dp(g, 63.8, 19.2, 24.6, hdmi=True), p_dp(g, 63.7, 6.9, 12.4), p_usbc(g, 41.6, 19.8, True), p_usbc(g, 49.3, 19.8, True)]
    hs.append(rz(15.3, 13.6, 35.7, 24.4, .4))
    g.prism(rz(15.7, 14.0, 35.3, 24.0), -.2, 12, "steel", holes=[rz(16.2, 14.5, 34.8, 23.5)], axis="y", hole_mat="steeldark")
    g.box(25.5, 11.5, 14, 19, .4, 10, "void")
    pw = [(5.7, 13.8), (10.7, 13.8), (10.7, 17.0), (12.3, 17.0), (12.3, 25.0), (4.3, 25.0), (4.3, 17.0), (5.7, 17.0)]
    hs.append(pw)
    cells = [rz(6.7 + 2.75 * i, 19.5 + 2.75 * j, 9.1 + 2.75 * i, 21.9 + 2.75 * j) for i in (0, 1) for j in (0, 1)]
    g.prism(rz(6.2, 19.0, 12.2, 24.9), .8, 9, "black", holes=cells, axis="y", hole_mat="void")
    for i in (0, 1):
        for j in (0, 1):
            g.box(7.9 + 2.75 * i, 5.5, 20.4 + 2.75 * j, .8, 6, .6, "gold")
    g.prism(rz(0, 0, W, zs - .1), 0, 12, B_, holes=hs, axis="y", hole_mat="void")
    g.box(W / 2, 11.95, .4, W - 1, .2, zs - 1, "void")
    y1, y2, yv = ys, 99.2, 127.6     # feet either side of the cable channel, then the outlet
    r = 1.6
    arc = lambda cx, cz, a0, a1: [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / 6)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * k / 6))) for k in range(7)]
    prof = [(12, 0), (y1, 0)] + arc(y1 + r, 14.3 - r, 180, 90) + arc(y2 - r, 14.3 - r, 90, 0) + [(y2, 0), (yv, 0), (yv, zs - .1), (12, zs - .1)]
    g.prism(prof, 0, W, B_, axis="x")
    g.prism(rz(0, yv, W, D), 0, 2.4, B_)
    for x in (0, W):       # frame of the outlet on both long sides
        a, c = (0, 1.4) if x == 0 else (W - 1.4, W)
        g.prism(rz(yv, 0, D, zs - .1), a, c, B_, holes=[rz(yv, 2.4, D - 2.2, zs - .2)], axis="x")
    g.box(W / 2, (yv + D) / 2, 2.4, W - 60, D - yv - 4, zs - 2, "void")
    for i in range(44):    # fins of the cooler hang into the outlet
        for x in (18, W - 18):
            g.box(x, 131.5 + i * 2.42, 21.0, 30, .5, 12, "fan")
    g.box(W / 2, (yv + D) / 2, zs + 4, W - 2, D - yv - 3, .5, "void")

    def rear(t):
        t.prism(rz(0, 0, W, zs - .1), 0, 2.2, B_, axis="y")
        for a, c in ((2, 45), (67, 110)):
            t.box((a + c) / 2, -.005, 16.4, c - a, .02, .9, "void")
        for x in (46.5, 55.5, 64.5):
            t.cyl(x, -.6, 31.6, 2.1, .7, B_, 36, axis="y", bev=.2)
            t.prism(circle(x, 31.6, 2.4, 36), -.012, -.004, "void", axis="y")
            t.prism(circle(x, 31.6, 1.2, 28), -.625, -.6, "void", holes=[circle(x, 31.6, .9, 28)], axis="y")
        t.prism(circle(71.2, 31.6, .5, 16), -.02, -.005, "ledlens", axis="y")
    turned(g, W, D, rear)
    g.decal(p["_key"] + "-art", 21.0, 16.6, H + .012, 27, 5.0)


# ===========================================================================
# assembling a board


def outline(b):
    """Board outline with optional corners and castellation notches, counter-clockwise."""
    r = b.r
    seg = 4 if LOD else 12
    pts = []
    if b.corners:
        base = list(b.corners)
    else:
        base = [(x + b.w / 2, y + b.h / 2) for x, y in rr(b.w, b.h, max(r, .01), seg)]
        base = base[(seg if not LOD else max(2, seg // 2)) * 2 + 2:] + base[:(seg if not LOD else max(2, seg // 2)) * 2 + 2]
    if not b.notches:
        return base
    # walk each straight edge and drop half circles into it
    out = []
    n = len(base)
    for i in range(n):
        a, c = base[i], base[(i + 1) % n]
        out.append(a)
        dx, dy = c[0] - a[0], c[1] - a[1]
        L = math.hypot(dx, dy)
        if L < 3:
            continue
        ux, uy = dx / L, dy / L
        hits = []
        for x, y, d in b.notches:
            t = (x - a[0]) * ux + (y - a[1]) * uy
            off = abs(-(x - a[0]) * uy + (y - a[1]) * ux)
            if off < .05 and .5 < t < L - .5:
                hits.append((t, d))
        for t, d in sorted(hits):
            k = 5 if LOD else 12
            for j in range(k + 1):
                a1 = math.pi * j / k
                along, inn = -math.cos(a1) * d / 2, math.sin(a1) * d / 2
                out.append((a[0] + ux * (t + along) - uy * inn, a[1] + uy * (t + along) + ux * inn))
    return out


def board_mesh(b, key):
    holes = [(x, y, d, "tin" if ring else None) for x, y, d, ring, _ in b.holes]
    for p in b.parts:
        for x, y, w, h, shape, typ, _ in fp(p)[0]:
            if typ == "thopen":
                holes.append((*PB.xf(p, x, y), p.get("drill", 1.0), "gold"))
    M("pcb:" + key)
    ol = outline(b)
    loops = [ol] + [circle(x, y, d / 2, 28 if d < 2 else 40)[::-1] for x, y, d, _ in holes]
    flat = [p for l in loops for p in l]
    tris = tessellate_polygon([[Vector((x, y, 0)) for x, y in l] for l in loops])
    v = [(x * MM, y * MM, 0) for x, y in flat] + [(x * MM, y * MM, -b.t * MM) for x, y in flat]
    n = len(flat)
    faces, mat, uvs = [], [], []
    U = lambda i: (flat[i % n][0] / b.w, flat[i % n][1] / b.h)
    for t in tris:
        a = [flat[k] for k in t]
        ar = (a[1][0] - a[0][0]) * (a[2][1] - a[0][1]) - (a[2][0] - a[0][0]) * (a[1][1] - a[0][1])
        t = tuple(t) if ar > 0 else tuple(t)[::-1]
        faces.append(t)
        mat.append(0)
        uvs.append([U(k) for k in t])
        q = tuple(n + k for k in t[::-1])
        faces.append(q)
        mat.append(0)
        uvs.append([(.985, .5)] * 3)   # underside: plain mask
    k = 0
    names = ["pcb:" + key, "edge:" + key, "gold", "tin"]
    for li, l in enumerate(loops):
        run = 0
        for j in range(len(l)):
            a, c = k + j, k + (j + 1) % len(l)
            seg = math.dist(flat[a], flat[c])
            faces.append((n + a, n + c, c, a) if li == 0 else (n + a, n + c, c, a))
            m = 1
            if li:
                m = {"gold": 2, "tin": 3, None: 1}[holes[li - 1][3]]
            elif b.notches and any(math.dist(flat[a], q[:2]) < q[2] / 2 + .06 and math.dist(flat[c], q[:2]) < q[2] / 2 + .06 for q in b.notches):
                m = 2
            mat.append(m)
            uvs.append([(run / 40, 0), ((run + seg) / 40, 0), ((run + seg) / 40, 1), (run / 40, 1)])
            run += seg
        k += len(l)
    me = bpy.data.meshes.new("board " + key)
    me.from_pydata(v, [], faces)
    for m in names:
        me.materials.append(M(m))
    uvl = me.uv_layers.new(name="UVMap")
    for p, m, uv in zip(me.polygons, mat, uvs):
        p.material_index = m
        p.use_smooth = m != 0
        for li, t in zip(p.loop_indices, uv):
            uvl.data[li].uv = t
    me.validate()
    me.set_sharp_from_angle(angle=math.radians(38))
    return me


_cache = {}


def place(me, name, mat):
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = mat
    return o


def build(b, key="main", base=None):
    base = base or Matrix.Identity(4)
    objs = [] if b.case else [place(board_mesh(b, key), "PCB", base)]
    rn = random.Random(b.seed + 99)
    for i, p in enumerate(b.parts):
        p["_key"] = f"{key}-{i}"
        p["_t"] = b.t
        rot = math.radians(p["rot"])
        x, y, z = p["x"], p["y"], p.get("lift", 0)
        k = p["kind"]
        if k == "sub":
            s = p["board"]
            T = base @ Matrix.Translation((x * MM, y * MM, (z + s.t) * MM)) @ Matrix.Rotation(rot, 4, "Z") @ Matrix.Translation((-s.w / 2 * MM, -s.h / 2 * MM, 0))
            objs += build(s, f"{key}-{i}", T)
            continue
        if k in ("c", "r", "led", "l", "fuse"):   # hand of the pick-and-place machine
            x += rn.gauss(0, .025)
            y += rn.gauss(0, .025)
            rot += math.radians(rn.gauss(0, .9))
            if k == "c" and "body" not in p:
                p["body"] = rn.choice(("mlcc", "mlcc", "mlcc2", "mlcc3"))
        sig = json.dumps({a: v for a, v in p.items() if a not in ("x", "y", "rot", "lift") and not (a == "_key" and not p.get("label") and not p.get("art"))}, sort_keys=True)
        if sig not in _cache:
            g = G()
            globals()["k_" + k](g, p)
            _cache[sig] = g.mesh(k) if g.f else None
        if _cache[sig]:
            objs.append(place(_cache[sig], f"{k}.{i}", base @ Matrix.Translation((x * MM, y * MM, z * MM)) @ Matrix.Rotation(rot, 4, "Z")))
    return objs


# ===========================================================================
# studio


def world_points(objs):
    pts = []
    for o in objs:
        pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    return pts


def lights(mid, S, floor_hex, zfloor, bright=1.0):
    """One big overhead softbox behind the board, a key from the front left and a cool side strip.

    The mask is glossy, so what matters is what it mirrors: a soft card that
    fades across the board instead of a flat white sheet."""
    sc = bpy.context.scene
    fl = bpy.data.materials.new("Studio sweep")
    fl.use_nodes = True
    nt = fl.node_tree
    bs = nt.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = lin(floor_hex)
    bs.inputs["Roughness"].default_value = .9
    bs.inputs["Specular IOR Level"].default_value = .2
    bpy.ops.mesh.primitive_plane_add(size=S * 60, location=(mid.x, mid.y, zfloor))
    bpy.context.object.data.materials.append(fl)
    w = bpy.data.worlds.new("Studio")
    sc.world = w
    w.use_nodes = True
    wt = w.node_tree
    bg = wt.nodes["Background"]
    # vertical gradient: darker towards the horizon so metal edges keep contrast
    tc = wt.nodes.new("ShaderNodeTexCoord")
    sep = wt.nodes.new("ShaderNodeSeparateXYZ")
    rp = wt.nodes.new("ShaderNodeValToRGB")
    rp.color_ramp.elements[0].position, rp.color_ramp.elements[0].color = .0, (.10, .11, .12, 1)
    rp.color_ramp.elements[1].position, rp.color_ramp.elements[1].color = .9, (.62, .67, .72, 1)
    wt.links.new(tc.outputs["Generated"], sep.inputs[0])
    wt.links.new(sep.outputs["Z"], rp.inputs[0])
    wt.links.new(rp.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.0 * bright

    def area(pos, sx, sy, power, color, soft=True):
        bpy.ops.object.light_add(type="AREA", location=mid + Vector(pos) * S)
        o = bpy.context.object
        L = o.data
        L.shape = "RECTANGLE"
        L.size, L.size_y = sx * S, sy * S
        L.energy = power * S * S * bright
        L.color = color
        studio.aim(o, mid)
        if soft:   # fade towards the card's edges, like a real diffuser
            L.use_nodes = True
            t = L.node_tree
            em = next(n for n in t.nodes if n.type == "EMISSION")
            g = t.nodes.new("ShaderNodeTexGradient")
            g.gradient_type = "SPHERICAL"
            c = t.nodes.new("ShaderNodeTexCoord")
            mp = t.nodes.new("ShaderNodeMapping")
            mp.inputs["Location"].default_value = (-1, -1, 0)
            mp.inputs["Scale"].default_value = (2, 2, 0)
            r = t.nodes.new("ShaderNodeMapRange")
            r.inputs["From Max"].default_value = .55
            r.inputs["To Min"].default_value = .12
            r.inputs["To Max"].default_value = 1.35
            t.links.new(c.outputs["UV"], mp.inputs["Vector"])
            t.links.new(mp.outputs[0], g.inputs["Vector"])
            t.links.new(g.outputs["Fac"], r.inputs["Value"])
            t.links.new(r.outputs[0], em.inputs["Strength"])
        return o
    area((-1.5, -.9, 1.9), 1.2, 1.2, 58, (1, .95, .89))
    area((-.75, 2.2, 1.55), 1.9, .85, 46, (.93, .97, 1))
    area((2.0, .35, .85), .8, 1.8, 52, (.88, .93, 1))


def camera(pts, mid, S, az, el, lens=95, aspect=4 / 3, wfill=.88, hfill=.70, fstop=36, focus=None):
    """Perspective camera whose frame holds every point with a margin, inside the 16:9 crop too."""
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.scene.collection.objects.link(cam)
    c = cam.data
    c.lens, c.sensor_width, c.sensor_fit = lens, 36, "HORIZONTAL"
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    rot = (-d).to_track_quat("-Z", "Y").to_matrix()
    inv = rot.inverted()
    hw, hh = 18 / lens * wfill, 18 / lens / aspect * hfill
    tgt, dist = mid.copy(), S * 3
    for _ in range(60):
        loc = tgt + d * dist
        q = [inv @ (p - loc) for p in pts]
        u, v = [p.x / -p.z for p in q], [p.y / -p.z for p in q]
        cx, cy = (min(u) + max(u)) / 2, (min(v) + max(v)) / 2
        k = max((max(u) - min(u)) / 2 / hw, (max(v) - min(v)) / 2 / hh)
        tgt = tgt + rot @ Vector((cx * dist, cy * dist, 0))
        dist *= k
    cam.matrix_world = Matrix.Translation(tgt + d * dist) @ rot.to_4x4()
    c.clip_start, c.clip_end = dist * .05, dist * 40
    c.dof.use_dof = True
    c.dof.focus_distance = dist * (focus or .985)
    c.dof.aperture_fstop = fstop
    c.dof.aperture_blades = 9
    bpy.context.scene.camera = cam
    return cam


def use_gpu():
    """Turn on every card of the best backend this machine has. No GPU is an error, not a slow CPU render."""
    pr = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "METAL"):
        try:
            pr.compute_device_type = kind
        except TypeError:   # this build of Blender does not offer it
            continue
        pr.refresh_devices()
        if not any(d.type == kind for d in pr.devices):
            continue
        for d in pr.devices:
            d.use = d.type == kind
        print("gpu", kind, [d.name for d in pr.devices if d.use], flush=True)
        return kind
    raise RuntimeError("no OPTIX, CUDA or METAL device found")


def setup(w, h, samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    use_gpu()
    cy = sc.cycles
    cy.device = "GPU"
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = .008
    cy.use_denoising = True
    cy.denoiser = "OPENIMAGEDENOISE"
    cy.denoising_use_gpu = True   # otherwise the clean-up keeps a dozen processor cores busy
    cy.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    cy.denoising_prefilter = "ACCURATE"
    cy.max_bounces, cy.glossy_bounces, cy.diffuse_bounces = 8, 6, 4
    cy.sample_clamp_indirect = 6
    cy.caustics_reflective = False
    cy.filter_width = 1.3
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = .22
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"


def main(argv):
    global LOD, ATLAS, OUT
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=("hero", "turntable", "glb", "stills", "all"))
    ap.add_argument("ids", nargs="+")
    ap.add_argument("--samples", type=int)
    ap.add_argument("--res")
    ap.add_argument("--crop")
    ap.add_argument("--span", default="1-72")
    ap.add_argument("--name", default="hero")
    a = ap.parse_args(argv)
    if a.mode == "stills":   # hero, model and just the first frame, which is the poster
        a.span = "1-1"
    for bid, mode in [(i, m) for i in a.ids for m in (("hero", "turntable", "glb") if a.mode in ("stills", "all") else (a.mode,))]:
        t0 = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        _mat.clear()
        _cache.clear()
        OUT = pcb.WORK / bid
        ATLAS = json.loads((OUT / "atlas.json").read_text())
        LOD = 1 if mode == "glb" else 0
        b = PB.BOARDS[bid]()
        view = PB.VIEW[bid]
        objs = build(b)
        bpy.context.view_layer.update()
        tris = sum(len(o.data.polygons) for o in objs)
        if mode == "glb":
            export_glb(objs, b, bid, view)
            print(f"glb {bid}: {tris} faces, {time.time() - t0:.0f}s", flush=True)
            continue
        pts = world_points(objs)
        lo = Vector([min(p[i] for p in pts) for i in range(3)])
        hi = Vector([max(p[i] for p in pts) for i in range(3)])
        mid = (lo + hi) / 2
        S = max(hi.x - lo.x, hi.y - lo.y)
        zf = min(lo.z, -(b.t + b.under) * MM)
        turn = mode == "turntable"
        W, H = [int(v) for v in (a.res or ("960x720" if turn else "1600x1200")).split("x")]
        setup(W, H, a.samples or (40 if turn else 256))
        lights(mid, S, studio.FLOORS[view["floor"]], zf, view.get("bright", 1.0))
        sc = bpy.context.scene
        spin = view.get("spin", 0)   # turn the board, not the lights
        piv = bpy.data.objects.new("Turntable", None)
        sc.collection.objects.link(piv)
        piv.location = (mid.x, mid.y, 0)
        bpy.context.view_layer.update()
        for o in objs:
            mw = o.matrix_world.copy()
            o.parent = piv
            o.matrix_world = mw
        piv.rotation_euler = (0, 0, math.radians(spin))
        bpy.context.view_layer.update()
        pts = world_points(objs)
        if turn:
            c0 = Vector((mid.x, mid.y, 0))
            sw = [c0 + Matrix.Rotation(math.tau * k / 24, 3, "Z") @ (p - c0) for p in pts[::3] for k in range(24)]
            camera(sw, mid, S, view["az"], view["el"], wfill=.93, hfill=.93, fstop=45)
            f0, f1 = [int(v) for v in a.span.split("-")]
            (OUT / "frames").mkdir(exist_ok=True)
            sc.render.image_settings.file_format = "JPEG"   # near-lossless and a tenth of the disk
            sc.render.image_settings.quality = 98
            for i in range(f0, f1 + 1):
                done = OUT / "frames" / f"{i:04d}.jpg"
                if done.exists():   # picks up where an interrupted run stopped
                    continue
                piv.rotation_euler = (0, 0, math.radians(spin) + math.tau * (i - 1) / 72)
                part = OUT / f"part-{i:04d}.jpg"   # own name, so several cards can share a board
                sc.render.filepath = str(part)
                bpy.ops.render.render(write_still=True)
                part.replace(done)
        else:
            camera(pts, mid, S, view["az"], view["el"], fstop=view.get("fstop", 36))
            if a.crop:
                x0, y0, x1, y1 = [float(v) for v in a.crop.split(",")]
                r = sc.render
                r.use_border = r.use_crop_to_border = True
                r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
            sc.render.filepath = str(OUT / f"{a.name}.png")
            bpy.ops.render.render(write_still=True)
        print(f"{mode} {bid}: {len(objs)} objects, {tris} faces, {time.time() - t0:.0f}s", flush=True)


def export_glb(objs, b, bid, view):
    """Join everything by material and write a y-up GLB in metres; pcb_publish.py then quantises it."""
    # bake instances into single meshes per material so a phone draws a dozen calls, not hundreds
    groups = {}
    for o in objs:
        me, mw = o.data, o.matrix_world
        vs = [mw @ v.co for v in me.vertices]
        nm = mw.to_3x3().normalized()
        cn = me.corner_normals
        uv = me.uv_layers[0].data if me.uv_layers else None
        for p in me.polygons:
            m = me.materials[p.material_index]
            V, F, N, T = groups.setdefault(m.name, ([], [], [], []))
            i = len(V)
            for li in p.loop_indices:
                V.append(vs[me.loops[li].vertex_index])
                N.append((nm @ cn[li].vector).normalized())
                T.append(tuple(uv[li].uv) if uv else (0, 0))
            F.append(tuple(range(i, i + len(p.loop_indices))))
    c = Vector((b.w / 2 * MM, b.h / 2 * MM, 0))
    turn = Matrix.Rotation(math.radians(view.get("yaw", 0)), 3, "Z")
    unit = view.get("unit", 1)
    new = []
    for name, (V, F, N, T) in groups.items():
        me = bpy.data.meshes.new(name)
        me.from_pydata([turn @ (v - c) * unit for v in V], [], F)
        me.materials.append(bpy.data.materials[name])
        uvl = me.uv_layers.new(name="UVMap")
        for i, t in enumerate(T):
            uvl.data[i].uv = t
        for p in me.polygons:
            p.use_smooth = True
        me.normals_split_custom_set([turn @ n for n in N])
        o = bpy.data.objects.new(name.replace(":", " "), me)
        bpy.context.scene.collection.objects.link(o)
        new.append(o)
    for o in bpy.data.objects:
        o.select_set(o in new)
    bpy.ops.export_scene.gltf(filepath=str(OUT / "raw.glb"), export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_animations=False, export_extras=False, export_image_format="WEBP", export_image_quality=82, export_tangents=False)
