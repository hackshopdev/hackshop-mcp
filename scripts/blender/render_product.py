"""Product renders of hackshop gadget GLBs with Blender Cycles.

    blender -b --factory-startup -P scripts/blender/render_product.py -- \
        --in model.glb --out DIR [--frames 72] [--samples 128] [--res 1600x1200]
        [--turntable-res 960x720] [--turntable-samples 64] [--backdrop dark|light|#rrggbb]
        [--dof 5.6] [--cycles-device AUTO|METAL|OPTIX|CUDA|HIP|ONEAPI|CPU]
        [--no-hero] [--no-turntable] [--save-blend]
    blender -b --factory-startup -P scripts/blender/render_product.py -- --out DIR --reflatten [--backdrop light]

Input is a GLB from scripts/blender/export-glb.ts: metres, objects named by
part id, and glTF extras (partId, kind, shape, finish, source) that Blender
imports as custom properties. Other GLBs work too; material upgrades then fall
back to name/colour heuristics.

Outputs in DIR:
  hero.png            RGBA, transparent background + shadow-catcher shadow
  hero.webp           hero flattened onto the studio backdrop
  turntable.mp4       H.264 (yuv420p, faststart), flattened on the backdrop
  turntable.webm      VP9, same frames
  poster.webp         first turntable frame, flattened
  frames/####.png     raw RGBA turntable frames
  render-report.json  device, timings, settings and per-object material choices

Everything is procedural: no HDRI or texture downloads.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import detail as detailpass  # noqa: E402  (scripts/blender/detail.py: procedural geometry enrichment)


# ---------------------------------------------------------------------------
# CLI


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="render_product.py")
    p.add_argument("--in", dest="input", help="GLB to render (not needed with --reflatten)")
    p.add_argument("--out", required=True, help="output directory")
    p.add_argument("--frames", type=int, default=72, help="turntable frames (one full turn)")
    p.add_argument("--fps", type=int, default=24)
    p.add_argument("--samples", type=int, default=128, help="hero samples")
    p.add_argument("--res", default="1600x1200", help="hero resolution WxH")
    p.add_argument("--turntable-res", default=None, help="turntable WxH (default: half of --res)")
    p.add_argument("--turntable-samples", type=int, default=None, help="default: half of --samples, min 32")
    p.add_argument("--backdrop", default="dark", help="dark, light or #rrggbb for flattened outputs")
    p.add_argument("--dof", type=float, default=0.0, help="f-stop for hero depth of field (0 = off)")
    p.add_argument("--azimuth", type=float, default=30.0, help="hero camera azimuth, degrees from front (+ = right)")
    p.add_argument("--elevation", type=float, default=None,
                   help="hero camera elevation, degrees (default 18 upright, 34 for flat boards)")
    p.add_argument("--margin", type=float, default=0.82, help="fraction of the frame the hero may fill")
    p.add_argument("--light", type=float, default=1.0, help="multiplier on all studio light energies")
    p.add_argument("--screen", type=float, default=1.5, help="screen emission strength")
    p.add_argument("--lens", type=float, default=85.0, help="focal length in mm")
    p.add_argument("--cycles-device", default="AUTO", help="AUTO, METAL, OPTIX, CUDA, HIP, ONEAPI or CPU")
    p.add_argument("--no-hero", action="store_true")
    p.add_argument("--no-turntable", action="store_true")
    p.add_argument("--reflatten", action="store_true",
                   help="no rendering: re-flatten hero.png and frames/ in --out onto --backdrop and re-encode")
    p.add_argument("--save-blend", action="store_true", help="also save scene.blend for inspection")
    p.add_argument("--no-detail", action="store_true", help="skip the procedural detail pass (detail.py)")
    p.add_argument("--require-device", action="store_true",
                   help="exit non-zero unless --cycles-device found that GPU backend (no CPU fallback)")
    return p.parse_args(argv)


def parse_res(text: str) -> tuple[int, int]:
    w, h = text.lower().split("x")
    return int(w), int(h)


# ---------------------------------------------------------------------------
# Device


def setup_device(requested: str) -> str:
    """Enable the best GPU backend; fall back to CPU. Returns a label."""
    scene = bpy.context.scene
    scene.cycles.device = "CPU"
    requested = requested.upper()
    if requested == "CPU":
        return "CPU"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
    except KeyError:
        return "CPU (cycles prefs unavailable)"
    order = [requested] if requested != "AUTO" else ["OPTIX", "CUDA", "METAL", "HIP", "ONEAPI"]
    for backend in order:
        try:
            prefs.compute_device_type = backend
        except TypeError:
            continue  # backend not compiled into this Blender
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == backend]
        if not gpus:
            continue
        for d in prefs.devices:
            # GPU only; mixing in the CPU usually slows Metal/OptiX renders down.
            d.use = d.type == backend
        scene.cycles.device = "GPU"
        return f"{backend}: " + ", ".join(d.name for d in gpus)
    return "CPU (no GPU backend found)"


# ---------------------------------------------------------------------------
# Scene prep


def import_glb(path: str) -> list[bpy.types.Object]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    # Bake the parent chain (glTF root carries the mm -> m scale) into each
    # mesh so modifiers, bevel widths and texture scales work in metres.
    for obj in meshes:
        world = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = world
    bpy.context.view_layer.update()
    for obj in meshes:
        loc, rot, scale = obj.matrix_world.decompose()
        obj.data.transform(Matrix.Diagonal((*scale, 1.0)))
        obj.matrix_world = Matrix.Translation(loc) @ rot.to_matrix().to_4x4()
    for obj in list(bpy.context.scene.objects):
        if obj.type == "EMPTY":
            bpy.data.objects.remove(obj, do_unlink=True)
    return meshes


def prop(obj: bpy.types.Object, key: str, default=None):
    try:
        value = obj.get(key, default)
    except TypeError:
        return default
    return default if value is None else value


def clean_mesh(obj: bpy.types.Object, smooth_angle_deg: float) -> None:
    """Weld seams from the three.js primitives and rebuild normals by angle."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6)
    bm.to_mesh(mesh)
    bm.free()
    # Imported custom normals no longer match the welded topology.
    if getattr(mesh, "has_custom_normals", False):
        with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
            try:
                bpy.ops.mesh.customdata_custom_splitnormals_clear()
            except RuntimeError:
                pass
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(smooth_angle_deg))


