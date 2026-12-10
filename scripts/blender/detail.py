"""Procedural detail pass for hackshop GLBs (render-only geometry enrichment).

Imported by render_product.py. Everything here is driven by the glTF extras
export-glb.ts writes on each mesh (partId, kind, shape, finish, sizeMm, axis,
radiusMm, external, ...), so it applies to every board model instead of being
tuned to one:

- shells (kind shell-*): the sharp outer/inner edges get a real rounded fillet
  (0.8 mm on metal, 0.6 mm on plastic, clamped to the wall), and the front
  outer rim of metal shells gets a 45 degree diamond-cut chamfer on its own
  material slot (rendered polished);
- USB-C ports (port parts named usb* whose outward face has USB-C
  proportions): the box is rebuilt as a stadium-shaped plated receptacle with
  a flared lip, a dark cavity and a tongue with gold contacts, and a matching
  stadium opening is cut into any shell it sits in (exact boolean);
- plugs (port parts named *plug*): rounded overmould with a ribbed strain-
  relief boot on the cable side (found from the nearest cable end) and a metal
  USB-C plug shell on the free side unless it is inserted in a receptacle;
- buttons: caps rebuilt along their outward axis (radial for side buttons on
  round shells) with a domed top and a shadow groove where they leave the
  case; tiny PCB tact switches get a round plunger instead.

Geometry is built in a canonical frame (u, v across, +z out) and mapped into
each object's local frame. Object-local frame = the model's part frame mapped
by the glTF importer: part (x, y, z) -> local (x, -z, y), metres.
"""

from __future__ import annotations

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

MM = 0.001
# Part frame (three.js, mm, +z = front) -> Blender object-local frame.
P2L = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
FRONT = Vector((0, -1, 0))  # part +z in object-local coordinates

# Material slot roles used by the objects this module builds. The render
# script turns them into real materials (see render_product.detail_material).
ROLE_STEEL = "plated-steel"
ROLE_CAVITY = "cavity-black"
ROLE_GOLD = "gold-contacts"
ROLE_RUBBER = "overmold"
ROLE_POLISHED = "polished-chamfer"


def alive(obj) -> bool:
    try:
        obj.name
        return True
    except ReferenceError:
        return False


def prop(obj, key, default=None):
    try:
        value = obj.get(key, default)
    except (TypeError, ReferenceError):
        return default
    return default if value is None else value


def part_size(obj) -> Vector | None:
    s = prop(obj, "sizeMm")
    if s is None or len(s) != 3:
        return None
    return Vector((float(s[0]), float(s[1]), float(s[2]))) * MM


def part_axes() -> list[Vector]:
    """Object-local unit vectors of the part's x, y, z axes."""
    return [P2L @ Vector(v) for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]


# ---------------------------------------------------------------------------
# Small mesh builders (canonical frame: outline in u/v, extruded along z)


