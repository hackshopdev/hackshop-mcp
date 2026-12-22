"""The voice-assistant robot guide's eight pictures, with the real parts.

    blender -b --factory-startup -P voice_guide.py -- poster|detail|tray|speaker|board|ports|level|print-plinth --out DIR --width N

The board is Seeed's CAD (R.device). The case is Seeed's acrylic kit for the reSpeaker Lite (110991984) round their enclosed
4 ohm 5 W speaker (114993346), measured on the assembly drawing and the kit's photos:
https://files.seeedstudio.com/products/110991984/Assembly%20instructions%20for%20Acrylic%20Enclosure.pdf
The base is the guide's own plinth.stl (put it at CACHE/room-art/plinth.stl). Paint first: python3 voice_guide_art.py CACHE/room-art
Units below are millimetres; the guide's front is -Y.
"""

import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE)]
import room_lib as R  # noqa: E402
from room_lib import F, V, link  # noqa: E402

MM = .001
W, D = 91.1, 42.4  # the case
SCREWS = [(sx * 34, sy * 12) for sx in (-1, 1) for sy in (-1, 1)]
HOLES = [(-19.3, -14.4), (38.5, 14.5)]  # the board's two real mounting holes
PROPS = [(-25.7, 14.5), (38.5, -14.4)]  # two more studs that only hold it level
DECK, PLATE, SEAT = 66, 77, 87  # top of the case, of the small plate, of the studs
BOARD = 88.5  # the microphone face


def mm(*a):
    return tuple(v * MM for v in a)


def ring(r, n=96, cx=0, cy=0):
    return [((cx + r * math.cos(a)) * MM, (cy + r * math.sin(a)) * MM) for a in np.linspace(0, math.tau, n, endpoint=False)]


def outline(w, h, r, cx=0, cy=0, n=8):
    return [(x + cx * MM, y + cy * MM) for x, y in F.rounded_outline(w * MM, h * MM, r * MM, n)]


def plate(name, w, h, t, z, mat, r=1.5, holes=(), bevel=.25):
    """A flat laser-cut panel, z = its underside, with holes given as outlines."""
    o = F.slab(name, outline(w, h, r), t * MM, mat)
    o.location.z = z * MM
    for k in holes:
        c = F.slab("cut", k, (t + 4) * MM, mat)
        c.location.z = (z - 2) * MM
        bpy.context.view_layer.update()
        F.boolean(o, c)
    F.edge_bevel(o, bevel * MM, 40, 3)
    return o


def upright(o, turn):
    """Stand a flat panel up: its top side faces -Y, then turn about Z."""
    o.data.transform(Matrix.Translation((0, 0, o.location.z)))
    o.location = (0, 0, 0)
    o.data.transform(Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "X"))
    return o


def screw(x, y, z, r=2.7, h=1.7, up=1, slot=1.0):
    """Phillips pan head."""
    st = F.metal("screw", "#c9cbcd", .24)
    o = F.lathe("screw", [(0, 0), (r * MM, 0), (r * MM, .35 * h * MM), (r * .86 * MM, .78 * h * MM), (r * .5 * MM, h * MM), (0, h * MM)], st, seg=48)
    for a in (0, 90):
        c = F.rbox("cross", mm(r * 1.05, r * .24, 1.0), (0, 0, h * MM), st, bevel=0)
        c.rotation_euler.z = math.radians(a + 25)
        bpy.context.view_layer.update()
        F.boolean(o, c)
    if up < 0:
        o.rotation_euler.x = math.pi
    o.location = mm(x, y, z)
    return o


