"""Printed and lit artwork for teardowns/climate.py (Pillow + numpy, macOS fonts). Invented sample data, no logos.

    python3 scripts/blender/teardowns_art/climate.py <paint folder>    # writes <paint folder>/<slug>/*.png
"""

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(sys.argv[1])
HN = "/System/Library/Fonts/HelveticaNeue.ttc"  # 0 regular, 1 bold, 2 italic, 3 bold italic, 10 medium


def font(size, index=0):
    return ImageFont.truetype(HN, size, index=index)


def save(im, slug, name):
    d = OUT / slug
    d.mkdir(parents=True, exist_ok=True)
    im.save(d / name, optimize=True)


def clear(w, h):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def mid(d, x, y, text, f, fill):
    d.text((x, y), text, font=f, fill=fill, anchor="mm")


SEG = {"0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc",
       "8": "abcdefg", "9": "abcdfg", " ": "", "-": "g"}


def digits(d, x, y, h, text, fill, off=None, slant=0.08):
    """Seven-segment figures, h tall, top left at x, y. Returns the right edge."""
    w, t, g = h * 0.52, h * 0.12, h * 0.018
    for ch in text:
        if ch == ".":
            d.ellipse([x - t, y + h - t, x, y + h], fill=fill)
            continue
        pts = {"a": ((0, 0), (1, 0)), "b": ((1, 0), (1, 1)), "c": ((1, 1), (1, 2)), "d": ((0, 2), (1, 2)),
               "e": ((0, 1), (0, 2)), "f": ((0, 0), (0, 1)), "g": ((0, 1), (1, 1))}
        for s, (p, q) in pts.items():
            col = fill if s in SEG[ch] else off
            if col is None:
                continue
            ax, ay = t / 2 + p[0] * (w - t), t / 2 + p[1] * (h - t) / 2
            bx, by = t / 2 + q[0] * (w - t), t / 2 + q[1] * (h - t) / 2
            n = t / 2
            if s in "adg":
                poly = [(ax + g, ay), (ax + n + g, ay - n), (bx - n - g, by - n), (bx - g, by), (bx - n - g, by + n),
                        (ax + n + g, ay + n)]
            else:
                poly = [(ax, ay + g), (ax + n, ay + n + g), (bx + n, by - n - g), (bx, by - g), (bx - n, by - n - g),
                        (ax - n, ay + n + g)]
            d.polygon([(x + px + (h - py) * slant, y + py) for px, py in poly], fill=col)
        x += w + h * 0.16
    return x


def icon_fan(d, x, y, r, fill):
    for k in range(4):
        a = k * math.pi / 2 + 0.4
        cx, cy = x + 0.52 * r * math.cos(a), y + 0.52 * r * math.sin(a)
        pts = []
        for i in range(24):
            b = 2 * math.pi * i / 24
            u, v = 0.46 * r * math.cos(b), 0.27 * r * math.sin(b)
            c = a + 0.55
            pts.append((cx + u * math.cos(c) - v * math.sin(c), cy + u * math.sin(c) + v * math.cos(c)))
        d.polygon(pts, fill=fill)
    d.ellipse([x - 0.16 * r, y - 0.16 * r, x + 0.16 * r, y + 0.16 * r], fill=fill)


def icon_drop(d, x, y, r, fill, w):
    pts = []
    for i in range(61):
        t = -math.pi / 2 + 2 * math.pi * i / 60
        k = max(0.0, -math.sin(t)) ** 3
        pts.append((x + 0.62 * r * math.cos(t) * (1 - 0.6 * k), y + 0.25 * r + r * 0.62 * math.sin(t) - 0.55 * r * k))
    d.line(pts + pts[:2], fill=fill, width=w, joint="curve")


def icon_power(d, x, y, r, fill, w):
    d.arc([x - r, y - r, x + r, y + r], -60, 240, fill=fill, width=w)
    d.line([x, y - 1.15 * r, x, y - 0.1 * r], fill=fill, width=w)


