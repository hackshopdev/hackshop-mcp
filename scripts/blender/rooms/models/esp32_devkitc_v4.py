"""Espressif ESP32-DevKitC V4 with ESP32-WROOM-32E, laid out from Espressif's own annotated photo of the board.

Positions were measured on the photo in the user guide (14.63 px per mm, the 48.2 x 27.9 mm outline as the ruler):
https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html
The routing under the solder mask is generated, not Espressif's.

    PCB_WORK=DIR python3 esp32_devkitc_v4.py     paint the board's textures into DIR/esp32-devkitc-v4
    in a scene: import esp32_devkitc_v4; R.board("esp32-devkitc-v4")
"""

import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "catalog"))
import pcb_boards as PB  # noqa: E402

ID = "esp32-devkitc-v4"
_fp = PB.fp


def fp(p):
    rect = lambda w, h: (-w / 2, -h / 2, w / 2, h / 2)
    k = p["kind"]
    if k == "sot23":  # one lead at +y, two at -y
        return [(0, 1.25, .75, 1.0, "rect", "smd", "t"), (-.95, -1.25, .75, 1.0, "rect", "smd", "b"), (.95, -1.25, .75, 1.0, "rect", "smd", "b")], rect(3.0, 3.4)
    if k == "sod":  # small two-lead diode, leads at +-y
        w, h = p["w"], p["h"]
        return [(0, s * (h / 2 + .22), w * .6, .6, "rect", "smd", "t" if s > 0 else "b") for s in (-1, 1)], rect(w, h + 1.0)
    if k == "key":  # side-tabbed push button, tabs at +-y
        return [(0, s * 2.45, 1.45, 1.1, "rect", "smd", "t" if s > 0 else "b") for s in (-1, 1)], rect(3.0, 5.6)
    return _fp(p)


PB.fp = fp
FONT = "devkit"


