"""Turn pcb.py's work files into the gallery's web files and refresh the render manifest."""
import hashlib
import json
import math
import shutil
import struct
import subprocess

import numpy as np
from PIL import Image

import pcb


def shrink_glb(src, dst):
    """Quantise positions, normals and indices (KHR_mesh_quantization, which three.js reads natively)."""
    d = src.read_bytes()
    n = struct.unpack("<I", d[12:16])[0]
    j = json.loads(d[20:20 + n])
    binary = d[20 + n + 8:]
    comp = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}

    def read(i):
        a = j["accessors"][i]
        v = j["bufferViews"][a["bufferView"]]
        o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(binary, comp[a["componentType"]], a["count"] * width[a["type"]], o).reshape(a["count"], -1)
    out, views, accs = bytearray(), [], []

    def view(b, target=None, stride=None):
        while len(out) % 4:
            out.append(0)
        v = {"buffer": 0, "byteOffset": len(out), "byteLength": len(b)}
        if target:
            v["target"] = target
        if stride:
            v["byteStride"] = stride
        out.extend(b)
        views.append(v)
        return len(views) - 1
    node_of = {nd["mesh"]: nd for nd in j["nodes"] if "mesh" in nd}
    for mi, m in enumerate(j["meshes"]):
        P = [read(p["attributes"]["POSITION"]).astype(np.float64) for p in m["primitives"]]
        lo, hi = np.min([p.min(0) for p in P], 0), np.max([p.max(0) for p in P], 0)
        c, s = (lo + hi) / 2, max((hi - lo).max() / 2, 1e-9)
        nd = node_of[mi]
        assert not any(k in nd for k in ("rotation", "scale", "translation", "matrix")), nd
        nd["translation"], nd["scale"] = [float(v) for v in c], [float(s)] * 3
        for pr, pos in zip(m["primitives"], P):
            mat = j["materials"][pr["material"]]
            textured = "Texture" in json.dumps(mat)
            q = np.zeros((len(pos), 4), np.int16)
            q[:, :3] = np.round((pos - c) / s * 32767)
            at = {}
            accs.append({"bufferView": view(q.tobytes(), 34962, 8), "componentType": 5122, "normalized": True, "count": len(pos), "type": "VEC3",
                         "min": [int(v) for v in q[:, :3].min(0)], "max": [int(v) for v in q[:, :3].max(0)]})
            at["POSITION"] = len(accs) - 1
            nm = read(pr["attributes"]["NORMAL"])
            b = np.zeros((len(nm), 4), np.int8)
            b[:, :3] = np.round(np.clip(nm, -1, 1) * 127)
            accs.append({"bufferView": view(b.tobytes(), 34962, 4), "componentType": 5120, "normalized": True, "count": len(nm), "type": "VEC3"})
            at["NORMAL"] = len(accs) - 1
            if textured:
                uv = read(pr["attributes"]["TEXCOORD_0"])
                accs.append({"bufferView": view(uv.astype(np.float32).tobytes(), 34962), "componentType": 5126, "count": len(uv), "type": "VEC2"})
                at["TEXCOORD_0"] = len(accs) - 1
            ix = read(pr["indices"]).ravel()
            t = np.uint16 if len(pos) < 65535 else np.uint32
            accs.append({"bufferView": view(ix.astype(t).tobytes(), 34963), "componentType": 5123 if t is np.uint16 else 5125, "count": len(ix), "type": "SCALAR"})
            pr["indices"], pr["attributes"] = len(accs) - 1, at
    for im in j.get("images", []):
        v = j["bufferViews"][im["bufferView"]]
        im["bufferView"] = view(binary[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])
    while len(out) % 4:
        out.append(0)
    j["bufferViews"], j["accessors"], j["buffers"] = views, accs, [{"byteLength": len(out)}]
    for k in ("extensionsUsed", "extensionsRequired"):
        j[k] = sorted(set(j.get(k, [])) | {"KHR_mesh_quantization"})
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    total = 12 + 8 + len(js) + 8 + len(out)
    dst.write_bytes(struct.pack("<III", 0x46546C67, 2, total) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(out), 0x004E4942) + bytes(out))
    return total


