"""Editable Hackshop parts in mm. Python 3.12, build123d 0.13.0.
Run in an empty directory with python print_parts.py voice-assistant (or tracking-camera).
Edit the nominal dimensions below after measuring your hardware. Recheck every fit after an edit.
"""
from pathlib import Path
import sys
from build123d import Align, Axis, Box, Pos, export_step, export_stl, fillet, import_step

# Account for both Seeed's assembly drawing and the full kit specifications.
enclosure_width, enclosure_depth = 92, 42.4
gap_x, gap_y = 1.0, 0.8
target_side, target_gap = 40, 0.6
seat_height = 114.2
bottom = (Align.CENTER, Align.CENTER, Align.MIN)


def slab(w, d, h, radius=0):
    block = Box(w, d, h, align=bottom)
    return fillet(block.edges().filter_by(Axis.Z), radius) if radius else block


def plinth():
    width = enclosure_width + 2*gap_x
    depth = enclosure_depth + 2*gap_y
    base = slab(width+30, depth+42, 4, 9)
    rim = slab(width+6, depth+6, 10, 3) - slab(width, depth, 11)
    # Full-depth openings in the rear flange take a loose reusable cable tie.
    part = base + rim
    for x in (-10, 10):
        part -= Pos(x, depth/2+12, 0)*slab(5, 10, 5, 1.5)
    return part


def tower():
    seat = target_side + 2*target_gap
    body = slab(74, 74, 3.2, 7) + slab(seat+4.8, seat+4.8, seat_height+7, 2.4)
    # Hollow from the first layer, with no roof or unsupported ledge.
    return (body - slab(target_side-6, target_side-6, seat_height+8)
            - Pos(0, 0, seat_height)*slab(seat, seat, 8))


def export(folder, name, solid):
    assert solid.is_valid and len(solid.solids()) == 1
    path = folder / name
    export_step(solid, path.with_suffix(".step"))
    check = import_step(path.with_suffix(".step"))
    assert check.is_valid and abs(solid.volume - check.volume) < 0.001
    export_stl(solid, path.with_suffix(".stl"), tolerance=0.01, angular_tolerance=0.10)
    print(name, tuple(round(s, 3) for s in solid.bounding_box().size), round(solid.volume, 3))


if __name__ == "__main__":
    slug = sys.argv[1]
    folder = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(".")
    if slug == "voice-assistant":
        export(folder, "plinth", plinth())
    elif slug == "tracking-camera":
        export(folder, "tower", tower())
        export(folder, "target", slab(target_side, target_side, target_side))
    elif slug == "twin-arm-table":
        # The published block STL already exists. Only add the matching STEP.
        export_step(slab(34, 34, 34), folder / "block.step")
    else:
        sys.exit("Select voice-assistant or tracking-camera")