def rrect(w: float, h: float, r: float, seg: int = 8) -> list[tuple[float, float]]:
    """Rounded rectangle outline, CCW, 4*seg points (no duplicates, also for stadiums)."""
    w, h = max(w, 1e-6), max(h, 1e-6)
    r = max(1e-7, min(r, w / 2, h / 2))
    corners = ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180),
               (w / 2 - r, -h / 2 + r, 270))
    pts = []
    for cx, cy, a0 in corners:
        for i in range(seg):
            a = math.radians(a0 + 90.0 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def ring(w, h, r, z, inset=0.0):
    """A loft ring: rounded rect w x h (corner r) shrunk by inset, at height z."""
    return (w - 2 * inset, h - 2 * inset, max(r - inset, 1e-7), z)


def loft(bm, rings, cap_start=True, cap_end=True, material=0, seg=8, start_material=None, end_material=None):
    vrings = [[bm.verts.new((x, y, z)) for x, y in rrect(w, h, r, seg)] for w, h, r, z in rings]
    n = len(vrings[0])
    for a, b in zip(vrings, vrings[1:]):
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            f.material_index = material
    if cap_start:
        f = bm.faces.new(list(reversed(vrings[0])))
        f.material_index = material if start_material is None else start_material
    if cap_end:
        f = bm.faces.new(vrings[-1])
        f.material_index = material if end_material is None else end_material
    return vrings


def bridge(bm, a, b, material=0):
    n = len(a)
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((a[i], a[j], b[j], b[i]))
        f.material_index = material


def box(bm, center, size, material=0):
    cx, cy, cz = center
    sx, sy, sz = (s / 2 for s in size)
    vs = [bm.verts.new((cx + dx * sx, cy + dy * sy, cz + dz * sz))
          for dx in (-1, 1) for dy in (-1, 1) for dz in (-1, 1)]
    for quad in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        f = bm.faces.new([vs[i] for i in quad])
        f.material_index = material


def frame(u: Vector, n: Vector, origin: Vector) -> Matrix:
    """4x4 from canonical (u, v, z=n) to object-local, v = n x u."""
    u = (u - n * u.dot(n)).normalized()
    v = n.cross(u).normalized()
    m = Matrix.Identity(4)
    for i in range(3):
        m[i][0], m[i][1], m[i][2], m[i][3] = u[i], v[i], n[i], origin[i]
    return m


def finish_bmesh(bm, mesh, transform: Matrix | None = None) -> None:
    if transform is not None:
        bmesh.ops.transform(bm, matrix=transform, verts=bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(35))


def replace_mesh(obj, name: str, bm, transform: Matrix) -> None:
    """Swap obj's mesh for the bmesh, keeping the original materials (colour source)."""
    old = obj.data
    new = bpy.data.meshes.new(name)
    for mat in old.materials:
        new.materials.append(mat)
    obj.data = new
    finish_bmesh(bm, new, transform)
    if old.users == 0:
        bpy.data.meshes.remove(old)


def set_slots(obj, roles: list[str], keep_first: bool = False) -> None:
    """Record material roles per slot; render_product builds the materials."""
    obj["detail_roles"] = roles
    obj["detail_keep_first"] = keep_first


def new_object(name: str, like: bpy.types.Object) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    for coll in like.users_collection:
        coll.objects.link(obj)
    obj.matrix_world = like.matrix_world.copy()
    obj["kind"] = "detail"
    obj["partId"] = prop(like, "partId", like.name)
    obj["detail"] = True
    obj["generated"] = True
    return obj


def to_local(obj, world_point: Vector) -> Vector:
    return obj.matrix_world.inverted() @ world_point


def local_dir(obj, world_dir: Vector) -> Vector:
    return (obj.matrix_world.to_3x3().inverted() @ world_dir).normalized()


def world_verts(obj) -> list[Vector]:
    m = obj.matrix_world
    return [m @ v.co for v in obj.data.vertices]


def world_center(objs) -> Vector:
    pts = [p for o in objs for p in world_verts(o)]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return (lo + hi) / 2


def world_bbox(obj) -> tuple[Vector, Vector]:
    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    return (Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))),
            Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts))))


def boxes_overlap(a, b, pad=0.0) -> bool:
    return all(a[0][i] - pad <= b[1][i] and b[0][i] - pad <= a[1][i] for i in range(3))


# ---------------------------------------------------------------------------
# Shells: fillets and diamond-cut chamfer


def shell_edges(obj, metal: bool) -> dict:
    size = part_size(obj)
    thin = min(size) if size is not None else min(obj.dimensions)
    wall = float(prop(obj, "wallMm", 0.0)) * MM
    if thin < 1.2 * MM or "bezel" in obj.name:
        return {}
    fillet = (0.8 if metal else 0.6) * MM
    limit = min(wall * 0.4 if wall > 0 else thin * 0.3, thin * 0.3)
    fillet = min(fillet, limit)
    if fillet < 0.1 * MM:
        return {}
    original = obj.data.copy()
    lo0 = Vector([min(v.co[i] for v in original.vertices) for i in range(3)])
    hi0 = Vector([max(v.co[i] for v in original.vertices) for i in range(3)])
    # Try everything, then outer edges only; keep the first result that
    # stays inside the original bounds (bevel can spike on sliver triangles).
    for scope in ("all", "outer"):
        report = _shell_bevel(obj, metal, fillet, scope)
        co = [v.co for v in obj.data.vertices]
        lo = Vector([min(c[i] for c in co) for i in range(3)])
        hi = Vector([max(c[i] for c in co) for i in range(3)])
        tol = 0.05 * MM
        if all(lo[i] >= lo0[i] - tol and hi[i] <= hi0[i] + tol for i in range(3)):
            report["scope"] = scope
            bpy.data.meshes.remove(original)
            return report
        bad = obj.data
        obj.data = original.copy()
        bpy.data.meshes.remove(bad)
    obj.data = original
    obj.pop("polished_slot", None)
    return {"skipped": "bevel left the part bounds; kept the original edges"}


