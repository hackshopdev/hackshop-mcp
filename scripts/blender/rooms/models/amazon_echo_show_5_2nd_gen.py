"""Echo Show 5 (2nd generation, 2021), charcoal. Amazon publish no CAD: built from their size (148 x 86 x 73 mm) and photos.

TechRadar and Tom's Guide photographed the side, back, front and top corner. What they show: a flat 148 x 88 mm frame
about 15 mm deep in smooth matte plastic, leaning back 25 degrees and standing on its rear lower edge; black glass inside a
thin rim; a wide lower bezel; a square camera window at the top right; on the frame's top edge, from the left: microphone
off, volume down, volume up, camera shutter; a fabric wedge behind that rounds under and in at the sides.
Millimetres here, metres outside. Stands on z = 0, screen facing -Y.
"""

import math

import bmesh
import film_lib as F
from film_lib import V
from mathutils import Matrix

W, L, T, LEAN = 148.0, 88.0, 14.6, math.radians(25)
SCREEN = (121.0, 60.5)  # measured on three photos: 0.817 of the width, 2:1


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
    return m


def _wedge(mat):
    """Fabric body as slices parallel to the frame. Side outline (y back, z up) read off the side photo."""
    side = [(13.2, 0.0), (30, 0.0), (52, 0.0), (60, 1.4), (66, 5.0), (70.5, 11), (72.8, 18.5), (72.9, 26), (71, 34), (67.2, 43.5),
            (61, 57), (55, 70), (50.2, 79.2)]
    d0 = math.sin(LEAN) * T  # lift of the front lower edge
    cut = []
    for y, z in side:  # into frame axes: d behind the glass plane, s up the slope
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
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    rows, n = [], 34
    for i in range(n + 1):
        u = math.sin(math.pi / 2 * i / n)
        d = T - 0.3 + (dm - T + 0.3) * u
        s0, s1 = at(lower, d) + 0.7, at(upper, d) - 0.7
        hw = W / 2 - 0.7 - 21 * (1 - math.sqrt(max(0.0, 1 - u ** 2.6)))
        r = min(12.4, max(0.5, (s1 - s0) / 2 - 0.2))
        ring = []
        for x, s in F.rounded_outline(2 * hw, max(1.0, s1 - s0), r, 10):
            sm = (s0 + s1) / 2 + s
            ring.append(bm.verts.new((x, d * math.cos(LEAN) + sm * math.sin(LEAN), d0 - d * math.sin(LEAN) + sm * math.cos(LEAN))))
        rows.append(ring)
    k = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for j in range(k):
            bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j]))
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)  # the mapping below needs them
    for f in bm.faces:
        side_on = abs(f.normal.x) > 0.6
        for lp in f.loops:
            c = lp.vert.co
            lp[uv].uv = (c.y, c.z) if side_on else (c.x, c.z * 0.7 + c.y * 0.7)
    return F.mesh_obj("echo-body", bm, mat, smooth=True, sharp=60)