def add_bevel(obj: bpy.types.Object, width: float, angle_deg: float = 30.0, segments: int = 3) -> None:
    dims = sorted(obj.dimensions)
    thin = dims[0] if dims[0] > 0 else dims[1]
    width = min(width, thin * 0.3)
    if width <= 1e-6:
        return
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(angle_deg)
    mod.use_clamp_overlap = True
    mod.harden_normals = True
    mod.miter_outer = "MITER_ARC"


# ---------------------------------------------------------------------------
# Materials


def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_linear(hex_color: str) -> tuple[float, float, float, float]:
    h = hex_color.lstrip("#")
    return (*(srgb_to_linear(int(h[i : i + 2], 16) / 255) for i in (0, 2, 4)), 1.0)


def original_inputs(obj: bpy.types.Object) -> tuple[tuple, bpy.types.Image | None]:
    """Base colour (linear RGBA) and first image texture of the imported material."""
    color = (0.5, 0.5, 0.5, 1.0)
    image = None
    mat = obj.active_material
    if mat and mat.use_nodes:
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                color = tuple(node.inputs["Base Color"].default_value)
            elif node.type == "TEX_IMAGE" and node.image and image is None:
                image = node.image
    return color, image


class Mat:
    """Small helper for building node materials."""

    def __init__(self, name: str):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.nt = self.mat.node_tree
        self.nt.nodes.clear()
        self.out = self.node("ShaderNodeOutputMaterial", (600, 0))
        self.bsdf = self.node("ShaderNodeBsdfPrincipled", (200, 0))
        self.link(self.bsdf.outputs["BSDF"], self.out.inputs["Surface"])

    def node(self, kind: str, loc=(0, 0)):
        n = self.nt.nodes.new(kind)
        n.location = loc
        return n

    def link(self, a, b) -> None:
        self.nt.links.new(a, b)

    def set(self, **inputs) -> "Mat":
        for key, value in inputs.items():
            name = key.replace("_", " ")
            if name in self.bsdf.inputs:
                self.bsdf.inputs[name].default_value = value
        return self


def micro_bump(m: Mat, scale: float, strength: float, distance: float = 0.00002) -> None:
    noise = m.node("ShaderNodeTexNoise", (-400, -300))
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 6.0
    bump = m.node("ShaderNodeBump", (-100, -300))
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    m.link(noise.outputs["Fac"], bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bsdf.inputs["Normal"])


def machining_bump(m: Mat, pattern: str, axis: str = "Y", strength: float = 0.18) -> None:
    """Render-only machining marks as a bump: lathe rings or linear brushing.

    lathe: turning grooves around the part axis (bands along the axis on the
    side wall, concentric rings on the end faces), ~0.12 mm pitch, distorted
    so they read as tool marks rather than a perfect grating. brushed: noise
    stretched along local X. Both ride on a faint fine noise.
    """
    coord = m.node("ShaderNodeTexCoord", (-1100, -300))
    fine = m.node("ShaderNodeTexNoise", (-800, -600))
    fine.inputs["Scale"].default_value = 9000.0
    fine.inputs["Detail"].default_value = 4.0
    m.link(coord.outputs["Object"], fine.inputs["Vector"])
    mix = m.node("ShaderNodeMath", (-450, -300))
    mix.operation = "MULTIPLY_ADD"
    if pattern == "lathe":
        bands = m.node("ShaderNodeTexWave", (-800, -200))
        bands.wave_type = "BANDS"
        bands.bands_direction = axis
        rings = m.node("ShaderNodeTexWave", (-800, -400))
        rings.wave_type = "RINGS"
        rings.rings_direction = axis
        for w in (bands, rings):
            w.inputs["Scale"].default_value = 5200.0  # 0.628/scale = 0.12 mm pitch
            w.inputs["Distortion"].default_value = 1.5
            w.inputs["Detail"].default_value = 3.0
            w.inputs["Detail Scale"].default_value = 0.5
            m.link(coord.outputs["Object"], w.inputs["Vector"])
        both = m.node("ShaderNodeMath", (-600, -300))
        both.operation = "ADD"
        m.link(bands.outputs["Fac"], both.inputs[0])
        m.link(rings.outputs["Fac"], both.inputs[1])
        pattern_out = both.outputs["Value"]
    else:
        mapping = m.node("ShaderNodeMapping", (-950, -200))
        mapping.inputs["Scale"].default_value = (250.0, 25000.0, 25000.0)
        m.link(coord.outputs["Object"], mapping.inputs["Vector"])
        streak = m.node("ShaderNodeTexNoise", (-800, -200))
        streak.inputs["Scale"].default_value = 1.0
        streak.inputs["Detail"].default_value = 8.0
        m.link(mapping.outputs["Vector"], streak.inputs["Vector"])
        pattern_out = streak.outputs["Fac"]
    m.link(pattern_out, mix.inputs[0])
    mix.inputs[1].default_value = 0.5
    m.link(fine.outputs["Fac"], mix.inputs[2])
    bump = m.node("ShaderNodeBump", (-200, -300))
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = 0.00001
    m.link(mix.outputs["Value"], bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bsdf.inputs["Normal"])
    if "Coat Normal" in m.bsdf.inputs:
        m.link(bump.outputs["Normal"], m.bsdf.inputs["Coat Normal"])


