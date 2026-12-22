"""Board layouts for pcb.py: what sits where on real circuit boards and computers.

Pure Python with no Blender or imaging imports, so the texture painter and the
Blender builder read the same data. Everything is in millimetres, measured from
the board's bottom-left corner looking at the component side. Connector origins
are the centre of the opening; at rot=0 the opening faces -y, and rot turns
counter-clockwise (90 makes it face +x).

Positions come from the makers' mechanical drawings, user guides and CAD.
Traces, vias and most small passives are plausible fill, not real artwork.
"""
import math
import os
import random
from pathlib import Path

ASSETS = str(Path(__file__).resolve().parent / "assets") + "/"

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
    if k in ("tray", "heatsink", "wires"):
        return [], rect(.1, .1)
    if k in ("screw", "panscrew"):
        return [], rect(a["d"], a["d"])
    if k == "dp":
        return [((i - 9.5) * .5, 14.0, .28, 1.2, "rect", "smd", "t") for i in range(20)] + \
            [(sx * 8.3, y, 1.3, 2.2, "oval", "th", "l") for sx in (-1, 1) for y in (4.6, 11.0)], (-8.8, 0, 8.8, 14.6)
    if k == "usba3":
        return [((i - 1.5) * 2.0, 16.9 - 1.6 * j, 1.1, 1.1, "round", "th", "t") for i in range(4) for j in (0, 1)] + \
            [(sx * 7.2, y, 1.4, 2.4, "oval", "th", "l") for sx in (-1, 1) for y in (6.9, 12.0)], (-7.4, 0, 7.4, 18.2)
    if k == "sodimm":   # 260 contacts in two rows, 144 and 116 either side of the key
        xs = [-33.75 + i * .5 for i in range(72)] + [4.35 + i * .5 for i in range(58)]
        return [(x, -3.7, .3, 1.3, "rect", "smd", "b") for x in xs] + [(x, 4.0, .3, 1.3, "rect", "smd", "t") for x in xs], (-37.2, -4.4, 37.2, 22)
    if k == "csi":
        return [((i - 10.5) * .5, 2.75, .28, 1.0, "rect", "smd", "t") for i in range(22)] + \
            [(sx * 7.6, 1.2, 1.4, 1.8, "rect", "smd", "l" if sx < 0 else "r") for sx in (-1, 1)], (-8.3, -2.5, 8.3, 3.3)
    if k == "rahdr":
        return [((i - (a["nx"] - 1) / 2) * 2.54, 0, 1.7, 1.7, "round", "th", "b") for i in range(a["nx"])], (-a["nx"] * 1.27, -1, a["nx"] * 1.27, 10)
    if k in ("flex", "standoff", "strip", "usbtail"):
        return [], rect(.1, .1)
    if k == "smdhdr":
        n = a["nx"]
        return [((i - (n - 1) / 2) * 2.54, sy * 3.15, 1.0, 2.1, "rect", "smd", "t" if sy > 0 else "b") for i in range(n) for sy in (-1, 1)], rect(n * 2.54, 8.4)
    if k == "m2":      # M.2 socket, 0.5 mm staggered rows, body 22 x 6.5; card enters from -y
        xs = [-9.25 + i * .5 for i in range(38) if not a["key"][0] <= i <= a["key"][1]]
        return [(x, 4.3, .28, 1.4, "rect", "smd", "t") for x in xs] + [(x + .25, -4.3, .28, 1.4, "rect", "smd", "b") for x in xs], rect(22.6, 10)
    if k == "usba1":
        return [((i - 1.5) * (2.5 if i in (0, 3) else 2.0), 13.9, 1.6, 2.4, "oval", "th", "t") for i in range(4)] + \
            [(sx * 6.57, y, 1.5, 2.8, "oval", "th", "l") for sx in (-1, 1) for y in (8.0,)], (-6.8, 0, 6.8, 13.6)
    if k == "jsth":    # side-entry wire connector, opening faces -y
        n, pt, w, d = a["n"], a["pitch"], a["w"], a["d"]
        return [((i - (n - 1) / 2) * pt, d + .4, .5, 1.5, "rect", "smd", "t") for i in range(n)] + [(sx * (w / 2 + .3), 1.6, 1.2, 2.0, "rect", "smd", "l" if sx < 0 else "r") for sx in (-1, 1)], (-w / 2, 0, w / 2, d)
    if k == "lands":   # an empty footprint
        return [(x, y, a["pw"], a["ph"], a.get("shape", "rect"), a.get("typ", "smd"), "t") for x, y in a["at"]], rect(a["w"], a["h"])
    if k == "die":
        return _rows("lrtb", a["w"], a["h"], 18, .5, .12, .12, -.25, "esc"), rect(a["w"], a["h"])
    if k == "slidebtn":
        return [(sx * 3.0, sy * 1.0, 1.1, .8, "rect", "smd", "l" if sx < 0 else "r") for sx in (-1, 1) for sy in (-1, 1)], rect(7, 3.6)
    if k == "dphdmi":
        return [((i - 9.5) * .8, 14.6 + 1.2 * (i % 2), .8, .8, "round", "th", "t") for i in range(20)] + \
            [(sx * 8.5, y, 1.5, 2.4, "oval", "th", "l") for sx in (-1, 1) for y in (4.5, 11.5)], (-8.8, 0, 8.8, 17.4)
    if k in ("nanosink", "case", "cad"):
        return [], rect(.1, .1)
    if k in ("agxorin", "agxthor"):
        return [], rect(.1, .1)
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
        self.case = kw.get("case", False)     # an enclosure: no bare board to draw
        self.barecol = kw.get("barecol", (186, 160, 52))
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


