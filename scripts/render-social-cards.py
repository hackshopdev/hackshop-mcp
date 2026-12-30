"""Rebuild Hackshop's public JPEG share cards with Pillow.

Run from any directory. Supply LATIN_FONT, JAPANESE_FONT and MONO_FONT to
override the default macOS fonts on another system. No network access needed.
Name cards to redraw only those, for example `reverse-engineering/ devices/raspberry-pi-5`;
a name ending in a slash matches the whole folder.
"""
import json
import os
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "site/public"
OUT = PUBLIC / "social"
FONTS = Path("/System/Library/Fonts")
LATIN = os.environ.get("LATIN_FONT", str(FONTS / "Supplemental/Arial Bold.ttf"))
JA = os.environ.get("JAPANESE_FONT", str(FONTS / unicodedata.normalize("NFD", "ヒラギノ角ゴシック W6.ttc")))
MONO = os.environ.get("MONO_FONT", str(FONTS / "Menlo.ttc"))
INK = "#17201e"
PAPER = "#f2efe7"
ACCENT = "#fa6b30"

# Each library cover identifies its example render. Detail cards for the
# featured projects and known board models instead show that exact model.
COVERS = {
    "home": ("Hardware for\nyour AI agent", "AI エージェントの\nハードウェア", "seeed-reterminal-e1001"),
    "muse": ("Muse boards", "Muse 対応ボード", "m5stack-sticks3"),
    "devices": ("Device catalog", "デバイス図鑑", "raspberry-pi-5"),
    "models": ("The 3D\nworkbench", "3D モデル集", "waveshare-esp32-s3-touch-amoled-1-75c"),
    "resources": ("Field guides", "工作ガイド", "raspberry-pi-zero-2w"),
    "reverse-engineering": ("Reverse\nengineering", "解析事例集", "espressif-esp32-c5-devkitc-1"),
    "firmware": ("Firmware\nplaybooks", "ファームウェア\n手引き", "espressif-esp32-c5-devkitc-1"),
    "tools": ("Workshop tools", "工作ツール", "m5stack-stickc-plus2"),
    "builds": ("Project plans", "製作プラン", "seeed-sensecap-watcher"),
    "community": ("Community\nworkshop", "みんなの工作", "aipi-lite"),
    "store": ("Hardware\nand parts", "ボードと部品", "raspberry-pi-4b"),
    "displays": ("Hackable\ndisplays", "改造できる\nディスプレイ", "seeed-reterminal-e1002"),
    "about": ("About Hackshop", "Hackshop について", "m5stack-stopwatch"),
    "contact": ("Contact\nHackshop", "お問い合わせ", "home-assistant-voice-pe"),
    "privacy": ("Privacy", "プライバシー", "home-assistant-voice-pe"),
    "terms": ("Terms of use", "利用規約", "home-assistant-voice-pe"),
    "learn": ("Your first\nhardware build", "はじめての工作", "aipi-lite"),
    "projects": ("Saved builds", "保存した工作", "m5stack-sticks3"),
    "templates": ("Build templates", "製作テンプレート", "seeed-sensecap-indicator"),
    "inventory": ("Your hardware\ninventory", "持っている機材", "raspberry-pi-zero-2w"),
    "ideas": ("Project ideas", "工作アイデア", "seeed-sensecap-watcher"),
}
TOOLS = {
    "esp32-port-finder": ("ESP32 USB port finder", "ESP32 の USB ポートを探す"),
    "does-my-board-run-muse": ("Does my board run Muse?", "手持ちのボードは Muse に対応？"),
    "muse-board-picker": ("Muse board picker", "用途から Muse ボードを選ぶ"),
    "3d-print-cost-calculator": ("3D print cost calculator", "3D プリントの費用を比較"),
}
ASSEMBLIES = {
    "muse-desk-orb": ("Muse desk orb", "Muse 卓上オーブ", "Muse Desk Orb"),
    "muse-respeaker-voice-node": ("Muse voice node", "Muse 音声端末", "ReSpeaker Voice Node"),
}
BENCH = {
    "counter": ("StopWatch\nbench counter", "StopWatch\n部品カウンター", "M5Stack StopWatch"),
    "signal": ("SmallTV\ndesk signal", "SmallTV\nデスクサイン", "GeekMagic SmallTV Ultra"),
}
PROJECT_CARDS = {
    "ipad-mini-4-browser-dashboard": ("apple-ipad-mini-4", "iPad mini 4\ndesk dashboard", "iPad mini 4\n卓上ダッシュボード"),
    "picocalc-pocket-basic": ("clockworkpi-picocalc", "Pocket BASIC\non PicoCalc", "PicoCalcで\nポケットBASIC"),
    "reterminal-sticky-light-switch": ("seeed-reterminal-sticky", "An e-paper\nlight switch", "電子ペーパーで\n照明を操作"),
    "waveshare-4-3b-desk-dashboard": ("waveshare-esp32-s3-touch-lcd-4-3b", "A desktop\nmedia panel", "卓上メディア\nパネルを作る"),
}

