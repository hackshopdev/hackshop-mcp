"""reSpeaker voice node concept film (6 s loop, 144 frames at 24 fps).

    blender -b --factory-startup -P scripts/blender/films/node.py -- --out DIR --frames 1-144

The kit is the one in the voice assistant guide's pictures (rooms/voice_guide.py): Seeed's board CAD with the
XIAO underneath, in the acrylic case measured from Seeed's enclosure drawing. It needs the same cache as those
pictures: devices/seeed-respeaker-lite-xiao-esp32s3.blend (rooms/export_devices.sh) and room-art/mic-side*.png
(rooms/voice_guide_art.py). The parts leave and return in the order of that drawing: foam, small plate, antenna,
board, two screws, then the USB cable into the XIAO.
"""

import argparse
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "rooms")]
import bpy  # noqa: E402
import film_lib as F  # noqa: E402
import voice_guide as G  # noqa: E402
from film_lib import V, ramp  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

FRAMES, FPS, SECS = 144, 24, 6.0
EXPOSURE = 0.75
MINT = (0.33, 0.86, 0.62)
MM = 0.001

p = argparse.ArgumentParser()
p.add_argument("--no-blur", action="store_true")
F.add_args(p)
args = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.frame_start, sc.frame_end = 1, FRAMES

# ------------------------------------------------------------------ the kit, on its own feet
Z0 = 2.9  # underside of the case, mm
steel = F.metal("steel", "#c9cbcc", 0.24, 0.12)
brass = F.metal("spare", "#1b1c1e", 0.42, 0.10)  # the kit's M2 studs are black


def made(build, *a):
    """Run a builder and return the objects it added."""
    before = set(bpy.data.objects)
    build(*a)
    return [o for o in bpy.data.objects if o not in before]


def base(o):
    return o.name.split(".")[0]


_, case = G.case(Z0)
plate = [o for o in case if base(o) in ("small-plate", "nylon-stud") or (base(o) == "screw" and abs(o.location.z / MM - 74) < 1.5)]
PLATE = F.rig("plate-rig", plate, (0, 0, Z0 * MM))  # G.case() keeps its feet height on its own rig
FOAM = F.rig("foam-rig", [o for o in case if base(o) == "foam"], (0, 0, Z0 * MM))
strip = made(G.antenna, Z0)
for o in [o for o in strip if base(o) == "coax"]:
    bpy.data.objects.remove(o, do_unlink=True)
strip = [o for o in bpy.data.objects if base(o) in ("aerial", "solder", "coax-plug")]
ANT = F.rig("antenna", [o for o in strip if base(o) != "coax-plug"])
got = made(G.board, Z0)
SCREWS = F.rig("screws", [o for o in got if base(o) == "screw" and o.parent is None])
BOARD = F.rig("board-rig", [o for o in got if o.parent is None and o.parent is not SCREWS and base(o) != "screw"] + [o for o in strip if base(o) == "coax-plug"])
bpy.context.view_layer.update()
led = F.Mat("led-lit")
led.set(Base_Color=(0.9, 0.9, 0.9, 1), Emission_Color=MINT + (1,), Roughness=0.3)
rgb = next(o for o in got if o.name.startswith("v464"))
rgb.data = rgb.data.copy()
for slot in rgb.material_slots:
    slot.material = led.mat
lo, hi = F.bounds([rgb])
glow = F.link(bpy.data.objects.new("glow", bpy.data.lights.new("glow", "POINT")))
glow.data.color, glow.data.shadow_soft_size = MINT, 0.0012
glow.visible_camera = glow.visible_transmission = glow.visible_glossy = False
glow.location = ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z + 0.0025)
glow.parent = BOARD
# the XIAO's USB-C shell in Seeed's CAD: out of the right end, under the board
lo, hi = F.bounds([next(o for o in got if o.name.startswith("v19_CHAMFER"))])
USB = V(hi.x, (lo.y + hi.y) / 2, lo.z + 1.62 * MM)

# speaker lead and its two-way plug, straight up through the slots
white = F.plastic("jst-plug", "#ecebe6", 0.45)
JPLUG = F.rig("plug", [F.rbox("plug", G.mm(4.6, 5.8, 6.2), (0, 0, -3.1 * MM), white, bevel=0.3 * MM),
                       F.rbox("plug-key", G.mm(5.4, 3.0, 2.0), (0, 0, -4.4 * MM), white, bevel=0.25 * MM)])
