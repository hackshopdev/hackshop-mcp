"""Art for the full-setup pictures (community builds): python3 setups.py <paint dir> [slug ...]

Everything shown is invented sample data; no maker's interface, logo, character or photograph is copied.
Uses the Inter font (Debian: fonts-inter). Writes PNGs to <paint dir>/<slug>/.
Board layouts come from setup_boards.json, which teardowns/setups.py also reads to place the parts.
"""
import json
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(sys.argv[1])
BOARDS = json.loads((Path(__file__).parent / "setup_boards.json").read_text())


def f(size, weight="Regular"):
    for p in (f"/usr/share/fonts/opentype/inter/Inter-{weight}.otf", "/System/Library/Fonts/SFNS.ttf"):
        if Path(p).exists():
            return ImageFont.truetype(p, int(size))
    raise SystemExit("Inter font not found")


def save(im, slug, name, dim=1.0):
    im = im.point(lambda v: int(v * dim)) if dim < 1 else im   # lit screens: keep near-white from clipping
    d = OUT / slug
    d.mkdir(parents=True, exist_ok=True)
    im.save(d / name, optimize=True)
    print(d / name, im.size)


def wrap(d, text, font, width):
    lines, cur = [], ""
    for w in text.split():
        t = f"{cur} {w}".strip()
        if d.textlength(t, font=font) > width and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    return lines + [cur]


# ---------------------------------------------------------------- shared pieces

def breadboard(cols, slug):
    """Top of a solderless breadboard, 20 px per mm: 2.54 mm grid, two rail pairs, centre channel."""
    s = 20
    W, H = int((cols * 2.54 + 5.5) * s), int(55 * s)
    im = Image.new("RGB", (W, H), (236, 234, 226))
    d = ImageDraw.Draw(im)
    x0 = W / 2 - (cols - 1) * 2.54 * s / 2

    def hole(x, y):
        a = 0.52 * s
        d.rounded_rectangle((x - a * 1.5, y - a * 1.5, x + a * 1.5, y + a * 1.5), 4, fill=(222, 219, 210))
        d.rectangle((x - a, y - a, x + a, y + a), fill=(38, 37, 35))
        d.rectangle((x - a, y + a * .4, x + a, y + a), fill=(84, 82, 78))

    for c in range(cols):
        for r in range(5):
            for sgn in (-1, 1):
                hole(x0 + c * 2.54 * s, H / 2 + sgn * (3.81 + r * 2.54) * s)
        if c % 6 != 5:
            for y in (-24.4, -21.86, 21.86, 24.4):
                hole(x0 + c * 2.54 * s, H / 2 + y * s)
        if c % 5 == 4:
            for y in (-16.2, 16.2):
                d.text((x0 + c * 2.54 * s, H / 2 + y * s), str(c + 1), font=f(24, "Medium"), fill=(120, 116, 108), anchor="mm")
    for y, col in ((-26.3, (190, 60, 48)), (-20.0, (52, 88, 158)), (20.0, (190, 60, 48)), (26.3, (52, 88, 158))):
        d.line((x0 - 20, H / 2 + y * s, W - x0 + 20, H / 2 + y * s), fill=col, width=7)
    d.rectangle((0, H / 2 - 1.5 * s, W, H / 2 + 1.5 * s), fill=(206, 203, 194))
    d.rectangle((0, H / 2 - 1.5 * s, W, H / 2 - 1.1 * s), fill=(168, 165, 156))
    save(im, slug, "breadboard.png")


