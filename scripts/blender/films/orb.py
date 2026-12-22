"""Muse Desk Orb concept film (6 s loop, 144 frames at 24 fps).

    blender -b --factory-startup -P scripts/blender/films/orb.py -- --screens DIR --stand desk-stand.stl --out DIR --frames 1-144

The Orb follows Waveshare's size drawing (55.0 x 15.05 mm case, 48.96 mm glass, 43.76 mm active area);
the stand is the site's own printable STL, posed exactly as site/lib/models/stand.ts poses it.
"""

import argparse
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import film_lib as F  # noqa: E402
from film_lib import V  # noqa: E402
from mathutils import Matrix  # noqa: E402

FRAMES = 144
FPS = 24
MM = 0.001
EXPOSURE = 0.45

p = argparse.ArgumentParser()
p.add_argument("--screens", required=True, help="folder of s0000.png ... from orb_screens.py")
p.add_argument("--stand", required=True, help="site/public/cad/waveshare-esp32-s3-touch-amoled-1-75c/desk-stand.stl")
F.add_args(p)
args = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.frame_start, sc.frame_end = 1, FRAMES

# ------------------------------------------------------------------ pose (stand.ts)
TILT = math.radians(15)
s, c = math.sin(TILT), math.cos(TILT)
FEET = 1.9 * MM
H, T = 55.0 * MM, 15.05 * MM
O = V(0, 12, 4 + 22 * c + 2 + (15.05 / 2 + 3.5) * s) * MM + V(0, 0, FEET)
UP, FRONT = V(0, s, c), V(0, -c, s)
CENTRE = O + UP * (H / 2) - FRONT * (T / 2)
POSE = Matrix.Translation(CENTRE) @ Matrix((V(1, 0, 0), UP, FRONT)).transposed().to_4x4()

# ------------------------------------------------------------------ the Orb (local: X right, Y up, Z out of the glass)
alu = F.spun("alu", "#c6c8ca", 0.25)
hz = T / 2
R = 27.5 * MM
G = 24.48 * MM
prof = [(0, -hz), (R - 0.0014, -hz)] + F.arc(R - 0.0014, -hz + 0.0014, 0.0014, -90, 0, 8) + \
       [(R, hz - 0.00055)] + F.arc(R - 0.00055, hz - 0.00055, 0.00055, 0, 90, 6) + \
       [(G + 0.00042, hz), (G + 0.00016, hz - 0.00026), (G + 0.00016, hz - 0.0014), (0, hz - 0.0014)]
case = F.lathe("case", prof, alu, seg=360, sharp=28)
gap = F.plastic("gap", "#050506", 0.8)
key = F.metal("key", "#cfd1d3", 0.22, 0.08)
orb = [case]
for deg in (31.8, -31.8):  # PWR and BOOT, Waveshare's drawing: x 22.2, y +-13.75
    a = math.radians(deg)
    for (w, h_, d, m, out) in ((7.4, 3.7, 0.5, gap, 0.02), (6.9, 3.2, 1.2, key, 0.55)):
        o = F.slab("key", F.rounded_outline(w * MM, h_ * MM, h_ / 2 * MM - 1e-6, 14), d * MM, m, 0.0 if m is gap else 0.00035)
        n = V(math.cos(a), math.sin(a), 0)
        t = V(-math.sin(a), math.cos(a), 0)
        z = n * (R + (out - d) * MM)
        o.matrix_world = Matrix.Translation(z) @ Matrix((t, V(0, 0, 1), n)).transposed().to_4x4()
        orb.append(o)
glass = F.lathe("glass", [(0, hz + 0.00005), (G - 0.0005, hz + 0.00005)] + F.arc(G - 0.0005, hz - 0.00045, 0.0005, 90, 0, 6) + [(G, hz - 0.0013)],
                F.cover_glass("glass"), seg=256, sharp=60)
