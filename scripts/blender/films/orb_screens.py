"""Screen art for the Muse Desk Orb film: one 932 px 16-bit PNG per film frame (2x the 466 px AMOLED).

    python3 scripts/blender/films/orb_screens.py OUT_DIR AGX.npy [FRAME ...]

Idle face -> listening waveform -> a short answer -> idle face, drawn with Pillow in Geist (SIL OFL,
shipped inside the site's `next` package). Illustrative content, not a real firmware UI.

Each frame goes through the inverse AgX LUT from agx_inverse.py and is stored as (linear / PEAK) ^ (1/4),
so 16 bits hold both the dark teal and the bright type without rings; film_lib.lit_screen undoes the encoding.
"""

from __future__ import annotations

import math
import struct
import sys
import zlib
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

FPS, SECONDS = 24, 6
FRAMES = FPS * SECONDS
S = 4          # supersampling: drawing units are panel pixels (466), drawn at S x
PANEL = 466
OUT = 932
PEAK = 5.0     # keep in step with film_lib.SCREEN_PEAK

BG = (18, 50, 58)          # 12323a
MINT = (154, 215, 189)     # 9ad7bd
WARM = (240, 233, 220)
CORAL = (238, 139, 115)    # ee8b73

HERE = Path(__file__).resolve().parent


def geist() -> Path:
    """The variable Geist font as TTF (converted once from the woff2 in node_modules)."""
    cached = Path(sys.argv[1]).resolve().parent / "geist.ttf"
    if not cached.exists():
        from fontTools.ttLib import TTFont

        rel = "node_modules/next/dist/next-devtools/server/font/geist-latin.woff2"
        for base in (HERE.parents[2] / "site", *(p / "site" for p in HERE.parents)):
            if (base / rel).exists():
                f = TTFont(base / rel)
                f.flavor = None
                f.save(cached)
                break
        else:
            raise SystemExit("Geist not found: run npm install in site/")
    return cached


_fonts: dict = {}


def font(size, weight):
    if (size, weight) not in _fonts:
        f = ImageFont.truetype(str(geist()), int(size * S))
        f.set_variation_by_axes([weight])
        _fonts[(size, weight)] = f
    return _fonts[(size, weight)]


def ease(x):
    x = min(1.0, max(0.0, x))
    return x * x * x * (x * (6 * x - 15) + 10)


def ramp(t, a, b):
    return ease((t - a) / (b - a))


def window(t, a, b, fade=0.30):
    return ramp(t, a, a + fade) * (1 - ramp(t, b, b + fade))


# ---- beats, seconds (0 and 6 are both the resting idle face)
T_LISTEN, T_ANSWER, T_IDLE = 1.25, 2.75, 5.0
BLINKS = (0.62,)


def layer():
    return Image.new("L", (PANEL * S, PANEL * S), 0)


def pill(d, cx, cy, w, h, v=255):
    r = min(w, h) / 2
    d.rounded_rectangle([(cx - w / 2) * S, (cy - h / 2) * S, (cx + w / 2) * S, (cy + h / 2) * S], r * S, fill=v)


def paste(img, mask, colour, alpha):
    if alpha <= 0.002:
        return
    img.paste(Image.new("RGB", img.size, colour), (0, 0), mask.point(lambda v: int(v * alpha)))


def text(img, y, s, size, weight, colour, alpha, dy=0.0, track=0.0):
    if alpha <= 0.002:
        return
    m = layer()
    d = ImageDraw.Draw(m)
    f = font(size, weight)
    if track:
        w = sum(d.textlength(c, font=f) + track * S for c in s) - track * S
        x = PANEL * S / 2 - w / 2
        for c in s:
            d.text((x, (y + dy) * S), c, font=f, fill=255, anchor="ls")
            x += d.textlength(c, font=f) + track * S
    else:
        d.text((PANEL * S / 2, (y + dy) * S), s, font=f, fill=255, anchor="ms")
    paste(img, m, colour, alpha)


