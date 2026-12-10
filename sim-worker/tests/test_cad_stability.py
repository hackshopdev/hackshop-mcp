"""MuJoCo desk-stand stability checks (hackshop_sim.cad.stability).

Every simulation here is deterministic (fixed timestep, no randomness) and
short: one full verify_stability() is ~3-4 s of CPU per device, each
individual rollout well under a second. evaluate_stand() (bare + ballast/feet,
~15 s per device) is computed once per device and shared by every test.
"""

from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
import shutil

import numpy as np
import pytest

pytest.importorskip("build123d")
pytest.importorskip("mujoco")

from hackshop_sim.cad import stability as S
from hackshop_sim.cad.dims import dims_for, load_catalog
from hackshop_sim.cad.stand import (
    combined_com,
    desk_stand,
    device_mass_g,
    stability_margin_mm,
    stand_mass_g,
    static_tip_estimate,
    support_polygon,
)

ROOT = Path(__file__).resolve().parents[2]
DEVICES = [
    "waveshare-esp32-s3-touch-amoled-1-75c",
    "m5stack-stickc-plus2",
    "m5stack-sticks3",
    "waveshare-esp32-c6-touch-amoled-1-8",
]
MU = S.StabilityConfig().desk_friction


@pytest.fixture(scope="module")
def catalog():
    return load_catalog(ROOT / "catalog.json")


@pytest.fixture(scope="module")
def reports(catalog):
    cache: dict[str, dict] = {}

    def get(device_id: str) -> dict:
        if device_id not in cache:
            cache[device_id] = S.evaluate_stand(dims_for(device_id, catalog))
        return cache[device_id]

    return get


@pytest.fixture(scope="module")
def results(reports):
    """Bare stand (as printed, lids fitted, pocket empty, no feet)."""

    return lambda device_id: reports(device_id)["bare"]


@pytest.fixture(scope="module")
def fitted(reports):
    """Ballast in the pocket + silicone feet, at the recommended fill."""

    return lambda device_id: reports(device_id)["fitted"]


@pytest.mark.parametrize("device_id", DEVICES)
def test_result_contract_and_honest_verdicts(results, device_id):
    r = results(device_id)
    assert r["schema"] == "hackshop.stand-stability/1"
    assert r["device_id"] == device_id
    assert set(r["verdicts"]) == {"settle", "touch_press", "cable_tug", "desk_tilt"}
    assert r["thresholds"] == {"touch_press_n": 1.0, "cable_tug_n": 1.0, "desk_tilt_deg": 10.0}
    assert r["configuration"]["name"] == "bare"
    assert "Assumed target" in r["assumptions"]["thresholds"]["touch_press_n"]
    # Settle: the empty stand comes to rest upright, quickly.
    assert r["settle"]["upright"] is True
    assert r["verdicts"]["settle"] == "pass"
    assert r["settle"]["settle_time_s"] is not None and r["settle"]["settle_time_s"] < 0.5
    # Verdicts follow the numbers, never the other way round.
    press = r["touch_press"]["fail_force_n"]
    assert (press is not None and press < 1.0) == (r["verdicts"]["touch_press"] == "fail")
    tug = r["cable_tug"]["fail_force_n"]
    assert (tug is not None and tug < 1.0) == (r["verdicts"]["cable_tug"] == "fail")
    tilt = r["desk_tilt"]["fail_angle_deg"]
    assert (tilt is not None and tilt < 10.0) == (r["verdicts"]["desk_tilt"] == "fail")
    expected_overall = "pass" if all(v == "pass" for v in r["verdicts"].values()) else "fail"
    assert r["overall"] == expected_overall
    # Onset is never above the 10 deg / 3 mm crossing.
    for run in r["touch_press"]["runs"].values():
        if run["failed"]:
            assert run["fail_force_n"] <= run["force_at_threshold_n"]
    json.dumps(r)  # JSON-serialisable for the HTTP route / fab.json