def pcb(key, s=26, copper=False):
    """Solder mask, tracks, pads and silkscreen of one invented board. copper=True draws it as a layout editor would."""
    b = BOARDS[key]
    W, H = int(b["w"] * s), int(b["h"] * s)
    rnd = random.Random(7)
    if copper:
        mask, trace, pad, silk = (16, 20, 34), (196, 60, 54), (222, 170, 70), (226, 226, 214)
    else:
        mask, trace, pad, silk = (14, 74, 50), (30, 104, 72), (214, 176, 104), (232, 236, 228)
    im = Image.new("RGB", (W, H), mask)
    d = ImageDraw.Draw(im)
    P = lambda x, y: (W / 2 + x * s, H / 2 - y * s)
    size = {"usbc": (9, 7.4), "qfn": (5, 5), "ldo": (6.6, 3.6), "sensor": (3, 3), "c": (2.0, 1.2), "r": (2.0, 1.2), "btn": (5.2, 5.2), "led": (2.0, 1.2),
            "xtal": (3.2, 2.5), "module": (18, 20), "soic": (6, 5), "ind": (6.4, 6.4), "cap": (6.3, 6.3), "jst": (8, 6), "hdr": (38, 2.6)}

    def pads(kind):
        if kind in ("c", "r", "led"):
            return [(-.8, 0, .8, 1), (.8, 0, .8, 1)]
        if kind == "qfn":
            o = []
            for i in range(8):
                t = -1.75 + i * .5
                o += [(t, 2.6, .28, .8), (t, -2.6, .28, .8), (2.6, t, .8, .28), (-2.6, t, .8, .28)]
            return o + [(0, 0, 3.2, 3.2)]
        if kind == "ldo":
            return [(-2.3, -2.6, 1, 1.6), (0, -2.6, 1, 1.6), (2.3, -2.6, 1, 1.6), (0, 2.6, 3.4, 1.8)]
        if kind == "soic":
            return [(-1.9 + 1.27 * i, y, .6, 1.6) for i in range(4) for y in (-3, 3)]
        if kind == "sensor":
            return [(x, y, .5, .8) for x in (-1, 0, 1) for y in (-1.5, 1.5)]
        if kind == "usbc":
            return [(-3 + i * .5, 4.2, .3, 1.3) for i in range(13)] + [(x, y, 1.1, 2) for x in (-4.6, 4.6) for y in (2.4, -1.6)]
        if kind == "btn":
            return [(x, y, 1.6, 1) for x in (-3.4, 3.4) for y in (-1.8, 1.8)]
        if kind == "xtal":
            return [(x, y, 1.2, 1) for x in (-1.1, 1.1) for y in (-.8, .8)]
        if kind == "module":
            return [(x, 8 - i * 1.27 - 2.4, 1.8, .8) for i in range(14) for x in (-9, 9)] + [(-7 + 1.27 * i, -10, .8, 1.8) for i in range(12)]
        if kind in ("ind", "cap"):
            return [(-2.7, 0, 2, 2.4), (2.7, 0, 2, 2.4)]
        if kind == "jst":
            return [(-3 + 2 * i, 3.6, 1, 2.6) for i in range(4)]
        if kind == "hdr":
            return [(-17.78 + 2.54 * i, 0, 1.8, 1.8) for i in range(15)]
        return []

    at = []
    for kind, x, y, r in b["parts"]:
        c_, s_ = math.cos(math.radians(r)), math.sin(math.radians(r))
        for px, py, w, h in pads(kind):
            q = (x + px * c_ - py * s_, y + px * s_ + py * c_)
            at.append((kind, *q, *((h, w) if r in (90, 270) else (w, h))))
    if copper:   # a ground pour, dimmer than the tracks
        d.rounded_rectangle((s, s, W - s, H - s), 20, fill=(52, 26, 34))

    def track(a, b_, w):
        """One 45-degree dogleg from a to b, the way an autorouter would leave it."""
        dx, dy = b_[0] - a[0], b_[1] - a[1]
        k = min(abs(dx), abs(dy))
        mid = (a[0] + math.copysign(k, dx), a[1] + math.copysign(k, dy))
        for col, ww in (((mask if not copper else (22, 16, 28)), w + .36), (trace, w)):
            d.line([P(*a), P(*mid), P(*b_)], fill=col, width=max(2, int(ww * s)), joint="curve")

    small = [p for p in at if p[0] in ("c", "r", "led", "ldo", "sensor", "xtal", "jst", "soic", "btn", "ind", "cap", "hdr")]
    big = [p for p in at if p[0] in ("qfn", "module", "usbc", "soic") and p[3] * p[4] < 4]
    used = set()
    for p in small:
        near = sorted((q for q in big if q not in used and q[0] != p[0]), key=lambda q: math.hypot(q[1] - p[1], q[2] - p[2]))
        if near and math.hypot(near[0][1] - p[1], near[0][2] - p[2]) < 19:
            used.add(near[0])
            track(near[0][1:3], p[1:3], .55 if p[0] in ("ldo", "ind", "cap") else .24)
    for _ in range(int(b["w"] * b["h"] / 26)):   # stitching vias
        x, y = rnd.uniform(-b["w"] / 2 + 2, b["w"] / 2 - 2), rnd.uniform(-b["h"] / 2 + 2, b["h"] / 2 - 2)
        if all(abs(x - q[1]) > 1.2 or abs(y - q[2]) > 1.2 for q in at):
            cx, cy = P(x, y)
            d.ellipse((cx - .32 * s, cy - .32 * s, cx + .32 * s, cy + .32 * s), fill=pad if copper else (54, 118, 84))
            d.ellipse((cx - .15 * s, cy - .15 * s, cx + .15 * s, cy + .15 * s), fill=(10, 14, 12))
    for _, x, y, w, h in at:
        cx, cy = P(x, y)
        d.rounded_rectangle((cx - w * s / 2, cy - h * s / 2, cx + w * s / 2, cy + h * s / 2), 3, fill=pad)
    n = {}
    for kind, x, y, r in b["parts"]:
        w, h = size[kind]
        if r in (90, 270):
            w, h = h, w
        cx, cy = P(x, y)
        if kind not in ("c", "r", "led", "usbc", "module"):
            d.rectangle((cx - (w / 2 + .35) * s, cy - (h / 2 + .35) * s, cx + (w / 2 + .35) * s, cy + (h / 2 + .35) * s), outline=silk, width=4)
        L = {"c": "C", "r": "R", "led": "D", "btn": "SW", "xtal": "Y", "ind": "L", "cap": "C", "jst": "J", "hdr": "J", "usbc": "J"}.get(kind, "U")
        n[L] = n.get(L, 0) + 1
        if kind in ("qfn", "ldo", "soic", "btn", "ind", "jst"):
            d.text((cx, cy - (h / 2 + 1.25) * s), f"{L}{n[L]}", font=f(1.25 * s, "Medium"), fill=silk, anchor="mm")
    nx, ny = (P(0, -b["h"] / 2 + 1.6) if key == "therm" else P(-24, 22))
    d.text((nx if key != "therm" else P(13, 0)[0], ny), b["name"], font=f(1.5 * s, "SemiBold"), fill=silk, anchor="mm")
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = P(sx * (b["w"] / 2 - 2.6), sy * (b["h"] / 2 - 2.6))
            if key == "main":
                d.ellipse((cx - 2.2 * s, cy - 2.2 * s, cx + 2.2 * s, cy + 2.2 * s), fill=pad)
                d.ellipse((cx - 1.3 * s, cy - 1.3 * s, cx + 1.3 * s, cy + 1.3 * s), fill=(14, 16, 15) if copper else (120, 128, 122))
    return im


