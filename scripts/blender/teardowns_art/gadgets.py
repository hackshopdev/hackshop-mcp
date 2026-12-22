#!/usr/bin/env python3
"""Draws the printed art (icons, legends, silkscreen, labels) for scripts/blender/teardowns/gadgets.py.

    python3 scripts/blender/teardowns_art/gadgets.py <paint folder>

Writes <paint folder>/<slug>/*.png. Everything is drawn here from plain shapes and system fonts; no brand logos.
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(sys.argv[1])
F = "/System/Library/Fonts/"
BOLD = [(F + "Helvetica.ttc", 1), (F + "Supplemental/Arial Bold.ttf", 0)]
REG = [(F + "Helvetica.ttc", 0), (F + "Supplemental/Arial.ttf", 0)]
ROUND = [(F + "Supplemental/Arial Rounded Bold.ttf", 0)] + BOLD
MONO = [(F + "Supplemental/Courier New Bold.ttf", 0)] + BOLD
ITALIC = [(F + "Supplemental/Times New Roman Bold Italic.ttf", 0)] + BOLD


def font(kind, size):
    for path, idx in kind:
        try:
            return ImageFont.truetype(path, max(4, int(size)), index=idx)
        except OSError:
            continue
    return ImageFont.load_default()


class Art:
    """A canvas in millimetres, origin in the middle, y up."""

    def __init__(self, w, h, px, bg=(0, 0, 0, 0)):
        self.w, self.h, self.px = w, h, px
        self.im = Image.new("RGBA", (round(w * px), round(h * px)), bg)
        self.d = ImageDraw.Draw(self.im)

    def p(self, x, y):
        return ((x + self.w / 2) * self.px, (self.h / 2 - y) * self.px)

    def line(self, pts, w, c):
        q = [self.p(*a) for a in pts]
        self.d.line(q, fill=c, width=max(1, round(w * self.px)), joint="curve")
        r = w * self.px / 2
        for x, y in (q[0], q[-1]):
            self.d.ellipse((x - r, y - r, x + r, y + r), fill=c)

    def ring(self, x, y, r, w, c, a0=0, a1=360):
        cx, cy = self.p(x, y)
        R = (r + w / 2) * self.px
        self.d.arc((cx - R, cy - R, cx + R, cy + R), a0, a1, fill=c, width=max(1, round(w * self.px)))

    def dot(self, x, y, r, c):
        cx, cy = self.p(x, y)
        R = r * self.px
        self.d.ellipse((cx - R, cy - R, cx + R, cy + R), fill=c)

    def box(self, x, y, w, h, c=None, r=0.0, out=None, ow=0.0):
        a, b = self.p(x - w / 2, y + h / 2), self.p(x + w / 2, y - h / 2)
        self.d.rounded_rectangle((*a, *b), radius=r * self.px, fill=c, outline=out, width=round(ow * self.px) or 1)

    def poly(self, pts, c):
        self.d.polygon([self.p(*a) for a in pts], fill=c)

    def text(self, x, y, s, size, c, kind=BOLD, anchor="mm", rot=0, sp=0.0):
        f = font(kind, size * self.px)
        if rot or sp:
            wid = sum(f.getlength(ch) + sp * self.px for ch in s) if sp else f.getlength(s)
            t = Image.new("RGBA", (int(wid + size * self.px), int(size * self.px * 1.6)), (0, 0, 0, 0))
            dd = ImageDraw.Draw(t)
            if sp:
                xx = size * self.px / 2
                for ch in s:
                    dd.text((xx, t.height / 2), ch, font=f, fill=c, anchor="lm")
                    xx += f.getlength(ch) + sp * self.px
            else:
                dd.text((t.width / 2, t.height / 2), s, font=f, fill=c, anchor="mm")
            t = t.rotate(rot, expand=True, resample=Image.BICUBIC)
            cx, cy = self.p(x, y)
            self.im.alpha_composite(t, (max(0, int(cx - t.width / 2)), max(0, int(cy - t.height / 2))))
            self.d = ImageDraw.Draw(self.im)
        else:
            self.d.text(self.p(x, y), s, font=f, fill=c, anchor=anchor)

    def save(self, slug, name):
        (OUT / slug).mkdir(parents=True, exist_ok=True)
        # keep the ink colour under transparent pixels, so edges do not pick up a dark fringe
        self.im.save(OUT / slug / name, optimize=True)


# ---------------------------------------------------------------- small pictograms
def power(a, x, y, r, w, c):
    a.ring(x, y, r, w, c, -55, 235)
    a.line([(x, y + r * 1.15), (x, y + r * 0.15)], w, c)


def network(a, x, y, s, w, c):
    for dx, dy in ((0, 0.62), (-0.62, -0.55), (0.62, -0.55)):
        a.box(x + dx * s, y + dy * s, 0.62 * s, 0.62 * s, None, 0.05 * s, c, w)
    a.line([(x, y + 0.3 * s), (x, y + 0.02 * s)], w, c)
    a.line([(x - 0.62 * s, y - 0.2 * s), (x - 0.62 * s, y + 0.02 * s), (x + 0.62 * s, y + 0.02 * s),
            (x + 0.62 * s, y - 0.2 * s)], w, c)


def globe(a, x, y, r, w, c):
    a.ring(x, y, r, w, c)
    cx, cy = a.p(x, y)
    R = r * a.px
    a.d.ellipse((cx - R * 0.45, cy - R, cx + R * 0.45, cy + R), outline=c, width=max(1, round(w * a.px)))
    a.line([(x - r, y), (x + r, y)], w, c)
    for k in (-0.5, 0.5):
        a.line([(x - r * 0.85, y + r * k), (x + r * 0.85, y + r * k)], w, c)


def radio(a, x, y, s, w, c):
    a.dot(x, y, 0.16 * s, c)
    a.line([(x, y), (x, y - 0.8 * s)], w, c)
    for r in (0.45, 0.8):
        a.ring(x, y, r * s, w, c, -48, 48)
        a.ring(x, y, r * s, w, c, 132, 228)


# ---------------------------------------------------------------- 1. Hue bridge
def hue():
    g = (150, 152, 152, 255)
    a = Art(44, 8, 60)
    a.ring(-15, 0, 1.9, 0.22, g)
    a.line([(-15, 1.0), (-15, -0.9)], 0.24, g)
    network(a, 0, 0, 2.0, 0.22, g)
    globe(a, 15, 0, 1.9, 0.2, g)
    a.save("hue-bridge-v2-local-api", "icons.png")


# ---------------------------------------------------------------- 2. Nunchuk
def nunchuk():
    for ch in "CZ":
        a = Art(6, 6, 80)
        a.text(0, 0, ch, 4.6, (150, 151, 150, 255), REG)
        a.save("wii-nunchuk-i2c-capture", f"{ch.lower()}.png")


# ---------------------------------------------------------------- 3. Rainy 75
def rainy_keys():
    """(label, x, y, width) of every key in units, ANSI layout read off the maker's pictures."""
    k = [("Esc", 0, 0, 1)]
    for i in range(12):
        k.append((f"F{i + 1}", 1.25 + i + 0.25 * (i // 4), 0, 1))
    k += [("Delete", 14.25, 0, 1), ("Home", 15.25, 0, 1)]
    x = 0
    for s in ("~`", "!1", "@2", "#3", "$4", "%5", "^6", "&7", "*8", "(9", ")0", "_-", "+="):
        k.append((s, x, 1.25, 1))
        x += 1
    k += [("Backspace", 13, 1.25, 2), ("End", 15.25, 1.25, 1), ("Tab", 0, 2.25, 1.5)]
    x = 1.5
    for s in ("Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "{[", "}]"):
        k.append((s, x, 2.25, 1))
        x += 1
    k += [("|\\", 13.5, 2.25, 1.5), ("PgUp", 15.25, 2.25, 1), ("Caps Lock", 0, 3.25, 1.75)]
    x = 1.75
    for s in ("A", "S", "D", "F", "G", "H", "J", "K", "L", ":;", "\"'"):
        k.append((s, x, 3.25, 1))
        x += 1
    k += [("Enter", 12.75, 3.25, 2.25), ("PgDn", 15.25, 3.25, 1), ("Shift", 0, 4.25, 2.25)]
    x = 2.25
    for s in ("Z", "X", "C", "V", "B", "N", "M", "<,", ">.", "?/"):
        k.append((s, x, 4.25, 1))
        x += 1
    k += [("Shift", 12.25, 4.25, 1.75), ("up", 14.25, 4.25, 1),
          ("Ctrl", 0, 5.25, 1.25), ("Win", 1.25, 5.25, 1.25), ("Alt", 2.5, 5.25, 1.25), ("", 3.75, 5.25, 6.25),
          ("Fn", 10, 5.25, 1.25), ("Ctrl", 11.25, 5.25, 1.25), ("left", 13.25, 5.25, 1), ("down", 14.25, 5.25, 1),
          ("right", 15.25, 5.25, 1)]
    return k


def rainy():
    U, px = 19.05, 13
    W, H = 16.25 * U, 6.25 * U
    white, ink = (218, 218, 216, 255), (28, 29, 31, 255)
    a = Art(W, H, px, white)

    def arrow(x, y, s, d, c):
        dx, dy = {"up": (0, 1), "down": (0, -1), "left": (-1, 0), "right": (1, 0)}[d]
        a.line([(x - dx * s, y - dy * s), (x + dx * s, y + dy * s)], 0.42, c)
        for q in (-1, 1):
            a.line([(x + dx * s, y + dy * s), (x + dx * s * 0.25 + q * dy * s * 0.7, y + dy * s * 0.25 + q * dx * s * 0.7)],
                   0.42, c)

    for s, kx, ky, w in rainy_keys():
        x0, y0 = kx * U - W / 2, H / 2 - ky * U
        cx, cy = x0 + w * U / 2, y0 - U / 2
        c = ink
        if s in ("Esc", "Enter", ""):
            a.box(cx, cy, w * U, U, (30, 31, 33, 255))
            c = (238, 238, 236, 255)
        lx, ty = x0 + 4.3, y0 - 4.0          # left and upper edge of the keycap's top face
        if s in ("up", "down", "left", "right"):
            arrow(lx + 2.6, ty - 3.4, 1.9, s, c)
        elif s == "Shift":
            t = lx + 1.4
            a.line([(t - 1.2, ty - 3.0), (t, ty - 1.6), (t + 1.2, ty - 3.0), (t + 0.55, ty - 3.0), (t + 0.55, ty - 4.3),
                    (t - 0.55, ty - 4.3), (t - 0.55, ty - 3.0), (t - 1.2, ty - 3.0)], 0.26, c)
            a.text(lx + 3.4, ty - 3.0, s, 2.75, c, ROUND, "lm")
        elif s == "Enter":
            a.line([(lx + 4.2, ty - 1.9), (lx + 4.2, ty - 3.2), (lx + 0.4, ty - 3.2)], 0.34, c)
            a.line([(lx + 1.4, ty - 2.4), (lx + 0.4, ty - 3.2), (lx + 1.4, ty - 4.0)], 0.34, c)
            a.text(lx + 5.4, ty - 3.0, s, 2.75, c, ROUND, "lm")
        elif s == "Backspace":
            arrow(lx + 1.6, ty - 3.0, 1.3, "left", c)
            a.text(lx + 3.6, ty - 3.0, s, 2.55, c, ROUND, "lm")
        elif s == "Tab":
            a.line([(lx + 0.1, ty - 0.5), (lx + 0.1, ty - 1.9)], 0.32, c)
            arrow(lx + 2.0, ty - 1.2, 1.5, "left", c)
            a.text(lx, ty - 3.9, s, 2.6, c, ROUND, "lm")
            arrow(lx + 1.7, ty - 6.5, 1.5, "right", c)
            a.line([(lx + 3.5, ty - 5.8), (lx + 3.5, ty - 7.2)], 0.32, c)
        elif len(s) == 1:
            a.text(lx - 0.2, ty - 2.9, s, 5.3, c, ROUND, "lm")
        elif len(s) == 2 and not s[1:].isdigit() and s not in ("Fn",) or (len(s) == 2 and s[0] in "!@#$%^&*()"):
            a.text(lx, ty - 2.2, s[0], 3.7, c, ROUND, "lm")
            a.text(lx, ty - 6.6, s[1], 3.7, c, ROUND, "lm")
        elif s:
            a.text(lx - 0.1, ty - 2.6, s, 2.6 if len(s) > 3 else 2.8, c, ROUND, "lm")
    a.im.convert("RGB").save(ensure("rainy75-pro-zmk") / "keys.png", optimize=True)

    b = Art(13, 11, 80)
    g = (70, 74, 78, 255)
    for x, y, r, a0, a1 in ((-2.4, 0.4, 1.8, 95, 265), (0.0, 1.9, 2.5, 185, 330), (2.9, 0.5, 1.7, -90, 80)):
        b.ring(x, y, r, 0.45, g, a0, a1)
    b.line([(-2.4, -1.4), (2.9, -1.2)], 0.45, g)
    for i in range(3):
        b.line([(-1.6 + i * 1.8, -2.6), (-2.1 + i * 1.8, -3.8)], 0.55, g)
    b.save("rainy75-pro-zmk", "cloud.png")


def ensure(slug):
    (OUT / slug).mkdir(parents=True, exist_ok=True)
    return OUT / slug


# ---------------------------------------------------------------- 5. Siri Remote
def siri():
    c = (232, 232, 230, 255)
    n = "siri-remote-a1962-linux-events"

    def art():
        return Art(12, 12, 90)
    a = art()
    a.text(0, 0, "MENU", 2.45, c, BOLD, sp=0.08)
    a.save(n, "menu.png")
    a = art()
    a.box(0, 0.4, 5.0, 3.3, None, 0.35, c, 0.34)
    a.line([(-1.2, -2.0), (1.2, -2.0)], 0.34, c)
    a.save(n, "tv.png")
    a = art()
    a.box(0, 0.75, 1.6, 3.2, c, 0.8)
    a.ring(0, 0.45, 1.6, 0.34, c, 0, 180)
    a.line([(0, -1.2), (0, -2.1)], 0.34, c)
    a.line([(-0.9, -2.15), (0.9, -2.15)], 0.34, c)
    a.save(n, "mic.png")
    a = art()
    a.poly([(-2.3, 1.15), (-2.3, -1.15), (-0.1, 0)], c)
    for x in (0.9, 2.0):
        a.box(x, 0, 0.55, 2.3, c)
    a.save(n, "play.png")
    a = art()
    a.line([(-1.35, 0), (1.35, 0)], 0.36, c)
    a.save(n, "minus.png")
    a.line([(0, 1.35), (0, -1.35)], 0.36, c)
    a.save(n, "plus.png")


# ---------------------------------------------------------------- 6. Tapo P110
def tapo():
    g = (120, 123, 126, 255)
    n = "tapo-p110-local-protocol"
    a = Art(50, 50, 44)
    s, r = "MAX 3680W - MAX 16A", 22.7
    f = font(REG, 2.15 * a.px)
    total = sum(f.getlength(ch) for ch in s) / a.px + 0.12 * len(s)
    ang = -math.pi / 2 - total / r / 2
    for ch in s:
        w = f.getlength(ch) / a.px + 0.12
        ang += w / r / 2
        a.text(r * math.cos(ang), r * math.sin(ang), ch, 2.15, g, REG, rot=math.degrees(ang) + 90)
        ang += w / r / 2
    a.save(n, "rating.png")
    a = Art(12, 12, 80)
    power(a, 0, 0, 1.9, 0.3, (170, 173, 176, 255))
    a.save(n, "power.png")
    a = Art(8, 8, 80)
    g2 = (188, 190, 192, 255)
    a.ring(0, 0, 2.6, 0.16, g2)
    a.line([(0, 1.8), (0, 0.1)], 0.16, g2)
    for i, w in enumerate((1.6, 1.05, 0.5)):
        a.line([(-w, 0.1 - i * 0.55), (w, 0.1 - i * 0.55)], 0.16, g2)
    a.save(n, "earth.png")


# ---------------------------------------------------------------- 7. Sengled hub
def sengled():
    n = "sengled-z01-z02-hub-reclaim"
    c = (246, 252, 255, 255)
    for name, fn in (("power", lambda a: power(a, 0, -0.1, 1.05, 0.2, c)), ("radio", lambda a: radio(a, 0, 0.35, 1.5, 0.19, c)),
                     ("net", lambda a: network(a, 0, 0, 1.25, 0.17, c))):
        a = Art(6, 6, 100)
        fn(a)
        a.save(n, f"{name}.png")
    a = Art(12, 4, 100)
    a.text(0, 0, "DC IN", 1.9, (140, 142, 143, 255), REG, sp=0.12)
    a.save(n, "dcin.png")


# ---------------------------------------------------------------- 8. Orbit B-hyve
def orbit():
    n = "orbit-bhyve-local-ble"
    g, y = (158, 166, 170, 255), (240, 190, 30, 255)

    def hexa(a, x, yy, r, w, c):
        pts = [(x + r * math.cos(math.radians(60 * i)), yy + r * math.sin(math.radians(60 * i))) for i in range(7)]
        a.line(pts, w, c)
    a = Art(30, 74, 36)
    # honeycomb line work of the end panel: whole cell above, two open cells round it
    hexa(a, 0, 17, 6.6, 0.55, g)
    for sx in (-1, 1):
        a.line([(sx * 13, 13.2), (sx * 9.8, 13.2), (sx * 6.2, 5.8), (sx * 9.8, -1.2), (sx * 13, -1.2)], 0.55, g)
    a.line([(-6.2, 5.8), (6.2, 5.8)], 0.55, g)
    a.save(n, "panel-top.png")
    a = Art(30, 24, 36)
    for sx in (-1, 1):
        a.line([(sx * 13, 9.5), (sx * 9.6, 9.5), (sx * 5.4, 1.5), (sx * 9.6, -7.0), (sx * 13, -7.0)], 0.55, g)
    a.line([(-5.4, 1.5), (5.4, 1.5)], 0.55, g)
    a.save(n, "panel-mid.png")
    a = Art(9, 9, 80)
    power(a, 0, 0, 2.2, 0.55, (0, 0, 0, 255))
    a.save(n, "keymark.png")
    a = Art(24, 5, 50)
    a.text(0, 0, "GEN 2", 3.0, y, BOLD, sp=0.12)
    a.save(n, "gen2.png")
    a = Art(24, 5, 50)
    a.text(0, 0, "ON/OFF", 2.7, (196, 202, 205, 255), REG, sp=0.1)
    a.save(n, "onoff.png")


# ---------------------------------------------------------------- 9. MAX3232 board
def max3232():
    n = "max3232e-rea-uart-capture"
    W, H = 30.6, 29.6
    a = Art(W, H, 90, (11, 62, 150, 255))
    tr, pad, silk, via = (24, 88, 186, 255), (196, 198, 196, 255), (238, 241, 243, 255), (7, 42, 105, 255)
    b = -H / 2
    chip_y = b + 11.6
    # copper: fan-out from the chip to header, capacitors and connector (45-degree routing)
    for i in range(8):
        x = -4.445 + i * 1.27
        tgt = (i - 3.5) * 2.75
        a.line([(x, chip_y + 2.7), (x, chip_y + 4.0), (tgt * 0.55, chip_y + 5.4), (tgt, chip_y + 6.2), (tgt, chip_y + 9)], 0.26, tr)
        yb = chip_y - 3.6 - (i % 4) * 0.55
        a.line([(x, chip_y - 2.7), (x, yb + 0.5), (x + 0.5 * (1 if i > 3 else -1), yb), (tgt * 0.9, yb),
                (tgt * 0.9, b + 4.0)], 0.26, tr)
    for i in range(4):
        x = -3.81 + 2.54 * i
        a.line([(x, b + 1.7), (x, b + 4.6), (x + (i - 1.5) * 2.2, b + 6.2)], 0.4, tr)
    for y in (15.4, 12.4, 9.4, 6.4):
        a.line([(6.1, b + y), (4.7, b + y - 0.6)], 0.3, tr)
        a.line([(-6.1, b + y), (-4.9, b + y - 0.4)], 0.3, tr)
    for x, y in ((-5.4, 15.5), (-3.7, 16.6), (3.4, 16.9), (5.2, 9.0), (-5.3, 8.1), (0.9, 6.3), (-9.6, 5.4), (9.0, 3.6), (2.0, 17.4)):
        a.dot(x, b + y, 0.42, pad)
        a.dot(x, b + y, 0.2, via)
    # pads
    for i in range(8):
        for s in (-1, 1):
            a.box(-4.445 + i * 1.27, chip_y + s * 2.75, 0.62, 1.7, pad)
    parts = [("C3", 8.2, 15.4), ("C4", 8.2, 12.4), ("C2", 8.2, 9.4), ("C1", 8.2, 6.4), ("CP", -8.2, 15.4), ("R1", -8.2, 12.4),
             ("D1", -8.2, 9.4)]
    for s, x, y in parts:
        yy = b + y
        for q in (-1, 1):
            a.box(x + q * 1.0, yy, 1.15, 1.5, pad)
            a.line([(x + q * 0.9, yy + 1.1), (x + q * 1.95, yy + 1.1), (x + q * 1.95, yy - 1.1), (x + q * 0.9, yy - 1.1)], 0.17, silk)
        a.text(x + (3.55 if x > 0 else -3.55), yy, s, 1.95, silk, MONO)
    # connector and chip outline, header names
    a.line([(-15.0, b + 17.6), (-6.0, b + 17.6)], 0.2, silk)
    a.line([(6.0, b + 17.6), (15.0, b + 17.6)], 0.2, silk)
    a.dot(-6.0, chip_y - 2.9, 0.26, silk)
    for i, s in enumerate(("GND", "RXD", "TXD", "VCC")):
        a.text(-3.81 + 2.54 * i, b + 4.75, s, 1.75, silk, MONO, rot=90)
        a.dot(-3.81 + 2.54 * i, b + 1.7, 0.85, pad)
    a.line([(-5.3, b + 3.05), (5.3, b + 3.05)], 0.17, silk)
    for sx in (-1, 1):
        a.dot(sx * 12.4, b + 2.9, 2.25, silk)
        a.dot(sx * 12.4, b + 2.9, 1.95, (11, 62, 150, 255))
    a.im.convert("RGB").save(ensure(n) / "pcb.png", optimize=True)
    c = Art(9.6, 3.6, 180)
    ink = (172, 172, 168, 255)
    c.text(0.4, 0.72, "MAX3232E", 1.12, ink, REG, sp=0.05)
    c.text(0.4, -0.72, "ESE+  2413", 1.0, ink, REG, sp=0.04)
    c.save(n, "chip.png")
    r = Art(1.4, 1.2, 300)
    r.text(0, 0, "102", 0.66, (236, 236, 232, 255), BOLD)
    r.save(n, "r102.png")


# ---------------------------------------------------------------- 10. Logic analyser bench
def analyser():
    n = "rea-saved-hardware-analysis"
    ink = (24, 25, 27, 255)
    a = Art(48.6, 22.6, 50, (240, 241, 240, 255))
    a.text(-13.6, 2.6, "Logic Analyzer", 2.9, ink, ITALIC)
    a.text(-13.6, -2.4, "24MHz 8CH", 2.7, ink, REG)
    a.box(7.4, 0, 6.4, 18.0, None, 0.0, ink, 0.2)
    a.box(7.4, 0, 4.9, 15.4, None, 0.0, ink, 0.2)
    a.box(4.6, 0, 1.0, 3.4, (240, 241, 240, 255))
    left, right = ("CH1", "CH3", "CH5", "CH7", "CLK"), ("CH2", "CH4", "CH6", "CH8", "GND")
    for i in range(5):
        y = 6.0 - 3.0 * i
        for s in (-1, 1):
            a.box(7.4 + s * 1.05, y, 0.95, 0.95, None, 0.0, ink, 0.16)
        a.text(3.6, y, left[i], 1.95, ink, REG, "rm")
        a.text(11.2, y, right[i], 1.95, ink, REG, "lm")
    a.text(19.6, 8.0, "PWR", 1.8, ink, REG)
    a.text(19.6, -8.0, "CH1", 1.8, ink, REG)
    a.im.convert("RGB").save(ensure(n) / "label.png", optimize=True)

    W, H = 66, 48
    base, tr, pad, silk = (16, 74, 48, 255), (28, 104, 68, 255), (206, 184, 118, 255), (232, 236, 232, 255)
    a = Art(W, H, 60, base)
    for i in range(14):                         # bus lines out of the socket pins, 45-degree corners
        x = -16.51 + 2.54 * i
        k = (i - 6.5)
        a.line([(x, 7.62), (x, 10.5 + abs(k) * 0.35), (x + k * 0.55, 12.6 + abs(k) * 0.35), (x + k * 0.55, 19)], 0.3, tr)
        a.line([(x, -7.62), (x, -10.2 - abs(k) * 0.3), (x + k * 0.5, -12.2 - abs(k) * 0.3), (x + k * 0.5, -18.6)], 0.3, tr)
    for i in range(5):                          # tidy parallel runs down both sides
        for s in (-1, 1):
            x = s * (28.6 - i * 0.75)
            a.line([(x, 15.5 - i * 0.6), (x, -13.5 + i * 0.6), (x - s * (2.4 - i * 0.2), -15.9 + i * 0.8), (s * 19.5, -15.9 + i * 0.8)], 0.28, tr)
            if i % 2 == 0:
                a.dot(x, 15.5 - i * 0.6, 0.4, pad)
    for i in range(14):
        for s in (-1, 1):
            a.dot(-16.51 + 2.54 * i, s * 7.62, 0.95, pad)
    a.box(0, 0, 37.5, 13.0, None, 0.2, silk, 0.22)
    a.text(-24.2, 0.4, "U1", 2.4, silk, MONO)
    for i in range(14):
        a.dot(-16.51 + 2.54 * i, -20.6, 0.95, pad)
    a.box(0, -20.6, 36.2, 3.0, None, 0.0, silk, 0.18)
    a.text(-21.0, -20.6, "J1", 2.0, silk, MONO)
    for i, s in enumerate(("A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "D0", "D1", "D2", "D3", "GND", "VCC")):
        a.text(-16.51 + 2.54 * i, -17.4, s, 1.25, silk, REG, rot=90)
    for x, y, s in ((-24.8, 8.2, "C1"), (-24.8, 11.8, "C2"), (24.6, 9.6, "R1"), (24.6, 6.2, "R2"), (24.6, 2.8, "R3")):
        for q in (-1, 1):
            a.box(x + q * 1.0, y, 1.2, 1.5, pad)
        a.box(x, y, 4.6, 2.4, None, 0.0, silk, 0.16)
        a.text(x + (4.2 if x > 0 else -4.2), y, s, 1.6, silk, MONO)
    a.text(24.4, -1.4, "Y1", 1.8, silk, MONO)
    a.text(0, 21.6, "TEST BOARD  REV A", 1.9, silk, MONO)
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.dot(sx * 29.4, sy * 20.4, 2.7, pad)
    a.im.convert("RGB").save(ensure(n) / "pcb.png", optimize=True)
    c = Art(34, 11, 60)
    ink = (178, 178, 174, 255)
    c.text(0, 1.7, "28C256-15", 2.5, ink, REG, sp=0.15)
    c.text(0, -2.0, "32K x 8 EEPROM  2418", 1.7, ink, REG, sp=0.08)
    c.save(n, "chip.png")


for fn in (hue, nunchuk, rainy, siri, tapo, sengled, orbit, max3232, analyser):
    fn()