@pytest.mark.parametrize("device_id", DEVICES)
def test_static_tip_estimate_agrees_with_mujoco_tilt(results, device_id):
    """The COM-height-aware 2D estimate and the no-slip MuJoCo tilt agree within 3 deg."""

    r = results(device_id)
    cross = r["cross_check"]
    for direction, sim_angle in cross["mujoco_no_slip_tip_deg"].items():
        if sim_angle is None:
            # Did not tip within the 60 deg sweep (the long base): static must agree.
            assert cross["static_tip_deg"][direction] > 50.0, direction
            continue
        assert abs(sim_angle - cross["static_tip_deg"][direction]) <= 3.0, direction
    assert (cross["max_abs_delta_deg"] or 0.0) <= 3.0


@pytest.mark.parametrize("device_id", DEVICES)
def test_realistic_tilt_slides_at_the_friction_angle(results, device_id):
    """With friction 0.35 every stand slides (atan 0.35 = 19.3 deg) before it can tip."""

    r = results(device_id)
    friction_angle = math.degrees(math.atan(MU))
    assert r["static_estimate"]["min_tip_angle_deg"] > friction_angle
    for run in r["desk_tilt"]["runs"].values():
        assert run["mode"] == "slide"
        assert friction_angle - 0.5 <= run["fail_angle_deg"] <= friction_angle + 1.5


@pytest.mark.parametrize("device_id", DEVICES)
def test_press_tip_force_matches_lever_rule(fitted, device_id):
    """On feet, a horizontal press at the top tips at F = W * d_back / h_press, within 10 %.

    d_back runs from the COM (ballast included) to the back feet; h_press is
    measured from the desk (feet lift the stand). Domed feet roll outward as
    it tips, so MuJoCo sits slightly above the static value.
    """

    r = fitted(device_id)
    run = r["touch_press"]["runs"]["horizontal_back"]
    assert run["mode"] == "tip"
    weight_n = r["model"]["total_mass_g"] / 1000 * 9.81
    d_back = r["static_estimate"]["edge_distance_mm"]["backward"]
    h_press = r["model"]["press_point_mm"][2] + r["model"]["lift_mm"]
    expected = weight_n * d_back / h_press
    assert run["fail_force_n"] == pytest.approx(expected, rel=0.10)


def test_forward_cable_tug_slides_at_coulomb_limit(results):
    """A tug through the centreline at plug height slides at mu * W (no yaw, no tip)."""

    r = results("m5stack-sticks3")
    run = r["cable_tug"]["runs"]["forward"]
    assert run["mode"] == "slide"
    weight_n = r["model"]["total_mass_g"] / 1000 * 9.81
    assert run["fail_force_n"] == pytest.approx(MU * weight_n, rel=0.10)


def test_ramp_onset_matches_constant_load_holds(fitted, catalog):
    """The two-phase ramp lands on the quasi-static threshold: 0.9x holds, 1.1x tips."""

    device_id = "waveshare-esp32-s3-touch-amoled-1-75c"
    r = fitted(device_id)
    threshold = r["touch_press"]["runs"]["horizontal_back"]["fail_force_n"]
    dims = dims_for(device_id, catalog)
    config = S.StabilityConfig()
    scene = S.build_stand_scene(
        dims, config=config, ballast_g=r["configuration"]["ballast_g"], feet=True
    )
    point = np.array(scene.press_point_mm) / 1000.0

    def hold(force: float) -> float:
        sim = S._Sim(scene, config)
        sim.settle(config.settle_s)
        sim.mark_reference()
        worst = 0.0
        for k in range(1000):
            sim.apply_point_force(np.array([0.0, force, 0.0]), point)
            sim.step()
            if k % 10 == 0:
                worst = max(worst, sim.tilt_deg())
        return worst

    assert hold(0.9 * threshold) < 0.5
    assert hold(1.1 * threshold) > S.TIP_DEG


