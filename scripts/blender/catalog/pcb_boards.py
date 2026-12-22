"""Board layouts for pcb.py: what sits where on twelve real circuit boards.

Pure Python with no Blender or imaging imports, so the texture painter and the
Blender builder read the same data. Everything is in millimetres, measured from
the board's bottom-left corner looking at the component side. Connector origins
are the centre of the opening; at rot=0 the opening faces -y, and rot turns
counter-clockwise (90 makes it face +x).

Positions come from the makers' mechanical drawings, user guides and CAD.
Traces, vias and most small passives are plausible fill, not real artwork.
"""
import math
import random

# ---------------------------------------------------------------- footprints
# Each entry returns pads [(x, y, w, h, shape, type, side)], the body rectangle
# (x0, y0, x1, y1). type: smd (soldered), th (plated hole), test (bare finish),
# esc (a hidden ball row: traces leave from under the package).

SIZES = {"0201": (.6, .3, .3), "0402": (1.0, .5, .42), "0603": (1.6, .8, .62), "0805": (2.0, 1.25, 1.0),
         "1206": (3.2, 1.6, 1.45), "1210": (3.2, 2.5, 1.9)}


def _rows(sides, w, h, n, pitch, pw, pl, out, typ="smd"):
    """Perimeter pins. n is one count, or {side: count}."""
    pads = []
    for s in sides:
        k = n[s] if isinstance(n, dict) else n
        for i in range(k):
            o = (i - (k - 1) / 2) * pitch
            if s in "lr":
                x = (w / 2 + out) * (1 if s == "r" else -1)
                pads.append((x, o, pl, pw, "rect", typ, s))
            else:
                y = (h / 2 + out) * (1 if s == "t" else -1)
                pads.append((o, y, pw, pl, "rect", typ, s))
    return pads


def fp(p):
    k, a = p["kind"], p
    rect = lambda w, h, dy=0: (-w / 2, dy - h / 2, w / 2, dy + h / 2)
    if k in ("c", "r", "l", "led", "fuse"):
        w, h, _ = SIZES[a["size"]]
        pl = w * .42
        return [(-w / 2 + pl * .22, 0, pl, h * 1.1, "rect", "smd", "l"), (w / 2 - pl * .22, 0, pl, h * 1.1, "rect", "smd", "r")], rect(w + .25, h)
    if k in ("bga", "lid"):
        w, h = a["w"], a["h"]
        n = a.get("esc", int(min(w, h) / .42) - 3)
        pitch = a.get("pitch", .44)
        nn = {"l": min(n, int(h / pitch) - 2), "r": min(n, int(h / pitch) - 2), "t": min(n, int(w / pitch) - 2), "b": min(n, int(w / pitch) - 2)}
        return _rows("lrtb", w, h, nn, pitch, .12, .12, -.25, "esc"), rect(w, h)
    if k == "qfn":
        w, h = a["w"], a["h"]
        pt = a.get("pitch", .5)
        n = a.get("n") or {"l": int((h - 1) / pt) + 1, "r": int((h - 1) / pt) + 1, "t": int((w - 1) / pt) + 1, "b": int((w - 1) / pt) + 1}
        return _rows("lrtb", w, h, n, pt, pt * .55, .7, .05), rect(w + .5, h + .5)
    if k == "qfp":
        w, h, pt = a["w"], a["h"], a.get("pitch", .5)
        n = a.get("n") or int((w - 1) / pt)
        return _rows("lrtb", w, h, n, pt, pt * .55, 1.3, .9), rect(w + 2.4, h + 2.4)
    if k == "sop":  # two rows; w across the leads
        w, h, pt = a["w"], a["h"], a.get("pitch", 1.27)
        out = a.get("lead", .8)
        return _rows("lr", w, h, a["n"], pt, pt * .45, out + .5, out / 2 + .1), rect(w + 2 * out + .4, h)
    if k == "sot223":
        return [(-2.3, -3.1, 1.1, 1.9, "rect", "smd", "b"), (0, -3.1, 1.1, 1.9, "rect", "smd", "b"), (2.3, -3.1, 1.1, 1.9, "rect", "smd", "b"),
                (0, 3.1, 3.4, 1.9, "rect", "smd", "t")], rect(6.8, 7.6)
    if k == "ind":
        w, h = a["w"], a["h"]
        return [(-w * .4, 0, w * .3, h * .9, "rect", "smd", "l"), (w * .4, 0, w * .3, h * .9, "rect", "smd", "r")], rect(w + .2, h)
    if k == "drum":
        d = a["d"]
        return [(-d * .38, 0, d * .34, d * .5, "rect", "smd", "l"), (d * .38, 0, d * .34, d * .5, "rect", "smd", "r")], rect(d + .3, d + .3)
    if k in ("diode", "tant"):
        w, h = a["w"], a["h"]
        return [(-w / 2 - .1, 0, 1.1, h * .72, "rect", "smd", "l"), (w / 2 + .1, 0, 1.1, h * .72, "rect", "smd", "r")], rect(w + 1.3, h)
    if k == "xtal":
        w, h = a["w"], a["h"]
        return [(sx * w * .34, sy * h * .32, w * .4, h * .42, "rect", "smd", "l" if sx < 0 else "r") for sx in (-1, 1) for sy in (-1, 1)], rect(w + .1, h + .1)
    if k == "hc49":
        return [(-4.6, 0, 4, 1.6, "rect", "smd", "l"), (4.6, 0, 4, 1.6, "rect", "smd", "r")], rect(13.4, 4.9)
    if k == "elec":
        d = a["d"]
        return [(-d * .5, 0, d * .45, d * .22, "rect", "smd", "l"), (d * .5, 0, d * .45, d * .22, "rect", "smd", "r")], rect(d + 1.2, d + .4)
    if k == "tact":
        w, h = a.get("w", 4.2), a.get("h", 3.2)
        return [(sx * (w / 2 + .1), sy * h * .33, 1.1, .75, "rect", "smd", "l" if sx < 0 else "r") for sx in (-1, 1) for sy in (-1, 1)], rect(w + 1.1, h)
    if k == "sidebtn":
        return [(sx * 1.9, 1.6, .7, 1.0, "rect", "smd", "t") for sx in (-1, 1)] + [(sx * 2.4, .2, .9, .8, "rect", "smd", "t") for sx in (-1, 1)], (-2.7, -.2, 2.7, 2.6)
    if k == "rgb":
        s = a.get("s", 5.0)
        return [(sx * s * .47, sy * s * .32, s * .3, s * .22, "rect", "smd", "l" if sx < 0 else "r") for sx in (-1, 1) for sy in (-1, 1)], rect(s * 1.2, s)
    if k == "mic":
        w, h = a.get("w", 3.76), a.get("h", 2.95)
        return [], rect(w + .2, h + .2)
    if k == "antchip":
        w, h = a["w"], a["h"]
        return [(-w / 2 + .3, 0, .9, h, "rect", "smd", "l"), (w / 2 - .3, 0, .9, h, "rect", "smd", "r")], rect(w + .4, h)
    if k == "ufl":
        return [(0, -1.45, 1.0, .9, "rect", "smd", "b"), (-1.45, 0, .8, 2.1, "rect", "smd", "l"), (1.45, 0, .8, 2.1, "rect", "smd", "r")], rect(3.2, 3.2)
    if k == "usbc":
        d = a.get("d", 7.5)
        sig = [((i - 5.5) * .5, d + .35, .28, 1.1, "rect", "smd", "t") for i in range(12)]
        return sig + [(sx * 4.32, y, 1.1, 2.0, "oval", "th", "l") for sx in (-1, 1) for y in (d - 1.6, d - 5.6)], (-4.6, 0, 4.6, d + .9)
    if k == "musb":
        sig = [((i - 2) * .65, 5.85, .4, 1.3, "rect", "smd", "t") for i in range(5)]
        return sig + [(sx * 3.5, y, 1.2, 1.7, "oval", "smd", "l") for sx in (-1, 1) for y in (2.4, 5.0)], (-4.1, 0, 4.1, 6.5)
    if k == "uhdmi":
        sig = [((i - 9) * .4 * .8, 7.2, .2, 1.0, "rect", "smd", "t") for i in range(19)]
        return sig + [(sx * 3.5, y, 1.0, 1.6, "oval", "th", "l") for sx in (-1, 1) for y in (2.2, 5.9)], (-4, 0, 4, 7.8)
    if k == "mhdmi":
        sig = [((i - 9) * .5, 7.9, .28, 1.2, "rect", "smd", "t") for i in range(19)]
        return sig + [(sx * 5.6, y, 1.3, 1.9, "oval", "th", "l") for sx in (-1, 1) for y in (2.4, 6.6)], (-6.2, 0, 6.2, 8.5)
    if k == "usba2":
        return [((i - 1.5) * 2.3, 15.6 - 2.4 * j, 1.5, 1.5, "round", "th", "t") for i in range(4) for j in (0, 1)] + \
            [(sx * 6.75, y, 2.3, 3.0, "oval", "th", "l") for sx in (-1, 1) for y in (6.6, 13.4)], (-6.9, 0, 6.9, 18)
    if k == "rj45":
        d = a.get("d", 21.3)
        return [((i - 4.5) * 1.27, d - 2 - 2.54 * (i % 2), 1.4, 1.4, "round", "th", "t") for i in range(10)] + \
            [(sx * 8.1, 9.5, 2.2, 2.6, "oval", "th", "l") for sx in (-1, 1)], (-8.2, 0, 8.2, d + .3)
    if k == "usbb":
        return [(sx * 6.05, 11.3, 2.6, 2.6, "round", "th", "l") for sx in (-1, 1)] + [(sx * 1.25, y, 1.6, 1.6, "round", "th", "t") for sx in (-1, 1) for y in (14.2, 16.2)], (-6.2, 0, 6.2, 16.6)
    if k == "dcjack":
        return [(0, 13.6, 4, 2, "oval", "th", "t"), (0, 7.6, 4, 2, "oval", "th", "t"), (-4.7, 10.8, 2, 4, "oval", "th", "l")], (-4.7, 0, 4.7, 14.4)
    if k == "jack35":
        return [(sx * 3.3, y, 1.2, 1.9, "oval", "th", "l") for sx in (-1, 1) for y in (5, 10.6)], (-3.6, 1.5, 3.6, a.get("d", 14.2))
    if k == "ffc":  # pins at +y, cable enters from -y
        n, pt = a["n"], a.get("pitch", .5)
        d = a.get("d", 3.6)
        L = a.get("L", (n - 1) * pt + 6)
        pads = [((i - (n - 1) / 2) * pt, d / 2 + .3, pt * .55, 1.2, "rect", "smd", "t") for i in range(n)]
        if a.get("both"):
            pads += [((i - (n - 1) / 2) * pt, -d / 2 - .3, pt * .55, 1.2, "rect", "smd", "b") for i in range(n)]
        return pads + [(sx * (L / 2 - .7), -d * .1, 1.4, d * .8, "rect", "smd", "l" if sx < 0 else "r") for sx in (-1, 1)], rect(L, d + 1.4)
    if k == "jst":
        n, pt = a["n"], a.get("pitch", 1.0)
        L = (n - 1) * pt + a.get("over", 3.0)
        d = a.get("d", 2.9)
        if a.get("th"):
            return [((i - (n - 1) / 2) * pt, 0, 1.5, 1.5, "round", "th", "t") for i in range(n)], rect(L, d)
        return [((i - (n - 1) / 2) * pt, d / 2 + .3, .55, 1.4, "rect", "smd", "t") for i in range(n)] + \
            [(sx * (L / 2 - .2), -d * .25, 1.0, 1.5, "rect", "smd", "l" if sx < 0 else "r") for sx in (-1, 1)], rect(L + .4, d + 1.2)
    if k in ("hdr", "sock", "holes", "boxhdr", "pins"):
        nx, ny, pt = a["nx"], a.get("ny", 1), a.get("pitch", 2.54)
        d = a.get("pad", 1.7)
        pads = [((i - (nx - 1) / 2) * pt, (j - (ny - 1) / 2) * pt, d, a.get("padh", d), "rect" if (i == 0 and j == 0 and a.get("sq", True)) else ("oval" if a.get("padh") else "round"), "th" if k != "holes" else "thopen",
                 "t" if j == ny - 1 and ny > 1 else "b") for i in range(nx) for j in range(ny)]
        if k == "boxhdr":
            return pads, rect(nx * pt + 7.6, 8.9)
        return pads, rect(nx * pt, ny * pt)
    if k == "dip":
        n = a["n"] // 2
        return [((i - (n - 1) / 2) * 2.54, sy * 3.81, 1.5, 1.9, "oval", "th", "t" if sy > 0 else "b") for i in range(n) for sy in (-1, 1)], rect(n * 2.54 + .6, 9.6)
    if k == "module":  # WROOM-style: antenna at +y
        w, h = a.get("w", 18.0), a.get("h", 25.5)
        n, nb, pt, y0 = a.get("n", 14), a.get("nb", 12), a.get("pitch", 1.27), a.get("y0", -h / 2 + 1.5)
        pads = [(sx * (w / 2 - .1), y0 + i * pt, 1.4, .85, "rect", "smd", "l" if sx < 0 else "r") for i in range(n) for sx in (-1, 1)]
        pads += [((i - (nb - 1) / 2) * pt, -h / 2 - .05, .85, 1.7, "rect", "smd", "b") for i in range(nb)]
        return pads, rect(w + 1.0, h + 1.0)
    if k == "shield":
        return [], rect(a["w"] + .3, a["h"] + .3)
    if k == "sd":
        w, h = a.get("w", 14.0), a.get("h", 14.8)
        return [((i - 3.5) * 1.1 - .8, h / 2 + .3, .7, 1.2, "rect", "smd", "t") for i in range(8)] + \
            [(sx * w / 2, y, 1.2, 1.6, "rect", "smd", "l") for sx in (-1, 1) for y in (-h * .42, h * .4)], rect(w + .8, h + 1)
    if k == "pad":
        return [(0, 0, a["w"], a["h"], a.get("shape", "round"), a.get("typ", "test"), "t")], rect(a["w"], a["h"])
    if k == "lcd":
        return [], rect(a["d"], a["d"])
    if k == "cam":
        return [], rect(8.6, 8.6)
    if k == "btn":
        return [(sx * a.get("w", 6) * .55, sy * 2.2, 1.6, 1.2, "rect", "smd", "l" if sx < 0 else "r") for sx in (-1, 1) for sy in (-1, 1)], rect(a.get("w", 6) + 1.6, a.get("w", 6))
    if k == "sub":
        s = a["board"]
        return [], rect(s.w, s.h)
    raise KeyError(k)


