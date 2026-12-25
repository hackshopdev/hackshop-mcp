"""Screens and labels for desk.py.   python3 scripts/blender/rooms/desk_art.py DEST

Sample data only. Every screen is painted on the panel's real pixel grid, several image pixels per panel pixel.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HELV = "/System/Library/Fonts/HelveticaNeue.ttc"
FACE = {"regular": 0, "bold": 1, "medium": 10, "light": 7}
MONO = "/System/Library/Fonts/Menlo.ttc"


def font(size, weight="regular"):
    return ImageFont.truetype(HELV, size, index=FACE[weight])


# ---------------------------------------------------------------- Ulanzi TC001: 32 x 8 cells

GLYPH = {"B": "1110 1001 1110 1001 1001 1110", "U": "1001 1001 1001 1001 1001 0110", "S": "0111 1000 0110 0001 0001 1110",
         "Y": "101 101 101 010 010 010"}


def tc001(dest):
    amber, white = (255, 136, 4), (226, 233, 255)
    cells = {}
    dot = ["011110", "111111", "111111", "111111", "111111", "011110"]
    for r, row in enumerate(dot):
        for c, on in enumerate(row):
            if on == "1":
                cells[(c + 1, r + 1)] = amber
    x = 11
    for ch in "BUSY":
        rows = GLYPH[ch].split()
        for r, row in enumerate(rows):
            for c, on in enumerate(row):
                if on == "1":
                    cells[(x + c, r + 1)] = white
        x += len(rows[0]) + 1
    k = 24  # image pixels per mm
    W, H, pitch, cell = 196.9, 66.55, 5.45, 4.95
    w, h = round(W * k), round(H * k)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32) / k
    u, v = (xx - (W - 32 * pitch) / 2) / pitch, (yy - (H - 8 * pitch) / 2) / pitch
    cx, cy = np.floor(u), np.floor(v)
    fx, fy = (u - cx - 0.5) * pitch, (v - cy - 0.5) * pitch  # mm from the cell's middle
    soft = lambda d: np.clip((cell / 2 - d) / 0.22 + 0.5, 0, 1)
    mask = soft(np.abs(fx)) * soft(np.abs(fy)) * ((cx >= 0) & (cx < 32) & (cy >= 0) & (cy < 8))
    # one LED behind a diffuser: hot in the middle, falling off to the walls
    fall = 0.36 + 0.64 * np.exp(-(fx ** 2 + fy ** 2) / (2 * 1.45 ** 2))
    rng = np.random.default_rng(4)
    img = np.zeros((h, w, 3), np.float32)
    for (c, r), col in cells.items():
        on = (cx == c) & (cy == r)
        lin = (np.array(col, np.float32) / 255) ** 2.2 * rng.uniform(0.93, 1.05)
        img[on] = (mask * fall)[on][:, None] * lin
    glow = np.asarray(Image.fromarray((img * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2 * k)), np.float32) / 255
    img = np.clip(img + 0.035 * glow, 0, 1)
    Image.fromarray((img ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)).save(dest / "tc001-front.png")
    # the panel in daylight: smoked black, the unlit cells just visible
    base = 0.0045 + mask * 0.011
    base = np.repeat(base[..., None], 3, -1) * np.array([1.0, 1.0, 1.04])
    Image.fromarray((base ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)).save(dest / "tc001-base.png")


# ---------------------------------------------------------------- M5Stack CoreS3: 320 x 240


def buddy(dest):
    s = 8
    img = Image.new("RGB", (320 * s, 240 * s), "#10204a")
    d = ImageDraw.Draw(img)
    eye = "#f4f6ff"
    for x in (104, 216):
        d.ellipse([(x - 21) * s, (92 - 27) * s, (x + 21) * s, (92 + 27) * s], fill=eye)
    d.arc([(160 - 38) * s, (138 - 34) * s, (160 + 38) * s, (138 + 34) * s], 25, 155, fill=eye, width=9 * s)
    for a in (25, 155):
        x, y = 160 + (38 - 4.5) * np.cos(np.radians(a)), 138 + (34 - 4.5) * np.sin(np.radians(a))
        d.ellipse([(x - 4.4) * s, (y - 4.4) * s, (x + 4.4) * s, (y + 4.4) * s], fill=eye)
    grid(img, s).save(dest / "buddy.png")


def grid(img, s, dark=0.86):
    """The panel's own pixels: the art resampled to them, with the hairline between."""
    w, h = img.width // s, img.height // s
    small = img.resize((w, h), Image.LANCZOS).resize(img.size, Image.NEAREST)
    a = np.asarray(small).astype(np.float32)
    a[:, ::s] *= dark
    a[::s, :] *= dark
    return Image.fromarray(a.astype(np.uint8))


