"""The eleven full setups in community-builds.json, in the library's pale studio.

Where a maker publishes the drawings, the picture is made from them. They are not kept in this repository; put them in
<cache>/setups/ first:
  tiny-engineer.glb  https://tinyengineer.dev/build/assembly/models/sg90.glb (jamro, CERN-OHL-S-2.0). The emblem is a
                     reserved mark, so it is left off.
  so-arm102/         simulation/urdf of github.com/roboninecom/SO-ARM102 (CERN-OHL-P-2.0): so_arm_102.urdf, meshes/*.stl.
                     The hand-held arm's grip is modelled here from the assembly drawings.
  t-deck-max/        case/{surface-covre,middle-bezel,rear-cover-max}.stl of github.com/Xinyuan-LilyGO/T-Deck-MAX (MIT)
  omi/               case-a, case-b, frame, led and wrapper from omi-device-charger-assembly.step of
                     github.com/BasedHardware/omi (MIT), saved as STL in mm
Existing Hackshop models (site/public/renders/<id>/model.glb) are used for the boards already in the catalog. The rest is
modelled here in millimetres from the makers' sizes and photos (looked at, never shipped).
Screen art: teardowns_art/setups.py <paint>; each scene reads <paint>/<setup id>/.
"""
import json
from pathlib import Path


