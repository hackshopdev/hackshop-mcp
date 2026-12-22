"""Build the reSpeaker Lite + XIAO ESP32-S3 board from Seeed's STEP files (converted to OBJ by
photoreal_scenes.py fetch) as a light .blend the node film can append.

    python3 scripts/blender/films/node_parts.py paint                      # board texture + pad mask (Pillow)
    python3 scripts/blender/films/node_parts.py weld SOLIDS.npz            # weld the 2.7M-triangle OBJs (numpy)
    blender -b --factory-startup -P scripts/blender/films/node_parts.py -- SOLIDS.npz OUT.blend

Seeed's solids give every outline and position. Two-terminal chips are rebuilt from their bounding boxes
with metal end caps and solder fillets, because the STEP has them as plain one-colour blocks.
"""

import math
import os
import sys
import time
from pathlib import Path

CACHE = Path(os.environ["HACKSHOP_SCENE_CACHE"])
RS = (40.2, -108.0, 82.02, 34.01)         # board outline, photoreal_scenes.RS_PCB
XI = (40.2, -101.0, 20.96, 17.78)
HOLES = ((42.73, -76.375), (100.44, -105.295))
# every through hole in the STEP's PCB solid: x, y, diameter
DRILLS = [(x, y, 2.2) for x, y in HOLES] + [(43.165 + 2.54 * k, y, 0.89) for k in range(7) for y in (-98.565, -83.325)] + \
    [(44.72 + 2.0 * k, -106.165, 0.88) for k in range(8)] + [(62.465 + 2.0 * k, -106.165, 0.89) for k in range(5)] + \
    [(113.3, -101.46, 1.2), (120.34, -101.46, 1.2)]


def paint():
    from PIL import Image, ImageChops, ImageDraw, ImageFilter

    P = CACHE / "paint"
    px = 40
    col = Image.open(P / "pcb-respeaker-lite.png").convert("RGB")
    W, H = col.size
    r, g, b = col.split()
    pads = ImageChops.multiply(r.point(lambda v: 255 if 150 < v < 215 else 0), b.point(lambda v: 255 if v < 110 else 0))

    def at(x, y):
        return (x - RS[0]) * px, (RS[1] + RS[3] - y) * px
    # populated pads carry solder; only the bare header rows and mounting holes stay gold
    bare = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(bare)
    for y in (-105.85,):
        a, e = at(43.4, y + 0.9), at(73.0, y - 0.9)
        d.rectangle([*a, *e], fill=255)
    solder = ImageChops.multiply(pads, ImageChops.invert(bare))
    col.paste((176, 178, 178), (0, 0), solder)
    d, dp = ImageDraw.Draw(col), ImageDraw.Draw(pads)
    for x, y in HOLES:
        cx, cy = at(x, y)
        for rad, c, m in ((2.05 * px, (196, 158, 84), 255), (1.1 * px, (30, 28, 24), 0)):
            d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=c)
            dp.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=m)
    col.save(P / "film-pcb.png")
    pads.filter(ImageFilter.GaussianBlur(1)).save(P / "film-pcb-pads.png")
    # XIAO pads mask
    x = Image.open(P / "pcb-xiao.png").convert("RGB")
    x.split()[0].point(lambda v: 255 if v > 120 else 0).save(P / "film-xiao-pads.png")


def is_box(which, name):
    """Solids kept as bounds only: the redrawn PCB, two-terminal chips, and blocks whose flat faces are finely triangulated."""
    vid, rest = int(name.split("_")[0][1:]), name.split("_", 1)[1]
    if which != "respeaker-lite":
        return vid in (23, 25)
    return "PCB" in rest or rest[:2] in ("R_", "C_") or rest.upper().startswith("BODY") or vid in (460, 468)


def weld(out):
    """One welded, de-duplicated triangle mesh per solid. Blender's own importer takes many minutes here."""
    import numpy as np

    data, meta = {}, []
    for which in ("respeaker-lite", "xiao-esp32s3"):
        name = mat = None
        vs, fs, base, seen = [], [], 0, 0

        def flush():
            if name is None or not fs:
                return
            v = np.array(" ".join(vs).split(), np.float64).reshape(-1, 3)
            f = np.array(" ".join(fs).replace("/", " / ").split() if "/" in fs[0] else " ".join(fs).split(), np.int64).reshape(-1, 3) - 1 - base
            q, inv = np.unique(np.round(v / 0.0008).astype(np.int64), axis=0, return_inverse=True)
            f = inv.reshape(-1)[f]
            f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
            _, keep = np.unique(np.sort(f, axis=1), axis=0, return_index=True)
            pcb = is_box(which, name)
            k = len(meta)
            data[f"v{k}"] = (np.array([v.min(0), v.max(0)]) if pcb else q * 0.0008).astype(np.float32)
            data[f"f{k}"] = np.zeros((0, 3), np.int32) if pcb else f[np.sort(keep)].astype(np.int32)
            meta.append(f"{which}|{name}|{mat}")
        for line in open(CACHE / f"cad/{which}.obj"):
            c = line[:2]
            if c == "v ":
                vs.append(line[2:])
                seen += 1
            elif c == "f ":
                fs.append(line[2:])
            elif c == "o ":
                flush()
                name, mat, vs, fs, base = line[2:].strip(), None, [], [], seen
            elif line.startswith("usemtl"):
                mat = mat or line.split()[1]
        flush()
    np.savez_compressed(out, meta=np.array(meta), **data)
    print(len(meta), "solids", sum(len(data[k]) for k in data if k[0] == "f"), "triangles")


