"""Rooms for the site's concept pictures: real devices, scanned CC0 props, window light.

A scene file defines one function per picture and ends with room_lib.main(SCENES):

    blender -b --factory-startup -P scripts/blender/rooms/kitchen.py -- fridge-calendar --cache DIR --out DIR [--draft]

Units are metres, Z up. Build with the helpers of films/film_lib.py (F.plastic, F.metal, F.rbox, F.lathe, F.tube ...)
and the ones below. Devices come from the makers' CAD wherever the maker publishes it: see device().
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "films"))
import bpy  # noqa: E402
import film_lib as F  # noqa: E402
from film_lib import V, link  # noqa: E402,F401
from mathutils import Matrix, Vector  # noqa: E402

CACHE = Path(os.environ.get("HACKSHOP_SCENE_CACHE", "/tmp/hackshop-scene-assets"))
SUBJECT = []  # the device's objects: --mask renders their outline, so a retouched room can keep the exact device
ART = CACHE / "room-art"  # screens and printed paper, painted by the scene file's *_art.py


# ---------------------------------------------------------------- props and surfaces


def prop(pid, loc=(0, 0, 0), turn=0.0, scale=1.0, keep=None, drop=None, tilt=None):
    """A Poly Haven model standing on loc, footprint centred. keep/drop take name fragments. Returns (rig, meshes)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(CACHE / "props" / pid / f"{pid}.gltf"))
    new = [o for o in bpy.data.objects if o not in before]
    meshes = []
    for o in [o for o in new if o.type == "MESH"]:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        if (keep is None or any(k in o.name for k in keep)) and not (drop and any(k in o.name for k in drop)):
            meshes.append(o)
    for o in new:
        if o not in meshes:
            bpy.data.objects.remove(o, do_unlink=True)
    return seat(meshes, pid, loc, turn, scale, tilt), meshes


def seat(objs, name="rig", loc=(0, 0, 0), turn=0.0, scale=1.0, tilt=None):
    """Parent objs to an empty, turn (degrees about Z) and tilt (degrees about X, Y), then stand them on loc."""
    lo, hi = F.bounds(objs)
    c = (lo + hi) / 2
    rig = link(bpy.data.objects.new(name, None))
    for o in objs:
        if o.parent in objs:
            continue
        o.matrix_world = Matrix.Translation((-c.x, -c.y, -lo.z)) @ o.matrix_world
        o.parent = rig
    rx, ry = tilt or (0, 0)
    rig.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(turn))
    rig.scale = (scale,) * 3
    rig.location = loc
    lo, _ = F.bounds(objs)
    rig.location.z += loc[2] - lo.z
    bpy.context.view_layer.update()
    return rig