def orin_nano():
    """Jetson Orin Nano (Super) Developer Kit. Positions scaled from figures 1-4, 4-1 and 4-2 of
    NVIDIA's carrier board specification SP-11324-001 v1.3; looks from the photo in its user guide."""
    b = B(100, 79, "black", r=1.0, t=1.57, seed=41, stitch=2.2, under=5)
    b.add("tray", 50, 43.85, w=103, h=90.5, z0=-6.5, cut=(100.7, 79.7, 0, -4.35))
    for x, y in ((4.0, 74.9), (89.8, 74.9), (4.0, 17.1), (89.8, 17.1)):
        b.hole(x, y, 2.7, 0, 0)
        b.add("screw", x, y, 20 + x, d=5.0)
    b.hole(95.8, 74.9, 2.75)
    b.hole(95.8, 17.1, 2.75)
    for x, y in ((9.2, 76.3), (84.5, 76.4)):
        b.hole(x, y, 1.1, .85)
    for x, y in ((8.1, 45.8), (8.1, 22.6)):
        b.hole(x, y, 1.1)
    b.hole(86.2, 32.5, 2.6, 2.1)
    # ports along the front edge, flush with the tray
    b.add("dcjack", 6.1, -1.5, square=True)
    dp = b.add("dp", 22.8, -1.6)
    u0 = b.add("usba3", 42.6, -1.5)
    u1 = b.add("usba3", 59.5, -1.5)
    eth = b.add("rj45", 76.9, -1.5, plain=True)
    uc = b.add("usbc", 91.8, -1.5, d=9.5, slots=False)
    b.add("hdr", 95.8, 46.0, 90, nx=20, ny=2, top=8.9)
    c0 = b.add("csi", 2.75, 58.4, -90)
    c1 = b.add("csi", 2.75, 33.6, -90)
    so = b.add("sodimm", 48.0, 32.5)
    b.add("jst", 87.6, 69.4, n=4, pitch=1.25, over=3.1, d=4.0, t=3.2, plastic="black")
    b.add("rahdr", 35.9, 68.9, nx=12)
    b.add("holes", 61.2, 68.9, nx=4, pad=1.6)
    b.add("holes", 14.75, 22.0, nx=2, pad=1.7)
    b.add("holes", 80.6, 21.8, nx=4, pad=1.6)
    # packages the drawing shows
    ics = [b.add("qfn", 89.7, y, w=3.4, h=4.2, t=.9, pitch=.5) for y in (58.9, 46.3, 38.6)]
    b.add("xtal", 4.1, 45.1, w=3.2, h=2.5, t=.8)
    b.add("xtal", 12.6, 25.6, w=3.2, h=2.5, t=.8)
    b.add("diode", 75.2, 25.7, w=5.6, h=4.0, t=2.2)
    b.add("diode", 84.2, 25.7, 180, w=5.6, h=4.0, t=2.2)
    b.add("diode", 12.6, 15.1, w=3.0, h=2.7, t=1.1)
    b.add("diode", 35.8, 20.1, 90, w=3.0, h=2.7, t=1.1)
    b.add("diode", 53.2, 20.1, 90, w=3.0, h=2.7, t=1.1)
    b.add("diode", 96.3, 11.7, w=1.7, h=1.25, t=.8)
    sot = dict(w=1.5, h=1.6, n=2, pitch=.95, t=.95, lead=.4)
    for x, y, r in ((20.8, 24.1, 0), (35.7, 24.5, 0), (54.1, 24.8, 0), (13.0, 18.7, 0), (90.3, 26.7, 0), (90.3, 24.0, 0), (10.2, 64.4, 0)):
        b.add("sop", x, y, r, **sot)
    q = b.add("qfn", 20.8, 20.7, w=2.0, h=2.0, t=.8, pitch=.4)
    esd = dict(w=1.0, h=2.4, n=5, pitch=.5, t=.55, lead=.05)
    for x, y in [(39.2, 19.2), (43.0, 19.2), (46.3, 19.2), (56.6, 19.2), (60.1, 19.2), (63.6, 19.2), (20.1, 15.0), (24.1, 14.5), (27.3, 14.5), (91.9, 11.7)]:
        b.add("sop", x, y, 90, **esd)
    b.add("led", 97.5, 8.9, 90, size="0603", hue="green")
    b.add("c", 88.4, 53.9, size="0805")
    b.add("c", 88.4, 52.1, size="0805")
    for y in (64.0, 62.4, 60.8, 59.1, 57.5, 55.8, 54.0):
        b.add("c", 8.0, y, size="0402")
    for y in (60.5, 58.7, 55.7, 53.9, 52.2):
        b.add("c", 9.9, y, size="0402")
    for y in (51.7, 50.6):
        b.row("r", 6.3, y, 2, 1.7, 0, size="0402")
    for y in (38.8, 37.2, 35.7, 34.0, 32.0, 30.4, 29.0):
        b.add("c", 8.0, y, size="0402")
    for y in (35.8, 34.2, 28.8, 27.4):
        b.add("c", 9.9, y, size="0402")
    for i in range(7):   # AC-coupling pairs behind the USB and DisplayPort connectors
        b.add("c", 38.3 + i * 1.35, 21.3, 90, size="0402")
        b.add("c", 55.8 + i * 1.35, 21.3, 90, size="0402")
        if i < 6:
            b.add("c", 22.4 + i * 1.2, 17.7, 90, size="0402")
            b.add("c", 22.4 + i * 1.2, 16.4, 90, size="0402")
    b.row("c", 38.3, 23.9, 3, 1.0, 0, 90, size="0402")
    b.row("c", 56.5, 24.6, 4, 1.0, 0, 90, size="0402")
    for y in (62.0, 66.0, 67.6):
        b.add("c", 92.0, y, 90, size="0402")
    b.text("CAM0", 4.0, 49.1, 1.0)
    b.text("CAM1", 4.0, 24.3, 1.0)
    # the module: 69.6 x 45 mm, bottom edge in the socket
    m = B(69.6, 45, "black", r=.8, t=1.2, seed=43, stitch=1.9)
    for x in (3.0, 66.6):
        m.hole(x, 41.9, 2.7, 0, 0)
        m.add("screw", x, 41.9, 30, d=4.6)
        b.add("screw", 13.2 + x, 75.4, d=4.4, post=6.25)
    m.hole(1.9, 6.0, 1.7)
    m.hole(67.7, 6.0, 1.7)
    flash = m.add("bga", 5.2, 29.0, w=6.0, h=12.5, t=.7)
    m.add("lid", 34.7, 25.5, w=27, h=27, t=2.1, style="plain")
    m.add("ind", 4.6, 14.6, 90, w=4.2, h=4.0, t=2.0, body="grey")
    m.add("ind", 65.4, 26.0, 90, w=4.0, h=4.0, t=2.0, body="grey")
    m.add("ind", 65.4, 20.5, 90, w=4.0, h=4.0, t=2.0, body="grey")
    m.add("sop", 65.6, 33.6, w=2.0, h=3.0, n=4, pitch=.65, t=.9, lead=.4)
    for x0, n in ((6.0, 5), (13.5, 7), (52.0, 6), (59.5, 4)):
        m.row("c", x0, 5.4, n, 1.0, 0, 90, size="0402")
    m.row("c", 3.0, 8.8, 4, 1.0, 0, 90, size="0402")
    m.row("c", 2.0, 19.0, 5, 1.0, 0, 90, size="0402")
    m.row("c", 6.8, 38.2, 2, 0, 1.0, 0, size="0402")
    m.row("r", 63.6, 9.0, 5, 1.0, 0, 90, size="0402")
    m.row("c", 63.6, 14.6, 5, 1.0, 0, 90, size="0603")
    m.line((8.5, 6.45), (61.0, 6.45), w=.12)
    b.add("sub", 48.0, 56.0, lift=6.3, board=m)
    b.add("heatsink", 47.9, 58.95, w=57.6, h=39.1, z0=10.4, z1=28.2, well=18.5,
          label=dict(art="stencil", file=ASSETS + "nvidia-line.png", turn=90, color=(112, 113, 116), alpha=.8, w=4.6, h=24.6, rot=0, dx=23.5, dy=-.5))
    b.add("wires", 0, 0, pts=((76.0, 71.3, 18.0), (79.0, 71.4, 21.0), (82.4, 71.0, 21.8), (85.6, 70.2, 17.0), (87.2, 69.6, 8.0), (87.6, 69.4, 3.0)), n=4)
    b.bus(so, "b", dp, "t", 10)
    b.bus(so, "b", u0, "t", 8, 14)
    b.bus(so, "b", u1, "t", 8, 28)
    b.bus(so, "b", eth, "t", 8, 40)
    b.auto(14, near=[c0, c1], reach=(.6, 2.6))
    b.auto(30, area=(9, 12, 71, 28), near=[dp, u0, u1, q], reach=(.6, 3.0))
    b.auto(26, area=(84, 19, 93.4, 68), near=ics, reach=(.5, 1.6))
    b.auto(10, area=(10, 48, 96, 78))
    return b


def rpoly(pts, seg=8):
    """Outline from (x, y, corner radius), counter-clockwise; handles inside corners too."""
    out, n = [], len(pts)
    for i, (x, y, r) in enumerate(pts):
        a, c = pts[i - 1], pts[(i + 1) % n]
        if r <= 0:
            out.append((x, y))
            continue
        ua, uc = [((q[0] - x) / math.hypot(q[0] - x, q[1] - y), (q[1] - y) / math.hypot(q[0] - x, q[1] - y)) for q in (a, c)]
        p0, p1 = (x + ua[0] * r, y + ua[1] * r), (x + uc[0] * r, y + uc[1] * r)
        cx, cy = x + (ua[0] + uc[0]) * r, y + (ua[1] + uc[1]) * r     # right-angle corners
        a0, a1 = math.atan2(p0[1] - cy, p0[0] - cx), math.atan2(p1[1] - cy, p1[0] - cx)
        da = (a1 - a0 + math.pi) % math.tau - math.pi
        out += [(cx + r * math.cos(a0 + da * k / seg), cy + r * math.sin(a0 + da * k / seg)) for k in range(seg + 1)]
    return out


def hailo_mark(b, x, y, h, w=.42):
    """The maker's wordmark, left end at x, baseline y, as plain strokes."""
    L = lambda *p: b.line(*[(x + u * h, y + v * h) for u, v in p], w=w)
    L((0, 0), (0, 1)); L((.95, 0), (.95, 1)); L((0, .5), (.95, .5))
    L((1.45, 0), (2.0, 1), (2.55, 0))
    L((3.05, 0), (3.05, 1))
    L((3.55, 1), (3.55, 0), (4.4, 0))
    L((4.85, 0), (5.95, 0), (5.95, 1), (4.85, 1), (4.85, 0))


def hailo_star(b, pts, segs):
    for i, j in segs:
        b.line(pts[i], pts[j], w=.16)
    for x, y in pts:
        b.silk.append(("dot", x, y, .27))


RPI = ASSETS + "raspberry-pi.png"
HAT = [(0, 0, 3), (47.3, 0, 1), (47.3, 16, 1), (57.7, 16, 1), (57.7, 0, 1), (65, 0, 3), (65, 56.5, 3), (0, 56.5, 3), (0, 39, 1), (5.1, 39, 1), (5.1, 20.8, 1), (0, 20.8, 1)]


def _parts(b, kind, size, rows):
    for x, y, r in rows:
        b.add(kind, x, y, r, size=size)


