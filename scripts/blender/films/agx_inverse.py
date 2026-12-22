"""Inverse of Blender's AgX view as a small 3D LUT, so screen art lands on its design colours.

    blender -b --factory-startup -P scripts/blender/films/agx_inverse.py -- OUT.npy

OUT[r, g, b] (33^3, sRGB display in) is scene-linear RGB at exposure 0. An emissive screen painted with
#12323a otherwise comes out of AgX lighter and greyer than #12323a.
"""

import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np

out = sys.argv[sys.argv.index("--") + 1]
sc = bpy.context.scene
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"  # film_lib.LOOK
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGB"
sc.render.image_settings.color_depth = "16"


def view(rgb):
    """scene-linear (n, 3) -> display sRGB 0..1 through the real colour management"""
    n = len(rgb)
    w = 512
    h = (n + w - 1) // w
    px = np.ones((w * h, 4), np.float32)
    px[:n, :3] = rgb
    im = bpy.data.images.new("t", w, h, float_buffer=True, is_data=False)
    im.colorspace_settings.name = "Linear Rec.709"
    im.pixels.foreach_set(px.ravel())
    f = str(Path(tempfile.mkdtemp()) / "t.png")
    im.save_render(f, scene=sc)
    back = bpy.data.images.load(f)
    back.colorspace_settings.name = "Non-Color"
    q = np.empty(w * h * 4, np.float32)
    back.pixels.foreach_get(q)
    bpy.data.images.remove(im)
    bpy.data.images.remove(back)
    Path(f).unlink()
    return q.reshape(-1, 4)[:n, :3]


N = 33
g = np.linspace(0, 1, N)
want = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1).reshape(-1, 3)
want = np.clip(want, 0.004, 0.93)
x = np.log2(np.clip(want ** 2.2, 1e-4, None))  # solve in stops, per channel, damped
for k in range(70):
    err = want - view(np.exp2(x).astype(np.float32))
    x = np.clip(x + err * (9.0 if k < 40 else 4.0), -13, 4.0)
e = np.abs(want - view(np.exp2(x).astype(np.float32))).max(1)
print("[agx] max err", e.max(), "median", np.median(e))
np.save(out, np.exp2(x).reshape(N, N, N, 3).astype(np.float32))
for hx in ("12323a", "9ad7bd", "f0e9dc", "ee8b73"):
    c = np.array([int(hx[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    i = np.argmin(((want - c) ** 2).sum(1))
    print("[agx]", hx, np.exp2(x[i]).round(3), "err", e[i].round(4))