def smile(img, alpha, w=108.0, sag=38.0, cy=276.0, sw=15.0):
    m = layer()
    d = ImageDraw.Draw(m)
    pts = []
    for i in range(61):
        u = i / 60 * 2 - 1
        pts.append(((233 + u * w / 2) * S, (cy + sag * (1 - u * u) - sag / 2) * S))
    for x, y in pts:
        d.ellipse([x - sw * S / 2, y - sw * S / 2, x + sw * S / 2, y + sw * S / 2], fill=255)
    d.line(pts, fill=255, width=int(sw * S), joint="curve")
    paste(img, m, WARM, alpha)


def backdrop():
    """Dark teal with a soft lift behind the face; black at the very rim, as the panel masks it."""
    g = Image.new("L", (PANEL, PANEL), 0)
    px = g.load()
    for y in range(PANEL):
        for x in range(PANEL):
            r = math.hypot(x - 233, y - 205) / 233
            px[x, y] = int(255 * max(0.0, 1 - r * r * 0.8))
    g = g.resize((PANEL * S, PANEL * S), Image.BICUBIC)
    u = (np.asarray(g, dtype=np.float32) / 255)[..., None]
    a = np.array(BG, dtype=np.float32) * (0.78 + 0.38 * u)
    a += np.random.default_rng(3).random(a.shape, dtype=np.float32)  # dither, floored below
    return Image.fromarray(a.astype(np.uint8))


_bg = None