# Setup pictures whose subject is too wide for the usual crop.
WIDE = {"community/builds/so-arm102-lerobot-arms", "community/builds/crowpanel-esphome-home-assistant-panel",
        "community/builds/kicad-mcp-server"}

ONLY = sys.argv[1:]


def wanted(key):
    return not ONLY or any(key == name or (name.endswith("/") and key.startswith(name)) for name in ONLY)


CATALOG = {row["id"]: row["name"] for row in json.loads((ROOT / "catalog.json").read_text())}


def label(size, kind):
    return ImageFont.truetype({"en": LATIN, "ja": JA, "mono": MONO}[kind], size)


def lines_for(draw, title, lang):
    for point in range(72 if lang == "en" else 62, 26, -2):
        font = label(point, lang)
        lines = []
        for paragraph in title.splitlines():
            line = ""
            for token in re.findall(r"[^\s-]+-?|\s+|-", paragraph):
                if line and draw.textlength((line + token).rstrip(), font=font) > 470:
                    lines.append(line.rstrip())
                    line = token.lstrip()
                else:
                    line += token
            lines.append(line)
        if len(lines) <= 4 and all(draw.textlength(line, font=font) <= 470 for line in lines):
            return font, lines, point + 8
    raise ValueError(f"Title does not fit: {title}")


def draw_card(key, lang, title, model, source, bench=False, assembly=False):
    if not wanted(key):
        return
    directory = OUT / lang
    directory.mkdir(parents=True, exist_ok=True)
    card = Image.new("RGB", (1200, 630), PAPER)
    draw = ImageDraw.Draw(card)
    photo = Image.open(source).convert("RGB")
    if bench:
        # The film posters are full-frame product shots; keep the device, which sits in the middle.
        photo = photo.crop((round(photo.width * .2), 0, round(photo.width * .8), photo.height))
    if assembly:
        # The film posters are full-frame product shots too.
        photo = photo.crop((round(photo.width * .2), 0, round(photo.width * .8), photo.height))
    photo = ImageOps.fit(photo, (646, 630), method=Image.Resampling.LANCZOS)
    card.paste(photo, (554, 0))
    draw.rounded_rectangle((46, 45, 67, 66), radius=5, fill=ACCENT)
    draw.text((80, 32), "hackshop", font=label(40, "en"), fill=INK)
    draw.line((47, 106, 507, 106), fill="#c6c8bf", width=2)

    font, lines, spacing = lines_for(draw, title, lang)
    top = 311 - len(lines) * spacing / 2
    for i, line in enumerate(lines):
        draw.text((44, top + spacing * i), line, font=font, fill=INK, anchor="lt")
    draw.line((47, 517, 507, 517), fill="#c6c8bf", width=2)
    text = ("Concept render" if lang == "en" else "コンセプトレンダー") if bench or assembly else ("Studio render" if lang == "en" else "スタジオレンダー")
    draw.text((46, 540), text, font=label(18, lang), fill="#47534f")
    for size in range(20, 11, -1):
        font = label(size, "mono")
        if draw.textlength(model, font=font) <= 462:
            break
    draw.text((46, 567), model, font=font, fill=INK)
    (directory / key).parent.mkdir(parents=True, exist_ok=True)
    card.save(directory / (key + ".jpg"), quality=85, optimize=True, progressive=True)


