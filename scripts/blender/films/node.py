"""reSpeaker voice node concept film (6 s loop, 144 frames at 24 fps).

    blender -b --factory-startup -P scripts/blender/films/node.py -- --parts node-parts.blend --out DIR --frames 1-144

Seeed's reSpeaker Lite v1.1 and XIAO ESP32-S3 come from their STEP files (node_parts.py). The speaker box
(70 x 34 x 36 mm), acrylic plate and brass standoffs are the schematic parts of
site/lib/models/assemblies/respeaker-voice-node.ts, dressed after the kit's photos: one clear plate on the
speaker, the board on standoffs above it. Two screws use the board's real mounting holes.
"""

import argparse
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import film_lib as F  # noqa: E402
from film_lib import V, ramp  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

FRAMES, FPS, SECS = 144, 24, 6.0
EXPOSURE = 0.75
MINT = (0.33, 0.86, 0.62)

p = argparse.ArgumentParser()
p.add_argument("--parts", required=True, help="node-parts.blend from node_parts.py")
p.add_argument("--no-blur", action="store_true")
F.add_args(p)
args = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.frame_start, sc.frame_end = 1, FRAMES
P = F.CACHE / "paint"

FOOT = 0.0012
SPK = (0.070, 0.034, 0.036)
Z_PLATE = FOOT + SPK[2] + 0.0002
T_PLATE = 0.003
Z_POST = Z_PLATE + T_PLATE
H_POST = 0.009
Z_BOARD = Z_POST + H_POST
T_PCB = 0.00151

# ------------------------------------------------------------------ materials
abs_ = F.plastic("abs", "#26272a", 0.50, 0.10, grain=5200, grain_depth=0.00003)
rubber = F.plastic("rubber", "#121314", 0.42, 0.10, grain=9000)
paper = F.plastic("cone", "#17181a", 0.68, 0.08, grain=3800, grain_depth=0.00005)
brass = F.metal("brass", "#dcc188", 0.24, 0.16)
steel = F.metal("steel", "#c9cbcc", 0.24, 0.12)
blackox = F.metal("blackox", "#3a3a3c", 0.32, 0.1)

acry = F.Mat("acrylic")
acry.set(Base_Color=(0.985, 0.995, 0.99, 1), Transmission_Weight=1.0, IOR=1.49)
acry.to(acry.dust(0.0, 0.05, 55.0), "Roughness")
lp = acry.node("ShaderNodeLightPath")
tr = acry.node("ShaderNodeBsdfTransparent")
tr.inputs["Color"].default_value = (0.90, 0.93, 0.92, 1)
mx = acry.node("ShaderNodeMixShader")
acry.link(lp.outputs["Is Shadow Ray"], mx.inputs[0])
acry.link(acry.bsdf.outputs[0], mx.inputs[1])
acry.link(tr.outputs[0], mx.inputs[2])
acry.link(mx.outputs[0], acry.nt.nodes["Material Output"].inputs["Surface"])


def pcb_mat(name, png, pads, edge="#6d6a45", mask_rough=0.40, height=None):
    m = F.Mat(name)
    uv = m.node("ShaderNodeUVMap").outputs["UV"]
    col = m.image(P / png, "sRGB", uv, ext="EXTEND")
    pad = m.image(P / pads, "Non-Color", uv, ext="EXTEND")
    geo = m.node("ShaderNodeNewGeometry")
    sep = m.node("ShaderNodeSeparateXYZ")
    m.link(geo.outputs["Normal"], sep.inputs[0])
    side = m.math("LESS_THAN", m.math("ABSOLUTE", sep.outputs[2]), 0.6)
    top = m.math("GREATER_THAN", sep.outputs[2], 0.6)
    pad = m.math("MULTIPLY", pad, top)
    under = m.math("LESS_THAN", sep.outputs[2], -0.6)
    c = m.mix(under, col, (0.006, 0.006, 0.007))
    m.to(m.mix(side, c, edge), "Base Color")
    m.to(pad, "Metallic")
    m.to(m.math("ADD", m.dust(mask_rough, 0.14, 45.0), m.math("MULTIPLY", pad, -0.12)), "Roughness")
    n = m.noise(m.coord("Object"), 5200.0, 2.0)
    if height:
        h = m.image(P / height, "Non-Color", uv, ext="EXTEND")
        n = m.math("ADD", m.math("MULTIPLY", n, 0.10), h)
    m.to(m.bump(n, 0.5, 0.00004), "Normal")
    return m


