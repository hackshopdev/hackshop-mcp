"""MuJoCo stability verification for generated desk stands.

Builds a small scene -- a desk plane, the generated stand (with its ballast
lid(s) fitted) as convex collision pieces with CAD-derived mass properties,
and the seated device as a box (or cylinder for round devices) with its real or
estimated mass at its centre -- and runs four quasi-static tests:

1. static settle: the empty-handed stand must come to rest upright;
2. touch press: a force ramped 0 -> 5 N near the top edge of the screen,
   both into the screen (normal) and purely horizontal (backwards);
3. cable tug: a horizontal force ramped 0 -> 5 N at the USB-C plug, along the
   direction the cable leaves the stand (plus the other horizontal directions);
4. desk tilt: gravity rotated slowly in four directions until it tips or slides.

Two configurations: "bare" (as printed, pocket empty, bare PLA on the desk)
and "ballast_and_feet" (ballast mass in the base pocket, standing on four
silicone bump-on feet). ``evaluate_stand`` runs both and picks the ballast.

Failure is a rotation of the stand off the desk plane > 10 deg ("tip") or a
horizontal displacement of any footprint point > 3 mm ("slide"). Forces and
angles are reported at the onset of the failing motion (the last sample where
the stand was still at rest), not at the 10 deg / 3 mm crossing. Each ramp runs
twice: a fast pass to bracket the failure and a slow pass from half that load,
so the reported values sit within a few percent of the quasi-static threshold
(slightly high, never low, because of the finite ramp rate).

The tests are quasi-static: a brief finger tap transfers little impulse and may
only rock a stand that a sustained press or swipe of the same force tips over.

Modelling assumptions (also emitted in the result):
- the device is rigidly retained by the cradle (welded to the stand); the
  device lifting or rocking out of the cradle is NOT simulated;
- bare: PLA on a dry laminate/wood desk (friction 0.35); with feet: domed
  silicone bump-ons, friction 0.8 (assumed);
- ballast is one rigid mass on the lids, spread over the pocket;
- the cable's own weight and stiffness are ignored;
- the press/tug direction is fixed in the world while the stand moves.
"""

from __future__ import annotations

from dataclasses import dataclass
import json
import math
from pathlib import Path
from typing import Any, Iterable

import numpy as np

from . import import_build123d
from .dims import DeviceDims
from .stand import (
    BALLAST_ITEMS,
    DESIGN_BALLAST_ITEM,
    PLA_DENSITY_G_PER_CM3,
    PRINT_FILL_FRACTION,
    SILICONE_FEET_FRICTION,
    STABILITY_TARGET_N,
    TIP_DIRECTIONS,
    StandParams,
    StandPose,
    combined_com,
    desk_stand,
    device_center_world,
    device_mass_g,
    installed_stand,
    params_from_dict,
    plug_geometry,
    press_normal,
    press_point,
    required_ballast_g,
    stability_load_cases,
    stand_mass_g,
    static_tip_estimate,
    support_polygon,
    world_point,
)

TIP_DEG = 10.0
SLIDE_MM = 3.0
# Stand pieces whose lowest point is within this band of the underside get
# desk contacts (see build_stand_scene).
DESK_CONTACT_BAND_MM = 0.5
# "Still at rest" tolerances used to locate the onset of a failing motion.
# Contact compliance alone stays below ~0.01 deg / 0.02 mm at these loads.
ONSET_TILT_DEG = 0.05
ONSET_SLIDE_MM = 0.05

THRESHOLDS = {
    "touch_press_n": STABILITY_TARGET_N,
    "cable_tug_n": STABILITY_TARGET_N,
    "desk_tilt_deg": 10.0,
}


@dataclass(frozen=True)
class StabilityConfig:
    desk_friction: float = 0.35
    # Friction used to suppress sliding so the pure tip angle can be compared
    # with the static estimate.
    no_slip_friction: float = 3.0
    timestep: float = 0.001
    settle_s: float = 0.2
    ramp_max_n: float = 5.0
    ramp_s: float = 5.0
    tilt_max_deg: float = 60.0
    tilt_rate_deg_s: float = 20.0
    press_inset_mm: float = 3.0
    sample_every: int = 2
    # Two-phase ramps: a fast pass brackets the failure, then a slow pass from
    # half that load spends ``refine_s`` to re-find it.
    refine_s: float = 2.0
    # Adaptive convex decomposition on a voxelization: split until each piece
    # fills this fraction of its hull (or the depth / size limit).
    voxel_pitch_mm: float = 0.5
    hull_min_ratio: float = 0.9
    hull_max_depth: int = 9  # the ballast pockets need deeper splits than the old open stands
    hull_min_size_mm: float = 3.0


ASSUMPTIONS = {
    "thresholds": {
        "touch_press_n": "must not tip or slide below 1 N at the top of the screen "
        "(a deliberate press or swipe; light capacitive taps are ~0.3-1 N). Assumed target, "
        "not a standard. Lowered from 2 N on 2026-12-09: 2 N at ~80 mm on a device this size "
        "needs a stand + device of ~255 g even on silicone feet (slide limit F / (0.8 g)).",
        "cable_tug_n": "must not tip or slide below 1 N on the cable at the plug "
        "(a cable snagging or being nudged). Assumed target, not a standard.",
        "desk_tilt_deg": "must not tip or slide below a 10 deg desk tilt "
        "(margin for bumps and uneven surfaces). Assumed target, not a standard.",
    },
    "failure": f"tip = stand rotated > {TIP_DEG:g} deg off the desk; "
    f"slide = any footprint point moved > {SLIDE_MM:g} mm. Reported values are at "
    "the onset of the failing motion.",
    "desk": "bare printed PLA on a dry laminate/wood desk, Coulomb friction 0.35, no rubber feet.",
    "device": "rigid box (cylinder for round devices) at its seated pose with uniform mass; "
    "COM at the device centre. The device is assumed retained by the cradle (welded); "
    "it lifting out of the cradle is not simulated.",
    "stand": f"CAD volume x PLA {PLA_DENSITY_G_PER_CM3} g/cm^3 x {PRINT_FILL_FRACTION} "
    "effective print fill; inertia from the CAD solid.",
    "cable": "plug point at the end of a 22 mm USB-C overmold; cable weight and stiffness ignored; "
    "tug is horizontal, along the direction the cable leaves the stand.",
    "loading": "quasi-static ramps; a brief tap may only rock a stand that a sustained press of "
    "the same force tips.",
}


@dataclass
class StandScene:
    xml: str
    dims: DeviceDims
    pose: StandPose
    params: StandParams
    device_mass_g: float
    device_mass_source: str
    stand_mass_g: float
    footprint_mm: list[tuple[float, float]]
    press_point_mm: tuple[float, float, float]
    press_normal: tuple[float, float, float]
    plug_point_mm: tuple[float, float, float] | None
    cable_direction: tuple[float, float, float] | None
    collision_pieces: int
    desk_contact_pieces: int
    hull_volume_ratio: float
    voxel_volume_ratio: float
    friction: float
    ballast_g: float = 0.0
    ballast_com_mm: tuple[float, float, float] | None = None
    feet: bool = False
    feet_xy_mm: tuple[tuple[float, float], ...] = ()
    lift_mm: float = 0.0