def _shell_bevel(obj, metal: bool, fillet: float, scope: str) -> dict:
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    # Merge the triangulated caps from three.js into n-gons first: bevel is far
    # more robust without long sliver triangles meeting the beveled edges.
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.5), use_dissolve_boundaries=False,
                             verts=bm.verts, edges=bm.edges)
    bm.normal_update()
    bm.edges.ensure_lookup_table()
    front = [-v.co.y for v in bm.verts]  # part z (front) of each vertex
    fmax = max(front)
    n = len(bm.verts)
    centre = Vector((sum(v.co.x for v in bm.verts) / n, 0.0, sum(v.co.z for v in bm.verts) / n))

    def sharp(e):
        return e.is_manifold and len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(40)

    def outer_side(e) -> bool:
        for f in e.link_faces:
            if abs(f.normal.y) < 0.3:  # a side wall face
                c = f.calc_center_median()
                radial = Vector((c.x - centre.x, 0.0, c.z - centre.z))
                return radial.length > 0 and f.normal.dot(radial) > 0
        return False

    report = {"fillet_mm": round(fillet / MM, 2)}
    chamfer_faces: set = set()
    if metal:
        rim = [e for e in bm.edges if sharp(e) and all(abs(-v.co.y - fmax) < 2e-5 for v in e.verts) and outer_side(e)]
        if rim:
            chamfer = min(0.55 * MM, fillet * 0.8)
            res = bmesh.ops.bevel(bm, geom=rim + list({v for e in rim for v in e.verts}), offset=chamfer,
                                  offset_type="OFFSET", segments=1, profile=0.5, affect="EDGES",
                                  clamp_overlap=True, material=1)
            chamfer_faces = set(res.get("faces", []))
            report["chamfer_mm"] = round(chamfer / MM, 2)
            report["chamfer_edges"] = len(rim)
    bm.edges.ensure_lookup_table()
    edges = [e for e in bm.edges if sharp(e) and not any(f in chamfer_faces for f in e.link_faces)]
    if scope == "outer":
        edges = [e for e in edges if outer_side(e)]
    if edges:
        bmesh.ops.bevel(bm, geom=edges + list({v for e in edges for v in e.verts}), offset=fillet,
                        offset_type="OFFSET", segments=4, profile=0.5, affect="EDGES", clamp_overlap=True,
                        material=-1)
        report["fillet_edges"] = len(edges)
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(30))
    if chamfer_faces:
        obj["polished_slot"] = True
    obj["detail_bevel"] = 0.1 * MM  # micro-bevel for the remaining (chamfer) edges
    return report


# ---------------------------------------------------------------------------
# Port openings and USB-C receptacles


def opening_plane(port, opening) -> tuple[Vector, Vector, Vector, float, float] | None:
    """(centre, normal, long_axis, long, short) of an opening decal, in port-local space."""
    inv = port.matrix_world.inverted()
    pts = [inv @ (opening.matrix_world @ v.co) for v in opening.data.vertices]
    if len(pts) < 3 or not opening.data.polygons:
        return None
    centre = sum(pts, Vector()) / len(pts)
    rot = (inv.to_3x3() @ opening.matrix_world.to_3x3())
    # Area-weighted: ShapeGeometry fans can start with degenerate triangles.
    acc = sum((p.normal * p.area for p in opening.data.polygons), Vector())
    if acc.length < 1e-12:
        return None
    normal = (rot @ acc.normalized()).normalized()
    # Outward: away from the port centre.
    if normal.dot(centre) < 0:
        normal = -normal
    axes = [a for a in part_axes() if abs(a.dot(normal)) < 0.5]
    ext = [max(p.dot(a) for p in pts) - min(p.dot(a) for p in pts) for a in axes]
    if len(axes) != 2:
        return None
    i_long = 0 if ext[0] >= ext[1] else 1
    return centre, normal, axes[i_long], ext[i_long], ext[1 - i_long]