shield = F.metal("shield", "#c4c5c4", 0.33, 0.12, blast=0.10)
led_amber = F.Mat("led-top")
led_under = F.Mat("led-under")
BOARD = {
    "pcb": pcb_mat("pcb", "film-pcb.png", "film-pcb-pads.png", height="pcb-respeaker-lite-height.png"),
    "xiao-pcb": pcb_mat("xiao-pcb", "pcb-xiao.png", "film-xiao-pads.png", mask_rough=0.36),
    "mlcc": F.plastic("mlcc", "#8b7050", 0.42, 0.1, grain=12000),
    "chip-r": F.plastic("chip-r", "#141416", 0.35, 0.1, grain=12000),
    "tin": F.metal("tin", "#cfcfca", 0.24, 0.12), "solder": F.metal("solder", "#c2c4c5", 0.20, 0.10),
    "steel": steel, "shield": shield, "epoxy": F.plastic("epoxy", "#17171a", 0.50, 0.12, grain=6000, grain_depth=0.00002),
    "jack": F.plastic("jack", "#111113", 0.36, 0.1), "contact": F.metal("contact", "#cda45a", 0.25, 0.1),
    "nylon": F.plastic("nylon", "#ece7da", 0.42, sss=0.25), "gold": F.metal("gold", "#d8ab58", 0.2, 0.1),
    "button": F.plastic("button", "#cfcfcb", 0.4), "led-under": led_under,
}

# ------------------------------------------------------------------ speaker: two-part ABS box, screwed-in 28 mm driver
sx, sy, sz = SPK
zc = FOOT + sz / 2


def xz_slab(name, w, h, r, y0, y1, mat, bevel, x=0.0, z=0.0, seg=3):
    """Rounded rectangle in XZ, running from y0 to y1."""
    o = F.slab(name, F.rounded_outline(w, h, r, 14), y1 - y0, mat, bevel, seg)
    o.rotation_euler = (math.radians(90), 0, 0)
    o.location = (x, y1, z)
    return o


front = xz_slab("spk-front", sx, sz, 0.0032, -sy / 2, 0.0086, abs_, 0.0009, z=zc)
bpy.context.view_layer.update()
cut = F.lathe("cut", [(0, -0.0085), (0.0142, -0.0085), (0.0142, 0.002), (0, 0.002)], None, 96, (0, -sy / 2, zc), (math.radians(90), 0, 0))
# lathe's +Z now points to -Y, out of the box
F.boolean(front, cut)
front.data.shade_smooth()
front.data.set_sharp_from_angle(angle=math.radians(35))
back = xz_slab("spk-back", sx, sz, 0.0032, 0.0090, sy / 2, abs_, 0.0006, z=zc)
core = xz_slab("spk-core", sx - 0.0012, sz - 0.0012, 0.0028, -0.006, sy / 2 - 0.002, F.plastic("core", "#060607", 0.8), 0, z=zc)
speaker = [front, back, core]
fl = xz_slab("flange", 0.0325, 0.0325, 0.0035, -sy / 2 - 0.0013, -sy / 2, rubber, 0.0004, z=zc)
bpy.context.view_layer.update()
hole = F.lathe("h", [(0, -0.003), (0.0137, -0.003), (0.0137, 0.003), (0, 0.003)], None, 128, (0, -sy / 2, zc), (math.radians(90), 0, 0))
F.boolean(fl, hole)
fl.data.shade_smooth()
fl.data.set_sharp_from_angle(angle=math.radians(35))
speaker.append(fl)
rot = (math.radians(90), 0, 0)
f0 = -sy / 2
ring = F.lathe("ring", [(0.0137, -0.002), (0.0137, 0.0017)] + F.arc(0.0133, 0.0017, 0.0004, 0, 180, 6) + [(0.0128, 0.0004), (0.0128, -0.002)], rubber, 160, (0, f0, zc), rot)
surround = F.lathe("surround", [(0.0129, 0.0002)] + F.arc(0.0113, 0.0002, 0.0015, 0, 180, 14) + [(0.0096, 0.0001), (0.0094, -0.0004)], rubber, 160, (0, f0, zc), rot, sharp=60)
cone = F.lathe("cone", [(0.0097, 0.0001), (0.0088, -0.0009), (0.0074, -0.0024), (0.0058, -0.0039), (0.0046, -0.0048)], paper, 160, (0, f0, zc), rot)
cap = F.lathe("cap", [(0.0054, -0.0043)] + [(0.0053 * math.cos(a * math.pi / 40), -0.0042 + 0.0024 * math.sin(a * math.pi / 40)) for a in range(21)],
              paper, 128, (0, f0, zc), rot, sharp=70)