wires = [(sgn, F.tube("lead", [(0, 0, 0)] * 7, 0.62 * MM, F.plastic("lead", col, 0.36), res=20)) for sgn, col in ((-1, "#c8281f"), (1, "#141416"))]
coax = F.tube("coax", [(0, 0, 0)] * 8, 0.57 * MM, F.plastic("coax", "#131315", 0.4), res=20)
uplug, xc = F.usbc_plug("usb", "#55585d", length=0.0175, ribs=5)
cable = F.tube("cable", [(0, 0, 0)] * 11, 0.002, F.plastic("tpe", "#2a2b2f", 0.5, grain=2600, grain_depth=0.00006), res=20)


def screw(name, r, mat, head=0.0012, shaft=0.004, turn=0.0):
    """Pan head Phillips screw, head up, seat at z = 0."""
    prof = [(0, -shaft), (r * 0.42, -shaft)]
    n = int(shaft / 0.0004)
    for k in range(n):
        z = -shaft + k * 0.0004
        prof += [(r * 0.42, z), (r * 0.54, z + 0.0002)]
    prof += [(r * 0.5, 0), (r * 0.98, 0)] + [(r * math.cos(a), head * 0.35 + head * 0.65 * math.sin(a)) for a in [i * math.pi / 2 / 8 for i in range(9)]]
    o = F.lathe(name, prof, mat, 48, sharp=40)
    for a in (0, 90):
        c = F.rbox("c", (r * 1.15, r * 0.26, head * 1.2), (0, 0, head * 0.98), None, bevel=0)
        c.rotation_euler = (0, 0, math.radians(a) + turn)
        bpy.context.view_layer.update()
        F.boolean(o, c)
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(40))
    return o


def standoff(name, h=0.010, af=0.0045, male=0.0):
    r = af / math.sqrt(3)
    o = F.lathe(name, [(0.0011, 0.0006), (0.0013, 0.0), (r * 0.93, 0.0), (r, 0.0003), (r, h - 0.0003), (r * 0.93, h), (0.0013, h), (0.0011, h - 0.0006), (0.0011, 0.0006)], brass, 6, sharp=20)
    F.edge_bevel(o, 0.00012, 25, 2)
    out = [o]
    inner = [(0.00112, 0.0004), (0.00112, h - 0.0004)]
    out.append(F.lathe(name + "-bore", inner, F.plastic("bore", "#2a1f0c", 0.6), 24))
    if male:
        prof = [(0.0011, h - 0.0002)]
        k = 0.0
        while k < male:
            prof += [(0.00105, h + k), (0.00125, h + k + 0.000225)]
            k += 0.00045
        prof += [(0.0009, h + male + 0.0003), (0, h + male + 0.0003)]
        out.append(F.lathe(name + "-male", prof, brass, 32, sharp=50))
    return F.rig(name, out)


# ------------------------------------------------------------------ bench, wall, props
bench = F.wood("bench", "plywood", "4k", "4k", 0.46, rot=math.radians(22), loc=(0.23, 0.11, 0), gain=1.75, sat=0.86, rough=(0.34, 0.75),
               pores=0.10, scratches=0.22, normal=0.6)
F.rbox("bench", (2.6, 1.6, 0.040), (0, -0.42, -0.020), bench, bevel=0.0022, seg=4)
wallm = F.Mat("wall")
v = wallm.coord("Object", 1.0)
wallm.to(wallm.mix(wallm.noise(v, 3.0, 4.0), "#c6c3bd", "#d3d0ca"), "Base Color").set(Roughness=0.9)
wall = F.rbox("wall", (4.0, 0.1, 3.0), (0, 0.62, 0.2), wallm, bevel=0)
wall.visible_shadow = False  # the sun comes in through a window beside it

for x, y, a, male in ((-0.074, -0.048, 25, 0.005), (-0.058, -0.066, 68, 0.005)):
    s = standoff("spare", 0.010, 0.0045, male)
    s.rotation_euler = (math.radians(90), math.radians(0), math.radians(a))
    s.location = (x, y, 0.00225)