def board():
    b = PB.B(27.9, 48.2, "navy", seed=53, r=1.0, stitch=2.6, trace=.13, font=FONT)
    m = b.add("module", 13.95, 41.72, nb=10, shield=(16.1, 18.1, -2.75, 2.25),
              art=dict(art="module", w=18.0, h=25.5, ant=6.1, lam="#15161c", cu="#1b1c23"),
              label=dict(PB.lab(15.7, 17.7, [], ink="shield"), art="lid32e"))
    rails = ("3V3 EN VP VN 34 35 32 33 25 26 27 14 12 GND 13 D2 D3 CMD 5V".split(),
             "GND 23 22 TX RX 21 GND 19 18 5 17 16 4 0 2 15 D1 D0 CLK".split())
    for x, tx, names, rot in ((1.15, 2.85, rails[0], -90), (26.7, 25.0, rails[1], 90)):
        b.add("hdr", x, 46.96 - 22.86, -90, nx=19, down=True, pad=1.6)
        for i, t in enumerate(names):
            b.text(t, tx, 46.96 - i * 2.54, .98, rot, bold=True)
    u = b.add("musb", 13.8, -1.35)
    b.add("key", 5.9, 3.65)
    b.add("key", 21.95, 3.65)
    b.text("EN", 5.9, 8.35, 1.0, bold=True)
    b.text("Boot", 21.8, 8.35, 1.0, bold=True)
    q = b.add("qfn", 13.9, 12.2, w=5, h=5, dot=False, label=dict(PB.lab(3.2, 2.6, [("CP2102N", .5), ("A02R5J", .5), ("2441 A", .5)], x=.1), rot=-90, dx=-.35))
    b.add("sot223", 13.9, 19.2, -90, label=dict(PB.lab(4.6, 2.5, [("MN4", .72), ("S214C", .72)], align="c"), rot=0))
    b.add("sot23", 21.6, 19.5, label=PB.lab(1.8, .7, [("1YC", .5)], align="c"))
    b.add("sot23", 21.6, 11.6, 180, label=PB.lab(1.8, .7, [("1YC", .5)], align="c"))
    b.add("led", 6.1, 13.3, 90, size="0603", hue="amber")
    b.add("r", 6.1, 10.3, 90, size="0603")
    for x, y in ((6.1, 21.1), (8.3, 21.1), (8.3, 17.5)):
        b.add("c", x, y, 90, size="0805", body="mlcc")
    for y, k in ((18.6, "c"), (17.55, "r"), (16.5, "c")):
        b.add(k, 6.2, y, size="0603")
    for y, k in ((14.7, "c"), (13.75, "c"), (12.8, "r"), (11.85, "r")):
        b.add(k, 9.05, y, size="0603" if y > 14 else "0402")
    for x in (8.6, 9.5):
        b.add("r", x, 10.25, 90, size="0402")
    b.add("sod", 9.0, 8.3, 90, w=1.25, h=1.7, t=.95)
    for x in (12.3, 13.7, 15.1):
        b.add("sod", x, 7.85, w=.85, h=1.2, t=.6)
    b.add("c", 8.45, 6.4, 90, size="0603")
    b.add("r", 19.2, 6.4, 90, size="0402")
    for y in (14.2, 9.9):
        for x in (17.9, 18.8):
            b.add("r", x, y, 90, size="0402")
    for i in range(4):  # the pads for the longer WROVER module
        for x in (5.4, 22.5):
            b.add("pad", x, 23.9 + i * 1.27, w=2.0, h=.9, shape="rect")
    R = lambda *a: b.rect(*a, w=.16)
    b.line((3.9, 47.5), (3.9, 23.1), (24.0, 23.1), (24.0, 47.5), w=.16)
    R(5.25, 19.45, 6.95, 22.75)
    R(7.45, 19.45, 9.15, 22.75)
    R(5.0, 15.85, 7.4, 19.2)
    R(7.55, 15.85, 9.1, 19.2)
    b.line((9.5, 15.85), (16.1, 15.85), (16.1, 16.9), (18.55, 16.9), (18.55, 21.55), (16.1, 21.55), (16.1, 22.65), (9.5, 22.65), (9.5, 15.85), w=.16)
    R(19.7, 17.5, 23.45, 21.5)
    R(19.7, 9.5, 23.45, 13.6)
    R(7.9, 9.15, 10.15, 15.4)
    R(5.5, 9.2, 6.75, 11.3)
    b.line((5.3, 14.3), (5.3, 14.85), (7.0, 14.85), (7.0, 13.7), w=.16)
    b.line((7.0, 12.4), (7.0, 11.65), (5.3, 11.65), (5.3, 12.4), w=.16)
    R(17.3, 13.25, 19.45, 15.4)
    R(17.3, 8.85, 19.45, 11.0)
    R(7.75, 5.3, 9.15, 7.55)
    R(18.65, 5.3, 19.75, 7.45)
    for cx in (5.9, 21.95):
        for s in (-1, 1):
            b.line((cx + s * .95, 6.0), (cx + s * 1.65, 6.0), (cx + s * 1.65, 1.7), (cx + s * 1.1, 1.7), w=.16)
    b.line((11.2, 15.1), (11.2, 15.0), (12.0, 15.0), w=.16)
    b.bus(m, "b", q, "t", 5, 3)
    b.bus(q, "b", u, "t", 4)
    return b


PB.BOARDS[ID] = board

import pcb  # noqa: E402

pcb.fp = fp
_art = pcb.art