def build_receptacle(bm, long: float, short: float, depth: float) -> None:
    """USB-C receptacle in canonical frame: face at z=0, cavity going to -depth.

    Slots: 0 plated steel shell, 1 black cavity/tongue, 2 gold contacts.
    """
    t = 0.22 * MM
    r = short / 2
    flare = 0.18 * MM
    outer = loft(bm, [ring(long + 2 * flare, short + 2 * flare, r + flare, 0.0),
                      ring(long, short, r, -0.35 * MM), ring(long, short, r, -depth)],
                 cap_start=False, cap_end=True, material=0)
    inner = loft(bm, [ring(long, short, r, 0.0, t), ring(long, short, r, -0.3 * MM, t),
                      ring(long, short, r, -depth + 0.4 * MM, t)],
                 cap_start=False, cap_end=True, material=0, end_material=1)
    bridge(bm, outer[0], inner[0], material=0)
    # Tongue: 0.7 mm thick, recessed ~1 mm from the face.
    tongue_w, tongue_t = long * 0.74, 0.7 * MM
    z0, z1 = -depth + 0.4 * MM, -1.0 * MM
    box(bm, (0, 0, (z0 + z1) / 2), (tongue_w, tongue_t, z1 - z0), material=1)
    # 12 contacts per side, 0.5 mm pitch.
    pitch = min(0.5 * MM, tongue_w / 13)
    for side in (-1, 1):
        for i in range(12):
            x = (i - 5.5) * pitch
            box(bm, (x, side * (tongue_t / 2 + 0.015 * MM), z1 - 1.6 * MM),
                (pitch * 0.55, 0.03 * MM, 3.0 * MM), material=2)


def stadium_cutter(name: str, like, long: float, short: float, depth: float, placement: Matrix):
    obj = new_object(name, like)
    bm = bmesh.new()
    clear = 0.2 * MM
    loft(bm, [ring(long + 2 * clear, short + 2 * clear, short / 2 + clear, 4.0 * MM),
              ring(long + 2 * clear, short + 2 * clear, short / 2 + clear, -depth)], seg=10)
    finish_bmesh(bm, obj.data, placement)
    obj.hide_render = True
    obj.display_type = "WIRE"
    obj["cutter"] = True
    return obj


def usb_receptacles(meshes, report) -> list[dict]:
    """Rebuild USB-C port boxes; return world placements of the receptacles."""
    placed = []
    by_name = {o.name: o for o in meshes}
    for port in list(meshes):
        if not alive(port):
            continue
        if prop(port, "kind") != "port" or prop(port, "detail", False):
            continue
        pid = str(prop(port, "partId", port.name)).lower()
        if "usb" not in pid or "plug" in pid or prop(port, "shape") != "roundedBox":
            continue
        openings = [o for n, o in by_name.items() if n.startswith(f"{port.name}-opening")]
        if not openings:
            continue
        plane = opening_plane(port, openings[0])
        if plane is None:
            continue
        centre, normal, long_axis, _ow, _oh = plane
        size = part_size(port)
        # The port's own face (part size across the two in-plane axes).
        local_size = Vector([abs(c) for c in (P2L @ size)])
        face = sorted((abs(a.dot(local_size)) for a in part_axes() if abs(a.dot(normal)) < 0.5), reverse=True)
        face_long, face_short = face[0], face[1]
        long_axis = max((a for a in part_axes() if abs(a.dot(normal)) < 0.5), key=lambda a: abs(a.dot(local_size)))
        ratio = face_long / max(face_short, 1e-6)
        if not (6.5 * MM <= face_long <= 10.5 * MM and 2.0 <= ratio <= 3.8):
            continue
        long, short = min(8.94 * MM, face_long), min(3.26 * MM, face_short)
        depth = min(7.4 * MM, max(3.0 * MM, abs(normal.dot(Vector([abs(c) for c in (P2L @ size)])))))
        face_centre = centre - normal * 0.04 * MM
        placement = frame(long_axis, normal, face_centre)
        bm = bmesh.new()
        build_receptacle(bm, long, short, depth)
        replace_mesh(port, f"{port.name}-receptacle", bm, placement)
        set_slots(port, [ROLE_STEEL, ROLE_CAVITY, ROLE_GOLD])
        port["detail_bevel"] = 0.0
        for o in openings:
            meshes.remove(o)
            bpy.data.objects.remove(o, do_unlink=True)
        world = port.matrix_world @ placement
        placed.append({"port": port, "world": world, "long": long, "short": short, "depth": depth})
        report[port.name] = f"USB-C receptacle {long / MM:.2f}x{short / MM:.2f} mm, {depth / MM:.1f} mm deep"
    return placed


