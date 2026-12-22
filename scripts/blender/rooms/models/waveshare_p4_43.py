"""Waveshare ESP32-P4-WIFI6-Touch-LCD-4.3, the version without camera. Sold without a case: glass, display, board.

    python3 scripts/blender/rooms/models/waveshare_p4_43.py paint OUT_DIR     board textures (Pillow, numpy, scipy)
    device(screen) inside Blender                                             standing in portrait, screen facing -Y

Glass 114.40 x 66.80, active area 94.40 x 56.96, board 102.50 x 60.00 and the part positions with a number come from
Waveshare's dimension drawing. Thicknesses and the remaining parts were measured from the product photographs;
routing is plausible fill. Board layout: seen from the back, USB at the left, origin bottom left, millimetres.
"""

from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "catalog"))
ID = "waveshare-p4-43"
GW, GH, W, H, T = 114.40, 66.80, 102.50, 60.00, 1.6
AW, AH = 94.40, 56.96
GAP = 4.4  # glass back to board
GT = 1.0


def layout():
    import pcb
    import pcb_boards as PB
    pcb.MASKS["royal"] = ("#08244f", "#0c3a72", "#f2f4f3", "#b9b48c")
    b = PB.B(W, H, "royal", r=3, t=T, seed=43, finish="enig")
    for x in (5.25, W - 5.25):
        for y in (5, H - 5):
            b.hole(x, y, 3.0, 3.0)
    b.add("usbc", -.9, H - 21.4, -90)
    b.add("usbc", -.9, 21.4, -90)
    for d in (39.7, 31.35, 23.0):
        b.add("sidebtn", W - d, H, 180)
    b.add("sd", W - 52.0, H - 7.0, 180)
    b.add("module", W - 8.3, H - 19.5, -90, w=13.2, h=16.6, n=10, nb=8, pitch=1.0, shield=(11.4, 10.6, -2.4, 2.0),
          art=dict(art="module", w=13.2, h=16.6, ant=4.6))
    soc = b.add("shield", 56.5, 31.0, w=20.0, h=16.5, t=2.0)
    dsi = b.add("ffc", 40.5, 31.0, 90, n=30, L=20, d=3.6, plastic="white", latch="black")
    csi = b.add("ffc", 73.5, 31.5, -90, n=15, L=12, d=3.6, plastic="white", latch="black")
    hd = b.add("sock", W - 19.7 - 19 * 2.54 / 2, 6.6, nx=20, ny=2)
    b.add("jst", 27.0, 6.0, 0, n=2, pitch=1.25)
    b.add("jst", W - 12.5, 6.2, 0, n=2, pitch=1.25)
    b.add("jst", 22.0, H - 5.0, 180, n=2, pitch=1.25)
    for y in (4.2, H - 4.2):
        b.add("mic", 11.2, y)
    for x, y in ((15.5, 13), (27.5, 45), (66, 47)):
        b.add("ind", x, y, w=4.2, h=4.0, t=1.8)
    u = [b.add("qfn", x, y, w=4, h=4) for x, y in ((18, 38), (18, 26), (76, 50))]
    b.bus(soc, "l", dsi, "t", 10)
    b.bus(soc, "r", csi, "t", 8)
    b.bus(soc, "b", hd, "t", 12)
    b.auto(34, near=[soc, dsi], reach=(.6, 2.4))
    b.auto(30, near=u, reach=(.6, 2.2))
    b.text("ESP32-P4-WIFI6-Touch-LCD-4.3", 78, 19.0, 1.3)
    return b


def paint(out: Path):
    import pcb
    out.mkdir(parents=True, exist_ok=True)
    b = layout()
    pcb.paint_board(b, out, "main")
    pcb.paint_atlas(b, out)
    print("painted", ID)


