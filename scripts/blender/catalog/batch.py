"""Build the stills, posters and interactive models for the catalog gallery.

Run with Python 3, Pillow and Blender on PATH. Pass device IDs to rebuild just
those models. Without IDs the render order follows the site's popularity list.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from filecmp import cmp
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PUBLIC = ROOT / "site/public/renders"
# Rendered from the makers' files or measured models by photoreal_scenes.py (see README.md). Only their notes live here.
PHOTOREAL = {"m5stack-cores3", "m5stack-stackchan", "amazon-echo-show-5-1st-gen-techo5",
             "amazon-echo-show-5-2nd-gen-techo5", "amazon-echo-show-8-1st-gen-techo5"}


def sources():
    return {device: file.stem for file in sorted(HERE.glob("*.json"))
            for device in json.loads(file.read_text())}


def sync_sources():
    records = {}
    for file in sorted(HERE.glob("*.json")):
        entries = json.loads(file.read_text())
        duplicates = set(records).intersection(entries)
        if duplicates:
            raise ValueError(f"Duplicate catalog source for {duplicates}")
        records.update(entries)
    output = ROOT / "site/lib/catalog-render-sources.json"
    output.write_text(json.dumps(records, sort_keys=True, ensure_ascii=False, indent=2) + "\n")


def process(device, group, threads, logdir):
    dest = PUBLIC / device
    with tempfile.TemporaryDirectory(prefix="hackshop-blender-") as scratch:
        stage = Path(scratch)
        with (logdir / (device + ".log")).open("w") as log:
            subprocess.run(["blender", "-b", "-t", str(threads), "--python-exit-code", "1",
                            "-P", str(HERE/"render.py"), "--", group, device, str(stage)],
                           stdout=log, stderr=subprocess.STDOUT, check=True)
        with Image.open(stage / "hero.webp") as im:
            if im.size != (1280,960):
                raise ValueError(f"Wrong hero dimensions for {device}")
            im.resize((720,540), Image.Resampling.LANCZOS).save(stage / "poster.webp", quality=88)
        dest.mkdir(parents=True, exist_ok=True)
        for name in ("model.glb", "poster.webp", "hero.webp"):
            target = dest / name
            if target.exists() and cmp(stage / name, target, shallow=False):
                continue
            shutil.move(stage/name, target)
    print(f"Rendered {device}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("devices", nargs="*")
    parser.add_argument("--jobs", type=int, default=2)
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument("--logs", type=Path, default=Path(tempfile.gettempdir())/"hackshop-gallery-logs")
    args = parser.parse_args()
    args.logs.mkdir(parents=True, exist_ok=True)
    sync_sources()
    groups = {device: group for device, group in sources().items() if device not in PHOTOREAL}
    if PHOTOREAL.intersection(args.devices):
        parser.error(f"photoreal_scenes.py renders {sorted(PHOTOREAL.intersection(args.devices))}")
    popular = json.loads((ROOT/"site/lib/gallery-popular.json").read_text())
    devices = args.devices or list(dict.fromkeys([d for d in popular if d in groups] + sorted(groups)))
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        futures = [pool.submit(process, device, groups[device], args.threads, args.logs) for device in devices]
        for future in futures:
            future.result()
