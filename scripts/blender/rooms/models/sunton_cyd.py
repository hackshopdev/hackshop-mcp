"""Sunton ESP32-2432S028R, the "Cheap Yellow Display": original revision with one micro-USB port (silkscreen TF V1.2).

    python3 scripts/blender/rooms/models/sunton_cyd.py paint OUT_DIR      board textures and display art (Pillow, numpy, scipy)
    device(screen) inside Blender                                         the board, lying face up

Sizes in millimetres, seen from the display side in landscape: antenna end at the left, USB at the right, origin at the
bottom left corner. Outline, holes and cut-out come from Sunton's own Dimensions.png (86 x 50, holes 3.2 at 4 mm in,
antenna cut-out 18.7 x 6.5); the display module from the JC2432A028N drawing (50 x 69.2 x 2.3, active area 43.2 x 57.6);
the touch film, light sensor and back parts were placed from photographs.
Copper that no photograph shows (the back of the board) is plausible fill.
"""

from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "catalog"))
ID = "sunton-cyd"
W, H, T = 86.0, 50.0, 1.6
NOTCH = (6.5, 15.6, 34.3)  # depth, from y, to y
LCM = (8.25, 77.45)  # x range of the display module, full board height
TP = (8.25, 75.15)  # x range of the touch film
AA = (11.4, 3.4, 69.0, 46.6)  # active area


def outline(mirror=False):
    r, n = 4.0, 12
    pts = []
    for cx, cy, a0 in ((r, r, 180), (W - r, r, 270), (W - r, H - r, 0), (r, H - r, 90)):
        pts += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    d, y0, y1 = NOTCH
    pts += [(0, y1), (d, y1), (d, y0), (0, y0)]
    return [(W - x, y) for x, y in pts][::-1] if mirror else pts


def boards():
    """The two sides as pcb_boards layouts. The back is seen from behind, so its x runs the other way."""
    import pcb
    import pcb_boards as PB
    pcb.MASKS["yellow"] = ("#bcbd1e", "#efb40f", "#f1eee0", "#c3ab4a")
    f = PB.B(W, H, "yellow", r=4, t=T, seed=28, finish="hasl", corners=outline(), stitch=900, trace=.25)
    for x in (4, W - 4):
        for y in (4, H - 4):
            f.hole(x, y, 3.2, 2.35)
    for x, y in ((81.3, 13.2), (81.3, 18.0)):
        f.hole(x, y, .75, .62)
    f.add("pad", 84.0, 11.9, w=1.9, h=1.25, shape="oval", typ="th")
    f.add("pad", 84.0, 19.2, w=1.9, h=1.25, shape="oval", typ="th")
    f.add("pad", 3.6, 9.0, w=2.9, h=1.5, shape="rect", typ="smd")
    f.add("pad", 3.6, 13.0, w=2.9, h=1.5, shape="rect", typ="smd")
    f.rect(1.85, 7.95, 5.35, 14.05, w=.2)
    f.text("R21", 1.05, 11.0, .95, rot=90)
    for i in range(15):
        f.line((7.95, 1.2 + 3.3 * i), (7.95, 3.1 + 3.3 * i), w=.22)
    f.parts_only = True

    b = PB.B(W, H, "yellow", r=4, t=.03, seed=29, finish="hasl", corners=outline(True), outline_passives=True, trace=.2)
    for x in (4, W - 4):
        for y in (4, H - 4):
            b.hole(x, y, 3.2, 2.35)
    b.add("musb", -.45, 16.0, -90)
    b.add("module", 73.1, 24.95, -90, nb=10, shield=(15.8, 17.6, -2.4, 2.35), art=dict(art="module", w=18.0, h=25.5, ant=6.1),
          label=PB.lab(15.5, 17.3, [("ESP32-WROOM-32", 1.1)], ink="shield", x=1.3, y=2.0))
    b.add("sd", 38.4, 7.4, 0)
    b.add("jst", 3.4, 34.6, 90, n=4, pitch=1.25, t=3.3)
    b.add("jst", 55.3, 3.0, 0, n=4, pitch=1.25, t=3.3)
    b.add("jst", 71.4, 3.0, 0, n=4, pitch=1.25, t=3.3)
    b.add("jst", 28.0, 47.0, 180, n=2, pitch=1.25, t=3.3)
    b.add("rgb", 55.4, 12.3, 0, s=5.0)
    b.add("sop", 17.6, 8.2, 0, w=3.9, h=9.9, n=8, label=PB.lab(3, 8, [("CH340C", .8)], x=.4))
    b.add("sop", 48.8, 44.4, 0, w=3.9, h=4.9, n=4)
    b.add("sop", 65.0, 44.3, 90, w=4.4, h=5.0, n=8, pitch=.65)
    b.add("tact", 71.4, 45.6, 90, w=5.6, h=3.2, base="cream", cap="white")
    b.add("tact", 75.9, 45.6, 90, w=5.6, h=3.2, base="cream", cap="white")
    for y in (26.5, 34.5):
        b.add("sop", 18.8, y, 90, w=1.6, h=2.9, n=2, pitch=1.9)
    b.add("diode", 11.6, 27.4, 90, w=2.7, h=1.6, t=1.1)
    for x in (35.3, 37.0, 38.7, 40.3, 42.0, 43.7, 54.0, 55.6):
        b.add("c", x, 46.9, 90, size="0603")
    for x in (67.0, 68.8, 70.5, 72.2, 74.0):
        b.add("r", x, 11.0, 90, size="0603")
    b.text("ESP32-2432S028", 34, 40.6, 1.6)
    return f, b


