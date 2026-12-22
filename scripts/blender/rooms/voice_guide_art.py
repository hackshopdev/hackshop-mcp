"""The microphone side of the reSpeaker Lite v1.1, painted from Seeed's own photo of it.   python3 voice_guide_art.py OUT_DIR

Every position was read off the wiki's labelled photo (12.2 px per mm): https://wiki.seeedstudio.com/xiao_respeaker/
The faint copper routing under the mask is generated, not Seeed's. Seen from above with the two buttons nearest you.
"""

import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
K = 4  # texture px per photo px: 48.8 per mm
X0, Y0 = 916 - 41 * 12.2, 533.5 - 17 * 12.2
W, H = int(82 * 12.2 * K), int(34 * 12.2 * K)
P = lambda x, y: ((x - X0) * K, (y - Y0) * K)
AV = "/System/Library/Fonts/Avenir Next.ttc"
ROUND = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"

VIAS = [(695, 363), (695, 394), (887, 362), (971, 376), (618, 449), (784, 446), (859, 451), (1043, 429), (1019, 439), (997, 446),
        (1037, 457), (631, 510), (768, 503), (973, 548), (1013, 547), (990, 571), (749, 578), (842, 629), (917, 632), (955, 632),
        (993, 632), (1030, 632), (884, 667), (917, 667), (955, 667), (993, 667), (1030, 667), (755, 703), (993, 707), (1061, 483),
        (1129, 497), (1204, 519), (1235, 519), (1266, 519), (1204, 550), (1235, 550), (1266, 550)]
ROWS = [(x, 441) for x in (1196, 1227, 1258, 1289, 1320, 1351, 1382)] + [(x, 628) for x in (1195, 1226, 1257, 1289, 1320, 1351, 1382)]
FOOT = [(x, 719) for x in (1048, 1073, 1097, 1121, 1145)] + [(x, 720) for x in (1191, 1216, 1240, 1265, 1289, 1313, 1338, 1362)]
SQUARE = {1048, 1191, 1338}


def layer():
    return Image.new("L", (W, H), 0)


copper, silk, gold, dark = layer(), layer(), layer(), layer()
dc, ds, dg, dk = (ImageDraw.Draw(i) for i in (copper, silk, gold, dark))


def dot(d, x, y, r, f=255):
    x, y = P(x, y)
    d.ellipse([x - r * K, y - r * K, x + r * K, y + r * K], fill=f)


def text(s, x, y, cap, path=AV, index=0, rot=0, track=0.0):
    """Centred on (x, y); cap height in photo px."""
    f = ImageFont.truetype(path, 300, index=index)
    b = f.getbbox("H")
    f = ImageFont.truetype(path, int(300 * cap * K / (b[3] - b[1])), index=index)
    w = int(sum(f.getlength(c) + track * K for c in s)) + 20
    h = int(cap * K * 2.4)
    im = Image.new("L", (w, h), 0)
    d, cx = ImageDraw.Draw(im), 6.0
    for c in s:
        d.text((cx, h / 2), c, font=f, fill=255, anchor="lm")
        cx += f.getlength(c) + track * K
    im = im.rotate(rot, expand=True, resample=Image.BICUBIC)
    px, py = P(x, y)
    silk.paste(255, (int(px - im.width / 2), int(py - im.height / 2)), im)


rn = random.Random(7)
for _ in range(120):  # routing, only just visible through the black mask
    x, y = rn.uniform(430, 1400), rn.uniform(340, 730)
    pts, a = [P(x, y)], rn.choice((0, 90, 180, 270))
    for _ in range(rn.randint(2, 4)):
        n = rn.uniform(12, 90)
        x, y = min(1408, max(424, x + n * math.cos(math.radians(a)))), min(733, max(334, y + n * math.sin(math.radians(a))))
        pts.append(P(x, y))
        a += rn.choice((-45, 45))
    for k in range(rn.choice((1, 1, 2, 4))):
        dc.line([(p[0] + k * 5 * K * .9, p[1] + k * 5 * K * .9) for p in pts], fill=255, width=int(1.6 * K), joint="curve")
for _ in range(260):
    dot(dc, rn.uniform(424, 1408), rn.uniform(334, 733), 1.4)

for x, y in VIAS:
    dot(dg, x, y, 7.3)
for x, y in ROWS + [(438, 661), (525, 661)]:
    dot(dg, x, y, 9.6)
    dot(dk, x, y, 5.6)
for x, y in FOOT:
    if x in SQUARE:
        a, b = P(x, y)
        dg.rounded_rectangle([a - 8.6 * K, b - 8.6 * K, a + 8.6 * K, b + 8.6 * K], 1.5 * K, fill=255)
    else:
        dot(dg, x, y, 8.6)
    dot(dk, x, y, 4.4)