def test_known_numbers_are_physically_plausible(results):
    """Guard rails, not tuned targets: bare stands fail a 1 N press / 1 N tug.

    A 55-80 g stand + device can never resist more than mu * W ~ 0.2-0.3 N of
    horizontal force on bare PLA, so these verdicts must be fail, and the
    remedies must ask for hundreds of grams of ballast without feet.
    """

    for device_id in DEVICES:
        r = results(device_id)
        weight_n = r["model"]["total_mass_g"] / 1000 * 9.81
        assert r["cable_tug"]["fail_force_n"] <= MU * weight_n * 1.1
        assert r["verdicts"]["touch_press"] == "fail"
        assert r["verdicts"]["cable_tug"] == "fail"
        assert r["verdicts"]["desk_tilt"] == "pass"
        assert r["remedies"]["cable_tug"]["bare_pla"]["ballast_g"] > 100


def test_device_mass_source_is_reported(results):
    assert results("m5stack-stickc-plus2")["model"]["device_mass_source"] == "catalog"
    assert results("m5stack-stickc-plus2")["model"]["device_mass_g"] == pytest.approx(16.7)
    orb = results("waveshare-esp32-s3-touch-amoled-1-75c")
    assert orb["model"]["device_mass_source"] == "estimated"
    assert any("estimated" in caveat for caveat in orb["caveats"])


def test_off_centre_side_plug_reports_yaw_failure(results):
    r = results("waveshare-esp32-c6-touch-amoled-1-8")
    assert r["cable_tug"]["cable_direction"] == [1.0, 0.0, 0.0]
    worst = r["cable_tug"]["worst_horizontal"]
    assert worst["direction"] in {"forward", "backward"}
    assert worst["fail_force_n"] < r["cable_tug"]["fail_force_n"]
    assert any("vertical axis" in caveat for caveat in r["caveats"])


def test_convex_decomposition_covers_the_solid(catalog):
    dims = dims_for("waveshare-esp32-s3-touch-amoled-1-75c", catalog)
    part, _ = desk_stand(dims)
    vox = S.voxelize(part, 0.5)
    assert vox.volume_mm3 == pytest.approx(part.volume, rel=0.02)
    pieces = S.convex_pieces(part, voxels=vox)
    assert len(pieces) > 4
    hull_total = sum(S._hull_volume(points) for points in pieces)
    assert part.volume <= hull_total <= 1.3 * part.volume
    # The underside is exact: the lowest piece rests at z = 0.
    assert min(points[:, 2].min() for points in pieces) == pytest.approx(0.0, abs=1e-6)
    bb = part.bounding_box()
    allpts = np.vstack(pieces)
    assert allpts[:, 0].min() >= bb.min.X - 0.5 and allpts[:, 0].max() <= bb.max.X + 0.5


def test_static_tip_estimate_uses_com_height_and_real_mass(catalog):
    dims = dims_for("m5stack-sticks3", catalog)
    part, pose = desk_stand(dims)
    assert device_mass_g(dims) == (20.0, "catalog")
    est = static_tip_estimate(part, dims, pose)
    height = est["com_height_mm"]
    assert height > 20
    for direction, angle in est["tip_angle_deg"].items():
        d = est["edge_distance_mm"][direction]
        assert angle == pytest.approx(math.degrees(math.atan2(d, height)), abs=0.02)
    # Heavier device at the same (high) COM -> COM rises -> smaller tip angle.
    heavy = static_tip_estimate(part, dims, pose, device_mass=200.0)
    assert heavy["com_height_mm"] > height
    assert heavy["min_tip_angle_deg"] < est["min_tip_angle_deg"]
    # The margin/COM use the catalog device mass (20 g), not a flat 40 g default.
    com, total = combined_com(part, dims, pose)
    assert total == pytest.approx(stand_mass_g(part) + 20.0)
    assert est["total_mass_g"] == pytest.approx(total, abs=1e-3)
    assert stability_margin_mm(part, dims, pose) >= 5.0
    assert len(support_polygon(part)) >= 4