def ai_hat():
    """Raspberry Pi AI HAT+ 26 TOPS, from the flat product photo and the drawing in the product brief."""
    b = B(65, 56.5, "pigreen", r=3, seed=61, font="pi", stitch=2.4, corners=rpoly(HAT), outline_passives=True, under=.4, barecol=(214, 184, 108))
    for x, y in ((3.5, 3.5), (61.5, 3.5), (3.5, 52.5), (61.5, 52.5), (61.5, 13.2)):
        b.hole(x, y, 2.75, 0, 2.95)
    for x, y in ((61.5, 46.5), (42.5, 38.4), (19.6, 15.4), (3.5, 9.4)):
        b.hole(x, y, 3.0)
    for x, y in ((58.4, 46.9), (14.7, 39.5), (14.2, 15.2), (47.8, 18.1), (60.5, 8.3), (9.0, 2.9)):
        b.add("lands", x, y, w=1.7, h=1.7, pw=1.0, ph=1.0, shape="round", typ="test", at=((0, 0),))
    hd = b.add("smdhdr", 32.4, 52.5, nx=20)
    asic = b.add("lid", 31.1, 26.9, w=17, h=17, t=2.6, style="pan",
                 label=lab(12, 9.5, [("HΛILO", 1.45), ("", .7), ("HNC18BI11BH", .95), ("PF1G87.00", .95), ("38DR02", .95), ("2330", .95)], ink="lid", rot=90, lead=1.32, x=.6))
    b.rect(22.4, 18.3, 39.7, 35.5)
    j2 = b.add("ffc", 8.75, 29.75, -90, n=16, L=13.6, d=4.6, t=1.7, plastic="cream")
    b.add("flex", 8.75, 29.75, -90, w=8.4, drop=2.0, label=None, art=dict(art="flex", w=8.4, h=20, rot=0, lines=("PCIe cable", "94V-0  3424")))
    ee = b.add("sop", 45.0, 45.3, w=3.9, h=5.0, n=4, t=1.6, label=lab(4.6, 3.2, [("24C32FP", .75), ("K331T", .75)], rot=90, align="c"))
    pm = b.add("qfn", 21.3, 6.5, w=3.4, h=3.4, pitch=.5, label=lab(2.8, 2.8, [("S1397A", .42), ("TI 2BI", .42), ("C37Y", .42)], align="c", rot=90))
    b.add("ind", 27.6, 6.5, w=3.3, h=3.7, t=3.0, body="black", label=lab(3.0, 3.0, [("C", .8, True), ("681", .8, True)], ink="white", align="c", rot=90, marks=[("line", .4, 2.75, 2.6, 2.75, .14)]))
    b.add("xtal", 28.0, 40.3, w=2.7, h=2.7, t=.9)
    d0, d1 = b.add("bga", 25.7, 46.1, w=1.5, h=1.8, t=.4, esc=2), b.add("qfn", 17.4, 45.4, w=1.4, h=1.4, t=.6, pitch=.4)
    d2 = b.add("qfn", 53.2, 27.1, w=1.2, h=1.6, t=.6, pitch=.4)
    b.add("led", 1.45, 14.9, 90, size="0805", hue="white")
    _parts(b, "c", "1206", [(x, 4.4, 90) for x in (32.2, 34.5, 36.8, 39.1)] + [(55.6, 25.6, 90)])
    _parts(b, "c", "0805", [(15.5, 9.2, 90), (17.3, 9.2, 90), (18.8, 33.2, 0), (18.8, 30.6, 0), (18.7, 20.0, 0)])
    _parts(b, "c", "0603", [(43.4, y, 0) for y in (31.35, 28.45, 26.05, 23.0)] + [(24.4, 14.9, 90), (32.6, 14.9, 90), (30.3, 40.2, 90), (57.4, 25.6, 90), (50.4, 23.6, 90), (54.4, 29.0, 90), (30.5, 4.5, 90), (24.2, 6.0, 0), (24.9, 8.5, 90), (18.7, 9.0, 90), (18.0, 5.1, 0), (16.6, 37.2, 90)])
    _parts(b, "r", "0603", [(29.6, 14.4, 0), (36.3, 14.9, 90), (27.9, 42.5, 0), (27.9, 38.1, 0), (25.0, 39.4, 90), (48.2, 39.0, 0), (39.0, 43.8, 0), (40.7, 43.4, 90), (25.6, 44.1, 0), (19.0, 38.2, 0), (13.6, 35.7, 0), (11.4, 40.1, 0), (11.4, 38.9, 0), (6.6, 40.2, 0), (6.2, 43.8, 0), (13.2, 46.2, 90), (13.2, 43.8, 90), (3.3, 14.9, 90), (23.2, 8.8, 0), (20.9, 1.2, 0), (19.1, 3.4, 90), (20.2, 3.4, 90), (23.8, 2.2, 90), (22.6, 2.2, 90), (40.1, 47.7, 0), (30.7, 46.8, 0), (27.3, 46.1, 90), (30.7, 44.7, 90), (34.4, 44.4, 90), (36.9, 44.4, 90), (15.9, 6.0, 90)])
    _parts(b, "r", "0402", [(21.8, 3.9, 0), (23.9, 3.9, 0), (17.6, 37.2, 90), (19.4, 36.6, 90), (19.1, 34.9, 0), (19.2, 31.9, 0), (18.2, 29.1, 0), (18.2, 28.3, 0), (19.2, 21.4, 0), (47.6, 37.6, 90), (52.0, 28.1, 90), (52.0, 26.4, 90), (52.9, 29.0, 90), (17.4, 47.3, 0), (17.4, 46.6, 0), (16.2, 44.1, 0), (32.5, 46.5, 0), (32.6, 44.4, 0), (4.5, 42.4, 90), (8.1, 42.2, 90), (10.9, 44.6, 0), (10.9, 43.4, 0)])
    _parts(b, "c", "0402", [(19.4, 29.0, 90), (19.4, 22.8, 90), (49.2, 44.0, 90), (52.2, 25.4, 90), (53.6, 25.4, 90), (57.3, 23.8, 90)])
    for x, y, r in ((11.4, 46.3, 90), (6.3, 42.2, 90), (11.0, 41.5, 90), (3.5, 17.2, 0), (48.1, 41.4, 90)):
        b.add("sop", x, y, r, w=1.2, h=1.5, n=2, pitch=.95, t=.9, lead=.4)
    b.silk.append(("img", RPI, 57.2, 41.8, 4.3, 5.4))
    b.text("Raspberry Pi", 57.2, 37.8, 1.32, bold=True)
    b.text("AI HAT+", 57.2, 34.8, 1.3)
    b.rect(52.9, 33.5, 61.5, 36.0, w=.16)
    b.text("26 TOPS", 57.2, 31.8, 1.45)
    b.text("EMPOWERED BY", 59.0, 21.2, .72, bold=True)
    hailo_mark(b, 53.8, 18.1, 1.6, w=.36)
    hailo_star(b, [(49.1, 20.6), (52.8, 22.9), (52.9, 20.4), (50.7, 20.0), (49.4, 18.1), (52.8, 16.7), (49.5, 21.9)], [(0, 1), (0, 2), (1, 4), (6, 3), (3, 5)])
    b.text("©Raspberry Pi", 41.4, 1.3, .92, bold=True)
    for s, x, y, r in (("J1", 6.3, 48.9, 0), ("J2", 12.7, 32.0, -90), ("U3", 44.5, 42.2, 0), ("U5", 40.3, 26.4, -90), ("U7", 20.3, 8.8, 0), ("L1", 27.4, 8.9, 0), ("HEAT SINK", 35.6, 36.4, 0), ("PWR", 1.0, 11.6, -90), ("D2", 2.2, 12.2, -90),
                       ("FID1", 55.4, 46.8, 0), ("FID3", 8.2, 4.7, 0), ("FID6", 63.2, 8.4, 0), ("C7", 45.2, 31.3, 0), ("C13", 45.6, 28.4, 0), ("C14", 45.6, 26.0, 0), ("C22", 45.6, 23.0, 0), ("C32", 32.2, 7.4, -90), ("C34", 34.5, 7.4, -90), ("C35", 36.8, 7.4, -90), ("C36", 39.1, 7.4, -90),
                       ("C24", 15.4, 12.2, -90), ("C25", 17.3, 12.2, -90), ("R55", 27.3, 14.4, 0), ("C33", 32.5, 12.4, -90), ("R56", 36.3, 12.4, -90), ("R38", 13.6, 37.0, 0), ("R33", 45.8, 39.0, 0), ("C3", 50.4, 43.9, -90)):
        b.text(s, x, y, .78, r)
    b.bus(j2, "t", asic, "l", 14, 1)
    b.bus(asic, "t", hd, "b", 8, 6)
    return b


