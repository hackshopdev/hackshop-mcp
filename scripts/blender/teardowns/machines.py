"""Teardown library, group "machines": two robot vacuums, two smart speakers and a 3D printer.

No maker publishes CAD for these, so each one is built from published sizes and from photos (looked at, never
shipped). Everything is modelled in real millimetres, front towards -Y, standing on z = 0, and shrunk to hand size
at the end because the studio is lit for small things. Run by photoreal_scenes.py; see register().
"""
import bisect
import random


def register(k):
    bpy, bmesh, Vector, Matrix, math = k.bpy, k.bmesh, k.Vector, k.Matrix, k.math
    rad = math.radians

    # ---------------------------------------------------------------- materials (object space = real mm)

    def skin(name, color, rough=0.45, grain=0.5, bump=0.12, coat=0.0, coat_rough=0.06, scale=0.23, metal=0.0):
        """Moulded plastic (or painted metal): fine spark-eroded grain plus slow roughness drift."""
        m = k.Mat(name)
        m.set(Base_Color=k.lin(color), Coat_Weight=coat, Coat_Roughness=coat_rough, Metallic=metal)
        vec = k.coord(m, "Object", 1.0)
        m.link(k.maprange(m, k.noise(m, vec, 0.035, 5.0), 0.3, 0.7, rough * 0.9, rough * 1.12), m.bsdf.inputs["Roughness"])
        if bump:
            b = k.bump(m, k.noise(m, vec, 1.0 / grain, 2.0), bump, grain * 0.00025 * scale)
            m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    def glow(name, color, strength):
        m = k.Mat(name)
        m.set(Base_Color=(0.02, 0.02, 0.02, 1), Emission_Color=k.lin(color), Emission_Strength=strength, Roughness=0.3)
        return m

    def smoke(name, tint, rough=0.02, ior=1.45):
        """Clear tinted plastic that lets light and shadow through (no caustics needed)."""
        m = k.Mat(name)
        t = m.node("ShaderNodeBsdfTransparent")
        t.inputs["Color"].default_value = (*tint, 1)
        g = m.node("ShaderNodeBsdfGlossy")
        g.inputs["Roughness"].default_value = rough
        f = m.node("ShaderNodeFresnel")
        f.inputs["IOR"].default_value = ior
        mix = m.node("ShaderNodeMixShader")
        m.link(f.outputs["Fac"], mix.inputs["Fac"])
        m.link(t.outputs["BSDF"], mix.inputs[1])
        m.link(g.outputs["BSDF"], mix.inputs[2])
        m.link(mix.outputs["Shader"], m.nt.nodes["Material Output"].inputs["Surface"])
        return m

    def picture(name, png, rough=0.5, height=None, bump_mm=0.2, scale=0.23, metal=0.0, bump=1.0, sheen=0.0, tile=(1, 1)):
        """Printed or woven surface from a painted UV map, with an optional height map."""
        m = k.Mat(name)
        uv = m.node("ShaderNodeUVMap")
        mp = m.node("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (tile[0], tile[1], 1)
        m.link(uv.outputs["UV"], mp.inputs["Vector"])

        def tex(p, cs):
            t = m.node("ShaderNodeTexImage")
            t.image = k.image(k.PAINT / p, cs)
            t.interpolation = "Cubic"
            m.link(mp.outputs["Vector"], t.inputs["Vector"])
            return t.outputs["Color"]

        m.link(tex(png, "sRGB"), m.bsdf.inputs["Base Color"])
        m.set(Roughness=rough, Metallic=metal, Sheen_Weight=sheen, Sheen_Roughness=0.5)
        if height:
            b = k.bump(m, tex(height, "Non-Color"), bump, bump_mm * 0.001 * scale)
            m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    # ---------------------------------------------------------------- shapes

    def fillet(pts, closed=True, seg=8):
        """Round the corners of a polyline: points are (x, y) or (x, y, radius)."""
        out, n = [], len(pts)
        for i, p in enumerate(pts):
            P = Vector(p[:2])
            r = p[2] if len(p) > 2 else 0.0
            if r <= 0 or (not closed and i in (0, n - 1)):
                out.append(tuple(P))
                continue
            A, B = Vector(pts[i - 1][:2]) - P, Vector(pts[(i + 1) % n][:2]) - P
            la, lb = A.length, B.length
            A, B = A / la, B / lb
            th = A.angle(B)
            if th > math.pi - 0.02:
                out.append(tuple(P))
                continue
            t = min(r / math.tan(th / 2), la * 0.48, lb * 0.48)
            rr = t * math.tan(th / 2)
            C = P + (A + B).normalized() * (rr / math.sin(th / 2))
            a0 = math.atan2(*reversed(P + A * t - C))
            a1 = math.atan2(*reversed(P + B * t - C))
            d = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
            for j in range(seg + 1):
                a = a0 + d * j / seg
                out.append((C.x + rr * math.cos(a), C.y + rr * math.sin(a)))
        return out

    def grid(name, nu, nv, f, mat, wrap=False, sharp=40, flip=False):
        """Surface f(u, v) with u, v in 0..1 and matching UVs."""
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.new("UVMap")
        cols = nu if wrap else nu + 1
        V = [[bm.verts.new(f(i / nu, j / nv)) for j in range(nv + 1)] for i in range(cols)]
        for i in range(nu):
            for j in range(nv):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                if flip:
                    q.reverse()
                try:
                    fc = bm.faces.new([V[a % cols][b] for a, b in q])
                except ValueError:
                    continue
                for lp, (a, b) in zip(fc.loops, q):
                    lp[uvl].uv = (a / nu, b / nv)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        return k.mesh_obj(name, bm, mat, smooth=True, sharp=sharp)

    def pol(a, r, z):
        """Angle a in degrees from the front (-Y), positive towards +X."""
        return (r * math.sin(rad(a)), -r * math.cos(rad(a)), z)

    def sweep(name, prof, a0, a1, mat, n=180, bevel=0.0, sharp=35):
        """Closed (r, z) profile swept round Z from a0 to a1 degrees, with flat ends."""
        bm = bmesh.new()
        full = abs(a1 - a0) >= 359.9
        cols = n if full else n + 1
        V = [[bm.verts.new(pol(a0 + (a1 - a0) * i / n, r, z)) for r, z in prof] for i in range(cols)]
        m = len(prof)
        for i in range(n):
            for j in range(m):
                bm.faces.new((V[i][j], V[(i + 1) % cols][j], V[(i + 1) % cols][(j + 1) % m], V[i][(j + 1) % m]))
        if not full:
            bm.faces.new(V[0])
            bm.faces.new(list(reversed(V[-1])))
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        o = k.mesh_obj(name, bm, mat, smooth=True, sharp=sharp)
        if bevel:
            k.bevel_mod(o, bevel, 60, 3)
        return o

    def rof(prof):
        """Outer radius of a closed (r, z) profile as a function of z."""
        def f(z):
            best = 0.0
            for (r0, z0), (r1, z1) in zip(prof, prof[1:] + prof[:1]):
                if min(z0, z1) <= z <= max(z0, z1) and abs(z1 - z0) > 1e-9:
                    best = max(best, r0 + (r1 - r0) * (z - z0) / (z1 - z0))
            return best
        return f

    def patch(name, a0, a1, zlo, zhi, rf, off, mat, n=80, rows=10, depth=1.5):
        """A piece let into a swept side: from a0 to a1 degrees between heights zlo(a) and zhi(a), standing `off`
        proud of radius rf(z), with short walls going back in."""
        lo = zlo if callable(zlo) else (lambda a: zlo)
        hi = zhi if callable(zhi) else (lambda a: zhi)
        bm = bmesh.new()
        front = []
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            front.append([bm.verts.new(pol(a, rf(lo(a) + (hi(a) - lo(a)) * j / rows) + off,
                                           lo(a) + (hi(a) - lo(a)) * j / rows)) for j in range(rows + 1)])
        for i in range(n):
            for j in range(rows):
                bm.faces.new((front[i][j], front[i + 1][j], front[i + 1][j + 1], front[i][j + 1]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        rim = [e for e in bm.edges if e.is_boundary]
        ext = bmesh.ops.extrude_edge_only(bm, edges=rim)
        for v in [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]:
            s = 1 - depth / max(1.0, math.hypot(v.co.x, v.co.y))
            v.co.x, v.co.y = v.co.x * s, v.co.y * s
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        return k.mesh_obj(name, bm, mat, smooth=True, sharp=40)

    def ends(a0, a1, z0, z1, r, R):
        """Height limits of a rounded-end band: corner radius r mm on a cylinder of radius R."""
        def cut(a):
            s = min(a - a0, a1 - a) * rad(1) * R
            return 0.0 if s >= r else r - math.sqrt(max(0.0, r * r - (r - s) ** 2))
        return (lambda a: z0 + cut(a)), (lambda a: z1 - cut(a))

    def pipe(name, pts, r, mat, per=10, ring=14, closed=False):
        """Round cable or tube through the points (Catmull-Rom), r a number or a function of 0..1."""
        P = [Vector(p) for p in pts]
        n = len(P)
        line = []
        for i in range(n if closed else n - 1):
            if closed:
                a, b, c, d = P[i - 1], P[i], P[(i + 1) % n], P[(i + 2) % n]
            else:
                a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n - 1)]
            for j in range(per):
                t = j / per
                line.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        if not closed:
            line.append(P[-1])
        rf = r if callable(r) else (lambda t: r)
        bm = bmesh.new()
        rows, m = [], len(line)
        T = (line[1] - line[0]).normalized()
        N = T.orthogonal().normalized()
        for i, p in enumerate(line):
            nx = line[(i + 1) % m] if closed or i < m - 1 else p
            pv = line[i - 1] if closed or i > 0 else p
            T2 = (nx - pv).normalized()
            N = (N - T2 * N.dot(T2)).normalized()
            B = T2.cross(N)
            q = rf(i / (m - 1))
            rows.append([bm.verts.new(p + (N * math.cos(2 * math.pi * j / ring) + B * math.sin(2 * math.pi * j / ring)) * q)
                         for j in range(ring)])
        for i in range(m if closed else m - 1):
            for j in range(ring):
                bm.faces.new((rows[i][j], rows[(i + 1) % m][j], rows[(i + 1) % m][(j + 1) % ring], rows[i][(j + 1) % ring]))
        if not closed:
            bm.faces.new(rows[0])
            bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        return k.mesh_obj(name, bm, mat, smooth=True, sharp=60)

    ROT = {"XY": (0, 0, 0), "XZ": (rad(90), 0, 0), "YZ": (rad(90), 0, rad(90))}

    def prism(name, outline, t, mat, plane="XY", loc=(0, 0, 0), bevel=0.0):
        """Outline pushed t mm: XY upwards, XZ (outline x, z) towards the viewer, YZ (outline y, z) towards +X."""
        o = k.extrude_outline(name, outline, t, mat, bevel=0.0)
        o.rotation_euler, o.location = ROT[plane], loc
        if bevel:
            k.bevel_mod(o, bevel, 50, 3)
        return o

    def text(name, body, size, mat, at, plane="XY", spin=0.0, wrap=None, spacing=1.0):
        """Small flat print. `wrap`(x, y) -> 3D position lays it on a curved side."""
        cu = bpy.data.curves.new(name, "FONT")
        cu.body, cu.size, cu.align_x, cu.align_y, cu.space_character = body, size, "CENTER", "CENTER", spacing
        cu.resolution_u = 6
        tmp = k.link(bpy.data.objects.new(name + "-t", cu))
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(tmp, do_unlink=True)
        me.materials.clear()
        me.materials.append(mat.mat)
        o = k.link(bpy.data.objects.new(name, me))
        if wrap:
            for v in me.vertices:
                v.co = wrap(v.co.x, v.co.y)
        else:
            e = ROT[plane]
            o.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(e[2], 4, "Z") @ Matrix.Rotation(e[0], 4, "X") \
                @ Matrix.Rotation(rad(spin), 4, "Z")
        return o

    def screw(at, r, mat, dark, axis="Z", h=1.2):
        """Socket-head screw."""
        rot = {"Z": (0, 0, 0), "Y": (rad(90), 0, 0), "X": (0, rad(90), 0)}[axis]
        a = k.cyl("screw", r, h, at, mat, seg=32, rot=rot, bevel=r * 0.15)
        s = h * 0.52
        d = {"Z": (0, 0, s), "Y": (0, -s, 0), "X": (s, 0, 0)}[axis]
        return [a, k.cyl("socket", r * 0.5, 0.08, tuple(p + q for p, q in zip(at, d)), dark, seg=6, rot=rot)]

    def fin(objs, longest, loose=()):
        """Shrink to hand size and centre on the device (loose parts move along but do not steer the framing)."""
        bpy.context.view_layer.update()
        lo, hi = k.bounds(objs)
        M = Matrix.Scale(0.080 / longest, 4) @ Matrix.Translation(-(lo + hi) / 2)
        for o in [*objs, *loose]:
            o.matrix_world = M @ o.matrix_world
        bpy.context.view_layer.update()
        k.extras.extend(loose)
        return objs, None

    def card(at, size, power, tilt=0.0, aim=(0, 0, 0.02)):
        """Extra softbox (metres, world space): glossy or dark tops need something bright to reflect, and the studio's
        own lamps are aimed at small upright things."""
        o = k.area("card", at, aim, size, power, (0.97, 0.985, 1.0))
        o.rotation_euler.rotate_axis("Z", rad(tilt))
        return o

    def smoothstep(t):
        t = max(0.0, min(1.0, t))
        return t * t * (3 - 2 * t)

    # ---------------------------------------------------------------- iRobot Roomba 692

    def roomba():
        """340 mm across, 92 mm high. Front bumper with the dark sensor window, infrared knob, satin deck with two ring
        seams and the CLEAN button, bin release at the back, three-armed side brush."""
        S = 80 / 345
        body = skin("rb-body", "#303234", 0.30, 0.7, 0.08, scale=S)
        deck_m = skin("rb-deck", "#232426", 0.24, 0.6, 0.04, coat=0.5, coat_rough=0.10, scale=S)
        window = skin("rb-window", "#0d0c0c", 0.22, 0.5, 0.04, coat=0.4, coat_rough=0.12, scale=S)
        dark = skin("rb-dark", "#0a0a0b", 0.7, 0.6, 0.1, scale=S)
        pale = skin("rb-white", "#e9e9e6", 0.4, 0.5, 0.0, scale=S)
        grey = skin("rb-print", "#9b9ea1", 0.5, 0.5, 0.0, scale=S)
        rubber = skin("rb-rubber", "#1a1a1b", 0.75, 0.8, 0.3, scale=S)
        objs = []
        front = fillet([(152.5, 12), (161, 8, 5), (169, 19, 12), (171.5, 58, 40), (170, 86.5, 15), (155.5, 86.5, 6.5),
                        (152.5, 76)], seg=10)
        back = fillet([(151.5, 12), (161, 8, 5), (167.5, 19, 12), (169.8, 58, 40), (168.5, 84.2, 14), (150.6, 84.2, 1.2),
                       (150.6, 74)], seg=10)
        objs.append(sweep("rb-bumper", front, -91, 91, body, 240, bevel=1.6))
        objs.append(sweep("rb-rear", back, 92.6, 267.4, body, 240, bevel=1.6))
        rf = rof(front)
        W0, W1, A = 30.5, 61.0, 66.0
        lo, hi = ends(-A - 0.45, A + 0.45, W0 - 1.1, W1 + 1.1, 13.0, 171)
        objs.append(patch("rb-window-seam", -A - 0.45, A + 0.45, lo, hi, rf, 0.10, dark, 200, 14))
        lo, hi = ends(-A, A, W0, W1, 12.0, 171)
        objs.append(patch("rb-window", -A, A, lo, hi, rf, 0.22, window, 200, 14))
        for a in (-19, 19):
            objs.append(patch("rb-window-joint", a - 0.24, a + 0.24, W0, W1, rf, 0.30, dark, 2, 14))
        for a in (-41, 0, 41):
            objs.append(patch("rb-window-slot", a - 0.42, a + 0.42, W0 + 5, W0 + 14.5, rf, 0.55, body, 3, 6))
            objs.append(patch("rb-window-slit", a - 0.16, a + 0.16, W0 + 5.8, W0 + 13.7, rf, 0.75, dark, 3, 6))

        def lobes(a):
            f = 29.0 / (1 + (abs(a) / 6.6) ** 5)
            b = 33.0 / (1 + (abs(180 - abs(a)) / 7.6) ** 5)
            return 149.8 - f - b

        rings = [0, 6, 13.4, 14.0, 14.3, 14.9, 20, 26.2, 26.75, 27.05, 27.6, 40, 60, 80, 96.4, 96.95, 97.25, 97.8, 106]
        groove = {14.0: 1.1, 14.3: 1.1, 26.75: 1.1, 27.05: 1.1, 96.95: 0.9, 97.25: 0.9}
        total = [(r, None) for r in rings] + [(None, t) for t in (0.25, 0.5, 0.75, 0.93, 0.985, 0.996, 1.0, 1.0)]
        nv = len(total) - 1

        def deck(u, v):
            a = 360 * u - 180
            i = round(v * nv)
            r, t = total[i]
            R = lobes(a)
            if r is None:
                r = 106 + (R - 106) * t
            z = 82.4 + 1.7 * (1 - (r / 150) ** 2) - groove.get(total[i][0], 0.0)
            if r < 14:
                z -= 0.9 * (1 - (r / 14) ** 2)  # finger dish in the button
            z -= {nv - 3: 0.08, nv - 2: 0.45, nv - 1: 1.2, nv: 9.0}.get(i, 0.0)
            return pol(a, r, z)

        objs.append(grid("rb-deck", 720, nv, deck, deck_m, wrap=True, sharp=50))
        # the fixed collar round the deck: carries the infrared knob in front and the bin button at the back
        objs.append(grid("rb-collar", 720, 6, lambda u, v: pol(
            360 * u - 180, *((lobes(360 * u - 180) + 1.3 + 0.5 * (v > 0.1), 72.0) if v < 0.1 else
                             (lobes(360 * u - 180) + 1.3 + (v - 0.16) * (153.5 - lobes(360 * u - 180)) / 0.84,
                              81.6 - (0.7 if v < 0.2 else 0.0)))), body, wrap=True, sharp=50))
        objs.append(k.cyl("rb-under", 153, 3, (0, 0, 73.5), dark))
        ky = -(149.8 - 11.5)
        objs.append(k.lathe("rb-knob-foot", fillet([(17.5, 81.3), (15.4, 82.4, 2), (13.4, 85.0, 1), (0, 85.2)], False), body, 96,
                            (0, ky, 0)))
        objs.append(k.lathe("rb-knob-lens", [(11.6, 84.6), (12.4, 85.4), (11.7, 86.4), (12.4, 87.4), (12.2, 88.6), (0, 88.7)],
                            k.glass_black("rb-lens", 0.03), 96, (0, ky, 0)))
        objs.append(k.lathe("rb-knob-cap", fillet([(0, 88.4), (12.7, 88.4, 0.5), (12.7, 92.0, 1.4), (0, 92.3)], False), body, 96,
                            (0, ky, 0)))
        by = 149.8 - 13.5
        objs.append(k.lathe("rb-release", [(0, 82.5), (12.6, 82.4), (13.6, 82.2), (14.2, 81.4), (14.2, 78)], deck_m, 96, (0, by, 0)))
        objs.append(k.lathe("rb-release-gap", [(15.0, 81.75), (14.1, 81.7)], dark, 96, (0, by, 0)))
        for a in (52, 232):  # SPOT and DOCK halves of the button ring
            o = k.rbox("rb-split", (0.55, 11.6, 0.3), pol(a, 20.5, 84.02), dark, bevel=0)
            o.rotation_euler = (0, 0, rad(a))
            objs.append(o)
        objs.append(text("rb-clean", "CLEAN", 3.8, grey, (0, 3.2, 83.72), spin=180, spacing=1.15))
        objs.append(pipe("rb-power", [pol(a, 2.0, 83.5) for a in range(210, 511, 25)], 0.22, grey, 3, 8))
        for a in range(1):
            objs.append(k.rbox("rb-power-bar", (0.42, 2.2, 0.3), (0, -2.2, 83.5), grey, bevel=0))
        dot = k.cyl("rb-badge", 10.6, 0.35, (0, -57, 84.02), pale, bevel=0.12)
        objs.append(dot)
        # underside: plate, drive wheels, castor, side brush
        objs.append(k.cyl("rb-floor", 163, 8, (0, 0, 13), dark, bevel=2))
        for sx in (-1, 1):
            objs.append(k.cyl("rb-wheel", 36, 20, (sx * 116, 0, 36), rubber, rot=(0, rad(90), 0), bevel=3))
        objs.append(k.cyl("rb-castor", 13, 16, (0, -125, 13), rubber, rot=(0, rad(90), 0), bevel=3))
        hub = Vector(pol(-52, 139, 6.5))
        objs.append(k.cyl("rb-brush-hub", 13, 5, hub, rubber, bevel=1))
        hair = skin("rb-hair", "#d9d6cc", 0.5, 0.5, 0, scale=S)
        rnd = random.Random(2)
        for q in range(3):
            d = rad(-52 - 90 - 32 + 120 * q)
            ux = Vector((math.cos(d), math.sin(d), 0))
            objs.append(pipe("rb-brush-arm", [hub, hub + ux * 14, hub + ux * 24 + Vector((0, 0, -1))], 1.7, rubber, 6, 10))
            side = Vector((-ux.y, ux.x, 0))
            for h in range(22):
                s = (h - 10.5) / 10.5 + rnd.uniform(-0.06, 0.06)
                tip = hub + ux * (61 - 4 * s * s + rnd.uniform(-3, 2)) + side * (s * 8.5) + Vector((0, 0, -5.6 + rnd.uniform(0, 1.5)))
                objs.append(pipe("rb-bristle", [hub + ux * 23 + side * s * 1.4, hub + ux * 42 + side * s * 5 + Vector((0, 0, -2.2)),
                                                tip], 0.17, hair, 4, 5))
        card((-0.15, 0.27, 0.175), (0.26, 0.20), 5.0, 24)
        card((-0.30, -0.16, 0.10), (0.05, 0.22), 1.6)
        return fin(objs, 345)

    # ---------------------------------------------------------------- Roborock S8

    def roborock():
        """353 x 350 x 96.5 mm, white: bumper with the black obstacle-sensor window, three-part button pill, two-piece
        gloss deck and the raised laser turret."""
        S = 80 / 352
        white = skin("s8-white", "#f3f3f1", 0.24, 0.8, 0.02, coat=0.6, scale=S)
        gloss = skin("s8-deck", "#f5f5f3", 0.14, 1.0, 0.0, coat=1.0, coat_rough=0.03, scale=S)
        skirt = skin("s8-skirt", "#2c2e31", 0.5, 0.7, 0.18, scale=S)
        dark = skin("s8-dark", "#0b0b0c", 0.55, 0.6, 0.05, scale=S)
        seam = skin("s8-seam", "#5a5a5a", 0.6, 0.6, 0.0, scale=S)
        black = skin("s8-black", "#060607", 0.10, 0.6, 0.0, coat=1.0, coat_rough=0.02, scale=S)
        glass = k.glass_black("s8-glass", 0.04)
        red = skin("s8-red", "#a3112b", 0.35, 0.6, 0.0, scale=S)
        pill = skin("s8-pill", "#b9bbbd", 0.28, 0.6, 0.0, coat=0.5, scale=S)
        ink = skin("s8-ink", "#4a4c4f", 0.5, 0.6, 0.0, scale=S)
        rubber = skin("s8-rubber", "#161617", 0.65, 0.8, 0.2, scale=S)
        objs = []
        front = fillet([(158, 21), (173.6, 21, 0.8), (175.4, 48, 30), (174.4, 76.6, 9.5), (160.6, 76.6, 2.2), (159.8, 68)], seg=10)
        back = fillet([(158, 14), (168, 12, 5), (173.4, 24, 8), (174.6, 48, 30), (173.4, 75.8, 9), (160.4, 75.8, 1.6), (159.8, 68)],
                      seg=10)
        low = fillet([(150, 9), (160, 9, 5), (172.6, 16.6, 3), (174.2, 20.4, 0.8), (150, 20.4)], seg=6)
        E = 97.0
        objs.append(sweep("s8-bumper", front, -E, E, white, 260, bevel=1.4))
        objs.append(sweep("s8-rear", back, E + 1.5, 360 - E - 1.5, white, 260, bevel=1.4))
        objs.append(sweep("s8-skirt", low, -E, E, skirt, 260, bevel=0.8))
        rf = rof(front)

        def top(a):
            a = abs(a)
            return 69.0 if a < 21 else 23.2 + (69.0 - 23.2) * (1 - smoothstep((a - 21) / 14.0) ** 0.8)

        objs.append(patch("s8-window-seam", -35.6, 35.6, 21.2, lambda a: min(top(max(0, abs(a) - 0.35)) + 0.7, 69.7), rf, 0.12, dark,
                          240, 16))
        objs.append(patch("s8-window", -35, 35, 21.4, top, rf, 0.4, black, 240, 16))
        # camera pod: the window swells into a proud rim, then dishes in to the glass; pill lens on the lower rim
        def loop(hw, z0, z1, r, off):
            c = fillet([(-hw * 0.93, z0, r), (hw * 0.93, z0, r), (hw, z1, r), (-hw, z1, r)], seg=8)
            out = []
            for i, (x, z) in enumerate(c):
                x1, z1_ = c[(i + 1) % len(c)]
                m = 14 if i % 9 == 8 else 1  # nine points a corner, then a straight run to divide
                out += [(x + (x1 - x) * j / m, z + (z1_ - z) * j / m) for j in range(m)]
            return [pol(math.degrees(x / 175.4), rf(z) + off, z) for x, z in out]

        dish = [loop(*r) for r in ((37.5, 21.9, 68.2, 9, 0.1), (36.6, 22.2, 67.8, 9, 1.4), (35.4, 22.6, 67.2, 8.6, 3.2), (34, 23.1, 66.6, 8.2, 4.5),
                                   (32.4, 23.8, 65.8, 7.8, 5.1), (30.6, 25, 65, 7.2, 5.3), (27.6, 30.8, 63.6, 6.6, 5.0), (26.4, 31.8, 62.9, 6.2, 4.3),
                                   (24, 33.6, 61.7, 5.4, 2.3), (22.6, 34.6, 60.9, 4.8, 1.5), (22.2, 34.9, 60.6, 4.6, 0.9))]
        nu, nr = len(dish[0]), len(dish) - 1
        objs.append(grid("s8-pod", nu, nr, lambda u, v: dish[round(v * nr)][round(u * nu) % nu], black, wrap=True, sharp=70))
        lo, hi = ends(-7.1, 7.1, 35.2, 60.3, 4.4, 175)
        objs.append(patch("s8-eye", -7.1, 7.1, lo, hi, rf, 1.3, glass, 60, 6, depth=2))
        lo, hi = ends(-5.2, 5.2, 25.2, 29.6, 1.8, 175)
        objs.append(patch("s8-low-lens", -5.2, 5.2, lo, hi, rf, 5.5, glass, 60, 4, depth=1))
        for s in (-1, 1):
            c = s * 16.4
            lo, hi = ends(c - 2.9, c + 2.9, 25.5, 65.5, 2.5, 175)
            objs.append(patch("s8-slit-frame", c - 2.9, c + 2.9, lo, hi, rf, 1.3, black, 16, 10, depth=2.4))
            lo, hi = ends(c - 1.9, c + 1.9, 28.5, 62.8, 1.6, 175)
            objs.append(patch("s8-slit", c - 1.9, c + 1.9, lo, hi, rf, 1.5, glass, 14, 10, depth=1))
            c = s * 21.9
            lo, hi = ends(c - 0.36, c + 0.36, 33, 58, 0.9, 175)
            objs.append(patch("s8-red-line", c - 0.36, c + 0.36, lo, hi, rf, 0.62, red, 6, 8, depth=1))
            c = s * 72
            lo, hi = ends(c - 7.5, c + 7.5, 34, 56, 4, 175)
            objs.append(patch("s8-side-sensor", c - 7.5, c + 7.5, lo, hi, rf, 0.18, white, 30, 8, depth=1))

        def on_side(c, z):
            return lambda x, y: pol(c + math.degrees(x / 175.4), rf(z + y) + 0.22, z + y)

        objs.append(text("s8-print", "Reactive 3D", 5.2, red, None, wrap=on_side(43.5, 52)))
        objs.append(text("s8-print-2", "Obstacle Avoidance", 2.7, ink, None, wrap=on_side(43.5, 47)))
        # deck
        rings = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.74, 0.86, 0.94, 0.985, 0.995, 1.0, 1.0]
        nv = len(rings) - 1

        def zdeck(r):
            return 78.6 - 1.9 * (r / 159) ** 2

        objs.append(grid("s8-deck", 360, nv, lambda u, v: pol(360 * u, 159.0 * rings[round(v * nv)], zdeck(159 * rings[round(v * nv)])
                                                              - {nv - 2: 0.12, nv - 1: 0.9, nv: 8}.get(round(v * nv), 0)), gloss, wrap=True))
        objs.append(k.cyl("s8-under", 160.5, 3, (0, 0, 70), dark))

        def lid(x):
            return 21 + 8.5 * math.exp(-(x / 46) ** 2) - 7 * math.exp(-((abs(x) - 84) / 40) ** 2)

        xs = [-157.5 + 315 * i / 90 for i in range(91)]
        objs.append(pipe("s8-lid-seam", [(x, lid(x), zdeck(math.hypot(x, lid(x))) - 0.10) for x in xs], 0.42, seam, 2, 8))
        # turret
        ty = -26
        z0 = zdeck(30)
        objs.append(k.lathe("s8-turret-well", fillet([(52, z0 - 0.9), (51.2, z0 + 0.5, 0.6), (47, z0 + 0.2, 1), (41.5, z0 - 0.3)], False),
                            white, 160, (0, ty, 0)))
        objs.append(k.lathe("s8-turret-ring", [(46.8, z0 + 0.35), (43.6, z0 + 0.3)], dark, 160, (0, ty, 0)))
        objs.append(k.lathe("s8-turret-lip", fillet([(43.4, z0 - 1), (43.2, z0 + 2.4, 1.0), (39.5, z0 + 2.2, 0.8), (36.5, z0 - 0.5), (0, z0 - 0.4)],
                                                    False), white, 160, (0, ty, 0)))
        objs.append(k.cyl("s8-turret-drum", 31.5, 11.5, (0, ty, z0 + 4.6), black, seg=128))
        for q in range(3):
            a = 12 + 120 * q
            p = pol(a, 33.4, z0 + 4.4)
            o = k.rbox("s8-turret-post", (3.4, 3.4, 10.5), (p[0], p[1] + ty, p[2]), white, bevel=0.8)
            o.rotation_euler = (0, 0, rad(a))
            objs.append(o)
        objs.append(k.lathe("s8-turret-cap", fillet([(0, z0 + 8.8), (35.8, z0 + 8.8, 1.2), (36.6, z0 + 16.4, 3.4), (18, z0 + 17.8, 8), (0, z0 + 17.9)],
                                                    False), white, 192, (0, ty, 0)))
        # button pill: pointed oval in three parts
        py, L, H = -103.0, 31.0, 7.0
        pz = zdeck(103) + 0.05
        oval = [(L * math.cos(t), H * math.sin(t) * (abs(math.sin(t)) ** 0.25)) for t in [2 * math.pi * i / 96 for i in range(96)]]

        def on_deck(o, y=py, z=pz):
            o.rotation_euler = (rad(1.35), 0, 0)
            o.location = (0, y, z)
            return o

        objs.append(on_deck(k.extrude_outline("s8-pill-seam", [(x * 1.03, y * 1.09) for x, y in oval], 0.12, seam)))
        objs.append(on_deck(k.extrude_outline("s8-pill", oval, 0.42, pill, bevel=0.12)))
        for x in (-10.6, 10.6):
            objs.append(on_deck(k.rbox("s8-pill-split", (0.5, 12.9, 0.98), (0, 0, 0), dark, bevel=0)))
            objs[-1].location.x = x
        zi = pz + 0.5
        objs.append(pipe("s8-home", [(x - 18.5, py + y, zi) for x, y in ((-2, -2.2), (2, -2.2), (2, 0.6), (0, 2.4), (-2, 0.6), (-2, -2.2))],
                         0.24, ink, 1, 6))
        objs.append(pipe("s8-power", [(2.2 * math.cos(rad(a)), py + 2.2 * math.sin(rad(a)), zi) for a in range(125, 416, 20)], 0.24, ink, 2, 6))
        objs.append(k.rbox("s8-power-bar", (0.5, 2.4, 0.3), (0, py + 1.9, zi), ink, bevel=0))
        objs.append(pipe("s8-spot", [(18.5 + x, py + y, zi) for x, y in ((-2, -2), (2, -2), (2, 2), (-2, 2), (-2, -2))], 0.24, ink, 1, 6))
        # dust-bin lid: finger dish and hinge at the back
        for sx in (-1, 1):
            objs.append(k.rbox("s8-hinge", (9, 5, 2.2), (sx * 34, 158, 76.4), white, bevel=0.9))
        for i in range(7):
            for j in range(4):
                objs.append(k.cyl("s8-vent", 1.1, 1.2, pol(118 + i * 1.6, rof(back)(40 + j * 4), 40 + j * 4), dark, seg=16,
                                  rot=(rad(90), 0, rad(118 + i * 1.6))))
        # underside
        objs.append(k.cyl("s8-floor", 160, 8, (0, 0, 14), dark, bevel=2))
        for sx in (-1, 1):
            objs.append(k.cyl("s8-wheel", 36, 22, (sx * 118, 0, 36), rubber, rot=(0, rad(90), 0), bevel=3))
        objs.append(k.cyl("s8-castor", 13, 16, (0, -128, 13), rubber, rot=(0, rad(90), 0), bevel=3))
        hub = Vector(pol(-47, 142, 7.5))
        objs.append(k.cyl("s8-brush-hub", 12, 5, hub, rubber, bevel=1))
        for q in range(5):
            d = rad(-47 - 90 + 10 + 72 * q)
            ux = Vector((math.cos(d), math.sin(d), 0))
            side = Vector((-ux.y, ux.x, 0))
            objs.append(pipe("s8-brush-arm", [hub, hub + ux * 24 + side * 1.5, hub + ux * 44 + side * 5 + Vector((0, 0, -3)),
                                              hub + ux * 58 + side * 10 + Vector((0, 0, -5.6))], lambda t: 2.3 - 1.1 * t, rubber, 8, 10))
        card((0.17, 0.27, 0.165), (0.26, 0.22), 7.0, -22)
        return fin(objs, 352)

    # ---------------------------------------------------------------- Echo Dot, 3rd generation

    def echo_dot():
        """99 mm across, 43 mm high, charcoal: knitted fabric side, light ring, matte top with four buttons and mics."""
        S = 80 / 99
        top_m = skin("ed-top", "#26282b", 0.46, 0.28, 0.16, scale=S)
        dark = skin("ed-dark", "#060607", 0.8, 0.3, 0.0, scale=S)
        icon = skin("ed-icon", "#b9bcbf", 0.45, 0.3, 0.0, scale=S)
        side = fillet([(41.5, 1.0), (47.6, 2.6, 5), (50.3, 19, 34), (49.4, 32.5, 24), (45.75, 41.35)], False, seg=14)
        run = [0.0]
        for a, b in zip(side, side[1:]):
            run.append(run[-1] + math.dist(a, b))

        def at(t):
            s = t * run[-1]
            for i in range(len(side) - 1):
                if s <= run[i + 1] + 1e-9:
                    f = (s - run[i]) / max(1e-9, run[i + 1] - run[i])
                    return side[i][0] + (side[i + 1][0] - side[i][0]) * f, side[i][1] + (side[i + 1][1] - side[i][1]) * f
            return side[-1]

        fabric = picture("ed-fabric", "knit.png", 0.92, "knit-height.png", 0.30, S, sheen=0.25, tile=(11, 11 * run[-1] / (math.tau * 49)))
        objs = [grid("ed-fabric", 300, 60, lambda u, v: pol(360 * u, *at(v)), fabric, wrap=True)]
        ring = k.Mat("ed-ring")
        uv = ring.node("ShaderNodeUVMap")
        t = ring.node("ShaderNodeTexImage")
        t.image = k.image(k.PAINT / "ring.png")
        ring.link(uv.outputs["UV"], t.inputs["Vector"])
        ring.link(t.outputs["Color"], ring.bsdf.inputs["Emission Color"])
        ring.set(Base_Color=(0.02, 0.05, 0.12, 1), Emission_Strength=1.0, Roughness=0.35)
        rp = fillet([(45.8, 40.9), (45.75, 41.9, 0.5), (43.7, 42.75, 0.6), (43.5, 41.6)], False, seg=6)
        objs.append(grid("ed-ring", 240, len(rp) - 1, lambda u, v: pol(360 * u, *rp[round(v * (len(rp) - 1))]), ring, wrap=True))
        objs.append(k.lathe("ed-gap", [(46.2, 41.1), (45.6, 41.25)], dark, 192))
        B, R = 25.5, 7.4  # buttons sit on a 51 mm circle

        def ztop(r):
            return 43.25 - 0.75 * (r / 43.3) ** 2

        prof = [(0, ztop(0))] + [(r, ztop(r)) for r in (6, 12, 18, 24, 30, 36, 40, 42.2)] + [(42.9, ztop(43) - 0.12), (43.25, ztop(43) - 0.5),
                                                                                           (43.3, 41.4)]
        top = k.lathe("ed-top", prof, top_m, 240)
        top.data.set_sharp_from_angle(angle=rad(60))
        objs.append(top)
        for i, a in enumerate((0, 90, 180, 270)):
            x, y, _ = pol(a, B, 0)
            z = ztop(B)
            tilt = 2 * 0.75 * B / 43.3 ** 2
            parts = [k.torus("ed-button-seam", R, 0.13, (0, 0, 0.0), dark, seg=96, ring=8)]
            if i == 0:  # minus
                parts.append(k.rbox("ed-minus", (6.0, 0.62, 0.3), (0, 0, 0.12), icon, bevel=0.1))
            if i == 2:  # plus
                parts += [k.rbox("ed-plus", (6.0, 0.62, 0.3), (0, 0, 0.12), icon, bevel=0.1),
                          k.rbox("ed-plus", (0.62, 6.0, 0.3), (0, 0, 0.125), icon, bevel=0.1)]
            if i == 1:  # action
                parts.append(k.cyl("ed-action", 1.35, 0.3, (0, 0, 0.12), icon, seg=48, bevel=0.1))
            if i == 3:  # microphones off
                parts.append(k.torus("ed-mute", 2.35, 0.26, (0, 0, 0.12), icon, seg=64, ring=8))
                bar = k.rbox("ed-mute-bar", (7.6, 0.55, 0.3), (0, 0, 0.2), icon, bevel=0.1)
                bar.rotation_euler = (0, 0, rad(38))
                parts.append(bar)
            M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(tilt, 4, Vector((-y, x, 0)).normalized())
            bpy.context.view_layer.update()
            for o in parts:
                o.matrix_world = M @ o.matrix_world
            objs += parts
            mx, my, _ = pol(a, 36.3, 0)
            objs.append(k.cyl("ed-mic", 0.55, 0.1, (mx, my, ztop(36.3) + 0.01), dark, seg=24))
        objs.append(k.cyl("ed-foot", 41.8, 1.4, (0, 0, 0.75), dark, bevel=0.3))
        card((-0.16, 0.27, 0.19), (0.26, 0.22), 6.5, 24)
        card((0.30, -0.12, 0.08), (0.05, 0.22), 1.2)
        return fin(objs, 99)

    # ---------------------------------------------------------------- Xiaomi XiaoAI Speaker Pro (LX06)

    def xiaoai():
        """118 x 118 x 215 mm, black: rounded-square shell with real holes that thin out upwards, chamfered lid, touch
        disc with gold marks and six microphones."""
        S = 80 / 215
        shell = skin("xa-shell", "#232426", 0.36, 0.45, 0.22, scale=S)
        lid_m = skin("xa-lid", "#292a2d", 0.32, 0.6, 0.6, scale=S)
        disc_m = skin("xa-disc", "#17181a", 0.42, 0.4, 0.05, scale=S)
        edge = k.metal("xa-edge", "#8d8f92", 0.2)
        gold = skin("xa-gold", "#e6c795", 0.4, 0.5, 0.0, scale=S, metal=0.0)
        dark = skin("xa-dark", "#030303", 0.9, 0.5, 0.0, scale=S)
        H, W, N = 215.0, 59.0, 4.4
        # arc-length table of the rounded-square outline, starting at the middle of the front face
        raw = []
        for i in range(4001):
            t = 2 * math.pi * i / 4000 - math.pi / 2
            c, s = math.cos(t), math.sin(t)
            raw.append((W * math.copysign(abs(c) ** (2 / N), c), W * math.copysign(abs(s) ** (2 / N), s)))
        cum = [0.0]
        for a, b in zip(raw, raw[1:]):
            cum.append(cum[-1] + math.dist(a, b))
        full = cum[-1]

        def outline(s):
            s %= full
            i = max(1, min(4000, bisect.bisect_left(cum, s)))
            f = (s - cum[i - 1]) / max(1e-9, cum[i] - cum[i - 1])
            return (raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * f, raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * f)

        def wall(s, z, d=0.0):
            x, y = outline(s)
            q = 1 - d / W
            return Vector((x * q, y * q, z))

        rnd = random.Random(6)
        P, Q = 2.74, 2.83
        face = full / 4
        cols, z0, nrows = 15, 15.0, 37  # columns -15..15 on each face, rows from z0 up
        bm = bmesh.new()
        K = 4  # segments per diamond side; 16 round the hole

        def cell(si, zi, s0, hole):
            sc, zc = s0 + si * P, z0 + zi * Q
            corner = [(1, 0), (0, 1), (-1, 0), (0, -1)]
            ring = []
            for q in range(4):
                a, b = corner[q], corner[(q + 1) % 4]
                for j in range(K):
                    t = j / K
                    ring.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))

            def clamp(ds, dz):
                return max(-(cols + 1) * P, min((cols + 1) * P, si * P + ds)) + s0, max(z0 - Q, min(z0 + nrows * Q, zc + dz))

            outer = [bm.verts.new(wall(*clamp(u * P, v * Q))) for u, v in ring]
            if not hole:
                bm.faces.new(outer)
                return
            r = 1.24
            ang = [math.atan2(v * Q, u * P) for u, v in ring]
            rim = [bm.verts.new(wall(sc + r * math.cos(a), zc + r * math.sin(a), 0.0)) for a in ang]
            deep = [bm.verts.new(wall(sc + r * math.cos(a), zc + r * math.sin(a), 2.4)) for a in ang]
            m = len(ring)
            for j in range(m):
                bm.faces.new((outer[j], outer[(j + 1) % m], rim[(j + 1) % m], rim[j]))
                bm.faces.new((rim[j], rim[(j + 1) % m], deep[(j + 1) % m], deep[j]))

        # every site is a hole below the middle; above it each row keeps fewer, spread as evenly as a dither
        dots = set()
        for zi in range(nrows):
            row = [si for si in range(-cols, cols + 1) if (si + zi) % 2 == 0]
            keep = 1.0 if zi < 21 else 1.0 - 0.80 * smoothstep((zi - 20) / 15.0) ** 0.75
            want, near = max(3, round(keep * len(row))), [d for d in dots if zi - d[1] <= 5]
            if want < len(row):
                rnd.shuffle(row)
                chosen = []
                for _ in range(want):
                    best = max((q for q in row if q not in chosen), key=lambda q: min(
                        [math.hypot(q - a, 1.0 * (zi - b)) for a, b in near] + [0.8 * abs(q - c) for c in chosen] + [9])
                        + rnd.random() * 1.3)
                    chosen.append(best)
                row = chosen
            dots.update((si, zi) for si in row)
        for f in range(4):
            s0 = f * face
            for zi in range(-1, nrows + 1):
                for si in range(-cols - 1, cols + 2):
                    if (si + zi) % 2:
                        continue
                    inside = abs(si) <= cols and 0 <= zi < nrows
                    cell(si, zi, s0, inside and (si, zi) in dots)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.004)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.004)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        objs = [k.mesh_obj("xa-grille", bm, shell, smooth=True, sharp=40)]
        zb, zt = z0 - Q, z0 + nrows * Q
        half = (cols + 1) * P
        for f in range(4):  # plain corners between the four grilles
            a0, a1 = f * face + half, (f + 1) * face - half
            objs.append(grid("xa-corner", 40, 40, lambda u, v: wall(a0 + (a1 - a0) * u, zb + (zt - zb) * v), shell))
        foot = fillet([(0.0, zb), (0, 2.0, 11), (17, 2.0)], False, seg=14)
        head = fillet([(0.0, zt), (0, H - 1.2, 8.5), (6.8, H - 0.6)], False, seg=14)
        for nm, pr in (("xa-foot", foot), ("xa-head", head)):
            objs.append(grid(nm, 480, len(pr) - 1, lambda u, v: wall(full * u, pr[round(v * (len(pr) - 1))][1],
                                                                     pr[round(v * (len(pr) - 1))][0]), shell, wrap=True))
        lip = [(6.8, H - 0.6), (7.5, H - 0.25), (8.0, H - 0.75)]
        objs.append(grid("xa-lid-edge", 480, 2, lambda u, v: wall(full * u, lip[round(v * 2)][1], lip[round(v * 2)][0]), edge, wrap=True))
        rr = [8.0, 14, 22, 30, 37, 59]
        objs.append(grid("xa-lid", 480, 5, lambda u, v: wall(full * u, H - 0.75 - 1.1 * (rr[round(v * 5)] / 59) ** 1.5, rr[round(v * 5)]),
                         lid_m, wrap=True))
        zl = H - 0.75 - 1.1 * (38 / 59) ** 1.5 + 0.16
        objs.append(k.lathe("xa-disc", [(0, zl), (21.4, zl + 0.12), (21.9, zl - 0.1), (21.9, zl - 1)], disc_m, 160))
        objs.append(k.torus("xa-disc-edge", 22.0, 0.16, (0, 0, zl + 0.05), edge, seg=160, ring=8))
        zi = zl + 0.13
        R = 16.0
        for i in range(6):
            x, y, _ = pol(30 + 60 * i, 39.5, 0)
            objs.append(k.cyl("xa-mic", 0.8, 0.1, (x, y, H - 0.75 - 1.1 * (19.5 / 59) ** 1.5 + 0.08), dark, seg=24))
        bar = lambda w, h, x, y: k.rbox("xa-mark", (w, h, 0.12), (x, y, zi), gold, bevel=0)
        objs += [bar(3.6, 0.55, -R, 0), bar(3.6, 0.55, R, 0), bar(0.55, 3.6, R, 0)]
        tri = k.extrude_outline("xa-play", [(-2.4, -R - 1.5), (0.2, -R), (-2.4, -R + 1.5)], 0.1, gold)
        tri.location.z = zi
        objs += [tri, bar(0.5, 3.0, 1.1, -R), bar(0.5, 3.0, 2.2, -R)]
        objs += [pipe("xa-mute", [(1.1 * math.cos(rad(a)), R + 0.7 + 1.6 * math.sin(rad(a)), zi) for a in range(0, 360, 30)], 0.2, gold, 2, 6,
                      closed=True), bar(2.4, 0.4, 0, R - 1.6)]
        slash = bar(4.6, 0.4, 0, R + 0.2)
        slash.rotation_euler = (0, 0, rad(45))
        objs.append(slash)
        inner = k.cyl("xa-core", 44, 150, (0, 0, 80), dark)
        base = k.rrect_slab("xa-base", 88, 88, 3.2, 26, dark, bevel=0.6)
        card((-0.14, 0.27, 0.20), (0.26, 0.20), 6.0, 24, (0, 0, 0.08))
        card((-0.26, -0.20, 0.07), (0.035, 0.26), 2.6, 0, (0, 0, 0.04))
        card((0.30, -0.10, 0.07), (0.04, 0.26), 2.2, 0, (0, 0, 0.04))
        return fin(objs + [inner, base], 215)

    # ---------------------------------------------------------------- Anycubic Kobra 3 Combo

    def kobra():
        """Kobra 3 (452.9 x 504.7 x 483 mm) with its ACE Pro filament box (366 x 283 x 234.5 mm): bed slinger with
        silver posts and gantry, graphite housings, gloss-fronted toolhead, loose touch screen, PTFE tubes and leads."""
        S = 80 / 880
        body = skin("ko-body", "#5d5c5e", 0.40, 1.0, 0.20, scale=S)
        trim = skin("ko-trim", "#48484a", 0.42, 1.0, 0.20, scale=S)
        alu = skin("ko-alu", "#b4b7bb", 0.36, 0.9, 0.25, scale=S, metal=1.0)
        rail = skin("ko-rail", "#d5d7da", 0.18, 1.0, 0.0, scale=S, metal=1.0)
        black = skin("ko-black", "#0c0d0e", 0.5, 1.0, 0.1, scale=S)
        gloss = k.glass_black("ko-gloss", 0.05)
        dark = skin("ko-dark", "#050506", 0.7, 1.0, 0.0, scale=S)
        rubber = skin("ko-rubber", "#131314", 0.7, 1.0, 0.2, scale=S)
        pei = skin("ko-pei", "#2d2e31", 0.55, 1.6, 0.9, scale=S)
        steel = skin("ko-steel", "#c2c4c6", 0.3, 1.0, 0.1, scale=S, metal=1.0)
        brass = skin("ko-brass", "#c99a45", 0.3, 1.0, 0.0, scale=S, metal=1.0)
        orange = skin("ko-orange", "#f0590f", 0.42, 1.0, 0.0, scale=S)
        white = skin("ko-white", "#eeeeec", 0.5, 1.0, 0.0, scale=S)
        yellow = skin("ko-yellow", "#f0c400", 0.5, 1.0, 0.0, scale=S)
        blue = skin("ko-blue", "#1c55c4", 0.4, 1.0, 0.0, scale=S)
        ptfe = k.plastic("ko-ptfe", "#ecedea", 0.35, sss=0.3)
        objs = []
        add = objs.append

        def box(n, size, at, mat, bevel=1.5, rot=(0, 0, 0)):
            o = k.rbox(n, size, at, mat, bevel=bevel, rot=rot)
            add(o)
            return o

        # base: graphite tub with chamfered shoulders, black service panel, feet, badge and ports
        add(prism("ko-base", fillet([(-165, 14, 6), (165, 14, 6), (165, 50, 3), (155, 60, 3), (-155, 60, 3), (-165, 50, 3)], seg=5), 372, body,
                  "XZ", (0, 178, 0), bevel=3))
        add(k.rrect_slab("ko-panel", 236, 300, 1.6, 5, black, bevel=0.5))
        objs[-1].location = (4, -22, 59.6)
        box("ko-base-seam", (331, 373, 0.9), (0, -8, 24), dark, 0)
        for sx in (-1, 1):
            for y in (-165, 150):
                add(k.cyl("ko-foot", 17, 15, (sx * 132, y, 7.5), rubber, r2=20, bevel=1.5))
        box("ko-badge", (17, 2, 19), (-88, -194.2, 37), orange, 1)
        add(text("ko-badge-3", "3", 15, white, (-88, -195.4, 37), "XZ"))
        for x in (26, 46):
            box("ko-usb", (7.4, 1.4, 15), (x, -194.2, 37), steel, 0.4)
            box("ko-usb-hole", (5.2, 1.6, 12.6), (x, -194.6, 37), dark, 0.2)
            box("ko-usb-tongue", (1.7, 1.7, 11), (x + 1, -194.8, 37), white, 0.2)
        box("ko-label", (74, 44, 0.3), (-62, -128, 61.5), dark, 0)
        box("ko-label-y", (72, 7, 0.4), (-62, -128, 61.7), yellow, 0)
        box("ko-label-w", (70, 9, 0.4), (-62, -140, 61.7), white, 0)
        for i in range(4):
            box("ko-label-t", (60 - 9 * (i % 2), 1.2, 0.4), (-64, -119 + i * 3.4, 61.7), steel, 0)
        box("ko-qr", (40, 24, 0.3), (80, -146, 61.5), steel, 0)
        rnd = random.Random(4)
        for i in range(11):
            for j in range(11):
                if rnd.random() < 0.5:
                    box("ko-qr-dot", (1.4, 1.4, 0.3), (73 + i * 1.4, -153 + j * 1.4, 61.7), dark, 0)
        # Y axis: extrusion, two rods, belt, front tensioner with its knob
        box("ko-y-beam", (58, 366, 17), (0, -4, 69), alu, 1.2)
        for x in (-19, 0, 19):
            box("ko-y-slot", (7.5 if x else 12, 366.6, 1.6), (x, -4, 77.2), dark, 0)
        for sx in (-1, 1):
            add(k.cyl("ko-y-rod", 4, 360, (sx * 11.5, -4, 79.5), rail, seg=32, rot=(rad(90), 0, 0)))
        box("ko-belt", (6, 352, 1.4), (0, -4, 81), rubber, 0)
        add(prism("ko-tensioner", fillet([(-34, 44, 4), (34, 44, 4), (34, 80, 12), (24, 90, 6), (-24, 90, 6), (-34, 80, 12)], seg=5), 44,
                  trim, "XZ", (0, -186, 0), bevel=2.5))
        add(prism("ko-tensioner-face", fillet([(-24, 52, 4), (24, 52, 4), (24, 82, 6), (-24, 82, 6)], seg=5), 2, trim, "XZ", (0, -229.4, 0),
                  bevel=0.8))
        add(k.cyl("ko-knob", 13, 13, (0, -238, 67), rubber, rot=(rad(90), 0, 0), bevel=1.6))
        for i in range(24):
            a = 2 * math.pi * i / 24
            box("ko-knurl", (1.3, 11, 1.3), (13 * math.cos(a), -238.4, 67 + 13 * math.sin(a)), rubber, 0.3)
        # bed: carriage, insulated heater, aluminium, textured spring-steel sheet with two front ears
        by = -14
        box("ko-carriage", (150, 170, 6), (0, by, 86), black, 2)
        for sx in (-1, 1):
            for sy in (-1, 1):
                add(k.cyl("ko-post", 5, 12, (sx * 62, by + sy * 72, 94), steel, seg=32))
        box("ko-heater", (246, 246, 3.4), (0, by, 98.4), black, 0.8)
        box("ko-plate", (252, 252, 3.6), (0, by, 101.9), alu, 0.5)
        sheet = fillet([(-128, by - 129, 3), (-104, by - 129, 2), (-100, by - 135, 2), (-72, by - 135, 2), (-68, by - 129, 2),
                        (68, by - 129, 2), (72, by - 135, 2), (100, by - 135, 2), (104, by - 129, 2), (128, by - 129, 3),
                        (128, by + 129, 3), (-128, by + 129, 3)], seg=4)
        add(k.extrude_outline("ko-steel-sheet", sheet, 0.9, steel))
        objs[-1].location.z = 103.8
        add(k.extrude_outline("ko-pei", [(x * 0.988, by + (y - by) * 0.988) for x, y in sheet], 0.25, pei))
        objs[-1].location.z = 104.7
        # posts, caps, top bar
        for sx in (-1, 1):
            px = sx * 150
            box("ko-post", (42, 30, 398), (px, 74, 258), alu, 2.2)
            box("ko-post-slot", (5, 1.2, 392), (px - sx * 12.5, 58.8, 258), dark, 0)
            box("ko-post-rail", (3.4, 1.6, 392), (px - sx * 12.5, 58.6, 258), rail, 0.4)
            box("ko-post-slot", (1.2, 8, 392), (px + sx * 21, 74, 258), dark, 0)
            box("ko-post-foot", (54, 46, 14), (px, 74, 64), body, 3)
            add(prism("ko-cap", fillet([(-25, 452, 3), (25, 452, 3), (25, 476, 7), (17, 484, 5), (-17, 484, 5), (-25, 476, 7)], seg=5), 48, trim,
                      "XZ", (px, 99, 0), bevel=2))
            box("ko-z-block", (46, 40, 66), (px, 104, 95), black, 4)
            box("ko-z-label", (22, 0.6, 22), (px, 83.6, 106), yellow, 0)
            # Z carriage hugging the outside of each post
            box("ko-z-plate", (22, 58, 112), (px + sx * 27, 72, 350), trim, 8)
            for z in (308, 392):
                add(k.cyl("ko-roller", 11, 12, (px + sx * 19, 50, z), rubber, rot=(0, rad(90), 0), bevel=2))
                add(k.cyl("ko-roller-bolt", 4, 26, (px + sx * 28, 50, z), steel, rot=(0, rad(90), 0), seg=24, bevel=0.5))
        box("ko-top-bar", (262, 20, 15), (0, 78, 466), trim, 2)
        # X gantry
        zc = 348
        box("ko-x-beam", (336, 26, 52), (0, 40, zc), alu, 1.8)
        box("ko-x-slot", (336.4, 9, 1.2), (0, 40, zc + 25.8), dark, 0)
        for x in (0, 1, 2):
            o = k.extrude_outline("ko-stripe", [(0, 0), (6.5, 0), (-7.5, 24), (-14, 24)], 0.25, white)
            o.rotation_euler, o.location = ROT["XZ"], (-58 + x * 12, 26.95, zc - 10)
            add(o)
        box("ko-line", (52, 0.3, 1.3), (-98, 26.9, zc + 15), white, 0)
        box("ko-line", (186, 0.3, 1.3), (62, 26.9, zc - 9.6), white, 0)
        add(text("ko-name", "KOBRA 3", 15, white, (-110, 26.8, zc + 1), "XZ", spacing=1.05))
        cap = fillet([(-168, zc - 32, 4), (-168, zc + 32, 4), (-208, zc + 32, 9), (-216, zc + 22, 5), (-216, zc - 32, 6)], seg=5)
        add(prism("ko-end-left", cap, 46, trim, "XZ", (0, 62, 0), bevel=2.5))
        cap = fillet([(168, zc - 30, 4), (168, zc + 30, 4), (202, zc + 30, 9), (210, zc + 20, 5), (210, zc - 30, 6)], seg=5)
        add(prism("ko-end-right", cap, 44, trim, "XZ", (0, 61, 0), bevel=2.5))
        add(k.cyl("ko-x-knob", 13, 14, (218, 40, zc + 4), rubber, rot=(0, rad(90), 0), bevel=1.8))
        for i in range(24):
            a = 2 * math.pi * i / 24
            box("ko-knurl", (12, 1.3, 1.3), (218.4, 40 + 13 * math.cos(a), zc + 4 + 13 * math.sin(a)), rubber, 0.3)
        for at in ((-192, 15.6, zc + 22), (-192, 15.6, zc - 22), (188, 16.6, zc + 20), (188, 16.6, zc - 20)):
            objs.extend(screw(at, 3.2, rubber, dark, "Y", 1.4))
        # nozzle wiper and purge arm under the right end
        add(prism("ko-wiper", fillet([(150, 268, 3), (204, 268, 6), (204, 312, 5), (172, 312, 4), (166, 286, 4), (150, 282, 2)], seg=5), 34, trim,
                  "XZ", (0, 52, 0), bevel=2))
        box("ko-wiper-arm", (56, 24, 4), (146, 22, 270), steel, 0.6)
        box("ko-wiper-pad", (18, 14, 7), (130, 20, 275), rubber, 1.2)
        add(k.cyl("ko-wiper-servo", 7, 5, (186, 17, 292), black, rot=(rad(90), 0, 0), bevel=0.8))
        objs.extend(screw((186, 14, 292), 3, steel, dark, "Y", 1.2))
        # toolhead: graphite shell, gloss front, side louvres, filament hub, nozzle
        tx = 34
        shell = fillet([(-37, 298, 6), (-27, 284, 4), (27, 284, 4), (37, 298, 6), (37, 402, 6), (-37, 402, 6)], seg=6)
        add(prism("ko-head", [(x + tx, z) for x, z in shell], 64, body, "XZ", (0, 26, 0), bevel=3))
        add(prism("ko-head-seam", [(tx + x * 1.004, 344 + (z - 344) * 1.004) for x, z in shell], 0.9, dark, "XZ", (0, -8, 0)))
        face = fillet([(-26, 312, 5), (-20, 304, 4), (20, 304, 4), (26, 312, 5), (26, 393, 5), (21, 399, 4), (-21, 399, 4), (-26, 393, 5)], seg=6)
        add(prism("ko-head-gloss", [(x + tx, z) for x, z in face], 7, gloss, "XZ", (0, -36, 0), bevel=2.2))
        add(k.torus("ko-head-fan", 15, 0.5, (tx, -43.2, 360), black, rot=(rad(90), 0, 0), seg=96, ring=8))
        box("ko-head-light", (30, 1.2, 3.2), (tx, -38.6, 293), glow("ko-light", "#dfeaff", 2.2), 0.5)
        for s in (-1, 1):
            for i in range(8):
                box("ko-louvre", (1.0, 26, 3.0), (tx + s * 37, -8, 322 + i * 8.2), dark, 0.4, (rad(s * 28), 0, 0))
        box("ko-head-lid", (66, 50, 7), (tx, -4, 404), trim, 2.5)
        box("ko-hub", (24, 28, 58), (tx + 4, -4, 434), trim, 2.5)
        box("ko-hub-seam", (24.4, 28.4, 0.9), (tx + 4, -4, 421), dark, 0)
        box("ko-hub-top", (20, 24, 4), (tx + 4, -4, 464), black, 1)
        box("ko-cutter", (10, 12, 14), (tx + 24, -4, 412), rubber, 2)
        box("ko-head-plug", (15, 11, 15), (tx - 20, 2, 413), orange, 2)
        box("ko-hotend", (24, 20, 12), (tx, -2, 279), black, 2)
        add(k.cyl("ko-nozzle-hex", 5, 4, (tx, -2, 271), brass, seg=6))
        add(k.cyl("ko-nozzle", 1.2, 5, (tx, -2, 266.6), brass, seg=32, r2=4))
        # rear: Y motor and the bed's ribbed lead
        box("ko-y-motor", (54, 40, 48), (32, 196, 84), black, 4)
        box("ko-y-label", (24, 16, 0.6), (32, 196, 108.2), yellow, 0)
        lead = [(-120, 176, 62), (-128, 190, 120), (-104, 196, 190), (-66, 188, 196), (-52, 168, 150), (-56, 144, 112), (-60, 122, 97)]
        add(pipe("ko-bed-lead", lead, lambda t: 6.0 + 0.7 * math.cos(t * 2 * math.pi * 60), rubber, 60, 16))
        # leads down the left: gantry to base
        for d, x0 in ((0, -184), (6, -196)):
            box("ko-usb-c", (11, 9, 20), (x0, 36, 306), orange, 2)
            add(pipe("ko-lead", [(x0, 36, 300), (x0, 35, 272), (x0 + 14, 22 - d, 225), (x0 + 16, 8 - d, 160), (x0 + 2 - d, 0, 100),
                                 (x0 - 2, -14 - d, 56), (-172 + d * 0.3, -44 - d, 38), (-160, -50 - d, 36)], 2.6, orange, 14, 12))
        # filament tubes: clip on the gantry's left end, then over the top into the hub
        box("ko-clip", (12, 24, 16), (-222, 36, zc + 6), blue, 2)
        way = [(-224, 36, 300), (-223, 36, 354), (-218, 34, 430), (-176, 24, 540), (-96, 10, 610), (-20, 0, 604), (28, -4, 540),
               (tx + 4, -4, 480), (tx + 4, -4, 462)]
        off = [(-4.2, -4), (4.2, -4), (-4.2, 4), (4.2, 4)]
        ace = Vector((-392, 96, 0))
        down = [(ace.x + 120, ace.y + 150, 120), (ace.x + 150, ace.y + 160, 150), (-236, 130, 175), (-232, 60, 230)]
        for i, (a, b) in enumerate(off):
            add(pipe("ko-tube", [(x + a, y + b, z + (a - b) * 0.3) for x, y, z in down + way], 2.05, ptfe, 14, 12))
        add(pipe("ko-head-lead", [(-206, 40, zc + 30), (-196, 38, 440), (-160, 30, 536), (-92, 16, 598), (-30, 6, 590), (4, 2, 530),
                                  (tx - 20, 2, 450), (tx - 20, 2, 420)], 2.5, orange, 14, 12))
        for p, q in ((3, 4), (4, 5), (5, 6)):
            a, b = Vector(way[p]), Vector(way[q])
            o = k.cyl("ko-tie", 10.5, 5, (a + b) / 2 + Vector((0, 0, 7)), smoke("ko-tie", (0.8, 0.82, 0.85), 0.2), seg=32, bevel=1)
            o.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
            add(o)
        # touch screen on its own stand
        sc = [k.rrect_slab("ko-tab", 84, 138, 11, 9, trim, bevel=2.5), k.rrect_slab("ko-tab-glass", 80, 134, 1.4, 7.5, gloss, bevel=0.5),
              k.quad("kobra-screen", 60, 104, k.screen_mat("kobra-screen", k.PAINT / "ui.png", 5.0)),
              k.rbox("ko-tab-foot", (50, 8, 66), (0, -25.5, -27), trim, bevel=3, rot=(rad(-32), 0, 0))]
        sc[1].location.z, sc[2].location.z, sc[2].location.y = 10.4, 11.9, 2
        bpy.context.view_layer.update()
        T = Matrix.Translation((206, -196, 64.5)) @ Matrix.Rotation(rad(-10), 4, "Z") @ Matrix.Rotation(rad(68), 4, "X")
        for o in sc:
            o.matrix_world = T @ o.matrix_world
        objs += sc
        add(pipe("ko-tab-lead", [(196, -176, 40), (190, -160, 16), (176, -168, 8), (164, -170, 26)], 2.4, rubber, 12, 10))

        # ACE Pro
        n0 = len(objs)
        cutz = 112.0
        low = fillet([(-141.5, 6, 16), (-141.5, cutz, 0), (141.5, cutz, 0), (141.5, 6, 16)], seg=12)
        add(prism("ace-body", low, 366, body, "YZ", (-183, 0, 0), bevel=2))
        up = fillet([(60, cutz), (60, 234.5, 3), (141.5, 234.5, 16), (141.5, cutz)], seg=10)
        add(prism("ace-back", up, 366, body, "YZ", (-183, 0, 0), bevel=2))
        glass = smoke("ace-smoke", (0.60, 0.59, 0.58), 0.03)
        arc = fillet([(-141, cutz), (-141, 233.5, 46), (60, 233.5)], False, seg=16)
        m = len(arc) - 1
        add(grid("ace-lid", 1, m, lambda u, v: (-181 + 362 * u, *arc[round(v * m)]), glass))
        for sx in (-1, 1):
            bm = bmesh.new()
            bm.faces.new([bm.verts.new((sx * 181, y, z)) for y, z in arc + [(60, cutz)]])
            add(k.mesh_obj("ace-lid-side", bm, glass))
            add(pipe("ace-lid-edge", [(sx * 181, y, z) for y, z in arc], 1.7, trim, 1, 10))
        box("ace-lid-foot", (364, 5, 7), (0, -139, cutz + 3), trim, 1.5)
        box("ace-gap", (367, 284, 1.2), (0, 0, cutz), dark, 0)
        box("ace-deck", (356, 196, 4), (0, -40, cutz + 1), black, 1)
        box("ace-rail", (346, 26, 20), (0, -118, cutz + 12), alu, 2.5)
        tones = ("#e0703a", "#7fae2e", "#1f8fc4", "#5a4e8c")
        for i, tone in enumerate(tones):
            x = -129 + 86 * i
            box("ace-port", (15, 13, 0.8), (x - 10, -117, cutz + 22.2), orange, 0.3)
            box("ace-tick", (1.6, 0.6, 10), (x - 10, -131.2, cutz + 12), glow("ace-led", "#cfe0ff", 1.5), 0.2)
            fil = skin(f"ace-filament-{i}", tone, 0.34, 1.0, 0.0, scale=S)
            wind = [(24, -29)]
            for t in range(33):
                z = -28.4 + 1.775 * t
                wind += [(83.2, z - 0.80), (84.1, z - 0.45), (84.4, z), (84.1, z + 0.45), (83.2, z + 0.80)]
            wind.append((24, 29.4))
            at = (x, -14, 112)
            add(k.lathe("ace-winding", wind, fil, 128, at, (0, rad(90), 0)))
            board = skin("ace-card", "#8d6a48", 0.75, 1.2, 0.4, scale=S)
            for z in (-31.5, 31.5):
                fl = k.lathe("ace-flange", [(27, -1.6), (99, -1.6), (99.5, 0), (99, 1.6), (27, 1.6), (27, -1.6)], board, 128,
                             (x + z, -14, 112), (0, rad(90), 0))
                add(fl)
            add(pipe("ace-strand", [(x - 4, -92, 150), (x - 8, -112, 143), (x - 10, -117, cutz + 23)], 0.9, fil, 8, 8))
        add(prism("ace-latch", fillet([(-29, 95, 10), (29, 95, 10), (29, 116, 10), (-29, 116, 10)], seg=10), 9, alu, "XZ", (0, -141, 0), bevel=2))
        add(prism("ace-latch-button", fillet([(-13, 100.5, 5), (13, 100.5, 5), (13, 110.5, 5), (-13, 110.5, 5)], seg=8), 1.2, steel, "XZ",
                  (0, -149.6, 0), bevel=0.5))
        add(text("ace-name", "ACE", 9, steel, (118, -141.9, 84), "XZ", spacing=1.1))
        box("ace-pro", (25, 0.5, 9.5), (144, -141.8, 84), orange, 0)
        add(text("ace-pro-t", "PRO", 7.6, body, (144, -142.3, 84), "XZ", spacing=1.1))
        for i in range(14):
            box("ace-vent", (0.8, 34, 4), (183.2, 70 - 0 * i, 30 + i * 5.5), dark, 0)
        for sx in (-1, 1):
            for sy in (-1, 1):
                add(k.cyl("ace-foot", 13, 8, (sx * 150, sy * 105, 3.6), rubber, bevel=1))
        bpy.context.view_layer.update()
        T = Matrix.Translation(ace) @ Matrix.Rotation(rad(6), 4, "Z")
        for o in objs[n0:]:
            o.matrix_world = T @ o.matrix_world
        card((-0.16, 0.26, 0.20), (0.26, 0.20), 4.0, 24, (0, 0, 0.03))
        return fin(objs, 880)

    return {
        "roomba-692-local-mqtt": (roomba, "top", 24, -4, 31, 1.62),
        "roborock-s8-local-server": (roborock, "top", -24, 4, 28, 1.62),
        "echo-dot-3rd-gen-localdot-board": (echo_dot, "top", -8, -4, 33, 1.24),
        "xiaomi-xiaoai-lx06-patch": (xiaoai, "up", -24, -6, 22, 1.0),
        "anycubic-kobra-3-rinkhals": (kobra, "up", 14, -4, 15, 1.18),
    }