# ---------------------------------------------------------------- one function per setup

def claw():
    slug = "esp-claw-chat-programmed-board"
    breadboard(30, slug)
    W, H = 1179, 2556
    im = Image.new("RGB", (W, H), (238, 240, 236))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 330), fill=(250, 251, 249))
    d.text((90, 66), "9:41", font=f(54, "SemiBold"), fill=(20, 24, 22))
    d.ellipse((70, 178, 190, 298), fill=(34, 98, 78))
    d.text((130, 236), "B", font=f(64, "Bold"), fill=(255, 255, 255), anchor="mm")
    d.text((222, 176), "My board", font=f(58, "SemiBold"), fill=(20, 24, 22))
    d.text((222, 248), "online", font=f(42), fill=(48, 132, 96))
    y = 430

    def bubble(text, mine, y, bold=False):
        ft = f(62, "Medium" if bold else "Regular")
        lines = wrap(d, text, ft, 760)
        w, h = max(d.textlength(x, font=ft) for x in lines) + 92, len(lines) * 80 + 66
        x = W - 60 - w if mine else 60
        d.rounded_rectangle((x, y, x + w, y + h), 54, fill=(34, 98, 78) if mine else (255, 255, 255))
        for i, t in enumerate(lines):
            d.text((x + 46, y + 32 + i * 80), t, font=ft, fill=(255, 255, 255) if mine else (26, 32, 29))
        return y + h + 44

    y = bubble("Blink the light on GPIO 48 once a second", True, y)
    y = bubble("Done. I wrote a small script and started it. The light is blinking now.", False, y)
    d.rounded_rectangle((60, y, 900, y + 190), 40, fill=(214, 228, 219))
    d.ellipse((104, y + 62, 170, y + 128), fill=(52, 160, 112))
    d.text((206, y + 36), "blink", font=f(56, "SemiBold"), fill=(20, 44, 34))
    d.text((206, y + 106), "running on the board", font=f(44), fill=(70, 96, 84))
    y += 240
    y = bubble("Make it green, and slower", True, y)
    y = bubble("Changed: green, every 3 seconds.", False, y)
    d.rounded_rectangle((60, H - 230, W - 60, H - 100), 65, fill=(255, 255, 255))
    d.text((120, H - 165), "Message", font=f(56), fill=(150, 156, 152), anchor="lm")
    save(im, slug, "phone.png", 0.72)