def mat_aluminium(name: str, color, axis: str = "Y", anodized: bool = True, pattern: str | None = None) -> Mat:
    """Bead-blasted / anodised aluminium with spun (radial) anisotropy."""
    m = Mat(name)
    tint = tuple(min(1.0, c * 1.05) for c in color[:3]) + (1.0,)
    m.set(Base_Color=tint, Metallic=1.0, Roughness=0.32 if anodized else 0.22, Anisotropic=0.65)
    tangent = m.node("ShaderNodeTangent", (-200, -150))
    tangent.direction_type = "RADIAL"
    tangent.axis = axis
    m.link(tangent.outputs["Tangent"], m.bsdf.inputs["Tangent"])
    if anodized:
        # Anodising is a thin oxide layer: a faint dielectric coat on top.
        m.set(Coat_Weight=0.25, Coat_Roughness=0.25, Coat_IOR=1.6)
    if pattern:
        machining_bump(m, pattern, axis)
    else:
        micro_bump(m, scale=9000.0, strength=0.08)
    return m


def mat_polished(name: str, color) -> Mat:
    """Diamond-cut chamfer: bright, nearly mirror aluminium."""
    m = Mat(name)
    tint = tuple(min(1.0, c * 1.18 + 0.05) for c in color[:3]) + (1.0,)
    m.set(Base_Color=tint, Metallic=1.0, Roughness=0.06, Anisotropic=0.0)
    return m


def detail_role_material(role: str, obj_name: str, color) -> Mat:
    if role == detailpass.ROLE_STEEL:
        return mat_basic(f"{obj_name}-steel", (0.62, 0.63, 0.65, 1), 0.2, metallic=1.0)
    if role == detailpass.ROLE_CAVITY:
        return mat_basic(f"{obj_name}-cavity", (0.006, 0.006, 0.007, 1), 0.65)
    if role == detailpass.ROLE_GOLD:
        return mat_basic(f"{obj_name}-gold", (0.9, 0.62, 0.24, 1), 0.22, metallic=1.0)
    if role == detailpass.ROLE_POLISHED:
        return mat_polished(f"{obj_name}-polished", color)
    m = mat_basic(f"{obj_name}-tpe", color, 0.55, coat=0.15)
    micro_bump(m, scale=4000.0, strength=0.05)
    return m


def mat_glass(name: str) -> Mat:
    m = Mat(name)
    m.set(
        Base_Color=(0.96, 0.97, 0.98, 1.0),
        Metallic=0.0,
        Roughness=0.03,
        IOR=1.5,
        Transmission_Weight=1.0,
    )
    return m


def mat_screen_face(name: str, image: bpy.types.Image | None, strength: float = 3.0) -> Mat:
    m = Mat(name)
    m.set(Base_Color=(0.004, 0.004, 0.005, 1.0), Roughness=0.25, Coat_Weight=0.35, Coat_Roughness=0.05)
    if image is not None:
        tex = m.node("ShaderNodeTexImage", (-400, 100))
        tex.image = image
        tex.interpolation = "Cubic"
        m.link(tex.outputs["Color"], m.bsdf.inputs["Emission Color"])
    else:
        # No canvas texture was exported: a procedural purple AMOLED glow.
        coord = m.node("ShaderNodeTexCoord", (-800, 100))
        grad = m.node("ShaderNodeTexGradient", (-600, 100))
        grad.gradient_type = "SPHERICAL"
        mapping = m.node("ShaderNodeMapping", (-700, 100))
        mapping.inputs["Scale"].default_value = (40.0, 40.0, 40.0)
        ramp = m.node("ShaderNodeValToRGB", (-400, 100))
        ramp.color_ramp.elements[0].color = (0.002, 0.002, 0.006, 1)
        ramp.color_ramp.elements[1].color = (0.18, 0.12, 0.6, 1)
        m.link(coord.outputs["Object"], mapping.inputs["Vector"])
        m.link(mapping.outputs["Vector"], grad.inputs["Vector"])
        m.link(grad.outputs["Fac"], ramp.inputs["Fac"])
        m.link(ramp.outputs["Color"], m.bsdf.inputs["Emission Color"])
    m.set(Emission_Strength=strength)
    return m


