"""Echo Show 5 (2nd generation, 2021), charcoal. Amazon publish no CAD: built from their size (148 x 86 x 73 mm) and photos.

TechRadar and Tom's Guide photographed the side, back, front and top corner. What they show: a flat 148 x 88 mm frame
about 15 mm deep in smooth matte plastic, leaning back 25 degrees and standing on its rear lower edge; black glass inside a
thin rim; a wide lower bezel; a square camera window at the top right; on the frame's top edge, from the left: microphone
off, volume down, volume up, camera shutter; a fabric wedge behind that rounds under and in at the sides.
Millimetres here, metres outside. Stands on z = 0, screen facing -Y.

The first-generation Show 5 and Show 8 are the same kind of case: see amazon_echo_show_1st_gen.py.
"""

import math

import bmesh
import bpy
import film_lib as F
from film_lib import V
from mathutils import Matrix

GEN2 = dict(
    size=(148.0, 88.0, 14.6), lean=25, corner=13.0,
    # side outline of the fabric (y back, z up) read off the side photo, then how far it tapers in at each side
    side=[(13.2, 0.0), (30, 0.0), (52, 0.0), (60, 1.4), (66, 5.0), (70.5, 11), (72.8, 18.5), (72.9, 26), (71, 34), (67.2, 43.5),
          (61, 57), (55, 70), (50.2, 79.2)],
    taper=(21, 2.6),
    screen=(121.0, 60.5), above=9.8,  # measured on three photos: 0.817 of the width, 2:1
    camera=(24, 5.6),  # from the right and top edges
    keys=(-31, -7, 17), slot=50,
    foot=(118, 38, 38),  # width, depth, middle
)


def _fabric():
    """Woven polyester: offset rows of short dark-grey stitches, each about 0.9 x 0.55 mm."""
    m = F.Mat("echo-fabric")
    tc = m.node("ShaderNodeTexCoord")
    br = m.node("ShaderNodeTexBrick", offset=0.5)
    m.link(tc.outputs["UV"], br.inputs["Vector"])
    for k, v in (("Scale", 1.0), ("Brick Width", 0.95), ("Row Height", 0.55), ("Mortar Size", 0.10), ("Mortar Smooth", 1.0)):
        br.inputs[k].default_value = v
    br.inputs["Color1"].default_value, br.inputs["Color2"].default_value = F.lin("#2c2e33"), F.lin("#1d1e22")
    br.inputs["Mortar"].default_value = F.lin("#08090a")
    m.to(br.outputs["Color"], "Base Color")
    h = m.math("SUBTRACT", 1.0, br.outputs["Fac"])
    m.to(m.bump(h, 0.8, 0.00025), "Normal")
    m.set(Roughness=0.85, Sheen_Weight=0.03, Sheen_Roughness=0.5, Specular_IOR_Level=0.15)
    m.mat.diffuse_color = F.lin("#26282c")  # what the weave averages to; the web model uses it (see export_glb)
    return m