# --------------------------------------------------------------------------
# Convex decomposition
# --------------------------------------------------------------------------


def _hull_volume(points: np.ndarray) -> float:
    from scipy.spatial import ConvexHull

    try:
        return float(ConvexHull(points).volume)
    except Exception:
        return 0.0


def _hull(points: np.ndarray) -> Any | None:
    from scipy.spatial import ConvexHull

    try:
        return ConvexHull(points)
    except Exception:
        return None


@dataclass
class Voxelization:
    """Solid occupancy on a regular grid (voxel edge ``pitch`` mm).

    Built by casting one vertical ray per (x, y) column through the tessellated
    solid and filling between entry/exit crossings, so the underside sits
    exactly on the grid's z origin and the desk contact is not quantised.
    """

    occ: np.ndarray  # bool [nx, ny, nz]
    origin: np.ndarray  # mm, corner of voxel (0, 0, 0)
    pitch: float

    @property
    def volume_mm3(self) -> float:
        return float(self.occ.sum()) * self.pitch**3


def voxelize(part: Any, pitch: float = 0.5) -> Voxelization:
    vertices, triangles = part.tessellate(0.02, 0.1)
    v = np.array([(p.X, p.Y, p.Z) for p in vertices], dtype=float)
    tri = v[np.array(triangles, dtype=int)]  # [m, 3, 3]
    lo = v.min(axis=0)
    hi = v.max(axis=0)
    n = np.maximum(np.ceil((hi - lo) / pitch - 1e-9).astype(int), 1)
    origin = lo.copy()
    # Columns are sampled at voxel centres, nudged off exact edges/vertices.
    xs = origin[0] + (np.arange(n[0]) + 0.5) * pitch + 1.3e-5
    ys = origin[1] + (np.arange(n[1]) + 0.5) * pitch + 0.7e-5
    crossings: list[list[float]] = [[] for _ in range(n[0] * n[1])]
    a, b, c = tri[:, 0, :2], tri[:, 1, :2], tri[:, 2, :2]
    det = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1])
    for k in np.nonzero(np.abs(det) > 1e-12)[0]:
        x0, x1 = tri[k, :, 0].min(), tri[k, :, 0].max()
        y0, y1 = tri[k, :, 1].min(), tri[k, :, 1].max()
        i0, i1 = np.searchsorted(xs, x0), np.searchsorted(xs, x1, side="right")
        j0, j1 = np.searchsorted(ys, y0), np.searchsorted(ys, y1, side="right")
        if i0 >= i1 or j0 >= j1:
            continue
        gx, gy = np.meshgrid(xs[i0:i1], ys[j0:j1], indexing="ij")
        l1 = ((b[k, 1] - c[k, 1]) * (gx - c[k, 0]) + (c[k, 0] - b[k, 0]) * (gy - c[k, 1])) / det[k]
        l2 = ((c[k, 1] - a[k, 1]) * (gx - c[k, 0]) + (a[k, 0] - c[k, 0]) * (gy - c[k, 1])) / det[k]
        l3 = 1.0 - l1 - l2
        inside = (l1 >= 0) & (l2 >= 0) & (l3 >= 0)
        if not inside.any():
            continue
        z = l1 * tri[k, 0, 2] + l2 * tri[k, 1, 2] + l3 * tri[k, 2, 2]
        ii, jj = np.nonzero(inside)
        for i, j, zz in zip(ii + i0, jj + j0, z[inside]):
            crossings[i * n[1] + j].append(float(zz))
    occ = np.zeros(tuple(n), dtype=bool)
    zc = origin[2] + (np.arange(n[2]) + 0.5) * pitch
    for index, zs in enumerate(crossings):
        if len(zs) < 2:
            continue
        zs.sort()
        i, j = divmod(index, n[1])
        for enter, leave in zip(zs[0::2], zs[1::2]):
            occ[i, j] |= (zc >= enter) & (zc <= leave)
    return Voxelization(occ=occ, origin=origin, pitch=pitch)


def _component_points(vox: Voxelization, mask: np.ndarray, offset: np.ndarray) -> np.ndarray:
    """Corner points (mm) of the boundary voxels of ``mask``."""

    from scipy import ndimage

    boundary = mask & ~ndimage.binary_erosion(mask)
    corners = np.zeros(tuple(np.array(mask.shape) + 1), dtype=bool)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                corners[
                    dx : dx + mask.shape[0], dy : dy + mask.shape[1], dz : dz + mask.shape[2]
                ] |= boundary
    idx = np.argwhere(corners) + offset
    return vox.origin + idx * vox.pitch