# ---------------------------------------------------------------- painting


def paint(out: Path):
    import numpy as np
    import pcb
    from PIL import Image, ImageDraw, ImageFont
    from scipy import ndimage as nd
    out.mkdir(parents=True, exist_ok=True)
    front, back = boards()
    route = pcb.route_board
    traces = [([(3.6, 13.0), (3.6, 14.75)], .3), ([(3.6, 14.1), (5.9, 14.1), (6.9, 13.1), (6.9, 9.6), (8.6, 7.9)], .25), ([(3.6, 9.0), (5.9, 9.0), (7.0, 7.9), (7.0, 6.6)], .25),
              ([(4.9, 42.9), (6.2, 42.9), (7.1, 43.9), (9.0, 43.9)], .25), ([(81.3, 13.2), (84.0, 11.9)], .3), ([(81.3, 18.0), (84.0, 19.2)], .3)]
    vias = [(3.6, 14.75, .6), (7.0, 6.6, .6), (4.9, 42.9, .6), (7.1, 44.1, .5), (79.4, 12.3, .5)]
    pcb.route_board = lambda b: (traces, vias, None)
    pcb.paint_board(front, out, "front")
    pcb.route_board = route
    pcb.paint_board(back, out, "back")
    atlas = {}
    pcb.paint_atlas(back, out)
    raw = json.loads((out / "atlas.json").read_text())
    atlas = {k.replace("main-", "back-"): v for k, v in raw.items()}
    (out / "atlas.json").write_text(json.dumps(atlas))
    # the copper pour stops short of the real outline, so bare green-yellow laminate rims every edge and the cut-out
    for key, mirror in (("front", False), ("back", True)):
        im = Image.open(out / f"{key}_alb.png").convert("RGB")
        S = im.width / W
        m = Image.new("L", im.size, 0)
        ImageDraw.Draw(m).polygon([(x * S, (H - y) * S) for x, y in outline(mirror)], fill=255)
        d = nd.distance_transform_edt(np.asarray(m)[::2, ::2] > 127) * 2 / S
        a = np.clip((.46 - d) / .06, 0, 1)
        a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize(im.size, Image.BICUBIC), np.float32)[..., None] / 255
        arr = np.asarray(im, np.float32)
        lam = np.array((196, 197, 36), np.float32)
        bright = arr.mean(-1, keepdims=True) > 205  # silkscreen stays
        arr = np.where(bright, arr, arr * (1 - a) + lam * a)
        Image.fromarray(arr.astype(np.uint8)).save(out / f"{key}_alb.png", compress_level=3)

    # touch film: printed silver border, black surround
    k = 48
    w, h = int((TP[1] - TP[0]) * k), int(H * k)
    im = Image.new("RGB", (w, h), (168, 158, 142))
    d = ImageDraw.Draw(im)
    R = lambda x0, y0, x1, y1, c: d.rectangle([(x0 - TP[0]) * k, (H - y1) * k, (x1 - TP[0]) * k, (H - y0) * k], fill=c)
    R(TP[0], 0, TP[1], H, (112, 106, 96))
    R(TP[0] + .22, .22, TP[1] - .15, H - .22, (171, 161, 145))
    R(TP[0] + 1.35, 1.45, TP[1] - 1.25, H - 1.45, (20, 21, 23))
    R(TP[1] - .72, 14.4, TP[1] - .6, H - 1.3, (70, 66, 60))
    n = np.random.default_rng(2).normal(0, 1.6, (h, w, 1))
    Image.fromarray(np.clip(np.asarray(im, np.float32) + n, 0, 255).astype(np.uint8)).save(out / "touch.png")

    # touch tail: translucent film with silver conductors and three gaps
    w, h = int(2.9 * 80), int(13.0 * 80)
    im = Image.new("RGB", (w, h), (178, 168, 150))
    d = ImageDraw.Draw(im)
    for y0, y1 in ((.8, 6.6), (8.0, 8.8), (10.0, 10.9)):
        d.rectangle([.75 * 80, (13 - y1) * 80, 1.3 * 80, (13 - y0) * 80], fill=(18, 18, 20))
    for y in (7.3, 9.4):
        d.rectangle([1.35 * 80, (13 - y - .3) * 80, w, (13 - y + .3) * 80], fill=(150, 128, 98))
    im.save(out / "tail.png")

    # underside of the radio module's antenna board, seen through the cut-out
    w, h = int(6.6 * 100), int(18.0 * 100)
    im = Image.new("RGB", (h, w), (13, 13, 15))
    d = ImageDraw.Draw(im)
    ink = (206, 208, 206)
    ft = ImageFont.truetype(pcb.FONTS["sans"][0], 190)
    d.text((1475, 150), "HD", font=ft, fill=ink)  # reads from the bottom of the board upwards
    cx, cy, r = 1120, 250, 165
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=ink, width=20)
    d.text((cx, cy), "Pb", font=ImageFont.truetype(pcb.FONTS["sans"][0], 190), fill=ink, anchor="mm")
    d.line([(cx - r * .7, cy + r * .7), (cx + r * .7, cy - r * .7)], fill=ink, width=18)
    d.polygon([(620, 400), (780, 100), (940, 400)], fill=ink)
    d.line([(690, 420), (850, 210)], fill=(13, 13, 15), width=34)
    d.polygon([(740, 340), (800, 230), (850, 330)], fill=(13, 13, 15))
    im.rotate(90, expand=True).save(out / "antenna.png")
    print("painted", ID)


