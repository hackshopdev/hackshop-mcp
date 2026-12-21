"""Render the original studio boards in the pale gallery studio (Cycles).

    blender -b --factory-startup -P legacy-render.py -- --in ID.glb --out DIR \
        [--screen-image ID.png] [--samples 128] [--frames 72] [--no-hero]

The input is a GLB from scripts/blender/render.sh --export-only. Geometry and
materials come from render_product.py; the sweep, lamps, exposure and framing
come from studio.py, so these boards match the ones render.py makes. Screens
use the picture from legacy_screens.py instead of the model's own.

Writes hero.png, frames/####.png and render-report.json. legacy-batch.py turns
those into the web files.
"""
import argparse
import json
import math
from pathlib import Path
import sys
import time

import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
import render_product as product
import studio

# The gallery group each board belongs to; it picks the sweep color.
GROUPS = {
    "aipi-lite": "boards",
    "espressif-esp32-c5-devkitc-1": "boards",
    "home-assistant-voice-pe": "displays",
    "ideaspark-esp32-1-9-lcd": "boards",
    "m5stack-stickc-plus2": "boards",
    "m5stack-sticks3": "boards",
    "raspberry-pi-4b": "computers",
    "raspberry-pi-5": "computers",
    "raspberry-pi-zero-2w": "computers",
    "seeed-reterminal-e1001": "displays",
    "seeed-reterminal-e1002": "displays",
    "seeed-sensecap-indicator": "displays",
    "seeed-sensecap-watcher": "displays",
    "waveshare-esp32-c6-touch-amoled-1-8": "displays",
    "waveshare-esp32-s3-touch-amoled-1-75c": "displays",
}


# Four boards are modeled in Hackshop's printed desk stand, leaning back 15
# degrees with a cable. The stand is bigger than the board, so gallery stills
# leave it out and stand the device on the floor like its neighbors.
PROPS = {"printed-stand", "usb-c-device-plug", "usb-c-data-cable", "usb-c-host-plug"}
STAND_TILT = 15
# The C6 model's microSD slot pokes through the rounded corner of its case.
HIDDEN = {"waveshare-esp32-c6-touch-amoled-1-8": {"microsd"}}


def drop_props(meshes, device):
    for obj in [o for o in meshes if o.get("partId") in HIDDEN.get(device, ())]:
        meshes.remove(obj)
        bpy.data.objects.remove(obj, do_unlink=True)
    if not any(o.get("partId") == "printed-stand" for o in meshes):
        return meshes
    for obj in [o for o in meshes if o.get("partId") in PROPS]:
        meshes.remove(obj)
        bpy.data.objects.remove(obj, do_unlink=True)
    upright = Matrix.Rotation(math.radians(STAND_TILT), 4, "X")
    for obj in meshes:
        obj.matrix_world = upright @ obj.matrix_world
    bpy.context.view_layer.update()
    return meshes


def flatten_fronts(meshes):
    # A filleted front plate is one big plane around the LCD; averaged normals
    # leave faint diagonals across it (see legacy-export.py).
    for shell in [o for o in meshes if o.get("kind") == "shell-front"]:
        for face in shell.data.polygons:
            if abs((shell.matrix_world.to_3x3() @ face.normal).normalized().y) > .999:
                face.use_smooth = False


