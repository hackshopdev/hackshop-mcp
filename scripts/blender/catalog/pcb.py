"""Photo-real circuit boards for the gallery, built from pcb_boards.py.

    python3 pcb.py paint ID [ID ...]            paint the board textures (Pillow, numpy, scipy)
    blender -b --factory-startup -P pcb.py -- MODE ID [--samples N] [--res WxH] [--crop x0,y0,x1,y1] [--span A-B]
        MODE: hero | turntable | glb            render or export one board
    python3 pcb.py publish ID [ID ...]          encode the web files into site/public/renders

Work files go to $PCB_WORK (default: a folder under $TMPDIR). The painter routes
real nets between the pads of the parts on the board, floods the rest with a
ground pour, and writes albedo, coat/roughness/metal and normal maps, so copper
under the solder mask catches light. Everything is deterministic per board.
"""
import heapq
import json
import math
import os
import random
import struct
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
import pcb_boards as PB  # noqa: E402
from pcb_boards import fp, xf, aabb  # noqa: E402

WORK = Path(os.environ.get("PCB_WORK") or Path(os.environ.get("TMPDIR", "/tmp")) / "hackshop-pcb")
RENDERS = ROOT / "site/public/renders"

# mask name: (mask over bare laminate, mask over copper, silk, laminate edge)
MASKS = {
    "green": ("#0a3a25", "#17693f", "#e4e7e0", "#a79a5c"),
    "white": ("#d9dad9", "#cfd1d0", "#121214", "#b9ab74"),
    "pigreen": ("#0d5636", "#1c7f4c", "#e9ece7", "#c0ab58"),
    "darkpi": ("#0a3d2a", "#20693f", "#e4eae4", "#b5a45c"),
    "zero": ("#0d4527", "#1b7a45", "#e4e7e0", "#a79a5c"),
    "black": ("#08080a", "#141417", "#dfe0de", "#8d8352"),
    "navy": ("#0a0a10", "#15151d", "#dfe0de", "#8d8352"),
    "blue": ("#05405c", "#0a678e", "#e9ecea", "#a59a68"),
    "red": ("#5d060a", "#99101a", "#ecebe6", "#a08a55"),
    "darkgreen": ("#0b2a22", "#16483a", "#e4e7e0", "#a79a5c"),
}
FONTS = {
    "sans": ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
    "pi": ("/System/Library/Fonts/Supplemental/Arial Narrow.ttf", "/System/Library/Fonts/Supplemental/Arial Narrow Bold.ttf"),
    "round": ("/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf",) * 2,
    "din": ("/System/Library/Fonts/Supplemental/DIN Alternate Bold.ttf",) * 2,
    "mono": ("/System/Library/Fonts/Supplemental/Andale Mono.ttf",) * 2,
}


def all_boards(board, key="main"):
    """The board and any daughterboards, each with its own textures."""
    yield key, board
    for i, p in enumerate(board.parts):
        if p["kind"] == "sub":
            yield from all_boards(p["board"], f"{key}-{i}")


# ===========================================================================
# painter


def cmd_paint(ids):
    for bid in ids:
        out = WORK / bid
        out.mkdir(parents=True, exist_ok=True)
        board = PB.BOARDS[bid]()
        for key, b in all_boards(board):
            if not b.case:
                paint_board(b, out, key)
        paint_atlas(board, out)
        print("painted", bid, flush=True)


def _hex(c):
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