def register(kit):
    bpy, bmesh, math, V, Matrix = kit.bpy, kit.bmesh, kit.math, kit.V, kit.Matrix
    rbox, slab, quad, cyl, tube, disc = kit.rbox, kit.rrect_slab, kit.quad, kit.cyl, kit.tube, kit.disc
    plastic, metal, glass_black, screen_mat, Mat, lin = kit.plastic, kit.metal, kit.glass_black, kit.screen_mat, kit.Mat, kit.lin
    SRC, RENDERS, PAINT = kit.CACHE / "setups", kit.HERE.parents[1] / "site/public/renders", kit.PAINT
    BOARDS = json.loads((kit.HERE / "teardowns_art/setup_boards.json").read_text())
    Rot, T, S = (lambda deg, ax: Matrix.Rotation(math.radians(deg), 4, ax)), Matrix.Translation, Matrix.Scale

    # ------------------------------------------------------------ helpers

    def move(objs, M):
        bpy.context.view_layer.update()
        for o in objs:
            o.matrix_world = M @ o.matrix_world
        bpy.context.view_layer.update()
        return objs

    def finish(objs, scale=1.0, extra=()):
        every = list(objs) + list(extra)
        move(every, S(scale, 4))
        kit.mm(every)
        lo, hi = kit.bounds(objs)
        move(every, T(-(lo + hi) / 2))
        kit.extras.extend(extra)
        return list(objs), None

    def simple(name, color, rough=0.5, metallic=0.0, coat=0.0, glow=0.0):
        m = Mat(name)
        m.set(Base_Color=lin(color), Roughness=rough, Metallic=metallic, Coat_Weight=coat)
        if glow:
            m.set(Emission_Color=lin(color), Emission_Strength=glow)
        return m

    def sil_black():
        return plastic("rubber", "#1c1d1f", 0.6)

    def printed(name, color, rough=0.5, step=0.28, depth=0.35):
        """3D-printed plastic: fine horizontal layer lines (object space, mm)."""
        m = plastic(name, color, rough, var=0.04)
        w = m.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Z")
        w.inputs["Scale"].default_value = 0.314 / step
        m.link(kit.coord(m, "Object", 1.0), w.inputs["Vector"])
        b = m.node("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = depth, 0.00004
        m.link(w.outputs["Fac"], b.inputs["Height"])
        m.link(b.outputs["Normal"], m.bsdf.inputs["Normal"])
        return m

    def picture(name, path, rough=0.5, coat=0.0, spec=0.4):
        """Printed art on a surface: the image is the colour."""
        m = Mat(name)
        t = m.node("ShaderNodeTexImage")
        t.image, t.interpolation, t.extension = kit.image(path), "Cubic", "EXTEND"
        m.link(m.node("ShaderNodeUVMap").outputs["UV"], t.inputs["Vector"])
        m.link(t.outputs["Color"], m.bsdf.inputs["Base Color"])
        m.set(Roughness=rough, Coat_Weight=coat, Coat_Roughness=0.2, Specular_IOR_Level=spec)
        return m

    def stl(path, mat, name=None):
        bpy.ops.wm.stl_import(filepath=str(path))
        o = bpy.context.selected_objects[0]
        o.name = name or path.stem
        o.data.materials.clear()
        o.data.materials.append(mat.mat)
        o.data.shade_smooth()
        o.data.set_sharp_from_angle(angle=math.radians(28))
        return o

    def glb(path, drop=()):
        """Import a model, bake its poses, throw away the helpers."""
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(path))
        new = [o for o in bpy.data.objects if o not in before]
        out = [o for o in new if o.type == "MESH"]
        bpy.context.view_layer.update()
        for o in out:
            mw = o.matrix_world.copy()
            o.parent = None
            o.data = o.data.copy()
            o.data.transform(mw)      # so bounds are measured along the scene's axes
            o.matrix_world = Matrix.Identity(4)
        for o in new:
            if o not in out or o.name.split(".")[0] in drop:
                if o in out:
                    out.remove(o)
                bpy.data.objects.remove(o, do_unlink=True)
        return out

    def wire(name, a, b, mat, lift=14, r=0.62, bend=0.0):
        """A jumper: stiff plug at each end, then a slack arc between two breadboard holes."""
        a, b = V(*a), V(*b)
        side = (b - a).cross(V(0, 0, 1)).normalized() * bend
        m = (a + b) / 2 + side
        pts = [a, a + V(0, 0, 9), a.lerp(m, .28) + V(0, 0, lift + 5), m + V(0, 0, lift + 8), b.lerp(m, .28) + V(0, 0, lift + 5), b + V(0, 0, 9), b]
        out = [tube(name, [tuple(p) for p in pts], r, mat)]
        for p in (a, b):
            out.append(rbox(name + "-plug", (2.3, 2.3, 8.5), (p.x, p.y, p.z + 4.4), simple("jw-plug", "#17181a", 0.45), bevel=0.25))
        return out

    # ------------------------------------------------------------ shared pieces

    def breadboard(cols, art):
        """A solderless breadboard, 55 x 8.5 mm. Returns the part and a function from (column, row a..j) to its hole."""
        W = cols * 2.54 + 5.5
        side = plastic("bb-side", "#e6e3d8", 0.5, var=0.03)
        body = slab("bb-body", W, 55, 8.5, 1.0, side, bevel=0.35)
        top = quad("bb-top", W - .7, 54.3, picture("bb-top", art, 0.55))
        top.location.z = 8.53
        rows = {c: s * (3.81 + i * 2.54) for s, names in ((1, "edcba"), (-1, "fghij")) for i, c in enumerate(names)}
        rows.update({"+t": 24.4, "-t": 21.86, "+b": -21.86, "-b": -24.4})
        return [body, top], lambda c, r: ((c - (cols + 1) / 2) * 2.54, rows[r], 8.5)

    def devkit(x):
        """Espressif's ESP32-S3-DevKitC-1 from the catalog, USB sockets to the left, plugged in across the channel."""
        ks = glb(RENDERS / "espressif-esp32-s3-devkitc-1/model.glb")
        for m in {s.material for o in ks for s in o.material_slots if s.material}:
            m.name = "dk-" + m.name
        return move(ks, T((x, -1.27, 8.5 + 4.1)) @ Rot(-90, "Z") @ S(10, 4))

    def usb_plug(x, y, z, col, run):
        """USB-C plug entering from the left, with its lead (the lead follows, it does not steer the framing)."""
        rub, st = plastic("up-rub", col, 0.55), metal("up-steel", "#b9bbbd", 0.3)
        parts = [rbox("up-shell", (7, 8.3, 2.5), (x - 1.2, y, z), st, bevel=1.1), rbox("up-body", (17, 11, 6), (x - 13, y, z), rub, bevel=2.2),
                 cyl("up-relief", 2.4, 9, (x - 25.5, y, z), rub, rot=(0, math.radians(-90), 0), r2=1.8)]
        return parts, tube("up-lead", [(x - 28, y, z), (x - 40, y, z - 1), *run], 1.75, rub)

    def laptop(art, w=304, d=212, open_=112):
        """A plain grey laptop, no maker's mark. Hinge at the back, screen facing the viewer."""
        alu, key = metal("lt-alu", "#a9acae", 0.36, blast=0.05), plastic("lt-key", "#1a1b1d", 0.5)
        base = slab("lt-base", w, d, 11, 9, alu, bevel=1.4)
        objs = [base]
        well = slab("lt-well", w - 34, 98, .2, 4, simple("lt-well", "#101113", 0.6))
        well.location = (0, 36, 10.95)
        objs.append(well)
        x0, pitch = -(w - 38) / 2, (w - 38) / 14
        for r in range(5):
            for c in range(14):
                if r == 4 and 4 <= c <= 8:
                    if c == 4:
                        k = slab("lt-key", pitch * 5 - 2.4, 16.2, .9, 1.6, key, seg=4, bevel=.2)
                        k.location = (x0 + pitch * 6.5, 36 + 38 - r * 19, 11.1)
                        objs.append(k)
                    continue
                k = slab("lt-key", pitch - 2.4, 16.2, .9, 1.6, key, seg=4, bevel=.2)
                k.location = (x0 + pitch * (c + .5), 36 + 38 - r * 19, 11.1)
                objs.append(k)
        pad = slab("lt-pad", 122, 72, .25, 4, metal("lt-pad", "#9fa2a4", 0.3))
        pad.location = (0, -58, 10.9)
        objs.append(pad)
        lid = slab("lt-lid", w, d - 4, 5, 9, alu, bevel=1.2)
        glass = slab("lt-glass", w - 3, d - 7, .5, 7.5, glass_black("lt-glass", 0.05))
        scr = quad("lt-screen", w - 14, (w - 14) * 10 / 16, screen_mat("lt-screen", art, 3.0, smudge=0.03))
        glass.location.z, scr.location.z = 4.8, 5.36
        move([lid, glass, scr], T((0, d / 2 - 5, 11.5)) @ Rot(180 - open_, "X") @ Rot(0, "X") @ T((0, (d - 4) / 2, 0)))
        objs += [lid, glass, scr, cyl("lt-hinge", 4.2, w * .74, (0, d / 2 - 4.5, 10.5), plastic("lt-hinge", "#3a3c3e", 0.5), rot=(0, math.radians(90), 0))]
        return objs

    def pcb(key, art):
        """An invented board from setup_boards.json with its parts on it. Face up, bottom at z = 0."""
        b = BOARDS[key]
        t = 1.6
        objs = [slab("pb-edge", b["w"], b["h"], t, 2.4, simple("pb-edge", "#8f8a5c", 0.6))]
        top = slab("pb-top", b["w"], b["h"], .05, 2.4, picture("pb-top", art, 0.36, coat=0.5))
        top.location.z = t
        objs.append(top)
        black, steel, tin = plastic("pb-ic", "#1b1c1e", 0.5), metal("pb-steel", "#bfc1c2", 0.28), metal("pb-tin", "#c4c4c0", 0.35)
        white, tan, gold = plastic("pb-white", "#e9e6dc", 0.5), simple("pb-tan", "#a08458", 0.5), metal("pb-gold", "#d9b45e", 0.3)
        grey = plastic("pb-grey", "#4a4c50", 0.6)
        glow = simple("pb-led", "#7dffb0", 0.3, glow=5.0)
        for kind, x, y, r in b["parts"]:
            P = []
            box = lambda n, s, c, m, bv=.12: P.append(rbox("pb-" + n, s, (c[0], c[1], c[2]), m, bevel=bv, seg=2))
            if kind in ("c", "r", "led"):
                box("smd", (1.0, 1.05, .6 if kind == "c" else .42), (0, 0, .3 if kind == "c" else .22), {"c": tan, "r": black, "led": glow}[kind], .05)
                for s in (-1, 1):
                    box("cap", (.42, 1.08, .64 if kind == "c" else .44), (s * .68, 0, .32 if kind == "c" else .22), tin, .05)
            elif kind == "qfn":
                box("qfn", (5, 5, .85), (0, 0, .45), black)
                P.append(cyl("pb-dot", .28, .02, (-1.8, 1.8, .885), grey, seg=20))
            elif kind == "ldo":
                box("ldo", (6.5, 3.5, 1.6), (0, 0, .9), black, .2)
                for sx in (-2.3, 0, 2.3):
                    box("leg", (.75, 1.3, .2), (sx, -2.3, .15), tin, .05)
                box("leg", (3.0, 1.3, .2), (0, 2.3, .15), tin, .05)
            elif kind == "soic":
                box("soic", (4.9, 3.9, 1.5), (0, 0, .95), black, .2)
                for i in range(4):
                    for s in (-1, 1):
                        box("leg", (.42, 1.2, .2), (-1.9 + 1.27 * i, s * 2.4, .16), tin, .05)
            elif kind == "sensor":
                box("sensor", (2.6, 2.6, .9), (0, 0, .45), white)
                P.append(cyl("pb-dot", .55, .03, (0, 0, .91), black, seg=28))
            elif kind == "xtal":
                box("xtal", (3.2, 2.5, .75), (0, 0, .4), steel, .15)
            elif kind == "ind":
                box("ind", (6.2, 6.2, 3.0), (0, 0, 1.5), grey, .5)
            elif kind == "cap":
                box("capb", (6.3, 6.3, .7), (0, 0, .4), black, .5)
                P.append(cyl("pb-can", 3.1, 5.4, (0, 0, 3.3), steel, seg=48, bevel=.4))
            elif kind == "btn":
                box("btn", (5.1, 5.1, 1.5), (0, 0, .8), steel, .2)
                P.append(cyl("pb-knob", 1.6, .9, (0, 0, 1.9), black, seg=40, bevel=.15))
            elif kind == "usbc":   # opening towards -Y of the part
                box("usb", (8.94, 7.3, 3.2), (0, -.6, 1.62), steel, 1.45)
                P.append(rbox("pb-hole", (7.9, 1.2, 2.3), (0, -3.95, 1.62), simple("pb-void", "#08090a", 0.7), bevel=1.0))
            elif kind == "jst":
                box("jst", (7.6, 5.4, 4.0), (0, 0, 2.0), white, .25)
                box("jstv", (6.4, 1.2, 2.9), (0, -2.5, 2.1), simple("pb-shade", "#6e6a60", 0.8), .1)
            elif kind == "hdr":
                box("hdr", (38.1, 2.5, 2.5), (0, 0, 1.25), black, .1)
                for i in range(15):
                    box("pin", (.62, .62, 8.6), (-17.78 + 2.54 * i, 0, 4.3), gold, .08)
            elif kind == "module":
                box("mod", (18, 25.5, .8), (0, 2.6, .4), simple("pb-mod", "#16181a", 0.45, coat=.3), .05)
                box("can", (15.8, 17.6, 2.3), (0, 0, 1.95), steel, .35)
                for i in range(5):
                    box("ant", (14 if i % 4 == 0 else 1.0, .6, .03), (0 if i % 4 == 0 else -6 + 3 * i, 11 + i * .9, .82), gold, 0)
            objs += move(P, T((x, y, t)) @ Rot(r + (0 if kind != "usbc" else 0), "Z"))
        return objs

    # ------------------------------------------------------------ the setups

    def claw():
        """The documented low-cost start: a DevKitC-1 on a half-size breadboard, and the chat that programs it."""
        art = PAINT / "esp-claw-chat-programmed-board"
        bb, hole = breadboard(30, art / "breadboard.png")
        objs = bb + devkit(-2)
        for o in objs:
            if "ledlens" in o.name:
                o.data.materials.clear()
                o.data.materials.append(simple("ec-led", "#58ff9a", 0.3, glow=9.0).mat)
        plug, lead = usb_plug(-34.5, -1.27 - 6.5, 14.2, "#e9e8e4", [(-78, -6, 9), (-104, 8, 2), (-150, 60, 1.8)])
        objs += plug
        ti = metal("ph-frame", "#77797b", 0.3, blast=0.06)
        body = slab("ph-body", 71.5, 147, 7.8, 11, ti, seg=20, bevel=1.4)
        glass = slab("ph-glass", 70.3, 145.8, .3, 10.4, glass_black("ph-glass", 0.03), seg=20)
        glass.location.z = 7.7
        scr = slab("ph-screen", 66.5, 142, .02, 8.6, screen_mat("ph-screen", art / "phone.png", 3.0, smudge=0.02), seg=20)
        scr.location.z = 8.02
        phone = move([body, glass, scr], T((88, 10, 0)) @ Rot(-9, "Z"))
        return finish(objs + phone, 0.44, [lead])

    def xiaozhi():
        """XiaoZhi's breadboard build: DevKitC-1, INMP441 microphone, MAX98357A amplifier, 0.91 inch OLED and a speaker."""
        art = PAINT / "xiaozhi-esp32-voice-assistant"
        bb, hole = breadboard(63, art / "breadboard.png")
        objs = bb + devkit(-42)
        gold, tin, black = metal("xz-gold", "#d9b45e", 0.3), metal("xz-tin", "#c4c4c0", 0.35), plastic("xz-black", "#17181a", 0.45)

        def pins(n, c0, row):
            out = []
            for i in range(n):
                x, y, _ = hole(c0 + i, row)
                out += [rbox("xz-pin", (.6, .6, 9), (x, y, 11.6), gold, bevel=.1), rbox("xz-hd", (2.5, 2.4, 2.5), (x, y, 9.8), black, bevel=.15)]
                out.append(cyl("xz-sol", .85, .5, (x, y, 13.05), tin, seg=20, r2=.45))
            return out

        # OLED, 38 x 12 mm, four pins on its left edge row
        ox, oy, _ = hole(35, "a")
        oled = [slab("xz-ob", 38, 12, 1.2, 1.0, simple("xz-obm", "#1f3f78", 0.4, coat=.4))]
        oled.append(rbox("xz-og", (30, 11.5, 1.4), (3, 0, 1.9), glass_black("xz-og", 0.03), bevel=.15))
        face = quad("xz-screen", 22.4, 5.6, screen_mat("xz-screen", art / "oled.png", 4.0, smudge=0.02))
        face.location = (3, .3, 2.62)
        oled.append(face)
        for i in range(4):
            oled.append(cyl("xz-op", .85, .6, (-17.4, -3.81 + 2.54 * i, 1.4), tin, seg=20))
        objs += move(oled, T((ox + 12, oy - 1, 11.2)))
        objs += [rbox("xz-foot", (2.4, 10, 2.6), (ox - 5.4, oy - 1, 9.9), black, bevel=.2)]
        # microphone: a 14 mm round board, port up
        mx, my, _ = hole(38, "h")
        mic = [cyl("xz-mb", 7, 1.2, (0, 0, .6), simple("xz-mbm", "#5b3a86", 0.4, coat=.4), seg=72), rbox("xz-mc", (4.7, 3.8, 1), (0, 0, 1.7), metal("xz-mcm", "#d6b566", 0.28), bevel=.1),
               cyl("xz-mp", .4, .1, (.9, 0, 2.2), simple("xz-void", "#050505", .8), seg=20)]
        for s in (-1, 1):
            for i in range(3):
                mic.append(cyl("xz-ms", .85, .5, (-2.54 + 2.54 * i, s * 5.08, 1.4), tin, seg=20))
        objs += move(mic, T((mx, my, 11.2)))
        # amplifier: 19 x 18 mm with a green screw terminal
        ax, ay, _ = hole(53, "h")
        amp = [slab("xz-ab", 19, 18, 1.4, 1.2, simple("xz-abm", "#6a3f94", 0.4, coat=.4)), rbox("xz-ac", (3, 3, .8), (0, 1, 1.8), black, bevel=.1)]
        for sx in (-2.2, 2.2):
            amp.append(rbox("xz-cap", (1.6, .9, .8), (sx * 1.9, 3.5, 1.8), simple("xz-tan", "#a08458", .5), bevel=.08))
        amp.append(rbox("xz-term", (7.4, 6.6, 7.6), (0, 6.4, 5.2), plastic("xz-termm", "#2f8a5c", 0.45), bevel=.3))
        for sx in (-1.8, 1.8):
            amp.append(cyl("xz-screw", 1.4, .3, (sx, 6.4, 9.1), tin, seg=28))
        for i in range(7):
            amp.append(cyl("xz-as", .85, .6, (-7.62 + 2.54 * i, -7.4, 1.6), tin, seg=20))
        objs += move(amp, T((ax, ay - 1, 11.2)))
        for c0, n, row in ((50, 7, "j"), (37, 3, "j"), (37, 3, "f")):
            objs += pins(n, c0, row)
        # jumpers in the usual colours
        J = lambda n, col: simple("jw-" + n, col, 0.4, coat=.2)
        red, blk, blu, yel, grn, org, wht = J("r", "#c4342c"), J("k", "#1c1d1f"), J("b", "#2b62b8"), J("y", "#e0b22c"), J("g", "#2f8f56"), J("o", "#dd6e25"), J("w", "#d9d8d2")
        for a, b_, m, l, bd in (((9, "a"), (30, "b"), yel, 6, 7), ((11, "a"), (30, "c"), blu, 9, 4), ((5, "+t"), (30, "d"), red, 11, -4), ((23, "-t"), (30, "e"), blk, 6, 2),
                                ((12, "j"), (36, "i"), grn, 10, -5), ((14, "j"), (38, "i"), wht, 14, -3), ((16, "j"), (40, "i"), org, 8, -7),
                                ((20, "i"), (50, "i"), blu, 3, -9), ((21, "i"), (52, "i"), yel, 1, -13), ((42, "g"), (47, "-b"), blk, 4, 2), ((56, "i"), (60, "+b"), red, 5, 3)):
            objs += wire("jw", hole(*a), hole(*b_), m, lift=l, bend=bd)
        # speaker, 40 mm, on the desk behind the board
        sx, sy = 62, 58
        cone = kit.lathe("xz-spk", [(0, 6.2), (6.5, 7.4), (7.2, 6.4), (16, 11.2), (17.2, 12.3), (18.6, 12.2), (20, 12), (20, 9.4), (18, 9), (13, 3), (0, 3)], plastic("xz-spkm", "#1c1d1f", 0.6), seg=128, loc=(sx, sy, 0))
        rim = kit.lathe("xz-rim", [(18.4, 12.25), (20.1, 12.35), (20.1, 9.2), (18.4, 9.2)], metal("xz-rimm", "#a8aaac", 0.35), seg=128, loc=(sx, sy, 0))
        mag = cyl("xz-mag", 10, 4, (sx, sy, 2), metal("xz-magm", "#8c8e90", 0.4), seg=96, bevel=.4)
        objs += [cone, rim, mag]
        for d, m in ((-1.8, red), (1.8, blk)):
            objs.append(tube("xz-lead", [(ax + d, ay + 9, 14), (ax + d, ay + 20, 17), (ax + d * 3 + 8, ay + 40, 14), (sx + d * 2 - 6, sy - 26, 9), (sx + d * 2, sy - 18, 9.5)], .6, m))
        return finish(objs, 0.47)

    def omi():
        """The Omi pendant from Based Hardware's own drawings, in its silicone holder, on a cord."""
        d = SRC / "omi"
        alu = metal("om-alu", "#4a4c50", 0.38, blast=0.1)
        sil = plastic("om-sil", "#1c1d1f", 0.62, var=0.04)
        led = simple("om-led", "#ffffff", 0.3, glow=7.0)
        objs = [stl(d / "case-a.stl", alu), stl(d / "case-b.stl", alu), stl(d / "frame.stl", plastic("om-frame", "#26282a", 0.5)), stl(d / "led.stl", led), stl(d / "wrapper.stl", sil)]
        move(objs, Rot(180, "Y"))            # loop up, light towards the viewer
        move(objs, Rot(-78, "X"))            # lying back, resting on its holder
        lo, hi = kit.bounds(objs)
        move(objs, T((0, 0, -lo.z)))
        lo, hi = kit.bounds(objs)
        cord = plastic("om-cord", "#202123", 0.7, var=0.1)
        y, z = hi.y - 3.6, 5.2
        pts = [(-1.2, y, z), (-9, y + 5, 2.4), (-26, y + 6, 1.1), (-41, y - 6, 1.1), (-43, y - 30, 1.1), (-30, y - 45, 1.1), (-10, y - 47, 1.1), (12, y - 46, 1.1),
               (33, y - 42, 1.1), (44, y - 26, 1.1), (40, y - 6, 1.1), (25, y + 6, 1.1), (9, y + 5, 2.4), (1.2, y, z), (-1.2, y, z)]
        lace = tube("om-lace", pts, 1.05, cord)
        slide = cyl("om-slide", 2.1, 7, (0, y - 46.6, 1.9), metal("om-slidem", "#8f9193", 0.3), rot=(0, math.radians(90), 0), bevel=.5)
        return finish(objs + [lace, slide], 0.86)

    def buddy():
        """Agent Buddy on its main board, the 1.75-C, in a small printed cradle."""
        ws = move(glb(RENDERS / "waveshare-esp32-s3-touch-amoled-1-75c/model.glb",
                      drop=("printed-stand", "usb-c-data-cable", "usb-c-host-plug", "usb-c-host-plug-opening-0", "usb-c-device-plug", "usb-c-device-plug-opening-0")), S(1000, 4))
        face = next(o for o in ws if o.name.startswith("amoled-face"))
        glass = next(o for o in ws if o.name.split(".")[0] == "glass")
        pts = [face.matrix_world @ v.co for v in face.data.vertices]
        c = sum(pts, V(0, 0, 0)) / len(pts)
        n = (face.matrix_world.to_3x3() @ face.data.polygons[0].normal).normalized()
        n = n if n.y < 0 else -n
        out = max((glass.matrix_world @ v.co - c).dot(n) for v in glass.data.vertices)
        r = max((p - c).length for p in pts)
        up = (V(0, 0, 1) - n * n.z).normalized()
        m = Matrix((up.cross(n), up, n)).transposed().to_4x4()
        scr = disc("ab-screen", r * .985, screen_mat("ab-screen", PAINT / "agent-buddy-coding-agent-display/buddy.png", 3.0, smudge=0.03))
        scr.matrix_world = T(c + n * (out + .06)) @ m
        bpy.data.objects.remove(face, do_unlink=True)
        ws = [o for o in bpy.data.objects if o.type == "MESH"]
        for o in ws:
            if o.name.split(".")[0] in ("bezel", "glass"):
                o.data.materials.clear()
                o.data.materials.append(glass_black("ab-rim", 0.05).mat)
        move(ws, Rot(-14, "X") @ Rot(90, "X") @ (T(c) @ m).inverted())
        lo, _ = kit.bounds([o for o in ws if o.name.startswith("case")])
        cradle = rbox("ab-cradle", (44, 36, 13), (0, 7, lo.z + 1.5), printed("ab-pla", "#c9692f", 0.5), bevel=3.2, seg=6)
        kit.boolean(cradle, cyl("ab-cut", 28.0, 15.8, (0, 6.6, lo.z + 28.6), sil_black(), seg=160, rot=(math.radians(76), 0, 0)))
        lead = tube("ab-lead", [(6, 22, lo.z + 2), (9, 40, lo.z - 1), (30, 62, lo.z - 3.2), (80, 74, lo.z - 3.2), (150, 60, lo.z - 3.2)], 1.7, sil_black())
        return finish(ws + [cradle], 1.1, [lead])

    def tiny():
        """Tiny Engineer as its builder publishes it, assembled, in the printed red and black. The emblem is left off."""
        ps = glb(SRC / "tiny-engineer.glb", drop=("AiEmblem", "screw-emblem-1", "screw-emblem-2"))
        red, blk = printed("te-red", "#b5392c", 0.46), printed("te-black", "#1d1e20", 0.55)
        kinds = {"Head": red, "Hat": red, "Chest": red, "Mug": red, "LaptopCase": red, "LaptopScreen": red, "LampBase": red, "LampCap": red, "Bell": red, "DeskPad": red,
                 "SeatLeft": red, "SeatRight": red, "LampDiffuser": simple("te-lamp", "#fff3dc", 0.4, glow=2.6), "Coffee": simple("te-coffee", "#2a160c", 0.2),
                 "OLED": glass_black("te-oled", 0.04)}
        steel, servo = metal("te-screw", "#2b2c2e", 0.35), plastic("te-servo", "#2f66b4", 0.35)
        for o in ps:
            k = o.name.split(".")[0]
            if k in ("MainControlBoard", "ESP32-C3-Zero", "ESP32-pin-headers"):
                continue
            m = kinds.get(k, steel if k.startswith(("screw", "nut")) else servo if k.startswith("servo") else blk)
            o.data.materials.clear()
            o.data.materials.append(m.mat)
        # the model's front is +X; the importer has already turned y-up into z-up
        bpy.context.view_layer.update()
        ol = next(o for o in ps if o.name.startswith("OLED"))
        lo, hi = kit.bounds([ol])
        eye = simple("te-eye", "#dff1ff", 0.3, glow=6.0)
        cy, cz = (lo.y + hi.y) / 2, (lo.z + hi.z) / 2 - .4
        for s in (-1, 1):
            e = slab("te-eyes", 4.4, 3.0, .12, .7, eye, seg=6)
            e.matrix_world = T((hi.x + .05, cy + s * 7.2, cz)) @ Rot(90, "Z") @ Rot(90, "X")
            ps.append(e)
        move(ps, Rot(-90, "Z"))
        return finish(ps, 0.5)

    def live():
        """M5Stack's StackChan, one of the four boards in OpenAI's example, showing the captions."""
        ps = move(glb(RENDERS / "m5stack-stackchan/model.glb"), S(1000, 4))
        old = next(o for o in ps if o.name.startswith("cores3-screen"))
        P = old.data.polygons
        pts = [old.matrix_world @ v.co for v in old.data.vertices]
        c = sum(pts, V(0, 0, 0)) / len(pts)
        n = (old.matrix_world.to_3x3() @ P[0].normal).normalized()
        n = n if n.y < 0 else -n
        up = (V(0, 0, 1) - n * n.z).normalized()
        rt = up.cross(n)
        w = 2 * max(abs((p - c).dot(rt)) for p in pts)
        scr = quad("ol-screen", w, w * .75, screen_mat("ol-screen", PAINT / "openai-live-esp32-voice/live.png", 3.0, smudge=0.03))
        scr.matrix_world = T(c + n * .05) @ Matrix((rt, up, n)).transposed().to_4x4()
        bpy.data.objects.remove(old, do_unlink=True)
        ps = [o for o in bpy.data.objects if o.type == "MESH"]
        return finish(ps)

    def crow():
        """CrowPanel Advanced 9 inch, 222 x 130 x 16 mm: black glass, corner screws, on a plain wall bracket turned stand."""
        W, H = 222.0, 130.0
        glass = slab("cp-glass", W - 1, H - 1, 2.0, 2.2, glass_black("cp-glass", 0.04), bevel=.3)
        glass.location.z = 8.2
        back = slab("cp-back", W, H, 8.4, 2.6, plastic("cp-back", "#1b1c1e", 0.45), bevel=.5)
        scr = quad("cp-screen", 196.6, 114.2, screen_mat("cp-screen", PAINT / "crowpanel-esphome-home-assistant-panel/panel.png", 3.0, smudge=0.03))
        scr.location = (0, 0, 10.26)
        objs = [back, glass, scr]
        for sx in (-1, 1):
            for sy in (-1, 1):
                objs += [cyl("cp-post", 3.0, 13, (sx * (W / 2 - 4), sy * (H / 2 - 4), 1.5), metal("cp-postm", "#c6a15a", 0.35), seg=6)]
                objs += [cyl("cp-screw", 2.7, 1.5, (sx * (W / 2 - 4), sy * (H / 2 - 4), 10.8), metal("cp-screwm", "#b9bbbd", 0.3), seg=48, bevel=.4)]
        for y in (28, 14, -2):   # sockets on the left edge
            objs.append(rbox("cp-usb", (6, 9, 3.4), (-W / 2 + 1.6, y, 3), metal("cp-usbm", "#aeb0b2", 0.3), bevel=1.2))
        move(objs, Rot(-12, "X") @ T((0, 0, H / 2 + 7)) @ Rot(90, "X"))
        alu = metal("cp-stand", "#8e9193", 0.4, blast=0.08)
        for s in (-1, 1):
            objs += [rbox("cp-foot", (9, 84, 5), (s * 62, 20, 2.5), alu, bevel=1.2), rbox("cp-lip", (9, 5, 12), (s * 62, -14.5, 6), alu, bevel=1.2),
                     rbox("cp-arm", (9, 5, 78), (s * 62, 14.6, 40), alu, bevel=1.2, rot=(math.radians(-12), 0, 0))]
        return finish(objs, 0.36)

    def deck():
        """T-Deck Max in LILYGO's own case parts: clear shell, white glass, e-paper page, black keys."""
        d = SRC / "t-deck-max"
        clear = Mat("td-clear")
        clear.set(Base_Color=lin("#e9ecec"), Roughness=0.16, Transmission_Weight=0.72, IOR=1.49, Coat_Weight=0.3)
        front = stl(d / "surface-covre.stl", clear)
        rear = stl(d / "rear-cover-max.stl", clear)
        mid = stl(d / "middle-bezel.stl", plastic("td-mid", "#3b3e41", 0.55))
        objs = [front, rear, mid]
        # the case lies on its side in the files: its Z is our width, its X our height, its Y our depth
        move(objs, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        art = PAINT / "t-deck-max-inkdeck-meck"
        core = slab("td-core", 60, 112, 5.6, 5, plastic("td-corem", "#25282a", 0.6))
        core.location = (0, 0, -8.6)
        plate = slab("td-plate", 64.2, 40, .3, 7, plastic("td-platem", "#8d9294", 0.5))
        plate.location = (0, -39, -1.1)
        lens = slab("td-lens", 62.4, 77.6, 1.0, 6.4, plastic("td-lensm", "#dfe3e4", 0.2, coat=.8, var=.02))
        lens.location = (0, 19.6, -.15)
        frame = slab("td-frame", 49.6, 65.6, .04, .6, simple("td-framem", "#50565a", 0.4))
        frame.location = (0, 22.4, .86)
        page = quad("td-page", 48, 64, screen_mat("td-epaper", art / "page.png", 0, epaper=True))
        page.location = (0, 22.4, .92)
        objs += [core, plate, lens, frame, page]
        ink = simple("td-ink", "#3a3f42", .5)
        for x in (-22, 0, 22):    # the three touch keys under the screen
            objs.append(kit.torus("td-touch", 1.25, .16, (x, -14.6, .87), ink, seg=48, ring=8))
        key = picture("td-key", art / "keys.png", 0.42, coat=.15)
        cx, cy = 0.0, -36.45

        def cap(x, y, w, h):
            k = slab("td-keycap", w, h, 1.7, 1.5, key, seg=8, bevel=.35)
            uv = k.data.uv_layers.active.data
            for p in k.data.polygons:
                for li in p.loop_indices:
                    v = k.data.vertices[k.data.loops[li].vertex_index].co
                    uv[li].uv = ((x + v.x - cx) / 66 + .5, (y + v.y - cy) / 34 + .5)
            k.location = (x, y, -.75)
            objs.append(k)

        for r in range(3):
            for c in range(10):
                cap((c - 4.5) * 6.2, -24.25 - r * 7.65, 4.7, 5.6)
        for x, w in ((-21.4, 5.6), (-13.5, 5.6), (-.5, 16.4), (12.6, 5.6), (20.5, 5.6)):
            cap(x, -47.35, w, 5.0)
        move(objs, Rot(90, "X"))
        return finish(objs, 0.72)

    def happy():
        """A bare-to-assembled board lying on its printed review, with a pen."""
        art = PAINT / "kicad-happy-pcb-review"
        sheet = quad("kh-sheet", 148, 210, picture("kh-sheetm", art / "review.png", 0.75, spec=0.25))
        sheet.location.z = .35
        under = slab("kh-paper", 148, 210, .3, .4, simple("kh-paperm", "#d9d8d2", 0.8))
        move([sheet, under], Rot(7, "Z"))
        board = move(pcb("main", art / "board.png"), T((98, 14, .4)) @ Rot(-14, "Z") @ S(1.45, 4))
        pen, tip = plastic("kh-pen", "#1f5a48", 0.35, coat=.4), metal("kh-tip", "#c3c5c6", 0.25)
        P = [cyl("kh-barrel", 4.6, 104, (0, 0, 52), pen, bevel=.8), cyl("kh-cone", 4.4, 15, (0, 0, 111.5), tip, r2=1.0), cyl("kh-nib", .7, 4, (0, 0, 121), tip),
             cyl("kh-ring", 4.8, 3, (0, 0, 98), tip), rbox("kh-clip", (2.4, 1.6, 40), (0, 5.8, 22), tip, bevel=.6), cyl("kh-end", 3.4, 8, (0, 0, -3), tip, bevel=1)]
        move(P, T((84, -104, 4.9)) @ Rot(24, "Z") @ Rot(90, "Y"))
        return finish([sheet, under] + board + P, 0.4)

    def kicad():
        """The board on the laptop screen and the same board, made, in front of it."""
        art = PAINT / "kicad-mcp-server"
        lap = laptop(art / "screen.png")
        board = move(pcb("therm", art / "board.png"), T((214, -52, 0)) @ Rot(-16, "Z") @ S(1.9, 4))
        return finish(lap + board, 0.29)

    def arms():
        """SO-ARM102: the large arm from RoboNine's simulation files, and the hand-held arm with its grip."""
        import xml.etree.ElementTree as ET
        root = ET.parse(SRC / "so-arm102/so_arm_102.urdf").getroot()
        nums = lambda e, k: [float(v) for v in e.get(k).split()]
        shell, dark = printed("sa-shell", "#e4e2da", 0.5, step=.4, depth=.2), plastic("sa-servo", "#1b1c1e", 0.42)
        accent, steel = printed("sa-accent", "#d9772b", 0.5, step=.4, depth=.2), metal("sa-steel", "#a9abad", 0.35)

        def pose(angles, skip=()):
            """Forward kinematics; every link split into printed parts, servos and hardware."""
            M, out, tip = {"base_link": Matrix.Identity(4)}, [], None
            for j in root.findall("joint"):
                pa, ch = j.find("parent").get("link"), j.find("child").get("link")
                q = angles.get(j.get("name"), 0.0)
                ax = V(*nums(j.find("axis"), "xyz"))
                A = Matrix.Rotation(q, 4, ax) if j.get("type") == "revolute" else T(ax * q)
                M[ch] = M[pa] @ T(nums(j.find("origin"), "xyz")) @ A
            for l in root.findall("link"):
                n = l.get("name")
                if n in skip or l.find("visual") is None:
                    continue
                vis = l.find("visual")
                o = stl(SRC / "so-arm102" / Path(vis.find("geometry")[0].get("filename")).name, shell, n)
                bpy.ops.object.select_all(action="DESELECT")
                bpy.context.view_layer.objects.active = o
                o.select_set(True)
                bpy.ops.object.mode_set(mode="EDIT")
                bpy.ops.mesh.select_all(action="SELECT")
                bpy.ops.mesh.remove_doubles(threshold=0.0001)
                bpy.ops.mesh.separate(type="LOOSE")
                bpy.ops.object.mode_set(mode="OBJECT")
                for p in list(bpy.context.selected_objects):
                    e = sorted(p.dimensions)
                    servo = e[2] < 47 and e[1] < 26 and e[2] > 17 or (e[2] < 46.5 and e[1] < 36 and e[0] > 9)
                    m = steel if e[2] < 9 else dark if servo else accent if "clamp" in n else shell
                    p.data.materials.clear()
                    p.data.materials.append(m.mat)
                    p.data.shade_smooth()
                    p.data.set_sharp_from_angle(angle=math.radians(28))
                    p.matrix_world = M[n] @ T(nums(vis.find("origin"), "xyz")) @ S(.001, 4)
                    out.append(p)
            return move(out, S(1000, 4)), {k: S(1000, 4) @ v @ S(.001, 4) for k, v in M.items()}

        big, _ = pose({"base_to_link1": 0.15, "link1_to_link2": -0.15, "link2_to_link3": 0.55, "link3_to_link4": 0.95, "clamp1": 0.022, "clamp2": -0.022})
        small, M = pose({"base_to_link1": 0.15, "link1_to_link2": -0.15, "link2_to_link3": 0.55, "link3_to_link4": 0.35}, skip=("link5_1", "clamp1_1", "clamp2_1"))
        # pistol grip with a finger loop, hung on the wrist
        grip = [rbox("sa-hub", (34, 44, 44), (18, 0, 0), shell, bevel=9, seg=6)]
        secs = [(0, 0, 30, 36), (4, -24, 27, 33), (9, -52, 27, 31), (13, -80, 28, 32), (14, -92, 24, 28)]
        bm, rows = bmesh.new(), []
        for x, z, w, d_ in secs:
            rows.append([bm.verts.new((22 + x + d_ / 2 * math.cos(a) * abs(math.cos(a)) ** -.3, w / 2 * math.sin(a) * max(abs(math.sin(a)), 1e-6) ** -.3, z))
                         for a in (2 * math.pi * (i + .5) / 40 for i in range(40))])
        for a, b_ in zip(rows, rows[1:]):
            for i in range(40):
                bm.faces.new((a[i], a[(i + 1) % 40], b_[(i + 1) % 40], b_[i]))
        bm.faces.new(rows[-1])
        bm.faces.new(rows[0][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        g = kit.mesh_obj("sa-grip", bm, shell, smooth=True, sharp=60)
        sub = g.modifiers.new("s", "SUBSURF")
        sub.levels = sub.render_levels = 2
        grip.append(g)
        grip.append(kit.torus("sa-loop", 13, 3.6, (52, 0, 20), accent, rot=(math.radians(90), 0, 0), seg=72, ring=18))
        grip.append(rbox("sa-lever", (22, 12, 8), (37, 0, 12), accent, bevel=3))
        move(grip, M["link5_1"] @ T((0, 18, 0)))
        small = move(small + grip, S(.86, 4))
        move(big, T((122, 60, 0)) @ Rot(-62, "Z"))
        move(small, T((-122, -60, 0)) @ Rot(-62, "Z"))
        return finish(big + small, 0.2)

    return {
        "esp-claw-chat-programmed-board": (claw, "top", 14, -4, 42, 1.44),
        "xiaozhi-esp32-voice-assistant": (xiaozhi, "top", 14, -6, 40, 1.5),
        "omi-open-source-ai-pendant": (omi, "top", -10, -6, 38, 1.5),
        "agent-buddy-coding-agent-display": (buddy, "up", -10, -14, 14, 1.16),
        "tiny-engineer-desk-robot": (tiny, "up", -26, -4, 20, 1.36),
        "openai-live-esp32-voice": (live, "up", -8, -20, 12, 1.24),
        "crowpanel-esphome-home-assistant-panel": (crow, "up", -22, 6, 12, 1.32),
        "t-deck-max-inkdeck-meck": (deck, "flat", -20, -6, 50, 1.36),
        "kicad-happy-pcb-review": (happy, "top", 6, -4, 48, 1.5),
        "kicad-mcp-server": (kicad, "up", -14, 4, 22, 1.42),
        "so-arm102-lerobot-arms": (arms, "up", 0, -4, 16, 1.62),
    }