def cut_shells(meshes, receptacles, report) -> None:
    shells = [o for o in meshes if str(prop(o, "kind", "")).startswith("shell") and not prop(o, "generated")]
    for rec in receptacles:
        port = rec["port"]
        local = port.matrix_world.inverted() @ rec["world"]
        cutter = stadium_cutter(f"{port.name}-cutter", port, rec["long"], rec["short"], rec["depth"] * 0.9, local)
        cbox = world_bbox(cutter)
        hits = []
        for shell in shells:
            if not boxes_overlap(world_bbox(shell), cbox):
                continue
            mod = shell.modifiers.new(f"cut-{port.name}", "BOOLEAN")
            mod.operation = "DIFFERENCE"
            mod.solver = "EXACT"
            mod.object = cutter
            if hasattr(mod, "use_self"):
                mod.use_self = True
            if hasattr(mod, "use_hole_tolerant"):
                mod.use_hole_tolerant = True
            hits.append(shell.name)
        if hits:
            report[cutter.name] = "stadium opening cut into " + ", ".join(hits)
        else:
            bpy.data.objects.remove(cutter, do_unlink=True)


# ---------------------------------------------------------------------------
# Cables, plugs and strain reliefs


def cable_ends(cable) -> list[tuple[Vector, Vector, float]]:
    """(end point, direction into the cable, radius) for both ends, world space."""
    mesh = cable.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6)
    boundary = {v for e in bm.edges if e.is_boundary for v in e.verts}
    loops, seen = [], set()
    for v in boundary:
        if v in seen:
            continue
        stack, group = [v], []
        while stack:
            x = stack.pop()
            if x in seen:
                continue
            seen.add(x)
            group.append(x.co.copy())
            stack.extend(e.other_vert(x) for e in x.link_edges if e.is_boundary)
        loops.append(group)
    allpts = [v.co.copy() for v in bm.verts]
    bm.free()
    m = cable.matrix_world
    ends = []
    for group in sorted(loops, key=len, reverse=True)[:2]:
        c = sum(group, Vector()) / len(group)
        radius = sum((p - c).length for p in group) / len(group)
        near = [p for p in allpts if 1.5 * radius < (p - c).length < 4.0 * radius]
        if not near:
            continue
        inward = (sum(near, Vector()) / len(near) - c).normalized()
        ends.append((m @ c, (m.to_3x3() @ inward).normalized(), radius))
    return ends


def build_plug(bm, w, h, length, boot_len, cable_r, tip: bool, ribbed=True) -> None:
    """Overmould along +z (tip side), boot towards -z. Slots: 0 rubber, 1 steel, 2 cavity."""
    r = min(w, h) * 0.42
    rr = min(0.9 * MM, min(w, h) * 0.22, length * 0.2)
    z0, z1 = -length / 2, length / 2
    rings = []
    for k in range(5):  # rounded back edge
        a = math.radians(90 * k / 4)
        rings.append(ring(w, h, r, z0 + rr * (1 - math.cos(a)), rr * (1 - math.sin(a))))
    for k in range(5):  # rounded front edge
        a = math.radians(90 * k / 4)
        rings.append(ring(w, h, r, z1 - rr * (1 - math.sin(a)), rr * (1 - math.cos(a))))
    loft(bm, rings, material=0)
    if boot_len > 0:
        bw, bh = min(w, h) * 0.82, min(w, h) * 0.82
        end = cable_r * 2.5
        boot = []
        n = 12
        for k in range(n + 1):
            t = k / n
            d = bw + (end - bw) * (t ** 0.8)
            dh = bh + (end - bh) * (t ** 0.8)
            rib = 0.1 * MM if (ribbed and t > 0.35 and k % 2 == 0) else 0.0
            boot.append(ring(d, dh, min(d, dh) / 2, z0 + 0.2 * MM - boot_len * t, rib))
        loft(bm, boot, material=0)
    if tip:
        long, short = min(8.25 * MM, w * 0.85), min(2.4 * MM, h * 0.7)
        tl = 6.6 * MM
        shell = loft(bm, [ring(long, short, short / 2, z1 - 0.3 * MM), ring(long, short, short / 2, z1 + tl)],
                     cap_start=False, cap_end=False, material=1)
        lip = loft(bm, [ring(long, short, short / 2, z1 + tl, 0.25 * MM),
                        ring(long, short, short / 2, z1 + tl - 1.6 * MM, 0.25 * MM)],
                   cap_start=False, cap_end=True, material=1, end_material=2)
        bridge(bm, shell[-1], lip[0], material=1)


