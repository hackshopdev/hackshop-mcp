"""Rebuild the web files of the original studio boards in the pale studio.

    OUT=/tmp/hackshop-studio ../render.sh --export-only
    python3 legacy-batch.py /tmp/hackshop-studio/glb /tmp/hackshop-studio/pale [device ...]
    python3 ../publish_renders.py --from /tmp/hackshop-studio/pale \
        --glb /tmp/hackshop-studio/glb --dest ../../../site/public/renders

Needs Pillow, Blender and ffmpeg. The poster is the hero at 960x720, so both
sizes of a listing tile show the same picture. Without IDs it builds every
board in the studio manifest. On a Mac run it where Blender can see the GPU.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import shutil
import subprocess

from PIL import Image

import legacy_screens

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[2] / "site/public/renders"


def build(device, glb, out, extra):
    dest = out / device
    dest.mkdir(parents=True, exist_ok=True)
    command = ["blender", "-b", "--factory-startup", "--python-exit-code", "1", "-P", str(HERE / "legacy-render.py"),
               "--", "--in", str(glb / (device + ".glb")), "--out", str(dest), *extra]
    if device in legacy_screens.SCREENS:
        legacy_screens.paint(device, glb, out / "screens")
        command += ["--screen-image", str(out / "screens" / (device + ".png"))]
    with (out / (device + ".log")).open("w") as log:
        subprocess.run(command, stdout=log, stderr=subprocess.STDOUT, check=True)
    if "--no-hero" not in extra:
        with Image.open(dest / "hero.png") as im:
            hero = im.convert("RGB")
        hero.save(dest / "hero.webp", quality=84, method=6)
        hero.resize((960, 720), Image.Resampling.LANCZOS).save(dest / "poster.webp", quality=82, method=6)
    if "--no-turntable" not in extra:
        frames = ["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-framerate", "24", "-i", str(dest / "frames/%04d.png")]
        subprocess.run([*frames, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "21", "-preset", "slow",
                        "-movflags", "+faststart", str(dest / "turntable.mp4")], check=True)
        subprocess.run([*frames, "-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-crf", "33", "-b:v", "0",
                        "-row-mt", "1", str(dest / "turntable.webm")], check=True)
        shutil.rmtree(dest / "frames")
    print(f"Rendered {device}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("glb", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("devices", nargs="*")
    parser.add_argument("--jobs", type=int, default=1)
    args, extra = parser.parse_known_args()
    devices = args.devices or [b["id"] for b in json.loads((PUBLIC / "manifest.json").read_text())["boards"]]
    args.out.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for future in [pool.submit(build, d, args.glb.resolve(), args.out.resolve(), extra) for d in devices]:
            future.result()