def _wedge(mat, spec):
    """Fabric body as slices parallel to the frame."""
    (W, _, T), LEAN, (inset, power) = spec["size"], math.radians(spec["lean"]), spec["taper"]
    d0 = math.sin(LEAN) * T  # lift of the front lower edge
    cut = []
    for y, z in spec["side"]:  # into frame axes: d behind the glass plane, s up the slope
        yy, zz = y, z - d0
        cut.append((yy * math.cos(LEAN) - zz * math.sin(LEAN), yy * math.sin(LEAN) + zz * math.cos(LEAN)))
    top_i = max(range(len(cut)), key=lambda i: cut[i][0])
    lower, upper = cut[:top_i + 1], cut[top_i:][::-1]

    def at(path, d):
        for (d1, s1), (d2, s2) in zip(path, path[1:]):
            if d1 <= d <= d2:
                return s1 + (s2 - s1) * (d - d1) / max(1e-9, d2 - d1)
        return path[-1][1] if d > path[-1][0] else path[0][1]
    dm = cut[top_i][0] - 0.3
    first = "ports" in spec
    run = [0.0]  # distance along the back, bottom to top, so the weave keeps its size on the slope
    for a, b in zip(spec["side"], spec["side"][1:]):
        run.append(run[-1] + math.dist(a, b))

    def along(z):
        for (_, z1), (_, z2), r1, r2 in zip(spec["side"], spec["side"][1:], run, run[1:]):
            if z1 < z <= z2:
                return r1 + (r2 - r1) * (z - z1) / (z2 - z1)
        return run[-1] if z > 0 else 0.0
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    rows, n = [], 34
    for i in range(n + 1):
        u = math.sin(math.pi / 2 * i / n)
        d = T - 0.3 + (dm - T + 0.3) * u
        s0, s1 = at(lower, d) + 0.7, at(upper, d) - 0.7
        hw = W / 2 - 0.7 - inset * (1 - math.sqrt(max(0.0, 1 - u ** power)))
        r = min(spec["corner"] - 0.6, max(0.5, (s1 - s0) / 2 - 0.2))
        ring = []
        outline = F.rounded_outline(2 * hw, max(1.0, s1 - s0), r, 10)
        if first:  # short faces, or the cut for the ports spoils the shading
            outline = [(p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m)
                       for j, (p, q) in enumerate(zip(outline, outline[1:] + outline[:1]))
                       for m in [40 if j % 11 == 10 else 1] for k in range(m)]
        for x, s in outline:
            sm = (s0 + s1) / 2 + s
            ring.append(bm.verts.new((x, d * math.cos(LEAN) + sm * math.sin(LEAN), d0 - d * math.sin(LEAN) + sm * math.cos(LEAN))))
        rows.append(ring)
    k = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for j in range(k):
            bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j]))
    bm.faces.new(rows[-1])
    if first:  # closed at the frame too, so the recess can be cut
        bm.faces.new(rows[0][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)  # the mapping below needs them
    for f in bm.faces:
        side_on = abs(f.normal.x) > 0.6
        for lp in f.loops:
            c = lp.vert.co
            back = c.z * 0.7 + c.y * 0.7 if not first else c.y if f.normal.z < -0.8 else along(c.z)
            lp[uv].uv = (c.y, c.z) if side_on else (c.x, back)
    return F.mesh_obj("echo-body", bm, mat, smooth=True, sharp=60)


def _cut(o, cutter):
    """Boolean, then face-weighted normals so the flats around the hole stay flat."""
    F.boolean(o, cutter)
    w = o.modifiers.new("w", "WEIGHTED_NORMAL")
    w.keep_sharp = True
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
        bpy.ops.object.modifier_apply(modifier=w.name)


def _ports(body, shell, dark, y, z, tilt):
    """The oval recess low on the back: seen from behind, power, micro-USB and 3.5 mm audio. Cuts the fabric."""
    steel = F.metal("echo-port-steel", "#b9bbbe", 0.3)
    tilt = math.radians(tilt)
    out = V(0, math.cos(tilt), math.sin(tilt))
    place = Matrix.Translation(V(0, y, z)) @ Matrix((V(-1, 0, 0), V(0, -out.z, out.y), out)).transposed().to_4x4()
    cut = F.slab("cut", F.rounded_outline(44.0, 14.4, 7.1, 16), 12, shell)
    cut.matrix_world = place @ Matrix.Translation((0, 0, -3.2)) @ cut.matrix_world
    _cut(body, cut)
    rim = F.slab("echo-port-rim", F.rounded_outline(43.8, 14.2, 7.0, 16), 2.1, shell, 0.4, 3)
    inner = F.slab("cut", F.rounded_outline(41.6, 12.0, 5.9, 16), 4, shell)
    inner.location.z = 1.0
    F.boolean(rim, inner)
    parts = [(rim, 0, -3.2),
             (F.lathe("echo-dc", [(4.1, 0), (4.1, 0.04), (0, 0.04)], dark, seg=48), -14.4, -2.2),
             (F.lathe("echo-dc-ring", [(3.1, 0), (3.1, 0.3), (2.7, 0.3), (2.7, 0)], steel, seg=48), -14.4, -2.17),
             (F.lathe("echo-dc-pin", [(0.8, 0), (0.8, 0.9), (0.5, 1.1), (0, 1.1)], steel, seg=24), -14.4, -2.17),
             (F.slab("echo-usb-shell", F.rounded_outline(7.8, 2.9, 0.8, 6), 0.06, steel), 0, -2.2),
             (F.slab("echo-usb", F.rounded_outline(7.0, 2.1, 0.6, 6), 0.09, dark), 0, -2.2),
             (F.slab("echo-usb-tongue", F.rounded_outline(4.4, 0.6, 0.1, 2), 0.13, steel), 0, -2.2),
             (F.lathe("echo-jack", [(2.9, 0), (2.9, 0.05), (0, 0.05)], dark, seg=48), 14.4, -2.2),
             (F.lathe("echo-jack-ring", [(2.1, 0), (2.1, 0.15), (1.8, 0.15), (1.8, 0)], steel, seg=48), 14.4, -2.17)]
    for o, x, dz in parts:
        o.matrix_world = place @ Matrix.Translation((x, 0, dz)) @ o.matrix_world
    return [p[0] for p in parts]


def build(screen, glow=2.2, spec=GEN2):
    """Returns the meshes, in metres."""
    (W, L, T), LEAN, R = spec["size"], math.radians(spec["lean"]), spec["corner"]
    shell = F.plastic("echo-frame", "#17191c", 0.50)
    shell.set(Specular_IOR_Level=0.10)  # soft-touch matte: little sheen even with a window on it
    glass = F.cover_glass("echo-glass")
    first = "ports" in spec
    dark = F.plastic("echo-dark", "#0b0b0d", 0.6)
    ink = F.plastic("echo-ink", "#a9abae", 0.6, grain_depth=0.0)
    objs = [_wedge(_fabric(), spec)]
    face = []  # parts in face axes: x right, y up the slope from the middle, z out of the glass

    def put(o, x=0.0, y=0.0, z=0.0, rot=0.0):
        o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, "Z") @ o.matrix_world
        face.append(o)
        return o
    body = F.slab("echo-frame", F.rounded_outline(W, L, R, 16), T, shell, 0.9, 4)
    pocket = F.slab("cut", F.rounded_outline(W - 2.6, L - 2.6, R - 1.3, 16), 3, shell)
    pocket.location.z = T - 0.75
    F.boolean(body, pocket)
    put(body, z=-T)
    put(F.slab("echo-glass", F.rounded_outline(W - 2.9, L - 2.9, R - 1.45, 16), 0.5, glass, 0.18, 3), z=-0.75)
    # lit panel under the glass: 0.02 mm proud so it is never hidden
    m = F.Mat("echo-screen")
    c = m.image(screen, "sRGB", ext="EXTEND")
    m.set(Base_Color=(0.002, 0.002, 0.003, 1), IOR=1.52, Emission_Strength=glow)
    m.to(c, "Emission Color").to(m.dust(0.03, 0.10, 70.0), "Roughness")
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    sw, sh = spec["screen"]
    f = bm.faces.new([bm.verts.new(p) for p in ((-sw / 2, -sh / 2, 0), (sw / 2, -sh / 2, 0), (sw / 2, sh / 2, 0), (-sw / 2, sh / 2, 0))])
    for lp, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uv].uv = t
    put(F.mesh_obj("echo-screen", bm, m), y=L / 2 - spec["above"] - sh / 2, z=-0.23)
    # camera: clear window with the lens behind it, square on the second generation and round on the first
    win = F.plastic("echo-cam-window", "#5b5c5f" if "round" in spec else "#2b2c2f", 0.25, grain_depth=0.0, coat=1.0)
    lens = F.cover_glass("echo-cam-lens", (0.004, 0.004, 0.008))
    cx, cy = W / 2 - spec["camera"][0], L / 2 - spec["camera"][1]
    if "round" in spec:
        q = spec["round"] / 2
        put(F.lathe("echo-cam", [(q, 0), (q, 0.03), (0, 0.03)], win, seg=64), cx, cy, -0.25)
    else:
        put(F.slab("echo-cam", F.rounded_outline(4.1, 4.1, 0.7, 6), 0.03, win), cx, cy, -0.25)
    q = 0.6 if "round" in spec else 1.05
    put(F.lathe("echo-lens", [(q, 0), (q, 0.02), (0, 0.02)], lens, seg=48), cx, cy, -0.22)

    # top edge: local axes x right, z out of the edge; the middle of the edge is at depth -T / 2
    def on_top(o, x, lift=0.0, dz=0.0):
        o.matrix_world = Matrix.Translation((x, L / 2 + lift, -T / 2 + dz)) @ Matrix.Rotation(math.radians(-90), 4, "X") @ o.matrix_basis
        face.append(o)
    keys = spec["keys"]
    for x, kind in zip(keys, ("mute", "minus", "plus")):
        r = spec.get("key", 4.85)
        on_top(F.lathe("echo-seat", [(r + 0.35, 0.0), (r + 0.35, 0.03), (0, 0.03)], dark, seg=64), x)
        on_top(F.lathe("echo-btn", [(r, 0.0), (r, 0.35), (r - 0.25, 0.6), (2.5, 0.42), (0, 0.36)], shell, seg=64, sharp=60), x)
        if kind != "mute":
            on_top(F.rbox("echo-mark", (3.0, 0.5, 0.06), (0, 0, 0.42), ink, 0), x)
        if kind == "plus":
            on_top(F.rbox("echo-mark", (0.5, 3.0, 0.06), (0, 0, 0.42), ink, 0), x)
        if kind == "mute":
            on_top(F.rbox("echo-mark", (0.4 if first else 0.5, 3.6, 0.06), (0, 0, 0.42), ink, 0, rot=(0, 0, -0.8 if first else 0.8)), x)
            mark = F.slab("echo-mark", F.rounded_outline(1.9 if first else 1.3, 2.9 if first else 2.4, 0.94 if first else 0.64, 8), 0.45, ink)
            if first:  # an outlined microphone
                F.boolean(mark, F.slab("cut", F.rounded_outline(1.2, 2.2, 0.59, 8), 2, ink))
            on_top(mark, x)
    for x in ((keys[0] + keys[1]) / 2, (keys[1] + keys[2]) / 2):
        on_top(F.lathe("echo-mic", [(0.45, 0), (0.45, 0.03), (0, 0.03)], dark, seg=24), x)
    if first:  # an open slot with the knob at its left end: the camera is uncovered
        cut = F.slab("cut", F.rounded_outline(16.4, 8.6, 4.25, 16), 3, shell)
        cut.matrix_basis = body.matrix_basis.inverted() @ Matrix.Translation((spec["slot"], L / 2, -T / 2)) @ \
            Matrix.Rotation(math.radians(-90), 4, "X") @ Matrix.Translation((0, 0, -1.4))
        world, body.matrix_basis = body.matrix_basis.copy(), Matrix.Identity(4)
        _cut(body, cut)
        body.matrix_basis = world
        on_top(F.slab("echo-slot", F.rounded_outline(16.4, 8.6, 4.25, 16), 0.03, dark), spec["slot"], dz=0, lift=-1.38)
        on_top(F.lathe("echo-shutter", [(3.85, 0), (3.85, 1.6), (3.6, 1.85), (0, 1.75)], shell, seg=64), spec["slot"] - 3.9, lift=-1.35)
    else:
        on_top(F.slab("echo-slot", F.rounded_outline(15.5, 8.2, 4.05, 12), 0.03, dark), spec["slot"])
        on_top(F.lathe("echo-shutter", [(3.7, 0), (3.7, 0.5), (3.4, 0.8), (0, 0.6)], shell, seg=48), spec["slot"] - 3.6)

    u, nrm = V(0, math.sin(LEAN), math.cos(LEAN)), V(0, -math.cos(LEAN), math.sin(LEAN))
    M = Matrix((V(1, 0, 0), u, nrm)).transposed().to_4x4()
    foot = V(0, 0, math.sin(LEAN) * T)
    place = Matrix.Translation(foot + u * L / 2) @ M
    bpy.context.view_layer.update()
    for o in face:
        o.matrix_world = place @ o.matrix_world
    objs += face
    if "ports" in spec:
        objs += _ports(objs[0], shell, dark, *spec["ports"])
    fw, fd, fy = spec["foot"]
    if first:
        foot = F.slab("echo-foot", F.rounded_outline(fw, fd, 9.0, 10), 1.0, dark, 0.3)
        foot.location = (0, fy, -0.2)
        objs.append(foot)
    else:
        objs.append(F.rbox("echo-foot", (fw, fd, 1.0), (0, fy, 0.3), dark, 0.3))
    bpy.context.view_layer.update()
    for o in objs:  # into metres, so the materials' grain is at its real size
        o.data.transform(Matrix.Scale(0.001, 4) @ o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
    bpy.context.view_layer.update()
    return objs