def mat_pla(name: str, color) -> Mat:
    """Matte PLA with 0.2 mm layer lines along world Z."""
    m = Mat(name)
    m.set(Base_Color=color, Roughness=0.48, Specular_IOR_Level=0.45, Coat_Weight=0.0)
    coord = m.node("ShaderNodeTexCoord", (-900, -300))
    sep = m.node("ShaderNodeSeparateXYZ", (-700, -300))
    m.link(coord.outputs["Object"], sep.inputs["Vector"])
    # sin wave in Z with 0.2 mm period: layer lines of a 0.2 mm layer height.
    mul = m.node("ShaderNodeMath", (-500, -300))
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = 2 * math.pi / 0.0002
    sine = m.node("ShaderNodeMath", (-350, -300))
    sine.operation = "SINE"
    m.link(sep.outputs["Z"], mul.inputs[0])
    m.link(mul.outputs["Value"], sine.inputs[0])
    bump = m.node("ShaderNodeBump", (-100, -300))
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.00003
    m.link(sine.outputs["Value"], bump.inputs["Height"])
    m.link(bump.outputs["Normal"], m.bsdf.inputs["Normal"])
    return m


def mat_basic(name: str, color, roughness: float, metallic: float = 0.0, coat: float = 0.0, image=None) -> Mat:
    m = Mat(name)
    m.set(Base_Color=color, Roughness=roughness, Metallic=metallic, Coat_Weight=coat, Coat_Roughness=0.2)
    if image is not None:
        tex = m.node("ShaderNodeTexImage", (-400, 100))
        tex.image = image
        m.link(tex.outputs["Color"], m.bsdf.inputs["Base Color"])
    return m


def upgrade_materials(meshes: list[bpy.types.Object], screen_strength: float = 3.0) -> dict[str, str]:
    """Replace glTF materials by part kind/finish (or name/colour heuristics)."""
    choices: dict[str, str] = {}
    for obj in meshes:
        kind = str(prop(obj, "kind", "")).lower()
        finish = str(prop(obj, "finish", "")).lower()
        detail = bool(prop(obj, "detail", False))
        name = obj.name.lower()
        color, image = original_inputs(obj)
        luminance = 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2]

        if detail and ("opening" in name):
            m, label = mat_basic(f"{obj.name}-hole", (0.003, 0.003, 0.003, 1), 0.9), "port opening (matte black)"
        elif kind == "screen" or "amoled" in name or "screen" in name or "display" in name:
            if detail or image is not None:
                m, label = mat_screen_face(f"{obj.name}-emissive", image, screen_strength), (
                    "emissive screen (canvas UI texture)" if image else "emissive screen (procedural glow)"
                )
            else:
                m, label = mat_basic(f"{obj.name}-panel", (0.002, 0.002, 0.003, 1), 0.15, coat=1.0), "screen panel (gloss black)"
        elif kind == "glass" or finish == "glass" or "glass" in name:
            m, label = mat_glass(f"{obj.name}-glass"), "cover glass (IOR 1.5, transmission)"
        elif kind.startswith("shell") or name == "case" or "case" in name:
            # The brightness fallback is only for parts without a finish:
            # white/orange plastic shells must not turn into mirror metal.
            if finish in ("metal", "anodized") or (not finish and luminance > 0.25):
                pattern = "lathe" if prop(obj, "shape", "") == "cylinder" else "brushed"
                m, label = mat_aluminium(f"{obj.name}-alu", color, axis="Y", pattern=pattern), (
                    f"anodised aluminium (radial anisotropy, {pattern} machining bump)")
            else:
                m, label = mat_basic(f"{obj.name}-plastic", color, 0.45, coat=0.2), "injection plastic (VDI texture)"
                micro_bump(m, scale=22000.0, strength=0.05)
        elif kind == "button" and finish in ("metal", "anodized"):
            m, label = mat_aluminium(f"{obj.name}-alu", color, axis="X", anodized=True), "aluminium button"
        elif kind == "stand" or "stand" in name:
            m, label = mat_pla(f"{obj.name}-pla", color), "PLA with 0.2 mm layer lines"
        elif kind == "pcb" or finish == "pcb":
            # Solder mask is a thin satin coat: a strong clearcoat turns black
            # boards into mirrors under the softboxes.
            m, label = mat_basic(f"{obj.name}-pcb", color, 0.55, coat=0.2, image=image), "solder mask (satin coat)"
            m.bsdf.inputs["Coat Roughness"].default_value = 0.38
        elif kind in ("chip", "camera", "sensor") or finish == "chip":
            m, label = mat_basic(f"{obj.name}-epoxy", color, 0.5), "epoxy package"
        elif kind == "cable" or finish == "rubber":
            m, label = mat_basic(f"{obj.name}-tpe", color, 0.55, coat=0.15), "TPE / overmold rubber"
            micro_bump(m, scale=4000.0, strength=0.05)
        elif kind == "battery" and "plastic" in finish:
            # e.g. the AIPI Lite's snap-on battery module is the back housing
            m, label = mat_basic(f"{obj.name}-plastic", color, 0.45, coat=0.2), "injection plastic (battery housing)"
            micro_bump(m, scale=22000.0, strength=0.05)
        elif kind == "port" or finish in ("metal", "anodized") or kind == "battery":
            m, label = mat_basic(f"{obj.name}-steel", color, 0.25, metallic=1.0), "plated steel"
        else:
            m, label = mat_basic(f"{obj.name}-plastic", color, 0.5), "generic plastic"

        obj.data.materials.clear()
        roles = list(prop(obj, "detail_roles", []) or [])
        keep_first = bool(prop(obj, "detail_keep_first", False))
        if roles and not keep_first:
            for role in roles:
                obj.data.materials.append(detail_role_material(role, obj.name, color).mat)
            label = "detail: " + ", ".join(roles)
        else:
            obj.data.materials.append(m.mat)
            for role in roles[1:]:
                obj.data.materials.append(detail_role_material(role, obj.name, color).mat)
            if roles[1:]:
                label += " + " + ", ".join(roles[1:])
        if prop(obj, "polished_slot", False):
            obj.data.materials.append(detail_role_material(detailpass.ROLE_POLISHED, obj.name, color).mat)
            label += " + diamond-cut chamfer (polished)"
        choices[obj.name] = label
    return choices