def xiaozhi():
    slug = "xiaozhi-esp32-voice-assistant"
    breadboard(63, slug)
    im = Image.new("RGB", (1024, 256), (0, 0, 0))
    d = ImageDraw.Draw(im)
    ice = (170, 222, 255)
    for x in (70, 170):
        d.rounded_rectangle((x, 62, x + 52, 152), 26, fill=ice)
    d.arc((104, 130, 188, 206), 20, 160, fill=ice, width=12)
    d.text((300, 40), "Listening", font=f(84, "SemiBold"), fill=ice)
    d.text((300, 146), "Say hello", font=f(66), fill=ice)
    save(im.resize((256, 64), Image.LANCZOS).resize((1024, 256), Image.NEAREST), slug, "oled.png")


def buddy():
    """An original round-headed helper with a raised hand: the agent is waiting for an answer."""
    slug = "agent-buddy-coding-agent-display"
    S = 932
    im = Image.new("RGB", (S, S), (6, 9, 14))
    d = ImageDraw.Draw(im)
    amber, ink = (255, 184, 76), (24, 26, 34)
    d.ellipse((14, 14, S - 14, S - 14), outline=amber, width=16)
    d.rounded_rectangle((276, 178, 656, 478), 130, fill=(244, 238, 226))
    d.rounded_rectangle((318, 236, 614, 420), 82, fill=ink)
    for x in (392, 510):
        d.rounded_rectangle((x, 286, x + 34, 366), 17, fill=amber)
    d.line((466, 178, 466, 128), fill=(244, 238, 226), width=16)
    d.ellipse((444, 96, 488, 140), fill=amber)
    d.rounded_rectangle((690, 214, 752, 392), 31, fill=(244, 238, 226))
    d.ellipse((674, 170, 768, 264), fill=(244, 238, 226))
    d.rounded_rectangle((372, 498, 560, 552), 27, fill=(244, 238, 226))
    d.text((466, 632), "Needs your OK", font=f(84, "Bold"), fill=(255, 255, 255), anchor="mm")
    d.text((466, 716), "Claude Code", font=f(54, "Medium"), fill=(170, 180, 194), anchor="mm")
    d.text((466, 784), "run the tests?", font=f(46), fill=amber, anchor="mm")
    save(im, slug, "buddy.png")


def live():
    slug = "openai-live-esp32-voice"
    W, H = 1280, 960
    im = Image.new("RGB", (W, H), (8, 11, 16))
    d = ImageDraw.Draw(im)
    d.ellipse((64, 62, 104, 102), fill=(84, 214, 150))
    d.text((128, 82), "Live", font=f(62, "SemiBold"), fill=(230, 236, 240), anchor="lm")
    for i in range(23):
        h = 20 + 74 * abs(math.sin(i * 1.7) * math.cos(i * .45))
        x = 650 + i * 25
        d.rounded_rectangle((x, 82 - h / 2, x + 12, 82 + h / 2), 6, fill=(90, 190, 246))
    d.text((64, 208), "You", font=f(50, "Medium"), fill=(140, 152, 166))
    for i, t in enumerate(wrap(d, "What plant am I holding?", f(82, "Medium"), 1150)):
        d.text((64, 272 + i * 100), t, font=f(82, "Medium"), fill=(255, 255, 255))
    d.text((64, 446), "Voice", font=f(50, "Medium"), fill=(90, 190, 246))
    for i, t in enumerate(wrap(d, "That looks like a peace lily. It likes shade and a drink once a week.", f(82, "Medium"), 1150)):
        d.text((64, 510 + i * 104), t, font=f(82, "Medium"), fill=(196, 230, 255))
    save(im, slug, "live.png")