# ---------------------------------------------------------------- SenseCAP Indicator: 480 x 480


def indicator(dest):
    s = 6
    img = Image.new("RGB", (480 * s, 480 * s), "#0b1216")
    d = ImageDraw.Draw(img)

    def t(x, y, text, size, weight="regular", fill="#f2f5f4", anchor="ls"):
        f = font(size * s, weight)
        d.text((x * s, y * s), text, font=f, fill=fill, anchor=anchor)
        return f.getlength(text) / s
    t(34, 62, "Office air", 27, "medium")
    t(446, 62, "14:20", 25, fill="#93a5a8", anchor="rs")
    w = t(34, 128, "CO", 27, "medium", "#7fdcae")
    t(35 + w, 135, "2", 18, "medium", "#7fdcae")
    w = t(28, 248, "812", 132, "bold")
    t(28 + w + 14, 248, "ppm", 32, fill="#93a5a8")
    d.rounded_rectangle([34 * s, 280 * s, 446 * s, 292 * s], 6 * s, fill="#223036")
    d.rounded_rectangle([34 * s, 280 * s, (34 + 412 * 0.35) * s, 292 * s], 6 * s, fill="#7fdcae")
    for x, v, n in ((34, "21.4 °C", "Temperature"), (246, "43 %", "Humidity")):
        d.rounded_rectangle([x * s, 330 * s, (x + 200) * s, 446 * s], 14 * s, fill="#152126")
        t(x + 20, 366, n, 20, fill="#93a5a8")
        t(x + 20, 420, v, 42, "medium")
    grid(img, s, 0.9).save(dest / "indicator.png")


# ---------------------------------------------------------------- SenseCAP Watcher: round 412 x 412


def watcher(dest):
    s = 6
    img = Image.new("RGB", (412 * s, 412 * s), "#000000")
    d = ImageDraw.Draw(img)
    eye = "#effaf2"
    for x in (142, 270):
        d.rounded_rectangle([(x - 25) * s, 118 * s, (x + 25) * s, 226 * s], 25 * s, fill=eye)
    d.arc([(206 - 42) * s, 214 * s, (206 + 42) * s, 286 * s], 24, 156, fill=eye, width=11 * s)
    for a in (24, 156):
        x, y = 206 + 36.5 * np.cos(np.radians(a)), 250 + 30.5 * np.sin(np.radians(a))
        d.ellipse([(x - 5.4) * s, (y - 5.4) * s, (x + 5.4) * s, (y + 5.4) * s], fill=eye)
    grid(img, s, 0.9).save(dest / "watcher.png")


# ---------------------------------------------------------------- props


CODE = """from board import Matrix, wifi
from agents import poll

AMBER = (255, 150, 18)
GREEN = (60, 200, 110)

matrix = Matrix(width=32, height=8)


def show(state):
    matrix.clear()
    if state == "busy":
        matrix.dot(x=1, y=1, size=6, color=AMBER)
        matrix.text("BUSY", x=11, y=1)
    elif state == "done":
        matrix.dot(x=1, y=1, size=6, color=GREEN)
        matrix.text("DONE", x=11, y=1)
    matrix.show()


def main():
    wifi.connect()
    last = None
    while True:
        state = poll(every=2.0)
        if state != last:
            show(state)
            last = state


main()"""


def editor(dest):
    s = 2
    W, H = 1920 * s, 1080 * s
    img = Image.new("RGB", (W, H), "#161b22")
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 330 * s, H], fill="#11151b")
    f, u = ImageFont.truetype(MONO, 25 * s), font(22 * s)
    for i, (n, ind) in enumerate((("status-board", 0), ("lib", 1), ("board.py", 2), ("agents.py", 2), ("main.py", 1), ("settings.toml", 1), ("README.md", 1))):
        y = (76 + i * 40) * s
        if n == "main.py":
            d.rectangle([0, y - 7 * s, 330 * s, y + 32 * s], fill="#232b36")
        d.text(((28 + ind * 24) * s, y), n, font=u, fill="#aab4c0")
    kw = {"from", "import", "def", "if", "elif", "while", "True", "None"}
    import re
    for i, line in enumerate(CODE.split("\n")):
        y = (30 + i * 34) * s
        d.text((388 * s, y), f"{i + 1:>2}", font=f, fill="#4a5564", anchor="ra")
        x = 420 * s
        for tok in re.findall(r'\s+|"[^"]*"|\w+|[^\w\s]', line):
            c = "#d9a1ff" if tok in kw else "#a5d6a0" if tok.startswith('"') else "#f0b775" if re.match(r"\d", tok) else \
                "#8cc4ff" if re.search(re.escape(tok) + r"\(", line) and tok.isidentifier() else "#d5dbe3"
            d.text((x, y), tok, font=f, fill=c)
            x += f.getlength(tok)
    d.rectangle([0, H - 34 * s, W, H], fill="#1f6f5c")
    d.text((24 * s, H - 30 * s), "main", font=u, fill="#e8f3ee")
    d.text((W - 24 * s, H - 30 * s), "Ln 12, Col 5     Python", font=u, fill="#e8f3ee", anchor="ra")
    img.save(dest / "editor.png")