def prep_geometry(meshes: list[bpy.types.Object], detail_pass: bool = True) -> dict:
    """Weld + normals, then the detail pass (detail.py), then edge bevels.

    `meshes` is edited in place: the detail pass deletes the port-opening
    decals it replaces with real receptacles.
    """
    notes: dict = {}
    for obj in meshes:
        shape = str(prop(obj, "shape", "")).lower()
        kind = str(prop(obj, "kind", "")).lower()
        source = str(prop(obj, "source", "")).lower()
        if bool(prop(obj, "detail", False)):
            continue  # flat decals (screen face, port openings)
        if shape == "tube" or kind == "cable":
            clean_mesh(obj, 180.0)
        else:
            clean_mesh(obj, 35.0 if (source == "stl" or kind == "stand") else 30.0)
    if detail_pass:
        notes["detail"] = detailpass.enrich(meshes)
    for obj in meshes:
        shape = str(prop(obj, "shape", "")).lower()
        kind = str(prop(obj, "kind", "")).lower()
        source = str(prop(obj, "source", "")).lower()
        if bool(prop(obj, "detail", False)):
            continue
        if "detail_bevel" in obj.keys():
            width = float(obj["detail_bevel"])
            if width > 0:
                add_bevel(obj, width, segments=2)
            notes[obj.name] = f"detail pass + {width * 1000:.2f} mm micro-bevel"
        elif shape == "tube" or kind == "cable":
            notes[obj.name] = "smooth"
        elif source == "stl" or kind == "stand":
            add_bevel(obj, 0.0003, angle_deg=35.0, segments=2)
            notes[obj.name] = "welded STL + 0.3 mm bevel"
        else:
            add_bevel(obj, 0.00035 if kind != "glass" else 0.0002)
            notes[obj.name] = "welded + bevel (harden normals)"
    bake_booleans(meshes)
    return notes


def bake_booleans(meshes) -> None:
    """Apply the detail pass's EXACT boolean cuts and drop the cutters.

    A live boolean re-evaluates whenever its cutter's world matrix changes, so
    on the turntable (everything parented to a spinning pivot) every frame
    re-ran the exact solver on the CPU while the GPU idled (~3.5 s/frame on a
    4090). Baked once, frames only update instance transforms."""
    cutters = set()
    for obj in [o for o in bpy.context.scene.objects if o.type == "MESH"]:
        for mod in [m for m in obj.modifiers if m.type == "BOOLEAN"]:
            if mod.object is not None:
                cutters.add(mod.object.name)
            with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
                bpy.ops.object.modifier_apply(modifier=mod.name)
    for name in cutters:
        cut = bpy.data.objects.get(name)
        if cut is not None:
            bpy.data.objects.remove(cut, do_unlink=True)
    bpy.context.view_layer.update()


# ---------------------------------------------------------------------------
# Studio


def world_bounds(objs: list[bpy.types.Object]) -> tuple[Vector, Vector]:
    lo = Vector((math.inf,) * 3)
    hi = Vector((-math.inf,) * 3)
    for obj in objs:
        for corner in obj.bound_box:
            p = obj.matrix_world @ Vector(corner)
            lo = Vector(map(min, lo, p))
            hi = Vector(map(max, hi, p))
    return lo, hi


def setup_world(strength: float = 0.25) -> None:
    """Soft studio dome: bright overhead, darker horizon, no image files."""
    world = bpy.data.worlds.new("Studio")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(coord.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    # Generated Z for the world runs 0 (down) .. 1 (up).
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.03, 0.032, 0.036, 1)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = (0.75, 0.77, 0.8, 1)
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def add_area_light(name: str, location: Vector, target: Vector, size: tuple[float, float], energy: float, color=(1, 1, 1)):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = size
    data.energy = energy
    data.color = color
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    direction = target - location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def setup_lights(center: Vector, radius: float, light_scale: float = 1.0) -> None:
    r = max(radius, 0.03)
    s = r / 0.06  # energies tuned for a ~6 cm bounding radius
    # Key: big softbox front-left, high. Fill: front-right, low and weak.
    # Rim: two strips behind for the aluminium edge highlights.
    k = s * s * light_scale
    add_area_light("Key", center + Vector((-5.5 * r, -5.0 * r, 5.0 * r)), center, (4 * r, 3 * r), 3.2 * k)
    add_area_light("Fill", center + Vector((6.0 * r, -4.0 * r, 1.5 * r)), center, (3 * r, 3 * r), 0.7 * k, (0.92, 0.96, 1.0))
    add_area_light("RimL", center + Vector((-4.0 * r, 5.5 * r, 3.0 * r)), center, (0.6 * r, 5 * r), 4.0 * k, (0.95, 0.97, 1.0))
    add_area_light("RimR", center + Vector((4.5 * r, 5.0 * r, 2.0 * r)), center, (0.6 * r, 5 * r), 3.4 * k, (1.0, 0.97, 0.93))
    add_area_light("Top", center + Vector((0, 0, 7.0 * r)), center, (3 * r, 3 * r), 0.8 * k)