def build(screen, glow=2.2):
    """Returns the meshes, in metres."""
    shell = F.plastic("echo-frame", "#17191c", 0.50)
    shell.set(Specular_IOR_Level=0.10)  # soft-touch matte: little sheen even with a window on it
    glass = F.cover_glass("echo-glass")
    dark = F.plastic("echo-dark", "#0b0b0d", 0.6)
    ink = F.plastic("echo-ink", "#a9abae", 0.6, grain_depth=0.0)
    objs = [_wedge(_fabric())]
    face = []  # parts in face axes: x right, y up the slope from the middle, z out of the glass

    def put(o, x=0.0, y=0.0, z=0.0, rot=0.0):
        o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, "Z") @ o.matrix_world
        face.append(o)
        return o
    body = F.slab("echo-frame", F.rounded_outline(W, L, 13.0, 16), T, shell, 0.9, 4)
    pocket = F.slab("cut", F.rounded_outline(W - 2.6, L - 2.6, 11.7, 16), 3, shell)
    pocket.location.z = T - 0.75
    F.boolean(body, pocket)
    put(body, z=-T)
    put(F.slab("echo-glass", F.rounded_outline(W - 2.9, L - 2.9, 11.55, 16), 0.5, glass, 0.18, 3), z=-0.75)
    # lit panel under the glass: 0.02 mm proud so it is never hidden
    m = F.Mat("echo-screen")
    c = m.image(screen, "sRGB", ext="EXTEND")
    m.set(Base_Color=(0.002, 0.002, 0.003, 1), IOR=1.52, Emission_Strength=glow)
    m.to(c, "Emission Color").to(m.dust(0.03, 0.10, 70.0), "Roughness")
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    sw, sh = SCREEN
    f = bm.faces.new([bm.verts.new(p) for p in ((-sw / 2, -sh / 2, 0), (sw / 2, -sh / 2, 0), (sw / 2, sh / 2, 0), (-sw / 2, sh / 2, 0))])
    for lp, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uv].uv = t
    put(F.mesh_obj("echo-screen", bm, m), y=L / 2 - 9.8 - sh / 2, z=-0.23)
    # camera: square clear window, 24 mm in from the right edge, lens behind it
    win = F.plastic("echo-cam-window", "#2b2c2f", 0.25, grain_depth=0.0, coat=1.0)
    lens = F.cover_glass("echo-cam-lens", (0.004, 0.004, 0.008))
    put(F.slab("echo-cam", F.rounded_outline(4.1, 4.1, 0.7, 6), 0.03, win), W / 2 - 24, L / 2 - 5.6, -0.25)
    put(F.lathe("echo-lens", [(1.05, 0), (1.05, 0.02), (0, 0.02)], lens, seg=48), W / 2 - 24, L / 2 - 5.6, -0.22)

    # top edge: local axes x right, z out of the edge; the middle of the edge is at depth -T / 2
    def on_top(o, x, lift=0.0, dz=0.0):
        o.matrix_world = Matrix.Translation((x, L / 2 + lift, -T / 2 + dz)) @ Matrix.Rotation(math.radians(-90), 4, "X") @ o.matrix_world
        face.append(o)
    for x, kind in ((-31, "mute"), (-7, "minus"), (17, "plus")):
        on_top(F.lathe("echo-seat", [(5.2, 0.0), (5.2, 0.03), (0, 0.03)], dark, seg=64), x)
        on_top(F.lathe("echo-btn", [(4.85, 0.0), (4.85, 0.35), (4.6, 0.6), (2.5, 0.42), (0, 0.36)], shell, seg=64, sharp=60), x)
        if kind != "mute":
            on_top(F.rbox("echo-mark", (3.0, 0.5, 0.06), (0, 0, 0.42), ink, 0), x)
        if kind == "plus":
            on_top(F.rbox("echo-mark", (0.5, 3.0, 0.06), (0, 0, 0.42), ink, 0), x)
        if kind == "mute":
            on_top(F.rbox("echo-mark", (0.5, 3.6, 0.06), (0, 0, 0.42), ink, 0, rot=(0, 0, 0.8)), x)
            on_top(F.slab("echo-mark", F.rounded_outline(1.3, 2.4, 0.64, 6), 0.46, ink), x)
    for x in (-19, 5):
        on_top(F.lathe("echo-mic", [(0.45, 0), (0.45, 0.03), (0, 0.03)], dark, seg=24), x)
    on_top(F.slab("echo-slot", F.rounded_outline(15.5, 8.2, 4.05, 12), 0.03, dark), 50)
    on_top(F.lathe("echo-shutter", [(3.7, 0), (3.7, 0.5), (3.4, 0.8), (0, 0.6)], shell, seg=48), 46.4)

    u, nrm = V(0, math.sin(LEAN), math.cos(LEAN)), V(0, -math.cos(LEAN), math.sin(LEAN))
    M = Matrix((V(1, 0, 0), u, nrm)).transposed().to_4x4()
    foot = V(0, 0, math.sin(LEAN) * T)
    place = Matrix.Translation(foot + u * L / 2) @ M
    import bpy
    bpy.context.view_layer.update()
    for o in face:
        o.matrix_world = place @ o.matrix_world
    objs += face
    objs.append(F.rbox("echo-foot", (118, 38, 1.0), (0, 38, 0.3), dark, 0.3))
    bpy.context.view_layer.update()
    for o in objs:  # into metres, so the materials' grain is at its real size
        o.data.transform(Matrix.Scale(0.001, 4) @ o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
    bpy.context.view_layer.update()
    return objs