def icon_gear(d, x, y, r, fill):
    pts = []
    for i in range(64):
        a = 2 * math.pi * i / 64
        rr = r if (i // 4) % 2 == 0 else 0.74 * r
        pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
    d.polygon(pts, fill=fill)
    d.ellipse([x - 0.36 * r, y - 0.36 * r, x + 0.36 * r, y + 0.36 * r], fill=(0, 0, 0, 0))


def icon_clock(d, x, y, r, fill, w):
    d.ellipse([x - r, y - r, x + r, y + r], outline=fill, width=w)
    d.line([x, y - 0.6 * r, x, y, x + 0.45 * r, y + 0.2 * r], fill=fill, width=w)


# ---------------------------------------------------------------- split units
def splits():
    for slug, text in (("haier-hs25vrb03-local-control", "24"), ("aciq-k18w-uart-local-control", "68"),
                       ("ilter-della-ac-control-demo", "69"), ("blue-star-ac-mcp-demo", "23")):
        im = Image.new("RGBA", (640, 360), (255, 255, 255, 0))
        d = ImageDraw.Draw(im)
        x = digits(d, 60, 70, 220, text, (255, 255, 255, 255))
        d.ellipse([x + 10, 62, x + 52, 104], outline=(255, 255, 255, 255), width=12)
        save(im, slug, "led.png")
        im, d = clear(1000, 160)
        d.text((500, 80), "INVERTER", font=font(120, 3), fill=(72, 76, 82, 255), anchor="mm")
        save(im, slug, "inverter.png")


# ---------------------------------------------------------------- window unit control panel
def window():
    slug = "lg-thinq-rethink-local-cloud"
    im = Image.new("RGB", (900, 360), (3, 4, 4))
    d = ImageDraw.Draw(im)
    digits(d, 110, 60, 210, "73", (186, 255, 60), off=(9, 13, 6))
    f = font(44, 1)
    for i, (t, on) in enumerate((("Cool", 1), ("Heat", 0), ("Fan", 0), ("Dry", 0))):
        c = (186, 255, 60) if on else (34, 46, 16)
        d.ellipse([480, 62 + i * 62, 498, 80 + i * 62], fill=c)
        d.text((520, 46 + i * 62), t, font=f, fill=c)
    d.text((690, 46), "Wi-Fi", font=f, fill=(186, 255, 60))
    d.text((690, 108), "Timer", font=f, fill=(34, 46, 16))
    d.text((690, 170), "\u00b0F", font=font(64, 1), fill=(186, 255, 60))
    save(im, slug, "display.png")
    im, d = clear(1240, 700)
    ink = (92, 97, 102, 255)
    f = font(36, 10)
    # button captions: three columns, two rows, plus the power and temperature keys
    for x, y, t in ((190, 220, "Timer"), (420, 220, "Mode"), (190, 440, "Fan Speed"), (420, 440, "Auto Swing"),
                    (650, 440, "Energy Saver"), (650, 220, "Wi-Fi"), (1094, 395, "Power")):
        mid(d, x, y, t, f, ink)
    mid(d, 900, 220, "Temp", f, ink)
    save(im, slug, "keys.png")


# ---------------------------------------------------------------- ventilator wall control
def ventilator():
    slug = "lifebreath-rnc6-es-proxy"
    w, h = 1500, 780
    im = Image.new("RGB", (w, h), (176, 186, 176))
    d = ImageDraw.Draw(im)
    ink, ghost = (24, 28, 28), (164, 174, 165)
    icon_fan(d, 150, 180, 92, ink)
    digits(d, 270, 80, 200, "3", ink, ghost)
    d.line([420, 190, 460, 190], fill=ink, width=12)
    icon_clock(d, 560, 180, 76, ink, 14)
    d.line([660, 190, 700, 190], fill=ink, width=12)
    d.line([680, 170, 680, 210], fill=ink, width=12)
    digits(d, 760, 80, 200, "020", ink, ghost)
    digits(d, 1190, 86, 120, "45", ink, ghost)
    d.text((1360, 96), "%", font=font(100, 1), fill=ink)
    d.text((1190, 226), "RH", font=font(62, 1), fill=ink)
    for x, n in ((90, "18"), (640, "00")):  # two small houses with arrows: exchange and recirculation per hour
        d.line([x, 520, x + 130, 420, x + 260, 520], fill=ink, width=14, joint="curve")
        d.line([x + 34, 500, x + 34, 660, x + 226, 660, x + 226, 500], fill=ink, width=14, joint="curve")
        d.arc([x + 78, 500, x + 182, 604], 30, 320, fill=ink, width=12)
        d.polygon([(x + 160, 586), (x + 206, 580), (x + 182, 622)], fill=ink)
        digits(d, x + 296, 556, 100, n, ink, ghost)
        d.text((x + 430, 596), "/hr", font=font(66, 1), fill=ink)
    d.line([1260, 640, 1380, 520], fill=ink, width=34)
    d.arc([1350, 440, 1460, 550], 100, 350, fill=ink, width=26)
    save(im, slug, "lcd.png")
    im, d = clear(1800, 1290)
    ink = (62, 66, 70, 255)
    mid(d, 900, 82, "VENTILATION  FAN", font(66), ink)
    xs = [150 + i * 300 for i in range(6)]
    y = 1010
    icon_power(d, xs[0], y, 52, ink, 13)
    icon_fan(d, xs[1], y, 74, ink)
    icon_clock(d, xs[2], y - 12, 50, ink, 13)
    mid(d, xs[2], y + 74, "20/40/60", font(36, 10), ink)
    icon_gear(d, xs[3], y, 62, ink)
    icon_drop(d, xs[4], y, 66, ink, 13)
    mid(d, xs[5], y, "RESET", font(50), ink)
    save(im, slug, "keys.png")
    im, d = clear(1200, 200)
    d.text((0, 100), "RNC6-ES", font=font(150, 1), fill=(52, 60, 70, 255), anchor="lm")
    save(im, slug, "model.png")


# ---------------------------------------------------------------- fan controller and soft starter
def hub():
    slug = "quietcool-it-af-smt-esphome"
    im, d = clear(1500, 500)
    ink = (205, 208, 212, 255)
    f = font(62)
    mid(d, 235, 190, "Power", f, ink)
    mid(d, 535, 190, "Timer", f, ink)
    for x, t in ((985, "Test"), (1270, "Pair")):
        d.ellipse([x - 92, 268 - 92, x + 92, 268 + 92], outline=ink, width=7)
        mid(d, x, 268, t, f, ink)
    save(im, slug, "keys.png")
    im, d = clear(1500, 300)
    d.text((750, 110), "SMART ATTIC FAN CONTROL", font=font(92, 10), fill=(198, 202, 206, 255), anchor="mm")
    d.text((750, 220), "IT-AF-SMT", font=font(70), fill=(150, 156, 162, 255), anchor="mm")
    save(im, slug, "name.png")


def starter():
    slug = "microair-398ulbt-local-ble"
    w, h = 1100, 1560
    im = Image.new("RGB", (w, h), (243, 243, 240))
    d = ImageDraw.Draw(im)
    ink = (24, 26, 30)
    mid(d, w / 2, 120, "SOFT STARTER", font(118, 1), ink)
    mid(d, w / 2, 220, "Single-phase compressors", font(62), ink)
    gold = (176, 146, 58)
    for i in range(12):  # rising start-current bars
        t = i / 11
        bh = 22 + 300 * t ** 1.5
        x = 110 + i * 74
        d.rectangle([x, 620 - bh, x + 54, 620], fill=gold)
    d.rectangle([90, 670, w - 90, 850], outline=ink, width=5)
    d.line([w / 2, 670, w / 2, 850], fill=ink, width=5)
    d.line([90, 740, w - 90, 740], fill=ink, width=4)
    mid(d, w * 0.29, 706, "Model Number", font(46, 1), ink)
    mid(d, w * 0.71, 706, "Voltage", font(46, 1), ink)
    mid(d, w * 0.29, 796, "398ULBT", font(72, 1), ink)
    mid(d, w * 0.71, 796, "100-240 VAC", font(66, 1), ink)
    red = (186, 34, 36)
    for i, t in enumerate(("Do not remove the cover or the", "cable gland: this breaks the seal.")):
        mid(d, w / 2, 930 + i * 66, t, font(56, 10), red)
    d.polygon([(110, 1290), (200, 1130), (290, 1290)], fill=(232, 180, 30), outline=ink, width=8)
    d.polygon([(206, 1168), (176, 1226), (200, 1226), (190, 1272), (226, 1206), (202, 1206)], fill=ink)
    for i, t in enumerate(("WARNING", "Disconnect power", "before opening")):
        d.text((330, 1120 + i * 68), t, font=font(62, 1), fill=red)
    d.text((110, 1400), "BLK  WHT  BRN  ORG", font=font(52, 10), fill=ink)
    d.text((110, 1470), "Bluetooth LE", font=font(52), fill=ink)
    rng = np.random.default_rng(4)
    for i in range(15):  # a decorative data block, not a readable code
        for j in range(15):
            if rng.random() < 0.5:
                d.rectangle([780 + i * 14, 1330 + j * 14, 793 + i * 14, 1343 + j * 14], fill=ink)
    save(im, slug, "label.png")


def icemaker():
    slug = "govee-h7172-local-ble"
    w, h = 1700, 420
    im, d = clear(w, h)
    ink = (214, 218, 222, 255)
    for x, t in ((590, "SELECT"), (850, "START"), (1110, "CLEAN")):
        d.ellipse([x - 88, h / 2 - 88, x + 88, h / 2 + 88], outline=ink, width=6)
        mid(d, x, h / 2, t, font(38, 10), ink)
    for i, (t, on) in enumerate((("LARGE", 0), ("SMALL", 1), ("TIMER", 0))):
        y = 110 + i * 100
        d.text((390, y), t, font=font(44), fill=ink, anchor="rm")
        d.ellipse([414, y - 11, 436, y + 11], fill=(255, 255, 255, 255) if on else (90, 94, 98, 255))
    for i, (t, on) in enumerate((("ADD WATER", 0), ("ICE FULL", 0), ("WI-FI", 1))):
        y = 110 + i * 100
        d.text((1310, y), t, font=font(44), fill=ink, anchor="lm")
        d.ellipse([1264, y - 11, 1286, y + 11], fill=(120, 190, 255, 255) if on else (90, 94, 98, 255))
    save(im, slug, "keys.png")


# ---------------------------------------------------------------- fire
def fbm(x, y, seed, octaves=5):
    """Smooth value noise on arrays of coordinates."""
    rng = np.random.default_rng(seed)
    out, amp, tot = np.zeros_like(x), 1.0, 0.0
    for _ in range(octaves):
        g = rng.random((64, 64))
        xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
        fx, fy = x - xi, y - yi
        fx, fy = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
        a, b = g[yi % 64, xi % 64], g[yi % 64, (xi + 1) % 64]
        c, e = g[(yi + 1) % 64, xi % 64], g[(yi + 1) % 64, (xi + 1) % 64]
        out += amp * ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy)
        tot += amp
        amp *= 0.5
        x, y = x * 2.03 + 11.7, y * 2.03 + 5.3
    return out / tot


