"""Photoreal use-case scenes for /uses/<slug> and the homepage hero.

Each scene puts the manufacturer's own 3D model of the device (M5Stack STL, Seeed and
Waveshare STEP) into a set dressed with Poly Haven (CC0) HDRIs, photo-scanned PBR
textures and models, and renders it like a photograph: 35-85 mm lens, shallow depth of
field focused on the screen, AgX, real HDRI light. Nothing third-party is committed:
`scene-assets.json` lists every file (URL, licence, sha256) and `fetch` downloads them
into a cache outside the repo. Credits: docs/scene-asset-credits.md.

    python3 scripts/blender/photoreal_scenes.py fetch            # assets -> $CACHE (verifies sha256, converts CAD)
    python3 scripts/blender/photoreal_scenes.py paint            # screen + paper textures (Pillow, macOS fonts)
    python3 scripts/blender/photoreal_scenes.py render [slug ...] [--preview] [--samples N] [--res WxH]
    python3 scripts/blender/photoreal_scenes.py publish [slug ...]   # WebP 1600x1200 + 960x720 -> site/public/scenes/
    python3 scripts/blender/photoreal_scenes.py manifest          # rebuild scene-assets.json from the Poly Haven API

$CACHE is $HACKSHOP_SCENE_CACHE (default $TMPDIR/hackshop-scene-assets); renders go to
$CACHE/out/<slug>/. `paint` needs macOS system fonts; run it locally and copy
$CACHE/paint/ to a render box with the scripts. CAD conversion (STEP -> OBJ) uses gmsh
in a virtualenv inside $CACHE (see step_to_obj.py); STL files are used as published.
The screens are illustrative content matching each page's copy, not real firmware UIs.
"""

from __future__ import annotations

import hashlib
import importlib
import json
import math
import os
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PUBLIC = ROOT / "site" / "public"
MANIFEST = HERE / "scene-assets.json"
UA = {"User-Agent": "hackshop-scenes/1.0 (+https://hackshop.dev)"}

SLUGS = [
    "fridge-calendar",
    "desk-buddy",
    "ai-charm",
    "muse-stopwatch",
    "claude-lamp",
    "push-to-talk-remote",
    "old-echo-muse-speaker",
]

# Product shots for the /body hero (studio sweep, one device each): slug -> site/public/body/<name>.webp.
# The use-case scenes above live in site/public/scenes; these never overwrite /renders/*.
BODY = {
    "body-camera": "camera",          # Seeed SenseCAP Watcher
    "body-microphone": "microphone",  # Seeed reSpeaker Lite with a XIAO ESP32-S3 fitted
    "body-speaker": "speaker",        # Home Assistant Voice Preview Edition
    "body-robot": "robot",            # M5Stack StackChan (K151)
}

# Poly Haven assets (all CC0). type: hdri | texture | model. Resolution tier per type.
POLYHAVEN = {
    "hdri": ["small_empty_house", "lythwood_room", "lebombo", "hotel_room", "studio_small_09"],
    "texture": ["oak_veneer_01", "american_walnut_veneer", "natural_walnut_veneer", "denim_fabric_04",
                "painted_plaster_wall", "rough_linen"],
    "model": ["potted_plant_04", "stationery_supplies", "round_spectacles",
              "book_encyclopedia_set_01", "potted_plant_02", "standing_picture_frame_02",
              "painted_wooden_nightstand", "pliers", "screwdrivers_02"],
}
TIER = {"hdri": "2k", "texture": "2k", "model": "2k"}
TEXTURE_MAPS = {"Diffuse": "diff", "Rough": "rough", "nor_gl": "nor_gl", "Displacement": "disp"}

# Manufacturer CAD. STEP files are converted with step_to_obj.py (--keep: solid ids).
M5_SHA = "1f54026e3fa736d183f0f625e8ee3f4015b672d3"
M5_RAW = f"https://raw.githubusercontent.com/m5stack/M5_Hardware/{M5_SHA}/Products"
M5_LICENCE = {"spdx": "MIT", "text": f"https://github.com/m5stack/M5_Hardware/blob/{M5_SHA}/LICENSE",
              "holder": "M5Stack"}
WATCHER_SHA = "3ca69aefa8441f57d38993a39df714048633d032"
M5_STACKCHAN_SHA = "70fb127275ef0e2da21218d1f01cd305754d35fa"
M5_STACKCHAN = f"https://raw.githubusercontent.com/m5stack/M5_Hardware/{M5_STACKCHAN_SHA}/Products/K151_StackChan/Structures"
CAD = [
    dict(id="m5stack-cores3", file="CoreS3.stl", url=f"{M5_RAW}/K128_CoreS3/Structures/CoreS3.stl",
         sha256="e113f76db8d829b8737cfcc79c1835fa98274a9fc828ef5df5173b1c9c58e585", licence=M5_LICENCE),
    dict(id="m5stack-sticks3", file="StickS3.stl", url=f"{M5_RAW}/K150_StickS3/Structures/StickS3.stl",
         sha256="cadfa88716cb74a85d0d76dc866d83dbd627d6f5c310b528d43e588dab37ecec", licence=M5_LICENCE),
    dict(id="m5stack-stopwatch", file="StopWatch.stl", url=f"{M5_RAW}/C152_StopWatch/Structures/StopWatch.stl",
         sha256="48b292c76f929acb75868cba47ccda86800fbff7cfff172161df64ff87f220d5", licence=M5_LICENCE),
    # M5Stack publish no StickC Plus2 structure file; the StickC Plus housing (same 48 x 24 x 13.5 mm
    # shell, screen window and M5 button opening) is used with the Plus2's orange colour.
    dict(id="m5stack-stickc-plus", file="StickC-Plus.stl", url=f"{M5_RAW}/K016-P_StickC-Plus/Structures/StickC-Plus.stl",
         sha256="56dcfd382032d177ea049f890f59db965a56c161a8db588e80dd45e66576685a", licence=M5_LICENCE),
    dict(id="seeed-reterminal-e1001", file="reTerminal_E1001_E1002_3D.stp",
         url="https://files.seeedstudio.com/wiki/reterminal_e10xx/res/reTerminal_E1001_E1002_3D.stp",
         sha256="d007d0db5ecd78f2109ee9115aa562b31d058fc054172b7237a4692c6e30a6b1",
         licence={"spdx": "CC-BY-SA-4.0", "text": "https://wiki.seeedstudio.com/License/", "holder": "Seeed Studio",
                  "page": "https://wiki.seeedstudio.com/getting_started_with_reterminal_e1001/"},
         convert=dict(obj="reterminal-e1001.obj", keep="1-14,19-23", size=1.5)),
    dict(id="waveshare-esp32-s3-touch-amoled-1-75c", file="ESP32-S3-Touch-AMOLED-1.75C-2D3D.zip",
         url="https://files.waveshare.net/wiki/ESP32-S3-Touch-AMOLED-1.75C/ESP32-S3-Touch-AMOLED-1.75C-2D3D.zip",
         sha256="ce32618bf65217eb9f714b68ce436f03e7e763973552ee2ae019c57549268d37",
         licence={"spdx": "NOASSERTION", "holder": "Waveshare",
                  "text": "Published free on Waveshare's docs for this product; no licence stated, no restriction found.",
                  "page": "https://docs.waveshare.net/ESP32-S3-Touch-AMOLED-1.75C/Resources-And-Documents"},
         # The STEP holds the AMOLED module + PCB only (no enclosure); the CNC case is built from the
         # 2D drawing in the same zip (55.0 mm diameter, 15.05 mm thick).
         convert=dict(member="ESP32-S3-TOUCH-AMOLED-1_75C.stp", obj="waveshare-amoled-1-75c.obj", keep="1", size=1.0)),
    # /body product shots
    dict(id="sensecap-watcher", file="SenseCAP_Watcher-3D-Shell_v1.stp",
         url=f"https://raw.githubusercontent.com/Seeed-Studio/OSHW-SenseCAP-Watcher/{WATCHER_SHA}/Hardware/SenseCAP_Watcher-3D-Shell_v1.stp",
         sha256="c123f49ee20133c77394214cce417cd8ea0fd76afec69f1bcfe7c85948e87c3e",
         licence={"spdx": "Apache-2.0", "holder": "Seeed Studio",
                  "text": f"https://github.com/Seeed-Studio/OSHW-SenseCAP-Watcher/blob/{WATCHER_SHA}/LICENSE"},
         # 1-21 repeat the assembly; 22-45 are the V1 shell, glass, display, PCBA, wheel and stand.
         # Only the seven parts seen from outside are meshed (the rest takes gmsh half an hour).
         convert=dict(obj="sensecap-watcher.obj", keep="22,23,25,26,29,38,40", size=1.2)),
    dict(id="respeaker-lite", file="ReSpeakerLitev1.1.step",
         url="https://files.seeedstudio.com/wiki/respeakerv3/ReSpeakerLitev1.1.step",
         sha256="4a9585d0177dbcfc0efa7d740c8731d0848484c89ee47e4a0cc919afd65d1528",
         licence={"spdx": "CC-BY-SA-4.0", "text": "https://wiki.seeedstudio.com/License/", "holder": "Seeed Studio",
                  "page": "https://wiki.seeedstudio.com/respeaker_lite_faq/"},
         convert=dict(obj="respeaker-lite.obj", keep="1-484", size=0.6)),
    dict(id="xiao-esp32s3", file="seeed-studio-xiao-esp32s3-3d_model.zip",
         url="https://files.seeedstudio.com/wiki/SeeedStudio-XIAO-ESP32S3/res/seeed-studio-xiao-esp32s3-3d_model.zip",
         sha256="0d552ed2cc7359ea132601f4f7fe2c9d816e2dfe4f58f6463e83f84a901d3650",
         licence={"spdx": "CC-BY-SA-4.0", "text": "https://wiki.seeedstudio.com/License/", "holder": "Seeed Studio",
                  "page": "https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/"},
         convert=dict(member="XIAO-ESP32S3 v2.step", obj="xiao-esp32s3.obj", keep="1-37", size=0.4)),
    # Nabu Casa's own enclosure file, linked from their "Enclosure design files" support article; the
    # same parts are published by the official Home Assistant account on Printables under CC BY 4.0.
    dict(id="ha-voice-pe", file="voice_preview_edition_enclosure_all_parts.stl",
         url="https://raw.githubusercontent.com/NabuCasa/support/b64926cd7d0087e3c9a2f22844ab06fdaf542cc4/static/docs/voice/voice_preview_edition_enclosure_all_parts.stl",
         sha256="dac6aef6dc2c026776e1ad21ef241a605ca625bc7cf4993c02c8e77f9e3c8265",
         licence={"spdx": "CC-BY-4.0", "holder": "Nabu Casa / Home Assistant",
                  "text": "https://creativecommons.org/licenses/by/4.0/",
                  "page": "https://www.printables.com/model/1110526"}),
] + [
    dict(id="m5stack-stackchan", file=f"StackChan-{part}.stl", url=f"{M5_STACKCHAN}/StackChan-{part}.stl", sha256=sha,
         licence={"spdx": "MIT", "holder": "M5Stack",
                  "text": f"https://github.com/m5stack/M5_Hardware/blob/{M5_STACKCHAN_SHA}/LICENSE"})
    for part, sha in (("Base", "46990c8941eca02082eca9b11b7dfdefd03d435142c52daee3dc95e1196271c8"), ("MainBody", "5495cd313847c2c135fa0309ee64747b93794e3d464a08e76d518b73b13a3107"), ("ServoBody", "c21e35ad812b71aa44933055d3873090ae8c184479edf8e66e1fe595df598e1b"))
]


def cache_dir() -> Path:
    d = Path(os.environ.get("HACKSHOP_SCENE_CACHE") or Path(os.environ.get("TMPDIR", "/tmp")) / "hackshop-scene-assets")
    d.mkdir(parents=True, exist_ok=True)
    return d


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, dest: Path, expect: str | None = None) -> None:
    if dest.exists() and (expect is None or sha256(dest) == expect):
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(tmp, "wb") as fh:
        shutil.copyfileobj(r, fh)
    if expect and sha256(tmp) != expect:
        tmp.unlink()
        raise SystemExit(f"sha256 mismatch for {url}")
    tmp.rename(dest)


def api(path: str):
    with urllib.request.urlopen(urllib.request.Request(f"https://api.polyhaven.com/{path}", headers=UA), timeout=60) as r:
        return json.load(r)


# ===========================================================================
# manifest / fetch


def cmd_manifest() -> None:
    """Resolve the Poly Haven file lists (tiered) and record sha256s by downloading once."""
    cache = cache_dir()
    out = {"polyhaven": [], "cad": []}
    for kind, ids in POLYHAVEN.items():
        tier = TIER[kind]
        for pid in ids:
            info, files = api(f"info/{pid}"), api(f"files/{pid}")
            entry = {"id": pid, "type": kind, "name": info.get("name"), "licence": "CC0-1.0",
                     "page": f"https://polyhaven.com/a/{pid}", "authors": sorted(info.get("authors", {})),
                     "tier": tier, "files": []}
            if kind == "texture":
                entry["size_mm"] = info.get("dimensions")
            if kind == "model":
                entry["size_mm"] = info.get("dimensions")
            refs = []
            if kind == "hdri":
                refs.append((f"{pid}_{tier}.hdr", files["hdri"][tier]["hdr"]["url"]))
            elif kind == "texture":
                for key, short in TEXTURE_MAPS.items():
                    if key in files:
                        refs.append((f"{pid}_{short}_{tier}.jpg", files[key][tier]["jpg"]["url"]))
            else:
                g = files["gltf"][tier]["gltf"]
                refs.append((f"{pid}_{tier}.gltf", g["url"]))
                for rel, f in g.get("include", {}).items():
                    refs.append((rel, f["url"]))
            for rel, url in refs:
                dest = cache / "polyhaven" / pid / rel
                download(url, dest)
                entry["files"].append({"path": rel, "url": url, "sha256": sha256(dest), "bytes": dest.stat().st_size})
            out["polyhaven"].append(entry)
            print(f"[manifest] {pid}: {len(entry['files'])} files", flush=True)
    for c in CAD:
        out["cad"].append({k: v for k, v in c.items()})
    MANIFEST.write_text(json.dumps(out, indent=1) + "\n")
    print(f"[manifest] wrote {MANIFEST}")


def gmsh_python(cache: Path) -> str:
    venv = cache / "venv"
    py = venv / "bin" / "python"
    if not py.exists():
        subprocess.run([sys.executable, "-m", "venv", str(venv)], check=True)
        subprocess.run([str(py), "-m", "pip", "install", "-q", "--no-cache-dir", "gmsh", "numpy"], check=True)
    return str(py)


def cmd_fetch() -> None:
    cache = cache_dir()
    data = json.loads(MANIFEST.read_text())
    for entry in data["polyhaven"]:
        for f in entry["files"]:
            download(f["url"], cache / "polyhaven" / entry["id"] / f["path"], f["sha256"])
        print(f"[fetch] polyhaven/{entry['id']} ok", flush=True)
    for c in data["cad"]:
        dest = cache / "cad" / c["id"] / c["file"]
        download(c["url"], dest, c["sha256"])
        conv = c.get("convert")
        if conv:
            obj = cache / "cad" / conv["obj"]
            if not obj.exists():
                step = dest
                if conv.get("member"):
                    with zipfile.ZipFile(dest) as z:
                        z.extract(conv["member"], dest.parent)
                    step = dest.parent / conv["member"]
                subprocess.run([gmsh_python(cache), "-I", str(HERE / "step_to_obj.py"), str(step), str(obj),
                                "--keep", conv["keep"], "--size", str(conv["size"])], check=True)
        print(f"[fetch] cad/{c['id']} ok", flush=True)


# ===========================================================================
# paint (Pillow): screen contents and paper props


def _font(size: int, name: str = "Helvetica", index: int = 0):
    from PIL import ImageFont

    paths = {
        "Helvetica": "/System/Library/Fonts/Helvetica.ttc",
        "HelveticaBold": "/System/Library/Fonts/Helvetica.ttc",
        "Avenir": "/System/Library/Fonts/Avenir Next.ttc",
        "Noteworthy": "/System/Library/Fonts/Noteworthy.ttc",
        "Bradley": "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf",
        "Marker": "/System/Library/Fonts/MarkerFelt.ttc",
    }
    idx = {"HelveticaBold": 1}.get(name, index)
    try:
        return ImageFont.truetype(paths[name], size, index=idx)
    except OSError:
        return ImageFont.load_default(size)


def _ctext(d, cx, y, text, font, fill):
    box = d.textbbox((0, 0), text, font=font)
    d.text((cx - (box[2] - box[0]) / 2 - box[0], y), text, font=font, fill=fill)


def _mic(d, cx, cy, s, fill, width):
    d.rounded_rectangle([cx - s, cy - 2.0 * s, cx + s, cy + 0.6 * s], radius=s, fill=fill)
    d.arc([cx - 1.7 * s, cy - 1.2 * s, cx + 1.7 * s, cy + 1.5 * s], 0, 180, fill=fill, width=width)
    d.line([cx, cy + 1.5 * s, cx, cy + 2.2 * s], fill=fill, width=width)
    d.line([cx - 0.9 * s, cy + 2.2 * s, cx + 0.9 * s, cy + 2.2 * s], fill=fill, width=width)


def _glow(img, radius, amount):
    """Soft bloom inside the panel (OLED/LCD UI elements are a touch soft at this scale)."""
    from PIL import ImageChops, ImageFilter

    blur = img.filter(ImageFilter.GaussianBlur(radius))
    return ImageChops.add(img, blur.point(lambda v: int(v * amount)))