def xf(p, x, y):
    r = math.radians(p.get("rot", 0))
    c, s = math.cos(r), math.sin(r)
    return p["x"] + x * c - y * s, p["y"] + x * s + y * c


def aabb(p, margin=0.0):
    x0, y0, x1, y1 = fp(p)[1]
    q = [xf(p, x, y) for x in (x0, x1) for y in (y0, y1)]
    return min(a for a, _ in q) - margin, min(b for _, b in q) - margin, max(a for a, _ in q) + margin, max(b for _, b in q) + margin


# ------------------------------------------------------------------- the DSL


def lab(w, h, lines, align="l", x=None, y=None, lead=1.35, ink="laser", rot=0, marks=()):
    """Printed or laser-marked text on a part. lines: [(text, cap height mm, bold)]."""
    return {"w": w, "h": h, "lines": [(l + (False,))[:3] for l in lines], "align": align, "x": x, "y": y, "lead": lead,
            "ink": ink, "rot": rot, "marks": list(marks)}


class B:
    def __init__(self, w, h, mask="green", r=3.0, t=1.6, seed=5, **kw):
        self.w, self.h, self.mask, self.r, self.t, self.seed = w, h, mask, r, t, seed
        self.parts, self.holes, self.silk, self.buses, self.keep = [], [], [], [], []
        self.notches = []   # castellations: (x, y, d)
        self.finish = kw.get("finish", "enig")
        self.font = kw.get("font", "sans")
        self.outline_passives = kw.get("outline_passives", False)
        self.grid = kw.get("grid", .22)
        self.trace = kw.get("trace", .12)
        self.stitch = kw.get("stitch", 2.6)
        self.corners = kw.get("corners")
        self.rnd = random.Random(seed)
        self.under = kw.get("under", 1.5)   # clearance below the board (solder tails, pins)

    def add(self, kind, x, y, rot=0, **kw):
        p = dict(kind=kind, x=x, y=y, rot=rot, **kw)
        self.parts.append(p)
        return p

    def hole(self, x, y, d, ring=0, bare=0):
        """A bolt hole. ring: plated annulus radius; bare: radius free of solder mask."""
        self.holes.append((x, y, d, ring, bare))

    def text(self, s, x, y, size=1.1, rot=0, align="c", bold=False, box=False):
        self.silk.append(("text", s, x, y, size, rot, align, bold))
        n = len(s) * size * .72
        ox = {"c": -n / 2, "l": 0, "r": -n}[align]
        r = math.radians(rot)
        q = [(x + u * math.cos(r) - v * math.sin(r), y + u * math.sin(r) + v * math.cos(r)) for u in (ox, ox + n) for v in (-size * .6, size * .6)]
        self.keep.append((min(a for a, _ in q), min(b for _, b in q), max(a for a, _ in q), max(b for _, b in q)))

    def line(self, *pts, w=.12):
        self.silk.append(("line", pts, w))

    def rect(self, x0, y0, x1, y1, w=.12):
        self.line((x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0), w=w)

    def row(self, kind, x, y, n, dx, dy, rot=0, **kw):
        return [self.add(kind, x + i * dx, y + i * dy, rot, **kw) for i in range(n)]

    def bus(self, a, sa, b, sb, n, off=0):
        self.buses.append((a, sa, b, sb, n, off))

    def rects(self):
        return [aabb(p, .12) for p in self.parts] + [(x - max(d / 2, rg, br) - .25, y - max(d / 2, rg, br) - .25, x + max(d / 2, rg, br) + .25, y + max(d / 2, rg, br) + .25)
                                                    for x, y, d, rg, br in self.holes] + self.keep

    def auto(self, n, near=None, sizes=(("0402", 8), ("0603", 1)), kinds=(("c", 5), ("r", 4)), reach=(.55, 3.2), avoid=(), area=None, group=(1, 4)):
        """Groups of small passives in line with nearby packages, the way decoupling lands on real boards."""
        rn = self.rnd
        busy = self.rects() + list(avoid)
        hosts = near or [p for p in self.parts if p["kind"] in ("bga", "lid", "qfn", "qfp", "sop", "ffc", "module")]
        x0, y0, x1, y1 = area or (0, 0, self.w, self.h)
        made = tries = 0
        pick = lambda t: rn.choices([a for a, _ in t], [b for _, b in t])[0]
        while made < n and tries < n * 120:
            tries += 1
            size, kind = pick(sizes), pick(kinds)
            w, h, _ = SIZES[size]
            k = rn.randint(*group)
            up = rn.random() < .5
            pitch = (h if not up else h) + rn.choice((.42, .5, .6))
            if hosts and rn.random() < .75:
                ax0, ay0, ax1, ay1 = aabb(rn.choice(hosts))
                s = rn.choice("lrtb")
                d = rn.uniform(*reach)
                if s in "lr":
                    cx, cy = (ax1 + d if s == "r" else ax0 - d), rn.uniform(ay0, ay1)
                    dx, dy = 0, pitch
                    rot = 0
                else:
                    cx, cy = rn.uniform(ax0, ax1), (ay1 + d if s == "t" else ay0 - d)
                    dx, dy = pitch, 0
                    rot = 90
            else:
                cx, cy = rn.uniform(x0 + 1, x1 - 1), rn.uniform(y0 + 1, y1 - 1)
                dx, dy, rot = (pitch, 0, 90) if up else (0, pitch, 0)
            grp, ok = [], True
            for i in range(k):
                p = dict(kind=kind, x=cx + i * dx, y=cy + i * dy, rot=rot, size=size)
                r = aabb(p, .18)
                if r[0] < x0 + .5 or r[1] < y0 + .5 or r[2] > x1 - .5 or r[3] > y1 - .5 or any(r[0] < q[2] and r[2] > q[0] and r[1] < q[3] and r[3] > q[1] for q in busy):
                    ok = False
                    break
                grp.append((p, r))
            if not grp or (not ok and len(grp) < 2):
                continue
            for p, r in grp:
                self.parts.append(p)
                busy.append(r)
                made += 1
        return made