def speaker_unit(black):
    """The enclosed speaker behind the front panel: rubber roll, cone, glossy dome. Faces -Y."""
    rub = F.plastic("surround", "#131416", .42)
    cone = F.plastic("cone", "#1a1b1d", .55, grain=3000, grain_depth=.00005)
    dome = F.plastic("dome", "#0b0c0d", .12)
    p = lambda *a: [(r * MM, z * MM) for r, z in a]
    roll = [(14.6 + 2.6 * math.cos(t), -1.3 + 2.0 * math.sin(t)) for t in np.linspace(0, math.pi, 24)]
    a = F.lathe("roll", p((17.8, 0), (17.6, -.9), (17.2, -1.3), *roll, (11.8, -1.5)), rub)
    b = F.lathe("cone", p((11.9, -1.45), (11.4, -1.8), (9.0, -3.9), (8.8, -3.4), (8.2, -3.3), (7.7, -3.9)), cone)
    g = F.lathe("glue", p((7.9, -3.8), (7.6, -3.2), (7.2, -3.3), (7.0, -3.8)), dome)
    c = F.lathe("cap", p(*[(7.1 * math.cos(t), -3.8 + 3.3 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 24)]), dome)
    box = F.slab("speaker-box", outline(50, 50, 3), 24 * MM, black)
    box.location.z = -24 * MM
    cut = F.slab("cut", ring(17.8), 20 * MM, black)
    cut.location.z = -10 * MM
    bpy.context.view_layer.update()
    F.boolean(box, cut)
    F.edge_bevel(box, .5 * MM, 40, 3)
    box.data.transform(Matrix.Translation(box.location))
    box.location = (0, 0, 0)
    parts = [a, b, g, c, box]
    for o in parts:
        o.data.transform(Matrix.Rotation(math.radians(90), 4, "X"))
        o.location = mm(0, -14.4, 30.8)
    return parts


def case(z0):
    """The acrylic case with its speaker, feet, top deck, foam, small plate and nylon studs. z0 = underside of the bottom deck."""
    ac = F.plastic("acrylic", "#131518", .34, var=.06, grain=1500, grain_depth=.000004)
    line = F.plastic("joint", "#050506", .8)
    brass = F.metal("brass", "#c9a05a", .28)
    foam = F.plastic("foam", "#121212", .95, grain=5000, grain_depth=.0002)
    nylon = F.plastic("nylon", "#17181a", .42)
    ob = []
    out_ = outline(6.6, 8.4, .8, -36.8, 0)  # the speaker lead's way out
    ob.append(plate("deck-low", W, D, 3, 0, ac))
    ob.append(plate("deck-top", W, D, 3, 63, ac, holes=[out_]))
    for z, s in ((66, 1), (0, -1)):  # where the uprights' tabs come through flush with the decks
        for cx, cy, w, h in [(sx * 19.2, sy * 17.6, 16.6, 3) for sx in (-1, 1) for sy in (-1, 1)] + [(sx * 42.2, sy * 10.5, 3, 9) for sx in (-1, 1) for sy in (-1, 1)]:
            g = F.slab("joint", outline(w + .35, h + .35, .2, cx, cy, 3), .02 * MM, line)
            t = F.slab("tab", outline(w, h, .2, cx, cy, 3), .03 * MM, ac)
            for o in (g, t):
                o.location.z = (z - (0 if s > 0 else .03)) * MM
            ob += [g, t]
    rows = [-29 + 58 - 12.6 - 8.05 * i for i in range(5)]
    slots = lambda xs, w: [outline(w, 2.7, 1.3, x, y, 8) for x in xs for y in rows]
    for t, hole, off in ((2.6, 20.2, D / 2 - .3), (2.6, 19.8, D / 2 - 3.0)):
        f = upright(plate("front", W - .4 if off > 20 else W - 9, 58, t, 0, ac, 1.0, [ring(hole, 128, 0, -2.2)]), 0)
        f.location = mm(0, -off + t, 33)
        ob.append(f)
    b = upright(plate("back", W - .4, 58, 2.6, 0, ac, 1.0, slots((-27.7, 0, 27.5), 13.6)), 180)
    b.location = mm(0, D / 2 - .3 - 2.6, 33)
    ob.append(b)
    for s in (-1, 1):
        # front edge of the side panel at the back of the front one; two columns of short slots
        dpt = D - .6 - 5.4
        o = upright(plate("side", dpt, 58, 2.6, 0, ac, .6, slots((-5.8 * s, 7.2 * s) if s > 0 else (5.8, -7.2), 7.4)), 90 * s)
        o.location = mm(s * (W / 2 - .4 - 2.6), 0, 33)
        ob.append(o)
    ob.append(F.rbox("baffle", mm(W - 12, .6, 57), mm(0, D / 2 - 7, 33), line, bevel=0))
    ob += [F.lathe("stud", [(0, 3 * MM), (2.5 * MM, 3 * MM), (2.5 * MM, 63 * MM), (0, 63 * MM)], brass, seg=6, loc=mm(x, y + 0, 0)) for x, y in SCREWS]
    sp = speaker_unit(ac)
    ob += sp
    for x, y in SCREWS:
        ob += [screw(x, y, DECK), screw(x, y, 0, up=-1)]
    clear = F.Mat("silicone")
    clear.set(Base_Color=(.93, .94, .95, 1), Roughness=.12, Transmission_Weight=1.0, IOR=1.41)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p = [(5 * math.cos(t) * MM, -3 * math.sin(t) * MM) for t in np.linspace(math.pi / 2, 0, 20)]
            ob.append(F.lathe("foot", p + [(0, 0)], clear, seg=64, loc=mm(sx * 26.4, sy * 11, 0)))
    for s in (-1, 1):
        ob.append(F.rbox("foam", mm(11.6, 26, 8), mm(s * 19.5, 0, DECK + 4), foam, bevel=.4 * MM))
    ob.append(plate("small-plate", 83, 34, 3, 74, ac, 1.5, [outline(7.4, 13, .8, -37.0, 1.5)]))
    for x, y in HOLES + PROPS:
        ob.append(F.lathe("nylon-stud", [(0, PLATE * MM), (1.9 * MM, PLATE * MM), (2.25 * MM, (PLATE + .3) * MM), (2.25 * MM, (SEAT - .3) * MM), (1.9 * MM, SEAT * MM), (.95 * MM, SEAT * MM),
                                         (.95 * MM, (SEAT - 4) * MM), (0, (SEAT - 4) * MM)], nylon, seg=6, loc=mm(x, y, 0)))
        ob.append(screw(x, y, 74, 1.8, 1.2, -1))
    r = F.rig("case", ob, mm(0, 0, z0))
    return r, ob