screen = F.disc("screen", 21.88 * MM, F.lit_screen("screen", Path(args.screens) / "s0000.png", FRAMES, EXPOSURE), 256)
screen.location.z = hz + 0.000055
orb += [glass, screen]
port = F.slab("port", F.rounded_outline(9.6 * MM, 3.9 * MM, 1.95 * MM - 1e-6, 12), 0.6 * MM, gap)
port.matrix_world = Matrix.Translation(V(0, -R - 0.00005, 0)) @ Matrix.Rotation(math.radians(-90), 4, "X")
orb.append(port)
bpy.context.view_layer.update()
for o in orb:
    o.matrix_world = POSE @ o.matrix_world

# ------------------------------------------------------------------ the printed stand: real STL, 0.2 mm layers along X
before = set(bpy.data.objects)
F.LOADED.append(Path(args.stand))
bpy.ops.wm.stl_import(filepath=args.stand)
stand = [o for o in bpy.data.objects if o not in before][0]
me = stand.data
me.transform(Matrix.Scale(MM, 4))
import bmesh  # noqa: E402
bm = bmesh.new()
bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6)
bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.0), verts=bm.verts, edges=bm.edges)
bm.to_mesh(me)
bm.free()
me.materials.clear()
me.materials.append(F.pla("pla", "#3b3e43").mat)
me.shade_smooth()
me.set_sharp_from_angle(angle=math.radians(24))
F.edge_bevel(stand, 0.00032, 24, 3)
stand.location.z = FEET
silicone = F.plastic("feet", "#8f9194", 0.6, sss=0.2)
for x, y in ((-21.1, -53.1), (21.1, -53.1), (-21.1, 42.35), (21.1, 42.35)):
    F.lathe("foot", [(0.0049, 0.0026), (0.005, 0.0008), (0.0043, 0.0), (0, 0.0)], silicone, 48, (x * MM, y * MM, 0))

# ------------------------------------------------------------------ cable: down out of the Orb, back through the frame, off right
B = O - FRONT * (T / 2)
plug, xc = F.usbc_plug("plug", "#1d1e21", length=0.0100, ribs=3)
dn = -UP
plug.matrix_world = Matrix.Translation(B + UP * 0.0062) @ Matrix((dn, V(1, 0, 0), dn.cross(V(1, 0, 0)))).transposed().to_4x4()
start = B + UP * 0.0062 + dn * (xc - 0.001)
rubber = F.plastic("cable", "#1f2023", 0.52, grain=7000, grain_depth=0.000015)
r_c = 0.00175
F.tube("cable", [start, start + dn * 0.004, start + dn * 0.0085 + V(0, 0.003, 0), V(0.0005, 0.030, 0.0128), V(0.002, 0.041, 0.0125),
                 V(0.006, 0.055, 0.0085), V(0.015, 0.072, r_c), V(0.036, 0.090, r_c), V(0.075, 0.098, r_c), V(0.12, 0.084, r_c),
                 V(0.17, 0.076, r_c), V(0.25, 0.084, r_c), V(0.40, 0.07, r_c)], r_c, rubber, res=24)

# ------------------------------------------------------------------ the desk and the room
oak = F.wood("oak", "oak_veneer_01", "8k", "4k", 1.0, rot=math.radians(90), loc=(0.31, 0.12, 0), gain=0.92, sat=1.12,
             rough=(0.30, 0.55), pores=0.30)