def screen_material(path, paper):
    # The exporter stores canvas rows bottom-up; match that.
    image = bpy.data.images.load(str(path))
    m = product.Mat("Screen picture")
    tex = m.node("ShaderNodeTexImage", (-400, 100))
    tex.image = image
    flip = m.node("ShaderNodeMapping", (-600, 100))
    flip.inputs["Scale"].default_value = (1, -1, 1)
    flip.inputs["Location"].default_value = (0, 1, 0)
    coord = m.node("ShaderNodeTexCoord", (-800, 100))
    m.link(coord.outputs["UV"], flip.inputs["Vector"])
    m.link(flip.outputs["Vector"], tex.inputs["Vector"])
    if paper:
        m.set(Roughness=.62)
        m.link(tex.outputs["Color"], m.bsdf.inputs["Base Color"])
    else:
        m.set(Base_Color=(.004, .004, .005, 1), Roughness=.3, Emission_Strength=1.15)
        m.link(tex.outputs["Color"], m.bsdf.inputs["Emission Color"])
    return m.mat


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--in", dest="source", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--screen-image", type=Path)
    parser.add_argument("--res", default="1600x1200")
    parser.add_argument("--samples", type=int, default=128)
    parser.add_argument("--frames", type=int, default=72)
    parser.add_argument("--fps", type=int, default=24)
    parser.add_argument("--turntable-res", default="960x720")
    parser.add_argument("--turntable-samples", type=int, default=32)
    parser.add_argument("--no-hero", action="store_true")
    parser.add_argument("--no-turntable", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    started = time.time()
    device = args.source.stem
    args.out.mkdir(parents=True, exist_ok=True)

    meshes = drop_props(product.import_glb(str(args.source.resolve())), device)
    scene = bpy.context.scene
    report = {"blender": bpy.app.version_string, "device": product.setup_device("AUTO"),
              "studio": "pale", "group": GROUPS[device], "renders": {}}
    product.prep_geometry(meshes)
    flatten_fronts(meshes)
    product.upgrade_materials(meshes)
    for obj in meshes:
        obj.visible_shadow = product.prop(obj, "kind", "") != "glass"
        if args.screen_image and product.prop(obj, "kind", "") == "screen" and product.prop(obj, "detail", False):
            obj.data.materials.clear()
            obj.data.materials.append(screen_material(args.screen_image, "reterminal" in device))

    points = product.mesh_points(meshes)
    lo = Vector([min(p[i] for p in points) for i in range(3)])
    hi = Vector([max(p[i] for p in points) for i in range(3)])
    mid, span = (lo + hi) / 2, max(hi - lo)
    studio.sweep(lo, hi, studio.FLOORS[GROUPS[device]])
    direction = studio.default_direction(lo, hi)

    def configure(res, samples):
        product.configure_render(scene, product.parse_res(res), samples)
        scene.render.film_transparent = False
        scene.render.image_settings.color_mode = "RGB"
        studio.set_view(scene)

    if not args.no_hero:
        configure(args.res, args.samples)
        scene.camera = studio.ortho_camera(points, mid, span, direction)
        seconds = product.render_still(str(args.out / "hero.png"))
        report["renders"]["hero"] = {"res": args.res, "samples": args.samples, "seconds": round(seconds, 1)}

    if not args.no_turntable:
        configure(args.turntable_res, args.turntable_samples)
        pivot = bpy.data.objects.new("Turntable", None)
        scene.collection.objects.link(pivot)
        pivot.location = (mid.x, mid.y, lo.z)
        bpy.context.view_layer.update()
        for obj in meshes:
            world = obj.matrix_world.copy()
            obj.parent = pivot
            obj.matrix_world = world
        # Fit the whole turn, so nothing leaves the frame.
        swept = [Matrix.Translation(pivot.location) @ Matrix.Rotation(math.tau * step / 36, 4, "Z")
                 @ Matrix.Translation(-pivot.location) @ p for p in points[::max(1, len(points)//4000)] for step in range(36)]
        scene.camera = studio.ortho_camera(swept, mid, span, direction, 1.09)
        (args.out / "frames").mkdir(exist_ok=True)
        t0 = time.time()
        for i in range(args.frames):
            pivot.rotation_euler = (0, 0, math.tau * i / args.frames)
            product.render_still(str(args.out / "frames" / f"{i + 1:04d}.png"))
        seconds = time.time() - t0
        report["renders"]["turntable"] = {
            "frames": args.frames, "fps": args.fps, "res": args.turntable_res, "samples": args.turntable_samples,
            "seconds": round(seconds, 1), "seconds_per_frame": round(seconds / args.frames, 2)}

    report["total_seconds"] = round(time.time() - started, 1)
    (args.out / "render-report.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