def add_ground(z: float, size: float) -> bpy.types.Object:
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z))
    ground = bpy.context.active_object
    ground.name = "ShadowCatcher"
    ground.is_shadow_catcher = True
    m = mat_basic("ground", (0.8, 0.8, 0.8, 1), 0.6)
    ground.data.materials.append(m.mat)
    return ground


def fit_camera(cam: bpy.types.Object, points: list[Vector], target: Vector, azimuth: float, elevation: float,
               aspect: float, margin: float = 0.86, recenter: bool = True) -> float:
    """Place cam at (azimuth, elevation) around target so every point fits.

    With recenter, the aim point is nudged a few times so the projected
    silhouette sits in the middle of the frame. Returns the focus distance.
    """
    az, el = math.radians(azimuth), math.radians(elevation)
    # Front of the device faces -Y in Blender (three's +Z after glTF import).
    direction = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    rot = (-direction).to_track_quat("-Z", "Y")
    cam.rotation_euler = rot.to_euler()
    basis = rot.to_matrix()
    right, up = basis.col[0], basis.col[1]
    fov = cam.data.angle  # sensor_fit AUTO: angle spans the longer side
    tan_long = math.tan(fov / 2) * margin
    tan_x, tan_y = (tan_long, tan_long / aspect) if aspect >= 1 else (tan_long * aspect, tan_long)
    inv = basis.transposed()
    aim = target.copy()
    dist = 0.0
    for _ in range(4 if recenter else 1):
        local = [inv @ (p - aim) for p in points]  # camera space, looking down -Z
        dist = max(max(abs(l.x) / tan_x, abs(l.y) / tan_y) + l.z for l in local)
        if not recenter:
            break
        us = [l.x / (dist - l.z) for l in local]
        vs = [l.y / (dist - l.z) for l in local]
        du, dv = (max(us) + min(us)) / 2, (max(vs) + min(vs)) / 2
        aim = aim + right * (du * dist) + up * (dv * dist)
    cam.location = aim + direction * dist
    return (aim - cam.location).length


def mesh_points(objs: list[bpy.types.Object], limit: int = 40000) -> list[Vector]:
    """World-space vertex samples, for framing tighter than bounding boxes."""
    chunks = []
    for obj in objs:
        n = len(obj.data.vertices)
        if n == 0:
            continue
        co = np.empty(n * 3, dtype=np.float64)
        obj.data.vertices.foreach_get("co", co)
        co = co.reshape(n, 3)
        m = np.array(obj.matrix_world)
        chunks.append(co @ m[:3, :3].T + m[:3, 3])
    pts = np.concatenate(chunks)
    if len(pts) > limit:
        pts = pts[np.linspace(0, len(pts) - 1, limit).astype(int)]
    return [Vector(p) for p in pts]


def bbox_corners(lo: Vector, hi: Vector) -> list[Vector]:
    return [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]


def turntable_corners(points: list[Vector], pivot: Vector, steps: int = 36) -> list[Vector]:
    """Points on the cylinder swept by the model's vertices around the pivot."""
    radius = max((Vector((p.x - pivot.x, p.y - pivot.y))).length for p in points)
    zs = [p.z for p in points]
    ring = []
    for i in range(steps):
        a = 2 * math.pi * i / steps
        for z in (min(zs), max(zs)):
            ring.append(Vector((pivot.x + radius * math.cos(a), pivot.y + radius * math.sin(a), z)))
    return ring


def set_look(scene) -> str:
    scene.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast", "AgX - Base Contrast", "None"):
        try:
            scene.view_settings.look = look
            return look
        except TypeError:
            continue
    return scene.view_settings.look


def configure_render(scene, res: tuple[int, int], samples: int) -> None:
    scene.render.engine = "CYCLES"
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.cycles.film_transparent_glass = False
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.01
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except TypeError:
        pass
    if hasattr(scene.cycles, "denoising_use_gpu"):
        scene.cycles.denoising_use_gpu = True
    scene.cycles.max_bounces = 12
    scene.cycles.glossy_bounces = 6
    scene.cycles.transmission_bounces = 12
    scene.cycles.transparent_max_bounces = 16
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.blur_glossy = 0.5
    scene.render.use_persistent_data = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"


# ---------------------------------------------------------------------------
# Flattening and encoding


def backdrop_colors(spec: str) -> tuple[np.ndarray, np.ndarray]:
    """Centre and edge sRGB colours (0..1) of the radial studio backdrop."""
    if spec == "light":
        return np.array([0.94, 0.94, 0.93]), np.array([0.80, 0.80, 0.79])
    if spec == "dark":
        return np.array([0.17, 0.18, 0.20]), np.array([0.04, 0.04, 0.05])
    h = spec.lstrip("#")
    c = np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)])
    return c, c * 0.75