for x, y in ((434, 349), (487, 349), (434, 454), (487, 454)):  # the shell legs of the XMOS chip's USB-C socket
    a, b = P(x, y)
    dg.rounded_rectangle([a - 13 * K, b - 7 * K, a + 13 * K, b + 7 * K], 7 * K, fill=255)
    dk.rounded_rectangle([a - 8.5 * K, b - 3 * K, a + 8.5 * K, b + 3 * K], 3 * K, fill=255)
for x, y in ((480, 366), (480, 436)):
    dot(dk, x, y, 3.6)

text("seeed studio", 711, 478, 23, index=0, track=.4)
text("ReSpeaker Lite", 712, 556, 24, index=5, track=.6)
for s, x, y, c in (("RGB", 920, 508, 10.5), ("Mute", 914, 583, 10.5), ("Usr", 1281, 702, 7.5), ("Mute", 1374, 702, 7.5), ("MIC 1", 484, 582, 11), ("MIC 2", 1349, 582, 11)):
    text(s, x, y, c, ROUND, track=.8)
text("Power", 447, 397, 10.5, ROUND, rot=90, track=.8)
text("Power", 1385, 399, 10.5, ROUND, rot=90, track=.8)
for cx in (482.5, 1350.5):
    for i, h in enumerate((4, 14, 24, 34, 24, 14, 4)):
        a, b = P(cx + (i - 3) * 9, 486)
        ds.rounded_rectangle([a - 1.9 * K, b - h / 2 * K, a + 1.9 * K, b + h / 2 * K], 1.9 * K, fill=255)
for i in range(29):  # dotted corner
    for j in range(29):
        if j >= i:
            dot(ds, 419 + i * 5, 597 + j * 4.9, 1.5)
dot(ds, 900, 517, 2.4)
a, b = P(914, 562)  # outline round the mute light
ds.rounded_rectangle([a - 19 * K, b - 9 * K, a + 19 * K, b + 9 * K], 6 * K, outline=255, width=int(2 * K))
# the white patch: aerial-like bars and dots left open in the ink
a, b = P(1006, 453)
c, d = P(1169, 615)
ds.rectangle([a, b, c, d], fill=255)


def bar(x0, y0, x1, y1):
    p, q = P(x0, y0), P(x1, y1)
    ds.rectangle([p[0], p[1], q[0], q[1]], fill=0)


for r in ((1022, 467, 1152, 473), (1022, 467, 1028, 508), (1146, 467, 1152, 508), (1022, 533, 1028, 601), (1022, 595, 1108, 601),
          (1118, 595, 1152, 601), (1146, 533, 1152, 601), (1022, 533, 1058, 539), (1118, 533, 1152, 539), (1102, 566, 1108, 601)):
    bar(*r)
for i, x in enumerate((1056, 1070, 1084, 1097, 1111, 1124)):
    bar(x - 2.4, 528, x + 2.4, (558, 583, 566, 570, 566, 556)[i])
    for y in (499, 510, 521):
        bar(x - 2.4, y - 2.4, x + 2.4, y + 2.4)
bar(1064, 453, 1072, 467)
for y in range(470, 600, 14):
    dot(ds, 1014, y, 2.0, 0)
for x, y in VIAS:  # ink stays clear of the gold
    dot(ds, x, y, 9.4, 0)

r = np.random.default_rng(2)
n = np.asarray(Image.fromarray((r.random((H // 260 + 2, W // 260 + 2)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255
f = lambda im, b=.8: np.asarray(im.filter(ImageFilter.GaussianBlur(b)), np.float32)[..., None] / 255
base = np.array([27, 28, 31], np.float32) * (.95 + .10 * n[..., None])
base += np.array([9, 9, 10], np.float32) * f(copper, 1.6)
for m, col in ((silk, (226, 227, 224)), (gold, (214, 172, 98)), (dark, (12, 11, 10))):
    a = f(m)
    base = base * (1 - a) + np.array(col, np.float32) * a
Image.fromarray(base.clip(0, 255).astype(np.uint8)).save(OUT / "mic-side.png")
Image.fromarray(((f(gold) * (1 - f(dark)))[..., 0] * 255).astype(np.uint8)).save(OUT / "mic-side-gold.png")
hgt = 128 + 70 * f(copper, 1.6) + 60 * f(silk) + 40 * f(gold) - 128 * f(dark)
Image.fromarray(hgt[..., 0].clip(0, 255).astype(np.uint8)).save(OUT / "mic-side-height.png")