# ---------------------------------------------------------------- Blender


def device(screen=None, glow=1.6, card=False):
    """Lying face up, board corner at the origin, metres, landscape with USB towards +X. Returns the meshes."""
    import bpy
    sys.path.insert(0, str(HERE.parents[1] / "films"))
    import film_lib as F
    import pcb
    import pcb_build as pb
    from mathutils import Matrix
    M = .001
    pb.OUT = Path(os.environ.get("HACKSHOP_SCENE_CACHE", "/tmp/hackshop-scene-assets")) / "pcb" / ID
    pb.ATLAS = json.loads((pb.OUT / "atlas.json").read_text())
    pb.LOD = 0
    pb._mat.clear()
    pb._cache.clear()
    front, back = boards()
    objs = pb.build(front, "front")
    flip = Matrix.Translation((W * M, 0, -(T + .004) * M)) @ Matrix.Rotation(math.pi, 4, "Y")
    objs += pb.build(back, "back", flip)

    def box(name, x0, y0, z0, x1, y1, z1, mat, bev=.1):
        o = F.rbox(name, ((x1 - x0) * M, (y1 - y0) * M, (z1 - z0) * M), ((x0 + x1) / 2 * M, (y0 + y1) / 2 * M, (z0 + z1) / 2 * M), mat, bev * M, 3)
        objs.append(o)
        return o

    def sheet(name, x0, y0, x1, y1, z, mat):
        import bmesh
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new("UVMap")
        f = bm.faces.new([bm.verts.new((x * M, y * M, z * M)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))])
        for lp, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            lp[uv].uv = t
        o = F.mesh_obj(name, bm, mat)
        objs.append(o)
        return o

    def img(name, path, rough, **kw):
        m = F.Mat(name)
        m.to(m.image(path, "sRGB", ext="EXTEND"), "Base Color").set(Roughness=rough, **kw)
        return m
    # display module: foam tape, white moulded frame, glass ledge, flex folded under
    foam = F.plastic("cyd-tape", "#d9d7cf", .8)
    frame = F.plastic("cyd-frame", "#dedcd3", .38, sss=.05)
    metal = F.metal("cyd-can", "#c9c8c4", .3)
    ledge = F.cover_glass("cyd-ledge")
    flex = F.plastic("cyd-flex", "#8a4f2a", .3, coat=.4)
    gold = F.plastic("cyd-kapton", "#c07a1e", .25, coat=.5)
    x0, x1 = LCM
    for y0, y1 in ((.3, 3.3), (H - 3.3, H - .3)):
        box("cyd-tape", x0 + .3, y0, 0, x0 + 65, y1, .3, foam, 0)
    box("cyd-can", x0 + .12, .12, .3, x1 - .25, H - .12, .75, metal, .15)
    box("cyd-frame", x0, 0, .7, x1, H, 2.6, frame, .22)
    box("cyd-glass", 73.9, 2.6, 2.5, x1 - .45, H - 2.6, 2.98, ledge, .05)

    def fold(name, ya, yb, r, xc, mat):
        import bmesh
        bm = bmesh.new()
        n = 14
        prof = [(xc + r * math.sin(math.pi * i / n), 1.55 + r * math.cos(math.pi * i / n)) for i in range(n + 1)]
        prof = [(xc - .9, 1.55 + r)] + prof + [(xc - 3, 1.55 - r)]
        rows = [[bm.verts.new((x * M, y * M, z * M)) for x, z in prof] for y in (ya, yb)]
        for i in range(len(prof) - 1):
            bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
        objs.append(F.mesh_obj(name, bm, mat, smooth=True, sharp=80))
    fold("cyd-flex", 14.0, H - 5.2, 1.05, x1 - .35, flex)
    fold("cyd-tailfold", 6.6, 11.9, 1.2, x1 - .1, gold)
    # resistive touch panel: glass, then the printed film
    side = F.plastic("cyd-touch-edge", "#a9a79c", .25)
    box("cyd-touch", TP[0] + .03, .03, 2.62, TP[1], H - .03, 3.72, side, .08)
    m = img("cyd-film", pb.OUT / "touch.png", .16, IOR=1.5)
    m.to(m.dust(.13, .12, 55.0), "Roughness")
    m.set(Coat_Weight=.0)
    v = m.coord("Object", 1.0)
    m.to(m.bump(m.noise(v, 260.0, 2.0), .05, .00015), "Normal")
    sheet("cyd-film", TP[0] + .06, .06, TP[1] - .03, H - .06, 3.725, m)
    sheet("cyd-tail", 75.1, .9, 77.75, 13.9, 3.0, img("cyd-tail", pb.OUT / "tail.png", .3, Coat_Weight=.3))
    # the picture itself
    s = F.Mat("cyd-screen")
    s.set(Base_Color=(.004, .004, .005, 1), IOR=1.5)
    s.to(s.dust(.13, .12, 55.0), "Roughness")
    if screen:
        c = s.image(screen, "sRGB", ext="EXTEND", interp="Cubic")
        s.to(c, "Emission Color").set(Emission_Strength=glow)
    sheet("cyd-screen", *AA, 3.735, s)
    # light sensor: ceramic chip, wide solder ends, printed track
    cer = F.plastic("cyd-ldr", "#d8d2c6", .4, coat=.5)
    trk = F.plastic("cyd-ldr-track", "#8c2d18", .45)
    tin = F.metal("cyd-tin", "#c9c9c7", .28)
    box("cyd-ldr", 2.35, 8.9, .02, 4.85, 13.1, .62, cer, .08)
    for y0, y1 in ((8.55, 9.95), (12.05, 13.45)):
        box("cyd-ldr-end", 2.28, y0, 0, 4.92, y1, .68, tin, .14)
    for i in range(6):
        x = 2.75 + i * .34
        box("cyd-ldr-t", x, 10.35, .62, x + .13, 11.65, .635, trk, 0)
        if i < 5:
            y = 10.35 if i % 2 else 11.52
            box("cyd-ldr-t", x, y, .62, x + .47, y + .13, .636, trk, 0)
    # shell legs of the USB socket in their slots
    void = F.Mat("cyd-void")
    void.set(Base_Color=(.01, .009, .008, 1), Roughness=.7)
    for y in (11.9, 19.2):
        box("cyd-slot", 83.55, y - .28, 0, 84.45, y + .28, .02, void, 0)
        box("cyd-leg", 83.7, y - .12, 0, 84.25, y + .12, .12, tin, .04)
    # radio module board seen through the cut-out
    a = img("cyd-antenna", pb.OUT / "antenna.png", .42, Coat_Weight=.25, Coat_Roughness=.2)
    sheet("cyd-antenna", .3, NOTCH[1] + .35, 6.9, NOTCH[2] - .35, -T - .05, a)
    bpy.context.view_layer.update()
    return objs


if __name__ == "__main__" and len(sys.argv) > 1 and sys.argv[1] == "paint":
    paint(Path(sys.argv[2]))
