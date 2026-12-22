"""Paint the kitchen scenes' screens and paper.   python3 kitchen_art.py OUT_DIR   (Pillow and macOS fonts)

Every image keeps the pixel grid of the real thing: 800x480 with four greys for the reTerminal E1001,
960x480 for the Echo Show 5, 384 black dots across 48 mm (203 dpi) for the receipt.
"""

import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

LIB = "/System/Library/Fonts/"


def font(size, name="Regular"):
    path, idx = {"Regular": ("Helvetica.ttc", 0), "Bold": ("Helvetica.ttc", 1), "Light": ("HelveticaNeue.ttc", 7),
                 "Medium": ("HelveticaNeue.ttc", 10), "Mono": ("Menlo.ttc", 0), "MonoBold": ("Menlo.ttc", 1),
                 "Hand": ("Supplemental/Bradley Hand Bold.ttf", 0)}[name]
    return ImageFont.truetype(LIB + path, size, index=idx)


def fridge(dest):
    im = Image.new("L", (800, 480), 255)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 800, 84), fill=0)
    d.text((32, 43), "Tuesday 15", font=font(54, "Bold"), fill=255, anchor="lm")
    d.text((768, 44), "December", font=font(34), fill=255, anchor="rm")
    rows = [("7:30", "School run"), ("12:15", "Dentist"), ("16:00", "Football"), ("18:30", "Pasta night")]
    step = (480 - 84) / 4
    for i, (t, what) in enumerate(rows):
        y = 84 + step * (i + 0.5)
        d.text((32, y), t, font=font(48, "Bold"), fill=0, anchor="lm")
        d.text((224, y), what, font=font(48), fill=0, anchor="lm")
        if i:
            d.line((32, 84 + step * i, 768, 84 + step * i), fill=170, width=2)
    im = im.point(lambda v: round(v / 85) * 85)  # the panel's four greys
    paper, ink = (203, 205, 199), (34, 35, 37)  # e-paper as photographed: grey-white, never paper white
    out = Image.merge("RGB", [im.point(lambda v, a=a, b=b: round(a + (b - a) * v / 255)) for a, b in zip(ink, paper)])
    out.resize((3200, 1920), Image.NEAREST).save(dest / "kitchen-fridge.png")