def speaker_lead(z0, tip, loose):
    """Red and black lead from the case to the white two-way plug. tip = middle of the plug's open end."""
    wh = F.plastic("jst-plug", "#ecebe6", .45)
    out = []
    n = Vector((0, 0, 1)) if not loose else Vector(loose).normalized()
    q = n.to_track_quat("Z", "Y")
    a = F.rbox("plug", mm(4.6, 5.8, 6.2), (0, 0, -3.1 * MM), wh, bevel=.3 * MM)
    b = F.rbox("plug-key", mm(5.4, 3.0, 2.0), (0, 0, -4.4 * MM), wh, bevel=.25 * MM)
    rig = F.rig("plug", [a, b], mm(*tip))
    rig.rotation_mode = "QUATERNION"
    rig.rotation_quaternion = q
    bpy.context.view_layer.update()
    for s, col in ((-1, "#c8281f"), (1, "#141416")):
        ins = F.plastic("lead", col, .36)
        e = [rig.matrix_world @ Vector(mm(0, s * 1.0, -d)) for d in (4.5, 8.0, 11.0)]
        h = [Vector(mm(-36.8 + .1 * s, s * .85, z0 + z)) for z in (52, 62, 68)]
        if loose:
            mid = [Vector(mm(-36.9, .2 + s * .85, z0 + 77)), Vector(mm(-39.5, 0 + s * .85, z0 + 87)), Vector(mm(-47, -1.2 + s * .85, z0 + 92)), Vector(mm(-56, -2.6 + s * .8, z0 + 89.5))]
        else:
            mid = [Vector(mm(-37.2 - s * .3, .3 + s * 1.2, z0 + 71.2))]
        out.append(F.tube("lead", h + mid + e[::-1], .62 * MM, ins, res=20, ring=6))
    return [a, b] + out