def ai_hat2():
    """Raspberry Pi AI HAT+ 2, from the flat product photo and the drawing in the product brief."""
    pts = [(x, y, r) for x, y, r in HAT]
    b = B(65, 56.5, "pigreen", r=3, seed=62, font="pi", stitch=2.4, corners=rpoly(pts), under=.4, barecol=(196, 104, 52))
    for x, y in ((3.5, 3.5), (61.6, 3.5), (3.5, 52.5), (61.6, 52.3)):
        b.hole(x, y, 2.75, 0, 2.9)
    for x, y in ((61.6, 46.3), (3.5, 9.3)):
        b.hole(x, y, 3.0, 0, 1.75)
    for x, y in ((58.5, 46.6), (17.6, 37.0), (49.1, 35.4), (37.1, 17.1), (60.6, 8.2), (6.9, 6.0)):
        b.add("lands", x, y, w=1.7, h=1.7, pw=1.1, ph=1.1, shape="round", typ="test", at=((0, 0),))
    hd = b.add("smdhdr", 32.7, 52.5, nx=20)
    asic = b.add("bga", 26.9, 27.0, w=15.4, h=15.5, t=1.1,
                 label=lab(9.6, 10.5, [("HΛILO", 1.4), ("", 1.0), ("HNC2HBI11SM", .92), ("PB2A65.00", .92), ("14DRDN", .92), ("2514", .92)], rot=180, lead=1.5, x=.3))
    b.rect(19.1, 19.2, 34.7, 34.8)
    ram = b.add("bga", 42.9, 27.0, w=10.0, h=14.7, t=.9, label=lab(13, 8.6, [("M", 2.0, True), ("5NC77", 1.35), ("D8CJN", 1.35)], rot=90, x=4.4, lead=1.3, marks=[("code", 1.2, .6, 2.6)]))
    b.rect(37.8, 19.4, 48.0, 34.5)
    j2 = b.add("ffc", 8.6, 30.0, -90, n=16, L=13.6, d=4.6, t=1.7, plastic="white", latch="black")
    ee = b.add("sop", 43.0, 45.1, w=3.9, h=5.0, n=4, t=1.6, label=lab(4.6, 3.2, [("24C32FP", .75), ("K407K", .75)], rot=90, align="c"))
    b.add("ind", 21.0, 8.6, w=4.0, h=4.1, t=3.0, body="black", label=lab(3.6, 3.6, [("C", 1.0, True), ("121", 1.0, True)], ink="white", align="c", rot=-90, marks=[("line", .4, 3.35, 3.2, 3.35, .16)]))
    pm = b.add("qfn", 25.6, 8.6, w=3.8, h=3.0, pitch=.5, label=lab(3.0, 2.4, [("S35BC4", .42), ("TI 52F", .42), ("872208", .42)], align="c", rot=180))
    b.add("xtal", 14.2, 24.6, w=1.8, h=2.2, t=.7)
    d0, d1 = b.add("bga", 11.0, 45.0, w=1.4, h=1.7, t=.35, esc=2), b.add("qfn", 27.5, 45.0, w=1.3, h=1.1, t=.5, pitch=.4)
    r1 = b.add("sop", 35.2, 8.2, w=.9, h=2.0, n=4, pitch=.5, t=.8, lead=.3)
    r2 = b.add("sop", 42.2, 8.5, w=.9, h=2.1, n=4, pitch=.5, t=.8, lead=.3)
    b.add("led", 1.45, 14.9, 90, size="0805", hue="white")
    b.add("lands", 12.1, 3.7, w=7, h=4, pw=.3, ph=.6, at=[(-2.75 + i * .5, sy * 1.35) for i in range(12) for sy in (-1, 1)])
    b.rect(8.4, 1.6, 15.8, 6.0)
    _parts(b, "c", "1206", [(33.0, 8.1, 90), (40.0, 8.9, 90), (17.0, 12.5, 0), (17.0, 10.5, 0), (21.0, 12.0, 0)])
    _parts(b, "c", "1206", [(22.1, 37.3, 90), (19.1, 16.6, 90)])
    _parts(b, "c", "0805", [(24.2, 37.3, 90), (34.7, 37.7, 90), (16.8, 34.4, 0), (16.6, 30.1, 0), (16.7, 20.2, 0), (20.9, 16.8, 90), (31.2, 17.6, 0)])
    _parts(b, "c", "0603", [(25.8, 36.6, 90), (26.9, 36.6, 90), (32.3, 37.6, 90), (33.4, 37.6, 90), (30.4, 36.0, 0), (17.0, 33.0, 0), (17.0, 32.0, 0), (17.0, 27.0, 0), (16.9, 28.4, 0), (17.0, 21.4, 0),
                            (36.4, 31.4, 90), (35.9, 27.0, 90), (36.4, 25.0, 90), (37.0, 22.8, 90), (48.9, 31.3, 90), (48.9, 28.6, 90), (48.9, 22.4, 90), (24.2, 11.7, 0), (24.2, 5.6, 0), (27.3, 11.4, 90), (28.4, 11.4, 90), (34.2, 11.3, 0), (40.9, 11.8, 0), (43.7, 8.1, 90), (36.6, 7.7, 90), (33.8, 17.9, 0), (22.2, 17.2, 90), (23.3, 17.2, 90), (26.1, 17.2, 90), (27.1, 17.2, 90), (17.5, 18.0, 90)])
    _parts(b, "r", "0603", [(11.0, 46.9, 0), (36.5, 47.4, 90), (36.5, 45.2, 90), (36.5, 43.2, 90), (31.6, 43.4, 0), (14.0, 32.2, 0), (14.2, 19.5, 0), (8.4, 17.9, 0), (3.3, 15.0, 90), (14.8, 15.0, 90), (6.7, 16.7, 90), (24.9, 13.2, 90), (27.7, 13.2, 0), (29.4, 9.3, 90), (28.3, 7.2, 90), (28.4, 5.3, 0), (33.0, 6.2, 0), (42.0, 6.9, 0), (36.1, 10.3, 90), (43.1, 10.8, 90), (41.7, 17.8, 0), (43.7, 17.8, 0), (59.7, 25.4, 90), (52.6, 20.8, 90), (11.6, 40.1, 0), (11.6, 39.0, 0), (7.4, 8.8, 90), (8.5, 8.8, 90), (35.9, 29.1, 90), (28.9, 17.3, 90)])
    _parts(b, "r", "0402", [(9.2, 44.9, 90), (25.4, 45.9, 90), (26.2, 45.9, 90), (25.4, 44.4, 90), (26.2, 44.4, 90), (33.2, 43.0, 90), (24.3, 17.0, 90), (25.0, 17.0, 90), (17.4, 25.8, 0), (17.4, 25.0, 0), (17.4, 22.2, 0), (34.2, 10.1, 90), (35.0, 10.1, 90), (41.4, 10.5, 90), (42.3, 10.5, 90), (39.2, 36.8, 0)])
    _parts(b, "c", "0402", [(16.7, 24.1, 0), (16.7, 23.1, 0), (47.0, 43.8, 90), (12.6, 25.8, 90)])
    for x, y, r in ((8.4, 16.1, 90), (13.1, 17.3, 90), (3.6, 17.2, 0), (34.7, 42.9, 0)):
        b.add("sop", x, y, r, w=1.2, h=1.5, n=2, pitch=.95, t=.9, lead=.4)
    pads = lambda x, y, w, h, at, pw=.55, ph=.5: b.add("lands", x, y, w=w, h=h, pw=pw, ph=ph, at=at)
    for x, y, v in ((18.2, 46.4, 0), (19.5, 46.4, 0), (16.0, 42.5, 0), (13.3, 43.9, 0), (9.6, 43.2, 0), (11.4, 43.2, 0), (55.5, 24.0, 1), (56.5, 24.0, 1), (53.7, 20.8, 1), (54.8, 20.8, 1), (57.9, 24.9, 0), (61.0, 24.8, 0), (60.2, 21.5, 1), (60.1, 20.0, 1), (9.5, 9.0, 1), (11.0, 9.0, 1), (12.0, 9.0, 1), (12.9, 9.0, 1), (7.8, 14.5, 0), (12.6, 15.8, 0), (10.2, 16.2, 1), (14.9, 17.2, 1), (12.9, 29.5, 1), (15.8, 25.6, 0), (39.2, 39.1, 0), (39.2, 38.0, 0), (28.4, 9.5, 1), (29.4, 7.3, 1), (26.5, 6.0, 0), (34.9, 6.3, 0), (37.1, 10.3, 1), (44.1, 11.4, 1), (23.8, 13.4, 1)):
        pads(x, y, 1.4 if not v else .6, .6 if not v else 1.4, [(-.45, 0), (.45, 0)] if not v else [(0, -.45), (0, .45)], .5, .55)
    pads(58.6, 22.4, 1.9, 2.8, [(-.65, -1.05), (0, -1.05), (.65, -1.05), (-.65, 1.05), (0, 1.05), (.65, 1.05)], .35, .75)
    b.add("lands", 58.6, 22.4, w=1.4, h=.8, pw=1.35, ph=.8, at=((0, 0),))
    b.rect(57.4, 21.4, 59.8, 23.5)
    pads(56.8, 19.6, 2.6, 2.0, [(-1.0, 0), (1.0, 0)], .65, 1.9)
    b.rect(55.4, 18.4, 58.2, 20.8)
    pads(17.8, 44.3, 1.5, 2.0, [(0, .3), (0, -.8)], .55, .6)
    b.rect(37.9, 36.0, 42.4, 40.1)
    for s, y in (("2G", 39.1), ("4G", 38.0), ("8G", 36.8)):
        b.text(s, 41.4, y, .8)
    b.text("Memory", 37.1, 37.7, .85, 90)
    b.silk.append(("img", RPI, 57.4, 41.7, 4.3, 5.3))
    b.text("Raspberry Pi", 57.4, 37.6, 1.32, bold=True)
    b.text("AI HAT+", 56.2, 34.6, 1.2)
    b.text("2", 61.8, 34.6, 1.5)
    b.rect(52.0, 33.5, 63.1, 35.8, w=.16)
    b.line((60.6, 33.5), (60.6, 35.8), w=.16)
    b.text("EMPOWERED BY", 59.3, 30.7, .72, bold=True)
    hailo_mark(b, 54.1, 27.6, 1.6, w=.36)
    hailo_star(b, [(49.9, 30.0), (53.7, 32.6), (53.6, 30.0), (51.6, 29.6), (50.3, 27.7), (53.6, 26.3), (50.4, 31.5)], [(0, 1), (0, 2), (1, 4), (6, 3), (3, 5)])
    b.text("©Raspberry Pi", 41.4, 1.3, .92, bold=True)
    for s, x, y, r in (("J1", 31.7, 47.8, 0), ("U1", 42.5, 41.9, 0), ("U7", 28.4, 35.4, 0), ("U6", 46.2, 18.6, 0), ("A12", 38.4, 18.7, 0), ("A1", 48.9, 19.7, 0), ("A1", 35.4, 20.0, 0), ("U8", 25.8, 11.0, 0), ("L1", 18.1, 7.5, 90), ("J3", 12.4, 6.9, 0), ("PWR", 1.5, 11.7, 0), ("D2", 2.6, 12.9, 90), ("FID2", 18.1, 38.9, 0), ("FID3", 48.4, 37.2, 0), ("FID5", 61.1, 10.2, 0),
                       ("C7", 22.0, 39.9, 90), ("C8", 24.2, 39.9, 90), ("C40", 31.4, 16.1, 0), ("C39", 34.2, 16.6, 0), ("C60", 17.1, 14.2, 0), ("C53", 16.4, 8.9, 0), ("C58", 20.6, 13.5, 0), ("R37", 41.3, 16.6, 0), ("R38", 44.6, 16.6, 0), ("R52", 42.2, 5.8, 0), ("R71", 35.8, 5.1, 0), ("R72", 32.8, 5.1, 0), ("R47", 27.9, 4.2, 0), ("FB2", 56.6, 17.5, 0), ("Y1", 14.1, 26.6, 0), ("J2", 12.6, 27.7, 90), ("R1", 37.8, 47.4, 90), ("C3", 48.1, 43.9, 90), ("C20", 48.9, 26.4, 90), ("C32", 50.0, 22.4, 90)):
        b.text(s, x, y, .8, r)
    b.bus(j2, "t", asic, "l", 14, 1)
    b.bus(asic, "r", ram, "l", 12, 3)
    b.bus(asic, "t", hd, "b", 6, 6)
    return b


