#!/usr/bin/env python3
"""Copy batch-render outputs into site/public/renders/<id>/ and write manifest.json.

    python3 scripts/blender/publish_renders.py --from $OUT/pod --glb $OUT/glb \
        --dest site/public/renders [--only id,id] [--keep-existing]

Copies hero.webp, poster.webp, turntable.mp4 and turntable.webm for every
<id>/ in --from that has them (hero.png is never published: it is ~1.3 MB
and the site uses the WebP), removes a stale hero.png from the destination,
and rebuilds manifest.json from what is in --dest: per board the files with
width/height (ffprobe) and byte sizes, plus the sha256 of the source GLB the
render came from. Boards already in --dest but not in --from keep their files
and stay in the manifest (their GLB hash is recomputed from --glb).
Warns when a board folder exceeds --budget-mb (default 1.5).
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import shutil
import subprocess
import sys

WEB_FILES = ("hero.webp", "poster.webp", "turntable.mp4", "turntable.webm")


def sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def probe(path: str) -> dict:
    ffprobe = shutil.which("ffprobe") or "/opt/homebrew/bin/ffprobe"
    try:
        out = subprocess.run(
            [ffprobe, "-v", "error", "-select_streams", "v:0", "-count_packets",
             "-show_entries", "stream=width,height,codec_name,nb_read_packets,r_frame_rate",
             "-of", "json", path],
            capture_output=True, text=True, check=True).stdout
        s = json.loads(out)["streams"][0]
    except Exception:  # noqa: BLE001
        return {}
    info = {"width": int(s["width"]), "height": int(s["height"]), "codec": s.get("codec_name")}
    if path.endswith((".mp4", ".webm")):
        num, den = (int(x) for x in s.get("r_frame_rate", "0/1").split("/"))
        info["frames"] = int(s.get("nb_read_packets", 0))
        info["fps"] = round(num / den, 3) if den else None
    return info


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--from", dest="src", help="batch output dir with <id>/ subfolders")
    p.add_argument("--glb", required=True, help="dir with <id>.glb and <id>.parts.json")
    p.add_argument("--dest", required=True, help="site/public/renders")
    p.add_argument("--only", default="", help="comma-separated ids to copy (default: all in --from)")
    p.add_argument("--budget-mb", type=float, default=1.5)
    args = p.parse_args()

    os.makedirs(args.dest, exist_ok=True)
    only = {x for x in args.only.split(",") if x}
    reports: dict[str, dict] = {}
    published: set[str] = set()
    if args.src:
        for bid in sorted(os.listdir(args.src)):
            src = os.path.join(args.src, bid)
            if not os.path.isdir(src) or (only and bid not in only):
                continue
            if not all(os.path.exists(os.path.join(src, f)) for f in WEB_FILES):
                print(f"skip {bid}: incomplete outputs", file=sys.stderr)
                continue
            dst = os.path.join(args.dest, bid)
            os.makedirs(dst, exist_ok=True)
            for f in WEB_FILES:
                shutil.copy2(os.path.join(src, f), os.path.join(dst, f))
            stale = os.path.join(dst, "hero.png")
            if os.path.exists(stale):
                os.remove(stale)
            rep = os.path.join(src, "render-report.json")
            if os.path.exists(rep):
                with open(rep) as fh:
                    reports[bid] = json.load(fh)
            published.add(bid)
            print(f"published {bid}")

    old_render = {}
    old_path = os.path.join(args.dest, "manifest.json")
    if os.path.exists(old_path):
        with open(old_path) as fh:
            old_render = {b["id"]: b.get("render") for b in json.load(fh).get("boards", [])}

    boards = []
    for bid in sorted(os.listdir(args.dest)):
        dst = os.path.join(args.dest, bid)
        if not os.path.isdir(dst):
            continue
        # The catalog models (catalog/batch.py) share this folder but are not
        # studio boards: list only what is already here or was just published.
        if old_render and bid not in old_render and bid not in published:
            continue
        files = {}
        for f in WEB_FILES:
            path = os.path.join(dst, f)
            if os.path.exists(path):
                files[f] = {"bytes": os.path.getsize(path), **probe(path)}
        if not files:
            continue
        total = sum(v["bytes"] for v in files.values())
        if total > args.budget_mb * 1e6:
            print(f"WARNING {bid}: {total / 1e6:.2f} MB > {args.budget_mb} MB budget", file=sys.stderr)
        entry: dict = {"id": bid, "files": files, "totalBytes": total}
        glb = os.path.join(args.glb, f"{bid}.glb")
        if os.path.exists(glb):
            entry["sourceGlb"] = {"sha256": sha256(glb), "bytes": os.path.getsize(glb)}
        side = os.path.join(args.glb, f"{bid}.parts.json")
        if os.path.exists(side):
            with open(side) as fh:
                meta = json.load(fh)
            entry["name"] = meta.get("name") or meta.get("label")
            entry["sizeMm"] = meta.get("sizeMm")
        rep = reports.get(bid)
        if rep:
            entry["render"] = {
                "blender": rep.get("blender"),
                "device": rep.get("device"),
                "hero": rep.get("renders", {}).get("hero"),
                "turntable": {k: v for k, v in rep.get("renders", {}).get("turntable", {}).items() if k != "encode"},
                "seconds": rep.get("total_seconds"),
            }
        elif old_render.get(bid):
            entry["render"] = old_render[bid]
        boards.append(entry)

    manifest = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
        "generator": "scripts/blender (export-glb.ts -> render_product.py + detail.py, Cycles)",
        "files": list(WEB_FILES),
        "boards": boards,
    }
    with open(os.path.join(args.dest, "manifest.json"), "w") as fh:
        json.dump(manifest, fh, indent=2)
        fh.write("\n")
    print(f"manifest: {len(boards)} boards -> {os.path.join(args.dest, 'manifest.json')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
