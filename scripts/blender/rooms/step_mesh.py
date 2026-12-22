"""Mesh chosen solids of a big maker STEP with OpenCASCADE's own mesher: seconds where step_to_obj.py (gmsh) takes an hour.

    python3 -m venv V && V/bin/pip install cadquery-ocp
    V/bin/python -I scripts/blender/rooms/step_mesh.py in.stp                     # list: id, faces, bounds in mm
    V/bin/python -I scripts/blender/rooms/step_mesh.py in.stp out.obj 22,26 0.015  # ids, tolerance in mm

Solid ids count from 1 in file order, the same as step_to_obj.py's. Millimetres, one object `v<id>_solid` per solid.
Used for: Seeed SenseCAP Indicator (files.seeedstudio.com/wiki/SenseCAP_Indicator/Indicator_3D.stp)
and Seeed SenseCAP Watcher (Seeed-Studio/OSHW-SenseCAP-Watcher, Hardware/SenseCAP_Watcher-3D-Shell_v1.stp).
"""

import sys

from OCP.Bnd import Bnd_Box
from OCP.BRep import BRep_Tool
from OCP.BRepBndLib import BRepBndLib
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.STEPControl import STEPControl_Reader
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED, TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS


def walk(shape, kind):
    ex = TopExp_Explorer(shape, kind)
    while ex.More():
        yield ex.Current()
        ex.Next()


def main():
    r = STEPControl_Reader()
    r.ReadFile(sys.argv[1])
    r.TransferRoots()
    solids = list(walk(r.OneShape(), TopAbs_SOLID))
    if len(sys.argv) < 3:
        for i, s in enumerate(solids, 1):
            b = Bnd_Box()
            BRepBndLib.Add_s(s, b, False)
            lo, hi = b.CornerMin(), b.CornerMax()
            print(i, sum(1 for _ in walk(s, TopAbs_FACE)), [round(v, 1) for p in (lo, hi) for v in (p.X(), p.Y(), p.Z())])
        return
    tol, base = float(sys.argv[4]) if len(sys.argv) > 4 else 0.02, 1
    with open(sys.argv[2], "w") as out:
        for i in (int(k) for k in sys.argv[3].split(",")):
            BRepMesh_IncrementalMesh(solids[i - 1], tol, False, 0.15, True)
            out.write(f"o v{i}_solid\n")
            for f in walk(solids[i - 1], TopAbs_FACE):
                f, loc = TopoDS.Face(f) if not hasattr(TopoDS, "Face_s") else TopoDS.Face_s(f), TopLoc_Location()
                t = BRep_Tool.Triangulation_s(f, loc)
                if t is None:
                    print(f"solid {i}: a face could not be meshed", file=sys.stderr)
                    continue
                tr = loc.Transformation()
                for k in range(1, t.NbNodes() + 1):
                    p = t.Node(k).Transformed(tr)
                    out.write(f"v {p.X():.5f} {p.Y():.5f} {p.Z():.5f}\n")
                for k in range(1, t.NbTriangles() + 1):
                    a, b, c = t.Triangle(k).Get()
                    if f.Orientation() == TopAbs_REVERSED:
                        b, c = c, b
                    out.write(f"f {a + base - 1} {b + base - 1} {c + base - 1}\n")
                base += t.NbNodes()


if __name__ == "__main__":
    main()