speaker += [ring, surround, cone, cap]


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


for i, (x, z) in enumerate(((-1, -1), (-1, 1), (1, -1), (1, 1))):
    s = screw("spk-screw", 0.0014, blackox, 0.0009, 0.002, 0.4 + i)
    s.rotation_euler, s.location = rot, (x * 0.01325, f0 - 0.0013, zc + z * 0.01325)
    speaker.append(s)
for x in (-1, 1):
    for y in (-1, 1):
        speaker.append(F.lathe("foot", [(0, 0), (0.0036, 0), (0.004, 0.0004), (0.004, FOOT + 0.0003)], rubber, 48, (x * 0.028, y * 0.011, 0)))
gland = F.lathe("gland", [(0.0012, 0.0012), (0.0024, 0.0012), (0.0030, 0.0006), (0.0030, -0.0005)], rubber, 48, (-sx / 2, 0.004, FOOT + 0.024), (0, math.radians(-90), 0))
speaker.append(gland)
SPEAKER = F.rig("speaker", speaker)

# ------------------------------------------------------------------ acrylic plate, laser cut with four used holes and two spare
POSTS = ((0.03852, -0.014575, True), (-0.01919, 0.014345, True), (-0.0382, -0.0140, False), (0.0382, 0.0146, False))
plate = F.slab("plate", F.rounded_outline(0.092, 0.043, 0.004, 14), T_PLATE, acry, 0.00012, 1)
for x, y in [(a, b) for a, b, _ in POSTS] + [(-0.0425, 0.017), (0.0425, 0.0)]:
    h = F.lathe("h", [(0, -0.001), (0.00125, -0.001), (0.00125, T_PLATE + 0.001), (0, T_PLATE + 0.001)], None, 40, (x, y, 0))
    bpy.context.view_layer.update()
    F.boolean(plate, h)
plate.data.shade_smooth()
plate.data.set_sharp_from_angle(angle=math.radians(35))
under = []
for i, (x, y, _) in enumerate(POSTS):
    if abs(x) > 0.036:
        s = screw("plate-screw", 0.0020, steel, 0.0013, 0.0045, i)
        s.rotation_euler, s.location = (math.radians(180), 0, 0), (x, y, 0)
        under.append(s)
PLATE = F.rig("plate-rig", [plate] + under)


def standoff(name, h=H_POST, af=0.0045, male=0.0):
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


posts = []
for i, (x, y, _) in enumerate(POSTS):
    s = standoff("post")
    s.location, s.rotation_euler = (x, y, 0), (0, 0, math.radians(11 + 23 * i))
    posts.append(s)
POSTRIG = F.rig("posts", posts)