def device(screen=None, glow=1.6):
    """Portrait, USB end down, screen towards -Y, lower glass edge on z = 0, glass front at y = 0. Returns meshes."""
    import bmesh
    import bpy
    sys.path.insert(0, str(HERE.parents[1] / "films"))
    import film_lib as F
    import pcb_build as pb
    from mathutils import Matrix
    M = .001
    pb.OUT = Path(os.environ.get("HACKSHOP_SCENE_CACHE", "/tmp/hackshop-scene-assets")) / "pcb" / ID
    pb.ATLAS = json.loads((pb.OUT / "atlas.json").read_text())
    pb.LOD = 0
    pb._mat.clear()
    pb._cache.clear()
    # first lying: glass front at z = 0 facing down, everything else above it, long side along X, USB at -X
    base = Matrix.Translation(((-GW / 2 + 3.0) * M, -H / 2 * M, (GT + GAP) * M))
    objs = pb.build(layout(), "main", base)

    def box(name, x0, y0, z0, x1, y1, z1, mat, bev=.1):
        o = F.rbox(name, ((x1 - x0) * M, (y1 - y0) * M, (z1 - z0) * M), ((x0 + x1) / 2 * M, (y0 + y1) / 2 * M, (z0 + z1) / 2 * M), mat, bev * M, 3)
        objs.append(o)
        return o
    glass = F.cover_glass("ws-glass")
    g = F.slab("ws-glass", F.rounded_outline(GW * M, GH * M, 3.2 * M, 16), GT * M, glass, .28 * M, 4)
    objs.append(g)
    white = F.plastic("ws-lcd", "#e3e3df", .35)
    foam = F.plastic("ws-foam", "#101012", .85)
    box("ws-lcd", -GW / 2 + 5.2, -31.2, GT, GW / 2 - 2.4, 31.2, GT + 2.5, white, .3)
    for y in (-27.5, 27.5):
        box("ws-foam", -GW / 2 + 5, y - 2, GT + 2.5, -GW / 2 + 101, y + 2, GT + GAP, foam, 0)
    amber = F.plastic("ws-flex", "#b8691c", .3, coat=.4)
    box("ws-flex", -GW / 2 + 2.2, -9, GT + 1.2, -GW / 2 + 5.4, 9, GT + 1.35, amber, 0)
    post = F.metal("ws-post", "#c9cacb", .28)
    for x in (5.25, W - 5.25):
        for y in (5, H - 5):
            o = F.lathe("ws-post", [(.0013, 0), (.0029, 0), (.003, .0001), (.003, .00375), (.0029, .00385), (.0014, .00385), (.0013, .0037), (.0013, 0)], post, 48)
            o.location = ((-GW / 2 + 3 + x) * M, (-H / 2 + y) * M, (GT + GAP + T) * M)
            objs.append(o)
    # lit picture, just proud of the glass
    s = F.Mat("ws-screen")
    s.set(Base_Color=(.0015, .0016, .002, 1), IOR=1.52)
    s.to(s.dust(.05, .10, 55.0), "Roughness")
    if screen:
        s.to(s.image(screen, "sRGB", ext="EXTEND", interp="Cubic"), "Emission Color").set(Emission_Strength=glow)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    # portrait: picture top is at +X; seen from below (-Z)
    c = [(-AW / 2, AH / 2, 1, 0), (-AW / 2, -AH / 2, 0, 0), (AW / 2, -AH / 2, 0, 1), (AW / 2, AH / 2, 1, 1)]
    f = bm.faces.new([bm.verts.new((x * M, y * M, -.00001)) for x, y, _, _ in c])
    for lp, (_, _, u, v) in zip(f.loops, c):
        lp[uv].uv = (u, v)
    f.normal_update()
    if f.normal.z > 0:
        f.normal_flip()
    objs.append(F.mesh_obj("ws-screen", bm, s))
    bpy.context.view_layer.update()
    # stand up: +X (end away from USB) -> +Z, +Z (back) -> +Y, so +Y -> -X... keep it a proper rotation
    R = Matrix(((0, -1, 0, 0), (0, 0, 1, 0), (1, 0, 0, GW / 2 * M), (0, 0, 0, 1)))
    if R.to_3x3().determinant() < 0:
        R = Matrix(((0, 1, 0, 0), (0, 0, 1, 0), (1, 0, 0, GW / 2 * M), (0, 0, 0, 1)))
    for o in objs:
        if o.parent not in objs:
            o.matrix_world = R @ o.matrix_world
    bpy.context.view_layer.update()
    return objs


if __name__ == "__main__" and len(sys.argv) > 1 and sys.argv[1] == "paint":
    paint(Path(sys.argv[2]))