def plugs_and_boots(meshes, receptacles, report) -> None:
    cables = [o for o in meshes if prop(o, "kind") == "cable"]
    ends = [e for c in cables for e in cable_ends(c)]
    rec_points = [r["world"].to_translation() for r in receptacles]
    for plug in list(meshes):
        if not alive(plug):
            continue
        pid = str(prop(plug, "partId", plug.name)).lower()
        if prop(plug, "kind") != "port" or "plug" not in pid or prop(plug, "detail", False):
            continue
        size = part_size(plug)
        if size is None:
            continue
        centre = plug.matrix_world.translation
        best = None
        for point, inward, radius in ends:
            d = (point - centre).length
            if d < max(size) * 1.2 and (best is None or d < best[0]):
                best = (d, point, inward, radius)
        if best is None:
            continue
        _, point, inward, cable_r = best
        out_dir = local_dir(plug, inward)  # cable leaves the plug this way
        axes = part_axes()
        k = max(range(3), key=lambda i: abs(axes[i].dot(out_dir)))
        n = -axes[k] * (1 if axes[k].dot(out_dir) > 0 else -1)  # tip direction
        others = [i for i in range(3) if i != k]
        others.sort(key=lambda i: -size[i])
        u = axes[others[0]]
        w, h, length = size[others[0]], size[others[1]], size[k]
        tip_world = plug.matrix_world @ (n * (length / 2 + 3.3 * MM))
        inserted = any((tip_world - p).length < 6 * MM for p in rec_points) or (
            not rec_points and any(prop(o, "kind") == "port" and o is not plug and "plug" not in str(prop(o, "partId", "")).lower()
                                   and (o.matrix_world.translation - tip_world).length < 6 * MM for o in meshes))
        boot_len = min(10 * MM, max(4 * MM, 1.3 * h))
        bm = bmesh.new()
        build_plug(bm, w, h, length, boot_len, cable_r, tip=not inserted)
        replace_mesh(plug, f"{plug.name}-overmold", bm, frame(u, n, Vector()))
        set_slots(plug, [ROLE_RUBBER, ROLE_STEEL, ROLE_CAVITY], keep_first=True)
        plug["detail_bevel"] = 0.0
        report[plug.name] = (f"overmould {w / MM:.1f}x{h / MM:.1f}x{length / MM:.1f} mm + {boot_len / MM:.1f} mm "
                             f"strain-relief boot" + ("" if inserted else " + USB-C plug shell"))


# ---------------------------------------------------------------------------
# Buttons


def body_centre(meshes) -> Vector:
    shells = [o for o in meshes if str(prop(o, "kind", "")).startswith("shell")]
    if not shells:
        shells = [o for o in meshes if prop(o, "kind") == "pcb"] or meshes
    return world_center(shells)


def round_body(meshes) -> bpy.types.Object | None:
    for o in meshes:
        if str(prop(o, "kind", "")).startswith("shell") and prop(o, "shape") == "cylinder" and (prop(o, "axis", "z") == "z"):
            return o
    return None


def ray_protrusion(meshes, origin_world: Vector, inward_world: Vector, limit: float) -> float | None:
    """Distance from origin along inward to the first shell surface, if within limit."""
    best = None
    for shell in meshes:
        if not str(prop(shell, "kind", "")).startswith("shell") or prop(shell, "generated"):
            continue
        inv = shell.matrix_world.inverted()
        o = inv @ origin_world
        d = (inv.to_3x3() @ inward_world).normalized()
        ok, loc, _n, _i = shell.ray_cast(o, d, distance=limit)
        if ok:
            dist = (shell.matrix_world @ loc - origin_world).length
            best = dist if best is None else min(best, dist)
    return best