for x, y, a, tilt in ((-0.040, -0.074, 200, 74), (-0.092, -0.066, 330, 74)):
    s = screw("spare-screw", 0.0021, steel, 0.0014, 0.007, a)
    s.rotation_euler = (math.radians(90 + 14), 0, math.radians(a))
    s.location = (x, y, 0.0019)
# a loose coil of hook-up wire
wirem = F.plastic("hookup", "#8d5a45", 0.4)
pts = []
turns = 4.6
for i in range(int(turns * 18)):
    a = 2 * math.pi * i / 18
    k = i / 18
    rr = 0.030 + 0.0022 * math.sin(k * 2.4) + 0.0010 * math.sin(a * 2 + k)
    pts.append((rr * math.cos(a) * 1.08, rr * math.sin(a), 0.0009 + 0.0011 * (k % 1.0) + 0.0016 * (0.5 + 0.5 * math.sin(k * 3.1 + a * 0.5)) * min(1, k)))
e = pts[-1]
pts += [(e[0] * 1.2 + 0.004, e[1] - 0.012, 0.001), (e[0] * 1.3 + 0.012, e[1] - 0.030, 0.0009), (e[0] * 1.3 + 0.026, e[1] - 0.040, 0.0009)]
coil = F.tube("coil", pts, 0.0009, wirem, res=8)
coil.location, coil.rotation_euler = (-0.135, 0.085, 0), (0, 0, 0.6)


def lay(pid, loc, rz, keep=None, scale=1.0):
    ms = F.ph_model(pid, keep=keep)
    lo, hi = F.bounds(ms)
    c = (lo + hi) / 2
    size = hi - lo
    r = bpy.data.objects.new(pid, None)
    F.link(r)
    for o in ms:
        o.matrix_world = Matrix.Translation(V(-c.x, -c.y, -c.z)) @ o.matrix_world
        o.parent = r
    if size.z > max(size.x, size.y):  # standing tools lie down
        r.rotation_mode = "ZYX"
        r.rotation_euler = (math.radians(90), 0, math.radians(rz))
        half = size.y / 2
    else:
        r.rotation_euler = (0, 0, math.radians(rz))
        half = size.z / 2
    r.scale = (scale,) * 3
    r.location = (loc[0], loc[1], half * scale)
    return r


mug = F.mug("mug", h=0.086, r=0.040)
mug.location, mug.rotation_euler = (0.030, 0.335, 0), (0, 0, math.radians(-30))
lay("screwdrivers_02", (-0.215, -0.005), 118, scale=0.62)

# ------------------------------------------------------------------ light
F.world_hdri("lythwood_room", 0.42, rot=200, sat=0.45, tint=(0.96, 0.98, 1.0))
su, dirn = F.sun("sun", -112, 33, 4.2, (1.0, 0.86, 0.70), angle=1.6)
F.gobo_window(dirn, 1.2, 0.60, 0.60, (3, 3), 0.030, centre=(0.03, 0.0, 0.02))
F.area("window", (-0.85, 0.05, 0.70), (0, 0, 0.04), (0.9, 0.9), 13.0, (0.96, 0.98, 1.0))

cam = F.make_camera(80, 9.0)

# ------------------------------------------------------------------ choreography (seconds, millimetres)
OFF = {"foam": 8, "plate": 20, "ant": 30, "board": 52, "screws": 63}
LIFT = {"screws": (0.22, 1.08), "board": (0.28, 1.05), "ant": (0.32, 1.08), "plate": (0.40, 1.16), "foam": (0.48, 1.20)}
LAND = {"foam": (1.60, 2.10), "plate": (1.85, 2.50), "ant": (2.20, 2.80), "board": (2.45, 3.12), "screws": (2.95, 3.50)}
RIGS = {"foam": FOAM, "plate": PLATE, "ant": ANT, "board": BOARD, "screws": SCREWS}
REST = {k: r.location.z for k, r in RIGS.items()}
UNPLUG, PLUG = (0.05, 0.62), (3.35, 4.00)
LED_OFF, LED_ON = (0.0, 0.24), (4.02, 4.50)


def settle(x):
    """Ease that arrives softly: quick start, long gentle finish."""
    x = F.clamp01(x)
    return F.smoother(x ** 0.85)


def amount(k, t):
    return ramp(t, *LIFT[k]) * (1 - settle((t - LAND[k][0]) / (LAND[k][1] - LAND[k][0])))


