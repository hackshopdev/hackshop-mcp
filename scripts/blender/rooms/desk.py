"""Desk and workbench pictures: agent-status-board, desk-buddy, room-air-sensor, body-camera. See room_lib.py.

    python3 scripts/blender/rooms/desk_art.py CACHE/room-art/desk
    blender -b --factory-startup -P scripts/blender/rooms/desk.py -- agent-status-board --out DIR [--draft]

Desk tops are at z = 0 and the device stands near the origin.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import room_lib as R  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from models import desk_common, m5stack_cores3, sensecap_indicator, sensecap_watcher, ulanzi_tc001  # noqa: E402

F = R.F
ART = R.ART / "desk"


# ---------------------------------------------------------------- the room


def outside(pid, strength, turn=0.0, loc=(0, 3, 1.5), size=(9, 6), rot=(90, 0, 0)):
    """What the window looks onto: a panorama at infinity on a big card, seen by the camera and by reflections only."""
    m = F.Mat("outside")
    nt = m.nt
    geo, inv, mp, env = m.node("ShaderNodeNewGeometry"), m.node("ShaderNodeVectorMath", operation="SCALE"), m.node("ShaderNodeMapping"), m.node("ShaderNodeTexEnvironment")
    inv.inputs["Scale"].default_value = -1.0
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(turn))
    env.image = bpy.data.images.load(str(R.CACHE / "props" / pid / f"{pid}.hdr"))
    em = m.node("ShaderNodeEmission")
    em.inputs["Strength"].default_value = strength
    m.link(geo.outputs["Incoming"], inv.inputs[0])
    lift = m.node("ShaderNodeVectorMath", operation="ADD")  # look at the trees, not at the ground under the window
    lift.inputs[1].default_value = (0, 0, 0.16)
    m.link(inv.outputs[0], lift.inputs[0])
    m.link(lift.outputs[0], mp.inputs["Vector"])
    m.link(mp.outputs["Vector"], env.inputs["Vector"])
    m.link(env.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    o = F.rbox("outside", (size[0], size[1], 0.001), loc, m, bevel=0, rot=[math.radians(a) for a in rot])
    o.visible_shadow = o.visible_diffuse = False
    return o


def painted(name, colour, rough=0.45):
    m = F.plastic(name, colour, rough, grain=900.0, grain_depth=0.00004)
    return m


def wall(name, x0, x1, z0, z1, y, mat, hole=None, t=0.16):
    """Wall in the XZ plane, room side at y, with an optional window hole (x0, x1, z0, z1)."""
    out = []

    def b(a, c, d, e):
        if c > a and e > d:
            out.append(F.rbox(name, (c - a, t, e - d), ((a + c) / 2, y + t / 2, (d + e) / 2), mat, bevel=0))
    if not hole:
        b(x0, x1, z0, z1)
    else:
        a, c, d, e = hole
        b(x0, a, z0, z1)
        b(c, x1, z0, z1)
        b(a, c, z0, d)
        b(a, c, e, z1)
    return out


def window(hole, y, mat, cols=2, rows=2, sill=0.10, t=0.16):
    """Timber casement in the hole: lining, sash rails, glazing bars, sill and architrave."""
    x0, x1, z0, z1 = hole
    w, h, cx, cz = x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2
    b = []

    def bar(sx, sy, sz, x, yy, z, bev=0.004):
        b.append(F.rbox("window", (sx, sy, sz), (x, yy, z), mat, bevel=bev))
    fy = y + t * 0.62
    for s in (-1, 1):
        bar(0.055, 0.06, h, cx + s * (w / 2 - 0.0275), fy, cz)
        bar(w - 0.11, 0.06, 0.06, cx, fy, cz + s * (h / 2 - 0.03))
    for i in range(1, cols):
        bar(0.075 if cols == 2 else 0.028, 0.05, h - 0.12, x0 + w * i / cols, fy, cz)
    for j in range(1, rows):
        bar(w - 0.11, 0.032, 0.024, cx, fy, z0 + h * j / rows)
    bar(w + 0.16, sill + t * 0.5, 0.030, cx, y + t * 0.25 - sill / 2, z0 - 0.015, 0.006)
    for s in (-1, 1):
        bar(0.07, 0.018, h + 0.07, cx + s * (w / 2 + 0.035), y - 0.009, cz + 0.035)
    bar(w + 0.14, 0.020, 0.075, cx, y - 0.010, z1 + 0.0375)
    return b


def desk(name, w, d, t, mat, loc=(0, 0), bevel=0.003):
    o = F.rbox(name, (w, d, t), (loc[0], loc[1], -t / 2), mat, bevel=bevel, seg=5)
    return o


def curtain(name, x0, x1, y, z0, z1, colour="#efece4", folds=9, depth=0.028, seed=1):
    """Linen drop with uneven folds, letting light through."""
    m = F.Mat(name)
    v = m.coord("Object", (1500, 1500, 1500))
    weave = m.noise(v, 1.0, 2.0)
    m.set(Base_Color=F.lin(colour), Roughness=0.9, Sheen_Weight=0.2, Transmission_Weight=0.0)
    m.to(m.bump(weave, 0.25, 0.0002), "Normal")
    tr = m.node("ShaderNodeBsdfTranslucent")
    tr.inputs["Color"].default_value = F.lin(colour)
    mix = m.node("ShaderNodeMixShader")
    mix.inputs[0].default_value = 0.45
    m.link(m.bsdf.outputs[0], mix.inputs[1])
    m.link(tr.outputs[0], mix.inputs[2])
    m.link(mix.outputs[0], m.nt.nodes["Material Output"].inputs["Surface"])
    rnd = random.Random(seed)
    ph = [rnd.uniform(0, 6.28) for _ in range(4)]
    bm = bmesh.new()
    nx, nz = 220, 40
    rows = []
    for j in range(nz + 1):
        g = j / nz  # 0 at the hem
        row = []
        for i in range(nx + 1):
            u = i / nx
            a = 2 * math.pi * folds * (u + 0.018 * math.sin(3.1 * u * 6.28 + ph[0]) + 0.006 * (1 - g) * math.sin(5 * u * 6.28 + ph[1]))
            k = depth * (0.75 + 0.35 * math.sin(2 * u * 6.28 + ph[2])) * (1.1 - 0.3 * g)
            row.append(bm.verts.new((x0 + (x1 - x0) * u + 0.3 * k * math.sin(2 * a), y + k * math.sin(a), z0 + (z1 - z0) * g)))
        rows.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    return F.mesh_obj(name, bm, m, smooth=True, sharp=180)


# ---------------------------------------------------------------- props


def keyboard(loc, turn=0.0):
    """Slim white 75 % keyboard: tray, sculpted low caps, grey legends. No brand."""
    tray = F.metal("kb-tray", "#d4d5d6", 0.38, blast=0.2)
    cap = F.plastic("kb-cap", "#eeeeec", 0.46, grain=5000.0, grain_depth=0.000008)
    ink = F.plastic("kb-ink", "#3b3c40", 0.6)
    p, parts = 0.0190, []
    rows = [[("esc", 1)] + [(f"F{i}", 1) for i in range(1, 13)] + [("del", 1)] + [("", 1)],
            [(c, 1) for c in "`1234567890-="] + [("delete", 2)],
            [("tab", 1.5)] + [(c, 1) for c in "QWERTYUIOP[]"] + [("\\", 1.5)],
            [("caps", 1.75)] + [(c, 1) for c in "ASDFGHJKL;'"] + [("return", 2.25)],
            [("shift", 2.25)] + [(c, 1) for c in "ZXCVBNM,./"] + [("shift", 1.75), ("\u2191", 1)],
            [("ctrl", 1.25), ("alt", 1.25), ("cmd", 1.25), ("", 6.25), ("cmd", 1), ("fn", 1), ("\u2190", 1), ("\u2193", 1), ("\u2192", 1)]]
    W, D = 15 * p, 6 * p
    parts.append(F.rbox("kb-tray", (W + 0.010, D + 0.010, 0.0065), (0, 0, 0.00325), tray, bevel=0.0028, seg=4))
    rnd = random.Random(3)
    font = bpy.data.fonts.load("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf") if Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf").exists() else None
    for j, row in enumerate(rows):
        x, y = -W / 2, D / 2 - (j + 0.5) * p
        for label, u in row:
            cx, sx = x + u * p / 2, u * p - 0.0024
            z = 0.0088 + rnd.uniform(-0.00006, 0.00006)
            parts.append(F.rbox("kb-key", (sx, p - 0.0024, 0.0040), (cx, y, z), cap, bevel=0.0011, seg=3))
            if label:
                cu = bpy.data.curves.new("kb-legend", "FONT")
                cu.body, cu.align_x, cu.align_y = label, "CENTER", "CENTER"
                if font:
                    cu.font = font
                cu.materials.append(ink.mat)
                o = F.link(bpy.data.objects.new("kb-legend", cu))
                o.location = (cx, y, z + 0.00204)
                o.scale = (0.0072 if len(label) == 1 else 0.0042,) * 3
                parts.append(o)
            x += u * p
    r = F.rig("keyboard", parts, loc, (math.radians(3.0), 0, math.radians(turn)))
    r.location.z = loc[2] + 0.0035
    foot = F.plastic("kb-foot", "#3a3b3d", 0.8)
    for s in (-1, 1):
        for e, h in ((-1, 0.0016), (1, 0.0065)):
            q = F.rbox("kb-foot", (0.030, 0.008, h + 0.001), (s * W * 0.42, e * D * 0.42, -h / 2), foot, bevel=0.0004)
            q.parent = r
    return r


def monitor(loc, art, w=0.62, clear=0.12, glow=1.0, turn=0.0):
    """27 inch monitor: thin bezel, chin, tilting neck and flat foot."""
    black = F.plastic("mon-black", "#1b1c1e", 0.5, grain=2500.0, grain_depth=0.00003)
    h = w * 9 / 16
    parts = [F.rbox("mon-case", (w + 0.016, 0.022, h + 0.026), (0, 0.012, clear + h / 2 + 0.013 - 0.004), black, bevel=0.003),
             F.rbox("mon-back", (w * 0.62, 0.035, h * 0.6), (0, 0.036, clear + h * 0.48), black, bevel=0.012),
             desk_common.panel("mon-screen", w, h, desk_common.lit("mon-screen", art, glow, 0.28, 0.06), 0, 0.0009, clear + 0.0155 + h / 2),
             F.rbox("mon-neck", (0.055, 0.016, clear + 0.17), (0, 0.075, (clear + 0.17) / 2), black, bevel=0.005),
             F.rbox("mon-foot", (0.235, 0.185, 0.009), (0, 0.060, 0.0055), black, bevel=0.0035)]
    return F.rig("monitor", parts, loc, (0, 0, math.radians(turn)))


def book(size, colour, loc, turn=0.0, band="#efe6d2"):
    """Cloth-bound hardback lying flat, spine towards -Y. size: width (along the spine), depth, thickness."""
    w, d, t = size
    cloth = F.Mat("cloth")
    v = cloth.coord("Object", 1.0)
    warp = cloth.noise(cloth.coord("Object", (2600, 260, 2600)), 1.0, 2.0)
    weft = cloth.noise(cloth.coord("Object", (260, 2600, 2600)), 1.0, 2.0)
    tex = cloth.math("ADD", warp, weft)
    c = F.lin(colour)[:3]
    fade = cloth.rng(cloth.noise(v, 9.0, 4.0), 0.3, 0.7, 0.0, 1.0)
    cloth.to(cloth.mix(cloth.rng(tex, 0.8, 1.2, 0, 1), cloth.mix(fade, tuple(x * 0.72 for x in c), tuple(x * 0.85 for x in c)),
                       cloth.mix(fade, tuple(x * 1.0 for x in c), tuple(min(1, x * 1.15) for x in c))), "Base Color")
    cloth.to(cloth.bump(tex, 0.5, 0.0002), "Normal").set(Roughness=0.82, Sheen_Weight=0.15)
    paper = F.Mat("pages")
    en = paper.noise(paper.coord("Object", (25, 25, 7000)), 1.0, 2.0)
    paper.to(paper.mix(paper.rng(en, 0.35, 0.65, 0, 1), "#c3b89e", "#efe7d4"), "Base Color").set(Roughness=0.9)
    paper.to(paper.bump(en, 0.5, 0.0001), "Normal")
    b = 0.0026
    parts = [F.rbox("pages", (w - 0.008, d - 0.009, t - 2 * b + 0.0002), (0, 0.0015, t / 2), paper, bevel=0.0004)]
    for z in (b / 2, t - b / 2):
        parts.append(F.rbox("board", (w, d - 0.007, b), (0, 0.0035, z), cloth, bevel=0.0007))
    prof = [(-(d / 2) + 0.0072, 0.0)]  # rounded spine
    n = 16
    bm = bmesh.new()
    ends = []
    for x in (-w / 2, w / 2):
        o_ = [bm.verts.new((x, -d / 2 + 0.0072 - 0.0072 * math.sin(math.pi * i / n) ** 0.7, t * i / n)) for i in range(n + 1)]
        i_ = [bm.verts.new((x, -d / 2 + 0.0094 - 0.0068 * math.sin(math.pi * i / n) ** 0.7, 0.0022 + (t - 0.0044) * i / n)) for i in range(n + 1)]
        ends.append((o_, i_))
    (ao, ai), (bo, bi) = ends
    for i in range(n):
        bm.faces.new((ao[i], bo[i], bo[i + 1], ao[i + 1]))
        bm.faces.new((ai[i + 1], bi[i + 1], bi[i], ai[i]))
        bm.faces.new((ao[i + 1], ai[i + 1], ai[i], ao[i]))
        bm.faces.new((bo[i], bi[i], bi[i + 1], bo[i + 1]))
    for a, c_ in ((0, 0), (n, n)):
        bm.faces.new((ao[a], ai[a], bi[a], bo[a]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    parts.append(F.mesh_obj("spine", bm, cloth, smooth=True, sharp=50))
    hb = F.plastic("headband", band, 0.8)
    for s in (-1, 1):
        parts.append(F.rbox("headband", (0.0012, 0.004, t - 2 * b), (s * (w / 2 - 0.0042), -d / 2 + 0.0085, t / 2), hb, bevel=0.0003))
    return F.rig("book", parts, loc, (0, 0, math.radians(turn)))


def cable(name, pts, r=0.0017, colour="#1b1c1e"):
    return F.tube(name, pts, r, F.plastic(name, colour, 0.55, grain=3000.0))


def plug(rig, port, colour="#1b1c1e"):
    """USB-C plug seated in a rear port: `port` is the mouth in the device's own frame. Returns (parts, start, direction) of the cable."""
    r, x = F.usbc_plug("plug", colour, length=0.017, ribs=4)
    r.parent = rig
    r.location, r.rotation_euler = (port[0], port[1] - 0.0063, port[2]), (0, 0, math.radians(90))
    bpy.context.view_layer.update()
    m = r.matrix_world
    a = m @ Vector((x, 0, 0))
    return list(r.children), a, (m @ Vector((x + 0.01, 0, 0)) - a).normalized()


