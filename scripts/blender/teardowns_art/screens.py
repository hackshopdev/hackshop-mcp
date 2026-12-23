"""Art for the `screens` teardown pictures: python3 screens.py <paint dir> [slug ...]

Everything shown is invented sample data; no maker's interface, logo or photograph is copied.
macOS system fonts; writes PNGs to <paint dir>/<slug>/.
"""
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

OUT = Path(sys.argv[1])
SFD = "/System/Library/Fonts/"


def font(size, name="SFNS.ttf", wght=None, index=0):
    f = ImageFont.truetype(SFD + name, int(size), index=index)
    if wght:
        try:
            axes = f.get_variation_axes()
            vals = []
            for a in axes:
                nm = a["name"].decode() if isinstance(a["name"], bytes) else str(a["name"])
                vals.append(wght if "eight" in nm else (min(max(size, a["minimum"]), a["maximum"]) if "ptical" in nm else a["default"]))
            f.set_variation_by_axes(vals)
        except OSError:
            pass
    return f


def save(im, slug, name):
    d = OUT / slug
    d.mkdir(parents=True, exist_ok=True)
    im.save(d / name, optimize=True)
    print(d / name, im.size)


def ctext(d, xy, s, f, fill, anchor="mm", **k):
    d.text(xy, s, font=f, fill=fill, anchor=anchor, **k)


def glow(im, r, k=1.0):
    g = im.filter(ImageFilter.GaussianBlur(r))
    return ImageChops.add(im, g.point(lambda v: int(v * k)))


def vgrad(size, stops):
    w, h = size
    im = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / (h - 1)
        for (a, ca), (b, cb) in zip(stops, stops[1:]):
            if a <= t <= b:
                u = (t - a) / (b - a)
                im.putpixel((0, y), tuple(int(ca[i] + (cb[i] - ca[i]) * u) for i in range(3)))
                break
    return im.resize((w, h))


def hills(w, h, seed=3, sky=((96, 150, 196), (238, 214, 186)), tones=None, sun=True):
    """Layered hills at dawn: a stand-in for a photograph."""
    rnd = random.Random(seed)
    im = vgrad((w, h), [(0, sky[0]), (0.62, sky[1]), (1, sky[1])])
    d = ImageDraw.Draw(im)
    if sun:
        g = Image.new("L", (w, h), 0)
        ImageDraw.Draw(g).ellipse((w * .62, h * .3, w * .62 + h * .16, h * .46), fill=255)
        big = g.filter(ImageFilter.GaussianBlur(h * .09))
        im.paste((255, 236, 200), (0, 0), big)
        im.paste((255, 248, 230), (0, 0), g.filter(ImageFilter.GaussianBlur(h * .004)))
        d = ImageDraw.Draw(im)
    tones = tones or [(150, 160, 178), (112, 132, 150), (74, 104, 112), (44, 76, 74), (22, 46, 44)]
    for i, c in enumerate(tones):
        ph = [rnd.uniform(0, 6.3) for _ in range(6)]
        base = h * (0.52 + 0.105 * i)
        amp = h * (0.075 - 0.006 * i)
        pts = [(0, h)]
        for x in range(0, w + 4, 4):
            u = x / w
            y = base + amp * (math.sin(u * 5 + ph[0]) + .5 * math.sin(u * 11 + ph[1]) + .24 * math.sin(u * 27 + ph[2])
                              + (.10 if i > 1 else .05) * math.sin(u * 90 + ph[3]))
            pts.append((x, y))
        d.polygon(pts + [(w, h)], fill=c)
        if i == len(tones) - 1:
            for _ in range(int(w / 9)):
                x = rnd.uniform(0, w)
                u = x / w
                y = base + amp * (math.sin(u * 5 + ph[0]) + .5 * math.sin(u * 11 + ph[1]) + .24 * math.sin(u * 27 + ph[2]))
                s = h * rnd.uniform(.03, .085)
                d.polygon([(x - s * .24, y + h * .03), (x, y - s), (x + s * .24, y + h * .03)], fill=c)
    return im


