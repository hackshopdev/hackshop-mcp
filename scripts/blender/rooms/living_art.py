"""Screens for living.py, painted at the panel's own pixel count and enlarged with a faint pixel grid.

    python3 scripts/blender/rooms/living_art.py FONT_DIR OUT_DIR     FONT_DIR holds IBM Plex as PlexSans-400.ttf ...

Flight codes, distances, the chess game and the chat are invented samples; the three-letter codes belong to no airline.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONTS, OUT = Path(sys.argv[1]), Path(sys.argv[2])
SS = 4  # drawing is supersampled, then brought down to real pixels


def ft(size, weight=500, mono=False):
    return ImageFont.truetype(str(FONTS / f"Plex{'Mono' if mono else 'Sans'}-{weight}.ttf"), round(size * SS))


class Page:
    def __init__(self, w, h, bg):
        self.w, self.h = w, h
        self.im = Image.new("RGB", (w * SS, h * SS), bg)
        self.d = ImageDraw.Draw(self.im)

    def s(self, *a):
        return [v * SS for v in a]

    def text(self, x, y, t, size, fill, weight=500, anchor="la", mono=False):
        self.d.text((x * SS, y * SS), t, font=ft(size, weight, mono), fill=fill, anchor=anchor)

    def ring(self, x, y, r, col, w=1.0):
        self.d.ellipse(self.s(x - r, y - r, x + r, y + r), outline=col, width=round(w * SS))

    def dot(self, x, y, r, col):
        self.d.ellipse(self.s(x - r, y - r, x + r, y + r), fill=col)

    def line(self, pts, col, w=1.0):
        self.d.line([v * SS for p in pts for v in p], fill=col, width=round(w * SS), joint="curve")

    def poly(self, pts, col):
        self.d.polygon([(x * SS, y * SS) for x, y in pts], fill=col)

    def box(self, x0, y0, x1, y1, col, r=0.0):
        self.d.rounded_rectangle(self.s(x0, y0, x1, y1), r * SS, fill=col)

    def save(self, name, up, grid=0.10):
        real = self.im.resize((self.w, self.h), Image.LANCZOS)
        big = np.asarray(real.resize((self.w * up, self.h * up), Image.NEAREST), np.float32)
        soft = np.asarray(real.resize((self.w * up, self.h * up), Image.BICUBIC), np.float32)
        a = big * .55 + soft * .45
        if grid and up >= 4:
            a[:, ::up] *= 1 - grid
            a[::up, :] *= 1 - grid
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(OUT / f"{name}.png")


def plane(p, x, y, head, s, col):
    """A small airliner seen from above, nose along `head` (degrees clockwise from north)."""
    half = [(0, -6.2), (.9, -4.6), (.9, -1.6), (6.0, 2.0), (6.0, 3.2), (.9, 1.6), (.7, 4.2), (2.4, 5.6), (2.4, 6.5), (0, 5.8)]
    pts = half + [(-a, b) for a, b in reversed(half)]
    c, q = math.cos(math.radians(head)), math.sin(math.radians(head))
    p.poly([(x + s * (a * c - b * q), y + s * (a * q + b * c)) for a, b in pts], col)


def radar():
    p = Page(320, 240, "#03100c")
    cx, cy, R = 104, 124, 92
    for i in range(70):  # sweep fading behind the hand
        a = -90 + 38 - i
        v = (1 - i / 70) ** 2
        p.d.pieslice(p.s(cx - R, cy - R, cx + R, cy + R), a - 1.4, a + .2, fill=(int(3 + 6 * v), int(16 + 74 * v), int(12 + 44 * v)))
    for r in (R / 3, 2 * R / 3):  # 10, 20 and 30 km
        p.ring(cx, cy, r, "#1b5a41")
    p.ring(cx, cy, R, "#2f9a6c", 1.6)
    p.line([(cx - R, cy), (cx + R, cy)], "#174a37")
    p.line([(cx, cy - R), (cx, cy + R)], "#174a37")
    a = math.radians(-90 + 38)
    p.line([(cx, cy), (cx + R * math.cos(a), cy + R * math.sin(a))], "#7dffbd", 1.8)
    p.dot(cx, cy, 2.6, "#eafff3")
    for t, x, y in (("N", cx, cy - R + 9), ("S", cx, cy + R - 9), ("E", cx + R - 9, cy), ("W", cx - R + 9, cy)):
        p.box(x - 6, y - 7, x + 6, y + 7, "#04140f")
        p.text(x, y, t, 11, "#7fcfa8", 600, "mm")
    p.text(12, 9, "OVERHEAD", 13, "#c9f5df", 700)
    p.text(308, 9, "18:42", 13, "#c9f5df", 600, "ra")
    rows = [("QZW 418", "11 km", "9,750 m", 27, 20, 62, "#ffd34d"), ("ZQK 1156", "19 km", "6,100 m", 18, -55, 205, "#ff9d6b"), ("XQV 207", "23 km", "11,300 m", -61, -35, 118, "#7fe7ff")]
    for i, (code, dist, alt, dx, dy, head, col) in enumerate(rows):
        plane(p, cx + dx, cy + dy, head, 1.25, col)
        y = 40 + i * 63
        p.box(208, y, 312, y + 56, "#0a2219", 5)
        p.box(208, y + 5, 211, y + 51, col, 1.5)
        p.text(218, y + 5, code, 17, "#f3fff8", 700)
        p.text(218, y + 25, dist, 13, col, 600)
        p.text(218, y + 39, alt, 11.5, "#9cc8b3", 500)
    p.save("plane-radar", 8)


# Pieces as outlines on a 45-unit square, drawn for this scene
def piece(p, kind, x, y, s, white):
    fill, edge = ("#fbf7ee", "#2b241d") if white else ("#1d1a18", "#e9dfcd")
    big = Image.new("L", (int(45 * 16), int(45 * 16)), 0)
    d = ImageDraw.Draw(big)
    k = 16
    P = lambda pts: d.polygon([(a * k, b * k) for a, b in pts], fill=255)
    E = lambda cx, cy, r, ry=None: d.ellipse([(cx - r) * k, (cy - (ry or r)) * k, (cx + r) * k, (cy + (ry or r)) * k], fill=255)
    B = lambda x0, y0, x1, y1, r=1.0: d.rounded_rectangle([x0 * k, y0 * k, x1 * k, y1 * k], r * k, fill=255)
    base = lambda: (B(9.5, 35.5, 35.5, 40, 1.6), B(12, 32.2, 33, 36.5, 1.2))
    if kind == "p":
        E(22.5, 13.5, 5.6)
        B(16, 18, 29, 21, 1.4)
        P([(19.6, 20), (25.4, 20), (30.5, 33), (14.5, 33)])
        B(11, 32.5, 34, 39.5, 2)
    elif kind == "r":
        base()
        P([(15, 33), (16.4, 17), (28.6, 17), (30, 33)])
        B(12, 12.5, 33, 18, .8)
        for a in (12, 20, 28):
            B(a, 7.5, a + 5, 14, .6)
    elif kind == "b":
        base()
        P([(17, 33), (19, 26), (26, 26), (28, 33)])
        E(22.5, 19, 7.2, 9)
        E(22.5, 8, 2.6)
        B(15, 25, 30, 28, 1.2)
        d.line([(22.5 * k, 19 * k), (27 * k, 12 * k)], fill=0, width=int(1.6 * k))
    elif kind == "n":
        base()
        P([(14, 33), (15.5, 27), (21, 22), (20.5, 20), (13.5, 24.6), (9.6, 22.6), (9.3, 19), (15.2, 10.5), (16, 5.5), (19.6, 8.6), (25, 9), (31.5, 15.5), (33.5, 25), (32, 33)])
        d.ellipse([16.6 * k, 12.4 * k, 18.8 * k, 14.6 * k], fill=0)
    elif kind == "q":
        base()
        P([(13, 33), (7.5, 14.5), (14.5, 23), (15, 11), (20.4, 22), (22.5, 9.5), (24.6, 22), (30, 11), (30.5, 23), (37.5, 14.5), (32, 33)])
        for a, b in ((7.5, 12.8), (15, 9.4), (22.5, 7.8), (30, 9.4), (37.5, 12.8)):
            E(a, b, 2.3)
    elif kind == "k":
        base()
        P([(14, 33), (9, 24), (9.5, 18.5), (14, 16), (19, 17.5), (22.5, 22), (26, 17.5), (31, 16), (35.5, 18.5), (36, 24), (31, 33)])
        P([(19.5, 21), (22.5, 13), (25.5, 21)])
        B(21.3, 4.5, 23.7, 15, .4)
        B(18.6, 7, 26.4, 9.4, .4)
    n = int(s * SS)
    m = big.resize((n, n), Image.LANCZOS)
    from PIL import ImageFilter
    w = max(3, int(s * SS * .045) * 2 + 1)
    o = m.filter(ImageFilter.MaxFilter(w))
    at = (int(x * SS), int(y * SS))
    p.im.paste(Image.new("RGB", (n, n), edge), at, o)
    p.im.paste(Image.new("RGB", (n, n), fill), at, m)


def chess():
    # Italian Game after 1 e4 e5 2 Nf3 Nc6 3 Bc4 Bc5 4 c3 Nf6 5 d3 d6 6 O-O O-O: White to move, last move castling
    fen = "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1"
    p = Page(320, 240, "#1c1815")
    q, x0, y0 = 28, 8, 8
    p.box(x0 - 3, y0 - 3, x0 + 8 * q + 3, y0 + 8 * q + 3, "#4a3524", 2)
    for r in range(8):
        for f in range(8):
            c = "#ead9b8" if (r + f) % 2 == 0 else "#a9764a"
            if (f, r) in ((4, 0), (6, 0)):
                c = "#e3cc62" if (r + f) % 2 == 0 else "#c6a63c"
            p.box(x0 + f * q, y0 + r * q, x0 + (f + 1) * q - .01, y0 + (r + 1) * q - .01, c)
    for r, row in enumerate(fen.split("/")):
        f = 0
        for ch in row:
            if ch.isdigit():
                f += int(ch)
                continue
            piece(p, ch.lower(), x0 + f * q + 1, y0 + r * q + .6, q - 2, ch.isupper())
            f += 1
    x = 243
    p.text(x, 9, "BLACK", 11, "#a89a89", 600)
    p.text(x, 21, "08:14", 23, "#cbbfb0", 500)
    for i, (n, a, b) in enumerate((("4", "c3", "Nf6"), ("5", "d3", "d6"), ("6", "O-O", "O-O"))):
        y = 58 + i * 24
        p.text(x, y, n, 12, "#85786a", 500)
        p.text(x + 13, y, a, 13.5, "#f5ece0", 600)
        p.text(x + 43, y, b, 13.5, "#f5ece0", 600)
    p.box(x, 144, 312, 172, "#e3b34a", 5)
    p.text((x + 312) / 2, 158, "Your turn", 12.5, "#241a0c", 700, "mm")
    p.text(x, 186, "WHITE", 11, "#a89a89", 600)
    p.text(x, 198, "07:52", 23, "#ffffff", 600)
    p.box(x, 228, 312, 231, "#e3b34a", 1.5)
    p.save("touchscreen-chess", 8)


def mic(p, cx, cy, s, col, w):
    p.box(cx - 5 * s, cy - 13 * s, cx + 5 * s, cy + 3 * s, col, 5 * s)
    p.d.arc(p.s(cx - 9 * s, cy - 11 * s, cx + 9 * s, cy + 7.5 * s), 5, 175, fill=col, width=round(w * SS))
    p.line([(cx, cy + 7 * s), (cx, cy + 12 * s)], col, w)
    p.line([(cx - 5 * s, cy + 12.4 * s), (cx + 5 * s, cy + 12.4 * s)], col, w)


def muse():
    p = Page(480, 800, "#f6f1e8")
    p.text(28, 24, "9:12", 25, "#3a332b", 600)
    p.d.rounded_rectangle(p.s(414, 29, 446, 45), 4 * SS, outline="#3a332b", width=2 * SS)
    p.box(418, 33, 437, 41, "#3a332b", 1.5)
    p.box(447.5, 34, 450.5, 40, "#3a332b", 1)
    p.text(240, 96, "Muse", 40, "#241e18", 700, "mm")
    p.line([(28, 134), (452, 134)], "#dcd2c2", 1.5)
    p.box(150, 176, 452, 246, "#e2673a", 26)
    p.text(301, 210, "What's on today?", 31, "#ffffff", 500, "mm")
    p.box(28, 280, 420, 480, "#ffffff", 26)
    for i, t in enumerate(("Dentist at 3:00.", "Rain after 4, so", "take the umbrella.")):
        p.text(54, 302 + i * 51, t, 37, "#241e18", 500)
    p.dot(240, 646, 75, "#f4d9c9")
    p.dot(240, 646, 60, "#e2673a")
    mic(p, 240, 646, 2.3, "#ffffff", 5)
    p.text(240, 752, "Tap to talk", 26, "#7b6f60", 500, "mm")
    p.save("pocket-muse-phone", 4, 0)


def stick():
    p = Page(135, 240, "#0b0d12")
    p.dot(67.5, 92, 47, "#123a5c")
    p.dot(67.5, 92, 37, "#1f8fe0")
    mic(p, 67.5, 92.5, 1.45, "#ffffff", 3)
    p.text(67.5, 174, "Hold", 27, "#ffffff", 600, "mm")
    p.text(67.5, 203, "to talk", 27, "#ffffff", 600, "mm")
    p.save("push-to-talk-remote", 10)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    radar(), chess(), muse(), stick()
