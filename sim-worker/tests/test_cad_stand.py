from pathlib import Path

import pytest

bd = pytest.importorskip("build123d")

from hackshop_sim.cad.dims import dims_for, load_catalog, printable_targets
from hackshop_sim.cad.stand import (
    BALLAST_ITEMS,
    StandParams,
    _intersection_volume,
    desk_stand,
    device_proxy,
    installed_lids,
    plug_proxy,
    stability_margin_mm,
    stand_checks,
    volume_ceiling_cm3,
)

ROOT = Path(__file__).resolve().parents[2]


def _desk_stand_dims():
    catalog = load_catalog(ROOT / "catalog.json")
    for entry, part in printable_targets(catalog):
        if part == "desk-stand":
            yield dims_for(entry["id"], catalog)


@pytest.mark.parametrize("dims", list(_desk_stand_dims()), ids=lambda d: d.device_id)
def test_desk_stand_device_fit_and_front_clearance(dims):
    part, pose = desk_stand(dims)
    checks = stand_checks(part, dims, pose)
    assert checks["valid_solid"] is True
    assert _intersection_volume(part, device_proxy(dims, pose)) < 1.0
    assert _intersection_volume(part, device_proxy(dims, pose, grow=1.5)) > 0
    assert checks["device_fits"] is True
    assert checks["front_clear"] is True
    assert checks["volume_ok"] is True


@pytest.mark.parametrize("dims", list(_desk_stand_dims()), ids=lambda d: d.device_id)
def test_desk_stand_usb_clearance(dims):
    params = StandParams()
    part, pose = desk_stand(dims, params)
    checks = stand_checks(part, dims, pose, params)
    if pose.usb_face == "bottom":
        plug = plug_proxy(dims, pose, params)
        assert plug is not None
        assert _intersection_volume(part, plug) < 1.0
        assert checks["plug_clear"] is True
    elif pose.usb_face == "right":
        assert float(dims.w) / 2 - pose.support_x_range[1] >= 3.0
        assert checks["plug_clear"] is True
    elif pose.usb_face == "left":
        assert pose.support_x_range[0] - (-float(dims.w) / 2) >= 3.0
        assert checks["plug_clear"] is True


@pytest.mark.parametrize("dims", list(_desk_stand_dims()), ids=lambda d: d.device_id)
def test_desk_stand_stability_margin(dims):
    part, pose = desk_stand(dims)
    assert stability_margin_mm(part, dims, pose) >= 5.0
    assert stand_checks(part, dims, pose)["stable"] is True


@pytest.mark.parametrize("dims", list(_desk_stand_dims()), ids=lambda d: d.device_id)
def test_desk_stand_volume_targets(dims):
    part, pose = desk_stand(dims)
    ceiling = volume_ceiling_cm3(dims)
    if ceiling is not None:
        # The ceiling bounds the cradle; the ballast base is sized by the stability model.
        assert pose.upright_volume_mm3 / 1000.0 <= ceiling
    # Base + plinth + cradle stays a small print (the ballast does the weighing).
    assert part.volume / 1000.0 <= 45.0
    assert pose.print_orientation == "On its side, no supports"


@pytest.mark.parametrize("dims", list(_desk_stand_dims()), ids=lambda d: d.device_id)
def test_ballast_pocket_lids_and_feet(dims):
    params = StandParams()
    part, pose = desk_stand(dims, params)
    layout = pose.ballast
    assert layout is not None and pose.lid is not None
    # The plinth sits in front of the device and below the screen (front_clear
    # above already covers the screen); the base reaches behind the backrest.
    assert layout.y_front < 0 < layout.y_back
    assert layout.block_height == pytest.approx(
        params.lid_thickness + params.ballast_height + params.ballast_roof
    )
    # Pocket holds >= 100 g of quarters; 5 quarters / 4 two-euro coins per stack.
    quarters = layout.capacity("us_quarter")
    assert quarters["per_stack"] == 5 and quarters["mass_g"] >= 100
    assert layout.capacity("euro_2")["per_stack"] == 4
    assert all(layout.capacity(key)["count"] > 0 for key in BALLAST_ITEMS)
    # Lids: press-fit, flush with the underside, clear of the printed part.
    lids = installed_lids(pose)
    assert len(lids) == layout.rows
    for lid in lids:
        bb = lid.bounding_box()
        assert bb.min.Z == pytest.approx(0.0, abs=1e-6)
        assert bb.max.Z == pytest.approx(params.lid_thickness, abs=1e-6)
        assert _intersection_volume(part, lid) < 0.01
    assert pose.lid.bounding_box().size.X == pytest.approx(
        (layout.cavity_x[1] - layout.cavity_x[0]) + 2 * layout.ledge - 2 * params.lid_fit
    )
    # Four foot recesses: the back two in the base, the front two in the lid.
    assert len(layout.feet) == 4 and layout.feet_on_lid == (True, True, False, False)
    r = (layout.foot_diameter + 0.6) / 2
    for (fx, fy), on_lid in zip(layout.feet, layout.feet_on_lid):
        probe = bd.Cylinder(r - 0.2, layout.foot_recess_depth - 0.1).moved(
            bd.Pos(fx, fy, (layout.foot_recess_depth - 0.1) / 2)
        )
        solid = lids[0] if on_lid else part
        assert _intersection_volume(solid, probe) < 0.01, (fx, fy)
        # ... and the recess is fully inside the solid it is cut into.
        bb = solid.bounding_box()
        assert bb.min.X + r <= fx <= bb.max.X - r and bb.min.Y + r <= fy <= bb.max.Y - r
    assert layout.foot_protrusion == pytest.approx(params.foot_height - params.foot_recess_depth)


@pytest.mark.parametrize("dims", list(_desk_stand_dims()), ids=lambda d: d.device_id)
def test_desk_stand_prints_on_its_side_without_supports(dims):
    """Printed with X vertical, every sloped face is <= 45 deg or a <= 0.6 mm recess,
    and every bridge (pocket end walls) spans one cell row."""

    params = StandParams()
    part, pose = desk_stand(dims, params)
    for face in part.faces():
        n = face.normal_at(face.center())
        nx = abs(n.X)
        if 1e-3 < nx < 0.999:
            shallow = face.bounding_box().size.Z <= params.foot_recess_depth + 0.01
            assert nx <= 0.7072 or shallow, (face.geom_type, nx)
    layout = pose.ballast
    assert layout.cell + 2 * layout.ledge <= 30.0
    lid_bb = pose.lid.bounding_box()
    assert lid_bb.size.Z == pytest.approx(params.lid_thickness)


def test_ballast_base_can_be_disabled():
    catalog = load_catalog(ROOT / "catalog.json")
    dims = dims_for("m5stack-sticks3", catalog)
    part, pose = desk_stand(dims, {"ballast": False})
    assert pose.ballast is None and pose.lid is None
    assert part.volume / 1000.0 <= volume_ceiling_cm3(dims)
    assert stand_checks(part, dims, pose)["volume_ok"] is True


def test_round_desk_stand_has_real_cradle_and_button_clearance():
    catalog = load_catalog(ROOT / "catalog.json")
    dims = dims_for("waveshare-esp32-s3-touch-amoled-1-75c", catalog)
    part, pose = desk_stand(dims)
    checks = stand_checks(part, dims, pose)
    assert checks["cradle_supports"] is True
    assert checks["buttons_clear"] is True
    # The Orb stand should read as an open yoke, not a solid pedestal hiding
    # the lower half of the purchased device (the ballast base sits below it).
    assert pose.upright_volume_mm3 / 1000.0 <= 15.6
