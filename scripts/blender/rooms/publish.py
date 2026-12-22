"""Turn the finished room renders into the site's pictures.

    python3 scripts/blender/rooms/publish.py FOLDER_OF_PNGS

<scene>.png becomes site/public/scenes/<scene>{,-960,-2400}.webp; body-<x>.png and the names in TOOLS go to body/ and
tools/; voice-<x>.png replaces the picture of the same name in the voice assistant guide, its PDF and its zip files.
"""

import base64
import io
import sys
import zipfile
from pathlib import Path

from PIL import Image

PUBLIC = Path(__file__).resolve().parents[3] / "site/public"
TOOLS = {"does-my-board-run-muse", "esp32-port-finder", "3d-print-cost-calculator", "workbench"}
SCENES = {"fridge-calendar", "desk-buddy", "ai-charm", "muse-stopwatch", "claude-lamp", "push-to-talk-remote", "old-echo-muse-speaker",
          "pocket-muse-phone", "morning-printer", "agent-status-board", "plane-radar", "touchscreen-chess", "room-air-sensor"}
GUIDE = PUBLIC / "robot-guides/voice-assistant"


def webp(im, dest, width, quality):
    im.resize((width, round(width * im.height / im.width)), Image.LANCZOS).save(dest, quality=quality, method=6)
    print(f"{dest.relative_to(PUBLIC)}  {width}px  {dest.stat().st_size // 1024} KB")


def rezip(path, swaps):
    """Rewrite one zip with some members replaced; the rest keeps its bytes, order and dates."""
    with zipfile.ZipFile(path) as z:
        members = [(i, swaps.get(i.filename, z.read(i))) for i in z.infolist()]
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for info, data in members:
            z.writestr(info, data, zipfile.ZIP_DEFLATED)


def guide(pictures):
    import pikepdf

    old = {}
    for name, im in pictures.items():
        dest = GUIDE / f"{name}.jpg"
        with Image.open(dest) as was:
            size = was.size
        old[name] = dest.read_bytes()
        im.resize(size, Image.LANCZOS).save(dest, quality=90, optimize=True, progressive=False, subsampling=0)
        print(f"{dest.relative_to(PUBLIC)}  {size[0]}px  {dest.stat().st_size // 1024} KB")
    names = {data: name for name, data in old.items()}
    with pikepdf.open(GUIDE / "guide.pdf", allow_overwriting_input=True) as pdf:
        done = set()
        for obj in pdf.objects:
            if isinstance(obj, pikepdf.Stream) and obj.get("/Subtype") == "/Image":
                data = jpeg(obj)
                name = names.get(data) or ("poster" if "poster" in pictures and obj.Width == 1440 else None)  # the cover
                if name:
                    new = (GUIDE / f"{name}.jpg").read_bytes()
                    with Image.open(io.BytesIO(new)) as im:
                        obj.Width, obj.Height = im.size
                    obj.write(new, filter=pikepdf.Name.DCTDecode)
                    done.add(name)
        pdf.save(GUIDE / "guide.pdf")
    print("guide.pdf pictures replaced:", ", ".join(sorted(done)) or "none")
    rezip(GUIDE / "kit.zip", {"guide.pdf": (GUIDE / "guide.pdf").read_bytes()})
    if "print-plinth" in pictures:
        rezip(GUIDE / "print.zip", {"plinth.jpg": (GUIDE / "print-plinth.jpg").read_bytes()})


def jpeg(obj):
    """The JPEG file inside a PDF image; ReportLab wraps it in ASCII85."""
    raw = obj.read_raw_bytes()
    return base64.a85decode(raw.strip().removesuffix(b"~>")) if "ASCII85" in str(obj.get("/Filter").unparse()) else raw


if __name__ == "__main__":
    voice = {}
    for f in sorted(Path(sys.argv[1]).glob("*.png")):
        name, im = f.stem, Image.open(f).convert("RGB")
        if name in SCENES:
            for suffix, width in (("", 1600), ("-960", 960), ("-2400", 2400)):
                webp(im, PUBLIC / f"scenes/{name}{suffix}.webp", width, 84 if suffix else 86)
        elif name.startswith("body-") or name in TOOLS:
            dest = f"body/{name[5:]}" if name.startswith("body-") else f"tools/{name}"
            webp(im, PUBLIC / f"{dest}.webp", 1600, 86)
            webp(im, PUBLIC / f"{dest}-960.webp", 960, 84)
        elif name.startswith("voice-"):
            voice[name[6:]] = im
        else:
            print("skipped", f.name)
    if voice:
        guide(voice)