# ---------------------------------------------------------------- pictures


V = R.V
WALL = dict(sat=0.30, gain=1.55, normal=0.35)


def agent_status_board():
    oak = R.surface("desk-oak", "oak_veneer_01", 0.62, 90, sat=0.88, gain=1.0, rough=(0.34, 0.62), normal=0.5, coat=0.12)
    desk("desk", 1.9, 0.90, 0.028, oak, (0.05, 0.10))
    plaster = R.surface("wall", "painted_plaster_wall", 1.0, tint="#fbf4e8", **WALL)
    y = 0.60
    hole = (-1.25, -0.16, 0.055, 1.25)
    wall("wall", -2.6, 2.4, -0.76, 2.0, y, plaster, hole)
    window(hole, y, painted("frame", "#ece9e1"), 2, 2, sill=0.035)
    outside("suburban_garden", 2.6, 200, (-1.0, 3.2, 0.9))

    rig, parts = ulanzi_tc001.build(ART / "tc001-front.png", ART / "tc001-base.png", glow=2.4)
    rig.rotation_euler = (0, 0, math.radians(8))
    pl, p, d = plug(rig, (0, ulanzi_tc001.D, 0.0052))
    lead = cable("clock-cable", [p, p + d * 0.012, p + d * 0.035 + V(0.002, 0, -0.0030), (0.02, 0.135, 0.0018), (0.10, 0.20, 0.0018), (0.12, 0.36, 0.0018), (0.09, 0.50, 0.0018), (0.09, 0.553, 0.0010), (0.09, 0.560, -0.03), (0.09, 0.56, -0.2)])
    R.subject(parts + pl + [lead])
    keyboard((0.012, -0.150, 0), 2.5)
    monitor((0.175, 0.255, 0), ART / "editor.png", 0.60, 0.135, 0.9, -5)
    R.prop("potted_plant_04", (-0.215, 0.235, 0), 40, 0.62)
    m = F.mug("mug", "#8fa09a", h=0.090)
    m.location, m.rotation_euler = (0.232, 0.120, 0), (0, 0, math.radians(-35))

    R.sky("lythwood_room", 0.50, 40)
    R.sun((0.62, -0.52, -0.42), 5.0, 1.0, (1.0, 0.82, 0.64))
    R.lamp((-0.8, 0.45, 0.85), (0, 0, 0.05), (0.9, 1.1), 14, (0.92, 0.96, 1.0))
    R.lamp((0.7, -1.5, 1.3), (0, 0, 0.05), (1.2, 0.9), 10, (1.0, 0.95, 0.89))
    R.shoot((0.050, -0.520, 0.210), (0.004, 0.0, 0.057), 42, 4.0, (0, -0.002, 0.036), 0.05)