def run(*a):
    subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", *map(str, a)], check=True)


def check(path):
    """Open what was just written; a full disk leaves truncated files behind."""
    if path.name.endswith(".webp"):
        with Image.open(path) as im:
            im.load()
            assert im.size in ((1600, 1200), (960, 720)), im.size
    elif path.name.endswith((".mp4", ".webm")):
        out = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=width,height,nb_read_frames", "-of", "csv=p=0", str(path)],
                             capture_output=True, text=True, check=True).stdout.strip()
        assert out == "960,720,72", (path, out)
    else:
        d = path.read_bytes()
        assert d[:4] == b"glTF" and struct.unpack("<I", d[8:12])[0] == len(d), path


def put(dst, make):
    """Write beside the target, verify, then swap in, so a failure never harms the live file."""
    tmp = dst.with_name("new-" + dst.name)
    try:
        make(tmp)
        check(tmp)
        tmp.replace(dst)
    finally:
        tmp.unlink(missing_ok=True)


def save_hero(src, tmp):
    im = Image.open(src).convert("RGB")
    for q in (92, 90, 88, 86, 83, 80, 76, 72):
        im.save(tmp, quality=q, method=6)
        if tmp.stat().st_size < 345_000:
            break


def publish(ids):
    filmed = set()
    for bid in ids:
        src, dst = pcb.WORK / bid, pcb.RENDERS / bid
        webm = (dst / "turntable.webm").exists()
        if (src / "hero.png").exists():
            put(dst / "hero.webp", lambda t: save_hero(src / "hero.png", t))
        frames = src / "frames"
        if (frames / "0001.jpg").exists():
            put(dst / "poster.webp", lambda t: Image.open(frames / "0001.jpg").convert("RGB").save(t, quality=88, method=6))
        if frames.exists() and len(list(frames.glob("*.jpg"))) == 72:
            vf = ["-framerate", 24, "-i", frames / "%04d.jpg", "-an", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
            put(dst / "turntable.mp4", lambda t: run(*vf, "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", 26, "-movflags", "+faststart", t))
            if webm:
                put(dst / "turntable.webm", lambda t: run(*vf, "-c:v", "libvpx-vp9", "-b:v", 0, "-crf", 42, "-row-mt", 1, t))
            shutil.rmtree(frames)
            filmed.add(bid)
        if (src / "raw.glb").exists():
            put(dst / "model.glb", lambda t: shrink_glb(src / "raw.glb", t))
            (src / "raw.glb").unlink()
    man_path = pcb.RENDERS / "manifest.json"   # read late: other jobs update it too
    text = man_path.read_text()
    man = json.loads(text)
    entries = {b["id"]: b for b in man["boards"]}
    for bid in ids:
        dst = pcb.RENDERS / bid
        if bid in entries:   # only the boards the manifest already tracks
            e = entries[bid]
            for f, rec in e["files"].items():
                rec["bytes"] = (dst / f).stat().st_size
            e["totalBytes"] = sum(r["bytes"] for r in e["files"].values())
            g = (dst / "model.glb").read_bytes()
            e["sourceGlb"] = {"sha256": hashlib.sha256(g).hexdigest(), "bytes": len(g)}
            e["render"].update(hero={"res": "1600x1200", "samples": 256}, device="OPTIX: NVIDIA GeForce RTX 4090", generator="scripts/blender/catalog/pcb.py")
            e["render"].pop("seconds", None)   # timed on the old renderer
            if bid in filmed:
                e["render"]["turntable"] = {"frames": 72, "fps": 24, "res": "960x720", "samples": 40}
        print(bid, {f.name: f.stat().st_size for f in sorted(dst.iterdir())}, flush=True)
    new = json.dumps(man, indent=2, ensure_ascii=False) + ("\n" if text.endswith("\n") else "")
    json.loads(new)
    tmp = man_path.with_name("new-manifest.json")
    tmp.write_text(new)
    tmp.replace(man_path)