@pytest.mark.parametrize("device_id", DEVICES)
def test_ballast_and_feet_meet_the_1n_targets(reports, device_id):
    """The redesigned stands hold a 1 N screen press and a 1 N cable tug once fitted."""

    report = reports(device_id)
    summary = report["summary"]
    fit = report["fitted"]
    assert report["schema"] == "hackshop.stand-stability-report/1"
    assert fit["configuration"] == {
        "name": "ballast_and_feet",
        "ballast_g": pytest.approx(summary["recommended_ballast_g"], abs=0.1),
        "feet": True,
        "feet_friction": 0.8,
        "desk_friction": MU,
    }
    assert summary["verdict"] == fit["overall"] == "pass"
    for key in ("settle", "touch_press", "cable_tug", "desk_tilt"):
        assert fit["verdicts"][key] == "pass", key
    # The numbers behind the verdicts, not just the labels.
    press = fit["touch_press"]["fail_force_n"]
    tug = fit["cable_tug"]["fail_force_n"]
    assert press is None or press >= 1.0
    assert tug is None or tug >= 1.0
    # Ballast: static requirement <= recommended fill <= pocket capacity, whole stacks.
    fill = summary["recommended_fill"]
    assert 0 < summary["required_ballast_g"] <= summary["recommended_ballast_g"]
    assert summary["recommended_ballast_g"] <= summary["pocket_capacity_g"] + 1e-6
    assert fill["count"] % fill["per_stack"] == 0
    assert summary["recommended_ballast_g"] == pytest.approx(fill["count"] * 5.67, abs=0.1)
    # The total weight clears the silicone-feet slide limit for 1 N.
    assert fit["model"]["total_mass_g"] / 1000 * 9.81 * 0.8 >= 1.0
    # The same stand without ballast and feet fails, and says so.
    assert report["bare"]["overall"] == "fail"
    assert summary["message"].startswith("Stability (MuJoCo sim): PASS")
    assert "Without ballast and feet" in summary["message"]
    json.dumps(report)


@pytest.mark.parametrize("device_id", DEVICES)
def test_fitted_static_estimate_agrees_with_mujoco_tilt(fitted, device_id):
    r = fitted(device_id)
    cross = r["cross_check"]
    for direction, sim_angle in cross["mujoco_no_slip_tip_deg"].items():
        if sim_angle is None:
            # Did not tip within 60 deg: the static estimate must agree it is stiff.
            assert cross["static_tip_deg"][direction] > 50.0, direction
            continue
        assert abs(sim_angle - cross["static_tip_deg"][direction]) <= 3.0, direction
    # With feet the desk tilt slides at atan(0.8) = 38.7 deg, well past 10 deg.
    for run in r["desk_tilt"]["runs"].values():
        assert run["fail_angle_deg"] is None or run["fail_angle_deg"] > 30.0


def test_too_little_ballast_is_reported_as_a_fail(catalog):
    """Honest verdicts: 10 g in the pocket is not enough, and the result says fail."""

    dims = dims_for("m5stack-sticks3", catalog)
    r = S.verify_stability(dims, ballast_g=10.0, feet=True, include_no_slip_tilt=False)
    assert r["configuration"]["name"] == "ballast_and_feet"
    assert r["overall"] == "fail"
    assert r["verdicts"]["touch_press"] == "fail"
    assert r["touch_press"]["fail_force_n"] < 1.0