def desk_buddy():
    oak = R.surface("desk-oak", "oak_veneer_01", 0.5, 12, sat=0.86, gain=1.02, rough=(0.36, 0.62), normal=0.5, coat=0.10)
    desk("desk", 1.5, 0.80, 0.028, oak, (0.05, 0.07))
    plaster = R.surface("wall", "painted_plaster_wall", 1.0, tint="#fbf5ea", **WALL)
    y = 0.50
    hole = (-0.52, 0.12, 0.032, 1.25)
    wall("wall", -2.2, 2.0, -0.76, 1.9, y, plaster, hole)
    window(hole, y, painted("frame", "#efede7"), 2, 2, sill=0.030)
    outside("suburban_garden", 2.6, 200, (-0.4, 3.2, 0.9))

    rig, parts = m5stack_cores3.build(R.CACHE, ART / "buddy.png", ART, glow=1.8)
    rig.rotation_euler = (0, 0, math.radians(20))
    R.subject(parts)
    keyboard((-0.235, 0.140, 0), 14)
    m = F.mug("mug", "#c9c3b4", h=0.086)
    m.location, m.rotation_euler = (0.104, 0.200, 0), (0, 0, math.radians(-20))
    n = F.notebook("notebook", 0.105, 0.148, 0.009)
    n.location, n.rotation_euler = (0.166, 0.048, 0), (0, 0, math.radians(-24))
    pen = F.pencil("pencil", 0.150, 0.0034)
    pen.location, pen.rotation_euler = (0.052, -0.058, 0.0036), (0, 0, math.radians(24))

    R.sky("small_empty_house", 0.55, 120, tint=(0.84, 0.96, 1.2))
    R.sun((0.40, -0.72, -0.50), 4.8, 1.0, (1.0, 0.84, 0.66))
    R.lamp((-0.35, 0.44, 0.7), (0, 0, 0.03), (0.6, 1.0), 8, (0.92, 0.96, 1.0))
    R.lamp((-0.6, -1.1, 0.9), (0, 0, 0.03), (0.9, 0.7), 6, (1.0, 0.95, 0.89))
    R.shoot((-0.020, -0.222, 0.104), (0.008, 0.012, 0.044), 45, 9.0, (0, -0.001, 0.027), 0.05)


