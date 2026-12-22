"""Library devices rebuilt from product photos and published sizes: the Philips Hue A-shape bulbs."""


def register(k):
    m = k.math

    def bulb(height, radius, band=None, silver=False):
        """A Hue A-shape bulb: frosted dome running into a glossy white body, then an Edison screw cap.
        height and radius in mm, cap included; band is the colour of the light, or None when off. The first Hue bulbs had a silver body."""
        cap = 26.5
        neck = 14.6
        z0 = cap + 1.0                      # body starts here
        eq = height - radius                # centre of the dome
        shoulder = z0 + (eq - z0) * 0.62    # where the opaque body meets the diffuser

        def wall(z):                        # one smooth curve from the neck to the widest point
            t = max(0.0, min(1.0, (z - z0) / (eq - z0)))
            s = t * t * (3 - 2 * t)
            return neck + (radius - neck) * (0.35 * t + 0.65 * s)

        body = k.plastic("hue-body", "#a3a5a8", 0.3, coat=0.5) if silver else k.plastic("hue-body", "#f3f2ee", 0.26, coat=0.35)
        glow = k.plastic("hue-dome", "#fbf9f4", 0.42, sss=0.25)
        if band:
            glow.set(Emission_Color=k.lin(band), Emission_Strength=1.15)
        brass = k.metal("hue-cap", "#c9c8c2", 0.24)
        black = k.plastic("hue-insulator", "#17181a", 0.45)
        lead = k.metal("hue-tip", "#a9a79f", 0.42)

        zs = [z0 + (shoulder - z0) * i / 20 for i in range(21)]
        shell = k.lathe("hue-body", [(0, z0 - 0.6), (neck - 1.0, z0 - 0.6), (neck - 0.2, z0 - 0.2)]
                        + [(wall(z), z) for z in zs] + [(wall(shoulder) - 0.45, shoulder + 0.25), (0, shoulder + 0.25)], body, seg=96)
        zs = [shoulder + 0.35 + (eq - shoulder - 0.35) * i / 12 for i in range(13)]
        arc = [(radius * m.cos(a), eq + radius * m.sin(a)) for a in (m.pi / 2 * i / 24 for i in range(1, 25))]
        dome = k.lathe("hue-dome", [(0, shoulder + 0.3), (wall(shoulder) - 0.4, shoulder + 0.3)]
                       + [(wall(z) - (0.12 if z < shoulder + 1 else 0), z) for z in zs] + arc, glow, seg=96)
        # Edison screw: plain collar, a rolled helical thread, black insulator and solder tip
        collar = k.lathe("hue-collar", [(0, cap + 0.8), (13.2, cap + 0.8), (13.5, cap + 0.2), (13.3, cap - 2.6), (12.2, cap - 3.2),
                                        (12.2, 6.4), (11.0, 5.2), (0, 5.2)], brass, seg=96)
        turns, pitch, pts = 4.6, 3.62, []
        for i in range(int(turns * 32) + 1):
            a = 2 * m.pi * i / 32
            ease = min(1, i / 16, (turns * 32 - i) / 16)
            pts.append(((11.55 + 0.75 * ease) * m.cos(a), (11.55 + 0.75 * ease) * m.sin(a), 6.9 + pitch * a / (2 * m.pi)))
        thread = k.tube("hue-thread", pts, 1.28, brass, res=1)
        k.bpy.ops.object.select_all(action="DESELECT")
        k.bpy.context.view_layer.objects.active = thread
        thread.select_set(True)
        k.bpy.ops.object.convert(target="MESH")
        base = k.lathe("hue-insulator", [(0, 5.4), (11.1, 5.4), (9.4, 3.4), (5.4, 1.5), (0, 1.5)], black, seg=64)
        tip = k.lathe("hue-tip", [(0, 1.8), (4.4, 1.8), (4.1, 0.7), (2.4, 0.1), (0, 0)], lead, seg=48)
        objs = [shell, dome, collar, thread, base, tip]
        k.mm(objs)
        lo, hi = k.bounds(objs)
        c = k.Matrix.Translation(-(lo + hi) / 2)
        for o in objs:
            o.matrix_world = c @ o.matrix_world
        k.bpy.context.view_layer.update()
        return objs, None

    return {
        "philips-hue-lca003-ble": (lambda: bulb(110, 31, "#ffd9a8"), "up", 0, -18, 10, 1.02),
        "philips-hue-lca006-hueble": (lambda: bulb(120, 33.5, "#bfe0ff"), "up", 0, 16, 10, 1.02),
        "philips-hue-a19-diyhue": (lambda: bulb(110, 31, silver=True), "up", 0, -18, 10, 1.02),
    }
