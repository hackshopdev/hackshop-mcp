"""The pictures of the site's tools: a checked board, a port hunt, a print's cost, and the workbench over them all.

    blender -b --factory-startup -P bench.py -- does-my-board-run-muse|esp32-port-finder|3d-print-cost-calculator|workbench --out DIR
Paint first: python3 models/esp32_devkitc_v4.py (board) and python3 bench_art.py CACHE/room-art (paper, mat, meter).
"""

import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE / "models")]
import os  # noqa: E402

os.environ.setdefault("PCB_WORK", os.environ.get("HACKSHOP_SCENE_CACHE", "/tmp/hackshop-scene-assets") + "/pcb")
import esp32_devkitc_v4  # noqa: E402,F401  registers the board
import room_lib as R  # noqa: E402
from room_lib import F, V, link  # noqa: E402

DEVKIT = "esp32-devkitc-v4"
MM = 0.001
ORANGE = "#e8641b"


# ---------------------------------------------------------------- surfaces


def fibres(size, centre, n, z=0.0, length=(0.003, 0.009), r=0.0000085, seed=1, tones=("#2c2d2f", "#c9c8c5"), avoid=None):
    """Loose wool fibres lying on a felt surface, as real hair curves."""
    rn = np.random.default_rng(seed)
    P = 7
    x = centre[0] + (rn.random(n) - .5) * size[0]
    y = centre[1] + (rn.random(n) - .5) * size[1]
    if avoid is not None:
        k = ~avoid(x, y)
        x, y = x[k], y[k]
        n = len(x)
    a = rn.random(n) * math.tau
    L = length[0] + rn.random(n) ** 1.6 * (length[1] - length[0])
    turn = rn.normal(0, 1.5, n)
    turn2 = rn.normal(0, 2.2, n)
    lift = rn.random(n) ** 3 * 0.00085
    pts = np.zeros((n, P, 3), np.float32)
    px, py = x.copy(), y.copy()
    for i in range(P):
        u = i / (P - 1)
        pts[:, i, 0], pts[:, i, 1] = px, py
        pts[:, i, 2] = z + 0.00003 + lift * np.sin(np.pi * u) + rn.random(n) * 0.00006
        d = a + turn * u + turn2 * u * u
        px, py = px + np.cos(d) * L / (P - 1), py + np.sin(d) * L / (P - 1)
    cu = bpy.data.hair_curves.new("fibres")
    cu.add_curves([P] * n)
    cu.attributes["position"].data.foreach_set("vector", pts.reshape(-1))
    rad = cu.attributes.get("radius") or cu.attributes.new("radius", "FLOAT", "POINT")
    rad.data.foreach_set("value", np.repeat((r * (.6 + rn.random(n))).astype(np.float32), P))
    m = F.Mat("fibre")
    h = m.node("ShaderNodeHairInfo")
    m.to(m.mix(h.outputs["Random"], tones[0], tones[1]), "Base Color")
    m.set(Roughness=0.7, Sheen_Weight=0.2)
    cu.materials.append(m.mat)
    return link(bpy.data.objects.new("fibres", cu))


def felt_mat(name="felt", dark="#43464b", light="#8b8e92"):
    """Wool felt: a melange of matted clumps with lofted texture."""
    m = F.Mat(name)
    v = m.coord("Object")
    clump = m.noise(v, 130.0, 6.0, 0.62, 1.1)
    streak = m.noise(m.coord("Object", (900, 220, 900), (0, 0, .5)), 1.0, 5.0, 0.7, 2.5)
    streak2 = m.noise(m.coord("Object", (260, 1000, 900), (0, 0, .2)), 1.0, 5.0, 0.7, 2.5)
    fine = m.noise(v, 3200.0, 3.0, 0.7)
    mixv = m.math("ADD", m.math("MULTIPLY", clump, .45), m.math("ADD", m.math("MULTIPLY", streak, .3), m.math("MULTIPLY", streak2, .25)))
    m.to(m.mix(m.rng(mixv, .36, .62, 0, 1), dark, light), "Base Color")
    h = m.math("ADD", m.math("MULTIPLY", mixv, 1.0), m.math("MULTIPLY", fine, .35))
    m.to(m.bump(h, .9, .0007), "Normal")
    m.set(Roughness=.95, Sheen_Weight=.35, Sheen_Roughness=.5, Specular_IOR_Level=.2)
    return m