def room_air_sensor():
    pale = R.surface("desk-pale", "oak_veneer_03", 1.0, 90, sat=0.95, gain=0.86, tint="#fff0da", rough=(0.36, 0.64), normal=0.5, coat=0.08)
    desk("desk", 1.7, 0.80, 0.030, pale, (0.05, 0.14))
    plaster = R.surface("wall", "painted_plaster_wall", 1.0, tint="#fbf7ee", **WALL)
    y = 0.58
    hole = (-0.62, 0.20, 0.050, 1.35)
    wall("wall", -2.2, 2.2, -0.76, 1.9, y, plaster, hole)
    window(hole, y, painted("frame", "#f0eee8"), 2, 2, sill=0.030)
    outside("suburban_garden", 2.6, 200, (-0.4, 3.2, 0.9))
    curtain("curtain", 0.13, 0.42, y - 0.080, 0.006, 1.50, folds=8, depth=0.022)

    rig, parts = sensecap_indicator.build(R.CACHE, ART / "indicator.png", glow=1.8)
    # it rests on two lines: the front shell's lower edge and the foot of the stand
    a, b, lean = max(desk_common.support(parts), key=lambda s: math.dist(s[0], s[1]))
    rig.rotation_euler = (math.radians(-lean), 0, 0)
    turn = F.link(bpy.data.objects.new("turn", None))
    rig.parent = turn
    turn.rotation_euler = (0, 0, math.radians(16))
    turn.location.z -= desk_common.lowest(parts)
    pl, p, d = plug(rig, (0, 0.0124, -0.0220), "#e9e8e4")
    lead = cable("air-cable", [p, p + d * 0.014, p + d * 0.032 + V(0.004, 0, -0.002), (0.050, 0.100, 0.0021), (0.100, 0.150, 0.0021), (0.092, 0.25, 0.0021), (0.0, 0.42, 0.0021), (-0.02, 0.535, 0.0021), (-0.02, 0.549, 0.0), (-0.02, 0.550, -0.2)],
                 0.0019, "#e9e8e4")
    R.subject(parts + pl + [lead])
    z = 0.0
    for size, col, dx, t in (((0.205, 0.145, 0.026), "#5b8a86", 0.0, 24), ((0.196, 0.138, 0.024), "#d9a24b", 0.006, 19), ((0.188, 0.130, 0.021), "#cf8274", -0.004, 28)):
        book(size, col, (-0.184 + dx, 0.095, z), t)
        z += size[2] + 0.0002
    R.prop("potted_plant_02", (0.168, 0.190, 0), 200, 0.30)

    R.sky("small_empty_house", 0.60, 120, tint=(0.80, 0.94, 1.25))
    R.sun((0.42, -0.70, -0.52), 4.4, 1.0, (1.0, 0.86, 0.70))
    R.lamp((-0.35, 0.50, 0.7), (0, 0, 0.05), (0.7, 1.0), 9, (0.92, 0.96, 1.0))
    R.lamp((-0.5, -1.2, 1.0), (0, 0, 0.05), (1.0, 0.8), 11, (0.97, 0.98, 1.0))
    R.shoot((-0.010, -0.345, 0.140), (0.002, 0.0, 0.062), 47, 6.3, (0, -0.004, 0.048), 0.05)