def build_cap(bm, a, b, r, length, groove_z: float | None) -> None:
    """Button cap along +z from 0 to length, domed top, optional shadow groove."""
    dome = min(0.3 * min(a, b), 0.45 * length, 1.0 * MM)
    rings = [ring(a, b, r, 0.0)]
    if groove_z is not None:
        g = min(0.22 * MM, 0.1 * min(a, b))
        gh = 0.32 * MM
        z0 = max(0.05 * MM, groove_z - gh / 2)
        z1 = min(length - dome - 0.05 * MM, groove_z + gh / 2)
        if z1 > z0 + 0.1 * MM:
            rings += [ring(a, b, r, z0), ring(a, b, r, z0 + 0.04 * MM, g), ring(a, b, r, z1 - 0.04 * MM, g),
                      ring(a, b, r, z1)]
    for k in range(7):
        t = math.radians(90 * k / 6)
        rings.append(ring(a, b, r, length - dome + dome * math.sin(t), dome * (1 - math.cos(t)) * 0.75))
    loft(bm, rings, material=0)


def build_tact(bm, a, b, length) -> None:
    """SMD tact switch: square body (keeps its material) + round plunger on top."""
    body_h = length * 0.65
    loft(bm, [ring(a, b, 0.15 * MM, 0.0), ring(a, b, 0.15 * MM, body_h)], material=0)
    d = min(a, b) * 0.55
    loft(bm, [ring(d, d, d / 2, body_h - 0.05 * MM), ring(d, d, d / 2, length - 0.08 * MM),
              ring(d, d, d / 2, length, 0.08 * MM)], material=1, seg=10)


def buttons(meshes, report) -> None:
    centre = body_centre(meshes)
    rb = round_body(meshes)
    for btn in list(meshes):
        if not alive(btn):
            continue
        if prop(btn, "kind") != "button" or prop(btn, "detail", False):
            continue
        size = part_size(btn)
        if size is None or prop(btn, "shape") not in ("box", "roundedBox"):
            continue
        axes = part_axes()
        k = min(range(3), key=lambda i: size[i])
        c_world = btn.matrix_world.translation
        rel = local_dir(btn, c_world - centre) if (c_world - centre).length > 1e-6 else FRONT
        sign = 1 if axes[k].dot(rel) >= 0 else -1
        n = axes[k] * sign
        if rb is not None and k != 2:
            # Side button on a round case: push out radially in the face plane.
            radial = rel - FRONT * rel.dot(FRONT)
            if radial.length > 1e-6:
                n = radial.normalized()
        others = [i for i in range(3) if i != k]
        u = axes[others[0]]
        a, b = size[others[0]], size[others[1]]
        pts = [v.co for v in btn.data.vertices]
        top = max(p.dot(n) for p in pts)
        length = size[k]
        base = top - length
        tact = max(size) < 6.5 * MM and k == 2 and prop(btn, "shape") == "box"
        bm = bmesh.new()
        if tact:
            build_tact(bm, a, b, length)
            label = "tact switch body + round plunger"
            set_slots(btn, ["keep", ROLE_CAVITY], keep_first=True)
        else:
            r = min(float(prop(btn, "radiusMm", 0.0)) * MM or min(a, b) * 0.2, min(a, b) * 0.45)
            top_world = btn.matrix_world @ (n * top)
            inward = -(btn.matrix_world.to_3x3() @ n).normalized()
            hit = ray_protrusion(meshes, top_world, inward, length + 2 * MM)
            groove = None
            if hit is not None and hit > 0.45 * MM:
                groove = length - hit + 0.18 * MM
            build_cap(bm, a, b, r, length, groove)
            label = "domed cap" + (f" + shadow groove ({hit / MM:.2f} mm proud)" if groove is not None else "")
        replace_mesh(btn, f"{btn.name}-cap", bm, frame(u, n, n * base))
        btn["detail_bevel"] = 0.06 * MM
        btn["detail_cleaned"] = True
        report[btn.name] = label


# ---------------------------------------------------------------------------
# Entry point


def enrich(meshes: list[bpy.types.Object]) -> dict:
    """Run the detail pass in place. `meshes` may lose objects (port decals).

    Call after the meshes are welded and before bevel modifiers are added.
    Returns a report (object -> what was done).
    """
    report: dict[str, object] = {}
    for obj in meshes:
        kind = str(prop(obj, "kind", ""))
        if kind.startswith("shell") and not prop(obj, "detail", False) and prop(obj, "source") != "stl":
            finish = str(prop(obj, "finish", "")).lower()
            metal = finish in ("metal", "anodized")
            res = shell_edges(obj, metal)
            if res:
                report[obj.name] = res
    receptacles = usb_receptacles(meshes, report)
    cut_shells(meshes, receptacles, report)
    plugs_and_boots(meshes, receptacles, report)
    buttons(meshes, report)
    return report
