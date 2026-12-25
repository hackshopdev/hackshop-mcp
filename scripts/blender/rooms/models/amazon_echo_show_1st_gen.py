"""Echo Show 5 and Echo Show 8 (first generation, 2019), charcoal. Amazon publish no CAD: built from their sizes and photos.

Sizes: 148 x 86 x 73 mm with a 5.5 in 2:1 screen, and 200.4 x 135.9 x 99.1 mm with an 8 in 16:10 screen. Engadget,
TechRadar, Tom's Guide, Expert Reviews and GSMArena photographed every side. Straightened with the known screen size, their
front pictures give the frame, the bezels and the camera. Both are the case in amazon_echo_show_5_2nd_gen.py with a round
camera window where the 2021 Show 5 has a square one, and an oval recess low on the back with power, micro-USB and 3.5 mm
audio. The buttons sit at the same places on both; the camera shutter moves out with the wider frame.
"""

from models import amazon_echo_show_5_2nd_gen as echo


def _smooth(pts, n=6):
    """The outline as a curve through its points (Catmull-Rom), without the flat bottom."""
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for k in range(n if p2[1] > 0 else 1):
            t = k / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
                             for a, b, c, d in zip(p0, p1, p2, p3)))
    return [(y, max(0.0, z)) for y, z in out] + [pts[-1]]


SHOW_5 = dict(
    echo.GEN2, screen=(124.9, 62.5), above=12.2, camera=(22, 5.8), round=4.2,
    keys=(-27, -3, 21), key=4.05, slot=49.5, ports=(72.3, 20.5, -5), foot=(114, 36, 35), side=_smooth(echo.GEN2["side"]),
)
SHOW_8 = dict(
    size=(200.4, 139.0, 15.0), lean=20, corner=16.0,
    side=_smooth([(14.1, 0.0), (40, 0.0), (66, 0.0), (76, 1.8), (85, 6.5), (92, 14), (97, 24), (99, 35), (98.6, 46), (95.5, 60),
          (89, 76), (78, 99), (61.8, 129.6)]),
    taper=(30, 2.2),
    screen=(172.3, 107.7), above=15.0, camera=(22, 7.0), round=4.9,
    keys=(-27, -3, 21), key=4.05, slot=73.5, ports=(96.8, 27, -14), foot=(128, 50, 44),
)


def build(screen, model, glow=2.2):
    """Returns the meshes, in metres."""
    return echo.build(screen, glow, {5: SHOW_5, 8: SHOW_8}[model])
