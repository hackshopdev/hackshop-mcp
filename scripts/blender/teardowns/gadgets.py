"""Teardown library: small gadgets modelled from product photos and published sizes (no maker CAD).

register(kit) -> {slug: (builder, pose, turn, azimuth, elevation, frame share)}. See device_smalltv in
photoreal_scenes.py for the conventions. Everything is modelled in millimetres; anything longer than 120 mm is
scaled down to 80 mm at the end. The printed art comes from teardowns_art/gadgets.py.
"""


def register(kit):
    bpy, bmesh, math = kit.bpy, kit.bmesh, kit.math
    Vector, Matrix = kit.Vector, kit.Matrix
    plastic, metal, rbox, cyl, lathe = kit.plastic, kit.metal, kit.rbox, kit.cyl, kit.lathe
    PAINT = kit.PAINT
    from mathutils.bvhtree import BVHTree

    # ------------------------------------------------------------ helpers
    def rot(deg, axis):
        return Matrix.Rotation(math.radians(deg), 4, axis)

    def trn(x, y, z):
        return Matrix.Translation((x, y, z))

    def xf(objs, m):
        bpy.context.view_layer.update()
        for o in objs:
            o.matrix_world = m @ o.matrix_world
        bpy.context.view_layer.update()
        return objs

    def at(o, x, y, z, rx=0, ry=0, rz=0):
        o.location = (x, y, z)
        o.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
        return o

    def done(objs, longest=None):
        """mm -> m, centred; a device over 120 mm comes out at `longest` mm."""
        bpy.context.view_layer.update()
        lo, hi = kit.bounds(objs)
        s = longest / max(hi - lo) if longest else 1.0
        xf(objs, Matrix.Scale(s, 4) @ Matrix.Translation(-(lo + hi) / 2))
        kit.mm(objs)
        return objs, None

    def done_with(objs, loose, longest=None):
        """Like done(), for leads that run out of frame and must not steer the framing."""
        bpy.context.view_layer.update()
        lo, hi = kit.bounds(objs)
        s = longest / max(hi - lo) if longest else 1.0
        xf(objs + loose, Matrix.Scale(s, 4) @ Matrix.Translation(-(lo + hi) / 2))
        kit.mm(objs + loose)
        kit.extras.extend(loose)
        return objs, None

    def smooth(o, angle=35):
        o.data.shade_smooth()
        o.data.set_sharp_from_angle(angle=math.radians(angle))
        return o

    def cut(target, *cutters):
        for c in cutters:
            bm = bmesh.new()
            bm.from_mesh(c.data)
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            bm.to_mesh(c.data)
            bm.free()
            bpy.context.view_layer.update()
            kit.boolean(target, c)
        return smooth(target)

    def apply(o):
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = me
        return o

    def ring(w, h, r, e=2.0, n=14):
        """Rounded rectangle outline; e > 2 gives the softer, squarer corner of moulded products."""
        r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
        pts = []
        for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for i in range(n + 1):
                a = math.radians(a0 + 90 * i / n)
                c, s = math.cos(a), math.sin(a)
                pts.append((sx * (w / 2 - r) + r * math.copysign(abs(c) ** (2 / e), c),
                            sy * (h / 2 - r) + r * math.copysign(abs(s) ** (2 / e), s)))
        return pts

    def loft(name, rings, mat, cap=(True, True), sharp=40, closed=True):
        bm = bmesh.new()
        rows = [[bm.verts.new(p) for p in r] for r in rings]
        n = len(rows[0])
        for a, b in zip(rows, rows[1:]):
            for i in range(n if closed else n - 1):
                bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        if cap[0]:
            bm.faces.new(list(reversed(rows[0])))
        if cap[1]:
            bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        return kit.mesh_obj(name, bm, mat, smooth=True, sharp=sharp)

    def moulded(name, w, h, r, prof, mat, e=2.3, n=16, sharp=40, cap=(True, True)):
        """Rounded-rectangle solid along Z; prof = [(inset, z), ...] from the bottom up."""
        return loft(name, [[(x, y, z) for x, y in ring(w - 2 * t, h - 2 * t, max(r - t, 0.4), e, n)] for t, z in prof],
                    mat, cap, sharp)

    def round_over(z, r, up=True, t0=0.0, n=6, e=2.0):
        """Profile points of an edge radius that ends at height z."""
        out = []
        for i in range(n + 1):
            a = math.pi / 2 * i / n
            t, d = r * (1 - math.cos(a) ** (2 / e)), r * (1 - math.sin(a) ** (2 / e))
            out.append((t0 + t, z - d if up else z + d))
        return out if up else out[::-1]

    def ink(name, png, color="#ffffff", rough=0.5, glow=0.0):
        """Printed legend: one ink colour, the PNG's alpha as its shape."""
        m = kit.Mat(name)
        t = m.node("ShaderNodeTexImage")
        t.image = kit.image(PAINT / png)
        t.extension = "CLIP"
        m.link(t.outputs["Alpha"], m.bsdf.inputs["Alpha"])
        m.set(Base_Color=kit.lin(color), Roughness=rough)
        if glow:
            m.set(Emission_Color=kit.lin(color), Emission_Strength=glow)
        return m

    def decal(name, png, w, h, color="#ffffff", rough=0.5, glow=0.0):
        return kit.quad(name, w, h, ink(name, png, color, rough, glow))

    def art(name, png, rough=0.45, coat=0.0, spec=0.5):
        m = kit.Mat(name)
        t = m.node("ShaderNodeTexImage")
        t.image = kit.image(PAINT / png)
        t.interpolation = "Cubic"
        m.link(t.outputs["Color"], m.bsdf.inputs["Base Color"])
        m.set(Roughness=rough, Coat_Weight=coat, Coat_Roughness=0.12, Specular_IOR_Level=spec)
        return m

    def glow(name, color, strength):
        m = kit.Mat(name)
        m.set(Base_Color=kit.lin(color), Emission_Color=kit.lin(color), Emission_Strength=strength, Roughness=0.3)
        return m

    def wire(name, pts, r, mat):
        o = kit.tube(name, pts, r, mat, res=16)
        return o

    def loop_line(name, pts, r, mat, cyclic=True):
        cu = bpy.data.curves.new(name, "CURVE")
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", r, 2
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for p, c in zip(sp.points, pts):
            p.co = (*c, 1)
        sp.use_cyclic_u = cyclic
        cu.materials.append(mat.mat)
        return kit.link(bpy.data.objects.new(name, cu))

    def seam(name, o, co, no, r, mat):
        """Hairline where the plane (co, no) meets the surface of o: a parting line between two mouldings."""
        bpy.context.view_layer.update()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, dist=1e-5)["geom_cut"]
        edges = [g for g in res if isinstance(g, bmesh.types.BMEdge)]
        nxt = {}
        for e in edges:
            a, b = e.verts
            nxt.setdefault(a, []).append(b)
            nxt.setdefault(b, []).append(a)
        out, left = [], set(nxt)
        while left:
            v = left.pop()
            path = [v]
            while True:
                step = [q for q in nxt[path[-1]] if q in left]
                if not step:
                    break
                path.append(step[0])
                left.discard(step[0])
            if len(path) > 8:
                out.append(loop_line(name, [tuple(q.co) for q in path], r, mat))
        bm.free()
        return out

    def project(name, outline, frame, target, mat, lift=0.05, rings=6):
        """Lay a flat patch (outline in the XY plane of `frame`) on the surface of target, looking down frame's -Z."""
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        tree = BVHTree.FromObject(target, dg)
        inv = target.matrix_world.inverted()
        d = (inv.to_3x3() @ (frame.to_3x3() @ Vector((0, 0, -1)))).normalized()
        # split the long straight runs, so the patch bends with the surface instead of cutting through it
        outline = [(a[0] + (b[0] - a[0]) * k / 10, a[1] + (b[1] - a[1]) * k / 10)
                   for a, b in zip(outline, outline[1:] + outline[:1]) for k in range(10 if math.dist(a, b) > 1.0 else 1)]
        rows = []
        for k in range(rings, 0, -1):
            row = []
            for x, y in outline:
                p = inv @ (frame @ Vector((x * k / rings, y * k / rings, 30)))
                hit = tree.ray_cast(p, d)[0]
                row.append(target.matrix_world @ ((hit if hit is not None else p + d * 30) - d * lift))
            rows.append(row)
        c = sum(rows[-1], Vector()) / len(rows[-1])
        bm = bmesh.new()
        vs = [[bm.verts.new(p) for p in r] for r in rows]
        mid = bm.verts.new(c)
        n = len(outline)
        for a, b in zip(vs, vs[1:]):
            for i in range(n):
                bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        for i in range(n):
            bm.faces.new((vs[-1][i], vs[-1][(i + 1) % n], mid))
        return kit.mesh_obj(name, bm, mat, smooth=True, sharp=80)

    def ellipsoid(name, c, r, mat, seg=48, m=None):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1.0)
        for v in bm.verts:
            v.co = Vector((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
        if m is not None:
            bm.transform(m)
        bmesh.ops.translate(bm, verts=bm.verts, vec=c)
        return kit.mesh_obj(name, bm, mat, smooth=True, sharp=80)

    def blend(name, parts, mat, voxel=0.25, passes=12):
        """Fuse overlapping solids into one soft moulded skin."""
        bpy.context.view_layer.update()
        bm = bmesh.new()
        for p in parts:
            tmp = p.data.copy()
            tmp.transform(p.matrix_world)
            bm.from_mesh(tmp)
            bpy.data.meshes.remove(tmp)
            bpy.data.objects.remove(p, do_unlink=True)
        o = kit.mesh_obj(name, bm, mat)
        r = o.modifiers.new("skin", "REMESH")
        r.mode, r.voxel_size = "VOXEL", voxel
        s = o.modifiers.new("soft", "SMOOTH")
        s.factor, s.iterations = 0.5, passes
        apply(o)
        o.data.materials.clear()
        o.data.materials.append(mat.mat)
        return smooth(o, 80)

    def halves(o, z, mats=None):
        """Split a solid at height z into (lower, upper), both capped."""
        out = []
        for upper in (False, True):
            bm = bmesh.new()
            bm.from_mesh(o.data)
            r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z),
                                       plane_no=(0, 0, 1), clear_outer=not upper, clear_inner=upper)
            bmesh.ops.holes_fill(bm, edges=[g for g in r["geom_cut"] if isinstance(g, bmesh.types.BMEdge)])
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            q = kit.mesh_obj(f"{o.name}-{'hi' if upper else 'lo'}", bm, None, smooth=True, sharp=35)
            for m in o.data.materials:
                q.data.materials.append(m)
            out.append(q)
        bpy.data.objects.remove(o, do_unlink=True)
        return out

    def strip(name, path, t, w, mat, bevel=0.0):
        """Bent sheet metal: path of (y, z) points, thickness t, width w along X."""
        L, R = [], []
        for i, p in enumerate(path):
            a, b = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
            d = Vector((b[0] - a[0], b[1] - a[1])).normalized()
            n = Vector((-d.y, d.x)) * t / 2
            L.append((p[0] + n.x, p[1] + n.y))
            R.append((p[0] - n.x, p[1] - n.y))
        rings = [[(x, y, z) for y, z in L + R[::-1]] for x in (-w / 2, w / 2)]
        o = loft(name, rings, mat, sharp=30)
        if bevel:
            kit.bevel_mod(o, bevel, 40, 2)
        return o

    def prism(name, outline, t, mat, bevel=0.0):
        return kit.extrude_outline(name, outline, t, mat, bevel=bevel)

    def poly(n, r, a0=0.0):
        return [(r * math.cos(math.radians(a0 + 360 * i / n)), r * math.sin(math.radians(a0 + 360 * i / n))) for i in range(n)]

    def stadium(w, h, n=10):
        return ring(w, h, min(w, h) / 2, 2.0, n)

    def spline(tab, x):
        """Catmull-Rom through [(x, y), ...]."""
        i = max(0, min(len(tab) - 2, next((k for k in range(len(tab) - 1) if x <= tab[k + 1][0]), len(tab) - 2)))
        (x1, y1), (x2, y2) = tab[i], tab[i + 1]
        x0, y0 = tab[i - 1] if i else (2 * x1 - x2, 2 * y1 - y2)
        x3, y3 = tab[i + 2] if i + 2 < len(tab) else (2 * x2 - x1, 2 * y2 - y1)
        u = (x - x1) / (x2 - x1)
        m1, m2 = (y2 - y0) / (x2 - x0) * (x2 - x1), (y3 - y1) / (x3 - x1) * (x2 - x1)
        return ((2 * u ** 3 - 3 * u * u + 1) * y1 + (u ** 3 - 2 * u * u + u) * m1 +
                (-2 * u ** 3 + 3 * u * u) * y2 + (u ** 3 - u * u) * m2)

    # ------------------------------------------------------------ 1. Philips Hue Bridge v2
    def hue_bridge():
        """90.9 x 90.6 x 26 mm (maker's listing). Matt white ABS, dished centre, 33 mm link button in a lit ring."""
        white = plastic("hue-shell", "#e9e9e7", 0.46, coat=0.05)
        cap = plastic("hue-button", "#dfdfde", 0.42, coat=0.05)
        dark = plastic("hue-dark", "#1a1b1c", 0.6)
        line = plastic("hue-line", "#8b8d8d", 0.7)
        blue = glow("hue-ring", "#2f8dff", 5.0)
        W, H, T = 90.9, 90.6, 26.0
        prof = [(3.2, 0.0), (1.1, 0.5), (0.4, 1.6), (0.15, 4.0), (0.0, 9.0), (0.0, T - 3.4)] + round_over(T, 3.4)[1:]
        prof += [(7.0, T + 0.05)]
        body = moulded("hue-body", W, H, 21.0, prof, white, e=2.35, n=22)
        # the shallow dish that falls towards the button, then the well it sits in
        dish = lathe("hue-dish", [(0, T + 4), (26.0, T + 4), (25.5, T + 0.05), (23.5, T - 0.12), (21.5, T - 0.55),
                                  (19.6, T - 1.5), (18.7, T - 2.4), (18.6, T - 5.5), (0, T - 5.5)], white)
        jack = cyl("hue-jackcut", 3.0, 9, (-14, H / 2, 10.5), dark, rot=(math.radians(90), 0, 0), seg=40)
        rj = rbox("hue-rjcut", (12.4, 12, 11.2), (9, H / 2 - 1, 11.0), dark, bevel=0.2, seg=1)
        cut(body, dish, jack, rj)
        objs = [body]
        objs += seam("hue-seam", body, (0, 0, 3.6), (0, 0, 1), 0.13, line)
        objs.append(lathe("hue-light", [(16.7, T - 5.0), (18.7, T - 5.0), (18.7, T - 2.05), (16.7, T - 2.05)], blue))
        objs.append(lathe("hue-cap", [(0, T + 0.75), (6, T + 0.72), (12, T + 0.55), (15.6, T + 0.28), (16.35, T + 0.1),
                                      (16.75, T - 0.35), (16.85, T - 1.0), (16.85, T - 5), (0, T - 5)], cap))
        objs.append(at(decal("hue-icons", "icons.png", 44, 8, "#8d9091", 0.6), 0, 34.6, T + 0.09))
        for x in (-15, 0, 15):
            objs.append(cyl("hue-led", 0.62, 0.3, (x, 29.6, T + 0.02), glow("hue-led", "#4aa2ff", 9.0), seg=24))
        rubber = plastic("hue-foot", "#cfcfcd", 0.8)
        for sx in (-1, 1):
            for sy in (-1, 1):
                objs.append(cyl("hue-foot", 5.0, 1.0, (sx * 30, sy * 30, -0.3), rubber, seg=40))
        # its two white leads leave at the back, out of frame
        lead = plastic("hue-lead", "#e3e3e0", 0.5, coat=0.1)
        clear = plastic("hue-plug", "#d5d8d8", 0.2, coat=0.6)
        loose = [rbox("hue-rj45", (11.6, 16, 8.0), (9, H / 2 + 3.5, 11.0), clear, bevel=0.5),
                 rbox("hue-boot", (10.6, 13, 9.4), (9, H / 2 + 15, 11.0), lead, bevel=2.2),
                 cyl("hue-dc", 4.6, 17, (-14, H / 2 + 8, 10.5), lead, rot=(math.radians(-90), 0, 0), r2=3.6, bevel=0.8),
                 cyl("hue-dc2", 3.2, 9, (-14, H / 2 + 20, 10.5), lead, rot=(math.radians(-90), 0, 0), r2=1.9),
                 wire("hue-eth", [(9, H / 2 + 18, 11), (9, H / 2 + 30, 9), (14, H / 2 + 44, 4), (34, H / 2 + 52, 3), (70, H / 2 + 44, 2.8),
                                  (130, H / 2 + 20, 2.8), (300, H / 2 - 40, 2.8)], 2.75, lead),
                 wire("hue-power", [(-14, H / 2 + 20, 10.5), (-14, H / 2 + 34, 8), (-8, H / 2 + 52, 3), (16, H / 2 + 66, 2.4), (56, H / 2 + 66, 1.8),
                                    (130, H / 2 + 40, 1.8), (300, H / 2 - 12, 1.8)], 1.7, lead)]
        return done_with(objs, loose)

    # ------------------------------------------------------------ 2. Wii Nunchuk
    def nunchuk():
        """113 x 38 x 37 mm. The side silhouette, parting line and controls are traced from a side-on photo of a
        wired unit; the widths come from front views. Lies on its side, lead coiled, plug beside it."""
        s = 0.187
        shell = plastic("nun-shell", "#e4e4e1", 0.24, coat=0.7)
        shell.set(Coat_Roughness=0.08)
        grey = plastic("nun-stick", "#d6d6d1", 0.5)
        dark = plastic("nun-gate", "#6d6f70", 0.6)
        line = plastic("nun-line", "#77787a", 0.8)
        lead = plastic("nun-lead", "#dcdcd7", 0.5)
        front = [(27, 207), (35, 198), (50, 187), (75, 171), (100, 157), (125, 145), (150, 134), (172, 126), (200, 117),
                 (225, 111), (250, 107.5), (280, 106), (320, 108), (360, 114), (400, 124), (440, 138), (480, 155), (520, 175),
                 (560, 198), (590, 217), (610, 231), (625, 246), (633, 262)]
        back = [(27, 218), (35, 239), (50, 262), (75, 285), (100, 305), (125, 322), (150, 335), (168, 340), (180, 335),
                (200, 318), (225, 303), (250, 296), (280, 295), (320, 305), (360, 320), (400, 335), (440, 347), (480, 354),
                (520, 354), (560, 345), (590, 330), (610, 313), (625, 291), (633, 274)]
        part = [(27, 213), (50, 236), (75, 230), (100, 221), (150, 206), (200, 197), (250, 194), (300, 196), (350, 203), (400, 212),
                (450, 224), (500, 236), (550, 248), (600, 260), (633, 268)]
        half = [(27, 2.5), (31, 6.0), (38, 8.6), (50, 11.5), (75, 14.7), (100, 16.8), (125, 18.1), (150, 18.8), (185, 19.0), (250, 18.4),
                (320, 17.3), (400, 15.6), (480, 13.2), (540, 10.9), (590, 8.4), (615, 6.6), (628, 4.8), (633, 3.0)]

        def P(px, py, z=0.0):
            return Vector(((px - 230) * s, (330 - py) * s, z))
        rings, line_pts = [], ([], [])
        N, M = 150, 72
        for k in range(N + 1):
            u = k / N
            py = 27 + 606 * (0.5 - 0.5 * math.cos(math.pi * u)) if u < 0.08 or u > 0.92 else 27 + 606 * (0.5 - 0.5 * math.cos(math.pi * u))
            f, b, m, h = (spline(t, py) for t in (front, back, part, half))
            row = []
            for i in range(M):
                a = 2 * math.pi * i / M
                c, d = math.cos(a), math.sin(a)
                q = 2 / 2.25
                x = m + (b - m if c > 0 else m - f) * math.copysign(abs(c) ** q, c)
                row.append(P(x, py, h * math.copysign(abs(d) ** q, d)))
            rings.append(row)
            line_pts[0].append(P(m, py, h + 0.02))
            line_pts[1].append(P(m, py, -h - 0.02))
        body = loft("nun-body", rings, shell, sharp=80)
        sm = body.modifiers.new("soft", "SMOOTH")
        sm.factor, sm.iterations = 0.5, 2
        apply(body)
        objs = []
        # stick: octagonal gate cut square to the front face
        ax = Vector((-1, 0.23, 0)).normalized()
        base = P(139, 146)
        fr = Matrix.Translation(base) @ ax.to_track_quat("Z", "Y").to_matrix().to_4x4()
        gate = prism("nun-gatecut", poly(8, 9.6, 22.5), 16, dark)
        gate.matrix_world = fr @ trn(0, 0, -5.0)
        cut(body, gate)
        kit.bevel_mod(body, 0.35, 40, 2)
        well = cyl("nun-well", 10.5, 1.0, (0, 0, -4.9), dark, seg=8)
        dome = lathe("nun-dome", [(0, 3.4), (3.0, 3.1), (5.4, 1.9), (7.4, -0.3), (8.4, -2.6), (8.7, -4.8), (0, -4.8)], grey)
        neck = lathe("nun-neck", [(0, 8.5), (3.3, 8.5), (3.3, 5.0), (3.9, 3.4), (5.4, 2.0), (0, 1.0)], grey)
        capo = lathe("nun-cap", [(0, 9.55), (3.4, 9.6), (4.7, 9.85), (5.3, 10.45), (5.9, 10.6), (6.7, 10.35), (7.25, 9.6), (7.3, 8.8),
                                 (6.8, 8.0), (5.0, 7.3), (3.3, 6.8), (0, 6.8)], grey)
        xf([well, dome, neck, capo], fr)
        objs += [well, dome, neck, capo]
        # C and Z on the sloping face behind the head
        nb = Vector((0.77, 0.64, 0)).normalized()
        up = Vector((-0.64, 0.77, 0)).normalized()

        def back_frame(px, py):
            m = Matrix((Vector((0, 0, 1)), up, nb)).transposed()
            if m.determinant() < 0:
                m = Matrix((Vector((0, 0, -1)), up, nb)).transposed()
            return Matrix.Translation(P(px, py)) @ m.to_4x4()
        for tag, px, py, w, h, r, rise in (("c", 269, 70, 10.8, 8.0, 3.9, 2.6), ("z", 311, 119, 14.6, 12.0, 2.6, 4.2)):
            fb = back_frame(px, py)
            well_ = moulded(f"nun-{tag}cut", w + 0.9, h + 0.9, r + 0.4, [(0, -2.0), (0, 8.0)], dark)
            well_.matrix_world = fb
            cut(body, well_)
            key = moulded(f"nun-{tag}", w, h, r, [(0, -2.2), (0, rise - 1.2)] + round_over(rise, 1.2)[1:] + [(w * 0.3, rise + 0.15)],
                          shell)
            floor = moulded(f"nun-{tag}floor", w + 0.8, h + 0.8, r + 0.4, [(0, -2.3), (0, -1.9)], dark)
            mark = at(decal(f"nun-{tag}mark", f"{tag}.png", 6, 6, "#8f9190", 0.6), 0, 0, rise + 0.2)
            xf([key, floor, mark], fb)
            objs += [key, floor, mark]
        objs.append(body)
        for pts in line_pts:
            objs.append(loop_line("nun-seam", [tuple(p) for p in pts[6:-3]], 0.13, line, cyclic=False))
        # strain relief: stepped collars tapering into the lead
        tail = P(270, 628)
        d = Vector((0.22, -1, 0)).normalized()
        fr = Matrix.Translation(tail) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        prof = [(0, -3)]
        for i in range(5):
            r = 4.3 - 0.36 * i
            z = i * 3.2
            prof += [(r, z), (r - 0.12, z + 2.2), (r - 1.05, z + 2.35), (r - 1.05, z + 3.1)]
        prof += [(1.95, 16.4), (1.9, 20), (0, 20)]
        relief = lathe("nun-relief", prof, lead)
        relief.matrix_world = fr
        objs.append(relief)
        # roll it back a little, so the stick looks up at the viewer, and rest it on the table
        xf(objs, rot(17, "Y"))
        lo, _ = kit.bounds(objs)
        xf(objs, trn(0, 0, -lo.z))
        end = rot(17, "Y") @ fr @ Vector((0, 0, 19)) + Vector((0, 0, -lo.z))
        z = 1.9
        pts = [tuple(end), (end.x + 2.0, end.y - 9, max(z, end.z * 0.5)), (end.x + 8, end.y - 17, z), (34, -92, z), (54, -84, z), (64, -66, z), (62, -46, z),
               (48, -34, z), (33, -38, z + 0.3), (27, -53, z + 1.6), (34, -69, z + 3.4), (50, -72, z + 3.7), (60, -58, z + 3.6), (62, -38, z + 1.6),
               (56, -18, z), (50, -4, z + 1.0), (47.5, 7, 5.0), (47, 13, 6.0)]
        objs.append(wire("nun-cable", pts, 1.85, lead))
        # plug: white two-part housing with side latches, clear hood, slotted metal nose
        clear = plastic("nun-hood", "#d9dcdd", 0.16, coat=0.7)
        clear.set(Transmission_Weight=0.75, IOR=1.45)
        steel = metal("nun-nose", "#8f9296", 0.3)
        black = plastic("nun-nose-in", "#141517", 0.5)
        screw = metal("nun-screw", "#a9acaf", 0.3)
        plug = [moulded("nun-plug", 20.5, 24, 4.0, [(1.2, 0), (0, 1.2), (0, 11.4), (1.2, 12.6)], shell),
                rbox("nun-latch", (24.4, 8.5, 5.0), (0, 2.5, 6.3), shell, bevel=1.6),
                at(moulded("nun-hood", 21.2, 9.0, 1.6, [(0.5, 0), (0, 0.6), (0, 12.4), (0.6, 13.0)], clear), 0, 14.0, -0.2),
                rbox("nun-nose", (15.6, 17, 8.4), (0, 17.5, 6.3), steel, bevel=0.6),
                rbox("nun-slot", (12.6, 1.0, 5.8), (0, 25.8, 6.3), black, bevel=0.1, seg=1),
                rbox("nun-window", (4.6, 3.6, 0.4), (0, 22.0, 10.45), black, bevel=0.1, seg=1),
                cyl("nun-boot", 3.6, 9.0, (0, -15.5, 6.3), lead, rot=(math.radians(90), 0, 0), r2=2.4, bevel=0.5)]
        for sx in (-1, 1):
            plug += [cyl("nun-screw", 1.9, 0.6, (sx * 6.4, -5.6, 12.6), screw, seg=32, bevel=0.15),
                     rbox("nun-cross", (2.2, 0.5, 0.12), (sx * 6.4, -5.6, 12.92), black, bevel=0, rot=(0, 0, 0.5)),
                     rbox("nun-cross", (0.5, 2.2, 0.12), (sx * 6.4, -5.6, 12.92), black, bevel=0, rot=(0, 0, 0.5))]
        xf(plug, trn(46.2, 31, 0) @ rot(3, "Z"))
        return done(objs + plug, 80)

    # ------------------------------------------------------------ 3. Rainy 75 Pro
    U = 19.05

    def rainy_keys():
        k = [(0, 0, 1)] + [(1.25 + i + 0.25 * (i // 4), 0, 1) for i in range(12)] + [(14.25, 0, 1), (15.25, 0, 1)]
        k += [(i, 1.25, 1) for i in range(13)] + [(13, 1.25, 2), (15.25, 1.25, 1), (0, 2.25, 1.5)]
        k += [(1.5 + i, 2.25, 1) for i in range(12)] + [(13.5, 2.25, 1.5), (15.25, 2.25, 1), (0, 3.25, 1.75)]
        k += [(1.75 + i, 3.25, 1) for i in range(11)] + [(12.75, 3.25, 2.25), (15.25, 3.25, 1), (0, 4.25, 2.25)]
        k += [(2.25 + i, 4.25, 1) for i in range(10)] + [(12.25, 4.25, 1.75), (14.25, 4.25, 1)]
        k += [(i * 1.25, 5.25, 1.25) for i in range(3)] + [(3.75, 5.25, 6.25), (10, 5.25, 1.25), (11.25, 5.25, 1.25)]
        return k + [(13.25 + i, 5.25, 1) for i in range(3)]

    def rainy():
        """317.5 x 139.7 x 37.6 mm (maker's wiki). Silver anodised frame, 81 Cherry-profile keycaps on an ANSI 75 %
        layout read off the maker's top views; the legends are one image projected from above."""
        FW, FH = 16.25 * U, 6.25 * U
        W, H = 317.5, 135.0
        alu = metal("rainy-alu", "#c9ccce", 0.34, blast=0.10)
        edge = metal("rainy-chamfer", "#e2e4e6", 0.2)
        plate = plastic("rainy-plate", "#1b1c1e", 0.55)
        dy = 1.0                                   # the front bezel is a little deeper than the back one
        frame = moulded("rainy-frame", W, H, 6.5, [(0.0, 0.0), (0, 13.0), (0.9, 13.9)], alu, e=2.1, n=10, sharp=20)
        cutters = []

        def hole(x, y, w, h):
            cx, cy = (x + w / 2) * U - FW / 2, FH / 2 - (y + h / 2) * U + dy
            c = moulded("rainy-hole", w * U + 1.0, h * U + 1.0, 1.6, [(0, 5.0), (0, 30)], alu, n=5)
            cutters.append(at(c, cx, cy, 0))
        for a in ((0, 0, 1, 1), (1.25, 0, 4, 1), (5.5, 0, 4, 1), (9.75, 0, 4, 1), (14.25, 0, 2, 1), (0, 1.25, 15, 3),
                  (15.25, 1.25, 1, 3), (0, 4.0, 14, 1.25), (14.25, 4.25, 1, 1.4), (0, 5.0, 12.5, 1.25), (13.25, 5.25, 3, 1)):
            hole(*a)
        cut(frame, *cutters)
        smooth(frame, 25)
        kit.bevel_mod(frame, 0.45, 35, 2)
        objs = [frame, at(moulded("rainy-floor", FW + 4, FH + 4, 3, [(0, 3.0), (0, 5.2)], plate), 0, dy, 0)]
        lip = moulded("rainy-lip", W - 2.4, H - 2.4, 5.6, [(0, -0.9), (0, 0.05)], plastic("rainy-gap", "#2a2c2e", 0.7), n=10)
        objs.append(lip)
        # wedge-shaped lower case: 7 degrees, low at the front
        rings = []
        for t, f in ((2.2, 0.0), (0.4, 0.12), (0.0, 0.25), (0.0, 1.0)):
            row = []
            for x, y in ring(W - 2 * t, H - 2 * t, 6.5 - min(t, 3), 2.1, 10):
                depth = 6.0 + (y + H / 2) / H * 16.5
                row.append((x, y, -0.9 - depth * (1 - f)))
            rings.append(row)
        objs.append(loft("rainy-base", rings, alu, sharp=25))
        objs.append(at(decal("rainy-cloud", "cloud.png", 13, 11, "#6d7276", 0.5), 15.75 * U - FW / 2, FH / 2 - 4.75 * U + dy, 13.95))
        caps = art("rainy-caps", "keys.png", 0.52, spec=0.45)
        # sculpted rows: height of the cap's middle and its tilt, function row to space row
        rows = {0: (18.6, -7.0), 1.25: (18.6, -7.0), 2.25: (17.2, -4.0), 3.25: (16.4, 2.0), 4.25: (16.7, 7.0), 5.25: (16.7, 7.0)}
        for kx, ky, kw in rainy_keys():
            hh, tilt = rows[ky]
            hh += 3.4
            w, d = kw * U - 0.95, U - 0.95
            cx, cy = (kx + kw / 2) * U - FW / 2, FH / 2 - (ky + 0.5) * U + dy
            tw, td, oy = w - 5.9, d - 4.1, 0.7
            sl = math.tan(math.radians(tilt))
            convex = kw > 3

            def top(x, y):
                q = (x / (tw / 2)) if not convex else (y / (td / 2))
                z = hh + (y * sl) + (0.75 * q * q if not convex else -0.9 * q * q)
                if not convex and kw > 1.4:
                    z = hh + y * sl + 0.75 * min(1.0, max(0.0, (abs(x) - (tw / 2 - 6)) / 6)) ** 2
                return z
            rg = [[(cx + x, cy + y, 9.6) for x, y in ring(w, d, 1.2, 2, 5)],
                  [(cx + x, cy + y, 10.4) for x, y in ring(w - 0.15, d - 0.15, 1.2, 2, 5)]]
            for f in (0.35, 0.7):
                rg.append([(cx + x, cy + y + oy * f, 10.4 + (top(x * tw / (w - 6 * f), y * td / (d - 4 * f)) - 11.1) * f)
                           for x, y in ring(w - 5.0 * f, d - 3.4 * f, 1.3 + f, 2.1, 5)])
            rg.append([(cx + x, cy + y + oy, top(x, y) - 0.75) for x, y in ring(tw + 0.75, td + 0.7, 2.5, 2.1, 5)])
            rg.append([(cx + x, cy + y + oy, top(x, y) - 0.2) for x, y in ring(tw + 0.2, td + 0.2, 2.4, 2.1, 5)])
            for f in (1.0, 0.94, 0.8, 0.6, 0.4, 0.2, 0.04):
                rg.append([(cx + x * f, cy + y * f + oy, top(x * f, y * f) + (0 if f < 1 else -0.03)) for x, y in ring(tw, td, 2.3, 2.1, 5)])
            key = loft("rainy-key", rg, caps, sharp=60)
            uv = key.data.uv_layers.new(name="UVMap")
            for lp in key.data.loops:
                v = key.data.vertices[lp.vertex_index].co
                uv.data[lp.index].uv = (min(max((v.x + FW / 2) / FW, 0.0005), 0.9995), min(max((v.y - dy + FH / 2) / FH, 0.0005), 0.9995))
            objs.append(key)
        xf(objs, rot(7.0, "X"))
        return done(objs, 110)

    # ------------------------------------------------------------ 4. AirPods Pro 2
    def airpods():
        """Case 60.6 x 45.2 x 21.7 mm (Apple). Open lid, both buds seated; shapes judged from product photos."""
        white = plastic("pods-shell", "#e9e9e8", 0.16, coat=0.8)
        white.set(Coat_Roughness=0.05)
        inner = plastic("pods-inner", "#e6e6e5", 0.3, coat=0.25)
        budm = plastic("pods-bud", "#f0f0ef", 0.15, coat=0.7)
        tipm = plastic("pods-tip", "#e4e5e5", 0.42, sss=0.35)
        mesh = plastic("pods-vent", "#0c0c0e", 0.5)
        line = plastic("pods-line", "#8f9192", 0.7)
        hingem = metal("pods-hinge", "#b9bcc0", 0.28)
        W, H, D, Z = 60.6, 45.2, 21.7, 30.6
        rings = []
        for i in range(41):
            u = -1 + 2 * i / 40
            u = math.sin(u * math.pi / 2)
            t = D / 2 * (1 - (1 - abs(u) ** 2.25) ** (1 / 2.25))
            rings.append([(x, u * D / 2, y + H / 2) for x, y in ring(W - 2 * t, H - 2 * t, 19.5 - t * 0.9, 2.2, 20)])
        shell = loft("pods-case", rings, white, sharp=80)
        base, lid = halves(shell, Z)
        # lid: two dished pockets behind a flat rim
        cut(lid, *[ellipsoid("pocket", (sx * 14.4, 0.0, Z), (12.4, 8.7, 10.8), white, 64) for sx in (-1, 1)])
        lid.data.materials.clear()
        lid.data.materials.append(white.mat)
        kit.bevel_mod(lid, 0.4, 35, 3)
        # base: thin rim, recessed deck, pockets for the buds, thumb scoop at the front
        deck = moulded("deckcut", W - 2.6, D - 2.4, 9.6, [(0, Z - 0.9), (0, Z + 5)], white, e=2.1)
        scoop = moulded("scoop", 23, 4, 1.3, [(0, 0), (0, 3)], white)
        scoop.matrix_world = trn(0, -D / 2 + 0.75, Z + 0.1) @ rot(90, "X")
        cut(base, deck)
        for sx in (-1, 1):
            cut(base, ellipsoid("bay", (sx * 16.6, 0.2, Z + 1.0), (11.4, 8.9, 12.0), white, 64),
                ellipsoid("bay2", (sx * 7.0, -0.6, Z), (6.6, 7.6, 8.0), white, 48))
        cut(base, scoop)
        kit.bevel_mod(base, 0.35, 35, 3)
        objs = [base]
        led = cyl("pods-led", 0.5, 0.2, (0, -D / 2 - 0.005, 22.6), glow("pods-led", "#35ff6a", 14.0), rot=(math.radians(90), 0, 0), seg=24)
        objs.append(led)
        for sx in (-1, 1):
            def B(x, y, z):
                return Vector((sx * x, y, z))
            tip_c, axis = B(10.4, -1.6, Z + 1.0), Vector((-sx * 0.93, -0.22, -0.02)).normalized()
            head = blend("pods-head", [
                ellipsoid("h1", B(18.0, 0.9, Z + 2.6), (8.0, 7.4, 8.6), budm, 48),
                ellipsoid("h2", B(14.6, -0.2, Z + 1.9), (6.6, 6.6, 7.2), budm, 48),
                cyl("h3", 2.9, 24, tuple(B(20.6, 2.2, Z - 12)), budm, seg=40)], budm, 0.3, 14)
            objs.append(head)
            objs += seam("pods-seam", head, tuple(B(17.6, 0, Z + 2)), (sx * 0.93, 0.15, 0.34), 0.05, line)
            tf = Matrix.Translation(tip_c) @ axis.to_track_quat("Z", "Y").to_matrix().to_4x4()
            tip = lathe("pods-tip", [(2.6, -0.6), (4.6, -0.5), (6.2, 0.0), (6.45, 0.45), (6.4, 1.4), (6.1, 3.0), (5.5, 4.6), (4.6, 5.8), (3.6, 6.5),
                                     (3.0, 6.55), (2.6, 6.2), (2.5, 5.0), (2.5, 2.0), (0, 2.0)], tipm, seg=96)
            grille = cyl("pods-grille", 2.5, 0.3, (0, 0, 3.4), mesh, seg=40)
            xf([tip, grille], tf)
            objs += [tip, grille]
            # the black vent on the upper inner face, laid on the curved head
            n = Vector((-sx * 0.42, -0.62, 0.72)).normalized()
            xa = Vector((-sx * 0.86, 0.1, -0.5))
            xa = (xa - n * xa.dot(n)).normalized()
            fr = Matrix.Translation(B(16.4, -0.6, Z + 3.2)) @ Matrix((xa, n.cross(xa), n)).transposed().to_4x4()
            objs.append(project("pods-vent", stadium(6.0, 2.5), fr, head, mesh, 0.08))
        # lid swings back about the hinge
        piv = Vector((0, D / 2 - 0.9, Z + 0.4))
        xf([lid], Matrix.Translation(piv) @ rot(-108, "X") @ Matrix.Translation(-piv) @ trn(0, 0, 0.35))
        objs.append(lid)
        objs += [rbox("pods-hinge", (19.0, 2.6, 2.2), (0, D / 2 - 1.5, Z + 0.7), hingem, bevel=0.6),
                 rbox("pods-hinge2", (14.0, 0.7, 2.6), (0, D / 2 - 0.5, Z + 1.6), hingem, bevel=0.3, rot=(math.radians(-18), 0, 0))]
        return done(objs)

    # ------------------------------------------------------------ 5. Siri Remote, first generation
    def siri():
        """124 x 38 x 6.3 mm (Apple). Etched glass touch surface above, polished glass below, aluminium back."""
        W, H, T = 38.0, 124.0, 6.3
        alu = metal("siri-alu", "#d4d6d8", 0.3, blast=0.08)
        gloss = plastic("siri-gloss", "#050506", 0.05, var=0.02, coat=0.4)
        etched = plastic("siri-etched", "#17181a", 0.42, var=0.03)
        key = plastic("siri-key", "#111214", 0.4, var=0.03)
        white = plastic("siri-white", "#ececea", 0.35, coat=0.2)
        dark = plastic("siri-dark", "#050505", 0.6)
        body = moulded("siri-body", W, H, 5.6, [(3.4, 0.0), (1.9, 0.28), (0.8, 0.95), (0.2, 2.1), (0.0, 3.2), (0.0, T - 1.05), (0.25, T - 0.8)],
                       alu, e=2.2, n=14, sharp=30)
        port = at(prism("siri-portcut", stadium(8.6, 2.5), 9, dark), 0, -H / 2 + 8.5, 3.15, 90)
        cut(body, port)
        kit.bevel_mod(body, 0.12, 40, 2)
        objs = [body, rbox("siri-portfloor", (9, 0.4, 2.8), (0, -H / 2 + 7.0, 3.15), dark, bevel=0),
                rbox("siri-tongue", (6.4, 4.5, 0.9), (0, -H / 2 + 5.4, 3.15), dark, bevel=0.2)]
        for i in range(8):
            objs.append(rbox("siri-pin", (0.45, 3.0, 0.12), (-2.8 + i * 0.8, -H / 2 + 5.2, 3.62), metal("siri-gold", "#c9a24a", 0.3), bevel=0))
        glass = moulded("siri-glass", W - 0.7, H - 0.7, 5.3, [(0, T - 0.95), (0, T - 0.3), (0.12, T - 0.1), (0.35, T)], gloss, e=2.2, n=14)
        objs.append(glass)
        yb = H / 2 - 54.2
        out = [p for p in ring(W - 1.5, H - 1.5, 4.9, 2.2, 14) if p[1] > yb]
        out = [((W - 1.5) / 2, yb)] + out + [(-(W - 1.5) / 2, yb)]
        objs.append(at(prism("siri-touch", out, 0.05, etched, bevel=0.0), 0, 0, T - 0.02))
        bx = (-W / 2 + 10.3, -W / 2 + 27.2)
        ys = [H / 2 - d for d in (45.9, 62.1, 78.1)]

        def button(x, y, w, h, name):
            r = w / 2
            objs.append(at(moulded("siri-groove", w + 0.5, h + 0.5, r + 0.25, [(0, 0), (0, 0.05)], dark, e=2.0), x, y, T + 0.02))
            k = moulded("siri-key", w, h, r, [(0, 0), (0, 0.3), (0.1, 0.48), (0.35, 0.6), (1.2, 0.62), (2.6, 0.55), (4.2, 0.48), (5.6, 0.44)],
                        key, e=2.0, sharp=50)
            objs.append(at(k, x, y, T))
        for x, y in ((bx[0], ys[0]), (bx[1], ys[0]), (bx[0], ys[1]), (bx[0], ys[2])):
            button(x, y, 12.9, 12.9, "k")
        vy = H / 2 - 70.0
        button(bx[1], vy, 12.6, 29.2, "vol")
        objs.append(lathe("siri-ring", [(5.75, 0.55), (5.8, 0.74), (6.0, 0.8), (6.35, 0.8), (6.52, 0.7), (6.56, 0.1), (5.75, 0.1)], white,
                          loc=(bx[0], ys[0], T)))
        for n, x, y in (("menu", bx[0], ys[0]), ("tv", bx[1], ys[0]), ("mic", bx[0], ys[1]), ("play", bx[0], ys[2]),
                        ("plus", bx[1], vy + 8.3), ("minus", bx[1], vy - 8.3)):
            objs.append(at(decal(f"siri-{n}", f"{n}.png", 12, 12, "#e9e9e7", 0.5), x, y, T + (0.66 if n in ("plus", "minus") else 0.68)))
        objs.append(at(prism("siri-mic", stadium(2.6, 0.75), 0.05, dark), 0, H / 2 - 4.4, T + 0.04))
        return done(objs, 100)

    # ------------------------------------------------------------ 6. Tapo P110 (EU, Schuko)
    def tapo():
        """72 x 51 x 40 mm (TP-Link datasheet). Modelled face up, then stood on its lower edge like the maker's photo."""
        W, H, D = 51.0, 72.0, 40.0
        cy = -7.0
        white = plastic("tapo-shell", "#ececeb", 0.36, coat=0.12)
        inside = plastic("tapo-socket", "#e6e6e5", 0.42, coat=0.1)
        dark = plastic("tapo-dark", "#232425", 0.7)
        line = plastic("tapo-line", "#9b9d9e", 0.8)
        nickel = metal("tapo-nickel", "#c8c9c9", 0.22)
        body = moulded("tapo-body", W, H, 7.0, [(1.6, 0.0), (0.4, 0.5), (0.0, 1.6), (0.0, D - 2.3)] + round_over(D, 2.3)[1:], white, e=2.25)
        well = lathe("tapo-well", [(0, D + 3), (21.6, D + 3), (21.1, D + 0.01), (20.75, D - 0.4), (20.6, D - 1.0), (20.2, D - 21.5), (0, D - 21.5)],
                     inside, loc=(0, cy, 0))
        btn = cyl("tapo-btncut", 7.2, 3.0, (-W / 2, 3.0, 17.0), white, rot=(0, math.radians(90), 0), seg=72)
        led = cyl("tapo-ledcut", 1.05, 3.0, (-W / 2 + 6.4, H / 2 - 6.6, D), white, seg=32)
        cut(body, well, btn, led)
        objs = [body]
        objs += seam("tapo-seam", body, (0, 0, 4.4), (0, 0, 1), 0.11, line)
        # socket floor with sleeves, guide ribs and earth springs
        f = D - 18.0
        floor = cyl("tapo-floor", 20.6, 1.0, (0, cy, f + 0.05), inside, seg=128)
        cut(floor, *[cyl("h", 2.95, 4, (sx * 9.5, cy, f), dark, seg=40) for sx in (-1, 1)])
        objs.append(floor)
        for sx in (-1, 1):
            objs.append(cyl("tapo-sleeve", 3.4, 0.4, (sx * 9.5, cy, f - 3.0), dark, seg=40))
            objs.append(lathe("tapo-eye", [(2.9, f - 3), (2.9, f + 0.55), (3.05, f + 0.75), (3.6, f + 0.6), (3.7, f + 0.4)], inside, loc=(sx * 9.5, cy, 0), seg=64))
            for sy in (-1, 1):   # each guide is a pair of blocks with a slot between
                g = rbox("tapo-guide", (7.4, 5.0, 14.6), (sx * 18.6, cy + sy * 4.35, f + 7.4), inside, bevel=0.5)
                objs.append(g)
        trim = lathe("tapo-trim", [(20.0, f), (20.45, D - 1.2)], inside, loc=(0, cy, 0))
        for sy in (-1, 1):
            # slot in the wall, and the bent contact standing in it
            objs.append(rbox("tapo-slot", (8.4, 0.9, 14.0), (0, cy + sy * 20.05, f + 9.0), dark, bevel=0.1, seg=1))
            path = [(20.2, 3.0), (19.8, 5.0), (18.2, 8.0), (16.9, 10.6), (16.6, 12.2), (17.2, 13.8), (18.6, 15.0), (20.0, 15.4)]
            spring = strip("tapo-earth", [(sy * p[0], p[1]) for p in path], 0.7, 4.6, nickel, 0.12)
            objs.append(at(spring, 0, cy, f))
            foot = strip("tapo-earth2", [(sy * 20.2, 1.2), (sy * 14.4, 1.2)], 0.6, 4.6, nickel, 0.1)
            objs.append(at(foot, 0, cy, f))
            objs.append(at(decal("tapo-earthmark", "earth.png", 6.2, 6.2, "#b9bbbc", 0.6), 0, cy + sy * 10.2, f + 0.62))
        bpy.data.objects.remove(trim, do_unlink=True)
        objs.append(at(decal("tapo-rating", "rating.png", 50, 50, "#7f8385", 0.6), 0, cy, D + 0.03))
        objs.append(cyl("tapo-led", 0.95, 0.5, (-W / 2 + 6.4, H / 2 - 6.6, D - 0.2), glow("tapo-led", "#3fc93a", 1.6), seg=32))
        # power key on the left flank
        k = lathe("tapo-key", [(0, 0.55), (4.6, 0.5), (6.1, 0.35), (6.55, 0.05), (6.65, -0.5), (6.65, -1.6), (0, -1.6)], white)
        k.matrix_world = trn(-W / 2, 3.0, 17.0) @ rot(-90, "Y")
        g = lathe("tapo-keygap", [(6.4, -1.3), (7.3, -1.3)], dark)
        g.matrix_world = trn(-W / 2, 3.0, 17.0) @ rot(-90, "Y")
        mark = decal("tapo-power", "power.png", 12, 12, "#a5a8aa", 0.6)
        mark.matrix_world = trn(-W / 2 - 0.6, 3.0, 17.0) @ rot(-90, "Y") @ rot(-90, "Z")
        objs += [k, g, mark]
        # Schuko plug on the back
        objs.append(cyl("tapo-boss", 18.0, 7.0, (0, cy, -3.4), white, seg=96, bevel=0.8))
        for sx in (-1, 1):
            objs.append(cyl("tapo-pin", 2.4, 19.0, (sx * 9.5, cy, -16.4), nickel, seg=40, bevel=0.9))
        xf(objs, rot(90, "X"))
        return done(objs)

    # ------------------------------------------------------------ 7. Sengled Element Hub (Z02-HUB)
    def sengled():
        """79 x 79 x 25 mm (reseller listing, 3.1 x 3.1 x 1 in). Second-generation hub, seen from the port side."""
        A, T = 79.0, 25.4
        white = plastic("sen-shell", "#e8e8e6", 0.42, coat=0.08)
        rim = plastic("sen-rim", "#f0f0ee", 0.24, coat=0.4)
        face = plastic("sen-face", "#e6e7e7", 0.4, coat=0.1)
        dark = plastic("sen-dark", "#101112", 0.5)
        line = plastic("sen-line", "#a3a5a5", 0.8)
        gold = metal("sen-gold", "#c9a24a", 0.3)

        def sq(t, z, e=3.7, n=240):
            a = A / 2 - t
            out = []
            for i in range(n):
                q = 2 * math.pi * i / n
                c, s = math.cos(q), math.sin(q)
                r = a / (abs(c) ** e + abs(s) ** e) ** (1 / e)
                out.append((r * c, r * s, z))
            return out
        body = loft("sen-body", [sq(4.5, 0), sq(2.2, 0.25), sq(1.0, 1.2), sq(0.45, 3.0), sq(0.1, 8.0), sq(0.0, 15.6), sq(0.15, 16.6)], white, sharp=35)
        rj = rbox("sen-rj", (12.2, 14.0, 10.0), (8.2, -A / 2 + 5.6, 9.6), dark, bevel=0.15, seg=1)
        key = rbox("sen-rj2", (6.4, 14.0, 3.2), (8.2, -A / 2 + 5.6, 3.6), dark, bevel=0.15, seg=1)
        jack = cyl("sen-jack", 1.9, 14.0, (-10.5, -A / 2 + 5.0, 9.8), dark, rot=(math.radians(90), 0, 0), seg=40)
        cut(body, rj, key, jack)
        kit.bevel_mod(body, 0.25, 45, 2)
        objs = [body]
        top = loft("sen-rim", [sq(0.35, 16.6), sq(0.1, 17.0), sq(0.25, 18.0), sq(0.9, 19.0), sq(4.6, T - 1.1), sq(5.3, T - 0.55), sq(5.9, T - 0.45), sq(6.2, T - 0.9)], rim,
                   sharp=60)
        cap = loft("sen-face", [sq(6.3, T - 1.4), sq(6.3, T - 0.45), sq(6.6, T - 0.22), sq(8.0, T - 0.1), sq(16, T + 0.12), sq(28, T + 0.24), sq(38.5, T + 0.27)], face,
                   sharp=60)
        objs += [top, cap, loft("sen-gap", [sq(0.5, 16.4), sq(0.5, 16.9)], line)]
        # inside of the sockets
        objs += [rbox("sen-rjback", (12.6, 0.5, 14.0), (8.2, -A / 2 + 12.2, 8.6), dark, bevel=0),
                 rbox("sen-rjlid", (12.0, 11.0, 0.4), (8.2, -A / 2 + 6.6, 14.35), dark, bevel=0),
                 rbox("sen-rjside", (0.3, 11.0, 9.6), (8.2 - 6.0, -A / 2 + 6.8, 9.6), dark, bevel=0),
                 rbox("sen-rjside2", (0.3, 11.0, 9.6), (8.2 + 6.0, -A / 2 + 6.8, 9.6), dark, bevel=0),
                 cyl("sen-dcback", 2.2, 0.4, (-10.5, -A / 2 + 9.5, 9.8), dark, rot=(math.radians(90), 0, 0)),
                 cyl("sen-dcpin", 0.55, 8.0, (-10.5, -A / 2 + 5.4, 9.8), metal("sen-pin", "#c9cbcc", 0.25), rot=(math.radians(90), 0, 0), seg=24, bevel=0.2)]
        for sx in (-1, 1):
            objs.append(rbox("sen-rjfloor", (2.9, 11.0, 0.3), (8.2 + sx * 4.65, -A / 2 + 6.6, 4.72), dark, bevel=0))
        for i in range(8):
            pin = strip("sen-contact", [(0.0, 13.9), (3.0, 13.0), (8.0, 10.2)], 0.25, 0.5, gold)
            objs.append(at(pin, 8.2 - 3.57 + i * 1.02, -A / 2 + 2.6, 0))
        # hairline panel round the network socket
        objs.append(loop_line("sen-panel", [(-0.6, -A / 2, 15.6), (-0.6, -A / 2 + 0.08, 8.0), (-0.6, -A / 2 + 0.42, 3.2)], 0.09, line, cyclic=False))
        objs.append(loop_line("sen-panel", [(17.0, -A / 2 + 0.48, 15.6), (17.0, -A / 2 + 0.57, 8.0), (17.0, -A / 2 + 0.92, 3.2)], 0.09, line, cyclic=False))
        d = decal("sen-dcin", "dcin.png", 12, 4, "#8e9192", 0.6)
        objs.append(at(d, -10.5, -A / 2 - 0.04, 13.7, 90))
        for n, x, y in (("power", 23.3, -12.6), ("radio", 20.2, -20.6), ("net", 12.4, -24.6)):
            objs.append(cyl("sen-lamp", 2.5, 0.2, (x, y, T + 0.12), glow("sen-lamp", "#3da9dc", 0.8), seg=64))
            objs.append(at(decal(f"sen-{n}", f"{n}.png", 6, 6, "#ffffff", 0.5, 1.6), x, y, T + 0.26))
        return done(objs)

    # ------------------------------------------------------------ 8. Orbit B-hyve hose-tap timer (Gen 2)
    def bhyve():
        """133 x 102 x 41 mm (5.25 x 4 x 1.625 in, Orbit). Grey two-part case, rubber-gripped brass swivel, 3/4 in outlet."""
        grey = plastic("orb-shell", "#737b7f", 0.5)
        panel = plastic("orb-panel", "#454c50", 0.42)
        door = plastic("orb-door", "#6d7579", 0.5)
        black = plastic("orb-black", "#0d0f11", 0.28, coat=0.3)
        rubber = plastic("orb-rubber", "#1d2023", 0.72)
        dark = plastic("orb-dark", "#111315", 0.7)
        line = plastic("orb-line", "#33383b", 0.8)
        brass = metal("orb-brass", "#c9975a", 0.26)
        steel = metal("orb-mesh", "#b9bcbe", 0.35)
        yellow = plastic("orb-yellow", "#e9b51c", 0.4, coat=0.2)
        L, D, H, Z0 = 102.0, 41.3, 84.0, 17.0
        zc = Z0 + H / 2
        rings = []
        for x, t in [(-L / 2 + 6 * (1 - math.sin(a)), 6 * (1 - math.cos(a))) for a in [math.pi / 2 * i / 8 for i in range(8, -1, -1)]] + \
                    [(L / 2 - 4 * (1 - math.sin(a)), 4 * (1 - math.cos(a))) for a in [math.pi / 2 * i / 8 for i in range(9)]]:
            rings.append([(x, y, zc + z) for y, z in ring(D - 2 * t, H - 2 * t, 9.5 - t * 0.6, 2.3, 14)])
        body = loft("orb-body", rings, grey, sharp=50)
        z_d, h_d = Z0 + 37.0, 20.5          # battery-door band
        pocket = moulded("pocket", 13.0, 17.0, 3.0, [(0, 0), (0, 8)], grey)
        pocket.matrix_world = trn(29.5, -D / 2 + 2.6, z_d) @ rot(90, "X")
        slot = rbox("doorgap", (24, D + 4, h_d + 0.8), (L / 2 - 4, 0, z_d), grey, bevel=0.2, seg=1)
        cut(body, pocket, slot)
        kit.bevel_mod(body, 0.4, 40, 2)
        objs = [body]
        # the door: same section as the case, a hair proud
        dr = [[(x, y, z_d + z) for y, z in ring(D + 0.7 - 2 * t, h_d - 2 * t, 1.6, 2.2, 6)] for x, t in ((L / 2 - 15.4, 0.4), (L / 2 - 15.0, 0), (L / 2 - 3.4, 0), (L / 2 - 1.0, 1.0), (L / 2 + 0.3, 2.9), (L / 2 + 0.6, 4.4))]
        objs.append(loft("orb-door", dr, door, sharp=50))
        objs.append(rbox("orb-tongue", (11.0, 3.0, 14.2), (30.0, -D / 2 + 1.7, z_d), door, bevel=1.2))
        for i in range(4):
            objs.append(rbox("orb-rib", (0.9, 1.0, 11.5), (26.2 + i * 2.5, -D / 2 + 0.15, z_d), door, bevel=0.4))
        # dark end panel, in three pieces round the door
        for name, z, h in (("top", (z_d + h_d / 2 + 1.0 + Z0 + H - 4.2) / 2, Z0 + H - 4.2 - z_d - h_d / 2 - 1.0),
                           ("mid", z_d, h_d - 3.4), ("low", (z_d - h_d / 2 - 1.0 + Z0 + 4.0) / 2, z_d - h_d / 2 - 1.0 - Z0 - 4.0)):
            p = moulded(f"orb-panel-{name}", 32.6, h, 4.5 if name != "mid" else 2.5, [(0, 0), (0, 0.45), (0.25, 0.65)], panel)
            p.matrix_world = trn(L / 2 + (0.55 if name == "mid" else -0.1), 0, z) @ rot(90, "Z") @ rot(90, "X")
            objs.append(p)

        def on_end(o, y, z, lift=0.0):
            o.matrix_world = trn(L / 2 + 0.62 + lift, y, z) @ rot(90, "Z") @ rot(90, "X")
            objs.append(o)
        ztop = z_d + h_d / 2
        on_end(decal("orb-cells", "panel-top.png", 30, 74, "#9fa8ac", 0.6), 0, ztop + 5.0)
        on_end(decal("orb-cells2", "panel-mid.png", 30, 24, "#9fa8ac", 0.6), 0, z_d - 1.0, 0.62)
        zl = z_d - h_d / 2
        on_end(decal("orb-gen", "gen2.png", 15, 3.1, "#ffd044", 0.5, 0.5), 0, zl - 4.0)
        on_end(decal("orb-onoff", "onoff.png", 15, 3.1, "#c9ced0", 0.5), 0, zl - 19.6)
        hx = prism("orb-key", poly(6, 6.2, 0), 1.2, yellow, bevel=0.35)
        on_end(hx, 0, zl - 11.8, -0.3)
        on_end(prism("orb-keygap", poly(6, 6.7, 0), 0.08, dark), 0, zl - 11.8, -0.02)
        on_end(decal("orb-mark", "keymark.png", 9, 9, "#3a3524", 0.5), 0, zl - 11.8, 0.95)
        on_end(moulded("orb-led", 3.0, 3.0, 0.4, [(0, 0), (0, 0.2)], plastic("orb-led", "#8d9598", 0.3, coat=0.5)), 11.4, zl - 6.8, 0.0)

        # raised hexagon and the flat facets that meet it on the broad side
        def on_side(o, x, z, lift=0.0):
            o.matrix_world = trn(x, -D / 2 - lift, z) @ rot(90, "X")
            objs.append(o)
        hxz = (-13.0, Z0 + 32.0)
        on_side(prism("orb-hex", poly(6, 17.0, 0), 1.1, grey, bevel=0.35), hxz[0], hxz[1], -0.4)
        on_side(prism("orb-hex2", poly(6, 9.5, 0), 0.7, grey, bevel=0.3), hxz[0], hxz[1], 0.45)
        on_side(prism("orb-facet", [(-44, 0), (-31.5, 0), (-22.5, -15.0), (-28.6, -25.4), (-44, -25.4)], 0.9, grey, bevel=0.3), 0, hxz[1] + 0.2, -0.4)
        on_side(prism("orb-facet2", [(-25.4, -25.4), (-20.2, -16.5), (-5.6, -16.5), (-0.4, -25.4)], 0.9, grey, bevel=0.3), 0, hxz[1], -0.4)
        for sy in (-1, 1):      # the parting line that runs round the back edge
            objs.append(loop_line("orb-seam", [(-L / 2 + 6.4, sy * (D / 2 + 0.01), Z0 + 9), (-L / 2 + 6.4, sy * (D / 2 + 0.01), Z0 + H - 9)], 0.14, line, cyclic=False))
        # inlet: neck, eight-lobed rubber grip, brass insert, washer and filter
        x0 = -27.0
        zt = Z0 + H
        objs.append(lathe("orb-neck", [(0, zt - 3), (17.0, zt - 3), (17.0, zt + 1.8), (16.4, zt + 2.5), (15.4, zt + 2.8), (15.4, zt + 5.0), (16.2, zt + 5.3), (16.2, zt + 7.4),
                                       (15.0, zt + 7.8), (15.0, zt + 11), (0, zt + 11)], black, loc=(x0, 0, 0)))

        def lobed(R, dip, n=192):
            out = []
            for i in range(n):
                a = 2 * math.pi * i / n
                q = (a * 8 / (2 * math.pi)) % 1.0
                g = min(1.0, abs(q - 0.5) / 0.13)
                g = g * g * (3 - 2 * g)
                out.append((x0 + (R - dip * (1 - g)) * math.cos(a), (R - dip * (1 - g)) * math.sin(a)))
            return out
        zb = zt + 8.6
        grip = [(16.4, 0, zb), (18.2, 0, zb + 0.5), (21.8, 0.9, zb + 4.6), (24.2, 2.4, zb + 8.0), (24.7, 2.6, zb + 9.5), (24.7, 2.6, zb + 18.2), (24.0, 2.3, zb + 20.0),
                (22.4, 1.2, zb + 21.4), (20.8, 0, zb + 21.8), (19.0, 0, zb + 21.8), (18.8, 0, zb + 21.0)]
        objs.append(loft("orb-grip", [[(x, y, z) for x, y in lobed(r, dp)] for r, dp, z in grip], rubber, cap=(True, False), sharp=45))
        ztop2 = zb + 22.4
        objs.append(lathe("orb-insert", [(18.9, zb + 16), (18.9, ztop2 - 0.3), (18.5, ztop2), (16.8, ztop2), (16.3, ztop2 - 0.5)] +
                          [(16.3 - (0.0 if i % 2 else 1.0), ztop2 - 1.4 - i * 0.9) for i in range(11)] + [(15.2, ztop2 - 12)], brass, loc=(x0, 0, 0)))
        objs.append(cyl("orb-washer", 16.4, 1.0, (x0, 0, ztop2 - 11.0), dark))
        filt = lathe("orb-filter", [(0, 0), (2.6, -0.35), (4.6, -1.5), (6.0, -3.6), (7.0, -7.0), (7.6, -11.5)], steel, loc=(x0, 0, ztop2 - 1.0), seg=40)
        w = filt.modifiers.new("mesh", "WIREFRAME")
        w.thickness = 0.42
        objs.append(filt)
        # outlet: male hose thread
        objs.append(lathe("orb-out", [(0, 0), (9.2, 0), (9.2, 3), (12.0, 0.2), (12.6, 0.8), (12.6, 14.8), (14.2, 15.4), (14.2, 18.0), (0, 18.0)][3:], black, loc=(x0, 0, 0)))
        objs.append(cyl("orb-bore", 12.0, 0.6, (x0, 0, 1.0), dark))
        objs.append(kit.torus("orb-thread", 12.7, 1.05, (x0, 0, 1.7), black, arc=5.0, pitch=11.6, seg=96, ring=10))
        return done(objs, 80)

    # ------------------------------------------------------------ board parts shared by 9 and 10
    def tin():
        return metal("solder", "#c4c7c9", 0.24)

    def chip0805(x, y, z, kind, rz=0):
        ends = metal("chip-end", "#c6c8c9", 0.3)
        body = {"cap": plastic("chip-cap", "#a98a63", 0.45), "res": plastic("chip-res", "#141416", 0.35),
                "led": plastic("chip-led", "#dfe6da", 0.25, coat=0.6)}[kind]
        h = {"cap": 0.95, "res": 0.5, "led": 0.8}[kind]
        o = [rbox("chip-body", (1.3, 1.2, h), (0, 0, h / 2 + 0.04), body, bevel=0.05, seg=2)]
        for s in (-1, 1):
            o.append(rbox("chip-end", (0.42, 1.26, h + 0.05), (s * 0.83, 0, h / 2 + 0.04), ends, bevel=0.08, seg=2))
            fil = strip("chip-fillet", [(0.0, h * 0.7), (0.12, h * 0.35), (0.35, 0.12), (0.62, 0.05)], 0.12, 1.2, tin())
            fil.matrix_world = trn(s * 1.0, 0, 0) @ rot(90 if s < 0 else -90, "Z")
            o.append(fil)
        if kind == "led":
            o.append(rbox("chip-die", (0.5, 0.5, 0.1), (0.1, 0, h + 0.05), plastic("chip-die", "#3aa24a", 0.4), bevel=0.02, seg=1))
        return xf(o, trn(x, y, z) @ rot(rz, "Z"))

    def pcb(name, png, w, h, t, r, holes, edge_hex):
        """Board: glass-fibre core with a printed top skin, drilled."""
        core = kit.rrect_slab(name + "-core", w, h, t - 0.04, r, plastic(name + "-core", edge_hex, 0.6), seg=8)
        skin = at(kit.rrect_slab(name, w, h, 0.05, r, art(name, png, 0.34, coat=0.25), seg=8), 0, 0, t - 0.04)
        for hx, hy, hr in holes:
            for o in (core, skin):
                bpy.context.view_layer.update()
                kit.boolean(o, cyl("drill", hr, 8, (hx, hy, 0), None, seg=48))
        smooth(core, 30)
        smooth(skin, 30)
        return [core, skin]

    def pin_strip(n, x, y, z, pitch=2.54, length=11.4, gold=True):
        blk = plastic("hdr", "#141517", 0.45)
        m = metal("hdr-pin", "#cdb074" if gold else "#c7c9ca", 0.25)
        o = []
        for i in range(n):
            px = x + (i - (n - 1) / 2) * pitch
            o.append(prism("hdr-cell", [(a + px, b + y) for a, b in ((-1.27, -0.75), (-0.75, -1.24), (0.75, -1.24), (1.27, -0.75), (1.27, 0.75), (0.75, 1.24), (-0.75, 1.24), (-1.27, 0.75))],
                           2.5, blk, bevel=0.06))
            o[-1].location.z = z
            o.append(rbox("hdr-pin", (0.64, 0.64, length), (px, y, z + length / 2 - 1.0), m, bevel=0.14, seg=2))
        return o

    # ------------------------------------------------------------ 9. MAX3232E on its RS-232 breakout
    def max3232():
        """The common 30.6 mm wide RS-232 to TTL module: SOIC-16 MAX3232E, charge-pump capacitors, DB9 socket."""
        W, H, T = 30.6, 29.6, 1.6
        b = -H / 2
        blk = plastic("db9-body", "#15171a", 0.4, coat=0.1)
        shellm = metal("db9-shell", "#d9d0bd", 0.36)
        steel = metal("db9-steel", "#c3c4c3", 0.24)
        epoxy = plastic("soic-body", "#1c1d1f", 0.55, bump_scale=14.0)
        lead = metal("soic-lead", "#c2c5c7", 0.25)
        objs = pcb("pcb", "pcb.png", W, H, T, 1.0, [(sx * 12.4, b + 2.9, 1.55) for sx in (-1, 1)], "#8f9a86")
        # SOIC-16: 9.9 x 3.9 x 1.5 mm body, 1.27 mm pitch gull-wing leads in solder
        cy = b + 11.6
        soic = loft("soic", [[(x, y, z) for x, y in ring(9.9 - 2 * t, 3.9 - 2 * t, 0.18, 2, 3)] for t, z in
                             ((0.14, 0.12), (0, 0.72), (0, 0.9), (0.14, 1.6), (0.2, 1.65))], epoxy, sharp=25)
        dim = cyl("dimple", 0.42, 0.3, (-4.1, -1.15, 1.62), epoxy, seg=32)
        cut(soic, dim)
        smooth(soic, 25)
        objs.append(at(soic, 0, cy, T))
        objs.append(at(decal("soic-text", "chip.png", 9.0, 3.375, "#a9a9a4", 0.6), 0.1, cy, T + 1.67))
        for i in range(8):
            for s in (-1, 1):
                x = -4.445 + i * 1.27
                path = [(1.9, 0.82), (2.12, 0.82), (2.27, 0.75), (2.36, 0.6), (2.45, 0.28), (2.54, 0.16), (2.7, 0.11), (3.1, 0.1)]
                objs.append(at(strip("soic-lead", [(s * p[0], p[1]) for p in path], 0.2, 0.42, lead, 0.03), x, cy, T))
                objs.append(ellipsoid("soic-solder", (x, cy + s * 2.86, T + 0.03), (0.3, 0.62, 0.13), tin(), 20))
        for x, y in ((8.2, 15.4), (8.2, 12.4), (8.2, 9.4), (8.2, 6.4), (-8.2, 15.4)):
            objs += chip0805(x, b + y, T, "cap")
        objs += chip0805(-8.2, b + 12.4, T, "res")
        objs.append(at(decal("r102", "r102.png", 1.26, 1.08, "#e8e8e4", 0.5), -8.2, b + 12.4, T + 0.56))
        objs += chip0805(-8.2, b + 9.4, T, "led")
        objs += pin_strip(4, 0, b + 1.7, T, gold=False)
        # DB9 socket: base, rear block, flange, plated shell, jack nuts and the bracket screws
        y0 = b + 17.4
        fl = y0 + 9.0
        objs.append(rbox("db9-base", (30.8, 9.4, 2.6), (0, y0 + 4.6, T + 1.3), blk, bevel=0.25, seg=2))
        objs.append(rbox("db9-block", (18.6, 9.2, 9.6), (0, y0 + 4.7, T + 5.0), blk, bevel=0.35, seg=2))
        for i in range(5):
            objs.append(rbox("db9-slot", (1.7, 0.5, 3.4), (-5.54 + 2.77 * i, y0 + 0.1, T + 1.7), plastic("db9-slot", "#060607", 0.7), bevel=0.1, seg=1))
            objs.append(cyl("db9-leg", 0.42, 3.2, (-5.54 + 2.77 * i, y0 - 0.12, T + 1.6), steel, seg=20))
        objs.append(rbox("db9-flange", (30.8, 3.4, 12.6), (0, fl + 1.6, T + 5.3), blk, bevel=0.4, seg=2))
        objs.append(rbox("db9-plate", (30.8, 0.6, 12.5), (0, fl + 3.5, T + 5.3), shellm, bevel=0.2, seg=2))

        def dee(w, h, r):
            pts = [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2 + h * 0.18, -h / 2), (w / 2 - h * 0.18, -h / 2)]
            out = []
            for i in range(4):
                p, a, c = Vector(pts[i]), Vector(pts[i - 1]), Vector(pts[(i + 1) % 4])
                p1, p2 = p + (a - p).normalized() * r, p + (c - p).normalized() * r
                for k in range(9):
                    q = k / 8
                    v = p1 * (1 - q) ** 2 + p * 2 * q * (1 - q) + p2 * q * q
                    out.append((v.x, v.y))
            return out
        zc = T + 5.6
        objs.append(loft("db9-dee", [[(x, y, zc + z) for x, z in dee(w, h, r)] for w, h, r, y in
                                     ((18.4, 10.0, 2.6, fl + 3.4), (17.2, 8.8, 2.4, fl + 4.0), (16.9, 8.4, 2.3, fl + 4.6), (16.7, 8.2, 2.2, fl + 9.4), (16.2, 7.7, 2.0, fl + 9.8))], shellm))
        for sx in (-1, 1):
            nut = prism("db9-nut", poly(6, 2.75, 0), 5.0, metal("db9-nut", "#a9a49a", 0.3), bevel=0.3)
            nut.matrix_world = trn(sx * 12.5, fl + 8.7, zc) @ rot(90, "X")
            objs.append(nut)
            scr = lathe("db9-screw", [(0, 0)] + [(1.45 if i % 2 else 1.15, 0.05 + i * 0.26) for i in range(18)] + [(1.2, 4.9), (0, 4.9)], steel, seg=48)
            scr.matrix_world = trn(sx * 12.5, fl + 0.2, zc) @ rot(90, "X")
            objs.append(scr)
            # forked bracket: washer face on the flange, two legs down into the board
            face = prism("db9-lug", ring(4.8, 5.4, 0.8, 2, 4), 0.5, steel, bevel=0.1)
            face.matrix_world = trn(sx * 12.5, fl - 0.02, zc - 0.2) @ rot(90, "X")
            objs.append(face)
            for q in (-1, 1):
                leg = strip("db9-fork", [(fl - 0.3, T + 4.4), (fl - 0.7, T + 3.4), (fl - 1.6, T + 3.0), (fl - 4.0, T + 2.9), (fl - 5.8, T + 2.9), (fl - 6.5, T + 2.5), (fl - 6.7, T + 1.8)], 0.45, 1.0, steel, 0.08)
                objs.append(at(leg, sx * 12.5 + q * 1.3, 0, 0))
            objs.append(cyl("db9-eye", 1.5, 0.2, (sx * 12.5, fl - 5.6, T + 2.7), plastic("db9-hole", "#050506", 0.8), seg=32))
        return done(objs, 90)

    # ------------------------------------------------------------ 10. Logic analyser on a bench board
    def analyser():
        """Generic 55 x 28 x 14 mm 24 MHz 8-channel analyser, five leads on spring hooks gripping a DIP-28 memory
        chip on an invented test board."""
        caseb = plastic("la-case", "#17181a", 0.5)
        shroud = plastic("la-shroud", "#101113", 0.42)
        gold = metal("la-gold", "#cdb074", 0.25)
        tinm = metal("la-tin", "#c5c8ca", 0.25)
        objs = []
        # --- analyser, its IDC socket facing +X
        la = [moulded("la-low", 55, 28, 3.4, [(1.4, 0), (0.4, 0.4), (0, 1.4), (0, 7.4), (0.25, 7.7)], caseb),
              moulded("la-high", 55, 28, 3.4, [(0.25, 7.75), (0, 8.0), (0, 11.6)] + round_over(14.0, 2.4)[1:], caseb),
              at(kit.rrect_slab("la-label", 48.6, 22.6, 0.12, 1.4, art("la-label", "label.png", 0.6, spec=0.25), seg=8), 0, 0, 13.96),
              cyl("la-led", 0.9, 0.3, (22.6, 5.6, 14.05), glow("la-led", "#ff4a33", 5.0), seg=24)]
        box = rbox("la-idc", (12.0, 20.4, 9.0), (31.0, 0, 7.2), shroud, bevel=0.25, seg=1)
        cut(box, rbox("c", (10, 17.9, 6.6), (33.0, 0, 7.2), shroud, bevel=0.05, seg=1), rbox("c", (10, 4.4, 5), (33.5, 0, 12.0), shroud, bevel=0.05, seg=1))
        la.append(box)
        for i in range(5):
            for s in (-1, 1):
                la.append(rbox("la-pin", (8.5, 0.64, 0.64), (32.0, -5.08 + 2.54 * i, 7.2 + s * 1.27), gold, bevel=0.14, seg=1))
        used = [("#c62f25", 4, 1), ("#e8b71a", 3, 1), ("#2f9e4b", 2, 1), ("#2a5fc0", 1, 1), ("#1b1c1e", 0, -1)]
        LA = trn(-37, 24, 0) @ rot(-14, "Z")
        starts = []
        for c, i, s in used:
            y, z = -5.08 + 2.54 * i, 7.2 + s * 1.27
            la.append(rbox("la-dupont", (14.0, 2.5, 2.5), (37.6, y, z), shroud, bevel=0.15, seg=2))
            starts.append((LA @ Vector((44.0, y, z)), LA @ Vector((54.0, y, z + 0.5))))
        xf(la, LA)
        objs += la
        # --- test board on four hex spacers
        BM = trn(24, -20, 5.0) @ rot(7, "Z")
        T = 1.6
        bd = pcb("bench", "pcb.png", 66, 48, T, 3.0, [(sx * 29.4, sy * 20.4, 1.6) for sx in (-1, 1) for sy in (-1, 1)], "#b9b48c")
        for sx in (-1, 1):
            for sy in (-1, 1):
                bd.append(at(prism("spacer", poly(6, 3.0, 15), 5.0, metal("spacer", "#c9a75f", 0.28), bevel=0.2), sx * 29.4, sy * 20.4, -5.0))
                bd.append(cyl("sp-screw", 2.7, 1.3, (sx * 29.4, sy * 20.4, T + 0.6), tinm, seg=40, bevel=0.45))
                bd.append(rbox("sp-slot", (3.4, 0.6, 0.2), (sx * 29.4, sy * 20.4, T + 1.22), plastic("sp-slot", "#222324", 0.7), bevel=0, rot=(0, 0, 0.6 * sx + sy)))
        # socket + DIP-28 wide body, 2.54 mm pitch, 15.24 mm rows
        sock = plastic("dip-socket", "#202226", 0.5)
        epoxy = plastic("dip-body", "#1b1c1e", 0.55, bump_scale=10.0)
        for s in (-1, 1):
            bd.append(rbox("dip-rail", (35.6, 2.6, 3.4), (0, s * 7.62, T + 1.75), sock, bevel=0.2, seg=2))
        for x in (-14, 0, 14):
            bd.append(rbox("dip-rung", (2.4, 13.4, 3.0), (x, 0, T + 1.6), sock, bevel=0.2, seg=1))
        z0 = T + 3.6
        dip = loft("dip", [[(x, y, z) for x, y in ring(36.4 - 2 * t, 13.8 - 2 * t, 0.3, 2, 3)] for t, z in
                           ((0.45, z0 + 0.4), (0, z0 + 2.1), (0, z0 + 2.4), (0.45, z0 + 4.2), (0.55, z0 + 4.25))], epoxy, sharp=25)
        cut(dip, cyl("notch", 1.5, 1.4, (-18.0, 0, z0 + 4.2), epoxy, seg=40), cyl("dot", 0.8, 0.5, (-15.8, -4.9, z0 + 4.2), epoxy, seg=32))
        smooth(dip, 25)
        bd.append(dip)
        bd.append(at(decal("dip-text", "chip.png", 30, 9.7, "#a8a8a3", 0.6), 1.0, 0, z0 + 4.28))
        for i in range(14):
            for s in (-1, 1):
                x = -16.51 + 2.54 * i
                p = [(6.6, z0 + 2.25), (7.2, z0 + 2.25), (7.55, z0 + 2.0), (7.65, z0 + 1.6), (7.65, z0 - 0.2)]
                bd.append(at(strip("dip-leg", [(s * a, c) for a, c in p], 0.28, 1.4, tinm, 0.04), x, 0, 0))
        for x, y, k in ((-24.8, 8.2, "cap"), (-24.8, 11.8, "cap"), (24.6, 9.6, "res"), (24.6, 6.2, "res"), (24.6, 2.8, "res")):
            bd += chip0805(x, y, T, k)
        can = moulded("xtal", 11.2, 4.6, 2.2, [(0, 0), (0, 3.0), (0.3, 3.4), (0.8, 3.5)], tinm, e=2)
        bd += [at(can, 24.4, -5.6, T + 0.3), at(moulded("xtal-base", 12.2, 5.4, 2.6, [(0, 0), (0, 0.5)], tinm, e=2), 24.4, -5.6, T + 0.05)]
        ec = plastic("ecap", "#23304f", 0.35, coat=0.4)
        bd += [cyl("ecap", 3.15, 7.6, (-24.8, -5.2, T + 4.0), ec, seg=64, bevel=0.5), cyl("ecap-top", 2.6, 0.12, (-24.8, -5.2, T + 7.85), tinm, seg=48)]
        bd += pin_strip(14, 0, -20.6, T, length=8.6)
        xf(bd, BM)
        objs += bd

        # --- spring hooks, modelled tip at the origin, standing along +Z
        def hook(col):
            pm = plastic("hook-" + col, col, 0.34, coat=0.25)
            o = [lathe("hook-nose", [(0, 1.5), (0.75, 1.5), (0.85, 2.2), (1.25, 10.0), (1.6, 14.6), (1.9, 15.4), (0, 15.4)], pm, seg=40),
                 moulded("hook-collar", 8.2, 4.0, 1.0, [(0.5, 15.0), (0, 15.4), (0, 16.8), (0.5, 17.2)], pm),
                 moulded("hook-body", 5.8, 3.4, 0.9, [(0.2, 17.0), (0, 17.4), (0, 24.6), (0.3, 25.0)], pm),
                 moulded("hook-plunger", 6.8, 4.2, 1.0, [(0.4, 26.4), (0, 26.9), (0, 35.0), (0.5, 35.8)], pm),
                 rbox("hook-stem", (4.2, 2.2, 3.0), (0, 0, 25.6), pm, bevel=0.3)]
            for i in range(5):
                for s in (-1, 1):
                    o.append(rbox("hook-grip", (5.4, 0.5, 0.55), (0, s * 2.1, 28.4 + i * 1.35), pm, bevel=0.2, seg=2))
            o.append(wire("hook-wire", [(0.25, 0, 2.2), (0.25, 0, 0.5), (0.2, 0, -0.5), (0, 0, -0.95), (-0.45, 0, -0.95), (-0.7, 0, -0.5), (-0.7, 0, 0.2)], 0.24, tinm))
            o.append(rbox("hook-dupont", (2.5, 2.5, 13.5), (0, 0, 41.2), shroud, bevel=0.15, seg=2))
            return o
        spots = [(12, 1, 10, 13), (8, 1, 7, 3), (4, 1, 8, -6), (1, 1, 11, -14), (10, -1, -24, 10)]
        for (col, _, _), (i, s, lean, side), (p0, p1) in zip(used, spots, starts):
            h = hook(col)
            pin = Vector((-16.51 + 2.54 * i, s * 7.65, z0 + 1.7))
            m = BM @ Matrix.Translation(pin) @ rot(side, "Y") @ rot(-lean, "X")
            xf(h, m)
            objs += h
            e0, e1 = m @ Vector((0, 0, 47.6)), m @ Vector((0, 0, 58))
            mid = (p1 + e1) / 2
            mid.z = max(e1.z, 40) + 6
            q = p1 + Vector((9, 0, 9))
            w = plastic("lead-" + col, col, 0.45, coat=0.15)
            objs.append(wire("la-lead", [tuple(v) for v in (p0, p1, q, Vector((mid.x + 4, mid.y, mid.z * 0.78)), e1 + Vector((0, 0, 3)), e1, e0)], 0.72, w))
        # two spare hooks lie unused in front of the analyser
        for col, i, (tx, ty), ang in (("#d4d5d1", 1, (-27, -31), 18), ("#6a3f9c", 2, (-18, -46), 10)):
            h = hook(col)
            u = Vector((math.cos(math.radians(ang)), math.sin(math.radians(ang)), 0))
            tip = Vector((tx, ty, 2.15)) - u * 48
            xf(h, Matrix.Translation(tip) @ rot(ang - 90, "Z") @ rot(-90, "X"))
            objs += h
            y, z = -5.08 + 2.54 * i, 7.2 - 1.27
            objs += xf([rbox("la-dupont", (14.0, 2.5, 2.5), (37.6, y, z), shroud, bevel=0.15, seg=2)], LA)
            tail = Vector((tx, ty, 2.15))
            path = [LA @ Vector((44.0, y, z)), LA @ Vector((50.0, y, z - 0.6)), Vector((23, 4 - i, 3.0)), Vector((14, -4 - i, 1.0)), Vector((-4, -8 - 3 * i, 0.8)),
                    tail + u * 14 + Vector((0, 4, -1.3)), tail + u * 5 + Vector((0, 0, -0.5)), tail - u * 0.4]
            objs.append(wire("la-lead", [tuple(v) for v in path], 0.72, plastic("lead-" + col, col, 0.45, coat=0.15)))
        cable = plastic("la-usb", "#141517", 0.5)
        plug = xf([rbox("la-usbplug", (17, 10.4, 7.6), (-38, 0, 7.0), cable, bevel=1.6),
                   cyl("la-usbboot", 3.0, 10, (-51, 0, 7.0), cable, rot=(0, math.radians(-90), 0), r2=2.1)], LA)
        run = [LA @ Vector(p) for p in ((-54, 0, 7), (-64, 0, 6), (-80, -4, 2.0), (-105, 10, 1.9), (-150, 50, 1.9))]
        loose = plug + [wire("la-usbcable", [tuple(p) for p in run], 1.85, cable)]
        return done_with(objs, loose, 120)

    return {
        "hue-bridge-v2-local-api": (hue_bridge, "top", -24, 0, 42, 1.16),
        "wii-nunchuk-i2c-capture": (nunchuk, "top", -36, 0, 56, 1.3),
        "rainy75-pro-zmk": (rainy, "top", -34, 0, 46, 1.3),
        "airpods-pro-2-librepods": (airpods, "up", -20, 0, 24, 1.12),
        "siri-remote-a1962-linux-events": (siri, "top", -38, 0, 40, 1.3),
        "tapo-p110-local-protocol": (tapo, "up", 0, -32, 14, 1.0),
        "sengled-z01-z02-hub-reclaim": (sengled, "top", -20, 0, 36, 1.2),
        "orbit-bhyve-local-ble": (bhyve, "up", 0, 36, 19, 1.02),
        "max3232e-rea-uart-capture": (max3232, "top", 46, 0, 47, 1.28),
        "rea-saved-hardware-analysis": (analyser, "top", 0, 0, 48, 1.24),
    }