def board(z0):
    """Seeed's CAD turned over the way the kit holds it: microphones up, XIAO and sockets below."""
    rig, objs = R.device("seeed-respeaker-lite-xiao-esp32s3")
    bpy.context.view_layer.update()
    by = {o.name.split(".")[0]: o for o in objs}
    name = lambda n: next(o for o in objs if o.name == n or o.name.startswith(n + "_") or o.name.startswith(n + "."))

    def paint(o, m):
        for s in o.material_slots:
            s.material = m.mat
    cream = F.plastic("jst", "#e8dfcb", .45)
    tin = F.metal("tin", "#c4c6c8", .28)
    paint(name("v416"), cream)
    for n in ("v412", "v413", "v414", "v415"):
        paint(name(n), tin)
    frame, tan = F.metal("key-frame", "#cfd0cf", .32), F.metal("key-top", "#d2ae7c", .42)
    for n in ("v460", "v468"):
        o = name(n)
        paint(o, frame)
        o.data.materials.append(tan.mat)
        lo = min((o.matrix_world @ v.co).z for v in o.data.vertices)
        for p in o.data.polygons:
            if (o.matrix_world @ p.center).z < lo + 1.05 * MM:
                p.material_index = len(o.data.materials) - 1
    led = F.plastic("led-body", "#e9e7df", .35)
    for n in ("v464", "v467"):
        paint(name(n), led)
    lo, hi = F.bounds([name("v484")])
    parts = []
    # what the CAD cannot show: the printed microphone side, the bare laminate edge, the sound holes
    face = F.Mat("mic-side")
    c = face.image(R.ART / "mic-side.png", "sRGB", ext="EXTEND")
    g = face.image(R.ART / "mic-side-gold.png", "Non-Color", ext="EXTEND")
    h = face.image(R.ART / "mic-side-height.png", "Non-Color", ext="EXTEND")
    face.to(c, "Base Color").to(g, "Metallic").to(face.math("ADD", face.dust(.36, .10, 60.0), face.math("MULTIPLY", g, -.06)), "Roughness")
    face.to(face.bump(h, .6, .00003), "Normal")
    # drawn in the assembled frame (x right, y back, seen from above), then mirrored into the CAD's own frame
    skin = F.slab("mic-skin", outline(82, 34, 1.0), .03 * MM, face)
    for x, y in HOLES:
        k = F.slab("cut", ring(1.25, 40, x, y), 2 * MM, face)
        k.location.z = -1 * MM
        bpy.context.view_layer.update()
        F.boolean(skin, k)
    for p in skin.data.polygons:
        p.use_smooth = False
    uv = skin.data.uv_layers.new(name="UVMap")
    for lp in skin.data.loops:
        co = skin.data.vertices[lp.vertex_index].co
        uv.data[lp.index].uv = (co.x / MM / 82 + .5, co.y / MM / 34 + .5)
    lam = F.plastic("laminate", "#a39a5c", .6, grain=2500, grain_depth=.00003)
    band = F.slab("laminate", outline(82.08, 34.08, 1.04), 1.44 * MM, lam)
    k = F.slab("cut", outline(81.9, 33.9, .95), 9 * MM, lam)
    k.location.z = -4 * MM
    bpy.context.view_layer.update()
    F.boolean(band, k)
    band.location.z = -1.47 * MM
    gold, void = F.metal("port", "#d9b05c", .3), F.plastic("void", "#050505", .9)
    for x in (-35.5, 35.5):
        parts += [F.lathe("mic-port", [(0, 0), (.55 * MM, 0), (.55 * MM, .03 * MM), (0, .03 * MM)], gold, seg=32, loc=mm(x, .95, 1.31)),
                  F.lathe("mic-hole", [(0, 0), (.27 * MM, 0), (.27 * MM, .05 * MM), (0, .05 * MM)], void, seg=24, loc=mm(x, .95, 1.31))]
    parts += [skin, band]
    top = F.rig("mic-side", parts, mm(0, 0, z0 + BOARD))
    # microphone side up: half a turn about Y, which also puts the XIAO on the right
    rig.rotation_euler = (0, math.pi, 0)
    rig.location = (0, 0, 0)
    bpy.context.view_layer.update()
    lo, hi = F.bounds([name("v484")])
    rig.location = Vector(mm(0, 0, z0 + BOARD)) - Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z))
    for x, y in HOLES:
        screw(x, y, z0 + BOARD + .03, 1.8, 1.2)
    bpy.context.view_layer.update()
    return rig, top