def draw_article(path, lang, title):
    if not wanted(path):
        return
    section, slug = path.split("/")
    ink, background = {
        "resources": (INK, PAPER),
        "devices": (INK, "#e9eee5"),
        "tools": (INK, "#edf1e9"),
        "firmware": ("#e8ede5", "#182923"),
        "reverse-engineering": ("#26201c", "#e8dcca"),
    }[section]
    card = Image.new("RGB", (1200, 630), background)
    draw = ImageDraw.Draw(card)
    draw.rounded_rectangle((64, 62, 86, 84), radius=4, fill=ACCENT)
    draw.text((99, 49), "hackshop", font=label(40, "en"), fill=ink)
    category = COVERS[section][0 if lang == "en" else 1].replace("\n", " ")
    draw.text((1136, 75), category, font=label(25, lang), fill=ink, anchor="rm")
    draw.line((64, 119, 1136, 119), fill=ink, width=2)
    # Preserve Japanese character breaks and keep Latin words together.
    tokens = re.findall(r"[A-Za-z0-9]+(?:[’'./-][A-Za-z0-9]+)*|\s+|.", title)
    for point in range(83, 35, -2):
        font = label(point, lang)
        lines, line = [], ""
        for token in tokens:
            if line and draw.textlength(line + token, font=font) > 1054:
                lines.append(line.rstrip())
                line = token.lstrip()
            else:
                line += token
        lines.append(line.rstrip())
        if len(lines) <= 3 and all(draw.textlength(line, font=font) <= 1054 for line in lines):
            break
    top = 320 - len(lines) * (point + 13) / 2
    for i, line in enumerate(lines):
        draw.text((62, top + i * (point + 13)), line, font=font, fill=ink, anchor="lt")
    draw.line((64, 517, 1136, 517), fill=ink, width=2)
    draw.text((64, 547), "hackshop.dev", font=label(23, "mono"), fill=ink)
    draw.text((1136, 561), "English" if lang == "en" else "日本語", font=label(21, lang), fill=ink, anchor="rm")
    directory = OUT / lang / section
    directory.mkdir(parents=True, exist_ok=True)
    card.save(directory / (slug + ".jpg"), quality=85, optimize=True, progressive=True)


def draw_teardown(path, lang, title, device, picture):
    """The headline beside the picture of the device the teardown, or full setup, is about."""
    if not wanted(path):
        return
    card = Image.new("RGB", (1200, 630), PAPER)
    draw = ImageDraw.Draw(card)
    with Image.open(PUBLIC / picture.lstrip("/")) as photo:
        photo = photo.convert("RGB")
        if path in WIDE:
            # Keep the wide subject whole: crop less at the sides and carry the plain backdrop on above it.
            photo = ImageOps.fit(photo, (606, 530), method=Image.Resampling.LANCZOS)
            card.paste(photo.crop((0, 0, 606, 8)).resize((6, 1)).resize((606, 102), Image.Resampling.BICUBIC), (594, 0))
            card.paste(photo, (594, 100))
        else:
            card.paste(ImageOps.fit(photo, (606, 630), method=Image.Resampling.LANCZOS), (594, 0))
    draw.rounded_rectangle((46, 45, 67, 66), radius=5, fill=ACCENT)
    draw.text((80, 32), "hackshop", font=label(40, "en"), fill=INK)
    draw.line((47, 106, 548, 106), fill="#c6c8bf", width=2)
    # Keep Latin, katakana and kanji words together, and never start a line with a closing mark.
    tokens = re.findall(r"[「（(]*(?:[A-Za-z0-9]+(?:[’'./-][A-Za-z0-9]+)*|[ァ-ヶー]+|[一-龠々]+|\s+|.)[、。，．）」!?:,.]*", title)
    for point in range(62, 27, -2):
        font = label(point, lang)
        lines, line = [], ""
        for token in tokens:
            if line and draw.textlength((line + token).rstrip(), font=font) > 500:
                lines.append(line.rstrip())
                line = token.lstrip()
            else:
                line += token
        lines.append(line.rstrip())
        if len(lines) * point * 1.2 <= 370 and all(draw.textlength(line, font=font) <= 500 for line in lines):
            break
    else:
        raise ValueError(f"Title does not fit: {title}")
    top = 312 - len(lines) * point * 1.2 / 2
    for i, line in enumerate(lines):
        draw.text((44, top + point * 1.2 * i), line, font=font, fill=INK, anchor="lt")
    draw.line((47, 517, 548, 517), fill="#c6c8bf", width=2)
    draw.text((46, 540), "Studio render" if lang == "en" else "スタジオレンダー", font=label(18, lang), fill="#47534f")
    kind = "mono" if device.isascii() else "ja"
    for size in range(20, 11, -1):
        font = label(size, kind)
        if draw.textlength(device, font=font) <= 500:
            break
    draw.text((46, 567), device, font=font, fill=INK)
    directory = (OUT / lang / path).parent
    directory.mkdir(parents=True, exist_ok=True)
    card.save(OUT / lang / (path + ".jpg"), quality=85, optimize=True, progressive=True)