def hailo_m2():
    """Hailo-8 M.2 2242 key M module, from Waveshare's flat photo of the module it sells."""
    arc = [(1.72 * math.cos(math.radians(90 - 180 * k / 20)), 11 + 1.72 * math.sin(math.radians(90 - 180 * k / 20))) for k in range(21)]
    ol = [(0, 0)] + rpoly([(38.2, 0, .3), (38.2, 1.15, .4), (42, 1.15, .3), (42, 4.3, .3)]) + [(39.4 - .6 * math.sin(math.radians(180 * k / 10)), 4.9 - .6 * math.cos(math.radians(180 * k / 10))) for k in range(11)] + \
        rpoly([(42, 5.5, .3), (42, 20.85, .3), (38.2, 20.85, .4), (38.2, 22, .3), (0, 22, 0)]) + arc
    b = B(42, 22, "darkpi", r=.3, t=.8, seed=63, font="sans", stitch=1.5, corners=ol, outline_passives=True, under=2.0, trace=.1, grid=.2)
    b.hole(11.5, 18.55, 2.45, 1.5)
    b.hole(34.65, 3.55, 2.45, 1.55)
    b.add("lands", 0, 11, w=5.4, h=5.4, pw=5.3, ph=5.3, shape="round", typ="test", at=((0, 0),))
    asic = b.add("lid", 23.35, 11.25, w=17, h=17, t=2.3, style="pan",
                 label=lab(11.5, 11, [("HΛILO", 1.45), ("", 1.2), ("HNC18BI11BH", 1.0), ("PFR199.00", 1.0), ("19DR09", 1.0), ("2322", 1.0)], ink="lid", rot=-90, lead=1.35, x=2.6))
    b.rect(14.6, 2.55, 31.8, 19.75)
    g = [(40.95, y0 + i * .25 * 2, 0) for y0, n in ((6.15, 29),) for i in range(n)]
    fing = b.add("lands", 41.0, 11, w=2, h=20, pw=2.1, ph=.36, typ="test", at=[(0, 6.1 + i * .5 - 11) for i in range(29)] + [(0, y - 11) for y in (1.75, 2.25, 2.75, 3.25, 3.75)])
    b.add("ind", 9.55, 7.6, w=3.5, h=3.2, t=2.0, body="black", label=lab(3.0, 2.9, [("C", .8, True), ("720", .85, True)], ink="white", align="c", marks=[("line", .8, 2.75, 2.3, 2.75, .13)]))
    pm = b.add("qfn", 9.65, 3.5, w=3.0, h=3.3, pitch=.5, label=lab(2.6, 2.4, [("LHCN", .5), ("L888", .5), ("v301", .5)], align="c", rot=90))
    b.add("strip", 34.3, 13.0, w=4.6, h=9.9, label=dict(lab(9.9, 4.6, [("HLLWM2A", .7), ("", .6), (" " * 15 + "CE", 1.1)], rot=90), paper="#eeeeec", marks=[("code", 4.0, .45, 2.3)]))
    j1 = b.add("lands", 2.85, 3.8, w=3.6, h=6, pw=.75, ph=.3, at=[(sx * 1.36, -2.75 + i * .5) for i in range(12) for sx in (-1, 1)])
    b.line((2.0, 6.8), (3.8, 6.8)); b.line((2.0, .5), (3.8, .5))
    u6 = b.add("qfn", 5.95, 19.1, w=.9, h=1.0, t=.5, pitch=.35)
    u4 = b.add("qfn", 8.7, 13.9, w=1.3, h=.8, t=.5, pitch=.4)
    b.add("ind", 8.05, 15.1, w=2.2, h=1.0, t=.9, body="grey")
    _parts(b, "c", "0805", [(6.3, 9.85, 0), (6.3, 8.15, 0), (12.6, 8.6, 90), (12.6, 5.0, 90), (6.8, 5.0, 90), (9.3, 11.4, 0)])
    _parts(b, "c", "0603", [(6.5, 13.4, 90), (7.45, 13.4, 90), (8.9, 12.5, 0), (8.0, 1.0, 0), (10.7, 1.0, 0), (5.9, 20.4, 0)])
    _parts(b, "r", "0603", [(12.9, 15.3, 0), (10.4, 13.3, 90), (3.95, 19.7, 0), (7.35, 19.4, 90), (27.0, 21.0, 0), (31.1, 21.0, 0), (33.3, 21.0, 0), (34.0, 19.65, 0), (37.7, 6.65, 90)])
    _parts(b, "r", "0402", [(4.1, 18.85, 0), (8.35, 19.4, 90), (6.0, 1.8, 90), (34.2, 18.7, 0)])
    for y in (18.9, 18.1, 17.0, 16.3, 12.4, 11.7, 10.5, 9.8):
        b.add("c", 37.45, y, size="0402")
    pads = lambda x, y, v=0: b.add("lands", x, y, w=1.6 if not v else .7, h=.7 if not v else 1.6, pw=.5, ph=.55, at=[(-.45, 0), (.45, 0)] if not v else [(0, -.45), (0, .45)])
    for x, y, v in ((2.1, 15.2, 1), (2.8, 15.2, 1), (5.3, 15.9, 0), (5.3, 14.9, 0), (4.5, 13.8, 0), (28.5, 21.0, 0), (29.8, 21.0, 0), (34.9, 21.0, 0), (33.2, 7.6, 0), (33.2, 6.5, 0), (34.6, 7.6, 1), (34.6, 6.0, 1)):
        pads(x, y, v)
    u2 = b.add("lands", 36.1, 6.65, w=2.0, h=2.4, pw=.3, ph=.5, at=[(-.75 + .5 * i, sy * .97) for i in range(4) for sy in (-1, 1)])
    b.add("lands", 36.1, 6.65, w=1.5, h=.9, pw=.7, ph=.85, at=((-.4, 0), (.4, 0)))
    tp = [(13.1, 20.9), (14.4, 20.9), (16.45, 20.9), (17.75, 20.9), (19.3, 20.9), (20.8, 20.9), (22.35, 20.9), (23.9, 20.9), (25.4, 20.9), (36.0, 19.5), (3.5, 7.65), (14.0, 2.3), (15.0, 1.35), (16.3, 1.6), (17.5, 1.6), (19.3, 1.6), (20.8, 1.45), (24.0, 1.6), (25.3, 1.65), (26.6, 1.4), (33.2, 1.25)]
    for x, y in tp:
        b.add("lands", x, y, w=1.4, h=1.4, pw=.9, ph=.9, shape="round", typ="test", at=((0, 0),))
        b.silk.append(("ring", x, y, .73, .1))
    for x, y in ((1.85, 20.55), (37.0, 21.1), (36.75, 1.3)):
        b.add("lands", x, y, w=1.6, h=1.6, pw=1.0, ph=1.0, shape="round", typ="test", at=((0, 0),))
    for s, x, y, r, z in (("L1", 9.7, 9.75, 180, .85), ("C9", 3.9, 10.0, 90, .9), ("C11", 11.8, 11.4, 180, .85), ("C15", 6.2, 11.8, 180, .8), ("C6", 13.9, 8.6, -90, .85), ("C3", 14.0, 4.9, -90, .85), ("L2", 8.9, 16.2, 180, .8), ("U3", 13.7, 17.0, -90, .8), ("R7", 4.0, 12.6, 180, .8), ("R9", 9.2, 19.2, -90, .8), ("R6", 11.5, 13.0, -90, .8), ("FB1", 12.9, 14.3, 180, .7),
                          ("U2", 37.0, 4.6, 180, .85), ("M", 39.4, 6.5, -90, .8), ("P1", 39.3, 2.7, -90, .8), ("1", 39.5, 20.2, -90, .8), ("R4", 32.8, 5.3, 180, .7), ("1", 1.0, 6.9, -90, .8), ("J1", 5.0, 3.6, -90, .8)):
        b.text(s, x, y, z, r)
    b.bus(asic, "r", fing, "l", 10)
    b.auto(8, near=[pm, u4], reach=(.4, 1.2), sizes=(("0402", 1),), avoid=[(31.6, 7.8, 36.9, 18.2)])
    return b