class Router:
    """Octilinear A* on a coarse grid. One trace per cell, no crossings, 45-degree bends only."""

    D = ((1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1))

    def __init__(self, b):
        self.b, self.g = b, b.grid
        self.nx, self.ny = int(b.w / self.g) + 1, int(b.h / self.g) + 1
        self.occ = bytearray(self.nx * self.ny)
        for i in range(self.nx):
            for j in range(self.ny):
                if min(i, j) * self.g < .45 or b.w - i * self.g < .45 or b.h - j * self.g < .45:
                    self.occ[j * self.nx + i] = 9

    def cell(self, x, y):
        return min(self.nx - 1, max(0, round(x / self.g))), min(self.ny - 1, max(0, round(y / self.g)))

    def block(self, poly_test, box, v=8):
        i0, j0 = self.cell(box[0], box[1])
        i1, j1 = self.cell(box[2], box[3])
        for j in range(j0, j1 + 1):
            for i in range(i0, i1 + 1):
                if poly_test(i * self.g, j * self.g):
                    k = j * self.nx + i
                    if not self.occ[k]:
                        self.occ[k] = v

    def route(self, a, b, limit=26000):
        """a, b in mm. Returns a list of points or None."""
        nx, occ = self.nx, self.occ
        s, t = self.cell(*a), self.cell(*b)
        if s == t:
            return None
        start, goal = s[1] * nx + s[0], t[1] * nx + t[0]
        free = {start, goal}
        for ci, cj in (s, t):   # the pad's own keep-out
            for di in range(-2, 3):
                for dj in range(-2, 3):
                    k = (cj + dj) * nx + ci + di
                    if 0 <= k < len(occ) and occ[k] == 8:
                        free.add(k)
        h = lambda i, j: (lambda dx, dy: max(dx, dy) + .414 * min(dx, dy))(abs(i - t[0]), abs(j - t[1]))
        best, came = {}, {}
        q = [(h(*s), 0.0, start, -1)]
        n = 0
        while q:
            f, c, k, d = heapq.heappop(q)
            if (k, d) in best and best[(k, d)] < c:
                continue
            if k == goal:
                path = [(k, d)]
                while path[-1] in came:
                    path.append(came[path[-1]])
                path.reverse()
                return self._commit(path, a, b)
            n += 1
            if n > limit:
                return None
            i, j = k % nx, k // nx
            for nd in range(8) if d < 0 else (d, (d + 1) % 8, (d - 1) % 8):
                di, dj = self.D[nd]
                m = (j + dj) * nx + i + di
                if not (0 <= i + di < nx and 0 <= j + dj < self.ny):
                    continue
                if occ[m] and m not in free:
                    continue
                if nd & 1 and (occ[j * nx + i + di] == 1 or occ[(j + dj) * nx + i] == 1):
                    continue
                cost = c + (1.414 if nd & 1 else 1.0) + (0 if nd == d or d < 0 else 1.4)
                # run alongside an existing trace: this is what makes buses
                px, py = self.D[(nd + 2) % 8]
                if occ[(j + dj + py) * nx + i + di + px] == 1 or (0 <= (j + dj - py) * nx + i + di - px < len(occ) and occ[(j + dj - py) * nx + i + di - px] == 1):
                    cost -= .22
                st = (m, nd)
                if st not in best or cost < best[st] - 1e-9:
                    best[st] = cost
                    came[st] = (k, d)
                    heapq.heappush(q, (cost + h(i + di, j + dj) * .999, cost, m, nd))
        return None

    def _commit(self, path, a, b):
        nx = self.nx
        cells = [k for k, _ in path]
        for k in cells:
            self.occ[k] = 1
        for (k, _), (m, d) in zip(path, path[1:]):
            if d & 1:
                di, dj = self.D[d]
                i, j = k % nx, k // nx
                for q in (j * nx + i + di, (j + dj) * nx + i):
                    if not self.occ[q]:
                        self.occ[q] = 2
        pts = [(k % nx * self.g, k // nx * self.g) for k in cells]
        out = [a, pts[0]]
        for p, q, r in zip(pts, pts[1:], pts[2:]):
            if abs((q[0] - p[0]) - (r[0] - q[0])) > 1e-6 or abs((q[1] - p[1]) - (r[1] - q[1])) > 1e-6:
                out.append(q)
        return out + [pts[-1], b]


def world_pads(b):
    out = []
    for pi, p in enumerate(b.parts):
        for x, y, w, h, shape, typ, side in fp(p)[0]:
            wx, wy = xf(p, x, y)
            out.append(dict(part=pi, x=wx, y=wy, w=w, h=h, rot=p.get("rot", 0), shape=shape, typ=typ, side=side, lx=x, ly=y))
    return out


def rot_side(side, rot):
    """The way a local side faces on the board, as a unit vector."""
    v = {"l": (-1, 0), "r": (1, 0), "t": (0, 1), "b": (0, -1)}[side]
    r = math.radians(rot)
    return v[0] * math.cos(r) - v[1] * math.sin(r), v[0] * math.sin(r) + v[1] * math.cos(r)


def route_board(b):
    """Returns traces [(points, width)], vias [(x, y, d)]."""
    rn = random.Random(b.seed * 7 + 1)
    R = Router(b)
    pads = world_pads(b)
    for x, y, d, ring, bare in b.holes:
        rr = max(d / 2, ring, bare) + .35
        R.block(lambda u, v: (u - x) ** 2 + (v - y) ** 2 < rr * rr, (x - rr, y - rr, x + rr, y + rr), 9)
    for x, y, d in b.notches:
        R.block(lambda u, v: abs(u - x) < 1.3 and abs(v - y) < 1.9, (x - 1.3, y - 1.9, x + 1.3, y + 1.9), 9)
    for p in pads:
        if p["typ"] == "esc":
            continue
        c, s = math.cos(math.radians(p["rot"])), math.sin(math.radians(p["rot"]))
        hw, hh = p["w"] / 2 + .17, p["h"] / 2 + .17
        e = max(hw, hh) * 1.3
        R.block(lambda u, v: abs((u - p["x"]) * c + (v - p["y"]) * s) < hw and abs(-(u - p["x"]) * s + (v - p["y"]) * c) < hh,
                (p["x"] - e, p["y"] - e, p["x"] + e, p["y"] + e))
    traces, vias, used = [], [], set()

    def go(a, c, w=None, limit=26000):
        path = R.route(a, c, limit)
        if path:
            traces.append((path, w or b.trace))
        return path

    def free_spot(x, y, r):
        i, j = R.cell(x, y)
        n = int(math.ceil(r / R.g))
        return all(0 <= i + di < R.nx and 0 <= j + dj < R.ny and not R.occ[(j + dj) * R.nx + i + di] for di in range(-n, n + 1) for dj in range(-n, n + 1))

    def put_via(x, y, d=.46):
        vias.append((x, y, d))
        R.block(lambda u, v: (u - x) ** 2 + (v - y) ** 2 < (d / 2 + .16) ** 2, (x - d, y - d, x + d, y + d), 3)

    index = {id(p): i for i, p in enumerate(b.parts)}
    for a, sa, c, sc, n, off in b.buses:
        ia, ic = index[id(a)], index[id(c)]
        pa = [p for p in pads if p["part"] == ia and p["side"] == sa]
        pc = [p for p in pads if p["part"] == ic and p["side"] == sc]
        ta, tc = rot_side(sa, a["rot"]), rot_side(sc, c["rot"])
        pa.sort(key=lambda p: -p["x"] * ta[1] + p["y"] * ta[0])
        pc.sort(key=lambda p: p["x"] * tc[1] - p["y"] * tc[0])
        pa = [p for p in pa if (p["part"], p["lx"], p["ly"]) not in used]
        pc = [p for p in pc if (p["part"], p["lx"], p["ly"]) not in used]
        pa = pa[off:]
        for u, v in list(zip(pa, pc))[:n]:
            if go((u["x"], u["y"]), (v["x"], v["y"]), limit=60000):
                used.add((u["part"], u["lx"], u["ly"]))
                used.add((v["part"], v["lx"], v["ly"]))
    # everything else: to a neighbour's pad, or out to a via
    order = [p for p in pads if p["typ"] in ("smd", "th", "esc")]
    rn.shuffle(order)
    ics = {i for i, p in enumerate(b.parts) if p["kind"] in ("bga", "lid", "qfn", "qfp", "sop", "ffc", "module", "hdr", "holes", "dip", "uhdmi", "mhdmi", "usbc", "musb", "sock", "jst", "sd")}
    for p in sorted(order, key=lambda p: p["part"] not in ics):
        key = (p["part"], p["lx"], p["ly"])
        if key in used:
            continue
        used.add(key)
        fx, fy = rot_side(p["side"], p["rot"])
        kind = b.parts[p["part"]]["kind"]
        small = p["part"] not in ics
        if small and rn.random() < .25:
            continue
        w = b.trace * (rn.choice((1, 1, 1, 2.2)) if not small else rn.choice((1, 1.6, 2.6, 3.4)))
        if rn.random() < (.62 if not small else .35):
            near = sorted((q for q in order if q["part"] != p["part"] and (q["part"], q["lx"], q["ly"]) not in used
                           and .6 < math.hypot(q["x"] - p["x"], q["y"] - p["y"]) < (22 if not small else 6)
                           and ((q["x"] - p["x"]) * fx + (q["y"] - p["y"]) * fy) > -.3),
                          key=lambda q: math.hypot(q["x"] - p["x"], q["y"] - p["y"]) * rn.uniform(.7, 1.6))[:3]
            if near and go((p["x"], p["y"]), (near[0]["x"], near[0]["y"]), b.trace if near[0]["typ"] == "esc" else w, 9000):
                used.add((near[0]["part"], near[0]["lx"], near[0]["ly"]))
                continue
        for _ in range(7):
            d = rn.choice((rn.uniform(.7, 2.0), rn.uniform(1.2, 5.5), rn.uniform(3, 14)))
            t = rn.uniform(-.8, .8) * d
            x, y = p["x"] + fx * d - fy * t, p["y"] + fy * d + fx * t
            if .8 < x < b.w - .8 and .8 < y < b.h - .8 and free_spot(x, y, .42) and go((p["x"], p["y"]), (x, y), w, 7000):
                put_via(x, y)
                break
    # long layer-change runs between via clusters
    for _ in range(int(b.w * b.h / 160)):
        x, y = rn.uniform(3, b.w - 3), rn.uniform(3, b.h - 3)
        u, v = x + rn.uniform(-26, 26), y + rn.uniform(-20, 20)
        if not (2 < u < b.w - 2 and 2 < v < b.h - 2) or math.hypot(u - x, v - y) < 7:
            continue
        horiz = abs(u - x) < abs(v - y)
        for k in range(rn.randint(2, 6)):
            o = k * .66
            A = (x + (o if horiz else 0), y + (0 if horiz else o))
            C = (u + (o if horiz else 0), v + (0 if horiz else o))
            if free_spot(*A, .4) and free_spot(*C, .4) and go(A, C, limit=9000):
                put_via(*A)
                put_via(*C)
    return traces, vias, R


def paint_board(b, out, key):
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
    from scipy import ndimage as nd
    rng = np.random.default_rng(b.seed)
    rn = random.Random(b.seed)
    S = 4096 / max(b.w, b.h)
    W, H = int(round(b.w * S)), int(round(b.h * S))
    SS = 2
    Z = S * SS
    P = lambda x, y: (x * Z, (b.h - y) * Z)
    new = lambda: Image.new("L", (W * SS, H * SS), 0)

    def dot(d, x, y, r, v=255):
        u, w = P(x, y)
        d.ellipse([u - r * Z, w - r * Z, u + r * Z, w + r * Z], fill=v)

    def shape(d, p, grow=0.0, v=255):
        w, h = p["w"] / 2 + grow, p["h"] / 2 + grow
        c, s = math.cos(math.radians(p["rot"])), math.sin(math.radians(p["rot"]))
        T = lambda x, y: P(p["x"] + x * c - y * s, p["y"] + x * s + y * c)
        if p["shape"] == "round":
            dot(d, p["x"], p["y"], w, v)
        elif p["shape"] == "oval":
            r = min(w, h)
            e = max(w, h) - r
            a, q = (T(-e, 0), T(e, 0)) if w > h else (T(0, -e), T(0, e))
            d.line([a, q], fill=v, width=max(1, int(2 * r * Z)))
            for t in (a, q):
                d.ellipse([t[0] - r * Z, t[1] - r * Z, t[0] + r * Z, t[1] + r * Z], fill=v)
        else:
            d.polygon([T(-w, -h), T(w, -h), T(w, h), T(-w, h)], fill=v)

    def track(d, pts, w, v=255):
        q = [P(*p) for p in pts]
        d.line(q, fill=v, width=max(1, round(w * Z)), joint="curve")
        for u, t in q:
            r = w * Z / 2
            d.ellipse([u - r, t - r, u + r, t + r], fill=v)

    down = lambda im: np.asarray(im.resize((W, H), Image.BOX), np.float32) / 255

    traces, vias, _ = route_board(b)
    pads = [p for p in world_pads(b) if p["typ"] != "esc"]
    sig, opening, tin, bright, silk, bare = new(), new(), new(), new(), new(), new()
    ds, do, dt, dg, dk, db = (ImageDraw.Draw(i) for i in (sig, opening, tin, bright, silk, bare))
    for pts, w in traces:
        track(ds, pts, w)
    for p in pads:
        shape(ds, p)
        shape(do, p, .055)
        shape(dt if p["typ"] in ("smd", "th") else dg, p)
    for x, y, d in b.notches:   # castellated edge pads
        v = 1 if y < b.h / 2 else -1
        flat = min(y, b.h - y) < .01
        for D, g in ((ds, 0), (do, .06), (dg, 0)):
            if flat:
                D.rounded_rectangle([*P(x - .78 - g, max(y, y + v * 1.75) + g), *P(x + .78 + g, min(y, y + v * 1.75) - g)], .7 * Z, fill=255)
            else:
                u = 1 if x < b.w / 2 else -1
                D.rounded_rectangle([*P(min(x - u, x + u * 1.75) - g, y + .78 + g), *P(max(x - u, x + u * 1.75) + g, y - .78 - g)], .7 * Z, fill=255)
    for x, y, d, ring, rb in b.holes:
        if ring:
            dot(ds, x, y, ring)
            dot(do, x, y, ring + .06)
            dot(dg, x, y, ring)
        if rb:
            dot(db, x, y, rb)

    # silkscreen
    def font(size, bold):
        path = FONTS[b.font][1 if bold else 0]
        f = ImageFont.truetype(path, 200)
        cap = f.getbbox("H")
        return ImageFont.truetype(path, max(6, int(200 * size * Z / (cap[3] - cap[1]))))

    def put_text(s, x, y, size, rot, align, bold):
        f = font(size, bold)
        x0, y0, x1, y1 = f.getbbox(s)
        cap = f.getbbox("H")
        sp = int(size * Z * (.10 if b.font != "round" else .04))
        wd = sum(f.getlength(c) + sp for c in s)
        im = Image.new("L", (int(wd) + 8, int((cap[3]) * 1.35) + 8), 0)
        d = ImageDraw.Draw(im)
        u = 2
        for c in s:
            d.text((u, 2), c, font=f, fill=255)
            u += f.getlength(c) + sp
        cy = 2 + (cap[1] + cap[3]) / 2
        cx = {"l": 2, "c": wd / 2, "r": wd}[align]
        pad = int(max(im.size) + 4)
        big = Image.new("L", (2 * pad, 2 * pad), 0)
        big.paste(im, (int(pad - cx), int(pad - cy)))
        big = big.rotate(rot, Image.BICUBIC) if rot else big
        px, py = P(x, y)
        ox, oy = int(px - pad), int(py - pad)
        region = silk.crop((ox, oy, ox + 2 * pad, oy + 2 * pad))
        from PIL import ImageChops
        silk.paste(ImageChops.lighter(region, big), (ox, oy))

    for it in b.silk:
        if it[0] == "text":
            put_text(*it[1:])
        elif it[0] == "dot":
            dot(dk, *it[1:])
        elif it[0] == "ring":
            (u, v), r = P(*it[1:3]), it[3] * Z
            dk.ellipse([u - r, v - r, u + r, v + r], outline=255, width=max(2, int(it[4] * Z)))
        elif it[0] == "fill":
            (u0, v1), (u1, v0) = P(*it[1:3]), P(*it[3:5])
            dk.rectangle([u0, v0, u1, v1], fill=255)
        elif it[0] == "img":
            _, f, x, y, iw, ih = it
            m = Image.open(f).getchannel("A")
            m = m.crop(m.getbbox()).resize((int(iw * Z), int(ih * Z)), Image.LANCZOS)
            u, v = P(x - iw / 2, y + ih / 2)
            silk.paste(m, (int(u), int(v)))
        elif it[0] == "inv":     # white lettering knocked out of a printed block
            _, s, x, y, size, rot = it
            f = font(size, True)
            c = f.getbbox("H")
            tw, th = f.getlength(s), c[3] - c[1]
            q = int(size * Z * .32)
            im = Image.new("L", (int(tw) + 2 * q, th + 2 * q), 255)
            ImageDraw.Draw(im).text((q, q - c[1]), s, font=f, fill=0)
            im = im.rotate(rot, expand=True)
            u, v = P(x, y)
            silk.paste(im, (int(u - im.width / 2), int(v - im.height / 2)))
        else:
            q = [P(*p) for p in it[1]]
            dk.line(q, fill=255, width=max(1, int(it[2] * Z)), joint="curve")
    for p in b.parts:   # part outlines and pin-1 marks
        k = p["kind"]
        x0, y0, x1, y1 = fp(p)[1]
        T = lambda x, y: P(*xf(p, x, y))
        lw = max(2, int(.13 * Z))
        if k in ("qfn", "qfp"):
            m, e = .28, min(1.1, (x1 - x0) * .2)
            for sx, sy in ((x0 - m, y0 - m), (x1 + m, y0 - m), (x0 - m, y1 + m), (x1 + m, y1 + m)):
                ix, iy = (1 if sx < 0 else -1), (1 if sy < 0 else -1)
                dk.line([T(sx + ix * e, sy), T(sx, sy), T(sx, sy + iy * e)], fill=255, width=lw)
            u, v = T(x0 - m - .4, y1 + m)
            dk.ellipse([u - .2 * Z, v - .2 * Z, u + .2 * Z, v + .2 * Z], fill=255)
        elif k == "sop":
            hh = p["h"] / 2 + .3
            for sy in (-1, 1):
                dk.line([T(-p["w"] / 2, sy * hh), T(p["w"] / 2, sy * hh)], fill=255, width=lw)
        elif b.outline_passives and k in ("c", "r", "l", "led", "fuse"):
            hx, hy = (x1 - x0) / 2 + .22, (y1 - y0) / 2 + .24
            for sx in (-1, 1):
                dk.line([T(sx * hx * .35, hy), T(sx * hx, hy), T(sx * hx, -hy), T(sx * hx * .35, -hy)], fill=255, width=lw)
        elif k in ("tact", "ind", "xtal", "diode", "tant", "sot223") and b.outline_passives:
            hx, hy = (x1 - x0) / 2 + .2, (y1 - y0) / 2 + .2
            for sy in (-1, 1):
                dk.line([T(-hx, sy * hy), T(hx, sy * hy)], fill=255, width=lw)
    sig_a, open_a, tin_a, gold_a, silk_a, bare_a = (down(i) for i in (sig, opening, tin, bright, silk, bare))
    del sig, opening, tin, bright, silk, bare

    # copper pour: whatever is far enough from a signal, a hole or the edge
    small = lambda a, k=2: a[::k, ::k]
    yy, xx = np.mgrid[0:H:2, 0:W:2].astype(np.float32)
    mx, my = xx / S, b.h - yy / S
    block = small(sig_a) > .3
    if bare_a.any():
        block |= small(bare_a) > .5
    for x, y, d, ring, rb in b.holes:
        block |= (mx - x) ** 2 + (my - y) ** 2 < (d / 2) ** 2
    splits = Image.new("L", (W, H), 0)   # power-plane boundaries
    dsp = ImageDraw.Draw(splits)
    for _ in range(int(3 + b.w * b.h / 420)):
        x, y, d = rn.uniform(0, b.w), rn.uniform(0, b.h), rn.randrange(8)
        pts = [(x, y)]
        for _ in range(rn.randint(2, 5)):
            L = rn.uniform(2, 11)
            d = (d + rn.choice((-1, 1))) % 8
            x, y = x + L * math.cos(d * math.pi / 4), y + L * math.sin(d * math.pi / 4)
            pts.append((x, y))
        dsp.line([(u * S, (b.h - v) * S) for u, v in pts], fill=255, width=max(1, int(.06 * S)))
    block |= small(np.asarray(splits)) > 127
    dist = nd.distance_transform_edt(~block) * 2 / S
    edge = np.minimum(np.minimum(mx, b.w - mx), np.minimum(my, b.h - my))
    pour = (dist > .17) & (edge > .38)
    lab, n = nd.label(pour)
    if n:
        area = np.bincount(lab.ravel())
        keep = area * (2 / S) ** 2 > .9
        keep[0] = False
        pour = keep[lab]
    pour_a = np.asarray(Image.fromarray((pour * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0)).resize((W, H), Image.BICUBIC), np.float32) / 255
    pour_a = np.clip((pour_a - .5) * 2.4 + .5, 0, 1)

    # stitching vias in the pour
    near_pour = nd.distance_transform_edt(pour) * 2 / S
    st = b.stitch
    gx, gy = np.arange(.9, b.w - .6, st), np.arange(.9, b.h - .6, st)
    cand = [(x + rn.uniform(-.35, .35) * st * .8, y + rn.uniform(-.35, .35) * st * .8) for x in gx for y in gy]
    cand += [(x, y) for x in np.arange(1, b.w - 1, st * .62) for y in (.85, b.h - .85)] + [(x, y) for y in np.arange(1, b.h - 1, st * .62) for x in (.85, b.w - .85)]
    rn.shuffle(cand)
    tented = list(vias)
    solid = small(open_a) > .2
    for x, y in cand:
        i, j = int((b.h - y) * S / 2), int(x * S / 2)
        if 0 <= i < pour.shape[0] and 0 <= j < pour.shape[1] and near_pour[i, j] > .34 and not solid[i, j] and rn.random() < .8:
            tented.append((x, y, .5))
            near_pour[max(0, i - int(.4 * S)):i + int(.4 * S), max(0, j - int(.4 * S)):j + int(.4 * S)] = 0
    v_ring, v_hole = new(), new()
    dr, dh = ImageDraw.Draw(v_ring), ImageDraw.Draw(v_hole)
    for x, y, d in tented:
        dot(dr, x, y, d / 2)
        dot(dh, x, y, d * .23)
    ring_a, hole_a = down(v_ring), down(v_hole)
    del v_ring, v_hole
    copper = np.maximum(np.maximum(sig_a, pour_a), ring_a) * (1 - bare_a)

    # albedo
    lam, cu, ink, fr4 = (np.array(_hex(c), np.float32) for c in MASKS[b.mask])
    low = nd.zoom(rng.normal(0, 1, (int(H / 180) + 3, int(W / 180) + 3)), (H / (int(H / 180) + 3), W / (int(W / 180) + 3)), order=3)[:H, :W]
    if low.shape != (H, W):
        low = np.pad(low, ((0, H - low.shape[0]), (0, W - low.shape[1])), mode="edge")
    fine = rng.normal(0, 1, (H, W)).astype(np.float32)
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    weave = (np.sin(xs * 2 * math.pi / (S * .42)) * np.sin(ys * 2 * math.pi / (S * .36)))
    c3 = copper[..., None]
    col = lam * (1 - c3) + cu * c3
    col *= (1 + .035 * low + .012 * fine + .05 * weave * (1 - copper))[..., None]
    # mask is thinnest on the shoulders of the copper, so edges read a shade lighter
    e = np.abs(copper - nd.gaussian_filter(copper, S * .035))
    col += (cu * .35 + 6) * np.clip(e * 1.3, 0, 1)[..., None]
    col *= (1 - .30 * hole_a)[..., None]
    fr = np.array((150, 140, 82), np.float32) * (1 + .05 * weave + .05 * low)[..., None]
    col = col * (1 - bare_a[..., None]) + np.array(b.barecol, np.float32) * (1 + .035 * weave + .03 * low)[..., None] * bare_a[..., None]
    o3 = np.clip(open_a - np.maximum(tin_a, gold_a), 0, 1)[..., None]
    col = col * (1 - o3) + fr * .55 * o3
    gold = np.array((232, 190, 110) if b.finish == "enig" else (200, 200, 198), np.float32)
    col = col * (1 - gold_a[..., None]) + gold * (1 + .02 * fine)[..., None] * gold_a[..., None]
    col = col * (1 - tin_a[..., None]) + np.array((196, 197, 196), np.float32) * (1 + .03 * low)[..., None] * tin_a[..., None]
    silk_a = silk_a * (1 - np.clip(open_a * 1.4, 0, 1))
    worn = np.clip(.93 + .05 * fine, 0, 1)
    k3 = (silk_a * worn)[..., None]
    col = col * (1 - k3) + ink * k3
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(out / f"{key}_alb.png", compress_level=3)

    metal = np.maximum(tin_a, gold_a)
    rough = .50 - .10 * copper + .02 * low
    rough = rough * (1 - metal) + (.30 + .05 * low) * metal
    rough = rough * (1 - silk_a) + .62 * silk_a
    rough = rough * (1 - bare_a) + .5 * bare_a
    met = np.maximum(copper * .38 * (1 - bare_a), metal) * (1 - silk_a) * (1 - o3[..., 0])
    coat = (1 - metal) * (1 - silk_a * .75) * (1 - bare_a * .55) * (1 - o3[..., 0])
    orm = np.stack([coat, rough, met], -1)
    Image.fromarray(np.clip(orm * 255, 0, 255).astype(np.uint8)).save(out / f"{key}_orm.png", compress_level=3)

    # height in mm: 35 um copper, softened by the mask that flows over it
    base = nd.gaussian_filter(copper * .042, S * .016)
    ht = base * (1 - np.clip(open_a, 0, 1)) + (copper * .034) * np.clip(open_a, 0, 1)
    ht += nd.gaussian_filter(silk_a, .8) * .014 - nd.gaussian_filter(hole_a, 1.2) * .05
    ht += nd.gaussian_filter(tin_a, S * .05) * .05 * tin_a
    ht += .0006 * nd.gaussian_filter(fine, 1.5) + .0009 * weave * (1 - copper)
    gyy, gxx = np.gradient(ht * S)
    k = 1.0
    nrm = np.stack([-gxx * k, gyy * k, np.ones_like(ht)], -1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    Image.fromarray(((nrm * .5 + .5) * 255 + .5).astype(np.uint8)).save(out / f"{key}_nrm.png", compress_level=3)

    # the cut edge: laminate plies with a line of mask top and bottom
    e = np.zeros((64, 1024, 3), np.float32) + fr4
    ply = nd.gaussian_filter1d(rng.normal(0, 1, (64, 1024)), 26, axis=1) * 60
    e *= (1 + .10 * np.sin(np.arange(64) * 2 * math.pi / 9.0)[:, None] + .012 * ply + .05 * rng.normal(0, 1, (64, 1024)))[..., None]
    for r in (0, 1, 2, 61, 62, 63):
        e[r] = cu * .9
    Image.fromarray(np.clip(e, 0, 255).astype(np.uint8)).save(out / f"{key}_edge.png")


INKS = {"laser": ((150, 146, 138), .62), "lid": ((58, 52, 46), .82), "shield": ((52, 52, 52), .85), "white": ((225, 225, 220), .92),
        "black": ((22, 22, 24), .95), "plastic": ((120, 120, 120), .35)}


def walk_labels(board, key="main"):
    for i, p in enumerate(board.parts):
        for f in ("label", "art"):
            if p.get(f):
                yield f"{key}-{i}-{f}", p[f]
        if p["kind"] == "sub":
            yield from walk_labels(p["board"], f"{key}-{i}")


def paint_atlas(board, out):
    """All printed and laser-marked part tops, packed into one RGBA sheet."""
    from PIL import Image, ImageDraw, ImageFont
    items = list(walk_labels(board))
    N = 2048
    scale = 96.0
    while True:   # shelf-pack, shrinking until it fits
        pos, x, y, shelf, ok = {}, 4, 4, 0, True
        for key, L in sorted(items, key=lambda t: -t[1]["h"]):
            w, h = int(L["w"] * scale), int(L["h"] * scale)
            if x + w + 4 > N:
                x, y, shelf = 4, y + shelf + 6, 0
            if w + 8 > N or y + h + 4 > N:
                ok = False
                break
            pos[key] = (x, y, w, h)
            x, shelf = x + w + 6, max(shelf, h)
        if ok:
            break
        scale *= .93
    atlas = Image.new("RGBA", (N, N), (128, 128, 128, 0))
    rects = {}
    for key, L in items:
        x, y, w, h = pos[key]
        rects[key] = [x / N, 1 - (y + h) / N, (x + w) / N, 1 - y / N]
        ss = 2
        im = art(L, w * ss, h * ss, scale * ss) if L.get("art") else label_image(L, w * ss, h * ss, scale * ss)
        atlas.paste(im.resize((w, h), Image.LANCZOS), (x, y))
    atlas.save(out / "atlas.png")
    (out / "atlas.json").write_text(json.dumps(rects))


def label_image(L, w, h, Z):
    from PIL import Image, ImageDraw, ImageFont
    ink, alpha = INKS[L["ink"]]
    if L.get("paper"):
        im = Image.new("RGBA", (w, h), (*_hex(L["paper"]), 255))
        ink, alpha = L.get("color", (20, 20, 22)), 1.0
    else:
        im = Image.new("RGBA", (w, h), (*ink, 0))
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    reg, bold = FONTS["mono" if L["ink"] in ("lid",) else "sans"]
    total = sum(s * L["lead"] for _, s, _ in L["lines"]) * Z
    y = (h - total) / 2 if L["y"] is None else L["y"] * Z
    for t, s, bd in L["lines"]:
        f = ImageFont.truetype(bold if bd else reg, 200)
        c = f.getbbox("H")
        px = max(5, int(200 * s * Z / (c[3] - c[1])))
        f = ImageFont.truetype(bold if bd else reg, px)
        room = w * .95 - ((L["x"] or 0) * Z if L["align"] == "l" else 0)
        if f.getlength(t) > room:   # never let a marking run off its part
            f = ImageFont.truetype(bold if bd else reg, int(px * room / f.getlength(t)))
        c = f.getbbox("H")
        tw = f.getlength(t)
        x = {"l": (L["x"] if L["x"] is not None else L["w"] * .06) * Z, "c": (w - tw) / 2, "r": w - tw - L["w"] * .06 * Z}[L["align"]]
        d.text((x, y - c[1] + s * Z * .15), t, font=f, fill=255)
        y += s * L["lead"] * Z
    rn = random.Random(3)
    for mk in L["marks"]:
        if mk[0] == "dot":
            _, x, y, r = mk
            d.ellipse([(x - r) * Z, h - (y + r) * Z, (x + r) * Z, h - (y - r) * Z], fill=255)
        elif mk[0] == "code":   # a data-matrix square
            _, x, y, s = mk
            n = 16
            q = s / n
            for i in range(n):
                for j in range(n):
                    if i == 0 or j == 0 or (j == n - 1 and i % 2 == 0) or (i == n - 1 and j % 2 == 0) or (0 < i < n - 1 and 0 < j < n - 1 and rn.random() < .5):
                        d.rectangle([(x + i * q) * Z, h - (y + (j + 1) * q) * Z, (x + (i + 1) * q) * Z, h - (y + j * q) * Z], fill=255)
        elif mk[0] == "line":
            _, x0, y0, x1, y1, t = mk
            d.line([x0 * Z, h - y0 * Z, x1 * Z, h - y1 * Z], fill=255, width=int(t * Z))
    import numpy as np
    a = np.asarray(m, np.float32) / 255 * alpha
    if L.get("paper"):
        b = np.asarray(im, np.float32).copy()
        b[..., :3] = b[..., :3] * (1 - a[..., None]) + np.array(ink, np.float32) * a[..., None]
        return Image.fromarray(b.astype(np.uint8), "RGBA")
    return Image.merge("RGBA", [Image.new("L", (w, h), c) for c in ink] + [Image.fromarray((a * 255).astype(np.uint8))])


def art(L, w, h, Z):
    """Opaque painted patches: module antenna boards and round displays."""
    from PIL import Image, ImageDraw
    import numpy as np
    kind = L["art"]
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if kind == "module":   # the whole module board, seen from above
        lam, cu = _hex(L.get("lam", "#0b0c10")), _hex(L.get("cu", "#23242b"))
        d.rectangle([0, 0, w, h], fill=(*lam, 255))
        ah = L["ant"] * Z
        d.rectangle([0, ah, w, h], fill=(*cu, 255))
        t = .55 * Z   # meander inverted-F antenna
        x, y0, y1 = 1.6 * Z, .9 * Z, ah - 1.2 * Z
        pts, up = [(x, ah + .5 * Z), (x, y0)], True
        n = 5
        step = (w - 3.4 * Z) / (n * 2)
        for i in range(n * 2):
            x += step
            y = y1 if not up else y0
            pts += [(x, y0 if up else y1), (x, y1 if up else y0)]
            up = not up
        d.line(pts, fill=(*cu, 255), width=int(t), joint="curve")
        d.line([(3.6 * Z, y0), (3.6 * Z, ah + .5 * Z)], fill=(*cu, 255), width=int(t * .8))
    elif kind == "face":     # lettering on an upright panel, in the part's own millimetres
        from PIL import ImageFont
        X, Y = lambda x: (x - L["ox"]) * Z, lambda z: h - (z - L["oz"]) * Z
        ink = (214, 216, 214, 255)
        if L.get("pill"):
            (x0, z0, x1, z1), c = L["pill"]
            d.rounded_rectangle([X(x0), Y(z1), X(x1), Y(z0)], (z1 - z0) * Z / 2, fill=(*c, 255))
        for x0, z0, x1, z1 in L.get("box", ()):
            d.rounded_rectangle([X(x0), Y(z1), X(x1), Y(z0)], 1.6 * Z, outline=ink, width=max(2, int(.16 * Z)))
        for x0, z0, x1, z1 in L.get("lines", ()):
            d.line([X(x0), Y(z0), X(x1), Y(z1)], fill=ink, width=max(2, int(.16 * Z)))
        for x, z, *r in L.get("dots", ()):
            r = (r[0] if r else .45) * Z
            d.ellipse([X(x) - r, Y(z) - r, X(x) + r, Y(z) + r], fill=ink)
        for x, z, k in L.get("icons", ()):
            r, t = .85 * Z, max(2, int(.2 * Z))
            d.arc([X(x) - r, Y(z) - r, X(x) + r, Y(z) + r], -50 if k == "power" else 0, 230 if k == "power" else 300, fill=ink, width=t)
            if k == "power":
                d.line([X(x), Y(z) - r * 1.2, X(x), Y(z)], fill=ink, width=t)
        for s, x, z, hh, al, c in L.get("text", ()):
            f = ImageFont.truetype(FONTS["sans"][0], 200)
            q = f.getbbox("H")
            f = ImageFont.truetype(FONTS["sans"][0], max(5, int(200 * hh * Z / (q[3] - q[1]))))
            tw = f.getlength(s) * .80                    # the maker's face is condensed
            im2 = Image.new("RGBA", (int(f.getlength(s)) + 8, int(hh * Z * 1.7)), (*c, 0))
            ImageDraw.Draw(im2).text((2, -f.getbbox("H")[1] + 2), s, font=f, fill=(*c, 255))
            im2 = im2.resize((max(1, int(im2.width * .80)), im2.height), Image.LANCZOS)
            im.alpha_composite(im2, (max(0, int(X(x) - {"l": 0, "c": tw / 2, "r": tw}[al])), max(0, int(Y(z) - hh * Z / 2))))
        return im
    elif kind == "hot":      # hot-surface sticker, point toward the ports
        T = lambda k: [(w * (.5 - .5 * k), h * (.36 - .36 * k)), (w * (.5 + .5 * k), h * (.36 - .36 * k)), (w * .5, h * (.36 + .64 * k))]
        for k, c in ((1, (20, 20, 18)), (.95, (243, 214, 40)), (.86, (20, 20, 18)), (.80, (243, 214, 40))):
            d.polygon(T(k), fill=(*c, 255))
        for i in (-1, 0, 1):
            x = w * (.5 + .09 * i)
            d.line([(x + w * .022 * math.sin(t * .75), h * (.24 + .028 * t)) for t in range(10)], fill=(20, 20, 18, 255), width=max(2, int(w * .022)), joint="curve")
        d.line([(w * .33, h * .19), (w * .67, h * .19)], fill=(20, 20, 18, 255), width=max(2, int(w * .025)))
        return im
    elif kind == "flex":
        im = Image.new("RGBA", (w, h), (206, 104, 38, 255))
        d = ImageDraw.Draw(im)
        for i in range(16):       # copper runs under the amber film
            x = int(w * (.06 + .88 * i / 15))
            d.line([(x, 0), (x, h)], fill=(222, 132, 58, 255), width=max(2, w // 34))
        d.rectangle([0, h * .14, w, h * .62], fill=(214, 112, 42, 255))
        from PIL import ImageFont
        t = Image.new("RGBA", (int(h * .46), w), (0, 0, 0, 0))
        q = ImageDraw.Draw(t)
        for i, s in enumerate(L["lines"]):
            q.text((t.width * .06, w * (.10 + .28 * i)), s, font=ImageFont.truetype(FONTS["sans"][1], int(w * .165)), fill=(244, 236, 220, 255))
        im.alpha_composite(t.rotate(90, expand=True), (0, int(h * .15)))
        return im
    elif kind == "stencil":   # a maker's mark from a file, as a faint moulded tone
        m = Image.open(L["file"]).getchannel("A")
        m = m.crop(m.getbbox()).rotate(L.get("turn", 0), expand=True).resize((w, h), Image.LANCZOS)
        im = Image.merge("RGBA", [Image.new("L", (w, h), c) for c in L["color"]] + [m.point(lambda v: int(v * L["alpha"]))])
    elif kind == "eye":   # a round LCD showing a simple eye
        cx, cy, r = w / 2, h / 2, w / 2
        d.ellipse([0, 0, w, h], fill=(4, 4, 6, 255))
        d.ellipse([cx - r * .86, cy - r * .86, cx + r * .86, cy + r * .86], fill=(236, 240, 242, 255))
        d.ellipse([cx - r * .5, cy - r * .5, cx + r * .5, cy + r * .5], fill=(38, 132, 150, 255))
        for i in range(60):
            a = i * math.tau / 60
            d.line([cx + r * .27 * math.cos(a), cy + r * .27 * math.sin(a), cx + r * .48 * math.cos(a), cy + r * .48 * math.sin(a)], fill=(74, 176, 190, 255), width=max(1, int(r * .012)))
        d.ellipse([cx - r * .26, cy - r * .26, cx + r * .26, cy + r * .26], fill=(6, 8, 10, 255))
        d.ellipse([cx + r * .10, cy - r * .30, cx + r * .27, cy - r * .13], fill=(250, 252, 255, 255))
    return im


# ===========================================================================
# entry


def in_blender():
    try:
        import bpy  # noqa: F401
        return True
    except ImportError:
        return False


if __name__ == "__main__":
    if in_blender():
        import pcb_build
        pcb_build.main(sys.argv[sys.argv.index("--") + 1:])
    else:
        import argparse
        ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
        ap.add_argument("cmd", choices=("paint", "publish"))
        ap.add_argument("ids", nargs="+")
        a = ap.parse_args()
        if a.cmd == "paint":
            cmd_paint(a.ids)
        else:
            import pcb_publish
            pcb_publish.publish(a.ids)