def surface(name, pid, scale=1.0, turn=0.0, tint=None, sat=1.0, gain=1.0, rough=(0.0, 1.0), normal=1.0, coat=0.0, sheen=0.0, loc=(0, 0, 0), disp=0.0):
    """A scanned Poly Haven texture on object coordinates at its real size (scale 2 = pattern twice as large)."""
    sizes = json.loads((CACHE / "props" / "sizes.json").read_text())
    rep = 1000.0 / float((sizes.get(pid) or [1000])[0]) / scale
    m = F.Mat(name)
    d = CACHE / "props" / pid
    v = m.coord("Object", rep, (0, 0, math.radians(turn)), loc)
    col = m.image(d / f"{pid}_diff.jpg", "sRGB", v, "BOX")
    hsv = m.node("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value, hsv.inputs["Value"].default_value = sat, gain
    m.link(col, hsv.inputs["Color"])
    col = hsv.outputs["Color"]
    if tint:
        col = m.mix(1.0, col, tint, "MULTIPLY")
    m.to(col, "Base Color")
    m.to(m.rng(m.image(d / f"{pid}_rough.jpg", "Non-Color", v, "BOX"), 0, 1, *rough), "Roughness")
    nm = m.node("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = normal
    m.link(m.image(d / f"{pid}_nor_gl.jpg", "Non-Color", v, "BOX"), nm.inputs["Color"])
    n = nm.outputs["Normal"]
    if disp and (d / f"{pid}_disp.jpg").exists():
        n = m.bump(m.image(d / f"{pid}_disp.jpg", "Non-Color", v, "BOX"), 1.0, disp, n)
    m.to(n, "Normal")
    m.set(Coat_Weight=coat, Coat_Roughness=0.2, Sheen_Weight=sheen, Sheen_Roughness=0.45)
    return m


def picture(name, path, strength=0.0, rough=0.5):
    """An image on a UV-mapped face: printed paper (strength 0) or a lit panel seen out of focus."""
    m = F.Mat(name)
    c = m.image(path, "sRGB", ext="EXTEND")
    m.to(c, "Base Color").set(Roughness=rough)
    if strength:
        m.to(c, "Emission Color").set(Emission_Strength=strength)
    return m


# ---------------------------------------------------------------- devices


def subject(objs):
    """Mark objects as the device the picture is about. device() and board() do it for you."""
    SUBJECT.extend(objs)
    return objs


def device(did, screen=None, glow=None):
    """The library's own detailed model of a device: metres, screen facing -Y, top +Z, standing on z = 0, centred.

    Made by export_devices.sh from photoreal_scenes.py (maker CAD) or teardowns/. `screen` swaps in your own art;
    `glow` sets its brightness. Returns (rig, meshes): turn and place the rig.
    """
    with bpy.data.libraries.load(str(CACHE / "devices" / f"{did}.blend"), link=False) as (src, dst):
        dst.objects = src.objects
    got = [o for o in dst.objects if o]
    top = next(o for o in got if o.name.split(".")[0] == "device")
    top.matrix_world = Matrix.Identity(4)
    keep = [o for o in got if o.type == "MESH" and _under(o, top)]
    for o in keep:
        link(o)
    link(top)
    bpy.context.view_layer.update()
    for o in keep:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    for o in got:
        if o not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    if screen or glow is not None:
        for mat in {s.material for o in keep for s in o.material_slots if s.material}:
            if "screen" not in mat.name:
                continue
            for n in mat.node_tree.nodes:
                if n.type == "TEX_IMAGE" and screen:
                    n.image = bpy.data.images.load(str(screen))
                if n.type == "BSDF_PRINCIPLED" and glow is not None:
                    n.inputs["Emission Strength"].default_value = glow
    return seat(subject(keep), did), keep


def _under(o, top):
    while o:
        if o == top:
            return True
        o = o.parent
    return False


def board(did):
    """A circuit board from catalog/pcb_boards.py: metres, components up (+Z). Returns (rig, meshes)."""
    sys.path.insert(0, str(HERE.parent / "catalog"))
    os.environ.setdefault("PCB_WORK", str(CACHE / "pcb"))
    import pcb
    import pcb_boards
    import pcb_build as pb
    pb.OUT = pcb.WORK / did
    pb.ATLAS = json.loads((pb.OUT / "atlas.json").read_text())
    pb.LOD = 0
    pb._mat.clear()
    pb._cache.clear()
    objs = pb.build(pcb_boards.BOARDS[did]())
    for o in objs:
        if o.name not in bpy.context.scene.collection.all_objects:
            link(o)
    bpy.context.view_layer.update()
    return seat(subject(objs), did), objs


# ---------------------------------------------------------------- light and camera


def sky(pid, strength=1.0, turn=0.0, seen=None, tint=None):
    """Room light from a Poly Haven panorama. `seen` is its brightness where the camera sees it directly."""
    w = bpy.data.worlds.new(pid)
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(CACHE / "props" / pid / f"{pid}.hdr"))
    tc, mp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(turn))
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    col = env.outputs["Color"]
    if tint:
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        nt.links.new(col, mix.inputs[6])
        mix.inputs[7].default_value = F.lin(tint)
        col = mix.outputs[2]
    nt.links.new(col, bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    if seen is not None:
        lp, b2, ms = nt.nodes.new("ShaderNodeLightPath"), nt.nodes.new("ShaderNodeBackground"), nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(col, b2.inputs["Color"])
        b2.inputs["Strength"].default_value = seen
        nt.links.new(lp.outputs["Is Camera Ray"], ms.inputs["Fac"])
        nt.links.new(bg.outputs["Background"], ms.inputs[1])
        nt.links.new(b2.outputs["Background"], ms.inputs[2])
        nt.links.new(ms.outputs["Shader"], nt.nodes["World Output"].inputs["Surface"])


def sun(direction, strength=4.0, soft=1.2, color=(1.0, 0.86, 0.70)):
    """Sunlight travelling along `direction`. Put a window frame or blind in its way for broken light."""
    d = bpy.data.lights.new("sun", "SUN")
    d.energy, d.angle, d.color = strength, math.radians(soft), color
    o = link(bpy.data.objects.new("sun", d))
    o.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    return o


def lamp(loc, target, size, watts, color=(1, 1, 1), spread=180):
    """Soft rectangular light, not seen by the camera."""
    d = bpy.data.lights.new("lamp", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color, d.spread = "RECTANGLE", size[0], size[1], watts, color, math.radians(spread)
    o = link(bpy.data.objects.new("lamp", d))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    return o


def shoot(loc, target, lens=50.0, fstop=4.0, focus=None, exposure=0.0, look="AgX - Medium High Contrast"):
    """Full-frame camera. `focus` is the point that must be sharp: use the middle of the device's screen."""
    sc = bpy.context.scene
    d = bpy.data.cameras.new("Camera")
    d.lens, d.sensor_width, d.sensor_fit, d.clip_start, d.clip_end = lens, 36.0, "HORIZONTAL", 0.005, 100
    cam = link(bpy.data.objects.new("Camera", d))
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    d.dof.use_dof, d.dof.aperture_fstop, d.dof.aperture_blades = True, fstop, 9
    fwd = (Vector(target) - Vector(loc)).normalized()
    d.dof.focus_distance = (Vector(focus or target) - Vector(loc)).dot(fwd)
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look, sc.view_settings.exposure = look, exposure
    return cam


# ---------------------------------------------------------------- run


def flat_mask():
    """White device, black everything else, same camera and focus."""
    def flat(name, v):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        e = nt.nodes.new("ShaderNodeEmission")
        e.inputs["Color"].default_value = (v, v, v, 1)
        nt.links.new(e.outputs[0], nt.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
        return m

    black, white, names = flat("mask-black", 0), flat("mask-white", 1), {o.name for o in SUBJECT if o}
    bpy.context.scene.world = None
    for o in bpy.context.scene.objects:
        if o.type == "LIGHT":
            o.hide_render = True
        elif hasattr(o.data, "materials"):
            if not o.data.materials:
                o.data.materials.append(None)
            for slot in o.material_slots:
                slot.link = "OBJECT"
                slot.material = white if o.name in names else black
    bpy.context.scene.view_settings.view_transform = "Raw"
    bpy.context.scene.view_settings.look = "None"
    bpy.context.scene.view_settings.exposure = 0


def main(scenes):
    p = argparse.ArgumentParser()
    p.add_argument("scene", choices=sorted(scenes))
    p.add_argument("--out", required=True)
    p.add_argument("--draft", action="store_true", help="1200 px wide, 96 samples")
    p.add_argument("--crop", help="x0,y0,x1,y1 in 0-1 from the top left, to inspect detail at full size")
    p.add_argument("--samples", type=int, default=768)
    p.add_argument("--width", type=int, default=3200)
    p.add_argument("--mask", action="store_true", help="render the device's outline instead of the picture")
    p.add_argument("--blend", action="store_true", help="also save the .blend")
    a = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    aspect = scenes[a.scene]() or 4 / 3  # a scene may return its own width / height
    if a.mask:
        flat_mask()
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    if not any(d.use for d in prefs.devices):
        raise SystemExit("no OptiX card")
    c = sc.cycles
    c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold = "GPU", 96 if a.draft or a.mask else a.samples, True, 0.03 if a.draft else 0.006
    c.use_denoising, c.denoising_use_gpu, c.denoiser = True, True, "OPENIMAGEDENOISE"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 14, 5, 8, 12
    c.caustics_reflective = c.caustics_refractive = False
    c.blur_glossy = 0.2
    c.sample_clamp_indirect = 8.0
    w = 1200 if a.draft and not a.crop else a.width
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, round(w / aspect), 100
    if a.crop:
        x0, y0, x1, y1 = (float(v) for v in a.crop.split(","))
        r.use_border = r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGB"
    out = Path(a.out).resolve() / (a.scene + ("-mask" if a.mask else "-crop" if a.crop else "-draft" if a.draft else "") + ".png")
    if a.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(out.with_suffix(".blend")))
    r.filepath = str(out)
    bpy.ops.render.render(write_still=True)
    print(f"[room] {out.name} {r.resolution_x}x{r.resolution_y} in {time.time() - t0:.0f}s", flush=True)