def coralboard():
    """Synaptics Coralboard, from the maker's flat board photo scaled to its 75 x 60 mm size drawing."""
    kx, ky = 75 / 73.2, 60 / 58.1
    b = B(75, 60, "white", r=3.4, t=1.6, seed=64, font="sans", stitch=1.7, under=2.0, barecol=(150, 112, 62))
    A = lambda kind, x, y, rot=0, **kw: b.add(kind, x * kx, y * ky, rot, **kw)
    T = lambda s, x, y, z=1.3, r=0: b.silk.append(("inv", s, x * kx, y * ky, z, r))
    R = lambda x0, y0, x1, y1, w=.18: b.rect(x0 * kx, y0 * ky, x1 * kx, y1 * ky, w=w)
    for x, y in ((3.6, 54.9), (69.0, 54.9), (3.6, 6.7), (69.0, 6.7)):
        b.hole(x * kx, y * ky, 3.35, 0, 3.05)
    for x, y in ((3.9, 2.2), (64.3, 55.7)):
        A("lands", x, y, w=2, h=2, pw=1.0, ph=1.0, shape="round", typ="test", at=((0, 0),))
    A("hdr", 21.1, 54.8, nx=10, ny=2, plastic="cream")
    R(8.2, 52.0, 33.9, 57.5)
    m2 = A("m2", 11.4, 46.3, 180, key=(8, 15), label=lab(12, 2.4, [("25374y", 1.6)], ink="plastic", align="c"))
    s0 = A("sock", 38.35, 47.5, 90, nx=8, t=8.5)
    s1 = A("sock", 61.6, 47.5, 90, nx=8, t=8.5)
    A("sock", 30.8, 39.0, nx=2, ny=2, t=5.6)
    R(27.7, 36.2, 33.7, 41.9)
    csi = A("ffc", 49.7, 47.6, 180, n=22, L=16.4, d=4.4, t=1.9, plastic="black", latch="black")
    sd = A("sd", 9.7, 27.7, -90, w=14.2, h=15.2)
    A("standoff", 11.8, 16.4, d=5.5, h=4.0)
    ua = A("usba1", 29.9, -.4)
    b.line((23.3 * kx, 12.2 * ky), (23.3 * kx, 13.1 * ky), (36.4 * kx, 13.1 * ky), (36.4 * kx, 12.2 * ky), w=.18)
    A("jsth", 18.8, -.3, n=4, pitch=1.0, w=6.4, d=4.9, h=2.9)
    i2s = A("jsth", 73.4, 26.1, 90, n=8, pitch=1.0, w=9.6, d=4.9, h=2.9)
    bat = A("jsth", 73.4, 14.7, 90, n=2, pitch=2.0, w=6.4, d=5.2, h=4.8, open=True)
    R(67.9, 11.2, 73.0, 18.2)
    A("slidebtn", 10.4, 1.7)
    A("slidebtn", 47.2, 1.7)
    uc = A("usbc", 60.1, -.9)
    b.add("holes", 71.7 * kx, 41.7 * ky, 90, nx=8, pad=1.75)
    R(70.35, 31.6, 73.0, 51.3)
    fl = A("qfn", 32.8, 32.2, w=6.0, h=5.0, pitch=1.27, label=lab(5.2, 4.2, [("GigaDevice", .62), ("PJ2131", .62), ("25LQ128EWIG", .62), ("C003336", .62)], rot=180))
    aud = A("sop", 32.6, 25.9, w=4.6, h=5.1, n=9, pitch=.55, t=1.0, lead=.6, label=lab(4.4, 4.0, [("9550", .6), ("TI 58K", .6), ("A7RR", .6)], rot=90, align="c"))
    q = [A("qfn", x, y, w=2.0, h=2.1, t=.75, pitch=.4) for x, y in ((41.5, 53.6), (58.6, 52.3), (24.5, 47.7), (27.5, 47.7), (30.4, 45.5), (45.3, 40.1), (55.5, 38.4), (22.2, 34.6), (21.4, 16.8), (14.5, 8.1))]
    q += [A("sop", x, y, r, w=w, h=h, n=n, pitch=p, t=.9, lead=.35) for x, y, r, w, h, n, p in ((31.5, 49.8, 0, 1.8, 2.7, 4, .65), (64.8, 47.1, 0, 1.6, 2.9, 4, .7), (66.0, 40.5, 90, 1.0, 1.9, 4, .5), (22.3, 29.0, 0, 1.3, 2.6, 5, .5), (29.1, 16.1, 90, .9, 2.4, 5, .5), (68.1, 11.1, 90, .9, 2.4, 5, .5))]
    for x, y, r in ((14.2, 12.6, 0), (39.3, 2.1, 90), (52.0, 5.3, 90), (67.2, 20.7, 0), (9.2, 37.7, 90), (10.5, 37.7, 90), (7.4, 37.2, 90), (5.1, 13.2, 0)):
        A("sop", x, y, r, w=1.3, h=1.8, n=2, pitch=.95, t=1.0, lead=.45)
    A("sop", 17.4, 15.5, 90, w=1.7, h=2.9, n=2, pitch=1.9, t=1.1, lead=.6)
    A("sop", 69.8, 20.0, 0, w=1.7, h=2.9, n=2, pitch=1.9, t=1.1, lead=.5)
    A("ind", 64.5, 51.1, 90, w=3.8, h=2.7, t=2.2, body="grey")
    A("c", 6.0, 17.5, size="1210")
    for x, r in ((40.6, 90), (42.4, 90), (51.8, 90)):
        A("led", x, 2.1, r, size="0603", hue="white" if x < 50 else "green")
    P = lambda k, s, rows: [A(k, x, y, r, size=s) for x, y, r in rows]
    P("c", "0805", [(21.7, 20.0, 90), (23.6, 19.2, 90), (24.1, 15.8, 90), (21.7, 13.6, 90), (4.9, 15.0, 0), (6.8, 14.4, 90), (64.0, 41.5, 90), (64.0, 38.3, 90), (67.0, 50.5, 0), (64.2, 43.7, 0), (19.3, 40.3, 90), (40.8, 41.3, 90), (66.9, 33.8, 90)])
    P("c", "0603", [(1.9, 41.0, 0), (1.9, 39.7, 0), (8.7, 39.7, 0), (8.7, 41.1, 0), (21.3, 40.9, 0), (31.7, 42.7, 0), (34.9, 55.7, 90), (34.9, 52.3, 90), (36.2, 43.4, 90), (36.2, 40.7, 90), (42.2, 41.3, 90), (58.6, 41.6, 0), (58.6, 40.4, 0), (58.6, 39.1, 0), (58.6, 37.8, 0), (19.6, 29.4, 90), (17.8, 18.4, 0), (17.6, 9.4, 0), (20.0, 9.4, 0), (18.1, 13.1, 0), (68.3, 33.8, 90), (67.8, 32.0, 0), (15.5, 17.5, 0), (15.5, 19.1, 0), (27.5, 17.8, 0), (6.9, 12.4, 0)])
    P("r", "0603", [(1.6, 37.6, 90), (13.5, 38.0, 90), (29.2, 42.7, 0), (36.0, 55.7, 90), (36.0, 52.3, 90), (36.2, 48.4, 90)])
    P("c", "0402", [(7.4, 53.3, 90), (6.9, 51.7, 0), (23.4, 50.0, 90), (26.4, 50.0, 90), (23.5, 45.7, 90), (26.5, 45.5, 90), (28.4, 45.5, 90), (29.4, 47.8, 90), (32.6, 46.0, 90), (33.5, 45.8, 90), (34.4, 45.7, 90), (35.8, 46.0, 0), (33.9, 51.0, 90), (40.6, 51.0, 90), (41.9, 52.0, 0), (42.8, 39.6, 0), (42.8, 38.7, 0), (52.3, 38.4, 0), (53.6, 38.4, 90), (54.3, 40.2, 0), (56.4, 53.4, 0), (57.5, 54.6, 0), (59.4, 54.7, 90), (24.9, 36.5, 0), (24.9, 35.6, 0), (24.9, 34.7, 0), (24.9, 33.7, 0), (20.6, 36.9, 0), (22.3, 39.2, 90), (19.8, 33.5, 0), (19.8, 32.6, 0), (21.2, 32.4, 90), (22.2, 32.1, 90), (28.9, 31.2, 90), (29.7, 28.9, 0), (31.4, 28.9, 0), (33.2, 28.9, 0), (36.7, 31.2, 90), (36.7, 24.0, 90), (31.4, 22.7, 0), (20.9, 26.8, 0), (20.9, 25.9, 0), (22.3, 26.0, 90), (23.2, 26.0, 90), (19.6, 25.6, 90), (22.8, 24.8, 0), (20.4, 23.6, 0), (19.8, 22.1, 0), (19.8, 21.3, 0), (21.5, 22.2, 0), (35.4, 36.2, 0), (20.4, 19.2, 90), (15.3, 14.6, 90), (16.2, 13.0, 90), (3.6, 13.7, 90), (3.6, 11.5, 0), (5.2, 11.5, 0), (13.7, 10.0, 0), (15.8, 10.5, 90), (38.2, 4.2, 0), (40.8, 4.2, 0), (42.3, 4.2, 0), (49.8, 6.4, 0), (41.4, 7.1, 0), (53.1, 2.0, 90), (54.6, 2.1, 90), (54.6, 4.4, 90), (67.0, 46.4, 90), (65.9, 44.6, 0), (66.6, 42.7, 90), (65.4, 38.5, 90), (67.2, 37.6, 0), (67.5, 36.3, 90), (68.9, 50.3, 90), (72.0, 19.4, 90), (71.2, 11.2, 0)])
    P("r", "0402", [(3.7, 40.9, 90), (4.7, 40.9, 90), (10.9, 40.0, 90), (13.0, 40.0, 90), (15.0, 40.0, 90), (3.6, 38.2, 90), (5.2, 38.9, 0), (7.0, 38.5, 0), (12.0, 38.2, 0), (12.0, 37.2, 0), (19.5, 35.3, 90)])
    for x, y, v in ((5.6, 40.8, 0), (13.9, 40.9, 0), (15.6, 41.2, 0), (17.5, 39.8, 1), (16.3, 38.3, 1), (17.7, 38.3, 1), (14.8, 38.3, 1), (24.2, 40.0, 1), (25.7, 40.4, 0), (24.0, 38.0, 0), (25.4, 38.0, 0), (24.9, 33.0, 0), (35.6, 54.0, 0), (36.2, 50.4, 0), (33.6, 48.0, 0), (33.6, 47.0, 0), (36.7, 28.0, 0), (36.7, 27.0, 0), (14.2, 10.9, 0), (69.0, 45.9, 1)):
        A("lands", x, y, w=1.4 if not v else .7, h=.7 if not v else 1.4, pw=.5, ph=.55, at=[(-.42, 0), (.42, 0)] if not v else [(0, -.42), (0, .42)])
    for y in (31.6, 22.1):
        A("lands", 25.8, y, w=.8, h=1.9, pw=.7, ph=1.8, at=((0, 0),))
    R(23.9, 23.7, 27.4, 29.8)
    R(29.8, 17.6, 31.7, 21.6)
    b.silk.append(("fill", 30.15 * kx, 19.6 * ky, 31.35 * kx, 21.3 * ky))
    T("USER", 10.5, 5.1); T("RESET", 47.1, 5.3); T("eMMC", 34.3, 20.65, 1.1); T("xSPI", 34.3, 18.45, 1.1); T("I3C", 27.0, 39.3, 1.2, 90)
    T("CSI", 49.5, 43.5, 1.2); T("JTAG", 69.4, 46.9, 1.2, 90); T("I2S2", 66.3, 26.0, 1.3, 90); T("BATTERY", 66.7, 15.2, 1.3, 90)
    b.text("1", 49.6 * kx, 39.2 * ky, 4.5, bold=True)
    b.text("mikro", 52.0 * kx, 52.5 * ky, 1.35, bold=True)
    b.text("BUS", 52.0 * kx, 50.8 * ky, 1.7, bold=True)
    for x, y in ((46.4, 52.7), (48.2, 52.7), (45.6, 50.5), (47.3, 50.5), (49.1, 50.5)):
        b.silk.append(("dot", x * kx, y * ky, .45))
    b.line((46.4 * kx, 52.7 * ky), (46.4 * kx, 51.6 * ky)); b.line((48.2 * kx, 52.7 * ky), (48.2 * kx, 51.6 * ky)); b.line((45.6 * kx, 50.5 * ky), (45.6 * kx, 51.6 * ky), (49.1 * kx, 51.6 * ky), (49.1 * kx, 50.5 * ky)); b.line((47.3 * kx, 50.5 * ky), (47.3 * kx, 51.6 * ky))
    R(45.4, 53.6, 53.5, 57.7)
    # the Grinn system-on-module
    m = B(28.8, 28.8, "darkpi", r=.2, t=1.0, seed=65, stitch=1.3, trace=.09, grid=.18)
    soc = m.add("die", 6.75 * kx, 9.0 * ky, w=13.2, h=12.2, t=.75, die=4.7, label=lab(3.4, 3.4, [("", .1)], rot=180, marks=[("line", 1.0, 1.9, 1.7, 3.1, .22), ("line", 1.7, 3.1, 2.4, 1.9, .22), ("line", .8, 1.9, 2.6, 1.9, .22), ("line", .5, 1.3, 2.9, 1.3, .12), ("line", .5, .95, 2.9, .95, .12), ("line", .5, .6, 2.9, .6, .12)]))
    r0 = m.add("bga", 22.0 * kx, 16.5 * ky, w=10.9, h=7.7, t=.85, label=lab(9, 6, [("ISSI", 1.2, True), ("IS43QR81024B", .8), ("062TBL K117", .8), ("P227502UEF2 TWN", .7)], rot=180))
    r1 = m.add("bga", 22.0 * kx, 5.7 * ky, w=10.9, h=7.7, t=.85, label=lab(9, 6, [("ISSI", 1.2, True), ("IS43QR81024B", .8), ("062TBL K117", .8), ("P227502UEF2 TWN", .7)], rot=180))
    m.add("lands", 8.0 * kx, 22.0 * ky, w=7.2, h=7.2, pw=.3, ph=.3, shape="round", at=[((i - 6.5) * .5, (j - 6.5) * .5) for i in range(14) for j in range(14) if max(abs(i - 6.5), abs(j - 6.5)) > 3.6 or (max(abs(i - 6.5), abs(j - 6.5)) < 2.7 and max(abs(i - 6.5), abs(j - 6.5)) > 1.6)])
    m.add("ind", 8.2 * kx, 1.6 * ky, w=3.6, h=2.6, t=1.6, body="grey")
    pm = m.add("qfn", 4.7 * kx, 1.6 * ky, w=1.6, h=1.9, t=.7, pitch=.4)
    k = [m.add("qfn", x * kx, y * ky, w=1.4, h=1.5, t=.7, pitch=.4) for x, y in ((17.7, 25.6), (21.4, 25.7), (24.0, 25.7), (1.2, 14.7))]
    for x in (16.7, 17.9, 19.2, 20.3, 21.6, 22.8):
        m.add("c", x * kx, 23.3 * ky, 90, size="0805")
    for x, y in ((26.4, 26.7), (26.4, 25.3), (26.4, 23.9), (11.4, 2.0), (11.4, 1.1), (2.2, .9), (19.3, 26.0)):
        m.add("c", x * kx, y * ky, 0 if x != 19.3 else 90, size="0805" if x in (26.4, 11.4) else "0603")
    m.add("xtal", 1.4 * kx, 7.9 * ky, 90, w=2.2, h=1.6, t=.7)
    m.add("xtal", 1.7 * kx, 4.2 * ky, 90, w=2.0, h=1.3, t=.7)
    for i in range(10):
        m.add("c", 15.0 * kx, (17.4 + i * .95) * ky, size="0402")
        m.add("c", (10.5 + i * .55) * kx, 15.8 * ky, 90, size="0402")
        m.add("c", (17.2 + i * .85) * kx, 21.6 * ky, 90, size="0402")
    for i in range(12):
        m.add("c", (19.4 + i * .72) * kx, 10.9 * ky, 90, size="0402")
    for i in range(8):
        m.add("c", (19.3 + i * .95) * kx, .45 * ky, 0, size="0402")
    for x, y in ((1.0, 12.6), (2.0, 12.8), (1.0, 11.0), (1.9, 10.2), (.8, 6.0), (.8, 2.2), (2.6, 2.2), (.7, 17.0), (1.6, 16.6), (14.9, 1.9), (13.2, .8), (13.9, .8)):
        m.add("c", x * kx, y * ky, 90, size="0603" if x in (1.0, 2.0) else "0402")
    m.line((16.0 * kx, .9 * ky), (16.0 * kx, 9.9 * ky)); m.line((16.0 * kx, .9 * ky), (27.6 * kx, .9 * ky)); m.line((16.0 * kx, 11.9 * ky), (16.0 * kx, 20.9 * ky), (27.6 * kx, 20.9 * ky))
    m.text("GRINN", 1.0 * kx, 21.7 * ky, 1.5, -90, bold=True)
    m.bus(soc, "r", r0, "l", 10); m.bus(soc, "r", r1, "l", 10, 10)
    m.auto(14, near=[pm] + k, reach=(.4, 1.2), sizes=(("0402", 1),))
    b.add("sub", 51.65 * kx, 21.95 * ky, lift=.12, board=m)
    b.keep.append((37 * kx, 7.6 * ky, 66 * kx, 36.2 * ky))
    b.auto(16, near=q, reach=(.5, 1.5), sizes=(("0402", 1),), avoid=[(29.5, 17.2, 40.8, 23.6), (7, 3.4, 14.5, 7), (43.5, 3.4, 53, 7)])
    return b


