"""Screen art for the library's CAD-built device pictures (see photoreal_scenes.py, hero-* scenes).

    python3 hero_screens.py DEST [--films]

Writes one folder per device because the device builders look a screen up by a fixed file name. Everything on the
screens is sample data. Colours: deep teal ground, mint, warm white, coral, amber.
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

INK, TEAL, MINT, WHITE, CORAL, AMBER = "#07181c", "#12323a", "#9ad7bd", "#f4efe6", "#ee8b73", "#e9b872"
AVENIR = "/System/Library/Fonts/Avenir Next.ttc"
WEIGHT = {"regular": 7, "medium": 5, "demi": 2, "bold": 0}


def font(size, weight="demi"):
    return ImageFont.truetype(AVENIR, size, index=WEIGHT[weight])


def canvas(w, h, bg=INK):
    img = Image.new("RGB", (w, h), bg)
    return img, ImageDraw.Draw(img)


def ctext(d, x, y, s, f, fill):
    d.text((x, y), s, font=f, fill=fill, anchor="mm")


def mic(d, x, y, k, fill):
    d.rounded_rectangle([x - 26 * k, y - 62 * k, x + 26 * k, y + 22 * k], radius=26 * k, fill=fill)
    d.arc([x - 48 * k, y - 40 * k, x + 48 * k, y + 52 * k], 0, 180, fill=fill, width=int(11 * k))
    d.line([x, y + 52 * k, x, y + 82 * k], fill=fill, width=int(11 * k))
    d.line([x - 30 * k, y + 82 * k, x + 30 * k, y + 82 * k], fill=fill, width=int(11 * k))


def bloom(img, r=10, a=0.22):
    glow = img.filter(ImageFilter.GaussianBlur(r))
    return Image.blend(img, Image.composite(glow, img, Image.new("L", img.size, 128)), a)


def face(w, h, k=1.0, cy=None, eyes=WHITE, bg="#000000"):
    img, d = canvas(w, h, bg)
    x, y = w / 2, h / 2 if cy is None else cy
    for s in (-1, 1):
        d.rounded_rectangle([x + s * 150 * k - 48 * k, y - 120 * k, x + s * 150 * k + 48 * k, y + 40 * k], radius=48 * k, fill=eyes)
        d.ellipse([x + s * 150 * k + 2 * k, y - 100 * k, x + s * 150 * k + 34 * k, y - 68 * k], fill=bg)
    d.arc([x - 82 * k, y + 14 * k, x + 82 * k, y + 142 * k], 22, 158, fill=eyes, width=int(24 * k))
    return bloom(img)


def signal(t):
    """The focus beacon: rings leave the dot and fade. t runs 0..1 and loops."""
    img, d = canvas(720, 720, INK)
    for p in ((t + k / 3) % 1 for k in range(3)):
        r, a = 40 + 176 * p, (1 - p) ** 1.4 * min(1, p * 8)
        c = tuple(round(x + (y - x) * a) for x, y in zip((7, 24, 28), (238, 139, 115)))
        d.ellipse([360 - r, 280 - r, 360 + r, 280 + r], outline=c, width=max(2, round(13 * (1 - p) + 3)))
    d.ellipse([334, 254, 386, 306], fill=CORAL)
    ctext(d, 360, 566, "FOCUS", font(124, "demi"), WHITE)
    ctext(d, 360, 660, "until 11:30", font(48, "medium"), MINT)
    return bloom(img, 6, 0.18)


def tally(n, press=0.0):
    """The parts counter: a big number, the two key hints and a ring that flashes when a key is pressed."""
    img, d = canvas(1024, 1024, "#000000")
    ring = tuple(round(a + (b - a) * press) for a, b in zip((24, 68, 72), (154, 215, 189)))
    d.ellipse([40, 40, 984, 984], outline=ring, width=round(12 + 16 * press))
    ctext(d, 512, 236, "Screws", font(88, "medium"), MINT)
    ctext(d, 512, 500, str(n), font(400, "demi"), WHITE)
    d.rounded_rectangle([282, 744, 482, 834], radius=45, fill=AMBER)
    d.rounded_rectangle([542, 744, 742, 834], radius=45, fill="#5a92e6")
    ctext(d, 382, 788, "+1", font(64, "bold"), INK)
    ctext(d, 642, 788, "-1", font(64, "bold"), INK)
    return bloom(img, 6, 0.15)


def films(dest):
    (dest / "signal").mkdir(parents=True, exist_ok=True)
    (dest / "counter").mkdir(parents=True, exist_ok=True)
    for f in range(120):
        signal((f / 40) % 1).save(dest / "signal" / f"f{f:03d}.png")
        # +1 every 20 frames up to 14, then one -1 brings the loop back towards the start
        n, since = 9 + min(f // 20, 5), f % 20
        tally(n, max(0.0, 1 - since / 9) if f >= 20 else 0.0).save(dest / "counter" / f"f{f:03d}.png")


def main(dest):
    def save(dev, name, img):
        (dest / dev).mkdir(parents=True, exist_ok=True)
        img.save(dest / dev / name)

    save("geekmagic-smalltv-ultra", "screen-smalltv.png", signal(0.55))
    save("m5stack-stackchan", "screen-desk-buddy.png", face(1280, 960, 1.55, 470))
    save("seeed-sensecap-watcher", "screen-body-camera.png", face(1024, 1024, 1.25, 500, MINT))
    save("waveshare-esp32-s3-touch-amoled-1-75c", "screen-ai-charm.png", face(1024, 1024, 1.3, 500, MINT, "#000000"))

    img, d = canvas(1280, 960, TEAL)
    d.text((80, 66), "Up next", font=font(64, "medium"), fill=MINT)
    d.text((1200, 66), "9:41", font=font(64, "medium"), fill=WHITE, anchor="ra")
    d.text((74, 180), "10:30", font=font(236, "demi"), fill=WHITE)
    d.text((80, 478), "Design review", font=font(104, "medium"), fill=WHITE)
    d.rounded_rectangle([80, 690, 1200, 712], radius=11, fill="#2a535c")
    d.rounded_rectangle([80, 690, 780, 712], radius=11, fill=CORAL)
    d.text((80, 766), "in 49 min", font=font(72, "medium"), fill=MINT)
    save("m5stack-cores3", "screen-desk-buddy.png", img)

    # the /uses/muse-stopwatch scene: the same watch as a push-to-talk remote
    img, d = canvas(1024, 1024, "#000000")
    d.ellipse([54, 54, 970, 970], outline="#1d4a4a", width=16)
    d.arc([54, 54, 970, 970], -150, -30, fill=MINT, width=16)
    d.ellipse([512 - 196, 392 - 196, 512 + 196, 392 + 196], fill=MINT)
    mic(d, 512, 374, 1.5, INK)
    ctext(d, 512, 728, "Hold to talk", font(118, "medium"), WHITE)
    save("scene-muse-stopwatch", "screen-muse-stopwatch.png", bloom(img))

    img, d = canvas(540, 960, INK)
    for r, c in ((196, "#143b40"), (160, "#24605f")):
        d.ellipse([270 - r, 350 - r, 270 + r, 350 + r], fill=c)
    d.ellipse([270 - 122, 350 - 122, 270 + 122, 350 + 122], fill=MINT)
    mic(d, 270, 338, 0.92, INK)
    ctext(d, 270, 664, "Hold", font(112), WHITE)
    ctext(d, 270, 784, "to talk", font(92, "medium"), WHITE)
    save("m5stack-sticks3", "screen-push-to-talk-remote.png", bloom(img))

    # The StickC builder lays landscape art on the portrait panel, so draw upright and turn the result.
    img, d = canvas(675, 1200, "#ef9f38")
    ctext(d, 337, 250, "Claude", font(168, "bold"), "#2a1405")
    ctext(d, 337, 424, "needs", font(150, "demi"), "#2a1405")
    ctext(d, 337, 580, "you", font(150, "demi"), "#2a1405")
    d.rounded_rectangle([54, 838, 621, 1040], radius=101, fill="#2a1405")
    ctext(d, 337, 934, "Approve", font(124, "demi"), "#fff4e2")
    save("m5stack-stickc-plus2", "screen-claude-lamp.png", img.rotate(90, expand=True))

    img, d = canvas(1024, 1024, "#000000")
    for i in range(60):
        a = math.radians(i * 6)
        r0, w = (440, 12) if i % 5 == 0 else (462, 5)
        d.line([512 + r0 * math.sin(a), 512 - r0 * math.cos(a), 512 + 486 * math.sin(a), 512 - 486 * math.cos(a)],
               fill=WHITE if i % 5 == 0 else "#5d7274", width=w)
    d.arc([92, 92, 932, 932], -90, 162, fill=MINT, width=22)
    ctext(d, 512, 486, "00:42", font(272, "demi"), WHITE)
    ctext(d, 512, 672, "Lap 1", font(82, "medium"), MINT)
    save("m5stack-stopwatch", "screen-muse-stopwatch.png", bloom(img, 6, 0.15))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
    if "--films" in sys.argv:
        films(Path(sys.argv[1]))
