"""Paper, cutting mat and printed faces for bench.py, painted with Pillow.   python3 bench_art.py OUT_DIR"""

import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
SUP = "/System/Library/Fonts/Supplemental/"
BOLD, HAND = SUP + "Arial Bold.ttf", SUP + "Bradley Hand Bold.ttf"


def font(path, cap_px):
    f = ImageFont.truetype(path, 200)
    c = f.getbbox("H")
    return ImageFont.truetype(path, max(6, int(200 * cap_px / (c[3] - c[1]))))


def noise(w, h, cell, seed):
    r = np.random.default_rng(seed)
    small = (r.random((h // cell + 3, w // cell + 3)) * 255).astype(np.uint8)
    return np.asarray(Image.fromarray(small).resize((w, h), Image.BICUBIC), np.float32) / 255


def tear(im, w, h, Z, top_seed=4, left_seed=9):
    """Give a sheet two torn edges and return it with the outline in its alpha."""
    # torn along the top and the left edge, cut on the others
    m = np.zeros((h, w), np.float32)
    xs, ys = np.arange(w), np.arange(h)

    def edge(n, seed, amp):
        r = np.random.default_rng(seed)
        out = np.zeros(n, np.float32)
        for cell, a in ((420, 1.0), (120, .5), (34, .24), (9, .10)):
            k = r.random(n // cell + 4)
            out += np.interp(np.arange(n) / cell, np.arange(len(k)), k) * a
        return out / 1.84 * amp
    top, left = edge(w, top_seed, 4.2 * Z), edge(h, left_seed, 2.6 * Z)
    Y, X = np.meshgrid(ys, xs, indexing="ij")
    dt = np.minimum(Y - top[None, :], X - left[:, None])
    m[dt > 0] = 255
    # torn fibres show the white core of the paper along the tear
    a = np.asarray(im, np.float32)
    core = np.clip(1 - dt / (1.1 * Z * (.5 + noise(w, h, 16, 3))), 0, 1)[..., None]
    a = a * (1 - core) + np.array([252, 251, 247]) * core
    return Image.merge("RGBA", [*Image.fromarray(a.clip(0, 255).astype(np.uint8)).split(), Image.fromarray(m.astype(np.uint8))])


def checklist():
    """Torn 5 mm squared paper, 62 x 84 mm, alpha = the torn outline."""
    Z = 30
    w, h = 62 * Z, 84 * Z
    base = np.ones((h, w, 3), np.float32) * np.array([244, 243, 236], np.float32)
    base += (noise(w, h, 90, 1)[..., None] - .5) * 7 + (noise(w, h, 3, 2)[..., None] - .5) * 5
    im = Image.fromarray(base.clip(0, 255).astype(np.uint8))
    g = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(g)
    for i in range(1, 13):
        d.line([(i * 5 * Z - 40, 0), (i * 5 * Z - 40, h)], fill=120, width=5)
    for j in range(1, 17):
        d.line([(0, j * 5 * Z), (w, j * 5 * Z)], fill=120, width=5)
    im.paste((128, 158, 190), mask=g)
    ink = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(ink)
    rn = random.Random(5)
    f = font(HAND, 5.0 * Z)
    for i, t in enumerate(("Power", "Flash", "Wi-Fi", "Pins")):
        y = (13 + i * 16.2) * Z
        x = (22 + rn.uniform(-.8, .8)) * Z
        lay = Image.new("L", (w, h), 0)
        ImageDraw.Draw(lay).text((x, y), t, font=f, fill=235)
        lay = lay.rotate(rn.uniform(-1.6, 1.2), center=(x, y), resample=Image.BICUBIC)
        ink = ImageChops.lighter(ink, lay)
        d = ImageDraw.Draw(ink)
        cx, cy = 13 * Z, y + 5.6 * Z  # a pen tick with a slight curve
        k = rn.uniform(.92, 1.08)
        a = [(cx - 4.0 * Z * k, cy + .2 * Z), (cx - 2.2 * Z, cy + 1.6 * Z), (cx - 1.2 * Z, cy + 3.2 * Z)]
        b = [(cx - 1.2 * Z, cy + 3.2 * Z), (cx + 1.0 * Z, cy - 1.2 * Z), (cx + 4.6 * Z * k, cy - 4.8 * Z)]
        for p in (a, b):
            pts = []
            for s in range(31):
                u = s / 30
                pts.append(tuple((1 - u) ** 2 * p[0][q] + 2 * u * (1 - u) * p[1][q] + u * u * p[2][q] for q in (0, 1)))
            for q, r in zip(pts, pts[1:]):
                d.line([q, r], fill=240, width=int(.62 * Z))
            for q in pts:
                d.ellipse([q[0] - .3 * Z, q[1] - .3 * Z, q[0] + .3 * Z, q[1] + .3 * Z], fill=240)
    ink = ink.filter(ImageFilter.GaussianBlur(1.6))
    n = noise(w, h, 5, 8)
    ink = Image.fromarray((np.asarray(ink, np.float32) * (.80 + .2 * n)).clip(0, 255).astype(np.uint8))
    im.paste((26, 32, 52), mask=ink)
    tear(im, w, h, Z).save(OUT / "checklist.png")


def mat():
    """A4 cutting mat, 300 x 220 mm, 280 x 200 mm grid. Alpha carries the print so the scene can give it its own gloss."""
    Z = 22
    w, h = 300 * Z, 220 * Z
    a = np.ones((h, w, 3), np.float32) * np.array([24, 92, 74], np.float32)
    a *= (.94 + .12 * noise(w, h, 1400, 2) + .03 * (noise(w, h, 4, 3) - .5))[..., None]
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    pr = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(pr)
    X = lambda v: (10 + v) * Z
    Y = lambda v: (210 - v) * Z
    for i in range(0, 281, 5):
        if i % 10:
            d.line([X(i), Y(0), X(i), Y(200)], fill=48, width=3)
    for j in range(0, 201, 5):
        if j % 10:
            d.line([X(0), Y(j), X(280), Y(j)], fill=48, width=3)
    for i in range(0, 281, 10):
        d.line([X(i), Y(0), X(i), Y(200)], fill=120 if i % 50 else 175, width=5 if i % 50 else 7)
    for j in range(0, 201, 10):
        d.line([X(0), Y(j), X(280), Y(j)], fill=120 if j % 50 else 175, width=5 if j % 50 else 7)
    for i in range(0, 281):
        L = 3.4 if i % 10 == 0 else 2.4 if i % 5 == 0 else 1.5
        for y, s in ((0, -1), (200, 1)):
            d.line([X(i), Y(y), X(i), Y(y + s * L)], fill=205, width=4)
    for j in range(0, 201):
        L = 3.4 if j % 10 == 0 else 2.4 if j % 5 == 0 else 1.5
        for x, s in ((0, -1), (280, 1)):
            d.line([X(x), Y(j), X(x + s * L), Y(j)], fill=205, width=4)
    d.rectangle([X(0), Y(200), X(280), Y(0)], outline=220, width=9)
    for ang in (45, 60):
        t = math.tan(math.radians(ang))
        d.line([X(0), Y(0), X(200 / t), Y(200)], fill=120, width=6)
        d.line([X(280), Y(0), X(280 - 200 / t), Y(200)], fill=120, width=6)
    f = font(BOLD, 1.9 * Z)
    for i in range(0, 29):
        for y in (-5.6, 205.6):
            d.text((X(i * 10), Y(y)), str(i), font=f, fill=215, anchor="mm")
    for j in range(1, 21):
        for x in (-5.8, 285.8):
            d.text((X(x), Y(j * 10)), str(j), font=f, fill=215, anchor="mm")
    p = np.asarray(pr, np.float32) / 255 * (.78 + .22 * noise(w, h, 9, 6))
    b = np.asarray(im, np.float32)
    b = b * (1 - p[..., None]) + np.array([214, 226, 205], np.float32) * p[..., None]
    # knife marks: thin pale cuts, mostly along the grid
    cuts = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(cuts)
    rn = random.Random(12)
    for _ in range(46):
        x, y = rn.uniform(5, 295) * Z, rn.uniform(5, 215) * Z
        an = rn.choice((0, 90, 90, 0, 45)) + rn.gauss(0, 2.5)
        L = rn.uniform(12, 90) * Z
        d.line([x, y, x + L * math.cos(math.radians(an)), y + L * math.sin(math.radians(an))], fill=rn.randint(60, 150), width=rn.choice((2, 2, 3)))
    c = np.asarray(cuts, np.float32) / 255 * .5
    b = b * (1 - c[..., None]) + np.array([92, 142, 122], np.float32) * c[..., None]
    Image.fromarray(b.clip(0, 255).astype(np.uint8)).save(OUT / "mat.png")
    Image.fromarray((255 - np.asarray(cuts)).astype(np.uint8)).save(OUT / "mat-cuts.png")


def meter():
    """Face of an ordinary digital multimeter, 64 x 112 mm (no maker)."""
    Z = 34
    w, h = 64 * Z, 112 * Z
    im = Image.new("RGB", (w, h), (32, 34, 37))
    d = ImageDraw.Draw(im)
    W, Y_, R_ = (226, 226, 220), (232, 176, 60), (206, 66, 48)
    cx, cy = 32 * Z, 66 * Z
    marks = [("OFF", W), ("V~", W), ("V=", W), ("mV", W), ("\u03a9", Y_), ("\u25b7|", Y_), ("Hz", W), ("\u00b5A", W), ("mA", W), ("A", R_)]
    f = font(BOLD, 2.5 * Z)
    for i, (t, col) in enumerate(marks):
        a = math.radians(-90 + (i - (len(marks) - 1) / 2) * 30)
        d.line([cx + 17.6 * Z * math.cos(a), cy + 17.6 * Z * math.sin(a), cx + 19.4 * Z * math.cos(a), cy + 19.4 * Z * math.sin(a)], fill=col, width=int(.45 * Z))
        x, y = cx + 23.6 * Z * math.cos(a), cy + 22.8 * Z * math.sin(a)
        if t == "V=":  # direct current: a line over three dashes
            d.text((x - 1.3 * Z, y), "V", font=f, fill=col, anchor="mm")
            d.line([x + .4 * Z, y - .7 * Z, x + 3.4 * Z, y - .7 * Z], fill=col, width=int(.35 * Z))
            for k in range(3):
                d.line([x + (.4 + k * 1.1) * Z, y + .5 * Z, x + (1.2 + k * 1.1) * Z, y + .5 * Z], fill=col, width=int(.35 * Z))
        elif t == "\u25b7|":
            d.polygon([(x - 1.6 * Z, y - 1.5 * Z), (x - 1.6 * Z, y + 1.5 * Z), (x + 1 * Z, y)], outline=col, width=int(.35 * Z))
            d.line([x + 1.1 * Z, y - 1.5 * Z, x + 1.1 * Z, y + 1.5 * Z], fill=col, width=int(.35 * Z))
            d.line([x - 2.7 * Z, y, x + 2.4 * Z, y], fill=col, width=int(.35 * Z))
        else:
            d.text((x, y), t, font=ImageFont.truetype(SUP + "Arial Bold.ttf", int(f.size * (.92 if len(t) > 2 else 1))), fill=col, anchor="mm")
    f2 = font(BOLD, 2.0 * Z)
    for x, t, col in ((13, "10A", R_), (32, "COM", W), (51, "V\u03a9mA", R_)):
        d.text((x * Z, 92.5 * Z), t, font=f2, fill=col, anchor="mm")
    im.save(OUT / "meter.png")
    # the LCD, switched off: faint ghosts of the segments
    Z = 40
    w, h = 50 * Z, 22 * Z
    im = Image.new("RGB", (w, h), (150, 160, 146))
    d = ImageDraw.Draw(im)
    for k in range(4):
        x, y, a, b = (7 + k * 10.6) * Z, 4.2 * Z, 6.0 * Z, 13.2 * Z
        t, c = 1.25 * Z, (143, 153, 139)
        for r in ((x, y, x + a, y + t), (x, y + b / 2 - t / 2, x + a, y + b / 2 + t / 2), (x, y + b - t, x + a, y + b), (x, y, x + t, y + b), (x + a - t, y, x + a, y + b)):
            d.rectangle(r, fill=c)
    im.save(OUT / "meter-lcd.png")


def grid():
    """5 mm squared notebook page, 105 x 148 mm."""
    Z = 30
    w, h = 105 * Z, 148 * Z
    a = np.ones((h, w, 3), np.float32) * np.array([243, 241, 232], np.float32)
    a += (noise(w, h, 300, 4)[..., None] - .5) * 6 + (noise(w, h, 3, 5)[..., None] - .5) * 4
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    g = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(g)
    for i in range(21):
        d.line([(i * 5 + 2.5) * Z, 0, (i * 5 + 2.5) * Z, h], fill=120, width=5)
    for j in range(30):
        d.line([0, (j * 5 + 1.5) * Z, w, (j * 5 + 1.5) * Z], fill=120, width=5)
    im.paste((140, 164, 186), mask=g)
    im.save(OUT / "grid.png")


def cost_note():
    """What the print cost, on torn squared paper, 74 x 74 mm: 2 cents a gram, 2 cents an hour."""
    grams, hours = 42, 3
    rows = (("Phone stand", ""), (f"{grams} g PLA", f"{grams * 2}\u00a2"), (f"{hours} h power", f"{hours * 2}\u00a2"), ("Total", f"{grams * 2 + hours * 2}\u00a2"))
    Z = 34
    w, h = 74 * Z, 74 * Z
    base = np.ones((h, w, 3), np.float32) * np.array([244, 243, 236], np.float32)
    base += (noise(w, h, 90, 11)[..., None] - .5) * 7 + (noise(w, h, 3, 12)[..., None] - .5) * 5
    im = Image.fromarray(base.clip(0, 255).astype(np.uint8))
    g = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(g)
    for i in range(1, 15):
        d.line([(i * 5 * Z, 0), (i * 5 * Z, h)], fill=120, width=5)
        d.line([(0, i * 5 * Z), (w, i * 5 * Z)], fill=120, width=5)
    im.paste((128, 158, 190), mask=g)
    ink = Image.new("L", (w, h), 0)
    rn = random.Random(3)
    f = font(HAND, 4.6 * Z)
    for (a, b), y in zip(rows, (17, 31, 43.5, 60.5)):
        for t, x, an in ((a, 9, "ls"), (b, 67, "rs")):
            lay = Image.new("L", (w, h), 0)
            ImageDraw.Draw(lay).text(((x + rn.uniform(-.6, .6)) * Z, y * Z), t, font=f, fill=238, anchor=an, stroke_width=1, stroke_fill=238)
            ink = ImageChops.lighter(ink, lay.rotate(rn.uniform(-.9, 1.1), center=(x * Z, y * Z), resample=Image.BICUBIC))
    d = ImageDraw.Draw(ink)
    for x0, x1, y in ((9, 42, 20.2), (9, 68, 48.6)):  # underline, sum line
        pts = [((x0 + (x1 - x0) * u / 40) * Z, (y + .25 * math.sin(u / 7) - .012 * u) * Z) for u in range(41)]
        d.line(pts, fill=235, width=int(.55 * Z), joint="curve")
    ink = ink.filter(ImageFilter.GaussianBlur(1.6))
    ink = Image.fromarray((np.asarray(ink, np.float32) * (.80 + .2 * noise(w, h, 5, 18))).clip(0, 255).astype(np.uint8))
    im.paste((26, 32, 52), mask=ink)
    tear(im, w, h, Z, 21, 22).save(OUT / "cost-note.png")


SEG = {"0": "abcdef", "2": "abged", "4": "fgbc"}


def scale_lcd():
    """Pocket scale display, 46 x 18 mm: 42.0 g."""
    Z = 60
    w, h = 46 * Z, 18 * Z
    im = Image.new("RGB", (w, h), (166, 180, 160))
    d = ImageDraw.Draw(im)
    A, B, T, S = 7.2 * Z, 12.4 * Z, 1.35 * Z, .16

    def digit(ch, x, y, col, ghost):
        q = lambda u, v: (x + u + (B - v) * S * .6, y + v)
        g = .16 * Z
        H = lambda v: [q(g + T, v - T / 2), q(A - g - T, v - T / 2), q(A - g - T / 2, v), q(A - g - T, v + T / 2), q(g + T, v + T / 2), q(g + T / 2, v)]
        V_ = lambda u, v0, v1: [q(u, v0 + g), q(u + T / 2, v0 + g + T / 2), q(u + T / 2, v1 - g - T / 2), q(u, v1 - g), q(u - T / 2, v1 - g - T / 2), q(u - T / 2, v0 + g + T / 2)]
        on = SEG.get(ch, "")
        for n, poly in dict(a=H(T / 2), g=H(B / 2), d=H(B - T / 2), f=V_(T / 2, T / 2, B / 2), b=V_(A - T / 2, T / 2, B / 2), e=V_(T / 2, B / 2, B - T / 2), c=V_(A - T / 2, B / 2, B - T / 2)).items():
            d.polygon(poly, fill=col if n in on else ghost)
    ghost, dark = (160, 174, 154), (24, 29, 26)
    for i, ch in enumerate(" 420"):
        digit(ch, (3.2 + i * 8.9) * Z, 2.8 * Z, dark, ghost)
    x = (3.2 + 3 * 8.9 - .85) * Z
    d.ellipse([x - .62 * Z, 14.0 * Z, x + .62 * Z, 15.24 * Z], fill=dark)
    d.text((42.4 * Z, 15.2 * Z), "g", font=font(BOLD, 3.6 * Z), fill=dark, anchor="ms")
    im.filter(ImageFilter.GaussianBlur(1.5)).save(OUT / "scale-lcd.png")


def coins():
    """Relief of three made-up coins: a rim, beads and the value. White is high."""
    for v in ("25", "10", "5"):
        n = 1400
        im = Image.new("L", (n, n), 60)
        d = ImageDraw.Draw(im)
        c = n / 2
        for i in range(56):
            a = i / 56 * math.tau
            d.ellipse([c + .845 * c * math.cos(a) - 13, c + .845 * c * math.sin(a) - 13, c + .845 * c * math.cos(a) + 13, c + .845 * c * math.sin(a) + 13], fill=150)
        d.text((c, c), v, font=font(SUP + "Times New Roman Bold.ttf", n * .33), fill=190, anchor="mm")
        for s in (-1, 1):  # a plain bar over and under the number
            d.rounded_rectangle([c - n * .17, c + s * n * .315 - 9, c + n * .17, c + s * n * .315 + 9], 9, fill=140)
        im = im.filter(ImageFilter.GaussianBlur(5))
        d = ImageDraw.Draw(im)
        im.save(OUT / f"coin-{v}.png")


for fn in (checklist, mat, meter, grid, cost_note, scale_lcd, coins):
    fn()