def build(npz, out):
    import bmesh
    import bpy
    import numpy as np
    from mathutils import Matrix, Vector

    arc = np.load(npz)
    meta = [m.split("|") for m in arc["meta"]]

    bpy.ops.wm.read_factory_settings(use_empty=True)
    coll = bpy.context.scene.collection
    mats = {}

    def mat(n):
        if n not in mats:
            mats[n] = bpy.data.materials.new(n)
        return mats[n]
    # world: board turned 180 deg about Z so the XIAO sits at +X, millimetres to metres, PCB underside at z = 0
    W = Matrix.Scale(0.001, 4) @ Matrix(((-1, 0, 0, 81.25), (0, -1, 0, -90.95), (0, 0, 1, 0), (0, 0, 0, 1)))
    groups = {}

    def add(name, bm):
        groups.setdefault(name, []).append(bm)

    def load(which):
        for k, (w, name, col) in enumerate(meta):
            if w == which:
                yield name, col, arc[f"v{k}"], arc[f"f{k}"]

    def clean(v, f, bevel):
        if not len(f):
            return box(v[0].tolist(), v[1].tolist(), max(bevel, 0.04))
        me = bpy.data.meshes.new("t")
        me.from_pydata(v.tolist(), [], f.tolist())
        bm = bmesh.new()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if len(bm.verts) < 60000:
            bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(2.5), verts=bm.verts, edges=bm.edges)
        if bevel:
            e = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(35)]
            bmesh.ops.bevel(bm, geom=e, offset=bevel, segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
        return bm

    def box(lo, hi, bevel):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = Vector([(lo[i] + hi[i]) / 2 + v.co[i] * (hi[i] - lo[i]) for i in range(3)])
        if bevel:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(hi[i] - lo[i] for i in range(3)) * 0.4), segments=2, profile=0.5, affect="EDGES")
        return bm

    def fillet(lo, hi, axis, sign):
        """Solder wedge climbing the end cap: a prism, tall at the part and flat at the pad."""
        ln = 0.42 * min(1.0, (hi[1 - axis] - lo[1 - axis]))
        x0 = hi[axis] if sign > 0 else lo[axis]
        a, b = lo[1 - axis] + 0.03, hi[1 - axis] - 0.03
        z0, z1 = 1.56, 1.6 + (hi[2] - 1.6) * 0.62
        bm = bmesh.new()
        prof = [(0, z0), (sign * ln, z0), (sign * ln * 0.55, z0 + (z1 - z0) * 0.16), (sign * ln * 0.22, z0 + (z1 - z0) * 0.48), (0, z1)]
        rows = []
        for y in (a, b):
            row = []
            for dx, z in prof:
                co = [0, 0, z]
                co[axis], co[1 - axis] = x0 + dx, y
                row.append(bm.verts.new(co))
            rows.append(row)
        for i in range(len(prof)):
            j = (i + 1) % len(prof)
            bm.faces.new((rows[0][i], rows[0][j], rows[1][j], rows[1][i]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    def board_slab():
        """The PCB redrawn from the STEP's outline and drills: the source solid is 245k vertices of flat triangles."""
        x0, y0, w, h = RS
        r, pts = 1.3, []
        for cx, cy, a0 in ((x0 + w - r, y0 + h - r, 0), (x0 + r, y0 + h - r, 90), (x0 + r, y0 + r, 180), (x0 + w - r, y0 + r, 270)):
            pts += [(cx + r * math.cos(math.radians(a0 + 9 * i)), cy + r * math.sin(math.radians(a0 + 9 * i))) for i in range(11)]
        loops = [pts] + [[(x + d / 2 * math.cos(2 * math.pi * i / 28), y + d / 2 * math.sin(2 * math.pi * i / 28)) for i in range(28)] for x, y, d in DRILLS]
        bm = bmesh.new()
        edges, vs = [], []
        for lp in loops:
            v = [bm.verts.new((x, y, 1.51)) for x, y in lp]
            vs.append(v)
            edges += [bm.edges.new((v[i], v[(i + 1) % len(v)])) for i in range(len(v))]
        bmesh.ops.triangle_fill(bm, edges=edges, use_beauty=True, use_dissolve=False, normal=(0, 0, 1))
        top = list(bm.faces)
        low = {}
        for v in vs:
            for a in v:
                low[a] = bm.verts.new((a.co.x, a.co.y, 0.0))
        for f in top:
            bm.faces.new([low[a] for a in reversed(f.verts)])
        for v in vs:
            for i in range(len(v)):
                a, b = v[i], v[(i + 1) % len(v)]
                bm.faces.new((low[a], low[b], b, a))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    n, t0 = 0, time.time()
    for full, col, V, Fc in load("respeaker-lite"):
        vid = int(full.split("_")[0][1:])
        name = full.split("_", 1)[1]
        lo, hi = V.min(0).tolist(), V.max(0).tolist()
        sz = [hi[i] - lo[i] for i in range(3)]
        n += 1
        if name[:2] in ("R_", "C_"):
            cap = name[0] == "C"
            if hi[2] < 1.5:  # underside: plain blocks are enough
                add("mlcc" if cap else "chip-r", box(lo, hi, 0.03))
                continue
            ax = 0 if sz[0] >= sz[1] else 1
            c = sz[ax] * (0.22 if cap else 0.18)
            bl, bh = list(lo), list(hi)
            bl[ax] += c * 0.8
            bh[ax] -= c * 0.8
            if cap:
                bl = [b + (0.012 if i != ax else 0) for i, b in enumerate(bl)]
                bh = [b - (0.012 if i != ax else 0) for i, b in enumerate(bh)]
            add("mlcc" if cap else "chip-r", box(bl, bh, 0.02))
            for s in (-1, 1):
                l2, h2 = list(lo), list(hi)
                if s < 0:
                    h2[ax] = lo[ax] + c
                else:
                    l2[ax] = hi[ax] - c
                add("tin", box(l2, h2, 0.05))
                add("solder", fillet(l2, h2, ax, s))
            continue
        big = max(sz) > 2.4 and min(sz) > 0.3
        if "PCB" in name:
            m, bv = "pcb", 0.0
        elif col.startswith("c_d35412"):
            m, bv = "tin", 0.0
        elif name.startswith("LED_"):
            m, bv = "led-under", 0.0
        elif "Crystal" in name:
            m, bv = "steel", 0.08
        elif name == "PRT000A1":
            m, bv = "jack", 0.15
        elif name.startswith("PRT000A"):
            m, bv = "contact", 0.0
        elif vid in (168, 186):
            m, bv = "steel", 0.04
        elif vid in (159, 177):
            m, bv = "jack", 0.0
        elif vid in (412, 413, 414, 415):
            m, bv = "tin", 0.0
        elif vid == 416:
            m, bv = "nylon", 0.08
        elif vid in (470, 477):
            m, bv = "steel", 0.05
        elif sz[2] <= 0.26:
            m, bv = "tin", 0.0
        else:
            m, bv = "epoxy", 0.05 if big else 0.02
        t1 = time.time()
        add(m, board_slab() if m == "pcb" else clean(V, Fc, bv))
        if time.time() - t1 > 1:
            print("[parts] slow", full, len(V), round(time.time() - t1, 1), flush=True)
    print("[parts] board", round(time.time() - t0, 1), flush=True)
    R = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    T = Matrix.Translation((XI[0] + 12.26, XI[1] + 15.0, 1.71))
    for full, col, V, Fc in load("xiao-esp32s3"):
        vid = int(full.split("_")[0][1:])
        m, bv = {37: ("xiao-pcb", 0.0), 25: ("shield", 0.18), 36: ("gold", 0.0), 19: ("steel", 0.05)}.get(
            vid, ({"c_a0a0a0": "tin", "c_4c4c4c": "jack", "c_4d4d4d": "button", "c_0000ff": "tin"}.get(col, "tin"), 0.0))
        bm = clean(V, Fc, bv)
        bm.transform(T @ R)
        add(m, bm)
    tot = 0
    for name, bms in groups.items():
        me = bpy.data.meshes.new("board-" + name)
        whole = bmesh.new()
        for bm in bms:
            tmp = bpy.data.meshes.new("t")
            bm.to_mesh(tmp)
            whole.from_mesh(tmp)
            bpy.data.meshes.remove(tmp)
            bm.free()
        if name in ("pcb", "xiao-pcb"):
            x0, y0, w, h = RS if name == "pcb" else XI
            uv = whole.loops.layers.uv.new("UVMap")
            for f in whole.faces:
                for lp in f.loops:
                    lp[uv].uv = ((lp.vert.co.x - x0) / w, (lp.vert.co.y - y0) / h)
        whole.transform(W)
        whole.normal_update()
        whole.to_mesh(me)
        whole.free()
        me.materials.append(mat(name))
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(30))
        coll.objects.link(bpy.data.objects.new("board-" + name, me))
        tot += len(me.polygons)
    print("[parts]", n, "solids ->", tot, "faces", {k: len(v) for k, v in groups.items()})
    bpy.data.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)


if __name__ == "__main__":
    if sys.argv[1:] == ["paint"]:
        paint()
    elif sys.argv[1] == "weld":
        weld(sys.argv[2])
    else:
        build(*sys.argv[sys.argv.index("--") + 1:])
