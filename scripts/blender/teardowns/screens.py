"""Clocks, frames, labels and other screens for the teardown library.

Each device is modelled in millimetres from the maker's published sizes and product photos (looked at,
never shipped). Front faces -Y, up is +Z. Things larger than the studio are shrunk by `finish`.
Screen art: teardowns_art/screens.py. Emissive materials end in "-screen"; e-paper and reflective LCD
must not (the studio gives every "-screen" an emission strength).
"""


def register(kit):
    bpy, bmesh, math, V, Matrix = kit.bpy, kit.bmesh, kit.math, kit.V, kit.Matrix
    rbox, slab, quad, cyl, tube = kit.rbox, kit.rrect_slab, kit.quad, kit.cyl, kit.tube
    plastic, metal, glass_black, screen_mat = kit.plastic, kit.metal, kit.glass_black, kit.screen_mat
    PAINT, Mat, lin = kit.PAINT, kit.Mat, kit.lin
    UP = (math.radians(90), 0, 0)   # a slab's +Z face turns to the viewer (-Y), its +Y turns up

    # ------------------------------------------------------------ small helpers

    def up(o, x, y, z):
        """Stand a slab/quad up: its base at depth y, face towards the viewer."""
        o.rotation_euler, o.location = UP, (x, y, z)
        return o

    def move(objs, M):
        bpy.context.view_layer.update()
        for o in objs:
            o.matrix_world = M @ o.matrix_world
        bpy.context.view_layer.update()

    def to_mesh(o):
        for x in bpy.context.selected_objects:
            x.select_set(False)
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.convert(target="MESH")
        return o

    def finish(objs, scale=1.0, extra=()):
        """mm -> m, shrink, centre on the bounding box (extras follow but do not steer the framing)."""
        every = list(objs) + list(extra)
        move(every, Matrix.Scale(scale, 4))
        kit.mm(every)
        lo, hi = kit.bounds(objs)
        move(every, Matrix.Translation(-(lo + hi) / 2))
        kit.extras.extend(extra)
        return list(objs), None

    def cut(target, cutters):
        """Boolean cutters out of target: one by one when few (they may overlap), else merged (must not)."""
        bpy.context.view_layer.update()
        if len(cutters) <= 4:
            for c in cutters:
                kit.boolean(target, c)
            return target
        bm = bmesh.new()
        for c in cutters:
            me = c.data.copy()
            me.transform(c.matrix_world)
            bm.from_mesh(me)
            bpy.data.meshes.remove(me)
            bpy.data.objects.remove(c, do_unlink=True)
        one = kit.mesh_obj("cutter", bm, None)
        kit.boolean(target, one)
        return target

    def loft(name, sections, mat, seg=14, n=2.0, cap=(True, True), sharp=40):
        """Skin rounded-rectangle sections (w, h, r, z[, cx, cy]) stacked along +Z; n > 2 squares the corner."""
        bm = bmesh.new()
        rows = []
        for s in sections:
            w, h, r, z = s[:4]
            ox, oy = s[4:6] if len(s) > 4 else (0, 0)
            rb, rf = r if isinstance(r, tuple) else (r, r)
            lim = min(w, h) / 2 - 1e-4
            rb, rf = min(rb, lim), min(rf, lim)
            row = []
            for cx, cy, a0, r in ((w / 2 - rb, h / 2 - rb, 0, rb), (-w / 2 + rb, h / 2 - rb, 90, rb),
                                  (-w / 2 + rf, -h / 2 + rf, 180, rf), (w / 2 - rf, -h / 2 + rf, 270, rf)):
                for i in range(seg + 1):
                    a = math.radians(a0 + 90 * i / seg)
                    c, t = math.cos(a), math.sin(a)
                    k = (abs(c) ** n + abs(t) ** n) ** (-1 / n)
                    row.append(bm.verts.new((ox + cx + r * c * k, oy + cy + r * t * k, z)))
            rows.append(row)
        m = len(rows[0])
        for a, b in zip(rows, rows[1:]):
            for i in range(m):
                bm.faces.new((a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]))
        if cap[0]:
            bm.faces.new(list(reversed(rows[0])))
        if cap[1]:
            bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        return kit.mesh_obj(name, bm, mat, smooth=True, sharp=sharp)

    def frame(name, w, h, win_w, win_h, t, mat, r=1.0, wr=0.6, cx=0.0, cy=0.0, bevel=0.0):
        """A rounded plate w x h x t with a rounded window cut through it."""
        o = slab(name, w, h, t, r, mat, bevel=bevel)
        c = slab("c", win_w, win_h, t * 4, wr, mat)
        c.location = (cx, cy, -t)
        return cut(o, [c])

    def img_mat(name, path, rough=0.5, coat=0.0, coat_rough=0.2, spec=0.5, metallic=0.0, bump=None):
        """Printed or solder-masked surface: colour straight from the picture on the 0..1 UVs."""
        m = Mat(name)
        t = m.node("ShaderNodeTexImage")
        t.image, t.extension = kit.image(path), "EXTEND"
        uv = m.node("ShaderNodeUVMap")
        m.link(uv.outputs["UV"], t.inputs["Vector"])
        m.link(t.outputs["Color"], m.bsdf.inputs["Base Color"])
        m.set(Roughness=rough, Coat_Weight=coat, Coat_Roughness=coat_rough, Specular_IOR_Level=spec, Metallic=metallic)
        if bump:
            b = kit.bump(m, t.outputs["Color"], *bump)
            m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    def simple(name, color, rough=0.4, metallic=0.0, coat=0.0, spec=0.5):
        m = Mat(name)
        m.set(Base_Color=lin(color), Roughness=rough, Metallic=metallic, Coat_Weight=coat, Coat_Roughness=0.1,
              Specular_IOR_Level=spec)
        return m

    def grain(m, scale, strength, dist=0.02):
        """Fine moulded texture in mm object coordinates."""
        vec = kit.coord(m, "Object", 1.0)
        b = kit.bump(m, kit.noise(m, vec, scale, 2.0), strength, dist * 0.001)
        m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    def clear(name, color="#ffffff", rough=0.02, ior=1.49):
        m = Mat(name)
        m.set(Base_Color=lin(color), Roughness=rough, Transmission_Weight=1.0, IOR=ior)
        return m

    def chip(x, y, w, h, t, mat, pins=0, side="y", rot=0.0, lead=None, z=0.0):
        """An SMD part lying on a board (board face +Z)."""
        out = [rbox("chip", (w, h, t), (x, y, z + t / 2 + 0.1), mat, bevel=0.12, seg=2, rot=(0, 0, rot))]
        if pins and lead:
            bm = bmesh.new()
            span = (w if side == "y" else h) * 0.86
            for i in range(pins):
                u = -span / 2 + span * i / max(1, pins - 1)
                for s in (-1, 1):
                    p = (u, s * (h / 2 + 0.35), t * 0.25) if side == "y" else (s * (w / 2 + 0.35), u, t * 0.25)
                    pw = min(0.42, span / pins * 0.55)
                    sz = (pw, 0.9, t * 0.4) if side == "y" else (0.9, pw, t * 0.4)
                    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(p) @ Matrix.Diagonal((*sz, 1)))
            o = kit.mesh_obj("leads", bm, lead)
            o.location, o.rotation_euler = (x, y, z), (0, 0, rot)
            out.append(o)
        return out

    def smd(points, z=0.0):
        """Rows of 0402/0603 passives as one mesh: (x, y, along_x, kind 0 resistor / 1 capacitor)."""
        tin, black, tan = simple("smd-tin", "#c9cac8", 0.3, 1.0), simple("smd-r", "#141414", 0.4), simple("smd-c", "#9a7a58", 0.5)
        bm = bmesh.new()

        def cube(p, s, mi):
            r = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(p) @ Matrix.Diagonal((*s, 1)))
            for f in {f for v in r["verts"] for f in v.link_faces}:
                f.material_index = mi

        for x, y, ax, kind in points:
            L, W = (1.0, 0.55) if ax else (0.55, 1.0)
            h = 0.36 if kind == 0 else 0.6
            cube((x, y, z + h / 2), (L * 0.62 if ax else L, W if ax else W * 0.62, h), 1 + kind)
            for s in (-1, 1):
                p = (x + s * 0.48, y, z + h / 2) if ax else (x, y + s * 0.48, z + h / 2)
                cube(p, (0.34, W, h * 0.98) if ax else (L, 0.34, h * 0.98), 0)
        return kit.mesh_obj("smd", bm, [tin, black, tan])

    # ------------------------------------------------------------ Waveshare ESP32-S3-RLCD-4.2

    def rlcd():
        """Every size from Waveshare's dimension drawing: 92.5 x 70.1 plate, 69.1 board, 84.8 x 63.6 active
        area 1.5 from the left, 14.1 deep, leaning back to 60 degrees on two slotted legs."""
        W, H, Hb = 92.5, 70.1, 69.1
        black = grain(plastic("rl-black", "#141517", 0.46), 9.0, 0.15)
        pcb = img_mat("rl-pcb", PAINT / "pcb.png", 0.36, coat=0.4)
        fr4 = simple("rl-fr4", "#b9b79a", 0.6)
        nickel, gold = metal("rl-nickel", "#c9c6bf", 0.24), metal("rl-gold", "#d9a84a", 0.26)
        steel, dark = metal("rl-steel", "#bfc1c2", 0.32), plastic("rl-dark", "#111214", 0.5)
        flex = simple("rl-flex", "#c9681a", 0.38, coat=0.25)
        objs = []
        z0 = 0.5
        zc = z0 + Hb / 2
        # LCD: a front glass whose border is printed black, on a lower glass that carries the driver chip
        cx = lambda x: x - W / 2
        lower = up(slab("rl-lower", 90.6, 67.6, 1.05, 0.35, simple("rl-lowglass", "#0c0e0e", 0.22, spec=0.18), bevel=0.08),
                   cx(0.6 + 90.6 / 2), 2.65, z0 + 0.9 + 67.6 / 2)
        upper = up(slab("rl-upper", 86.9, 67.6, 0.95, 0.35, simple("rl-upglass", "#08090a", 0.20, spec=0.18), bevel=0.10),
                   cx(0.6 + 86.9 / 2), 1.6, z0 + 0.9 + 67.6 / 2)
        m = img_mat("rl-panel", PAINT / "rlcd.png", 0.45, coat=0.10, coat_rough=0.12, spec=0.12)
        act = up(quad("rl-active", 84.8, 63.6, m), cx(1.5 + 42.4), 0.63, z0 + 2.0 + 31.8)
        objs += [lower, upper, act]
        ledge = 87.5
        objs.append(rbox("rl-driver", (1.5, 0.5, 14.5), (cx(ledge + 1.55), 1.45, zc), simple("rl-ic", "#1c1d20", 0.35, spec=0.3), bevel=0.08))
        for s in (-1, 1):
            objs.append(rbox("rl-tape", (3.5, 0.35, 5.6), (cx(ledge + 1.9), 1.5, zc + s * 30.6), dark, bevel=0.08))
        # orange tail: out of the ledge, round the board edge, to the back
        tail = [(cx(88.4), 1.38), (cx(92.0), 1.38)]
        tail += [(cx(92.0) + 1.55 * math.sin(a), 2.93 - 1.55 * math.cos(a)) for a in (math.pi * i / 16 for i in range(1, 16))]
        tail += [(cx(92.0), 4.48), (cx(86.5), 4.48)]
        bm = bmesh.new()
        rows = [[bm.verts.new((x, y, zc + s * 10.7)) for s in (-1, 1)] for x, y in tail]
        for a, b in zip(rows, rows[1:]):
            bm.faces.new((a[0], b[0], b[1], a[1]))
        t = kit.mesh_obj("rl-tail", bm, flex, smooth=True, sharp=80)
        t.modifiers.new("t", "SOLIDIFY").thickness = 0.12
        objs.append(t)
        for i in range(24):
            objs.append(rbox("rl-trace", (2.0, 0.02, 0.28), (cx(90.6), 1.30, zc - 9.9 + i * 0.86), simple("rl-trace", "#a8520f", 0.4), bevel=0))
        # board: pale laminate edge, blue mask front and back
        bd = up(slab("rl-board", W, Hb, 1.5, 1.6, fr4), 0, 4.32, zc)
        fm = up(slab("rl-mask-f", W - .05, Hb - .05, 0.06, 1.6, simple("rl-mask", "#0b3f74", 0.35, coat=0.5)), 0, 2.84, zc)
        bk = slab("rl-mask-b", W - .05, Hb - .05, 0.06, 1.6, pcb)
        bk.rotation_euler, bk.location = (math.radians(90), 0, math.radians(180)), (0, 4.31, zc)
        objs += [bd, fm, bk]
        # parts on the back, in the 7 mm gap: positions from the annotated board photo (x mirrored)
        back = 4.37

        def part(name, w, d, h, x, z, mat, bevel=0.15):
            return rbox(name, (w, d, h), (cx(x), back + d / 2, z), mat, bevel=bevel)

        usb = slab("rl-usb", 8.95, 3.25, 7.4, 1.6, steel, bevel=0.12)
        hole = slab("c", 8.25, 2.55, 6.0, 1.25, steel)
        hole.location = (0, 0, 2.2)
        cut(usb, [hole])
        tongue = rbox("rl-tongue", (6.7, 0.7, 5.2), (0, 0, 4.6), simple("rl-tonguem", "#4a4b4d", 0.5), bevel=0.1)
        throat = slab("rl-throat", 8.4, 2.7, 5.7, 1.33, simple("rl-throatm", "#0b0b0c", 0.7))
        throat.location = (0, 0, 1.2)
        for o in (usb, tongue, throat):
            # opening towards +X, wide side along Z
            bpy.context.view_layer.update()
            o.matrix_world = Matrix.Translation((cx(W - 7.0), back + 1.7, 35.8)) @ Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1))) @ o.matrix_world
        objs += [usb, tongue, throat]
        objs.append(part("rl-tf", 14.2, 1.85, 14.6, W - 8.4, 53.6, steel, 0.2))
        objs.append(part("rl-tf-card", 1.4, 0.7, 11.0, W - 0.7, 53.6, dark, 0.15))
        objs.append(part("rl-module", 18.0, 0.8, 25.5, 14.0, 47.5, simple("rl-modpcb", "#1a1c1e", 0.5), 0.1))
        objs.append(rbox("rl-can", (15.8, 2.4, 17.6), (cx(16.4), back + 2.0, 47.5), steel, bevel=0.25))
        objs.append(part("rl-spk", 9.5, 4.4, 3.4, W - 19.5, 31.5, simple("rl-jst", "#e8e2cf", 0.5), 0.2))
        objs.append(part("rl-rtc", 5.0, 4.4, 3.4, W - 30.0, 31.5, simple("rl-jst2", "#e8e2cf", 0.5), 0.2))
        objs.append(part("rl-header", 20.6, 8.6, 5.0, 45.5, 35.4, dark, 0.15))
        for x in (36.25, 46.25, 56.25):
            objs.append(rbox("rl-key", (4.6, 1.9, 2.3), (cx(x), back + 1.0, z0 + Hb - 1.4), steel, bevel=0.15))
            objs.append(rbox("rl-key-act", (2.0, 1.1, 1.2), (cx(x), back + 1.05, z0 + Hb + 0.25), simple("rl-act", "#5c5e60", 0.5), bevel=0.2))
        for x, z in ((W - 13.5, z0 + Hb - 2.0), (13.0, z0 + Hb - 2.0)):
            objs.append(part("rl-mic", 3.6, 1.0, 2.6, x, z, gold, 0.15))
        # battery holder with a cell: runs through the plate's window
        hz = 15.2
        objs.append(rbox("rl-holder", (78.0, 4.6, 21.0), (0, back + 2.4, hz), dark, bevel=0.5))
        for s in (-1, 1):
            objs.append(rbox("rl-holder-wall", (72.0, 13.5, 2.0), (0, back + 7.0, hz + s * 9.4), dark, bevel=0.6))
            objs.append(rbox("rl-holder-end", (3.0, 12.0, 20.5), (s * 37.6, back + 6.2, hz), dark, bevel=0.6))
            objs.append(rbox("rl-contact", (0.7, 11.0, 8.0), (s * 35.2, back + 7.0, hz), gold, bevel=0.2))
            objs.append(rbox("rl-contact-foot", (6.0, 0.7, 7.0), (s * 41.6, back + 0.5, hz), gold, bevel=0.2))
        objs.append(cyl("rl-cell", 9.1, 65.0, (0, back + 11.2, hz), simple("rl-wrap", "#9fa6ad", 0.35, coat=0.4), rot=(0, math.radians(90), 0), bevel=0.6))
        # standoffs and the back plate
        for x in (3.5, 89.0):
            for z in (4.5, 66.6):
                objs.append(cyl("rl-post", 2.45, 7.0, (cx(x), 4.35 + 3.5, z), nickel, rot=(math.radians(90), 0, 0), seg=64, bevel=0.18))
        plate = slab("rl-plate", W, H, 2.75, 2.6, black, bevel=0.35)
        win = slab("c", 80.5, 22.8, 12, 2.0, black)
        win.location = (0, hz - H / 2, -4)
        cuts = [win]
        for i in range(4):
            s = slab("c", 16.5, 1.6, 12, 0.8, black)
            s.location = (0, 56.5 - i * 3.1 - H / 2, -4)
            cuts.append(s)
        cut(plate, cuts)
        up(plate, 0, 14.1, H / 2)
        objs.append(plate)
        # lean the panel back 30 degrees about the plate's rear bottom edge
        move(objs, Matrix.Rotation(math.radians(-30), 4, "X") @ Matrix.Translation((0, -14.1, 0)))
        # legs, traced from the side-view drawing (already in the leaning position)
        L = [(28.0, 49.6), (31.4, 51.2), (33.2, 50.4), (59.6, 3.9), (59.2, 1.9), (57.4, 0.4), (42.4, 0.2), (40.2, 1.4), (24.4, 28.6),
             (21.4, 31.6), (18.4, 32.8)]
        slot = [(19.6, 34.6), (23.0, 32.2), (27.6, 28.2), (36.4, 14.6), (36.2, 16.6), (28.8, 29.4), (25.6, 33.4), (21.2, 36.2)]
        for s in (-1, 1):
            leg = kit.extrude_outline("rl-leg", L, 3.0, black)
            c = kit.extrude_outline("c", slot, 12.0, black)
            c.location = (0, 0, -4)
            cut(leg, [c])
            kit.bevel_mod(leg, 0.3, 40, 2)
            leg.matrix_world = Matrix.Translation((s * 38.6 - 1.5, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
            objs.append(leg)
        return finish(objs)

    # ------------------------------------------------------------ Apple Watch Ultra 2

    def watch():
        """49 x 44 x 14.4 mm titanium case on a looped wave band, posed standing on the band."""
        ti = metal("aw-titanium", "#aaa39a", 0.36, blast=0.10)
        ti2 = metal("aw-titanium-bright", "#b6aea3", 0.26)
        rub = plastic("aw-band", "#1d2023", 0.62, var=0.04)
        orange = simple("aw-orange", "#e8641e", 0.45)
        objs = []
        # case, lofted front (z = 0) to back along +Y once stood up; section = (w, h, r, depth)
        case = loft("aw-case", [(39.2, 44.2, 11.4, 0.55), (39.2, 44.2, 11.4, 0.0), (40.6, 45.6, 12.0, -0.12), (42.4, 47.4, 12.8, -0.9), (43.5, 48.5, 13.2, -2.2),
                                (44.0, 49.0, 13.3, -4.2), (44.0, 49.0, 13.3, -7.6), (43.4, 48.4, 13.1, -9.4), (41.4, 46.4, 12.4, -11.0),
                                (38.0, 43.0, 11.2, -11.9), (30.0, 34.0, 10.0, -12.3)], ti, seg=20, n=2.25, cap=(False, True), sharp=60)
        case = up(case, 0, 0, 0)
        objs.append(case)
        crystal = loft("aw-crystal", [(39.2, 44.2, 11.4, -0.9), (39.2, 44.2, 11.4, 0.28), (38.9, 43.9, 11.3, 0.46), (38.2, 43.2, 11.0, 0.55)],
                       glass_black("aw-crystal", 0.03), seg=20, n=2.25)
        objs.append(up(crystal, 0, 0, 0))
        scr = loft("aw-face", [(35.6, 43.6 * 0.94, 9.8, 0.0)], None, seg=20, cap=(False, True)) if False else None
        face = slab("aw-face", 35.4, 41.0, 0.02, 9.4, screen_mat("aw-screen", PAINT / "face.png", 4.0, smudge=0.05), seg=20)
        objs.append(up(face, 0, -0.56, 0))
        # crown guard: a shoulder that grows out of the right side round crown and button
        guard = loft("aw-guard", [(10.5, 33.0, 3.6, 0.0), (10.5, 33.0, 3.6, 1.5), (9.9, 32.0, 3.4, 2.35), (8.6, 30.2, 3.0, 2.8)], ti, seg=12, cap=(True, True), sharp=60)
        guard.matrix_world = Matrix.Translation((21.0, 6.6, 0.8)) @ Matrix(((0, 0, 1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        scoop = cyl("c", 6.0, 6, (24.3, 6.6, 7.6), ti, rot=(0, math.radians(90), 0))
        cut(guard, [scoop])
        objs.append(guard)

        def side(r, d, x, z, mat, **k):
            return cyl("aw-crown", r, d, (x, 6.6, z), mat, rot=(0, math.radians(90), 0), **k)

        # knurled crown: a gear outline, then a smooth cap with the orange ring
        n = 44
        out = []
        for i in range(n * 4):
            a = 2 * math.pi * i / (n * 4)
            r = 4.75 if i % 4 in (0, 1) else 4.35
            out.append((r * math.cos(a), r * math.sin(a)))
        crown = kit.extrude_outline("aw-knurl", out, 3.3, ti2, bevel=0.10)
        crown.matrix_world = Matrix.Translation((22.6, 6.6, 7.6)) @ Matrix.Rotation(math.radians(90), 4, "Y")
        objs.append(crown)
        objs += [side(4.1, 0.7, 26.1, 7.6, ti2, bevel=0.22), side(3.45, 0.7, 26.22, 7.6, orange, bevel=0.05), side(2.95, 0.7, 26.3, 7.6, ti2, bevel=0.10)]
        btn = loft("aw-button", [(4.5, 11.8, 2.25, 0.0), (4.5, 11.8, 2.25, 0.55), (4.1, 11.4, 2.05, 0.8)], ti2, seg=12)
        gap = loft("aw-gap", [(5.0, 12.3, 2.5, 0.0), (5.0, 12.3, 2.5, 0.05)], simple("aw-dark", "#0c0c0c", 0.6), seg=12)
        for o, x in ((btn, 23.62), (gap, 23.80)):
            o.matrix_world = Matrix.Translation((x, 6.6, -7.6)) @ Matrix(((0, 0, 1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
            objs.append(o)
        objs.append(side(0.42, 0.1, 23.83, 1.3, simple("aw-hole", "#050505", 0.8)))
        act = loft("aw-action", [(4.2, 13.5, 2.1, 0.0), (4.2, 13.5, 2.1, 0.9), (3.6, 12.9, 1.8, 1.2)], orange, seg=12)
        act.matrix_world = Matrix.Translation((-21.4, 6.6, 0)) @ Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        objs.append(act)
        # sensor dome on the back, seen through the loop
        objs.append(cyl("aw-dome", 14.5, 1.8, (0, 12.9, 0), glass_black("aw-dome", 0.03), rot=(math.radians(-90), 0, 0), r2=12.5, bevel=0.3))

        # ---- band: a centre line in the side plane, leaving the case top, round the back, in at the case bottom
        def catmull(P, per=40):
            out = []
            for i in range(1, len(P) - 2):
                p0, p1, p2, p3 = P[i - 1:i + 3]
                for k in range(per):
                    t = k / per
                    out.append(tuple(0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                            + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in range(2)))
            return out

        def resample(P, step):
            out, acc = [P[0]], 0.0
            for a, b in zip(P, P[1:]):
                d = math.dist(a, b)
                while acc + d >= step:
                    t = (step - acc) / d
                    a = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                    out.append(a)
                    d, acc = math.dist(a, b), 0.0
                acc += d
            return out

        def strap(name, ctrl, width, pitch, off=0.0, thick=1.75, wave=0.75, holes=True, slots=(), endtaper=True):
            c = resample(catmull(ctrl), pitch / 12)
            m = len(c)
            outer, inner, peaks = [], [], []
            for i, (y, z) in enumerate(c):
                a, b = c[max(0, i - 1)], c[min(m - 1, i + 1)]
                ty, tz = b[0] - a[0], b[1] - a[1]
                L = math.hypot(ty, tz)
                ny, nz = tz / L, -ty / L
                w = math.cos(2 * math.pi * i / 12)
                fade = min(1, i / 8) if endtaper else 1
                outer.append((y - ny * (thick + wave * w * fade) - ny * off, z - nz * (thick + wave * w * fade) - nz * off))
                inner.append((y + ny * (thick * .8 + wave * .55 * w * fade) - ny * off, z + nz * (thick * .8 + wave * .55 * w * fade) - nz * off))
                if i % 12 == 0 and 10 < i < m - 4:
                    peaks.append((y - ny * (.1 * thick + off), z - nz * (.1 * thick + off), math.atan2(tz, ty)))
            o = kit.extrude_outline(name, outer + inner[::-1], width, rub, bevel=0.45)
            o.matrix_world = Matrix.Translation((-width / 2, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
            cs = []
            if holes:
                for y, z, a in peaks:
                    h = cyl("c", 1.25, width + 4, (0, y, z), rub, seg=24, rot=(0, math.radians(90), 0))
                    cs.append(h)
            for k in slots:
                y, z = c[int(len(c) * k)]
                a, b = c[int(len(c) * k) - 1], c[int(len(c) * k) + 1]
                ang = math.atan2(b[1] - a[1], b[0] - a[0])
                cs.append(rbox("c", (5.6, 2.4, 12), (0, y, z), rub, bevel=0.6, rot=(ang, 0, 0)))
            if cs:
                cut(o, cs)
            return o

        top = [(6.0, 21.0), (6.9, 23.4), (13.8, 27.6), (25, 30.6), (38, 28.6), (48.5, 20), (53, 8), (53.6, -3), (53.4, -10)]
        bot = [(6.0, -21.0), (6.9, -23.4), (13.2, -28.4), (24, -32.2), (38, -30.6), (48, -22.5), (52.0, -11), (51.4, 2), (47.4, 14), (41.5, 21.5), (38, 24)]
        objs.append(strap("aw-strap-low", bot, 25.0, 5.3, off=-1.8, slots=(.50, .565, .63, .695, .76)))
        objs.append(strap("aw-strap-top", top, 25.0, 5.3, off=1.9))
        # titanium loop and hook where the straps overlap
        def ring(y, z, ang, w, d, r=1.05):
            pts = []
            for cx_, cy_, a0 in ((w / 2 - d / 2, 0, -90), (-w / 2 + d / 2, 0, 90)):
                for i in range(13):
                    a = math.radians(a0 + 180 * i / 12)
                    pts.append((cx_ + d / 2 * math.cos(a), d / 2 * math.sin(a)))
            c = bpy.data.curves.new("aw-ring", "CURVE")
            c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", r, 5
            s = c.splines.new("POLY")
            s.points.add(len(pts) - 1)
            for q, (x, yy) in zip(s.points, pts):
                q.co = (x, yy, 0, 1)
            s.use_cyclic_u = True
            c.materials.append(ti2.mat)
            o = kit.link(bpy.data.objects.new("aw-ring", c))
            o.location, o.rotation_euler = (0, y, z), (ang, 0, 0)
            to_mesh(o)
            o.data.shade_smooth()
            return o

        objs.append(ring(52.6, -10.5, math.radians(0), 31.0, 10.4))
        objs.append(ring(44.5, 24.5, math.radians(50), 30.5, 11.6))
        return finish(objs)

    # ------------------------------------------------------------ Ulanzi TC002

    def tc002():
        """205 x 33 x 85 mm with the knob, on its 197 x 31 x 10 clear dock (maker's sizes)."""
        W, D, H = 205.0, 33.0, 72.0
        cream = grain(plastic("tc-shell", "#e9e5dc", 0.5, var=0.04), 4.0, 0.12)
        orange = plastic("tc-knob", "#ee5a1a", 0.46)
        dark = plastic("tc-bar", "#2b2b2e", 0.5)
        hole = simple("tc-hole", "#1a1a1a", 0.7)
        objs = []
        z0 = 10.4
        body = slab("tc-body", W, H, D, 3.2, cream, seg=10, bevel=1.1)
        cs = []
        rec = slab("c", W - 4.4, H - 4.4, 5, 2.0, cream)
        rec.location = (0, 0, D - 1.4)
        cs.append(rec)
        for s in (-1, 1):   # ten vertical flutes on each end
            for i in range(10):
                cs.append(rbox("c", (2.0, H + 4, 1.15), (s * W / 2, 0, 3.6 + i * (D - 7.2) / 9), cream, bevel=0))
        cut(body, cs)
        objs.append(up(body, 0, D / 2, z0 + H / 2))
        lens = slab("tc-lens", W - 5.0, H - 5.0, 1.2, 1.8, glass_black("tc-lens", 0.04), bevel=0.2)
        objs.append(up(lens, 0, -D / 2 + 1.5, z0 + H / 2))
        pw = W - 7.0
        led = quad("tc-screen", pw, pw * 814 / 2380, screen_mat("tc-screen", PAINT / "matrix.png", 4.0, smudge=0.04))
        objs.append(up(led, 0, -D / 2 + 0.27, z0 + H / 2))
        # left end: slider, status pills, USB-C
        x = -W / 2
        objs.append(rbox("tc-slot", (0.6, 5.2, 11.5), (x + 0.1, 1, z0 + 55), hole, bevel=0.25))
        objs.append(rbox("tc-slider", (4.4, 4.2, 6.0), (x - 0.6, 1, z0 + 57), orange, bevel=1.2))
        for z, h, w in ((44, 3.0, 1.8), (36, 4.4, 1.8), (13, 1.6, 1.6)):
            objs.append(rbox("tc-pill", (0.5, w, h), (x + 0.05, 1, z0 + z), hole, bevel=0.24))
        usb = slab("tc-usb", 3.4, 9.2, 0.7, 1.7, simple("tc-usbs", "#808284", 0.35, 1.0), bevel=0.1)
        usbh = slab("tc-usbh", 2.5, 8.3, 0.75, 1.25, hole)
        for o in (usb, usbh):
            o.rotation_euler, o.location = (math.radians(90), 0, math.radians(-90)), (x + 0.35, 1, z0 + 24)
            objs.append(o)
        # top: knurled knob, floating key bar, mic holes
        zt = z0 + H
        objs.append(cyl("tc-neck", 9.5, 2.0, (-69, 0, zt + 0.6), hole))
        n, out = 60, []
        for i in range(n * 4):
            a = 2 * math.pi * i / (n * 4)
            r = 13.7 if i % 4 in (0, 1) else 13.3
            out.append((r * math.cos(a), r * math.sin(a)))
        knob = kit.extrude_outline("tc-knob", out, 9.8, orange, bevel=0.25)
        knob.location = (-69, 0, zt + 1.8)
        objs.append(knob)
        objs.append(cyl("tc-knob-cap", 13.05, 1.2, (-69, 0, zt + 11.8), orange, bevel=0.6))
        objs.append(slab("tc-bar-neck", 108, 13, 2.2, 6.4, hole))
        objs[-1].location = (20, 0, zt - 0.2)
        bar = slab("tc-bar", 121, 21, 4.6, 10.4, dark, seg=20, bevel=0.9)
        bar.location = (20, 0, zt + 1.6)
        objs.append(bar)
        mark = simple("tc-mark", "#8c8c8e", 0.5)
        for s in (-1, 1):
            objs.append(rbox("tc-minus", (4.6, 0.7, 0.12), (20 + s * 51, 0, zt + 6.24), mark, bevel=0))
        objs.append(rbox("tc-plus", (0.7, 4.6, 0.12), (20 + 51, 0, zt + 6.24), mark, bevel=0))
        for i in range(5):
            objs.append(cyl("tc-mic", 0.75, 0.3, (88 + i * 2.7 - 2, 0, zt), hole, seg=24))
        # clear dock with its board, magnets and pogo pins
        ac = clear("tc-dock", "#f4f7f7", 0.05)
        dock = slab("tc-dock", 197, 31, 9.6, 3.0, ac, bevel=0.8)
        inner = slab("c", 190, 24, 6.4, 2.0, ac)
        inner.location = (0, 0, -0.6)
        cut(dock, [inner])
        objs.append(dock)
        gold, steel = metal("tc-gold", "#d9a84a", 0.25), metal("tc-steel", "#c4c5c6", 0.25)
        objs.append(rbox("tc-dockpcb", (42, 15, 1.2), (0, 2, 4.6), simple("tc-dpcb", "#e4e4e0", 0.5), bevel=0.2))
        for i in range(5):
            objs.append(cyl("tc-pogo", 0.9, 4.0, (-6 + i * 3, 0, 7.6), gold, seg=24))
        for s in (-1, 1):
            objs.append(cyl("tc-magnet", 4.4, 2.0, (s * 48, 0, 4.6), steel))
            objs.append(cyl("tc-post", 2.2, 6.0, (s * 84, 0, 3.2), ac))
        return finish(objs, 0.40)

    # ------------------------------------------------------------ Colorlight 5A-75B with a panel

    def colorlight():
        """Receiver card from the maker's mechanical drawing (143.64 x 91.69) and board photo, lying in front of
        a 64 x 32 P3 panel (192 x 96)."""
        objs = []
        k = 143.64 / 827.0
        X = lambda px_: (px_ - 229) * k - 71.82
        Y = lambda py: 45.845 - (py - 141) * k
        pcb = img_mat("cl-pcb", PAINT / "pcb.png", 0.46, coat=0.12, spec=0.35)
        fr4 = simple("cl-fr4", "#5f7f58", 0.6)
        black = plastic("cl-black", "#121314", 0.42)
        chipm = simple("cl-chip", "#1b1c1e", 0.42)
        tin, gold = metal("cl-tin", "#c9cac8", 0.28), metal("cl-gold", "#d8b05a", 0.26)
        ivory = plastic("cl-ivory", "#e4ddc6", 0.5)
        board = slab("cl-board", 143.64, 91.69, 1.55, 4.0, fr4, bevel=0.1)
        face = slab("cl-face", 143.5, 91.55, 0.06, 4.0, pcb)
        face.location = (0, 0, 1.53)
        holes = []
        for px_, py in ((255, 170), (255, 638), (1033, 229), (1033, 576)):
            holes.append(cyl("c", 2.1, 8, (X(px_), Y(py), 1), fr4, seg=40))
        cut(board, [h for h in holes])
        holes = [cyl("c", 2.1, 8, (X(px_), Y(py), 1), fr4, seg=40) for px_, py in ((255, 170), (255, 638), (1033, 229), (1033, 576))]
        cut(face, holes)
        objs += [board, face]
        T = 1.6
        # eight shrouded 2x8 headers at 25 degrees
        for row, py, rot in ((0, 206, 25), (1, 601, -25)):
            for i in range(4):
                cx_, cy_ = X(488 + 156.4 * i), Y(py)
                sh = slab("cl-shroud", 28.4, 8.9, 9.0, 0.35, black, seg=4, bevel=0.12)
                hol = slab("c", 26.4, 6.7, 10, 0.2, black, seg=3)
                hol.location = (0, 0, 1.6)
                key = rbox("c", (4.4, 4.0, 12), (0, 4.4 if row else 4.4, 7.6), black, bevel=0)
                key.location.y = -4.4 if row else 4.4
                cut(sh, [hol, key])
                M = Matrix.Translation((cx_, cy_, T)) @ Matrix.Rotation(math.radians(rot), 4, "Z")
                bm = bmesh.new()
                for a in range(8):
                    for b in (-1, 1):
                        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(((a - 3.5) * 2.54, b * 1.27, 4.6)) @ Matrix.Diagonal((0.64, 0.64, 7.0, 1)))
                pins = kit.mesh_obj("cl-pins", bm, gold)
                bpy.context.view_layer.update()
                for o in (sh, pins):
                    o.matrix_world = M @ o.matrix_world
                    objs.append(o)
        # twin RJ45 shell overhanging the left edge
        rj = rbox("cl-rj45", (15.9, 32.2, 13.4), (X(265), Y(411), T + 6.7), metal("cl-can", "#cfcac0", 0.27), bevel=0.35)
        cs = [rbox("c", (9.0, 11.8, 8.4), (X(219), Y(411) + s * 7.7, T + 7.4), black, bevel=0) for s in (-1, 1)]
        cs += [rbox("c", (9.0, 4.4, 3.0), (X(219), Y(411) + s * 7.7, T + 2.6), black, bevel=0) for s in (-1, 1)]
        cut(rj, cs)
        objs.append(rj)
        objs.append(rbox("cl-rj-in", (9.0, 27.6, 11.4), (X(265) + 1.0, Y(411), T + 6.7), black, bevel=0.1))
        # screw terminal
        tx, ty = X(273), Y(248)
        base = rbox("cl-term", (15.0, 20.4, 6.4), (tx, ty, T + 3.2), black, bevel=0.5)
        objs.append(base)
        for y in (-9.6, 0, 9.6):
            objs.append(rbox("cl-fin", (15.0, 1.7, 13.0), (tx, ty + y, T + 6.5), black, bevel=0.5))
        for y in (-4.8, 4.8):
            objs.append(rbox("cl-plate", (8.6, 6.8, 0.9), (tx - .6, ty + y, T + 6.8), tin, bevel=0.15))
            hd = cyl("cl-screw", 3.0, 2.0, (tx - .6, ty + y, T + 8.2), tin, seg=48, bevel=0.35)
            cut(hd, [rbox("c", (5.0, 0.7, 1.6), (tx - .6, ty + y, T + 9.4), tin, bevel=0, rot=(0, 0, .5)), rbox("c", (0.7, 5.0, 1.6), (tx - .6, ty + y, T + 9.4), tin, bevel=0, rot=(0, 0, .5))])
            objs.append(hd)
        # power wafer, light/button wafer, tact switch, bulk capacitor
        for (x0, y0, w, n, p) in ((X(367), Y(184), 15.8, 4, 3.96), (X(374), Y(638), 12.5, 5, 2.0)):
            sh = rbox("cl-wafer", (w, 7.6 if n == 4 else 5.0, 8.4 if n == 4 else 5.6), (x0, y0, T + (4.2 if n == 4 else 2.8)), ivory, bevel=0.25)
            ch = rbox("c", (w - 1.8, 5.4 if n == 4 else 3.4, 10), (x0, y0 - (.2), T + 6.8), ivory, bevel=0)
            cut(sh, [ch])
            objs.append(sh)
            for i in range(n):
                objs.append(rbox("cl-wpin", (0.9 if n == 4 else .55, 0.9 if n == 4 else .55, 6.0 if n == 4 else 4), (x0 + (i - (n - 1) / 2) * p, y0, T + (4.0 if n == 4 else 2.8)), tin, bevel=0.1))
        sx, sy = X(304), Y(628)
        objs += [rbox("cl-tact", (6.4, 6.4, 3.2), (sx, sy, T + 1.7), tin, bevel=0.3), cyl("cl-tact-b", 1.75, 2.4, (sx, sy, T + 4.2), black, bevel=0.2)]
        # debug header pads J25 (unpopulated): 2 x 10
        bm = bmesh.new()
        for a in range(10):
            for b in (-1, 1):
                bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.85, radius2=0.85, depth=0.08,
                                      matrix=Matrix.Translation((X(361) + b * 1.27, Y(411) + (a - 4.5) * 2.54, T + 0.05)))
        objs.append(kit.mesh_obj("cl-j25", bm, tin))
        # integrated circuits, from the photo: photo px (90..735, 190..604) -> mm
        fx = lambda a: (a - 90) / 645 * 143.64 - 71.82
        fy = lambda b: 45.845 - (b - 190) / 414 * 91.69
        for (a, b, w, h, t, n, side) in ((252, 357, 13.0, 16.0, 5.4, 12, "x"), (252, 441, 13.0, 16.0, 5.4, 12, "x"), (529, 391, 22.0, 10.2, 1.1, 27, "y"),
                                         (344, 344, 7, 7, 0.9, 12, "y"), (345, 439, 7, 7, 0.9, 12, "y"), (344, 391, 5.2, 5.2, 1.5, 4, "x"),
                                         (308, 352, 3, 3, 1.1, 3, "y"), (309, 499, 3, 3, 1.1, 3, "y"), (614, 372, 3, 3, 1.1, 3, "y"), (614, 411, 3, 3, 1.1, 3, "y")):
            objs += chip(fx(a), fy(b), w, h, t, chipm, n, side, lead=tin, z=T)
        for a, b in ((412, 306), (453, 306), (488, 324), (530, 306), (572, 306), (667, 306), (412, 482), (453, 482), (495, 462), (533, 482), (579, 482), (671, 482)):
            objs += chip(fx(a), fy(b), 6.5, 4.4, 1.0, chipm, 10, "y", lead=tin, z=T)
        for a, b in ((636, 372), (636, 411), (334, 501)):
            objs.append(rbox("cl-ind", (4.2, 4.2, 2.2), (fx(a), fy(b), T + 1.1), simple("cl-ferrite", "#4a4b4d", 0.55), bevel=0.6))
        objs.append(rbox("cl-fpga", (17.0, 17.0, 1.6), (fx(428), fy(396), T + 0.9), chipm, bevel=0.2))
        st = quad("cl-sticker", 15.4, 15.4, img_mat("cl-label", PAINT / "sticker.png", 0.4))
        st.location = (fx(428), fy(396), T + 1.73)
        objs.append(st)
        objs.append(rbox("cl-xtal", (3.4, 2.6, 0.9), (fx(303), fy(397), T + .5), tin, bevel=0.2))
        cap = cyl("cl-cap", 4.6, 10.0, (X(384) - 21, Y(170) + 0.6, T + 5.2), simple("cl-capwrap", "#17181c", 0.3, coat=0.5), bevel=0.5)
        cap.location = (X(300), Y(163), T + 5.2)
        objs += [cap, cyl("cl-captop", 3.9, 0.2, (X(300), Y(163), T + 10.25), tin)]
        # passives in tidy rows beside the buffers and regulators
        pts = []
        for a, b in ((412, 306), (453, 306), (530, 306), (572, 306), (667, 306), (412, 482), (453, 482), (533, 482), (579, 482), (671, 482)):
            s = 1 if b < 400 else -1
            for i in range(8):
                pts.append((fx(a) + (i - 3.5) * 0.95, fy(b) + s * 4.6, 0, 0))
        import random
        rnd = random.Random(3)
        for a0, a1, b, n in ((590, 660, 360, 5), (590, 660, 424, 5), (478, 580, 356, 7), (478, 580, 428, 7), (296, 312, 380, 2), (296, 312, 415, 3), (326, 372, 366, 4),
                             (326, 372, 416, 4), (372, 392, 340, 2), (270, 296, 494, 3), (150, 205, 560, 5), (170, 200, 238, 4), (170, 200, 262, 4), (170, 200, 286, 4)):
            for i in range(n):
                pts.append((fx(a0 + (a1 - a0) * i / max(1, n - 1)), fy(b) + rnd.choice([0, 0, .6]), rnd.random() < .5, rnd.randint(0, 1)))
        objs.append(smd(pts, T))
        for x, c in ((184, "#d94c3c"), (196, "#5cd06a")):
            objs.append(rbox("cl-led", (1.6, 0.9, 0.7), (fx(x), fy(545), T + .35), simple("cl-led" + c, c, 0.3), bevel=0.1))
        for px_, py in ((255, 170), (255, 638), (1033, 229), (1033, 576)):   # short spacers under the card
            objs.append(cyl("cl-foot", 3.0, 6.0, (X(px_), Y(py), -3.0), tin, seg=6, bevel=0.1))
        move(objs, Matrix.Translation((0, 0, 6.0)))
        # ---- the panel, standing behind
        px0, pz, py0 = 6.0, 48.0 + 1.0, 74.0
        shell = plastic("cl-panel", "#17181a", 0.6)
        p = [up(slab("cl-mod", 192, 96, 4.0, 0.4, shell, bevel=0.2), px0, py0, pz)]
        scr = quad("cl-screen", 192, 96, screen_mat("cl-led-screen", PAINT / "led.png", 4.0, smudge=0.0))
        p.append(up(scr, px0, py0 - 4.02, pz))
        for z in (0, 32):   # louvres that shade each LED row
            pass
        bm = bmesh.new()
        for j in range(33):
            bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((px0, py0 - 4.35, pz - 48 + j * 3)) @ Matrix.Diagonal((192, 0.7, 0.42, 1)))
        for i in range(65):
            bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((px0 - 96 + i * 3, py0 - 4.2, pz)) @ Matrix.Diagonal((0.36, 0.36, 96, 1)))
        p.append(kit.mesh_obj("cl-mask", bm, plastic("cl-maskm", "#0e0f10", 0.7)))
        p.append(rbox("cl-pframe", (188, 9.0, 92), (px0, py0 + 4.5, pz), shell, bevel=1.0))
        for s in (-1, 1):
            p.append(rbox("cl-stand", (14, 46, 3), (px0 + s * 70, py0 + 3, 1.5), black, bevel=0.6))
        objs += p
        # grey ribbon from J1 over the card's rear edge and up behind the panel
        jx, jy = X(488 + 156.4 * 3), Y(206)
        a = math.radians(25)
        path = [(jx, jy, 18.5, a), (jx, jy + 1, 24, a), (jx + 3, jy + 9, 31, a * .8), (jx + 14, jy + 22, 30, a * .3), (jx + 28, jy + 34, 24, 0), (jx + 36, jy + 48, 24, 0), (jx + 34, jy + 62, 34, 0), (jx + 26, jy + 66, 44, 0)]
        plug = rbox("cl-plug", (25.6, 6.0, 9.0), (jx, jy, 6 + T + 8.6), black, bevel=0.4, rot=(0, 0, a))
        lock = rbox("cl-plug2", (25.6, 6.6, 3.0), (jx, jy, 6 + T + 14.4), black, bevel=0.4, rot=(0, 0, a))
        bm = bmesh.new()
        n = 16 * 6
        dense = []
        for i in range(len(path) - 1):
            p0, p1, p2, p3 = path[max(0, i - 1)], path[i], path[i + 1], path[min(len(path) - 1, i + 2)]
            for q in range(10):
                t = q / 10
                dense.append(tuple(0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                          + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in range(4)))
        rows = []
        for i, (x, y, z, r) in enumerate(dense):
            q0, q1 = dense[max(0, i - 1)], dense[min(len(dense) - 1, i + 1)]
            tan = V(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]).normalized()
            w = V(math.cos(r), math.sin(r), 0)
            w = (w - tan * w.dot(tan)).normalized()
            nrm = w.cross(tan)
            row = []
            for u in range(n + 1):
                b = abs(math.sin(math.pi * u / 6)) * 0.42
                row.append(bm.verts.new(V(x, y, z) + w * ((u / n - .5) * 20.3) + nrm * b))
            rows.append(row)
        for r0, r1 in zip(rows, rows[1:]):
            for u in range(n):
                f = bm.faces.new((r0[u], r0[u + 1], r1[u + 1], r1[u]))
                f.material_index = 1 if u < 6 else 0
        rib = kit.mesh_obj("cl-ribbon", bm, [plastic("cl-rib", "#9a9da0", 0.5), plastic("cl-rib1", "#b0302a", 0.5)], smooth=True, sharp=70)
        rib.modifiers.new("t", "SOLIDIFY").thickness = 0.5
        objs += [plug, lock, rib]
        return finish(objs, 0.42)

    # ------------------------------------------------------------ Lenovo Smart Clock 2

    def cloth_mat(name, col, hgt, tile):
        m = Mat(name)
        vec = kit.coord(m, "Object", 1.0 / tile)

        def tex(p, cs):
            t = m.node("ShaderNodeTexImage")
            t.image, t.projection, t.projection_blend = kit.image(p, cs), "BOX", 0.12
            m.link(vec, t.inputs["Vector"])
            return t.outputs["Color"]

        m.link(tex(col, "sRGB"), m.bsdf.inputs["Base Color"])
        b = kit.bump(m, tex(hgt, "Non-Color"), 0.55, 0.00025)
        m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        m.set(Roughness=0.9, Sheen_Weight=0.25, Sheen_Roughness=0.5, Specular_IOR_Level=0.2)
        return m

    def smartclock():
        """113.5 x 93.3 x 71.3 mm wedge in heather cloth with a 4 inch 800 x 480 touch screen."""
        cloth = cloth_mat("lc-cloth", PAINT / "cloth.png", PAINT / "cloth-h.png", 30.0)
        W, D, H = 113.5, 71.3, 93.3
        prof = [(-D / 2 + 1.0, 0.0), (-D / 2 + 1.6, 20.0), (-9.5, H), (13.0, H), (D / 2, 0.0)]   # y, z of the side view

        def level(z, side=0.0, front=0.0, back=0.0):
            """Horizontal section of the wedge at height z, pulled in from each side."""
            yf = prof[0][0] + 0.6 * z / 20 if z < 20 else prof[1][0] + (prof[2][0] - prof[1][0]) * (z - 20) / (H - 20)
            yb = D / 2 + (13.0 - D / 2) * z / H
            w = W * (1 - 0.045 * z / H) - 2 * side
            yf, yb = yf + front, yb - back
            return (w, yb - yf, (max(3.0, 13.0 - back * .5), max(2.5, 6.5 - front * .5)), z, 0, (yf + yb) / 2)

        secs = [level(0, 1.6, 1.6, 1.6), level(0.5, 0.6, 0.6, 0.6), level(1.8)]
        secs += [level(z) for z in (8, 14, 17, 18.5, 20, 21.5, 24, 34, 46, 58, 70, H - 13)]
        for i in range(1, 13):
            a = math.radians(i * 7.4)
            c = 1 - math.cos(a)
            secs.append(level(H - 13 + 13 * math.sin(a), 13 * c, 3.4 * c, 9 * c))
        o = loft("lc-body", secs, cloth, seg=14, sharp=50)
        o.modifiers.new("wn", "WEIGHTED_NORMAL")
        objs = [o]
        # the leaning front: glass sits proud of the cloth by half a millimetre
        y0, z0, y1, z1 = prof[1][0], prof[1][1], prof[2][0], prof[2][1]
        lean = math.atan2(y1 - y0, z1 - z0)
        Lf = math.hypot(y1 - y0, z1 - z0)
        M = Matrix.Translation((0, y0, z0)) @ Matrix.Rotation(-lean, 4, "X") @ Matrix.Rotation(math.radians(90), 4, "X")
        gw, gh = 103.0, 67.5
        gy = Lf - 4.0 - gh / 2
        ring = slab("lc-ring", gw + 1.6, gh + 1.6, 1.4, 11.2, plastic("lc-ringm", "#2c2d2f", 0.5), seg=20, bevel=0.3)
        ring.location = (0, gy, -0.9)
        glass = slab("lc-glass", gw, gh, 1.3, 10.4, glass_black("lc-glass", 0.05), seg=20, bevel=0.4)
        glass.location = (0, gy, -0.35)
        scr = quad("lc-screen", 86.4, 51.8, screen_mat("lc-screen", PAINT / "clock.png", 4.0, smudge=0.05))
        scr.location = (0, gy - 0.6, 0.97)
        cam = cyl("lc-sensor", 1.0, 0.05, (-38, gy + 29.3, 0.97), simple("lc-sens", "#1a1c22", 0.2), seg=32)
        f = [ring, glass, scr, cam]
        move(f, M)
        objs += f
        # plain woven tag where the maker's name sits
        objs.append(rbox("lc-tag", (17.0, 0.7, 7.2), (-32, prof[0][0] + 0.12, 10.0), simple("lc-tagm", "#55575a", 0.7), bevel=0.25, rot=(-0.03, 0, 0)))
        # volume marks on top, base ring, white DC lead
        grey = plastic("lc-mark", "#8e9092", 0.5)
        for s in (-1, 1):
            objs.append(rbox("lc-minus", (7.0, 1.3, 0.5), (s * 33, 2.0, H + 0.02), grey, bevel=0.2))
        objs.append(rbox("lc-plus", (1.3, 7.0, 0.5), (33, 2.0, H + 0.02), grey, bevel=0.2))
        objs.append(rbox("lc-base", (106, 64, 1.8), (0, 0.4, -0.7), plastic("lc-basem", "#5a5b5d", 0.7), bevel=0.6))
        wht = plastic("lc-white", "#e6e6e3", 0.4)
        lead = to_mesh(tube("lc-lead", [(-26, 37, 9.5), (-26, 50, 9.0), (-34, 62, 3.0), (-56, 74, 0.6), (-100, 72, 0.6), (-190, 96, 0.6)], 1.7, wht))
        return finish(objs, 0.72, extra=[lead])

    # ------------------------------------------------------------ 10.1 inch photo frames

    def photo_frame(art, portrait, tag):
        """264 x 180 x 25 mm: thin black outer frame, bevelled white mat, 217 x 136 panel, screw-in rod foot."""
        W, H = (180.0, 264.0) if portrait else (264.0, 180.0)
        aw, ah = (135.4, 216.6) if portrait else (216.6, 135.4)
        black = grain(plastic(tag + "-black", "#141414", 0.5), 3.0, 0.2)
        white = plastic(tag + "-mat", "#e9e8e4", 0.5, var=0.03)
        objs = []
        fr = slab(tag + "-frame", W, H, 21.0, 1.6, black, seg=6, bevel=0.6)
        hole = slab("c", W - 9.0, H - 9.0, 30, 0.8, black, seg=4)
        hole.location = (0, 0, 2.0)
        cut(fr, [hole])
        objs.append(up(fr, 0, 0, 0))
        seam = slab(tag + "-seam", W + 0.12, H + 0.12, 0.55, 1.6, simple(tag + "-seamm", "#040404", 0.9), seg=6)
        objs.append(up(seam, 0, -9.0, 0))
        # bevelled mat: four mitred faces falling from the frame to the screen
        bm = bmesh.new()
        a, b, c = (W - 9.0) / 2, (H - 9.0) / 2, 18.6
        lipw = 2.0
        rings = [[(-a, -b, c), (a, -b, c), (a, b, c), (-a, b, c)],
                 [(-a + lipw, -b + lipw, c), (a - lipw, -b + lipw, c), (a - lipw, b - lipw, c), (-a + lipw, b - lipw, c)],
                 [(-aw / 2, -ah / 2, c - 4.2), (aw / 2, -ah / 2, c - 4.2), (aw / 2, ah / 2, c - 4.2), (-aw / 2, ah / 2, c - 4.2)],
                 [(-aw / 2, -ah / 2, c - 6.4), (aw / 2, -ah / 2, c - 6.4), (aw / 2, ah / 2, c - 6.4), (-aw / 2, ah / 2, c - 6.4)]]
        vs = [[bm.verts.new(p) for p in r] for r in rings]
        for r0, r1 in zip(vs, vs[1:]):
            for i in range(4):
                bm.faces.new((r0[i], r0[(i + 1) % 4], r1[(i + 1) % 4], r1[i]))
        mat = kit.mesh_obj(tag + "-matte", bm, white)
        objs.append(up(mat, 0, 0, 0))
        pane = slab(tag + "-glass", aw + 4, ah + 4, 1.0, 0.5, glass_black(tag + "-glass", 0.05))
        pane.location.z = 0
        objs.append(up(pane, 0, -c + 7.0, 0))
        scr = quad(tag + "-screen", aw - 1.2, ah - 1.2, screen_mat(tag + "-screen", PAINT / art, 3.0, smudge=0.05))
        objs.append(up(scr, 0, -c + 5.95, 0))
        # presence/light sensor in the mat's lower-left corner (lower-right when stood on end)
        def on_mat(u, side):
            """Point and tilt on the bevelled mat: u = 0 at the frame, 1 at the screen."""
            if side == "bottom":
                y0, y1 = -b + lipw, -ah / 2
                return y0 + (y1 - y0) * u, c - 4.2 * u, math.atan2(4.2, y1 - y0)
            y0, y1 = a - lipw, aw / 2
            return y0 + (y1 - y0) * u, c - 4.2 * u, math.atan2(4.2, y0 - y1)

        p, dep, slope = on_mat(0.5, "right" if portrait else "bottom")
        sen = slab(tag + "-sensor", 5.2, 5.2, 0.5, 2.55, glass_black(tag + "-sens", 0.02), seg=16, bevel=0.12)
        rim = slab(tag + "-rim", 6.0, 6.0, 0.22, 2.95, simple(tag + "-rimm", "#b9b8b4", 0.5), seg=16)
        for q in (sen, rim):
            if portrait:
                q.matrix_world = Matrix.Translation((p, -dep, -ah / 2 + 26)) @ Matrix.Rotation(math.radians(90), 4, "X") @ Matrix.Rotation(-slope, 4, "Y")
            else:
                q.matrix_world = Matrix.Translation((-a + 24, -dep, p)) @ Matrix.Rotation(math.radians(90), 4, "X") @ Matrix.Rotation(-slope, 4, "X")
            objs.append(q)
        # back shell, ports and the rod
        back = slab(tag + "-back", W - 26, H - 26, 6.0, 6.0, black, bevel=1.2)
        back.rotation_euler, back.location = (math.radians(90), 0, math.radians(180)), (0, -0.5, 0)
        objs.append(back)
        tilt = math.radians(12)
        move(objs, Matrix.Rotation(-tilt, 4, "X") @ Matrix.Translation((0, 0, H / 2)))
        base = Matrix.Rotation(-tilt, 4, "X") @ V(0 if portrait else 40, 5.0, 60.0)
        foot = V(base.x + (0 if portrait else 6), base.y + 74, 3.2)
        d = foot - base
        rod = cyl(tag + "-rod", 4.2, d.length, tuple((base + foot) / 2), metal(tag + "-rodm", "#26272a", 0.4), bevel=0.8)
        rod.rotation_mode = "QUATERNION"
        rod.rotation_quaternion = d.to_track_quat("Z", "Y")
        cap = cyl(tag + "-rodcap", 4.9, 11, tuple(foot - d.normalized() * 5.0), plastic(tag + "-rubber", "#0d0d0e", 0.8), bevel=1.0)
        cap.rotation_mode = "QUATERNION"
        cap.rotation_quaternion = d.to_track_quat("Z", "Y")
        objs += [rod, cap]
        return finish(objs, 0.31)

    # ------------------------------------------------------------ Skylight Calendar 15

    def skylight():
        """390.5 x 238 x 31.8 mm from the maker's specification page: white rim, recessed white mat, 15.6 inch 16:9 panel."""
        W, H, D = 390.5, 238.0, 31.8
        aw, ah = 344.2, 193.6
        white = grain(plastic("sk-white", "#ecebe7", 0.45, var=0.02), 3.0, 0.12)
        matte = plastic("sk-mat", "#e4e3df", 0.55, var=0.02)
        rim = frame("sk-rim", W, H, W - 12, H - 12, D - 8, white, r=3.0, wr=1.2, bevel=0.9)
        objs = [up(rim, 0, -8, 0)]
        mat = frame("sk-matte", W - 11, H - 11, aw, ah, 3.0, matte, r=1.0, wr=0.8, bevel=0.4)
        objs.append(up(mat, 0, -D + 8.0, 0))
        pane = slab("sk-glass", aw + 5, ah + 5, 1.0, 0.6, glass_black("sk-glass", 0.05))
        objs.append(up(pane, 0, -D + 9.6, 0))
        scr = quad("sk-screen", aw - 1.4, ah - 1.4, screen_mat("sk-screen", PAINT / "week.png", 3.0, smudge=0.05))
        objs.append(up(scr, 0, -D + 8.5, 0))
        light = slab("sk-light", 2.6, 2.6, 0.3, 1.29, glass_black("sk-lightm", 0.03), seg=16)  # ambient light sensor
        objs.append(up(light, 0, -D + 5.0, ah / 2 + 7.5))
        back = slab("sk-back", W - 5, H - 5, 8.4, 4.0, white, bevel=1.4)
        objs.append(up(back, 0, 0, 0))
        tilt = math.radians(10)
        move(objs, Matrix.Rotation(-tilt, 4, "X") @ Matrix.Translation((0, 0, H / 2)))
        # a plain prop behind the lower edge, so it stands like the other frames
        prop = kit.rbox("sk-prop", (70, 74, 5), (0, 44, 2.5), white, bevel=1.5)
        objs.append(prop)
        return finish(objs, 0.21)

    # ------------------------------------------------------------ Vestaboard

    def vestaboard():
        """1046 x 561 x 81.5 mm, 6 x 22 split-flap bits, from the maker's dimension page and front view."""
        W, H, D = 1046.0, 561.0, 81.5
        face = plastic("vb-face", "#1a1b1c", 0.55, var=0.03)
        side = plastic("vb-side", "#121314", 0.42)
        axle = simple("vb-axle", "#08080a", 0.6)
        cp, rp, ww, wh = 41.75, 73.1, 32.0, 52.0
        x0, y0 = -10.5 * cp, H / 2 - 94.0
        cols = [(x0 + c * cp - ww / 2, x0 + c * cp + ww / 2) for c in range(22)]
        rows = [(y0 - r * rp - wh / 2, y0 - r * rp + wh / 2) for r in range(6)][::-1]
        # front sheet with 132 windows and their inner walls
        xs = [-W / 2 + 3] + [v for c in cols for v in c] + [W / 2 - 3]
        ys = [-H / 2 + 3] + [v for r in rows for v in r] + [H / 2 - 3]
        bm = bmesh.new()
        grid = [[bm.verts.new((x, y, 0)) for x in xs] for y in ys]
        for j in range(len(ys) - 1):
            for i in range(len(xs) - 1):
                if i % 2 == 1 and j % 2 == 1:
                    q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
                    low = [bm.verts.new((v.co.x, v.co.y, -15.0)) for v in q]
                    for a in range(4):
                        bm.faces.new((q[a], low[a], low[(a + 1) % 4], q[(a + 1) % 4]))
                else:
                    bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
        sheet = kit.mesh_obj("vb-sheet", bm, face)
        objs = [up(sheet, 0, -D + 1.5, H / 2)]
        shell = frame("vb-shell", W, H, W - 6, H - 6, D - 14, side, r=1.5, wr=1.0, bevel=0.6)
        objs.append(up(shell, 0, -14, H / 2))
        rear = slab("vb-rear", W - 8, H - 8, 40, 1.0, side)
        objs.append(up(rear, 0, -2, H / 2))
        # flaps: upper and lower leaves, a hair apart, each leaning a little differently
        pm = img_mat("vb-flap", PAINT / "flaps.png", 0.5, spec=0.4)
        import random
        rnd = random.Random(6)
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new("UVMap")

        def leaf(p, t):
            f = bm.faces.new([bm.verts.new(q) for q in p])
            for lp, c in zip(f.loops, t):
                lp[uv].uv = c

        fw, fh = 28.4, 49.0
        for r in range(6):
            for c in range(22):
                cx_, cy_ = x0 + c * cp, y0 - r * rp
                u0, u1 = (c + .5 - fw / ww / 2) / 22, (c + .5 + fw / ww / 2) / 22
                v0, v1 = 1 - (r + .5 + fh / wh / 2) / 6, 1 - (r + .5 - fh / wh / 2) / 6
                vm, g = (v0 + v1) / 2, 0.5
                a, b = rnd.uniform(-.7, .7), rnd.uniform(-1.4, .2)
                L, R, B, T = cx_ - fw / 2, cx_ + fw / 2, cy_ - fh / 2, cy_ + fh / 2
                leaf([(L, cy_ + g, -4.4), (R, cy_ + g, -4.4), (R, T, -7.2 + a), (L, T, -7.2 + a)], [(u0, vm), (u1, vm), (u1, v1), (u0, v1)])
                leaf([(L, B, -5.4 + b), (R, B, -5.4 + b), (R, cy_ - g, -3.6), (L, cy_ - g, -3.6)], [(u0, v0), (u1, v0), (u1, vm), (u0, vm)])
        fl = kit.mesh_obj("vb-flaps", bm, pm)
        objs.append(up(fl, 0, -D + 1.5, H / 2))
        bm = bmesh.new()   # hinge blocks each side of every flap, and the dark drum behind
        for r in range(6):
            for c in range(22):
                cx_, cy_ = x0 + c * cp, y0 - r * rp
                for s in (-1, 1):
                    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx_ + s * 15.1, cy_, -5.0)) @ Matrix.Diagonal((1.8, 9.0, 5.0, 1)))
                bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx_, cy_, -16)) @ Matrix.Diagonal((ww, wh, 4, 1)))
        objs.append(up(kit.mesh_obj("vb-hinge", bm, axle), 0, -D + 1.5, H / 2))
        for s in (-1, 1):   # floor feet, so it can stand on a shelf
            objs.append(rbox("vb-foot", (60, 190, 9), (s * 360, -D / 2, -4.5), side, bevel=2.0))
        return finish(objs, 0.0765)

    # ------------------------------------------------------------ SOLUM shelf label

    def shelf_label():
        """84 x 41 x 13 mm white label, 66.9 x 29.1 active area set to the right, barcode sticker at the left."""
        white = grain(plastic("sl-white", "#e6e4da", 0.5, var=0.04), 6.0, 0.15)
        objs = []
        W, H, T = 84.0, 41.0, 12.6
        rear = loft("sl-rear", [(W - 4.0, H - 4.0, 2.0, 0.0), (W - 1.6, H - 1.6, 2.0, 1.0), (W - 1.2, H - 1.2, 2.0, 8.9)], white, seg=8)
        gapm = slab("sl-gap", W - 1.7, H - 1.7, 0.4, 1.8, simple("sl-gapm", "#6e6c66", 0.8), seg=8)
        gapm.location.z = 8.8
        bezel = loft("sl-bezel", [(W, H, 2.3, 9.1), (W, H, 2.3, 11.4), (W - .7, H - .7, 2.1, 12.2), (W - 2.2, H - 2.2, 1.7, T)], white, seg=10)
        winw, winh, wx = 69.0, 31.4, 5.1
        # stepped window: a sloped surround falling to the panel
        c1 = loft("c", [(winw, winh, .9, T - 1.7), (winw + .5, winh + .5, 1.0, T - 1.2), (winw + 2.2, winh + 2.2, 1.6, T + .4)], white, seg=6)
        c1.location.x = wx
        cut(bezel, [c1])
        objs += [rear, gapm, bezel]
        epd = quad("sl-epd", 66.9, 66.9 * 128 / 296, screen_mat("sl-epaper", PAINT / "epd.png", 0, epaper=True))
        epd.location = (wx, 0, T - 1.62)
        border = quad("sl-border", winw + .4, winh + .4, simple("sl-borderm", "#a9a9a2", 0.6, coat=0.3))
        border.location = (wx, 0, T - 1.68)
        objs += [epd, border]
        st = slab("sl-sticker", 31.0, 4.8, 0.09, 0.3, img_mat("sl-code", PAINT / "barcode.png", 0.45))
        st.rotation_euler, st.location = (0, 0, math.radians(90)), (-W / 2 + 4.3, 0, T - .01)
        objs.append(st)
        for s in (-1, 1):  # rail clip notches on the long edges
            objs.append(rbox("sl-clip", (13.0, 1.4, 4.0), (-14, s * (H / 2 - .5), 3.6), white, bevel=0.4))
        move(objs, Matrix.Rotation(math.radians(90), 4, "X"))
        return finish(objs)

    # ------------------------------------------------------------ iPhone with a flat plan + a smart bulb

    def phone_bulb():
        """A 146.6 x 70.6 x 8.25 mm phone on a small metal stand, and an A60 bulb, 60 x 112 mm."""
        ti = metal("ph-frame", "#8d8a84", 0.3, blast=0.08)
        objs = []
        W, H, T = 70.6, 146.6, 8.25
        body = loft("ph-body", [(W - 2.6, H - 2.6, 10.6, 0), (W - 1.0, H - 1.0, 11.2, .35), (W, H, 11.6, 1.6), (W, H, 11.6, T - 1.6), (W - 1.0, H - 1.0, 11.2, T - .35), (W - 1.9, H - 1.9, 10.9, T - .02)],
                    ti, seg=20, n=2.2, sharp=60)
        glass = loft("ph-glass", [(W - 2.0, H - 2.0, 10.8, T - .6), (W - 2.0, H - 2.0, 10.8, T - .02), (W - 2.6, H - 2.6, 10.6, T + .1)], glass_black("ph-glass", 0.04), seg=20, n=2.2)
        scr = slab("ph-screen", W - 5.4, H - 5.4, .02, 9.4, screen_mat("ph-screen", PAINT / "phone.png", 4.0, smudge=0.04), seg=20)
        scr.location.z = T + .1
        isl = slab("ph-island", 20.6, 5.9, .04, 2.95, simple("ph-black", "#000000", 0.3, spec=0.1), seg=16)
        isl.location = (0, H / 2 - 2.7 - 6.6, T + .115)
        objs += [body, glass, scr, isl]
        for x, y, h in ((W / 2, 26, 18.5), (-W / 2, 44, 6.5), (-W / 2, 29, 10.5), (-W / 2, 15.5, 10.5)):
            b = slab("ph-key", 3.0, h, 1.1, 1.5, ti, bevel=0.2)
            b.rotation_euler = (0, math.radians(90 if x > 0 else -90), 0)
            b.location = (x - (.55 if x > 0 else -.55), y, T / 2)
            objs.append(b)
        for x in (-W / 2, W / 2):   # antenna breaks
            for y in (H / 2 - 19, -H / 2 + 19):
                objs.append(rbox("ph-ant", (.12, 1.1, T - 3.4), (x, y, T / 2), simple("ph-antm", "#6d6a65", .6), bevel=0))
        lean = math.radians(11)
        move(objs, Matrix.Translation((0, 0, 9.5)) @ Matrix.Rotation(-lean, 4, "X") @ Matrix.Translation((0, 0, H / 2)) @ Matrix.Rotation(math.radians(90), 4, "X"))
        # stand: a folded sheet of aluminium with a lip
        alu = grain(plastic("ph-stand", "#2b2d2f", 0.55), 5.0, 0.2)
        s, c = math.sin(lean), math.cos(lean)
        P = [(-13.6, 13.5), (-13.6, 8.3), (1.0, 8.3), (1.0 + s * 84, 8.3 + c * 84)]
        bm = bmesh.new()
        rows = [[bm.verts.new((x, y, z)) for y, z in P] for x in (-24, 24)]
        for i in range(3):
            bm.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
        fold = kit.mesh_obj("ph-fold", bm, alu)
        bv = fold.modifiers.new("b", "BEVEL")
        bv.width, bv.segments, bv.limit_method, bv.angle_limit = 2.4, 6, "ANGLE", .5
        so = fold.modifiers.new("t", "SOLIDIFY")
        so.thickness, so.offset = 1.9, 1.0
        fold.data.shade_smooth()
        objs.append(fold)
        leg = cyl("ph-leg", 4.0, 60, (0, 22, 26), alu)
        d = V(0, 26, 1.0) - V(0, 1 + s * 46, 8.3 + c * 46)
        leg.location, leg.scale = (V(0, 26, 1.0) + V(0, 1 + s * 46, 8.3 + c * 46)) / 2, (1, 1, d.length / 60)
        leg.rotation_mode = "QUATERNION"
        leg.rotation_quaternion = d.to_track_quat("Z", "Y")
        objs.append(leg)
        plate = slab("ph-base", 66, 74, 3.2, 10, alu, seg=16, bevel=0.7)
        plate.location = (0, 12, 0)
        objs.append(plate)
        objs.append(rbox("ph-neck", (40, 7, 7.0), (0, -4.5, 5.2), alu, bevel=1.0))
        # ---- bulb: opal globe, white heat-sink skirt, E27 screw shell, standing on its contact
        bx = 78.0
        opal = Mat("bu-opal")
        opal.set(Base_Color=lin("#f3f1ec"), Roughness=0.32, Subsurface_Weight=0.6, Subsurface_Radius=(3.0, 2.6, 2.2), Subsurface_Scale=0.004,
                 Coat_Weight=0.4, Coat_Roughness=0.2, Emission_Color=lin("#ffd9a0"), Emission_Strength=0.55)
        skirt = plastic("bu-skirt", "#ecebe7", 0.4, var=0.03)
        R = 30.0
        prof = []
        for i in range(41):
            a = math.radians(90 - i * 118 / 40)
            prof.append((max(0, R * math.cos(a)), 82 + R * math.sin(a)))
        r1, z1 = prof[-1]
        prof += [(r1 - 2.0, z1 - 4.2), (r1 - 3.2, z1 - 7.0)]
        globe = kit.lathe("bu-globe", prof[::-1], opal, loc=(bx, 6, 0))
        zt = z1 - 7.0
        sk = kit.lathe("bu-skirt", [(0, 27), (12.6, 27), (13.4, 27.6), (13.9, 29.5), (16.0, 40), (19.6, 52), (r1 - 2.7, zt - .6), (r1 - 2.6, zt + .1), (r1 - 4.0, zt + .3), (0, zt + .3)], skirt, loc=(bx, 6, 0))
        shell = metal("bu-shell", "#c6c5c0", 0.24)
        th = [(0, 5.4), (9.6, 5.4), (11.4, 6.4)]
        for i in range(5 * 12 + 1):
            t = i / 12
            th.append((12.75 + .55 * math.cos(2 * math.pi * t), 7.2 + t * 3.4))
        th += [(13.2, 25.0), (13.2, 27.2), (0, 27.2)]
        sc = kit.lathe("bu-screw", th, shell, loc=(bx, 6, 0))
        ins = kit.lathe("bu-insul", [(0, 1.6), (4.6, 1.6), (9.8, 5.0), (9.8, 5.6), (0, 5.6)], simple("bu-black", "#17181a", 0.3, coat=.6), loc=(bx, 6, 0))
        tip = kit.lathe("bu-tip", [(0, 0), (3.4, .2), (4.4, 1.0), (4.6, 1.9), (0, 1.9)], metal("bu-tin", "#b7b4ac", 0.3), loc=(bx, 6, 0))
        objs += [globe, sk, sc, ins, tip]
        return finish(objs, 0.54)

    return {
        "waveshare-esp32-s3-rlcd-4-2-muse-display": (rlcd, "up", -28, 16, 17, 1.14),
        "apple-watch-ultra-2-android-companion": (watch, "up", -26, 10, 12, 1.12),
        "ulanzi-tc002-custom-runtime": (tc002, "up", 18, -8, 17, 1.16),
        "colorlight-5a-75b-led-stock-ticker": (colorlight, "up", -14, 8, 30, 1.2),
        "lenovo-smart-clock-2-helios": (smartclock, "up", 20, -10, 14, 1.10),
        "biuframe-synergy-10x1-dashboard": (lambda: photo_frame("dash.png", False, "bf"), "up", 18, -6, 12, 1.16),
        "aimor-pf1007l-photo-frame": (lambda: photo_frame("calendar.png", True, "pf"), "up", -24, 6, 12, 1.10),
        "skylight-calendar-15-local-dashboard": (skylight, "up", -20, 8, 12, 1.16),
        "vestaboard-cm4-offline": (vestaboard, "up", -16, 6, 10, 1.22),
        "solum-st-gr29000-openepaperlink": (shelf_label, "flat", -16, -6, 48, 1.24),
        "apartment-iot-3d-menu-demo": (phone_bulb, "up", 12, -4, 12, 1.12),
    }