def frame(i: int) -> np.ndarray:
    global _bg
    t = (i % FRAMES) / FPS
    if _bg is None:
        _bg = backdrop()
    img = _bg.copy()
    idle = 1 - ramp(t, T_LISTEN, T_LISTEN + 0.3) + ramp(t, T_IDLE + 0.1, T_IDLE + 0.5)
    listen = window(t, T_LISTEN + 0.1, T_ANSWER - 0.2)
    answer = window(t, T_ANSWER, T_IDLE - 0.1)

    # ---- idle face; the eyes blink and breathe, and slide together into the waveform
    if idle > 0.002:
        blink = 1.0
        for b in BLINKS:
            blink = min(blink, 1 - 0.93 * math.exp(-(((t - b) / 0.075) ** 4)))
        breathe = 1 + 0.02 * math.sin(2 * math.pi * t / 3)
        lift = 6 * math.sin(2 * math.pi * t / 6) * 0.5
        m = layer()
        d = ImageDraw.Draw(m)
        for sx in (-1, 1):
            pill(d, 233 + sx * (58 - 16 * (1 - idle)), 186 + lift, 30, max(6.0, 76 * blink * breathe * (0.55 + 0.45 * idle)))
        paste(img, m, WARM, idle)
        smile(img, idle, cy=282 + lift)

    # ---- listening: rounded bars, taller in the middle, a coral one leading
    if listen > 0.002:
        n = 13
        mint, coral = layer(), layer()
        dm, dc = ImageDraw.Draw(mint), ImageDraw.Draw(coral)
        for k in range(n):
            u = (k - (n - 1) / 2) / ((n - 1) / 2)
            env = math.exp(-2.1 * u * u)
            a = 0.5 + 0.5 * math.sin(2 * math.pi * (1.15 * t) + k * 0.9)
            b = 0.5 + 0.5 * math.sin(2 * math.pi * (1.9 * t) - k * 1.7 + 1.0)
            h = 16 + 150 * env * (0.25 + 0.75 * (0.6 * a + 0.4 * b)) * ease(listen)
            pill(dc if k == n // 2 else dm, 233 + (k - (n - 1) / 2) * 23, 222, 12, h)
        paste(img, mint, MINT, listen)
        paste(img, coral, CORAL, listen)
        text(img, 356, "Listening", 31, 500, WARM, listen * 0.92, dy=6 * (1 - ease(listen)))

    # ---- the answer: a small umbrella and two lines
    if answer > 0.002:
        rise = 12 * (1 - ramp(t, T_ANSWER, T_ANSWER + 0.45))
        m = layer()
        d = ImageDraw.Draw(m)
        cx, cy, r = 233, 142 + rise, 44
        d.pieslice([(cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S], 180, 360, fill=255)
        sc = r / 3
        for k in range(3):  # scalloped hem
            x = cx - r + sc + k * 2 * sc
            d.ellipse([(x - sc) * S, (cy - sc * 0.55) * S, (x + sc) * S, (cy + sc * 0.55) * S], fill=0)
        pill(d, cx, cy - r - 2, 6, 14)
        paste(img, m, CORAL, answer)
        m = layer()
        d = ImageDraw.Draw(m)
        pill(d, cx, cy + 12, 6, 50)
        d.arc([(cx - 3) * S, (cy + 24) * S, (cx + 21) * S, (cy + 48) * S], 0, 180, fill=255, width=6 * S)
        d.ellipse([(cx + 15) * S, (cy + 33) * S, (cx + 21) * S, (cy + 39) * S], fill=255)
        paste(img, m, CORAL, answer)
        a2 = answer * ramp(t, T_ANSWER + 0.08, T_ANSWER + 0.45)
        a3 = answer * ramp(t, T_ANSWER + 0.2, T_ANSWER + 0.6)
        text(img, 268, "Rain after 4.", 60, 640, WARM, a2, dy=rise, track=-1.2)
        text(img, 322, "Take the umbrella.", 39.5, 500, MINT, a3, dy=12 * (1 - ramp(t, T_ANSWER + 0.2, T_ANSWER + 0.6)), track=-0.5)

    # resize in floating point: the dithered backdrop averages to a smooth gradient instead of 8-bit rings
    a = np.stack([np.asarray(c.convert("F").resize((OUT, OUT), Image.LANCZOS)) for c in img.split()], -1)
    m = Image.new("L", (OUT * 2, OUT * 2), 0)  # round active area
    ImageDraw.Draw(m).ellipse([3, 3, OUT * 2 - 4, OUT * 2 - 4], fill=255)
    m = np.asarray(m.resize((OUT, OUT), Image.LANCZOS), dtype=np.float32) / 255
    return np.clip(a, 0, 255) * m[..., None]


def encode(img: np.ndarray, lut: np.ndarray) -> np.ndarray:
    n = lut.shape[0] - 1
    a = img.astype(np.float32) / 255 * n
    i = np.minimum(a.astype(np.int32), n - 1)
    f = a - i
    acc = 0
    lg = np.log2(np.maximum(lut, 1e-4))  # blend in stops: the LUT spans 13 of them
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                acc = acc + w[..., None] * lg[i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz]
    out = np.clip(np.exp2(acc) / PEAK, 0, 1) ** 0.25
    r = np.hypot(*np.meshgrid(np.arange(OUT) - OUT / 2 + 0.5, np.arange(OUT) - OUT / 2 + 0.5)) / (OUT / 2)
    out[r > 1] = 0
    return (out * 65535 + 0.5).astype(np.uint16)


def save_png16(a: np.ndarray, path: Path) -> None:
    """16-bit RGB PNG (Pillow cannot write one): 8 bits put rings in the dark teal, one step being 6% of the light."""
    h, w, _ = a.shape
    b = a.astype(">u2").view(np.uint8).reshape(h, w * 6)
    up = b.copy()
    up[1:] -= b[:-1]  # PNG "up" filter
    raw = np.concatenate([np.full((h, 1), 2, np.uint8), up], 1).tobytes()

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    head = struct.pack(">IIBBBBB", w, h, 16, 2, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", head) + chunk(b"IDAT", zlib.compress(raw, 4)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    lut = np.load(sys.argv[2])
    for n in [int(x) for x in sys.argv[3:]] or range(FRAMES):
        save_png16(encode(frame(n), lut), out / f"s{n:04d}.png")
