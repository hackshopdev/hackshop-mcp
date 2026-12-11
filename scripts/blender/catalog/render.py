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

    palette = {"readers":"#899791", "boards":"#818f86", "home":"#90978c",
               "computers":"#82929c", "wearables":"#a99a88", "displays":"#929a91"}
    floor = studio.mat("Studio sweep", palette[group], roughness=.86)
    bpy.ops.mesh.primitive_plane_add(size=span*180, location=(mid.x,mid.y,lo.z-span*.002))
    bpy.context.object.data.materials.append(floor)
    scene.world = bpy.data.worlds.new("Neutral ambient fill")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (.65,.71,.75,1)
    bg.inputs["Strength"].default_value = .36

    def aim(obj):
        obj.rotation_euler = (mid - obj.location).to_track_quat("-Z","Y").to_euler()

    for pos, energy, size, color in [
        ((-1.15,-1.5,2.2), 135, 1.75, (1,.94,.86)),
        ((1.6,-.6,1.3), 68, 1.25, (.77,.88,1)),
        ((-.35,1.65,1.8), 115, 1.36, (.88,.97,1))]:
        bpy.ops.object.light_add(type="AREA", location=mid + Vector(pos)*span)
        lamp = bpy.context.object
        lamp.data.energy = energy*span*span
        lamp.data.shape = "DISK"
        lamp.data.size = size*span
        lamp.data.color = color
        aim(lamp)

    # Face-up boards and handhelds need a higher viewing angle. Upright screens
    # and enclosures need a lower one. Modules may override the camera vector.
    z_ratio = (hi.z-lo.z) / max(hi.x-lo.x,hi.y-lo.y)
    direction = (.34,-.68,1.55) if z_ratio < .30 else (.45,-1.48,.76)
    direction = getattr(module, "CAMERAS", {}).get(device_id, direction)
    bpy.ops.object.camera_add(location=mid + Vector(direction).normalized()*span*4)
    cam = bpy.context.object
    aim(cam)
    cam.data.type = "ORTHO"
    cam.data.clip_start = max(.00005,span*.0001)
    cam.data.clip_end = span*220
    inverse = cam.rotation_euler.to_matrix().inverted()
    projected = [inverse @ (p-mid) for p in points]
    xmin,xmax=min(p.x for p in projected),max(p.x for p in projected)
    ymin,ymax=min(p.y for p in projected),max(p.y for p in projected)
    cam.location += cam.rotation_euler.to_matrix() @ Vector(((xmin+xmax)/2,(ymin+ymax)/2,0))
    cam.data.ortho_scale = max(xmax-xmin,(ymax-ymin)*4/3)*1.14
    scene.camera = cam
    scene.render.engine = "CYCLES"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = -.65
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
