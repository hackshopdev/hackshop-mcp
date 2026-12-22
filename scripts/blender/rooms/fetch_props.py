"""Download the Poly Haven (CC0) props, textures and room light the room scenes use.

    python3 scripts/blender/rooms/fetch_props.py CACHE [id ...]

Ids come from props.json, or from the command line to try a new one. Every file is checked against
Poly Haven's md5. New ids are added to props.json with their page and authors, for the credits file.
"""

import concurrent.futures as cf
import fcntl
import hashlib
import json
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROPS = HERE / "props.json"
API = "https://api.polyhaven.com"
UA = {"User-Agent": "hackshop-scenes/1.0"}
TIER = {0: "4k", 1: "4k", 2: "2k"}  # hdri, texture, model
MAPS = {"Diffuse": "diff", "Rough": "rough", "nor_gl": "nor_gl", "Displacement": "disp", "Metal": "metal"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def save(url, md5, dest):
    if dest.exists() and hashlib.md5(dest.read_bytes()).hexdigest() == md5:
        return
    data = get(url)
    if hashlib.md5(data).hexdigest() != md5:
        raise SystemExit(f"checksum mismatch: {url}")
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)


def plan(pid, root):
    info, files = json.loads(get(f"{API}/info/{pid}")), json.loads(get(f"{API}/files/{pid}"))
    kind, tier, d, jobs = info["type"], TIER[info["type"]], root / pid, []
    if kind == 0:
        f = files["hdri"][tier]["hdr"]
        jobs.append((f["url"], f["md5"], d / f"{pid}.hdr"))
    elif kind == 1:
        for key, short in MAPS.items():
            if key in files:
                f = files[key][tier if tier in files[key] else "2k"]["jpg"]
                jobs.append((f["url"], f["md5"], d / f"{pid}_{short}.jpg"))
    else:
        if "gltf" not in files:
            print(f"skipped {pid}: Poly Haven has no glTF of it")
            return None, []
        t = tier if tier in files["gltf"] else sorted(files["gltf"])[0]
        f = files["gltf"][t]["gltf"]
        jobs.append((f["url"], f["md5"], d / f"{pid}.gltf"))
        jobs += [(x["url"], x["md5"], d / rel) for rel, x in f["include"].items()]
    meta = {"id": pid, "type": ("hdri", "texture", "model")[kind], "licence": "CC0-1.0", "page": f"https://polyhaven.com/a/{pid}",
            "authors": sorted(info["authors"])}
    if info.get("dimensions"):
        meta["size_mm"] = [round(v, 1) for v in info["dimensions"]]
    return meta, jobs


if __name__ == "__main__":
    root = Path(sys.argv[1]) / "props"
    known = {p["id"]: p for p in json.loads(PROPS.read_text())} if PROPS.exists() else {}
    ids = sys.argv[2:] or sorted(known)
    with cf.ThreadPoolExecutor(16) as ex:
        plans = list(ex.map(lambda i: plan(i, root), ids))
        list(ex.map(lambda j: save(*j), [j for _, js in plans for j in js]))
    with open(root / "lock", "w") as lock:  # several scenes may fetch at once
        fcntl.flock(lock, fcntl.LOCK_EX)
        known = {p["id"]: p for p in json.loads(PROPS.read_text())} if PROPS.exists() else {}
        known.update({m["id"]: m for m, _ in plans if m})
        (root / "sizes.json").write_text(json.dumps({k: v.get("size_mm") for k, v in known.items()}))
        PROPS.write_text(json.dumps([known[k] for k in sorted(known)], indent=1) + "\n")
    print(f"{len(ids)} props ready")