def cores3_approval(paper="#c9cacc", approval="219-239073", fcc="2AN3WCORES3"):
    """The approval label on the CoreS3's upper edge, set from the wording legible in M5Stack's photo."""
    s = 80  # px per mm
    img = Image.new("RGB", (int(15.8 * s), int(12.1 * s)), paper)
    d = ImageDraw.Draw(img)
    ink = "#17181a"
    lw = int(0.62 * s)
    for x in (2.6, 7.2):  # CE mark: two arcs, bar in the E
        d.arc([(x - 2.2) * s, 0.9 * s, (x + 2.6) * s, 5.7 * s], 100, 260, fill=ink, width=lw)
    d.line([5.6 * s, 3.3 * s, 7.6 * s, 3.3 * s], fill=ink, width=lw)
    d.line([9.2 * s, 1.1 * s, 12.0 * s, 5.4 * s], fill=ink, width=8)  # crossed bin
    d.line([12.0 * s, 1.1 * s, 9.2 * s, 5.4 * s], fill=ink, width=8)
    d.polygon([(9.7 * s, 1.9 * s), (11.5 * s, 1.9 * s), (11.2 * s, 4.6 * s), (10.0 * s, 4.6 * s)], outline=ink, width=8)
    d.rectangle([9.4 * s, 1.5 * s, 11.8 * s, 1.85 * s], fill=ink)
    d.rectangle([8.8 * s, 6.5 * s, 12.6 * s, 7.1 * s], fill=ink)
    d.rectangle([12.9 * s, 0, 15.8 * s, 7.6 * s], fill="#8f9194")
    t = Image.new("L", (int(7.6 * s), int(2.9 * s)), 0)
    ImageDraw.Draw(t).text((t.width / 2, t.height / 2), "CoreS3", font=font(int(1.95 * s), "bold"), fill=255, anchor="mm")
    t = t.rotate(90, expand=True)
    img.paste(ink, (int(12.9 * s), 0), t)
    d.text((0.5 * s, 9.5 * s), "FC", font=font(int(2.7 * s), "bold"), fill=ink, anchor="ls")
    d.text((4.4 * s, 9.6 * s), approval, font=font(int(2.05 * s)), fill=ink, anchor="ls")
    d.text((7.9 * s, 11.5 * s), f"FCC ID: {fcc}", font=font(int(1.34 * s)), fill=ink, anchor="ms")
    return img


def cores3_labels(dest):
    """All the printed labels on the CoreS3's upper edge."""
    s, ink = 80, "#17181a"
    cores3_approval().save(dest / "cores3-ce.png")
    for name, bg, title, pins in (("c", "#2f93d0", "PORT. C", "RTVG"), ("b", "#101012", "PORT. B", "IOVG")):
        img = Image.new("RGB", (int(10.0 * s), int(3.9 * s)), bg)
        d = ImageDraw.Draw(img)
        d.text((5.0 * s, 1.0 * s), title, font=font(int(1.7 * s), "bold"), fill="#ffffff", anchor="mm")
        for k, (ch, c, fg) in enumerate(zip(pins, ("#ffffff", "#f2b61c", "#c93a1c", "#0c0c0c"), (ink, ink, "#ffffff", "#ffffff"))):
            d.rectangle([k * 2.5 * s, 1.95 * s, (k + 1) * 2.5 * s, 3.9 * s], fill=c)
            d.text(((k + 0.5) * 2.5 * s, 2.95 * s), ch, font=font(int(1.6 * s), "bold"), fill=fg, anchor="mm")
        img.save(dest / f"cores3-port-{name}.png")


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for f in (tc001, buddy, indicator, watcher, editor, cores3_labels):
        f(out)
    print("painted", *sorted(p.name for p in out.glob("*.png")))