def crow():
    """A home dashboard at the panel's 1024 x 600, drawn at twice the size."""
    slug = "crowpanel-esphome-home-assistant-panel"
    k = 2
    im = Image.new("RGB", (1024 * k, 600 * k), (12, 14, 19))
    d = ImageDraw.Draw(im)

    def box(x, y, w, h, r, c):
        d.rounded_rectangle((x * k, y * k, (x + w) * k, (y + h) * k), r * k, fill=c)

    def t(x, y, s, size, c, w="Regular", a="la"):
        d.text((x * k, y * k), s, font=f(size * k, w), fill=c, anchor=a)

    wht, mut, card, off = (236, 238, 243), (146, 152, 168), (25, 29, 39), (46, 51, 64)
    amb, org, blu, grn = (255, 184, 78), (255, 126, 72), (104, 176, 250), (84, 214, 146)
    t(24, 18, "21:42", 62, wht, "Light")
    t(210, 28, "Monday", 20, mut)
    t(210, 54, "26 October", 20, mut)
    box(560, 28, 188, 44, 22, card)
    d.ellipse((580 * k, 43 * k, 594 * k, 57 * k), fill=grn)
    t(608, 50, "Listening", 19, wht, "Medium", "lm")
    d.ellipse((860 * k, 34 * k, 892 * k, 66 * k), fill=amb)
    t(1000, 50, "14°", 34, wht, "Regular", "rm")
    for i, (name, on) in enumerate((("Living room", 1), ("Kitchen", 0), ("Hallway", 1), ("Bedroom", 0))):
        y = 150 + i * 108
        box(32, y, 288, 98, 16, amb if on else off)
        t(56, y + 24, name, 22, (30, 22, 8) if on else wht, "SemiBold")
        t(56, y + 56, "On, 60%" if on else "Off", 17, (92, 66, 20) if on else mut)
    t(32, 114, "LIGHTS", 15, amb, "SemiBold")
    box(352, 104, 320, 480, 22, card)
    t(376, 126, "CLIMATE", 15, org, "SemiBold")
    cx, cy, R = 512, 304, 112
    d.arc(((cx - R) * k, (cy - R) * k, (cx + R) * k, (cy + R) * k), 135, 405, fill=off, width=16 * k)
    d.arc(((cx - R) * k, (cy - R) * k, (cx + R) * k, (cy + R) * k), 135, 300, fill=org, width=16 * k)
    t(cx, 296, "21.0°", 50, wht, "SemiBold", "mm")
    t(cx, 340, "Now 20.4°", 18, mut, "Regular", "mm")
    for x, s in ((376, "−"), (520, "+")):
        box(x, 474, 128, 86, 16, off)
        t(x + 64, 516, s, 36, wht, "Medium", "mm")
    box(688, 104, 320, 232, 22, card)
    t(712, 126, "MUSIC", 15, blu, "SemiBold")
    box(712, 158, 92, 92, 14, (58, 92, 140))
    d.ellipse((736 * k, 182 * k, 780 * k, 226 * k), fill=(150, 196, 246))
    t(824, 170, "Evening mix", 22, wht, "SemiBold")
    t(824, 204, "Living room", 17, mut)
    box(712, 282, 272, 8, 4, off)
    box(712, 282, 118, 8, 4, blu)
    box(688, 352, 320, 232, 22, card)
    t(712, 374, "TIMERS", 15, grn, "SemiBold")
    t(712, 404, "Pasta", 20, mut)
    t(712, 432, "08:24", 56, wht, "Medium")
    box(712, 512, 128, 50, 14, off)
    t(776, 537, "Pause", 18, wht, "Medium", "mm")
    box(856, 512, 128, 50, 14, grn)
    t(920, 537, "+1 min", 18, (10, 34, 22), "SemiBold", "mm")
    save(im, slug, "panel.png", 0.84)