# ------------------------------------------------------------------ Waveshare RLCD
def rlcd():
    slug = "waveshare-esp32-s3-rlcd-4-2-muse-display"
    W, H = 400, 300
    im = Image.new("1", (W, H), 1)
    d = ImageDraw.Draw(im)
    d.fontmode = "1"
    pic = hills(400, 140, 5).convert("L").point(lambda v: min(255, int(v * 1.16))).convert("1")
    im.paste(pic, (0, 0))
    d.rectangle((0, 140, W, 142), fill=0)
    d.text((14, 152), "10:24", font=font(76, "HelveticaNeue.ttc", index=1), fill=0)
    d.text((222, 164), "Tuesday 14 Oct", font=font(22, "HelveticaNeue.ttc", index=1), fill=0)
    d.text((222, 194), "21.4°C   46% RH", font=font(20, "HelveticaNeue.ttc", index=0), fill=0)
    d.rectangle((0, 238, W, H), fill=0)
    # a voice waveform and the assistant's line
    for i, a in enumerate((8, 18, 30, 22, 36, 26, 14, 28, 12)):
        x = 16 + i * 8
        d.rounded_rectangle((x, 269 - a // 2, x + 4, 269 + a // 2), 2, fill=1)
    d.text((104, 247), "Listening", font=font(24, "HelveticaNeue.ttc", index=1), fill=1)
    d.text((104, 274), "Next: bread out of the oven, 12 min", font=font(16, "HelveticaNeue.ttc", index=0), fill=1)
    # reflective LCD: grey-green paper, near-black ink; each pixel a crisp square
    a, b = (34, 38, 38), (166, 178, 173)
    big = im.convert("L").resize((W * 6, H * 6), Image.NEAREST)
    out = Image.merge("RGB", [big.point(lambda v, i=i: a[i] if v < 128 else b[i]) for i in range(3)])
    save(out, slug, "rlcd.png")
    pcb(slug, "pcb.png", 92.5, 69.1, (12, 66, 120), (9, 52, 98), 14, seed=5, silk=[])


def pcb(slug, name, w, h, mask, trace, k, seed=1, silk=(), pads=(), holes=(), lighter=1.25, keepout=()):
    """A solder-masked board: ground pour, bundles of 45-degree traces, vias, silkscreen."""
    rnd = random.Random(seed)
    W, H = int(w * k), int(h * k)
    im = Image.new("RGB", (W, H), mask)
    d = ImageDraw.Draw(im)
    hi = tuple(min(255, int(c * lighter)) for c in mask)
    for _ in range(int(w * h / 90)):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H)
        n = rnd.randint(2, 9)
        dx, dy = rnd.choice([(1, 0), (0, 1), (-1, 0), (0, -1)])
        L1, L2, L3 = (rnd.uniform(3, 16) * k for _ in range(3))
        s = rnd.choice([-1, 1])
        for i in range(n):
            o = i * 0.42 * k
            p = [(x + dy * o, y + dx * o)]
            p.append((p[-1][0] + dx * (L1 + o * s * .41), p[-1][1] + dy * (L1 + o * s * .41)))
            p.append((p[-1][0] + (dx + dy * s) * L2 * .7, p[-1][1] + (dy + dx * s) * L2 * .7))
            p.append((p[-1][0] + dx * L3, p[-1][1] + dy * L3))
            d.line(p, fill=hi, width=max(1, int(.17 * k)), joint="curve")
            for q in (p[0], p[-1]):
                r = .27 * k
                d.ellipse((q[0] - r, q[1] - r, q[0] + r, q[1] + r), fill=hi)
                d.ellipse((q[0] - r * .45, q[1] - r * .45, q[0] + r * .45, q[1] + r * .45), fill=trace)
    for _ in range(int(w * h / 26)):
        x, y, r = rnd.uniform(0, W), rnd.uniform(0, H), .25 * k
        d.ellipse((x - r, y - r, x + r, y + r), fill=hi)
        d.ellipse((x - r * .5, y - r * .5, x + r * .5, y + r * .5), fill=trace)
    for x, y, pw, ph, rot in pads:  # tinned pads (centre, mm, y up)
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        q = [(x + a * pw / 2 * c - b * ph / 2 * s, y + a * pw / 2 * s + b * ph / 2 * c) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        d.polygon([(u * k, H - v * k) for u, v in q], fill=(188, 190, 188))
    for x, y, r in holes:
        d.ellipse(((x - r) * k, H - (y + r) * k, (x + r) * k, H - (y - r) * k), fill=(196, 198, 196))
    for x, y, s, size, rot in silk:
        f = font(size * k, "HelveticaNeue.ttc", index=0)
        bb = f.getbbox(s)
        t = Image.new("L", (bb[2] + 8, bb[3] + 8), 0)
        ImageDraw.Draw(t).text((4, 4), s, font=f, fill=235)
        t = t.rotate(rot, expand=True, resample=Image.BICUBIC)
        im.paste((232, 238, 232), (int(x * k - t.width / 2), int(H - y * k - t.height / 2)), t)
    save(im, slug, name)
    return im


# ------------------------------------------------------------------ Watch
def watch():
    slug = "apple-watch-ultra-2-android-companion"
    W, H = 1230, 1506
    im = Image.new("RGB", (W, H), (0, 0, 0))
    d = ImageDraw.Draw(im)
    R = "SFCompactRounded.ttf"
    cx, cy = W / 2, 690
    ice, dim, amber = (176, 214, 244), (72, 92, 110), (255, 150, 60)
    # minute ring that follows the rounded-square edge
    for i in range(120):
        a = math.radians(i * 3 - 90)
        n = 5.0
        c, s = math.cos(a), math.sin(a)
        rr = (abs(c / 560) ** n + abs(s / 698) ** n) ** (-1 / n)
        L = 58 if i % 10 == 0 else (30 if i % 2 == 0 else 16)
        x0, y0 = cx + c * rr, H / 2 + s * rr
        x1, y1 = cx + c * (rr - L), H / 2 + s * (rr - L)
        d.line((x0, y0, x1, y1), fill=ice if i % 10 == 0 else dim, width=11 if i % 10 == 0 else 6)
    ctext(d, (cx, 380), "TUE 14", font(92, R, 600), amber)
    ctext(d, (cx, 610), "10:09", font(356, R, 600), (255, 255, 255))
    ctext(d, (cx, 836), "TRAIL  4.2 KM", font(76, R, 600), ice)
    # elevation strip
    pts = []
    for i in range(121):
        u = i / 120
        pts.append((190 + 850 * u, 1070 - 70 * (math.sin(u * 5.2 + .4) + .45 * math.sin(u * 13) + .4 * u)))
    d.polygon([(190, 1170)] + pts + [(1040, 1170)], fill=(26, 58, 84))
    d.line(pts, fill=(96, 186, 246), width=11, joint="curve")
    p = pts[74]
    d.ellipse((p[0] - 21, p[1] - 21, p[0] + 21, p[1] + 21), fill=(255, 255, 255))
    for x, v, frac, col in ((370, "82", .82, (120, 226, 120)), (615, "1.8", .38, (96, 186, 246)), (860, "64", .55, amber)):
        b = (x - 82, 1212, x + 82, 1376)
        d.arc(b, 135, 405, fill=(44, 48, 54), width=18)
        d.arc(b, 135, 135 + 270 * frac, fill=col, width=18)
        ctext(d, (x, 1294), v, font(66, R, 600), (255, 255, 255))
    save(im, slug, "face.png")


# ------------------------------------------------------------------ Pixel clock
PIX = {
    "0": "0110 1001 1001 1001 1001 1001 0110", "1": "010 110 010 010 010 010 111", "2": "0110 1001 0001 0010 0100 1000 1111",
    "3": "1110 0001 0001 0110 0001 0001 1110", "4": "0010 0110 1010 1010 1111 0010 0010", "5": "1111 1000 1110 0001 0001 1001 0110",
    "6": "0110 1000 1000 1110 1001 1001 0110", "7": "1111 0001 0010 0010 0100 0100 0100", "8": "0110 1001 1001 0110 1001 1001 0110",
    "9": "0110 1001 1001 0111 0001 0001 0110", ":": "0 1 1 0 1 1 0", "°": "11 11 00 00 00 00 00", ".": "0 0 0 0 0 0 1",
    "C": "0111 1000 1000 1000 1000 1000 0111", " ": "00 00 00 00 00 00 00",
}


def ptext(px, x, y, s, col, scale=1):
    for ch in s:
        rows = PIX[ch].split()
        for j, r in enumerate(rows):
            for i, b in enumerate(r):
                if b == "1":
                    for a in range(scale):
                        for c in range(scale):
                            px[(x + i * scale + a, y + j * scale + c)] = col
        x += (len(rows[0]) + 1) * scale
    return x


def big_digits(px, x, y, s, col):
    """6 x 10 digits with 2-pixel strokes, drawn for the 16-row matrix."""
    seg = {"0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg"}
    box = {"a": (0, 0, 6, 2), "b": (4, 0, 6, 5), "c": (4, 5, 6, 10), "d": (0, 8, 6, 10), "e": (0, 5, 2, 10), "f": (0, 0, 2, 5), "g": (0, 4, 6, 6)}
    for ch in s:
        if ch == ":":
            for a in (2, 6):
                for i in range(2):
                    for j in range(2):
                        px[(x + i, y + a + j)] = col
            x += 3
            continue
        for q in seg[ch]:
            x0, y0, x1, y1 = box[q]
            for i in range(x0, x1):
                for j in range(y0, y1):
                    px[(x + i, y + j)] = col
        x += 7
    return x


def ulanzi():
    slug = "ulanzi-tc002-custom-runtime"
    px = {}
    # sun behind a cloud
    sun, cl = (255, 186, 40), (226, 236, 246)
    icon = ["........SSSS...", ".......SSSSSS..", "......SSSSSSSS.", "....CCC.SSSSSS.", "...CCCCC.SSSSS.", "..CCCCCCC.SSSS.", "..CCCCCCCCC.S..",
            ".CCCCCCCCCCCC..", "CCCCCCCCCCCCCC.", "CCCCCCCCCCCCCC.", ".CCCCCCCCCCCC.."]
    for j, row in enumerate(icon):
        for i, ch in enumerate(row):
            if ch != ".":
                px[(i + 1, j + 2)] = sun if ch == "S" else cl
    x = big_digits(px, 18, 3, "10", (255, 255, 255))
    x = big_digits(px, x, 3, ":", (255, 120, 44))
    big_digits(px, x, 3, "24", (255, 255, 255))
    for i in range(33):  # day bar
        px[(18 + i, 14)] = (255, 120, 44) if i < 15 else (34, 34, 38)
    k = 44
    W, H = 52 * k, 16 * k
    mx, my = int(1.05 * k), int(1.25 * k)
    im = Image.new("RGB", (W + 2 * mx, H + 2 * my), (3, 3, 4))
    d = ImageDraw.Draw(im)
    for i in range(52):
        for j in range(16):
            c = px.get((i, j))
            a = (mx + i * k + 5, my + j * k + 5, mx + (i + 1) * k - 5, my + (j + 1) * k - 5)
            d.rounded_rectangle(a, 7, fill=c or (10, 10, 11))
    im = glow(im, 10, .35)
    d = ImageDraw.Draw(im)
    d.text((mx * .7, im.height - my * .30), "TC002", font=font(24, "HelveticaNeue.ttc", index=0), fill=(150, 150, 150), anchor="ls")
    save(im, slug, "matrix.png")


# ------------------------------------------------------------------ Colorlight + LED panel
FONT5 = {
    "A": "01110 10001 10001 11111 10001 10001 10001", "B": "11110 10001 10001 11110 10001 10001 11110", "K": "10001 10010 10100 11000 10100 10010 10001",
    "E": "11111 10000 10000 11110 10000 10000 11111", "L": "10000 10000 10000 10000 10000 10000 11111", "M": "10001 11011 10101 10101 10001 10001 10001",
    "O": "01110 10001 10001 10001 10001 10001 01110", "R": "11110 10001 10001 11110 10100 10010 10001", "Q": "01110 10001 10001 10001 10101 10010 01101",
    "V": "10001 10001 10001 10001 10001 01010 00100", "X": "10001 10001 01010 00100 01010 10001 10001", "Z": "11111 00001 00010 00100 01000 10000 11111",
    "+": "00000 00100 00100 11111 00100 00100 00000", "-": "00000 00000 00000 11111 00000 00000 00000", ".": "0 0 0 0 0 0 1", " ": "00 00 00 00 00 00 00",
    "0": "01110 10001 10011 10101 11001 10001 01110", "1": "010 110 010 010 010 010 111", "2": "01110 10001 00001 00110 01000 10000 11111",
    "3": "11110 00001 00001 01110 00001 00001 11110", "4": "00010 00110 01010 10010 11111 00010 00010", "5": "11111 10000 11110 00001 00001 10001 01110",
    "6": "01110 10000 10000 11110 10001 10001 01110", "7": "11111 00001 00010 00100 01000 01000 01000", "8": "01110 10001 10001 01110 10001 10001 01110",
    "9": "01110 10001 10001 01111 00001 00001 01110",
}


def ticker():
    slug = "colorlight-5a-75b-led-stock-ticker"
    px = {}

    def t(x, y, s, col):
        for ch in s:
            rows = FONT5[ch].split()
            for j, r in enumerate(rows):
                for i, b in enumerate(r):
                    if b == "1":
                        px[(x + i, y + j)] = col
            x += len(rows[0]) + 1
        return x

    white, green, red, amber = (255, 255, 255), (30, 235, 80), (255, 40, 30), (255, 170, 20)
    t(1, 2, "ZORB", amber)
    t(30, 2, "41.27", white)
    for i in range(3):  # up arrow
        for j in range(i, 5 - i):
            px[(58 + j, 6 - i)] = green
    t(1, 12, "QEXL", amber)
    t(30, 12, "8.06", white)
    for i in range(3):
        for j in range(i, 5 - i):
            px[(58 + j, 14 + i)] = red
    ys = [28, 27, 28, 26, 25, 26, 24, 25, 25, 23, 24, 26, 27, 26, 24, 23, 24, 22, 23, 24, 23, 25, 26, 25, 24, 24, 22, 23, 22, 23, 24, 25]
    for i in range(64):
        y = ys[i // 2]
        for j in range(y, 32):
            px[(i, j)] = green if j == y else (4, 60 - (j - y) * 6, 16)
    k = 40
    im = Image.new("RGB", (64 * k, 32 * k), (7, 7, 8))
    d = ImageDraw.Draw(im)
    for i in range(64):
        for j in range(32):
            c = px.get((i, j))
            x, y = i * k, j * k
            d.rectangle((x + 7, y + 7, x + k - 8, y + k - 8), fill=(20, 20, 21))
            if c:
                d.rounded_rectangle((x + 8, y + 8, x + k - 9, y + k - 9), 5, fill=c)
            else:
                d.rectangle((x + 14, y + 14, x + k - 15, y + k - 15), fill=(34, 34, 33))
    im = glow(im, 12, .30)
    save(im, slug, "led.png")
    # the receiver card, laid out from the drawing in the maker's specification
    silk = [(133 - 27.2 * i, 88.0, f"J{i + 1}", 2.3, 0) for i in range(4)] + [(56.5 + 27.2 * i, 5.2, f"J{i + 5}", 2.3, 0) for i in range(4)]
    silk += [(77, 34.5, "V8.0", 3.0, 0), (17.0, 77, "D5V", 1.7, -90), (17.0, 69, "GND", 1.7, -90), (30.8, 44, "J25", 1.7, -90)]
    rnd = random.Random(4)
    for _ in range(90):
        silk.append((rnd.uniform(34, 138), rnd.choice([rnd.uniform(20, 36), rnd.uniform(55, 70)]), rnd.choice("RCUL") + str(rnd.randint(1, 160)), 1.0, rnd.choice([0, 0, 90])))
    pcb(slug, "pcb.png", 143.64, 91.69, (16, 104, 58), (10, 72, 42), 15, seed=9, silk=silk,
        holes=[(4.5, 86.6, 3.2), (4.5, 5.3, 3.2), (139.7, 76.4, 3.2), (139.7, 16.1, 3.2)])
    st = Image.new("RGB", (560, 560), (238, 239, 238))
    d = ImageDraw.Draw(st)
    d.rectangle((40, 60, 520, 96), fill=(40, 96, 176))
    ctext(d, (280, 230), "5A-75B", font(140, "HelveticaNeue.ttc", index=1), (24, 26, 30))
    ctext(d, (280, 356), "RECEIVING CARD", font(54, "HelveticaNeue.ttc", index=0), (40, 42, 46))
    for i in range(46):
        if random.Random(i).random() > .42:
            d.rectangle((60 + i * 9.6, 420, 60 + i * 9.6 + 5, 500), fill=(20, 20, 22))
    save(st, slug, "sticker.png")


# ------------------------------------------------------------------ Lenovo Smart Clock 2
def cloth_tile(slug, name, base, lo, n=48, k=16, seed=2):
    """A plain weave of heathered yarns, tileable: colour + height."""
    rnd = random.Random(seed)
    W = n * k
    col, hgt = Image.new("RGB", (W, W), lo), Image.new("L", (W, W), 0)
    dc, dh = ImageDraw.Draw(col), ImageDraw.Draw(hgt)
    warp = [rnd.uniform(-.10, .10) for _ in range(n)]
    for j in range(n):
        weft, run = rnd.uniform(-.10, .10), 0
        for i in range(n):
            over = (i + j) % 2 == 0
            t = weft if over else warp[i]
            if run <= 0 and rnd.random() < .05:  # dark slubs give the heathered look
                run = rnd.randint(2, 6)
            t += -.34 if run > 0 else rnd.uniform(-.08, .08)
            run -= 1
            c = tuple(int(max(0, min(255, base[q] * (1 + t)))) for q in range(3))
            x, y = i * k, j * k
            for s in range(6):
                f = s / 6
                a = (x + 0.5 + f * k * .30, y + 2 + f * k * .32, x + k - 1.5 - f * k * .30, y + k - 3 - f * k * .32) if over else \
                    (x + 2 + f * k * .32, y + 0.5 + f * k * .30, x + k - 3 - f * k * .32, y + k - 1.5 - f * k * .30)
                m = .72 + .30 * f
                dc.ellipse(a, fill=tuple(min(255, int(v * m)) for v in c))
                dh.ellipse(a, fill=int(90 + 150 * math.sin(f * 1.5)))
    save(col, slug, name + ".png")
    save(hgt.filter(ImageFilter.GaussianBlur(.8)), slug, name + "-h.png")


def lenovo():
    slug = "lenovo-smart-clock-2-helios"
    W, H = 1600, 960
    im = vgrad((W, H), [(0, (12, 20, 34)), (1, (7, 11, 20))])
    d = ImageDraw.Draw(im)
    f = lambda s, w=500: font(s, "SFNS.ttf", w)
    d.text((70, 46), "07:42", font=f(330, 300), fill=(246, 248, 252))
    d.text((92, 418), "Tuesday 14 October", font=f(56, 400), fill=(156, 172, 196))
    # weather
    d.ellipse((1096, 120, 1236, 260), fill=(255, 190, 70))
    for x, y, r in ((1180, 250, 60), (1250, 222, 78), (1322, 256, 56)):
        d.ellipse((x - r, y - r, x + r, y + r), fill=(206, 218, 234))
    d.rounded_rectangle((1130, 246, 1370, 312), 33, fill=(206, 218, 234))
    d.text((1096, 340), "12°", font=f(130, 400), fill=(246, 248, 252))
    d.text((1300, 398), "Dry till noon", font=f(42, 400), fill=(156, 172, 196))
    cards = [("Bedroom light", "40%", (255, 190, 70), .4), ("Blinds", "Open", (110, 190, 255), 1.0), ("Heating", "19.5°", (255, 126, 80), .6)]
    for i, (a, b, c, fr) in enumerate(cards):
        x = 70 + i * 500
        d.rounded_rectangle((x, 540, x + 460, 780), 40, fill=(24, 34, 52))
        d.ellipse((x + 34, 574, x + 104, 644), fill=c)
        d.text((x + 128, 574), a, font=f(48, 500), fill=(230, 236, 246))
        d.text((x + 128, 636), b, font=f(44, 400), fill=(150, 166, 190))
        d.rounded_rectangle((x + 34, 724, x + 426, 742), 9, fill=(48, 60, 82))
        d.rounded_rectangle((x + 34, 724, x + 34 + 392 * fr, 742), 9, fill=c)
    d.rounded_rectangle((70, 820, 1530, 910), 45, fill=(24, 34, 52))
    d.polygon([(118, 842), (118, 888), (156, 865)], fill=(246, 248, 252))
    d.text((190, 838), "Morning radio", font=f(44, 500), fill=(230, 236, 246))
    for i in range(70):
        a = 6 + 22 * abs(math.sin(i * .7) * math.cos(i * .23))
        d.rounded_rectangle((560 + i * 13, 865 - a, 565 + i * 13, 865 + a), 2, fill=(110, 190, 255) if i < 30 else (64, 78, 104))
    save(im, slug, "clock.png")
    cloth_tile(slug, "cloth", (178, 178, 176), (70, 70, 70))


# ------------------------------------------------------------------ Photo frames
def biuframe():
    slug = "biuframe-synergy-10x1-dashboard"
    W, H = 2560, 1600
    bg, ink, mut = (196, 193, 184), (10, 12, 14), (62, 66, 68)
    im = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(im)
    A = "Avenir Next.ttc"
    f = lambda s, i=0: font(s, A, index=i)  # 0 bold, 2 demi, 5 medium, 7 regular
    d.text((90, 40), "14:05", font=f(330, 2), fill=ink)
    d.text((1090, 128), "Tuesday", font=f(96, 2), fill=ink)
    d.text((1090, 246), "14 October", font=f(74, 7), fill=mut)
    d.ellipse((1760, 120, 1900, 260), fill=(244, 178, 58))
    for x, y, r in ((1850, 262, 54), (1916, 236, 70), (1984, 266, 50)):
        d.ellipse((x - r, y - r, x + r, y + r), fill=(150, 166, 180))
    d.rounded_rectangle((1802, 256, 2028, 318), 31, fill=(150, 166, 180))
    d.text((2090, 108), "16°", font=f(190, 2), fill=ink)
    # next up
    d.rounded_rectangle((90, 470, 1400, 900), 44, fill=(28, 92, 84))
    d.text((150, 516), "NEXT UP", font=f(48, 2), fill=(150, 214, 200))
    d.text((150, 586), "Boiler service", font=f(140, 2), fill=(255, 255, 255))
    d.text((150, 776), "15:00 to 15:45, hall cupboard", font=f(62, 7), fill=(206, 234, 228))
    pic = hills(980, 430, 11)
    m = Image.new("L", pic.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, 980, 430), 44, fill=255)
    im.paste(pic, (1480, 470), m)
    # columns
    cols = [("Today", [("08:30", "Bins out"), ("12:15", "Lunch, harbour"), ("19:00", "Choir, main hall")], (172, 52, 26)),
            ("Tomorrow", [("09:00", "Dentist"), ("11:30", "Parcel due"), ("18:15", "Pottery class")], (22, 78, 140)),
            ("Shopping", [("", "Oats, milk, lemons"), ("", "Bread flour"), ("", "Washing tablets")], (150, 92, 6))]
    for i, (h, rows, c) in enumerate(cols):
        x = 90 + i * 800
        d.rounded_rectangle((x, 980, x + 770, 1510), 44, fill=(224, 222, 215))
        d.rounded_rectangle((x + 50, 1036, x + 66, 1106), 8, fill=c)
        d.text((x + 96, 1024), h, font=f(74, 2), fill=ink)
        for j, (t, s) in enumerate(rows):
            y = 1164 + j * 110
            if t:
                d.text((x + 50, y), t, font=f(52, 2), fill=c)
                s2 = s if len(s) < 19 else s[:17].rstrip() + "…"
                d.text((x + 214, y), s2, font=f(52, 5), fill=ink)
            else:
                d.rounded_rectangle((x + 50, y + 10, x + 98, y + 58), 12, outline=c, width=6)
                d.text((x + 130, y), s, font=f(52, 5), fill=ink)
    save(im, slug, "dash.png")


def aimor():
    slug = "aimor-pf1007l-photo-frame"
    W, H = 1600, 2560
    im = Image.new("RGB", (W, H), (206, 203, 194))
    pic = hills(W, 1010, 21, sky=((70, 122, 168), (244, 204, 160)),
                tones=[(176, 160, 172), (134, 138, 160), (92, 112, 134), (56, 82, 96), (26, 48, 56)])
    im.paste(pic, (0, 0))
    d = ImageDraw.Draw(im)
    A = "Avenir Next.ttc"
    f = lambda s, i=0: font(s, A, index=i)
    d.text((100, 740), "October", font=f(200, 2), fill=(255, 255, 255))
    ink, mut, red = (14, 16, 20), (84, 84, 80), (184, 48, 24)
    for i, n in enumerate("MTWTFSS"):
        ctext(d, (170 + i * 210, 1096), n, f(56, 2), mut)
    dots = {2: (66, 128, 190), 6: red, 9: (222, 164, 44), 14: (28, 120, 104), 17: (66, 128, 190), 23: red, 28: (222, 164, 44)}
    for n in range(1, 32):  # October 2025 starts on a Wednesday
        k = n + 1
        x, y = 170 + (k % 7) * 210, 1226 + (k // 7) * 176
        if n == 14:
            d.ellipse((x - 78, y - 78, x + 78, y + 78), fill=red)
        ctext(d, (x, y), str(n), f(76, 2 if n == 14 else 5), (255, 255, 255) if n == 14 else (mut if k % 7 > 4 else ink))
        if n in dots and n != 14:
            d.ellipse((x - 11, y + 50, x + 11, y + 72), fill=dots[n])
    d.line((100, 2100, W - 100, 2100), fill=(150, 146, 136), width=5)
    for j, (t, s, c) in enumerate((("10:30", "Library books back", (28, 120, 104)), ("16:00", "Swimming, lane 4", (66, 128, 190)), ("18:30", "Soup night", red))):
        y = 2150 + j * 122
        d.rounded_rectangle((100, y + 6, 118, y + 84), 9, fill=c)
        d.text((160, y), t, font=f(64, 2), fill=ink)
        d.text((390, y), s, font=f(64, 5), fill=ink)
    save(im, slug, "calendar.png")


def skylight():
    """A home-made week view: the point of the teardown is running your own page, not the maker's app."""
    slug = "skylight-calendar-15-local-dashboard"
    W, H = 2560, 1440
    ink, mut = (12, 14, 18), (78, 80, 82)
    im = Image.new("RGB", (W, H), (200, 197, 188))
    d = ImageDraw.Draw(im)
    mac = Path(SFD, "Avenir Next.ttc").exists()

    def f(s, i=0):  # 0 bold, 2 demi, 5 medium, 7 regular; Inter where macOS fonts are missing
        if mac:
            return font(s, "Avenir Next.ttc", index=i)
        face = {0: "Bold", 2: "SemiBold", 5: "Medium", 7: "Regular"}[i]
        return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{face}.otf", int(s * 0.9))

    # side panel
    d.rectangle((0, 0, 640, H), fill=(30, 66, 88))
    d.text((70, 70), "08:10", font=f(210, 2), fill=(255, 255, 255))
    d.text((76, 330), "Wednesday", font=f(82, 2), fill=(255, 255, 255))
    d.text((76, 432), "14 October", font=f(62, 5), fill=(176, 206, 222))
    d.line((76, 560, 564, 560), fill=(82, 122, 146), width=4)
    d.text((76, 604), "JOBS TODAY", font=f(44, 2), fill=(150, 196, 218))
    for j, (t, done) in enumerate((("Feed the cat", True), ("Water plants", True), ("Pack gym bag", False), ("Library books", False), ("Bins out", False))):
        y = 700 + j * 124
        d.rounded_rectangle((76, y, 140, y + 64), 16, outline=(150, 196, 218), width=6, fill=(150, 196, 218) if done else None)
        if done:
            d.line((92, y + 32, 105, y + 46, 126, y + 18), fill=(30, 66, 88), width=9, joint="curve")
        d.text((172, y - 4), t, font=f(56, 5), fill=(150, 184, 202) if done else (255, 255, 255))
    # five days
    red, blue, green, gold, plum = (190, 72, 46), (44, 104, 168), (38, 124, 92), (186, 122, 16), (124, 70, 134)
    days = [("Mon", 12, [(0, 210, "08:45", "Bus pass", blue), (350, 250, "16:00", "Swimming", green)]),
            ("Tue", 13, [(130, 250, "12:30", "Dentist", red), (640, 210, "18:30", "Soup night", gold)]),
            ("Wed", 14, [(0, 250, "09:00", "School trip", plum), (480, 250, "17:15", "Football", green)]),
            ("Thu", 15, [(250, 210, "14:00", "Parcel due", gold), (560, 290, "18:00", "Choir", blue)]),
            ("Fri", 16, [(60, 210, "10:00", "Spelling", red), (430, 290, "16:30", "Film night", plum)])]
    for i, (n, num, items) in enumerate(days):
        x, w = 690 + i * 368, 344
        today = num == 14
        d.rounded_rectangle((x, 60, x + w, H - 60), 40, fill=(240, 238, 230) if today else (222, 219, 211))
        d.text((x + 36, 92), n, font=f(62, 2), fill=ink if today else mut)
        if today:
            d.ellipse((x + w - 138, 82, x + w - 30, 190), fill=red)
        ctext(d, (x + w - 84, 136), str(num), f(62, 2), (255, 255, 255) if today else ink)
        for y, h, t, s, c in items:
            y += 250
            d.rounded_rectangle((x + 22, y, x + w - 22, y + h), 28, fill=c)
            d.text((x + 50, y + 26), t, font=f(46, 5), fill=(236, 236, 232))
            d.text((x + 50, y + 90), s, font=f(52, 2), fill=(255, 255, 255))
    save(im, slug, "week.png")


# ------------------------------------------------------------------ Vestaboard
VB = ["", "  GOOD MORNING", "  SOUP TODAY: LEEK", "  TRAIN 08:52 ON TIME", "  ROOF GARDEN OPEN", "     ROYGBV"]


def vesta():
    slug = "vestaboard-cm4-offline"
    cw, ch = 160, 256  # one flap window, 32 x 51 mm
    im = Image.new("RGB", (22 * cw, 6 * ch), (17, 17, 18))
    d = ImageDraw.Draw(im)
    f = font(178, "HelveticaNeue.ttc", index=7)
    chips = {"R": (208, 40, 40), "O": (240, 112, 40), "Y": (250, 176, 40), "G": (10, 146, 74), "B": (28, 124, 190), "V": (112, 48, 128)}
    rnd = random.Random(8)
    for r in range(6):
        row = VB[r].ljust(22)
        for c in range(22):
            x, y = c * cw, r * ch
            v = rnd.randint(-2, 3)
            d.rectangle((x, y, x + cw, y + ch), fill=(17 + v, 17 + v, 18 + v))
            s = row[c]
            if r == 5 and s in chips:
                d.rectangle((x + 10, y + 60, x + cw - 10, y + ch - 60), fill=chips[s])
            elif s != " ":
                ctext(d, (x + cw / 2, y + ch / 2 + 64), s, f, (240, 240, 236), anchor="ms")
    save(im, slug, "flaps.png")


# ------------------------------------------------------------------ Shelf label
def bars(d, x, y, w, h, seed, fill, n=58):
    rnd = random.Random(seed)
    u = w / (n * 1.75)
    p = x
    while p < x + w - 3 * u:
        a = rnd.choice([1, 1, 2, 3]) * u
        d.rectangle((p, y, p + a, y + h), fill=fill)
        p += a + rnd.choice([1, 1, 2]) * u


def solum():
    slug = "solum-st-gr29000-openepaperlink"
    W, H = 296, 128
    im = Image.new("1", (W, H), 1)
    d = ImageDraw.Draw(im)
    d.fontmode = "1"
    b, r = (lambda s: font(s, "HelveticaNeue.ttc", index=1)), (lambda s: font(s, "HelveticaNeue.ttc", index=0))
    d.rectangle((0, 0, 86, H), fill=0)
    ctext(d, (43, 24), "TUE", b(22), 1)
    ctext(d, (43, 68), "14", b(62), 1)
    ctext(d, (43, 110), "OCTOBER", b(14), 1)
    for i, (t, s) in enumerate((("08:30", "Bins out"), ("13:00", "Bike repair"), ("19:00", "Choir"))):
        y = 8 + i * 32
        d.text((98, y), t, font=b(21), fill=0)
        d.text((164, y), s, font=r(21), fill=0)
        d.line((98, y + 28, 288, y + 28), fill=0)
    d.text((98, 105), "Rain from 4 pm, 11°", font=r(16), fill=0)
    save(im.convert("L").resize((W * 8, H * 8), Image.NEAREST).convert("RGB"), slug, "epd.png")
    st = Image.new("RGB", (1200, 200), (244, 244, 240))
    d = ImageDraw.Draw(st)
    bars(d, 60, 24, 1080, 106, 3, (22, 22, 22))
    ctext(d, (600, 164), "0 2 B E 4 D 2 7 3 B 1 2", font(42, "HelveticaNeue.ttc"), (22, 22, 22))
    save(st, slug, "barcode.png")


# ------------------------------------------------------------------ Phone with a 3D plan
def apartment():
    slug = "apartment-iot-3d-menu-demo"
    W, H = 1179, 2556
    im = vgrad((W, H), [(0, (18, 22, 32)), (.55, (26, 32, 46)), (1, (12, 15, 22))])
    d = ImageDraw.Draw(im)
    f = lambda s, w=500: font(s, "SFNS.ttf", w)
    ctext(d, (190, 96), "9:24", f(50, 600), (255, 255, 255))
    for i in range(4):
        d.rounded_rectangle((900 + i * 17, 112 - 9 * (i + 1), 911 + i * 17, 114), 3, fill=(255, 255, 255))
    d.rounded_rectangle((1000, 78, 1066, 114), 11, outline=(255, 255, 255), width=4)
    d.rounded_rectangle((1006, 84, 1050, 108), 6, fill=(255, 255, 255))
    d.text((70, 220), "Flat 3", font=f(104, 700), fill=(250, 251, 253))
    d.text((74, 350), "2 lights on, 20.5° inside", font=f(46, 400), fill=(150, 162, 184))

    # --- isometric model of a small flat: units are decimetres
    S, ox, oy = 9.2, W / 2 - 24, 730
    cs, sn = math.cos(math.radians(30)), math.sin(math.radians(30))

    def P(x, y, z=0):
        return (ox + (x - y) * cs * S, oy + (x + y) * sn * S * 1.08 - z * S)

    def shade(c, k):
        return tuple(max(0, min(255, int(v * k))) for v in c)

    layer = Image.new("RGB", (W, H), (0, 0, 0))
    mask = Image.new("L", (W, H), 0)
    L, M = ImageDraw.Draw(layer), ImageDraw.Draw(mask)

    def poly(p, c):
        L.polygon(p, fill=c)
        M.polygon(p, fill=255)

    def box(x, y, z, a, b, h, c, k=1.0):
        c = shade(c, k)
        poly([P(x, y + b, z), P(x + a, y + b, z), P(x + a, y + b, z + h), P(x, y + b, z + h)], shade(c, .80))
        poly([P(x + a, y, z), P(x + a, y + b, z), P(x + a, y + b, z + h), P(x + a, y, z + h)], shade(c, .62))
        poly([P(x, y, z + h), P(x + a, y, z + h), P(x + a, y + b, z + h), P(x, y + b, z + h)], c)

    # floors: (x, y, w, d, colour, lit)
    rooms = [(0, 0, 38, 30, (196, 150, 104), 1.0), (38, 0, 32, 30, (176, 182, 188), .42), (0, 30, 38, 32, (150, 168, 186), .40), (38, 30, 32, 32, (204, 160, 112), 1.0)]
    box(-1.5, -1.5, -3, 73, 65, 3, (92, 100, 116))
    for x, y, a, b, c, lit in rooms:
        poly([P(x, y), P(x + a, y), P(x + a, y + b), P(x, y + b)], shade(c, lit))
        if c[0] > 190:  # floorboards
            for i in range(1, int(b / 2)):
                L.line([P(x, y + i * 2), P(x + a, y + i * 2)], fill=shade(c, lit * .88), width=2)
        else:
            for i in range(1, int(a / 4)):
                L.line([P(x + i * 4, y), P(x + i * 4, y + b)], fill=shade(c, lit * .86), width=2)
            for i in range(1, int(b / 4)):
                L.line([P(x, y + i * 4), P(x + a, y + i * 4)], fill=shade(c, lit * .86), width=2)
    wall, hgt = (232, 232, 230), 17
    box(-1.5, -1.5, 0, 71.5, 1.5, hgt, wall)          # back right wall
    box(-1.5, 0, 0, 1.5, 62, hgt, wall)               # back left wall
    # windows in the outer walls
    for x in (10, 47):
        poly([P(x, 0, 5), P(x + 14, 0, 5), P(x + 14, 0, 14), P(x, 0, 14)], (92, 132, 176))
        L.line([P(x + 7, 0, 5), P(x + 7, 0, 14)], fill=wall, width=5)
    poly([P(0, 40, 5), P(0, 54, 5), P(0, 54, 14), P(0, 40, 14)], (92, 132, 176))
    # living room
    box(3, 3, 0, 22, 8, 4, (78, 104, 120))
    box(3, 3, 4, 22, 2.4, 4, (88, 116, 134))
    box(8, 15, 0, 13, 7, 3, (150, 100, 62))
    box(30, 4, 0, 4, 4, 9, (90, 130, 92))
    # kitchen
    box(41, 1, 0, 27, 6, 9, (206, 210, 214), .55)
    box(62, 8, 0, 6, 8, 16, (196, 200, 206), .55)
    box(46, 14, 0, 12, 8, 7.5, (170, 132, 96), .55)
    # inner walls, in depth order
    box(37.2, 0, 0, 1.4, 20, hgt, wall, .94)
    box(0, 29.2, 0, 26, 1.4, hgt, wall, .94)
    box(50, 29.2, 0, 20, 1.4, hgt, wall, .94)
    # bath
    box(3, 34, 0, 9, 20, 5, (236, 240, 242), .55)
    box(20, 34, 0, 7, 5, 8, (236, 240, 242), .55)
    # bedroom
    box(37.2, 30.5, 0, 1.4, 16, hgt, wall, .94)
    box(47, 34, 0, 18, 22, 4, (236, 228, 214))
    box(47, 34, 4, 18, 15, 1.4, (112, 146, 170))
    box(49, 51, 4, 6, 4, 1.8, (250, 248, 244))
    box(57, 51, 4, 6, 4, 1.8, (250, 248, 244))
    im.paste(layer, (0, 0), mask)
    # lamplight pooled over the lit rooms
    lamps = [(19, 14, 16), (56, 40, 16), (30, 24, 14)]
    g = Image.new("RGB", (W, H), (0, 0, 0))
    G = ImageDraw.Draw(g)
    for x, y, z in lamps[:2]:
        a, b = P(x, y, 2)
        G.ellipse((a - 150, b - 92, a + 150, b + 92), fill=(255, 176, 86))
    im = ImageChops.add(im, ImageChops.multiply(g.filter(ImageFilter.GaussianBlur(64)), Image.new("RGB", (W, H), (118, 118, 118))))
    g = Image.new("RGB", (W, H), (0, 0, 0))
    G = ImageDraw.Draw(g)
    for x, y, z in lamps:
        a, b = P(x, y, z)
        G.ellipse((a - 21, b - 21, a + 21, b + 21), fill=(255, 226, 160))
    im = ImageChops.add(im, g.filter(ImageFilter.GaussianBlur(26)))
    im = ImageChops.lighter(im, g)
    d = ImageDraw.Draw(im)
    # selected lamp tag
    a, b = P(19, 14, 16)
    d.line((a, b - 22, a, b - 96), fill=(255, 226, 160), width=5)
    d.rounded_rectangle((a - 178, b - 190, a + 178, b - 94), 48, fill=(250, 251, 253))
    ctext(d, (a, b - 142), "Living 70%", f(50, 600), (22, 26, 34))

    # --- controls
    y0 = 1470
    rows = [("Living room", "Warm, 70%", (255, 184, 92), .7, True), ("Bedroom", "Warm, 35%", (255, 184, 92), .35, True),
            ("Kitchen", "Off", (90, 100, 118), 0, False), ("Bathroom", "Off", (90, 100, 118), 0, False)]
    for i, (n, s, c, fr, on) in enumerate(rows):
        x, y = 60 + (i % 2) * 540, y0 + (i // 2) * 350
        d.rounded_rectangle((x, y, x + 520, y + 322), 56, fill=(46, 54, 72) if on else (30, 36, 50))
        d.ellipse((x + 40, y + 40, x + 124, y + 124), fill=c)
        d.rounded_rectangle((x + 384, y + 52, x + 482, y + 112), 30, fill=(72, 200, 120) if on else (66, 74, 92))
        kx = x + 452 if on else x + 414
        d.ellipse((kx - 26, y + 56, kx + 26, y + 108), fill=(255, 255, 255))
        d.text((x + 42, y + 150), n, font=f(52, 600), fill=(246, 248, 252) if on else (170, 180, 198))
        d.text((x + 42, y + 214), s, font=f(42, 400), fill=(160, 172, 194))
        d.rounded_rectangle((x + 42, y + 284, x + 478, y + 296), 6, fill=(74, 84, 106))
        if fr:
            d.rounded_rectangle((x + 42, y + 284, x + 42 + 436 * fr, y + 296), 6, fill=c)
    d.rounded_rectangle((60, 2190, 1119, 2372), 56, fill=(30, 36, 50))
    d.text((110, 2228), "Evening scene", font=f(52, 600), fill=(246, 248, 252))
    d.text((110, 2292), "Starts at 19:30", font=f(42, 400), fill=(160, 172, 194))
    d.rounded_rectangle((830, 2230, 1070, 2332), 51, fill=(255, 184, 92))
    ctext(d, (950, 2281), "Run", f(50, 600), (32, 24, 12))
    d.rounded_rectangle((400, 2508, 779, 2520), 6, fill=(255, 255, 255))
    save(im, slug, "phone.png")


ALL = {"waveshare-esp32-s3-rlcd-4-2-muse-display": rlcd, "apple-watch-ultra-2-android-companion": watch,
       "ulanzi-tc002-custom-runtime": ulanzi, "colorlight-5a-75b-led-stock-ticker": ticker, "lenovo-smart-clock-2-helios": lenovo,
       "biuframe-synergy-10x1-dashboard": biuframe, "aimor-pf1007l-photo-frame": aimor,
       "skylight-calendar-15-local-dashboard": skylight, "vestaboard-cm4-offline": vesta,
       "solum-st-gr29000-openepaperlink": solum, "apartment-iot-3d-menu-demo": apartment}

if __name__ == "__main__":
    for s in sys.argv[2:] or ALL:
        ALL[s]()