BLK, GRN = "black", "green"


# --------------------------------------------------------------- the boards


def pi5():
    b = B(85, 56, "green", seed=12, font="pi", stitch=2.1)
    for x, y in ((3.5, 3.5), (61.5, 3.5), (3.5, 52.5), (61.5, 52.5)):
        b.hole(x, y, 2.7, 0, 3.05)
    b.hole(3.6, 9.5, 3.0)
    b.hole(61.5, 46.9, 3.0)
    b.add("hdr", 32.5, 52.5, nx=20, ny=2)
    b.rect(7.0, 49.75, 58.0, 55.25)
    soc = b.add("lid", 33.2, 22.9, w=17.3, h=17.3, t=2.3, style="2712",
                label=lab(13, 8, [("BROADCOM", 1.0), ("2712ZPKFSB00C1T", 1.0), ("TN2333 P31", 1.0), ("192-17 T3", 1.0)], ink="lid", lead=1.42))
    b.rect(24.2, 13.9, 42.2, 31.9)
    ram = b.add("bga", 33.3, 39.4, w=15.0, h=10.4, t=.95, label=lab(11, 7, [("MICRON", 1.0), ("3PB75 D8CJG", .9), ("LPDDR4X", .9)], ink="laser", x=2))
    b.rect(25.5, 33.9, 41.1, 44.9)
    rp1 = b.add("bga", 58.65, 35.3, w=12.3, h=12.3, t=1.0, label=lab(9, 9, [("RP1", 1.7), ("C0", 1.0), ("23/19", 1.0)], align="c"))
    phy = b.add("qfn", 64.4, 23.9, 45, w=6.2, h=6.2, pitch=.4, label=lab(5, 5, [("BCM54213", .62), ("PEKMLG", .62), ("TN2320", .62)], align="c"))
    pmic = b.add("qfn", 11.1, 15.3, w=6, h=6, pitch=.4, label=lab(5, 5, [("RENESAS", .7), ("DA9091", .7), ("2331", .6)], align="c"))
    wl = b.add("shield", 12.6, 42.9, w=10.9, h=12.9, t=1.9)
    # connectors
    b.add("usbc", 10.9, -1.3)
    h0 = b.add("uhdmi", 25.8, -1.2)
    h1 = b.add("uhdmi", 39.4, -1.2)
    b.add("usba2", 88.0, 47.0, 90, tongue="black")
    b.add("usba2", 88.0, 29.1, 90, tongue="blue")
    eth = b.add("rj45", 88.0, 10.2, 90)
    c1 = b.add("ffc", 49.3, 8.6, -90, n=22, L=16.4, d=3.1, plastic="brown")
    c0 = b.add("ffc", 55.6, 8.6, -90, n=22, L=16.4, d=3.1, plastic="brown")
    pc = b.add("ffc", 2.7, 30.4, -90, n=16, L=13.6, d=3.1, plastic="brown")
    b.add("jst", 18.7, 4.5, n=2, over=2.9)
    b.add("jst", 32.3, 3.6, n=3, over=2.9)
    b.add("jst", 67.0, 52.6, 90, n=4, over=2.9)
    b.add("hdr", 61.8, 9.3, nx=2, ny=2, short=True)
    b.add("holes", 18.7, 1.3, nx=2, pad=1.5)
    b.add("holes", 45.2, 3.1, 90, nx=2, pad=1.5)
    b.rect(44.1, .5, 46.3, 5.6)
    b.add("sidebtn", 0, 18.5, -90)
    b.add("led", 1.4, 13.3, 90, size="0603", hue="green")
    b.add("tant", 67.7, 44.2, 90, w=7.0, h=4.2, t=2.0, label=lab(5, 3, [("100j", 1.5), ("394PF", .9)], align="c"))
    b.add("xtal", 60.4, 17.6, 90, w=3.2, h=2.5, t=.8)
    b.add("xtal", 21.3, 19.5, 90, w=2.0, h=1.6, t=.6)
    # PMIC: output inductors and bulk capacitors all round it
    for x in (6.6, 8.9, 13.2, 15.6):
        b.add("ind", x, 22.0, 90, w=2.5, h=2.0, t=1.0)
    b.add("c", 11.05, 22.0, 90, size="0603")
    for y in (13.9, 17.4):
        b.add("ind", 5.3, y, w=2.0, h=1.6, t=1.0)
        b.add("ind", 17.0, y, w=2.0, h=1.6, t=1.0)
    for x in (8.2, 11.6, 13.7, 16.2):
        b.add("ind", x, 9.2, 90, w=2.0, h=1.6, t=1.0)
    b.row("c", 6.5, 19.5, 1, 0, 0, size="0805")
    b.row("c", 16.4, 19.5, 1, 0, 0, size="0805")
    b.row("c", 8.1, 11.35, 4, 1.05, 0, 90, size="0402")
    b.row("c", 13.0, 11.35, 3, 1.05, 0, 90, size="0402")
    b.row("c", 7.2, 13.2, 5, 0, .95, 0, size="0402")
    b.row("c", 15.0, 13.2, 5, 0, .95, 0, size="0402")
    b.row("c", 8.6, 19.35, 6, 1.0, 0, 90, size="0402")
    b.add("c", 14.8, 35.2, size="0805")
    b.add("sop", 43.0, 12.0, 0, w=1.7, h=3.0, n=4, pitch=.65, t=.9, lead=.45)
    b.add("sop", 64.8, 16.2, 90, w=1.4, h=2.4, n=4, pitch=.5, t=.8, lead=.35)
    b.add("sop", 70.4, 20.4, 90, w=1.4, h=2.4, n=4, pitch=.5, t=.8, lead=.35)
    b.add("sop", 56.1, 48.2, 0, w=1.5, h=2.8, n=3, pitch=.95, t=1.0, lead=.55)
    b.add("diode", 21.3, 19.5 - 4.6, 90, w=1.7, h=1.25, t=.8)
    # memory strap block
    b.rect(44.8, 35.2, 49.4, 41.6)
    for i, s in enumerate(("8G", "4G", "2G", "1G")):
        b.add("r", 46.0, 40.7 - i * 1.5, size="0402")
        b.text(s, 48.3, 40.7 - i * 1.5, 1.05)
    b.text("MEMORY", 43.9, 38.4, 1.0, 90)
    # text
    b.text("Raspberry Pi", 25.0, 47.95, 1.75, align="l", bold=True)
    b.text("5", 41.4, 47.6, 1.8, bold=True)
    b.rect(40.1, 46.4, 42.7, 48.8, w=.2)
    b.text("HAT+ GPIO INTERFACE", 49.7, 43.8, 1.0)
    b.rect(42.1, 43.0, 57.3, 44.6)
    b.text("Made in the UK", 18.95, 41.1, .9, 90)
    b.text("(c) Raspberry Pi 2022", 78.3, 38.3, .95)
    b.text("PCIe", 5.95, 30.0, 1.0, 90)
    b.text("J20", 4.6, 22.9, .8)
    b.text("CAM/DISP 1", 46.5, 14.2, .95, 90)
    b.text("CAM/DISP 0", 52.7, 14.2, .95, 90)
    b.text("PoE", 61.8, 13.0, 1.0)
    b.text("J14", 58.9, 13.6, .8, 90)
    b.text("J3", 58.2, 1.7, .8, 90)
    b.text("J4", 52.0, 1.7, .8, 90)
    b.text("FAN", 64.1, 49.6, 1.0, 90)
    b.text("J17", 68.9, 49.0, .8, 90)
    b.text("HDMI0", 25.8, 8.35, 1.0)
    b.text("HDMI1", 39.4, 8.35, 1.0)
    b.text("BAT", 18.7, 8.7, .95)
    b.text("UART", 32.6, 8.3, .85)
    b.text("STAT", 1.3, 9.6, .9, 90)
    b.text("PWR", 6.4, 8.8, .9, 90)
    b.text("PSW", 1.25, 23.0, .85, 90)
    b.text("J1", 5.3, 6.6, .8)
    b.text("J8", 6.2, 49.4, .8)
    b.text("J12", 75.8, 21.6, .85)
    b.text("USB3", 81.2, 21.6, .95)
    b.text("USB2", 81.2, 39.6, .85)
    b.keep += [(20.5, 24.5, 24, 31), (42.5, 15, 46.3, 32), (5.5, 24.5, 19, 35)]
    b.bus(soc, "r", c1, "t", 14)
    b.bus(soc, "r", rp1, "l", 14, 4)
    b.bus(ram, "l", soc, "l", 10)
    b.bus(ram, "r", soc, "r", 10)
    b.bus(pc, "t", soc, "l", 12)
    b.bus(rp1, "b", c0, "t", 12)
    b.bus(rp1, "r", phy, "t", 8)
    b.bus(soc, "b", h0, "t", 10)
    b.bus(soc, "b", h1, "t", 10, 12)
    b.keep_auto = [(20.5, 24.5, 24, 31)]
    b.keep = b.keep[:-3]
    b.auto(26, near=[rp1, phy], reach=(.6, 2.6))
    b.auto(22, near=[soc], reach=(.9, 2.0), avoid=b.keep_auto)
    b.auto(20, near=[pmic, wl], reach=(.6, 3.5))
    b.auto(16, near=[c0, c1, pc, h0, h1], reach=(.5, 1.6))
    # the diagonal field of AC-coupling capacitors between the SoC and RP1
    for i in range(8):
        x, y = 44.6 + (i % 4) * 1.5 + (i // 4) * 1.2, 25.0 + (i % 4) * 1.6 - (i // 4) * 2.0
        p = dict(kind="c", x=x, y=y, rot=45, size="0402")
        r = aabb(p, .1)
        if not any(r[0] < q[2] and r[2] > q[0] and r[1] < q[3] and r[3] > q[1] for q in b.rects()):
            b.parts.append(p)
    b.auto(14, near=[ram], reach=(.7, 1.8))
    b.auto(10, area=(62, 0, 85, 56))
    return b


def pi4():
    b = B(85, 56, "green", seed=31, font="pi", stitch=2.2)
    for x, y in ((3.5, 3.5), (61.5, 3.5), (3.5, 52.5), (61.5, 52.5)):
        b.hole(x, y, 2.7, 0, 3.05)
    b.add("hdr", 32.5, 52.5, nx=20, ny=2)
    b.rect(7.0, 49.75, 58.0, 55.25)
    soc = b.add("lid", 29.05, 32.3, w=15.0, h=15.0, t=2.1, style="2711",
                label=lab(9.4, 6.6, [("BROADCOM", .9), ("2711ZPKFSB06C0T", .74), ("TA2130", .74), ("112-46 B3 W", .74)], ink="lid", lead=1.5))
    ram = b.add("bga", 44.5, 32.6, w=10.2, h=14.7, t=.95, label=lab(9, 7, [("MICRON", .95), ("1WB77", .85), ("D9WHV", .85)], ink="laser", x=.8))
    b.rect(20.9, 24.2, 37.2, 40.4)
    phy = b.add("qfn", 58.2, 38.1, w=6, h=6, pitch=.4, label=lab(5, 5, [("BCM54213", .6), ("PEKMLG", .6), ("TN2117", .6)], align="c"))
    vl = b.add("qfn", 59.0, 24.0, w=8, h=8, pitch=.4, t=.9, label=lab(6, 5, [("VLI", 1.0), ("VL805-Q6", .8), ("2119", .8)], align="c"))
    pmic = b.add("qfn", 9.3, 12.2, w=5, h=5, pitch=.4, label=lab(4.4, 4, [("MXL7704", .62), ("-R3", .62), ("2112", .62)], align="c"))
    b.add("shield", 10.7, 42.5, w=10.4, h=12.6, t=1.7)
    b.add("usbc", 11.2, -1.3)
    h0 = b.add("uhdmi", 26.0, -1.2)
    h1 = b.add("uhdmi", 39.5, -1.2)
    b.add("jack35", 54.0, -2.4, d=14.4)
    b.add("rj45", 88.0, 45.75, 90)
    b.add("usba2", 88.0, 27.0, 90, tongue="blue")
    b.add("usba2", 88.0, 9.0, 90, tongue="black")
    dsi = b.add("ffc", 3.5, 28.0, 90, n=15, pitch=1.0, L=21.5, d=2.8, t=5.0, tall=True, plastic="white", latch="black")
    csi = b.add("ffc", 46.4, 11.5, 90, n=15, pitch=1.0, L=21.5, d=2.8, t=5.0, tall=True, plastic="white", latch="black")
    b.add("hdr", 61.3, 46.5, nx=2, ny=2, short=True)
    b.add("holes", 11.6, 20.4, nx=3, pad=1.6)
    b.rect(7.6, 19.0, 15.6, 21.8)
    b.add("ind", 14.6, 16.0, w=3.0, h=2.6, t=1.6)
    b.add("ind", 5.0, 16.1, w=2.5, h=2.0, t=1.2)
    b.add("ind", 14.4, 12.2, w=2.5, h=2.0, t=1.2)
    b.add("ind", 5.1, 9.9, 90, w=2.5, h=2.0, t=1.2)
    b.add("ind", 9.4, 16.6, w=2.5, h=2.0, t=1.2)
    b.add("diode", 19.4, 9.2, 90, w=4.3, h=2.6, t=2.1)
    b.add("tant", 66.7, 33.2, 90, w=3.5, h=2.8, t=1.9, label=lab(2.6, 2, [("107", 1.0)], align="c"))
    b.add("tant", 56.2, 17.2, w=3.5, h=2.8, t=1.9, label=lab(2.6, 2, [("107", 1.0)], align="c"))
    b.add("xtal", 62.3, 17.1, w=3.2, h=2.5, t=.8)
    b.add("xtal", 23.6, 21.3, w=2.5, h=2.0, t=.7)
    b.add("xtal", 63.5, 34.4, 90, w=2.5, h=2.0, t=.7)
    b.add("sop", 17.6, 29.0, w=1.6, h=2.9, n=3, pitch=.95, t=1.0, lead=.5)
    b.add("sop", 52.0, 20.6, 90, w=1.6, h=2.9, n=3, pitch=.95, t=1.0, lead=.5)
    b.add("sop", 34.0, 13.6, 90, w=1.6, h=2.9, n=3, pitch=.95, t=1.0, lead=.5)
    b.add("led", 1.5, 8.2, 90, size="0603", hue="red")
    b.add("led", 1.5, 11.0, 90, size="0603", hue="green")
    b.row("c", 11.2, 8.6, 1, 0, 0, size="0805")
    b.row("c", 14.8, 8.8, 2, 2.0, 0, 90, size="0805")
    b.row("c", 18.4, 14.6, 3, 0, 1.6, 0, size="0603")
    b.text("Raspberry Pi 4 Model B", 19.0, 45.5, 1.65, align="l", bold=True)
    b.text("(c) Raspberry Pi 2018", 19.0, 42.6, 1.0, align="l")
    b.text("FCC ID: 2ABCB-RPI4B", 23.0, 18.6, .85, align="l")
    b.text("IC: 20953-RPI4B", 23.0, 17.1, .85, align="l")
    b.text("Made in the UK", 18.3, 36.4, .9, 90)
    b.text("DISPLAY", 6.9, 28.0, .95, 90)
    b.text("CAMERA", 43.1, 11.5, .95, 90)
    b.text("GPIO", 55.8, 48.5, .95)
    b.text("PoE", 58.0, 46.5, .95, 90)
    b.text("J14", 61.3, 43.2, .8)
    b.text("J2", 17.0, 20.4, .8)
    b.text("RUN", 9.1, 22.9, .8)
    b.text("GLOBAL_EN", 14.6, 22.9, .8)
    b.text("ETHERNET", 66.0, 45.0, .85, 90)
    b.text("USB3", 66.0, 27.0, .9, 90)
    b.text("USB2", 66.0, 9.0, .9, 90)
    b.text("HDMI0", 26.0, 8.3, .95)
    b.text("HDMI1", 39.0, 8.3, .95)
    b.text("A/V", 50.2, 13.4, .85)
    b.text("PWR", 3.4, 8.2, .75, 90)
    b.text("ACT", 3.4, 11.4, .75, 90)
    b.text("J8", 6.2, 49.0, .8)
    b.bus(ram, "l", soc, "r", 16)
    b.bus(soc, "b", h0, "t", 10)
    b.bus(soc, "b", h1, "t", 10, 12)
    b.bus(dsi, "t", soc, "l", 10)
    b.bus(ram, "b", csi, "t", 10)
    b.bus(ram, "r", vl, "l", 6)
    b.bus(ram, "r", phy, "l", 8, 8)
    keep = [(16.6, 25, 20.6, 40), (37.5, 25, 39.2, 40), (50, 24, 54.4, 40)]
    b.auto(24, near=[phy, vl], reach=(.6, 2.6), avoid=keep[2:])
    b.auto(24, near=[soc, ram], reach=(.8, 2.0), avoid=keep)
    b.auto(26, near=[pmic], reach=(.6, 3.4), sizes=(("0402", 5), ("0603", 3)))
    b.auto(16, near=[csi, dsi, h0, h1], reach=(.5, 1.8))
    b.auto(26, area=(18, 9, 66, 49), sizes=(("0402", 6), ("0603", 2)))
    return b


def zero2w():
    b = B(65, 30, "zero", seed=17, font="pi", stitch=1.9, r=3.0, t=1.4, trace=.11)
    for x, y in ((3.5, 3.5), (61.5, 3.5), (3.5, 26.5), (61.5, 26.5)):
        b.hole(x, y, 2.75, 0, 3.0)
    b.add("holes", 32.5, 26.5, nx=20, ny=2, pad=1.75, drill=1.02)
    b.rect(7.0, 23.85, 58.0, 29.2)
    sip = b.add("bga", 27.0, 14.3, w=14.8, h=14.8, t=1.0, label=lab(11, 7, [("RP3A0-AU", 1.55), ("2104", 1.15), ("201221A", 1.15)], ink="laser", x=.6))
    sh = b.add("shield", 43.8, 13.7, w=11.8, h=12.0, t=1.6)
    b.add("sd", 7.0, 16.6, -90, w=11.8, h=11.8)
    hd = b.add("mhdmi", 12.4, -.9)
    b.add("musb", 41.4, -1.0)
    b.add("musb", 54.0, -1.0)
    csi = b.add("ffc", 62.9, 14.8, 90, n=22, L=16.0, d=3.2, plastic="white", latch="black")
    q = b.add("qfn", 55.2, 13.6, w=4, h=4, pitch=.5, label=lab(3.2, 2.4, [("PAM2306", .5), ("AYPKE", .5)], align="c"))
    b.add("ind", 52.6, 9.0, w=3.6, h=3.4, t=1.8, body="epoxy2")
    b.add("ind", 57.6, 17.6, w=2.6, h=2.2, t=1.2)
    b.add("sop", 52.0, 18.7, 90, w=1.4, h=2.8, n=3, pitch=.95, t=1.0, lead=.45)
    b.add("sop", 57.8, 21.5, 0, w=1.4, h=2.2, n=3, pitch=.65, t=.9, lead=.4)
    b.add("xtal", 15.6, 15.4, 90, w=2.5, h=2.0, t=.7)
    b.add("diode", 21.6, 4.2, w=1.8, h=1.3, t=.9)
    b.add("led", 60.0, 7.6, 90, size="0603", hue="green")
    b.row("c", 56.8, 9.6, 1, 0, 0, size="0805")
    b.row("c", 58.5, 13.2, 1, 0, 0, 90, size="0603")
    b.row("c", 51.4, 13.0, 2, 1.3, 0, 90, size="0603")
    b.row("c", 51.9, 21.8, 1, 0, 0, size="0805")
    for x, y in ((25.6, 3.4), (28.0, 3.4), (30.4, 3.4), (25.6, 1.4), (28.0, 1.4), (30.4, 1.4), (33.2, 2.4), (35.4, 4.6)):
        b.add("pad", x, y, w=1.2, h=1.2)
    b.text("GPIO", 37.6, 22.6, 1.0)   # the real board prints its name on the back only
    b.text("USB", 36.2, 6.9, .95)
    b.text("PWR IN", 48.4, 3.4, .8, 90)
    b.text("J8", 6.1, 23.4, .7)
    b.bus(sip, "b", hd, "t", 10)
    b.bus(sip, "r", csi, "t", 6)
    b.auto(18, near=[sip], reach=(.6, 1.6))
    b.auto(16, near=[q, csi], reach=(.5, 1.8))
    b.auto(18, near=[sh, hd], reach=(.6, 1.9))
    b.auto(8, area=(12, 6, 62, 23))
    return b


def wroom(b, x, y, lines, shield=(15.9, 17.7, -2.85, 2.25), rot=0, nb=12, lam="#0b0c10", cu="#1d1e25", code=(11.2, 1.0, 3.4)):
    """An Espressif WROOM module: its own thin board, printed antenna and laser-marked can."""
    marks = [("code", *code)] if code else []
    return b.add("module", x, y, rot, nb=nb, shield=shield,
                 art=dict(art="module", w=18.0, h=25.5, ant=6.1, lam=lam, cu=cu),
                 label=lab(shield[0] - .3, shield[1] - .3, lines, ink="shield", x=1.3, y=1.7, lead=1.65, marks=marks))


def rails(b, left, right, top, x0=1.27, x1=None, size=.68):
    """Two single-row headers, soldered from above, with a pin name beside each."""
    x1 = x1 or b.w - x0
    n = len(left)
    cy = top - (n - 1) * 1.27
    for x, names, s in ((x0, left, 1), (x1, right, -1)):
        b.add("hdr", x, cy, -90, nx=n, down=True, pad=1.55)
        for i, t in enumerate(names):
            b.text(t, x + s * 1.21, top - i * 2.54, size, 90 if s > 0 else -90)


def c5():
    b = B(25.4, 53.6, "black", seed=41, r=.8, stitch=2.0, outline_passives=True, trace=.13)
    m = wroom(b, 12.7, 47.1, [("ESPRESSIF", 1.65, True), ("ESP32-C5-WROOM-1", .93), ("", 1.0), ("", 1.0), ("", 1.0), ("", 1.0), ("MAN8R4", 1.1)])
    rails(b, "3V3 RST 2 3 0 1 6 7 8 9 10 26 25 5V G NC".split(), "G TX RX 24 23 15 27 4 5 NC 28 G 14 13 G NC".split(), 52.2)
    u0 = b.add("usbc", 6.7, -1.2)
    u1 = b.add("usbc", 18.7, -1.2)
    b.add("tact", 7.2, 13.6, w=3.6, h=3.3, t=1.5)
    b.add("tact", 18.4, 13.6, w=3.6, h=3.3, t=1.5)
    q = b.add("qfn", 15.6, 21.2, w=5, h=5, label=lab(4, 3.4, [("CP2102N", .66), ("A02GQFN28", .5), ("2339", .55)], align="c"))
    b.add("rgb", 6.6, 21.0, 90, s=4.6)
    b.add("hdr", 7.0, 29.6, nx=2, ny=1, top=8.4)
    b.add("ind", 16.2, 28.6, w=3.0, h=3.0, t=1.6, body="grey")
    b.add("sop", 11.6, 28.6, 0, w=1.6, h=2.9, n=3, pitch=.95, t=1.0, lead=.5)
    b.add("led", 20.2, 31.4, 0, size="0603", hue="red")
    b.add("diode", 12.7, 9.6, 90, w=2.7, h=1.6, t=1.0)
    b.add("diode", 12.8, 14.6, 90, w=2.7, h=1.6, t=1.0)
    b.text("RGB@IO27", 6.6, 17.4, .85)
    b.text("RESET", 7.2, 10.8, .85)
    b.text("BOOT", 18.4, 10.8, .85)
    b.text("UART", 6.7, 8.8, .95, bold=True)
    b.text("USB", 18.7, 8.8, .95, bold=True)
    b.text("J5", 7.0, 32.0, .8)
    b.text("D5", 20.2, 32.8, .7)
    b.text("L2", 16.2, 31.2, .75)
    b.bus(m, "b", q, "t", 5, 5)
    b.bus(q, "b", u0, "t", 3)
    for x, y, r, n, d in ((11.2, 21.2, 0, 4, 1.35), (20.6, 18.6, 0, 5, 1.35), (13.2, 25.4, 90, 5, 1.35), (13.6, 17.0, 90, 5, 1.35), (20.4, 26.4, 0, 3, 1.35)):
        for i in range(n):
            b.add("r" if (i * 7 + n) % 3 else "c", x + (i * d if r else 0), y + (0 if r else i * d), r, size="0402")
    b.auto(12, near=[q], reach=(1.0, 3.6), group=(1, 2), area=(4, 9, 21.4, 33.5))
    return b


def c6():
    b = B(25.4, 51.8, "navy", seed=43, r=.8, stitch=2.0, outline_passives=True, trace=.13)
    m = wroom(b, 12.7, 45.5, [("ESPRESSIF", 1.65, True), ("ESP32-C6-WROOM-1", .93), ("", 1.0), ("", 1.0), ("", 1.0), ("", 1.0), ("MCN8", 1.1)], lam="#14151d", cu="#2a2a35")
    rails(b, "3V3 RST 4 5 6 7 0 1 8 10 11 2 3 5V G NC".split(), "G TX RX 15 23 22 21 20 19 18 9 G 13 12 G NC".split(), 50.4)
    u0 = b.add("usbc", 6.7, -1.2)
    b.add("usbc", 18.7, -1.2)
    b.add("tact", 7.2, 13.2, w=3.6, h=3.3, t=1.5)
    b.add("tact", 18.4, 13.2, w=3.6, h=3.3, t=1.5)
    q = b.add("qfn", 16.0, 19.6, w=4, h=4, label=lab(3.4, 2.8, [("CP2102N", .56), ("A02GQFN24", .44), ("2318", .5)], align="c"))
    b.add("rgb", 7.0, 20.0, 90, s=4.6)
    b.add("hdr", 5.9, 28.0, 90, nx=2, ny=1, top=8.4, jumper=True)
    b.add("sot223", 14.6, 27.4, 90, label=lab(5, 2.6, [("SGM2212", .8), ("-3.3", .8)], align="c"))
    b.add("led", 20.6, 23.4, 90, size="0603", hue="red")
    b.add("diode", 12.7, 9.2, 90, w=2.7, h=1.6, t=1.0)
    b.add("diode", 12.8, 13.8, 90, w=2.7, h=1.6, t=1.0)
    b.text("RGB@IO8", 6.2, 16.8, .78)
    b.text("RESET", 7.2, 10.6, .85)
    b.text("BOOT", 18.4, 10.6, .85)
    b.text("UART", 6.7, 8.7, .95, bold=True)
    b.text("USB", 18.7, 8.7, .95, bold=True)
    b.text("J5", 8.2, 31.4, .8)
    b.bus(m, "b", q, "t", 5, 5)
    b.bus(q, "b", u0, "t", 3)
    for x, y, r, n, d in ((11.6, 18.2, 0, 4, 1.35), (20.6, 16.8, 0, 4, 1.35), (13.4, 16.2, 90, 5, 1.35), (8.9, 26.0, 0, 4, 1.35)):
        for i in range(n):
            b.add("r" if (i * 7 + n) % 3 else "c", x + (i * d if r else 0), y + (0 if r else i * d), r, size="0402")
    b.row("c", 20.4, 26.6, 2, 0, 2.6, 0, size="0805")
    b.auto(12, near=[q], reach=(1.0, 3.6), group=(1, 2), area=(4, 9, 21.4, 32))
    return b


def s3():
    b = B(25.4, 62.8, "navy", seed=47, r=.8, stitch=2.1, outline_passives=True, trace=.13)
    m = wroom(b, 12.7, 56.4, [("ESPRESSIF", 1.65, True), ("ESP32-S3-WROOM-1", .93), ("", 1.0), ("", 1.0), ("", 1.0), ("", 1.0), ("MCN8R8", 1.1)], lam="#14181d", cu="#262b33")
    rails(b, "3V3 3V3 RST 4 5 6 7 15 16 17 18 8 3 46 9 10 11 12 13 14 5V G".split(), "G TX RX 1 2 42 41 40 39 38 37 36 35 0 45 48 47 21 20 19 G G".split(), 61.3)
    u0 = b.add("musb", 7.0, -.9)
    b.add("musb", 18.4, -.9)
    b.add("tact", 7.6, 13.4, w=3.6, h=3.3, t=1.5)
    b.add("tact", 17.8, 13.4, w=3.6, h=3.3, t=1.5)
    q = b.add("qfn", 12.7, 21.4, w=5, h=5, label=lab(4, 3.4, [("CP2102N", .66), ("A02GQFN28", .5), ("2151", .55)], align="c"))
    b.add("rgb", 7.2, 30.4, 90, s=4.6)
    b.add("sot223", 16.0, 35.8, 90, label=lab(5, 2.6, [("SGM2212", .8), ("-3.3", .8)], align="c"))
    b.add("led", 20.2, 29.6, 90, size="0603", hue="red")
    b.add("diode", 12.7, 11.2, 90, w=2.7, h=1.6, t=1.0)
    b.add("diode", 20.2, 20.0, 90, w=2.7, h=1.6, t=1.0)
    b.add("sop", 6.0, 20.6, 0, w=1.4, h=2.6, n=3, pitch=.65, t=.95, lead=.45)
    b.text("RGB@IO38", 6.7, 26.3, .8)
    b.text("BOOT", 7.6, 10.7, .85)
    b.text("RESET", 17.8, 10.7, .85)
    b.text("UART", 7.0, 8.1, .95, bold=True)
    b.text("USB", 18.4, 8.1, .95, bold=True)
    b.text("ESP32-S3-DevKitC-1", 14.8, 40.7, .8)
    b.bus(m, "b", q, "t", 6, 3)
    b.bus(q, "b", u0, "t", 3)
    for x, y, r, n, d in ((8.2, 19.0, 0, 4, 1.35), (17.2, 18.4, 0, 5, 1.35), (10.2, 26.0 + 2.3, 90, 6, 1.35), (10.0, 17.0, 90, 5, 1.35), (6.0, 35.2, 90, 4, 1.35)):
        for i in range(n):
            b.add("r" if (i * 7 + n) % 3 else "c", x + (i * d if r else 0), y + (0 if r else i * d), r, size="0402")
    b.row("c", 9.4, 37.4, 1, 0, 0, size="0805")
    b.row("c", 11.6, 33.0, 1, 0, 0, size="0805")
    b.auto(14, near=[q], reach=(1.0, 4.4), group=(1, 2), area=(4, 9, 21.4, 42))
    return b


def devkitc():
    b = B(27.9, 48.2, "navy", seed=53, r=.8, stitch=2.0, outline_passives=True, trace=.13)
    m = wroom(b, 13.95, 41.6, [("ESPRESSIF", 1.6, True), ("ESP32-WROOM-32E", .98), ("FCC ID: 2AC7Z-ESP32WROOM32E", .62), ("", 1.0), ("", 1.0), ("", 1.0), ("M0N4", 1.1)], nb=10)
    rails(b, "3V3 EN VP VN 34 35 32 33 25 26 27 14 12 GND 13 D2 D3 CMD 5V".split(), "GND 23 22 TX RX 21 GND 19 18 5 17 16 4 0 2 15 D1 D0 CLK".split(), 46.96)
    u = b.add("musb", 13.95, -1.1)
    b.add("tact", 5.9, 3.7, w=3.4, h=2.9, t=1.5)
    b.add("tact", 22.0, 3.7, w=3.4, h=2.9, t=1.5)
    q = b.add("qfn", 13.9, 12.2, w=5, h=5, label=lab(4, 3.4, [("CP2102N", .66), ("A02GQFN28", .5), ("2107", .55)], align="c"))
    b.add("sot223", 15.6, 21.2, -90, label=lab(5, 2.6, [("AMS1117", .85), ("3.3", .85)], align="c"))
    b.add("led", 6.0, 12.4, 90, size="0603", hue="red")
    b.add("sop", 21.4, 11.6, 0, w=1.6, h=2.9, n=3, pitch=.95, t=1.0, lead=.5)
    b.add("sop", 21.9, 17.2, 0, w=1.6, h=2.9, n=3, pitch=.95, t=1.0, lead=.5)
    b.row("c", 5.3, 18.2, 3, 2.1, 0, 90, size="0805")
    b.row("c", 5.3, 21.4, 3, 2.1, 0, 90, size="0805")
    for i in range(4):   # wider alternate footprint for the WROVER module
        for x in (4.7, 23.2):
            b.add("pad", x, 23.9 + i * 1.27, w=1.9, h=.85, shape="rect")
    b.text("EN", 5.9, 6.3, .95, bold=True)
    b.text("Boot", 22.0, 6.3, .95, bold=True)
    b.bus(m, "b", q, "t", 5, 3)
    b.bus(q, "b", u, "t", 4)
    for x, y, r, n, d in ((9.4, 10.2, 0, 4, 1.35), (18.0, 10.2, 0, 4, 1.35), (11.2, 16.4, 90, 5, 1.35), (5.4, 15.2, 90, 4, 1.35), (20.0, 15.0, 90, 3, 1.35)):
        for i in range(n):
            b.add("r" if (i * 7 + n) % 3 else "c", x + (i * d if r else 0), y + (0 if r else i * d), r, size="0402")
    b.auto(10, near=[q], reach=(1.0, 3.6), group=(1, 2), area=(4, 7, 23.9, 28))
    return b


def uno():
    b = B(68.58, 53.34, "blue", seed=61, r=1.0, finish="hasl", stitch=4.2, trace=.24, grid=.28, font="round",
          corners=[(0, 0), (66.04, 0), (66.04, 2.54), (68.58, 5.08), (68.58, 37.85), (66.04, 40.39), (66.04, 51.82), (64.52, 53.34), (0, 53.34)])
    for x, y in ((14.0, 2.54), (15.24, 50.8), (66.04, 7.62), (66.04, 35.56)):
        b.hole(x, y, 3.2, 0, 0)
    b.add("usbb", -6.3, 38.1, -90)
    b.add("dcjack", -1.9, 7.62, -90)
    b.add("sock", 30.226, 50.8, nx=10)
    b.add("sock", 54.61, 50.8, nx=8)
    b.add("sock", 36.83, 2.54, nx=8)
    b.add("sock", 57.15, 2.54, nx=6)
    dip = b.add("dip", 48.8, 15.6, 180, n=28, label=lab(22, 4.6, [("ATMEGA328P-PU", 1.5), ("2144", 1.2)], ink="laser", align="c", lead=1.5))
    b.add("hdr", 64.3, 27.9, 90, nx=3, ny=2, pin="tin")
    b.add("hdr", 18.6, 44.3, nx=3, ny=2, pin="tin")
    q = b.add("qfn", 27.6, 36.6, 45, w=5, h=5, label=lab(3.8, 2.8, [("MEGA16U2", .62), ("-MU", .62), ("2130", .6)], align="c"))
    b.add("hc49", 22.0, 28.9, 0, label=lab(8, 2.4, [("16.000", 1.4)], align="c", ink="lid"))
    b.add("elec", 19.3, 13.2, d=6.3, t=5.8, label=lab(4, 4, [("47", 1.1), ("16V", 1.0)], align="c", ink="black"))
    b.add("elec", 26.7, 13.2, d=6.3, t=5.8, label=lab(4, 4, [("47", 1.1), ("16V", 1.0)], align="c", ink="black"))
    b.add("sot223", 13.6, 21.0, 90, label=lab(5, 2.6, [("NCP1117", .8), ("ST50T3G", .7)], align="c"))
    b.add("diode", 6.0, 17.0, w=4.4, h=2.6, t=2.2, label=lab(3, 1.6, [("M7", 1.2)], align="c"))
    b.add("sop", 23.0, 21.4, 90, w=3.9, h=4.9, n=4, t=1.5, lead=1.0, label=lab(3.4, 2.4, [("LMV358", .72), ("IDGKR", .6)], align="c"))
    b.add("sop", 9.0, 27.0, 90, w=3.0, h=3.0, n=4, pitch=.65, t=1.0, lead=.9)
    b.add("btn", 7.2, 48.6, w=6.0, cap="red")
    b.add("fuse", 15.0, 33.0, 90, size="1210")
    for y, h, t in ((43.4, "amber", "L"), (39.6, "amber", "TX"), (37.0, "amber", "RX")):
        b.add("led", 34.6, y, 0, size="0805", hue=h)
        b.text(t, 37.6, y, 1.1)
    b.add("led", 61.6, 35.6, 0, size="0805", hue="green")
    b.text("ON", 58.0, 35.6, 1.2)
    # ceramic resonator and capacitor by the processor
    b.add("ind", 40.0, 23.4, w=3.2, h=1.3, t=.9, body="brass")
    for i, t in enumerate(("AREF", "GND", "13", "12", "~11", "~10", "~9", "8")):
        b.text(t, 18.796 + (i + 2) * 2.54, 47.2, 1.05, 90)
    for i, t in enumerate(("7", "~6", "~5", "4", "~3", "2", "1", "0")):
        b.text(t, 45.72 + i * 2.54, 47.2, 1.05, 90)
    b.text("DIGITAL (PWM~)", 47.0, 44.0, 1.25)
    for i, t in enumerate(("", "IOREF", "RESET", "3.3V", "5V", "GND", "GND", "Vin")):
        t and b.text(t, 27.94 + i * 2.54, 6.4, .95, 90)
    for i in range(6):
        b.text(f"A{i}", 50.8 + i * 2.54, 5.7, 1.05, 90)
    b.text("POWER", 37.6, 9.3, 1.2)
    b.text("ANALOG IN", 57.2, 8.6, 1.2)
    b.line((28.2, 8.5), (46.4, 8.5), w=.2)
    b.line((50.0, 7.6), (64.2, 7.6), w=.2)
    b.text("ARDUINO", 48.6, 37.6, 2.5, bold=True)
    b.text("UNO", 46.2, 31.6, 2.6, bold=True)
    b.line((41.4, 29.4), (51.0, 29.4), (52.0, 30.4), (52.0, 32.8), (51.0, 33.8), (41.4, 33.8), (40.4, 32.8), (40.4, 30.4), (41.4, 29.4), w=.32)
    b.text("WWW.ARDUINO.CC", 49.4, 26.2, .95)
    b.text("MADE IN ITALY", 49.4, 24.4, .95)
    b.text("ICSP", 60.3, 27.9, 1.05, 90)
    b.bus(dip, "b", q, "r", 5, 3)
    b.auto(14, near=[q], reach=(.9, 4.5), sizes=(("0603", 1),), group=(1, 4))
    b.auto(18, area=(8, 9, 33, 48), sizes=(("0603", 5), ("0805", 1)), group=(1, 3))
    b.auto(6, area=(34, 22, 62, 44), sizes=(("0603", 1),), group=(1, 2))
    return b


def xiao():
    b = B(17.8, 21.0, "black", seed=71, r=1.9, t=1.2, stitch=1.5, trace=.09, grid=.16)
    for x in (0.0, 17.8):
        for i in range(7):
            b.notches.append((x, 10.5 - 7.62 + i * 2.54, 1.0))
    b.add("holes", 1.55, 10.5, -90, nx=7, pad=1.45, drill=.85, sq=False)
    b.add("holes", 16.25, 10.5, 90, nx=7, pad=1.45, drill=.85, sq=False)
    b.add("usbc", 8.9, 22.4, 180, d=7.3)
    sh = b.add("shield", 8.9, 11.0, w=12.2, h=7.6, t=1.5, tabs=False,
               label=dict(lab(11.4, 6.8, [("seeed studio", 1.12, True), ("Model:XIAO-nRF54L15", .62), ("FCC ID:Z4T-XIAONRF54L15", .56), ("", .3), ("R 217-252398", .62)], x=.5, lead=1.42), paper="#e8e9ea", color=(26, 30, 44)))
    b.add("tact", 4.5, 5.35, w=2.7, h=2.4, t=1.0, base="steel")
    b.add("tact", 13.3, 5.35, w=2.7, h=2.4, t=1.0, base="steel")
    mic = b.add("mic", 8.9, 5.2, w=3.0, h=2.0, body="tinshield")
    b.add("ufl", 5.3, 1.8, 0)
    b.add("antchip", 11.6, 1.6, w=5.0, h=2.0, t=1.1, body="grey")
    b.add("led", 3.15, 17.6, 90, size="0402", hue="green")
    b.add("led", 14.65, 17.6, 90, size="0402", hue="red")
    b.text("R", 3.05, 2.7, .7)
    b.text("B", 15.0, 3.2, .7)
    b.text("L", 3.1, 19.2, .7)
    b.text("C", 14.7, 19.2, .7)
    b.row("c", 7.3, 3.15, 5, .8, 0, 90, size="0201")
    b.auto(26, near=[sh, mic], reach=(.3, .9), sizes=(("0201", 3), ("0402", 1)), area=(2.3, .3, 15.5, 20))
    return b


def olimex():
    b = B(90, 28, "red", seed=83, r=1.6, stitch=2.8, trace=.16, grid=.24)
    b.hole(60.6, 25.0, 3.2, 0, 0)
    b.hole(60.6, 3.0, 3.2, 0, 0)
    b.add("rj45", -1.2, 9.4, -90, d=22.6)
    b.add("jst", 9.2, 24.6, 180, n=2, pitch=2.0, over=3.9, d=4.6, t=5.6, th=True, plastic="white")
    u = b.add("musb", 19.2, 28.7, 180)
    b.add("drum", 33.4, 15.6, 20, d=9.6, t=4.8, label=lab(5, 3, [("330", 1.9, True)], align="c", ink="white"))
    b.add("elec", 43.6, 20.2, d=5.0, t=5.4, label=lab(3.4, 3.4, [("47", .95), ("25V", .85)], align="c", ink="black"))
    b.add("elec", 46.0, 5.6, d=5.0, t=5.4, label=lab(3.4, 3.4, [("100", .95), ("16V", .85)], align="c", ink="black"))
    s = b.add("sop", 43.6, 12.8, 90, w=3.9, h=4.9, n=4, t=1.5, lead=1.0, label=lab(3.8, 2.6, [("TPS2378", .7), ("DDA", .7)], align="c"))
    phy = b.add("qfn", 27.0, 5.8, w=4, h=4, pitch=.5, label=lab(3.2, 2.4, [("LAN8710A", .52), ("EZC", .52)], align="c"))
    b.add("ind", 36.4, 6.0, w=6.4, h=6.4, t=3.0, body="epoxy2", label=lab(4, 2, [("4R7", 1.3)], align="c"))
    ch = b.add("sop", 24.9, 14.6, 0, w=3.9, h=9.9, n=8, t=1.5, lead=1.0, label=lab(8, 2.6, [("CH340T", 1.0), ("2132", .9)], align="c", rot=-90))
    b.add("boxhdr", 53.6, 13.6, 90, nx=5)
    b.add("sop", 30.4, 22.8, 90, w=1.6, h=2.9, n=3, pitch=.95, t=1.0, lead=.5)
    b.add("diode", 26.0, 24.8, w=4.0, h=2.4, t=2.0)
    b.add("xtal", 31.8, 5.0, 90, w=3.2, h=2.5, t=.8)
    m = wroom(b, 83.2, 14.0, [("ESPRESSIF", 1.6, True), ("ESP32-WROOM-32E", .98), ("FCC ID: 2AC7Z-ESP32WROOM32E", .62), ("", 1.0), ("", 1.0), ("", 1.0), ("M0N4", 1.1)], rot=-90, nb=10)
    b.add("tact", 78.6, 25.4, w=4.2, h=3.2, t=1.6, base="steel")
    b.add("tact", 78.6, 2.5, w=4.2, h=3.2, t=1.6, base="steel")
    b.add("holes", 41.5, 26.2, nx=10, pad=1.8)
    b.add("holes", 41.5, 1.7, nx=10, pad=1.8)
    b.add("led", 14.2, 26.4, 0, size="0603", hue="amber")
    b.add("led", 70.6, 25.8, 0, size="0603", hue="red")
    b.text("ESP32-PoE", 63.9, 13.9, 2.5, -90, bold=True)
    b.text("RST1", 85.0, 26.3, 1.0)
    b.text("BUT1", 85.0, 1.8, 1.0)
    b.text("CHRG", 13.6, 24.7, .62)
    b.text("PWR", 67.6, 25.8, .85)
    b.text("LiPo", 13.6, 21.8, .95)
    b.text("OLIMEX", 67.3, 13.9, 1.2, -90, bold=True)
    b.bus(phy, "r", m, "l", 4)
    b.auto(20, near=[phy, ch, s], reach=(.7, 3.0), sizes=(("0603", 3), ("0402", 3)))
    b.auto(14, area=(22, 3, 50, 25), sizes=(("0603", 4), ("0805", 1)))
    b.auto(14, area=(69.2, 2, 74.5, 24), sizes=(("0603", 1), ("0402", 1)))
    return b


def bk7258():
    b = B(72, 46, "darkgreen", seed=97, r=1.8, stitch=2.8, trace=.14)
    for x, y in ((3, 3), (69, 3), (3, 43), (69, 43)):
        b.hole(x, y, 3.0, 2.6, 0)
    for x in (22, 50):
        b.add("lcd", x, 29.2, d=19.6, art=dict(art="eye", w=8, h=8))
    b.add("cam", 36, 36.0)
    soc = b.add("qfn", 36, 14.6, w=8, h=8, pitch=.4, label=lab(6, 4.6, [("BEKEN", 1.0, True), ("BK7258", 1.1), ("QN88", .8)], align="c"))
    nand = b.add("qfn", 48.6, 13.4, w=8, h=6, pitch=1.27, n={"l": 4, "r": 4, "t": 0, "b": 0}, t=.8, label=lab(6, 3.4, [("SD NAND", .9), ("128MB", .8)], align="c"))
    nfc = b.add("qfn", 63.6, 31.6, w=5, h=5, pitch=.5, label=lab(4, 3, [("MFRC522", .7), ("02", .6)], align="c"))
    amp = b.add("sop", 16.6, 10.2, 90, w=3.9, h=4.9, n=4, t=1.5, lead=1.0)
    for i, t in enumerate(("S1", "S2", "S3")):
        b.add("btn", 26 + i * 10, 3.9, w=5.2, cap_h=1.4)
        b.text(t, 26 + i * 10, 7.6, 1.1, bold=True)
    b.add("btn", 60.5, 3.9, w=5.2, cap_h=1.4)
    b.text("RST", 60.5, 7.6, 1.1, bold=True)
    b.add("usbc", -1.2, 17.0, -90)
    b.add("usbc", -1.2, 28.6, -90)
    b.add("jst", 11.8, 3.6, n=2, pitch=1.25, over=3.4, d=3.6, t=3.4, plastic="white")
    b.add("jst", 68.6, 24.0, 90, n=2, pitch=2.0, over=3.9, d=4.4, t=5.4, th=True, plastic="white")
    b.add("mic", 63.6, 39.6)
    uart = b.add("qfn", 9.7, 22.8, w=4, h=4, pitch=.5, label=lab(3, 2, [("CH340", .6)], align="c"))
    acc = b.add("qfn", 60.6, 20.4, w=2, h=2, pitch=.5, t=.9)
    b.add("elec", 23.0, 12.8, d=5.0, t=5.4, label=lab(3.4, 3.4, [("100", .95), ("16V", .85)], align="c", ink="black"))
    b.add("drum", 9.8, 10.8, d=5.0, t=2.8, label=lab(3, 1.6, [("4R7", .9)], align="c", ink="white"))
    b.add("xtal", 28.8, 13.6, 90, w=3.2, h=2.5, t=.8)
    b.add("led", 64.6, 16.6, size="0603", hue="red")
    b.add("led", 64.6, 14.2, size="0603", hue="green")
    b.add("ufl", 36.0, 23.2)
    b.text("AIDK AI TOY", 36, 44.2, 1.4, bold=True)
    b.text("UART", 9.6, 34.2, .9)
    b.text("SPK", 11.8, 7.0, .85)
    b.text("BAT", 64.6, 20.4, .95)
    b.text("MIC", 63.6, 36.9, .9)
    b.text("LEFT EYE", 22, 42.0, .9)
    b.text("RIGHT EYE", 50, 42.0, .9)
    b.bus(soc, "r", nand, "l", 4)
    b.bus(soc, "l", uart, "r", 5)
    b.bus(soc, "t", nfc, "b", 6)
    b.auto(30, near=[soc, nand, nfc, uart, amp, acc], reach=(.8, 2.8), sizes=(("0402", 5), ("0603", 2)))
    b.auto(26, area=(5, 6, 67, 42), sizes=(("0402", 3), ("0603", 2)))
    return b


BOARDS = {"raspberry-pi-5": pi5, "raspberry-pi-4b": pi4, "raspberry-pi-zero-2w": zero2w, "espressif-esp32-c5-devkitc-1": c5,
          "arduino-uno-r3": uno, "seeed-xiao-nrf54l15-sense": xiao, "esp32-devkit-c": devkitc, "espressif-esp32-s3-devkitc-1": s3,
          "espressif-esp32-c6-devkitc-1": c6, "olimex-esp32-poe": olimex, "beken-bk7258-ai-toy-dev-board": bk7258}
# floor: studio.FLOORS group. az/el: camera azimuth from the front edge (degrees,
# positive swings to the right) and elevation. spin: the board turned on the table.
# unit/yaw: scale (per metre) and turn that keep each GLB's existing convention.
_kit = dict(floor="boards", az=0, el=44, spin=56, unit=100)
VIEW = {"raspberry-pi-5": dict(floor="computers", az=36, el=43), "raspberry-pi-4b": dict(floor="computers", az=36, el=43),
        "raspberry-pi-zero-2w": dict(floor="computers", az=20, el=50), "espressif-esp32-c5-devkitc-1": dict(_kit, unit=1),
        "espressif-esp32-c6-devkitc-1": dict(_kit), "espressif-esp32-s3-devkitc-1": dict(_kit), "esp32-devkit-c": dict(_kit),
        "arduino-uno-r3": dict(floor="boards", az=-24, el=50, unit=100), "seeed-xiao-nrf54l15-sense": dict(floor="boards", az=0, el=52, spin=-32, unit=100, yaw=-90),
        "olimex-esp32-poe": dict(floor="boards", az=14, el=50, unit=100, yaw=90), "beken-bk7258-ai-toy-dev-board": dict(floor="boards", az=20, el=52, unit=100)}
