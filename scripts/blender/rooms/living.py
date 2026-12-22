"""Living-room pictures: plane radar on a windowsill, touchscreen chess, pocket Muse in a cafe, push-to-talk on a sofa.

    blender -b --factory-startup -P scripts/blender/rooms/living.py -- plane-radar --out DIR [--draft]

Needs the art from living_art.py and the painted boards from models/*.py in the scene cache.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent / "models"))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import room_lib as R  # noqa: E402
import sunton_cyd  # noqa: E402
import waveshare_p4_43  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from room_lib import F  # noqa: E402

MM = 0.001


def paint(name, color, rough=0.45, brush=0.35, axis="X"):
    """Brushed gloss paint over wood: long shallow strokes, a little wear in the sheen."""
    m = F.Mat(name)
    st = (4, 260, 260) if axis == "X" else ((260, 4, 260) if axis == "Y" else (260, 260, 4))
    s = m.noise(m.coord("Object", st), 1.0, 4.0, 0.6)
    big = m.noise(m.coord("Object", 7.0), 1.0, 4.0)
    c = F.lin(color)[:3]
    m.to(m.mix(m.rng(big, 0.3, 0.7, 0, 1), tuple(v * 0.93 for v in c), tuple(min(1, v * 1.04) for v in c)), "Base Color")
    m.to(m.math("ADD", m.dust(rough, 0.18, 30.0), m.rng(s, 0.3, 0.7, -0.05, 0.05)), "Roughness")
    m.to(m.bump(m.math("ADD", s, m.math("MULTIPLY", m.noise(m.coord("Object", 40.0), 1.0, 3.0), 0.6)), brush, 0.0002), "Normal")
    return m


def sky_at(pid, u, strength, seen, tint=None, drop=0.0):
    """R.sky with the panorama column u (0-1 from its left edge) straight ahead (+Y). drop lowers the horizon, degrees."""
    R.sky(pid, strength, 90 - 360 * u, seen, tint)
    for n in bpy.context.scene.world.node_tree.nodes:
        if n.type == "MAPPING":
            n.inputs["Rotation"].default_value[0] = math.radians(drop)


def lowest(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    return min((o.matrix_world @ v.co).z for o in objs for v in o.evaluated_get(dg).data.vertices)


def musb_plug(name, body="#141416", length=0.0195):
    """Micro-USB plug: tip at the origin, cable leaving along +X, wide side of the shell towards +Z. Returns (rig, cable x)."""
    st = F.metal(name + "-shell", "#c4c6c8", 0.24)
    bl = F.plastic(name + "-grip", body, 0.5, grain=5000)
    parts = []

    def along_x(outline, t, x0, mat, bevel):
        o = F.slab(name + "-s", outline, t, mat, bevel)
        o.matrix_world = Matrix.Translation((x0, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        parts.append(o)
    w, h = 0.00685 / 2, 0.0018 / 2
    along_x([(w, h), (-w, h), (-w, -h * 0.1), (-w + 0.0008, -h), (w - 0.0008, -h), (w, -h * 0.1)][::-1], 0.0062, 0, st, 0.0001)
    along_x(F.rounded_outline(0.0106, 0.0072, 0.0020, 8), length, 0.0056, bl, 0.0008)
    x = 0.0056 + length
    prof = [(0.0030, x - 0.0004)]
    for k in range(4):
        a, r = x + k * 0.0022, 0.0028 - k * 0.0002
        prof += [(r, a), (r, a + 0.0013), (r - 0.0006, a + 0.0014), (r - 0.0006, a + 0.0021)]
    prof += [(0.0016, x + 0.0094)]
    s = F.lathe(name + "-relief", prof, bl, seg=48, sharp=40)
    s.rotation_euler = (0, math.radians(90), 0)
    parts.append(s)
    return F.rig(name, parts), x + 0.0088


def cyd(screen, glow, cable):
    """The yellow board lying face up, centred on the origin, with its cable plugged in. Returns (objs, plug exit point)."""
    objs = sunton_cyd.device(R.ART / screen, glow)
    plug, x = musb_plug("cyd-plug", cable)
    # opening of the socket: just past the board edge, on the back
    plug.matrix_world = Matrix.Translation(((sunton_cyd.W + 0.45 - 5.0) * MM, 16.0 * MM, -(1.6 + 1.28) * MM)) @ Matrix.Rotation(math.pi, 4, "X")
    bpy.context.view_layer.update()
    R.subject(objs + list(plug.children))
    top = F.rig("cyd", objs + [plug])
    out = Vector(((sunton_cyd.W + 0.45 - 5.0) * MM + x, 16.0 * MM, -2.88 * MM))
    return top, objs, out


def place(top, matrix):
    top.matrix_world = matrix
    bpy.context.view_layer.update()


def extrude_x(name, prof, w, mat, bevel):
    """A (y, z) outline extruded along X, centred. The part is printed lying on its side, so layers stack along X."""
    o = F.slab(name, prof, w, mat, bevel, 3)
    o.matrix_world = Matrix(((0, 0, 1, -w / 2), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    return o


# ---------------------------------------------------------------- plane radar


def plane_radar():
    white = paint("sill-paint", "#d9d2c3", 0.38)
    frame = paint("frame-paint", "#d6cfc0", 0.4, axis="Z")
    wall = R.surface("reveal", "painted_plaster_wall", 0.5, tint="#d8cdb9", gain=1.0, normal=0.5)
    # sill board, nosing towards the room, resting on the wall below
    F.rbox("sill", (1.9, 0.30, 0.032), (0, 0.0, -0.016), white, 0.007, 5)
    F.rbox("apron", (1.8, 0.02, 0.10), (0, -0.115, -0.082), white, 0.003)
    F.rbox("wall-below", (2.6, 0.2, 0.9), (0, 0.0, -0.482), wall, 0.002)
    # window: outer frame, two casements, putty line, glass
    y = 0.150
    F.rbox("frame-b", (1.9, 0.07, 0.022), (0, y + 0.02, 0.011), white, 0.004)
    x0 = 0.190  # reveal at the right
    F.rbox("frame-r", (0.05, 0.07, 1.3), (x0 - 0.025, y + 0.02, 0.65), frame, 0.004)
    F.rbox("frame-l", (0.05, 0.07, 1.3), (-0.95, y + 0.02, 0.65), frame, 0.004)
    for (a, b) in ((-0.30, x0 - 0.052), (-0.92, -0.304)):
        for xx in (a + 0.024, b - 0.024):
            F.rbox("stile", (0.048, 0.042, 1.2), (xx, y + 0.012, 0.645), frame, 0.005)
        F.rbox("rail", (b - a - 0.096, 0.042, 0.034), ((a + b) / 2, y + 0.012, 0.0400), white, 0.005)
        for s, xx in ((1, a + 0.051), (-1, b - 0.051)):
            F.rbox("bead", (0.008, 0.012, 1.1), (xx, y + 0.004, 0.65), frame, 0.003)
        F.rbox("bead", (b - a - 0.1, 0.012, 0.008), ((a + b) / 2, y + 0.004, 0.0605), white, 0.003)
    F.rbox("reveal", (0.35, 0.30, 1.6), (x0 + 0.175, 0.03, 0.8), wall, 0.006)
    brass = F.metal("latch", "#a98a4e", 0.32)
    F.rbox("latch-plate", (0.018, 0.003, 0.05), (-0.276, y - 0.0105, 0.30), brass, 0.001)
    F.rbox("latch-arm", (0.012, 0.010, 0.095), (-0.276, y - 0.018, 0.335), brass, 0.004)
    # device on its stand
    tilt = 17.0
    top, objs, out = cyd("plane-radar.png", 1.5, "#131315")
    # board lies face up: stand it up (face to -Y), lean back, lower edge in the groove
    m = Matrix.Translation((0, 0, 0)) @ Matrix.Rotation(math.radians(-7), 4, "Z")
    lean = Matrix.Rotation(math.radians(90 - tilt), 4, "X")
    lift = 0.0052
    pose = m @ Matrix.Translation((0, 0, lift)) @ lean @ Matrix.Translation((-0.043, 0, 0))
    place(top, pose)
    black = F.pla("stand", "#17181a", 0.0002, "Z", 0.45)
    t = math.radians(tilt)
    u, v = Vector((math.sin(t), math.cos(t))), Vector((math.cos(t), -math.sin(t)))  # up the board / out of its back
    P0 = Vector((0, lift))
    f0, b0 = -0.0042, 0.0075  # front of the display, back of the tallest part along v
    pt = lambda a, b: tuple(P0 + u * a + v * b)  # noqa: E731
    prof = [(-0.021, 0), (0.040, 0), (0.040, 0.004), pt(0.034, b0 + 0.0042), pt(0.034, b0), pt(0, b0), pt(0, f0), pt(0.0024, f0), pt(0.0024, f0 - 0.0030), (-0.021, 0.0040)]
    st = extrude_x("stand", prof, 0.058, black, 0.0007)
    st.matrix_world = m @ Matrix.Translation((-0.002, 0, 0)) @ st.matrix_world
    R.subject([st])
    # cable: out of the plug, down to the sill, along it and over the front edge
    e = pose @ out
    d = (pose.to_3x3() @ Vector((1, 0, 0))).normalized()
    cab = F.plastic("cable", "#151517", 0.45, grain=3000)
    r = 0.0017
    R.subject([F.tube("cable", [e - d * 0.004, e + d * 0.008, e + d * 0.022 + Vector((0, 0, -0.004)), Vector((e.x + 0.045, e.y - 0.004, r + 0.001)), Vector((e.x + 0.066, e.y - 0.024, r)),
                     Vector((e.x + 0.070, e.y - 0.062, r)), Vector((e.x + 0.052, -0.118, r)), Vector((e.x + 0.046, -0.146, r - 0.0005)), Vector((e.x + 0.044, -0.1535, -0.008)), Vector((e.x + 0.043, -0.154, -0.05)), Vector((e.x + 0.040, -0.150, -0.4))], r, cab, order=4)])
    R.prop("potted_plant_04", (0.118, 0.062, 0), 40, 0.52)
    # dusk outside, one warm lamp in the room
    sky_at("suburban_parking_area", 0.50, 0.32, 0.27, tint="#93aaf0", drop=6.5)
    R.lamp((-0.75, -0.9, 0.75), (0, 0, 0.05), (0.24, 0.24), 13, (1.0, 0.72, 0.44))
    R.lamp((0.9, -1.6, 0.8), (0, 0, 0.1), (1.0, 1.0), 2.0, (1.0, 0.78, 0.55))
    c = pose @ Vector((0.040, 0.025, 0.004))
    R.shoot((-0.034, -0.300, 0.088), (0.012, 0.0, 0.056), 50, 5.6, focus=c, exposure=0.25)


# ---------------------------------------------------------------- chess


def tea(rig, r=0.041, h=0.088):
    m = F.Mat("tea")
    m.set(Base_Color=(0.30, 0.075, 0.012, 1), Roughness=0.03, IOR=1.33, Specular_IOR_Level=0.5)
    for o in rig.children:
        if "coffee" in o.name:
            o.data.materials.clear()
            o.data.materials.append(m.mat)


def chess():
    top_m = R.surface("table", "american_walnut_veneer", 0.6, turn=90, tint="#ffd0a2", sat=1.1, gain=1.45, rough=(0.34, 0.62), normal=0.7, coat=0.06)
    F.rbox("table", (1.7, 0.95, 0.032), (0.1, 0.16, -0.016), top_m, 0.006, 5)
    top, objs, out = cyd("touchscreen-chess.png", 1.25, "#e6e2d8")
    low = min((o.matrix_world @ Vector(c)).z for o in objs for c in o.bound_box)
    pose = Matrix.Rotation(math.radians(-14), 4, "Z") @ Matrix.Translation((-0.043, -0.025, -low + 0.0001))
    place(top, pose)
    e = pose @ out
    d = (pose.to_3x3() @ Vector((1, 0, 0))).normalized()
    r = 0.0017
    cab = F.plastic("cable", "#dcd7cb", 0.5, grain=3000)
    R.subject([F.tube("cable", [e - d * 0.004, e + d * 0.010, e + d * 0.026 + Vector((0, 0, -0.001)), Vector((e.x + 0.055, e.y - 0.004, r)), Vector((e.x + 0.095, e.y + 0.018, r)), Vector((e.x + 0.12, e.y + 0.075, r)),
                     Vector((e.x + 0.17, e.y + 0.14, r)), Vector((e.x + 0.30, e.y + 0.16, r)), Vector((e.x + 0.7, e.y + 0.10, r))], r, cab)])
    # two pieces from a wooden set
    box = R.surface("boxwood", "oak_veneer_01", 0.18, tint="#f3cf93", gain=1.35, rough=(0.25, 0.45), normal=0.25, coat=0.25)
    ebony = R.surface("ebony", "american_walnut_veneer", 0.18, tint="#6a4a3a", gain=0.32, rough=(0.22, 0.42), normal=0.25, coat=0.3)
    for name, loc, turn, m in (("piece_knight_white_01", (0.040, 0.074, 0), 290, box), ("piece_king_black", (0.085, 0.056, 0), 12, ebony)):
        _, ms = R.prop("chess_set", loc, turn, 0.80, keep=(name,))
        for o in ms:
            o.data.materials.clear()
            o.data.materials.append(m.mat)
    mug = F.mug("cup", "#c9c0ae", "#a27a58", h=0.064, r=0.043)
    tea(mug)
    mug.location, mug.rotation_euler = (-0.050, 0.108, 0), (0, 0, math.radians(38))
    room_behind()
    sky_at("lythwood_room", 0.58, 0.22, 0.3)
    dirn = Vector((0.80, -0.42, -0.50)).normalized()
    R.sun(dirn, 7.0, 1.0, (1.0, 0.74, 0.47))
    F.gobo_window(-dirn, 1.6, 0.36, 0.40, panes=(2, 2), bar=0.026, centre=(0.0, 0.035, 0.02))
    R.lamp((-0.9, 0.5, 0.75), (0, 0.02, 0), (0.7, 0.7), 5, (1.0, 0.86, 0.70))
    c = pose @ Vector((0.040, 0.025, 0.0037))
    R.shoot((0.020, -0.222, 0.212), (0.012, 0.030, 0.008), 50, 6.3, focus=c, exposure=0.2)


def room_behind():
    wall = R.surface("wall", "painted_plaster_wall", 1.0, tint="#d9c7a8", normal=0.6)
    F.rbox("wall", (6, 0.1, 2.8), (0, 2.4, 0.65), wall, 0)
    floor = R.surface("floor", "laminate_floor_02", 1.0, tint="#c79a6a", rough=(0.3, 0.6))
    F.rbox("floor", (6, 6, 0.02), (0, 0, -0.76), floor, 0)
    R.prop("dining_chair_02", (0.35, 0.95, -0.75), 170)


# ---------------------------------------------------------------- pocket Muse


def closed_notebook(w=0.205, d=0.140, t=0.016):
    """Cloth-bound notebook lying shut: two boards, a paper block set back from them, an elastic band."""
    cov = F.plastic("nb-cloth", "#2f4a46", 0.8, grain=1500, grain_depth=0.00008)
    pg = F.Mat("nb-pages")
    n = pg.noise(pg.coord("Object", (25, 25, 7000)), 1.0, 2.0)
    pg.to(pg.mix(pg.rng(n, 0.35, 0.65, 0, 1), "#c9bfa6", "#f0e9d8"), "Base Color").set(Roughness=0.9)
    ms = [F.rbox("nb-a", (w, d, 0.0022), (0, 0, 0.0011), cov, 0.0008), F.rbox("nb-b", (w, d, 0.0022), (0, 0, t - 0.0011), cov, 0.0008),
          F.rbox("nb-p", (w - 0.006, d - 0.007, t - 0.0044), (0, 0.0005, t / 2), pg, 0.0003), F.rbox("nb-s", (w, 0.0022, t), (0, d / 2 - 0.0011, t / 2), cov, 0.0009)]
    band = F.plastic("nb-band", "#1c2b29", 0.7)
    ms.append(F.rbox("nb-e", (0.0055, d + 0.0014, t + 0.0012), (w / 2 - 0.016, 0, t / 2), band, 0.0004))
    return F.rig("notebook", ms), ms


def cafe():
    top_m = R.surface("table", "oak_veneer_01", 0.55, turn=90, tint="#ecd2ae", sat=0.55, gain=0.85, rough=(0.34, 0.62), normal=0.7, coat=0.05)
    F.rbox("table", (0.90, 0.62, 0.028), (0, 0.13, -0.014), top_m, 0.005, 5)
    # a book and a closed notebook, stacked; the device leans on their edge
    spin = Matrix.Rotation(math.radians(-12), 4, "Z")
    objs = waveshare_p4_43.device(R.ART / "pocket-muse-phone.png", 1.6)
    top = F.rig("muse", R.subject(objs))
    place(top, Matrix.Rotation(math.radians(-24), 4, "X"))
    lift = Matrix.Translation((0, 0, -lowest(objs) + 0.00005))
    place(top, lift @ top.matrix_world)
    book, bm_ = R.prop("book_encyclopedia_set_01", (0, 0, 0), 0, 1.0, keep=("book01",))
    book.rotation_euler = (0, math.radians(90), math.radians(90))
    bpy.context.view_layer.update()
    pad, pm = closed_notebook()
    z = 0.0
    dg = bpy.context.evaluated_depsgraph_get()
    pts = [o.matrix_world @ v.co for o in objs for v in o.evaluated_get(dg).data.vertices]
    for rig, ms, dx in ((book, bm_, 0.048), (pad, pm, 0.040)):
        lo, hi = F.bounds(ms)
        h = hi.z - lo.z
        back = max(p.y for p in pts if z + h - 0.003 < p.z < z + h + 0.001)
        rig.matrix_world = Matrix.Translation((dx - (lo.x + hi.x) / 2, back + 0.0001 - lo.y, z - lo.z)) @ rig.matrix_world
        z += h
        bpy.context.view_layer.update()
    pose = spin @ top.matrix_world
    for rig in (top, book, pad):
        place(rig, spin @ rig.matrix_world)
    mug = F.mug("cup", "#cfc8ba", "#a27a58", h=0.074, r=0.040)
    for o in mug.children:
        if "coffee" in o.name:
            o.location.z = 0.074 * 0.87
    mug.location, mug.rotation_euler = (-0.118, 0.030, 0), (0, 0, math.radians(215))
    sau = F.lathe("saucer", [(0, 0.0045), (0.026, 0.0045), (0.030, 0.0035), (0.050, 0.0085), (0.068, 0.0135), (0.0695, 0.0128), (0.052, 0.0062), (0.034, 0.0), (0.030, 0.0), (0.029, 0.0012), (0, 0.0012)],
                  F.plastic("saucer", "#cfc8ba", 0.22, coat=0.4), 128)
    sau.location = (-0.118, 0.030, 0)
    sau.scale = (0.92,) * 3
    mug.location.z = 0.0045
    sky_at("comfy_cafe", 0.59, 0.6, 1.15, tint="#ffe6c8", drop=0)
    dirn = Vector((0.78, 0.05, -0.55)).normalized()
    R.sun(dirn, 5.0, 0.9, (1.0, 0.84, 0.64))
    F.gobo_window(-dirn, 1.8, 0.40, 0.42, panes=(2, 2), bar=0.035, centre=(-0.02, 0.05, 0.02))
    R.lamp((-1.0, -0.2, 0.7), (0, 0, 0.05), (0.7, 0.9), 9, (0.92, 0.96, 1.0))
    c = pose @ Vector((0, 0, 0.06))
    R.shoot((-0.006, -0.300, 0.172), (-0.026, 0.02, 0.053), 46, 5.0, focus=c, exposure=0.0)


# ---------------------------------------------------------------- push to talk


SEAM = math.radians(-9)  # where the seam runs over the sofa arm, from its crown towards the seat


def cloth(name, pid, tint, sat=0.2, gain=1.0, bump=0.0006, scale=1.0):
    """A scanned fabric on UVs measured in metres, so the weave follows the upholstery without a seam."""
    import json
    rep = 1000.0 / float(json.loads((R.CACHE / "props" / "sizes.json").read_text())[pid][0]) / scale
    m = F.Mat(name)
    d = R.CACHE / "props" / pid
    v = m.coord("UV", rep)
    hsv = m.node("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value, hsv.inputs["Value"].default_value = sat, gain
    m.link(m.image(d / f"{pid}_diff.jpg", "sRGB", v), hsv.inputs["Color"])
    big = m.noise(m.coord("Object", 9.0), 1.0, 3.0)
    c = m.mix(1.0, hsv.outputs["Color"], tint, "MULTIPLY")
    m.to(m.mix(m.rng(big, 0.3, 0.7, 0.0, 0.16), c, "#6d5c48", "MULTIPLY"), "Base Color")
    m.set(Roughness=0.92, Sheen_Weight=0.35, Sheen_Roughness=0.5)
    nm = m.node("ShaderNodeNormalMap")
    m.link(m.image(d / f"{pid}_nor_gl.jpg", "Non-Color", v), nm.inputs["Color"])
    n = nm.outputs["Normal"]
    if (d / f"{pid}_disp.jpg").exists():
        n = m.bump(m.image(d / f"{pid}_disp.jpg", "Non-Color", v), 1.0, bump, n)
    m.to(n, "Normal")
    return m


def sticks3_ports():
    """What the maker's CAD of the case leaves empty: USB-C socket and white HY2.0-4P connector, placed from M5Stack's
    size drawing (USB-C 2.3 to 5.6 mm, HY2.0 7.0 to 11.7 mm behind the front face, both centred). Device coordinates."""
    steel, black = F.metal("s3-usb", "#c9cbcd", 0.22), F.plastic("s3-tongue", "#0c0c0d", 0.45)
    white, tin = F.plastic("s3-hy", "#ece9e2", 0.38, sss=0.05), F.metal("s3-pin", "#c9c6bd", 0.25)
    y = -0.0028
    shell = F.slab("s3-usb", F.rounded_outline(0.00894, 0.00326, 0.00162, 14), 0.0066, steel, 0.00012)
    hollow = F.slab("s3-cut", F.rounded_outline(0.00834, 0.00266, 0.00132, 14), 0.0060, steel, 0)
    hollow.location.z = -0.0005
    F.boolean(shell, hollow)
    shell.location = (0, y, 0.0002)
    back = F.slab("s3-usb-floor", F.rounded_outline(0.00834, 0.00266, 0.00132, 14), 0.0004, black)
    back.location = (0, y, 0.0056)
    tongue = F.rbox("s3-tongue", (0.0067, 0.0007, 0.0050), (0, y, 0.0033), black, 0.0001)
    y = 0.0026
    body = F.rbox("s3-hy", (0.0109, 0.0047, 0.0078), (0, y, 0.0043), white, 0.00015)
    for size, loc in (((0.0087, 0.0033, 0.0066), (0, y, 0.0031)), ((0.0058, 0.0030, 0.0052), (0, y + 0.0020, 0.0024))):
        F.boolean(body, F.rbox("s3-cut", size, loc, white, 0))
    pins = [F.rbox("s3-pin", (0.0005, 0.0005, 0.0050), (-0.003 + 0.002 * i, y, 0.0040), tin, 0.0001) for i in range(4)]
    for o in [o for o in bpy.data.objects if o.name.startswith("s3-cut")]:
        o.hide_render = True
    return [shell, back, tongue, body] + pins


def remote():
    floor_z = -0.64
    # the arm: a soft roll along X, its near shoulder sloping towards the seat; the device lies on that slope
    fab = cloth("arm", "rough_linen", "#e6d6bb", 0.12, 1.28)
    rad, slope = 0.150, math.radians(34)
    spin = math.radians(-24)
    n0 = Vector((0, -math.sin(slope), math.cos(slope)))
    up = Vector((0, math.cos(slope), math.sin(slope)))
    ctr = Vector((0, -rad * math.sin(slope), rad * math.cos(slope) - rad)) - n0 * 0.0022  # bottom of the dent
    ex = Vector((1, 0, 0)) * math.cos(spin) + up * math.sin(spin)
    ey = n0.cross(ex)
    hw, hl = 0.0115, 0.0235
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    sec = [(-rad, -0.45 + 0.004 * i) for i in range(0, 75)]
    arcn = 620
    sec = [(-rad, -rad - 0.30 + 0.30 * i / 40) for i in range(40)] + [(-rad * math.cos(math.pi * i / arcn), -rad + rad * math.sin(math.pi * i / arcn)) for i in range(arcn + 1)] + \
          [(rad, -rad - 0.30 * i / 20) for i in range(1, 21)]
    xs = [-0.55 + 0.016 * i for i in range(27)] + [-0.115 + 0.00125 * i for i in range(185)] + [0.118 + 0.016 * i for i in range(30)]
    import mathutils
    rows, ln, L = [], [], 0.0
    for i, (y, z) in enumerate(sec):
        if i:
            L += math.hypot(y - sec[i - 1][0], z - sec[i - 1][1])
        ln.append(L)
    for (y, z) in sec:
        row = []
        for x in xs:
            p = Vector((x, y, z))
            nn = Vector((0, y, z + rad)).normalized() if z > -rad else Vector((0, math.copysign(1, y), 0))
            w = mathutils.noise.noise(Vector((x * 9, y * 16, z * 16))) * 0.0022 + mathutils.noise.noise(Vector((x * 34, y * 40, z * 40 + 3))) * 0.0006
            if z > -rad:  # lengthwise seam: a shallow valley with a puffed lip on both sides
                s_ = rad * (math.atan2(y, z + rad) - SEAM)
                w += -0.0019 * math.exp(-(s_ / 0.0011) ** 2) + 0.0007 * math.exp(-((abs(s_) - 0.0045) / 0.0035) ** 2)
                w -= 0.0005 * math.exp(-((s_ + 0.0052) / 0.0007) ** 2) * (0.5 + 0.5 * math.cos(2 * math.pi * x / 0.0042))
            p += nn * w
            q = p - ctr
            a, b, h = q.dot(ex), q.dot(ey), q.dot(n0)
            if h > -0.05:
                da, db = max(0, abs(a) - hw), max(0, abs(b) - hl)
                dist = math.hypot(da, db)
                cap = dist * dist / 0.075
                if dist < 0.05:
                    k = 0.0010
                    t = max(0.0, k - abs(h - cap)) / k
                    p += n0 * (min(h, cap) - t * t * k * 0.25 - h)
            row.append(bm.verts.new(p))
        rows.append(row)
    for i in range(len(sec) - 1):
        for j in range(len(xs) - 1):
            f = bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
            for lp, (u, v) in zip(f.loops, ((xs[j], ln[i]), (xs[j + 1], ln[i]), (xs[j + 1], ln[i + 1]), (xs[j], ln[i + 1]))):
                lp[uv].uv = (u, v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    arm = F.mesh_obj("arm", bm, fab, smooth=True, sharp=80)
    thread = F.plastic("thread", "#cdbd9f", 0.7)
    rs = rad + 0.0006 + 0.0002
    t = SEAM - 0.0052 / rad
    bm = bmesh.new()
    for i in range(int(0.236 / 0.0042)):  # topstitching beside the seam
        x = -0.114 + 0.0042 * i
        w = mathutils.noise.noise(Vector((x * 9, rad * math.sin(t) * 16, (rad * math.cos(t) - rad) * 16))) * 0.0022
        o = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=1.0)
        mt = Matrix.Translation((x, (rs + w) * math.sin(t), (rs + w) * math.cos(t) - rad)) @ Matrix.Diagonal((0.00155, 0.00034, 0.00034, 1))
        bmesh.ops.transform(bm, matrix=mt, verts=o["verts"])
    F.mesh_obj("welt", bm, thread, smooth=True)
    parts = [o for o in bpy.data.objects if o.name.startswith(("arm", "welt"))]
    # device: lying on its back, top edge up the slope
    rig, dev = R.device("m5stack-sticks3", R.ART / "push-to-talk-remote.png", 1.3)
    ports = R.subject(sticks3_ports())
    for o in dev:  # the case is mid-dark grey with a fine matte grain, not black
        for sl in o.material_slots:
            if sl.material and sl.material.name.startswith("sticks3-shell"):
                sl.material = F.plastic("sticks3-grey", "#303033", 0.56, grain=5200, grain_depth=0.00002).mat
    lo, hi = F.bounds(dev)
    lie = Matrix.Translation((0, -hi.y, -(lo.z + hi.z) / 2))  # back at y = 0, centred
    flat = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))  # -Y -> +Z, +Z -> +Y
    seat = Matrix(((ex.x, ey.x, n0.x, ctr.x), (ex.y, ey.y, n0.y, ctr.y), (ex.z, ey.z, n0.z, ctr.z), (0, 0, 0, 1)))
    pose = seat @ flat @ lie
    rig.matrix_world = pose @ rig.matrix_world
    for o in ports:
        o.matrix_world = pose @ o.matrix_world
    bpy.context.view_layer.update()
    turn = Matrix.Translation((0, 0, 0)) @ Matrix.Rotation(math.radians(10), 4, "Z")
    hold = F.rig("sofa", parts + [rig] + ports)
    place(hold, turn)
    # the room behind
    wall = R.surface("wall", "painted_plaster_wall", 1.0, tint="#e6d8bf", normal=0.5)
    F.rbox("wall", (7, 0.1, 2.8), (0, 3.05, floor_z + 1.4), wall, 0)
    F.rbox("skirting", (7, 0.018, 0.11), (0, 2.991, floor_z + 0.055), paint("skirting", "#e6dfd0", 0.4), 0.004)
    F.rbox("floor", (7, 7, 0.02), (0, 0, floor_z - 0.01), R.surface("floor", "laminate_floor_02", 1.0, turn=90, tint="#d8a874", rough=(0.3, 0.6)), 0)
    F.rbox("rug", (2.3, 1.5, 0.012), (-0.2, 1.75, floor_z + 0.006), R.surface("rug", "curly_teddy_natural", 1.6, tint="#d9c9ae", disp=0.004), 0.005)
    shelf, _ = R.prop("wooden_display_shelves_01", (0.28, 2.79, floor_z), 90)
    R.prop("modern_arm_chair_01", (-0.80, 1.95, floor_z + 0.012), 38)
    R.prop("potted_plant_02", (1.13, 2.45, floor_z), 30, 0.95)
    import random
    rnd = random.Random(4)
    for lvl, x, ks in ((0.415, -0.35, range(1, 9)), (0.80, 0.0, range(8, 17)), (0.80, 0.355, range(3, 8)), (1.185, -0.35, range(10, 18)), (1.185, 0.36, range(1, 7)), (0.415, 0.36, range(11, 19))):
        _, ms = R.prop("book_encyclopedia_set_01", (0.28 + x, 2.76, floor_z + lvl), 0, 1.0, keep=[f"book{k:02d}" for k in ks])
        hue = rnd.choice(("#b8c4c0", "#d8b48c", "#c9988a", "#a8b08c", "#e0d6c4"))
        for o in ms:
            for sl in o.material_slots:
                mat = sl.material.copy()
                sl.material = mat
                nt = mat.node_tree
                pb = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
                if pb.inputs["Base Color"].links:
                    src = pb.inputs["Base Color"].links[0].from_socket
                    mx = nt.nodes.new("ShaderNodeMix")
                    mx.data_type, mx.blend_type = "RGBA", "MULTIPLY"
                    mx.inputs["Factor"].default_value = 1.0
                    nt.links.new(src, mx.inputs[6])
                    mx.inputs[7].default_value = F.lin(hue)
                    nt.links.new(mx.outputs[2], pb.inputs["Base Color"])
    R.sky("lythwood_room", 0.5, 0, seen=0.5)
    dirn = Vector((0.78, 0.30, -0.55)).normalized()
    R.sun(dirn, 6.5, 0.8, (1.0, 0.80, 0.56))
    F.gobo_window(-dirn, 3.0, 1.5, 1.5, panes=(3, 3), bar=0.05, centre=(0.0, 1.5, -0.3), margin=0.5)
    R.lamp((-1.6, 0.6, 1.2), (0, 0.6, -0.2), (1.2, 1.2), 26, (1.0, 0.93, 0.84))
    R.lamp((-0.35, -0.35, 0.55), (0, 0, 0), (0.25, 0.25), 1.6, (1.0, 0.94, 0.86))
    c = hold.matrix_world @ (ctr + n0 * 0.014)
    R.shoot((0.010, c.y - 0.176, c.z + 0.054), (0.003, c.y, c.z + 0.0155), 45, 14, focus=c, exposure=0.1)


# ---------------------------------------------------------------- device close-ups, for checking against photographs


def studio(c, h, tilt=0):
    F.rbox("ground", (2, 2, 0.02), (0, 0, -0.012), F.plastic("ground", "#6d747c", 0.7), 0)
    R.sky("lythwood_room", 0.5, 0, seen=0.2)
    R.lamp((-0.3, -0.2, 0.5), (0, 0, 0), (0.4, 0.4), 6)


def check_cyd():
    top, objs, out = cyd("plane-radar.png", 1.2, "#131315")
    low = min((o.matrix_world @ Vector(c)).z for o in objs for c in o.bound_box)
    place(top, Matrix.Translation((-0.043, -0.025, -low)))
    studio(0, 0)
    R.shoot((0.0, -0.10, 0.24), (0, 0, 0), 60, 11)


def check_cyd_back():
    top, objs, out = cyd("plane-radar.png", 1.2, "#131315")
    place(top, Matrix.Rotation(math.pi, 4, "Y") @ Matrix.Translation((-0.043, -0.025, -0.0045)))
    studio(0, 0)
    R.shoot((0.0, -0.10, 0.24), (0, 0, 0), 60, 11)


def check_ws():
    objs = waveshare_p4_43.device(R.ART / "pocket-muse-phone.png", 1.2)
    studio(0, 0)
    a = F.rig("a", objs)
    a.rotation_euler = (0, 0, math.radians(150))
    a.location = (0, 0, 0)
    R.shoot((0.0, -0.34, 0.16), (0, 0, 0.055), 60, 11)


SCENES = {"plane-radar": plane_radar, "touchscreen-chess": chess, "pocket-muse-phone": cafe, "push-to-talk-remote": remote,
          "check-cyd": check_cyd, "check-cyd-back": check_cyd_back, "check-ws": check_ws}

if __name__ == "__main__":
    R.main(SCENES)