def quad_uv(name, w, h, mat, nx=1, ny=1, z=None):
    """A UV-mapped sheet centred on the origin; z(x, y) can curl it."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    g = [[bm.verts.new((w * (i / nx - .5), h * (j / ny - .5), z(w * (i / nx - .5), h * (j / ny - .5)) if z else 0)) for j in range(ny + 1)] for i in range(nx + 1)]
    for i in range(nx):
        for j in range(ny):
            f = bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
            for lp, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[uv].uv = (a / nx, b / ny)
    return F.mesh_obj(name, bm, mat, smooth=bool(z), sharp=80)


# ---------------------------------------------------------------- cables


def microusb_plug(name, body, length=.0205, relief=5):
    """USB micro-B plug: tip at the origin, wide side of the shell up, cable leaving along +X. Returns (rig, x of the cable)."""
    st = F.metal(name + "-shell", "#c9cbcd", .24)
    parts = []

    def sect(o, x0, x1, mat, bev):
        s = F.slab(name + "-s", [(z, y) for y, z in o], x1 - x0, mat, bev)
        # slab: outline in local XY, extruded on Z. Map local (x, y, z) -> world (z, y, x)
        s.data.transform(Matrix(((0, 0, 1, x0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1))))
        s.data.flip_normals()
        parts.append(s)
        return s
    sect([(-3.43 * MM, .92 * MM), (3.43 * MM, .92 * MM), (3.43 * MM, -.05 * MM), (2.6 * MM, -.92 * MM), (-2.6 * MM, -.92 * MM), (-3.43 * MM, -.05 * MM)],
         0, .0065, st, .00012)
    for s in (-1, 1):  # the two sprung latches
        parts.append(F.rbox(name + "-latch", (.0011, .0006, .0003), (.0017, s * .002, .00096), st, bevel=.0001))
    o = F.rounded_outline(.0104, .0072, .0021, 8)
    grip = sect(o, .0062, .0062 + length, body, .0009)
    grip.name = name + "-grip"
    for v in grip.data.vertices:  # the moulding narrows a little towards the cable
        k = max(0, (v.co.x - .0062 - length * .45) / (length * .55))
        v.co.y *= 1 - .26 * k * k
        v.co.z *= 1 - .22 * k * k
    x = .0062 + length
    prof = [(.0028, x - .0006)]
    for k in range(relief):
        a, rr = x + k * .0021, .0028 - k * .00016
        prof += [(rr, a), (rr, a + .0013), (rr - .0006, a + .0014), (rr - .0006, a + .0020)]
    prof += [(.0017, x + relief * .0021 + .0006)]
    s = F.lathe(name + "-relief", prof, body, seg=48, sharp=40)
    s.rotation_euler = (0, math.radians(90), 0)
    parts.append(s)
    return F.rig(name, parts), x + relief * .0021


def recolour_plug(rig, mat):
    for o in rig.children:
        for s in o.material_slots:
            if s.material and "grip" in s.material.name:
                s.material = mat.mat


def usbc(name, mat, length=.021):
    r, x = F.usbc_plug(name, length=length)
    recolour_plug(r, mat)
    return r, x


def lead(name, a, da, b, db, r, mat, slack=.03, mid=(), stiff=.02):
    """A cable from point a (leaving along da) to point b (arriving against db)."""
    a, b, da, db = Vector(a), Vector(b), Vector(da).normalized(), Vector(db).normalized()
    pts = [a - da * .002, a + da * stiff * .5, a + da * stiff, a + da * (stiff + slack)] + [Vector(p) for p in mid] + \
          [b + db * (stiff + slack), b + db * stiff, b + db * stiff * .5, b - db * .002]
    return F.tube(name, pts, r, mat, res=24, order=4, ring=8)


# ---------------------------------------------------------------- small props


def jumper(name, colour, pts, turn_a, turn_b, r=.00065):
    """Male to male jumper wire. The housings lie flat at both ends of pts."""
    wire = F.plastic(name + "-wire", colour, .42, grain=2500, grain_depth=.00002)
    blk = F.plastic(name + "-house", "#17181a", .5)
    gold = F.metal(name + "-pin", "#d9b05c", .28)
    out = []
    for (x, y, z), t in ((pts[0], turn_a), (pts[-1], turn_b)):
        h = F.rbox(name + "-h", (.014, .00254, .00254), (-.007, 0, 0), blk, bevel=.00025)
        p = F.rbox(name + "-p", (.0065, .00064, .00064), (-.0172, 0, 0), gold, bevel=.00014)
        c = F.lathe(name + "-c", [(.0009, 0), (.0009, .0006), (.0006, .001)], blk, seg=24)
        c.rotation_euler = (0, math.radians(90), 0)
        g = F.rig(name + "-end", [h, p, c], (x, y, z), (0, 0, math.radians(t)))
        out.append(g)
    a, b = Vector(pts[0]), Vector(pts[-1])
    da, db = (Vector((math.cos(math.radians(t)), math.sin(math.radians(t)), 0)) for t in (turn_a, turn_b))
    F.tube(name, [a - da * .004, a + da * .003, a + da * .009, *pts[1:-1], b + db * .009, b + db * .003, b - db * .004], r, wire, res=24, ring=6)
    return out


def paper(w, h, img, curl):
    """A torn sheet: the mesh itself follows the tear painted in the picture's alpha (top and left edges)."""
    m = F.Mat("paper")
    t = m.node("ShaderNodeTexImage")
    t.image = bpy.data.images.load(str(R.ART / img))
    t.extension = "EXTEND"
    m.to(t.outputs["Color"], "Base Color")
    m.to(m.bump(m.noise(m.coord("Object", 2600.0), 1.0, 5.0), .25, .00004), "Normal")
    m.set(Roughness=.85, Specular_IOR_Level=.3, Subsurface_Weight=.05, Subsurface_Scale=.0005)
    o = quad_uv("paper", w, h, m, 248, 336)
    W, H = t.image.size
    a = np.empty(W * H * 4, np.float32)
    t.image.pixels.foreach_get(a)
    a = a.reshape(H, W, 4)[::-1, :, 3] > .5
    # how far in the paper starts, per column and per row; the corner strip is read past the other edge's tear
    top = a.argmax(0) / H
    top[:W // 16] = top[W // 16]
    left = a.argmax(1) / W
    left[:H // 14] = left[H // 14]
    uv = o.data.uv_layers[0]
    for v in o.data.vertices:
        u, q = v.co.x / w + .5, .5 - v.co.y / h
        l0 = left[min(H - 1, int(q * H))] + .002
        x = l0 + (1 - l0) * u
        t0 = top[min(W - 1, int(x * W))] + .002
        y = t0 + (1 - t0) * q
        v.co.x, v.co.y = (x - .5) * w, (.5 - y) * h
        v.co.z = curl(v.co.x, v.co.y)
    for p in o.data.polygons:
        p.use_smooth = True
        for li in p.loop_indices:
            c = o.data.vertices[o.data.loops[li].vertex_index].co
            uv.data[li].uv = (c.x / w + .5, c.y / h + .5)
    return o


def devkit(loc=(0, 0, 0), turn=0.0):
    rig, objs = R.board(DEVKIT)
    rig.location, rig.rotation_euler = Vector(loc) + V(0, 0, rig.location.z), (0, 0, math.radians(turn))
    bpy.context.view_layer.update()
    return rig, objs


# The board's own frame is centred on its bounds; the socket mouth is at the -Y end.
def devkit_socket(rig, objs):
    """Mouth centre of the micro-USB socket and the direction out of it, in world space."""
    u = next(o for o in objs if o.name.startswith("musb"))
    p = u.matrix_world @ Vector((0, 0, 1.335 * MM))
    d = (u.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()
    return p, d


# ---------------------------------------------------------------- pictures


def board_check():
    """does-my-board-run-muse"""
    R.sky("lythwood_room", .62, 210, tint="#f1f4ff")
    d = V(.66, -.46, -.60)
    R.sun(d, 5.2, 1.3, (1.0, .93, .84))
    F.gobo_window(-d.normalized(), 1.5, .66, .60, (2, 2), .035, (.012, .010, .0))
    R.lamp((-.45, .40, .50), (0, 0, 0), (.5, .4), 3.2, (.88, .94, 1.0))
    R.lamp((.30, -.5, .45), (0, 0, 0), (.6, .4), 1.6, (1.0, .97, .92))
    oak = R.surface("oak", "oak_veneer_01", 1.0, 90, sat=.95, gain=1.1, rough=(.25, .75), coat=.08)
    F.rbox("desk", (2, 1.6, .03), (0, .3, -.018), oak, bevel=.002)
    fm = felt_mat()
    A = math.radians(-9)
    cx, cy, W, D = .06, -.045, .62, .34
    pad = F.slab("pad", F.rounded_outline(W, D, .016), .003, fm, .0009, 4)
    pad.location, pad.rotation_euler.z = (cx, cy, -.003), A

    def off(x, y):
        u, v = (x - cx) * math.cos(A) + (y - cy) * math.sin(A), -(x - cx) * math.sin(A) + (y - cy) * math.cos(A)
        a, b = x - .055, y - .018  # no wool standing up through the checklist
        k = math.radians(-14)
        a, b = a * math.cos(k) + b * math.sin(k), -a * math.sin(k) + b * math.cos(k)
        return (abs(u) > W / 2 - .002) | (abs(v) > D / 2 - .002) | ((a > -.0255) & (a < .029) & (b > -.040) & (b < .035))
    fibres((.34, .30), (.02, .01), 230000, avoid=off)
    # the pins press a little into the wool
    devkit((-.016, -.012, -.0012), -52)
    g, ms = R.prop("magnifying_glass_01", (.078, .094, 0), 0, .55)
    g.rotation_euler = (math.radians(-90), 0, math.radians(100))
    bpy.context.view_layer.update()
    lo, _ = F.bounds(ms)
    g.location.z -= lo.z
    curl = lambda x, y: .0002 + .009 * max(0, (x + .012) / .043) ** 2.4 * max(0, (y + .05) / .09) + .0030 * max(0, (-y - .018) / .024) ** 2
    p = paper(.062, .084, "checklist.png", curl)
    p.location, p.rotation_euler = (.055, .018, .0006), (0, 0, math.radians(-14))
    R.subject([p])
    jumper("jump", ORANGE, [(.016, -.056, .0013), (.026, -.043, .0050), (.040, -.044, .0052), (.050, -.054, .0013)], 58, 128)
    R.shoot((-.052, -.196, .168), (.016, .003, .0), 55, 14, (-.014, -.016, .010), .12)


def port_hunt():
    """esp32-port-finder"""
    R.sky("lythwood_room", .68, 200, tint="#f1f4ff")
    d = V(-.62, -.34, -.62)
    R.sun(d, 5.0, 1.5, (1.0, .93, .84))
    F.gobo_window(-d.normalized(), 1.5, .70, .62, (2, 2), .035, (.02, .02, .0))
    R.lamp((-.5, .45, .55), (0, 0, 0), (.6, .5), 3.0, (.88, .94, 1.0))
    R.lamp((.35, -.5, .35), (0, 0, 0), (.5, .4), 1.6, (1.0, .97, .92))
    pad = F.slab("pad", F.rounded_outline(1.2, .9, .016), .003, felt_mat(), .0009, 4)
    pad.location.z = -.003
    A = math.radians(-24)  # the laptop's turn on the desk
    ux, uy = V(math.cos(A), math.sin(A), 0), V(-math.sin(A), math.cos(A), 0)
    W, D, H = .304, .212, .0152
    corner = V(-.052, .012, 0)  # its near right corner, port side facing +ux
    centre = corner - ux * W / 2 + uy * D / 2
    lap = laptop(W, D, H, ports=(-.074, -.056))
    lap.location, lap.rotation_euler = centre, (0, 0, A)
    port = centre + ux * W / 2 + uy * -.056 + V(0, 0, .0063)

    def off(x, y):
        dx, dy = x - centre.x, y - centre.y
        return (abs(dx * ux.x + dy * ux.y) < W / 2 - .003) & (abs(dx * uy.x + dy * uy.y) < D / 2 - .003)
    fibres((.36, .32), (.02, .02), 260000, avoid=off)
    rig, objs = devkit((.034, -.022, -.0012), 138)
    og = F.plastic("lead", ORANGE, .40, grain=3500, grain_depth=.000012)
    pc, xc = usbc("plug-c", og)
    pc.location = port - ux * .0064
    pc.rotation_euler = (0, 0, A)
    a = pc.location + ux * xc
    mouth, out = devkit_socket(rig, objs)
    pm, xm = microusb_plug("plug-m", og)
    pm.location = mouth - out * .0052
    pm.rotation_euler = (0, 0, math.atan2(out.y, out.x))
    b = pm.location + out * xm
    ld = lead("lead", a, ux, b, out, .0018, og, slack=.016, stiff=.012, mid=[(.040, .037, .0021), (.055, .052, .0020), (.067, .070, .0020), (.082, .077, .0020), (.093, .065, .0022)])
    R.subject([*pc.children, *pm.children, ld])
    R.shoot((.024, -.202, .172), (.017, .011, .0), 52, 14, (.031, -.028, .010), .12)


def laptop(W, D, H, ports):
    """A closed aluminium laptop with no maker's mark. Its right side (+X) carries plain USB-C sockets at the given y."""
    al = F.Mat("anodised")
    v = al.coord("Object")
    al.set(Base_Color=F.lin("#c3c5c8"), Metallic=1.0)
    al.to(al.dust(.36, .10, 26.0), "Roughness")
    al.to(al.bump(al.noise(v, 9000.0, 2.0), .28, .000012), "Normal")
    dark = F.plastic("port-dark", "#0c0d0e", .5)
    rub = F.plastic("foot", "#1c1d1f", .7)
    lid_t, gap, foot = .0042, .00045, .0011
    base = F.slab("base", F.rounded_outline(W, D, .0105, 20), H - lid_t - gap - foot, al, .0011, 5)
    base.location.z = foot
    lid = F.slab("lid", F.rounded_outline(W, D, .0105, 20), lid_t, al, .0011, 5)
    lid.location.z = H - lid_t
    seal = F.slab("seal", F.rounded_outline(W - .004, D - .004, .0095, 20), .004, dark)
    seal.location.z = H - lid_t - gap - .002
    parts = [base, lid, seal]
    zc = .0063
    for y in ports:
        cut = F.slab("cut", F.rounded_outline(.0034, .0092, .00169, 12), .012, dark)
        cut.data.transform(Matrix(((0, 0, 1, W / 2 - .0085), (0, 1, 0, y), (1, 0, 0, zc), (0, 0, 0, 1))))
        cut.data.flip_normals()
        bpy.context.view_layer.update()
        F.boolean(base, cut)
        back = F.rbox("port-back", (.0006, .0088, .0031), (W / 2 - .0078, y, zc), dark, bevel=0)
        tongue = F.rbox("port-tongue", (.0055, .0067, .0007), (W / 2 - .0052, y, zc), dark, bevel=.0002)
        parts += [back, tongue]
    base.data.set_sharp_from_angle(angle=math.radians(40))
    for sx in (-1, 1):
        for sy in (-1, 1):
            f = F.lathe("foot", [(0, 0), (.006, 0), (.0065, .0004), (.0065, .0014), (0, .0014)], rub, seg=48)
            f.location = (sx * (W / 2 - .02), sy * (D / 2 - .02), 0)
            parts.append(f)
    return F.rig("laptop", parts)


# ---------------------------------------------------------------- the knolled bench


def screwdriver(name, L, tip, band):
    """Precision driver along +Y, tip at the far end: knurled aluminium, a free-turning cap."""
    al = F.metal(name + "-al", "#b9bcbf", .3, blast=.2)
    bl = F.metal(name + "-black", "#26282b", .42)
    cr = F.metal(name + "-blade", "#c7c9cb", .18)
    bd = F.plastic(name + "-band", band, .4)
    r = .0044
    hl = L * .56
    kn = []
    for a, b in ((.018, .046),):
        n = 14
        for i in range(n):
            z = a + (b - a) * i / n
            kn += [(r * 1.0, z), (r * 1.0, z + (b - a) / n * .55), (r * .90, z + (b - a) / n * .62), (r * .90, z + (b - a) / n * .93)]
    body = F.lathe(name + "-body", [(0, .0072), (r * .8, .0072), (r * .8, .0085), (r * .98, .0092), (r * .98, .0165), *kn, (r * .98, .0475), (r * .98, hl - .010), (r * .55, hl - .001), (0, hl - .001)], bl, seg=48, sharp=30)
    cap = F.lathe(name + "-cap", [(0, 0), (.0026, 0), (r * .98, .0008), (r * 1.06, .002), (r * 1.06, .006), (r * .9, .0070), (0, .0070)], al, seg=48, sharp=50)
    ring = F.lathe(name + "-ring", [(r * .99, .0108), (r * 1.02, .011), (r * 1.02, .0148), (r * .99, .015)], bd, seg=48)
    ch = F.lathe(name + "-chuck", [(r * .72, hl - .0062), (r * .70, hl - .003), (.0019, hl + .0045), (0, hl + .0045)], al, seg=48)
    R0 = .00125
    blade = F.lathe(name + "-blade", [(0, hl), (R0, hl), (R0, L - .006), (R0 * .8, L - .002), (.0003, L), (0, L)], cr, seg=24)
    if tip == "flat":
        for v in blade.data.vertices:
            k = max(0, (v.co.z - (L - .007)) / .007)
            v.co.x *= 1 - .78 * k
    objs = [body, cap, ring, ch, blade]
    for o in objs:
        o.data.transform(Matrix.Rotation(math.radians(-90), 4, "X"))
        o.data.transform(Matrix.Translation((0, 0, r * 1.06)))
    return F.rig(name, objs)


def tweezers(L=.122):
    """Straight anti-static tweezers lying on their side: two sprung arms joined at the heel, along +Y."""
    m = F.metal("tweezer", "#2b2d30", .40, blast=.35)
    parts = []
    n = 40
    for s in (-1, 1):
        bm = bmesh.new()
        rows = []
        for i in range(n + 1):
            u = i / n
            y = L * u
            # the gap opens from the heel, is widest a third of the way, and nearly shuts at the tip
            k = max(0, (u - .13) / .87)
            x = s * (.0004 + .0068 * math.sin(math.pi * min(1, k ** .70)) ** 1.0 * (1 - .25 * u) + .0016 * k * k)
            t = .0011 * (1 - .45 * u ** 3)
            hgt = .0098 * (1 if u < .5 else 1 - .86 * ((u - .5) / .5) ** 1.15) * (.75 + .25 * min(1, u / .06))
            zc = .0049
            rows.append([bm.verts.new((x + s * dx, y, zc + dz)) for dx, dz in ((0, -hgt / 2), (t, -hgt / 2), (t, hgt / 2), (0, hgt / 2))])
        for a, b in zip(rows, rows[1:]):
            for k in range(4):
                bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = F.mesh_obj("arm", bm, m, smooth=True, sharp=35)
        F.edge_bevel(o, .00018, 40, 2)
        parts.append(o)
    parts.append(F.rbox("heel", (.0010, .0150, .0072), (0, .0078, .0049), m, bevel=.0002))
    return F.rig("tweezers", parts)


def round_lcd():
    """Waveshare 1.28inch LCD Module, face up: 37.5 mm round board with a 14.28 mm tab, 40.4 mm overall, 32.4 mm of panel."""
    blue = F.Mat("lcd-pcb")
    blue.set(Base_Color=F.lin("#123c86"), Roughness=.35, Coat_Weight=.4)
    edge = F.plastic("lcd-edge", "#b9b48f", .6)
    R0, half, tab = 18.75 * MM, 7.14 * MM, 40.4 * MM - 18.75 * MM
    a0 = math.radians(-90) + math.asin(9.6 / 18.75)
    pts = [(R0 * math.cos(a), R0 * math.sin(a)) for a in np.linspace(a0, math.radians(270) - math.asin(9.6 / 18.75), 120)]
    pts += [(-half - .0002, -tab + .0036), (-half, -tab), (half, -tab), (half + .0002, -tab + .0036)]
    pcb = F.slab("lcd-pcb", pts, .0016, [blue, edge])
    for p in pcb.data.polygons:
        if abs(p.normal.z) < .5:
            p.material_index = 1
    pcb.location.z = .0092
    parts = [pcb]
    white = F.plastic("lcd-light", "#e9e9e6", .5)
    bz = F.plastic("lcd-bezel", "#101114", .35)
    parts.append(F.lathe("lcd-back", [(0, .0108), (.01755, .0108), (.01755, .0122), (0, .0122)], white, seg=128))
    glass = F.cover_glass("lcd-glass", (.004, .0043, .006))
    parts.append(F.lathe("lcd-glass", [(0, .0122), (.0178, .0122), (.0178, .01345), (.01765, .0136), (0, .0136)], glass, seg=160))
    act = F.Mat("lcd-active")
    act.set(Base_Color=(.010, .011, .014, 1), Roughness=.12)
    da = F.disc("lcd-active", .0162, act)
    da.location.z = .01361
    parts.append(da)
    parts.append(F.rbox("lcd-flex", (.0125, .0052, .0022), (0, -.0186, .0119), bz, bevel=.0006))
    brass = F.metal("lcd-brass", "#cfa65a", .3)
    for x in (-1, 1):  # the four standoffs it rests on
        for y in (-1, 1):
            parts.append(F.lathe("lcd-post", [(0, 0), (.00175, 0), (.00175, .0092), (0, .0092)], brass, seg=6, loc=(x * .0133, y * .0094, 0)))
    return F.rig("lcd", parts)


def solder():
    """A reel of solder lying flat."""
    pl = F.plastic("reel", "#1b1c1f", .42)
    tin = F.metal("solder", "#c6c8ca", .26, var=.1)
    Ro, Ri, H = .0285, .0085, .030
    parts = []
    ring = lambda r, n=128: [(r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, math.tau, n, endpoint=False)]
    for z in (0, H - .0018):
        fl = F.slab("flange", ring(Ro), .0018, pl)
        fl.location.z = z
        for k in range(3):  # windows
            a = math.radians(90 + k * 120)
            c = F.slab("w", [(r * math.cos(a + t), r * math.sin(a + t)) for r, ts in ((.0235, np.linspace(-.62, .62, 20)), (.0140, np.linspace(.55, -.55, 20))) for t in ts], .02, pl)
            c.location.z = z - .008
            F.boolean(fl, c)
        c = F.slab("h", ring(Ri, 64), .02, pl)
        c.location.z = z - .008
        F.boolean(fl, c)
        F.edge_bevel(fl, .0003, 40, 2)
        parts.append(fl)
    parts.append(F.lathe("hub", [(Ri, 0), (Ri + .0018, 0), (Ri + .0018, H), (Ri, H)], pl, seg=64))
    # wound wire: a fine torus per turn on the outer layers, seen through the windows
    prof = []
    r = .0005
    top = H - .0030
    n = 16
    for i in range(n):  # the top face: concentric turns
        c = .0108 + i * (.0252 - .0108) / n
        prof += [(c + r * math.cos(t), top - r + r * math.sin(t)) for t in np.linspace(math.pi, 0, 7)]
    k = int((top - .002) / (2 * r))
    for i in range(k):
        z = top - r - i * 2 * r
        prof += [(.0252 + r * math.cos(t), z + r * math.sin(t)) for t in np.linspace(math.pi / 2, -math.pi / 2, 7)]
    parts.append(F.lathe("wire", prof, tin, seg=160, sharp=80))
    return F.rig("solder", parts)


def meter():
    """A plain digital multimeter, 74 x 146 x 36 mm, switched off, with its two leads plugged in."""
    hol = F.plastic("holster", "#e39a1f", .5, grain=2600, grain_depth=.00005)
    blk = F.plastic("meter-body", "#202226", .45, grain=3600, grain_depth=.00003)
    W, L, H = .074, .146, .036
    parts = []
    b = F.slab("holster", F.rounded_outline(W, L, .013, 16), H - .003, hol, .0035, 6)
    parts.append(b)
    c = F.slab("body", F.rounded_outline(W - .008, L - .008, .009, 16), .008, blk, .0012, 4)
    c.location.z = H - .0055
    parts.append(c)
    top = H + .0025
    fm = R.picture("meter-face", R.ART / "meter.png", rough=.45)
    f = F.slab("face", F.rounded_outline(.064, .112, .0075, 12), .0001, fm)
    uv = f.data.uv_layers.new(name="UVMap")
    for lp in f.data.loops:
        co = f.data.vertices[lp.vertex_index].co
        uv.data[lp.index].uv = (co.x / .064 + .5, co.y / .112 + .5)
    f.location = (0, -.0115, top + .00006)
    parts.append(f)
    bez = F.slab("lcd-frame", F.rounded_outline(.058, .030, .003, 8), .0012, F.plastic("lcdf", "#0f1012", .3), .0004)
    bez.location = (0, .0465, top - .0002)
    parts.append(bez)
    lm = R.picture("lcd", R.ART / "meter-lcd.png", rough=.25)
    lq = quad_uv("lcd", .050, .022, lm)
    lq.location = (0, .0465, top + .00108)
    parts.append(lq)
    # dial: the face art puts its centre 66 mm from the top, i.e. at y = -.0115 + (.056 - .066)
    cy = -.0115 + .056 - .066
    ring = F.lathe("dial", [(0, 0), (.0163, 0), (.0163, .0010), (.0158, .0016), (.0135, .0016), (.0130, .0040), (.0126, .0044), (0, .0044)], blk, seg=96)
    ring.location = (0, cy, top)
    bar = F.rbox("dial-bar", (.0062, .0268, .0066), (0, cy, top + .0060), blk, bevel=.0016)
    off = math.radians(225)  # its white line points at OFF
    bar.rotation_euler.z = off - math.radians(90)
    mk = F.rbox("dial-mark", (.0010, .0075, .0002), (0, 0, 0), F.plastic("mk", "#ededea", .5), bevel=0)
    mk.rotation_euler.z = off - math.radians(90)
    mk.location = (.0088 * math.cos(off), cy + .0088 * math.sin(off), top + .00935)
    parts += [ring, bar, mk]
    # keys
    kg = F.plastic("key", "#4a4d52", .5)
    for i in range(3):
        k = F.slab("key", F.rounded_outline(.0125, .0056, .0024, 8), .0018, kg, .0005)
        k.location = ((i - 1) * .0185, .0262, top)
        parts.append(k)
    jy = -.0115 + .056 - .0995
    for i, col in enumerate(("#a8281f", "#17181a", "#a8281f")):
        j = F.lathe("jack", [(.0024, -.004), (.0024, .0012), (.0046, .0012), (.0050, .0008), (.0050, 0)], F.plastic("jack" + str(i), col, .4), seg=48)
        j.location = ((i - 1) * .019, jy, top)
        k = F.disc("hole", .0025, F.plastic("void", "#050505", .9))
        k.location = ((i - 1) * .019, jy, top + .0002)
        parts += [j, k]
    return F.rig("meter", parts), top, jy


def probe(name, col):
    """Test probe along +Y, tip at the far end, lying down; its lead leaves at the origin along -Y."""
    p = F.plastic(name, col, .42)
    st = F.metal(name + "-tip", "#cfd1d3", .2)
    b = F.lathe(name + "-b", [(0, 0), (.0024, 0), (.0030, .004), (.0030, .012), (.0044, .016), (.0044, .060), (.0072, .0625), (.0072, .0650), (.0040, .0668), (.0036, .082), (.0026, .088), (0, .088)], p, seg=48, sharp=40)
    t = F.lathe(name + "-t", [(0, .086), (.001, .086), (.001, .101), (0, .1045)], st, seg=24)
    for o in (b, t):
        o.data.transform(Matrix.Rotation(math.radians(-90), 4, "X"))
        o.data.transform(Matrix.Translation((0, 0, .0072)))
    return F.rig(name, [b, t])


def elbow(name, col):
    """A right-angled 4 mm test plug sitting on a jack: its lead leaves along -Y."""
    p = F.plastic(name, col, .42)
    a = F.lathe(name + "-a", [(0, 0), (.0048, 0), (.0048, .0115), (.0040, .0128), (0, .0128)], p, seg=48)
    b = F.lathe(name + "-b", [(0, 0), (.0044, 0), (.0040, .013), (.0030, .015), (.0026, .021), (0, .021)], p, seg=48)
    b.rotation_euler = (math.radians(90), 0, 0)
    b.location = (0, 0, .0075)
    return F.rig(name, [a, b])


def pad_note():
    """Wire-bound A6 squared notebook, open at a blank page, with a pencil across it."""
    page = R.picture("page", R.ART / "grid.png", rough=.8)
    W, H = .105, .148
    side = F.Mat("sheets")
    v = side.coord("Object", (30, 30, 9000))
    n = side.noise(v, 1.0, 2.0)
    side.to(side.mix(side.rng(n, .35, .65, 0, 1), "#b9b09a", "#efe8d8"), "Base Color").set(Roughness=.9)
    kraft = F.plastic("kraft", "#8a6a47", .8, grain=900, grain_depth=.00008)
    parts = [F.rbox("back", (W + .003, H + .002, .0011), (0, 0, .00055), kraft, bevel=.0003),
             F.rbox("block", (W, H, .0072), (0, 0, .0047), side, bevel=.0002)]
    f = quad_uv("page", W, H, page, 30, 30, lambda x, y: .0002 + .0016 * max(0, (x / W + .5 - .72) / .28) ** 2 * max(0, .5 - y / H) ** 1.5)
    f.location.z = .0084
    parts.append(f)
    wire = F.metal("spiral", "#2a2c2f", .35)
    hole = F.plastic("hole", "#1b1a18", .9)
    k = 20
    for i in range(k):
        x = (i - (k - 1) / 2) * W / k * .97
        for q in (-.00085, .00085):
            pts = [V(x + q, H / 2 + .0032 * math.cos(t) - .0012, .0052 + .0052 * math.sin(t)) for t in np.linspace(-.3, math.pi + .35, 12)]
            parts.append(F.tube("ring", pts, .00045, wire, res=6, ring=3))
        d = F.rbox("punch", (.0032, .0030, .0001), (x, H / 2 - .0052, .00865), hole, bevel=0)
        parts.append(d)
    return F.rig("pad", parts)


def workbench():
    """The knolled bench, seen from straight above."""
    R.sky("small_workshop", .42, 90, tint="#eef3ff")
    d = V(.52, -.40, -.76)
    R.sun(d, 1.5, 9.0, (1.0, .94, .86))
    R.lamp((-.75, .65, .85), (0, 0, 0), (.9, .7), 9.0, (.93, .96, 1.0))
    R.lamp((-.05, .36, 1.15), (0, 0, 0), (1.2, .34), 4.0, (.95, .97, 1.0))
    wood = R.surface("bench-top", "wood_table_worn", scale=1.0, turn=90, sat=.80, gain=1.9, rough=(.3, .85))
    F.rbox("bench-top", (1.6, 1.2, .04), (0, 0, -.02), wood, bevel=.003)
    # mat
    img = R.ART / "mat.png"
    mm = F.Mat("mat")
    c = mm.image(img, "sRGB", ext="EXTEND")
    cut = mm.image(R.ART / "mat-cuts.png", "Non-Color", ext="EXTEND")
    mm.to(c, "Base Color")
    v = mm.coord("Object")
    mm.to(mm.math("ADD", mm.dust(.50, .16, 14.0), 0.0), "Roughness")
    n = mm.bump(mm.noise(v, 2600.0, 3.0), .35, .00005)
    mm.to(mm.bump(cut, .5, .00012, n), "Normal")
    MW, MH, T = .300, .220, .003
    side = F.plastic("mat-side", "#17493a", .6)
    bm = F.slab("mat", F.rounded_outline(MW, MH, .006, 10), T, [mm, side], .0005)
    uv = bm.data.uv_layers.new(name="UVMap")
    for p in bm.data.polygons:
        p.material_index = 0 if p.normal.z > .5 else 1
        for li in p.loop_indices:
            co = bm.data.vertices[bm.data.loops[li].vertex_index].co
            uv.data[li].uv = (co.x / MW + .5, co.y / MH + .5)
    z = T
    # middle: the board
    rig, objs = devkit((0, 0, z), 90)
    # top left: the lead, USB-C one end, micro-USB the other
    og = F.plastic("lead", ORANGE, .40, grain=3500, grain_depth=.000012)
    r = .0018
    rows = []
    N, turns = 28, 3.5
    for i in range(int(turns * N) + 1):
        a = math.pi / 2 + i / N * math.tau
        rad = .0290 + i / N * .0034
        rows.append(V(rad * math.cos(a), rad * math.sin(a), r + .00005))
    # drawn with the ends leaving along +X, then turned so both point down the mat
    parts = []
    pc, xc = usbc("plug-c", og)
    pc.rotation_euler.z = math.pi
    pc.location = (.062, .0290, .0074)
    a = V(.062 - xc, .0290, .0074)
    head = [a + V(.002, 0, 0), a - V(.006, 0, 0), a - V(.014, 0, .0004), V(.010, .0290, .0056)]
    end = rows[-1]
    pm, xm = microusb_plug("plug-m", og)
    pm.rotation_euler.z = math.pi
    pm.location = (.062, end.y, .0037)
    b = V(.062 - xm, end.y, .0037)
    pts = head + rows[3:-1] + [V(.004, end.y, r), b - V(.010, 0, .0012), b - V(.004, 0, 0), b + V(.002, 0, 0)]
    ld = F.tube("lead", pts, r, og, res=10, ring=8)
    R.subject([*pc.children, *pm.children, ld])
    F.rig("coil", [pc, pm, ld], (-.101, .054, z), (0, 0, math.radians(-90)))
    # top middle: tweezers
    t = tweezers()
    t.location, t.rotation_euler = (.0715, .058, z), (0, 0, math.radians(90))
    # right: five drivers
    for i, (L, tip, col) in enumerate(((.118, "flat", "#e8641b"), (.118, "ph", "#e2b32c"), (.118, "flat", "#3f8f5a"), (.118, "ph", "#2d6fb0"), (.118, "flat", "#a93a35"))):
        s = screwdriver(f"drv{i}", L, tip, col)
        s.location = (.085 + i * .0130, -.022, z)
    # bottom right: solder
    so = solder()
    so.location = (.111, -.066, z)
    so.rotation_euler.z = math.radians(30)
    # bottom left: the round display
    lc = round_lcd()
    R.subject(list(lc.children))
    lc.location = (-.101, -.064, z)
    # bottom middle: jumper wires in a row
    for i, col in enumerate(("#d23a2a", "#1d1e20", "#e8b52a", "#e8641b", "#2f7fc0", "#3f9a58")):
        y = -.044 - i * .0066
        jumper(f"jw{i}", col, [(-.043, y, z + .0013), (-.02, y + .0004, z + .0012), (.01, y - .0004, z + .0012), (.043, y, z + .0013)], 0, 180)
    # left on the bench: the meter
    me, top, jy = meter()
    me.location = (-.196, .030, 0)
    for k, (dx, col, px) in enumerate(((0, "#1a1b1d", -.2085), (.019, "#b22a20", -.1835))):
        e = elbow(f"el{k}", col)
        e.location = (-.196 + dx, .030 + jy, top)
    # its probes lie under it, side by side
    for k, (dx, col, y) in enumerate(((0, "#1a1b1d", -.0905), (.019, "#b22a20", -.1105))):
        pr = probe(f"probe{k}", col)
        pr.rotation_euler.z = math.radians(90)
        pr.location = (-.152, y, 0)
        cm = F.plastic(f"probe-lead{k}", col, .5)
        sx, sy, sz = -.196 + dx, .030 + jy - .021, top + .0075
        ex, ez = -.152, .0072
        out, run = (-.137, sy - .021) if k == 0 else (-.127, sy - .011)  # red runs outside black all the way round
        F.tube(f"probe-lead{k}", [(sx, sy + .004, sz), (sx, sy - .003, sz), (sx + .003, run + .003, sz - .016), (sx + .013, run, .006), (out - .016, run - .001, .0050),
                                  (out, (run + y) / 2, .0050), (out - .010, y + .001, .0055), (ex + .008, y, ez), (ex - .003, y, ez)], .0017, cm, res=20, ring=6)
    # right on the bench: notebook, a pencil on the page
    pn = pad_note()
    pn.location = (.212, 0, 0)
    pc = F.pencil("pencil", .118, colour="#e0a32c")
    pc.location, pc.rotation_euler = (.236, -.064, .0086 + .0036), (0, 0, math.radians(90))
    R.shoot((0, 0, 1.0), (0, .0001, 0), 65, 11, (0, 0, .012), .55)
    cam = bpy.context.scene.camera
    cam.rotation_euler, cam.location = (0, 0, 0), (.0035, 0, 1.0)
    return 16 / 9


def phone_stand(mat, flat):
    """A one-piece phone stand printed on its side: 42 g of solid PLA (1.24 g per cubic cm). Returns it and its weight."""
    a, t = math.radians(64), 4.0
    u, n = (math.cos(a), math.sin(a)), t / math.sin(a)
    y0, L, H = 1.0, 65.0, 13.5
    P = [(-31, 0), (31, 0), (31, t), (y0 + n, t), (y0 + n + L * u[0] , t + L * u[1]), (y0 + n + L * u[0] - t * math.sin(a), t + L * u[1] + t * math.cos(a)), (y0, t), (-27, t), (-27, t + H), (-31, t + H)]
    R_ = [1.9, 1.9, 1.9, 2.5, 1.9, 1.9, 2.5, 2.5, 1.9, 1.9]
    out = []
    for i, (p, r) in enumerate(zip(P, R_)):  # round every corner
        p, q, s = Vector(p), Vector(P[i - 1]), Vector(P[(i + 1) % len(P)])
        d0, d1 = (q - p).normalized(), (s - p).normalized()
        half = d0.angle(d1) / 2
        k = r / math.tan(half)
        c = p + (d0 + d1).normalized() * (r / math.sin(half))
        e0, e1 = p + d0 * k - c, p + d1 * k - c
        w = e0.angle_signed(e1)
        for j in range(9):
            g = -w * j / 8
            out.append((c.x + e0.x * math.cos(g) - e0.y * math.sin(g), c.y + e0.x * math.sin(g) + e0.y * math.cos(g)))
    area = abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(out, out[1:] + out[:1]))) / 2
    W = 59.85
    grams = area * W * 1.24 / 1000
    o = F.slab("stand", [(x * MM, y * MM) for x, y in out], W * MM, mat)
    # the outline (y, z) stands up and the print's own layers run along X
    o.data.transform(Matrix(((0, 0, 1, -W / 2 * MM), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    o.data.materials.append(flat.mat)
    for p in o.data.polygons:
        p.material_index = 1 if abs(p.normal.x) > .7 else 0
        p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(30))
    F.edge_bevel(o, .0003, 40, 2)
    print("[room] stand area %.1f mm2, %.1f g" % (area, grams))
    return o


def pocket_scale():
    """A plain pocket scale, 86 x 142 x 19 mm: steel platform behind, display and two keys in front. Returns rig, platform height, display."""
    blk = F.plastic("scale-body", "#1c1d20", .42, grain=3200, grain_depth=.00003)
    W, D, H, top = .086, .142, .0165, .0195
    parts = [F.slab("body", F.rounded_outline(W, D, .010, 16), H, blk, .0028, 6)]
    lip = F.slab("seam", F.rounded_outline(.0795, .0865, .0045, 10), .0004, F.plastic("seam", "#070707", .8))
    lip.location = (0, .0235, H)
    st = F.metal("platform", "#c3c5c7", .30, var=.08)
    v = st.coord("Object", (14, 2600, 14))  # brushed across
    st.to(st.bump(st.noise(v, 1.0, 3.0), .30, .00003), "Normal")
    pl = F.slab("platform", F.rounded_outline(.077, .084, .004, 12), .0016, st, .0005, 4)
    pl.location = (0, .0235, top - .0016)
    post = F.slab("post", F.rounded_outline(.050, .050, .004, 8), top - .0016 - H, blk)
    post.location = (0, .0235, H)
    parts += [lip, pl, post]
    fr = F.slab("lcd-frame", F.rounded_outline(.056, .0235, .003, 10), .0008, F.plastic("lcdf", "#0a0b0c", .22), .0003)
    fr.location = (0, -.0375, H - .0001)
    lm = R.picture("scale-lcd", R.ART / "scale-lcd.png", rough=.22)
    lq = quad_uv("lcd", .046, .018, lm)
    lq.location = (0, -.0375, H + .00078)
    parts += [fr, lq]
    kg = F.plastic("key", "#54575c", .5)
    for x in (-.0165, .0165):
        k = F.slab("key", F.rounded_outline(.021, .0068, .0030, 10), .0014, kg, .0005)
        k.location = (x, -.0578, H - .0002)
        parts.append(k)
    # a ring with a bar for power, T for tare
    wh = F.plastic("mark", "#e6e6e2", .5)
    z = H + .00122
    parts.append(F.tube("power", [((-.0165 + .0016 * math.cos(a)), -.0578 + .0016 * math.sin(a), z) for a in np.linspace(math.radians(125), math.radians(415), 18)], .00018, wh, ring=3))
    parts.append(F.rbox("power-bar", (.00036, .0019, .00012), (-.0165, -.0568, z), wh, bevel=0))
    parts += [F.rbox("t", (.0026, .00042, .00012), (.0165, -.0563, z), wh, bevel=0), F.rbox("t", (.00046, .0030, .00012), (.0165, -.0577, z), wh, bevel=0)]
    return F.rig("scale", parts), top, [fr, lq]


def filament_spool(col):
    """A part-used 1 kg reel, 200 mm across and 66 mm wide, 1.75 mm filament, its end parked in a hole in the rim. Axis along Z."""
    pl = F.plastic("reel", "#26282b", .46, grain=2600, grain_depth=.00003)
    fil = F.plastic("filament", col, .34)
    Ro, Ri, Rh, H, T = .100, .0265, .040, .066, .0032
    Rw = .0715  # wound up to here
    ring = lambda r, n=192, x=0, y=0: [(x + r * math.cos(a), y + r * math.sin(a)) for a in np.linspace(0, math.tau, n, endpoint=False)]
    parts = []
    bpy.context.view_layer.update()
    for z in (0, H - T):
        fl = F.slab("flange", ring(Ro), T, pl)
        cuts = [ring(Ri, 96)]
        for k in range(4):
            a = math.radians(45 + k * 90)
            cuts.append([(r * math.cos(a + t), r * math.sin(a + t)) for r, ts in ((.083, np.linspace(-.50, .50, 28)), (.050, np.linspace(.42, -.42, 28))) for t in ts])
            cuts.append(ring(.0016, 24, .0925 * math.cos(a + .785), .0925 * math.sin(a + .785)))
        for q in cuts:
            c = F.slab("cut", q, .02, pl)
            c.location.z = -.008
            bpy.context.view_layer.update()
            F.boolean(fl, c)
        F.edge_bevel(fl, .0006, 40, 3)
        fl.location.z = z
        parts.append(fl)
    parts.append(F.lathe("hub", [(Ri, .0009), (Rh, .0009), (Rh, H - .0009), (Ri, H - .0009)], pl, seg=128))
    r, prof = .000875, []
    lo, hi = T + .0002, H - T - .0002
    for i in range(int((Rw - Rh) / (2 * r))):  # one end face, inside out
        c = Rh + r + i * 2 * r
        prof += [(c + r * math.cos(t), lo + r - r * math.sin(t)) for t in np.linspace(math.pi, 0, 7)]
    n = int((hi - lo) / (2 * r))
    p = (hi - lo) / n
    side = [(Rw - r + r * math.cos(t), lo + p * (i + .5) + p / 2 * math.sin(t)) for i in range(n) for t in np.linspace(-math.pi / 2, math.pi / 2, 9)]
    prof += side + [(x, H - z) for x, z in reversed(prof)]
    parts.append(F.lathe("wound", prof, fil, seg=256, sharp=80))
    # the loose end leaves the coil and is threaded out through the rim
    pts = []
    for k in range(15):
        u = k / 14
        a = math.radians(20 + 70 * u)
        q = Rw + r + (.0925 - Rw - r) * u ** 2.2
        pts.append((q * math.cos(a), q * math.sin(a), H * .55 + (H * .45 - T - .004) * (3 * u * u - 2 * u ** 3)))
    a = math.radians(90)
    pts += [(-.0002, .0925, H - T), (-.0006, .0925, H + .004), (-.003, .0935, H + .012), (-.007, .0955, H + .019)]
    parts.append(F.tube("end", pts, r, fil, res=20, ring=8))
    return F.rig("spool", parts)


def coin(value, dia, thick, reeds, mat):
    """A made-up coin with real relief: polar mesh, height from the painted design."""
    im = bpy.data.images.load(str(R.ART / f"coin-{value}.png"))
    im.colorspace_settings.name = "Non-Color"
    n = im.size[0]
    a = np.empty(n * n * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(n, n, 4)[..., 0]
    R0, nr, na = dia / 2, 170, 720
    rad = np.linspace(0, .965, nr)
    th = np.arange(na) / na * math.tau
    vs, fs = [], []
    for rr in rad:
        x, y = rr * np.cos(th), rr * np.sin(th)
        h = a[np.clip(((y * .5 + .5) * n).astype(int), 0, n - 1), np.clip(((x * .5 + .5) * n).astype(int), 0, n - 1)]
        z = thick - .00030 + .00024 * (h - .235)
        k = min(1, max(0, (rr - .915) / .025))
        z = z * (1 - k) + (thick - .00003) * k
        vs += list(zip(x * R0, y * R0, z))
    reed = (.5 + .5 * np.sign(np.sin(th * reeds))) * .00016 if reeds else np.zeros(na)
    for rr, z, m in ((.985, thick, 0), (1.0, thick - .00016, 0), (1.0, thick - .00026, 1), (1.0, .00026, 1), (1.0, .00016, 0), (.985, 0, 0), (0, 0, 0)):
        q = R0 * rr - reed * m
        vs += list(zip(q * np.cos(th), q * np.sin(th), np.full(na, z)))
    for i in range(nr + 6):
        for j in range(na):
            k = (j + 1) % na
            fs.append((i * na + j, (i + 1) * na + j, (i + 1) * na + k, i * na + k))
    me = bpy.data.meshes.new("coin")
    me.from_pydata([tuple(map(float, v)) for v in vs], [], fs)
    me.materials.append(mat.mat)
    o = link(bpy.data.objects.new("coin", me))
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(50))
    return o


def print_cost():
    """3d-print-cost-calculator: weigh the print, add up the filament and the power"""
    R.sky("lythwood_room", .62, 210, tint="#f1f4ff")
    d = V(.66, -.46, -.60)
    R.sun(d, 5.0, 1.3, (1.0, .93, .84))
    F.gobo_window(-d.normalized(), 1.5, .72, .62, (2, 2), .035, (.0, .02, .03))
    R.lamp((-.45, .40, .55), (0, 0, 0), (.5, .4), 3.0, (.88, .94, 1.0))
    R.lamp((.30, -.5, .45), (0, 0, 0), (.6, .4), 2.0, (1.0, .97, .92))
    oak = R.surface("oak", "oak_veneer_01", 1.0, 90, sat=.95, gain=1.1, rough=(.25, .75), coat=.08)
    F.rbox("desk", (2.4, 2.0, .03), (0, .3, -.018), oak, bevel=.002)
    fm = felt_mat()
    A = math.radians(-5)
    cx, cy, W, D = .02, -.055, .56, .30
    pad = F.slab("pad", F.rounded_outline(W, D, .016), .003, fm, .0009, 4)
    pad.location, pad.rotation_euler.z = (cx, cy, -.003), A
    sx, sy, sa = -.052, -.012, math.radians(9)
    nx, ny, na = .083, -.074, math.radians(-10)
    change = [("25", .0243, .00175, 119, .024, -.042, 20), ("25", .0243, .00175, 119, .0375, -.0195, -35), ("10", .0179, .00135, 118, .0165, -.0175, 60), ("25", .0243, .00175, 119, .0665, -.0175, 8), ("5", .0212, .00195, 0, .0525, .0045, -12)]

    def off(x, y):
        def inside(ox, oy, a, w, h):
            p, q = x - ox, y - oy
            return (abs(p * math.cos(a) + q * math.sin(a)) < w) & (abs(-p * math.sin(a) + q * math.cos(a)) < h)
        r = ~inside(cx, cy, A, W / 2 - .002, D / 2 - .002) | inside(sx, sy, sa, .0415, .0695) | inside(nx, ny, na, .0355, .0355)
        for c in change:
            r = r | ((x - c[4]) ** 2 + (y - c[5]) ** 2 < (c[1] / 2 - .0006) ** 2)
        return r
    fibres((.40, .30), (.0, -.03), 260000, avoid=off)
    s, top, lcd = pocket_scale()
    s.location, s.rotation_euler.z = (sx, sy, -.0002), sa
    side = F.pla("pla", ORANGE, .00030, "X", .42)
    for n in side.mat.node_tree.nodes:  # 0.3 mm layers bulge more than the library's 0.2 mm ones
        if n.type == "BUMP" and abs(n.inputs["Distance"].default_value - .00003) < 1e-7:
            n.inputs["Distance"].default_value, n.inputs["Strength"].default_value = .00011, .9
    st = phone_stand(side, F.pla("pla-side", ORANGE, .00045, "Y", .40))
    p = Matrix.Rotation(sa, 4, "Z") @ Vector((0, .0235, top))
    st.location, st.rotation_euler.z = (sx + p.x, sy + p.y, top - .0002), sa + math.radians(-26)
    sp = filament_spool(ORANGE)
    # standing on its rims, on the bare desk
    sp.rotation_euler = (Matrix.Rotation(math.radians(-40), 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "X") @ Matrix.Rotation(math.radians(-84), 4, "Z")).to_euler()
    sp.location = (.085, .215, .100 - .003)
    curl = lambda x, y: .0002 + .007 * max(0, (x + .010) / .047) ** 2.4 * max(0, (y + .045) / .08) + .0024 * max(0, (-y - .020) / .017) ** 2
    pg = paper(.074, .074, "cost-note.png", curl)
    pg.location, pg.rotation_euler = (nx, ny, .0004), (0, 0, na)
    cu = F.metal("coin", "#dcdfe2", .34, var=.12)
    cs = []
    for v, dia, th, reeds, x, y, t in change:
        c = coin(v, dia, th, reeds, cu)
        c.location, c.rotation_euler.z = (x, y, .0), math.radians(t)
        cs.append(c)
    R.subject([st, pg, *lcd, *cs])
    R.shoot((-.030, -.390, .285), (.014, .020, .036), 50, 14, (-.040, -.040, .030), .12)


SCENES = {"does-my-board-run-muse": board_check, "esp32-port-finder": port_hunt, "workbench": workbench, "3d-print-cost-calculator": print_cost}

if __name__ == "__main__":
    R.main(SCENES)