def paint_all(dest: Path) -> None:
    from PIL import Image, ImageDraw, ImageFilter

    dest.mkdir(parents=True, exist_ok=True)

    # 1. reTerminal E1001: 7.5" 800x480 monochrome e-paper (pure black ink on grey-white paper).
    w, h = 1600, 960
    paper, ink = (255, 255, 255), (0, 0, 0)
    img = Image.new("RGB", (w, h), paper)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, 168], fill=ink)
    d.text((64, 34), "Tuesday 15", font=_font(100, "HelveticaBold"), fill=paper)
    d.ellipse([1300, 50, 1368, 118], outline=paper, width=9)
    for k in range(8):
        a = k * math.pi / 4
        d.line([1334 + 50 * math.cos(a), 84 + 50 * math.sin(a), 1334 + 64 * math.cos(a), 84 + 64 * math.sin(a)],
               fill=paper, width=8)
    d.text((1400, 36), "14°", font=_font(88, "HelveticaBold"), fill=paper)
    rows = [("7:30", "School run"), ("12:15", "Dentist (Dad)"), ("16:00", "Football, Leo"), ("18:30", "Pasta night")]
    y = 206
    for t, what in rows:
        d.text((64, y), t, font=_font(78, "HelveticaBold"), fill=ink)
        d.text((316, y), what, font=_font(78), fill=ink)
        y += 178
        for x in range(64, 1000, 14):  # dotted rule, e-paper style
            d.rectangle([x, y - 40, x + 6, y - 35], fill=ink)
    d.rectangle([1050, 214, 1536, 910], outline=ink, width=8)
    d.text((1092, 244), "NOTE", font=_font(66, "HelveticaBold"), fill=ink)
    for i, line in enumerate(["Milk", "+ eggs", "", "Leo:", "kit bag!"]):
        d.text((1092, 350 + i * 100), line, font=_font(74), fill=ink)
    img.save(dest / "screen-fridge-calendar.png")

    # 2. CoreS3 2.0" 320x240 IPS: a Stack-chan style face (white on black).
    img = Image.new("RGB", (1280, 960), (0, 0, 0))
    d = ImageDraw.Draw(img)
    for cx in (390, 890):
        d.ellipse([cx - 92, 330, cx + 92, 514], fill=(246, 246, 246))
    d.rounded_rectangle([500, 680, 780, 728], radius=24, fill=(246, 246, 246))
    _glow(img, 6, 0.25).save(dest / "screen-desk-buddy.png")

    # 3. Waveshare 1.75" 466x466 AMOLED: round avatar face on true black.
    s = 1024
    img = Image.new("RGB", (s, s), (0, 0, 0))
    d = ImageDraw.Draw(img)
    r = 330
    for k in range(r, 0, -2):  # radial orb
        t = k / r
        c = (int(70 + 120 * (1 - t) ** 0.7), int(40 + 70 * (1 - t) ** 1.2), int(200 + 50 * (1 - t)))
        d.ellipse([s / 2 - k, s / 2 - k, s / 2 + k, s / 2 + k], fill=c)
    for cx in (s / 2 - 86, s / 2 + 86):
        d.rounded_rectangle([cx - 30, 390, cx + 30, 540], radius=30, fill=(255, 255, 255))
    d.arc([s / 2 - 120, 470, s / 2 + 120, 680], 25, 155, fill=(255, 255, 255), width=26)
    _glow(img, 18, 0.35).save(dest / "screen-ai-charm.png")

    # 4. StopWatch 1.75" round AMOLED: push-to-talk.
    img = Image.new("RGB", (s, s), (0, 0, 0))
    d = ImageDraw.Draw(img)
    for rr, c in ((236, (20, 76, 70)), (190, (28, 118, 106))):
        d.ellipse([s / 2 - rr, 380 - rr, s / 2 + rr, 380 + rr], outline=c, width=14)
    d.ellipse([s / 2 - 140, 380 - 140, s / 2 + 140, 380 + 140], fill=(64, 222, 190))
    _mic(d, s / 2, 380, 36, (6, 34, 32), 18)
    _ctext(d, s / 2, 664, "Hold to talk", _font(104, "HelveticaBold"), (240, 250, 248))
    _glow(img, 10, 0.25).save(dest / "screen-muse-stopwatch.png")

    # 5. StickC Plus2 1.14" 135x240 (landscape UI, the stick lies sideways): approval request.
    land = Image.new("RGB", (1200, 675), (0, 0, 0))
    d = ImageDraw.Draw(land)
    for yy in range(675):  # warm amber background
        t = yy / 674
        d.line([0, yy, 1200, yy], fill=(int(255 - 18 * t), int(150 - 50 * t), int(40 - 20 * t)))
    # Three short rows, as large as the 1.14" panel allows: dark ink on amber, then a dark pill.
    ink = (24, 8, 2)
    _ctext(d, 600, 14, "Claude", _font(170, "HelveticaBold"), ink)
    _ctext(d, 600, 214, "needs you", _font(170, "HelveticaBold"), ink)
    d.rounded_rectangle([40, 438, 1160, 662], radius=60, fill=(22, 10, 4))
    _ctext(d, 600, 466, "Approve?", _font(168, "HelveticaBold"), (255, 250, 240))
    land.save(dest / "screen-claude-lamp.png")

    # 6. StickS3 1.14" 135x240 portrait: push-to-talk.
    img = Image.new("RGB", (540, 960), (0, 0, 0))
    d = ImageDraw.Draw(img)
    for yy in range(960):
        t = yy / 959
        d.line([0, yy, 540, yy], fill=(int(14 + 4 * t), int(22 + 4 * t), int(60 - 30 * t)))
    d.ellipse([270 - 170, 350 - 170, 270 + 170, 350 + 170], outline=(70, 110, 255), width=14)
    d.ellipse([270 - 130, 350 - 130, 270 + 130, 350 + 130], fill=(84, 132, 255))
    _mic(d, 270, 342, 36, (255, 255, 255), 16)
    _ctext(d, 270, 600, "Hold", _font(118, "HelveticaBold"), (240, 244, 255))
    _ctext(d, 270, 734, "to talk", _font(100, "HelveticaBold"), (240, 244, 255))
    _glow(img, 8, 0.2).save(dest / "screen-push-to-talk-remote.png")

    # 7. Echo Show 5: 5.5" 960x480: clock + listening wave.
    img = Image.new("RGB", (1600, 800), (0, 0, 0))
    d = ImageDraw.Draw(img)
    for yy in range(800):
        t = yy / 799
        d.line([0, yy, 1600, yy], fill=(int(14 + 16 * t), int(22 + 22 * t), int(48 + 40 * t)))
    d.text((110, 160), "7:42", font=_font(300, "HelveticaBold"), fill=(246, 246, 250))
    d.text((122, 520), "Tue 15 Dec", font=_font(86), fill=(186, 196, 226))
    heights = [120, 230, 350, 270, 430, 310, 210, 290, 150]
    x0 = 1190 - (len(heights) * 70 - 30) / 2
    for i, bh in enumerate(heights):
        x = x0 + i * 70
        d.rounded_rectangle([x, 390 - bh / 2, x + 40, 390 + bh / 2], radius=20, fill=(96, 226, 236))
    _ctext(d, 1190, 650, "Listening…", _font(76, "HelveticaBold"), (230, 240, 255))
    _ctext(d, 1190, 80, "“Hey Muse”", _font(66), (186, 196, 226))
    _glow(img, 10, 0.2).save(dest / "screen-old-echo-muse-speaker.png")

    # Paper props: a child's crayon drawing and a handwritten shopping list (fridge).
    import random

    rnd = random.Random(7)
    pw, ph = 900, 1200
    img = Image.new("RGB", (pw, ph), (247, 244, 236))
    d = ImageDraw.Draw(img)

    def crayon(points, color, width=18, passes=5, jitter=6):
        for _ in range(passes):
            pts = [(x + rnd.uniform(-jitter, jitter), y + rnd.uniform(-jitter, jitter)) for x, y in points]
            d.line(pts, fill=color, width=width, joint="curve")

    def crayon_fill(box, color, step=16):
        x0, y0, x1, y1 = box
        y = y0
        while y < y1:
            d.line([(x0 + rnd.uniform(-8, 8), y), (x1 + rnd.uniform(-8, 8), y + rnd.uniform(-10, 10))],
                   fill=color, width=step + 4)
            y += step
    crayon_fill((210, 640, 640, 940), (214, 70, 52))
    crayon([(210, 640), (640, 640), (640, 940), (210, 940), (210, 640)], (170, 40, 30), 14)
    crayon([(170, 660), (425, 430), (680, 660), (170, 660)], (52, 96, 200), 20, 6)
    crayon_fill((380, 780, 470, 940), (120, 70, 40))
    crayon_fill((60, 960, 840, 1060), (70, 160, 76), 20)
    for k in range(10):
        a = k * math.pi / 5
        crayon([(700 + 80 * math.cos(a), 220 + 80 * math.sin(a)), (700 + 150 * math.cos(a), 220 + 150 * math.sin(a))],
               (240, 186, 30), 14, 3)
    crayon_fill((640, 160, 760, 280), (246, 200, 40), 18)
    d.text((80, 80), "LEO", font=_font(110, "Marker"), fill=(60, 60, 160))
    img = img.filter(ImageFilter.GaussianBlur(1.2))
    img.save(dest / "paper-drawing.png")

    img = Image.new("RGB", (700, 1000), (250, 249, 244))
    d = ImageDraw.Draw(img)
    for yy in range(140, 1000, 70):
        d.line([0, yy, 700, yy], fill=(170, 200, 228), width=3)
    d.line([90, 0, 90, 1000], fill=(232, 150, 150), width=3)
    for i, item in enumerate(["Shopping", "bread", "apples", "coffee", "yoghurt", "batteries!"]):
        d.text((110 if i else 120, 70 + i * 140), item, font=_font(82 if i == 0 else 72, "Bradley"),
               fill=(36, 52, 120))
    img.save(dest / "paper-list.png")
    # 8. SenseCAP Watcher 1.45" 412x412 round LCD: the idle face (two eyes on black).
    s = 1024
    img = Image.new("RGB", (s, s), (0, 0, 0))
    d = ImageDraw.Draw(img)
    for cx in (s / 2 - 150, s / 2 + 150):
        d.rounded_rectangle([cx - 62, 330, cx + 62, 600], radius=62, fill=(244, 246, 250))
    d.arc([s / 2 - 90, 600, s / 2 + 90, 740], 30, 150, fill=(244, 246, 250), width=22)
    _glow(img, 10, 0.25).save(dest / "screen-body-camera.png")

    paint_pcbs(dest)
    print(f"[paint] wrote {dest}")


def _obj_boxes(path: Path):
    """name, colour, (min xyz), (max xyz) for each object in a step_to_obj OBJ."""
    boxes, cur, col, lo, hi = [], None, None, None, None
    with open(path) as fh:
        for line in fh:
            if line.startswith("o "):
                if cur and lo:
                    boxes.append((cur, col, lo, hi))
                cur, col, lo, hi = line[2:].strip(), None, None, None
            elif line.startswith("usemtl"):
                col = line.split()[1]
            elif line.startswith("v "):
                v = [float(t) for t in line.split()[1:4]]
                lo = v if lo is None else [min(a, b) for a, b in zip(lo, v)]
                hi = v if hi is None else [max(a, b) for a, b in zip(hi, v)]
    if cur and lo:
        boxes.append((cur, col, lo, hi))
    return boxes


# reSpeaker Lite board outline (mm, from the STEP) and where the XIAO ESP32-S3 sits on it (Seeed's photos:
# top side, left end, USB-C over the board edge).
RS_PCB = (40.2, -108.0, 82.02, 34.01)
RS_XIAO = (40.2, -101.0, 20.96, 17.78)


def paint_pcbs(dest: Path) -> None:
    """Soldermask, pads, traces and silkscreen for the reSpeaker Lite top side and the XIAO.

    Seeed's STEP has the board outline and parts but no copper or silkscreen, so this is drawn from the
    parts' footprints (pads under every lead), with traces routed between neighbouring pads and the
    labels as printed on Seeed's photos of the v1 board. An approximation, not the real artwork."""
    import random

    from PIL import Image, ImageDraw

    obj = dest.parent / "cad" / "respeaker-lite.obj"
    if not obj.exists():
        return
    rnd = random.Random(11)
    px = 40  # pixels per mm
    x0, y0, w, h = RS_PCB
    W, H = int(w * px), int(h * px)
    col = Image.new("RGB", (W, H), (14, 14, 15))      # matte black soldermask
    hgt = Image.new("L", (W, H), 60)                   # bump: traces/pads raised, mask flat
    dc, dh = ImageDraw.Draw(col), ImageDraw.Draw(hgt)

    def P(x, y):
        return ((x - x0) * px, (y0 + h - y) * px)  # image y down = board -y

    def rect(x1, y1, x2, y2):
        (a, b), (c, e) = P(x1, y2), P(x2, y1)
        return [a, b, c, e]

    gold = (196, 158, 84)
    pads = []
    boxes = [b for b in _obj_boxes(obj) if "PCB" not in b[0]]
    for name, colour, lo, hi in boxes:
        if lo[2] < 1.4:  # bottom side or through-board parts
            continue
        sx, sy = hi[0] - lo[0], hi[1] - lo[1]
        label = name.split("_", 1)[1] if "_" in name else name
        if label[:2] in ("R_", "C_") or label.startswith("LED_"):
            along_x = sx >= sy
            ln = sx if along_x else sy
            pw = ln * 0.38
            for e in (0, 1):
                if along_x:
                    xa = lo[0] - 0.08 if e == 0 else hi[0] - pw + 0.08
                    pads.append((xa, lo[1] - 0.05, xa + pw, hi[1] + 0.05))
                else:
                    ya = lo[1] - 0.08 if e == 0 else hi[1] - pw + 0.08
                    pads.append((lo[0] - 0.05, ya, hi[0] + 0.05, ya + pw))
        elif hi[2] - lo[2] <= 0.25 and sx < 2.5 and sy < 2.5 or colour == "c_d35412":
            pads.append((lo[0] - 0.06, lo[1] - 0.06, hi[0] + 0.06, hi[1] + 0.06))
        elif sx > 2.4 and sy > 2.4 and hi[2] - lo[2] < 3.0:
            # silkscreen corner marks around ICs
            m = 0.45
            for cx, cy, dx, dy in ((lo[0] - m, lo[1] - m, 1, 1), (hi[0] + m, lo[1] - m, -1, 1),
                                   (lo[0] - m, hi[1] + m, 1, -1), (hi[0] + m, hi[1] + m, -1, -1)):
                dc.line([P(cx, cy), P(cx + dx * 0.9, cy)], fill=(222, 222, 216), width=5)
                dc.line([P(cx, cy), P(cx, cy + dy * 0.9)], fill=(222, 222, 216), width=5)
            dc.ellipse(rect(lo[0] - 1.0, hi[1] + 0.3, lo[0] - 0.6, hi[1] + 0.7), fill=(222, 222, 216))
    # XIAO castellations: 7 a side, 2.54 mm pitch, along the long edges
    xx, xy, xw, xh = RS_XIAO
    for k in range(7):
        cx = xx + xw / 2 + (k - 3) * 2.54
        for ey in (xy, xy + xh):
            pads.append((cx - 0.75, ey - 1.1, cx + 0.75, ey + 1.1))
    # the two external pad rows and the JTAG fingers under the XIAO (Seeed's photo of the v1 board)
    for k in range(8):
        cx = 44.6 + k * 2.0
        pads.append((cx - 0.65, -106.6, cx + 0.65, -105.1))
    for k in range(5):
        cx = 63.6 + k * 2.0
        pads.append((cx - 0.65, -106.6, cx + 0.65, -105.1))
    # traces: short Manhattan runs between nearby pads, plus vias
    centres = [((a + c) / 2, (b + e) / 2) for a, b, c, e in pads]
    for i, (ax, ay) in enumerate(centres):
        if rnd.random() < 0.15:
            continue
        near = sorted(centres, key=lambda q: (q[0] - ax) ** 2 + (q[1] - ay) ** 2)[1:9]
        bx, by = rnd.choice(near)
        if (bx - ax) ** 2 + (by - ay) ** 2 > 144:
            continue
        mid = (bx, ay) if rnd.random() < 0.5 else (ax, by)
        for img, fill in ((dc, (24, 24, 26)), (dh, 120)):
            img.line([P(ax, ay), P(*mid), P(bx, by)], fill=fill, width=int(0.22 * px), joint="curve")
        if rnd.random() < 0.25:
            vx, vy = mid
            for img, fill in ((dc, (30, 30, 32)), (dh, 140)):
                img.ellipse(rect(vx - 0.3, vy - 0.3, vx + 0.3, vy + 0.3), fill=fill)
    for a, b, c, e in pads:
        dc.rectangle(rect(a, b, c, e), fill=gold)
        dh.rectangle(rect(a, b, c, e), fill=150)
    silk = (226, 226, 220)
    f = _font(int(1.1 * px), "HelveticaBold")
    fs = _font(int(0.85 * px), "Helvetica")
    dc.text(P(44.0, -103.3), "Mute D3 D2 Usr  +  3V3", font=fs, fill=silk)
    dc.text(P(63.0, -103.3), "43 42 36 35 33", font=fs, fill=silk)
    dc.text(P(41.6, -101.9), "V1.1", font=fs, fill=silk)
    dc.text(P(96.0, -76.4), "ReSpeaker Lite", font=f, fill=silk)
    dc.text(P(108.5, -96.8), "SPK", font=fs, fill=silk)
    dc.text(P(99.0, -100.5), "GND  5V", font=fs, fill=silk)
    col.save(dest / "pcb-respeaker-lite.png")
    hgt.save(dest / "pcb-respeaker-lite-height.png")

    # XIAO ESP32-S3 top: black mask with the castellated pads along both long edges
    xw_px, xh_px = int(20.96 * px), int(17.78 * px)
    img = Image.new("RGB", (xw_px, xh_px), (16, 16, 17))
    d = ImageDraw.Draw(img)
    for k in range(7):
        cx = (20.96 / 2 + (k - 3) * 2.54) * px
        for ey in (0, xh_px):
            d.rectangle([cx - 0.7 * px, ey - 1.3 * px, cx + 0.7 * px, ey + 1.3 * px], fill=gold)
            d.ellipse([cx - 0.5 * px, ey - 0.5 * px, cx + 0.5 * px, ey + 0.5 * px], fill=(8, 8, 8))
    img.save(dest / "pcb-xiao.png")
    # the printed label on the XIAO's RF shield
    lab = Image.new("RGB", (1060, 1000), (238, 238, 234))
    d = ImageDraw.Draw(lab)
    d.text((70, 90), "seeed", font=_font(150, "HelveticaBold"), fill=(20, 20, 20))
    d.text((70, 250), "studio", font=_font(120, "Helvetica"), fill=(20, 20, 20))
    d.text((70, 470), "XIAO ESP32S3", font=_font(100, "HelveticaBold"), fill=(20, 20, 20))
    d.text((70, 610), "Model: XIAO-ESP32S3", font=_font(56), fill=(40, 40, 40))
    d.text((70, 690), "FCC ID / CE / IC", font=_font(56), fill=(40, 40, 40))
    d.rectangle([780, 820, 980, 940], outline=(30, 30, 30), width=10)
    lab.save(dest / "label-xiao.png")


# ===========================================================================
# render driver


def cmd_render(argv: list[str]) -> None:
    import argparse

    p = argparse.ArgumentParser(prog="photoreal_scenes.py render")
    p.add_argument("slugs", nargs="*", default=SLUGS + list(BODY))
    p.add_argument("--samples", type=int, default=768)
    p.add_argument("--res", default="1600x1200")
    p.add_argument("--preview", action="store_true", help="800x600 @ 64 spp")
    p.add_argument("--blender", default=shutil.which("blender") or "/opt/homebrew/bin/blender")
    p.add_argument("--cycles-device", default="AUTO")
    p.add_argument("--save-blend", action="store_true")
    args = p.parse_args(argv)
    if args.preview:
        args.samples, args.res = 64, "800x600"
    cache = cache_dir()
    for slug in args.slugs:
        if slug not in SLUGS and slug not in BODY:
            raise SystemExit(f"unknown slug {slug}")
        out = cache / "out" / slug
        out.mkdir(parents=True, exist_ok=True)
        png = out / "render.png"
        cmd = [args.blender, "-b", "--factory-startup", "-P", str(Path(__file__).resolve()), "--",
               "--scene", slug, "--cache", str(cache), "--out", str(png), "--samples", str(args.samples),
               "--res", args.res, "--backend", args.cycles_device] + (["--save-blend"] if args.save_blend else [])
        print(f"[scenes] {slug}: rendering {args.res} @ {args.samples} spp", flush=True)
        log = subprocess.run(cmd, capture_output=True, text=True)
        (out / "blender.log").write_text(log.stdout[-20000:] + log.stderr[-8000:])
        for line in log.stdout.splitlines():
            if line.startswith("[scene]"):
                print(line, flush=True)
        if log.returncode != 0 or not png.exists():
            sys.stderr.write(log.stdout[-3000:] + log.stderr[-3000:])
            raise SystemExit(f"[scenes] {slug}: blender failed ({log.returncode})")
        finish(png, out / "final.png")


