"""Lay the exact rendered device back over a retouched copy of the same picture.

    python3 scripts/blender/rooms/layer.py RENDER.png MASK.png RETOUCHED.png OUT.png [--rim PIXELS]

An image editor makes a room livelier but redraws the device a little and returns fewer pixels. Here the retouched
picture is aligned to the render and enlarged; inside the mask every pixel of detail comes from the render, and only its
soft light and colour follow the retouched room. If the editor drew the device a little too large, a second edge shows
around it: --rim also takes that many pixels of background around the device from the render. Prints how far the editor had moved or changed the device.
"""

import sys

import cv2
import numpy as np
from skimage.metrics import structural_similarity as ssim

render, mask, retouched, out = sys.argv[1:5]
rim = int(sys.argv[6]) if sys.argv[5:6] == ["--rim"] else 0
a = cv2.imread(render).astype(np.float32) / 255
h, w = a.shape[:2]
m = cv2.resize(cv2.imread(mask, 0), (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
b = cv2.resize(cv2.imread(retouched), (w, h), interpolation=cv2.INTER_LANCZOS4).astype(np.float32) / 255


def grey(x):
    return cv2.cvtColor(x, cv2.COLOR_BGR2GRAY)


# 1. Align on the device itself, at a quarter of the size.
k = 0.25
ga, gb, gm = (cv2.resize(x, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) for x in (grey(a), grey(b), m))
near = cv2.dilate((gm > 0.5).astype(np.uint8), np.ones((25, 25)))
warp = np.eye(3, dtype=np.float32)
try:
    _, warp = cv2.findTransformECC(ga, gb, warp, cv2.MOTION_HOMOGRAPHY, (3, 200, 1e-6), near, 5)
except cv2.error:
    print("could not align; using it as it is")
S = np.diag([k, k, 1.0])
H = np.linalg.inv(S) @ warp @ S
corners = np.float32([[[0, 0], [w, 0], [w, h], [0, h]]])
shift = np.abs(cv2.perspectiveTransform(corners, H) - corners).max()
b = cv2.warpPerspective(b, H, (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)

# 2. Follow the room's light: one smooth gain per colour channel, measured inside the mask.
sig = w / 40


def follow_light(where):
    """The render with the retouched picture's soft light, measured where `where` is 1."""
    weight = cv2.GaussianBlur(where, (0, 0), sig)[..., None] + 1e-4
    soft = [cv2.GaussianBlur(x * where[..., None], (0, 0), sig) / weight + 0.03 for x in (b, a)]
    return np.clip(a * np.clip(soft[0] / soft[1], 0.8, 1.25), 0, 1)


solid = (m > 0.95).astype(np.float32)
lit = follow_light(solid)
_, full = ssim(grey(a), grey(b), data_range=1.0, full=True, gaussian_weights=True)
if rim:
    away = cv2.distanceTransform((m < 0.05).astype(np.uint8), cv2.DIST_L2, 5)
    keep = np.clip(2 - away / rim, 0, 1)[..., None]
    b = follow_light((away > 2 * rim).astype(np.float32)) * keep + b * (1 - keep)

# 3. Blend one pixel inside the outline, so no rim of the old background shows.
edge = cv2.GaussianBlur(cv2.erode(m, np.ones((3, 3))), (0, 0), 1.0)[..., None]
cv2.imwrite(out, (np.clip(lit * edge + b * (1 - edge), 0, 1) * 255 + 0.5).astype(np.uint8))

print(f"editor's device vs the exact one: similarity {float((full * solid).sum() / solid.sum()):.3f}, frame moved up to {shift:.0f} px of {w}")