# ------------------------------------------------------------------ the board
F.LOADED.append(Path(args.parts))
with bpy.data.libraries.load(args.parts) as (src, dst):
    dst.objects = list(src.objects)
board = []
for o in dst.objects:
    F.link(o)
    o.data.materials.clear()
    o.data.materials.append(BOARD[o.name.split("board-")[1]].mat)
    board.append(o)
# the lit user LED by the XIAO's USB port
led_amber.set(Base_Color=(0.9, 0.8, 0.6, 1), Roughness=0.3)
led = F.rbox("led", (0.0010, 0.0005, 0.0004), (0.0363, -0.0044, 0.0029), led_amber, bevel=0.0001)
board.append(led)
glow_u = F.link(bpy.data.objects.new("glow-under", bpy.data.lights.new("glow-under", "POINT")))
glow_u.data.color, glow_u.data.shadow_soft_size = MINT, 0.0012
glow_u.visible_camera = glow_u.visible_transmission = glow_u.visible_glossy = False
glow_u.location = (-(81.29 - 81.25) * 0.001, -(-93.29 + 90.95) * 0.001, -0.0024)
glow_t = F.link(bpy.data.objects.new("glow-top", bpy.data.lights.new("glow-top", "POINT")))
glow_t.data.color, glow_t.data.shadow_soft_size = (1.0, 0.55, 0.22), 0.0006
glow_t.visible_camera = glow_t.visible_transmission = glow_t.visible_glossy = False
glow_t.location = (0.0363, -0.0044, 0.0042)
board += [glow_u, glow_t]
BOARDRIG = F.rig("board", board)
led_under.set(Base_Color=(0.9, 0.9, 0.9, 1), Emission_Color=MINT + (1,), Roughness=0.3)
led_amber.set(Emission_Color=(1.0, 0.50, 0.18, 1))

screws = []
for i, (x, y, real) in enumerate(POSTS):
    if real:
        s = screw("board-screw", 0.0020, steel, 0.0013, 0.0055, 0.7 + i)
        s.location = (x, y, T_PCB)
        screws.append(s)
SCREWS = F.rig("screws", screws)

# ------------------------------------------------------------------ flex antenna: sticker on the plate, coax to the XIAO's U.FL
flexm = F.Mat("flex")
v = flexm.coord("Object")
flexm.set(Roughness=0.35, Base_Color=(0.03, 0.022, 0.018, 1))
flex = F.slab("flex", F.rounded_outline(0.030, 0.0085, 0.001), 0.00012, flexm)
cu = F.metal("flex-cu", "#7a4a2b", 0.35)
traces = [F.rbox("t", (a, b, 0.00002), (x, y, 0.00013), cu, bevel=0) for a, b, x, y in
          ((0.026, 0.0011, 0, 0.0028), (0.0011, 0.0045, -0.0125, 0.0008), (0.017, 0.0011, -0.0045, -0.0012), (0.0011, 0.003, 0.0035, -0.0022), (0.010, 0.0014, 0.0075, -0.0031))]
ANT = F.rig("antenna", [flex] + traces)
ANT.rotation_euler = (0, 0, math.radians(4))
coaxm = F.plastic("coax", "#161617", 0.4)
UFL = V(-(40.2 + 12.26 + 6.95 - 81.25), -(-101 + 15.0 - 10.84 + 90.95), 1.71 + 2.0) * 0.001
ufl = F.lathe("ufl", [(0, 0.0012), (0.0011, 0.0012), (0.0013, 0.0010), (0.0013, 0.0)], F.metal("uflm", "#d3a24d", 0.25), 40, UFL - V(0, 0, 0.0006))
ufl.parent = BOARDRIG
coax = F.tube("coax", [(0, 0, 0)] * 7, 0.00057, coaxm, res=12)

