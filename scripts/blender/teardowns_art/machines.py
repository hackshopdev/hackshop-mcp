"""Art for the "machines" teardown pictures: python3 machines.py OUT (writes OUT/<slug>/*.png). Invented sample data only."""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = Path(sys.argv[1])


def folder(slug):
    d = OUT / slug
    d.mkdir(parents=True, exist_ok=True)
    return d


def echo_dot():
    """Tile of heathered knit: two crossing sets of leaning threads with dark gaps between, plus the light ring's
    colour run (u = 0 is the front)."""
    d, rnd = folder("echo-dot-3rd-gen-localdot-board"), np.random.default_rng(3)
    N, n = 1536, 16  # pixels, stitches each way
    y, x = np.mgrid[0:N, 0:N] / N * n

    def drift(cells, amount):  # smooth wrapping noise, so no two stitches sit quite alike
        g = rnd.random((cells, cells)) - 0.5
        u = np.arange(N) / N * cells
        i, f = u.astype(int), u % 1
        f = f * f * (3 - 2 * f)
        rows = g[i] * (1 - f)[:, None] + g[(i + 1) % cells] * f[:, None]
        return amount * (rows[:, i] * (1 - f) + rows[:, (i + 1) % cells] * f)

    x, y = x + drift(n, 0.30) + drift(n * 4, 0.16), y + drift(n, 0.30) + drift(n * 4, 0.16)
    lattice = 0.5 + 0.25 * (np.cos(2 * np.pi * (x + y)) + np.cos(2 * np.pi * (x - y)))

    def fibre(sign):  # noise drawn out along one diagonal, wrapping at the tile's edge
        f = rnd.random((N, N))
        out = np.zeros_like(f)
        for i in range(-14, 15):
            out += np.roll(np.roll(f, i, 0), sign * i, 1)
        out = (out - out.min()) / (out.max() - out.min())
        return np.clip((out - 0.3) * 2.4, 0, 1)

    a, b = fibre(1), fibre(-1)
    over = np.sin(2 * np.pi * x) * np.sin(2 * np.pi * y) > 0
    thread = np.where(over, a, b)
    stitch = np.repeat(np.repeat(rnd.random((n * 2, n * 2)), N // n // 2, 0), N // n // 2, 1)
    height = np.clip(lattice, 0, 1) ** 0.7 * (0.58 + 0.42 * thread)
    tone = 14 + 128 * np.clip(height - 0.10, 0, 1) ** 1.15 * (0.40 + 0.95 * thread) * (0.72 + 0.56 * stitch)
    grey = np.clip(np.stack([tone, tone * 1.01, tone * 1.05], -1), 0, 255).astype("uint8")
    Image.fromarray(grey).save(d / "knit.png")
    Image.fromarray((height * 255).clip(0, 255).astype("uint8")).save(d / "knit-height.png")
    ring = Image.new("RGB", (1440, 8))
    for x in range(1440):  # u = 0 is the front; cyan pointer there, blue everywhere else
        a = min(x, 1440 - x) / 4
        t = math.exp(-(a / 20) ** 2)
        for y in range(8):
            ring.putpixel((x, y), (int(0 + 40 * t), int(40 + 175 * t), int(255 - 15 * t)))
    ring.save(d / "ring.png")


def kobra():
    """Sample print-status page for the printer's 480 x 832 touch screen (drawn at 2x)."""
    d, k = folder("anycubic-kobra-3-rinkhals"), 2
    W, H = 480 * k, 832 * k
    im = Image.new("RGB", (W, H), "#0f1418")
    g = ImageDraw.Draw(im)

    def t(xy, s, size, fill="#f2f5f7", bold=False, anchor="lm"):
        f = ImageFont.truetype("/System/Library/Fonts/HelveticaNeue.ttc", size * k, index=1 if bold else 0)
        g.text((xy[0] * k, xy[1] * k), s, font=f, fill=fill, anchor=anchor)

    def r(box, rad, fill):
        g.rounded_rectangle([v * k for v in box], rad * k, fill=fill)

    t((28, 40), "10:24", 24, "#a9b4bc")
    t((452, 40), "Wi-Fi", 22, "#a9b4bc", anchor="rm")
    t((28, 104), "Printing", 44, bold=True)
    t((28, 150), "twist-vase.gcode", 25, "#a9b4bc")
    r((28, 184, 452, 478), 22, "#1b2329")
    for i in range(62):  # layered vase, printed part solid and the rest ghosted
        v = i / 61
        w = 62 + 26 * math.sin(v * 3.4 + 0.5) + 12 * v
        y = 452 - v * 240
        done = v < 0.62
        for q in range(12):
            s0 = -1 + 2 * ((q + v * 3.2) % 12) / 12
            x0, x1 = 240 + w * math.sin(s0 * 1.57), 240 + w * math.sin(min(1, s0 + 0.115) * 1.57)
            c = (244, 104, 24) if done else (62, 74, 82)
            f = 0.72 + 0.28 * math.cos(s0 * 1.4)
            g.line([(x0 * k, y * k), (x1 * k, y * k)], fill=tuple(int(u * f) for u in c), width=int(3.1 * k))
    r((28, 508, 452, 524), 8, "#2a343b")
    r((28, 508, 291, 524), 8, "#ff6a1a")
    t((28, 562), "62%", 46, bold=True)
    t((452, 562), "48 min left", 26, "#a9b4bc", anchor="rm")
    for x, name, val in ((28, "Nozzle", "220 °C"), (174, "Bed", "60 °C"), (320, "Layer", "148 / 240")):
        r((x, 604, x + 132, 706), 16, "#1b2329")
        t((x + 14, 634), name, 20, "#8c99a2")
        t((x + 14, 674), val, 26 if len(val) < 8 else 22, bold=True)
    r((28, 732, 232, 804), 18, "#2a343b")
    r((248, 732, 452, 804), 18, "#c8361f")
    t((130, 768), "Pause", 28, bold=True, anchor="mm")
    t((350, 768), "Stop", 28, bold=True, anchor="mm")
    im.save(d / "ui.png")


if __name__ == "__main__":
    echo_dot()
    kobra()