def pose(f):
    t = (f - 1) / FPS
    z = {}
    for i, k in enumerate(OFF):
        a = amount(k, t)
        z[k] = OFF[k] * a + 0.9 * math.sin(2 * math.pi * t / 3.0 + i * 0.8) * a
        RIGS[k].location.z = REST[k] + z[k] * MM
    at = lambda x, y, h: V(x, y, Z0 + h) * MM  # noqa: E731
    # USB plug: leaves first, returns last
    out = ramp(t, *UNPLUG) * (1 - settle((t - PLUG[0]) / (PLUG[1] - PLUG[0])))
    tip = USB + V(-0.0062 + 0.026 * out, 0, z["board"] * MM)
    uplug.location = tip
    s0, d, h = tip + V(xc - 0.001, 0, 0), V(1, 0, 0), tip.z
    F.set_tube(cable, [s0, s0 + d * 0.010, s0 + d * 0.026 + V(0, 0.002, -0.003), s0 + d * 0.045 + V(0, 0.010, -0.016), V(0.128 + 0.4 * (s0.x - 0.062), 0.030, h * 0.52),
                       V(0.146 + 0.2 * (s0.x - 0.062), 0.052, h * 0.17), V(0.164, 0.078, 0.002), V(0.176, 0.110, 0.002), V(0.204, 0.155, 0.002), V(0.30, 0.21, 0.002),
                       V(0.40, 0.25, 0.002)], f)
    # speaker lead: rides on the small plate, then clips into the socket as the board comes down
    ex = amount("plate", t)
    J = at(-37.4 + 0.4 * ex, ex, G.BOARD - 5.2 + z["plate"] + 9 * ex)
    JPLUG.location = J
    for sgn, w in wires:
        F.set_tube(w, [at(-36.8 + 0.1 * sgn, 0.85 * sgn, 52), at(-36.8 + 0.1 * sgn, 0.85 * sgn, 62), at(-36.8 + 0.1 * sgn, 0.85 * sgn, 68),
                       at(-37.2 - 0.3 * sgn, 0.3 + 1.2 * sgn, 71.2 + 0.5 * z["plate"])] + [J + V(0, sgn, -k) * MM for k in (11.0, 8.0, 4.5)], f)
    # antenna: from the strip on the small plate to the XIAO on the underside of the board
    a, b = z["ant"], z["board"]
    s = amount("board", t)
    F.set_tube(coax, [at(x, y, G.PLATE + c) for x, y, c in ((-2, -9.5, 0.7 + a), (3, -9, 0.8 + a), (12, -11.5, 0.7 + a), (22, -13, 1.2 + a * 0.8 + b * 0.2), (29, -10.5, 3 + a * 0.35 + b * 0.65),
                                                            (28, -6.6, 5.2 + b - 2 * s), (24, -5.9, 5.7 + b - 0.6 * s), (21.8, -5.9, 5.75 + b))], f)
    # light
    on = (1 - ramp(t, *LED_OFF) + ramp(t, *LED_ON)) * (1 + 0.10 * math.sin(2 * math.pi * t / 3.0))
    e = led.bsdf.inputs["Emission Strength"]
    e.default_value, glow.data.energy = 6.0 * on, 0.0030 * on
    e.keyframe_insert("default_value", frame=f)
    glow.data.keyframe_insert("energy", frame=f)
    # camera: wide while apart, closer once built; sways once per loop, sweeping the finished node from 3 s
    wide = ramp(t, 0.1, 1.3) * (1 - ramp(t, 2.4, 4.5))  # the screws need the headroom until they turn down
    az = 27 - 7 * math.cos(2 * math.pi * (t - 3.1) / SECS)
    F.orbit(cam, V(0.004 + 0.006 * wide, 0, 0.047 + 0.025 * wide), az, 24 - 4 * wide, 0.60 + 0.20 * wide, V(0.012, -0.012, 0.055 + 0.030 * wide))
    for o in (*RIGS.values(), uplug, JPLUG, cam):
        o.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    cam.data.dof.keyframe_insert("focus_distance", frame=f)


for f in range(1, FRAMES + 2):
    pose(f)

F.render(args, exposure=EXPOSURE, blur=not args.no_blur, bounces=(12, 4, 6, 12))