def jetson_nano():
    """Jetson Nano Developer Kit, B01 carrier. Positions scaled from a flat photo of the kit;
    camera sockets and capacitors from photos of the B01 revision."""
    b = B(100, 80, "black", r=.8, t=1.6, seed=71, stitch=2.1, under=2.2, font="mono")
    for x, y in ((4.0, 75.6), (90.4, 75.6), (4.0, 17.6), (90.4, 17.6)):
        b.hole(x, y, 2.7)
    dc = b.add("dcjack", 5.3, -.8)
    dp = b.add("dphdmi", 23.1, -1.0)
    u0 = b.add("usba2", 42.6, -1.0, tongue="blue")
    u1 = b.add("usba2", 60.2, -1.0, tongue="blue")
    eth = b.add("rj45", 78.0, -1.0, plain=True, d=18.0)
    mu = b.add("musb", 92.1, -.6)
    b.add("led", 97.4, 12.0, size="0805", hue="green")
    h = b.add("hdr", 90.3, 46.2, 90, nx=20, ny=2)
    b.rect(87.5, 20.5, 93.1, 71.9)
    b.add("hdr", 96.8, 75.4, nx=2, ny=2)
    b.add("hdr", 12.4, 22.2, 90, nx=2, ny=1, short=True)
    c0 = b.add("ffc", 4.6, 34.6, -90, n=15, pitch=1.0, L=21.4, d=5.0, t=4.6, plastic="black", latch="epoxy2", tall=True)
    c1 = b.add("ffc", 4.6, 59.4, -90, n=15, pitch=1.0, L=21.4, d=5.0, t=4.6, plastic="black", latch="epoxy2", tall=True)
    so = b.add("sodimm", 47.7, 31.6)
    b.add("jst", 77.9, 24.4, 180, n=4, pitch=2.54, over=2.9, d=5.6, t=5.8, th=True, plastic="black")
    b.rect(72.4, 21.3, 83.4, 27.5)
    b.add("elec", 85.4, 21.6, d=4.6, t=5.4)
    b.add("elec", 60.2, 21.2, d=5.0, t=5.4)
    u58 = b.add("qfn", 9.5, 27.0, w=4.0, h=4.0, t=.8, pitch=.5)
    q = [b.add("qfn", x, y, w=2.6, h=1.4, t=.6, pitch=.5) for x, y in ((18.4, 19.0), (23.0, 19.0), (26.4, 18.6), (32.3, 20.3), (35.5, 20.3), (43.0, 18.3), (47.0, 18.3))]
    for x in (17.3, 19.4, 21.5, 23.8):
        b.add("l", x, 21.5, 90, size="0805")
    b.row("c", 16.9, 24.6, 8, 1.05, 0, 90, size="0402")
    b.row("l", 31.4, 23.0, 7, .95, 0, 90, size="0402")
    b.row("l", 31.4, 24.8, 7, .95, 0, 90, size="0402")
    b.row("c", 38.0, 20.0, 4, .9, 0, 90, size="0402")
    b.row("c", 65.0, 20.0, 4, .9, 0, 90, size="0402")
    b.row("l", 41.9, 20.2, 4, 1.0, 0, 90, size="0402")
    for y in (35.5, 30.2):
        b.add("c", 86.4, y, 90, size="1206", body="mlcc2")
    for y in (55.5, 63.0, 69.2):
        b.add("sop", 85.2, y, 90, w=1.0, h=2.0, n=3, pitch=.65, t=.8, lead=.4)
    for x, y in ((72.0, 23.5), (13.2, 9.6), (13.2, 12.8)):
        b.add("diode", x, y, 90, w=2.0, h=1.4, t=.9)
    odd = ("3V3", "3", "5", "7", "GND", "11", "13", "15", "3V3", "19", "21", "23", "GND", "27", "29", "31", "33", "35", "37", "GND")
    even = ("5V", "5V", "GND", "8", "10", "12", "GND", "16", "18", "GND", "22", "24", "26", "28", "GND", "32", "GND", "36", "38", "40")
    for i, (o, e) in enumerate(zip(odd, even)):
        y = 46.2 + (i - 9.5) * 2.54
        b.text(o, 98.0, y, .95, 180)
        b.text(e, 95.0, y, .95, 180)
    for s, x, y, z, r in (("J41", 95.0, 19.6, .95, 180), ("PWR", 97.3, 14.2, .85, 180), ("J38", 96.6, 71.5, .9, 180), ("FAN", 70.4, 27.0, .9, 0), ("J15", 70.4, 25.4, .9, 0), ("J25", 11.4, 14.0, .9, 0), ("J48", 12.4, 18.8, .9, 0), ("J13", 9.0, 44.0, .9, 90), ("J49", 9.0, 68.8, .9, 90), ("U58", 9.6, 23.8, .9, 0), ("D28", 29.4, 20.2, .8, 0), ("J43", 69.0, 19.6, .8, 0)):
        b.text(s, x, y, z, r)
    # the module, bottom edge in the socket
    m = B(69.6, 45, "black", r=.8, t=1.2, seed=72, stitch=1.9)
    for x in (3.0, 66.6):
        m.hole(x, 41.9, 2.7, 0, 0)
        m.add("panscrew", x, 41.9, d=4.6)
        b.add("screw", 12.9 + x, 74.5, d=4.4, post=6.25)
    m.hole(1.9, 6.0, 1.7)
    m.hole(67.7, 6.0, 1.7)
    chip = m.add("lid", 34.7, 25.5, w=20, h=20, t=1.9, style="plain")
    for y in (12.0, 16.5, 21.0, 32.5):
        m.add("sop", 66.0, y, 90, w=1.3, h=2.6, n=4, pitch=.65, t=.8, lead=.35)
    m.add("ind", 3.6, 14.6, 90, w=3.4, h=3.0, t=1.6, body="grey")
    for x0, n in ((5.0, 6), (13.5, 7), (28.0, 6), (46.0, 5), (58.5, 5)):
        m.row("c", x0, 5.6, n, 1.0, 0, 90, size="0402")
    m.auto(26, area=(1, 7, 6.5, 40), reach=(.4, 1.4)); m.auto(20, area=(63.5, 7, 69, 40), reach=(.4, 1.4))
    b.add("sub", 47.7, 55.1, lift=6.3, board=m)
    b.add("nanosink", 48.4, 54.9, w=60.0, z0=8.4, z1=26.6, art=dict(art="hot", w=8.4, h=7.4, rot=0))
    b.bus(so, "b", dp, "t", 10)
    b.bus(so, "b", u0, "t", 8, 14)
    b.bus(so, "b", u1, "t", 8, 28)
    b.bus(so, "b", eth, "t", 8, 40)
    b.auto(16, near=[u58, c0, c1], reach=(.6, 2.6))
    b.auto(20, area=(9, 16, 71, 28), near=[dp, u0, u1] + q, reach=(.6, 3.0))
    b.auto(8, area=(84, 53, 87, 72), reach=(.5, 1.6))
    return b


