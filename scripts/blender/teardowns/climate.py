"""Teardown library, climate group: split air conditioners, a window unit, a ventilator, a wood stove, an attic
fan controller, a compressor soft starter and an ice maker.

Every device is modelled in real millimetres from the makers' photos and drawings, then shrunk to about 80 mm for
the studio (finish()). Artwork comes from teardowns_art/climate.py. No maker's CAD is used and no logo is shown.
"""

from types import SimpleNamespace


def register(kit):
    bpy, bmesh, Vector, Matrix, math = kit.bpy, kit.bmesh, kit.Vector, kit.Matrix, kit.math
    R90 = math.radians(90)

    # ------------------------------------------------------------ geometry, all in millimetres

    def mesh(name, verts, faces, mat, sharp=32):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in verts], [], faces)
        me.validate()
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(me)
        bm.free()
        if mat is not None:
            me.materials.append(mat.mat if hasattr(mat, "mat") else mat)
        o = kit.link(bpy.data.objects.new(name, me))
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(sharp))
        return o

    def prism(name, pts, axis, a, b, mat=None, sharp=32):
        """Extrude a closed outline along an axis. Outline axes: x -> (y, z), y -> (x, z), z -> (x, y)."""
        put = {"x": lambda p, t: (t, p[0], p[1]), "y": lambda p, t: (p[0], t, p[1]),
               "z": lambda p, t: (p[0], p[1], t)}[axis]
        n = len(pts)
        vs = [put(p, a) for p in pts] + [put(p, b) for p in pts]
        fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
        fs += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        return mesh(name, vs, fs, mat, sharp)

    def rrect(w, h, r, cx=0.0, cy=0.0, seg=8):
        rs = r if isinstance(r, (tuple, list)) else (r, r, r, r)  # top right, top left, bottom left, bottom right
        out = []
        for (sx, sy, a0), rr in zip(((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)), rs):
            rr = max(rr, 0.01)
            for i in range(seg + 1):
                t = math.radians(a0 + 90 * i / seg)
                out.append((cx + sx * (w / 2 - rr) + rr * math.cos(t), cy + sy * (h / 2 - rr) + rr * math.sin(t)))
        return out

    def bez(p0, p1, p2, n=14):
        return [((1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * p1[0] + t * t * p2[0],
                 (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * p1[1] + t * t * p2[1]) for t in (i / n for i in range(n + 1))]

    def arc(cx, cy, r, a0, a1, n=12):
        return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
                 cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

    def cut(o, c, op="DIFFERENCE"):
        """Boolean that leaves the target with its own material only: cutters bring empty slots with them."""
        mat = o.data.materials[0] if o.data.materials else None
        kit.boolean(o, c, op)
        o.data.materials.clear()
        if mat:
            o.data.materials.append(mat)
        for f in o.data.polygons:
            f.material_index = 0
        return o

    def keep(o, c):
        return cut(o, c, "INTERSECT")

    def soft(o, w, seg=3, angle=32):
        """Final edges: smooth faces, rounded corners, normals weighted to the big faces."""
        o.data.shade_smooth()
        o.data.set_sharp_from_angle(angle=math.radians(angle))
        if w:
            kit.bevel_mod(o, w, angle, seg)
        o.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
        return o

    def box(name, x, y, z, mat, bevel=0.0, seg=3, rot=(0, 0, 0)):
        """x, y, z are (from, to) pairs."""
        return kit.rbox(name, (abs(x[1] - x[0]), abs(y[1] - y[0]), abs(z[1] - z[0])),
                        ((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2), mat, bevel=bevel, seg=seg, rot=rot)

    def frame(outer, inner, axis, a, b):
        return cut(prism("frame", outer, axis, a, b), prism("frame-in", inner, axis, a - 5, b + 5))

    def sweep(name, pts, r, mat, ring=12, per=10):
        """Round lead through the points (Catmull-Rom), as a mesh."""
        P = [Vector(p) for p in pts]
        P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
        line = []
        for i in range(1, len(P) - 2):
            a, b, c, d = P[i - 1], P[i], P[i + 1], P[i + 2]
            for k in range(per):
                t = k / per
                line.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t +
                                   (3 * b - a - 3 * c + d) * t ** 3))
        line.append(P[-2].copy())
        tan = [(line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized() for i in range(len(line))]
        n = tan[0].orthogonal().normalized()
        vs, fs = [], []
        for i, p in enumerate(line):
            n = (n - tan[i] * n.dot(tan[i])).normalized()
            b = tan[i].cross(n)
            for j in range(ring):
                t = 2 * math.pi * j / ring
                vs.append(p + (n * math.cos(t) + b * math.sin(t)) * r)
        for i in range(len(line) - 1):
            for j in range(ring):
                fs.append((i * ring + j, i * ring + (j + 1) % ring, (i + 1) * ring + (j + 1) % ring, (i + 1) * ring + j))
        fs += [tuple(range(ring)), tuple(range(len(vs) - 1, len(vs) - ring - 1, -1))]
        return mesh(name, vs, fs, mat, 60)

    def join(name, objs):
        """One object out of many copies (slats, holes): lighter to pose and to export."""
        bm = bmesh.new()
        mats = []
        for o in objs:
            bpy.context.view_layer.update()
            me = o.data
            slot = []
            for m in me.materials:
                if m not in mats:
                    mats.append(m)
                slot.append(mats.index(m))
            before = len(bm.faces)
            tmp = me.copy()
            tmp.transform(o.matrix_world)
            bm.from_mesh(tmp)
            bm.faces.ensure_lookup_table()
            for f in bm.faces[before:]:
                f.material_index = slot[f.material_index] if slot else 0
            bpy.data.meshes.remove(tmp)
            bpy.data.objects.remove(o, do_unlink=True)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for m in mats:
            me.materials.append(m)
        return kit.link(bpy.data.objects.new(name, me))

    def turn(objs, M):
        bpy.context.view_layer.update()
        for o in objs:
            o.matrix_world = M @ o.matrix_world
        bpy.context.view_layer.update()
        return objs

    def place(x=0, y=0, z=0, rx=0, ry=0, rz=0):
        return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, "Z") @ \
            Matrix.Rotation(math.radians(ry), 4, "Y") @ Matrix.Rotation(math.radians(rx), 4, "X")

    def finish(objs, longest, props=(), size=80.0):
        """Real millimetres -> an 80 mm studio model in metres, centred on the device."""
        s = size / longest
        bpy.context.scene.cycles.transparent_max_bounces = 48  # clear lids are several walls deep
        every = list(objs) + list(props)
        turn(every, Matrix.Scale(s, 4))
        kit.mm(every)
        lo, hi = kit.bounds(objs)
        turn(every, Matrix.Translation(-(lo + hi) / 2))
        kit.extras.extend(props)
        return list(objs), None

    # ------------------------------------------------------------ materials (texture scales per millimetre)

    def skin(name, color, rough=0.4, grain=1.2, depth=0.12, coat=0.0, var=0.05, spec=0.5, sss=0.0):
        """Moulded plastic or paint: soft roughness drift and a fine texture you can see up close."""
        m = kit.Mat(name)
        m.set(Base_Color=kit.lin(color), Coat_Weight=coat, Coat_Roughness=0.08, Specular_IOR_Level=spec)
        vec = kit.coord(m, "Object", 1.0)
        m.link(kit.maprange(m, kit.noise(m, vec, 0.02, 3.0), 0.3, 0.7, rough - var, rough + var),
               m.bsdf.inputs["Roughness"])
        if depth:
            b = kit.bump(m, kit.noise(m, vec, grain, 2.0), depth, 0.00004)
            m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        if sss:
            m.set(Subsurface_Weight=sss, Subsurface_Radius=(0.002, 0.002, 0.002), Subsurface_Scale=0.0015)
        return m

    def steel(name, color, rough=0.3, streak=(0.004, 0.9, 0.9), aniso=0.6, mark=0.10, depth=0.78):
        """Brushed sheet: streaks run along the axis with the small number."""
        m = kit.Mat(name)
        m.set(Metallic=1.0, Anisotropic=aniso)
        n = kit.noise(m, kit.coord(m, "Object", streak), 1.0, 8.0, 0.7)
        m.link(kit.maprange(m, n, 0.25, 0.75, rough - mark, rough + mark), m.bsdf.inputs["Roughness"])
        ramp = m.node("ShaderNodeMix", data_type="RGBA")
        m.link(kit.maprange(m, n, 0.3, 0.7, 0.0, 1.0), ramp.inputs["Factor"])
        c = kit.lin(color)
        ramp.inputs["A"].default_value = tuple(v * depth for v in c[:3]) + (1,)
        ramp.inputs["B"].default_value = c
        m.link(ramp.outputs["Result"], m.bsdf.inputs["Base Color"])
        return m

    def clear(name, tint="#ffffff", rough=0.02, gloss=1.0):
        """Thin clear plastic or glass: see-through with real reflections, no refraction noise."""
        m = kit.Mat(name)
        t = m.node("ShaderNodeBsdfTransparent")
        t.inputs["Color"].default_value = kit.lin(tint)
        g = m.node("ShaderNodeBsdfGlossy")
        g.inputs["Roughness"].default_value = rough
        f = m.node("ShaderNodeLayerWeight")  # facing is the same from inside and outside, unlike a Fresnel node
        p = m.node("ShaderNodeMath", operation="POWER")
        p.inputs[1].default_value = 4.0
        m.link(f.outputs["Facing"], p.inputs[0])
        mix = m.node("ShaderNodeMixShader")
        m.link(kit.maprange(m, p.outputs["Value"], 0.0, 1.0, 0.045 * gloss, 0.8 * gloss), mix.inputs["Fac"])
        m.link(t.outputs["BSDF"], mix.inputs[1])
        m.link(g.outputs["BSDF"], mix.inputs[2])
        m.link(mix.outputs["Shader"], m.nt.nodes["Material Output"].inputs["Surface"])
        return m

    def picture(name, png, alpha=True, rough=0.45, emit=0.0, coat=0.0):
        """Printed artwork (with see-through areas) or a dim backlit panel."""
        m = kit.Mat(name)
        t = m.node("ShaderNodeTexImage")
        t.image = kit.image(kit.PAINT / png)
        t.interpolation = "Cubic"
        t.extension = "EXTEND"
        m.link(t.outputs["Color"], m.bsdf.inputs["Base Color"])
        if alpha:
            m.link(t.outputs["Alpha"], m.bsdf.inputs["Alpha"])
        if emit:
            m.link(t.outputs["Color"], m.bsdf.inputs["Emission Color"])
            m.set(Emission_Strength=emit)
        m.set(Roughness=rough, Coat_Weight=coat)
        return m

    def decal(name, w, h, at, mat, rot=(R90, 0, 0)):
        """Flat artwork, w x h, centred on `at`; the default rotation faces the viewer (-Y)."""
        o = kit.quad(name, w, h, mat)
        o.location, o.rotation_euler = at, rot
        return o

    # ------------------------------------------------------------ split air conditioners

    def split(c):
        """A wall-mounted indoor unit. The back plate is y = 0, the room is -Y, the bottom z = 0."""
        c = SimpleNamespace(**{**dict(top=26, crown=5, panel=16, deep=118, sweep=0.55, inset=46, flap_z=(6, 60), vane=22,
                                      led_rot=0.0, led_size=30, open=0, gap=2.2, roof=16, body="#eceeee", low=None,
                                      side_seam=34, trim=None, twin=False, led_x=0.33, led_z=0.55, led_dim=0.35,
                                      inverter=False, corner=14, sensor=False, step=0, arms=True, edge=2.4, sheen=(-0.26, -0.30, 0.04, 0.12, 1.6)), **c})
        W, H, D = c.W, c.H, c.D
        yb = -(D - c.panel)  # face the panel sits on
        zp = c.zp            # lower edge of the front panel
        white = skin("ac-shell", c.body, 0.34, coat=0.15, sss=0.05)
        gloss = skin("ac-panel", c.panel_hex, 0.2, depth=0.03, coat=0.6, sss=0.05)
        low = skin("ac-low", c.low, 0.36, coat=0.1) if c.low else white
        inner = skin("ac-duct", "#7c8183", 0.5)
        dark = skin("ac-dark", "#2b2e30", 0.6)
        seam = skin("ac-seam", "#5c6164", 0.7)
        objs = []

        # cabinet: side view swept across the width, trimmed by the front view (corners tuck in at the bottom)
        zs = zp - 3
        under = bez((-c.deep, 0), (yb + (-c.deep - yb) * (1 - c.sweep) * 0.55, zs * (1 - c.sweep) * 0.35), (yb, zs), 20)
        side = [(0, 0)] + under + [(yb, H - c.top)] + bez((yb, H - c.top), (yb, H), (yb + c.top * 1.5, H), 10)[1:] + [(0, H)]
        body = prism("ac-body", side, "x", -W / 2, W / 2, white)

        def front(w, r_top, inset, z0, zside, r=6.0):
            left = bez((-w / 2, zside), (-w / 2 + inset * 0.12, z0 + (zside - z0) * 0.25), (-w / 2 + inset, z0), 12)
            pts = left + [(-x, z) for x, z in reversed(left)]
            return pts + arc(w / 2 - r_top, H - r_top, r_top, 0, 90, 8) + arc(-w / 2 + r_top, H - r_top, r_top, 90, 180, 8)

        keep(body, prism("ac-front", front(W, c.corner, c.inset, 0, zs + 4), "y", -D - 10, 10))

        # air outlet: a duct cut up into the cabinet, wide as the flap
        fw = c.flap_w
        z0, z1 = c.flap_z

        def under_at(z):
            for (y0, a), (y1, b) in zip(under, under[1:]):
                if a <= z <= b:
                    return y0 + (y1 - y0) * (z - a) / max(b - a, 1e-6)
            return under[-1][0]

        A, B = Vector((under_at(z1), z1)), Vector((under_at(z0), z0))
        t = (B - A).normalized()
        nrm = Vector((-t.y, t.x))
        if nrm.x > 0:
            nrm = -nrm  # out of the unit, towards the room and the floor
        duct = [A + nrm * 60, B + nrm * 60, B, Vector((B.x + 14, 34)), Vector((B.x + 4, 78)), Vector((B.x - 16, 128)),
                Vector((B.x - 62, 132)), Vector((A.x + 34, z1 + 30)), Vector((A.x + 10, z1 + 3)), A]
        slot = prism("ac-slot", [tuple(p) for p in duct], "x", -fw / 2, fw / 2)
        if c.slant:  # the ends of the opening lean with the corners of the cabinet
            keep(slot, prism("ac-slant", [(-fw / 2 + c.slant, -120), (fw / 2 - c.slant, -120), (fw / 2 - c.slant, z0), (fw / 2, z1),
                              (fw / 2, 220), (-fw / 2, 220), (-fw / 2, z1), (-fw / 2 + c.slant, z0)], "y", -D - 80, 20))
        cut(body, slot)
        if c.low:  # lower part moulded in another colour
            body.data.materials.append(low.mat)
            for f in body.data.polygons:
                if f.center.z < zs - 0.5 and f.center.y < -20:
                    f.material_index = 1

        # panel join on the cheeks, knock-out for the pipes
        for sx in (-1, 1) if c.inset < 45 else ():
            cut(body, box("ac-cheek", (sx * W / 2 - 1.4, sx * W / 2 + 1.4), (yb + c.side_seam, yb + c.side_seam + 1.5),
                          (zp * 0.55, H - 6), None))
            ring = frame(rrect(64, 74, (2, 20, 20, 2) if sx > 0 else (2, 20, 20, 2), -24, 46),
                         rrect(61, 71, (2, 18, 18, 2) if sx > 0 else (2, 18, 18, 2), -24, 46), "x", W / 2 - 1.5, W / 2 + 2)
            if sx < 0:
                ring.location.x = -W
                bpy.context.view_layer.update()
            cut(body, ring)
        objs.append(soft(body, c.edge))

        # duct lining: the cross-flow fan behind, upright vanes in front of it
        fan_y, fan_z, fan_r = max(B.x - 22, yb + 54), 108, 44
        blades = [kit.cyl("ac-fan-core", 30, fw - 20, (0, fan_y, fan_z), dark, seg=40, rot=(0, R90, 0))]
        for i in range(34):
            a = 2 * math.pi * i / 34
            blades.append(kit.rbox("ac-fan-blade", (fw - 24, 13, 1.2),
                                   (0, fan_y + 37 * math.cos(a), fan_z + 37 * math.sin(a)), dark, bevel=0,
                                   rot=(a + 0.6, 0, 0)))
        for i in range(9):
            blades.append(kit.cyl("ac-fan-disc", fan_r, 2.2, (-fw / 2 + 16 + i * (fw - 32) / 8, fan_y, fan_z), dark, seg=48,
                                  rot=(0, R90, 0)))
        objs.append(join("ac-fan", blades))
        vanes = []
        mx, mz = (A.x + B.x) / 2 + 30, (z0 + z1) / 2 + 20
        n = c.vane
        for i in range(n):
            x = -fw / 2 + fw * (i + 0.5) / n
            v = prism("ac-vane", [(mx - 30, mz - 20), (mx + 14, mz - 16), (mx + 20, mz + 36), (mx - 14, mz + 34)], "x", -0.9,
                      0.9, inner)
            v.location = (x, 0, 0)
            v.rotation_euler = (0, 0, math.radians(c.vane_turn))
            vanes.append(v)
        objs.append(join("ac-vanes", vanes))
        objs.append(box("ac-tie", (-fw / 2 + 6, fw / 2 - 6), (mx - 1, mx + 5), (mz + 6, mz + 10), inner))
        for i in range(1, 3):  # the two ribs that carry the flap
            x = -fw / 2 + fw * i / 3
            objs.append(prism("ac-rib", [(A.x + 6, z1 + 2), (B.x + 10, z0 + 4), (B.x + 10, z0 + 26), (A.x + 26, z1 + 22)], "x",
                              x - 3, x + 3, low if c.low else white))

        # flap: a shallow curved blade that closes the opening flush, turned about its long axis
        L = (B - A).length
        blade = []
        for k, off in ((1, 0.0), (-1, 4.2)):
            row = []
            for i in range(13):
                s = (i / 12) * (L - 5) + 2.5
                sag = c.sag * 4 * (i / 12) * (1 - i / 12)
                p = A + t * s + nrm * (sag - off + 0.4)
                row.append((p.x, p.y))
            blade += row if k == 1 else row[::-1]
        flap = prism("ac-flap", blade, "x", -fw / 2 + 2, fw / 2 - 2, low if c.low else white)
        if c.slant:
            keep(flap, prism("ac-slant", [(-fw / 2 + c.slant + 3, -140), (fw / 2 - c.slant - 3, -140), (fw / 2 - c.slant - 3, z0),
                                          (fw / 2 - 3, z1), (fw / 2 - 3, 220), (-fw / 2 + 3, 220), (-fw / 2 + 3, z1),
                                          (-fw / 2 + c.slant + 3, z0)], "y", -D - 160, 60))
        soft(flap, 1.2, 2)
        if c.open:
            piv = A + t * L * c.pivot + nrm * c.drop
            M = Matrix.Translation((0, piv.x, piv.y)) @ Matrix.Rotation(math.radians(c.open), 4, "X") @ \
                Matrix.Translation((0, -piv.x + nrm.x * c.drop, -piv.y + nrm.y * c.drop))
            turn([flap], M)
            for sx in (-1, 0, 1) if c.arms else ():  # arms from the duct to the flap
                x = sx * fw * 0.36
                objs.append(box("ac-arm", (x - 2, x + 2), (piv.x - 4, piv.x + 12), (piv.y + 1, piv.y + 26), inner, bevel=1.0))
        objs.append(flap)
        if c.twin:  # a second, inner flap
            inner_flap = prism("ac-flap2", [(p[0] * 0.9 + (A.x + B.x) * 0.05 + 26, p[1] * 0.9 + 22) for p in blade], "x",
                               -fw / 2 + 12, fw / 2 - 12, low if c.low else white)
            objs.append(soft(inner_flap, 1.0, 2))

        # front panel: a separate glossy moulding, slightly crowned, rolled over the top edge
        yf = -D
        prof = [(yb + 0.6, zp), (yf + c.crown + 3, zp), (yf + c.crown, zp + 5)]
        prof += bez((yf + c.crown, zp + 6), (yf - c.crown * 0.6, (zp + H) / 2), (yf + c.crown, H - c.roof), 16)[1:]
        prof += bez((yf + c.crown, H - c.roof), (yf + c.crown + 1, H - 1.5), (yf + c.crown + c.roof * 1.4, H + 0.8), 8)[1:]
        prof += [(yb + c.top * 1.6, H + 0.8), (yb + c.top * 1.2, H - 1.5)] + \
            bez((yb + 0.6, H - c.top * 0.9), (yb + 0.8, H - 2), (yb + c.top, H - 1.5), 8)[::-1][1:]
        panel = prism("ac-panel", prof, "x", -W / 2 + 0.6, W / 2 - 0.6, gloss)
        w2 = W / 2 - 0.6
        edge = [(-w2, zp + c.step)]
        if c.step:  # the lower edge drops to its full depth with a soft S at each end
            edge += [(-w2 + 40, zp + c.step)] + [(-w2 + 40 + 62 * i / 10, zp + c.step * (0.5 + 0.5 * math.cos(math.pi * i / 10)))
                                                 for i in range(1, 11)]
        if c.arch:  # or bows gently down to the middle
            edge = [(-w2 + 2 * w2 * i / 24, zp + c.arch * (1 - math.sin(math.pi * i / 24) ** 0.8)) for i in range(13)]
        lower = edge + [(-x, z) for x, z in reversed(edge)]
        cr = c.corner
        keep(panel, prism("ac-panel-front", lower + arc(w2 - cr, H + 2 - cr, cr, 0, 90, 8) + arc(-w2 + cr, H + 2 - cr, cr, 90, 180, 8),
                          "y", -D - 30, 30))
        objs.append(soft(panel, 2.6, 4))
        objs.append(box("ac-gap", (-W / 2 + 5, W / 2 - 5), (yb - 1.2, yb + 2), (zp - 1.6, zp + 8), seam))

        if c.trim:  # painted band between panel and outlet
            band = [(-W / 2 + 3 + (W - 6) * i / 32, zp + 2 + c.arch * (1 - math.sin(math.pi * i / 32) ** 0.8)) for i in range(33)]
            base = [(W / 2 - 3 - (W - 6) * i / 32, zp - 3 - 13 * math.sin(math.pi * i / 32) ** 0.6) for i in range(33)]
            metal = kit.metal("ac-trim", c.trim, 0.32)
            objs.append(soft(prism("ac-band", band + base, "y", yb - 7, yb + 6, metal), 1.4, 2))

        # light-up temperature behind the panel
        def on_panel(z):
            """Point on the crowned face at height z, and its lean."""
            face = prof[2:20]
            for (y0, a), (y1, b) in zip(face, face[1:]):
                if a <= z <= b:
                    return y0 + (y1 - y0) * (z - a) / (b - a) - 0.5, math.atan2(y1 - y0, b - a)
            return yf - 0.5, 0.0

        if c.led_size:
            z = zp + (H - zp) * c.led_z
            y, lean = on_panel(z)
            led = picture("ac-led-screen", "led.png")
            led.set(Emission_Color=(1, 1, 1, 1), Emission_Strength=1.0)
            objs.append(decal("ac-led", c.led_size * 640 / 360, c.led_size, (c.led_x * W, y, z), led, rot=(R90 - lean, 0, 0)))
        if c.inverter:
            y, lean = on_panel(zp + 26)
            objs.append(decal("ac-word", 96, 15.4, (W / 2 - 84, y, zp + 26), picture("ac-word", "inverter.png"),
                              rot=(R90 - lean, 0, 0)))
        if c.sensor:  # room sensor holes and the emergency button slot on the right cheek
            x = W / 2
            objs.append(soft(prism("ac-sensor", rrect(26, 38, 3, yb + 74, zp + 28), "x", x - 1, x + 0.9, white), 0.5, 2))
            dots = [kit.cyl("ac-dot", 1.5, 0.6, (x + 0.8, yb + 74 + (i - 1.5) * 5.6 + (j % 2) * 2.8 - 1.4, zp + 28 + (j - 2.5) * 5), dark,
                            seg=16, rot=(0, R90, 0)) for i in range(4) for j in range(6)]
            objs.append(join("ac-dots", dots))
            objs.append(soft(prism("ac-slit", rrect(7, 34, 3.4, yb + c.side_seam + 7, zp + 28), "x", x - 1, x + 0.4, seam), 0.3, 1))

        # the wall it hangs on: plaster in the studio's own colour, plus two unseen tags that frame the picture
        wall = kit.Mat("ac-wall")
        wall.set(Base_Color=kit.lin("#8d9a90"), Roughness=0.85, Specular_IOR_Level=0.2)
        vec = kit.coord(wall, "Object", 1.0)
        b = kit.bump(wall, kit.noise(wall, vec, 0.35, 5.0, 0.6), 0.25, 0.00012)
        wall.link(b.outputs["Normal"], wall.bsdf.inputs["Normal"])
        sheet = decal("ac-wall", 60000, 30000, (0, 0.5, H / 2), wall)
        for zz in (H / 2 - c.room, H / 2 + c.room):
            tag = mesh("ac-tag", [(-1, -D / 2, zz), (1, -D / 2, zz), (0, -D / 2, zz + 0.5)], [(0, 1, 2)], white)
            tag.hide_render = True
            objs.append(tag)
        out = finish(objs, W, [sheet])
        # a tall softbox on the far side of the camera, for the soft sheen across the glossy panel
        x, y, z, w, e = c.sheen
        kit.extras.append(kit.area("ac-sheen", (x, y, z), (0, 0, 0), (w, 0.5), e, (1.0, 0.99, 0.97)))
        return out

    def haier():
        return split(dict(W=975, H=318, D=220, zp=66, panel_hex="#f2f3f3", flap_w=800, flap_z=(4, 58), slant=20, deep=112,
                          inset=20, corner=18, step=12, arch=0, open=62, pivot=0.86, drop=6, sag=5, vane_turn=18, inverter=True,
                          sensor=True, led_size=0, room=900))

    def aciq():
        return split(dict(W=1010, H=315, D=220, zp=78, panel_hex="#f4f5f6", flap_w=884, flap_z=(12, 60), slant=16, deep=104,
                          inset=30, corner=34, crown=9, arch=0, open=34, arms=False, pivot=0.95, drop=2, sag=3, vane_turn=-14, vane=24,
                          led_x=0.33, led_z=0.60, led_size=44, room=900, sheen=(0.24, -0.30, 0.04, 0.12, 1.6)))

    def della():
        return split(dict(W=900, H=268, D=200, zp=47, panel_hex="#f3f4f4", flap_w=812, flap_z=(3, 43), slant=22, deep=120,
                          inset=40, corner=6, crown=1.2, top=12, roof=7, arch=0, open=74, pivot=0.55, drop=22, sag=4,
                          vane_turn=0, vane=26, led_x=0.37, led_z=0.30, led_size=38, room=800, sheen=(0.17, -0.34, 0.12, 0.10, 1.6)))

    def bluestar():
        return split(dict(W=1114, H=336, D=229, zp=70, panel_hex="#f5f6f6", flap_w=960, flap_z=(6, 54), slant=22, deep=112,
                          inset=36, corner=24, crown=7, arch=14, low="#a7abae", trim="#8b9096", open=38, edge=0.9, pivot=0.9, drop=4,
                          sag=4, vane_turn=24, vane=28, led_x=0.31, led_z=0.55, led_size=44, room=960, sheen=(-0.20, -0.33, 0.05, 0.10, 1.6)))

    # ------------------------------------------------------------ window air conditioner

    def window_ac():
        W, H, D = 648.0, 428.0, 775.0
        white = skin("win-front", "#eceded", 0.36, coat=0.1, sss=0.05)
        sheet = skin("win-sheet", "#e4e6e6", 0.42, grain=0.8, depth=0.2)
        dark = skin("win-dark", "#17191b", 0.7)

        grey = skin("win-key", "#f4f5f5", 0.4)
        objs = []
        yf = -D / 2          # front of the fascia
        yc = yf + 92         # where the painted steel cabinet starts
        # cabinet
        cab = box("win-cab", (-W / 2 + 7, W / 2 - 7), (yc - 20, D / 2), (4, H - 6), sheet)

        def field(cx, cy, w, h, n, face, name):
            """A patch of stamped louvres: opening, dark inside, slanted strips."""
            out = []
            if face == "side":
                x = W / 2 - 7
                cut(cab, box("c", (x - 26, x + 6), (cx - w / 2, cx + w / 2), (cy - h / 2, cy + h / 2), None))
                out.append(box("d", (x - 25, x - 23), (cx - w / 2, cx + w / 2), (cy - h / 2, cy + h / 2), dark))
                for i in range(n):
                    z = cy - h / 2 + h * (i + 0.5) / n
                    out.append(kit.rbox("s", (h / n * 0.66, w, 1.1), (x - 3.0, cx, z), sheet, bevel=0, rot=(0, math.radians(30), 0)))
            else:
                z = H - 6
                cut(cab, box("c", (cx - w / 2, cx + w / 2), (cy - h / 2, cy + h / 2), (z - 26, z + 6), None))
                out.append(box("d", (cx - w / 2, cx + w / 2), (cy - h / 2, cy + h / 2), (z - 25, z - 23), dark))
                for i in range(n):
                    x = cx - w / 2 + w * (i + 0.5) / n
                    out.append(kit.rbox("s", (1.1, h, w / n * 0.8), (x, cy, z - 3.2), dark, bevel=0, rot=(0, math.radians(30), 0)))
            objs.append(join(name, out))

        for i, y in enumerate((yc + 206, yc + 268)):
            field(y, 330, 48, 90, 11, "side", f"win-vent-up{i}")
            field(y, 160, 48, 220, 26, "side", f"win-vent-lo{i}")
        for i, (z0, z1) in enumerate(((60, 140), (155, 235), (250, 330), (345, 405))):  # tall slots by the condenser
            for y in (yc + 520, yc + 552, yc + 584):
                cut(cab, box("c", (W / 2 - 20, W / 2), (y, y + 9), (z0, z1), None))
        objs.append(box("win-core", (-W / 2 + 40, W / 2 - 22), (yc + 330, D / 2 - 30), (30, H - 40), dark))
        for x in (-150, -30):
            field(x, yc + 150, 108, 118, 17, "top", "win-vent-top")
        soft(cab, 3.0, 3)
        objs.append(cab)
        for z in (30, 70):  # cabinet screws
            objs.append(kit.cyl("win-screw", 5.5, 3, (W / 2 - 6, yc + 16, z), kit.metal("win-screw", "#c7cacc", 0.3), rot=(0, R90, 0),
                                seg=32, bevel=0.8))

        # fascia: a deep moulding with slightly rounded front, two openings and a control pocket
        plan = [(-W / 2, yc), (W / 2, yc), (W / 2, yf + 34)] + bez((W / 2, yf + 34), (W / 2 - 3, yf + 10), (W / 2 - 26, yf + 7), 8)[1:]
        plan += bez((W / 2 - 26, yf + 7), (0, yf - 7), (-W / 2 + 26, yf + 7), 20)[1:]
        plan += bez((-W / 2 + 26, yf + 7), (-W / 2 + 3, yf + 10), (-W / 2, yf + 34), 8)[1:]
        fas = prism("win-fascia", plan, "z", 0, H, white)
        gx = (-W / 2 + 24, 98)      # intake grille
        gz = (46, H - 34)
        ox = (128, W / 2 - 26)      # outlet
        oz = (150, H - 32)
        cut(fas, prism("c", rrect(gx[1] - gx[0], gz[1] - gz[0], 7, sum(gx) / 2, sum(gz) / 2), "y", yf - 30, yf + 70))
        cut(fas, prism("c", rrect(ox[1] - ox[0], oz[1] - oz[0], (20, 8, 8, 20), sum(ox) / 2, sum(oz) / 2), "y", yf - 30, yf + 84))
        cut(fas, prism("c", rrect(ox[1] - ox[0] + 6, 104, 9, sum(ox) / 2, 76), "y", yf - 30, yf + 6.5))
        cut(fas, box("c", (111.4, 113.6), (yf - 20, yf + 14), (-5, H + 5), None))
        cut(fas, box("c", (111.4, 113.6), (yf - 20, yc + 5), (H - 5, H + 5), None))
        objs.append(soft(fas, 4.0, 4))
        # intake: 29 blades on four ribs, filter mesh behind
        parts = []
        n = 29
        gw, gc = gx[1] - gx[0], sum(gx) / 2
        for i in range(n):
            z = gz[0] + (gz[1] - gz[0]) * (i + 0.5) / n
            blade = prism("b", [(-9, -2.6), (-11, -1.2), (-10.4, 0.6), (6, 2.6), (7, 1.2), (-6, -2.4)], "x", -gw / 2, gw / 2, white)
            blade.location = (gc, yf + 13, z)
            parts.append(blade)
        for i in range(1, 6):
            x = gx[0] + gw * i / 6
            parts.append(box("r", (x - 1.6, x + 1.6), (yf + 14, yf + 30), gz, white))
        objs.append(join("win-grille", parts))
        mesh_m = skin("win-filter", "#33383b", 0.8)
        objs.append(box("win-filter", gx, (yf + 60, yf + 62), gz, mesh_m))
        shade = frame(rrect(gw + 4, gz[1] - gz[0] + 4, 7, gc, sum(gz) / 2), rrect(gw - 1, gz[1] - gz[0] - 1, 6, gc, sum(gz) / 2), "y",
                      yf + 26, yf + 60)  # the grey filter frame behind the blades
        shade.data.materials.append(mesh_m.mat)
        objs.append(shade)
        # outlet: ten broad blades, upright vanes and the fin block behind
        parts = []
        ow, oc = ox[1] - ox[0], sum(ox) / 2
        for i in range(12):
            z = oz[0] + (oz[1] - oz[0]) * (i + 0.5) / 12
            b = prism("b", [(-12, -4.2), (-14, -2.6), (-13, -0.8), (8, 4.4), (9, 2.6), (-8, -3.8)], "x", -ow / 2, ow / 2, white)
            b.location = (oc, yf + 19, z)
            parts.append(b)
        objs.append(join("win-outlet", parts))
        parts = []
        for i in range(9):
            v = box("v", (-0.9, 0.9), (-13, 13), (0, oz[1] - oz[0]), dark)
            v.location = (ox[0] + ow * (i + 0.5) / 9, yf + 52, sum(oz) / 2)
            v.rotation_euler = (0, 0, math.radians(24))
            parts.append(v)
        objs.append(join("win-vanes", parts))
        objs.append(box("win-duct", ox, (yf + 80, yf + 82), oz, dark))
        # control pocket: lit display, keys, captions
        cy = yf + 6.0
        cx = sum(ox) / 2
        objs.append(soft(prism("win-pocket", rrect(ow, 98, 7, cx, 76), "y", cy - 1.5, cy + 6, grey), 0.8, 2))
        objs.append(soft(prism("win-glass", rrect(88, 38, 4, cx, 98), "y", cy - 3.0, cy, kit.glass_black("win-glass", 0.04)), 0.8, 2))
        disp = kit.screen_mat("win-screen", kit.PAINT / "display.png", 4.0)
        objs.append(decal("win-display", 82, 32.8, (cx, cy - 3.3, 98), disp))
        s = ow / 1240.0
        keys = []
        for px, py, pw in ((190, 330, 170), (420, 330, 170), (190, 545, 170), (420, 545, 170), (650, 545, 170), (650, 330, 170),
                           (900, 330, 170)):
            keys.append(soft(prism("k", rrect(pw * s, 62 * s, 4, cx - ow / 2 + px * s, 68 - (py - 270) * s * 0.92), "y", cy - 3.2, cy, white),
                             0.6, 2))
        for k in keys:
            objs.append(k)
        objs.append(kit.cyl("win-power", 7.4, 3.4, (cx + ow / 2 - 20, cy - 2, 37), white, rot=(R90, 0, 0), seg=48, bevel=0.8))
        cap = picture("win-caps", "keys.png")
        objs.append(decal("win-caps", ow, 700 * s, (cx, cy - 1.7, 68 - (350 - 270) * s * 0.92), cap))
        # feet of the slide-out chassis
        objs.append(box("win-rail", (-W / 2 + 30, W / 2 - 30), (yc, D / 2 - 40), (-3, 6), sheet))
        return finish(objs, D)

    # ------------------------------------------------------------ ventilator and its wall control

    def ventilator():
        W, H, D = 578.0, 438.0, 356.0
        paint = skin("hrv-paint", "#e9ebec", 0.38, grain=0.7, depth=0.35, coat=0.1)
        galv = skin("hrv-damper", "#1f2123", 0.5)
        black = skin("hrv-black", "#17181a", 0.42, depth=0.1)
        rubber = skin("hrv-rubber", "#0f1011", 0.7)
        zinc = kit.metal("hrv-zinc", "#c5c9cb", 0.28)
        objs = []
        yf = -D / 2
        box_ = box("hrv-case", (-W / 2, W / 2), (yf + 24, D / 2), (0, H), paint)
        objs.append(soft(box_, 2.2, 3))
        # door: a folded pan that wraps the front, hung from two latches on top
        door = box("hrv-door", (-W / 2 - 2, W / 2 + 2), (yf, yf + 23), (-6, H + 3), paint)
        objs.append(soft(door, 3.2, 4))
        objs.append(box("hrv-gasket", (-W / 2 + 4, W / 2 - 4), (yf + 21, yf + 26), (4, H - 3), rubber))
        for sx in (-1, 1):  # case screws on the cheeks, rivets
            for z in (18, H - 18):
                for y in (yf + 46, D / 2 - 18):
                    objs.append(kit.cyl("hrv-screw", 4.6, 3, (sx * (W / 2 + 0.8), y, z), zinc, rot=(0, R90, 0), seg=28, bevel=0.7))
        # top: a galvanised pan with four duct collars
        objs.append(soft(box("hrv-top", (-W / 2 + 3, W / 2 - 3), (yf + 27, D / 2 - 3), (H, H + 2.2), paint), 0.8, 2))
        for x, y in ((-215, 84), (-105, -10), (76, 62), (214, 84)):
            c = kit.lathe("hrv-collar", [(66, 0), (82, 0), (82, 3), (69, 5), (66, 9), (66, 24), (69, 25), (69, 29), (64.5, 31), (63.5, 58),
                                         (61, 59), (60.6, 6), (60.6, 0)], black, seg=96, loc=(x, y, H + 2))
            c.scale = (0.86, 1.06, 1)  # oval collars, longer front to back
            objs.append(c)
            flap = kit.cyl("hrv-damper", 56, 1.6, (x, y, H + 31), galv, seg=72, rot=(0, math.radians(38), 0))
            flap.scale = (0.8, 1.0, 1)
            objs.append(flap)
            objs.append(kit.cyl("hrv-dark", 57, 1.0, (x, y, H + 3), rubber, seg=72))
            objs.append(kit.cyl("hrv-pin", 3.6, 14, (x, y - 71, H + 40), zinc, seg=24, rot=(R90, 0, 0), bevel=0.8))
        # terminal block for the controls: white housing, ten screws in two rows
        block = prism("hrv-block", [(yf + 34, 0), (yf + 92, 0), (yf + 92, 40), (yf + 80, 46), (yf + 34, 18)], "x", 92, 204, paint)
        block.location.z = H + 2
        objs.append(soft(block, 2.0, 3))
        for i in range(5):
            for j in range(2):
                y, z = yf + 48 + j * 18, H + 2 + 25.5 + j * 11
                screw = [kit.cyl("hrv-well", 5.6, 1.0, (0, 0, 0.9), rubber, seg=32),
                         kit.cyl("hrv-term", 4.4, 1.6, (0, 0, 1.3), zinc, seg=28, bevel=0.5),
                         kit.rbox("hrv-slot", (7, 1.1, 0.6), (0, 0, 2.0), rubber, bevel=0, rot=(0, 0, 0.3 + i + 2 * j))]
                objs += turn(screw, place(108 + i * 20, y, z + 0.6, rx=31))
        for sx in (-1, 1):  # draw latches
            x = sx * 224
            objs.append(soft(box("hrv-latch-base", (x - 17, x + 17), (yf + 30, yf + 78), (H + 2, H + 5), zinc), 0.8, 2))
            objs.append(soft(box("hrv-latch-arm", (x - 9, x + 9), (yf + 36, yf + 72), (H + 8, H + 12), zinc, rot=(math.radians(-7), 0, 0)), 1.2, 2))
            objs.append(kit.cyl("hrv-latch-pin", 3.4, 40, (x, yf + 58, H + 9), zinc, seg=24, rot=(0, R90, 0), bevel=0.8))
            objs.append(sweep("hrv-latch-bail", [(x - 12, yf + 56, H + 11), (x - 12, yf + 24, H + 13), (x - 10, yf + 9, H + 8),
                                                 (x + 10, yf + 9, H + 8), (x + 12, yf + 24, H + 13), (x + 12, yf + 56, H + 11)], 1.7, zinc))
            objs.append(soft(box("hrv-latch-keeper", (x - 14, x + 14), (yf + 3, yf + 15), (H + 2, H + 7), zinc), 1.2, 2))
        # drain spigots and feet
        for x in (-190, 190):
            for y in (yf + 70, D / 2 - 60):
                objs.append(kit.cyl("hrv-foot", 15, 16, (x, y, -8), rubber, seg=40, bevel=2.5))
        for x in (-90, 90):
            objs.append(kit.cyl("hrv-drain", 6.4, 15, (x, 40, -7), black, seg=32, bevel=0.8))
        objs.append(decal("hrv-model", 126, 21, (-190, yf - 0.4, 36), picture("hrv-model", "model.png")))

        # DXPL-03 control leaning on the door: grey two-part shell, LCD, six flat keys
        w, h, d = 150.0, 107.5, 24.0
        silver = skin("ctl-shell", "#aeb3b5", 0.42, depth=0.06)
        lower = skin("ctl-keys", "#a1a7a9", 0.42, depth=0.06)
        ctl = []
        shell = prism("ctl-shell", rrect(w, h, 5), "y", 0, d, silver)
        cut(shell, prism("c", rrect(117, 61, 2.5, 0, 12), "y", -5, 2.2))
        cut(shell, box("c", (-w, w), (-5, 1.3), (-23.0, -22.0), None))
        cut(shell, box("c", (-w, w), (-5, 1.3), (-42.4, -41.4), None))
        for i in range(1, 6):
            cut(shell, box("c", (-w / 2 + i * w / 6 - 0.45, -w / 2 + i * w / 6 + 0.45), (-5, 1.3), (-42, -22.4), None))
        ctl.append(soft(shell, 1.5, 3))
        ctl.append(soft(prism("ctl-back", rrect(w - 6, h - 6, 4), "y", d, d + 5, lower), 0.8, 2))
        lcd = picture("ctl-lcd", "lcd.png", alpha=False, rough=0.25, emit=0.55, coat=1.0)
        ctl.append(decal("ctl-lcd", 116, 60.3, (0, 1.9, 12), lcd))
        ctl.append(decal("ctl-print", w, h, (0, -0.25, 0), picture("ctl-print", "keys.png")))
        for i in range(12):
            ctl.append(box("ctl-vent", (-38 + i * 7 - 2.2, -38 + i * 7 + 2.2), (6, 18), (h / 2 - 0.4, h / 2 + 0.25), rubber))
        turn(ctl, place(130, yf - 44, h / 2 * math.cos(math.radians(16)) - 13, rx=-16))
        lead = sweep("ctl-lead", [(150, yf - 14, 30), (176, yf - 14, 6), (214, yf - 26, -13), (262, yf - 40, -13.4), (318, yf - 10, -13.4),
                                  (338, 60, -13.4), (334, 170, -13.4), (280, 250, -13.4), (150, 270, -13.4)], 2.6, paint)
        return finish(objs + ctl, 640, [lead])

    # ------------------------------------------------------------ wood stove

    def stove():
        cast = kit.Mat("stove-cast")
        cast.set(Base_Color=kit.lin("#2a2c2e"), Specular_IOR_Level=0.4)
        vec = kit.coord(cast, "Object", 1.0)
        cast.link(kit.maprange(cast, kit.noise(cast, vec, 0.3, 4.0), 0.3, 0.7, 0.54, 0.60), cast.bsdf.inputs["Roughness"])
        b = kit.bump(cast, kit.noise(cast, vec, 0.42, 4.0, 0.62), 0.55, 0.00012)
        cast.link(b.outputs["Normal"], cast.bsdf.inputs["Normal"])
        black = skin("stove-black", "#0b0b0c", 0.4, depth=0.05)
        inside = skin("stove-inside", "#1a1a1b", 0.75)
        brick = skin("stove-brick", "#c9b48f", 0.9, grain=0.3, depth=0.4, spec=0.2)
        soot = skin("stove-soot", "#4a3a2c", 0.95, grain=0.3, depth=0.4, spec=0.1)
        objs = []
        BW, H = 346.0, 600.0       # body width, height below the 10 mm top plate
        yb, ys, bow = 172.0, -112.0, 44.0   # back, front of the straight cheeks, bow of the front casting

        def plan(w, y0, y1, bw, r=10.0, n=28):
            """Straight sides, back at y1, a bowed front from y0."""
            fr = [(-w / 2 + r + (w - 2 * r) * i / n, y0 - bw * (1 - (2 * i / n - 1) ** 2) * 0.86 - bw * 0.14 *
                   (1 - abs(2 * i / n - 1) ** 8)) for i in range(n + 1)]
            left = bez((-w / 2, y0 + r * 1.2), (-w / 2, y0), fr[0], 6)
            right = bez(fr[-1], (w / 2, y0), (w / 2, y0 + r * 1.2), 6)
            return [(w / 2, y1), (-w / 2, y1)] + left[:-1] + fr + right[1:]

        def barrel(w, h, cx, cz, r, belly, n=10):
            """Rounded opening whose top and bottom bow outwards."""
            out = []
            for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
                for i in range(n + 1):
                    a = math.radians(a0 + 90 * i / n)
                    x = sx * (w / 2 - r) + r * math.cos(a)
                    z = sz * (h / 2 - r) + r * math.sin(a)
                    out.append((cx + x, cz + z + sz * belly * (1 - (2 * x / w) ** 2)))
                nx = {0: -1, 180: 1}.get(a0)
                if nx:  # intermediate points along the bowed edge
                    for i in range(1, 14):
                        x = (w / 2 - r) * (1 - 2 * i / 14) * (1 if a0 == 0 else -1)
                        out.append((cx + x, cz + sz * h / 2 + sz * belly * (1 - (2 * x / w) ** 2)))
            return out

        # steel body: two compartments
        body = prism("stove-body", plan(BW, ys + 6, yb, 6, 4), "z", 0, H, cast)
        cut(body, box("c", (-BW / 2 + 26, BW / 2 - 26), (-300, yb - 26), (250, H - 26), None))
        cut(body, box("c", (-BW / 2 + 12, BW / 2 - 12), (-300, yb - 12), (12, 206), None))
        objs.append(soft(body, 1.4, 2))
        # top plate with bowed front and the flue collar
        top = prism("stove-top", plan(374, ys - 8, yb + 2, bow, 16), "z", H, H + 11, cast)
        objs.append(soft(top, 3.2, 4))
        objs.append(kit.lathe("stove-collar", [(70, 0), (74, 0), (74, 5), (68, 8), (65, 12), (64, 51), (61.5, 52), (60.5, 50), (60.5, 0)],
                              cast, seg=96, loc=(0, yb - 134 + 5, H + 11)))
        objs.append(kit.cyl("stove-flue-dark", 60.5, 2, (0, yb - 129, H + 14), black, seg=64))

        def casting(name, z0, z1, hollow, opening, groove):
            """A bowed front casting: sunk surround, then the opening right through."""
            o = prism(name, plan(BW - 1, ys, ys + 24, bow, 14), "z", z0, z1, cast)
            sunk = prism("c", hollow, "y", -400, 100)
            keep(sunk, prism("c2", [(-300, -500), (300, -500), (300, ys + 9.5)] +
                             [(300 - 600 * i / 40, ys + 9.5 - bow * max(0.0, 1 - ((300 - 600 * i / 40) / (BW / 2 - 14)) ** 2) * 0.93)
                              for i in range(1, 40)] + [(-300, ys + 9.5)], "z", z0 - 40, z1 + 40))
            cut(o, sunk)
            cut(o, prism("c3", opening, "y", -400, 100))
            return soft(o, 3.6, 4, 28)

        # door
        wz, wh = 428, 246
        objs.append(casting("stove-door", 219, H - 9, barrel(312, wh + 46, -3, wz, 46, 14), barrel(262, wh, -3, wz, 26, 7), 0))
        # glass with its black printed border, sitting just behind the opening
        gy = ys + 0.5
        border = prism("stove-border", barrel(268, wh + 8, -3, wz, 28, 6), "y", gy, gy + 5, black)
        cut(border, prism("c", barrel(240, wh - 20, -3, wz, 18, 5), "y", gy - 10, gy + 20))
        objs.append(soft(border, 0.8, 2))
        glass = decal("stove-glass", 262, wh + 6, (-3, gy + 1.5, wz), clear("stove-glass", "#fff6ea", 0.015, 0.55))
        objs.append(glass)
        # lower casting with the store opening and the control button tab
        objs.append(casting("stove-low", 0, 215, barrel(306, 186, 0, 103, 44, 9), barrel(270, 134, 0, 88, 34, 5), 0))
        tab = prism("stove-tab", rrect(56, 30, 4, 0, 171), "y", ys - bow + 3, ys - bow + 30, black)
        objs.append(soft(tab, 1.6, 3))
        objs.append(kit.cyl("stove-button", 6.4, 3, (0, ys - bow + 2.2, 171), kit.metal("stove-button", "#b8bbbd", 0.25), rot=(R90, 0, 0),
                            seg=48, bevel=0.9))
        glow = kit.Mat("stove-led")
        glow.set(Base_Color=(0.02, 0.1, 0.6, 1), Emission_Color=(0.10, 0.36, 1.0, 1), Emission_Strength=9.0)
        objs.append(kit.cyl("stove-led", 2.4, 1.2, (0, ys - bow + 0.5, 171), glow, rot=(R90, 0, 0), seg=32))
        # handle: a hinge boss on the cheek and an upright cast grip
        hx = BW / 2
        objs.append(soft(box("stove-boss", (hx - 3, hx + 19), (ys - 6, ys + 12), (398, 418), cast), 4, 3))
        grip = prism("stove-grip", [(hx + 12, 300), (hx + 25, 302), (hx + 27, 330), (hx + 27, 408), (hx + 24, 420), (hx + 12, 420), (hx + 10, 408),
                                    (hx + 10, 312)], "y", ys - 12, ys + 8, black)
        objs.append(soft(grip, 4.0, 4))
        for z in (300, 520):  # panel screws on the cheek
            objs.append(kit.cyl("stove-screw", 5, 3, (hx + 0.2, 96, z), black, rot=(0, R90, 0), seg=28, bevel=0.8))

        # firebox: vermiculite bricks with the row of air holes, throat plate, front fence
        iy = yb - 28
        x0, x1, z0, z1 = -BW / 2 + 27, BW / 2 - 27, 251, H - 27
        back = box("stove-back", (x0, x1), (iy - 24, iy), (z0, z1), brick)
        for row, z in enumerate((452, 478)):
            for i in range(9):
                cut(back, kit.cyl("c", 4.6, 40, (-118 + i * 29.5, iy - 20, z), None, seg=20, rot=(R90, 0, 0)))
        cut(back, box("c", (-0.9, 0.9), (iy - 40, iy - 21), (z0, z1), None))
        objs.append(soft(back, 1.2, 2))
        for sx in (-1, 1):
            objs.append(soft(box("stove-side", (sx * (BW / 2 - 27) - (22 if sx > 0 else 0), sx * (BW / 2 - 27) + (0 if sx > 0 else 22)),
                                 (ys + 26, iy - 24), (z0, z1), brick), 1.2, 2))
        objs.append(kit.rbox("stove-throat", (x1 - x0 - 4, 190, 20), (0, 40, H - 74), brick, bevel=1.5, rot=(math.radians(-13), 0, 0)))
        objs.append(box("stove-floor", (x0, x1), (ys + 24, iy), (z0, z0 + 12), soot))
        fence = box("stove-fence", (x0 + 6, x1 - 6), (ys + 26, ys + 34), (z0 + 6, z0 + 74), black, bevel=2.5)
        objs.append(fence)

        # logs: rough split wood, charred on top, with glowing cracks
        def log(name, a, b_, r, seed, hot):
            m = kit.Mat(name)
            v = kit.coord(m, "Object", (0.012, 0.09, 0.09))
            n = kit.noise(m, v, 1.0, 9.0, 0.68)
            ramp = m.node("ShaderNodeValToRGB")
            ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.32, 0.72
            ramp.color_ramp.elements[0].color = (0.008, 0.006, 0.005, 1)
            ramp.color_ramp.elements[1].color = (0.12, 0.062, 0.03, 1)
            m.link(n, ramp.inputs["Fac"])
            m.link(ramp.outputs["Color"], m.bsdf.inputs["Base Color"])
            m.set(Roughness=0.92, Specular_IOR_Level=0.15)
            bb = kit.bump(m, n, 1.0, 0.0009)
            m.link(bb.outputs["Normal"], m.bsdf.inputs["Normal"])
            e = kit.noise(m, kit.coord(m, "Object", (0.03, 0.05, 0.05)), 1.0, 7.0, 0.72)
            m.link(kit.maprange(m, e, 0.62, 0.74, 0.0, hot), m.bsdf.inputs["Emission Strength"])
            m.set(Emission_Color=(1.0, 0.16, 0.018, 1))
            a, b_ = Vector(a), Vector(b_)
            L, ring, vs, fs = (b_ - a).length, 28, [], []
            rows = 26
            for i in range(rows + 1):
                for j in range(ring):
                    t = 2 * math.pi * j / ring
                    k = 1 + 0.10 * math.sin(3 * t + seed) + 0.06 * math.sin(7 * t + seed * 2 + i * 0.25) + 0.04 * math.sin(i * 1.1 + 5 * t)
                    if i in (0, rows):
                        k *= 0.93
                    vs.append((-L / 2 + L * i / rows, r * k * math.cos(t), r * k * 0.88 * math.sin(t)))
            for i in range(rows):
                for j in range(ring):
                    fs.append((i * ring + j, i * ring + (j + 1) % ring, (i + 1) * ring + (j + 1) % ring, (i + 1) * ring + j))
            fs += [tuple(range(ring)), tuple(range(len(vs) - 1, len(vs) - ring - 1, -1))]
            o = mesh(name, vs, fs, m, 50)
            d = b_ - a
            o.matrix_world = Matrix.Translation((a + b_) / 2) @ d.to_track_quat("X", "Z").to_matrix().to_4x4()
            return o

        objs.append(log("stove-log0", (-112, -8, 336), (78, -24, 322), 38, 1.3, 2.6))
        objs.append(log("stove-log1", (-104, 74, 330), (112, 62, 338), 32, 4.1, 3.2))
        # ember bed
        ember = kit.Mat("stove-ember")
        ev = kit.coord(ember, "Object", 0.16)
        e = kit.noise(ember, ev, 1.0, 5.0, 0.7)
        ember.set(Base_Color=(0.03, 0.02, 0.018, 1), Roughness=0.95, Emission_Color=(1.0, 0.2, 0.02, 1))
        ember.link(kit.maprange(ember, e, 0.5, 0.64, 0.0, 14.0), ember.bsdf.inputs["Emission Strength"])
        import random
        rnd = random.Random(5)
        bits = []
        for i in range(120):
            s = rnd.uniform(7, 17)
            bits.append(kit.rbox("e", (s, s * rnd.uniform(0.6, 1), s * rnd.uniform(0.5, 0.9)),
                                 (rnd.uniform(-116, 116), rnd.uniform(-70, 100), 278 + rnd.uniform(0, 20)), ember, bevel=s * 0.12, seg=1,
                                 rot=(rnd.uniform(0, 3), rnd.uniform(0, 3), rnd.uniform(0, 3))))
        objs.append(join("stove-embers", bits))
        # flames: glowing sheets that add light and hide nothing
        for i, (x, y, z, w, h, k) in enumerate(((0, 96, 340, 226, 200, 3.0), (-16, 24, 326, 216, 180, 3.6), (76, -52, 296, 54, 96, 3.2))):
            m = kit.Mat(f"stove-flame{i}")
            tex = m.node("ShaderNodeTexImage")
            tex.image = kit.image(kit.PAINT / f"flame{i}.png")
            tex.extension = "CLIP"
            em = m.node("ShaderNodeEmission")
            em.inputs["Strength"].default_value = k
            gold = m.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
            gold.inputs["Factor"].default_value = 1.0
            gold.inputs["B"].default_value = (1.0, 0.74, 0.17, 1)
            m.link(tex.outputs["Color"], gold.inputs["A"])
            m.link(gold.outputs["Result"], em.inputs["Color"])
            tr = m.node("ShaderNodeBsdfTransparent")
            mix = m.node("ShaderNodeMixShader")  # bright gas hides what is behind it, thin gas does not
            m.link(kit.maprange(m, tex.outputs["Color"], 0.02, 0.6, 0.0, 0.92), mix.inputs["Fac"])
            m.link(tr.outputs["BSDF"], mix.inputs[1])
            m.link(em.outputs["Emission"], mix.inputs[2])
            m.link(mix.outputs["Shader"], m.nt.nodes["Material Output"].inputs["Surface"])
            f = decal("stove-flame", w, h, (x, y, z + h / 2), m, rot=(R90, 0, math.pi if i == 1 else 0))
            objs.append(f)
        out = finish(objs, 671)
        s = 80.0 / 671 * 0.001
        lo, hi = kit.bounds(out[0])
        mid = ((x0 + x1) / 2, 0, 0)
        # firelight, carried with the stove
        for (x, y, z, e) in ((-50, 30, 420, 0.0062), (55, 30, 430, 0.0075), (0, -60, 350, 0.002)):
            zc = (H + 11 + 52) / 2
            lamp = kit.point("stove-light", (x * s, (y - (yb + 2 + (ys - 8 - bow)) / 2) * s, (z - zc) * s), e, 0.0035, (1.0, 0.30, 0.045))
            kit.extras.append(lamp)
        return out

    # ------------------------------------------------------------ attic fan and its control hub

    def attic_fan():
        red = skin("fan-red", "#c8161d", 0.26, depth=0.05, coat=0.7)
        steel_ = kit.metal("fan-steel", "#b9bec1", 0.34)
        zinc = kit.metal("fan-zinc", "#c9cdcf", 0.26)
        wire = skin("fan-wire", "#121314", 0.32, depth=0.0, coat=0.4)
        black = skin("fan-black", "#1b1c1e", 0.46, depth=0.12)
        gloss = skin("fan-lid", "#131416", 0.22, depth=0.02, coat=0.5)
        rubber = skin("fan-rubber", "#0e0f10", 0.7)
        Rb, L = 210.0, 254.0
        fan = []  # built along Z (mouth at +Z), then laid down
        prof = []

        def bead(z):
            return [(Rb, z - 7), (Rb + 3, z - 4.5), (Rb + 5.2, z), (Rb + 3, z + 4.5), (Rb, z + 7)]

        outer = [(Rb, 0)] + bead(34) + bead(74) + bead(140) + bead(196) + [(Rb, L - 6), (Rb + 2.6, L - 4), (Rb + 3.4, L - 1.5),
                                                                          (Rb + 1.8, L + 0.8), (Rb - 1.6, L)]
        inner = [(r - 1.8, z) for r, z in reversed(outer[:-3])]
        fan.append(kit.lathe("fan-barrel", outer + inner + [(Rb, 0)], red, seg=200))
        for a in (166, 122, 58, 14):  # gable brackets at the back
            tabs = prism("fan-tab", rrect(38, 92, (17, 17, 3, 3)), "y", 0, 2.6, red)
            cut(tabs, kit.cyl("c", 6.2, 20, (0, 0, 22), None, rot=(R90, 0, 0), seg=28))
            cut(tabs, box("c", (-3, 3), (-10, 10), (22, 37), None))
            soft(tabs, 0.8, 2)
            leaf = soft(box("fan-leaf", (-19, 19), (0, 2.6), (0, 46), red), 0.8, 2)
            turn([tabs], Matrix.Translation((0, Rb + 44, 2)) @ Matrix.Rotation(-R90, 4, "X"))
            turn([leaf], Matrix.Translation((0, Rb + 0.5, 0)))
            riv = [kit.cyl("fan-rivet", 4, 3, (x, Rb + 3.6, z), zinc, rot=(R90, 0, 0), seg=24, bevel=1) for x in (-9, 9) for z in (14, 34)]
            turn([tabs, leaf] + riv, Matrix.Rotation(math.radians(a - 90), 4, "Z"))
            fan += [tabs, leaf] + riv
        # motor on three pressed arms
        mz = 128.0
        fan.append(kit.lathe("fan-motor", [(0, mz - 62), (58, mz - 62), (66, mz - 56), (69, mz - 48), (69, mz + 40), (0, mz + 40)], black, seg=96))
        bell = kit.lathe("fan-bell", [(0, mz + 78), (20, mz + 78), (24, mz + 74), (46, mz + 71), (62, mz + 64), (70, mz + 52), (71, mz + 36), (0, mz + 36)],
                         steel_, seg=120)
        for i in range(16):
            a = 2 * math.pi * i / 16
            c = prism("c", rrect(30, 6.5, 3, 47, 0), "z", mz + 46, mz + 110)
            c.rotation_euler = (0, 0, a)
            bpy.context.view_layer.update()
            cut(bell, c)
        fan.append(soft(bell, 1.0, 2))
        fan.append(kit.cyl("fan-bell-dark", 60, 6, (0, 0, mz + 44), rubber, seg=64))
        fan.append(kit.cyl("fan-cap", 17, 4, (0, 0, mz + 79), steel_, seg=64, bevel=1.4))
        fan.append(kit.lathe("fan-strap", [(70, mz - 20), (72.4, mz - 20), (72.4, mz + 12), (70, mz + 12)], steel_, seg=96))
        for k in range(3):
            a = math.radians(90 + 120 * k)
            arm = prism("fan-arm", [(-13, 0), (13, 0), (13, 3), (10.5, 3), (10.5, 12), (13, 12), (13, 15), (-13, 15), (-13, 12), (-10.5, 12), (-10.5, 3),
                                    (-13, 3)], "x", 68, Rb - 3, steel_)
            soft(arm, 0.7, 2)
            foot = soft(box("fan-arm-foot", (Rb - 5, Rb - 2.2), (-15, 15), (-6, 30), steel_), 0.6, 2)
            bolts = [kit.cyl("fan-bolt", 6, 6, (Rb + 3.6, y, 7), zinc, rot=(0, R90, 0), seg=6, bevel=0.6) for y in (0,)]
            bolts += [kit.cyl("fan-bolt", 5.5, 6, (90, 0, 17), zinc, seg=6, bevel=0.6) for i in range(1)]
            turn([arm, foot] + bolts, Matrix.Translation((0, 0, mz - 12)) @ Matrix.Rotation(a, 4, "Z"))
            fan += [arm, foot] + bolts
        # run capacitor on the strap
        cap = kit.cyl("fan-capacitor", 19, 70, (0, 0, 0), steel_, seg=56, bevel=2.5)
        capc = kit.cyl("fan-cap-boot", 20, 20, (0, 0, 36), rubber, seg=56, bevel=4)
        turn([cap, capc], Matrix.Translation((-66, 66, mz + 14)) @ Matrix.Rotation(math.radians(-45), 4, "Z") @ Matrix.Rotation(R90, 4, "Y"))
        fan += [cap, capc]
        fan.append(sweep("fan-motor-lead", [(-60, 84, mz + 16), (-70, 104, mz + 4), (-104, 124, mz + 10), (-128, 136, mz + 4), (-132, 136, mz - 14)], 4.2, rubber))
        # blades: four pitched steel petals behind the motor
        hubz = 38.0
        fan.append(kit.cyl("fan-hub", 34, 26, (0, 0, hubz), steel_, seg=64, bevel=3))
        for k in range(4):
            vs, fs = [], []
            nr, nt = 14, 12
            for i in range(nr + 1):
                r = 30 + (Rb - 14 - 30) * i / nr
                f = i / nr
                half = math.radians(17 + 17 * math.sin(math.pi * min(1, f * 0.9 + 0.12)))
                for j in range(nt + 1):
                    u = 2 * j / nt - 1
                    a = u * half + 0.12 * f
                    vs.append((r * math.cos(a), r * math.sin(a), hubz + u * (30 - 8 * f) - 7 * (1 - u * u)))
            for i in range(nr):
                for j in range(nt):
                    p = i * (nt + 1) + j
                    fs.append((p, p + 1, p + nt + 2, p + nt + 1))
            bl = mesh("fan-blade", vs, fs, steel_, 60)
            so = bl.modifiers.new("t", "SOLIDIFY")
            so.thickness = 1.6
            bl.rotation_euler = (0, 0, 2 * math.pi * k / 4 + 0.35)
            fan.append(bl)
        # wire guard over the mouth: three rings, eight spokes, hooked ends
        gz = L + 10
        for r, dz in ((196, 0), (132, 5), (72, 8)):
            fan.append(kit.torus("fan-ring", r, 2.3, (0, 0, gz + dz), wire, seg=160, ring=12))
        for k in range(8):
            a = 2 * math.pi * k / 8 + 0.2
            pts = [(26, 0, gz + 12), (72, 0, gz + 10.5), (132, 0, gz + 7.4), (196, 0, gz + 3)]
            if k % 2 == 0:
                pts += [(Rb + 7, 0, gz - 4), (Rb + 9, 0, gz - 26)]
            sp = sweep("fan-spoke", pts, 2.2, wire, per=6)
            sp.rotation_euler = (0, 0, a)
            fan.append(sp)
            if k % 2 == 0:
                clip = kit.cyl("fan-clip", 7, 8, (Rb + 7, 0, gz - 26), rubber, rot=(0, R90, 0), seg=24, bevel=1.5)
                turn([clip], Matrix.Rotation(a, 4, "Z"))
                fan.append(clip)
        fan.append(kit.cyl("fan-boss", 27, 5, (0, 0, gz + 13), wire, seg=72, bevel=1.6))
        fan.append(kit.torus("fan-boss-ring", 21, 1.0, (0, 0, gz + 15.6), zinc, seg=72, ring=10))
        # lay it on its side, mouth to the viewer, turned a little
        turn(fan, Matrix.Translation((60, 60, Rb + 5.2)) @ Matrix.Rotation(math.radians(34), 4, "Z") @ Matrix.Rotation(R90, 4, "X"))

        # IT-AF-SMT hub: hinged lid with its own key strip, one closing screw, knock-outs below
        hub = []
        w, h, d = 150.0, 150.0, 52.0
        base = prism("hub-base", rrect(w, h, 15), "y", 12, d, black)
        hub.append(soft(base, 2.0, 3))
        lid = prism("hub-lid", rrect(w + 1.5, h + 1.5, 15.5), "y", 0, 11, black)
        cut(lid, box("c", (-w, w), (-6, 2.4), (-32.2, -29.2), None))
        cut(lid, prism("c", rrect(15, 24, (7.4, 7.4, 1, 1), 0, -h / 2 + 7), "y", -5, 6))
        hub.append(soft(lid, 2.0, 4))
        hub.append(soft(prism("hub-face", rrect(w - 5, 98, (13, 13, 2, 2), 0, 23), "y", -1.4, 3, gloss), 0.9, 3))
        hub.append(kit.cyl("hub-screw", 4.6, 5, (0, 5.0, -h / 2 + 8), zinc, rot=(R90, 0, 0), seg=40, bevel=1.0))
        hub.append(box("hub-screw-slot", (-3.4, 3.4), (2.2, 2.7), (-h / 2 + 7.5, -h / 2 + 8.5), rubber))
        hub.append(box("hub-screw-slot", (-0.5, 0.5), (2.2, 2.7), (-h / 2 + 4.6, -h / 2 + 11.4), rubber))
        for x in (-41, 41):  # hinge knuckles
            hub.append(soft(box("hub-hinge", (x - 9.5, x + 9.5), (3, 26), (h / 2 - 6, h / 2 + 13), black), 2.4, 3))
            hub.append(kit.cyl("hub-pin", 3.6, 21, (x, 9, h / 2 + 7), rubber, rot=(0, R90, 0), seg=28, bevel=0.6))
        hub.append(decal("hub-keys", w - 8, (w - 8) / 3, (0, -0.5, -51), picture("hub-keys", "keys.png")))
        hub.append(decal("hub-name", 118, 23.6, (0, -1.75, 24), picture("hub-name", "name.png", rough=0.35)))
        s = (w - 8) / 1500
        for i, (px, col) in enumerate(((235, (1.0, 0.05, 0.03, 1)), (535, None), (985, (0.1, 0.4, 1.0, 1)), (1270, None))):
            m = kit.Mat(f"hub-led{i}")
            m.set(Base_Color=(0.12, 0.12, 0.13, 1), Roughness=0.3)
            if col:
                m.set(Emission_Color=col, Emission_Strength=9.0)
            hub.append(kit.cyl("hub-led", 1.9, 1.4, (-(w - 8) / 2 + px * s, -0.2, -36.5), m, rot=(R90, 0, 0), seg=28, bevel=0.4))
        # the hub leans back on its hinge side; its flex runs up into the fan
        turn(hub, place(-168, -262, h / 2 * math.cos(math.radians(14)) + 1, rx=-14, rz=-8))
        cable = sweep("fan-cable", [(-196, -200, 58), (-214, -168, 30), (-228, -108, 9), (-190, -58, 8), (-120, -44, 9), (-52, -56, 34), (-22, -40, 96),
                                    (4, -10, 150)], 6.5, rubber, ring=16)
        objs = fan + hub + [cable]
        return finish(objs, 640)

    # ------------------------------------------------------------ compressor soft starter

    def soft_starter():
        abs_ = skin("ss-abs", "#c9ccca", 0.45, depth=0.12, sss=0.05)
        lid = clear("ss-lid", "#f5f7f7", 0.02, 0.9)
        steel_ = kit.metal("ss-steel", "#c9cdcf", 0.24)
        gland = skin("ss-gland", "#e3e5e3", 0.38, depth=0.05, sss=0.05)
        rubber = skin("ss-rubber", "#1c1d1f", 0.7)
        pcb = skin("ss-pcb", "#10231b", 0.35, depth=0.0, coat=0.6)
        blk = skin("ss-part", "#151618", 0.4)
        W, L, H = 82.0, 150.0, 62.0  # box: X wide, Y long (gland at -Y), Z tall
        lz = 40.0
        objs = []
        case = prism("ss-case", rrect(W, L, 7), "z", 0, lz, abs_)
        cut(case, prism("c", rrect(W - 6, L - 6, 5), "z", 3, lz + 5))
        objs.append(soft(case, 1.1, 3))
        fl = prism("ss-flange", rrect(W - 6, L + 38, 5), "z", 0, 3.6, abs_)
        for sx in (-1, 1):
            for sy in (-1, 1):
                cut(fl, kit.cyl("c", 2.7, 20, (sx * 27, sy * (L / 2 + 11), 2), None, seg=28))
        objs.append(soft(fl, 0.9, 2))
        objs.append(soft(frame(rrect(W + 2.4, L + 2.4, 8), rrect(W - 5, L - 5, 5), "z", lz - 4, lz), 0.8, 2))
        objs[-1].data.materials.append(abs_.mat)
        seal = frame(rrect(W - 1, L - 1, 6), rrect(W - 6, L - 6, 5), "z", lz, lz + 0.8)
        seal.data.materials.append(rubber.mat)
        objs.append(seal)
        # smoked clear lid, hollow, with four captive screws in corner posts
        cover = prism("ss-cover", rrect(W + 2, L + 2, 8), "z", lz + 0.8, H, lid)
        cut(cover, prism("c", rrect(W - 3, L - 3, 5.5), "z", lz - 5, H - 2.4))
        objs.append(soft(cover, 1.3, 3))
        for sx in (-1, 1):
            for sy in (-1, 1):
                x, y = sx * (W / 2 - 6), sy * (L / 2 - 6)
                post = kit.cyl("ss-post", 5, H - lz - 3, (x, y, (H + lz) / 2), lid, seg=36)
                objs.append(post)
                objs.append(kit.cyl("ss-screw", 3.7, 2.4, (x, y, H - 0.9), steel_, seg=40, bevel=0.6))
                objs.append(kit.cyl("ss-shank", 1.7, 18, (x, y, H - 11), steel_, seg=20))
                for r in (0, 1):
                    objs.append(kit.rbox("ss-cross", (4.2, 0.9, 0.5), (x, y, H + 0.15), rubber, bevel=0, rot=(0, 0, 0.6 + r * R90)))
        # inside: board, relay, start and run capacitors, triac on its plate, wires
        objs.append(box("ss-board", (-W / 2 + 7, W / 2 - 7), (-L / 2 + 26, L / 2 - 8), (17, 18.6), pcb))
        blue = skin("ss-blue", "#1f3f86", 0.35, depth=0, coat=0.4)
        objs.append(soft(box("ss-relay", (-30, -6), (22, 54), (18.6, 40), blk), 1.0, 2))
        objs.append(soft(box("ss-relay2", (-2, 20), (30, 52), (18.6, 37), blue), 1.0, 2))
        for x, y, r, h in ((18, -36, 11, 24), (-20, -30, 9, 26), (24, 4, 7, 18), (26, 58, 6, 15)):
            objs.append(kit.cyl("ss-cap", r, h, (x, y, 18.6 + h / 2), blk, seg=56, bevel=1.4))
            objs.append(kit.cyl("ss-cap-top", r - 1.6, 0.4, (x, y, 18.7 + h), steel_, seg=48))
        import random
        rnd = random.Random(11)
        chips = []
        for i in range(46):
            a, b = rnd.uniform(1.5, 5), rnd.uniform(1.5, 4)
            chips.append(kit.rbox("chip", (a, b, 1.6), (rnd.uniform(-30, 30), rnd.uniform(-44, 62), 19.2), rnd.choice((blk, steel_, blue)), bevel=0.2,
                                  seg=1))
        objs.append(join("ss-chips", chips))
        tones = [("blk", "#191a1c", 2.5), ("wht", "#e8e8e4", 2.5), ("brn", "#6b3f22", 2.5), ("org", "#d9641a", 2.5)]
        wires = []
        gy = -L / 2
        for i, (n, col, r) in enumerate(tones):
            m = skin(f"ss-wire-{n}", col, 0.38, depth=0.02, coat=0.2)
            ox, oz = 4.2 - 2.8 * i, (2.6, -2.6)[i % 2]
            inner = [(ox, gy - 6, 21 + oz), (ox, gy + 12, 22 + oz), (ox * 3 + (i - 1.5) * 5, gy + 30, 31), ((i - 1.5) * 13, gy + 50, 34 - i),
                     ((i - 1.5) * 15, gy + 74, 24)]
            wires.append(sweep(f"ss-in-{n}", inner, r, m))
            R = 30 + i * 9.5  # the leads curl round in a bundle and lie beside the box, outermost last
            outer = [(ox, gy - 4, 21 + oz), (ox, gy - 38, 20 + oz)]
            for a, z in ((158, 15 + oz * 0.8), (128, 8 + oz * 0.4), (100, 3.4), (70, r + 0.2), (40, r + 0.1), (12, r + 0.1)):
                a = math.radians(a)
                outer.append((ox + R + R * math.cos(a), gy - 40 - R * math.sin(a), z))
            top = gy + (62, 104, 40, 82)[i]
            outer += [(2 * R + 3, gy - 20, r + 0.1), (2 * R + (6, 8, 13, 20)[i], (gy - 20 + top) / 2, r + 0.1),
                      (2 * R + (3, 6, 16, 32)[i], top, r + 0.1)]
            fan_x, end_y = outer[-1][:2]
            wires.append(sweep(f"ss-out-{n}", outer, r, m))
            # crimped, insulated push-on terminal
            d = Vector((outer[-1][0] - outer[-2][0], outer[-1][1] - outer[-2][1], 0)).normalized()
            q = d.to_track_quat("X", "Z").to_matrix().to_4x4()
            boot_m = skin(f"ss-boot-{n}", "#2c62b8" if i % 2 else "#d8b21f", 0.35, coat=0.3, sss=0.1)
            boot = kit.cyl("ss-boot", 3.6, 12, (5, 0, 0.9), boot_m, rot=(0, R90, 0), seg=36, bevel=0.8)
            blade = soft(box("ss-spade", (10, 20), (-3.4, 3.4), (0.4, 1.4), steel_), 0.3, 2)
            turn([boot, blade], Matrix.Translation((fan_x, end_y, r)) @ q)
            wires += [boot, blade]
        # cable gland: hex body, ribbed dome nut, dark seal
        G = [kit.cyl("ss-g-hex", 17.5, 9, (0, 0, 4.5), gland, seg=6, bevel=1.0), kit.cyl("ss-g-neck", 13, 8, (0, 0, 11), gland, seg=64)]
        dome = kit.lathe("ss-g-dome", [(0, 12), (16, 12), (16.5, 13), (16.5, 25), (15.5, 29), (12.5, 33), (9.4, 34.5), (8.6, 34), (8.6, 20), (0, 20)],
                         gland, seg=96)
        for i in range(18):
            a = 2 * math.pi * i / 18
            G.append(kit.rbox("ss-g-rib", (1.6, 2.6, 12), (16.4 * math.cos(a), 16.4 * math.sin(a), 19.5), gland, bevel=0.6, seg=2, rot=(0, 0, a)))
        G += [dome, kit.cyl("ss-g-seal", 8.7, 10, (0, 0, 28.5), rubber, seg=48)]
        turn(G, Matrix.Translation((0, gy, 21)) @ Matrix.Rotation(R90, 4, "X"))
        objs += G
        vent = [kit.cyl("ss-vent", 6, 4, (0, 0, 2), gland, seg=40, bevel=1.0), kit.cyl("ss-vent2", 3.6, 5, (0, 0, 2.6), steel_, seg=32, bevel=0.6)]
        turn(vent, Matrix.Translation((-29, gy, 22)) @ Matrix.Rotation(R90, 4, "X"))
        objs += vent
        # printed card under the lid
        card = kit.rbox("ss-card", (58, 82.3, 0.5), (0, 27, H - 3.4), skin("ss-card", "#efefec", 0.5, depth=0), bevel=0)
        objs.append(card)
        objs.append(decal("ss-label", 58, 82.2, (0, 27, H - 3.1), picture("ss-label", "label.png", alpha=False, rough=0.4), rot=(0, 0, 0)))
        return finish(objs + wires, 275)

    # ------------------------------------------------------------ countertop ice maker

    def ice_maker():
        W, D, H = 222.0, 313.0, 320.0
        body_m = steel("ice-steel", "#968f93", 0.34, streak=(0.004, 0.004, 1.1), aniso=0.35, mark=0.05, depth=0.9)
        black = skin("ice-black", "#111214", 0.24, depth=0.03, coat=0.5)
        glossb = kit.glass_black("ice-glass", 0.05)
        chrome = kit.metal("ice-chrome", "#d6dadd", 0.12)
        white = skin("ice-white", "#e4ebf2", 0.4, coat=0.1, sss=0.15)
        inner = skin("ice-inner", "#dde4ea", 0.4, sss=0.2)
        lid_m = clear("ice-lid", "#f7f9fd", 0.02, 0.9)
        dark = skin("ice-dark", "#0c0d0e", 0.7)
        objs = []
        yf, yb = -D / 2, D / 2

        def plan(g=0.0, front=0.0, bow=9.0, rf=34.0, rb=14.0):
            """Footprint: rounded front corners, a lightly bowed front, tighter rear corners."""
            w = W / 2 - g
            y0, y1 = yf + bow + g + front, yb - g
            rf, rb = max(rf - g, 3), max(rb - g, 2)
            pts = [(w, y1 - rb)] + arc(w - rb, y1 - rb, rb, 0, 90, 6)[1:] + arc(-w + rb, y1 - rb, rb, 90, 180, 6)
            pts += arc(-w + rf, y0 + rf, rf, 180, 270, 10)
            n = 14
            pts += [(-w + rf + (2 * w - 2 * rf) * i / n, y0 - bow * math.sin(math.pi * i / n)) for i in range(1, n)]
            pts += arc(w - rf, y0 + rf, rf, 270, 360, 10)
            return pts

        def slope(y):
            """Height of the steel's top edge: level at the back, falling towards the front."""
            f = (y - yf) / D
            return 238 + 48 * min(1.0, f / 0.95)

        # steel wrap, sliced by the sloping line
        wrap = prism("ice-wrap", plan(2.0), "z", 8, 330, body_m)
        cut(wrap, prism("c", plan(4.0), "z", 100, 400))
        cut(wrap, prism("c", [(yf - 20, slope(yf - 20) - 2), (yb + 20, slope(yb + 20) - 2), (yb + 20, 500), (yf - 20, 500)], "x", -300, 300))
        # oval vents low at the back of both cheeks
        for sx in (-1, 1):
            holes = []
            for r in range(11):
                for k in range(6):
                    y = yb - 34 - k * 11.5 - (r % 2) * 5.7
                    z = 60 + r * 11.2
                    holes.append(prism("h", [(y + 4.3 * math.cos(t) * 0.86 - 2.2 * math.sin(t), z + 4.3 * math.cos(t) * 0.5 + 2.2 * math.sin(t))
                                             for t in (2 * math.pi * i / 14 for i in range(14))], "x", sx * W / 2 - 6, sx * W / 2 + 4))
            cut(wrap, join("holes", holes))
            objs.append(box("ice-vent-dark", (sx * (W / 2 - 7), sx * (W / 2 - 5.5)), (yb - 104, yb - 22), (50, 184), dark))
            cut(wrap, box("c", (sx * W / 2 - 3, sx * W / 2 + 1), (yb - 118.7, yb - 118.0), (0, 400), None))
        objs.append(soft(wrap, 0.7, 2))
        objs.append(soft(prism("ice-base", plan(5), "z", 0, 9, black), 2, 2))
        for sx in (-1, 1):
            for y in (yf + 50, yb - 40):
                objs.append(kit.cyl("ice-foot", 11, 6, (sx * 74, y, -2), dark, seg=36, bevel=1.2))

        ye = yf + 0.58 * D       # where the lid meets the black rear housing
        # white rim that carries the lid
        rim = prism("ice-rim", plan(-0.6), "z", 150, 400, white)
        cut(rim, prism("c", plan(11), "z", 100, 500))
        keep(rim, prism("c", [(yf - 20, slope(yf - 20) - 3), (yb + 20, slope(yb + 20) - 3), (yb + 20, slope(yb + 20) + 9), (yf - 20, slope(yf - 20) + 9)],
                        "x", -300, 300))
        objs.append(soft(rim, 1.6, 3))
        # ice compartment: pale tub, basket with slots, evaporator shroud, ice
        tub = prism("ice-tub", plan(11.5), "z", 118, 340, inner)
        well = prism("c", plan(15), "z", 124, 500)
        keep(well, box("c", (-W, W), (-D, ye + 26), (0, 600), None))
        cut(tub, well)
        cut(tub, prism("c", [(yf - 20, slope(yf - 20) - 1), (ye + 26, slope(ye + 26) - 1), (ye + 26, 230), (yb + 20, 230), (yb + 20, 500),
                             (yf - 20, 500)], "x", -300, 300))
        objs.append(soft(tub, 1.0, 2))
        basket = prism("ice-basket", rrect(158, 118, 22, 0, yf + 88), "z", 150, 232, white)
        cut(basket, prism("c", rrect(152, 112, 19, 0, yf + 88), "z", 153, 400))
        for i in range(7):
            cut(basket, prism("c", rrect(9, 46, 4.4, -60 + i * 20, 194), "y", yf + 20, yf + 36))
            cut(basket, prism("c", rrect(9, 46, 4.4, -60 + i * 20, 194), "y", yf + 140, yf + 156))
        objs.append(soft(basket, 1.0, 2))
        ice = kit.Mat("ice-cube")
        ice.set(Base_Color=(0.93, 0.97, 1.0, 1), Roughness=0.1, Transmission_Weight=0.7, IOR=1.31, Coat_Weight=0.5)
        ice.set(Subsurface_Weight=0.25, Subsurface_Radius=(0.002, 0.002, 0.002), Subsurface_Scale=0.002)
        import random
        rnd = random.Random(3)
        cubes = []
        for i in range(104):
            lay = i // 28
            c = kit.lathe("cube", [(0, 0), (5, 0.4), (9.5, 4), (12, 12), (12.6, 24), (11.8, 26), (7.5, 26), (6.8, 14), (0, 10)], ice, seg=28)
            c.matrix_world = Matrix.Translation((rnd.uniform(-60, 60), yf + 88 + rnd.uniform(-40, 40), 164 + lay * 17 + rnd.uniform(-3, 3))) @ \
                Matrix.Rotation(rnd.uniform(0, 6.3), 4, "Z") @ Matrix.Rotation(rnd.uniform(0.4, 2.6), 4, "X")
            cubes.append(c)
        objs.append(join("ice-cubes", cubes))
        shroud = prism("ice-shroud", [(ye - 44, 236), (ye - 40, 256), (ye + 24, 268), (ye + 24, 214), (ye - 30, 214)], "x", -78, 78, inner)
        for i in range(5):
            cut(shroud, box("c", (-58 + i * 29 - 4, -58 + i * 29 + 4), (ye - 60, ye - 22), (200, 250), None))
        objs.append(soft(shroud, 2.0, 3))
        for i in range(5):  # chilled fingers
            objs.append(kit.cyl("ice-finger", 4.2, 34, (-58 + i * 29, ye - 26, 216), chrome, seg=32, bevel=1.5))
        objs.append(soft(box("ice-shovel", (-70, 70), (ye - 52, ye - 47), (222, 236), white), 1.0, 2))

        def cap_profile(y0, y1, lift, thick, n=16, drop=0.0):
            up = [(y0 + (y1 - y0) * i / n, slope(y0 + (y1 - y0) * i / n) + lift) for i in range(n + 1)]
            return up + [(y, z - thick) for y, z in reversed(up)]

        # black rear housing, taller than the lid, with the control strip in its sloping top
        rear = prism("ice-rear", plan(-0.2), "z", 150, 420, black)
        top = [(ye, slope(ye) + 4), (ye + 2, slope(ye) + 24), (ye + 8, slope(ye) + 29), (yb - 12, 318), (yb + 8, 316), (yb + 8, slope(yb) - 2)]
        keep(rear, prism("c", top, "x", -300, 300))
        objs.append(soft(rear, 4.5, 5))
        a = math.atan2(318 - (slope(ye) + 29), (yb - 12) - (ye + 8))
        cy = (ye + 8 + yb - 12) / 2 + 2
        cz = (slope(ye) + 29 + 318) / 2
        strip = [soft(prism("ice-strip-rim", rrect(156, 40, 13), "z", -1, 1.5, chrome), 0.7, 3),
                 soft(prism("ice-strip", rrect(152.5, 36.5, 11.4), "z", -1, 2.0, glossb), 0.5, 3),
                 decal("ice-keys", 146, 36.1, (0, 0, 2.25), picture("ice-keys", "keys.png", emit=0.35), rot=(0, 0, 0))]
        turn(strip, Matrix.Translation((0, cy, cz)) @ Matrix.Rotation(a, 4, "X"))
        objs += strip
        # clear lid: hollow moulding with a raised lip, wrapping round the housing's front corners
        lid = prism("ice-lid", plan(-1.6), "z", 150, 420, lid_m)
        lift = 27
        keep(lid, prism("c", [(yf - 20, slope(yf - 20) + 9.5), (ye + 12, slope(ye + 12) + 9.5), (ye + 12, slope(ye) + lift), (ye - 6, slope(ye) + lift + 1),
                              (yf + 26, slope(yf + 26) + lift - 2), (yf - 20, slope(yf - 20) + lift - 8)], "x", -300, 300))
        cut(lid, box("c", (-82, 82), (ye - 6, ye + 40), (100, 500), None))
        hollow = prism("c", plan(2.6), "z", 100, 420)
        keep(hollow, prism("c", [(yf - 20, 100), (ye + 30, 100), (ye + 30, slope(ye) + lift - 3), (yf + 26, slope(yf + 26) + lift - 5),
                                 (yf - 20, slope(yf - 20) + lift - 11)], "x", -300, 300))
        cut(lid, hollow)
        objs.append(soft(lid, 1.8, 3))
        lip = prism("ice-lip", plan(-3.4), "z", 100, 420, lid_m)
        cut(lip, prism("c", plan(-1.0), "z", 50, 500))
        keep(lip, prism("c", [(yf - 20, slope(yf - 20) + 9), (ye + 8, slope(ye + 8) + 9), (ye + 8, slope(ye + 8) + 14), (yf - 20, slope(yf - 20) + 14)], "x", -300, 300))
        objs.append(soft(lip, 0.8, 2))
        for sx in (-1, 1):
            objs.append(kit.cyl("ice-hinge", 5, 12, (sx * 88, ye + 2, slope(ye) + 22), black, rot=(0, R90, 0), seg=32, bevel=1.0))
        # power lead from the back
        lead = sweep("ice-lead", [(70, yb - 2, 40), (74, yb + 26, 34), (96, yb + 60, 8), (170, yb + 84, 4), (300, yb + 70, 4), (900, yb + 160, 4)], 3.8, dark)
        return finish(objs, 330, [lead])

    return {
        "haier-hs25vrb03-local-control": (haier, "up", 0, 34, -9, 1.9),
        "aciq-k18w-uart-local-control": (aciq, "up", 0, -30, -6, 1.9),
        "ilter-della-ac-control-demo": (della, "up", 0, -13, -13, 1.9),
        "blue-star-ac-mcp-demo": (bluestar, "up", 0, 20, -4, 1.9),
        "lg-thinq-rethink-local-cloud": (window_ac, "up", 0, 32, 20, 1.05),
        "lifebreath-rnc6-es-proxy": (ventilator, "up", 0, 20, 20, 1.12),
        "charnwood-aire-300-openwood": (stove, "up", 0, 17, 9, 1.05),
        "quietcool-it-af-smt-esphome": (attic_fan, "up", 0, -6, 14, 1.12),
        "microair-398ulbt-local-ble": (soft_starter, "up", 0, -16, 44, 1.22),
        "govee-h7172-local-ble": (ice_maker, "up", 0, 24, 27, 1.0),
    }