def deck():
    slug = "t-deck-max-inkdeck-meck"
    k = 4
    im = Image.new("L", (240 * k, 320 * k), 255)
    d = ImageDraw.Draw(im)
    d.text((12 * k, 8 * k), "letters/harbour.txt", font=f(11 * k, "Medium"), fill=0)
    d.text((228 * k, 8 * k), "82%", font=f(11 * k, "Medium"), fill=0, anchor="ra")
    d.line((12 * k, 27 * k, 228 * k, 27 * k), fill=0, width=k)
    d.text((12 * k, 38 * k), "The harbour", font=f(22 * k, "Bold"), fill=0)
    y = 74
    ft = f(15 * k, "Medium")
    for para in ("We walked down before the fog had lifted. The boats were still tied two deep.", "Nobody spoke until the kettle was on, and then everyone"):
        for line in wrap(d, para, ft, 214 * k):
            d.text((12 * k, y * k), line, font=ft, fill=0)
            end = d.textlength(line, font=ft)
            y += 22
        y += 8
    d.rectangle((12 * k + end + 8, (y - 28) * k, 12 * k + end + 16, (y - 11) * k), fill=0)
    d.line((12 * k, 292 * k, 228 * k, 292 * k), fill=0, width=k)
    d.text((12 * k, 298 * k), "412 words", font=f(11 * k, "Medium"), fill=0)
    d.text((228 * k, 298 * k), "saved", font=f(11 * k, "Medium"), fill=0, anchor="ra")
    save(im.convert("RGB"), slug, "page.png")
    # key legends: 66 x 34 mm at 40 px per mm, centred on the keyboard
    s = 40
    im = Image.new("RGB", (66 * s, 34 * s), (16, 17, 18))
    d = ImageDraw.Draw(im)
    rows = ["QWERTYUIOP", "ASDFGHJKL\u232b", "\u2325ZXCVBNM$\u21b5"]
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            x, y = (33 + (c - 4.5) * 6.2) * s, (17 - 12.2 + r * 7.65) * s
            if ch == "\u232b":
                d.line((x + 50, y, x - 46, y), fill=(236, 236, 232), width=9)
                d.line((x - 14, y - 32, x - 46, y, x - 14, y + 32), fill=(236, 236, 232), width=9)
            elif ch == "\u21b5":
                d.line((x + 40, y - 40, x + 40, y + 12, x - 40, y + 12), fill=(236, 236, 232), width=9)
                d.line((x - 12, y - 14, x - 40, y + 12, x - 12, y + 38), fill=(236, 236, 232), width=9)
            else:
                d.text((x, y), "alt" if ch == "\u2325" else ch, font=f(74 if ch == "\u2325" else 112, "SemiBold"), fill=(236, 236, 232), anchor="mm")
    y = (17 + 10.9) * s
    for x, tx in ((-21.4, "\u21e7"), (-13.5, "0"), (12.6, "sym"), (20.5, "\u21e7")):
        cx = (33 + x) * s
        if tx == "\u21e7":
            d.polygon([(cx, y - 40), (cx + 40, y + 4), (cx + 18, y + 4), (cx + 18, y + 38), (cx - 18, y + 38), (cx - 18, y + 4), (cx - 40, y + 4)], fill=(236, 236, 232))
        else:
            d.text((cx, y), tx, font=f(72, "SemiBold"), fill=(236, 236, 232), anchor="mm")
    cx = (33 - .5) * s
    d.line((cx - 150, y - 8, cx - 150, y + 24, cx + 150, y + 24, cx + 150, y - 8), fill=(236, 236, 232), width=9)
    save(im, slug, "keys.png")