def flames(seed, tongues, w=900, h=1000):
    """A sheet of burning gas: tongues pulled up and twisted by noise, brightest along their edges and roots."""
    u, v = np.meshgrid(np.linspace(0, 1, w), np.linspace(1, 0, h))  # v = 0 at the log, 1 at the top
    warp = (fbm(u * 2.6 + 3, v * 2.2, seed) - 0.5) * 0.62 * v ** 0.8 + (fbm(u * 8, v * 6, seed + 1) - 0.5) * 0.12 * v ** 0.6
    x = u + warp
    total = np.zeros_like(u)
    for cx, wid, tall in tongues:
        t = np.clip(v / tall, 0, 1)
        half = wid * (0.55 + 0.75 * np.sqrt(t + 1e-6) * (1 - t)) * (1 - t) ** 0.62
        s = np.abs(x - cx) / np.maximum(half, 1e-4)
        body = np.clip(1 - s, 0, 1)
        edge = np.clip(1 - np.abs(s - 0.72) / 0.26, 0, 1) * (s < 1)
        sheet = (0.50 * np.clip(body * 2.4, 0, 1) + 0.42 * edge) * np.clip((1 - t) * 3.2, 0, 1) * (v < tall)
        total = np.maximum(total, sheet) + 0.32 * np.minimum(total, sheet)
    streak = 0.45 + 0.9 * fbm(x * 13, v * 2.6, seed + 2, 4)
    root = np.clip(v / 0.05, 0, 1)
    i = np.clip(total * streak * root, 0, 1.25)
    stops = [(0, (0, 0, 0)), (0.12, (64, 14, 0)), (0.28, (208, 84, 8)), (0.46, (255, 166, 40)), (0.64, (255, 220, 116)),
             (0.9, (255, 246, 214)), (1.25, (255, 252, 240))]
    xs = [s for s, _ in stops]
    rgb = np.stack([np.interp(i, xs, [c[k] for _, c in stops]) for k in range(3)], -1)
    fade = np.clip(np.minimum(u, 1 - u) / 0.06, 0, 1)[..., None]
    return Image.fromarray((rgb * fade).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))


def stove():
    slug = "charnwood-aire-300-openwood"
    sets = [
        (3, [(0.20, 0.085, 0.50), (0.38, 0.12, 0.86), (0.55, 0.10, 0.62), (0.72, 0.13, 0.95), (0.86, 0.06, 0.45)]),
        (21, [(0.14, 0.07, 0.38), (0.30, 0.10, 0.66), (0.48, 0.13, 0.98), (0.66, 0.08, 0.55), (0.80, 0.10, 0.74)]),
        (47, [(0.24, 0.10, 0.58), (0.44, 0.08, 0.44), (0.60, 0.11, 0.80), (0.78, 0.07, 0.40)]),
    ]
    for n, (seed, t) in enumerate(sets):
        save(flames(seed, t), slug, f"flame{n}.png")


for make in (splits, window, ventilator, hub, starter, icemaker, stove):
    make()
print("ok")
