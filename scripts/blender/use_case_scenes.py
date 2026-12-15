"""In-place scene renders for the /uses pages and the homepage hero.

Each use case's featured device, using the same model the site's 3D viewer
loads (site/public/renders/<id>/model.glb, or bench/counter/model.glb for the
StopWatch), placed into a procedural room built here in bpy: a fridge door, a
desk, a keyring, a jeans pocket, a shelf. No downloads, no HDRIs, no photos.

    python3 scripts/blender/use_case_scenes.py [slug ...] [--preview] [--publish]
        [--samples 256] [--res 1600x1200] [--out DIR] [--blender PATH] [--cycles-device AUTO]

Run with the system Python (needs Pillow). For each slug it paints the screen
texture with Pillow, renders the scene with `blender -b -P <this file>`, and
writes <slug>.webp (1600x1200) and <slug>-960.webp (960x720) into
$OUT/<slug>/ (default $TMPDIR/hackshop-scenes). --publish copies both into
site/public/scenes/. --preview renders 800x600 at 48 spp for framing checks.

The screens are illustrative content that matches each page's copy (a family
calendar, a face, "Hold to talk"); they are not screenshots of real firmware.
Props that are not catalog items (the fridge ledge, the keyring loop) are
labelled in the site's alt text. On macOS a sandboxed shell can hide the Metal
GPU from Blender; the render then runs on the CPU (slow but identical).
"""

from __future__ import annotations

import math
import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PUBLIC = ROOT / "site" / "public"

SLUGS = [
    "fridge-calendar",
    "desk-buddy",
    "ai-charm",
    "muse-stopwatch",
    "claude-lamp",
    "push-to-talk-remote",
    "old-echo-muse-speaker",
]

# Screen texture size per slug (matches each face's aspect ratio).
SCREEN_SIZE = {
    "fridge-calendar": (1536, 1002),
    "desk-buddy": (1280, 960),
    "ai-charm": (768, 768),
    "muse-stopwatch": (768, 768),
    "claude-lamp": (540, 966),
    "push-to-talk-remote": (540, 966),
    "old-echo-muse-speaker": (1600, 800),
}


# ===========================================================================
# Driver (system Python + Pillow)


def _font(size: int, weight: str = "regular"):
    from PIL import ImageFont

    base = "/System/Library/Fonts/Supplemental"
    names = {"regular": "Arial.ttf", "bold": "Arial Bold.ttf", "rounded": "Arial Rounded Bold.ttf"}
    try:
        return ImageFont.truetype(os.path.join(base, names[weight]), size)
    except OSError:
        return ImageFont.load_default(size)


def _gradient(size, top, bottom, radial=False):
    from PIL import Image

    w, h = size
    img = Image.new("RGB", size)
    px = img.load()
    for y in range(h):
        for x in range(w):
            if radial:
                t = min(1.0, math.hypot(x - w / 2, y - h / 2) / (min(w, h) / 2))
            else:
                t = y / max(1, h - 1)
            px[x, y] = tuple(int(a + (b - a) * t) for a, b in zip(top, bottom))
    return img


def _center_text(d, cx, y, text, font, fill):
    box = d.textbbox((0, 0), text, font=font)
    d.text((cx - (box[2] - box[0]) / 2 - box[0], y), text, font=font, fill=fill)


def _mic(d, cx, cy, s, fill, width):
    """Microphone glyph centred on (cx, cy), s = capsule half-width."""
    d.rounded_rectangle([cx - s, cy - 2.0 * s, cx + s, cy + 0.6 * s], radius=s, fill=fill)
    d.arc([cx - 1.7 * s, cy - 1.2 * s, cx + 1.7 * s, cy + 1.5 * s], 0, 180, fill=fill, width=width)
    d.line([cx, cy + 1.5 * s, cx, cy + 2.2 * s], fill=fill, width=width)
    d.line([cx - 0.9 * s, cy + 2.2 * s, cx + 0.9 * s, cy + 2.2 * s], fill=fill, width=width)