def art(L, w, h, Z):
    if L["art"] != "lid32e":
        return _art(L, w, h, Z)
    import random
    from PIL import Image, ImageDraw, ImageFont
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    reg, bold = pcb.FONTS["sans"]

    def t(s, x, y, cap, f=reg, width=None):
        """Cap height in mm, x and top y in mm from the lid's top left."""
        k = ImageFont.truetype(f, 200)
        c = k.getbbox("H")
        k = ImageFont.truetype(f, int(200 * cap * Z / (c[3] - c[1])))
        c = k.getbbox("H")
        im = Image.new("L", (int(k.getlength(s)) + 4, c[3] + 20), 0)
        ImageDraw.Draw(im).text((0, 0), s, font=k, fill=255)
        im = im.crop((0, c[1], im.width, im.height))
        if width:
            im = im.resize((int(width * Z), im.height), Image.LANCZOS)
        m.paste(im, (int(x * Z), int(y * Z)), im)
    t("ESPRESSIF", 5.2, .85, 1.35, bold, 7.4)
    t("ESP32-WROOM-32E", 2.2, 3.3, .85, reg, 11.6)
    t("CE", 4.4, 5.0, 1.35, reg)
    t("R 217-204070", 9.6, 5.45, .5, reg)
    t("R-C-es5-ESP32WROOM32E", 2.45, 7.5, .5, reg, 6.3)
    t("FCC ID:2AC7Z-ESP32WROOM32E", .9, 9.65, .5, reg, 9.7)
    t("IC ID:21098-ESPWROOM32E", .9, 10.65, .5, reg, 8.0)
    t("CMIIT ID:2020DP2713", .9, 11.7, .5, reg, 6.1)
    t("MGN4", 3.95, 15.2, .8, reg)
    n, s, x0, y0 = 16, 5.15, 9.7, 11.3
    c, rn = s / n, random.Random(3)
    for i in range(n):
        for j in range(n):
            if i == 0 or j == 0 or (j == n - 1 and i % 2 == 0) or (i == n - 1 and j % 2 == 0) or (0 < i < n - 1 and 0 < j < n - 1 and rn.random() < .5):
                d.rectangle([(x0 + i * c) * Z, (y0 + s - (j + 1) * c) * Z, (x0 + (i + 1) * c) * Z, (y0 + s - j * c) * Z], fill=255)
    ink, a = pcb.INKS["shield"]
    return Image.merge("RGBA", [Image.new("L", (w, h), v) for v in ink] + [m.point(lambda v: int(v * a))])


pcb.art = art

if pcb.in_blender():
    import pcb_build as pb  # noqa: E402

    pb.fp = fp

    def k_sot23(g, p):
        t = 1.0
        pb.gull(g, 0, .62, "t", .42, .75, .5, .13)
        for x in (-.95, .95):
            pb.gull(g, x, -.62, "b", .42, .75, .5, .13)
        g.box(0, 0, .06, 2.9, 1.35, t, "epoxy", .07)
        pb.label(g, p, t + .066)

    def k_sod(g, p):
        w, h, t = p["w"], p["h"], p["t"]
        for s in (-1, 1):
            g.box(0, s * (h / 2 + .15), .02, w * .42, .62, .14, "tin", .03)
            g.fillet(0, s * (h / 2 + .42), w * .5, .2, .12, "t" if s > 0 else "b")
        g.box(0, 0, .06, w, h, t - .06, "epoxy", .06)

    def k_key(g, p):
        w, h = 3.0, 4.0
        g.box(0, 0, .05, w - .1, h - .1, 1.0, "black", .08)
        g.prism(pb.rr(w, h, .25, 4), .55, 1.45, "steel", holes=[pb.circle(0, 0, 1.06, 40)])
        for s in (-1, 1):
            g.tube([(0, s * (h / 2 - .1), 1.0), (0, s * (h / 2 + .1), .9), (0, s * (h / 2 + .2), .12), (0, s * (h / 2 + .85), .09)], 1.2, .14, "tin")
            g.fillet(0, s * (h / 2 + .85), 1.3, .3, .14, "t" if s > 0 else "b")
        g.cyl(0, 0, .8, .95, 1.2, "black", 40, bev=.14)
    pb.k_sot23, pb.k_sod, pb.k_key = k_sot23, k_sod, k_key
else:
    F = Path(os.environ.get("DEJAVU", "/usr/share/fonts/truetype/dejavu"))  # the silkscreen's dotted-zero lettering
    pcb.FONTS[FONT] = (str(F / "DejaVuSansMono.ttf"), str(F / "DejaVuSansMono-Bold.ttf"))

if __name__ == "__main__":
    pcb.cmd_paint([ID])
