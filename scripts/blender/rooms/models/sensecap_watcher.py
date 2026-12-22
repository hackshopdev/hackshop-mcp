"""Seeed SenseCAP Watcher, white W1-B, on its own ball stand, from Seeed's shell STEP (Seeed-Studio/OSHW-SenseCAP-Watcher).

Mesh it first (step_mesh.py): ids 22,23,24,25,26,27,29,38,40,44,45. 44 is the ball arm and 45 the round plate of the stand that comes
in the box; posed like Seeed's own photo (W1-B data sheet, product_pdf/113991275.pdf): plate flat, device leaning back on the ball.
"""

import math

import film_lib as F
from mathutils import Matrix, Vector

from . import desk_common as C

KEEP = "22,23,24,25,26,27,29,38,40,44,45"
BALL = Vector((0.0, 0.0242, -0.0100))  # ball centre in the device's frame


def build(cache, screen, glow=1.5, lean=30.0):
    P = C.solids(cache / "cad/sensecap-watcher-occ.obj", ((1, 0, 0), (0, -1, 0), (0, 0, -1)))
    white = F.plastic("wat-white", "#ecebe8", 0.40, grain=6000.0, grain_depth=0.000008, sss=0.05)
    black = F.plastic("wat-wheel", "#1a1a1c", 0.5)
    g = C.glass("wat-glass", 0.04, 0.12)
    mats = {22: white, 26: white, 44: white, 45: white, 38: black, 40: F.plastic("wat-cam", "#0d0d0f", 0.35), 29: g, 23: C.glass("wat-window", 0.03, 0.03),
            25: F.plastic("wat-mic", "#3a3b3f", 0.55), 24: F.plastic("wat-led", "#a9abad", 0.35, coat=0.5), 27: F.metal("wat-nut", "#b88a4a", 0.3)}
    dev, plate = [], []
    for k, o in P.items():
        (plate if k == 45 else dev).append(C.dress(o, mats[k], f"wat-{k}", 28, 0.0001 if k in (22, 26, 45) else 0))
    m = C.lit("wat-screen", screen, glow, 0.04, 0.12)
    s = F.disc("wat-screen", 0.0184, m)
    s.data.transform(Matrix.Translation((0, -0.01704, 0)) @ Matrix.Rotation(math.radians(90), 4, "X"))
    dev.append(s)
    # lens behind the camera window: dark barrel ring, coated glass, small pupil
    c = Vector((-0.0239, -0.01724, 0.0284))
    for r, d, mat in ((0.0032, 0.0, F.plastic("wat-barrel", "#1c1c1f", 0.35)), (0.0022, 0.00004, F.plastic("wat-lens", "#0a0c14", 0.05, coat=1.0)),
                      (0.0009, 0.00008, F.plastic("wat-pupil", "#1b2440", 0.03, coat=1.0))):
        q = F.disc("wat-lens", r, mat, 96)
        q.data.transform(Matrix.Translation(c - Vector((0, d, 0))) @ Matrix.Rotation(math.radians(90), 4, "X"))
        dev.append(q)
    for i in (-1, 0, 1):  # three microphone holes in the dark window
        q = F.disc("wat-mic-hole", 0.00055, F.plastic("wat-hole", "#050505", 0.8), 32)
        q.data.transform(Matrix.Translation((-0.006 + i * 0.0026, -0.01676, 0.031)) @ Matrix.Rotation(math.radians(90), 4, "X"))
        dev.append(q)
    tip = Matrix.Translation((0, 0, 0)) @ Matrix.Rotation(math.radians(-lean), 4, "X") @ Matrix.Translation(-BALL)
    for o in dev:
        o.data.transform(tip)
    flat = Matrix.Rotation(math.radians(-90), 4, "X") @ Matrix.Translation(-BALL)  # plate's outer face (+Y) down
    for o in plate:
        o.data.transform(flat)
    z = C.lowest(plate)
    for o in dev + plate:
        o.data.transform(Matrix.Translation((0, 0, -z)))
    return C.rig(dev + plate, "watcher"), dev, plate
