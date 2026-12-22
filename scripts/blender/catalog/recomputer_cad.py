"""Turn Seeed's reComputer Super J401 STEP file into the triangles pcb_build.py's "cad" part reads.

    pip install cadquery-ocp numpy trimesh embreex fast_simplification
    python3 recomputer_cad.py "reComputer Super J401.stp" recomputer.npz

The STEP file is on https://wiki.seeedstudio.com/recomputer_jetson_super_getting_started/ and is
not kept in this repository. This writes recomputer.npz for the pictures and recomputer-web.npz,
without hidden triangles and simplified, for the web model. Set RECOMPUTER_CAD to the first path
before running pcb.py.
"""
import sys

import numpy as np

# solid number in the STEP file -> finish; anything not listed is hidden inside the case
FINISH = {137: "satin", 156: "powder", 120: "powder", 128: "panel", 127: "powder", 138: "fan", 139: "fan", 115: "tray", 11: "black", 12: "black",
          18: "black", 19: "epoxy2", 20: "steel", 22: "steeldark", 34: "tray", 13: "gold", 14: "steel", 109: "steel", 130: "powder", 133: "powder",
          134: "powder", 136: "powder", 129: "rubber", 131: "rubber", 132: "rubber", 135: "rubber", 116: "steeldark", 117: "steeldark",
          118: "steeldark", 119: "steeldark", 143: "copper", 144: "copper"}


def read_step(path):
    """Every coloured solid as (vertices, triangles), in file order."""
    from OCP.BRep import BRep_Tool
    from OCP.BRepMesh import BRepMesh_IncrementalMesh
    from OCP.OCP.collections import Sequence_TDF_Label
    from OCP.Quantity import Quantity_Color
    from OCP.STEPCAFControl import STEPCAFControl_Reader
    from OCP.TCollection import TCollection_ExtendedString
    from OCP.TDF import TDF_Label
    from OCP.TDocStd import TDocStd_Document
    from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
    from OCP.TopExp import TopExp_Explorer
    from OCP.TopLoc import TopLoc_Location
    from OCP.TopoDS import TopoDS
    from OCP.XCAFDoc import XCAFDoc_ColorType, XCAFDoc_DocumentTool
    doc = TDocStd_Document(TCollection_ExtendedString("x"))
    reader = STEPCAFControl_Reader()
    reader.SetColorMode(True)
    reader.ReadFile(path)
    reader.Transfer(doc)
    shapes = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    colours = XCAFDoc_DocumentTool.ColorTool_s(doc.Main())
    as_face = getattr(TopoDS, "Face", None) or TopoDS.Face_s
    out = []

    def colour(shape):
        c = Quantity_Color()
        for kind in (XCAFDoc_ColorType.XCAFDoc_ColorSurf, XCAFDoc_ColorType.XCAFDoc_ColorGen):
            if colours.GetColor(shape, kind, c):
                return tuple(round(v, 3) for v in (c.Red(), c.Green(), c.Blue()))
        return None

    def walk(label, loc):
        if shapes.IsReference_s(label):
            target = TDF_Label()
            shapes.GetReferredShape_s(label, target)
            return walk(target, loc.Multiplied(shapes.GetLocation_s(label)))
        if shapes.IsAssembly_s(label):
            parts = Sequence_TDF_Label()
            shapes.GetComponents_s(label, parts)
            for i in range(1, parts.Length() + 1):
                walk(parts.Value(i), loc)
            return None
        shape = shapes.GetShape_s(label)
        BRepMesh_IncrementalMesh(shape, .1, False, .35, False)
        base, groups = colour(shape), {}
        faces = TopExp_Explorer(shape, TopAbs_FACE)
        while faces.More():
            face, at = as_face(faces.Current()), TopLoc_Location()
            mesh = BRep_Tool.Triangulation_s(face, at)
            if mesh:
                V, F = groups.setdefault(colour(face) or base, ([], []))
                o, move = len(V) - 1, loc.Transformation().Multiplied(at.Transformation())
                for i in range(1, mesh.NbNodes() + 1):
                    p = mesh.Node(i).Transformed(move)
                    V.append((p.X(), p.Y(), p.Z()))
                for i in range(1, mesh.NbTriangles() + 1):
                    a, b, c = mesh.Triangle(i).Get()
                    F.append((o + a, o + c, o + b) if face.Orientation() == TopAbs_REVERSED else (o + a, o + b, o + c))
            faces.Next()
        out.extend((np.array(V, "f4"), np.array(F, "i4")) for V, F in groups.values())

    free = Sequence_TDF_Label()
    shapes.GetFreeShapes(free)
    for i in range(1, free.Length() + 1):
        walk(free.Value(i), TopLoc_Location())
    return out