def happy():
    slug = "kicad-happy-pcb-review"
    save(pcb("main"), slug, "board.png")
    W, H = 1480, 2100
    im = Image.new("RGB", (W, H), (226, 225, 219))
    d = ImageDraw.Draw(im)
    ink, mut = (28, 32, 34), (112, 116, 116)
    d.text((110, 110), "Board review", font=f(104, "Bold"), fill=ink)
    d.text((110, 244), "Sensor hub, rev A", font=f(52), fill=mut)
    d.line((110, 340, W - 110, 340), fill=ink, width=6)
    grn, amb, red = (40, 128, 86), (196, 128, 22), (190, 58, 44)
    rows = [(red, "Fix", "U3 feedback resistors", "Works out at 3.62 V, not 3.30 V"), (red, "Fix", "Y1 load capacitors", "18 pF fitted, 10 pF needed"),
            (amb, "Check", "USB data pair", "One line is 4 mm longer"), (amb, "Check", "C9 rating", "6.3 V part on a 5 V rail"),
            (grn, "OK", "Input filter", "Simulated: cuts off at 1.6 kHz"), (grn, "OK", "I2C pull-ups", "4.7 k, fine at 400 kHz")]
    for i, (c, tag, a, b) in enumerate(rows):
        y = 410 + i * 208
        d.rounded_rectangle((110, y, 330, y + 84), 42, fill=c)
        d.text((220, y + 42), tag, font=f(48, "SemiBold"), fill=(255, 255, 255), anchor="mm")
        d.text((376, y - 4), a, font=f(62, "SemiBold"), fill=ink)
        d.text((376, y + 78), b, font=f(48), fill=mut)
        d.line((110, y + 164, W - 110, y + 164), fill=(196, 195, 188), width=3)
    d.text((110, 1700), "Test first", font=f(62, "SemiBold"), fill=ink)
    for i, t in enumerate(("Measure 3.3 V before fitting U1", "Check the crystal starts")):
        y = 1800 + i * 90
        d.rectangle((114, y + 6, 160, y + 52), outline=ink, width=5)
        d.text((196, y - 2), t, font=f(50), fill=ink)
    save(im, slug, "review.png")


def kicad_mcp():
    slug = "kicad-mcp-server"
    save(pcb("therm"), slug, "board.png")
    W, H = 2560, 1600
    im = Image.new("RGB", (W, H), (24, 27, 34))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 84), fill=(38, 42, 52))
    for i, c in enumerate(((236, 98, 88), (240, 186, 76), (96, 196, 96))):
        d.ellipse((34 + i * 52, 26, 66 + i * 52, 58), fill=c)
    d.text((W / 2, 42), "thermometer", font=f(40, "Medium"), fill=(196, 202, 214), anchor="mm")
    lay = pcb("therm", s=34, copper=True)
    d.rectangle((0, 84, 1690, H), fill=(10, 13, 22))
    for x in range(40, 1690, 50):
        for y in range(124, H, 50):
            d.point((x, y), fill=(60, 66, 84))
    im.paste(lay, ((1690 - lay.width) // 2, 84 + (H - 84 - lay.height) // 2))
    d.rectangle(((1690 - lay.width) // 2 - 4, 84 + (H - 84 - lay.height) // 2 - 4, (1690 + lay.width) // 2 + 4, 84 + (H - 84 + lay.height) // 2 + 4), outline=(226, 206, 80), width=6)
    x = 1740
    d.rounded_rectangle((x, 150, W - 50, 440), 34, fill=(48, 86, 150))
    for i, t in enumerate(wrap(d, "Make a USB-C thermometer board with two buttons", f(52, "Medium"), 690)):
        d.text((x + 40, 182 + i * 72), t, font=f(52, "Medium"), fill=(255, 255, 255))
    for i, (t, s) in enumerate((("Schematic drawn", "20 parts"), ("Parts placed", "44 x 26 mm"), ("Tracks routed", "2 layers"), ("Rule check", "0 errors"))):
        y = 520 + i * 176
        d.rounded_rectangle((x, y, W - 50, y + 148), 28, fill=(40, 45, 56))
        d.ellipse((x + 36, y + 46, x + 92, y + 102), fill=(84, 200, 140))
        d.line((x + 50, y + 75, x + 60, y + 87, x + 79, y + 61), fill=(16, 40, 28), width=8)
        d.text((x + 124, y + 22), t, font=f(50, "SemiBold"), fill=(236, 239, 245))
        d.text((x + 124, y + 86), s, font=f(40), fill=(150, 158, 174))
    d.text((x, 1270), "Ready to open in KiCad", font=f(50, "Medium"), fill=(150, 220, 180))
    save(im, slug, "screen.png")


ALL = {"esp-claw-chat-programmed-board": claw, "xiaozhi-esp32-voice-assistant": xiaozhi, "agent-buddy-coding-agent-display": buddy,
       "openai-live-esp32-voice": live, "crowpanel-esphome-home-assistant-panel": crow, "t-deck-max-inkdeck-meck": deck,
       "kicad-happy-pcb-review": happy, "kicad-mcp-server": kicad_mcp}

if __name__ == "__main__":
    for s in sys.argv[2:] or ALL:
        ALL[s]()