def convex_pieces(
    part: Any,
    *,
    min_ratio: float = 0.9,
    max_depth: int = 9,
    min_size_mm: float = 3.0,
    pitch: float = 0.5,
    voxels: Voxelization | None = None,
) -> list[np.ndarray]:
    """Approximate convex decomposition of a build123d solid.

    Voxelizes the solid, then recursively splits along the longest axis
    (kd-tree style) until every connected piece fills >= ``min_ratio`` of its
    convex hull. Returns hull vertices (mm) per piece; each becomes one MuJoCo
    mesh geom. Surfaces are accurate to about half a voxel (``pitch``/2 mm);
    the underside is exact.
    """

    from scipy import ndimage

    vox = voxels or voxelize(part, pitch)
    out: list[np.ndarray] = []
    stack: list[tuple[np.ndarray, np.ndarray, int]] = [(np.zeros(3, dtype=int), vox.occ, 0)]
    min_cells = max(1, int(round(min_size_mm / vox.pitch)))
    while stack:
        offset, region, depth = stack.pop()
        labels, count = ndimage.label(region)
        for label in range(1, count + 1):
            mask = labels == label
            nvox = int(mask.sum())
            if nvox < 2:
                continue
            nz = np.argwhere(mask)
            c_lo = nz.min(axis=0)
            c_hi = nz.max(axis=0) + 1
            mask = mask[c_lo[0] : c_hi[0], c_lo[1] : c_hi[1], c_lo[2] : c_hi[2]]
            origin = offset + c_lo
            points = _component_points(vox, mask, origin)
            hull = _hull(points)
            if hull is None:
                continue
            ratio = nvox * vox.pitch**3 / hull.volume
            extent = c_hi - c_lo
            axis = int(np.argmax(extent))
            if ratio >= min_ratio or depth >= max_depth or extent[axis] < 2 * min_cells:
                out.append(points[hull.vertices])
                continue
            mid = int(extent[axis] // 2)
            first = [slice(None)] * 3
            second = [slice(None)] * 3
            first[axis] = slice(0, mid)
            second[axis] = slice(mid, None)
            shift = np.zeros(3, dtype=int)
            shift[axis] = mid
            # Children only ever see this component's voxels.
            stack.append((origin, mask[tuple(first)], depth + 1))
            stack.append((origin + shift, mask[tuple(second)], depth + 1))
    return out


# --------------------------------------------------------------------------
# Scene construction
# --------------------------------------------------------------------------


def _fmt(values: Iterable[float]) -> str:
    return " ".join(f"{float(v):.9g}" for v in values)


def _device_local_to_stand(pose: StandPose, x: float, y: float, z: float) -> tuple[float, float, float]:
    return world_point(pose, x, y, z)


def _press_point(dims: DeviceDims, pose: StandPose, inset_mm: float) -> tuple[float, float, float]:
    return press_point(dims, pose, inset_mm)


def _plug_geometry(
    dims: DeviceDims, pose: StandPose, params: StandParams
) -> tuple[tuple[float, float, float] | None, tuple[float, float, float] | None]:
    return plug_geometry(dims, pose, params)


def build_stand_scene(
    dims: DeviceDims,
    *,
    part: Any | None = None,
    pose: StandPose | None = None,
    params: StandParams | dict[str, Any] | None = None,
    device_mass: float | None = None,
    friction: float | None = None,
    config: StabilityConfig | None = None,
    ballast_g: float = 0.0,
    feet: bool = False,
) -> StandScene:
    """Compile the desk + stand + device scene to MJCF (metres, kg).

    The stand is simulated as printed with its ballast lid(s) fitted. With
    ``ballast_g`` > 0 a rigid ballast mass sits on the lids at the pocket
    centroid; with ``feet`` the stand rests on four silicone bump-ons (spheres
    at the recesses, friction SILICONE_FEET_FRICTION) instead of its underside.
    """

    from .mjcf import Link, mass_properties

    config = config or StabilityConfig()
    params = params_from_dict(params) if isinstance(params, dict) or params is None else params
    if part is None or pose is None:
        part, pose = desk_stand(dims, params)
    layout = pose.ballast
    if (ballast_g > 0 or feet) and layout is None:
        raise ValueError("ballast/feet need a stand generated with params.ballast=True")
    part = installed_stand(part, pose)
    mu = config.desk_friction if friction is None else float(friction)

    if device_mass is None:
        m_device_g, mass_source = device_mass_g(dims)
    else:
        m_device_g, mass_source = float(device_mass), "override"
    m_stand_g = stand_mass_g(part)

    props = mass_properties(Link("stand", part, mass_kg=m_stand_g / 1000.0))
    inertia = props["inertia_kg_m2"]
    voxels = voxelize(part, config.voxel_pitch_mm)
    pieces = convex_pieces(
        part,
        min_ratio=config.hull_min_ratio,
        max_depth=config.hull_max_depth,
        min_size_mm=config.hull_min_size_mm,
        voxels=voxels,
    )
    hull_total = sum(_hull_volume(points) for points in pieces)
    hull_ratio = hull_total / float(part.volume) if part.volume else 0.0
    voxel_ratio = voxels.volume_mm3 / float(part.volume) if part.volume else 0.0

    w = float(dims.w or 0) / 1000
    h = float(dims.h or 0) / 1000
    t = float(dims.t or 0) / 1000
    m_dev = m_device_g / 1000.0
    center = device_center_world(dims, pose)
    theta = math.radians(pose.tilt_deg)
    # Device frame = stand frame rotated by -tilt about X (see stand.world_point).
    dev_quat = (math.cos(-theta / 2), math.sin(-theta / 2), 0.0, 0.0)
    if dims.shape == "round":
        r = w / 2
        ixx = izz = m_dev * (3 * r * r + t * t) / 12
        iyy = m_dev * r * r / 2
        device_geom = (
            f'<geom name="device" type="cylinder" size="{_fmt([r, t / 2])}" '
            f'quat="0.70710678 0.70710678 0 0" rgba="0.1 0.1 0.12 1" mass="0"/>'
        )
    else:
        ixx = m_dev * (t * t + h * h) / 12
        iyy = m_dev * (w * w + h * h) / 12
        izz = m_dev * (w * w + t * t) / 12
        device_geom = (
            f'<geom name="device" type="box" size="{_fmt([w / 2, t / 2, h / 2])}" '
            f'rgba="0.1 0.1 0.12 1" mass="0"/>'
        )

    assets = []
    geoms = []
    z_floor = float(np.min([points[:, 2].min() for points in pieces])) if pieces else 0.0
    desk_pieces = 0
    for index, points in enumerate(pieces):
        assets.append(f'<mesh name="stand_{index}" vertex="{_fmt((points / 1000.0).ravel())}"/>')
        # Every stand point lies above the stand's own footprint, so only the
        # pieces that reach the underside can touch the desk before the stand
        # has rotated 90 deg. The rest stay in the model (for rendering and a
        # future free-device cradle model) without desk contacts, which keeps
        # each step cheap.
        touches_desk = points[:, 2].min() <= z_floor + DESK_CONTACT_BAND_MM
        desk_pieces += int(touches_desk)
        contact = "" if touches_desk else ' contype="0" conaffinity="0"'
        geoms.append(
            f'<geom name="stand_{index}" type="mesh" mesh="stand_{index}" class="stand"{contact}/>'
        )

    extra = []
    ballast_com: tuple[float, float, float] | None = None
    if ballast_g > 0 and layout is not None:
        cap = layout.capacity()["mass_g"] or 1.0
        fill = min(1.0, ballast_g / cap)
        bx, by = layout.centroid_xy
        bz = layout.ballast_z(fill)
        ballast_com = (bx, by, bz)
        m_b = ballast_g / 1000.0
        lx = (layout.cavity_x[1] - layout.cavity_x[0]) / 1000
        ly = (layout.row_y[-1][1] - layout.row_y[0][0]) / 1000
        lz = max(fill * layout.height, 1.0) / 1000
        extra.append(
            f'<body name="ballast" pos="{_fmt([bx / 1000, by / 1000, bz / 1000])}">'
            f'<inertial pos="0 0 0" mass="{m_b:.9g}" diaginertia="'
            f'{_fmt([m_b * (ly * ly + lz * lz) / 12, m_b * (lx * lx + lz * lz) / 12, m_b * (lx * lx + ly * ly) / 12])}"/>'
            "</body>"
        )
    lift_mm = 0.0
    feet_xy: tuple[tuple[float, float], ...] = ()
    if feet and layout is not None:
        lift_mm = layout.foot_protrusion
        radius = layout.foot_diameter / 2
        feet_xy = tuple(layout.feet)
        for index, (fx, fy) in enumerate(layout.feet):
            # A domed bump-on: the contact stays under the foot centre (rolling
            # outward as the stand tips), which is conservative for a flat foot.
            geoms.append(
                f'<geom name="foot_{index}" type="sphere" size="{radius / 1000:.9g}" '
                f'pos="{_fmt([fx / 1000, fy / 1000, (radius - lift_mm) / 1000])}" '
                f'friction="{SILICONE_FEET_FRICTION:.6g} 0.005 0.0001" rgba="0.2 0.2 0.2 1" mass="0"/>'
            )

    lift = 0.0002 + lift_mm / 1000.0
    xml = f"""
<mujoco model="desk-stand-{dims.device_id}">
  <compiler angle="radian" inertiafromgeom="false"/>
  <option timestep="{config.timestep:.6g}" gravity="0 0 -9.81" cone="elliptic" impratio="10"
          integrator="implicitfast"/>
  <default>
    <geom condim="3" friction="{mu:.6g} 0.005 0.0001" solref="0.004 1" solimp="0.95 0.99 0.0005"/>
    <default class="stand"><geom rgba="0.9 0.9 0.9 1" mass="0"/></default>
  </default>
  <asset>
    {''.join(assets)}
  </asset>
  <worldbody>
    <geom name="desk" type="plane" size="1 1 0.01" rgba="0.55 0.45 0.35 1"/>
    <body name="stand" pos="0 0 {lift}">
      <freejoint name="stand_free"/>
      <inertial pos="{_fmt(props['com_m'])}" mass="{props['mass_kg']:.9g}"
                fullinertia="{_fmt([inertia[0][0], inertia[1][1], inertia[2][2], inertia[0][1], inertia[0][2], inertia[1][2]])}"/>
      {''.join(geoms)}
      <body name="device" pos="{_fmt([c / 1000 for c in center])}" quat="{_fmt(dev_quat)}">
        <inertial pos="0 0 0" mass="{m_dev:.9g}" diaginertia="{_fmt([ixx, iyy, izz])}"/>
        {device_geom}
      </body>
      {''.join(extra)}
    </body>
  </worldbody>
</mujoco>
"""
    plug_point, cable_dir = _plug_geometry(dims, pose, params)
    return StandScene(
        xml=xml,
        dims=dims,
        pose=pose,
        params=params,
        device_mass_g=float(m_device_g),
        device_mass_source=mass_source,
        stand_mass_g=float(m_stand_g),
        footprint_mm=support_polygon(part),
        press_point_mm=_press_point(dims, pose, config.press_inset_mm),
        press_normal=(0.0, math.cos(theta), -math.sin(theta)),
        plug_point_mm=plug_point,
        cable_direction=cable_dir,
        collision_pieces=len(pieces),
        desk_contact_pieces=desk_pieces,
        hull_volume_ratio=round(hull_ratio, 3),
        voxel_volume_ratio=round(voxel_ratio, 3),
        friction=mu,
        ballast_g=float(ballast_g),
        ballast_com_mm=ballast_com,
        feet=bool(feet and layout is not None),
        feet_xy_mm=feet_xy,
        lift_mm=lift_mm,
    )


# --------------------------------------------------------------------------
# Simulation helpers
# --------------------------------------------------------------------------


class _Sim:
    def __init__(self, scene: StandScene, config: StabilityConfig, friction: float | None = None):
        import mujoco

        self.mj = mujoco
        self.model = mujoco.MjModel.from_xml_string(scene.xml)
        if friction is not None:
            self.model.geom_friction[:, 0] = float(friction)
        self.data = mujoco.MjData(self.model)
        self.config = config
        self.body = self.model.body("stand").id
        mujoco.mj_forward(self.model, self.data)
        self.footprint_local = np.array(
            [(x / 1000, y / 1000, 0.0) for x, y in scene.footprint_mm], dtype=float
        )
        self.ref_xy: np.ndarray | None = None

    def body_point(self, local: np.ndarray) -> np.ndarray:
        return self.data.xpos[self.body] + self.data.xmat[self.body].reshape(3, 3) @ local

    def mark_reference(self) -> None:
        self.ref_xy = self._footprint_xy()

    def _footprint_xy(self) -> np.ndarray:
        rot = self.data.xmat[self.body].reshape(3, 3)
        return (self.footprint_local @ rot.T + self.data.xpos[self.body])[:, :2]

    def tilt_deg(self) -> float:
        # Angle between the stand's up axis and the desk normal (yaw excluded).
        z_axis_z = float(self.data.xmat[self.body][8])
        return math.degrees(math.acos(max(-1.0, min(1.0, z_axis_z))))

    def slide_mm(self) -> float:
        assert self.ref_xy is not None
        now = self._footprint_xy()
        return float(np.max(np.linalg.norm(now - self.ref_xy, axis=1)) * 1000)

    def speed(self) -> tuple[float, float]:
        qvel = self.data.qvel
        return float(np.linalg.norm(qvel[:3])), float(np.linalg.norm(qvel[3:6]))

    def apply_point_force(self, force: np.ndarray, local_point: np.ndarray) -> None:
        self.data.qfrc_applied[:] = 0
        point = self.body_point(local_point)
        self.mj.mj_applyFT(
            self.model, self.data, force, np.zeros(3), point, self.body, self.data.qfrc_applied
        )

    def step(self) -> None:
        self.mj.mj_step(self.model, self.data)

    def settle(self, seconds: float) -> dict[str, Any]:
        """Run unforced; settle time = when speed last dropped below 1 mm/s, 0.02 rad/s."""

        steps = int(round(seconds / self.model.opt.timestep))
        settled_at: float | None = None
        for _ in range(steps):
            self.step()
            v, w = self.speed()
            if v < 1e-3 and w < 0.02:
                if settled_at is None:
                    settled_at = float(self.data.time)
            else:
                settled_at = None
        return {"settle_time_s": None if settled_at is None else round(settled_at, 4)}


def _failure_mode(tilt: float, slide: float) -> str:
    return "tip" if tilt > TIP_DEG else "slide"


def _ramp_once(
    scene: StandScene,
    config: StabilityConfig,
    apply: Any,
    start: float,
    stop: float,
    rate: float,
    friction: float | None,
) -> dict[str, Any]:
    """Ramp a load from ``start`` to ``stop`` at ``rate`` units/s.

    ``apply(sim, value)`` sets the load. A non-zero ``start`` is reached with a
    smooth 0.3 s preload plus a 0.2 s hold. Returns the load at the onset of the
    failing motion (last sample at rest) and at the 10 deg / 3 mm crossing.
    """

    sim = _Sim(scene, config, friction)
    sim.settle(config.settle_s)
    sim.mark_reference()
    dt = sim.model.opt.timestep
    if start > 0:
        pre = int(round(0.3 / dt))
        for k in range(pre):
            frac = 0.5 - 0.5 * math.cos(math.pi * (k + 1) / pre)
            apply(sim, start * frac)
            sim.step()
        for _ in range(int(round(0.2 / dt))):
            apply(sim, start)
            sim.step()
    steps = int(math.ceil((stop - start) / rate / dt))
    last_rest = start
    max_tilt = max_slide = 0.0
    for k in range(steps + 1):
        value = min(stop, start + rate * k * dt)
        apply(sim, value)
        sim.step()
        if k % config.sample_every:
            continue
        tilt, slide = sim.tilt_deg(), sim.slide_mm()
        max_tilt, max_slide = max(max_tilt, tilt), max(max_slide, slide)
        if tilt < ONSET_TILT_DEG and slide < ONSET_SLIDE_MM:
            last_rest = value
        if tilt > TIP_DEG or slide > SLIDE_MM:
            return {
                "failed": True,
                "mode": _failure_mode(tilt, slide),
                "onset": last_rest,
                "at_threshold": value,
            }
    return {
        "failed": False,
        "mode": None,
        "onset": None,
        "at_threshold": None,
        "max_tilt_deg": round(max_tilt, 3),
        "max_slide_mm": round(max_slide, 3),
    }


def _quasi_static(
    scene: StandScene,
    config: StabilityConfig,
    apply: Any,
    stop: float,
    fast_rate: float,
    friction: float | None = None,
) -> dict[str, Any]:
    fast = _ramp_once(scene, config, apply, 0.0, stop, fast_rate, friction)
    if not fast["failed"]:
        return fast
    start = 0.5 * fast["onset"]
    end = min(stop, fast["at_threshold"] * 1.05 + 1e-6)
    slow_rate = max((end - start) / config.refine_s, fast_rate / 200)
    slow_stop = min(stop, fast["at_threshold"] * 1.5 + 1e-6)
    slow = _ramp_once(scene, config, apply, start, slow_stop, slow_rate, friction)
    if not slow["failed"]:
        # Only a dynamic (fast-ramp) failure; keep the conservative fast result.
        return {**fast, "refined": False}
    return {**slow, "refined": True, "fast_pass_onset": fast["onset"]}


def _force_test(
    scene: StandScene,
    point_mm: tuple[float, float, float],
    direction: tuple[float, float, float],
    config: StabilityConfig,
) -> dict[str, Any]:
    unit = np.array(direction, dtype=float)
    unit /= np.linalg.norm(unit)
    local = np.array(point_mm, dtype=float) / 1000.0

    def apply(sim: _Sim, value: float) -> None:
        sim.apply_point_force(unit * value, local)

    result = _quasi_static(scene, config, apply, config.ramp_max_n, config.ramp_max_n / config.ramp_s)
    out = {
        "failed": result["failed"],
        "mode": result["mode"],
        "fail_force_n": None if result["onset"] is None else round(result["onset"], 3),
        "force_at_threshold_n": None if result["at_threshold"] is None else round(result["at_threshold"], 3),
    }
    if not result["failed"]:
        out["max_tilt_deg"] = result["max_tilt_deg"]
        out["max_slide_mm"] = result["max_slide_mm"]
    return out


def _tilt_test(
    scene: StandScene,
    direction: tuple[float, float],
    config: StabilityConfig,
    friction: float | None = None,
) -> dict[str, Any]:
    ux, uy = direction
    g = 9.81

    def apply(sim: _Sim, value_deg: float) -> None:
        # The desk stays the z=0 plane; tilting it = rotating gravity, so the
        # stand's tilt is still measured against the desk normal.
        alpha = math.radians(value_deg)
        sim.model.opt.gravity[:] = (g * math.sin(alpha) * ux, g * math.sin(alpha) * uy, -g * math.cos(alpha))

    result = _quasi_static(scene, config, apply, config.tilt_max_deg, config.tilt_rate_deg_s, friction)
    out = {
        "failed": result["failed"],
        "mode": result["mode"],
        "fail_angle_deg": None if result["onset"] is None else round(result["onset"], 2),
        "angle_at_threshold_deg": None if result["at_threshold"] is None else round(result["at_threshold"], 2),
    }
    return out


def _min_failure(results: dict[str, dict[str, Any]], key: str) -> tuple[str | None, float | None, str | None]:
    worst_name, worst_value, worst_mode = None, None, None
    for name, item in results.items():
        value = item.get(key)
        if value is None:
            continue
        if worst_value is None or value < worst_value:
            worst_name, worst_value, worst_mode = name, value, item.get("mode")
    return worst_name, worst_value, worst_mode


G = 9.81
STABILITY_SCHEMA = "hackshop.stand-stability/1"
REPORT_SCHEMA = "hackshop.stand-stability-report/1"
# Recommended fill = static requirement x this, rounded up to whole coins...
FILL_MARGIN = 1.10
# ...then topped up a stack at a time until MuJoCo holds this multiple of the
# targets (press and cable-direction tug), or the pocket is full. Design margin
# only: the pass/fail verdict is still judged at the 1 N targets.
SIM_MARGIN = 1.10


def _ballast_xy(scene: StandScene) -> tuple[float, float]:
    layout = scene.pose.ballast
    if layout is not None:
        return layout.centroid_xy
    footprint = scene.footprint_mm
    return (
        sum(x for x, _ in footprint) / len(footprint),
        sum(y for _, y in footprint) / len(footprint),
    )


def _worst_case(result: dict[str, Any], prefix: str) -> dict[str, Any] | None:
    worst: dict[str, Any] | None = None
    for name, item in result["cases"].items():
        if not name.startswith(prefix):
            continue
        value = item["ballast_g"]
        if worst is None or value is None or (worst["ballast_g"] is not None and value > worst["ballast_g"]):
            worst = {**item, "case": name}
    return worst


def _remedies(scene: StandScene, static: dict[str, Any], config: StabilityConfig) -> dict[str, Any]:
    """Static ballast (g, at the pocket centroid) needed for each target, bare vs on feet.

    ``static`` is the rest-mass estimate (stand with lids + device, no ballast).
    """

    layout = scene.pose.ballast
    rest = static["total_mass_g"]
    com_xy = (static["com_mm"][0], static["com_mm"][1])
    ballast_xy = _ballast_xy(scene)
    lift = layout.foot_protrusion if layout is not None else 0.0
    feet_support = layout.feet if layout is not None else scene.footprint_mm
    variants = {
        "bare_pla": (
            stability_load_cases(scene.dims, scene.pose, scene.params, STABILITY_TARGET_N),
            scene.footprint_mm,
            config.desk_friction,
        ),
        "silicone_feet": (
            stability_load_cases(scene.dims, scene.pose, scene.params, STABILITY_TARGET_N, lift_mm=lift),
            feet_support,
            SILICONE_FEET_FRICTION,
        ),
    }
    out: dict[str, Any] = {
        "method": "static rigid-body estimate (not simulated): ballast at the pocket centroid needed "
        "so no target load tips or slides the stand; yaw and compliance ignored. Silicone-feet "
        f"case: friction {SILICONE_FEET_FRICTION:g}, support = the four feet.",
        "ballast_xy_mm": [round(v, 3) for v in ballast_xy],
        "touch_press": {"target_n": THRESHOLDS["touch_press_n"]},
    }
    if scene.plug_point_mm is not None:
        out["cable_tug"] = {"target_n": THRESHOLDS["cable_tug_n"]}
    for variant, (cases, support, friction) in variants.items():
        result = required_ballast_g(rest, com_xy, ballast_xy, support, cases, friction)
        out["touch_press"][variant] = _worst_case(result, "touch_press")
        if "cable_tug" in out:
            out["cable_tug"][variant] = _worst_case(result, "cable_tug")
    return out


def _fitted_static(scene: StandScene, rest: dict[str, Any]) -> dict[str, Any]:
    """Tip angles with the ballast added and the stand standing on its feet."""

    mass = rest["total_mass_g"] + scene.ballast_g
    com = list(rest["com_mm"])
    if scene.ballast_g > 0 and scene.ballast_com_mm is not None:
        com = [
            (rest["com_mm"][i] * rest["total_mass_g"] + scene.ballast_com_mm[i] * scene.ballast_g) / mass
            for i in range(3)
        ]
    support = list(scene.feet_xy_mm) if scene.feet else list(scene.footprint_mm)
    height = com[2] + scene.lift_mm
    angles: dict[str, float] = {}
    distances: dict[str, float] = {}
    for name, (ux, uy) in TIP_DIRECTIONS.items():
        reach = max((px - com[0]) * ux + (py - com[1]) * uy for px, py in support)
        distances[name] = round(reach, 3)
        angles[name] = round(math.degrees(math.atan2(reach, height)), 2)
    weakest = min(angles, key=lambda key: angles[key])
    return {
        "com_mm": [round(v, 3) for v in com],
        "com_height_mm": round(height, 3),
        "total_mass_g": round(mass, 3),
        "edge_distance_mm": distances,
        "tip_angle_deg": angles,
        "min_tip_angle_deg": angles[weakest],
        "weakest_direction": weakest,
        "support": "feet (contact under each foot centre)" if scene.feet else "printed underside",
    }


def _verdict(value: float | None, threshold: float, tested_up_to: float) -> str:
    if value is None:
        return "pass" if tested_up_to >= threshold else "untested"
    return "pass" if value >= threshold else "fail"


# --------------------------------------------------------------------------
# Public API
# --------------------------------------------------------------------------


def verify_stability(
    dims: DeviceDims,
    *,
    params: StandParams | dict[str, Any] | None = None,
    device_mass: float | None = None,
    config: StabilityConfig | None = None,
    include_no_slip_tilt: bool = True,
    ballast_g: float = 0.0,
    feet: bool = False,
    part: Any | None = None,
    pose: StandPose | None = None,
) -> dict[str, Any]:
    """Run the four stability tests for the stand generated for ``dims``.

    Default configuration is "bare": as printed, lids fitted, pocket empty, on
    bare PLA. ``ballast_g`` / ``feet`` simulate the user-fitted ballast and
    silicone feet.
    """

    config = config or StabilityConfig()
    params = params_from_dict(params) if isinstance(params, dict) or params is None else params
    if part is None or pose is None:
        part, pose = desk_stand(dims, params)
    scene = build_stand_scene(
        dims,
        part=part,
        pose=pose,
        params=params,
        device_mass=device_mass,
        config=config,
        ballast_g=ballast_g,
        feet=feet,
    )
    fitted = scene.ballast_g > 0 or scene.feet

    # 1. Static settle.
    sim = _Sim(scene, config)
    sim.mark_reference()
    settle = sim.settle(1.0)
    settle_tilt, settle_slide = sim.tilt_deg(), sim.slide_mm()
    settle_result = {
        **settle,
        "final_tilt_deg": round(settle_tilt, 4),
        "final_slide_mm": round(settle_slide, 4),
        "upright": settle_tilt < 1.0 and settle_slide < 0.5,
    }

    # 2. Touch press near the top edge of the screen.
    press = {
        "normal": _force_test(scene, scene.press_point_mm, scene.press_normal, config),
        "horizontal_back": _force_test(scene, scene.press_point_mm, (0.0, 1.0, 0.0), config),
    }
    press_dir, press_force, press_mode = _min_failure(press, "fail_force_n")

    # 3. Cable tug at the plug.
    tug: dict[str, Any] | None = None
    tug_primary = tug_worst = None
    if scene.plug_point_mm is not None and scene.cable_direction is not None:
        directions = {
            "cable_direction": scene.cable_direction,
            "forward": (0.0, -1.0, 0.0),
            "backward": (0.0, 1.0, 0.0),
            "left": (-1.0, 0.0, 0.0),
            "right": (1.0, 0.0, 0.0),
        }
        runs: dict[str, dict[str, Any]] = {}
        for name, direction in directions.items():
            if name != "cable_direction" and tuple(direction) == tuple(scene.cable_direction):
                continue
            runs[name] = _force_test(scene, scene.plug_point_mm, direction, config)
        tug_primary = runs["cable_direction"]
        worst_name, worst_value, worst_mode = _min_failure(runs, "fail_force_n")
        tug_worst = {"direction": worst_name, "fail_force_n": worst_value, "mode": worst_mode}
        tug = {
            "plug_point_mm": [round(v, 3) for v in scene.plug_point_mm],
            "cable_direction": list(scene.cable_direction),
            "runs": runs,
            "worst_horizontal": tug_worst,
        }

    # 4. Desk tilt (realistic friction) and, for the cross-check, without sliding.
    tilt = {name: _tilt_test(scene, direction, config) for name, direction in TIP_DIRECTIONS.items()}
    tilt_dir, tilt_angle, tilt_mode = _min_failure(tilt, "fail_angle_deg")
    no_slip: dict[str, Any] | None = None
    if include_no_slip_tilt:
        no_slip = {
            name: _tilt_test(scene, direction, config, friction=config.no_slip_friction)
            for name, direction in TIP_DIRECTIONS.items()
        }

    installed = installed_stand(part, pose)
    rest_static = static_tip_estimate(
        installed, dims, pose, device_mass=scene.device_mass_g, stand_mass=scene.stand_mass_g
    )
    static = _fitted_static(scene, rest_static) if fitted else rest_static
    cross_check: dict[str, Any] | None = None
    if no_slip is not None:
        deltas = {}
        for name in TIP_DIRECTIONS:
            sim_angle = no_slip[name].get("fail_angle_deg")
            if sim_angle is not None:
                deltas[name] = round(sim_angle - static["tip_angle_deg"][name], 2)
        cross_check = {
            "mujoco_no_slip_tip_deg": {name: no_slip[name].get("fail_angle_deg") for name in TIP_DIRECTIONS},
            "static_tip_deg": static["tip_angle_deg"],
            "delta_deg": deltas,
            "max_abs_delta_deg": max((abs(v) for v in deltas.values()), default=None),
            "note": f"no-slip run uses friction {config.no_slip_friction:g} to isolate tipping"
            + ("; domed feet roll outward as the stand tips, so MuJoCo tips a little later" if scene.feet else ""),
        }

    verdicts = {
        "settle": "pass" if settle_result["upright"] else "fail",
        "touch_press": _verdict(press_force, THRESHOLDS["touch_press_n"], config.ramp_max_n),
        "cable_tug": None
        if tug_primary is None
        else _verdict(tug_primary.get("fail_force_n"), THRESHOLDS["cable_tug_n"], config.ramp_max_n),
        "desk_tilt": _verdict(tilt_angle, THRESHOLDS["desk_tilt_deg"], config.tilt_max_deg),
    }
    considered = [value for value in verdicts.values() if value is not None]
    overall = "pass" if all(value == "pass" for value in considered) else "fail"

    caveats = [
        "The device is modelled as welded into the cradle; it rocking or lifting out of the stand is not simulated.",
    ]
    if fitted:
        caveats.append(
            f"Ballast ({scene.ballast_g:g} g) is modelled as one rigid mass on the lids at the pocket "
            "centroid, and the feet as domed silicone bump-ons (friction "
            f"{SILICONE_FEET_FRICTION:g}, an assumed value for a dry desk)."
            if scene.feet
            else f"Ballast ({scene.ballast_g:g} g) is modelled as one rigid mass on the lids at the pocket centroid."
        )
    else:
        caveats.append(
            "No ballast and no feet: bare PLA on a desk, lids fitted, pocket empty. Ballast and "
            "feet change every number here."
        )
    if scene.device_mass_source == "estimated":
        caveats.append(
            f"Device mass is not in the catalog; estimated {scene.device_mass_g:g} g from its "
            "volume (1.1 g/cm^3). Tip/slide forces scale roughly with total weight."
        )
    if (
        tug_primary is not None
        and tug_worst is not None
        and tug_primary.get("fail_force_n")
        and tug_worst.get("fail_force_n") is not None
        and tug_worst["fail_force_n"] < 0.7 * tug_primary["fail_force_n"]
    ):
        caveats.append(
            f"A {tug_worst['direction']} tug on the cable fails at {tug_worst['fail_force_n']:g} N, "
            f"below the {tug_primary['fail_force_n']:g} N along the cable: an off-centre plug "
            "turns the stand about the vertical axis (counted as sliding)."
        )
    if dims.device_id in {"m5stack-stickc-plus2", "m5stack-sticks3"}:
        caveats.append(
            "This device has no touchscreen; the press test stands in for poking the upper front "
            "face. Its front button sits lower, where more force is needed to tip it."
        )

    assumptions = dict(ASSUMPTIONS)
    if scene.feet:
        assumptions["desk"] = (
            f"four adhesive silicone bump-on feet (friction {SILICONE_FEET_FRICTION:g}, assumed) on a dry desk; "
            f"bare PLA (friction {config.desk_friction:g}) only if the printed underside touches down."
        )
    if scene.ballast_g > 0:
        assumptions["ballast"] = (
            "rigid mass resting on the lid(s), spread evenly over the pocket; coins or washers that "
            "rattle loose are not modelled."
        )

    return {
        "schema": STABILITY_SCHEMA,
        "engine": _engine_label(),
        "device_id": dims.device_id,
        "configuration": {
            "name": "ballast_and_feet" if (scene.ballast_g > 0 and scene.feet) else ("fitted" if fitted else "bare"),
            "ballast_g": round(scene.ballast_g, 1),
            "feet": scene.feet,
            "feet_friction": SILICONE_FEET_FRICTION if scene.feet else None,
            "desk_friction": config.desk_friction,
        },
        "overall": overall,
        "verdicts": verdicts,
        "thresholds": dict(THRESHOLDS),
        "assumptions": assumptions,
        "caveats": caveats,
        "model": {
            "device_mass_g": round(scene.device_mass_g, 3),
            "device_mass_source": scene.device_mass_source,
            "stand_mass_g": round(scene.stand_mass_g, 3),
            "ballast_g": round(scene.ballast_g, 3),
            "ballast_com_mm": None
            if scene.ballast_com_mm is None
            else [round(v, 3) for v in scene.ballast_com_mm],
            "total_mass_g": static["total_mass_g"],
            "com_mm": static["com_mm"],
            "com_height_mm": static["com_height_mm"],
            "footprint_mm": [[round(x, 3), round(y, 3)] for x, y in scene.footprint_mm],
            "feet_xy_mm": [[round(x, 3), round(y, 3)] for x, y in scene.feet_xy_mm],
            "lift_mm": round(scene.lift_mm, 3),
            "desk_friction": config.desk_friction,
            "collision_pieces": scene.collision_pieces,
            "desk_contact_pieces": scene.desk_contact_pieces,
            "hull_volume_ratio": scene.hull_volume_ratio,
            "voxel_volume_ratio": scene.voxel_volume_ratio,
            "press_point_mm": [round(v, 3) for v in scene.press_point_mm],
            "timestep_s": config.timestep,
        },
        "settle": settle_result,
        "touch_press": {
            "ramp_n": [0.0, config.ramp_max_n],
            "ramp_s": config.ramp_s,
            "runs": press,
            "fail_force_n": press_force,
            "mode": press_mode,
            "direction": press_dir,
        },
        "cable_tug": None
        if tug is None
        else {
            **tug,
            "ramp_n": [0.0, config.ramp_max_n],
            "fail_force_n": tug_primary.get("fail_force_n") if tug_primary else None,
            "mode": tug_primary.get("mode") if tug_primary else None,
        },
        "desk_tilt": {
            "rate_deg_s": config.tilt_rate_deg_s,
            "max_deg": config.tilt_max_deg,
            "runs": tilt,
            "fail_angle_deg": tilt_angle,
            "mode": tilt_mode,
            "direction": tilt_dir,
            "no_slip_runs": no_slip,
        },
        "static_estimate": static,
        "remedies": _remedies(scene, rest_static, config),
        "cross_check": cross_check,
    }


def _min_held_force(result: dict[str, Any], config: StabilityConfig) -> float:
    """Smallest simulated failure force over the judged loads (press, cable-direction tug)."""

    forces = [result["touch_press"]["fail_force_n"]]
    if result.get("cable_tug") is not None:
        forces.append(result["cable_tug"]["fail_force_n"])
    return min(config.ramp_max_n if f is None else float(f) for f in forces)


def _fail_label(force: float | None, mode: str | None, ramp_max: float) -> str:
    if force is None:
        return f"held to {ramp_max:g} N"
    return f"{'tips' if mode == 'tip' else 'slides'} at {force:.2g} N"


def _short(result: dict[str, Any]) -> dict[str, Any]:
    tug = result.get("cable_tug")
    return {
        "overall": result["overall"],
        "verdicts": result["verdicts"],
        "total_mass_g": result["model"]["total_mass_g"],
        "touch_press_fail_n": result["touch_press"]["fail_force_n"],
        "touch_press_mode": result["touch_press"]["mode"],
        "cable_tug_fail_n": None if tug is None else tug["fail_force_n"],
        "cable_tug_mode": None if tug is None else tug["mode"],
        "cable_tug_worst_horizontal": None if tug is None else tug["worst_horizontal"],
        "desk_tilt_fail_deg": result["desk_tilt"]["fail_angle_deg"],
        "desk_tilt_mode": result["desk_tilt"]["mode"],
    }


def evaluate_stand(
    dims: DeviceDims,
    *,
    params: StandParams | dict[str, Any] | None = None,
    device_mass: float | None = None,
    config: StabilityConfig | None = None,
    part: Any | None = None,
    pose: StandPose | None = None,
) -> dict[str, Any]:
    """Bare and ballast+feet verdicts for one stand, plus the ballast to fit.

    The required ballast is the static estimate for the 1 N targets on silicone
    feet; the recommended fill rounds it up (x FILL_MARGIN) to whole US quarters
    within the pocket, and MuJoCo is run at that fill. If that fails and the
    pocket has room, it is re-run once with the pocket full. Verdicts are never
    adjusted after the fact: a fail is reported with its numbers.
    """

    config = config or StabilityConfig()
    params = params_from_dict(params) if isinstance(params, dict) or params is None else params
    if part is None or pose is None:
        part, pose = desk_stand(dims, params)
    layout = pose.ballast
    bare = verify_stability(dims, params=params, device_mass=device_mass, config=config, part=part, pose=pose)
    report: dict[str, Any] = {
        "schema": REPORT_SCHEMA,
        "engine": bare["engine"],
        "device_id": dims.device_id,
        "target": {
            "touch_press_n": THRESHOLDS["touch_press_n"],
            "cable_tug_n": THRESHOLDS["cable_tug_n"],
            "desk_tilt_deg": THRESHOLDS["desk_tilt_deg"],
            "configuration": "ballast in the base pocket + four silicone feet",
        },
        "bare": bare,
        "fitted": None,
    }
    if layout is None:
        report["summary"] = {
            "verdict": bare["overall"],
            "bare": _short(bare),
            "message": f"Stability (MuJoCo sim, bare stand): {bare['overall']}.",
        }
        return report

    remedies = bare["remedies"]
    needs = [remedies["touch_press"]["silicone_feet"]["ballast_g"]]
    if "cable_tug" in remedies:
        needs.append(remedies["cable_tug"]["silicone_feet"]["ballast_g"])
    required = None if any(n is None for n in needs) else max(needs)
    item = BALLAST_ITEMS[DESIGN_BALLAST_ITEM]
    capacity = layout.capacity(DESIGN_BALLAST_ITEM)
    per_stack = max(1, capacity["per_stack"])
    if required is None:
        count = capacity["count"]
    else:
        # Whole stacks: a full-height stack cannot rattle under the lid.
        count = math.ceil(required * FILL_MARGIN / item["g"] / per_stack) * per_stack
        count = max(per_stack, min(capacity["count"], count))
    attempts = []
    fitted = None
    while True:
        fill_g = round(count * item["g"], 2)
        fitted = verify_stability(
            dims,
            params=params,
            device_mass=device_mass,
            config=config,
            part=part,
            pose=pose,
            ballast_g=fill_g,
            feet=params.feet,
        )
        held = _min_held_force(fitted, config)
        attempts.append(
            {"ballast_g": fill_g, "count": count, "overall": fitted["overall"], "min_target_force_n": held}
        )
        margin_ok = held >= SIM_MARGIN * STABILITY_TARGET_N
        if (fitted["overall"] == "pass" and margin_ok) or count >= capacity["count"]:
            break
        count = min(capacity["count"], count + per_stack)
    report["fitted"] = fitted
    fill_g = round(count * item["g"], 1)

    alternatives = []
    for key, spec in BALLAST_ITEMS.items():
        cap = layout.capacity(key)
        needed = math.ceil(fill_g / spec["g"])
        alternatives.append(
            {
                "item": key,
                "label": spec["label"],
                "count_for_recommended": needed,
                "capacity_count": cap["count"],
                "capacity_g": cap["mass_g"],
                "fits": needed <= cap["count"],
            }
        )

    short_bare = _short(bare)
    short_fit = _short(fitted)
    verdict = fitted["overall"]
    stacks = capacity["stacks"]
    feet_label = f"four {layout.foot_diameter:g} mm silicone feet" if params.feet else "no feet"
    press_txt = _fail_label(short_fit["touch_press_fail_n"], short_fit["touch_press_mode"], config.ramp_max_n)
    parts = [f"1 N press at the top of the screen: {'pass' if fitted['verdicts']['touch_press'] == 'pass' else 'FAIL'} ({press_txt})"]
    if short_fit["cable_tug_fail_n"] is not None or fitted["verdicts"]["cable_tug"] is not None:
        tug_txt = _fail_label(short_fit["cable_tug_fail_n"], short_fit["cable_tug_mode"], config.ramp_max_n)
        parts.append(f"1 N cable tug: {'pass' if fitted['verdicts']['cable_tug'] == 'pass' else 'FAIL'} ({tug_txt})")
    bare_press = _fail_label(short_bare["touch_press_fail_n"], short_bare["touch_press_mode"], config.ramp_max_n)
    fill_txt = f"{count} US quarters in stacks of {per_stack}"
    if count >= capacity["count"]:
        fill_txt = f"fill the pocket: {fill_txt}"
    euro = next(a for a in alternatives if a["item"] == "euro_2")
    if euro["fits"]:
        fill_txt += f", or {euro['count_for_recommended']} two-euro coins"
    message = (
        f"Stability (MuJoCo sim): {'PASS' if verdict == 'pass' else 'FAIL'} with {fill_g:.0f} g of ballast "
        f"({fill_txt}) in the base pocket and {feet_label}. "
        + "; ".join(parts)
        + f". Without ballast and feet it {bare_press} at the screen."
    )
    worst = short_fit["cable_tug_worst_horizontal"]
    if (
        worst is not None
        and worst.get("fail_force_n") is not None
        and worst["fail_force_n"] < THRESHOLDS["cable_tug_n"]
    ):
        message += (
            f" A sideways tug on the cable ({worst['direction']}) still moves it at "
            f"{worst['fail_force_n']:.2g} N."
        )

    report["summary"] = {
        "verdict": verdict,
        "required_ballast_g": required,
        "required_ballast_basis": "static estimate on silicone feet for the 1 N targets (see bare.remedies)",
        "recommended_ballast_g": fill_g,
        "recommended_fill": {
            "item": DESIGN_BALLAST_ITEM,
            "label": item["label"],
            "count": count,
            "per_stack": capacity["per_stack"],
            "stacks": stacks,
        },
        "pocket_capacity_g": capacity["mass_g"],
        "ballast_alternatives": alternatives,
        "feet": {
            "count": 4 if params.feet else 0,
            "diameter_mm": layout.foot_diameter,
            "friction_assumed": SILICONE_FEET_FRICTION,
            "note": "adhesive silicone bump-ons, ~10 mm x 2.5 mm; two stick to the front lid's recesses",
        },
        "attempts": attempts,
        "bare": short_bare,
        "fitted": short_fit,
        "message": message,
    }
    return report


def _engine_label() -> str:
    import mujoco

    from hackshop_sim import __version__

    return f"hackshop_sim.cad.stability {__version__} / mujoco {mujoco.__version__}"


STABILITY_CAVEAT_PREFIX = "Stability (MuJoCo sim)"


def append_stability(fab: dict[str, Any], result: dict[str, Any]) -> dict[str, Any]:
    """Return a copy of fab.json metadata with a stability result attached.

    ``result`` is an ``evaluate_stand`` report (verdict = ballast + feet) or a
    single ``verify_stability`` result. The one-line verdict becomes the first
    caveat, which the Muse board page shows under the stand.
    """

    out = dict(fab)
    out["stability"] = result
    checks = dict(out.get("checks") or {})
    summary = result.get("summary")
    verdict = summary["verdict"] if summary else result.get("overall")
    checks["stability_sim"] = verdict == "pass"
    out["checks"] = checks
    if summary and summary.get("message"):
        caveats = [c for c in out.get("caveats") or [] if not str(c).startswith(STABILITY_CAVEAT_PREFIX)]
        out["caveats"] = [summary["message"], *caveats]
    return out


def write_fab_with_stability(
    fab_path: str | Path,
    result: dict[str, Any],
    out_path: str | Path,
) -> dict[str, Any]:
    """Read a fab.json, attach ``result`` and write it to ``out_path``.

    Refuses to write over the input so committed site/public/cad files are only
    ever changed deliberately (pass a copy's path for in-place updates).
    """

    src = Path(fab_path)
    dst = Path(out_path)
    if src.resolve() == dst.resolve():
        raise ValueError("out_path must differ from fab_path; write to a copy")
    fab = json.loads(src.read_text())
    merged = append_stability(fab, result)
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps(merged, indent=2, sort_keys=True) + "\n")
    return merged


__all__ = [
    "ASSUMPTIONS",
    "StabilityConfig",
    "StandScene",
    "THRESHOLDS",
    "append_stability",
    "build_stand_scene",
    "convex_pieces",
    "evaluate_stand",
    "verify_stability",
    "write_fab_with_stability",
]