def finishes(solids):
    groups = {}
    for i, name in FINISH.items():
        V, F = solids[i]
        if len(F) > 30 or i == 22:   # the rest are stray slivers
            groups.setdefault(name, []).append(V[F])
    # the sockets are single grey solids in the CAD, so their plastic is picked out by position
    for i, dx in ((0, None), (16, 0), (15, 20)):
        T = solids[i][0][solids[i][1]]
        c, kind = T.mean(1), np.full(len(T), "steel    ")

        def box(x0, x1, z0, z1, y0, y1):
            return (c[:, 0] > x0) & (c[:, 0] < x1) & (c[:, 2] > z0) & (c[:, 2] < z1) & (c[:, 1] > y0) & (c[:, 1] < y1)
        if dx is None:
            kind[box(-17.3, -5.1, -25, -9, -58.4, -42)] = "black"
            for a, b in ((-14.95, -13.15), (-23.45, -21.65)):
                kind[box(-16.9, -5.5, a - .08, b + .08, -60, -44)] = "blue"
        else:
            kind[box(dx + .6, dx + 14.2, -29.7, -19.2, -58.9, -30)] = "black"
            kind[box(dx + 1.2, dx + 13.8, -16.2, -10.7, -58.5, -40)] = "steeldark"
            kind[box(dx + 1.8, dx + 13.2, -15.1, -13.1, -60, -42)] = "blue"
            for a in (.1, 12.0):
                kind[box(dx + a, dx + a + 2.7, -29.65, -28.35, -60, -58)] = "ledlens"
        for k in sorted(set(kind)):
            groups.setdefault(k.strip(), []).append(T[kind == k])
    return {k: np.concatenate(v).astype("f4") for k, v in groups.items()}


def web(groups, budget=60000, views=160):
    """Drop triangles no outside view can see, then simplify each finish."""
    import fast_simplification
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    names = list(groups)
    T = np.concatenate([groups[k] for k in names]).astype(float)
    part = np.repeat(np.arange(len(names)), [len(groups[k]) for k in names])
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
    rays = RayMeshIntersector(trimesh.Trimesh(T.reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3), process=False))
    seen = np.zeros(len(T), bool)
    spots = np.array([[1 / 3] * 3, [.7, .15, .15], [.15, .7, .15], [.15, .15, .7]])
    for k in range(views):   # evenly spread directions
        z, turn = 1 - 2 * (k + .5) / views, 4 * np.pi * k / (1 + 5 ** .5)
        r = (1 - z * z) ** .5
        v = np.array([r * np.cos(turn), r * np.sin(turn), z])
        todo = np.where(~seen)[0]
        p = (T[todo] * spots[k % 4][:, None]).sum(1) + n[todo] * (np.sign(n[todo] @ v) * .01)[:, None]
        seen[todo[~rays.intersects_any(p, np.repeat(v[None], len(p), 0))]] = True
    out = {}
    for i, k in enumerate(names):
        t = T[seen & (part == i)]
        if not len(t):
            continue
        V, F = np.unique(np.round(t.reshape(-1, 3), 3), axis=0, return_inverse=True)
        F = F.reshape(-1, 3)
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        cut = 1 - min(1, max(400, budget * len(F) / seen.sum()) / len(F))
        if cut > 0:
            V, F = fast_simplification.simplify(V.astype("f4"), F.astype("i4"), cut, agg=5)
        out[k] = V[F].astype("f4")
    return out


if __name__ == "__main__":
    step, target = sys.argv[1:]
    full = finishes(read_step(step))
    np.savez(target, **full)
    np.savez_compressed(target.replace(".npz", "-web.npz"), **web(full))