desk = F.rbox("desk", (2.4, 1.36, 0.030), (0, -0.23, -0.015), oak, bevel=0.0028, seg=4)
wallm = F.Mat("wall")
v = wallm.coord("Object", 1.0)
wallm.to(wallm.mix(wallm.noise(v, 3.0, 4.0), "#cdcac4", "#d8d5cf"), "Base Color").set(Roughness=0.9)
wallm.to(wallm.bump(wallm.noise(v, 260.0, 4.0), 0.25, 0.0006), "Normal")
WY = 0.50
wx, wz, wh = -0.11, 0.016, 1.5   # window: right edge, sill height, height
F.rbox("wall-r", (3.0, 0.12, 3.2), (wx + 1.5, WY + 0.06, 0.6), wallm, bevel=0.002)
F.rbox("wall-b", (3.0, 0.12, 1.0), (wx - 1.5, WY + 0.06, wz - 0.5), wallm, bevel=0.002)
white = F.plastic("paint", "#e9e6df", 0.38, grain=600, grain_depth=0.00005)
F.rbox("sill", (2.2, 0.15, 0.022), (wx - 1.07, WY + 0.02, wz - 0.004), white, bevel=0.005)
F.rbox("jamb", (0.045, 0.07, wh), (wx - 0.022, WY + 0.075, wz + wh / 2), white, bevel=0.004)
F.rbox("rail", (2.0, 0.055, 0.026), (wx - 1.0, WY + 0.085, wz + 0.018), white, bevel=0.004)
F.rbox("stile", (0.042, 0.045, wh), (wx - 0.066, WY + 0.09, wz + wh / 2), white, bevel=0.004)
F.rbox("mullion", (0.030, 0.04, wh), (wx - 0.40, WY + 0.09, wz + wh / 2), white, bevel=0.004)
sky = F.Mat("outside")
v = sky.coord("Object", 1.0)
leaf = sky.rng(sky.noise(v, 7.0, 4.0, 0.6), 0.42, 0.62, 0.0, 1.0)
sky.to(sky.mix(leaf, (0.95, 0.93, 0.86), (0.42, 0.52, 0.33)), "Emission Color").set(Base_Color=(0, 0, 0, 1), Emission_Strength=3.2, Specular_IOR_Level=0.0)
out = F.rbox("outside", (3.4, 0.01, 2.4), (wx - 1.2, WY + 0.75, 0.9), sky, bevel=0)
out.visible_shadow = False

# ------------------------------------------------------------------ props
m = F.mug("mug", h=0.082, r=0.039)
m.location, m.rotation_euler = (0.034, 0.365, 0), (0, 0, math.radians(-24))
nb = F.notebook("notebook")
nb.location, nb.rotation_euler = (0.232, 0.212, 0), (0, 0, math.radians(-24))
pc = F.pencil("pencil")
pc.location, pc.rotation_euler = (0.055, -0.046, 0.0033), (0, 0, math.radians(33))
pc.rotation_euler = (math.radians(30), 0, math.radians(33))

# ------------------------------------------------------------------ light
F.world_hdri("lythwood_room", 0.38, rot=200, sat=0.45, tint=(0.96, 0.98, 1.0))
su, dirn = F.sun("sun", -118, 30, 5.5, (1.0, 0.86, 0.70), angle=1.6)
F.gobo_window(dirn, 1.3, 0.62, 0.62, (3, 3), 0.030, centre=(0.02, 0.0, 0.03))
F.area("window", (-0.95, -0.10, 0.62), (0, 0.02, 0.04), (0.9, 0.9), 8.0, (0.96, 0.98, 1.0))

F.softbox((-0.36, -1.12, 0.50), CENTRE, (2, 2), (0.10, 0.22), 0.75, roll=math.radians(24))

# ------------------------------------------------------------------ camera: one breath in, one breath out
cam = F.make_camera(75, 9.0)
FOCUS = CENTRE + FRONT * (T / 2)


def pose(f):
    t = (f - 1) / FRAMES
    u = 0.5 - 0.5 * math.cos(2 * math.pi * t)
    u = u + 0.10 * math.sin(2 * math.pi * u) * -0.5  # linger a little at both ends
    az = 22.0 - 6.5 * u + 0.8 * math.sin(2 * math.pi * t)
    el = 9.5 - 1.0 * u
    dist = 0.465 - 0.100 * u
    tgt = V(0.018 - 0.009 * u, 0.018, 0.0402 + 0.0080 * u)
    F.orbit(cam, tgt, az, el, dist, FOCUS)


for f in range(1, FRAMES + 1):
    pose(f)
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    cam.data.dof.keyframe_insert("focus_distance", frame=f)

F.render(args, exposure=EXPOSURE)
