"""Desk-stand generator and verification helpers."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
import math
from typing import Any

from . import import_build123d
from .dims import DeviceDims

PLA_DENSITY_G_PER_CM3 = 1.24
# FDM parts are not solid: thin stand walls are mostly perimeters, the thicker
# regions 20 % infill. 0.8 of solid PLA is an assumption, not a measurement.
PRINT_FILL_FRACTION = 0.8
# Effective density of a cased dev board (PCB + battery + plastic shell),
# calibrated on the two catalog devices with published masses:
# M5StickC Plus2 16.7 g / 15.6 cm^3 = 1.07, M5StickS3 20 g / 17.3 cm^3 = 1.16.
DEVICE_EFFECTIVE_DENSITY_G_PER_CM3 = 1.1
G = 9.81

# Stability design target with ballast + silicone feet fitted (see
# stability.py THRESHOLDS): a 1 N press at the top of the screen and a 1 N tug
# on the cable at the plug. The generator sizes the base for this target times
# SIZING_MARGIN with a static rigid-body model; MuJoCo then verifies it.
STABILITY_TARGET_N = 1.0
SIZING_MARGIN = 1.2
# Adhesive silicone bump-on feet on a dry desk. Assumed, not measured.
SILICONE_FEET_FRICTION = 0.8

# Common ballast that fits a 26.2 mm pocket cell: diameter, thickness (mm),
# nominal mass (g). Steel washer masses are computed from DIN dimensions at
# 7.85 g/cm^3; coin masses are the mint specifications.
BALLAST_ITEMS: dict[str, dict[str, Any]] = {
    "us_quarter": {"label": "US quarters", "d": 24.26, "t": 1.75, "g": 5.67},
    "euro_2": {"label": "2 euro coins", "d": 25.75, "t": 2.20, "g": 8.50},
    "m8_fender_washer": {"label": "M8 fender washers (DIN 9021, 24 x 2 mm)", "d": 24.0, "t": 2.0, "g": 6.2},
    "m10_washer": {"label": "M10 washers (DIN 125, 20 x 2 mm)", "d": 20.0, "t": 2.0, "g": 3.6},
    "m8_washer": {"label": "M8 washers (DIN 125, 16 x 1.6 mm)", "d": 16.0, "t": 1.6, "g": 1.8},
}
# The item the pocket is sized around (dense, and in every US pocket).
DESIGN_BALLAST_ITEM = "us_quarter"
BALLAST_ITEM_CLEARANCE = 0.3


def _clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, value))


@dataclass(frozen=True)
class StandParams:
    tilt_deg: float = 15.0
    clearance: float = 0.4
    wall: float = 3.0
    base_thickness: float = 4.0
    lip_height: float = 3.0
    backrest_height: float | None = None
    side_margin: float = 4.0
    plug_overmold: tuple[float, float] = (12.5, 7.0)
    plug_length: float = 22.0
    cable_d: float = 4.5
    edge_fillet: float = 1.0
    # Ballast plinth in front of the device: a grid of 26.2 mm cells (fits a
    # 2 euro coin, US quarter or M8/M10 washers lying flat) open to the
    # underside, closed by press-fit/glue-in lids flush with the bottom.
    ballast: bool = True
    ballast_cell: float = 26.2
    ballast_height: float = 9.4  # 5 quarters, 4 x 2 euro, 4 x 2 mm washers
    ballast_rows: int = 0  # 0 = sized automatically
    ballast_cols: int = 0
    back_extension: float | None = None  # None = sized automatically
    lid_thickness: float = 2.0
    lid_fit: float = 0.1  # lid outline is this much smaller per side
    ballast_roof: float = 1.6
    ballast_rim: float = 1.6
    ballast_ledge: float = 1.0
    ballast_rib: float = 3.2
    # Recesses for adhesive silicone bump-on feet (10 mm dia, ~2.5 mm tall).
    feet: bool = True
    foot_diameter: float = 10.0
    foot_height: float = 2.5
    foot_recess_depth: float = 0.6
    foot_inset: float = 7.7


@dataclass(frozen=True)
class StandPose:
    device_location: Any
    plug_location: Any | None
    tilt_deg: float
    origin: tuple[float, float, float]
    base_width: float
    base_depth: float
    base_thickness: float
    base_x_range: tuple[float, float]
    support_x_range: tuple[float, float]
    usb_face: str | None
    lip_height: float
    print_orientation: str
    caveats: tuple[str, ...] = field(default_factory=tuple)
    # Desk footprint of the base in y (the screen faces -y; the device's
    # front-bottom edge sits at y = 12). Defaults to (0, base_depth).
    base_y_range: tuple[float, float] | None = None
    ballast: "BallastLayout | None" = None
    lid: Any | None = None  # one ballast lid, in its print orientation
    upright_volume_mm3: float | None = None


@dataclass(frozen=True)
class BallastLayout:
    """Ballast plinth, lids and feet of a desk stand (mm, stand frame)."""

    rows: int
    cols: int
    cell: float
    height: float
    width: float
    y_front: float
    y_back: float
    block_height: float
    lid_thickness: float
    ledge: float
    rim: float
    rib: float
    cavity_x: tuple[float, float]
    row_y: tuple[tuple[float, float], ...]
    feet: tuple[tuple[float, float], ...]
    feet_on_lid: tuple[bool, ...]
    foot_diameter: float
    foot_recess_depth: float
    foot_protrusion: float

    @property
    def cavity_volume_mm3(self) -> float:
        return (self.cavity_x[1] - self.cavity_x[0]) * self.cell * self.height * self.rows

    @property
    def centroid_xy(self) -> tuple[float, float]:
        ys = [(a + b) / 2 for a, b in self.row_y]
        return ((self.cavity_x[0] + self.cavity_x[1]) / 2, sum(ys) / len(ys))

    def ballast_z(self, fill_fraction: float) -> float:
        """Height of the ballast COM above the stand's underside (rests on the lid)."""

        return self.lid_thickness + max(0.0, min(1.0, fill_fraction)) * self.height / 2

    def capacity(self, item: str = DESIGN_BALLAST_ITEM) -> dict[str, Any]:
        spec = BALLAST_ITEMS[item]
        pitch = spec["d"] + BALLAST_ITEM_CLEARANCE
        along = int((self.cavity_x[1] - self.cavity_x[0]) // pitch)
        across = int(self.cell // pitch)
        per_stack = int((self.height - 0.2) // spec["t"])
        count = along * across * self.rows * per_stack
        return {
            "item": item,
            "label": spec["label"],
            "stacks": along * across * self.rows,
            "per_stack": per_stack,
            "count": count,
            "mass_g": round(count * spec["g"], 1),
            "unit_g": spec["g"],
        }

    def to_dict(self) -> dict[str, Any]:
        return {
            "rows": self.rows,
            "cols": self.cols,
            "cell_mm": self.cell,
            "pocket_height_mm": self.height,
            "pocket_mm": [
                round(self.cavity_x[1] - self.cavity_x[0], 3),
                round(self.cell, 3),
                round(self.height, 3),
            ],
            "pocket_count": self.rows,
            "pocket_volume_cm3": round(self.cavity_volume_mm3 / 1000.0, 2),
            "centroid_mm": [round(v, 3) for v in self.centroid_xy],
            "base_mm": [round(self.width, 3), round(self.y_back - self.y_front, 3)],
            "plinth_height_mm": round(self.block_height, 3),
            "lid_thickness_mm": self.lid_thickness,
            "lids": self.rows,
            "feet_xy_mm": [[round(x, 3), round(y, 3)] for x, y in self.feet],
            "foot_diameter_mm": self.foot_diameter,
            "foot_recess_depth_mm": self.foot_recess_depth,
            "foot_protrusion_mm": self.foot_protrusion,
        }


def params_from_dict(values: dict[str, Any] | None) -> StandParams:
    if values is None:
        return StandParams()
    allowed = set(StandParams.__dataclass_fields__)
    integers = {"ballast_rows", "ballast_cols"}
    booleans = {"ballast", "feet"}
    clean: dict[str, Any] = {}
    for key, value in values.items():
        if key not in allowed:
            continue
        if key == "plug_overmold" and isinstance(value, (list, tuple)) and len(value) == 2:
            clean[key] = (float(value[0]), float(value[1]))
        elif key in booleans:
            clean[key] = bool(value)
        elif key in integers:
            clean[key] = int(value)
        elif key != "plug_overmold":
            clean[key] = float(value) if isinstance(value, int | float) else value
    return StandParams(**clean)


def params_to_dict(params: StandParams) -> dict[str, Any]:
    data = asdict(params)
    data["plug_overmold"] = list(params.plug_overmold)
    if data["backrest_height"] is None:
        data.pop("backrest_height")
    if data["back_extension"] is None:
        data.pop("back_extension")
    return data


def _loc(pose: StandPose) -> Any:
    bd = import_build123d()
    return bd.Location(pose.origin, (-pose.tilt_deg, 0, 0))


def world_point(pose: StandPose, x: float, y: float, z: float) -> tuple[float, float, float]:
    theta = math.radians(pose.tilt_deg)
    return (
        pose.origin[0] + x,
        pose.origin[1] + y * math.cos(theta) + z * math.sin(theta),
        pose.origin[2] + z * math.cos(theta) - y * math.sin(theta),
    )


def _box_local(
    pose: StandPose,
    width: float,
    depth: float,
    height: float,
    center: tuple[float, float, float],
) -> Any:
    bd = import_build123d()
    return bd.Box(width, depth, height).moved(bd.Pos(*center)).moved(_loc(pose))


def _box_world(
    width: float,
    depth: float,
    height: float,
    center: tuple[float, float, float],
) -> Any:
    bd = import_build123d()
    return bd.Box(width, depth, height).moved(bd.Pos(*center))


def _local_profile_point(pose: StandPose, y: float, z: float) -> tuple[float, float]:
    point = world_point(pose, 0.0, y, z)
    return (point[1], point[2])


def _local_profile_rect(
    pose: StandPose,
    y0: float,
    y1: float,
    z0: float,
    z1: float,
) -> list[tuple[float, float]]:
    return [
        _local_profile_point(pose, y0, z0),
        _local_profile_point(pose, y1, z0),
        _local_profile_point(pose, y1, z1),
        _local_profile_point(pose, y0, z1),
    ]


def _bar_profile(
    start: tuple[float, float],
    end: tuple[float, float],
    thickness: float,
) -> list[tuple[float, float]]:
    dy = end[0] - start[0]
    dz = end[1] - start[1]
    length = math.hypot(dy, dz)
    if length <= 1e-6:
        return [start, end, end, start]
    ny = -dz / length * thickness / 2
    nz = dy / length * thickness / 2
    return [
        (start[0] + ny, start[1] + nz),
        (end[0] + ny, end[1] + nz),
        (end[0] - ny, end[1] - nz),
        (start[0] - ny, start[1] - nz),
    ]


def _extruded_profile(
    polygons: list[list[tuple[float, float]]],
    width: float,
    center_x: float,
) -> Any:
    bd = import_build123d()
    with bd.BuildSketch(bd.Plane.YZ) as sketch:
        for polygon in polygons:
            clean = []
            for point in polygon:
                if not clean or math.dist(clean[-1], point) > 1e-6:
                    clean.append(point)
            if len(clean) >= 3:
                bd.Polygon(*clean)
    part = bd.extrude(sketch.sketch, amount=width / 2, both=True, dir=(1, 0, 0))
    if abs(center_x) > 1e-6:
        part = part.moved(bd.Pos(center_x, 0, 0))
    return part


def _safe_fillet_profile_edges(part: Any, radius: float) -> Any:
    bd = import_build123d()
    for candidate in (radius, 1.0, 0.6):
        try:
            return bd.fillet(part.edges().filter_by(bd.Axis.X), radius=candidate)
        except Exception:
            continue
    return part


def _part_volume(shape: Any) -> float:
    return float(getattr(shape, "volume", 0.0) or 0.0)


def _intersection_volume(a: Any, b: Any) -> float:
    try:
        return _part_volume(a & b)
    except Exception:
        return 0.0


def _single_valid_solid(part: Any) -> bool:
    try:
        return bool(part.is_valid) and len(part.solids()) == 1
    except Exception:
        return False


def _device_proxy(dims: DeviceDims, pose: StandPose, grow: float = 0.0) -> Any:
    bd = import_build123d()
    w = float(dims.w or 0) + 2 * grow
    h = float(dims.h or 0)
    t = float(dims.t or 0) + 2 * grow
    if dims.shape == "round":
        proxy = (
            bd.Cylinder(radius=w / 2, height=t)
            .moved(bd.Rot(90, 0, 0))
            .moved(bd.Pos(0, float(dims.t or 0) / 2, h / 2))
        )
    else:
        proxy = bd.Box(w, t, h).moved(bd.Pos(0, float(dims.t or 0) / 2, h / 2))
    return proxy.moved(_loc(pose))


def plug_proxy(dims: DeviceDims, pose: StandPose, params: StandParams | None = None) -> Any | None:
    params = params or StandParams()
    face = pose.usb_face
    if face is None:
        return None
    bd = import_build123d()
    w, thick = params.plug_overmold
    length = params.plug_length
    device_t = float(dims.t or 0)
    device_w = float(dims.w or 0)
    device_h = float(dims.h or 0)
    if face == "bottom":
        proxy = bd.Box(w, thick, length).moved(bd.Pos(0, device_t / 2, -length / 2))
    elif face == "right":
        proxy = bd.Box(length, thick, w).moved(
            bd.Pos(device_w / 2 + length / 2, device_t / 2, device_h * 0.5)
        )
    elif face == "left":
        proxy = bd.Box(length, thick, w).moved(
            bd.Pos(-device_w / 2 - length / 2, device_t / 2, device_h * 0.5)
        )
    else:
        return None
    return proxy.moved(_loc(pose))


def _make_pose(dims: DeviceDims, params: StandParams, backrest_h: float) -> StandPose:
    bd = import_build123d()
    w = float(dims.w or 0)
    h = float(dims.h or 0)
    t = float(dims.t or 0)
    theta = math.radians(params.tilt_deg)
    usb_face = dims.usb_faces[0] if dims.usb_faces else None
    side_margin = max(params.side_margin, params.wall)
    if dims.shape == "round":
        # A narrow yoke keeps the round product visible from the front while
        # still leaving enough material under the ±30° cradle probes.
        support_width = max(0.64 * w, 36.0)
        support_min_x = -support_width / 2
        support_max_x = support_width / 2
    else:
        support_min_x = -w / 2 - side_margin
        support_max_x = w / 2 + side_margin
        if usb_face == "right":
            support_max_x = w / 2 - 3.0
        elif usb_face == "left":
            support_min_x = -w / 2 + 3.0
        support_width = support_max_x - support_min_x
    support_center_x = (support_min_x + support_max_x) / 2
    if support_width <= params.wall * 2:
        support_min_x = -w / 2
        support_max_x = w / 2
        support_center_x = 0
        support_width = w

    device_y = 12.0
    if usb_face == "bottom":
        plug_thickness = params.plug_overmold[1]
        device_z = (
            params.base_thickness
            + params.plug_length * math.cos(theta)
            + 2.0
            + (t / 2 + plug_thickness / 2) * math.sin(theta)
        )
    else:
        shelf_thick = max(params.wall, 3.0)
        device_z = (
            params.base_thickness
            + shelf_thick * math.cos(theta)
            + (t + params.clearance) * math.sin(theta)
            + 0.5
        )
    backrest_outer_y = t + params.clearance + 4.0
    profile_top_y = device_y + backrest_outer_y * math.cos(theta) + backrest_h * math.sin(theta)
    base_depth = max(t + 30.0, profile_top_y + 2.0)
    base_width = support_width

    pose = StandPose(
        device_location=bd.Location((0, device_y, device_z), (-params.tilt_deg, 0, 0)),
        plug_location=None,
        tilt_deg=params.tilt_deg,
        origin=(0.0, device_y, device_z),
        base_width=base_width,
        base_depth=base_depth,
        base_thickness=params.base_thickness,
        base_x_range=(support_min_x, support_max_x),
        support_x_range=(support_min_x, support_max_x),
        usb_face=usb_face,
        lip_height=params.lip_height,
        print_orientation="On its side, no supports",
        caveats=(),
    )
    return StandPose(
        **{
            **pose.__dict__,
            "plug_location": plug_proxy(dims, pose, params),
        }
    )


def desk_stand(dims: DeviceDims, params: StandParams | dict[str, Any] | None = None) -> tuple[Any, StandPose]:
    params = params_from_dict(params) if isinstance(params, dict) or params is None else params
    bd = import_build123d()
    w = float(dims.w or 0)
    h = float(dims.h or 0)
    t = float(dims.t or 0)
    backrest_h = params.backrest_height or _clamp(0.6 * h, 20.0, 70.0)
    usb_face = dims.usb_faces[0] if dims.usb_faces else None
    pose = _make_pose(dims, params, backrest_h)
    support_min_x, support_max_x = pose.support_x_range
    support_w = support_max_x - support_min_x
    support_cx = (support_min_x + support_max_x) / 2
    backrest_thick = 4.0
    shelf_thick = max(params.wall, 3.0)
    strut_thick = max(params.wall, 3.0)
    shelf_front_y = -params.clearance - params.wall
    shelf_back_y = t + params.clearance + backrest_thick
    polygons: list[list[tuple[float, float]]] = [
        [
            (0.0, 0.0),
            (pose.base_depth, 0.0),
            (pose.base_depth, params.base_thickness),
            (0.0, params.base_thickness),
        ],
        _local_profile_rect(pose, shelf_front_y, shelf_back_y, -shelf_thick, 0.0),
        _local_profile_rect(
            pose,
            -params.clearance - params.wall,
            -params.clearance,
            0.0,
            params.lip_height,
        ),
    ]

    backrest_center_y = t + params.clearance + backrest_thick / 2
    theta = math.radians(params.tilt_deg)
    backrest_start_z = (
        params.base_thickness
        - 0.8
        - pose.origin[2]
        + backrest_center_y * math.sin(theta)
    ) / math.cos(theta)
    backrest_start = _local_profile_point(pose, backrest_center_y, backrest_start_z)
    backrest_end = _local_profile_point(pose, backrest_center_y, backrest_h)
    polygons.append(_bar_profile(backrest_start, backrest_end, backrest_thick))

    cradle_height = 0.0
    if dims.shape == "round":
        cradle_height = 0.22 * w
        polygons.append(
            _local_profile_rect(
                pose,
                -params.clearance,
                t + params.clearance,
                0.0,
                cradle_height,
            )
        )

    if usb_face == "bottom":
        strut_top = _local_profile_point(pose, shelf_front_y, -shelf_thick)
        strut_foot_y = min(max(1.5, strut_top[0] - 8.0), max(2.0, pose.base_depth * 0.24))
        strut_bottom = (strut_foot_y, params.base_thickness - 0.8)
        polygons.append(_bar_profile(strut_bottom, strut_top, strut_thick))

    part = _extruded_profile(polygons, support_w, support_cx)
    part = _safe_fillet_profile_edges(part, 1.5)
    part = part - _device_proxy(dims, pose, grow=params.clearance)

    backrest_span = backrest_h - backrest_start_z
    if backrest_span > 30.0:
        frame = 6.0
        window_z0 = backrest_start_z + frame
        window_z1 = backrest_h - frame
        window_h = max(0.0, window_z1 - window_z0)
        window_w = max(0.0, support_w - frame * 2)
        if window_h > 8.0 and window_w > 8.0:
            window = _box_local(
                pose,
                window_w,
                backrest_thick + 2.0,
                window_h,
                (support_cx, backrest_center_y, window_z0 + window_h / 2),
            )
            try:
                radius = min(4.0, window_h / 3, window_w / 3)
                window = bd.fillet(window.edges().filter_by(bd.Axis.X), radius=radius)
            except Exception:
                pass
            part = part - window

    if usb_face == "bottom":
        slot_w = params.plug_overmold[0] + 2 * params.clearance
        slot_d = params.plug_overmold[1] + 2 * params.clearance
        if dims.shape == "round":
            # The centre opening is both the USB path and the visual reveal.
            # Two side rails carry the round device instead of a solid slab.
            slot_w = max(slot_w, support_w * 0.64)
            slot_d = max(slot_d, t + 2 * params.clearance + backrest_thick + 2.0)
        slot_h = shelf_thick + cradle_height + 2.0
        slot = _box_local(
            pose,
            slot_w,
            slot_d,
            slot_h,
            (0, t / 2, (cradle_height - shelf_thick) / 2),
        )
        part = part - slot

    upright_volume = _part_volume(part)
    layout: BallastLayout | None = None
    lid = None
    if params.ballast:
        layout = _size_ballast(dims, params, pose, part)
        part, lid = _add_ballast_base(part, params, layout)
        pose = StandPose(
            **{
                **pose.__dict__,
                "base_width": layout.width,
                "base_depth": layout.y_back - layout.y_front,
                "base_x_range": (-layout.width / 2, layout.width / 2),
                "base_y_range": (layout.y_front, layout.y_back),
                "ballast": layout,
                "lid": lid,
            }
        )

    caveats: list[str] = []
    if usb_face is None:
        caveats.append("USB position unknown - no cable cut-out.")
    elif usb_face == "bottom":
        caveats.append("Bottom USB-C clearance assumes a straight cable.")
    elif usb_face in {"left", "right"}:
        caveats.append(f"{usb_face.title()} USB-C edge is left open for a straight cable.")
    else:
        caveats.append(f"USB face '{usb_face}' has no generated cut-out.")
    caveats.append(
        f"Dimensions from a {dims.size_confidence} source"
        + (f" ({dims.source_url})." if dims.source_url else ".")
    )
    if layout is not None:
        caveats.append(
            "Ballast and feet are user-fitted: fill the pocket and fit the lid(s) and four "
            f"{layout.foot_diameter:g} mm adhesive silicone feet before use; without them the "
            "stand tips or slides under a light touch."
        )
    pose = StandPose(
        **{
            **pose.__dict__,
            "caveats": tuple(caveats),
            "upright_volume_mm3": upright_volume,
        }
    )
    return part, pose


# --------------------------------------------------------------------------
# Loads, static ballast model and the ballast plinth
# --------------------------------------------------------------------------


def press_point(dims: DeviceDims, pose: StandPose, inset_mm: float = 3.0) -> tuple[float, float, float]:
    """Front face of the screen, centred, ``inset_mm`` below its top edge."""

    return world_point(pose, 0.0, 0.0, float(dims.h or 0) - inset_mm)


def press_normal(pose: StandPose) -> tuple[float, float, float]:
    theta = math.radians(pose.tilt_deg)
    return (0.0, math.cos(theta), -math.sin(theta))


def plug_geometry(
    dims: DeviceDims, pose: StandPose, params: StandParams
) -> tuple[tuple[float, float, float] | None, tuple[float, float, float] | None]:
    """Plug end point and the horizontal direction the cable leaves the stand."""

    w = float(dims.w or 0)
    h = float(dims.h or 0)
    t = float(dims.t or 0)
    length = params.plug_length
    if pose.usb_face == "bottom":
        # The cable drops out of the slot and is routed behind the stand.
        return world_point(pose, 0.0, t / 2, -length), (0.0, 1.0, 0.0)
    if pose.usb_face == "right":
        return world_point(pose, w / 2 + length, t / 2, h / 2), (1.0, 0.0, 0.0)
    if pose.usb_face == "left":
        return world_point(pose, -w / 2 - length, t / 2, h / 2), (-1.0, 0.0, 0.0)
    return None, None


def stability_load_cases(
    dims: DeviceDims,
    pose: StandPose,
    params: StandParams,
    force_n: float,
    *,
    lift_mm: float = 0.0,
    press_inset_mm: float = 3.0,
) -> list[dict[str, Any]]:
    """The loads the stability verdicts are judged on, as force vectors at points.

    ``lift_mm`` raises every point (feet lift the stand off the desk).
    """

    px, py, pz = press_point(dims, pose, press_inset_mm)
    nx, ny, nz = press_normal(pose)
    cases = [
        {"name": "touch_press.horizontal_back", "force": (0.0, force_n, 0.0), "point": (px, py, pz + lift_mm)},
        {"name": "touch_press.normal", "force": (nx * force_n, ny * force_n, nz * force_n), "point": (px, py, pz + lift_mm)},
    ]
    plug, direction = plug_geometry(dims, pose, params)
    if plug is not None and direction is not None:
        cases.append(
            {
                "name": "cable_tug.cable_direction",
                "force": tuple(c * force_n for c in direction),
                "point": (plug[0], plug[1], plug[2] + lift_mm),
            }
        )
    return cases


def required_ballast_g(
    rest_mass_g: float,
    rest_com_xy: tuple[float, float],
    ballast_xy: tuple[float, float],
    support_xy: list[tuple[float, float]] | tuple[tuple[float, float], ...],
    cases: list[dict[str, Any]],
    friction: float,
) -> dict[str, Any]:
    """Static rigid-body ballast (g, at ``ballast_xy``) needed so no case tips or slides.

    tip:   F_h * z_load + F_z * d_load <= g * (m * d_com + m_b * d_ballast), moments
           about the support edge the horizontal load pushes toward (F_z < 0 is down);
    slide: F_h <= friction * (g * (m + m_b) - F_z).
    Ignores yaw (an off-centre load turning the stand), contact compliance and
    dynamics; MuJoCo checks those.
    """

    per_case: dict[str, dict[str, Any]] = {}
    worst = 0.0
    for case in cases:
        fx, fy, fz = case["force"]
        px, py, pz = case["point"]
        fh = math.hypot(fx, fy)
        tip = 0.0
        if fh > 1e-9:
            ux, uy = fx / fh, fy / fh
            edge = max(sx * ux + sy * uy for sx, sy in support_xy)
            d_rest = edge - (rest_com_xy[0] * ux + rest_com_xy[1] * uy)
            d_ballast = edge - (ballast_xy[0] * ux + ballast_xy[1] * uy)
            d_load = edge - (px * ux + py * uy)
            overturn = fh * pz + fz * d_load  # N*mm
            have = rest_mass_g / 1000.0 * G * d_rest
            if overturn > have:
                tip = math.inf if d_ballast <= 1e-6 else (overturn - have) / (G / 1000.0 * d_ballast)
        slide = max(0.0, (fh / friction + fz) / G * 1000.0 - rest_mass_g)
        need = max(tip, slide)
        per_case[case["name"]] = {
            "tip_g": round(tip, 1) if math.isfinite(tip) else None,
            "slide_g": round(slide, 1),
            "ballast_g": round(need, 1) if math.isfinite(need) else None,
        }
        worst = max(worst, need)
    return {"ballast_g": round(worst, 1) if math.isfinite(worst) else None, "cases": per_case}


def _ballast_layout(
    params: StandParams, pose: StandPose, rows: int, cols: int, back_extension: float
) -> BallastLayout:
    cell = params.ballast_cell
    inset = params.ballast_rim + params.ballast_ledge
    smin, smax = pose.support_x_range
    width = max(cols * cell + 2 * inset, 2 * max(abs(smin), abs(smax)))
    depth = rows * cell + (rows - 1) * params.ballast_rib + 2 * inset
    y_front = -depth
    y_back = pose.base_depth + back_extension
    row_y = []
    y0 = y_front + inset
    for _ in range(rows):
        row_y.append((y0, y0 + cell))
        y0 += cell + params.ballast_rib
    fi = params.foot_inset
    feet = (
        (-width / 2 + fi, y_front + fi),
        (width / 2 - fi, y_front + fi),
        (-width / 2 + fi, y_back - fi),
        (width / 2 - fi, y_back - fi),
    )
    return BallastLayout(
        rows=rows,
        cols=cols,
        cell=cell,
        height=params.ballast_height,
        width=width,
        y_front=y_front,
        y_back=y_back,
        block_height=params.lid_thickness + params.ballast_height + params.ballast_roof,
        lid_thickness=params.lid_thickness,
        ledge=params.ballast_ledge,
        rim=params.ballast_rim,
        rib=params.ballast_rib,
        cavity_x=(-width / 2 + inset, width / 2 - inset),
        row_y=tuple(row_y),
        feet=feet,
        feet_on_lid=(True, True, False, False),
        foot_diameter=params.foot_diameter,
        foot_recess_depth=params.foot_recess_depth,
        foot_protrusion=(params.foot_height - params.foot_recess_depth) if params.feet else 0.0,
    )


def _estimated_mass_items(
    upright: Any, dims: DeviceDims, pose: StandPose, params: StandParams, layout: BallastLayout
) -> list[tuple[float, float, float]]:
    """(g, x, y) of the printed parts and device, from boxes (no CAD booleans)."""

    rho = PLA_DENSITY_G_PER_CM3 * PRINT_FILL_FRACTION / 1000.0
    center = upright.center()
    items = [(_part_volume(upright) * rho, center.X, center.Y)]

    def box(w: float, d: float, h: float, cx: float, cy: float, sign: float = 1.0) -> None:
        items.append((sign * w * d * h * rho, cx, cy))

    bt = params.base_thickness
    box(layout.width, layout.y_back - layout.y_front, bt, 0.0, (layout.y_front + layout.y_back) / 2)
    smin, smax = pose.support_x_range
    box(smax - smin, pose.base_depth, bt, (smin + smax) / 2, pose.base_depth / 2, -1.0)
    box(layout.width, -layout.y_front, layout.block_height - bt, 0.0, layout.y_front / 2)
    cx0, cx1 = layout.cavity_x
    for a, b in layout.row_y:
        box(cx1 - cx0, b - a, layout.height, (cx0 + cx1) / 2, (a + b) / 2, -1.0)
    dev = device_center_world(dims, pose)
    items.append((device_mass_g(dims)[0], dev[0], dev[1]))
    return items


def _support_xy(layout: BallastLayout, feet: bool) -> tuple[tuple[float, float], ...]:
    if feet:
        return layout.feet
    w = layout.width / 2
    return ((-w, layout.y_front), (w, layout.y_front), (-w, layout.y_back), (w, layout.y_back))


def _size_ballast(dims: DeviceDims, params: StandParams, pose: StandPose, upright: Any) -> BallastLayout:
    """Pick the smallest base whose pocket holds the ballast the static model needs.

    Candidates: 1-2 rows x 1-4 columns of cells and a 0-60 mm extension of the
    base behind the backrest. Feasible = the ballast needed for
    STABILITY_TARGET_N x SIZING_MARGIN fits in 95 % of the pocket filled with
    the design item (US quarters). Smallest footprint wins, then least ballast.
    If nothing is feasible, the candidate with the smallest shortfall is used
    and the stability verdict reports the failure.
    """

    rows_opts = [params.ballast_rows] if params.ballast_rows else [1, 2]
    cols_opts = [params.ballast_cols] if params.ballast_cols else [1, 2, 3, 4]
    back_opts = [params.back_extension] if params.back_extension is not None else list(range(0, 65, 5))
    friction = SILICONE_FEET_FRICTION if params.feet else 0.35
    best: tuple[tuple[Any, ...], BallastLayout] | None = None
    for rows in rows_opts:
        for cols in cols_opts:
            for back in back_opts:
                layout = _ballast_layout(params, pose, rows, cols, float(back))
                items = _estimated_mass_items(upright, dims, pose, params, layout)
                rest = sum(m for m, _, _ in items)
                com = (sum(m * x for m, x, _ in items) / rest, sum(m * y for m, _, y in items) / rest)
                cases = stability_load_cases(
                    dims, pose, params, STABILITY_TARGET_N * SIZING_MARGIN, lift_mm=layout.foot_protrusion
                )
                need = required_ballast_g(
                    rest, com, layout.centroid_xy, _support_xy(layout, params.feet), cases, friction
                )["ballast_g"]
                cap = layout.capacity()["mass_g"]
                need_value = math.inf if need is None else need
                area = layout.width * (layout.y_back - layout.y_front)
                if need_value <= 0.95 * cap:
                    key: tuple[Any, ...] = (0, round(area, 1), need_value)
                else:
                    key = (1, need_value - cap, area)
                if best is None or key < best[0]:
                    best = (key, layout)
    assert best is not None
    return best[1]


def _add_ballast_base(upright: Any, params: StandParams, layout: BallastLayout) -> tuple[Any, Any]:
    """Fuse the base/plinth to the upright, cut pockets and feet recesses; make the lid.

    Everything is a prism along X or a shallow recess, so the part still prints
    on its side without supports: each pocket end wall bridges one 26-28 mm row.
    """

    bd = import_build123d()
    width = layout.width
    yf, yb = layout.y_front, layout.y_back
    bt = params.base_thickness
    bh = layout.block_height
    profile = [(yf, 0.0), (yb, 0.0), (yb, bt), (0.0, bt), (0.0, bh), (yf, bh)]
    base = _extruded_profile([profile], width, 0.0)
    # Vertical corners get a 45 deg chamfer, not a fillet: printed on its side
    # they meet the bed, where a round would overhang. Edges along X (the print's
    # vertical axis) can be rounded freely.
    for axis, op, size in ((bd.Axis.Z, bd.chamfer, 3.0), (bd.Axis.X, bd.fillet, 1.0)):
        try:
            edges = base.edges().filter_by(axis)
            candidate = op(edges, length=size) if op is bd.chamfer else op(edges, radius=size)
            if candidate.is_valid:
                base = candidate
        except Exception:
            pass
    part = upright + base

    cx0, cx1 = layout.cavity_x
    cx = (cx0 + cx1) / 2
    length = cx1 - cx0
    lid_t = layout.lid_thickness
    eps = 0.01
    for a, b in layout.row_y:
        cy = (a + b) / 2
        recess = _box_world(length + 2 * layout.ledge, (b - a) + 2 * layout.ledge, lid_t + eps, (cx, cy, (lid_t - eps) / 2))
        cavity = _box_world(length, b - a, layout.height + eps, (cx, cy, lid_t + layout.height / 2 - eps / 2))
        part = part - recess - cavity

    recess_r = (layout.foot_diameter + 0.6) / 2
    depth = layout.foot_recess_depth
    if params.feet:
        for (fx, fy), on_lid in zip(layout.feet, layout.feet_on_lid):
            if on_lid:
                continue
            part = part - bd.Cylinder(recess_r, depth + eps).moved(bd.Pos(fx, fy, (depth - eps) / 2))

    # One lid per row, all identical; printed flat, desk-facing side down.
    lid_w = length + 2 * layout.ledge - 2 * params.lid_fit
    a, b = layout.row_y[0]
    lid_d = (b - a) + 2 * layout.ledge - 2 * params.lid_fit
    lid = bd.Box(lid_w, lid_d, lid_t).moved(bd.Pos(0, 0, lid_t / 2))
    if params.feet:
        row_cy = (a + b) / 2
        for (fx, fy), on_lid in zip(layout.feet, layout.feet_on_lid):
            if on_lid:
                lid = lid - bd.Cylinder(recess_r, depth + eps).moved(bd.Pos(fx - cx, fy - row_cy, (depth - eps) / 2))
    return part, lid


def installed_lids(pose: StandPose) -> list[Any]:
    """The lid(s) moved into their recesses in the stand frame."""

    layout = pose.ballast
    if layout is None or pose.lid is None:
        return []
    bd = import_build123d()
    cx = (layout.cavity_x[0] + layout.cavity_x[1]) / 2
    return [pose.lid.moved(bd.Pos(cx, (a + b) / 2, 0)) for a, b in layout.row_y]


def installed_stand(part: Any, pose: StandPose) -> Any:
    """The printed stand with its lid(s) fitted (one solid, for mass and collisions)."""

    out = part
    for lid in installed_lids(pose):
        out = out + lid
    return out


def device_proxy(dims: DeviceDims, pose: StandPose, grow: float = 0.0) -> Any:
    return _device_proxy(dims, pose, grow)


def _rim_probe(dims: DeviceDims, pose: StandPose, angle_deg: float, offset: float, radius: float = 0.6) -> Any:
    bd = import_build123d()
    device_r = float(dims.w or 0) / 2
    theta = math.radians(angle_deg)
    outward_x = math.sin(theta)
    outward_z = -math.cos(theta)
    x = device_r * outward_x + offset * outward_x
    z = device_r + device_r * outward_z + offset * outward_z
    y = float(dims.t or 0) / 2
    return bd.Sphere(radius).moved(bd.Pos(x, y, z)).moved(_loc(pose))


def cradle_supports(part: Any, dims: DeviceDims, pose: StandPose, params: StandParams | None = None) -> bool | None:
    if dims.shape != "round":
        return None
    params = params or StandParams()
    offset = params.clearance + 0.15
    for angle in (-30.0, 30.0):
        if _intersection_volume(part, _rim_probe(dims, pose, angle, offset)) <= 0.001:
            return False
    return True


def buttons_clear(part: Any, dims: DeviceDims, pose: StandPose, params: StandParams | None = None) -> bool | None:
    if dims.shape != "round":
        return None
    params = params or StandParams()
    offset = params.clearance + 0.3
    return _intersection_volume(part, _rim_probe(dims, pose, 60.0, offset, radius=1.0)) < 0.001


def volume_ceiling_cm3(dims: DeviceDims) -> float | None:
    if dims.device_id in {"m5stack-stickc-plus2", "m5stack-sticks3"}:
        return 14.0
    if dims.device_id == "waveshare-esp32-c6-touch-amoled-1-8":
        return 14.0
    if dims.device_id == "waveshare-esp32-s3-touch-amoled-1-75c":
        return 24.0
    return None


def stand_checks(part: Any, dims: DeviceDims, pose: StandPose, params: StandParams | None = None) -> dict[str, bool | None]:
    params = params or StandParams()
    proxy = _device_proxy(dims, pose)
    grown_proxy = _device_proxy(dims, pose, grow=1.5)
    fits = _intersection_volume(part, proxy) < 1.0
    cradles = _intersection_volume(part, grown_proxy) > 0.0

    plug_clear: bool | None
    if pose.usb_face == "bottom":
        plug = plug_proxy(dims, pose, params)
        plug_clear = True if plug is None else _intersection_volume(part, plug) < 1.0
    elif pose.usb_face in {"left", "right"}:
        w = float(dims.w or 0)
        if pose.usb_face == "right":
            plug_clear = (w / 2 - pose.support_x_range[1]) >= 3.0 - 1e-6
        else:
            plug_clear = (pose.support_x_range[0] - (-w / 2)) >= 3.0 - 1e-6
    else:
        plug_clear = None

    h = float(dims.h or 0)
    front_height = max(0.1, h - pose.lip_height)
    front_region = _box_local(
        pose,
        float(dims.w or 0),
        12.0,
        front_height,
        (0, -params.clearance - 6.0, pose.lip_height + front_height / 2),
    )
    front_clear = _intersection_volume(part, front_region) < 1.0

    stable_margin = stability_margin_mm(part, dims, pose)
    ceiling = volume_ceiling_cm3(dims)
    # The ceiling bounds the cradle/upright; the ballast base is sized by the
    # stability model instead (its PLA is ~20 g, the ballast it holds ~100 g).
    upright_mm3 = pose.upright_volume_mm3 if pose.upright_volume_mm3 is not None else _part_volume(part)
    volume_ok = None if ceiling is None else (upright_mm3 / 1000.0) <= ceiling
    return {
        "device_fits": bool(fits and cradles),
        "plug_clear": plug_clear,
        "stable": stable_margin >= 5.0,
        "front_clear": bool(front_clear),
        "cradle_supports": cradle_supports(part, dims, pose, params),
        "buttons_clear": buttons_clear(part, dims, pose, params),
        "volume_ok": volume_ok,
        "valid_solid": _single_valid_solid(part),
    }


def device_volume_cm3(dims: DeviceDims) -> float:
    w = float(dims.w or 0)
    h = float(dims.h or 0)
    t = float(dims.t or 0)
    if dims.shape == "round":
        return math.pi * (w / 2) ** 2 * t / 1000.0
    return w * h * t / 1000.0


def device_mass_g(dims: DeviceDims) -> tuple[float, str]:
    """Device mass in grams and where it came from ("catalog" or "estimated")."""

    if dims.mass_g:
        return float(dims.mass_g), "catalog"
    return (
        round(device_volume_cm3(dims) * DEVICE_EFFECTIVE_DENSITY_G_PER_CM3, 1),
        "estimated",
    )


def stand_mass_g(part: Any) -> float:
    return (_part_volume(part) / 1000.0) * PLA_DENSITY_G_PER_CM3 * PRINT_FILL_FRACTION


def device_center_world(dims: DeviceDims, pose: StandPose) -> tuple[float, float, float]:
    """Device COM in the stand frame: the centre of the seated body, not its footprint."""

    return world_point(pose, 0, float(dims.t or 0) / 2, float(dims.h or 0) / 2)


def combined_com(
    part: Any,
    dims: DeviceDims,
    pose: StandPose,
    *,
    device_mass: float | None = None,
    stand_mass: float | None = None,
) -> tuple[tuple[float, float, float], float]:
    """Combined (stand + seated device) centre of mass in mm and total mass in g."""

    m_stand = stand_mass_g(part) if stand_mass is None else float(stand_mass)
    m_device = device_mass_g(dims)[0] if device_mass is None else float(device_mass)
    center = part.center()
    device_center = device_center_world(dims, pose)
    total = m_stand + m_device
    com = (
        (center.X * m_stand + device_center[0] * m_device) / total,
        (center.Y * m_stand + device_center[1] * m_device) / total,
        (center.Z * m_stand + device_center[2] * m_device) / total,
    )
    return com, total


def support_polygon(part: Any, z_tol: float = 0.05) -> list[tuple[float, float]]:
    """2D convex hull of the flat underside that rests on the desk (mm).

    Fillet roll-off on the bottom edges is excluded, so this is conservative by
    up to one fillet radius.
    """

    vertices, _ = part.tessellate(0.05)
    z_min = min(v.Z for v in vertices)
    pts = sorted({(round(v.X, 4), round(v.Y, 4)) for v in vertices if v.Z <= z_min + z_tol})
    if len(pts) < 3:
        return pts
    # Andrew's monotone chain.
    def cross(o: tuple[float, float], a: tuple[float, float], b: tuple[float, float]) -> float:
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower: list[tuple[float, float]] = []
    for pt in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], pt) <= 0:
            lower.pop()
        lower.append(pt)
    upper: list[tuple[float, float]] = []
    for pt in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], pt) <= 0:
            upper.pop()
        upper.append(pt)
    return lower[:-1] + upper[:-1]


