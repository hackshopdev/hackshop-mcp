"""Screen art for the library's CAD-built device pictures (see photoreal_scenes.py, hero-* scenes).

    python3 hero_screens.py DEST [--films]

Writes one folder per device because the device builders look a screen up by a fixed file name. Everything on the
screens is sample data. Colours: deep teal ground, mint, warm white, coral, amber.
"""
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE / "catalog"), str(HERE / "rooms")]
import desk_art  # noqa: E402
import legacy_screens  # noqa: E402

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


def epaper(paint, w, h, active=1.0):
    """The library's e-paper demo pages, drawn at the panel's own shape. active: the part of the window the panel fills."""
    s = legacy_screens.Screen(round(w * active), round(h * active), legacy_screens.PAPER)
    paint(s)
    img = Image.new("RGB", (w, h), legacy_screens.PAPER)
    img.paste(s.image, ((w - s.image.width) // 2, (h - s.image.height) // 2))
    return img


def reterminal_back(model, sku):
    """Icons and rating label on the reTerminal's back, 87.4 x 119.2 mm, placed as on Seeed's photo of it."""
    s, f = 20, desk_art.font
    img = Image.new("RGBA", (round(87.4 * s), round(119.2 * s)), (60, 62, 66, 0))
    d = ImageDraw.Draw(img)
    c, w = "#3c3e42", round(0.4 * s)

    def mm(*v):
        return [round(x * s) for x in v]

    def put(x, y, t, size, weight="regular", anchor="lm", fill=c):
        d.text(mm(x, y), t, font=f(round(size * s), weight), fill=fill, anchor=anchor)
    d.arc(mm(12.3, 4.2, 15.7, 7.6), 200, 340, fill=c, width=w)
    d.arc(mm(12.3, 4.2, 15.7, 7.6), 20, 160, fill=c, width=w)
    for x, k in ((22.6, 1), (36.0, -1)):  # previous and next arrows
        d.line(mm(x, 5.9, x + 4.6 * k, 5.9), fill=c, width=round(0.7 * s))
        d.polygon(mm(x - 0.2 * k, 5.9, x + 1.9 * k, 4.4, x + 1.9 * k, 7.4), fill=c)
    d.rounded_rectangle(mm(3.2, 24.4, 10.2, 30.0), radius=round(0.7 * s), outline=c, width=w)
    put(5.6, 27.3, "SD", 2.6, "medium", "mm")
    for i in range(3):
        d.rectangle(mm(8.0, 25.6 + 1.3 * i, 9.2, 26.3 + 1.3 * i), fill=c)
    put(6.7, 38.6, "ON", 2.3, "medium", "mm")
    d.rectangle(mm(4.8, 40.2, 8.6, 47.0), outline=c, width=w)
    d.rectangle(mm(5.4, 43.7, 8.0, 46.4), fill=c)
    put(6.7, 48.8, "OFF", 2.3, "medium", "mm")
    d.ellipse(mm(5.5, 52.4, 7.9, 54.8), outline=c, width=round(0.3 * s))
    d.ellipse(mm(6.1, 53.0, 7.3, 54.2), fill=c)
    d.polygon(mm(7.4, 58.0, 5.2, 61.0, 6.5, 61.0, 6.0, 63.4, 8.2, 60.1, 6.9, 60.1), fill=c)
    d.rounded_rectangle(mm(4.7, 67.0, 8.3, 76.0), radius=round(1.8 * s), outline=c, width=w)
    d.rounded_rectangle(mm(5.9, 68.6, 7.1, 74.4), radius=round(0.6 * s), outline=c, width=round(0.25 * s))
    put(6.7, 77.7, "USB", 2.3, "medium", "mm")
    d.rectangle(mm(81.2, 22.6, 85.0, 43.6), outline=c, width=round(0.25 * s))
    for i in range(8):
        d.rectangle(mm(82.4, 24.2 + 2.4 * i, 83.8, 25.5 + 2.4 * i), fill=c)
    d.rectangle(mm(13.0, 60.0, 75.4, 91.5), fill="#f4f4f2", outline="#9aa3bd", width=round(0.15 * s))
    ink = "#111214"
    put(15.2, 64.0, "seeed studio", 4.6, "bold", fill=ink)
    put(15.2, 68.6, f"reTerminal {model} ePaper Display", 2.7, "medium", fill=ink)
    put(15.2, 72.0, f"Model: {model}", 1.9, fill=ink)
    rng = random.Random(3)
    for y, t in ((76.2, f"SKU: {sku}"), (83.6, "S/N:")):
        x = 15.2
        while x < 36.5:
            b = float(rng.choice((0.2, 0.3, 0.5)))
            d.rectangle(mm(x, y, x + b, y + 3.6), fill=ink)
            x += b + float(rng.choice((0.2, 0.3, 0.4)))
        put(15.2, y + 5.1, t, 1.7, fill=ink)
    d.arc(mm(47.0, 73.2, 53.4, 79.6), 90, 270, fill=ink, width=round(0.8 * s))
    d.arc(mm(52.6, 73.2, 59.0, 79.6), 90, 270, fill=ink, width=round(0.8 * s))
    d.line(mm(52.9, 76.4, 55.4, 76.4), fill=ink, width=round(0.8 * s))
    d.polygon(mm(61.4, 74.2, 66.4, 74.2, 65.8, 79.6, 62.0, 79.6), outline=ink, width=round(0.3 * s))
    d.line(mm(60.6, 73.0, 67.2, 80.2), fill=ink, width=round(0.3 * s))
    d.line(mm(67.2, 73.0, 60.6, 80.2), fill=ink, width=round(0.3 * s))
    return img


def echo(h=960, sky=((46, 74, 104), (240, 160, 134)), sun="#fbe9cf", hills=("#8c5f6b", "#2f4458", "#152733")):
    """A bedside clock over hills: 960 x 480 panel on the Show 5, 1280 x 800 on the Show 8 (h=1200)."""
    img, d = canvas(1920, h)
    for y in range(h):
        t = y / h
        d.line([0, y, 1920, y], fill=tuple(round(a + (b - a) * t) for a, b in zip(*sky)))
    d.ellipse([1330, 220, 1570, 460], fill=sun)
    for pts, c in ((((0, 640), (330, 520), (640, 650), (980, 470), (1330, 640), (1640, 540), (1920, 650)), hills[0]),
                   (((0, 790), (420, 660), (820, 800), (1240, 640), (1560, 770), (1920, 690)), hills[1]),
                   (((0, 880), (520, 800), (1100, 900), (1500, 820), (1920, 880)), hills[2])):
        d.polygon([(x, y * h / 960) for x, y in (*pts, (1920, 960), (0, 960))], fill=c)
    img = img.filter(ImageFilter.GaussianBlur(1.2))
    d = ImageDraw.Draw(img)
    d.text((110, 90), "08:42", font=font(300, "demi"), fill=WHITE)
    d.text((124, 440), "Friday", font=font(96, "medium"), fill=WHITE)
    return img


def sticks3_labels(dest):
    """The StickS3's side and back labels, set from the wording legible in M5Stack's photos 08 and 11."""
    s = 60  # px per mm
    f = desk_art.font
    img, d = canvas(round(24.2 * s), round(5.8 * s), "#4b4c4e")
    w, hgt = img.size
    d.polygon([(w * 0.70, 0), (w, 0), (w, hgt), (w * 0.655, hgt)], fill="#0a8fd6")
    d.text((w * 0.335, hgt / 2), "STICK", font=f(round(4.6 * s), "light"), fill="#f3f3f3", anchor="mm")
    d.text((w * 0.84, hgt / 2), "S3", font=f(round(4.3 * s), "bold"), fill="#ffffff", anchor="mm")
    img.save(dest / "sticks3-side.png")

    img, d = canvas(round(20.7 * s), round(38.9 * s), "#f2f2f1")
    k = img.width / 678  # the photo's label is 678 px wide
    def box(x0, y0, x1, y1, fill, r=0):
        d.rounded_rectangle([x0 * k, y0 * k, x1 * k, y1 * k], radius=r * k, fill=fill)

    def put(x, y, t, size, fill="#1b1b1c", weight="bold", anchor="mm"):
        d.text((x * k, y * k), t, font=f(round(size * k), weight), fill=fill, anchor=anchor)
    cell = 678 / 8
    for i, t in enumerate(("G5", "G4", "G6", "G7", "G43", "G44", "G2", "G3")):
        box(i * cell, 0, (i + 1) * cell, 85, ("#c9c9c9", "#a9a9a9")[i % 2])
        put((i + 0.5) * cell, 43, t, 40 if len(t) < 3 else 32)
    for i, (t, bg, fg) in enumerate((("GND", "#080808", "#fff"), ("EXT5V", "#c8321c", "#fff"), ("G0", "#a9a9a9", "#1b1b1c"), ("G1", "#c9c9c9", "#1b1b1c"),
                                     ("G8", "#a9a9a9", "#1b1b1c"), ("BAT", "#f6bd12", "#1b1b1c"), ("3V3", "#e6186c", "#fff"), ("5VIN", "#96141a", "#fff"))):
        box(i * cell, 85, (i + 1) * cell, 170, bg)
        put((i + 0.5) * cell, 128, t, 40 if len(t) < 3 else 30 if len(t) < 5 else 25, fg)
    for x0, top, low, a, b in ((88, "IRTX", "G46", "#ee7f74", "#a5191d"), (497, "IRRX", "G42", "#58ab6b", "#0f6a35")):
        box(x0, 183, x0 + 93, 265, b, 10)
        box(x0, 183, x0 + 93, 226, a, 10)
        put(x0 + 46, 205, top, 32, "#ffffff", "medium")
        put(x0 + 46, 245, low, 34, "#ffffff")
    box(192, 185, 488, 260, "#0a8fd6")
    put(340, 223, "M5STICK·S3", 50, "#ffffff")
    for x, y, a, b in ((12, 276, "AW", "8737"), (113, 300, "ES", "8311")):
        box(x, y, x + 82, y + 80, "#3b3c3e", 10)
        put(x + 41, y + 26, a, 44, "#ffffff")
        put(x + 41, y + 61, b, 32, "#ffffff", "medium")
    for i, (a, b) in enumerate((("MCLK:", "G18"), ("DOUT:", "G14"), ("BCLK:", "G17"), ("LRCK:", "G15"), ("DIN:", "G16"))):
        put(300, 281 + 27 * i, a, 27, weight="regular", anchor="rm")
        put(303, 281 + 27 * i, b, 27, anchor="lm")
    box(367, 274, 665, 388, "#6a63f0", 6)
    box(374, 281, 658, 333, "#f7f7f7")
    put(516, 307, '1.14" IPS-LCD', 38)
    put(516, 361, "ST7789P3", 40, "#ffffff")
    box(370, 390, 663, 484, "#dcdcdc", 6)
    for i, t in enumerate(("MOSI:G39 RST:G21", "SCK:G40  CS:G41", "RS:G45  BL:G38")):
        put(516, 407 + 29 * i, t, 27, weight="medium")
    for x, y, a, b, c1, c2 in ((236, 402, "LDO", "SSP7615", "#a5191d", "#ee9a94"), (52, 570, "LDO", "SSP7615", "#a5191d", "#ee9a94"),
                               (246, 604, "SW", "AW35122", "#232324", "#cfcfcf"), (64, 760, "LDO", "SSP7615", "#a5191d", "#ee9a94"),
                               (268, 830, "DC/DC", "JW5712", "#d1306f", "#efa3bf"), (330, 940, "DC/DC", "SY7088", "#5c2d15", "#ee8d86"),
                               (6, 998, "CHG-IC", "LGS4056", "#c8321c", "#ee9a94")):
        box(x, y, x + 114, y + 68, c2, 8)
        box(x, y, x + 114, y + 35, c1, 8)
        put(x + 57, y + 18, a, 28, "#ffffff")
        put(x + 57, y + 51, b, 25)
    red, green = "#c8321c", "#17963f"
    for pts, c in (([(313, 470), (300, 520), (290, 560), (236, 600), (222, 650), (232, 720)], red), ([(166, 604), (198, 612), (200, 700), (200, 870), (170, 886)], red),
                   ([(200, 846), (262, 846)], red), ([(310, 798), (360, 806), (386, 850), (382, 930)], red), ([(34, 1090), (150, 1076), (280, 1050), (308, 980), (300, 920), (205, 890)], red),
                   ([(262, 520), (284, 480)], green), ([(368, 1130), (368, 1030)], green)):
        d.line([(x * k, y * k) for x, y in pts], fill=c, width=round(5 * k), joint="curve")
    for x, y, t, c in ((120, 436, "VBUS", red), (104, 554, "3V3_L1", red), (346, 562, "3V3_L3B", red), (280, 718, "3V3_L2", red), (134, 742, "3V3_L0", red), (113, 886, "VBUS", red),
                       (212, 552, "PM_L3B", green), (138, 676, "PM_3V3", green), (246, 760, "PM_3V3", green), (196, 930, "PM_ADC_EN", green), (175, 1016, "PM_ADC", green), (400, 1140, "PM_EXT5V", green)):
        put(x, y, t, 26, c)
    box(376, 590, 506, 728, "#d3341b", 14)
    for r in (22, 36, 50):
        d.arc([(441 - r) * k, (660 - r) * k, (441 + r) * k, (660 + r) * k], 200, 20, fill="#ffffff", width=round(8 * k))
    put(440, 750, "ESP32S3-N8R8", 29, weight="medium")
    put(664, 782, "Model Name: M5STICKS3", 27, weight="regular", anchor="rm")
    put(664, 522, "219-259730", 27, weight="regular", anchor="rm")
    put(594, 580, "FC", 84)
    for x in (590, 668):
        d.arc([(x - 62) * k, 624 * k, (x + 62) * k, 752 * k], 100, 260, fill="#1b1b1c", width=round(17 * k))
    d.line([612 * k, 688 * k, 660 * k, 688 * k], fill="#1b1b1c", width=round(16 * k))
    put(664, 822, "FCC ID:2AN3W", 27, weight="regular", anchor="rm")
    put(664, 854, "M5STICKS3", 27, weight="regular", anchor="rm")
    put(566, 940, "M5", 128, "#0a8fd6", "medium")
    put(566, 1020, "STACK", 45)
    box(8, 566 + 100, 84, 720, "#17963f", 6)
    put(46, 694, "PM", 40, "#ffffff", "medium")
    box(8, 462, 78, 520, "#6cc1ea", 8)
    put(43, 478, "BMI", 30)
    put(43, 506, "270", 28, weight="medium")
    for i, t in enumerate(("SCL:G48", "SDA:G47")):
        put(188, 486 + 29 * i, t, 28, weight="medium")
    v = Image.new("RGB", (round(168 * k), round(46 * k)), "#ea7ef0")
    ImageDraw.Draw(v).text((v.width / 2, v.height / 2), "KEY2:G12", font=f(round(32 * k), "bold"), fill="#1b1b1c", anchor="mm")
    img.paste(v.rotate(90, expand=True), (round(2 * k), round(741 * k)))
    box(8, 960, 72, 990, "#f0675f", 4)
    put(38, 930, "250mAh", 22, weight="medium")
    box(398, 1048, 664, 1104, "#3b6fae", 8)
    put(531, 1076, "KEY1:G11", 44, "#ffffff")
    for i, (a, t) in enumerate((("DM:", "G19"), ("DP:", "G20"))):
        put(112, 1100 + 26 * i, a + t, 26, weight="medium")
    for i, t in enumerate(("HOLD:BOOT", "Double:OFF", "Press:ON")):
        put(668, 1127 + 31 * i, t, 28, weight="medium", anchor="rm")
    put(60, 1150, "USB C", 24)
    put(158, 1166, "OTG/DATA", 25, weight="regular")
    put(140, 1214, "MIC", 26)
    put(338, 1180, "PORT.A", 40, weight="light")
    for i, (t, bg, fg) in enumerate((("GND", "#080808", "#fff"), ("EXT5V", "#c8321c", "#fff"), ("G9", "#f6bd12", "#1b1b1c"), ("G10", "#ffffff", "#1b1b1c"))):
        box(210 + 65 * i, 1203, 275 + 65 * i, 1256, bg)
        put(242 + 65 * i, 1230, t, 34 if len(t) < 4 and t != "GND" else 24 if t == "GND" else 19, fg)
    img.save(dest / "sticks3-back.png")


def stackchan_labels(dest):
    """StackChan's cheek sticker, reading upwards, and its approval label, from M5Stack's photos 08, 10 and 11."""
    s = 48  # px per mm
    w, h = round(40.3 * s), round(5.5 * s)
    img, d = canvas(w, h, "#f4f4f3")
    d.polygon([(w * 0.725, 0), (w, 0), (w, h), (w * 0.69, h)], fill="#3f3d3e")
    d.text((w * 0.355, h * 0.49), "StackChan", font=font(round(4.1 * s), "demi"), fill="#0c0c0d", anchor="mm")
    for x in (0.79, 0.925):  # the face: two eyes and a flat mouth
        d.ellipse([w * x - 0.52 * s, h * 0.36 - 0.52 * s, w * x + 0.52 * s, h * 0.36 + 0.52 * s], fill="#f4f4f3")
    d.rectangle([w * 0.812, h * 0.70, w * 0.903, h * 0.78], fill="#f4f4f3")
    img.rotate(90, expand=True).save(dest / "stackchan-side.png")
    desk_art.cores3_approval("#e4e5e5", "219-269152", "2AN3WM5STACKCHAN").save(dest / "stackchan-ce.png")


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
    stackchan_labels(dest / "m5stack-stackchan")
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
    desk_art.cores3_labels(dest / "m5stack-cores3")
    save("seeed-reterminal-e1001", "screen-fridge-calendar.png", epaper(legacy_screens.forecast, 2400, 1440))
    save("seeed-reterminal-e1001", "ret-back.png", reterminal_back("E1001", "100073581"))
    save("seeed-reterminal-e1002", "ret-back.png", reterminal_back("E1002", "104991003"))
    save("seeed-reterminal-e1002", "screen-week.png", epaper(legacy_screens.week, 2400, 1440, 160 / 163.2))
    save("amazon-echo-show-5-2nd-gen-techo5", "screen-old-echo-muse-speaker.png", echo())
    save("amazon-echo-show-5-1st-gen-techo5", "screen-old-echo-muse-speaker.png",
         echo(sky=((24, 78, 92), (168, 214, 196)), sun="#fdf3d8", hills=("#5f9b98", "#2b6469", "#12363e")))
    save("amazon-echo-show-8-1st-gen-techo5", "screen-old-echo-muse-speaker.png",
         echo(1200, ((58, 62, 104), (232, 186, 176)), "#fff0dc", ("#94809c", "#4d5479", "#20294a")))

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
    sticks3_labels(dest / "m5stack-sticks3")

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