def shopping(dest):
    s = 20  # px per mm, 74 x 128 mm sheet
    w, h = 74 * s, 128 * s
    im = Image.new("RGB", (w, h), (250, 234, 168))
    d = ImageDraw.Draw(im)
    for i in range(15):
        y = (21 + 7.1 * i) * s
        d.line((0, y, w, y), fill=(168, 190, 200), width=5)
    rnd = random.Random(4)
    ink = Image.new("L", (w, h), 0)
    for i, word in enumerate(["milk", "bread", "apples", "pasta", "tomatoes", "garlic", "coffee"]):
        x, base = 9 * s + rnd.uniform(-1, 1.5) * s, (21 + 7.1 * (2 * i + 1) - 0.6) * s
        f = font(int(12.0 * s * rnd.uniform(0.96, 1.04)), "Hand")
        for ch in word:
            t = Image.new("L", (18 * s, 26 * s), 0)
            ImageDraw.Draw(t).text((5 * s, 16 * s), ch, font=f, fill=rnd.randint(205, 245), anchor="ls")
            t = t.rotate(rnd.uniform(-3, 3), Image.BICUBIC, center=(7 * s, 14 * s))
            ink.paste(255, (int(x - 5 * s), int(base - 16 * s + rnd.uniform(-0.25, 0.25) * s)), t)
            x += f.getlength(ch) * 0.98
        if word == "bread":  # already bought
            d2 = ImageDraw.Draw(ink)
            pts = [(8 * s + k * (x - 7 * s) / 24, base - 3.2 * s + math.sin(k * 0.9) * 0.25 * s - k * 0.03 * s) for k in range(25)]
            d2.line(pts, fill=235, width=int(0.55 * s), joint="curve")
    noise = Image.effect_noise((w // 3, h // 3), 40).resize((w, h)).point(lambda v: 215 + max(-40, min(40, (v - 128) // 2)))
    im.paste((33, 52, 118), (0, 0), ImageChops.multiply(ink, noise))
    im.save(dest / "kitchen-list.png")


def echo(dest):
    s = 4
    w, h = 960 * s, 480 * s
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / h
        d.line((0, y, w, y), fill=(int(15 + 12 * t), int(26 + 26 * t), int(66 + 52 * t)))
    d.text((56 * s, 226 * s), "7:42", font=font(186 * s, "Medium"), fill=(250, 250, 252), anchor="lm")
    d.text((64 * s, 356 * s), "Tuesday 15 December", font=font(33 * s), fill=(182, 196, 230), anchor="lm")
    cx = 716 * s
    d.text((cx, 78 * s), "“Hey Muse”", font=font(42 * s), fill=(214, 224, 246), anchor="mm")
    bars = [44, 92, 150, 112, 206, 236, 168, 214, 126, 158, 84, 40]
    for i, b in enumerate(bars):
        x = cx + (i - (len(bars) - 1) / 2) * 30 * s
        d.rounded_rectangle((x - 8 * s, (242 - b / 2) * s, x + 8 * s, (242 + b / 2) * s), radius=8 * s, fill=(112, 226, 226))
    d.text((cx, 410 * s), "Listening...", font=font(44 * s, "Bold"), fill=(246, 248, 252), anchor="mm")
    im = im.resize((960, 480), Image.LANCZOS)
    im.resize((3840, 1920), Image.BICUBIC).save(dest / "kitchen-echo.png")


RECEIPT = [
    ("big", "GOOD MORNING"), ("mid", "Tuesday 15 December"), ("rule", ""),
    ("head", "WEATHER"), ("line", "9° now, 13° by noon"), ("line", "Rain after 16:00"), ("rule", ""),
    ("head", "TODAY"), ("line", " 7:30  School run"), ("line", "12:15  Dentist"), ("line", "16:00  Football"), ("line", "18:30  Pasta night"),
    ("rule", ""),
    ("head", "TO DO"), ("box", "Return library books"), ("box", "Pay water bill"), ("box", "Buy coffee"), ("rule", ""),
    ("mid", "One small thing:"), ("midb", "open a window"),
]


def receipt(dest):
    """464 dots = 58 mm of paper; the head prints the middle 384. Kept 1-bit, then enlarged with a trace of heat bloom."""
    y = 60
    im = Image.new("L", (464, 1400), 255)
    d = ImageDraw.Draw(im)
    d.fontmode = "1"
    for kind, text in RECEIPT:
        if kind == "big":
            d.text((232, y), text, font=font(48, "MonoBold"), fill=0, anchor="mt")
            y += 58
        elif kind == "mid" or kind == "midb":
            d.text((232, y), text, font=font(29, "MonoBold"), fill=0, anchor="mt")
            y += 40
        elif kind == "rule":
            y += 10
            for x in range(44, 420, 12):
                d.rectangle((x, y, x + 6, y + 1), fill=0)
            y += 20
        elif kind == "head":
            d.rectangle((44, y - 5, 44 + font(28, "MonoBold").getlength(text) + 20, y + 27), fill=0)
            d.text((54, y), text, font=font(28, "MonoBold"), fill=255, anchor="lt")
            y += 42
        elif kind == "line":
            d.text((44, y), text, font=font(28, "MonoBold"), fill=0, anchor="lt")
            y += 37
        elif kind == "box":
            d.rectangle((46, y + 1, 66, y + 21), outline=0, width=2)
            d.text((82, y), text, font=font(28, "MonoBold"), fill=0, anchor="lt")
            y += 37
    y += 40
    im = im.crop((0, 0, 464, y))
    big = im.resize((464 * 6, y * 6), Image.NEAREST).filter(ImageFilter.GaussianBlur(1.6))
    paper, ink = (246, 246, 243), (40, 40, 46)
    out = Image.merge("RGB", [big.point(lambda v, a=a, b=b: round(a + (b - a) * v / 255)) for a, b in zip(ink, paper)])
    out.save(dest / "kitchen-receipt.png")
    print("receipt length mm", y / 8)


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for f in (fridge, shopping, echo, receipt):
        f(out)