def finish(src: Path, dest: Path) -> None:
    """Camera finishing: faint vignette and luminance grain, like a real sensor at ISO 400-800."""
    import numpy as np
    from PIL import Image

    img = np.asarray(Image.open(src).convert("RGB")).astype(np.float32) / 255.0
    h, w, _ = img.shape
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2)) / math.sqrt(2)
    img *= (1.0 - 0.16 * r ** 2.2)[..., None]
    rng = np.random.default_rng(42)
    grain = rng.normal(0.0, 0.010, (h, w)).astype(np.float32)
    img = np.clip(img + grain[..., None] * (0.35 + 0.65 * (1 - img.mean(axis=2, keepdims=True))), 0, 1)
    Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(dest)


def cmd_publish(argv: list[str]) -> None:
    from PIL import Image

    slugs = argv or SLUGS + list(BODY)
    for slug in slugs:
        dest, stem = (PUBLIC / "body", BODY[slug]) if slug in BODY else (PUBLIC / "scenes", slug)
        dest.mkdir(parents=True, exist_ok=True)
        src = cache_dir() / "out" / slug / "final.png"
        img = Image.open(src).convert("RGB")
        if img.size != (1600, 1200):
            raise SystemExit(f"{slug}: final render is {img.size}, expected 1600x1200")
        for name, im in ((f"{stem}.webp", img), (f"{stem}-960.webp", img.resize((960, 720), Image.LANCZOS))):
            q = 92
            while True:
                im.save(dest / name, "WEBP", quality=q, method=6)
                if (dest / name).stat().st_size <= 300_000 or q <= 60:
                    break
                q -= 4
            print(f"[publish] {name}: {(dest / name).stat().st_size // 1024} KB (q{q})")


# ===========================================================================
# Blender side


