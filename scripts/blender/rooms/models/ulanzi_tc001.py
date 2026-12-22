"""Ulanzi TC001 pixel clock, from Ulanzi's size and photos measured with a homography. No maker CAD exists.

Size 200.58 x 70.25 x 31.86 mm, white, three buttons and a light sensor on top, USB-C behind (ulanzi.com/products/ulanzi-pixel-smart-clock-2882).
Measured on blakadder.com's straight-on front photo: 32 x 8 cells, pitch 5.45 mm (174.4 x 43.6 mm, centred), cells about
4.95 mm, white rim 1.7 mm, corner radius 9.5 mm. From Ulanzi's product photos: flat top about 15 mm deep, then a 45 degree slope
down to the back; light sensor 48 mm from the left edge, button strip 77 mm long and centred; two dark silicone strips below.
"""

import math

import bpy
import film_lib as F
from mathutils import Matrix, Vector

from . import desk_common as C

W, H, D = 0.20058, 0.07025, 0.03186
FOOT = 0.0006
GLASS = (0.1969, 0.06655)  # what the front art covers, metres


def build(front, base, glow=1.6):
    """front: the lit cells; base: the panel in daylight (faint cell grid). Both cover the whole black panel."""
    white = F.plastic("tc001-white", "#e9e9e7", 0.40, grain=6000.0, grain_depth=0.000008, sss=0.05)
    body = C.upright_slab("tc001-body", W, H, 0.0095, D, white, 0.0011)
    body.data.transform(Matrix.Translation((0, 0, H / 2 + FOOT)))
    top = H + FOOT
    # the slope behind the flat top
    cut = F.rbox("cut", (0.3, 0.04, 0.04), (0, 0, 0), white, bevel=0)
    cut.data.transform(Matrix.Translation((0, 0.0, 0.02)))
    cut.rotation_euler = (math.radians(-43.5), 0, 0)
    n = Vector((0, math.sin(math.radians(43.5)), math.cos(math.radians(43.5))))
    cut.location = Vector((0, 0.0152, top)) + Vector((0, 0.006, -0.006 * math.tan(math.radians(43.5)))) + n * 0.0
    F.boolean(body, cut)
    # pockets: front glass, buttons, sensor, back panel, USB-C
    F.boolean(body, C.upright_slab("cut", W - 0.0034, H - 0.0034, 0.0081, 0.004, white, 0, -0.002, 0, H / 2 + FOOT))
    z = top - 0.0009
    strip = F.slab("cut", F.rounded_outline(0.0774, 0.0093, 0.0016), 0.003, white)
    strip.location = (0, 0.0080, z)
    F.boolean(body, strip)
    sx = -W / 2 + 0.0477
    F.boolean(body, F.rbox("cut", (0.0052, 0.0052, 0.006), (sx, 0.0080, top), white, bevel=0.0004))
    F.boolean(body, C.upright_slab("cut", W - 0.013, 0.043, 0.008, 0.003, white, 0, D - 0.0012, 0, FOOT + 0.0315))
    F.boolean(body, C.upright_slab("cut", 0.0092, 0.0034, 0.00169, 0.012, white, 0, D - 0.009, 0, FOOT + 0.0046))
    F.edge_bevel(body, 0.0007, 32, 3)
    body.data.shade_smooth()
    body.data.set_sharp_from_angle(angle=math.radians(32))
    parts = [body]
    # smoked panel; the art covers it corner to corner
    g = C.upright_slab("tc001-panel", *GLASS, 0.0079, 0.0012, C.lit("tc001-screen", front, glow, 0.07, 0.10, base), 0.00025, 0.0002, 0, H / 2 + FOOT)
    uv = g.data.uv_layers.new(name="UVMap")
    for lp in g.data.loops:
        v = g.data.vertices[lp.vertex_index].co
        uv.data[lp.index].uv = (v.x / GLASS[0] + 0.5, (v.z - H / 2 - FOOT) / GLASS[1] + 0.5)
    parts.append(g)
    # three keys with raised marks
    for k, x in enumerate((-0.0256, 0.0, 0.0256)):
        b = F.rbox("tc001-key", (0.0253, 0.0088, 0.0012), (x, 0.0080, top - 0.00062), white, bevel=0.0003, seg=3)
        parts.append(b)
        r = 0.0017
        n = 48 if k == 1 else 3
        ring = [(x + r * math.cos(a), 0.0080 + r * math.sin(a)) for a in
                ((math.pi if k == 0 else 0.0) + 2 * math.pi * i / n for i in range(n + 1))]
        cu = bpy.data.curves.new("tc001-mark", "CURVE")
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", 0.00022, 3
        sp = cu.splines.new("POLY")
        sp.points.add(n - 1)
        for p, (a, c) in zip(sp.points, ring):
            p.co = (a, c, top - 0.00004, 1)
        sp.use_cyclic_u = True
        cu.materials.append(white.mat)
        parts.append(F.link(bpy.data.objects.new("tc001-mark", cu)))
    ldr = F.plastic("tc001-ldr", "#8d8b86", 0.25, coat=0.6)
    parts.append(F.lathe("tc001-ldr", [(0, 0), (0.0017, 0), (0.0017, 0.0007), (0.0015, 0.0009), (0, 0.0009)], ldr, 48, (sx, 0.0080, top - 0.0029)))
    rubber = F.plastic("tc001-foot", "#232325", 0.8)
    for s in (-1, 1):
        parts.append(F.rbox("tc001-foot", (0.0045, 0.022, FOOT + 0.0004), (s * 0.088, D / 2, (FOOT + 0.0004) / 2), rubber, bevel=0.0002))
    return C.rig(parts, "tc001"), parts
