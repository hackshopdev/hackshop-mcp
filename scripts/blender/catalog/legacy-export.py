"""Prepare a studio board for the gallery using its original render geometry.

Run scripts/blender/render.sh --export-only to create the source GLBs and
parts sidecars. Then run Blender with -b -P legacy-export.py -- INPUT OUTPUT.
For a smaller web asset, run gltf-transform optimize on that output with
--compress quantize --texture-compress webp --texture-size 768. Quantization
and WebP work with the gallery's stock GLTFLoader.
"""

from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import render_product as studio


def export(source, output):
    meshes = studio.import_glb(str(source))
    studio.prep_geometry(meshes)
    studio.upgrade_materials(meshes, screen_strength=1.2)
    if source.stem == "aipi-lite":
        # Keep the broad, planar mask surrounding the LCD flat-shaded. Averaging
        # it with the fillet normals creates dark diagonals in a WebGL viewer.
        shell = next(obj for obj in meshes if obj.get("partId") == "front-case")
        for face in shell.data.polygons:
            normal = shell.matrix_world.to_3x3() @ face.normal
            if abs(normal.normalized().y) > 0.999:
                face.use_smooth = False

    # The studio uses a refractive cover for Cycles. A low-alpha clear layer
    # lets the original screen graphics remain visible in a mobile GLTFLoader.
    for obj in meshes:
        for material in obj.data.materials:
            if not material or not material.use_nodes:
                continue
            shader = next(
                (n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"),
                None,
            )
            if shader and shader.inputs["Transmission Weight"].default_value > 0.95:
                shader.inputs["Transmission Weight"].default_value = 0
                shader.inputs["Alpha"].default_value = 0.085
                material.surface_render_method = "BLENDED"

    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    output.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(output),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_animations=False,
        export_extras=False,
    )


if __name__ == "__main__":
    source, output = sys.argv[sys.argv.index("--") + 1 :]
    export(Path(source).resolve(), Path(output).resolve())