def flatten(png_path: str, out_path: str, spec: str, fmt: str = "PNG", quality: int = 92) -> None:
    """Alpha-over a rendered RGBA PNG onto a radial backdrop (display space)."""
    img = bpy.data.images.load(png_path, check_existing=False)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    centre, edge = backdrop_colors(spec)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((xx - w * 0.5) / (w * 0.75)) ** 2 + ((yy - h * 0.55) / (h * 0.75)) ** 2)
    t = np.clip(d, 0, 1)[..., None] ** 1.5
    bg = centre * (1 - t) + edge * t
    a = px[..., 3:4]
    rgb = px[..., :3] * a + bg * (1 - a)
    # +-0.5 LSB of noise: stops the dark radial gradient banding in WebP/H.264.
    rgb = rgb + (np.random.default_rng(0).random(rgb.shape, dtype=np.float32) - 0.5) / 255.0
    out = np.concatenate([rgb, np.ones_like(a)], axis=2).astype(np.float32)
    flat = bpy.data.images.new("flat", w, h, alpha=False)
    flat.pixels.foreach_set(out.ravel())
    # Image.save writes the buffer as-is (no second view transform, unlike
    # save_render): the input PNG is already AgX display-referred sRGB.
    flat.filepath_raw = out_path
    flat.file_format = fmt
    try:
        flat.save(filepath=out_path, quality=quality)
    except TypeError:
        flat.save()
    bpy.data.images.remove(img)
    bpy.data.images.remove(flat)


def encode_videos(flat_dir: str, out_dir: str, fps: int) -> dict[str, str]:
    ffmpeg = shutil.which("ffmpeg") or next(
        (p for p in ("/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/usr/bin/ffmpeg") if os.path.exists(p)), None
    )
    if not ffmpeg:
        return {"skipped": "ffmpeg not found; flattened frames left in " + flat_dir}
    pattern = os.path.join(flat_dir, "%04d.png")
    jobs = {
        "turntable.mp4": ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "slow",
                          "-movflags", "+faststart"],
        "turntable.webm": ["-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-crf", "30", "-b:v", "0",
                           "-row-mt", "1"],
    }
    results = {}
    for name, codec in jobs.items():
        target = os.path.join(out_dir, name)
        cmd = [ffmpeg, "-y", "-loglevel", "error", "-framerate", str(fps), "-i", pattern, *codec, target]
        proc = subprocess.run(cmd, capture_output=True, text=True)
        results[name] = "ok" if proc.returncode == 0 else f"failed: {proc.stderr.strip()[:300]}"
    return results


# ---------------------------------------------------------------------------
# Main


def render_still(path: str) -> float:
    scene = bpy.context.scene
    scene.render.filepath = path
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - t0


def reflatten(args: argparse.Namespace, out_dir: str) -> None:
    """Redo the backdrop composite and encodes from existing RGBA renders."""
    hero = os.path.join(out_dir, "hero.png")
    if os.path.exists(hero):
        flatten(hero, os.path.join(out_dir, "hero.webp"), args.backdrop, fmt="WEBP", quality=90)
    frames_dir = os.path.join(out_dir, "frames")
    frames = sorted(f for f in os.listdir(frames_dir) if f.endswith(".png")) if os.path.isdir(frames_dir) else []
    if frames:
        flat_dir = os.path.join(out_dir, "frames-flat")
        os.makedirs(flat_dir, exist_ok=True)
        for name in frames:
            flatten(os.path.join(frames_dir, name), os.path.join(flat_dir, name), args.backdrop)
        flatten(os.path.join(frames_dir, frames[0]), os.path.join(out_dir, "poster.webp"), args.backdrop,
                fmt="WEBP", quality=88)
        print("[render_product] " + json.dumps(encode_videos(flat_dir, out_dir, args.fps)), flush=True)