def paint_screen(slug: str, path: Path) -> None:
    """Illustrative screen content consistent with each page's copy."""
    from PIL import Image, ImageDraw

    size = SCREEN_SIZE[slug]
    w, h = size
    if slug == "fridge-calendar":
        # 7.5" black-and-white e-paper: today's plan and a note for the family.
        paper, ink = (228, 228, 220), (22, 22, 22)
        img = Image.new("RGB", size, paper)
        d = ImageDraw.Draw(img)
        d.rectangle([0, 0, w, 176], fill=ink)
        d.text((60, 40), "TUESDAY 15", font=_font(96, "bold"), fill=paper)
        # sun + temperature, top right
        d.ellipse([1270, 52, 1342, 124], outline=paper, width=10)
        for k in range(8):
            a = k * math.pi / 4
            d.line([1306 + 52 * math.cos(a), 88 + 52 * math.sin(a), 1306 + 66 * math.cos(a), 88 + 66 * math.sin(a)],
                   fill=paper, width=8)
        d.text((1382, 46), "14°", font=_font(84, "bold"), fill=paper)
        rows = [("7:30", "School run"), ("12:15", "Dentist (Dad)"), ("16:00", "Football, Leo"), ("18:30", "Pasta night")]
        y = 214
        for t, what in rows:
            d.text((60, y), t, font=_font(74, "bold"), fill=ink)
            d.text((300, y), what, font=_font(74), fill=ink)
            y += 170
            d.line([60, y - 34, 980, y - 34], fill=(120, 120, 116), width=5)
        d.rounded_rectangle([1030, 222, 1476, 900], radius=28, outline=ink, width=8)
        d.text((1074, 256), "NOTE", font=_font(64, "bold"), fill=ink)
        for i, line in enumerate(["Milk", "+ eggs", "", "Leo:", "kit bag!"]):
            d.text((1074, 360 + i * 96), line, font=_font(70), fill=ink)
    elif slug == "desk-buddy":
        # A Stack-chan style face: two eyes and a mouth on black.
        img = Image.new("RGB", size, (0, 0, 0))
        d = ImageDraw.Draw(img)
        for cx in (380, 900):
            d.ellipse([cx - 105, 290, cx + 105, 500], fill=(250, 250, 250))
        d.rounded_rectangle([470, 650, 810, 712], radius=31, fill=(250, 250, 250))
    elif slug == "ai-charm":
        # A glowing round face (the Muse avatar idea), no text.
        img = _gradient(size, (150, 110, 255), (24, 12, 70), radial=True)
        d = ImageDraw.Draw(img)
        for cx in (300, 468):
            d.ellipse([cx - 34, 268, cx + 34, 392], fill=(255, 255, 255))
        d.arc([270, 340, 498, 540], 20, 160, fill=(255, 255, 255), width=24)
    elif slug == "muse-stopwatch":
        # Pocket push-to-talk remote.
        img = _gradient(size, (18, 40, 46), (4, 8, 12), radial=True)
        d = ImageDraw.Draw(img)
        for r, c in ((180, (28, 90, 84)), (140, (34, 130, 118))):
            d.ellipse([384 - r, 290 - r, 384 + r, 290 + r], outline=c, width=12)
        d.ellipse([384 - 104, 290 - 104, 384 + 104, 290 + 104], fill=(64, 222, 190))
        _mic(d, 384, 288, 28, (8, 30, 30), 14)
        _center_text(d, 384, 492, "Hold to talk", _font(72, "bold"), (240, 250, 248))
    elif slug == "claude-lamp":
        # The stick "lights up" when an approval is waiting. It lies on its side in the
        # scene, so the UI is drawn landscape (as a rotated StickC UI would be) and turned
        # to the portrait panel: the text's top ends up on the panel's right edge.
        land = _gradient((h, w), (255, 182, 96), (238, 100, 34))
        d = ImageDraw.Draw(land)
        ink = (44, 18, 6)
        d.ellipse([60, 50, 200, 190], fill=(255, 246, 232))
        for cx in (110, 150):
            d.ellipse([cx - 12, 98, cx + 12, 128], fill=ink)
        d.arc([100, 128, 160, 168], 20, 160, fill=ink, width=9)
        d.text((232, 74), "Claude needs you", font=_font(80, "bold"), fill=ink)
        # no on-screen buttons: the StickC Plus2's big front button answers
        _center_text(d, h // 2, 230, "Approve?", _font(196, "bold"), (255, 251, 242))
        img = land.rotate(-90, expand=True)
    elif slug == "push-to-talk-remote":
        img = _gradient(size, (16, 24, 58), (8, 10, 24))
        d = ImageDraw.Draw(img)
        d.ellipse([270 - 175, 360 - 175, 270 + 175, 360 + 175], outline=(70, 110, 255), width=14)
        d.ellipse([270 - 135, 360 - 135, 270 + 135, 360 + 135], fill=(84, 132, 255))
        _mic(d, 270, 350, 36, (255, 255, 255), 16)
        _center_text(d, 270, 610, "Hold", _font(110, "bold"), (240, 244, 255))
        _center_text(d, 270, 740, "to talk", _font(96, "bold"), (240, 244, 255))
    elif slug == "old-echo-muse-speaker":
        # Local wake word: clock plus a listening meter.
        img = _gradient(size, (16, 26, 56), (34, 48, 98))
        d = ImageDraw.Draw(img)
        d.text((96, 150), "7:42", font=_font(300, "bold"), fill=(246, 246, 250))
        d.text((110, 520), "Tue 15 Dec", font=_font(84), fill=(186, 196, 226))
        heights = [120, 230, 350, 270, 430, 310, 210, 290, 150]
        x0 = 1190 - (len(heights) * 70 - 30) / 2
        for i, bh in enumerate(heights):
            x = x0 + i * 70
            d.rounded_rectangle([x, 380 - bh / 2, x + 40, 380 + bh / 2], radius=20, fill=(96, 226, 236))
        _center_text(d, 1190, 640, "Listening…", _font(76, "bold"), (230, 240, 255))
        _center_text(d, 1190, 70, "“Hey Muse”", _font(66), (186, 196, 226))
    else:
        raise SystemExit(f"unknown slug {slug}")
    img.save(path)


def driver(argv: list[str]) -> None:
    import argparse

    from PIL import Image

    p = argparse.ArgumentParser(prog="use_case_scenes.py")
    p.add_argument("slugs", nargs="*", default=SLUGS)
    p.add_argument("--out", default=os.path.join(os.environ.get("TMPDIR", "/tmp"), "hackshop-scenes"))
    p.add_argument("--samples", type=int, default=256)
    p.add_argument("--res", default="1600x1200")
    p.add_argument("--preview", action="store_true", help="800x600 @ 48 spp")
    p.add_argument("--publish", action="store_true", help="copy the WebPs into site/public/scenes/")
    p.add_argument("--blender", default=shutil.which("blender") or "/opt/homebrew/bin/blender")
    p.add_argument("--cycles-device", default="AUTO")
    p.add_argument("--quality", type=int, default=88, help="WebP quality")
    p.add_argument("--save-blend", action="store_true", help="keep scene.blend next to the render")
    args = p.parse_args(argv)
    if args.preview:
        args.samples, args.res = 48, "800x600"
    for slug in args.slugs:
        if slug not in SLUGS:
            raise SystemExit(f"unknown slug {slug}; choose from {', '.join(SLUGS)}")
        out = Path(args.out) / slug
        out.mkdir(parents=True, exist_ok=True)
        screen = out / "screen.png"
        paint_screen(slug, screen)
        png = out / "render.png"
        cmd = [args.blender, "-b", "--factory-startup", "-P", str(Path(__file__).resolve()), "--",
               "--scene", slug, "--screen", str(screen), "--out", str(png), "--samples", str(args.samples),
               "--res", args.res, "--backend", args.cycles_device] + (["--save-blend"] if args.save_blend else [])
        print(f"[scenes] {slug}: rendering ({args.res} @ {args.samples} spp)", flush=True)
        log = subprocess.run(cmd, capture_output=True, text=True)
        tail = "\n".join(line for line in log.stdout.splitlines() if line.startswith("[scene]"))
        if tail:
            print(tail, flush=True)
        if log.returncode != 0 or not png.exists():
            sys.stderr.write(log.stdout[-4000:] + log.stderr[-4000:])
            raise SystemExit(f"[scenes] {slug}: blender failed ({log.returncode})")
        img = Image.open(png).convert("RGB")
        full = out / f"{slug}.webp"
        small = out / f"{slug}-960.webp"
        img.save(full, "WEBP", quality=args.quality, method=6)
        img.resize((960, round(960 * img.height / img.width)), Image.LANCZOS).save(
            small, "WEBP", quality=args.quality, method=6)
        print(f"[scenes] {slug}: {full} ({full.stat().st_size // 1024} KB), {small.name} "
              f"({small.stat().st_size // 1024} KB)", flush=True)
        if args.publish:
            dest = PUBLIC / "scenes"
            dest.mkdir(parents=True, exist_ok=True)
            shutil.copy2(full, dest / full.name)
            shutil.copy2(small, dest / small.name)
            print(f"[scenes] {slug}: published to {dest}", flush=True)


# ===========================================================================
# Blender side


def blender_main(argv: list[str]) -> None:  # noqa: C901 (one scene table)
    import argparse
    import time

    import bmesh
    import bpy
    from mathutils import Matrix, Vector

    sys.path.insert(0, str(HERE))
    import render_product as rp  # reuse device setup, materials, lights and the AgX look

    p = argparse.ArgumentParser(prog="use_case_scenes.py (blender)")
    p.add_argument("--scene", required=True)
    p.add_argument("--screen", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--samples", type=int, default=256)
    p.add_argument("--res", default="1600x1200")
    p.add_argument("--backend", default="AUTO")  # not --cycles-device: Blender itself parses that flag
    p.add_argument("--save-blend", action="store_true")
    args = p.parse_args(argv)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    coll = scene.collection

    # ------------------------------------------------------------------ helpers

    def V(*xyz):
        return Vector(xyz)

    def link(obj):
        coll.objects.link(obj)
        return obj

    def mesh_obj(name, bm, material, smooth=False):
        me = bpy.data.meshes.new(name)
        bm.normal_update()
        bm.to_mesh(me)
        bm.free()
        if smooth:
            me.shade_smooth()
        if material is not None:
            for m in material if isinstance(material, (list, tuple)) else [material]:
                me.materials.append(m.mat if hasattr(m, "mat") else m)
        return link(bpy.data.objects.new(name, me))

    def rbox(name, size, loc, material, bevel=0.002, segments=3, rot=(0, 0, 0)):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = V(v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.49), segments=segments,
                            profile=0.5, affect="EDGES")
        obj = mesh_obj(name, bm, material, smooth=bevel > 0)
        if bevel > 0:
            obj.data.set_sharp_from_angle(angle=math.radians(40))
        obj.location = loc
        obj.rotation_euler = rot
        return obj

    def cyl(name, radius, depth, loc, material, verts=64, rot=(0, 0, 0), bevel=0.0, radius2=None):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=radius,
                              radius2=radius if radius2 is None else radius2, depth=depth)
        if bevel > 0:
            rim = [e for e in bm.edges if not e.is_manifold or len(e.link_faces) == 2 and
                   abs(e.link_faces[0].normal.z) > 0.9 and abs(e.link_faces[1].normal.z) < 0.9 or
                   abs(e.link_faces[1].normal.z) > 0.9 and abs(e.link_faces[0].normal.z) < 0.9]
            bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=3, profile=0.5, affect="EDGES")
        obj = mesh_obj(name, bm, material, smooth=True)
        obj.data.set_sharp_from_angle(angle=math.radians(40))
        obj.location = loc
        obj.rotation_euler = rot
        return obj

    def torus(name, major, minor, loc, material, rot=(0, 0, 0), seg=96, ring=24):
        bm = bmesh.new()
        verts = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            row = []
            for j in range(ring):
                b = 2 * math.pi * j / ring
                r = major + minor * math.cos(b)
                row.append(bm.verts.new((r * math.cos(a), r * math.sin(a), minor * math.sin(b))))
            verts.append(row)
        for i in range(seg):
            for j in range(ring):
                bm.faces.new((verts[i][j], verts[(i + 1) % seg][j], verts[(i + 1) % seg][(j + 1) % ring],
                              verts[i][(j + 1) % ring]))
        obj = mesh_obj(name, bm, material, smooth=True)
        obj.location = loc
        obj.rotation_euler = rot
        return obj

    def extrude(name, outline, thickness, loc, material, rot=(0, 0, 0), bevel=0.0):
        """Prism from a 2D outline (x, y) in metres, thickness along +z."""
        bm = bmesh.new()
        bottom = [bm.verts.new((x, y, 0.0)) for x, y in outline]
        face = bm.faces.new(bottom)
        if face.normal.z > 0:
            face.normal_flip()
        ext = bmesh.ops.extrude_face_region(bm, geom=[face])
        top = [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]
        for v in top:
            v.co.z = thickness
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-9],
                            offset=bevel, segments=2, profile=0.5, affect="EDGES")
        obj = mesh_obj(name, bm, material, smooth=bevel > 0)
        if bevel > 0:
            obj.data.set_sharp_from_angle(angle=math.radians(35))
        obj.location = loc
        obj.rotation_euler = rot
        return obj

    def boolean_cut(target, cutter):
        mod = target.modifiers.new("cut", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.solver = "EXACT"
        mod.object = cutter
        with bpy.context.temp_override(object=target, active_object=target, selected_objects=[target]):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter, do_unlink=True)

    def srgb(hexcolor):
        return rp.hex_linear(hexcolor)

    def plain(name, color, rough=0.5, metal=0.0, coat=0.0, sheen=0.0, bump=0.0, bump_scale=3000.0):
        m = rp.Mat(name)
        m.set(Base_Color=srgb(color) if isinstance(color, str) else color, Roughness=rough, Metallic=metal,
              Coat_Weight=coat, Sheen_Weight=sheen)
        if bump:
            rp.micro_bump(m, scale=bump_scale, strength=bump)
        return m

    def wood(name, light, dark, rough=0.45, coat=0.25, grain=4.0):
        """Plank grain along X: wave bands every few mm, warped by stretched noise, plus plank-scale tone."""
        m = rp.Mat(name)
        coord = m.node("ShaderNodeTexCoord")
        mapping = m.node("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (1.2, 40.0, 40.0)
        wave = m.node("ShaderNodeTexWave")
        wave.wave_type = "BANDS"
        wave.bands_direction = "Y"
        wave.inputs["Scale"].default_value = grain
        wave.inputs["Distortion"].default_value = 11.0
        wave.inputs["Detail"].default_value = 4.0
        wave.inputs["Detail Scale"].default_value = 2.0
        tone = m.node("ShaderNodeTexNoise")
        tone.inputs["Scale"].default_value = 0.6
        tone.inputs["Detail"].default_value = 4.0
        m.link(coord.outputs["Object"], mapping.inputs["Vector"])
        m.link(mapping.outputs["Vector"], wave.inputs["Vector"])
        m.link(mapping.outputs["Vector"], tone.inputs["Vector"])
        mix = m.node("ShaderNodeMix")
        mix.data_type = "FLOAT"
        mix.inputs["Factor"].default_value = 0.55
        m.link(wave.outputs["Fac"], mix.inputs["A"])
        m.link(tone.outputs["Fac"], mix.inputs["B"])
        ramp = m.node("ShaderNodeValToRGB")
        lo_, hi_ = srgb(dark), srgb(light)
        ramp.color_ramp.elements[0].position = 0.2
        ramp.color_ramp.elements[0].color = tuple(a * 0.6 + b * 0.4 for a, b in zip(lo_, hi_))
        ramp.color_ramp.elements[1].position = 0.8
        ramp.color_ramp.elements[1].color = hi_
        m.link(mix.outputs["Result"], ramp.inputs["Fac"])
        m.link(ramp.outputs["Color"], m.bsdf.inputs["Base Color"])
        bump = m.node("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.05
        bump.inputs["Distance"].default_value = 0.0002
        m.link(wave.outputs["Fac"], bump.inputs["Height"])
        m.link(bump.outputs["Normal"], m.bsdf.inputs["Normal"])
        m.set(Roughness=rough, Coat_Weight=coat, Coat_Roughness=0.2)
        return m

    def fabric(name, color, weave=900.0, rough=0.85, sheen=0.6, variation=0.12, color2=None):
        """Upholstery / textile: fine two-direction weave bump, soft colour variation, sheen."""
        m = rp.Mat(name)
        coord = m.node("ShaderNodeTexCoord")
        waves = []
        for direction in ("X", "Y"):
            w = m.node("ShaderNodeTexWave")
            w.wave_type = "BANDS"
            w.bands_direction = direction
            w.inputs["Scale"].default_value = weave
            w.inputs["Distortion"].default_value = 0.6
            m.link(coord.outputs["Object"], w.inputs["Vector"])
            waves.append(w)
        mult = m.node("ShaderNodeMath")
        mult.operation = "MULTIPLY"
        m.link(waves[0].outputs["Fac"], mult.inputs[0])
        m.link(waves[1].outputs["Fac"], mult.inputs[1])
        noise = m.node("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 18.0
        noise.inputs["Detail"].default_value = 8.0
        m.link(coord.outputs["Object"], noise.inputs["Vector"])
        ramp = m.node("ShaderNodeValToRGB")
        base = srgb(color)
        alt = srgb(color2) if color2 else tuple(c * (1 - variation) for c in base[:3]) + (1,)
        ramp.color_ramp.elements[0].color = alt
        ramp.color_ramp.elements[1].color = base
        m.link(noise.outputs["Fac"], ramp.inputs["Fac"])
        m.link(ramp.outputs["Color"], m.bsdf.inputs["Base Color"])
        bump = m.node("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.35
        bump.inputs["Distance"].default_value = 0.0003
        m.link(mult.outputs["Value"], bump.inputs["Height"])
        m.link(bump.outputs["Normal"], m.bsdf.inputs["Normal"])
        m.set(Roughness=rough, Sheen_Weight=sheen, Sheen_Roughness=0.4)
        return m

    def denim(name):
        """Indigo 3x1 twill: diagonal bands, white weft speckle, faded noise."""
        m = rp.Mat(name)
        coord = m.node("ShaderNodeTexCoord")
        mapping = m.node("ShaderNodeMapping")
        mapping.inputs["Rotation"].default_value = (0, 0, math.radians(-30))
        wave = m.node("ShaderNodeTexWave")
        wave.wave_type = "BANDS"
        wave.bands_direction = "X"
        wave.inputs["Scale"].default_value = 520.0
        wave.inputs["Distortion"].default_value = 0.8
        wave.inputs["Detail"].default_value = 1.0
        speck = m.node("ShaderNodeTexNoise")
        speck.inputs["Scale"].default_value = 1800.0
        fade = m.node("ShaderNodeTexNoise")
        fade.inputs["Scale"].default_value = 7.0
        fade.inputs["Detail"].default_value = 6.0
        for n in (wave, speck):
            m.link(mapping.outputs["Vector"], n.inputs["Vector"])
        m.link(coord.outputs["Object"], mapping.inputs["Vector"])
        m.link(coord.outputs["Object"], fade.inputs["Vector"])
        mix1 = m.node("ShaderNodeMix")
        mix1.data_type = "FLOAT"
        mix1.inputs["Factor"].default_value = 0.35
        m.link(wave.outputs["Fac"], mix1.inputs["A"])
        m.link(speck.outputs["Fac"], mix1.inputs["B"])
        mix2 = m.node("ShaderNodeMix")
        mix2.data_type = "FLOAT"
        mix2.inputs["Factor"].default_value = 0.3
        m.link(mix1.outputs["Result"], mix2.inputs["A"])
        m.link(fade.outputs["Fac"], mix2.inputs["B"])
        ramp = m.node("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.3
        ramp.color_ramp.elements[0].color = srgb("#14233f")
        ramp.color_ramp.elements[1].position = 0.78
        ramp.color_ramp.elements[1].color = srgb("#5a74a0")
        m.link(mix2.outputs["Result"], ramp.inputs["Fac"])
        m.link(ramp.outputs["Color"], m.bsdf.inputs["Base Color"])
        bump = m.node("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.45
        bump.inputs["Distance"].default_value = 0.00025
        m.link(wave.outputs["Fac"], bump.inputs["Height"])
        m.link(bump.outputs["Normal"], m.bsdf.inputs["Normal"])
        m.set(Roughness=0.9, Sheen_Weight=0.4, Sheen_Roughness=0.5)
        return m

    def brushed_steel(name, color="#b9bcbf", rough=0.32):
        m = rp.Mat(name)
        m.set(Base_Color=srgb(color), Metallic=1.0, Roughness=rough, Anisotropic=0.6)
        coord = m.node("ShaderNodeTexCoord")
        mapping = m.node("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (2.0, 2.0, 900.0)
        noise = m.node("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 3.0
        noise.inputs["Detail"].default_value = 10.0
        m.link(coord.outputs["Object"], mapping.inputs["Vector"])
        m.link(mapping.outputs["Vector"], noise.inputs["Vector"])
        bump = m.node("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.08
        bump.inputs["Distance"].default_value = 0.0001
        m.link(noise.outputs["Fac"], bump.inputs["Height"])
        m.link(bump.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    def emissive_image(name, image, strength, paper=False, flip_v=False):
        m = rp.Mat(name)
        tex = m.node("ShaderNodeTexImage")
        tex.image = image
        tex.interpolation = "Cubic"
        if flip_v:
            # export-glb.ts pre-flips texture rows, so these faces carry v-flipped UVs
            uvn = m.node("ShaderNodeUVMap")
            mapping = m.node("ShaderNodeMapping")
            mapping.inputs["Location"].default_value = (0, 1, 0)
            mapping.inputs["Scale"].default_value = (1, -1, 1)
            m.link(uvn.outputs["UV"], mapping.inputs["Vector"])
            m.link(mapping.outputs["Vector"], tex.inputs["Vector"])
        if paper:
            # E-paper is reflective: the image is the albedo; a faint emission keeps it legible.
            m.link(tex.outputs["Color"], m.bsdf.inputs["Base Color"])
            m.link(tex.outputs["Color"], m.bsdf.inputs["Emission Color"])
            m.set(Roughness=0.85, Emission_Strength=strength)
        else:
            m.set(Base_Color=(0.004, 0.004, 0.005, 1), Roughness=0.2, Coat_Weight=0.4, Coat_Roughness=0.04,
                  Emission_Strength=strength)
            m.link(tex.outputs["Color"], m.bsdf.inputs["Emission Color"])
        return m

    def look_at(obj, target):
        direction = Vector(target) - obj.location
        obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    def camera(loc, target, lens=50.0, fstop=0.0, focus=None):
        data = bpy.data.cameras.new("Camera")
        data.lens = lens
        data.sensor_width = 36
        data.clip_start = 0.005
        data.clip_end = 30
        cam = link(bpy.data.objects.new("Camera", data))
        cam.location = loc
        look_at(cam, target)
        scene.camera = cam
        if fstop > 0:
            data.dof.use_dof = True
            data.dof.aperture_fstop = fstop
            data.dof.focus_distance = ((Vector(focus) if focus else Vector(target)) - Vector(loc)).length
        return cam

    def frame(loc, points, margin=0.9, fstop=0.0, focus=None, aspect=4 / 3):
        """Camera at loc, aimed and zoomed so every point fits inside margin of the frame."""
        cam = camera(loc, sum((Vector(p) for p in points), Vector()) / len(points), 50.0, fstop, focus)
        pts = [Vector(p) for p in points]
        for _ in range(6):
            bpy.context.view_layer.update()
            inv = cam.matrix_world.inverted()
            proj = [(q.x / -q.z, q.y / -q.z) for q in (inv @ p for p in pts)]
            xs, ys = [a for a, _ in proj], [b for _, b in proj]
            cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
            aim = cam.matrix_world.to_3x3() @ Vector((cx, cy, -1.0))
            look_at(cam, cam.location + aim)
        half = max((max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2 * aspect)
        cam.data.lens = 18.0 / (half / margin)
        return cam

    def area(name, loc, target, size, energy, color=(1, 1, 1)):
        return rp.add_area_light(name, Vector(loc), Vector(target), size, energy, color)

    def point(name, loc, energy, radius=0.05, color=(1, 1, 1)):
        data = bpy.data.lights.new(name, "POINT")
        data.energy = energy
        data.shadow_soft_size = radius
        data.color = color
        obj = link(bpy.data.objects.new(name, data))
        obj.location = loc
        return obj

    def spot(name, loc, target, energy, angle=60, blend=0.6, radius=0.03, color=(1, 1, 1)):
        data = bpy.data.lights.new(name, "SPOT")
        data.energy = energy
        data.spot_size = math.radians(angle)
        data.spot_blend = blend
        data.shadow_soft_size = radius
        data.color = color
        obj = link(bpy.data.objects.new(name, data))
        obj.location = loc
        look_at(obj, target)
        return obj

    def world(color, strength):
        w = bpy.data.worlds.new("Room")
        scene.world = w
        w.use_nodes = True
        bg = w.node_tree.nodes.get("Background")
        bg.inputs["Color"].default_value = srgb(color) if isinstance(color, str) else color
        bg.inputs["Strength"].default_value = strength

    # ------------------------------------------------------------------ devices

    # n: screen normal and u: screen "up" as imported; the rig rotates the model
    # so the screen faces -Y (towards a camera at -Y) with its top at +Z.
    c15, s15 = math.cos(math.radians(15)), math.sin(math.radians(15))
    DEVICES = {
        "seeed-reterminal-e1001": dict(
            glb="renders/seeed-reterminal-e1001/model.glb", flip_v=True, n=(0, -1, 0), u=(0, 0, 1),
            drop=["included-stand"], face="epaper-face", paper=True, strength=0.18),
        "m5stack-cores3": dict(
            glb="renders/m5stack-cores3/model.glb", n=(0, 0, 1), u=(0, -1, 0), width_m=0.054, width_of="Housing",
            drop=[], hide=["S3 boot tile", "S3", "CORE"], plane="IPS active area", strength=1.6),
        "waveshare-esp32-s3-touch-amoled-1-75c": dict(
            glb="renders/waveshare-esp32-s3-touch-amoled-1-75c/model.glb", flip_v=True, n=(0, -c15, s15), u=(0, s15, c15),
            drop=["printed-stand", "usb-c-data-cable", "usb-c-device-plug", "usb-c-host-plug"], face="amoled-face",
            glass="glass", strength=2.2),
        "m5stack-stopwatch": dict(
            glb="bench/counter/model.glb", n=(0, -1, 0), u=(0, 0, 1),
            drop=["USB cable", "Strain relief", "USB-C overmold", "USB-C metal shell"], face="Counter face",
            strength=2.0),
        "amazon-echo-show-5-2nd-gen-techo5": dict(
            glb="renders/amazon-echo-show-5-2nd-gen-techo5/model.glb", n=(0, -c15, s15), u=(0, s15, c15),
            width_m=0.148, width_of=None, drop=[],
            hide=["Day", "Evening sun", "Landscape silhouette", "Local clock"], plane="Illustrated sky",
            strength=1.6),
        "m5stack-stickc-plus2": dict(
            glb="renders/m5stack-stickc-plus2/model.glb", flip_v=True, n=(0, -c15, s15), u=(0, s15, c15),
            drop=["printed-stand"], face="lcd-face", strength=2.2),
        "m5stack-sticks3": dict(
            glb="renders/m5stack-sticks3/model.glb", flip_v=True, n=(0, -c15, s15), u=(0, s15, c15),
            drop=["printed-stand"], face="lcd-face", strength=2.2),
    }

    screen_image = bpy.data.images.load(os.path.abspath(args.screen))

    def load_device(device_id, keep=(), strength=None):
        """Import a site GLB and return (pivot, meshes, size) with the screen facing -Y, top +Z, centred."""
        spec = DEVICES[device_id]
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(PUBLIC / spec["glb"]))
        new = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in new if o.type == "MESH"]
        for o in meshes:
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
        for o in new:
            if o.type != "MESH":
                bpy.data.objects.remove(o, do_unlink=True)
        drop = [d for d in spec.get("drop", []) if d not in keep]
        for o in list(meshes):
            if any(o.name == d or o.name.startswith(d) for d in drop):
                meshes.remove(o)
                bpy.data.objects.remove(o, do_unlink=True)
        for o in list(meshes):
            if any(o.name == h or o.name.startswith(h + ".") or o.name.startswith(h + " ") or o.name == h
                   for h in spec.get("hide", [])):
                meshes.remove(o)
                bpy.data.objects.remove(o, do_unlink=True)
        # scale to real size for the catalog models (arbitrary units)
        if spec.get("width_m"):
            ref = next((o for o in meshes if o.name == spec.get("width_of")), None)
            pts = [o.matrix_world @ Vector(c) for o in ([ref] if ref else meshes) for c in o.bound_box]
            width = max(p.x for p in pts) - min(p.x for p in pts)
            k = spec["width_m"] / width
            for o in meshes:
                o.matrix_world = Matrix.Scale(k, 4) @ o.matrix_world
        # rotate: source (right, front, up) -> target ((1,0,0), (0,-1,0), (0,0,1))
        n = Vector(spec["n"]).normalized()
        u = Vector(spec["u"])
        u = (u - n * u.dot(n)).normalized()
        r = u.cross(n)
        S = Matrix((r, n, u)).transposed()  # columns
        T = Matrix(((1, 0, 0), (0, -1, 0), (0, 0, 1))).transposed()
        M = (T @ S.transposed()).to_4x4()
        for o in meshes:
            o.matrix_world = M @ o.matrix_world
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
        lo = Vector([min(p[i] for p in pts) for i in range(3)])
        hi = Vector([max(p[i] for p in pts) for i in range(3)])
        center = (lo + hi) / 2
        for o in meshes:
            o.matrix_world = Matrix.Translation(-center) @ o.matrix_world
        bpy.context.view_layer.update()
        # screen
        strength = strength or spec.get("strength", 2.0)
        if spec.get("face"):
            face = next(o for o in meshes if o.name == spec["face"])
            face.data.materials.clear()
            face.data.materials.append(
                emissive_image(f"{device_id}-screen", screen_image, strength, paper=spec.get("paper", False),
                               flip_v=spec.get("flip_v", False)).mat)
        elif spec.get("plane"):
            ref = next(o for o in meshes if o.name == spec["plane"])
            rp_ = [ref.matrix_world @ Vector(c) for c in ref.bound_box]
            x0, x1 = min(p.x for p in rp_), max(p.x for p in rp_)
            z0, z1 = min(p.z for p in rp_), max(p.z for p in rp_)
            y = min(p.y for p in rp_) - 0.00015
            bm = bmesh.new()
            vs = [bm.verts.new((x0, y, z0)), bm.verts.new((x1, y, z0)), bm.verts.new((x1, y, z1)),
                  bm.verts.new((x0, y, z1))]
            f = bm.faces.new(vs)
            uv = bm.loops.layers.uv.new("UVMap")
            for loop, coords in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
                loop[uv].uv = coords
            if f.normal.y > 0:
                f.normal_flip()
            plane = mesh_obj(f"{device_id}-screen", bm,
                             emissive_image(f"{device_id}-screen", screen_image, strength))
            meshes.append(plane)
        if spec.get("glass"):
            g = next((o for o in meshes if o.name == spec["glass"]), None)
            if g:
                rp.clean_mesh(g, 30.0)  # imported split normals streak on the curved cover glass
                g.data.materials.clear()
                g.data.materials.append(rp.mat_glass(f"{device_id}-glass").mat)
                g.visible_shadow = False
        pivot = link(bpy.data.objects.new(f"{device_id}-rig", None))
        for o in meshes:
            o.parent = pivot
        return pivot, meshes, hi - lo

    def place(pivot, loc, rot=(0, 0, 0)):
        pivot.location = loc
        pivot.rotation_euler = rot
        bpy.context.view_layer.update()

    def bounds(objs):
        pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
        lo = Vector([min(p[i] for p in pts) for i in range(3)])
        hi = Vector([max(p[i] for p in pts) for i in range(3)])
        return lo, hi

    FLAT = (math.radians(-90), 0, 0)  # screen up, screen top pointing +Y

    # ------------------------------------------------------------------ scenes

    slug = args.scene
    t0 = time.time()

    if slug == "fridge-calendar":
        rig, parts, size = load_device("seeed-reterminal-e1001")
        steel = brushed_steel("fridge-steel", "#c3c6c8", 0.3)
        gasket = plain("gasket", "#2a2b2d", 0.7)
        # Fridge door front face at y = 0 (x -0.40..0.28); freezer door above a gap at z = GAP.
        # Long handles on the right. The display sits at the origin.
        GAP, HX = 0.172, 0.212
        rbox("fridge-door", (0.68, 0.06, 1.2), (-0.06, 0.03, GAP - 0.006 - 0.6), steel, bevel=0.012)
        rbox("freezer-door", (0.68, 0.06, 0.6), (-0.06, 0.03, GAP + 0.006 + 0.3), steel, bevel=0.012)
        rbox("door-gap", (0.70, 0.05, 0.012), (-0.06, 0.045, GAP), gasket, bevel=0.0)
        rbox("cabinet", (0.72, 0.6, 2.4), (-0.06, 0.37, 0.0), plain("cabinet", "#9fa3a6", 0.4, 0.6), bevel=0.01)
        handle_mat = brushed_steel("handle", "#d9dbdd", 0.18)
        for z0, z1 in ((-0.62, GAP - 0.07), (GAP + 0.06, GAP + 0.5)):
            zc, hz = (z0 + z1) / 2, z1 - z0
            cyl("handle-bar", 0.011, hz, (HX, -0.042, zc), handle_mat, verts=48)
            for z in (z0 + 0.02, z1 - 0.02):
                rbox("handle-post", (0.02, 0.045, 0.024), (HX, -0.022, z), handle_mat, bevel=0.004)
        # kitchen wall beyond the door's left edge
        rbox("wall", (1.2, 0.02, 2.4), (-1.0, 0.45, 0.0), plain("wall", "#e4ddd0", 0.85), bevel=0)
        # Printed ledge (not a catalog part) on the door; the display stands on it.
        w = size.x
        ledge_mat = plain("ledge-pla", "#5f7f73", 0.55, bump=0.05, bump_scale=9000.0)
        ledge_z = -size.z / 2  # top of the shelf
        rbox("ledge-back", (w * 0.62, 0.004, 0.03), (0.0, -0.002, ledge_z - 0.012), ledge_mat, bevel=0.0012)
        rbox("ledge-shelf", (w * 0.62, size.y + 0.006, 0.005), (0.0, -(size.y + 0.006) / 2, ledge_z - 0.0025),
             ledge_mat, bevel=0.0012)
        rbox("ledge-lip", (w * 0.62, 0.004, 0.012), (0.0, -size.y - 0.006, ledge_z + 0.002), ledge_mat,
             bevel=0.0012)
        place(rig, (0.0, -size.y / 2 - 0.004, 0.0))
        # Fridge magnets holding a child's drawing and a shopping list.
        paper = plain("paper", "#f4f1e8", 0.8, sheen=0.2)
        dx, dz, tilt = -0.155, 0.085, math.radians(4)
        rbox("drawing", (0.085, 0.0006, 0.11), (dx, -0.0004, dz), paper, bevel=0.0, rot=(0, tilt, 0))
        crayon = [plain("crayon-r", "#d8452f", 0.7), plain("crayon-y", "#e9b524", 0.7),
                  plain("crayon-g", "#3f9a4b", 0.7), plain("crayon-b", "#3567c9", 0.7)]
        ct, st = math.cos(tilt), math.sin(tilt)

        def on_drawing(x, z):
            return (dx + x * ct + z * st, -0.0012, dz - x * st + z * ct)

        cyl("sun", 0.011, 0.0005, on_drawing(0.024, 0.028), crayon[1], rot=(math.radians(90), 0, 0))
        rbox("house", (0.033, 0.0005, 0.027), on_drawing(-0.014, -0.022), crayon[0], bevel=0, rot=(0, tilt, 0))
        extrude("roof", [(-0.021, 0), (0.021, 0), (0, 0.019)], 0.0005, on_drawing(-0.014, -0.0085), crayon[3],
                rot=(math.radians(90), tilt, 0))
        rbox("grass", (0.075, 0.0005, 0.007), on_drawing(0.0, -0.04), crayon[2], bevel=0, rot=(0, tilt, 0))
        lx_, lz_, ltilt = 0.142, 0.1, math.radians(-6)
        rbox("list", (0.06, 0.0006, 0.085), (lx_, -0.0004, lz_), paper, bevel=0.0, rot=(0, ltilt, 0))
        ink = plain("ink", "#2c3e8f", 0.6)
        for k in range(5):
            wl = 0.038 - (k % 2) * 0.01
            rbox("list-line", (wl, 0.0004, 0.002), (lx_ - 0.004 - (k % 2) * 0.005 + k * 0.0013, -0.0011,
                 lz_ + 0.022 - k * 0.012), ink, bevel=0, rot=(0, ltilt, 0))
        magnet_cols = ["#e2483b", "#f2c230", "#2f7de1", "#32a46a"]
        for (x, z), col in zip(((dx - 0.003, dz + 0.052), (lx_ + 0.003, lz_ + 0.039), (-0.16, -0.075),
                                (0.145, -0.085)), magnet_cols):
            cyl("magnet", 0.0105, 0.007, (x, -0.0045, z), plain("magnet-" + col, col, 0.3, coat=0.6),
                rot=(math.radians(90), 0, 0), bevel=0.002)
        world("#d9d4cc", 0.12)
        area("window", (-1.2, -1.0, 1.0), (0, 0, 0), (1.2, 1.2), 230, (1.0, 0.96, 0.9))
        area("ceiling", (0.2, -0.8, 1.6), (0, 0, 0), (1.0, 1.0), 60, (1.0, 0.92, 0.84))
        area("fill", (0.9, -1.2, 0.1), (0, 0, 0), (0.8, 0.8), 25, (0.9, 0.95, 1.0))
        camera((-0.2, -0.62, 0.1), (0.03, 0, 0.035), lens=50, fstop=5.6, focus=(0, -0.01, 0.0))

    elif slug == "desk-buddy":
        rig, parts, size = load_device("m5stack-cores3")
        oak = wood("desk-oak", "#c99d6b", "#8a5d36")
        rbox("desk", (1.6, 0.9, 0.03), (0, 0.15, -0.015), oak, bevel=0.002)
        place(rig, (0.0, 0.0, 0.0), (math.radians(-90), 0, math.radians(-12)))
        lo, hi = bounds(parts)
        rig.location.z -= lo.z
        bpy.context.view_layer.update()
        # keyboard back left
        kb = plain("kb-base", "#2b2d31", 0.5)
        key = plain("keycap", "#e8e4dc", 0.55, bump=0.03)
        kb_rot = math.radians(-6)
        kbx, kby = -0.24, 0.13
        rbox("keyboard", (0.36, 0.12, 0.018), (kbx, kby, 0.009), kb, bevel=0.004, rot=(0, 0, kb_rot))
        cr, sr = math.cos(kb_rot), math.sin(kb_rot)
        for row in range(5):
            for col in range(15):
                lx = -0.165 + col * 0.0235 + (row % 2) * 0.006
                ly = -0.045 + row * 0.0215
                if lx > 0.17:
                    continue
                rbox("key", (0.019, 0.018, 0.009), (kbx + lx * cr - ly * sr, kby + lx * sr + ly * cr, 0.022),
                     key, bevel=0.0025, segments=2, rot=(0, 0, kb_rot))
        # monitor foot, neck and the lower edge of the screen, back
        mon = plain("monitor", "#1d1f22", 0.35, metal=0.3)
        rbox("monitor-foot", (0.24, 0.17, 0.012), (-0.02, 0.4, 0.006), mon, bevel=0.004)
        rbox("monitor-neck", (0.05, 0.03, 0.32), (-0.02, 0.44, 0.17), mon, bevel=0.006)
        rbox("monitor", (0.62, 0.03, 0.36), (-0.02, 0.43, 0.42), mon, bevel=0.006)
        # mug, right
        ceramic = plain("mug", "#2f5d62", 0.22, coat=0.5)
        mx, my = 0.115, 0.095
        mug = cyl("mug", 0.04, 0.095, (mx, my, 0.0475), ceramic, verts=96, bevel=0.003)
        inner = cyl("mug-in", 0.035, 0.092, (mx, my, 0.052), ceramic, verts=96)
        boolean_cut(mug, inner)
        cyl("coffee", 0.0352, 0.002, (mx, my, 0.078), plain("coffee", "#2a160b", 0.05, coat=1.0), verts=96)
        torus("mug-handle", 0.022, 0.006, (mx + 0.043, my, 0.05), ceramic, rot=(math.radians(90), 0, 0))
        # desk lamp, back right: base, pole, arm and a cone shade with a warm bulb
        lamp = plain("lamp", "#c9c2b4", 0.35)
        cyl("lamp-base", 0.065, 0.018, (0.3, 0.32, 0.009), lamp, verts=64, bevel=0.004)
        cyl("lamp-pole", 0.007, 0.36, (0.3, 0.32, 0.19), lamp)
        arm_len = 0.2
        arm_ang = math.atan2(0.12, 0.18)
        cyl("lamp-arm", 0.006, arm_len, (0.3 - 0.09, 0.32 - 0.06, 0.37), lamp,
            rot=(0, math.radians(90), math.pi + arm_ang))
        hx, hy, hz = 0.13, 0.21, 0.36
        shade = cyl("lamp-shade", 0.05, 0.08, (hx, hy, hz), lamp, radius2=0.015, verts=64)
        shade.rotation_euler = (math.radians(25), math.radians(-30), 0)
        bulb = plain("bulb", "#000000", 0.5)
        bulb.set(Emission_Color=(1.0, 0.78, 0.5, 1), Emission_Strength=40.0)
        cyl("bulb", 0.03, 0.004, (hx, hy, hz - 0.038), bulb, rot=(math.radians(25), math.radians(-30), 0))
        spot("lamp", (hx, hy, hz - 0.04), (0.0, 0.0, 0.0), 9, angle=80, blend=0.9, radius=0.03,
             color=(1.0, 0.74, 0.46))
        world("#2a221d", 0.1)
        area("room", (-0.9, -0.8, 0.8), (0, 0, 0), (1.0, 1.0), 20, (0.95, 0.9, 0.85))
        area("rim", (0.2, 0.9, 0.5), (0, 0, 0), (0.6, 0.3), 8, (1.0, 0.85, 0.7))
        camera((0.03, -0.2, 0.19), (0.0, 0.035, 0.0), lens=45, fstop=3.5, focus=(0.0, 0.0, 0.012))

    elif slug == "ai-charm":
        rig, parts, size = load_device("waveshare-esp32-s3-touch-amoled-1-75c")
        walnut = wood("table-walnut", "#6e4a2f", "#3b2414", coat=0.3, grain=2.5)
        rbox("table", (1.2, 0.8, 0.03), (0, 0.1, -0.015), walnut, bevel=0.002)
        place(rig, (0, 0, 0), FLAT)
        lo, hi = bounds(parts)
        rig.location.z -= lo.z
        bpy.context.view_layer.update()
        lo, hi = bounds(parts)
        zc = (lo.z + hi.z) / 2
        # Illustrative keyring loop (Hackshop has no keyring case for this board yet):
        # a printed tab on the top edge and a steel split ring threaded through it.
        tab_mat = plain("tab-pla", "#3c3f44", 0.55, bump=0.05, bump_scale=9000.0)
        tab_y = hi.y + 0.004
        tab = rbox("loop-tab", (0.014, 0.012, 0.009), (0, tab_y - 0.002, zc), tab_mat, bevel=0.003)
        hole = cyl("tab-hole", 0.0028, 0.04, (0, tab_y + 0.0005, zc), tab_mat, rot=(0, math.radians(90), 0))
        boolean_cut(tab, hole)
        ring_steel = plain("ring-steel", "#c8cbce", 0.18, metal=1.0)
        R = 0.016
        ring_c = Vector((0.0, tab_y + 0.0005 + R, zc))
        tilt = math.asin(min(0.9, (zc - 0.0012) / (2 * R)))
        for dz in (-0.0006, 0.0006):
            torus("split-ring", R, 0.0011, ring_c + Vector((0, 0, dz)), ring_steel, rot=(tilt, 0, 0))

        def key_outline(blade=0.042, head=0.013):
            pts = []
            for i in range(28):
                a = math.radians(-60 + 300 * i / 27)
                pts.append((head * math.cos(a) - head * 0.2, head * math.sin(a)))
            pts.append((head * 0.75, 0.0035))
            pts.append((head + blade, 0.0035))
            pts.append((head + blade + 0.003, 0.0))
            pts.append((head + blade, -0.0035))
            x = head + blade
            teeth = [0.0012, 0.003, 0.0018, 0.0035, 0.0015, 0.0028]
            for t in teeth:
                x -= blade / (len(teeth) + 1)
                pts.append((x + 0.0015, -0.0035 - t))
                pts.append((x - 0.0015, -0.0035 - t))
            pts.append((head * 0.75, -0.0035))
            return pts

        brass = plain("brass", "#c9a45a", 0.28, metal=1.0)
        nickel = plain("nickel", "#b6babd", 0.25, metal=1.0)
        for k, (mat_k, ang) in enumerate(((brass, 18), (nickel, 58))):
            a = math.radians(ang)
            far = ring_c + Vector((R * math.cos(a - math.radians(10)), R * math.sin(a - math.radians(10)), 0))
            obj = extrude(f"key-{k}", key_outline(), 0.0018, (0, 0, 0), mat_k, bevel=0.0004)
            hole = cyl("key-hole", 0.004, 0.02, (-0.0026, 0, 0), mat_k)
            boolean_cut(obj, hole)
            hx_, hy_ = -0.0026, 0.0
            obj.location = (far.x - (hx_ * math.cos(a) - hy_ * math.sin(a)),
                            far.y - (hx_ * math.sin(a) + hy_ * math.cos(a)), 0.0002 + k * 0.0019)
            obj.rotation_euler = (0, 0, a)
        world("#30261f", 0.08)
        area("key", (-0.45, -0.35, 0.55), (0, 0.03, 0), (0.5, 0.5), 18, (1.0, 0.93, 0.85))
        area("fill", (0.5, -0.4, 0.25), (0, 0.03, 0), (0.4, 0.4), 5, (0.85, 0.9, 1.0))
        area("rim", (0.1, 0.6, 0.3), (0, 0.03, 0), (0.6, 0.2), 12, (1.0, 0.9, 0.8))
        camera((0.03, -0.1, 0.22), (0.022, 0.04, 0.0), lens=50, fstop=8.0, focus=(0.005, 0.01, 0.007))

    elif slug == "muse-stopwatch":
        rig, parts, size = load_device("m5stack-stopwatch")
        dmat = denim("denim")
        thread = plain("thread", "#d99a3a", 0.6, sheen=0.4)
        # Jeans lying flat: leg panel, a patch back pocket, the StopWatch most of the way out of it.
        rbox("jeans-leg", (0.6, 0.5, 0.002), (0, 0.02, -0.001), dmat, bevel=0)
        place(rig, (0, 0, 0), FLAT)
        lo, hi = bounds(parts)
        dev_r = (hi.x - lo.x) / 2
        dev_t = hi.z - lo.z
        top_y = 0.035  # pocket opening
        dev_y = top_y + 0.016
        rig.location = (0.006, dev_y, -lo.z + 0.0005)
        rig.rotation_euler = (math.radians(-90), 0, math.radians(9))
        bpy.context.view_layer.update()
        hw_top, hw_bot, bot_y, point_y = 0.072, 0.066, -0.095, -0.118

        def pocket_xy(u, v):
            hw = hw_bot + (hw_top - hw_bot) * v
            yb = bot_y + (point_y - bot_y) * (1 - abs(u))
            return u * hw, yb + (top_y - yb) * v

        def pocket_z(x, y):
            dx, dy = x - 0.006, y - dev_y
            d = max(0.0, math.hypot(dx, dy) - dev_r * 0.85)
            bulge = (dev_t + 0.0015) * math.exp(-(d / 0.024) ** 2)
            edge_u = min(1.0, (0.072 - abs(x)) / 0.012)
            edge_v = min(1.0, (y - point_y) / 0.03) if y < bot_y + 0.02 else 1.0
            return 0.0011 + bulge * max(0.0, min(edge_u, edge_v, 1.0)) ** 0.6

        nu, nv = 72, 64
        bm = bmesh.new()
        grid = [[bm.verts.new((*pocket_xy(-1 + 2 * i / nu, j / nv), 0)) for j in range(nv + 1)]
                for i in range(nu + 1)]
        for row in grid:
            for v in row:
                v.co.z = pocket_z(v.co.x, v.co.y)
        for i in range(nu):
            for j in range(nv):
                bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
        pocket = mesh_obj("back-pocket", bm, dmat, smooth=True)
        sol = pocket.modifiers.new("thickness", "SOLIDIFY")
        sol.thickness = 0.0012
        sol.offset = -1
        bm = bmesh.new()

        def stitch_path(points):
            # dashes 2.6 mm long every 4 mm along a polyline on the pocket surface
            for (x0, y0), (x1, y1) in zip(points, points[1:]):
                seg = math.hypot(x1 - x0, y1 - y0)
                n = max(1, int(seg / 0.004))
                ang = math.atan2(y1 - y0, x1 - x0)
                for k in range(n):
                    t = (k + 0.5) / n
                    x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                    z = pocket_z(x, y) + 0.0003
                    vs = bmesh.ops.create_cube(bm, size=1.0)["verts"]
                    bmesh.ops.scale(bm, vec=(0.0026, 0.0007, 0.0005), verts=vs)
                    bmesh.ops.rotate(bm, verts=vs, cent=(0, 0, 0), matrix=Matrix.Rotation(ang, 3, "Z"))
                    bmesh.ops.translate(bm, verts=vs, vec=(x, y, z))

        for inset in (0.006, 0.0105):
            stitch_path([(-0.072 + 0.006, top_y - inset), (0.072 - 0.006, top_y - inset)])
        for inset in (0.004, 0.008):
            pts = []
            for i in range(0, 41):
                x, y = pocket_xy(-1 + 2 * i / 40, 0.0)
                pts.append((x * (1 - inset / 0.07), y + inset))
            side_l = [(-(0.072 - inset), top_y - 0.012), (-(0.066 - inset), bot_y + inset * 0.5)]
            side_r = [((0.066 - inset), bot_y + inset * 0.5), ((0.072 - inset), top_y - 0.012)]
            stitch_path(side_l + pts[1:-1] + side_r)
        for off in (0.0, 0.0045):  # yoke seam above the pocket
            stitch_path([(-0.3, 0.105 + off), (0.3, 0.125 + off)])
        mesh_obj("stitches", bm, thread)
        rbox("yoke-fold", (0.62, 0.006, 0.0016), (0, 0.112, 0.0006), dmat, bevel=0.0006,
             rot=(0, 0, math.radians(1.9)))
        world("#9aa6b4", 0.08)
        area("window", (-0.5, -0.2, 0.6), (0, 0.02, 0), (0.6, 0.6), 22, (1.0, 0.97, 0.92))
        area("fill", (0.5, -0.5, 0.3), (0, 0.02, 0), (0.5, 0.5), 4, (0.9, 0.95, 1.0))
        camera((0.0, -0.07, 0.17), (0.005, 0.04, 0.0), lens=50, fstop=5.6, focus=(0.006, dev_y - 0.005, 0.01))

    elif slug == "claude-lamp":
        rig, parts, size = load_device("m5stack-stickc-plus2", strength=2.6)
        place(rig, (0.025, -0.045, 0.0), (math.radians(-90), 0, math.radians(84)))
        lo, hi = bounds(parts)
        rig.location.z -= lo.z - 0.003  # on the desk mat
        rbox("desk", (1.6, 1.0, 0.03), (0, 0.2, -0.015), wood("desk-walnut", "#9a6a45", "#5a3820"), bevel=0.002)
        rbox("desk-mat", (0.8, 0.42, 0.003), (-0.05, 0.08, 0.0015), fabric("felt", "#34383c", weave=300.0, sheen=0.3),
             bevel=0.0012)
        # laptop behind-left on the mat: base, keyboard well, lid at ~108 degrees with a dim editor
        alu = plain("laptop-alu", "#a3a6ab", 0.28, metal=1.0)
        lx, ly, lrot = -0.12, 0.15, math.radians(10)
        cr, sr = math.cos(lrot), math.sin(lrot)

        def lp(dx, dy, z):
            return Vector((lx + dx * cr - dy * sr, ly + dx * sr + dy * cr, z))

        rbox("laptop-base", (0.31, 0.215, 0.012), lp(0, 0, 0.009), alu, bevel=0.004, rot=(0, 0, lrot))
        kbmat = plain("laptop-keys", "#1c1d20", 0.6)
        rbox("laptop-kbd", (0.27, 0.105, 0.0008), lp(0, 0.03, 0.0152), kbmat, bevel=0, rot=(0, 0, lrot))
        rbox("laptop-pad", (0.11, 0.065, 0.0006), lp(0, -0.065, 0.0151), plain("pad", "#8f9297", 0.25, 1.0),
             bevel=0.002, rot=(0, 0, lrot))
        lid_tilt = math.radians(-18)  # leaning back from vertical
        Rlid = Matrix.Rotation(lrot, 3, "Z") @ Matrix.Rotation(lid_tilt, 3, "X")
        lid_c = lp(0, 0.1075, 0.015) + Rlid @ Vector((0, 0, 0.105))
        rbox("laptop-lid", (0.31, 0.006, 0.21), lid_c, alu, bevel=0.003, rot=(lid_tilt, 0, lrot))
        ed = rp.Mat("editor")
        ed.set(Base_Color=(0.0, 0.0, 0.0, 1), Roughness=0.15, Emission_Color=srgb("#1d2230"), Emission_Strength=1.0)
        rbox("laptop-screen", (0.29, 0.001, 0.19), lid_c + Rlid @ Vector((0, -0.0032, 0.004)), ed, bevel=0,
             rot=(lid_tilt, 0, lrot))
        cols = ["#7aa2f7", "#9ece6a", "#e0af68", "#bb9af7", "#7dcfff", "#c0caf5"]
        for k in range(12):
            line_m = rp.Mat(f"code-{k}")
            line_m.set(Base_Color=(0, 0, 0, 1), Emission_Color=srgb(cols[k % len(cols)]), Emission_Strength=1.4)
            wln = 0.05 + ((k * 37) % 11) * 0.012
            local = Vector((-0.12 + (k % 3) * 0.012 + wln / 2, -0.0042, 0.079 - k * 0.013))
            rbox("code-line", (wln, 0.0008, 0.0045), lid_c + Rlid @ local, line_m, bevel=0,
                 rot=(lid_tilt, 0, lrot))
        ceramic = plain("mug", "#d8d2c4", 0.2, coat=0.4)
        mx, my = 0.115, 0.12
        mug = cyl("mug", 0.04, 0.095, (mx, my, 0.0505), ceramic, verts=96, bevel=0.003)
        inner = cyl("mug-in", 0.035, 0.092, (mx, my, 0.055), ceramic, verts=96)
        boolean_cut(mug, inner)
        cyl("coffee", 0.0352, 0.002, (mx, my, 0.081), plain("coffee", "#2a160b", 0.05, coat=1.0), verts=96)
        torus("mug-handle", 0.022, 0.006, (mx + 0.043, my, 0.053), ceramic, rot=(math.radians(90), 0, 0))
        # Evening desk: dim cool room light so the screen's amber glow carries the shot.
        world("#1c2230", 0.03)
        area("window", (-0.8, 0.3, 0.7), (0, 0.05, 0), (0.6, 0.6), 14, (0.75, 0.84, 1.0))
        area("rim", (0.3, 0.7, 0.4), (0, 0.05, 0), (0.6, 0.3), 4, (0.8, 0.86, 1.0))
        lo, hi = bounds(parts)
        # Light spill from the screen itself (no LED hardware): a small warm source just above the panel.
        top = (lo + hi) / 2
        top.z = hi.z + 0.006
        top.z = hi.z + 0.003
        glow = point("screen-glow", top, 0.6, radius=0.008, color=(1.0, 0.5, 0.18))
        # light linking: the spill lands on the mat and desk, not on the stick's own case
        receivers = bpy.data.collections.new("glow-receivers")
        for name in ("desk-mat", "desk"):
            receivers.objects.link(bpy.data.objects[name])
        glow.light_linking.receiver_collection = receivers
        glow.light_linking.blocker_collection = receivers  # the case casts no hard shadow from its own glow
        cam = frame((0.02, -0.16, 0.14), rp.bbox_corners(lo, hi), margin=0.36, fstop=2.8, focus=(lo + hi) / 2)
        cam.data.shift_y = 0.17  # stick in the lower half, the laptop and mug soft behind it

    elif slug == "push-to-talk-remote":
        rig, parts, size = load_device("m5stack-sticks3")
        # Bedside: a walnut nightstand with a lit lamp, books and folded reading glasses.
        walnut = wood("nightstand", "#94663f", "#55331b", coat=0.3)
        rbox("nightstand-top", (0.46, 0.38, 0.026), (0.0, 0.07, -0.013), walnut, bevel=0.003)
        rbox("nightstand-body", (0.44, 0.36, 0.5), (0.0, 0.07, -0.276), walnut, bevel=0.003)
        ceramic = plain("lamp-ceramic", "#c9d3cf", 0.25, coat=0.5)
        lamp_x, lamp_y = -0.1, 0.12
        cyl("lamp-base", 0.055, 0.2, (lamp_x, lamp_y, 0.1), ceramic, radius2=0.035, verts=64, bevel=0.004)
        shade = rp.Mat("lamp-shade")
        shade.set(Base_Color=srgb("#efe3cc"), Roughness=0.9, Emission_Color=(1.0, 0.8, 0.55, 1),
                  Emission_Strength=2.5)
        cyl("lamp-shade", 0.12, 0.17, (lamp_x, lamp_y, 0.29), shade, radius2=0.095, verts=96)
        point("lamp-bulb", (lamp_x, lamp_y, 0.22), 10, radius=0.03, color=(1.0, 0.72, 0.45))
        rbox("book", (0.15, 0.21, 0.028), (0.12, 0.12, 0.014), plain("book", "#2e4a7d", 0.55), bevel=0.002,
             rot=(0, 0, math.radians(-9)))
        rbox("book-2", (0.14, 0.2, 0.022), (0.125, 0.115, 0.039), plain("book-2", "#c9a35c", 0.55), bevel=0.002,
             rot=(0, 0, math.radians(4)))
        # folded reading glasses: two rims, a bridge and the temples folded behind
        frame_m = plain("glasses", "#1d1a18", 0.3, coat=0.6)
        lens_m = rp.mat_glass("glasses-lens")
        gx, gy, gr = 0.075, -0.045, math.radians(-25)
        cg, sg = math.cos(gr), math.sin(gr)

        def gp(dx, dy, z):
            return (gx + dx * cg - dy * sg, gy + dx * sg + dy * cg, z)

        for side in (-1, 1):
            torus("glasses-rim", 0.022, 0.0022, gp(side * 0.026, 0, 0.0035), frame_m, rot=(0, 0, gr))
            lens_obj = cyl("glasses-lens", 0.0215, 0.0015, gp(side * 0.026, 0, 0.0035), lens_m, rot=(0, 0, gr))
            lens_obj.visible_shadow = False
            rbox("glasses-temple", (0.062, 0.002, 0.0035), gp(side * 0.004, 0.021 + (side + 1) * 0.0015,
                 0.0065 + (side + 1) * 0.0015), frame_m, bevel=0.0008, rot=(0, 0, gr + side * math.radians(2)))
        rbox("glasses-bridge", (0.012, 0.003, 0.003), gp(0, -0.012, 0.006), frame_m, bevel=0.001, rot=(0, 0, gr))
        # bed beside the nightstand: a duvet edge and a pillow
        duvet = fabric("duvet", "#ecebe6", weave=420.0, sheen=0.4, variation=0.06)
        rbox("bed", (1.4, 2.0, 0.3), (0.95, 0.75, -0.06), duvet, bevel=0.07, segments=8)
        rbox("pillow", (0.6, 0.38, 0.16), (0.62, 0.2, 0.15), fabric("pillowcase", "#dfe6ec", weave=420.0,
             sheen=0.4), bevel=0.07, segments=8, rot=(math.radians(-6), 0, math.radians(4)))
        rbox("wall", (4, 0.02, 3), (0, 0.42, 0.5), plain("wall", "#5c6a73", 0.9), bevel=0)
        place(rig, (-0.01, -0.005, 0.0), (math.radians(-90), 0, math.radians(14)))
        lo, hi = bounds(parts)
        rig.location.z -= lo.z
        world("#2b2f38", 0.08)
        area("moon", (-0.6, -0.7, 0.8), (0, 0, 0), (0.8, 0.8), 10, (0.8, 0.86, 1.0))
        camera((0.03, -0.16, 0.2), (0.005, 0.02, 0.0), lens=42, fstop=4.0, focus=(-0.01, -0.005, 0.006))

    elif slug == "old-echo-muse-speaker":
        rig, parts, size = load_device("amazon-echo-show-5-2nd-gen-techo5")
        lo, hi = bounds(parts)
        rig.location = (0.03, 0.0, -lo.z)
        rig.rotation_euler.z = math.radians(-10)
        bpy.context.view_layer.update()
        lo, hi = bounds(parts)
        rig.location.z -= lo.z
        wall = plain("wall-paint", "#8fa38c", 0.9, bump=0.06, bump_scale=400.0)
        rbox("wall", (3.0, 0.02, 2.0), (0, 0.17, 0.4), wall, bevel=0)
        oak = wood("shelf-oak", "#c89a66", "#8f6438")
        rbox("shelf", (0.9, 0.24, 0.032), (0.0, 0.04, -0.016), oak, bevel=0.002)
        cols = ["#b5452f", "#2f5d7c", "#d8b56a", "#3d6b4f", "#7c3b5b", "#d97a2b", "#354052"]
        x = -0.34
        for k, col in enumerate(cols):
            th = 0.022 + (k * 7 % 5) * 0.004
            ht = 0.19 + (k * 5 % 4) * 0.018
            dp = 0.14 + (k % 3) * 0.01
            rbox(f"book-{k}", (th, dp, ht), (x + th / 2, 0.06, ht / 2), plain(f"book-{k}", col, 0.55),
                 bevel=0.0015)
            x += th + 0.001
        rbox("book-leaning", (0.024, 0.15, 0.2), (x + 0.04, 0.06, 0.098), plain("book-lean", "#4e6e8e", 0.55),
             bevel=0.0015, rot=(0, math.radians(-14), 0))
        stack = (("#3c4a63", 0.17, 0.03), ("#b7a07a", 0.15, 0.025), ("#8a3d36", 0.16, 0.028))
        z = 0.0
        for k, (col, w_, h_) in enumerate(stack):
            rbox(f"stack-{k}", (w_, 0.12, h_), (0.3, 0.06, z + h_ / 2), plain(f"stack-{k}", col, 0.55),
                 bevel=0.0015, rot=(0, 0, math.radians(4 - k * 5)))
            z += h_
        pot_m = plain("terracotta", "#b8633f", 0.8)
        cyl("pot", 0.05, 0.08, (0.3, 0.06, z + 0.04), pot_m, radius2=0.04, verts=64, bevel=0.003)
        cyl("soil", 0.046, 0.004, (0.3, 0.06, z + 0.076), plain("soil", "#3a2a1e", 0.95), verts=48)
        leaf = plain("leaf", "#3f7a3a", 0.45, sheen=0.2)
        for k in range(9):
            a = 2 * math.pi * k / 9
            L = 0.09 + (k % 3) * 0.02
            extrude("leaf", [(0, -0.012), (L * 0.6, -0.018), (L, 0), (L * 0.6, 0.018), (0, 0.012)],
                    0.0015, (0.3, 0.06, z + 0.075), leaf, rot=(0, math.radians(-35 - (k % 4) * 10), a))
        frame = plain("frame", "#2b2b2b", 0.5)
        rbox("frame", (0.16, 0.015, 0.21), (0.17, 0.13, 0.105), frame, bevel=0.002, rot=(math.radians(-8), 0, 0))
        rbox("art", (0.12, 0.002, 0.17), (0.17, 0.1215, 0.106), plain("art", "#e9dfc9", 0.8), bevel=0,
             rot=(math.radians(-8), 0, 0))
        cyl("art-sun", 0.025, 0.002, (0.17, 0.1195, 0.14), plain("art-sun", "#d9773a", 0.8),
            rot=(math.radians(90 - 8), 0, 0))
        world("#e8e0d4", 0.12)
        area("window", (-0.9, -0.8, 0.8), (0, 0.05, 0.05), (1.2, 1.2), 150, (1.0, 0.95, 0.88))
        area("fill", (0.8, -0.9, 0.2), (0, 0.05, 0.05), (0.8, 0.8), 25, (0.9, 0.94, 1.0))
        area("top", (0.0, -0.2, 0.9), (0, 0.05, 0.05), (0.8, 0.3), 30, (1.0, 0.95, 0.9))
        camera((0.06, -0.55, 0.12), (0.0, 0.05, 0.05), lens=50, fstop=4.0, focus=(0.03, 0.0, 0.045))

    else:
        raise SystemExit(f"unknown scene {slug}")

    # ------------------------------------------------------------------ render
    device = rp.setup_device(args.backend)
    w, h = (int(v) for v in args.res.lower().split("x"))
    scene.render.engine = "CYCLES"
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.cycles.samples = args.samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.01
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 10
    scene.cycles.glossy_bounces = 6
    scene.cycles.transmission_bounces = 10
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.blur_glossy = 0.5
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    look = rp.set_look(scene)
    if args.save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.splitext(args.out)[0] + ".blend")
    scene.render.filepath = os.path.abspath(args.out)
    bpy.ops.render.render(write_still=True)
    print(f"[scene] {slug}: {device}, {look}, {args.res} @ {args.samples} spp in {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    try:
        import bpy  # noqa: F401  (present only inside Blender)
    except ImportError:
        driver(sys.argv[1:])
    else:
        blender_main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