def draw_gallery(lang):
    if not wanted("gallery"):
        return
    card = Image.new("RGB", (1200, 630), PAPER)
    draw = ImageDraw.Draw(card)
    draw.rounded_rectangle((40, 40, 60, 60), radius=4, fill=ACCENT)
    draw.text((76, 27), "hackshop", font=label(36, "en"), fill=INK)
    draw.text((1160, 43), "hackshop.dev/gallery", anchor="rt", font=label(21, "mono"), fill=INK)
    title = "Hardware gallery" if lang == "en" else "ハードウェアギャラリー"
    draw.text((40, 104), title, font=label(76 if lang == "en" else 67, lang), anchor="lt", fill=INK)
    for i, (device, caption) in enumerate([
            ("m5stack-cardputer-adv", "Cardputer-Adv"),
            ("m5stack-stopwatch", "StopWatch"),
            ("waveshare-esp32-s3-touch-amoled-1-75", "Waveshare AMOLED 1.75")]):
        x = 40 + 380 * i
        with Image.open(PUBLIC / "renders" / device / "hero.webp") as im:
            card.paste(ImageOps.fit(im.convert("RGB"), (360, 300), method=Image.Resampling.LANCZOS), (x, 209))
        draw.text((x, 526), caption, font=label(21, "mono"), fill=INK)
    draw.line((40, 580, 1160, 580), fill="#abafa6", width=2)
    card.save(OUT / lang / "gallery.jpg", quality=88, optimize=True, progressive=True)


def draw_device(device, source, manifest, bench=False):
    # Preserve the public URL of existing device share images.
    legacy = OUT / "en" / "devices" / (device + ".jpg")
    key = "devices/" + device if legacy.is_file() else device
    model = CATALOG[device]
    for lang in ("en", "ja"):
        draw_card(key, lang, model, model, source, bench=bench)
    manifest[key] = model


def main():
    manifest = {}
    for key, (en, ja, device) in COVERS.items():
        model = CATALOG[device]
        if key != "home":  # the home card has its own scene picture
            for lang, title in [("en", en), ("ja", ja)]:
                draw_card(key, lang, title, model, PUBLIC / "renders" / device / "hero.webp")
        manifest[key] = model
    for source in sorted((PUBLIC / "renders").glob("*/hero.webp")):
        draw_device(source.parent.name, source, manifest)
    for lang in ("en", "ja"):
        draw_gallery(lang)
    manifest["gallery"] = None
    for key, (en, ja, model) in BENCH.items():
        for lang, title in [("en", en), ("ja", ja)]:
            draw_card(key, lang, title, model, PUBLIC / "bench" / key / "poster.webp", bench=True)
        manifest[key] = model
    for key, (en, ja, model) in ASSEMBLIES.items():
        for lang, title in [("en", en), ("ja", ja)]:
            draw_card(key, lang, title, model, PUBLIC / "builds" / key / "concept-poster.webp", assembly=True)
        manifest[key] = model
    for slug, (en, ja) in TOOLS.items():
        path = "tools/" + slug
        for lang, title in [("en", en), ("ja", ja)]:
            draw_article(path, lang, title)
        manifest[path] = None
    for key, model in CATALOG.items():
        if key in manifest or "devices/" + key in manifest:
            continue
        path = "devices/" + key
        for lang in ["en", "ja"]:
            draw_article(path, lang, model)
        manifest[path] = None
    titles = subprocess.check_output([
        str(ROOT / "node_modules/.bin/tsx"), "--tsconfig", "site/tsconfig.json", "scripts/social-editorial-titles.cts"
    ], cwd=ROOT)
    for entry in json.loads(titles):
        if entry["path"].split("/")[-1] in {"m5stack-stopwatch-bench-counter", "geekmagic-ultra-desk-signal"}:
            continue
        project = PROJECT_CARDS.get(entry["path"].removeprefix("reverse-engineering/"))
        if project:
            device, en, ja = project
            model = CATALOG[device]
            for lang, title in [("en", en), ("ja", ja)]:
                draw_card(entry["path"], lang, title, model, PUBLIC / "renders" / device / "hero.webp")
            manifest[entry["path"]] = model
            continue
        for lang in ["en", "ja"]:
            title = re.sub(r" [·|] Hackshop$", "", entry[lang], flags=re.I)
            if entry.get("picture"):
                draw_teardown(entry["path"], lang, title, entry["device"], entry["picture"])
            else:
                draw_article(entry["path"], lang, title)
        # Article cards carry the localized headline instead of a studio subject.
        manifest[entry["path"]] = None
    (ROOT / "site/lib/social-card-subjects.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