# ------------------------------------------------------------------ speaker lead and its JST plug
JST = V(-(121.18 - 81.25), -(-90.95 + 90.95), 5.0) * 0.001   # mouth of the board connector, facing -X
nyl = BOARD["nylon"]
plugp = [F.rbox("jst", (0.0062, 0.0058, 0.0042), (-0.0008, 0, 0), nyl, bevel=0.00025, seg=2),
         F.rbox("jst", (0.0016, 0.0068, 0.0046), (-0.0032, 0, 0), nyl, bevel=0.0002, seg=2)]
JPLUG = F.rig("jst-plug", plugp)
wr = F.tube("wire-r", [(0, 0, 0)] * 7, 0.00075, F.plastic("w-red", "#a3241f", 0.38), res=14)
wb = F.tube("wire-b", [(0, 0, 0)] * 7, 0.00075, F.plastic("w-blk", "#18181a", 0.38), res=14)

# ------------------------------------------------------------------ USB-C cable into the XIAO
uplug, xc = F.usbc_plug("usb", "#55585d", length=0.0175, ribs=5)
USB = V(-(38.65 - 81.25), -(-92.10 + 90.95), 1.71 + 2.11) * 0.001    # XIAO shell mouth, facing +X
r_c = 0.0020
cable = F.tube("cable", [(0, 0, 0)] * 11, r_c, F.plastic("tpe", "#2a2b2f", 0.5, grain=2600, grain_depth=0.00006), res=20)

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
    s = standoff("spare", 0.009, 0.0045, male)
    s.rotation_euler = (math.radians(90), math.radians(0), math.radians(a))
    s.location = (x, y, 0.00225)
for x, y, a, tilt in ((-0.040, -0.074, 200, 74), (-0.092, -0.066, 330, 74), (0.083, -0.050, 95, 74)):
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

# ------------------------------------------------------------------ choreography (seconds)
OFF = {"speaker": 0.005, "plate": 0.013, "posts": 0.022, "ant": 0.028, "board": 0.037, "screws": 0.050}
LIFT = {"screws": (0.22, 1.08), "board": (0.28, 1.05), "ant": (0.32, 1.08), "posts": (0.38, 1.12), "plate": (0.42, 1.16), "speaker": (0.48, 1.20)}
LAND = {"speaker": (1.60, 2.10), "plate": (1.80, 2.40), "posts": (2.05, 2.70), "ant": (2.30, 2.85), "board": (2.45, 3.12), "screws": (2.95, 3.50)}
UNPLUG, PLUG = (0.05, 0.62), (3.35, 4.00)
LED_OFF, LED_ON = (0.0, 0.24), (4.02, 4.50)


def settle(x):
    """Ease that arrives softly: quick start, long gentle finish."""
    x = F.clamp01(x)
    return F.smoother(x ** 0.85)


def amount(k, t):
    a = ramp(t, *LIFT[k])
    b = settle((t - LAND[k][0]) / (LAND[k][1] - LAND[k][0]))
    return a * (1 - b)