def antenna(z0):
    """The kit's flexible aerial lying on the small plate, its lead clipped to the XIAO."""
    film = F.plastic("aerial", "#17181a", .38)
    coax = F.plastic("coax", "#131315", .4)
    tin = F.metal("solder", "#c8cacc", .25)
    z = z0 + PLATE
    f = F.slab("aerial", outline(37, 8, .6, 0, 0), .16 * MM, film)
    f.location, f.rotation_euler.z = mm(-2, -9.5, z), math.radians(2)
    d = F.lathe("solder", [(1.0 * MM, 0), (.8 * MM, .4 * MM), (0, .55 * MM)], tin, seg=24, loc=mm(-2, -9.5, z + .16))
    F.tube("coax", [mm(-2, -9.5, z + .7), mm(3, -9.0, z + .8), mm(12, -11.5, z + .7), mm(22, -13.0, z + 1.2), mm(29, -10.5, z + 3.0), mm(28, -6.6, z + 5.2), mm(24, -5.9, z + 5.7), mm(21.8, -5.9, z + 5.75)],
           .57 * MM, coax, res=20, ring=6)
    e = F.lathe("coax-plug", [(0, 0), (1.35 * MM, 0), (1.35 * MM, 1.0 * MM), (0, 1.0 * MM)], F.metal("ufl", "#cfae68", .3), seg=32, loc=mm(21.8, -5.9, z + 5.35))
    return [f, d, e]


def plinth():
    """The guide's own STL, printed in orange PLA: layer lines round the sides, raster lines on the flats."""
    bpy.ops.wm.stl_import(filepath=str(R.ART / "plinth.stl"), global_scale=MM)
    o = bpy.context.selected_objects[0]
    o.data.transform(Matrix.Rotation(math.radians(-45), 4, "Z") @ o.matrix_world)
    o.matrix_world = Matrix.Rotation(math.radians(45), 4, "Z")
    o.data.materials.clear()
    side, flat = F.pla("pla-side", "#e2520f", .0002, "Z", .44), F.pla("pla-flat", "#e2520f", .00042, "X", .40)
    o.data.materials.append(side.mat)
    o.data.materials.append(flat.mat)
    for p in o.data.polygons:
        p.material_index = 1 if abs(p.normal.z) > .7 else 0
        p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(30))
    F.edge_bevel(o, .25 * MM, 40, 2)
    return o


# ---------------------------------------------------------------- light, table and views


def studio(expo=0.0):
    """A pale matte table by a window."""
    R.sky("lythwood_room", .75, 205, tint="#f0f3ff")
    d = V(.60, .42, -.68)
    R.sun(d, 2.9, 3.0, (1.0, .97, .92))
    F.gobo_window(-d.normalized(), 1.6, .95, .85, (2, 2), .035, (.0, .02, .03))
    R.lamp((-.55, -.35, .75), (0, 0, .04), (.7, .5), 5.0, (.93, .96, 1.0))
    R.lamp((.55, .5, .45), (0, 0, .05), (.4, .5), 2.4, (1.0, .98, .95))
    t = F.Mat("table")
    v = t.coord("Object")
    t.to(t.mix(t.rng(t.noise(v, 9.0, 5.0), .3, .7, 0, 1), "#cbccca", "#d6d6d3"), "Base Color")
    t.to(t.dust(.62, .16, 12.0), "Roughness")
    t.to(t.bump(t.noise(v, 1500.0, 4.0), .3, .00006), "Normal")
    F.rbox("table", (3, 3, .03), (0, 0, -.015), t, bevel=.002)
    F.rbox("wall", (3, .03, 1.6), (0, .95, .8), t, bevel=.002)
    return expo