# Horizontal directions in the stand frame. The screen faces -Y; +X is the
# viewer's right when looking at the screen.
TIP_DIRECTIONS: dict[str, tuple[float, float]] = {
    "forward": (0.0, -1.0),
    "backward": (0.0, 1.0),
    "left": (-1.0, 0.0),
    "right": (1.0, 0.0),
}


def static_tip_estimate(
    part: Any,
    dims: DeviceDims,
    pose: StandPose,
    *,
    device_mass: float | None = None,
    stand_mass: float | None = None,
) -> dict[str, Any]:
    """Rigid-body static tip angle per direction.

    tip angle = atan(horizontal distance from the COM to the support edge in that
    direction / COM height). This is the desk tilt at which the stand tips if it
    does not slide first; it ignores the device rocking inside the cradle.
    """

    com, total = combined_com(part, dims, pose, device_mass=device_mass, stand_mass=stand_mass)
    polygon = support_polygon(part)
    height = max(com[2], 1e-6)
    angles: dict[str, float] = {}
    distances: dict[str, float] = {}
    for name, (ux, uy) in TIP_DIRECTIONS.items():
        reach = max((px - com[0]) * ux + (py - com[1]) * uy for px, py in polygon)
        distances[name] = round(reach, 3)
        angles[name] = round(math.degrees(math.atan2(reach, height)), 2)
    weakest = min(angles, key=angles.get)
    return {
        "com_mm": [round(value, 3) for value in com],
        "com_height_mm": round(com[2], 3),
        "total_mass_g": round(total, 3),
        "edge_distance_mm": distances,
        "tip_angle_deg": angles,
        "min_tip_angle_deg": angles[weakest],
        "weakest_direction": weakest,
    }


def stability_margin_mm(
    part: Any,
    dims: DeviceDims,
    pose: StandPose,
    *,
    device_mass: float | None = None,
    stand_mass: float | None = None,
) -> float:
    """Smallest horizontal distance from the combined COM to the base edge (mm).

    Uses the catalog device mass when known (else a volume-based estimate,
    never a flat default) and the device COM at its seated centre. See
    ``static_tip_estimate`` for the COM-height-aware tip angle.
    """

    com, _ = combined_com(part, dims, pose, device_mass=device_mass, stand_mass=stand_mass)
    com_x, com_y = com[0], com[1]
    min_x, max_x = pose.base_x_range
    min_y, max_y = pose.base_y_range or (0.0, pose.base_depth)
    return min(
        com_x - min_x,
        max_x - com_x,
        com_y - min_y,
        max_y - com_y,
    )