def pose(f, key=True):
    t = (f - 1) / FPS
    z = {}
    for i, k in enumerate(OFF):
        a = amount(k, t)
        bob = 0.0009 * math.sin(2 * math.pi * t / 3.0 + i * 0.8) * a
        z[k] = OFF[k] * a + bob
    ex = amount("board", t)
    SPEAKER.location = (0, 0, z["speaker"])
    PLATE.location = (0, 0, Z_PLATE + z["plate"])
    POSTRIG.location = (0, 0, Z_POST + z["posts"])
    ANT.location = (0.004, 0.0, Z_POST + 0.00005 + z["ant"])
    BOARDRIG.location = (0, 0, Z_BOARD + z["board"])
    SCREWS.location = (0, 0, Z_BOARD + z["screws"])
    # USB plug: leaves first, returns last
    out = ramp(t, *UNPLUG) * (1 - settle((t - PLUG[0]) / (PLUG[1] - PLUG[0])))
    B = V(0, 0, Z_BOARD + z["board"])
    tip = B + USB + V(-0.0062 + 0.024 * out, 0, 0.0)
    uplug.location = tip
    s0 = tip + V(xc - 0.001, 0, 0)
    d = V(1, 0, 0)
    up = z["board"]
    F.set_tube(cable, [s0, s0 + d * 0.008, s0 + d * 0.020 + V(0, 0.001, -0.0015), s0 + d * 0.036 + V(0, 0.008, -0.009 - up * 0.10),
                       V(0.128 + 0.010 * out, 0.026, 0.026 + up * 0.45), V(0.146 + 0.006 * out, 0.047, 0.010 + up * 0.12), V(0.160, 0.072, r_c),
                       V(0.170, 0.105, r_c), V(0.196, 0.150, r_c), V(0.26, 0.20, r_c), V(0.36, 0.24, r_c)], f if key else None)
    # speaker lead
    jo = 0.012 * ex
    J = B + JST + V(-0.0006 - jo, 0, 0)
    JPLUG.location = J
    S = V(-sx / 2 - 0.0008, 0.004, FOOT + 0.024 + z["speaker"])
    for w, sgn in ((wr, 1), (wb, -1)):
        e = V(0, 0.00125 * sgn, 0)
        o = V(0, 0.0004 * sgn, 0.0006 * sgn)
        q = J + V(-0.0036, 0, 0) + e
        F.set_tube(w, [S + o, S + o + V(-0.005, 0, 0), S + V(-0.0135, -0.0005 + 0.0008 * sgn, 0.002 + 0.0007 * sgn),
                       (S + q) / 2 + V(-0.0145 - 0.001 * sgn, 0.001 * sgn, 0.001), q + V(-0.0125, 0.0010 * sgn, -0.003), q + V(-0.005, 0, 0), q],
                   f if key else None)
    # coax: from the U.FL plug over the board edge, down to the sticker
    u = B + UFL + V(0, 0, 0.0004)
    a0 = V(0.0150, 0.0008, Z_POST + z["ant"] + 0.0007)
    F.set_tube(coax, [u, u + V(0.0005, 0.0025, 0.0008), V(u.x + 0.001, 0.0190, u.z - 0.0005), V(u.x, 0.0225, (u.z + a0.z) / 2 + 0.001),
                      V(u.x - 0.002, 0.0170, a0.z + 0.0012), a0 + V(0.004, 0.004, 0.0004), a0], f if key else None)
    # light
    on = 1 - ramp(t, *LED_OFF) + ramp(t, *LED_ON)
    breathe = 1 + 0.10 * math.sin(2 * math.pi * t / 3.0) * on
    vals = ((led_under.bsdf.inputs["Emission Strength"], 9.0 * on * breathe), (led_amber.bsdf.inputs["Emission Strength"], 14.0 * on))
    for sock, val in vals:
        sock.default_value = val
        if key:
            sock.keyframe_insert("default_value", frame=f)
    glow_u.data.energy, glow_t.data.energy = 0.0045 * on * breathe, 0.0010 * on
    # camera: wide while apart, closer once built; sways once per loop, sweeping the finished node from 3 s
    wide = ramp(t, 0.1, 1.3) * (1 - ramp(t, 2.4, 4.5))  # the screws need the headroom until they turn down
    az = 27 - 7 * math.cos(2 * math.pi * (t - 3.1) / SECS)
    el = 27 - 5 * wide
    F.orbit(cam, V(0.004 + 0.004 * wide, 0, 0.0265 + 0.022 * wide), az, el, 0.455 + 0.125 * wide, V(0.012, -0.012, 0.030 + 0.022 * wide))
    if key:
        for o in (SPEAKER, PLATE, POSTRIG, ANT, BOARDRIG, SCREWS, uplug, JPLUG, cam):
            o.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_euler", frame=f)
        cam.data.dof.keyframe_insert("focus_distance", frame=f)
        for g in (glow_u, glow_t):
            g.data.keyframe_insert("energy", frame=f)


for f in range(1, FRAMES + 2):
    pose(f)

F.render(args, exposure=EXPOSURE, blur=not args.no_blur, bounces=(12, 4, 6, 12))