def main() -> None:
    args = parse_args()
    out_dir = os.path.abspath(args.out)
    os.makedirs(out_dir, exist_ok=True)
    if args.reflatten:
        reflatten(args, out_dir)
        return
    if not args.input:
        raise SystemExit("--in is required unless --reflatten is given")
    report: dict = {"input": os.path.abspath(args.input), "blender": bpy.app.version_string}
    t_start = time.time()

    meshes = import_glb(os.path.abspath(args.input))
    scene = bpy.context.scene
    report["device"] = setup_device(args.cycles_device)
    if args.require_device and not report["device"].upper().startswith(args.cycles_device.upper()):
        raise SystemExit(f"[render_product] --require-device: wanted {args.cycles_device}, got {report['device']}")
    sidecar = os.path.splitext(os.path.abspath(args.input))[0] + ".parts.json"
    orientation = "upright"
    if os.path.exists(sidecar):
        with open(sidecar) as fh:
            orientation = json.load(fh).get("orientation", "upright")
    if args.elevation is None:
        args.elevation = 34.0 if orientation == "flat" else 18.0
    report["orientation"] = orientation
    t_geo = time.time()
    report["geometry"] = prep_geometry(meshes, detail_pass=not args.no_detail)
    report["geometry_seconds"] = round(time.time() - t_geo, 1)
    report["materials"] = upgrade_materials(meshes, args.screen)
    for obj in meshes:
        obj.visible_shadow = prop(obj, "kind", "") != "glass"  # Cycles glass shadows read as solid black

    lo, hi = world_bounds(meshes)
    center = (lo + hi) / 2
    radius = (hi - lo).length / 2
    report["bounds_mm"] = [round(v * 1000, 1) for v in (hi - lo)]

    setup_world(0.08 * args.light)
    setup_lights(center, radius, args.light)
    add_ground(lo.z, radius * 60)
    report["look"] = set_look(scene)

    # Turntable pivot: every mesh under one empty at the footprint centre.
    pivot = bpy.data.objects.new("Turntable", None)
    scene.collection.objects.link(pivot)
    pivot.location = Vector((center.x, center.y, lo.z))
    bpy.context.view_layer.update()
    # All meshes, including hidden boolean cutters from the detail pass, so
    # holes turn with the shells they cut.
    for obj in [o for o in scene.objects if o.type == "MESH" and o.name != "ShadowCatcher"]:
        world = obj.matrix_world.copy()
        obj.parent = pivot
        obj.matrix_world = world

    cam_data = bpy.data.cameras.new("Camera")
    cam_data.lens = args.lens
    cam_data.sensor_width = 36
    cam_data.clip_start = 0.001
    cam_data.clip_end = 50
    cam = bpy.data.objects.new("Camera", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    report["renders"] = {}

    if not args.no_hero:
        res = parse_res(args.res)
        configure_render(scene, res, args.samples)
        aim = center.copy()
        dist = fit_camera(cam, mesh_points(meshes), aim, args.azimuth, args.elevation, res[0] / res[1],
                          margin=args.margin)
        fstop = None
        if args.dof > 0:
            # Small products sit close to an 85 mm lens, where a fixed f-stop
            # leaves only a few mm sharp (a flat dev board went soft at both
            # ends). Stop down until the depth of field covers ~85% of the
            # product's depth along the view: DOF ~= 2*N*c*u^2/f^2.
            bpy.context.view_layer.update()  # fit_camera moved the camera; refresh matrix_world
            view = (cam.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()
            depths = [(p - cam.matrix_world.translation).dot(view) for p in mesh_points(meshes)]
            span = max(depths) - min(depths)
            focal, coc = cam_data.lens / 1000.0, 0.03e-3 * cam_data.sensor_width / 36.0
            needed = 0.85 * span * focal ** 2 / (2 * coc * dist ** 2)
            fstop = round(min(32.0, max(args.dof, needed)), 1)
            cam_data.dof.use_dof = True
            cam_data.dof.focus_distance = (max(depths) + min(depths)) / 2
            cam_data.dof.aperture_fstop = fstop
        hero = os.path.join(out_dir, "hero.png")
        secs = render_still(hero)
        flatten(hero, os.path.join(out_dir, "hero.webp"), args.backdrop, fmt="WEBP", quality=90)
        report["renders"]["hero"] = {"res": args.res, "samples": args.samples, "seconds": round(secs, 1),
                                      "dof_fstop": fstop}
        print(f"[render_product] hero {args.res} @ {args.samples} spp in {secs:.1f}s -> {hero}", flush=True)
        cam_data.dof.use_dof = False

    if not args.no_turntable and args.frames > 0:
        tres = parse_res(args.turntable_res) if args.turntable_res else (
            parse_res(args.res)[0] // 2, parse_res(args.res)[1] // 2)
        tsamples = args.turntable_samples or max(32, args.samples // 2)
        configure_render(scene, tres, tsamples)
        fit_camera(cam, turntable_corners(mesh_points(meshes), pivot.location), center, args.azimuth * 0.5,
                   args.elevation, tres[0] / tres[1], margin=0.9, recenter=False)
        frames_dir = os.path.join(out_dir, "frames")
        flat_dir = os.path.join(out_dir, "frames-flat")
        os.makedirs(frames_dir, exist_ok=True)
        os.makedirs(flat_dir, exist_ok=True)
        t0 = time.time()
        for i in range(args.frames):
            pivot.rotation_euler = (0, 0, 2 * math.pi * i / args.frames)
            frame_png = os.path.join(frames_dir, f"{i + 1:04d}.png")
            render_still(frame_png)
            flatten(frame_png, os.path.join(flat_dir, f"{i + 1:04d}.png"), args.backdrop)
            print(f"[render_product] frame {i + 1}/{args.frames} ({time.time() - t0:.0f}s)", flush=True)
        secs = time.time() - t0
        flatten(os.path.join(frames_dir, "0001.png"), os.path.join(out_dir, "poster.webp"), args.backdrop,
                fmt="WEBP", quality=88)
        report["renders"]["turntable"] = {
            "frames": args.frames, "fps": args.fps, "res": f"{tres[0]}x{tres[1]}", "samples": tsamples,
            "seconds": round(secs, 1), "seconds_per_frame": round(secs / args.frames, 2),
            "encode": encode_videos(flat_dir, out_dir, args.fps),
        }
        pivot.rotation_euler = (0, 0, 0)

    if args.save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "scene.blend"))
    report["total_seconds"] = round(time.time() - t_start, 1)
    with open(os.path.join(out_dir, "render-report.json"), "w") as fh:
        json.dump(report, fh, indent=2)
    print("[render_product] " + json.dumps({k: report[k] for k in ("device", "renders", "total_seconds")}), flush=True)


if __name__ == "__main__":
    main()
