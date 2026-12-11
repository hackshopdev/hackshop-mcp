"""Export legacy studio boards with their original Blender details for the gallery.

First run OUT=/tmp/hackshop-studio scripts/blender/render.sh --export-only.
Install @gltf-transform/cli@4.2.1 in a scratch directory and supply its
gltf-transform executable with --optimizer. Run this script with the resulting
GLB source directory, e.g. python legacy-gallery.py /tmp/hackshop-studio/glb.
It rebuilds only the board IDs in the original studio manifest.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[2] / "site/public/renders"


def export_board(source, device, optimizer):
    with tempfile.TemporaryDirectory(prefix="hackshop-studio-gallery-") as temp:
        stage = Path(temp)
        detailed = stage / "detailed.glb"
        portable = stage / "model.glb"
        subprocess.run(
            [
                "blender",
                "-b",
                "-t",
                "2",
                "--python-exit-code",
                "1",
                "-P",
                str(HERE / "legacy-export.py"),
                "--",
                str(source / (device + ".glb")),
                str(detailed),
            ],
            check=True,
        )
        subprocess.run(
            [
                optimizer,
                "optimize",
                str(detailed),
                str(portable),
                "--compress",
                "quantize",
                "--texture-compress",
                "webp",
                "--texture-size",
                "768",
                "--simplify-ratio",
                ".35",
                "--simplify-error",
                ".0008",
                "--join",
                "false",
                "--instance",
                "false",
                "--palette",
                "false",
            ],
            check=True,
        )
        with portable.open("rb") as f:
            if f.read(8) != b"glTF\x02\0\0\0":
                raise ValueError(f"Invalid gallery model for {device}")
        shutil.move(portable, PUBLIC / device / "model.glb")
        print(f"Gallery model ready: {device}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("devices", nargs="*")
    parser.add_argument("--optimizer", default="gltf-transform")
    parser.add_argument("--jobs", type=int, default=2)
    opts = parser.parse_args()
    allowed = [
        b["id"] for b in json.loads((PUBLIC / "manifest.json").read_text())["boards"]
    ]
    ids = opts.devices or allowed
    if set(ids) - set(allowed):
        parser.error("Only original studio boards are accepted")
    with ThreadPoolExecutor(max_workers=opts.jobs) as pool:
        futures = [
            pool.submit(export_board, opts.source.resolve(), d, opts.optimizer)
            for d in ids
        ]
        for future in futures:
            future.result()