def printing(ms, k):
    """Lower the Kobra 3's gantry from its parked height until the nozzle touches a half-finished part, and add that part. k: metres per model unit."""
    lo = lambda o: min((o.matrix_world @ v.co).z for v in o.data.vertices)
    name = lambda o: o.name.split(".")[0]
    bed = max((o.matrix_world @ v.co).z for o in ms if name(o) == "ko-pei" for v in o.data.vertices)
    noz = next(o for o in ms if name(o) == "ko-nozzle")
    pts = [noz.matrix_world @ v.co for v in noz.data.vertices]
    tip, nx, ny = min(p.z for p in pts), sum(p.x for p in pts) / len(pts), sum(p.y for p in pts) / len(pts)
    high = 0.024 / k
    dz = bed + high - tip
    gantry = ("ko-x-", "ko-head", "ko-hub", "ko-nozzle", "ko-hotend", "ko-end", "ko-z-plate", "ko-roller", "ko-louvre", "ko-stripe", "ko-line", "ko-name", "ko-wiper", "ko-clip", "ko-cutter", "ko-usb-c")
    for o in ms:
        n = name(o)
        zs = lo(o)
        if n.startswith(gantry) or (n in ("ko-knurl", "screw", "socket") and zs > 0.022):
            t = lambda p: 1.0
        elif n in ("ko-tube", "ko-tie"):  # loose tubes: still at the filament box, fully lowered at the head
            t = lambda p: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, (p.x + 0.010) / 0.028)))
        elif n == "ko-lead":
            t = lambda p: min(1, max(0, (p.z - 0.003) / 0.024))
        else:
            continue
        o.data = o.data.copy()
        inv = o.matrix_world.inverted()
        for v in o.data.vertices:
            p = o.matrix_world @ v.co
            p.z += dz * t(p)
            v.co = inv @ p
    # a small open box, part way up: walls 2.4 mm, the nozzle on its rim
    w, d, wall_ = 0.042 / k, 0.030 / k, 0.0024 / k
    pla = F.pla("print-orange", "#ee6a1f", layer=0.0002, axis="Z")
    outer = F.slab("print", F.rounded_outline(w, d, 0.006 / k, 10), high, pla, 0.0)
    cut = F.slab("cut", F.rounded_outline(w - 2 * wall_, d - 2 * wall_, 0.004 / k, 10), high, pla)
    cut.location.z = 0.002 / k
    F.boolean(outer, cut)
    outer.location = (nx, ny + d / 2 - wall_ / 2, bed)
    return outer, Vector((nx, ny, bed + high))