def view(focus, direction, width, fstop=16, lens=90, expo=0.0, near=None):
    """The guide's old orthographic framing taken with a long lens: `width` mm across at the focus."""
    f = V(*focus) * MM
    n = V(*direction).normalized()
    R.shoot(f + n * (width * MM * lens / 36.0), f, lens, fstop, V(*(near or focus)) * MM, expo)
    return 16 / 9


Z0 = 7.0  # case on its feet on the plinth's 4 mm floor


def built(z0=Z0, base=True):
    if base:
        plinth()
    case(z0)
    speaker_lead(z0, (-37.4, 0, z0 + BOARD - 5.2), None)
    antenna(z0)
    return board(z0)


def desk():
    R.sky("lythwood_room", .60, 200, tint="#eef2ff")
    d = V(.70, .20, -.62)
    R.sun(d, 5.0, 1.6, (1.0, .90, .78))
    F.gobo_window(-d.normalized(), 1.5, .62, .55, (2, 2), .035, (.0, .04, .05))
    R.lamp((-.5, -.5, .6), (0, 0, .04), (.6, .5), 3.6, (.93, .96, 1.0))
    R.lamp((.6, .5, .5), (0, 0, .05), (.4, .5), 2.0, (1.0, .94, .86))
    m = R.surface("oak", "oak_veneer_01", 1.0, 0, sat=.80, gain=.92, rough=(.28, .75), coat=.08)
    F.rbox("desk", (2.4, 1.6, .03), (0, .2, -.015), m, bevel=.002)
    # a closed notebook and an orange pencil, as in the guide's first picture
    cover = F.plastic("cover", "#23282d", .62, grain=1400, grain_depth=.00006)
    page = F.Mat("pages")
    n = page.noise(page.coord("Object", (20, 20, 9000)), 1.0, 2.0)
    page.to(page.mix(page.rng(n, .35, .65, 0, 1), "#b9b09a", "#efe8d8"), "Base Color").set(Roughness=.9)
    nb = [F.rbox("cover", mm(124, 180, 1.6), mm(0, 0, .8), cover, bevel=.6 * MM), F.rbox("pages", mm(120, 176, 10), mm(-1, 0, 6.6), page, bevel=.2 * MM),
          F.rbox("cover", mm(124, 180, 1.6), mm(0, 0, 12.4), cover, bevel=.6 * MM), F.rbox("spine", mm(1.8, 180, 13), mm(61.4, 0, 6.6), cover, bevel=.8 * MM)]
    F.rig("notebook", nb, mm(163, 88, 0), (0, 0, math.radians(-16)))
    pc = F.pencil("pencil", .150, colour="#d9651f")
    pc.location, pc.rotation_euler = mm(113, 36, 13.2 + 3.6), (0, 0, math.radians(58))


def poster():
    desk()
    built()
    return view((4, 4, 44), (55, -122, 60), 246, 13, 85, -.12, (0, -21, 60))


def detail():
    desk()
    built()
    return view((0, 0, 73), (50, -118, 72), 140, 13, 90, -.05, (2, -17, 88))


def tray():
    studio()
    plinth()
    return view((0, 0, 4), (20, -110, 167), 187, 16)


def print_plinth():
    studio()
    plinth()
    return view((0, 0, 4), (57, -100, 80), 178, 16)


def speaker():
    studio()
    case(3.0)
    speaker_lead(3.0, (-62, -3.5, 73), (-.30, -.08, -1))
    return view((-7, 0, 50), (-50, -115, 9), 218, 16, near=(-20, -18, 45))


def top():
    studio()
    built()
    return view((0, 0, 92), (17, -40, 103), 125, 16, near=(0, -4, 95))


def ports():
    studio()
    built()
    return view((0, 0, 65), (-120, 54, 66), 186, 16, near=(-38, 6, 80))


def level():
    studio()
    built()
    return view((0, 0, 47), (26, -115, 19), 215, 16, near=(0, -20, 55))


SCENES = {"poster": poster, "detail": detail, "tray": tray, "print-plinth": print_plinth, "speaker": speaker, "board": top, "ports": ports, "level": level}

if __name__ == "__main__":
    R.main(SCENES)
