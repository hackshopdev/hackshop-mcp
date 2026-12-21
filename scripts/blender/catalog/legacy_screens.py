"""Paint the demo screens for the studio boards (legacy-render.py maps them on).

    python3 legacy_screens.py GLB_DIR OUT_DIR

Reads each board's .parts.json for the panel shape and writes OUT_DIR/<id>.png.
Demo data only: no names, no brands. Uses the Inter font that ships with
Blender; set SCREEN_FONT to use another file.
"""
import json
import math
import os
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFont

FONT = os.environ.get("SCREEN_FONT") or next(
    (str(p) for p in Path("/Applications/Blender.app/Contents/Resources").glob("*/datafiles/fonts/Inter.woff2")), "")
# The same colors as the other gallery screens (displays.py PALETTE).
NAVY, INK, IVORY = "#122a37", "#2b4654", "#f4f1e6"
MINT, AMBER, CLAY, BLUE = "#75e7b9", "#ffc771", "#f18a76", "#5db0de"
PAPER, BLACK, GREY = "#e4e3da", "#20211f", "#6f6f69"


class Screen:
    """Coordinates and sizes are in hundredths of the short edge."""

    def __init__(self, w, h, background):
        self.w, self.h = w, h
        self.u = min(w, h) / 100
        self.W, self.H = w / self.u, h / self.u
        self.image = Image.new("RGB", (w, h), background)
        self.draw = ImageDraw.Draw(self.image)

    def px(self, *values):
        return [v * self.u for v in values]

    def text(self, x, y, body, size, color, weight=500, anchor="mm"):
        font = ImageFont.truetype(FONT, round(size * self.u))
        try:
            axes = font.get_variation_axes()
            font.set_variation_by_axes([weight if b"eight" in a["name"] else a["default"] for a in axes])
        except OSError:
            pass
        self.draw.text(self.px(x, y), body, font=font, fill=color, anchor=anchor)

    def bar(self, x, y, w, h, color, r=None):
        self.draw.rounded_rectangle(self.px(x, y, x + w, y + h), fill=color,
                                    radius=min(w, h) / 2 * self.u if r is None else r * self.u)

    def dot(self, x, y, r, color):
        self.draw.ellipse(self.px(x - r, y - r, x + r, y + r), fill=color)

    def ring(self, x, y, r, width, color, start=0, end=360):
        self.draw.arc(self.px(x - r, y - r, x + r, y + r), start - 90, end - 90,
                      fill=color, width=round(width * self.u))
        if end - start < 360:
            for a in (start, end):
                t = math.radians(a - 90)
                self.dot(x + (r - width / 2) * math.cos(t), y + (r - width / 2) * math.sin(t), width / 2, color)

    def line(self, points, width, color):
        self.draw.line([tuple(self.px(*p)) for p in points], fill=color, width=max(1, round(width * self.u)), joint="curve")

    def wave(self, x, y, w, values, color, accent=None):
        step = w / len(values)
        for i, v in enumerate(values):
            self.bar(x + i * step + step * .2, y - v / 2, step * .6, v, accent if accent and i == len(values) // 2 else color)


WAVE = (10, 18, 30, 22, 40, 52, 34, 46, 28, 36, 20, 12, 8)


def listening(s):
    s.text(50, 20, "LISTENING", 9.5, MINT, 600)
    s.wave(12, 53, 76, WAVE, BLUE, AMBER)
    for i in range(3):
        s.dot(42 + i * 8, 87, 1.9, IVORY if i == 1 else INK)


def climate(s):
    s.text(50, 26, "ROOM", 11, MINT, 600)
    s.text(50, 58, "21.6°", 34, IVORY, 500)
    s.bar(14, 80, 72, 1, INK)
    for i, v in enumerate((16, 24, 20, 32, 40, 36, 28)):
        s.bar(14 + i * 10.6, 142 - v, 8, v, AMBER if i == 4 else BLUE, 2)
    s.text(50, 160, "48% RH", 12, IVORY, 500)


def lamp(s):
    s.text(50, 24, "LAMP", 13, AMBER, 600)
    s.bar(29, 40, 42, 84, INK, 12)
    s.bar(29, 66, 42, 58, AMBER, 12)
    s.bar(40, 72, 20, 2.6, NAVY)
    s.text(50, 148, "70%", 24, IVORY, 500)


def voice_note(s):
    s.text(50, 24, "VOICE NOTE", 11, MINT, 600)
    s.text(50, 50, "00:12", 28, IVORY, 500)
    s.wave(10, 92, 80, WAVE[2:11], BLUE, AMBER)
    s.ring(50, 145, 17, 3, INK)
    s.dot(50, 145, 11, CLAY)


def air_quality(s):
    s.text(8, 13, "AIR QUALITY", 6, MINT, 600, "lm")
    s.text(92, 13, "08:42", 6.4, IVORY, 500, "rm")
    for i, (head, value, unit, color, level) in enumerate((
            ("CO2", "620", "ppm", MINT, .45), ("TEMP", "21.6", "°C", AMBER, .6),
            ("HUMIDITY", "48", "%", BLUE, .48), ("LIGHT", "310", "lux", CLAY, .35))):
        x, y = 7 + (i % 2) * 44.5, 23 + (i // 2) * 36
        s.bar(x, y, 41.5, 33, INK, 4)
        s.text(x + 5, y + 7, head, 4.4, color, 600, "lm")
        s.text(x + 5, y + 18, value, 10.5, IVORY, 500, "lm")
        s.text(x + 37, y + 19.5, unit, 4.2, IVORY, 400, "rm")
        s.bar(x + 5, y + 27, 31.5, 1.6, NAVY)
        s.bar(x + 5, y + 27, 31.5 * level, 1.6, color)


def eyes(s):
    for x in (33, 67):
        s.bar(x - 9, 32, 18, 32, MINT, 9)
        s.dot(x + 2.5, 41, 3.2, NAVY)
    s.ring(50, 68, 11, 2.4, MINT, 135, 225)


def talk(s):
    s.text(50, 20, "ASK AWAY", 8.5, MINT, 600)
    y = s.H / 2 + 1
    s.dot(50, y, 27, INK)
    s.dot(50, y, 21, CLAY)
    s.bar(45.6, y - 12, 8.8, 15, IVORY)
    s.ring(50, y - 1, 8.4, 1.7, IVORY, 95, 265)
    s.bar(49.1, y + 7, 1.8, 5, IVORY)
    s.text(50, s.H - 14, "HOLD TO TALK", 6.6, IVORY, 500)


def focus(s):
    s.ring(50, 50, 43, 4, INK)
    s.ring(50, 50, 43, 4, AMBER, 0, 245)
    s.text(50, 31, "FOCUS", 7.5, MINT, 600)
    s.text(50, 51, "17:05", 23, IVORY, 500)
    s.text(50, 69, "OF 25 MIN", 5.8, IVORY, 400)


def forecast(s):
    s.text(9, 13, "TODAY", 6.4, BLACK, 600, "lm")
    s.text(s.W - 9, 13, "08:42", 6.4, BLACK, 500, "rm")
    s.bar(9, 20, s.W - 18, .7, BLACK)
    s.dot(29, 41, 9, BLACK)
    s.dot(29, 41, 7.6, PAPER)
    for i in range(8):
        a = i * math.pi / 4
        s.line([(29 + 12 * math.cos(a), 41 + 12 * math.sin(a)), (29 + 16 * math.cos(a), 41 + 16 * math.sin(a))], 1.5, BLACK)
    s.text(51, 41, "18°", 25, BLACK, 500, "lm")
    s.text(s.W - 9, 35, "Clear until 16:00", 5.6, BLACK, 500, "rm")
    s.text(s.W - 9, 46, "Wind 9 km/h", 5.6, BLACK, 400, "rm")
    days = (("TUE", 17, 10), ("WED", 15, 9), ("THU", 19, 11), ("FRI", 21, 12), ("SAT", 18, 10))
    step = (s.W - 18) / 5
    s.bar(9, 63, s.W - 18, .4, BLACK)
    for i, (day, high, low) in enumerate(days):
        x = 9 + step * (i + .5)
        s.text(x, 69, day, 4.8, BLACK, 600)
        s.text(x, 77.5, f"{high}°", 8, BLACK, 500)
        s.text(x, 86, f"{low}°", 4.8, GREY, 500)


def week(s):
    red, yellow, blue, green = "#b8463c", "#d9a92e", "#3f6fae", "#4b8a5c"
    s.text(9, 13, "THIS WEEK", 7, BLACK, 600, "lm")
    s.text(s.W - 9, 13, "21 - 25", 6.4, BLACK, 500, "rm")
    step = (s.W - 18) / 5
    plan = ((("Swim", 34, 16, blue), ("Dinner", 74, 14, red)), (("Dentist", 44, 14, yellow),),
            (("Football", 34, 20, green), ("Bins out", 78, 12, blue)), (("Library", 52, 16, red),),
            (("Bake sale", 34, 14, yellow), ("Film", 66, 22, green)))
    for i, (day, items) in enumerate(zip(("MON", "TUE", "WED", "THU", "FRI"), plan)):
        x = 9 + step * i
        s.text(x + step / 2, 25, day, 4.8, BLACK, 600)
        s.bar(x + 1.2, 29.4, step - 2.4, .6, BLACK)
        for name, y, h, color in items:
            s.bar(x + 1.2, y, step - 2.4, h, color, 1.6)
            s.text(x + 3.4, y + 5.6, name, 4.5, BLACK if color == yellow else PAPER, 600, "lm")


SCREENS = {
    "aipi-lite": listening,
    "ideaspark-esp32-1-9-lcd": climate,
    "m5stack-stickc-plus2": lamp,
    "m5stack-sticks3": voice_note,
    "seeed-reterminal-e1001": forecast,
    "seeed-reterminal-e1002": week,
    "seeed-sensecap-indicator": air_quality,
    "seeed-sensecap-watcher": eyes,
    "waveshare-esp32-c6-touch-amoled-1-8": talk,
    "waveshare-esp32-s3-touch-amoled-1-75c": focus,
}


def paint(device, glb_dir, out_dir, long_edge=1200):
    parts = json.loads((Path(glb_dir) / (device + ".parts.json")).read_text())["parts"]
    w, h = next(p["sizeMm"] for p in parts if p["kind"] == "screen")[:2]
    scale = long_edge / max(w, h)
    screen = Screen(round(w * scale), round(h * scale), PAPER if "reterminal" in device else NAVY)
    SCREENS[device](screen)
    Path(out_dir).mkdir(parents=True, exist_ok=True)
    screen.image.save(Path(out_dir) / (device + ".png"))


if __name__ == "__main__":
    for name in SCREENS:
        paint(name, sys.argv[1], sys.argv[2])
