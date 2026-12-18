"""Convert a manufacturer STEP file to an OBJ (one object per solid, STEP colours as materials).

Runs in a scratch virtualenv with gmsh (its OpenCASCADE kernel reads STEP + XCAF colours/names):

    python3 -m venv $CACHE/venv && $CACHE/venv/bin/pip install gmsh numpy
    $CACHE/venv/bin/python -I scripts/blender/step_to_obj.py in.stp out.obj [--keep 1,4,13-22] [--size 0.6]

Units stay millimetres. Each object is named `v<id>_<step label>` and uses a material
`c_<rrggbb>` from the solid's STEP colour, so the Blender scene script can pick parts
by id or colour. --keep limits the export to some solid ids (see --list).
"""

import argparse
import sys


def parse_ids(text):
    out = set()
    for part in text.split(","):
        if "-" in part:
            a, b = part.split("-")
            out.update(range(int(a), int(b) + 1))
        elif part:
            out.add(int(part))
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument("step")
    p.add_argument("obj", nargs="?")
    p.add_argument("--keep", default="")
    p.add_argument("--size", type=float, default=0.8, help="max element size, mm")
    p.add_argument("--list", action="store_true")
    a = p.parse_args()

    import gmsh

    gmsh.initialize()
    gmsh.option.setNumber("General.Terminal", 0)
    gmsh.option.setNumber("Geometry.OCCImportLabels", 1)
    gmsh.model.occ.importShapes(a.step)
    gmsh.model.occ.synchronize()
    vols = [t for _, t in gmsh.model.getEntities(3)]
    if a.list:
        for t in vols:
            bb = gmsh.model.getBoundingBox(3, t)
            print(t, gmsh.model.getEntityName(3, t), [round(bb[i + 3] - bb[i], 2) for i in range(3)],
                  [round(v, 1) for v in bb[:3]], gmsh.model.getColor(3, t))
        return
    keep = parse_ids(a.keep) if a.keep else set(vols)
    meta = {t: (gmsh.model.getColor(3, t), gmsh.model.getEntityName(3, t)) for t in vols if t in keep}
    # Drop the other solids first (assemblies carry hundreds of SMD parts nobody sees).
    drop = [(3, t) for t in vols if t not in keep]
    if drop:
        gmsh.model.occ.remove(drop, recursive=True)
        gmsh.model.occ.synchronize()
    surf_of = {t: [s for _, s in gmsh.model.getBoundary([(3, t)], oriented=False, recursive=False)]
               for t in meta}
    gmsh.option.setNumber("Mesh.MeshSizeFromCurvature", 36)
    gmsh.option.setNumber("Mesh.MeshSizeMax", a.size)
    gmsh.option.setNumber("Mesh.MeshSizeMin", 0.02)
    gmsh.option.setNumber("Mesh.Algorithm", 6)
    try:
        gmsh.model.mesh.generate(2)
    except Exception as exc:  # noqa: BLE001
        # Curvature-driven sizing can fail on periodic faces (seen on a cylinder in Seeed's Watcher
        # STEP: "Impossible to mesh periodic surface"). Retry with plain size control, finer.
        print(f"warning: {exc}; retrying without curvature sizing at {a.size / 2} mm", file=sys.stderr)
        gmsh.model.mesh.clear()
        gmsh.option.setNumber("Mesh.MeshSizeFromCurvature", 0)
        gmsh.option.setNumber("Mesh.MeshSizeMax", a.size / 2)
        gmsh.model.mesh.generate(2)
    node_tags, coords, _ = gmsh.model.mesh.getNodes()
    xyz = {int(t): (coords[3 * i], coords[3 * i + 1], coords[3 * i + 2]) for i, t in enumerate(node_tags)}
    lines, colours = [], set()
    lines.append(f"mtllib {a.obj.rsplit('/', 1)[-1].rsplit('.', 1)[0]}.mtl")
    vcount = 0
    for t, surfs in surf_of.items():
        (r, g, b, _), name = meta[t]
        cname = f"c_{r:02x}{g:02x}{b:02x}"
        colours.add((cname, r, g, b))
        label = "".join(ch if ch.isascii() and (ch.isalnum() or ch in "-_.") else "_"
                        for ch in name.split("/")[-1]) or "solid"
        lines.append(f"o v{t}_{label}")
        lines.append(f"usemtl {cname}")
        local = {}
        faces = []
        for s in surfs:
            etypes, _, enodes = gmsh.model.mesh.getElements(2, s)
            for et, en in zip(etypes, enodes):
                if et != 2:  # 3-node triangles
                    continue
                tri = [int(n) for n in en]
                for k in range(0, len(tri), 3):
                    faces.append(tri[k:k + 3])
        for f in faces:
            for n in f:
                if n not in local:
                    vcount += 1
                    local[n] = vcount
                    x, y, z = xyz[n]
                    lines.append(f"v {x:.5f} {y:.5f} {z:.5f}")
        for f in faces:
            lines.append("f " + " ".join(str(local[n]) for n in f))
    with open(a.obj, "w") as fh:
        fh.write("\n".join(lines) + "\n")
    with open(a.obj.rsplit(".", 1)[0] + ".mtl", "w") as fh:
        for cname, r, g, b in sorted(colours):
            fh.write(f"newmtl {cname}\nKd {r / 255:.4f} {g / 255:.4f} {b / 255:.4f}\n\n")
    print(f"wrote {a.obj}: {len(surf_of)} solids, {vcount} vertices", file=sys.stderr)
    gmsh.finalize()


if __name__ == "__main__":
    main()
