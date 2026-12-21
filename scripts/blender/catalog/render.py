"""Render one catalog illustration: blender -b -P render.py -- GROUP DEVICE [DEST].

The optional DEST is an output directory for a proof. Run with Blender 5.x.
Bodies are illustrative and their mesh units are arbitrary. Neither the Blender
scene nor its GLB is a dimensioned fabrication model.
"""
import importlib
import sys
from pathlib import Path
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
import studio


def render(group, device_id, output):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    studio.reset()
    scene = bpy.context.scene
    module = importlib.import_module(group)
    module.build(device_id)
    # Bake text and curves once. Shared meshes (e.g. grille perforations and
    # connector pins) retain their instances in glTF.
    bpy.ops.object.select_all(action="DESELECT")
    curves = [o for o in scene.objects if o.type in {"FONT", "CURVE", "SURFACE"}]
    if curves:
        for obj in curves:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = curves[0]
        bpy.ops.object.convert(target="MESH")
    bpy.context.view_layer.update()
    objects = [obj for obj in scene.objects if obj.type == "MESH"]
    if not objects:
        raise ValueError(f"No geometry for {device_id}")
    points = [obj.matrix_world @ Vector(v) for obj in objects for v in obj.bound_box]
    lo = Vector([min(v[i] for v in points) for i in range(3)])
    hi = Vector([max(v[i] for v in points) for i in range(3)])
    mid = (lo + hi) / 2
    span = max(hi - lo)
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in list(scene.objects):
        if obj.type in {"MESH", "EMPTY"}:
            obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(output / "model.glb"), export_format="GLB",
                              use_selection=True, export_apply=True, export_yup=True,
                              export_animations=False, export_extras=False)

    studio.sweep(lo, hi, studio.FLOORS[group])

    # Face-up boards and handhelds need a higher viewing angle. Upright screens
    # and enclosures need a lower one. Modules may override the camera vector.
    direction = studio.default_direction(lo, hi)
    direction = getattr(module, "CAMERAS", {}).get(device_id, direction)
    cam = studio.ortho_camera(points, mid, span, direction)
    scene.camera = cam
    studio.set_view(scene)
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.render.resolution_x, scene.render.resolution_y = 1280,960
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 91
    scene.render.filepath = str(output/"hero.webp")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--")+1:]
    render(args[0], args[1], Path(args[2]) if len(args)>2 else ROOT/"site/public/renders"/args[1])
