"""Seeed SenseCAP Indicator from Seeed's own STEP (files.seeedstudio.com/wiki/SenseCAP_Indicator/Indicator_3D.stp), stand open.

Mesh it on the render machine first (see step_mesh.py): ids 7,9,10,28,33,41,43,46,47,48,49,54,55,56,57,59,60,61,62,63.
Colours from Seeed's wiki photos: white front, blue-grey back and stand, green button. The 71.9 x 70.2 mm picture sits 1.4 mm below
the middle of the 84 mm glass (homography on SenseCAP_Indicator_1.png).
"""

import film_lib as F

from . import desk_common as C

KEEP = "7,9,10,28,33,41,43,46,47,48,49,54,55,56,57,59,60,61,62,63"


def build(cache, screen, glow=1.5):
    P = C.solids(cache / "cad/sensecap-indicator.obj", ((1, 0, 0), (0, 0, -1), (0, 1, 0)))
    white = F.plastic("ind-white", "#ecebe8", 0.38, grain=6000.0, grain_depth=0.000008, sss=0.05)
    grey = F.plastic("ind-grey", "#a9b3b8", 0.46)
    steel, dark = F.metal("ind-steel", "#c9cacc", 0.24), F.plastic("ind-dark", "#101012", 0.5)
    cream = F.plastic("ind-grove", "#e6e1d2", 0.45)
    mats = {48: white, 54: grey, 55: grey, 49: grey, 46: grey, 47: F.plastic("ind-button", "#8fc31f", 0.4), 56: C.glass("ind-glass", 0.05, 0.12),
            7: dark, 41: dark, 62: steel, 63: steel, 43: steel, 9: cream, 10: cream, 60: cream, 61: cream}
    parts = []
    for k, o in P.items():
        if k in mats:
            parts.append(C.dress(o, mats[k], f"ind-{k}", 28, 0.00015 if k in (48, 55, 56) else 0))
        else:
            o.hide_render = True
            F.bpy.data.objects.remove(o, do_unlink=True)
    parts.append(C.panel("ind-screen", 0.07186, 0.07018, C.lit("ind-screen", screen, glow, 0.05, 0.12), 0, 0.00012, -0.0014))
    return C.rig(parts, "indicator"), parts