def blender_main(argv: list[str]) -> None:  # noqa: C901 - one file, one scene table
    import argparse
    import time

    import bmesh
    import bpy
    from mathutils import Matrix, Vector

    p = argparse.ArgumentParser()
    p.add_argument("--scene", required=True)
    p.add_argument("--cache", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--samples", type=int, default=768)
    p.add_argument("--res", default="1600x1200")
    p.add_argument("--backend", default="AUTO")
    p.add_argument("--save-blend", action="store_true")
    p.add_argument("--paint", help="folder with the screen art (default: <cache>/paint)")
    p.add_argument("--frames", help="hero scenes: START:END of a 72-frame turntable, written to --out as a folder")
    p.add_argument("--film", help="hero scenes: folder of screen frames (f000.png ...); START:END in --frames; the camera drifts")
    p.add_argument("--glb", help="hero scenes: also export the device as a GLB")
    p.add_argument("--device", help="write just the device to this .blend (for rooms/room_lib.py) and stop")
    p.add_argument("--mask", action="store_true", help="white device on black, same camera and focus (for rooms/layer.py)")
    args = p.parse_args(argv)
    CACHE = Path(args.cache)
    PH = CACHE / "polyhaven"
    PAINT = Path(args.paint) if args.paint else CACHE / "paint"
    MAN = {e["id"]: e for e in json.loads(MANIFEST.read_text())["polyhaven"]}

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    coll = scene.collection
    t0 = time.time()

    def V(*a):
        return Vector(a)

    def link(o):
        coll.objects.link(o)
        return o

    def lin(hexcolor):
        hexcolor = hexcolor.lstrip("#")
        c = [int(hexcolor[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)

    # ------------------------------------------------------------ materials

    class Mat:
        def __init__(self, name):
            self.mat = bpy.data.materials.new(name)
            self.mat.use_nodes = True
            self.nt = self.mat.node_tree
            self.bsdf = self.nt.nodes["Principled BSDF"]

        def node(self, kind, **props):
            n = self.nt.nodes.new(kind)
            for k, v in props.items():
                setattr(n, k, v)
            return n

        def link(self, a, b):
            self.nt.links.new(a, b)

        def set(self, **kw):
            for k, v in kw.items():
                self.bsdf.inputs[k.replace("_", " ")].default_value = v
            return self

    def coord(m, kind="Object", scale=1.0, rot=0.0, loc=(0, 0, 0)):
        tc = m.node("ShaderNodeTexCoord")
        mp = m.node("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
        mp.inputs["Rotation"].default_value = (0, 0, rot)
        mp.inputs["Location"].default_value = loc
        m.link(tc.outputs[kind], mp.inputs["Vector"])
        return mp.outputs["Vector"]

    def noise(m, vec, scale, detail=4.0, rough=0.5):
        n = m.node("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        if vec is not None:
            m.link(vec, n.inputs["Vector"])
        return n.outputs["Fac"]

    def maprange(m, val, a, b, c, d):
        r = m.node("ShaderNodeMapRange")
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = a, b
        r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = c, d
        m.link(val, r.inputs["Value"])
        return r.outputs["Result"]

    def bump(m, height, strength, distance):
        b = m.node("ShaderNodeBump")
        b.inputs["Strength"].default_value = strength
        b.inputs["Distance"].default_value = distance
        m.link(height, b.inputs["Height"])
        return b

    def smudge_roughness(m, base, amount, scale=60.0):
        """Fingerprints/micro-wear: patchy roughness from stretched noise + fine voronoi."""
        vec = coord(m, "Object", scale)
        n1 = noise(m, vec, 1.0, 6.0, 0.6)
        vor = m.node("ShaderNodeTexVoronoi")
        vor.feature = "F1"
        vor.inputs["Scale"].default_value = 9.0
        m.link(vec, vor.inputs["Vector"])
        mix = m.node("ShaderNodeMath", operation="MULTIPLY")
        m.link(maprange(m, n1, 0.45, 0.75, 0.0, 1.0), mix.inputs[0])
        m.link(maprange(m, vor.outputs["Distance"], 0.0, 0.5, 1.0, 0.3), mix.inputs[1])
        return maprange(m, mix.outputs["Value"], 0.0, 1.0, base, base + amount)

    def plastic(name, color, rough=0.42, var=0.08, bump_scale=9000.0, coat=0.0, sss=0.0):
        m = Mat(name)
        m.set(Base_Color=lin(color) if isinstance(color, str) else color, Coat_Weight=coat, Coat_Roughness=0.25)
        vec = coord(m, "Object", 1.0)
        m.link(maprange(m, noise(m, vec, 900.0, 3.0), 0.3, 0.7, rough - var, rough + var), m.bsdf.inputs["Roughness"])
        b = bump(m, noise(m, vec, bump_scale, 2.0), 0.08, 0.00002)
        m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        if sss:
            m.set(Subsurface_Weight=sss, Subsurface_Radius=(0.002, 0.0015, 0.001), Subsurface_Scale=0.002)
        return m

    def metal(name, color, rough=0.3, aniso=0.0, blast=0.0, scale=1.0):
        m = Mat(name)
        m.set(Base_Color=lin(color) if isinstance(color, str) else color, Metallic=1.0, Anisotropic=aniso)
        vec = coord(m, "Object", scale)
        m.link(maprange(m, noise(m, vec, 400.0, 4.0), 0.3, 0.7, rough * 0.85, rough * 1.15), m.bsdf.inputs["Roughness"])
        if blast:
            b = bump(m, noise(m, vec, 30000.0, 2.0), blast, 0.000004)
            m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    def brushed(name, color, rough=0.28, along="Z", strength=0.12):
        """Brushed stainless: anisotropic, streaks stretched along `along`."""
        m = Mat(name)
        m.set(Base_Color=lin(color), Metallic=1.0, Anisotropic=0.75)
        sc = {"X": (2.0, 900.0, 900.0), "Y": (900.0, 2.0, 900.0), "Z": (900.0, 900.0, 2.0)}[along]
        vec = coord(m, "Object", sc)
        streak = noise(m, vec, 1.0, 12.0, 0.65)
        m.link(maprange(m, streak, 0.3, 0.7, rough * 0.88, rough * 1.1), m.bsdf.inputs["Roughness"])
        b = bump(m, streak, strength * 0.4, 0.00001)
        m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        tang = m.node("ShaderNodeTangent", direction_type="RADIAL", axis=along)
        m.link(tang.outputs["Tangent"], m.bsdf.inputs["Tangent"])
        # large-scale smudges (fingerprints near the handle, wipe marks)
        sm = smudge_roughness(m, 0.0, 0.06, 2.0)
        add = m.node("ShaderNodeMath", operation="ADD")
        m.link(m.bsdf.inputs["Roughness"].links[0].from_socket, add.inputs[0])
        m.link(sm, add.inputs[1])
        m.link(add.outputs["Value"], m.bsdf.inputs["Roughness"])
        return m

    def glass_black(name, smudge=0.12):
        m = Mat(name)
        m.set(Base_Color=(0.002, 0.002, 0.0025, 1), Specular_IOR_Level=0.5, IOR=1.52)
        m.link(smudge_roughness(m, 0.012, smudge), m.bsdf.inputs["Roughness"])
        return m

    def image(path, colorspace="sRGB"):
        img = bpy.data.images.load(str(path), check_existing=True)
        img.colorspace_settings.name = colorspace
        return img

    def screen_mat(name, path, strength, epaper=False, smudge=0.10, flip=False, ink=False):
        """Lit panel under cover glass. LCD/AMOLED: emission of the UI (true black stays black) with
        the glass's own reflections on top. E-paper: reflective, not emissive; ink=True keeps colored inks."""
        m = Mat(name)
        tex = m.node("ShaderNodeTexImage")
        tex.image = image(path)
        tex.interpolation = "Cubic"
        tex.extension = "CLIP"
        uv = m.node("ShaderNodeUVMap")
        if flip:
            mp = m.node("ShaderNodeMapping")
            mp.inputs["Location"].default_value = (1, 0, 0)
            mp.inputs["Scale"].default_value = (-1, 1, 1)
            m.link(uv.outputs["UV"], mp.inputs["Vector"])
            m.link(mp.outputs["Vector"], tex.inputs["Vector"])
        else:
            m.link(uv.outputs["UV"], tex.inputs["Vector"])
        if epaper:
            # E-ink: ~40% reflectance white, near-black ink, matte with a faint glossy front film.
            ramp = m.node("ShaderNodeValToRGB")
            ramp.color_ramp.elements[0].color = (0.012, 0.012, 0.012, 1)
            ramp.color_ramp.elements[1].color = (0.50, 0.50, 0.475, 1)
            m.link(tex.outputs["Color"], ramp.inputs["Fac"])
            m.link(ramp.outputs["Color"], m.bsdf.inputs["Base Color"])
            if ink:  # the art's own colors, at the panel's reflectance
                dim = m.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
                dim.inputs["Factor"].default_value = 1.0
                dim.inputs[7].default_value = (0.65, 0.65, 0.65, 1)
                m.link(tex.outputs["Color"], dim.inputs[6])
                m.link(dim.outputs[2], m.bsdf.inputs["Base Color"])
            m.set(Roughness=0.75, Coat_Weight=0.35, Coat_Roughness=0.18, Coat_IOR=1.5)
            return m
        m.set(Base_Color=(0.003, 0.003, 0.004, 1), Emission_Strength=strength, Specular_IOR_Level=0.5)
        # LCD pixels show a faint RGB stripe up close; at this scale only a slight softness matters.
        m.link(tex.outputs["Color"], m.bsdf.inputs["Emission Color"])
        m.link(smudge_roughness(m, 0.02, smudge, 50.0), m.bsdf.inputs["Roughness"])
        return m

    def ph_texture(name, pid, tint=None, rough_mul=1.0, rough_add=0.0, scale=1.0, rot=0.0, coat=0.0,
                   coat_rough=0.15, normal=1.0, sheen=0.0, disp=0.0, mapping="Object", loc=(0, 0, 0)):
        """Poly Haven PBR set on object coordinates (metres), repeating at the scan's real size."""
        e = MAN[pid]
        size_mm = e.get("size_mm") or [1000, 1000]
        rep = 1000.0 / float(size_mm[0]) * scale
        m = Mat(name)
        d = PH / pid
        vec = coord(m, mapping, rep if mapping == "Object" else scale, rot, loc)

        def tex(short, cs):
            t = m.node("ShaderNodeTexImage")
            t.image = image(d / f"{pid}_{short}_{e['tier']}.jpg", cs)
            t.projection = "BOX" if mapping == "Object" else "FLAT"
            t.projection_blend = 0.2
            m.link(vec, t.inputs["Vector"])
            return t

        diff = tex("diff", "sRGB")
        col = diff.outputs["Color"]
        if tint:
            mix = m.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
            mix.inputs["Factor"].default_value = 1.0
            m.link(col, mix.inputs["A"])
            mix.inputs["B"].default_value = lin(tint) if isinstance(tint, str) else tint
            col = mix.outputs["Result"]
        m.link(col, m.bsdf.inputs["Base Color"])
        r = tex("rough", "Non-Color")
        m.link(maprange(m, r.outputs["Color"], 0, 1, rough_add, rough_mul + rough_add), m.bsdf.inputs["Roughness"])
        n = tex("nor_gl", "Non-Color")
        nm = m.node("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = normal
        m.link(n.outputs["Color"], nm.inputs["Color"])
        m.link(nm.outputs["Normal"], m.bsdf.inputs["Normal"])
        m.set(Coat_Weight=coat, Coat_Roughness=coat_rough, Sheen_Weight=sheen, Sheen_Roughness=0.45)
        if coat:
            m.link(nm.outputs["Normal"], m.bsdf.inputs["Coat Normal"]) if False else None
        if disp and (d / f"{pid}_disp_{e['tier']}.jpg").exists():
            dt = tex("disp", "Non-Color")
            b = bump(m, dt.outputs["Color"], disp, 0.0005)
            m.link(nm.outputs["Normal"], b.inputs["Normal"])
            m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    def ceramic(name, color, rough=0.08):
        m = Mat(name)
        m.set(Base_Color=lin(color), Coat_Weight=1.0, Coat_Roughness=0.03, Subsurface_Weight=0.05)
        vec = coord(m, "Object", 1.0)
        m.link(maprange(m, noise(m, vec, 30.0, 3.0), 0.3, 0.7, 0.25, 0.4), m.bsdf.inputs["Roughness"])
        b = bump(m, noise(m, vec, 200.0, 3.0), 0.04, 0.0002)
        m.link(b.outputs["Normal"], m.bsdf.inputs["Coat Normal"])
        return m

    def paper_mat(name, path):
        m = Mat(name)
        t = m.node("ShaderNodeTexImage")
        t.image = image(path)
        m.link(t.outputs["Color"], m.bsdf.inputs["Base Color"])
        m.set(Roughness=0.85, Sheen_Weight=0.2, Subsurface_Weight=0.1, Subsurface_Radius=(0.002, 0.002, 0.002),
              Subsurface_Scale=0.001)
        vec = coord(m, "Object", 1.0)
        b = bump(m, noise(m, vec, 3000.0, 6.0), 0.2, 0.00003)
        m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    # ------------------------------------------------------------ geometry helpers

    def mesh_obj(name, bm, mats, smooth=False, sharp=40):
        me = bpy.data.meshes.new(name)
        bm.normal_update()
        bm.to_mesh(me)
        bm.free()
        for mm in mats if isinstance(mats, (list, tuple)) else [mats]:
            if mm is not None:
                me.materials.append(mm.mat if hasattr(mm, "mat") else mm)
        o = link(bpy.data.objects.new(name, me))
        if smooth:
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(sharp))
        return o

    def rbox(name, size, loc, mat, bevel=0.002, seg=4, rot=(0, 0, 0)):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = V(v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.49), segments=seg,
                            profile=0.5, affect="EDGES")
        o = mesh_obj(name, bm, mat, smooth=bevel > 0)
        o.location, o.rotation_euler = loc, rot
        return o

    def rrect_slab(name, w, h, t, r, mat, seg=12, bevel=0.0):
        """Rounded rectangle in XY, thickness t along +Z from z=0. UVs 0..1 over w x h on the top."""
        pts = []
        r = min(r, w / 2 - 1e-6, h / 2 - 1e-6)
        for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180),
                           (w / 2 - r, -h / 2 + r, 270)):
            for i in range(seg + 1):
                a = math.radians(a0 + 90 * i / seg)
                pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        bm = bmesh.new()
        bot = [bm.verts.new((x, y, 0)) for x, y in pts]
        top = [bm.verts.new((x, y, t)) for x, y in pts]
        fb = bm.faces.new(list(reversed(bot)))
        ft = bm.faces.new(top)
        n = len(pts)
        for i in range(n):
            bm.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i]))
        uv = bm.loops.layers.uv.new("UVMap")
        for f in (ft, fb):
            for lp in f.loops:
                lp[uv].uv = (lp.vert.co.x / w + 0.5, lp.vert.co.y / h + 0.5)
        if bevel > 0:
            edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-9]
            bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=3, profile=0.5, affect="EDGES")
        return mesh_obj(name, bm, mat, smooth=True, sharp=50)

    def quad(name, w, h, mat):
        """Plane w x h in XY facing +Z with 0..1 UVs."""
        bm = bmesh.new()
        vs = [bm.verts.new((-w / 2, -h / 2, 0)), bm.verts.new((w / 2, -h / 2, 0)), bm.verts.new((w / 2, h / 2, 0)),
              bm.verts.new((-w / 2, h / 2, 0))]
        f = bm.faces.new(vs)
        uv = bm.loops.layers.uv.new("UVMap")
        for lp, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            lp[uv].uv = c
        return mesh_obj(name, bm, mat)

    def disc(name, r, mat, seg=128):
        bm = bmesh.new()
        vs = [bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), 0))
              for i in range(seg)]
        f = bm.faces.new(vs)
        uv = bm.loops.layers.uv.new("UVMap")
        for lp in f.loops:
            lp[uv].uv = (lp.vert.co.x / (2 * r) + 0.5, lp.vert.co.y / (2 * r) + 0.5)
        return mesh_obj(name, bm, mat)

    def cyl(name, r, depth, loc, mat, seg=96, rot=(0, 0, 0), r2=None, bevel=0.0):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r,
                              radius2=r if r2 is None else r2, depth=depth)
        if bevel > 0:
            rim = [e for e in bm.edges if len(e.link_faces) == 2 and
                   abs(e.link_faces[0].normal.z) > 0.9 and abs(e.link_faces[1].normal.z) < 0.9 or
                   len(e.link_faces) == 2 and abs(e.link_faces[1].normal.z) > 0.9 and abs(e.link_faces[0].normal.z) < 0.9]
            bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=4, profile=0.5, affect="EDGES")
        o = mesh_obj(name, bm, mat, smooth=True, sharp=35)
        o.location, o.rotation_euler = loc, rot
        return o

    def lathe(name, profile, mat, seg=192, loc=(0, 0, 0), rot=(0, 0, 0)):
        """Revolve (r, z) profile points around Z."""
        bm = bmesh.new()
        rings = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in profile])
        for i in range(seg):
            a, b = rings[i], rings[(i + 1) % seg]
            for j in range(len(profile) - 1):
                if profile[j][0] < 1e-7 and profile[j + 1][0] < 1e-7:
                    continue
                bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
        o = mesh_obj(name, bm, mat, smooth=True, sharp=50)
        o.location, o.rotation_euler = loc, rot
        return o

    def torus(name, R, r, loc, mat, rot=(0, 0, 0), seg=128, ring=24, arc=1.0, pitch=0.0):
        bm = bmesh.new()
        rows = []
        n = int(seg * arc)
        for i in range(n + 1):
            a = 2 * math.pi * arc * i / n
            row = []
            for j in range(ring):
                b = 2 * math.pi * j / ring
                rr = R + r * math.cos(b)
                row.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), r * math.sin(b) + pitch * i / n)))
            rows.append(row)
        for i in range(n):
            for j in range(ring):
                bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % ring], rows[i][(j + 1) % ring]))
        o = mesh_obj(name, bm, mat, smooth=True, sharp=80)
        o.location, o.rotation_euler = loc, rot
        return o

    def tube(name, pts, r, mat, res=12):
        cu = bpy.data.curves.new(name, "CURVE")
        cu.dimensions = "3D"
        cu.bevel_depth = r
        cu.bevel_resolution = 4
        cu.use_fill_caps = True
        sp = cu.splines.new("NURBS")
        sp.points.add(len(pts) - 1)
        for pt, c in zip(sp.points, pts):
            pt.co = (*c, 1)
        sp.use_endpoint_u = True
        sp.order_u = 3
        sp.resolution_u = res
        cu.materials.append(mat.mat)
        return link(bpy.data.objects.new(name, cu))

    def extrude_outline(name, outline, t, mat, bevel=0.0):
        bm = bmesh.new()
        bot = [bm.verts.new((x, y, 0)) for x, y in outline]
        f = bm.faces.new(bot)
        if f.normal.z > 0:
            f.normal_flip()
        ext = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]:
            v.co.z = t
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if bevel:
            bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-9],
                            offset=bevel, segments=3, profile=0.5, affect="EDGES")
        return mesh_obj(name, bm, mat, smooth=True, sharp=35)

    def boolean(target, cutter, op="DIFFERENCE"):
        mod = target.modifiers.new("b", "BOOLEAN")
        mod.operation, mod.solver, mod.object = op, "EXACT", cutter
        with bpy.context.temp_override(object=target, active_object=target, selected_objects=[target]):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter, do_unlink=True)

    def bevel_mod(o, width, angle=30, seg=2):
        b = o.modifiers.new("edge", "BEVEL")
        b.width, b.segments, b.limit_method = width, seg, "ANGLE"
        b.angle_limit = math.radians(angle)
        b.harden_normals = True
        b.use_clamp_overlap = True
        return b

    def bounds(objs):
        pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
        return (Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)]))

    def parent_all(objs, name):
        rig = link(bpy.data.objects.new(name, None))
        for o in objs:
            o.parent = rig
        return rig

    # ------------------------------------------------------------ asset loaders

    def ph_model(pid, loc=(0, 0, 0), rot_z=0.0, scale=1.0, keep=None, drop=(), rot=None):
        """Import a Poly Haven glTF (metres); bottom at loc.z, footprint centred on loc.xy."""
        e = MAN[pid]
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(PH / pid / f"{pid}_{e['tier']}.gltf"))
        new = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in new if o.type == "MESH"]
        for o in meshes:
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
        for o in new:
            if o.type != "MESH":
                bpy.data.objects.remove(o, do_unlink=True)
        for o in list(meshes):
            if (keep and not any(k in o.name for k in keep)) or any(dd in o.name for dd in drop):
                meshes.remove(o)
                bpy.data.objects.remove(o, do_unlink=True)
        bpy.context.view_layer.update()
        lo, hi = bounds(meshes)
        c = (lo + hi) / 2
        rig = link(bpy.data.objects.new(pid, None))
        for o in meshes:
            o.matrix_world = Matrix.Translation(V(-c.x, -c.y, -lo.z)) @ o.matrix_world
            o.parent = rig
        rig.scale = (scale, scale, scale)
        rig.rotation_euler = rot if rot is not None else (0, 0, rot_z)
        rig.location = loc
        bpy.context.view_layer.update()
        if rot is not None:  # re-seat on loc.z after a tilt
            lo2, _ = bounds(meshes)
            rig.location.z += loc[2] - lo2.z
            bpy.context.view_layer.update()
        return rig, meshes

    def world_hdri(pid, strength=1.0, rot=0.0, bg=None, tint=None):
        w = bpy.data.worlds.new(pid)
        scene.world = w
        w.use_nodes = True
        nt = w.node_tree
        bgn = nt.nodes["Background"]
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(str(PH / pid / f"{pid}_{MAN[pid]['tier']}.hdr"))
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Rotation"].default_value = (0, 0, math.radians(rot))
        nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
        col = env.outputs["Color"]
        if tint:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            nt.links.new(col, mix.inputs["A"])
            mix.inputs["B"].default_value = tint
            col = mix.outputs["Result"]
        nt.links.new(col, bgn.inputs["Color"])
        bgn.inputs["Strength"].default_value = strength
        if bg is not None:  # camera sees a different strength than the lighting
            lp = nt.nodes.new("ShaderNodeLightPath")
            b2 = nt.nodes.new("ShaderNodeBackground")
            nt.links.new(col, b2.inputs["Color"])
            b2.inputs["Strength"].default_value = bg
            mixs = nt.nodes.new("ShaderNodeMixShader")
            out = nt.nodes["World Output"]
            nt.links.new(lp.outputs["Is Camera Ray"], mixs.inputs["Fac"])
            nt.links.new(bgn.outputs["Background"], mixs.inputs[1])
            nt.links.new(b2.outputs["Background"], mixs.inputs[2])
            nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])

    def area(name, loc, target, size, energy, color=(1, 1, 1), shape="RECTANGLE", spread=180, camera=False):
        data = bpy.data.lights.new(name, "AREA")
        data.shape = shape
        data.size = size[0]
        data.size_y = size[1]
        data.energy = energy
        data.color = color
        data.spread = math.radians(spread)
        o = link(bpy.data.objects.new(name, data))
        o.location = loc
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        o.visible_camera = camera
        return o

    def point(name, loc, energy, radius=0.02, color=(1, 1, 1)):
        data = bpy.data.lights.new(name, "POINT")
        data.energy, data.shadow_soft_size, data.color = energy, radius, color
        o = link(bpy.data.objects.new(name, data))
        o.location = loc
        return o

    def camera(loc, target, lens=50.0, fstop=2.8, focus=None, shift=(0, 0)):
        data = bpy.data.cameras.new("Camera")
        data.lens, data.sensor_width, data.sensor_fit = lens, 36.0, "HORIZONTAL"
        data.clip_start, data.clip_end = 0.005, 50
        data.shift_x, data.shift_y = shift
        cam = link(bpy.data.objects.new("Camera", data))
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.camera = cam
        data.dof.use_dof = True
        data.dof.aperture_fstop = fstop
        data.dof.aperture_blades = 7
        data.dof.aperture_ratio = 1.0
        # Blender focuses on a plane at this depth along the view axis, not at a radius.
        fwd = (Vector(target) - Vector(loc)).normalized()
        data.dof.focus_distance = ((Vector(focus) if focus else Vector(target)) - Vector(loc)).dot(fwd)
        return cam

    # ------------------------------------------------------------ devices
    # Every builder returns (rig, meshes, info): metres, screen facing -Y, top +Z, centred on
    # the bounding box. info["screen"] = centre of the active area (world, before placing).

    def orient(meshes, n, u):
        """Rotate so source screen normal n -> -Y and source up u -> +Z, then centre."""
        n, u = Vector(n).normalized(), Vector(u).normalized()
        r = u.cross(n)
        S = Matrix((r, n, u)).transposed()
        T = Matrix(((1, 0, 0), (0, -1, 0), (0, 0, 1))).transposed()
        M = (T @ S.transposed()).to_4x4()
        for o in meshes:
            o.matrix_world = M @ o.matrix_world
        bpy.context.view_layer.update()
        lo, hi = bounds(meshes)
        c = (lo + hi) / 2
        for o in meshes:
            o.matrix_world = Matrix.Translation(-c) @ o.matrix_world
        bpy.context.view_layer.update()
        return M, c

    def stl_parts(path, centre=None, radius=None, index=None):
        before = set(bpy.data.objects)
        bpy.ops.wm.stl_import(filepath=str(path))
        o = [x for x in bpy.data.objects if x not in before][0]
        bpy.context.view_layer.objects.active = o
        with bpy.context.temp_override(active_object=o, object=o, selected_objects=[o], selected_editable_objects=[o]):
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.mesh.separate(type="LOOSE")
            bpy.ops.object.mode_set(mode="OBJECT")
        parts = [x for x in bpy.data.objects if x not in before]
        parts.sort(key=lambda ob: (-len(ob.data.polygons), round(sum((v.co for v in ob.data.vertices), Vector()).x, 1)))
        keep = []
        for i, ob in enumerate(parts):
            mid = sum((v.co for v in ob.data.vertices), Vector()) / len(ob.data.vertices)
            ok = (i in index) if index is not None else (mid - Vector(centre)).length <= radius
            if ok:
                keep.append((ob, mid))
            else:
                bpy.data.objects.remove(ob, do_unlink=True)
        return keep

    def finish_shell(o, mat, bevel=0.00012):
        o.data.materials.clear()
        o.data.materials.append(mat.mat)
        o.data.shade_smooth()
        o.data.set_sharp_from_angle(angle=math.radians(32))
        bevel_mod(o, bevel, 30, 2)
        o.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True

    def mm(objs):
        bpy.context.view_layer.update()
        for o in objs:
            o.matrix_world = Matrix.Scale(0.001, 4) @ o.matrix_world
        bpy.context.view_layer.update()

    def cores3_parts(shell_hex, screen_png):
        """CoreS3 front module in the STL's own frame (mm): screen towards +Y, top +Z, centre x = 248.39."""
        # Main housing (exploded copy in the STL, 54 x 15.5 x 54 mm frame; front at y = -6.7 mm).
        parts = stl_parts(CACHE / "cad/m5stack-cores3/CoreS3.stl", index=[2])
        shell = parts[0][0]
        finish_shell(shell, plastic("cores3-shell", shell_hex, 0.5, coat=0.0))
        cx, fy = 248.39, -6.7
        objs = [shell]
        # back plate (the stacking base side) and the full-face black glass over the 51.25 mm opening
        back = rrect_slab("cores3-back", 52.0, 52.0, 1.2, 4.0, plastic("cores3-back", shell_hex, 0.5))
        back.rotation_euler = (math.radians(90), 0, 0)
        back.location = (cx, -21.0, 0)
        glass = rrect_slab("cores3-glass", 51.1, 51.1, 1.1, 3.2, glass_black("cores3-glass", 0.07), bevel=0.25)
        glass.rotation_euler = (math.radians(-90), 0, 0)
        glass.location = (cx, fy - 1.25, 0)
        objs += [back, glass]
        # 2.0" 320x240 IPS active area 40.8 x 30.6 mm, upper part of the glass; camera + sensor below
        scr = quad("cores3-screen", 40.8, 30.6, screen_mat("cores3-screen", PAINT / screen_png, 4.5))
        for lp in scr.data.uv_layers[0].data:  # the -90 deg X turn puts image-up at -Z; turn it 180
            lp.uv = (1 - lp.uv[0], 1 - lp.uv[1])
        scr.rotation_euler = (math.radians(-90), 0, 0)
        scr.location = (cx, fy - 0.12, 4.6)
        cam_ring = cyl("cores3-camera", 1.6, 0.2, (cx, fy - 0.06, -19.2), glass_black("cores3-lens", 0.0),
                       rot=(math.radians(90), 0, 0))
        lens = cyl("cores3-lens", 0.9, 0.25, (cx, fy - 0.08, -19.2), metal("cores3-lens-in", "#1a2030", 0.08),
                   rot=(math.radians(90), 0, 0))
        prox = cyl("cores3-prox", 0.7, 0.2, (cx + 4.2, fy - 0.06, -19.2), plastic("cores3-prox", "#0c0b10", 0.2),
                   rot=(math.radians(90), 0, 0))
        objs += [scr, cam_ring, lens, prox]
        return objs

    def room_model(name):
        """A device from rooms/models/: metres, screen facing -Y, top +Z. Those files use films/film_lib.py."""
        for d in ("films", "rooms"):
            if str(HERE / d) not in sys.path:
                sys.path.insert(0, str(HERE / d))
        return importlib.import_module(f"models.{name}")

    def loose(objs):
        """Bake the poses and centre the parts, as orient() leaves the other devices."""
        bpy.context.view_layer.update()
        for o in objs:
            w = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = w
        bpy.context.view_layer.update()
        lo, hi = bounds(objs)
        for o in objs:
            o.matrix_world = Matrix.Translation(-(lo + hi) / 2) @ o.matrix_world
        bpy.context.view_layer.update()
        return objs

    def device_cores3():
        rig_, objs = room_model("m5stack_cores3").build(CACHE, PAINT / "screen-desk-buddy.png", PAINT, glow=4.5)
        loose(objs)
        bpy.data.objects.remove(rig_, do_unlink=True)
        return objs, None

    def device_stick(kind):
        if kind == "sticks3":
            parts = stl_parts(CACHE / "cad/m5stack-sticks3/StickS3.stl", centre=(12, 24, -5), radius=12)
            shellc, front, n = "#3f4043", -0.08, (0, 0, 1)
            win_c, win = (12.0, 30.94), (14.75, 25.0)
            btn_c, btn = (12.0, 10.56), (11.6, 2.1)
            up = (0, 1, 0)
        else:
            parts = stl_parts(CACHE / "cad/m5stack-stickc-plus/StickC-Plus.stl", centre=(0, 0, 0), radius=12)
            shellc, front, n = "#f0a01e", -6.5, (0, 0, -1)
            win_c, win = (0.0, 8.0), (14.75, 24.75)
            btn_c, btn = (0.0, -13.5), (14.5, 8.0)
            up = (0, 1, 0)
        sgn = n[2]
        shell_mat = plastic(f"{kind}-shell", shellc, 0.62 if kind == "sticks3" else 0.38, sss=0.0)
        if kind == "sticks3":  # bead-textured matte shell: low, broad sheen
            shell_mat.set(Specular_IOR_Level=0.32)
        objs = []
        for ob, _ in parts:
            finish_shell(ob, shell_mat, 0.0001)
            objs.append(ob)
        # front lens (black glass) in the screen window, screen active area under it
        lens = rrect_slab(f"{kind}-lens", win[0] - 0.1, win[1] - 0.1, 1.0, 1.2, glass_black(f"{kind}-lens"), bevel=0.15)
        lens.location = (win_c[0], win_c[1], front - sgn * 1.15)
        if sgn < 0:
            lens.rotation_euler = (math.pi, 0, 0)
        objs.append(lens)
        # a dark gasket behind the lens, so its rounded corners never show the empty shell
        gasket = quad(f"{kind}-gasket", win[0] + 1.0, win[1] + 1.0, plastic(f"{kind}-gasket", "#050506", 0.6))
        if sgn < 0:
            gasket.rotation_euler = (math.pi, 0, 0)
        gasket.location = (win_c[0], win_c[1], front - sgn * 1.2)
        objs.append(gasket)
        aa = (13.6, 24.2) if kind == "sticks3" else (13.6, 24.2)
        screen_png = PAINT / ("screen-push-to-talk-remote.png" if kind == "sticks3" else "screen-claude-lamp.png")
        # The StickC UI is drawn landscape (the stick lies on its side); turn it onto the portrait panel.
        sm = screen_mat(f"{kind}-screen", screen_png, 5.0 if kind == "sticks3" else 0.75)
        scr = quad(f"{kind}-screen", aa[0], aa[1], sm)
        if kind != "sticks3":
            # rotate UVs: landscape image -> portrait quad, text top on the panel's +X edge
            me = scr.data
            for lp in me.uv_layers[0].data:
                u, v = lp.uv
                lp.uv = (v, u)
        if sgn < 0:
            scr.rotation_euler = (math.pi, 0, 0)
            scr.scale = (-1, 1, 1)
        scr.location = (win_c[0], win_c[1] + (0.6 if kind == "sticks3" else 0.0), front - sgn * 0.13)
        objs.append(scr)
        if kind == "sticks3":
            b = rrect_slab("sticks3-key1", btn[0], btn[1], 2.0, 1.0, plastic("sticks3-key1", "#1e8fe0", 0.32, coat=0.3,
                                                                              sss=0.3), bevel=0.3)
            b.location = (btn_c[0], btn_c[1], front - 1.0)
            objs.append(b)
        else:
            b = rrect_slab("plus2-keyA", btn[0], btn[1], 1.6, 1.6, shell_mat, bevel=0.35)
            b.rotation_euler = (math.pi, 0, 0)
            b.location = (btn_c[0], btn_c[1], front + 1.2)
            objs.append(b)
            # low raised "M5" on key A, reading across the stick with its top towards the screen,
            # as on M5Stack's StickC Plus2 product photos
            cu = bpy.data.curves.new("M5", "FONT")
            cu.body = "M5"
            cu.size = 6.0
            cu.extrude = 0.1
            cu.align_x, cu.align_y = "CENTER", "CENTER"
            cu.materials.append(shell_mat.mat)
            t = link(bpy.data.objects.new("plus2-m5", cu))
            t.rotation_euler = (math.pi, 0, math.pi)
            t.location = (btn_c[0], btn_c[1], front - 0.42)
            objs.append(t)
        mm(objs)
        _, c = orient(objs, n, up)
        if kind == "sticks3":
            objs += room_model("m5stack_sticks3").fittings(bounds(objs), PAINT)
        return objs, None

    def round_arcs(ob, max_len=1.0):
        """Smooth a coarsely faceted round STL (axis X, mm): split the edges that run along an arc and put each
        new vertex on the arc. Edges across flat faces are left alone."""
        m = ob.matrix_world
        inv = m.inverted()
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        outer = max(math.hypot((m @ v.co).y, (m @ v.co).z) for v in bm.verts)

        def outward(f):
            n, c = (m.to_3x3() @ f.normal).normalized(), m @ f.calc_center_median()
            return (n.y * c.y + n.z * c.z) / max(1e-6, math.hypot(c.y, c.z))

        for _ in range(6):
            bm.normal_update()
            todo = []
            for e in bm.edges:
                a, b = (m @ v.co for v in e.verts)
                ra, rb = math.hypot(a.y, a.z), math.hypot(b.y, b.z)
                if min(ra, rb) < 20 or abs(ra - rb) > 0.03 or (a - b).length < max_len:
                    continue
                turn = abs((math.atan2(a.z, a.y) - math.atan2(b.z, b.y) + math.pi) % (2 * math.pi) - math.pi)
                wall = min(ra, rb) > outer - 0.06 and all(outward(f) > 0.3 for f in e.link_faces)
                if turn > 0.004 and (turn < math.radians(9) or (wall and turn < math.radians(70))):
                    todo.append((e, (ra + rb) / 2))
            if not todo:
                break
            for e, r in todo:
                _, v = bmesh.utils.edge_split(e, e.verts[0], 0.5)
                w = m @ v.co
                k = r / math.hypot(w.y, w.z)
                v.co = inv @ Vector((w.x, w.y * k, w.z * k))
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        bm.to_mesh(ob.data)
        bm.free()
        return outer

    def turned_normals(ob, outer, depth=2.2):
        """Shade the outside wall and its rounded rims as one turned surface: the slope depends only on the
        position along the axis (X), so the triangles of the source file no longer show."""
        me, m = ob.data, ob.matrix_world
        rot = m.to_3x3()
        nrm = [Vector(n.vector) for n in me.corner_normals]
        slope, picked = {}, []
        for p in me.polygons:
            c, n = m @ p.center, (rot @ p.normal).normalized()
            r = math.hypot(c.y, c.z)
            out = (n.y * c.y + n.z * c.z) / max(1e-6, r)
            corners = [m @ me.vertices[v].co for v in p.vertices]
            if r > outer - depth and out > 0.25 and min(math.hypot(q.y, q.z) for q in corners) > outer - depth:
                picked.append(p)
                for q in corners:
                    acc = slope.setdefault(round(q.x, 1), [0.0, 0.0])
                    acc[0] += n.x * p.area
                    acc[1] += p.area
        for p in picked:
            for li in p.loop_indices:
                q = m @ me.vertices[me.loops[li].vertex_index].co
                acc = slope[round(q.x, 1)]
                nx = max(-0.98, min(0.98, acc[0] / max(1e-9, acc[1])))
                k = math.sqrt(1 - nx * nx) / math.hypot(q.y, q.z)
                nrm[li] = (rot.inverted() @ Vector((nx, q.y * k, q.z * k))).normalized()
        me.normals_split_custom_set(nrm)

    def device_stopwatch():
        parts = stl_parts(CACHE / "cad/m5stack-stopwatch/StopWatch.stl", centre=(7.5, 0, 0), radius=30)
        body = plastic("stopwatch-body", "#26282b", 0.45)
        keys = {"red": plastic("sw-power", "#c4361e", 0.32, coat=0.4), "yellow": plastic("sw-keya", "#f2a414", 0.32, coat=0.4),
                "blue": plastic("sw-keyb", "#1d55c9", 0.32, coat=0.4)}
        objs = []
        for ob, mid in parts:
            if len(ob.data.polygons) > 1000:
                outer = round_arcs(ob)
                finish_shell(ob, body, 0.00012)
                turned_normals(ob, outer)
            else:
                finish_shell(ob, keys["red"] if mid.y < 0 else keys["yellow"] if mid.z > 0 else keys["blue"], 0.00008)
            objs.append(ob)
        glass = lathe("stopwatch-glass", [(0, 0), (24.35, 0), (24.35, 0.45), (24.0, 0.8), (0, 0.8)],
                      glass_black("stopwatch-glass"), seg=192)
        glass.rotation_euler = (0, math.radians(90), 0)
        glass.location = (14.25, 0, 0)
        scr = disc("stopwatch-screen", 21.9, screen_mat("stopwatch-screen", PAINT / "screen-muse-stopwatch.png", 5.0))
        scr.rotation_euler = (0, math.radians(90), 0)
        scr.location = (15.07, 0, 0)
        # disc local +Y -> world: rotating about Y keeps Y, so image up = +Y (the watch's top)
        objs += [glass, scr]
        mm(objs)
        _, c = orient(objs, (1, 0, 0), (0, 1, 0))
        return objs, None

    def device_reterminal(art="screen-fridge-calendar.png", ink=False):
        """reTerminal E1001 and E1002: Seeed's CAD is one file for both, only the panel behind the mask differs."""
        before = set(bpy.data.objects)
        bpy.ops.wm.obj_import(filepath=str(CACHE / "cad/reterminal-e1001.obj"), forward_axis="Y", up_axis="Z")
        objs = []
        for o in [o for o in bpy.data.objects if o not in before]:
            vid = int(o.name.split("_")[0][1:])
            if vid <= 14 or 19 <= vid <= 23:
                objs.append(o)
            else:
                bpy.data.objects.remove(o, do_unlink=True)
        frame = plastic("ret-frame", "#ecebe7", 0.38)
        back = plastic("ret-back", "#e9e8e4", 0.46)
        grey = metal("ret-nut", "#b9bbbd", 0.3)
        green = plastic("ret-green", "#2fb36b", 0.3, coat=0.3)
        white_btn = plastic("ret-btn", "#e2e2de", 0.35)
        panel = Mat("epaper-border")
        panel.set(Base_Color=(0.42, 0.42, 0.40, 1), Roughness=0.7, Coat_Weight=0.35, Coat_Roughness=0.15)
        for o in objs:
            vid = int(o.name.split("_")[0][1:])
            # 19 is the white front mask that carries the picture window; 20 to 22 are the tape behind it
            mat = {1: back, 4: frame, 13: white_btn, 14: green, 19: frame, 23: frame}.get(vid)
            if mat is None:
                mat = panel if 20 <= vid <= 22 else grey
            finish_shell(o, mat, 0.00015 if vid in (1, 4) else 0.00006)
        # The window in Seeed's CAD runs from y = 16.4 to 113.9 mm of 120, so its middle is 65.15 mm up;
        # the panel sits behind the mask (z = 2.7) and its tape (z = 2.55).
        scr = quad("ret-screen", 163.2, 97.92, screen_mat("ret-screen", PAINT / art, 0, epaper=True, ink=ink))
        scr.location = (0.0, 65.15, 2.5)
        objs.append(scr)
        slot = plastic("ret-slot", "#17181a", 0.6)
        for x in (-37.5, 37.5):  # cross-head screws: the CAD has only their threaded sleeves
            for y in (8.0, 114.0):
                objs.append(cyl("ret-screw", 2.35, 1.0, (x, y, -12.2), grey))
                objs += [rbox("ret-slot", s, (x, y, -12.7), slot, bevel=0) for s in ((2.6, 0.5, 0.1), (0.5, 2.6, 0.1))]
        if (PAINT / "ret-back.png").exists():  # printed icons and the rating label, just off the back face
            m = Mat("ret-print")
            t = m.node("ShaderNodeTexImage")
            t.image = image(PAINT / "ret-back.png")
            m.link(t.outputs["Color"], m.bsdf.inputs["Base Color"])
            m.link(t.outputs["Alpha"], m.bsdf.inputs["Alpha"])
            m.set(Roughness=0.45)
            p = quad("ret-print", 87.4, 119.2, m)
            p.rotation_euler = (0, math.pi, 0)
            p.location = (0.0, 59.9, -13.03)
            objs.append(p)
        mm(objs)
        _, c = orient(objs, (0, 0, 1), (0, 1, 0))
        return objs, None

    def device_waveshare():
        # Case from the 2D drawing: 55.0 mm diameter, 15.05 mm thick, rounded back; bead-blasted
        # silver anodised aluminium. The official AMOLED module (STEP) sits in the front.
        alu = metal("ws-alu", "#c9cbcd", 0.34, blast=0.12)
        prof = [(0, 0), (19.0, 0), (22.5, 0.35), (25.2, 1.6), (26.9, 3.6), (27.5, 6.0), (27.5, 12.8), (27.4, 14.2),
                (27.1, 14.85), (26.7, 15.05), (26.95, 15.05)]
        prof = prof[:-1] + [(26.95, 15.05), (26.95, 13.0), (0, 13.0)]
        case = lathe("ws-case", prof, alu, seg=256)
        objs = [case]
        before = set(bpy.data.objects)
        bpy.ops.wm.obj_import(filepath=str(CACHE / "cad/waveshare-amoled-1-75c.obj"), forward_axis="Y", up_axis="Z")
        mod = [o for o in bpy.data.objects if o not in before][0]
        bm = bmesh.new()
        bm.from_mesh(mod.data)
        ymax = max(v.co.y for v in bm.verts)
        front = [v.co for v in bm.verts if v.co.y > ymax - 0.3]
        mcx = (min(c.x for c in front) + max(c.x for c in front)) / 2
        mcz = (min(c.z for c in front) + max(c.z for c in front)) / 2
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if math.hypot(v.co.x - mcx, v.co.z - mcz) > 26.95],
                         context="VERTS")
        for v in bm.verts:
            v.co.x -= mcx
            v.co.z -= mcz
        bm.to_mesh(mod.data)
        bm.free()
        # module: diameter 53.82, thickness 4.02 along +Y (front at y = 2.12) -> lay along +Z, front at z = 15.25
        mod.rotation_euler = (math.radians(90), 0, 0)  # +Y (glass side) -> +Z
        mod.location = (0, 0, 15.25 - 2.12 - 0.0)
        finish_shell(mod, glass_black("ws-glass", 0.14), 0.0001)
        objs.append(mod)
        scr = disc("ws-screen", 21.88, screen_mat("ws-screen", PAINT / "screen-ai-charm.png", 5.0))
        scr.location = (0, 0, 15.27)
        objs.append(scr)
        # Edge details from Waveshare's product photos (12 o'clock = lanyard holes, angles CCW from +X,
        # +X = right as seen from the front): top edge PWR pill (~65 deg), two lanyard holes, mic (~118);
        # bottom edge mic (~238), USB-C under a silicone cover (~256), BOOT pill (~288), speaker holes (~305-320).
        def at(deg, r, z):
            a = math.radians(deg)
            return (r * math.cos(a), r * math.sin(a), z), a

        for deg in (65, 288):
            loc, a = at(deg, 27.35, 9.0)
            objs.append(rbox("ws-key", (1.6, 6.2, 2.6), loc, alu, bevel=0.75, seg=5, rot=(0, 0, a)))
        loc, a = at(256, 27.25, 8.6)
        objs.append(rbox("ws-usb-cover", (1.3, 10.5, 4.4), loc, plastic("ws-silicone", "#9a9ca0", 0.62, var=0.05),
                         bevel=1.2, seg=6, rot=(0, 0, a)))

        def drill(deg, r_hole, z=8.6, depth=5.0):
            loc, a = at(deg, 27.5, z)
            h = cyl("ws-hole", r_hole, depth, loc, alu, seg=24, rot=(math.radians(90), 0, a - math.pi / 2))
            boolean(case, h)

        for deg in (86.5, 93.5):
            drill(deg, 0.6)
        for deg in (118, 238):
            drill(deg, 0.35)
        for k in range(5):
            drill(304 + k * 3.4, 0.42)
        mm(objs)
        _, c = orient(objs, (0, 0, 1), (0, 1, 0))
        return objs, None

    def device_echo():
        """Echo Show 5 (2nd gen, charcoal). Amazon publish no CAD: see rooms/models/amazon_echo_show_5_2nd_gen.py."""
        objs = loose(room_model("amazon_echo_show_5_2nd_gen").build(PAINT / "screen-old-echo-muse-speaker.png", glow=3.4))
        for o in objs:  # the kitchen's window lifts the charcoal; under the studio lamps it needs its lighter shade
            for m in o.data.materials:
                if m.name == "echo-fabric":
                    br = next(n for n in m.node_tree.nodes if n.type == "TEX_BRICK")
                    br.inputs["Color1"].default_value, br.inputs["Color2"].default_value = lin("#4a4d53"), lin("#33353a")
                elif m.name == "echo-frame":
                    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = lin("#2b2d31")
        return objs, None

    # ------------------------------------------------------------ /body product shots

    def stl_whole(path, mat, bevel=0.00012):
        before = set(bpy.data.objects)
        bpy.ops.wm.stl_import(filepath=str(path))
        o = [x for x in bpy.data.objects if x not in before][0]
        finish_shell(o, mat, bevel)
        return o

    def obj_parts(path):
        before = set(bpy.data.objects)
        bpy.ops.wm.obj_import(filepath=str(path), forward_axis="Y", up_axis="Z")
        return {int(o.name.split("_")[0][1:]): o for o in bpy.data.objects if o not in before}

    def planar_mat(name, col_png, x0, w, y0, h, axes=(0, 1), height_png=None, edge_hex="#2a2721", normal_axis=2):
        """Board material: a painted top (object-space planar map, mm) over FR-4 edges. Gold where the
        paint is gold (metallic), soldermask elsewhere; optional height map for traces and pads."""
        m = Mat(name)
        tc = m.node("ShaderNodeTexCoord")
        sep = m.node("ShaderNodeSeparateXYZ")
        m.link(tc.outputs["Object"], sep.inputs[0])

        def norm(sock, o, d):
            a = m.node("ShaderNodeMath", operation="SUBTRACT")
            m.link(sock, a.inputs[0])
            a.inputs[1].default_value = o
            b = m.node("ShaderNodeMath", operation="DIVIDE")
            m.link(a.outputs[0], b.inputs[0])
            b.inputs[1].default_value = d
            return b.outputs[0]

        comb = m.node("ShaderNodeCombineXYZ")
        m.link(norm(sep.outputs[axes[0]], x0, w), comb.inputs[0])
        m.link(norm(sep.outputs[axes[1]], y0, h), comb.inputs[1])

        def tex(png, cs):
            t = m.node("ShaderNodeTexImage")
            t.image = image(PAINT / png, cs)
            t.extension = "EXTEND"
            t.interpolation = "Cubic"
            m.link(comb.outputs[0], t.inputs["Vector"])
            return t

        col = tex(col_png, "sRGB")
        geo = m.node("ShaderNodeNewGeometry")
        sepn = m.node("ShaderNodeSeparateXYZ")
        m.link(geo.outputs["Normal"], sepn.inputs[0])
        ab = m.node("ShaderNodeMath", operation="ABSOLUTE")
        m.link(sepn.outputs[normal_axis], ab.inputs[0])
        top = m.node("ShaderNodeMath", operation="GREATER_THAN")
        m.link(ab.outputs[0], top.inputs[0])
        top.inputs[1].default_value = 0.6
        mix = m.node("ShaderNodeMix", data_type="RGBA")
        m.link(top.outputs[0], mix.inputs["Factor"])
        mix.inputs["A"].default_value = lin(edge_hex)
        m.link(col.outputs["Color"], mix.inputs["B"])
        m.link(mix.outputs["Result"], m.bsdf.inputs["Base Color"])
        # gold = red well above blue in the paint
        rgb = m.node("ShaderNodeSeparateColor")
        m.link(col.outputs["Color"], rgb.inputs[0])
        diff = m.node("ShaderNodeMath", operation="SUBTRACT")
        m.link(rgb.outputs[0], diff.inputs[0])
        m.link(rgb.outputs[2], diff.inputs[1])
        isgold = m.node("ShaderNodeMath", operation="GREATER_THAN")
        m.link(diff.outputs[0], isgold.inputs[0])
        isgold.inputs[1].default_value = 0.25
        gold_top = m.node("ShaderNodeMath", operation="MULTIPLY")
        m.link(isgold.outputs[0], gold_top.inputs[0])
        m.link(top.outputs[0], gold_top.inputs[1])
        m.link(gold_top.outputs[0], m.bsdf.inputs["Metallic"])
        m.link(maprange(m, gold_top.outputs[0], 0, 1, 0.42, 0.22), m.bsdf.inputs["Roughness"])
        m.set(Coat_Weight=0.25, Coat_Roughness=0.3)
        if height_png:
            ht = tex(height_png, "Non-Color")
            b = bump(m, ht.outputs["Color"], 0.35, 0.00004)
            m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    def device_stackchan():
        """M5Stack StackChan (K151): M5Stack's own body, servo and base STLs with the CoreS3 head.
        The STLs are exploded; the offsets seat each part on its mating face (servo disc on the base
        turntable, the servo column centred in the head shell, CoreS3 on the shell's open front), which
        gives M5Stack's drawing: 54 wide, 61.5 deep, 70.5 mm tall."""
        d = CACHE / "cad/m5stack-stackchan"
        light = plastic("sc-light", "#d3d4d6", 0.45)
        dark = plastic("sc-dark", "#45484d", 0.55)
        base = stl_whole(d / "StackChan-Base.stl", dark)
        servo = stl_whole(d / "StackChan-ServoBody.stl", light)
        servo.location = (-123.0, -0.24, 0.8)
        body = stl_whole(d / "StackChan-MainBody.stl", light)
        body.location = (-369.03, 11.71, 1.6)
        head = cores3_parts("#d3d4d6", "screen-desk-buddy.png")
        bpy.context.view_layer.update()
        M = Matrix.Translation((355.09, -362.49, 10.9)) @ Matrix.Rotation(math.pi, 4, "Z")
        for o in head:
            o.matrix_world = M @ o.matrix_world
        objs = [base, servo, body] + head
        bpy.context.view_layer.update()
        for o in objs:
            o.matrix_world = Matrix.Translation((-106.73, 324.56, 32.6)) @ o.matrix_world
        mm(objs)
        orient(objs, (0, -1, 0), (0, 0, 1))
        return objs, None

    def device_voicepe():
        """Home Assistant Voice PE from Nabu Casa's enclosure STL (all parts, exploded). Lid, dial,
        LED diffuser and centre button are stacked into the base; the dial sits flush with the lid."""
        ids = [0, 2, 3, 4, 5, 6, 8, 9, 10, 11]  # 1 and 7 are internal light guides
        parts = stl_parts(CACHE / "cad/ha-voice-pe/voice_preview_edition_enclosure_all_parts.stl", index=ids)
        P = {i: ob for i, (ob, _) in zip(ids, parts)}
        white = plastic("vpe-white", "#f1f1ee", 0.4, var=0.05)
        led = Mat("vpe-led")
        led.set(Base_Color=(0.85, 0.9, 0.95, 1), Roughness=0.35, Emission_Color=(0.18, 0.55, 1.0, 1),
                Emission_Strength=3.0)
        foot = plastic("vpe-foot", "#3b3b3b", 0.8)
        top = 24.0
        for i, ob in P.items():
            if i in (0, 2, 3, 5, 6):
                finish_shell(ob, white, 0.00012 if i in (0, 3) else 0.00006)
            elif i == 4:
                finish_shell(ob, led, 0.00004)
            else:
                finish_shell(ob, foot, 0.00008)
        P[3].location = (0, 0, top - 203.6)
        P[2].location = (-70.0, 0, top - 0.3 - 124.0)
        P[4].location = (70.0, 0, top - 0.4 - 123.6)
        P[5].location = (0, 0, top - 0.35 - 124.0)
        P[6].location = (0, 0, 47.45)
        for i in (8, 9, 10, 11):
            P[i].location = (0, 0, 149.5)
        inside = rbox("vpe-inside", (72.0, 72.0, 13.0), (0, 0, 11.0), plastic("vpe-pcb", "#1d1f22", 0.6), bevel=0)
        objs = list(P.values()) + [inside]
        mm(objs)
        orient(objs, (0, -1, 0), (0, 0, 1))
        return objs, None

    def device_watcher():
        """Seeed SenseCAP Watcher from Seeed's own shell STEP (V1): front and back shell, round touch
        glass, camera window, light window and scroll wheel; the 1.45" round LCD shows its idle face."""
        P = obj_parts(CACHE / "cad/sensecap-watcher.obj")
        keep = {22: plastic("watcher-shell", "#ebeae6", 0.42), 26: plastic("watcher-back", "#ebeae6", 0.45),
                23: glass_black("watcher-lens-win", 0.03), 25: plastic("watcher-light", "#2a2c30", 0.25),
                29: glass_black("watcher-glass", 0.06), 38: plastic("watcher-wheel", "#2e3034", 0.55),
                40: plastic("watcher-cam", "#111114", 0.4)}
        objs = []
        for vid, o in P.items():
            if vid in keep:
                finish_shell(o, keep[vid], 0.00008)
                objs.append(o)
            else:
                bpy.data.objects.remove(o, do_unlink=True)
        scr = disc("watcher-screen", 18.4, screen_mat("watcher-screen", PAINT / "screen-body-camera.png", 4.0))
        scr.rotation_euler = (math.radians(-90), 0, 0)  # faces +Y; image up -> -Z, the Watcher's top
        scr.location = (0.0, 17.04, 0.0)
        lens = cyl("watcher-lens", 1.5, 0.12, (-23.9, 17.26, -28.4), metal("watcher-lens-in", "#1a2030", 0.08),
                   rot=(math.radians(90), 0, 0))
        objs += [scr, lens]
        mm(objs)
        orient(objs, (0, 1, 0), (0, 0, -1))
        return objs, None

    def xiao_parts():
        """Seeed XIAO ESP32-S3 from Seeed's STEP, in the STEP's own axes (millimetres)."""
        X = obj_parts(CACHE / "cad/xiao-esp32s3.obj")
        epoxy = plastic("ic-epoxy", "#151517", 0.55, var=0.05)
        tin = metal("tin", "#c9c9c4", 0.25)
        goldm = metal("gold", "#d6aa5a", 0.25)
        steel = metal("usb-shell", "#c4c6c8", 0.22)
        xpcb = planar_mat("xiao-pcb", "pcb-xiao.png", -8.7, 20.96, -15.0, 17.78, axes=(0, 2), normal_axis=2)
        xmat = {"c_a0a0a0": steel, "c_4c4c4c": epoxy, "c_4d4d4d": plastic("xiao-btn", "#cfcfcb", 0.4),
                "c_0000ff": tin, "c_fbfaf5": goldm}
        xiao = []
        for vid, o in X.items():
            col = o.data.materials[0].name if o.data.materials else ""
            mat = xpcb if vid == 37 else metal("xiao-shield", "#c3c5c6", 0.3, blast=0.05) if vid == 25 else \
                xmat.get(col.split(".")[0], tin)
            finish_shell(o, mat, 0.00002)
            xiao.append(o)
        lab = quad("xiao-label", 9.2, 8.6, paper_mat("xiao-label", PAINT / "label-xiao.png"))
        lab.rotation_euler = (math.radians(-90), 0, 0)
        lab.location = (0.3, 3.02, -6.1)
        xiao.append(lab)
        return xiao

    def device_xiao():
        """The XIAO on its own, lying flat, its USB-C socket towards -X."""
        objs = xiao_parts()
        bpy.context.view_layer.update()
        R = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        for o in objs:
            o.matrix_world = R @ o.matrix_world
        mm(objs)
        orient(objs, (0, -1, 0), (0, 0, 1))
        return objs, None

    def device_respeaker():
        """Seeed reSpeaker Lite (KiCad STEP, v1.1) with Seeed's XIAO ESP32-S3 STEP fitted at the left
        end as shipped. The STEP carries no copper or silkscreen: the board top is painted from the
        parts' footprints (see paint_pcbs)."""
        P = obj_parts(CACHE / "cad/respeaker-lite.obj")
        epoxy = plastic("ic-epoxy", "#151517", 0.55, var=0.05)
        cap = plastic("mlcc", "#8c7456", 0.5)
        res = plastic("resistor", "#111111", 0.5)
        tin = metal("tin", "#c9c9c4", 0.25)
        goldm = metal("gold", "#d6aa5a", 0.25)
        nylon = plastic("jst-nylon", "#efece2", 0.45, sss=0.2)
        steel = metal("usb-shell", "#c4c6c8", 0.22)
        orange = plastic("jack-orange", "#c96a12", 0.3, coat=0.5)
        ledm = plastic("led", "#f4f1e6", 0.3)
        objs = []
        for vid, o in P.items():
            name = o.name.split("_", 1)[1] if "_" in o.name else o.name
            col = o.data.materials[0].name if o.data.materials else ""
            lo, hi = bounds([o])
            sz = hi - lo
            if "PCB" in name:
                mat = planar_mat("rs-pcb", "pcb-respeaker-lite.png", RS_PCB[0], RS_PCB[2], RS_PCB[1], RS_PCB[3],
                                 height_png="pcb-respeaker-lite-height.png")
            elif col.startswith("c_d35412"):
                mat = tin
            elif name.startswith("R_"):
                mat = res
            elif name.startswith("C_"):
                mat = cap
            elif name.startswith("LED_"):
                mat = ledm
            elif "Crystal" in name:
                mat = steel
            elif name == "PRT000A1":
                mat = epoxy
            elif name.startswith("PRT000A"):
                mat = orange
            elif vid in (168, 186):
                mat = steel
            elif vid in (159, 177):
                mat = nylon
            elif sz.z <= 0.26:
                mat = tin
            else:
                mat = epoxy
            finish_shell(o, mat, 0.00002)
            objs.append(o)
        xiao = xiao_parts()
        bpy.context.view_layer.update()
        R = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        T = Matrix.Translation((RS_XIAO[0] + 12.26, RS_XIAO[1] + 15.0, 1.71))
        for o in xiao:
            o.matrix_world = T @ R @ o.matrix_world
        objs += xiao
        mm(objs)
        orient(objs, (0, -1, 0), (0, 0, 1))
        return objs, None

    def device_smalltv():
        """GeekMagic SmallTV Ultra, modelled from the seller's published size (no CAD is published): a soft
        ABS cabinet, inset black fascia with a square 1.54" 240x240 IPS, vents on the sides, four rubber
        feet and a USB-C lead out of the back."""
        shell = plastic("tv-shell", "#eeb23a", 0.36, coat=0.25)
        dark = plastic("tv-fascia", "#0c0e0f", 0.32, coat=0.5)
        rubber = plastic("tv-rubber", "#17181a", 0.75)
        objs = []
        body = rrect_slab("tv-body", 45.0, 38.2, 35.0, 7.0, shell, seg=20, bevel=2.6)
        body.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
        body.rotation_euler = (math.radians(90), 0, 0)
        body.location = (0, 17.5, 21.1)
        seam = rrect_slab("tv-seam", 45.12, 38.32, 0.35, 7.0, rubber, seg=20)
        seam.rotation_euler = (math.radians(90), 0, 0)
        seam.location = (0, 9.6, 21.1)
        fascia = rrect_slab("tv-front", 38.4, 32.4, 1.5, 4.6, dark, seg=16, bevel=0.45)
        fascia.rotation_euler = (math.radians(90), 0, 0)
        fascia.location = (0, -16.6, 21.3)
        glass = rrect_slab("tv-glass", 30.6, 30.6, 0.5, 1.6, glass_black("tv-glass", 0.05), seg=12, bevel=0.15)
        glass.rotation_euler = (math.radians(90), 0, 0)
        glass.location = (0, -17.9, 21.3)
        scr = quad("tv-screen", 27.7, 27.7, screen_mat("tv-screen", PAINT / "screen-smalltv.png", 5.0))
        scr.rotation_euler = (math.radians(90), 0, 0)
        scr.location = (0, -18.43, 21.3)
        objs += [body, seam, fascia, glass, scr]
        for sx in (-1, 1):
            for i in range(5):
                objs.append(rbox("tv-vent", (0.7, 11.0, 1.3), (sx * 22.45, -1.5, 13.6 + i * 3.6), rubber, bevel=0.5))
            for fy in (-10, 11):
                objs.append(cyl("tv-foot", 3.4, 2.4, (sx * 15, fy, 1.2), rubber, bevel=0.5))
        objs.append(rbox("tv-plug", (9.6, 13.0, 5.6), (0, 23.0, 10.0), rubber, bevel=1.7))
        objs.append(cyl("tv-relief", 2.3, 8.0, (0, 32.5, 10.0), rubber, rot=(math.radians(90), 0, 0), r2=1.7))
        lead = tube("tv-lead", [(0, 34, 10), (0, 42, 9.6), (4, 52, 3.4), (22, 60, 1.7), (52, 56, 1.7), (92, 62, 1.7),
                                (150, 92, 1.7)], 1.6, rubber)
        bpy.context.view_layer.objects.active = lead
        lead.select_set(True)
        bpy.ops.object.convert(target="MESH")
        mm(objs + [lead])
        # The lead runs out of frame, so it must not steer the framing: it follows the cabinet instead.
        lo_, hi_ = bounds(objs)
        c_ = Matrix.Translation(-(lo_ + hi_) / 2)
        for o in objs + [lead]:
            o.matrix_world = c_ @ o.matrix_world
        bpy.context.view_layer.update()
        extras.append(lead)
        return objs, None

    def studio(paper_hex, key=110.0, rim=30.0, fill=14.0, hdri=0.35, gain=0.22):
        """Seamless paper sweep (floor curving up into a wall behind), soft key from front-left,
        a strip rim from behind-right, a low fill and a studio HDRI for reflections."""
        prof = [(-1.6, 0.0), (0.05, 0.0)]
        R = 0.26
        for i in range(1, 25):
            a = math.pi / 2 * i / 24
            prof.append((0.05 + R * math.sin(a), R - R * math.cos(a)))
        prof.append((0.05 + R, 1.6))
        bm = bmesh.new()
        rows = [[bm.verts.new((x, y, z)) for y, z in prof] for x in (-1.6, 1.6)]
        for i in range(len(prof) - 1):
            bm.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
        m = Mat("sweep")
        m.set(Base_Color=lin(paper_hex), Roughness=0.8, Specular_IOR_Level=0.25)
        vec = coord(m, "Object", 1.0)
        b = bump(m, noise(m, vec, 2500.0, 3.0), 0.03, 0.00002)
        m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        mesh_obj("sweep", bm, m, smooth=True, sharp=80)
        world_hdri("studio_small_09", hdri * gain, rot=40)
        area("key", (-0.38, -0.36, 0.46), (0, 0, 0.03), (0.55, 0.55), key * gain, (1.0, 0.98, 0.95))
        area("rim", (0.32, 0.2, 0.26), (0, 0, 0.03), (0.09, 0.6), rim * gain, (0.95, 0.97, 1.0))
        area("fill", (0.5, -0.35, 0.1), (0, 0, 0.03), (0.7, 0.4), fill * gain, (0.96, 0.98, 1.0))

    def hero_studio(paper_hex, k=1.0):
        """The library's pale studio: a seamless sage sweep, one big window-like softbox, a strip that
        draws the edge highlight, a low fill. k scales the lamps with the product so all pictures match."""
        studio(paper_hex, key=0, rim=0, fill=0, hdri=1.5)
        for name in ("key", "rim", "fill"):
            bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
        c = (0, 0, 0.03 * k)
        area("key", (-0.34 * k, -0.30 * k, 0.44 * k), c, (0.5 * k, 0.5 * k), 13.5 * k * k, (1.0, 0.97, 0.93))
        area("rim", (0.30 * k, 0.24 * k, 0.26 * k), c, (0.10 * k, 0.6 * k), 5.0 * k * k, (0.94, 0.97, 1.0))
        area("top", (0.0, 0.10 * k, 0.55 * k), c, (0.6 * k, 0.25 * k), 5.0 * k * k, (1.0, 1.0, 1.0))
        area("fill", (0.5 * k, -0.35 * k, 0.12 * k), c, (0.7 * k, 0.4 * k), 3.2 * k * k, (0.96, 0.98, 1.0))

    def export_glb(path):
        """Web copy of the device: modifiers applied, dense CAD thinned, y-up, standing on y = 0."""
        bpy.ops.object.select_all(action="DESELECT")
        total = sum(len(o.data.polygons) for o in objs if o.type == "MESH")
        added = []
        for o in objs:
            o.select_set(True)
            if o.type == "MESH" and total > 60000 and len(o.data.polygons) > 400:
                m = o.modifiers.new("thin", "DECIMATE")
                m.ratio = max(0.08, 60000 / total)
                o.modifiers.move(len(o.modifiers) - 1, 0)
                added.append((o, m))
        bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_apply=True,
                                  export_yup=True, export_animations=False, export_extras=False,
                                  export_image_format="WEBP")
        for o, m in added:
            o.modifiers.remove(m)

    def product_camera(az, el, frac=0.62, lens=90.0, fstop=8.0, dz=0.0, dx=0.0):
        bpy.context.view_layer.update()
        a, b = bounds(objs)
        c = (a + b) / 2
        r = (b - a).length / 2
        tgt = Vector((c.x + dx, c.y, c.z + dz))
        d = 2 * r / (frac * 27.0 / lens)
        az_, el_ = math.radians(az), math.radians(el)
        loc = tgt + d * Vector((math.sin(az_) * math.cos(el_), -math.cos(az_) * math.cos(el_), math.sin(el_)))
        fwd = (tgt - loc).normalized()
        focus = tgt + fwd * (-r * 0.35)
        return camera(loc, tgt, lens=lens, fstop=fstop, focus=focus)

    # ------------------------------------------------------------ scenes

    slug = args.scene
    extras = []  # props that move with the device but do not count towards its size
    # Library pictures: builder, pose (upright or flat), turn about Z, camera azimuth/elevation, frame share.
    HEROES = {
        "m5stack-stackchan": (device_stackchan, "up", -12, -24, 14, 1.22),
        "seeed-sensecap-watcher": (device_watcher, "up", -8, -26, 13, 1.2),
        "seeed-respeaker-lite-xiao-esp32s3": (device_respeaker, "top", -20, -8, 46, 1.46),
        "home-assistant-voice-pe": (device_voicepe, "top", 156, -10, 34, 1.24),
        "m5stack-cores3": (device_cores3, "up", -14, -24, 16, 1.18),
        "m5stack-sticks3": (lambda: device_stick("sticks3"), "up", -18, -14, 14, 1.0),
        "m5stack-stickc-plus2": (lambda: device_stick("plus2"), "up", -18, -14, 14, 1.0),
        "m5stack-stopwatch": (device_stopwatch, "flat", -16, -10, 46, 1.34),
        "waveshare-esp32-s3-touch-amoled-1-75c": (device_waveshare, "up", -14, -24, 14, 1.14),
        "geekmagic-smalltv-ultra": (device_smalltv, "up", -20, 16, 17, 1.04),
        "seeed-reterminal-e1001": (device_reterminal, "up", -16, -28, 15, 1.2),
        "seeed-reterminal-e1002": (lambda: device_reterminal("screen-week.png", ink=True), "up", -16, -28, 15, 1.2),
        "amazon-echo-show-5-2nd-gen-techo5": (device_echo, "up", 14, -20, 10, 1.34),
    }
    DEV = {"fridge-calendar": device_reterminal, "desk-buddy": device_cores3, "ai-charm": device_waveshare,
           "muse-stopwatch": device_stopwatch, "claude-lamp": lambda: device_stick("plus2"),
           "push-to-talk-remote": lambda: device_stick("sticks3"), "old-echo-muse-speaker": device_echo,
           "body-camera": device_watcher, "body-microphone": device_respeaker, "body-speaker": device_voicepe,
           "body-robot": device_stackchan}
    # Devices that only appear in the teardown library live one per function in teardowns/*.py.
    # Each file defines register(kit) -> {id: (builder, pose, turn, azimuth, elevation, frame share)}.
    if slug.startswith("hero-") and slug[5:] not in HEROES:
        import runpy
        from types import SimpleNamespace
        kit = SimpleNamespace(**{**globals(), **locals()})
        for extra in sorted((HERE / "teardowns").glob("*.py")):
            HEROES.update(runpy.run_path(str(extra))["register"](kit))
    for hero, make in HEROES.items():
        DEV[f"hero-{hero}"] = make[0]

    # Group shots: device, x and y in mm, turn about Z. Each takes its own screen art from --paint/<id>.
    GROUPS = {
        "group-muse-boards": [
            ("m5stack-stackchan", -34, 44, 10), ("m5stack-cores3", 48, 36, -20),
            ("m5stack-sticks3", -84, 10, 16), ("waveshare-esp32-s3-touch-amoled-1-75c", 8, -8, -6),
            ("m5stack-stopwatch", -56, -34, 12), ("seeed-respeaker-lite-xiao-esp32s3", 28, -52, -10),
            ("m5stack-stickc-plus2", 84, -14, -24),
        ],
    }

    def group():
        nonlocal PAINT
        root, every = PAINT, []
        for hid, x, y, turn in GROUPS[slug]:
            PAINT = root / hid
            pose = HEROES[hid][1]
            part, _ = HEROES[hid][0]()
            holder = parent_all(part, hid)
            holder.rotation_euler = (*(FLAT[:2] if pose == "flat" else (0, 0)), math.radians(turn))
            bpy.context.view_layer.update()
            a, b = bounds(part)
            holder.location = (x / 1000 - (a.x + b.x) / 2, y / 1000 - (a.y + b.y) / 2, -a.z)
            bpy.context.view_layer.update()
            for o in part:  # bake the pose, so the group can be parented and framed like one device
                w = o.matrix_world.copy()
                o.parent = None
                o.matrix_world = w
            bpy.data.objects.remove(holder, do_unlink=True)
            every += part
        PAINT = root
        bpy.context.view_layer.update()
        return every, None

    GROUPS["tool-board-picker"] = GROUPS["group-muse-boards"]
    for name in GROUPS:
        DEV[name] = group
    DEV["tool-failed-to-connect"] = DEV["tool-usb-driver"] = device_xiao
    FLAT = (math.radians(-90), 0, 0)  # screen up, top towards +Y
    objs, _ = DEV[slug]()
    rig = parent_all(objs, "device")
    for o in extras:
        o.parent = rig
    if args.device:
        for im in bpy.data.images:
            if im.source == "FILE" and not im.packed_file:
                im.pack()
        Path(args.device).parent.mkdir(parents=True, exist_ok=True)
        bpy.data.libraries.write(str(Path(args.device).resolve()), {rig, *objs, *extras}, compress=True)
        print(f"[scene] {slug}: device written to {args.device} in {time.time() - t0:.0f}s", flush=True)
        return
    lo, hi = bounds(objs)
    size = hi - lo
    exposure = 0.0
    look = "AgX - Base Contrast"

    def drop_to(z=0.0):
        bpy.context.view_layer.update()
        l2, _ = bounds(objs)
        rig.location.z += z - l2.z
        bpy.context.view_layer.update()

    def desk_top(wood, room, rot=0.0):
        """A desk in a daylit room: the room is the photographed HDRI itself, thrown out of focus."""
        rbox("desk", (1.3, 0.75, 0.03), (0, 0.12, -0.015), ph_texture("desk", wood, coat=0.25, coat_rough=0.22),
             bevel=0.003)
        world_hdri(room, 0.95, rot=rot, tint=(0.86, 0.95, 1.1, 1))

    def place(tilt, turn, z=0.0):
        rig.rotation_euler = (*tilt[:2], math.radians(turn))
        drop_to(z)
        c0, c1 = bounds(objs)
        rig.location.x -= (c0.x + c1.x) / 2
        rig.location.y -= (c0.y + c1.y) / 2
        bpy.context.view_layer.update()

    def mug(x, y, hexcolor):
        m = ceramic("mug", hexcolor)
        lathe("mug", [(0, 0.002), (0.036, 0.0), (0.0395, 0.004), (0.04, 0.09), (0.0385, 0.095), (0.0355, 0.093),
                      (0.035, 0.008), (0, 0.006)], m, loc=(x, y, 0))
        torus("mug-handle", 0.023, 0.0055, (x + 0.046, y, 0.048), m, rot=(math.radians(90), 0, 0), seg=64, ring=16)
        coffee = Mat("coffee")
        coffee.set(Base_Color=lin("#1e1009"), Roughness=0.05, Coat_Weight=1.0)
        disc("coffee", 0.0352, coffee).location = (x, y, 0.078)

    def notebook(x, y, turn):
        r = math.radians(turn)
        rbox("notebook-block", (0.136, 0.206, 0.010), (x, y, 0.0062), plastic("notebook-pages", "#ece6d8", 0.85),
             bevel=0.0008, rot=(0, 0, r))
        cover = ph_texture("notebook-cover", "rough_linen", tint="#7c8a80", scale=1.4, sheen=0.3, rough_add=0.1)
        for z in (0.0006, 0.0118):
            rbox("notebook-cover", (0.142, 0.212, 0.0012), (x, y, z), cover, bevel=0.0005, rot=(0, 0, r))

    def keyboard(kx, ky, turn):
        kr = math.radians(turn)
        cr, sr = math.cos(kr), math.sin(kr)
        rbox("keyboard", (0.32, 0.115, 0.012), (kx, ky, 0.009), metal("kb-case", "#b9bcbf", 0.35, blast=0.05),
             bevel=0.003, rot=(0, 0, kr))
        cap = plastic("keycap", "#ebe8e0", 0.5, var=0.04)
        for row in range(5):
            for col in range(15):
                lx, ly = -0.143 + col * 0.0195 + (row % 2) * 0.004, -0.04 + row * 0.0195
                if lx < 0.15:
                    rbox("key", (0.0175, 0.0172, 0.004), (kx + lx * cr - ly * sr, ky + lx * sr + ly * cr, 0.0165), cap,
                         bevel=0.0016, seg=3, rot=(0, 0, kr))

    def books(x, y, turn):
        z = 0.0
        for i, (w, d, h, col) in enumerate(((0.16, 0.225, 0.024, "#51696b"), (0.15, 0.21, 0.02, "#b9785a"),
                                            (0.13, 0.19, 0.016, "#d8cdb8"))):
            r = turn + 0.09 * (i - 1)
            rbox("book-pages", (w - 0.006, d - 0.008, h - 0.004), (x + 0.002, y, z + h / 2),
                 plastic("book-pages", "#ece5d6", 0.85), bevel=0.0006, rot=(0, 0, r))
            cloth = ph_texture(f"book-{i}", "rough_linen", tint=col, scale=1.4, sheen=0.3, rough_add=0.1)
            for zz in (z + 0.001, z + h - 0.001):
                rbox("book-board", (w, d, 0.002), (x, y, zz), cloth, bevel=0.0007, rot=(0, 0, r))
            sx, sy = x - (w / 2) * math.cos(r), y - (w / 2) * math.sin(r)
            rbox("book-spine", (0.002, d, h), (sx, sy, z + h / 2), cloth, bevel=0.0007, rot=(0, 0, r))
            z += h

    if slug == "fridge-calendar":
        steel = brushed("fridge-steel", "#c9ced2", 0.3, along="Z")
        door = rbox("fridge-door", (0.72, 0.06, 1.3), (-0.05, 0.03, -0.42), steel, bevel=0.006, seg=6)
        rbox("freezer-door", (0.72, 0.06, 0.7), (-0.05, 0.03, 0.6), steel, bevel=0.006, seg=6)
        rbox("door-gap", (0.74, 0.05, 0.03), (-0.05, 0.05, 0.235), plastic("gasket", "#1b1c1e", 0.7), bevel=0)
        handle = brushed("handle", "#d6d8d9", 0.18, along="Z")
        for z0, z1 in ((-0.55, 0.17), (0.30, 0.75)):
            cyl("handle", 0.0115, z1 - z0, (0.25, -0.045, (z0 + z1) / 2), handle, seg=64)
            for z in (z0 + 0.025, z1 - 0.025):
                rbox("post", (0.022, 0.045, 0.026), (0.25, -0.022, z), handle, bevel=0.005)
        rbox("wall", (2.0, 0.02, 3.0), (-1.45, 0.5, 0.0), ph_texture("wall", "painted_plaster_wall", tint="#efe9df"), bevel=0)
        rbox("counter-side", (0.6, 0.6, 0.9), (-0.75, 0.32, -0.95), plastic("cabinet", "#dfe3e1", 0.4, coat=0.2),
             bevel=0.004)
        # printed ledge (not a catalogue part) holding the display on the door
        ledge = plastic("ledge", "#6e8b7e", 0.55)
        rig.location = (0.0, -size.y / 2 - 0.0035, 0.0)
        bpy.context.view_layer.update()
        z0 = lo.z
        w = size.x * 0.55
        rbox("ledge-back", (w, 0.0035, 0.034), (0, -0.00175, z0 - 0.011), ledge, bevel=0.0012)
        rbox("ledge-shelf", (w, size.y + 0.007, 0.005), (0, -(size.y + 0.007) / 2, z0 - 0.0025), ledge, bevel=0.0012)
        rbox("ledge-lip", (w, 0.0035, 0.011), (0, -size.y - 0.0055, z0 + 0.0025), ledge, bevel=0.0012)
        # paper props held by magnets
        for name, png, wh, xz, tilt in (("drawing", "paper-drawing.png", (0.105, 0.14), (-0.195, 0.06), 4),
                                        ("list", "paper-list.png", (0.07, 0.10), (0.155, 0.085), -5)):
            pq = quad(name, wh[0], wh[1], paper_mat(name, PAINT / png))
            sub = pq.modifiers.new("s", "SUBSURF")
            sub.levels = sub.render_levels = 0
            pq.rotation_euler = (math.radians(90), math.radians(tilt), 0)
            pq.location = (xz[0], -0.0006, xz[1])
            pq.scale = (1, -1, 1) if False else (1, 1, 1)
            # paper bows slightly off the steel away from the magnet
            pq.rotation_euler = (math.radians(-90), 0, math.radians(180))
            pq.rotation_euler = (math.radians(90), 0, 0)
            pq.rotation_euler.rotate_axis("Y", math.radians(tilt))
            pq.data.polygons[0].use_smooth = True
        mags = [("#d8392b", (-0.194, 0.122)), ("#f1c02b", (0.16, 0.128)), ("#2f6fd6", (-0.2, -0.09)),
                ("#2c9a5c", (0.17, -0.075)), ("#f4f2ee", (0.05, 0.16))]
        for col, (x, z) in mags:
            cyl("magnet", 0.011, 0.008, (x, -0.0045, z), plastic("mag" + col, col, 0.22, coat=0.8),
                rot=(math.radians(90), 0, 0), bevel=0.003)
        # neutral daylight: the steel takes the colour of what it reflects, so keep the room grey-white
        world_hdri("small_empty_house", 0.9, rot=150, tint=(0.82, 0.9, 1.0, 1))
        area("window", (-1.6, -1.4, 0.7), (0, 0, 0), (1.4, 1.8), 110, (0.95, 0.98, 1.0))
        area("ceiling", (0.1, -0.9, 1.4), (0.0, 0, 0.0), (1.6, 0.8), 40, (0.96, 0.98, 1.0))
        camera((-0.16, -0.6, 0.09), (-0.005, 0, 0.032), lens=40, fstop=3.5, focus=(0, -0.012, 0.0))
        exposure = 0.0

    elif slug == "desk-buddy":
        desk = rbox("desk", (1.4, 0.8, 0.03), (0.05, 0.2, -0.015), ph_texture("desk", "oak_veneer_01", coat=0.25,
                    coat_rough=0.2, rot=0.0), bevel=0.002)
        rig.rotation_euler = (0, 0, math.radians(-18))
        drop_to(0.0)
        # keyboard behind-left (low-profile, dark case, light keycaps)
        kb = plastic("kb-case", "#2c2f34", 0.5)
        cap = plastic("keycap", "#e7e3da", 0.5, var=0.06)
        kx, ky, kr = -0.15, 0.17, math.radians(8)
        rbox("keyboard", (0.32, 0.115, 0.016), (kx, ky, 0.008), kb, bevel=0.003, rot=(0, 0, kr))
        cr, sr = math.cos(kr), math.sin(kr)
        for row in range(5):
            for col in range(14):
                lx = -0.143 + col * 0.0195 + (row % 2) * 0.004
                ly = -0.04 + row * 0.0195
                if lx > 0.15:
                    continue
                rbox("key", (0.0175, 0.0172, 0.006), (kx + lx * cr - ly * sr, ky + lx * sr + ly * cr, 0.019), cap,
                     bevel=0.0022, seg=3, rot=(0, 0, kr))
        # mug, right behind
        mx, my = 0.075, 0.12
        mugm = ceramic("mug", "#2f5f67")
        mug = lathe("mug", [(0, 0.002), (0.036, 0.0), (0.0395, 0.004), (0.04, 0.09), (0.0385, 0.095),
                            (0.0355, 0.093), (0.035, 0.008), (0, 0.006)], mugm, loc=(mx, my, 0))
        torus("mug-handle", 0.023, 0.0055, (mx + 0.046, my, 0.048), mugm, rot=(math.radians(90), 0, 0), seg=64, ring=16)
        coffee = Mat("coffee")
        coffee.set(Base_Color=lin("#1e1009"), Roughness=0.05, Coat_Weight=1.0)
        disc("coffee", 0.0352, coffee).location = (mx, my, 0.078)
        ph_model("potted_plant_04", loc=(0.34, 0.33, 0.0), rot_z=0.5)
        ph_model("stationery_supplies", loc=(-0.38, 0.38, 0.0), keep=["pen_holder", "pencil", "pen"], rot_z=0.0)
        rbox("wall", (3.0, 0.02, 1.6), (0.0, 0.62, 0.6), ph_texture("wall", "painted_plaster_wall", tint="#e8e2d8"), bevel=0)
        world_hdri("lythwood_room", 1.0, rot=200)
        area("window", (-1.0, -0.4, 0.8), (0, 0.05, 0), (1.0, 1.4), 120, (1.0, 0.96, 0.9))
        cam = camera((0.06, -0.25, 0.105), (-0.005, 0.03, 0.03), lens=50, fstop=2.0, focus=(0, -0.012, 0.03))

    elif slug == "ai-charm":
        rbox("table", (1.2, 0.8, 0.03), (0, 0.1, -0.015), ph_texture("table", "american_walnut_veneer", coat=0.3,
             coat_rough=0.2, tint="#b98a66", scale=1.6), bevel=0.002)
        rig.rotation_euler = FLAT
        rig.rotation_euler.z = math.radians(-8)
        drop_to(0.0)
        lo, hi = bounds(objs)
        top = Vector(((lo.x + hi.x) / 2, hi.y, 0.0))
        # lanyard-hole cord loop + steel split ring + two keys
        cord = metal("cord", "#c7c9cc", 0.35)
        cz = 0.0067  # lanyard holes sit mid-wall (8.6 mm up the 15 mm case; the case lies face up)
        a = math.radians(-8)

        def rotp(x, y):
            return (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a))
        ex, ey = rotp(0.0, size.z / 2 - 0.0004)
        steel = metal("ring", "#d0d2d4", 0.16)
        R = 0.0135
        rc = Vector((ex + 0.012, ey + 0.012 + R * 0.55, 0.0012))
        p_ring = rc + Vector((-R * 0.85, -R * 0.5, 0.0005))
        tube("cord-loop", [(ex - 0.0018, ey - 0.0006, cz), (ex - 0.0032, ey + 0.004, 0.0035),
                           (p_ring.x - 0.0015, p_ring.y - 0.001, 0.0016), (p_ring.x + 0.001, p_ring.y + 0.0015, 0.0022),
                           (ex + 0.0034, ey + 0.0035, 0.004), (ex + 0.0018, ey - 0.0006, cz)], 0.0006, cord)
        torus("split-ring", R, 0.00085, rc, steel, seg=160, ring=16, arc=1.85, pitch=0.0017)

        def key_outline(blade=0.040, head=0.0125, cuts=(0.0016, 0.0032, 0.0018, 0.0036, 0.0014, 0.0028)):
            """Counter-clockwise outline of a pin-tumbler key: round bow, shoulder, blade with cuts."""
            hx = -head
            top, bot = 0.0043, -0.0046
            a0 = math.degrees(math.asin(top / head))
            a1 = 360 + math.degrees(math.asin(bot / head))
            pts = []
            for i in range(48):
                t = math.radians(a0 + (a1 - a0) * i / 47)
                pts.append((hx + head * math.cos(t), head * math.sin(t)))
            pts += [(0.0012, bot), (0.004, bot), (0.004, -0.0037)]
            x, step = 0.004, (blade - 0.006) / len(cuts)
            for depth in cuts:  # bitting along the lower edge
                pts += [(x + step * 0.2, -0.0037 - depth * 0.35), (x + step * 0.55, -0.0037 - depth * 0.35),
                        (x + step, -0.0037)]
                x += step
            pts += [(blade + 0.0012, -0.0012), (blade + 0.0028, 0.0006), (blade, 0.0037), (0.004, 0.0037),
                    (0.004, top), (0.0012, top)]
            return pts, (hx - head * 0.45, 0.0)

        def key_object(name, mat, t=0.0019):
            outline, hole = key_outline()
            cu = bpy.data.curves.new(name, "CURVE")
            cu.dimensions = "2D"
            cu.fill_mode = "BOTH"
            cu.extrude = t / 2 - 0.0003
            cu.bevel_depth = 0.0003
            cu.bevel_resolution = 2
            sp = cu.splines.new("POLY")
            sp.points.add(len(outline) - 1)
            for pt, (x, y) in zip(sp.points, outline):
                pt.co = (x, y, 0, 1)
            sp.use_cyclic_u = True
            hs = cu.splines.new("POLY")
            hs.points.add(31)
            for i, pt in enumerate(hs.points):
                ang = 2 * math.pi * i / 32
                pt.co = (hole[0] + 0.0029 * math.cos(ang), hole[1] + 0.0029 * math.sin(ang), 0, 1)
            hs.use_cyclic_u = True
            cu.materials.append(mat.mat)
            return link(bpy.data.objects.new(name, cu)), Vector((hole[0], hole[1], 0))

        brass = metal("key-brass", "#c8a45c", 0.22, blast=0.02)
        nickel = metal("key-nickel", "#bfc2c4", 0.2, blast=0.02)
        for k, (mat_k, ang, lift) in enumerate(((brass, -22, 0.0), (nickel, 14, 0.0021))):
            ko, hole_local = key_object(f"key-{k}", mat_k)
            th = math.radians(ang)
            hole_world = rc + Vector((R * math.cos(th), R * math.sin(th), 0))
            ko.rotation_euler = (0, 0, th)
            off = hole_local.copy()
            off.rotate(ko.rotation_euler)
            ko.location = hole_world - off
            ko.location.z = 0.00095 + lift
        world_hdri("lebombo", 0.9, rot=60)
        area("window", (-0.9, 0.6, 0.9), (0, 0.03, 0), (1.2, 1.2), 90, (1.0, 0.97, 0.93))
        camera((0.01, -0.15, 0.2), (0.022, 0.018, 0.0), lens=60, fstop=4.0, focus=(0.0, 0.0, 0.015))

    elif slug == "muse-stopwatch":
        # on the desk beside a notebook, propped on nothing: face up, seen from the chair
        desk_top("oak_veneer_01", "lythwood_room", rot=200)
        place(FLAT, 14)
        notebook(-0.128, 0.062, 16)
        mug(0.105, 0.135, "#33585c")
        area("window", (-0.8, 0.5, 0.75), (0, 0.02, 0), (0.9, 0.9), 34, (1.0, 0.97, 0.92))
        camera((0.03, -0.155, 0.15), (-0.004, 0.012, 0.004), lens=60, fstop=5.0, focus=(0, -0.004, 0.012))
        exposure = -0.15

    elif slug == "claude-lamp":
        # stood on its long side beside the keyboard, the screen towards the chair
        desk_top("oak_veneer_01", "lythwood_room", rot=200)
        rig.rotation_euler = (0, math.radians(-90), math.radians(-14))
        drop_to(0.0)
        c0, c1 = bounds(objs)
        rig.location.x -= (c0.x + c1.x) / 2
        rig.location.y -= (c0.y + c1.y) / 2
        keyboard(0.075, 0.115, 6)
        mug(-0.1, 0.13, "#33585c")
        area("window", (-0.8, -0.1, 0.7), (0, 0, 0.02), (0.8, 1.0), 34, (1.0, 0.97, 0.92))
        camera((-0.045, -0.17, 0.082), (0.002, 0.014, 0.0135), lens=58, fstop=6.3, focus=(0, -0.008, 0.012))
        exposure = -0.1

    elif slug == "push-to-talk-remote":
        stand, parts = ph_model("painted_wooden_nightstand", loc=(0, 0, 0))
        lo_s, hi_s = bounds(parts)
        top = hi_s.z
        stand.location = (0.02, 0.12, -top)
        bpy.context.view_layer.update()
        rig.rotation_euler = FLAT
        rig.rotation_euler.z = math.radians(32)
        drop_to(0.0)
        ph_model("round_spectacles", loc=(0.078, 0.15, 0.0), rot_z=math.radians(18))
        # reading glasses: clear lenses (the scan's lens texture reads as tinted at this distance)
        lens_m = bpy.data.materials.get("round_spectacles_glass")
        if lens_m:
            bs = next(n for n in lens_m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            for lk in list(bs.inputs["Base Color"].links):
                lens_m.node_tree.links.remove(lk)
            bs.inputs["Base Color"].default_value = (0.97, 0.98, 0.98, 1)
            bs.inputs["Transmission Weight"].default_value = 1.0
            for lk in list(bs.inputs["Roughness"].links):
                lens_m.node_tree.links.remove(lk)
            bs.inputs["Roughness"].default_value = 0.02
            for lk in list(bs.inputs["Alpha"].links):
                lens_m.node_tree.links.remove(lk)
            bs.inputs["Alpha"].default_value = 1.0
        zb = 0.0
        for k, (bk, tw) in enumerate((("book01", 0.0), ("book05", 8.0), ("book09", -5.0))):
            _, bp = ph_model("book_encyclopedia_set_01", loc=(0.115, 0.215, zb), keep=[bk],
                             rot=(0, math.radians(90), math.radians(100 + tw)))
            zb = bounds(bp)[1].z
        # bedside lamp: ceramic base, linen drum shade, warm bulb
        lampx, lampy = -0.075, 0.15
        lathe("lamp-base", [(0, 0), (0.06, 0.0), (0.065, 0.02), (0.07, 0.1), (0.05, 0.18), (0.012, 0.2), (0.012, 0.26),
                            (0, 0.26)], ceramic("lamp-ceramic", "#c9d4cf"), loc=(lampx, lampy, 0))
        shade = ph_texture("shade", "rough_linen", tint="#f3ead8", scale=3.0, sheen=0.3)
        shade.set(Subsurface_Weight=0.4, Subsurface_Radius=(0.01, 0.008, 0.006), Subsurface_Scale=0.01)
        shade.set(Transmission_Weight=0.3)
        lathe("lamp-shade", [(0.125, 0.21), (0.095, 0.37), (0.0945, 0.37), (0.1245, 0.21)], shade, loc=(lampx, lampy, 0))
        point("bulb", (lampx, lampy, 0.29), 22, radius=0.03, color=(1.0, 0.68, 0.4))
        rbox("wall", (4, 0.02, 3), (0, 0.42, 0.5), ph_texture("wall", "painted_plaster_wall", tint="#9aa3a8"), bevel=0)
        world_hdri("hotel_room", 0.12, rot=-60)
        exposure = 0.3
        cam = camera((0.04, -0.2, 0.15), (0.01, 0.06, 0.02), lens=50, fstop=4.5, focus=(0.0, 0.0, 0.012))

    elif slug == "old-echo-muse-speaker":
        oak = ph_texture("shelf", "oak_veneer_01", coat=0.2)
        rbox("shelf", (1.0, 0.24, 0.028), (0.0, 0.04, -0.014), oak, bevel=0.0015)
        rbox("wall", (3.0, 0.02, 2.0), (0, 0.17, 0.4), ph_texture("wall", "painted_plaster_wall", tint="#a8b7a3"), bevel=0)
        rig.rotation_euler = (0, 0, math.radians(-15))
        drop_to(0.0)
        rig.location.x += 0.045
        ph_model("book_encyclopedia_set_01", loc=(-0.3, 0.07, 0.0), rot_z=0.0)
        ph_model("potted_plant_02", loc=(0.3, 0.06, 0.0), rot_z=1.0, scale=0.7)
        ph_model("standing_picture_frame_02", loc=(0.17, 0.11, 0.0), rot_z=math.radians(-6))
        world_hdri("small_empty_house", 1.0, rot=120)
        area("window", (1.3, -0.7, 1.1), (0, 0.05, 0.05), (1.2, 1.4), 160, (1.0, 0.96, 0.9))
        camera((0.17, -0.47, 0.11), (0.045, 0.04, 0.045), lens=55, fstop=2.8, focus=(0.04, -0.02, 0.045))

    elif slug == "tool-board-picker":
        desk_top("oak_veneer_01", "lythwood_room", rot=200)
        area("window", (-0.8, -0.2, 0.8), (0, 0, 0.02), (0.9, 1.1), 50, (1.0, 0.97, 0.92))
        camera((0.0, -0.36, 0.27), (0.003, 0.004, 0.014), lens=63, fstop=11.0, focus=(0, -0.01, 0.02))
        exposure = -0.1
    elif slug.startswith("tool-"):
        gap = 0.0145 if slug == "tool-failed-to-connect" else 0.0
        desk_top("oak_veneer_01", "lythwood_room", rot=200)
        rbox("mat", (0.21, 0.125, 0.003), (-0.02, 0.012, 0.0015), ph_texture("mat", "rough_linen", tint="#8fa39b",
             scale=2.0, sheen=0.3, rough_add=0.2), bevel=0.0012, rot=(0, 0, math.radians(-8)))
        place((0, 0), -90, z=0.0032)
        usb = [o for o in objs if any(m and m.name.startswith("usb-shell") for m in o.data.materials)]
        print("[scene] usb", [tuple(round(v, 4) for v in b) for b in bounds(usb)], flush=True)
        u0, u1 = bounds(usb)
        x, y, z = u0.x, (u0.y + u1.y) / 2, (u0.z + u1.z) / 2
        # a USB-C plug: steel shell 8.3 x 2.5 mm, moulded grip, braided lead running off the mat
        tip = x + 0.0055 - gap
        shell = rrect_slab("plug-shell", 0.0083, 0.0025, 0.0095, 0.00122, metal("plug-steel", "#cfd1d3", 0.18), bevel=0.0001)
        shell.rotation_euler = (math.radians(90), 0, math.radians(90))
        bpy.context.view_layer.update()
        shell.location = (tip - bounds([shell])[1].x, y, z)
        # the open mouth of the plug, with its contact tongue slot
        mouth = rrect_slab("plug-mouth", 0.0074, 0.0017, 0.0002, 0.0008, plastic("plug-dark", "#0c0c0d", 0.6))
        mouth.rotation_euler = shell.rotation_euler
        bpy.context.view_layer.update()
        mouth.location = (tip + 0.00006 - bounds([mouth])[1].x, y, z)
        grip = rbox("plug-grip", (0.020, 0.0112, 0.0056), (tip - 0.0065 - 0.010, y, z), plastic("plug-grip", "#b83c06", 0.5),
                    bevel=0.0022, seg=6)
        cx = tip - 0.0265
        cord = plastic("cord", "#b83c06", 0.7)
        cyl("plug-relief", 0.0024, 0.006, (cx - 0.003, y, z), cord, rot=(0, math.radians(90), 0), r2=0.0018, bevel=0.0003)
        tube("cord", [(cx - 0.004, y, z), (cx - 0.014, y + 0.0005, z - 0.0004), (cx - 0.03, y + 0.004, 0.0052),
                      (cx - 0.05, y + 0.016, 0.0048), (cx - 0.066, y + 0.04, 0.0047), (cx - 0.08, y + 0.08, 0.0046),
                      (cx - 0.11, y + 0.13, 0.0036), (cx - 0.16, y + 0.2, 0.0022)], 0.0017, cord)
        mug(0.11, 0.2, "#33585c")
        area("window", (-0.6, 0.3, 0.55), (0, 0, 0), (0.7, 0.8), 34, (1.0, 0.97, 0.92))
        area("fill", (0.5, -0.5, 0.5), (0, 0, 0), (0.6, 0.6), 7, (0.92, 0.96, 1.0))
        if gap:
            camera((0.02, -0.088, 0.074), (-0.012, 0.004, 0.004), lens=70, fstop=8.0, focus=(-0.006, 0.0, 0.006))
        else:
            camera((0.036, -0.05, 0.044), (-0.0045, 0.003, 0.004), lens=62, fstop=11.0, focus=(-0.002, 0.0, 0.007))
        exposure = -0.1
    elif slug == "body-robot":
        desk_top("oak_veneer_01", "lythwood_room", rot=200)
        place((0, 0), -14)
        ph_model("potted_plant_04", loc=(0.2, 0.3, 0.0), rot_z=0.5)
        area("window", (-0.8, -0.35, 0.7), (0, 0, 0.03), (0.8, 1.0), 42, (1.0, 0.97, 0.92))
        camera((-0.125, -0.225, 0.092), (-0.004, 0.0, 0.0335), lens=66, fstop=4.0, focus=(-0.006, -0.026, 0.045))
        exposure = -0.1
    elif slug == "body-camera":
        desk_top("oak_veneer_01", "lythwood_room", rot=200)
        place((0, 0), -12)
        ph_model("potted_plant_04", loc=(0.24, 0.33, 0.0), rot_z=1.6)
        books(-0.2, 0.24, 0.3)
        area("window", (-0.8, -0.35, 0.7), (0, 0, 0.03), (0.8, 1.0), 42, (1.0, 0.97, 0.92))
        camera((-0.09, -0.27, 0.09), (0.006, 0.0, 0.034), lens=55, fstop=3.2, focus=(0, -0.016, 0.035))
        exposure = -0.1
    elif slug == "body-microphone":
        desk_top("oak_veneer_01", "lythwood_room", rot=200)
        rbox("mat", (0.21, 0.125, 0.003), (0.012, 0.012, 0.0015), ph_texture("mat", "rough_linen", tint="#8fa39b",
             scale=2.0, sheen=0.3, rough_add=0.2), bevel=0.0012, rot=(0, 0, math.radians(-8)))
        place((0, 0), -16, z=0.0032)
        mug(-0.1, 0.165, "#33585c")
        ph_model("pliers", loc=(0.095, 0.125, 0.0), rot_z=1.9)
        area("window", (-0.7, 0.25, 0.6), (0, 0, 0), (0.7, 0.8), 34, (1.0, 0.97, 0.92))
        area("fill", (0.6, -0.5, 0.5), (0, 0, 0), (0.6, 0.6), 7, (0.92, 0.96, 1.0))
        camera((0.02, -0.175, 0.125), (0.0, 0.007, 0.004), lens=76, fstop=11.0, focus=(0, 0.0, 0.006))
        exposure = -0.1
    elif slug == "body-speaker":
        desk_top("oak_veneer_01", "lythwood_room", rot=200)
        place((0, 0), 158)
        books(-0.15, 0.2, 0.25)
        ph_model("potted_plant_04", loc=(0.22, 0.3, 0.0), rot_z=0.5)
        area("window", (-0.8, 0.1, 0.7), (0, 0, 0.02), (0.8, 0.9), 34, (1.0, 0.97, 0.92))
        camera((-0.05, -0.28, 0.15), (0.0, 0.006, 0.012), lens=58, fstop=4.0, focus=(0, -0.02, 0.024))
        exposure = -0.1

    elif slug.startswith(("hero-", "group-")):
        _, pose, turn, az, el, frac = HEROES[slug[5:]] if slug.startswith("hero-") else (0, "group", 0, 0, 24, 1.0)
        rig.rotation_euler = (*(FLAT[:2] if pose == "flat" else (0, 0)), math.radians(turn))
        drop_to(0.0)
        bpy.context.view_layer.update()
        a, b = bounds(objs)
        rig.location.x -= (a.x + b.x) / 2
        rig.location.y -= (a.y + b.y) / 2
        bpy.context.view_layer.update()
        if args.glb:
            export_glb(Path(args.glb))
        k = max((b - a)) / 0.07
        hero_studio("#8d9a90", k)
        exposure = -1.6
        if slug.startswith("hero-seeed-reterminal"):  # the wide, reflective panel reads grey at the others' exposure
            exposure = -1.15
        look = "AgX - Medium High Contrast"
        for m in bpy.data.materials:  # screens read at the same brightness in every picture
            if m.name.endswith("-screen") and m.name not in ("echo-screen", "ret-screen"):
                m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = \
                    2.6 if m.name.startswith("plus2") else 5.6
        if slug == "hero-amazon-echo-show-5-2nd-gen-techo5":  # leaning glass mirrors the fill lamp as a grey slab
            bpy.data.objects["fill"].visible_glossy = False
        cam = product_camera(az, el, frac=frac, fstop=26.0, lens=95.0)
        # a dim card in the mirror direction of the glass: its soft edge draws a sheen across half the screen
        n = Vector((0, 0, 1)) if pose in ("flat", "top") else Matrix.Rotation(math.radians(turn), 3, "Z") @ Vector((0, -1, 0))
        mid = Vector((0, 0, bounds(objs)[1].z * (1 if pose in ("flat", "top") else 0.5)))
        c = (cam.location - mid).normalized()
        r = (2 * n.dot(c) * n - c).normalized()
        side = r.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(r).normalized()
        w = 0.34 * k if pose != "group" else 0.01
        spot = mid + r * 0.5 * k + side * w * 0.52 + up * w * 0.35
        area("sheen", spot, mid, (w, w * 1.5), 1.1 * k * k, (0.96, 0.98, 1.0))

    if slug in BODY or slug in ("muse-stopwatch", "ai-charm", "claude-lamp") or slug.startswith("tool-"):
        look = "AgX - Medium High Contrast"
        for m in bpy.data.materials:
            if m.name.endswith("-screen"):
                m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value *= 1.9

    # ------------------------------------------------------------ render
    if os.environ.get("HS_CAM"):  # debug: "x,y,z,tx,ty,tz,lens" overrides the shot (no depth of field)
        v = [float(t) for t in os.environ["HS_CAM"].split(",")]
        scene.camera.location = v[:3]
        scene.camera.rotation_euler = (Vector(v[3:6]) - Vector(v[:3])).to_track_quat("-Z", "Y").to_euler()
        scene.camera.data.lens = v[6]
        scene.camera.data.dof.use_dof = False
    bpy.context.view_layer.update()
    dlo, dhi = bounds(objs)
    print(f"[scene] device bounds {tuple(round(v, 4) for v in dlo)} .. {tuple(round(v, 4) for v in dhi)}; "
          f"camera {tuple(round(v, 3) for v in scene.camera.location)}", flush=True)
    if os.environ.get("HS_DEBUG"):
        for o in objs:
            a, b = bounds([o])
            print(f"[scene]   {o.name} {[m.name for m in o.data.materials] if o.data else None}: {tuple(round(v, 4) for v in a)} .. {tuple(round(v, 4) for v in b)}", flush=True)
    scene.render.engine = "CYCLES"
    dev = "CPU"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        order = [args.backend] if args.backend != "AUTO" else ["OPTIX", "CUDA", "METAL", "HIP"]
        for b in order:
            try:
                prefs.compute_device_type = b
            except TypeError:
                continue
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == b]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type == b
                scene.cycles.device = "GPU"
                dev = f"{b}: {gpus[0].name}"
                break
    except Exception as exc:  # noqa: BLE001
        dev = f"CPU ({exc})"
    w, h = (int(v) for v in args.res.lower().split("x"))
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = w, h, 100
    scene.cycles.samples = args.samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.006
    scene.cycles.use_denoising = True
    scene.cycles.denoising_use_gpu = True
    scene.cycles.max_bounces = 12
    scene.cycles.glossy_bounces = 8
    scene.cycles.transmission_bounces = 8
    scene.cycles.blur_glossy = 0.3
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.view_settings.view_transform = "AgX"
    for name in (look, "AgX - Base Contrast", "Base Contrast", "None"):
        try:
            scene.view_settings.look = name
            break
        except TypeError:
            continue
    scene.view_settings.exposure = exposure
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    if args.save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(args.out).with_suffix(".blend")))
    scene.render.filepath = str(Path(args.out).resolve())
    if args.frames:
        # The product turns, the camera and lamps stay: pull the lens back so no corner leaves the frame.
        start, end = (int(v) for v in args.frames.split(":"))
        scene.render.use_persistent_data = True
        scene.render.image_settings.file_format = "JPEG"
        scene.render.image_settings.quality = 95
        if args.film:
            # A slow camera drift that ends where it began, with one picture of the screen per frame.
            count = len(list(Path(args.film).glob("f*.png")))
            pivot = Vector((0, 0, (dlo.z + dhi.z) / 2))
            arm = scene.camera.location - pivot
            turn0 = scene.camera.rotation_euler.to_matrix()
            node = next(n for m in bpy.data.materials if m.name.endswith("-screen")
                        for n in m.node_tree.nodes if n.type == "TEX_IMAGE")
            for f in range(start, end):
                swing = Matrix.Rotation(math.radians(5.5 * math.sin(2 * math.pi * f / count)), 3, "Z")
                scene.camera.location = pivot + swing @ arm
                scene.camera.rotation_euler = (swing @ turn0).to_euler()
                old = node.image
                node.image = bpy.data.images.load(str(Path(args.film) / f"f{f:03d}.png"))
                bpy.data.images.remove(old)
                scene.render.filepath = str(Path(args.out).resolve() / f"f{f:03d}.jpg")
                bpy.ops.render.render(write_still=True)
            print(f"[scene] {slug}: film {start}-{end} in {time.time() - t0:.0f}s", flush=True)
            return
        spin = link(bpy.data.objects.new("spin", None))
        rig.parent = spin
        r_xy = max((o.matrix_world @ Vector(c)).to_2d().length for o in objs for c in o.bound_box)
        cam = scene.camera
        cam.data.lens *= min(1.0, (0.40 * (cam.location - Vector((0, 0, (dlo.z + dhi.z) / 2))).length * 36 / cam.data.lens) / r_xy)
        # M5Stack publishes StackChan's shells but not the parts that fill its open back, so it swings across the front.
        swing_only = slug.endswith("m5stack-stackchan")
        # Edge-on, the reTerminals' near corner swings below the frame, so ease the camera out there and back in.
        lens, ease = cam.data.lens, 0.1 if slug.startswith("hero-seeed-reterminal-e100") else 0.0
        for f in range(start, end):
            cam.data.lens = lens * (1 - ease * math.sin(2 * math.pi * f / 72) ** 2)
            spin.rotation_euler = (0, 0, math.radians(62 * math.sin(2 * math.pi * f / 72)) if swing_only else 2 * math.pi * f / 72)
            scene.render.filepath = str(Path(args.out).resolve() / f"f{f:03d}.jpg")
            bpy.ops.render.render(write_still=True)
        print(f"[scene] {slug}: frames {start}-{end} in {time.time() - t0:.0f}s", flush=True)
        return
    if args.mask:
        sys.path.insert(0, str(Path(__file__).resolve().parent / "rooms"))
        import room_lib
        room_lib.SUBJECT[:] = [*objs, *extras]
        room_lib.flat_mask()
        scene.cycles.use_denoising = False
    bpy.ops.render.render(write_still=True)
    print(f"[scene] {slug}: {dev}, {args.res} @ {args.samples} spp in {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    try:
        import bpy  # noqa: F401
    except ImportError:
        cmd, rest = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ("help", [])
        if cmd == "manifest":
            cmd_manifest()
        elif cmd == "fetch":
            cmd_fetch()
        elif cmd == "paint":
            dest = cache_dir() / "paint"
            paint_all(dest)
            sys.path.insert(0, str(HERE))
            import hero_screens  # the printed labels on the StickS3, CoreS3 and reTerminal cases

            hero_screens.sticks3_labels(dest)
            hero_screens.desk_art.cores3_labels(dest)
            hero_screens.reterminal_back("E1001", "100073581").save(dest / "ret-back.png")
        elif cmd == "render":
            cmd_render(rest)
        elif cmd == "publish":
            cmd_publish(rest)
        else:
            print(__doc__)
    else:
        blender_main(sys.argv[sys.argv.index("--") + 1:])
