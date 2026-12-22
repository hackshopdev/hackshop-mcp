"""Plain black 58 mm desktop thermal printer, no name on it.

Size and layout from HPRT's page for their TP585 (110 x 106 x 114 mm, 58 mm paper, front exit) and its product photos:
lid seam and paper slot 20 mm below the top, slot left of centre, amber latch under a finger recess at the right,
a short amber line below the slot, power key and vents on the lid. The maker's name is left off.
Metres; stands on z = 0, paper slot facing -Y. SLOT is the middle of the slot on the front face.
"""

import film_lib as F
from mathutils import Matrix

W, D, H = 0.106, 0.110, 0.114
FOOT = 0.0025
SEAM = H - 0.0198
SLOT = (-0.0098, -D / 2, SEAM - 0.0006)


def _shell(name, z0, z1, mat, bottom, top):
    """Body slice with 7 mm upright corners."""
    o = F.slab(name, F.rounded_outline(W, D, 0.007, 14), z1 - z0, mat, 0)
    o.location.z = z0
    b = o.modifiers.new("rim", "BEVEL")
    b.width, b.segments, b.limit_method, b.angle_limit, b.harden_normals = max(bottom, top), 4, "ANGLE", 0.9, True
    return o


def build():
    import bpy
    case = F.plastic("printer-case", "#242528", 0.46, var=0.10, grain=3800.0, grain_depth=0.00003)
    dark = F.plastic("printer-dark", "#070708", 0.55)
    amber = F.plastic("printer-amber", "#d98a26", 0.40, coat=0.1)
    steel = F.metal("printer-steel", "#b9bcbf", 0.28)
    rubber = F.plastic("printer-rubber", "#111112", 0.85)
    objs = []
    lid = _shell("printer-lid", SEAM + 0.0002, H, case, 0.0003, 0.0022)
    low = _shell("printer-body", FOOT, SEAM - 0.0002, case, 0.0025, 0.0003)
    for o in (lid, low):  # apply the rims before cutting
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
            bpy.ops.object.modifier_apply(modifier="rim")
    # top edge is rounder than the seam edge
    x, y, z = SLOT

    def cutter(w, h, r, depth, cx, cz):
        c = F.slab("cut", F.rounded_outline(w, h, r, 10), depth * 2, dark)
        c.matrix_world = Matrix.Translation((cx, -D / 2 + depth, cz)) @ Matrix.Rotation(1.5707963, 4, "X")
        bpy.context.view_layer.update()
        return c
    lx, lz = 0.0347, H - 0.0290
    for part in (lid, low):
        F.boolean(part, cutter(0.0665, 0.0115, 0.0052, 0.0014, x, z - 0.0005))  # shallow dish round the slot
        F.boolean(part, cutter(0.0590, 0.0044, 0.0010, 0.0160, x, z))           # the slot, 59 mm for 58 mm paper
        F.boolean(part, cutter(0.0162, 0.0345, 0.0030, 0.0042, lx, H - 0.0241))  # latch well
    F.edge_bevel(lid, 0.00035, 40, 2)
    F.edge_bevel(low, 0.00035, 40, 2)
    objs += [lid, low]
    core = F.rbox("printer-core", (W - 0.004, D - 0.036, 0.03), (0, 0.016, SEAM), dark, 0.001)
    objs.append(core)
    objs.append(F.rbox("printer-cutter", (0.0586, 0.0010, 0.0010), (x, y + 0.0045, z + 0.0019), steel, 0.0002))
    objs.append(F.lathe("printer-roller", [(0.0, 0), (0.0021, 0), (0.0021, 0.0586), (0, 0.0586)], rubber, seg=48,
                        loc=(x - 0.0293, y + 0.0085, z - 0.0034), rot=(0, 1.5707963, 0)))
    latch = F.slab("printer-latch", F.rounded_outline(0.0150, 0.0240, 0.0024, 10), 0.0046, amber, 0.0007, 4)
    dent = F.lathe("cut", [(0, -0.0016), (0.0022, -0.0012), (0.0043, -0.0002), (0.0052, 0.0006), (0, 0.0006)], amber, seg=64)
    dent.location = (0, 0.0040, 0.0046)
    bpy.context.view_layer.update()
    F.boolean(latch, dent)
    latch.data.set_sharp_from_angle(angle=0.35)
    latch.modifiers.new("even", "WEIGHTED_NORMAL").keep_sharp = True
    latch.matrix_world = Matrix.Translation((lx, -D / 2 + 0.0040, lz)) @ Matrix.Rotation(1.5707963, 4, "X")
    objs.append(latch)
    objs.append(F.rbox("printer-line", (0.0152, 0.0006, 0.0010), (x, -D / 2 - 0.0000, H - 0.0292), amber, 0.0002))
    # lid: power key near the front right, vents behind it
    objs.append(F.slab("printer-key-gap", F.rounded_outline(0.0128, 0.0106, 0.0020, 8), 0.00005, dark))
    objs[-1].location = (lx, -D / 2 + 0.0125, H)
    key = F.slab("printer-key", F.rounded_outline(0.0118, 0.0096, 0.0016, 8), 0.0006, case, 0.0002)
    key.location = (lx, -D / 2 + 0.0125, H)
    objs.append(key)
    for i in range(9):
        v = F.slab("printer-vent", F.rounded_outline(0.0014, 0.0120, 0.00068, 6), 0.00006, dark)
        v.location = (0.0175 + i * 0.0027, D / 2 - 0.026, H)
        objs.append(v)
    for sx in (-1, 1):
        for sy in (-1, 1):
            objs.append(F.lathe("printer-foot", [(0, 0), (0.0048, 0), (0.0052, 0.0005), (0.0052, 0.004), (0, 0.004)], rubber, seg=32,
                                loc=(sx * 0.040, sy * 0.042, 0)))
    bpy.context.view_layer.update()
    return objs