def test_ballast_scene_adds_mass_at_the_pocket(catalog):
    dims = dims_for("m5stack-sticks3", catalog)
    part, pose = desk_stand(dims)
    bare = S.build_stand_scene(dims, part=part, pose=pose)
    loaded = S.build_stand_scene(dims, part=part, pose=pose, ballast_g=100.0, feet=True)
    assert 'name="ballast"' in loaded.xml and 'name="ballast"' not in bare.xml
    assert loaded.xml.count('type="sphere"') == 4
    assert loaded.lift_mm == pytest.approx(pose.ballast.foot_protrusion)
    cx, cy = pose.ballast.centroid_xy
    assert loaded.ballast_com_mm[0] == pytest.approx(cx) and loaded.ballast_com_mm[1] == pytest.approx(cy)
    # The lids are part of the simulated stand mass.
    assert bare.stand_mass_g > stand_mass_g(part)
    with pytest.raises(ValueError):
        no_base, no_base_pose = desk_stand(dims, {"ballast": False})
        S.build_stand_scene(dims, part=no_base, pose=no_base_pose, ballast_g=50.0)


def test_report_surfaces_as_first_fab_caveat(reports, tmp_path):
    r = reports("m5stack-sticks3")
    fab = {"caveats": ["Dimensions from a drawing source."], "checks": {"device_fits": True}}
    once = S.append_stability(fab, r)
    twice = S.append_stability(once, r)
    assert once["caveats"][0] == r["summary"]["message"]
    assert twice["caveats"] == once["caveats"]  # idempotent
    assert once["checks"]["stability_sim"] is True
    assert once["stability"]["summary"]["recommended_ballast_g"] > 0


def test_append_to_fab_json_in_temp_dir(results, tmp_path):
    committed = ROOT / "site/public/cad/m5stack-sticks3/desk-stand.fab.json"
    before = hashlib.sha256(committed.read_bytes()).hexdigest()
    src = tmp_path / "in" / "desk-stand.fab.json"
    src.parent.mkdir()
    shutil.copy(committed, src)
    out = tmp_path / "out" / "desk-stand.fab.json"
    r = results("m5stack-sticks3")

    merged = S.write_fab_with_stability(src, r, out)

    written = json.loads(out.read_text())
    assert written == merged
    assert written["stability"]["overall"] == r["overall"]
    assert written["checks"]["stability_sim"] is (r["overall"] == "pass")
    # Original keys survive.
    assert written["files"] == json.loads(src.read_text())["files"]
    with pytest.raises(ValueError):
        S.write_fab_with_stability(src, r, src)
    assert hashlib.sha256(committed.read_bytes()).hexdigest() == before


def test_verify_stability_endpoint(monkeypatch):
    from fastapi.testclient import TestClient

    from hackshop_sim import server

    calls: list[tuple] = []

    def fake_verify(dims, *, params=None, device_mass=None):
        calls.append((dims.device_id, params, device_mass))
        return {"device_id": dims.device_id, "overall": "fail", "verdicts": {}}

    monkeypatch.setattr(S, "verify_stability", fake_verify)
    monkeypatch.setattr(server, "_STABILITY_CACHE", {})
    client = TestClient(server.app)

    ok = client.post("/cad/verify-stability", json={"device_id": "m5stack-sticks3"})
    assert ok.status_code == 200
    assert ok.json()["device_id"] == "m5stack-sticks3"
    again = client.post("/cad/verify-stability", json={"device_id": "m5stack-sticks3"})
    assert again.json() == ok.json()
    assert len(calls) == 1  # memoised

    custom = client.post(
        "/cad/verify-stability",
        json={"device_id": "m5stack-sticks3", "device_mass_g": 25, "params": {"tilt_deg": 20}},
    )
    assert custom.status_code == 200
    assert calls[-1] == ("m5stack-sticks3", {"tilt_deg": 20}, 25.0)

    assert client.post("/cad/verify-stability", json={"device_id": "nope"}).status_code == 404
    assert client.post("/cad/verify-stability", json={}).status_code == 422
    bad_mass = client.post(
        "/cad/verify-stability", json={"device_id": "m5stack-sticks3", "device_mass_g": -1}
    )
    assert bad_mass.status_code == 422