def body_camera():
    bench = R.surface("bench", "wood_table_worn", 0.8, 0, sat=0.66, gain=1.9, tint="#ffeccb", rough=(0.4, 0.75), normal=0.8)
    desk("bench", 2.4, 1.05, 0.045, bench, (-0.2, 0.22), 0.004)
    plaster = R.surface("wall", "painted_plaster_wall", 1.0, tint="#f6efe2", **WALL)
    y = 0.78
    hole = (-0.12, 0.95, 0.060, 1.35)
    wall("wall", -2.4, 2.4, -0.80, 2.0, y, plaster, hole)
    window(hole, y, painted("frame", "#e9e6de"), 2, 2, sill=0.030)
    outside("suburban_garden", 2.6, 200, (0.8, 3.2, 0.9))

    k = 880 / 80  # the library's printer is shrunk to 80 mm; back to life size
    pr, ms = R.device("anycubic-kobra-3")
    R.SUBJECT.clear()
    for o in [o for o in ms if o.name.startswith(("ko-tab", "kobra-screen"))]:  # its touch screen is a loose unit on a lead: kept out of the picture
        ms.remove(o)
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.update()
    part, tip = printing(ms, k)
    part.parent = pr
    turn = -3.0
    pr.scale = (k, k, k)
    pr.rotation_euler = (0, 0, math.radians(turn))
    want = V(-0.206, 0.006, 0)
    at = Matrix.Rotation(math.radians(turn), 3, "Z") @ (tip * k)
    pr.location = (want.x - at.x, want.y - at.y, 0)
    bpy.context.view_layer.update()
    print("[desk] print at", [round(v, 3) for v in pr.matrix_world @ tip])

    rig, dev, plate = sensecap_watcher.build(R.CACHE, ART / "watcher.png", 1.8)
    R.subject(dev + plate)
    print("[desk] watcher lowest point above the bench, mm", round(desk_common.lowest(dev) * 1000, 2))
    rig.rotation_euler = (0, 0, math.radians(-36))
    bpy.context.view_layer.update()
    lens = rig.matrix_world @ V(-0.0239, -0.0172 - 0.0242, 0.055)
    face = rig.matrix_world.to_3x3() @ (Matrix.Rotation(math.radians(-30), 3, "X") @ V(0, -1, 0))
    print("[desk] print is", round(math.degrees(face.angle((pr.matrix_world @ tip) - lens)), 1), "deg off the camera's axis (field of view 120)")
    P = [o.matrix_world @ v.co for o in ms for v in o.data.vertices]
    near = min(math.hypot(p.x, p.y) for p in P if p.z < 0.09)
    print("[desk] nearest printer point to the watcher's middle, mm", round(near * 1000))

    R.prop("combination_wrench", (0.13, 0.30, 0), 25)
    R.prop("metal_toolbox", (0.36, 0.58, 0), -12, 0.7)

    R.sky("small_workshop", 0.6, 60, tint=(1.12, 1.0, 0.96))
    R.sun((-0.45, -0.70, -0.50), 3.9, 1.0, (1.0, 0.84, 0.66))
    R.lamp((0.5, 0.68, 0.9), (0.0, 0, 0.05), (0.8, 1.0), 12, (0.92, 0.96, 1.0))
    R.lamp((0.5, -1.2, 1.0), (0, 0, 0.05), (1.0, 0.8), 15, (1.0, 0.97, 0.93))
    c = V(0.0, -0.265, 0.112)
    yaw, pit = math.radians(17.5), math.radians(9.5)
    R.shoot(c, c + V(-math.sin(yaw) * math.cos(pit), math.cos(yaw) * math.cos(pit), -math.sin(pit)), 36, 8.0, (0, -0.01, 0.045), 0.05)


SCENES = {"agent-status-board": agent_status_board, "desk-buddy": desk_buddy, "room-air-sensor": room_air_sensor, "body-camera": body_camera}

if __name__ == "__main__":
    R.main(SCENES)