def recomputer():
    """reComputer Super J4012: Seeed's published enclosure CAD, with the panel lettering from its manual."""
    b = B(130, 121, "black", t=0, under=0, seed=81, case=True)
    t = lambda s, x, z, h, al="c", c=(214, 216, 214): (s, x, z, h, al, c)
    b.add("cad", 65, 60.5, file=os.environ.get("RECOMPUTER_CAD", "recomputer.npz"), z0=38.2, panel=dict(y=-59.54, x0=-49.8, x1=49.8, z0=-32.6, z1=6.1),
          art=dict(art="face", w=99.6, h=38.7, rot=0, ox=-49.8, oz=-32.6,
                   pill=((-47.4, .1, -20.4, 5.0), (122, 184, 44)), box=((-48.4, -26.6, -30.6, -3.6),),
                   lines=((-17.6, -3.05, -8.6, -3.05), (3.6, -3.05, 15.2, -3.05), (23.6, -3.05, 35.2, -3.05)), dots=((-8.6, 1.9), (24.4, 1.9)), icons=((-5.2, .6, "reset"), (19.8, -.9, "power")),
                   text=[t("reComputer Super", -33.9, 2.55, 2.0, "c", (228, 240, 208)), t("USB 3.2", -17.5, -1.8, 1.45, "l"), t("USB 3.2", -17.5, -4.35, 1.45, "l"), t("ACT", -5.2, 3.0, 1.35), t("SIM", 6.4, -.9, 1.35), t("PWR", 19.8, 1.6, 1.35),
                         t("USB 3.2", 15.2, -1.8, 1.45, "r"), t("ETH 1", 15.2, -4.35, 1.45, "r"), t("USB 3.2", 35.2, -1.8, 1.45, "r"), t("ETH 0", 35.2, -4.35, 1.45, "r"), t("Power In", 43.0, -3.6, 1.45), t("DC 12 - 19V", 43.0, -6.0, 1.45),
                         t("Display", -25.8, -6.0, 1.35), t("OFF", -47.6, -9.4, 1.2, "l"), t("ON", -47.6, -21.6, 1.2, "l"), t("REC", -42.4, -24.9, 1.35), t("Debug/", -34.2, -21.4, 1.25), t("Device", -34.2, -23.6, 1.25)]))
    return b


def agx_orin():
    """Jetson AGX Orin Developer Kit, 110 x 110 x 71.65 mm. Every opening measured from NVIDIA's own
    product photos after straightening each face to its true size."""
    b = B(110, 110, "black", t=0, under=0, seed=91, case=True)
    b.add("agxorin", 0, 0, art=dict(art="stencil", file=ASSETS + "nvidia.png", turn=0, color=(20, 20, 21), alpha=.9, w=26, h=4.9, rot=0))
    return b


def agx_thor():
    """Jetson AGX Thor Developer Kit, 243.19 x 112.40 x 56.88 mm, measured the same way."""
    b = B(112.4, 243.19, "black", t=0, under=0, seed=92, case=True)
    b.add("agxthor", 0, 0, art=dict(art="stencil", file=ASSETS + "nvidia.png", turn=0, color=(52, 52, 54), alpha=.85, w=27, h=5.0, rot=0))
    return b




BOARDS = {"nvidia-jetson-agx-orin-64gb-devkit": agx_orin, "nvidia-jetson-agx-thor-devkit": agx_thor, "seeed-recomputer-super-j4012": recomputer, "nvidia-jetson-nano-4gb-devkit": jetson_nano, "raspberry-pi-ai-hat-plus": ai_hat, "raspberry-pi-ai-hat-plus-2": ai_hat2, "waveshare-hailo-8-m2": hailo_m2, "synaptics-coralboard-sl": coralboard, "nvidia-jetson-orin-nano-super-devkit": orin_nano, "raspberry-pi-5": pi5, "raspberry-pi-4b": pi4, "raspberry-pi-zero-2w": zero2w, "espressif-esp32-c5-devkitc-1": c5,
          "arduino-uno-r3": uno, "seeed-xiao-nrf54l15-sense": xiao, "esp32-devkit-c": devkitc, "espressif-esp32-s3-devkitc-1": s3,
          "espressif-esp32-c6-devkitc-1": c6, "olimex-esp32-poe": olimex, "beken-bk7258-ai-toy-dev-board": bk7258}
# floor: studio.FLOORS group. az/el: camera azimuth from the front edge (degrees,
# positive swings to the right) and elevation. spin: the board turned on the table.
# unit/yaw: scale (per metre) and turn that keep each GLB's existing convention.
_kit = dict(floor="boards", az=0, el=44, spin=56, unit=100)
VIEW = {"nvidia-jetson-agx-orin-64gb-devkit": dict(floor="computers", az=-42, el=38, bright=1.25), "nvidia-jetson-agx-thor-devkit": dict(floor="computers", az=46, el=32, bright=1.25), "seeed-recomputer-super-j4012": dict(floor="computers", az=-40, el=30, bright=1.1), "nvidia-jetson-nano-4gb-devkit": dict(floor="computers", az=38, el=40, bright=1.2), "raspberry-pi-ai-hat-plus": dict(floor="computers", az=-24, el=50), "raspberry-pi-ai-hat-plus-2": dict(floor="computers", az=-24, el=50),
        "waveshare-hailo-8-m2": dict(floor="computers", az=-26, el=48), "synaptics-coralboard-sl": dict(floor="computers", az=-22, el=50),
        "nvidia-jetson-orin-nano-super-devkit": dict(floor="computers", az=-37, el=43),
        "raspberry-pi-5": dict(floor="computers", az=36, el=43), "raspberry-pi-4b": dict(floor="computers", az=36, el=43),
        "raspberry-pi-zero-2w": dict(floor="computers", az=20, el=50), "espressif-esp32-c5-devkitc-1": dict(_kit, unit=1),
        "espressif-esp32-c6-devkitc-1": dict(_kit), "espressif-esp32-s3-devkitc-1": dict(_kit), "esp32-devkit-c": dict(_kit),
        "arduino-uno-r3": dict(floor="boards", az=-24, el=50, unit=100), "seeed-xiao-nrf54l15-sense": dict(floor="boards", az=0, el=52, spin=-32, unit=100, yaw=-90),
        "olimex-esp32-poe": dict(floor="boards", az=14, el=50, unit=100, yaw=90), "beken-bk7258-ai-toy-dev-board": dict(floor="boards", az=20, el=52, unit=100)}
