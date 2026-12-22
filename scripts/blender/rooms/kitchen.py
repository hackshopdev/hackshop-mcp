"""Kitchen pictures: the fridge calendar, the old Echo as a speaker, the morning printer.

    blender -b --factory-startup -P scripts/blender/rooms/kitchen.py -- fridge-calendar --out DIR [--draft]

Run kitchen_art.py first (screens, shopping list, receipt).
"""

import math
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE / "models"))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import room_lib as R  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from room_lib import F, V, link  # noqa: E402

WARM, DAY = (1.0, 0.80, 0.58), (0.93, 0.97, 1.0)


# ---------------------------------------------------------------- surfaces


def glaze(name, color, spread=0.10, rough=0.10):
    """Hand-made glazed tile: tone changes from tile to tile (mesh attribute 'tone'), a softly wavy surface."""
    m = F.Mat(name)
    at = m.node("ShaderNodeAttribute", attribute_name="tone")
    c = F.lin(color)
    base = m.mix(at.outputs["Fac"], tuple(x * (1 - spread) for x in c[:3]), tuple(min(1, x * (1 + spread * 0.6)) for x in c[:3]))
    cloud = m.rng(m.noise(m.coord("Object", 28.0), 1.0, 4.0, 0.6), 0.35, 0.7, 0.0, 0.5)
    m.to(m.mix(cloud, base, tuple(x * f for x, f in zip(c[:3], (0.93, 0.88, 0.80)))), "Base Color")
    m.to(m.dust(rough, 0.12, 25.0), "Roughness")
    m.to(m.bump(m.noise(m.coord("Object", 34.0), 1.0, 2.0, 0.4), 0.35, 0.0012), "Normal")
    m.set(Coat_Weight=0.4, Coat_Roughness=0.05)
    return m


def tiles(name, x0, z0, nx, nz, tw, th, y, mat, gap=0.003, shift=0.0, seed=1, depth=0.008, grout="#cfc8ba"):
    """Wall of separate bevelled tiles in the XZ plane, faces towards -Y with their fronts at y."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    tone = bm.verts.layers.float.new("tone")
    for j in range(nz):
        for i in range(-1, nx + 1):
            left = x0 + (i + (shift if j % 2 else 0)) * tw
            a, b = max(left, x0), min(left + tw, x0 + nx * tw)
            if b - a < 0.012:
                continue
            cx, cz, wd = (a + b) / 2, z0 + (j + 0.5) * th, b - a
            t = rnd.random()
            geo = bmesh.ops.create_cube(bm, size=1.0)["verts"]
            rot = Matrix.Rotation(math.radians(rnd.gauss(0, 0.28)), 4, "X") @ Matrix.Rotation(math.radians(rnd.gauss(0, 0.28)), 4, "Z")
            mv = Matrix.Translation((cx, y + depth / 2 + rnd.uniform(0, 0.0004), cz)) @ rot
            for v in geo:
                v.co = mv @ V(v.co.x * (wd - gap), v.co.y * depth, v.co.z * (th - gap))
                v[tone] = t
            es = {e for v in geo for e in v.link_edges}
            bmesh.ops.bevel(bm, geom=list(es), offset=0.0011, segments=3, profile=0.5, affect="EDGES")
    F.mesh_obj(name, bm, mat, smooth=True, sharp=50)
    g = F.plastic(name + "-grout", grout, 0.9, grain=1500.0, grain_depth=0.0002)
    F.rbox(name + "-grout", (nx * tw, 0.02, nz * th), (x0 + nx * tw / 2, y + 0.0032 + 0.01, z0 + nz * th / 2), g, 0)


def wall_paint(name, color):
    m = F.plastic(name, color, 0.85, grain=600.0, grain_depth=0.0003)
    return m


def stone(name, light="#d9d2c4", dark="#b9ad99", rough=0.30):
    """Honed limestone: clouds, fine grit, sparse small fossils."""
    m = F.Mat(name)
    cl = m.rng(m.noise(m.coord("Object", 9.0), 1.0, 8.0, 0.62, 0.5), 0.32, 0.70, 0.0, 1.0)
    c = m.mix(cl, light, dark)
    grit = m.noise(m.coord("Object", 900.0), 1.0, 3.0, 0.7)
    c = m.mix(m.rng(grit, 0.60, 0.72, 0.0, 0.55), c, "#8f806a")
    c = m.mix(m.rng(grit, 0.28, 0.38, 0.45, 0.0), c, "#f1ece2")
    v = m.node("ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = 160.0
    warp = m.coord("Object", (1.0, 1.7, 1.0))
    m.link(warp, v.inputs["Vector"])
    pick = m.rng(m.noise(m.coord("Object", 70.0), 1.0, 2.0), 0.62, 0.68, 0.0, 0.55)
    chip = m.math("MULTIPLY", m.rng(v.outputs["Distance"], 0.16, 0.28, 1.0, 0.0), pick)
    c = m.mix(chip, c, "#9c8d78")
    m.to(c, "Base Color")
    m.to(m.dust(rough, 0.18, 22.0), "Roughness")
    m.to(m.bump(grit, 0.12, 0.00012), "Normal")
    return m


def oak_block(name, pid="oak_veneer_01", stave=0.043, along="X", gain=1.0, sat=1.0, rough=(0.30, 0.62), size=1.83, tone=0.16, coat=0.06):
    """Oiled worktop glued up from staves: every stave takes its own piece of the scan, joints are hairlines."""
    m = F.Mat(name)
    tc = m.node("ShaderNodeTexCoord")
    sep = m.node("ShaderNodeSeparateXYZ")
    m.link(tc.outputs["Object"], sep.inputs[0])
    a, b = (sep.outputs[0], sep.outputs[1]) if along == "X" else (sep.outputs[1], sep.outputs[0])
    row = m.math("FLOOR", m.math("DIVIDE", b, stave))
    wn = m.node("ShaderNodeTexWhiteNoise", noise_dimensions="1D")
    m.link(row, wn.inputs["W"])
    # staves are finger-jointed out of 0.5-0.9 m lengths
    run = m.math("ADD", m.math("DIVIDE", a, 0.62), m.math("MULTIPLY", wn.outputs["Value"], 7.0))
    piece = m.math("ADD", m.math("MULTIPLY", row, 17.0), m.math("FLOOR", run))
    w2 = m.node("ShaderNodeTexWhiteNoise", noise_dimensions="1D")
    m.link(piece, w2.inputs["W"])
    rs = m.node("ShaderNodeSeparateColor")
    m.link(w2.outputs["Color"], rs.inputs[0])
    cmb = m.node("ShaderNodeCombineXYZ")  # texture U across the grain, V along it (Poly Haven veneers run along V)
    m.link(m.math("ADD", m.math("DIVIDE", b, size), m.math("MULTIPLY", rs.outputs[0], 9.0)), cmb.inputs[0])
    m.link(m.math("ADD", m.math("DIVIDE", a, size), m.math("MULTIPLY", rs.outputs[1], 9.0)), cmb.inputs[1])
    d = R.CACHE / "props" / pid
    col = m.image(d / f"{pid}_diff.jpg", "sRGB", cmb.outputs[0])
    hsv = m.node("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value, hsv.inputs["Value"].default_value = sat, gain
    m.link(col, hsv.inputs["Color"])
    col = m.mix(1.0, hsv.outputs["Color"], m.mix(rs.outputs[2], (1 - tone, 1 - tone * 1.15, 1 - tone * 1.35), (1 + tone * 0.5,) * 3), "MULTIPLY")
    sc = (60.0, 5200.0, 60.0) if along == "X" else (5200.0, 60.0, 60.0)
    fibre = m.noise(m.coord("Object", sc), 1.0, 3.0, 0.6)
    pv = (170.0, 3600.0, 170.0) if along == "X" else (3600.0, 170.0, 170.0)
    pore = m.rng(m.noise(m.coord("Object", pv), 1.0, 2.0, 0.6), 0.60, 0.72, 0.0, 1.0)
    col = m.mix(0.35, col, m.mix(m.rng(fibre, 0.3, 0.7, 0, 1), (0.80, 0.77, 0.73), (1.14, 1.14, 1.14)), "MULTIPLY")
    col = m.mix(m.math("MULTIPLY", pore, 0.30), col, (0.12, 0.06, 0.025), "MIX")
    fb = m.math("ABSOLUTE", m.math("SUBTRACT", m.math("FRACT", m.math("DIVIDE", b, stave)), 0.5))
    fa = m.math("ABSOLUTE", m.math("SUBTRACT", m.math("FRACT", run), 0.5))
    joint = m.math("MAXIMUM", m.rng(fb, 0.5 - 0.00022 / stave, 0.5, 0.0, 1.0), m.rng(fa, 0.5 - 0.00022 / 0.62, 0.5, 0.0, 1.0))
    col = m.mix(m.math("MULTIPLY", joint, 0.7), col, (0.05, 0.025, 0.01), "MIX")
    m.to(col, "Base Color")
    rr = m.rng(m.image(d / f"{pid}_rough.jpg", "Non-Color", cmb.outputs[0]), 0, 1, *rough)
    m.to(m.math("ADD", rr, m.rng(m.noise(m.coord("Object", 11.0), 1.0, 5.0, 0.65), 0.35, 0.7, -0.06, 0.10)), "Roughness")
    h = m.math("SUBTRACT", m.math("MULTIPLY", fibre, 0.25), m.math("ADD", pore, m.math("MULTIPLY", joint, 1.4)))
    m.to(m.bump(h, 0.30, 0.00006), "Normal")
    m.set(Coat_Weight=coat, Coat_Roughness=0.25)
    return m


def plank(name, pid, size_m, turn=0.0, gain=1.0, sat=1.0, off=(0, 0, 0), rough=(0.35, 0.75)):
    """One piece of wood: scan on the object's XY, grain along local Y (turn it in degrees)."""
    return R.surface(name, pid, turn=turn, gain=gain, sat=sat, loc=off, rough=rough, coat=0.04)


def board_wood(name, light, dark, axis="Y", rings=55.0, seed=0.0, swirl=9.0):
    """Sawn or turned hardwood: growth rings stretched along `axis`, fine fibre and pores."""
    m = F.Mat(name)

    def along(across, length):
        return tuple(length if c == axis else across for c in "XYZ")
    warp = m.noise(m.coord("Object", along(7.0, 1.3), loc=(seed, seed, seed)), 1.0, 3.0, 0.5)
    sep = m.node("ShaderNodeSeparateXYZ")
    m.link(m.coord("Object", 1.0), sep.inputs[0])
    a = sep.outputs["X"]
    ring = m.math("FRACT", m.math("ADD", m.math("MULTIPLY", a, rings), m.math("MULTIPLY", warp, swirl)))
    ring = m.math("POWER", ring, 1.7)
    fibre = m.noise(m.coord("Object", along(2600.0, 45.0)), 1.0, 4.0, 0.65)
    broad = m.noise(m.coord("Object", along(60.0, 3.0), loc=(seed, 3, 1)), 1.0, 4.0, 0.6)
    t = m.math("ADD", m.math("MULTIPLY", ring, 0.38), m.math("ADD", m.math("MULTIPLY", m.rng(fibre, 0.3, 0.7, 0, 1), 0.30), m.math("MULTIPLY", m.rng(broad, 0.3, 0.7, 0, 1), 0.45)))
    c = m.mix(m.rng(t, 0.1, 1.0, 0, 1), light, dark)
    pore = m.rng(m.noise(m.coord("Object", along(2200.0, 110.0)), 1.0, 2.0, 0.6), 0.61, 0.70, 0.0, 0.55)
    m.to(m.mix(pore, c, tuple(x * 0.35 for x in F.lin(dark)[:3])), "Base Color")
    m.to(m.math("ADD", m.dust(0.42, 0.14, 25.0), m.math("MULTIPLY", pore, 0.2)), "Roughness")
    m.to(m.bump(m.math("SUBTRACT", m.math("MULTIPLY", fibre, 0.4), pore), 0.25, 0.00008), "Normal")
    return m


def brushed(name, color="#c6c7c8", rough=0.30):
    """Fridge steel brushed side to side, so what it mirrors is pulled into soft upright bands."""
    m = F.Mat(name)
    fine = m.noise(m.coord("Object", (14.0, 50.0, 5200.0)), 1.0, 3.0, 0.65)
    broad = m.noise(m.coord("Object", (3.0, 20.0, 700.0)), 1.0, 3.0, 0.6)
    smudge = m.rng(m.noise(m.coord("Object", 7.0, loc=(3, 1, 8)), 1.0, 5.0, 0.62), 0.45, 0.75, 0.0, 1.0)
    c = F.lin(color)
    m.to(m.mix(m.rng(fine, 0.25, 0.75, 0, 1), tuple(x * 0.95 for x in c[:3]), tuple(min(1, x * 1.04) for x in c[:3])), "Base Color")
    r = m.math("ADD", m.rng(fine, 0.3, 0.7, rough - 0.05, rough + 0.06), m.rng(broad, 0.3, 0.7, -0.02, 0.02))
    m.to(m.math("ADD", r, m.math("MULTIPLY", smudge, 0.05)), "Roughness")
    m.to(m.bump(m.math("ADD", fine, m.math("MULTIPLY", broad, 0.4)), 0.10, 0.00003), "Normal")
    t = m.node("ShaderNodeCombineXYZ")
    t.inputs[2].default_value = 1.0
    m.to(t.outputs[0], "Tangent")
    m.set(Metallic=1.0, Anisotropic=0.85)
    return m


def brighten(meshes, value, sat=1.0, hue=0.5):
    """Lift a scanned prop's base colour."""
    for mat in {sl.material for o in meshes for sl in o.material_slots if sl.material}:
        nt = mat.node_tree
        for b in [n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"]:
            for l in list(b.inputs["Base Color"].links):
                h = nt.nodes.new("ShaderNodeHueSaturation")
                h.inputs["Value"].default_value, h.inputs["Saturation"].default_value = value, sat
                h.inputs["Hue"].default_value = hue
                nt.links.new(l.from_socket, h.inputs["Color"])
                nt.links.new(h.outputs["Color"], b.inputs["Base Color"])


# ---------------------------------------------------------------- objects


def strip(name, centre_line, width, mat, across=24, skew=None):
    """A sheet swept along points (x offset, y, z), full width across X. UV: v = 1 at the first point."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    n = len(centre_line)
    ln = [0.0]
    for a, b in zip(centre_line, centre_line[1:]):
        ln.append(ln[-1] + (V(*b) - V(*a)).length)
    rows = []
    for k, (cx, cy, cz) in enumerate(centre_line):
        row = []
        for i in range(across + 1):
            u = i / across - 0.5
            x, y, z = cx + u * width, cy, cz
            if skew:
                x, y, z = skew(u, ln[k] / ln[-1], x, y, z)
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for k in range(n - 1):
        for i in range(across):
            f = bm.faces.new((rows[k][i], rows[k + 1][i], rows[k + 1][i + 1], rows[k][i + 1]))
            for lp, (kk, ii) in zip(f.loops, ((k, i), (k + 1, i), (k + 1, i + 1), (k, i + 1))):
                lp[uv].uv = (ii / across, 1 - ln[kk] / ln[-1])
    return F.mesh_obj(name, bm, mat, smooth=True, sharp=80), ln[-1]


def paper_mat(name, path, rough=0.75, coords=None):
    m = F.Mat(name)
    c = m.image(path, "sRGB", coords(m) if coords else None, ext="EXTEND")
    m.to(c, "Base Color")
    m.to(m.bump(m.noise(m.coord("Object", 2600.0), 1.0, 4.0), 0.15, 0.00003, None), "Normal")
    m.set(Roughness=rough, Specular_IOR_Level=0.35)
    tr, mx = m.node("ShaderNodeBsdfTranslucent"), m.node("ShaderNodeMixShader")  # light comes through thin paper
    m.link(c, tr.inputs["Color"])
    mx.inputs["Fac"].default_value = 0.28
    m.link(m.bsdf.outputs["BSDF"], mx.inputs[1])
    m.link(tr.outputs["BSDF"], mx.inputs[2])
    m.link(mx.outputs["Shader"], next(n for n in m.nt.nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"])
    return m


def outside(x, y, z, w, h, strength=6.0):
    """What a camera sees through the window, far out of focus: pale sky over green."""
    m = F.Mat("outside")
    v = m.coord("Object", 1.0)
    sep = m.node("ShaderNodeSeparateXYZ")
    m.link(v, sep.inputs[0])
    edge = m.math("ADD", sep.outputs[2], m.math("MULTIPLY", m.noise(m.coord("Object", 2.2), 1.0, 4.0), 0.9))
    sky_ = m.rng(edge, 0.30, 0.75, 0.0, 1.0)
    leaf = m.mix(m.rng(m.noise(m.coord("Object", 9.0), 1.0, 4.0), 0.35, 0.65, 0, 1), "#5d7440", "#b9c98a")
    m.to(m.mix(sky_, leaf, "#f3f6fb"), "Emission Color")
    m.set(Base_Color=(0, 0, 0, 1), Emission_Strength=strength, Specular_IOR_Level=0)
    o = F.rbox("outside", (w, 0.01, h), (x, y, z), m, 0)
    o.visible_diffuse = o.visible_shadow = False
    return o


def window(x0, x1, z0, z1, y, wall_t=0.16, mullions=(1, 1), paint="#efece4", sill=True):
    """Painted wooden casement in a wall opening; the wall's room side is at y."""
    p = F.plastic("window-paint", paint, 0.38, grain=900.0, grain_depth=0.00005)
    w, h, cx, cz, yf = x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2, y + wall_t * 0.6
    f = 0.055
    for (sx, sz, px, pz) in ((w, f, cx, z0 + f / 2), (w, f, cx, z1 - f / 2), (f, h, x0 + f / 2, cz), (f, h, x1 - f / 2, cz)):
        F.rbox("casement", (sx, 0.05, sz), (px, yf, pz), p, 0.004)
        F.rbox("casement-step", (sx if sx > sz else sx * 0.6, 0.03, sz if sz > sx else sz * 0.6), (px, yf - 0.03, pz), p, 0.004)
    for i in range(mullions[0]):
        F.rbox("mullion", (0.026, 0.04, h), (x0 + w * (i + 1) / (mullions[0] + 1), yf, cz), p, 0.005)
    for j in range(mullions[1]):
        F.rbox("mullion", (w, 0.04, 0.026), (cx, yf, z0 + h * (j + 1) / (mullions[1] + 1)), p, 0.005)
    pl = wall_paint("reveal", "#ece7dc")
    F.rbox("reveal", (0.02, wall_t, h + 0.02), (x0 - 0.01, y + wall_t / 2, cz), pl, 0.003)
    F.rbox("reveal", (0.02, wall_t, h + 0.02), (x1 + 0.01, y + wall_t / 2, cz), pl, 0.003)
    F.rbox("reveal", (w + 0.04, wall_t, 0.02), (cx, y + wall_t / 2, z1 + 0.01), pl, 0.003)
    if sill:
        F.rbox("sill", (w + 0.10, wall_t + 0.045, 0.028), (cx, y + wall_t / 2 - 0.022, z0 - 0.014), p, 0.008, 5)


def paddle_board(name, w, h, t, mat, neck=0.045, handle=0.12, hole=0.009):
    """Chopping board with a rounded handle, standing in local XZ, bottom edge at z = 0."""
    r, out = 0.028, []
    out += [(x + w / 2 - r, y + r) for x, y in F.arc(0, 0, r, -90, 0, 10)]
    sh = 0.035
    out += [(w / 2 - sh + sh * math.cos(a), h - sh + sh * math.sin(a)) for a in (math.radians(9 * i) for i in range(11))]
    k = neck / 2
    fil = 0.022
    out += [(k + fil - fil * math.sin(math.radians(9 * i)), h + fil - fil * math.cos(math.radians(9 * i))) for i in range(11)]
    e = neck / 2 + 0.004
    out += [(e * math.cos(math.radians(a)), h + handle - e + e * math.sin(math.radians(a))) for a in range(0, 91, 6)]
    full = out + [(-x, y) for x, y in reversed(out) if x > 1e-6]
    o = F.slab(name, full, t, mat, 0.004, 5)
    c = F.lathe("cut", [(0, -0.02), (hole, -0.02), (hole, 0.08), (0, 0.08)], mat, seg=48, loc=(0, h + handle - e, 0))
    bpy.context.view_layer.update()
    F.boolean(o, c)
    F.edge_bevel(o, 0.0015, 50, 3)
    return o


def pepper_mill(loc, h=0.205, mat=None):
    """Turned beech mill with a steel knob."""
    k = h / 0.205
    prof = [(0, 0), (0.0265, 0), (0.0285, 0.002), (0.0285, 0.012), (0.0270, 0.016), (0.0275, 0.019), (0.0255, 0.028), (0.0205, 0.050),
            (0.0185, 0.068), (0.0190, 0.084), (0.0225, 0.104), (0.0240, 0.114), (0.0235, 0.121), (0.0215, 0.125), (0.0215, 0.1262)]
    top = [(0.0215, 0.1268), (0.0235, 0.1285), (0.0245, 0.134), (0.0235, 0.140), (0.0190, 0.146), (0.0165, 0.152), (0.0185, 0.158), (0.0225, 0.168),
           (0.0235, 0.178), (0.0215, 0.187), (0.0165, 0.1935), (0.0090, 0.1965), (0, 0.1970)]
    m = mat or board_wood("mill-wood", "#a8703f", "#5c3418", "Z", 110.0, 2.0, 4.0)
    st = F.metal("mill-steel", "#c9cbcd", 0.18)

    def smooth(p):  # Catmull-Rom through the points so the turning has no facets
        out = []
        for i in range(len(p) - 1):
            a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
            for s in range(6):
                t = s / 6
                out.append(tuple(max(0, 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t
                                              + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) * k for j in (0, 1)))
        return out + [tuple(v * k for v in p[-1])]
    o = [F.lathe("mill-body", smooth(prof), m, seg=96, sharp=50), F.lathe("mill-head", smooth(top), m, seg=96, sharp=50),
         F.lathe("mill-knob", [(x * k, z * k) for x, z in ((0.003, 0.194), (0.003, 0.199), (0.0062, 0.2005), (0.0068, 0.204), (0.0055, 0.2075), (0, 0.2085))], st, seg=48)]
    for p in o:
        p.location = loc
    return o


def cloth(name, loc, size, turn, mat, folds=3, seed=2, lift=0.010):
    """A folded tea towel: stacked layers with rounded folds and soft ripples, lying on z = 0."""
    rnd = random.Random(seed)
    ph = [rnd.uniform(0, 6.28) for _ in range(8)]
    w, d = size
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    # run back and forth in Y: each pass one layer up
    path, gap = [], lift / folds
    for k in range(folds):
        y0, y1 = (-d / 2, d / 2) if k % 2 == 0 else (d / 2, -d / 2)
        inset = 0.004 * k * (1 if k % 2 else -1)
        for i in range(41):
            path.append((y0 + (y1 - y0) * i / 40 + inset * 0.3, 0.0008 + gap * k))
        if k < folds - 1:
            for i in range(1, 8):
                a = math.pi * i / 8
                path.append((y1 + (1 if y1 > 0 else -1) * math.sin(a) * gap * 0.8, 0.0008 + gap * (k + 0.5 - 0.5 * math.cos(a))))
    rows, n, s = [], 90, 0.0
    lens = [0.0]
    for a, b in zip(path, path[1:]):
        s += math.hypot(b[0] - a[0], b[1] - a[1])
        lens.append(s)
    for (y, z) in path:
        row = []
        for i in range(n + 1):
            x = (i / n - 0.5) * w
            hgt = z / lift
            wob = 0.0030 * hgt * (math.sin(x * 38 + y * 13 + ph[0]) + 0.6 * math.sin(x * 71 - y * 22 + ph[1]) + 0.5 * math.sin(y * 55 + x * 9 + ph[2]))
            edge = 0.0016 * math.sin(y * 48 + ph[3]) + 0.0012 * math.sin(z * 900 + ph[4])
            row.append(bm.verts.new((x + edge, y + 0.0015 * math.sin(x * 40 + ph[5]), max(0.0006, z + wob + 0.0014 * hgt))))
        rows.append(row)
    for k in range(len(rows) - 1):
        for i in range(n):
            f = bm.faces.new((rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]))
            for lp, (a, b) in zip(f.loops, ((k, i), (k, i + 1), (k + 1, i + 1), (k + 1, i))):
                lp[uv].uv = (b / n * w, lens[a])
    o = F.mesh_obj(name, bm, mat, smooth=True, sharp=180)
    sol = o.modifiers.new("t", "SOLIDIFY")
    sol.thickness, sol.offset = 0.0009, 0
    sub = o.modifiers.new("s", "SUBSURF")
    sub.levels = sub.render_levels = 1
    o.location, o.rotation_euler = loc, (0, 0, math.radians(turn))
    return o


def linen(name, color="#d8cdb8", stripe=None, width=0.2):
    """Plain weave on UVs in metres (0.55 mm threads), optional woven stripes near one edge."""
    m = F.Mat(name)
    uvn = m.node("ShaderNodeUVMap")
    sep = m.node("ShaderNodeSeparateXYZ")
    m.link(uvn.outputs["UV"], sep.inputs[0])
    wx = m.math("SINE", m.math("MULTIPLY", sep.outputs[0], 2 * math.pi / 0.0011))
    wy = m.math("SINE", m.math("MULTIPLY", sep.outputs[1], 2 * math.pi / 0.0011))
    weave = m.math("MULTIPLY", wx, wy)
    slubx = m.noise(m.coord("UV", (30.0, 1900.0, 1.0)), 1.0, 2.0)
    sluby = m.noise(m.coord("UV", (1900.0, 30.0, 1.0)), 1.0, 2.0)
    slub = m.math("ADD", slubx, sluby)
    c = F.lin(color)
    col = m.mix(m.rng(slub, 0.75, 1.25, 0, 1), tuple(x * 0.80 for x in c[:3]), tuple(min(1, x * 1.10) for x in c[:3]))
    if stripe:
        for a, b in ((0.016, 0.021), (0.025, 0.027)):
            on = m.math("MULTIPLY", m.math("GREATER_THAN", sep.outputs[0], a), m.math("LESS_THAN", sep.outputs[0], b))
            col = m.mix(m.math("MULTIPLY", on, 0.8), col, stripe)
    m.to(m.mix(m.rng(weave, -1, 1, 0.0, 0.16), col, tuple(x * 0.4 for x in c[:3])), "Base Color")
    m.to(m.bump(m.math("ADD", weave, m.math("MULTIPLY", slub, 1.5)), 0.5, 0.00022), "Normal")
    m.set(Roughness=0.9, Sheen_Weight=0.25, Sheen_Roughness=0.5)
    return m


def herb_pot(loc, r=0.055, h=0.095, seed=3, leaf="#5f8a3a", height=0.13, stems=34):
    """Basil in a terracotta pot: opposite pairs of cupped leaves on thin stems."""
    rnd = random.Random(seed)
    clay = F.Mat("terracotta")
    n = clay.noise(clay.coord("Object", 40.0), 1.0, 6.0, 0.6)
    clay.to(clay.mix(clay.rng(n, 0.3, 0.7, 0, 1), "#a9603f", "#c98360"), "Base Color").set(Roughness=0.85)
    clay.to(clay.bump(clay.noise(clay.coord("Object", 700.0), 1.0, 4.0), 0.3, 0.0003), "Normal")
    pot = F.lathe("pot", [(0, 0), (r * 0.68, 0), (r * 0.70, 0.002), (r * 0.92, h * 0.74), (r * 0.94, h * 0.75), (r * 1.04, h * 0.755), (r * 1.06, h * 0.78),
                          (r * 1.08, h * 0.98), (r * 1.06, h), (r * 0.98, h), (r * 0.96, h * 0.98), (r * 0.90, h * 0.80), (0, h * 0.80)], clay, seg=96, sharp=40)
    soil = F.plastic("soil", "#2a1c12", 0.95, grain=300.0, grain_depth=0.003)
    dirt = F.lathe("soil", [(0, h * 0.86), (r * 0.6, h * 0.855), (r * 0.94, h * 0.84)], soil, seg=48)
    g = F.Mat("basil")
    info = g.node("ShaderNodeAttribute", attribute_name="tone")
    g.to(g.mix(info.outputs["Fac"], leaf, "#8fb556"), "Base Color")
    g.set(Roughness=0.42, Subsurface_Weight=0.25, Subsurface_Radius=(0.002, 0.004, 0.001), Subsurface_Scale=0.004, Transmission_Weight=0.0)
    g.to(g.bump(g.noise(g.coord("Object", 160.0), 1.0, 3.0), 0.3, 0.001), "Normal")
    bm = bmesh.new()
    tone = bm.verts.layers.float.new("tone")

    def leaf_at(p, dirn, size, t):
        z = dirn.normalized()
        side = z.cross(V(0, 0, 1))
        side = side.normalized() if side.length > 1e-3 else V(1, 0, 0)
        up = side.cross(z).normalized()
        if up.z < 0:
            up = -up
        rows = []
        for i in range(9):
            u = i / 8
            wd = size * 0.36 * math.sin(math.pi * min(1, u ** 0.75 * 1.0)) ** 0.8 + 0.0002
            c = p + z * (size * u) + up * (size * (0.16 * math.sin(math.pi * u) - 0.22 * u * u))
            row = []
            for j in range(-2, 3):
                q = c + side * (wd * j / 2) + up * (wd * 0.38 * (abs(j) / 2) ** 1.4)
                v = bm.verts.new(q)
                v[tone] = t
                row.append(v)
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for j in range(4):
                bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    for _ in range(stems):
        a, rr = rnd.uniform(0, 6.28), r * 0.75 * math.sqrt(rnd.random())
        base = V(rr * math.cos(a), rr * math.sin(a), h * 0.84)
        ht = height * rnd.uniform(0.55, 1.0) * (1 - 0.35 * (rr / r) ** 2)
        lean = V(math.cos(a), math.sin(a), 0) * (rr / r) * ht * 0.75 + V(rnd.gauss(0, 0.008), rnd.gauss(0, 0.008), 0)
        tip = base + lean + V(0, 0, ht)
        prev = base
        pts = [base.lerp(tip, k / 5) + V(0, 0, 0.012 * math.sin(math.pi * k / 5)) for k in range(6)]
        for p, q in zip(pts, pts[1:]):  # stem as thin crossed ribbons
            for s in (V(0.0009, 0, 0), V(0, 0.0009, 0)):
                f = [bm.verts.new(c) for c in (p - s, p + s, q + s, q - s)]
                for v in f:
                    v[tone] = 0.6
                bm.faces.new(f)
        for k in range(2, 6):
            b0 = rnd.uniform(0, 3.14)
            for sgn in (0, math.pi):
                an = b0 + sgn + k * 1.57
                up = 0.55 if k < 5 else 1.0
                leaf_at(pts[k], V(math.cos(an), math.sin(an), up * rnd.uniform(0.2, 0.9)), rnd.uniform(0.022, 0.042) * (1.0 if k < 5 else 0.7), rnd.random())
        del prev
    o = F.mesh_obj("basil", bm, g, smooth=True, sharp=180)
    for p in (pot, dirt, o):
        p.location = loc
    return [pot, dirt, o]


def micro_plug(name, body="#17181a", length=0.0175):
    """Micro-USB B plug: mouth plane at the origin, cable leaving along +X, wide side up. Returns (rig, cable x)."""
    st, bl = F.metal(name + "-shell", "#c4c6c8", 0.24), F.plastic(name + "-grip", body, 0.5)
    out = [(-0.00342, 0.0009), (0.00342, 0.0009), (0.00342, -0.0001), (0.0026, -0.0009), (-0.0026, -0.0009), (-0.00342, -0.0001)][::-1]
    sh = F.slab(name + "-shell", out, 0.0062, st, 0.0001)
    sh.matrix_world = Matrix.Translation((-0.0050, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    gr = F.slab(name + "-grip", F.rounded_outline(0.0104, 0.0054, 0.0016, 8), length, bl, 0.0007, 4)
    gr.matrix_world = Matrix.Translation((0.0009, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    x = 0.0009 + length
    prof = [(0.0025, x - 0.0004)]
    for k in range(5):
        a, rr = x + k * 0.0019, 0.0025 - k * 0.00013
        prof += [(rr, a), (rr, a + 0.0012), (rr - 0.0005, a + 0.0013), (rr - 0.0005, a + 0.0018)]
    s = F.lathe(name + "-relief", prof + [(0.0016, x + 0.0098)], bl, seg=48, sharp=40)
    s.rotation_euler = (0, math.radians(90), 0)
    return F.rig(name, [sh, gr, s]), x + 0.0092


# ---------------------------------------------------------------- 1. fridge calendar


def fridge_calendar():
    steel = brushed("door-steel")
    side = F.plastic("fridge-side", "#6f7276", 0.45, grain=1500.0, grain_depth=0.00006)
    gasket = F.plastic("gasket", "#4b4d50", 0.7)
    DX0, DX1, SEAMZ = -0.372, 0.226, 1.0175
    ZT = 1.86

    def door(name, z0, z1):
        """Front panel: flat steel with a 9 mm rolled edge left and right."""
        r, pts = 0.009, []
        w = DX1 - DX0
        pts += [(-w / 2, 0.055), (-w / 2, r)]
        pts += [(-w / 2 + r - r * math.cos(math.radians(a)), r - r * math.sin(math.radians(a))) for a in range(9, 90, 9)]
        pts += [(-w / 2 + r, 0), (w / 2 - r, 0)]
        pts += [(w / 2 - r + r * math.sin(math.radians(a)), r - r * math.cos(math.radians(a))) for a in range(9, 90, 9)]
        pts += [(w / 2, r), (w / 2, 0.055)]
        o = F.slab(name, pts, z1 - z0, steel, 0.0012, 3)
        o.location = ((DX0 + DX1) / 2, 0, z0)
        return o
    door("fridge-door", SEAMZ + 0.004, ZT)
    door("freezer-door", 0.35, SEAMZ - 0.004)
    cx = (DX0 + DX1) / 2
    F.rbox("gasket", (DX1 - DX0 - 0.024, 0.016, 1.52), (cx, 0.063, 1.10), gasket, 0.003)
    F.rbox("fridge-body", (DX1 - DX0, 0.56, 1.52), (cx, 0.351, 1.10), side, 0.006)
    # bar handle on the opening side
    hx = DX0 + 0.052
    bar = F.tube("handle", [(hx, -0.052, SEAMZ + 0.05), (hx, -0.052, SEAMZ + 0.3), (hx, -0.052, SEAMZ + 0.62)], 0.0085, brushed("handle-steel", rough=0.24))
    del bar
    for z in (SEAMZ + 0.09, SEAMZ + 0.58):
        F.lathe("handle-post", [(0.0062, 0), (0.0062, 0.050), (0.0085, 0.052)], F.metal("post", "#c4c5c6", 0.28), seg=48, loc=(hx, 0, z), rot=(math.radians(90), 0, 0))

    # the calendar on its printed ledge
    zb = 1.140
    dev, parts = R.device("seeed-reterminal-e1001")
    # Seeed's CAD puts the window in the front mask at z = 16.8-113.7 mm; the library's screen sits 2.25 mm low and on top of it
    white = next(sl.material for o in parts for sl in o.material_slots if sl.material.name.startswith("ret-frame"))
    ep = F.Mat("epaper")
    ep.to(ep.image(R.ART / "kitchen-fridge.png", "sRGB", ext="EXTEND"), "Base Color")
    ep.set(Roughness=0.62, Specular_IOR_Level=0.32)
    ep.to(ep.bump(ep.noise(ep.coord("Object", 9000.0), 1.0, 2.0), 0.12, 0.00001), "Normal")
    for o in parts:
        if o.name.startswith("ret-screen"):
            o.material_slots[0].material = ep.mat
            o.matrix_world = Matrix.Translation((0, 0.0013, 0.00225)) @ o.matrix_world
        elif o.name.startswith("v19_"):
            o.material_slots[0].material = white
    dev.location = (-0.036, -0.0087, zb)
    pla = F.pla("ledge-pla", "#8b918e", layer=0.00028, axis="Z", rough=0.5)
    lw, xm = 0.104, -0.036
    prof = [(0.0, -0.040), (0.0032, -0.040), (0.0032, -0.0165)] + \
           [(0.0032 + 0.0125 * (1 - math.cos(math.radians(a))), -0.0165 + 0.0125 * math.sin(math.radians(a))) for a in range(10, 91, 10)] + \
           [(0.0208, -0.0040), (0.0216, -0.0032), (0.0216, 0.0046), (0.0211, 0.0052), (0.0194, 0.0052), (0.0189, 0.0046), (0.0189, 0.0), (0.0, 0.0)]
    ledge = F.slab("ledge", prof, lw, pla, 0.0007, 3)  # profile (out from the door, up) swept along X
    ledge.data.transform(Matrix(((0, 0, 1, -lw / 2), (-1, 0, 0, -0.0009), (0, 1, 0, 0), (0, 0, 0, 1))))
    ledge.location = (xm, 0, zb - 0.0001)
    tape = F.rbox("ledge-tape", (lw - 0.012, 0.0009, 0.034), (xm, -0.00045, zb - 0.0195), F.plastic("tape", "#e9e9e6", 0.8), 0.0001)

    # shopping list under a magnet
    lm = paper_mat("list-paper", R.ART / "kitchen-list.png", 0.8)
    lx, lt, ln = 0.118, 1.272, 0.128
    pts = []
    for k in range(65):
        s = k / 64
        away = 0.0004 + 0.0075 * max(0.0, (s - 0.22) / 0.78) ** 2.1
        pts.append((0, -away, -s * ln))

    def bend(u, s, x, y, z):  # lower right corner lifts a little more; torn top edge
        y -= 0.0035 * max(0, s - 0.35) * max(0, u + 0.2) ** 1.5 * 2
        if s < 0.001:
            z += random.Random(int(u * 1000)).uniform(-0.0006, 0.0003)
        return x, y, z
    sheet, _ = strip("list", pts, 0.074, lm, across=48, skew=bend)
    sheet.location, sheet.rotation_euler = (lx, 0, lt), (0, math.radians(-2.2), 0)
    mag = F.plastic("magnet", "#1d1e20", 0.42, var=0.12, coat=0.1)
    magnet = F.lathe("magnet", [(0, 0), (0.0108, 0), (0.0115, 0.0007), (0.0115, 0.0062), (0.0108, 0.0072), (0.0098, 0.0074), (0, 0.0074)], mag, seg=96,
            loc=(lx + 0.002, -0.0006, lt - 0.0095), rot=(math.radians(90), 0, 0))

    R.subject([ledge, tape, sheet, magnet])

    # the kitchen past the door
    WY = 0.66
    top = 0.905
    oak = oak_block("worktop", gain=0.95, sat=1.05)
    F.rbox("worktop", (2.4, 0.685, 0.038), (DX1 + 0.012 + 1.2, WY - 0.3125, top - 0.019), oak, 0.004)
    cab = F.plastic("cabinet", "#dcd8cd", 0.42)
    F.rbox("cabinet", (2.4, 0.57, 0.86), (DX1 + 0.012 + 1.2, WY - 0.285, top - 0.038 - 0.43), cab, 0.002)
    wx = DX1 + 0.405
    tiles("splash", wx - 0.60, top, 4, 14, 0.15, 0.075, WY, glaze("tile", "#ebe6da", 0.07), shift=0.5)
    window(wx, wx + 0.95, top + 0.13, 2.2, WY, mullions=(1, 1))
    tiles("splash-low", wx - 0.02, top, 8, 1, 0.15, 0.13, WY, glaze("tile2", "#ebe6da", 0.07), shift=0.5)
    outside(wx + 1.0, 2.6, 1.6, 5.0, 3.4, 2.6)
    plant, _ = R.prop("potted_plant_02", (DX1 + 0.215, 0.44, top), 40, 0.36)
    herb_pot((wx + 0.13, WY + 0.05, top + 0.13), seed=5)
    del plant

    # light: daylight through that window, a second window behind the camera mirrored in the steel
    R.sky("comfy_cafe", 0.85, turn=200, tint="#fffaf3")
    R.lamp((wx + 0.5, WY - 0.05, 1.6), (0.1, -0.6, 1.1), (0.9, 1.0), 34, DAY)
    R.lamp((0.9, -1.1, 1.75), (0.0, 0.0, 1.15), (0.7, 1.1), 21, (1.0, 0.97, 0.93))
    F.softbox((-1.05, -1.7, 1.5), (0, 0, 1.2), (2, 2), (0.30, 0.8), 2.2, (1.0, 0.96, 0.90))
    F.softbox((0.75, -2.2, 1.45), (0, 0, 1.2), (1, 1), (0.30, 1.9), 0.75, (0.95, 0.98, 1.0))
    R.lamp((0.75, -0.25, 1.7), (0.62, WY, 1.2), (0.5, 0.5), 5, (1.0, 0.93, 0.84)).visible_glossy = False
    d = V(0.62, 1.0, -0.62)
    R.sun(d, 2.8, 1.8, (1.0, 0.88, 0.74))
    F.gobo_window(-d.normalized(), 1.6, 0.80, 0.66, (2, 2), 0.028, centre=(0.105, 0, 1.33))
    R.shoot((-0.130, -0.700, 1.270), (0.050, 0.0, 1.190), 51, 4.5, focus=(xm, -0.017, zb + 0.06), exposure=0.25)


# ---------------------------------------------------------------- 2. old Echo as a speaker


def old_echo():
    import amazon_echo_show_5_2nd_gen as echo
    parts = echo.build(R.ART / "kitchen-echo.png", glow=1.7)
    R.subject(parts)
    rig = R.seat(parts, "echo", (-0.040, 0.004, 0), -25)
    del rig
    WY = 0.40
    st = stone("counter")
    F.rbox("counter", (2.6, 0.575, 0.036), (0.2, WY - 0.2475, -0.018), st, 0.005, 5)
    F.rbox("cabinet", (2.6, 0.500, 0.6), (0.2, WY - 0.250, -0.036 - 0.30), F.plastic("cabinet", "#8f9382", 0.45), 0.002)
    F.rbox("cabinet-gap", (2.6, 0.503, 0.010), (0.2, WY - 0.250, -0.041), F.plastic("gap", "#2a2b27", 0.8), 0)
    tm = glaze("tile", "#e6dcc8", 0.10, 0.12)
    wx = 0.20
    tiles("splash", wx - 14 * 0.1, 0.0, 14, 7, 0.1, 0.1, WY, tm, gap=0.0028, seed=7, grout="#cbbfa9")
    tiles("splash-low", wx, 0.0, 9, 1, 0.1, 0.1, WY, tm, gap=0.0028, seed=9, grout="#cbbfa9")
    window(wx + 0.02, wx + 0.92, 0.128, 1.1, WY + 0.012, mullions=(1, 1))
    outside(wx + 0.9, 2.4, 0.9, 5, 3.4, 5.0)

    F.rbox("silicone", (2.6, 0.006, 0.006), (0.2, WY - 0.001, 0.002), F.plastic("silicone", "#ddd5c4", 0.4), 0.0028)

    # boards leaning on the tiles
    def lean(o, x, foot, hgt, turn=0.0):
        """Stand the board on its lower edge, `foot` metres off the wall, resting back on it."""
        a = math.asin(foot / hgt)
        o.matrix_world = Matrix.Translation((x, WY - foot - 0.001, 0.0)) @ Matrix.Rotation(-a, 4, "X") @ Matrix.Rotation(math.radians(90), 4, "X") @ Matrix.Rotation(math.radians(turn), 4, "Z")
        bpy.context.view_layer.update()
        lo, hi = F.bounds([o])
        o.location.z -= lo.z
        o.location.y -= hi.y - (WY - 0.0008)
        return o
    big = paddle_board("board-big", 0.235, 0.36, 0.020, board_wood("board-wood", "#96633c", "#4f2f1a", "Y", 48.0, 1.0), handle=0.13)
    lean(big, -0.235, 0.075, 0.49)
    small = paddle_board("board-small", 0.175, 0.255, 0.018, board_wood("board-wood2", "#d2a26a", "#a06a38", "Y", 60.0, 5.0), handle=0.11)
    lean(small, -0.130, 0.075, 0.36)
    small.location.y -= 0.030
    # bowl of lemons
    bowl = F.Mat("bowl")
    spk = bowl.rng(bowl.noise(bowl.coord("Object", 620.0), 1.0, 1.0), 0.69, 0.73, 0.0, 0.7)
    bowl.to(bowl.mix(spk, "#e4ddcf", "#6d5a48"), "Base Color")
    bowl.to(bowl.dust(0.22, 0.12, 30.0), "Roughness")
    bowl.to(bowl.bump(bowl.noise(bowl.coord("Object", (30, 30, 300)), 1.0, 3.0), 0.2, 0.0006), "Normal")
    bx, by = 0.138, 0.190
    F.lathe("bowl", [(0, 0.003), (0.030, 0.003), (0.032, 0), (0.037, 0), (0.038, 0.003), (0.062, 0.014), (0.080, 0.032), (0.0885, 0.054), (0.0905, 0.066)]
            + F.arc(0.0887, 0.066, 0.0019, 0, 180, 6) + [(0.0850, 0.054), (0.077, 0.034), (0.060, 0.018), (0.030, 0.0095), (0, 0.0085)], bowl, seg=160,
            loc=(bx, by, 0), sharp=60)
    for x, y, z, rz, rx, sc in ((-0.040, -0.014, 0.036, 15, 80, 0.74), (0.010, -0.040, 0.038, 100, 96, 0.76), (0.042, 0.004, 0.038, 160, 84, 0.75),
                                (-0.006, 0.036, 0.038, 70, 88, 0.74), (-0.012, -0.012, 0.074, 118, 78, 0.75), (0.028, 0.016, 0.073, 35, 100, 0.72)):
        r, ms = R.prop("lemon", (0, 0, 0), 0, sc)
        brighten(ms, 1.3, 1.25, 0.508)
        for o in ms:
            for sl in o.material_slots:
                for b in [n for n in sl.material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"]:
                    b.inputs["Specular_IOR_Level".replace("_", " ")].default_value = 0.15
        r.rotation_euler = (math.radians(rx), 0, math.radians(rz))
        r.location = (bx + x, by + y, z)
        # turn about the fruit's own middle
        bpy.context.view_layer.update()
        lo, hi = F.bounds(ms)
        r.location += V(bx + x, by + y, z + 0.009) - (lo + hi) / 2
    pepper_mill((0.232, 0.110, 0), 0.172)
    m = F.mug("mug", "#c9bfae")
    m.location, m.rotation_euler = (wx + 0.13, WY + 0.035, 0.128), (0, 0, math.radians(-150))
    herb_pot((wx + 0.29, WY + 0.045, 0.128), seed=11)
    # white supply lead from the back, along the counter to the wall
    lead = F.plastic("lead", "#e8e8e6", 0.45)
    cord = F.tube("lead", [(-0.075, 0.066, 0.017), (-0.088, 0.112, 0.012), (-0.110, 0.150, 0.0021), (-0.17, 0.19, 0.0021), (-0.27, 0.17, 0.0021), (-0.38, 0.22, 0.0021), (-0.60, 0.33, 0.0021)], 0.0020, lead)
    R.subject([cord])

    R.sky("comfy_cafe", 0.55, turn=20, tint="#fff0dc")
    R.lamp((wx + 0.45, WY - 0.03, 0.62), (0.0, -0.1, 0.0), (0.85, 0.9), 16, DAY)
    R.lamp((-0.9, -0.9, 0.9), (0, 0.1, 0.05), (0.8, 0.8), 4.5, (1.0, 0.93, 0.84)).visible_glossy = False
    d = V(-0.80, 0.52, -0.46)
    R.sun(d, 6.5, 1.2, WARM)
    F.gobo_window(-d.normalized(), 1.5, 0.56, 0.60, (2, 2), 0.035, centre=(-0.10, 0.30, 0.13))
    R.shoot((-0.010, -0.420, 0.160), (0.026, 0.0, 0.078), 43, 7.1, focus=(-0.045, -0.002, 0.045), exposure=0.15)


# ---------------------------------------------------------------- 3. morning printer


def receipt_path(length, start, table=0.00035):
    """Paper out of a slot: level, over in a soft bend, down, up into a flat run on the table. (y, z) points."""
    y0, z0 = start

    def run(hold, n=420):
        y, z, out, ds = y0, z0, [], length / n
        for i in range(n + 1):
            out.append((y, z))
            s = i * ds
            a1, a2, a3 = 0.012, 0.050, 0.050 + hold  # start of bend, end of bend, start of the return
            top = math.radians(64)
            if s < a1:
                th = 0.05
            elif s < a2:
                th = 0.05 + (top - 0.05) * F.smoother((s - a1) / (a2 - a1))
            elif s < a3:
                th = top
            else:
                th = top * (1 - F.smoother((s - a3) / 0.070))
            y -= math.cos(th) * ds
            z -= math.sin(th) * ds
        return out
    lo, hi = 0.0, 0.10
    for _ in range(40):
        mid = (lo + hi) / 2
        if run(mid)[-1][1] > table:
            lo = mid
        else:
            hi = mid
    return run((lo + hi) / 2)


def morning_printer():
    import receipt_printer_58mm as rp
    WY = 0.235
    wood = oak_block("counter", "oak_veneer_01", gain=0.80, sat=0.98, size=0.95, stave=0.038, tone=0.20, rough=(0.26, 0.55), coat=0.10)
    F.rbox("counter", (2.4, 1.3, 0.040), (0, WY - 0.65, -0.020), wood, 0.004)
    tiles("splash", -1.05, 0.004, 14, 6, 0.15, 0.075, WY, glaze("tile", "#ece6da", 0.06), shift=0.5, seed=3)
    F.rbox("silicone", (2.4, 0.006, 0.006), (0, WY - 0.001, 0.002), F.plastic("silicone", "#e4dfd4", 0.4), 0.0028)

    px, py, turn = -0.088, 0.082, 14.0
    parts = rp.build()
    # the paper is modelled in the printer's own axes, then turns with it
    sx, sy, sz = rp.SLOT
    art = 0.105625
    inside, length = 0.012, 0.212
    path = receipt_path(length, (sy + inside, sz))
    pts = [(sx, y, z) for y, z in path]

    def coords(m):  # the print ends 9 mm above the torn end; blank paper runs back into the slot
        uvn = m.node("ShaderNodeUVMap")
        mp = m.node("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1, length / art, 1)
        mp.inputs["Location"].default_value = (0, -0.004 / art, 0)
        m.link(uvn.outputs["UV"], mp.inputs["Vector"])
        return mp.outputs["Vector"]
    pm = paper_mat("receipt", R.ART / "kitchen-receipt.png", 0.5, coords)

    def curl(u, s, x, y, z):
        t = max(0.0, (s - 0.62) / 0.38)
        z += 0.0040 * math.sin(math.pi * min(1, t * 1.0)) ** 2 + 0.0055 * t ** 4 + 0.0012 * t * (abs(u) * 2) ** 2
        x += 0.018 * max(0.0, s - 0.22) ** 2
        if s > 0.9995:
            y += 0.0004 * ((int((u + 0.5) * 60) % 2) * 2 - 1)
        return x, y, z
    sheet, _ = strip("receipt", pts, 0.058, pm, across=60, skew=curl)
    rig = R.seat(parts, "printer", (px, py, 0), turn)
    sheet.matrix_world = rig.matrix_world.copy()
    lo, hi = F.bounds(parts)

    # Raspberry Pi Zero 2 W, USB side to the back
    bx, by, bt = 0.070, -0.020, 166.0
    pi, _ = R.board("raspberry-pi-zero-2w")
    pi.location, pi.rotation_euler = (bx, by, 0.0002), (0, 0, math.radians(bt))
    Rz = Matrix.Rotation(math.radians(bt), 4, "Z")
    zc = 0.00295
    black, white = F.plastic("usb-lead", "#141517", 0.5), F.plastic("power-lead", "#dcdcd8", 0.5)

    plugs = []

    def port(xmm, body):
        rg, end = micro_plug("plug", body)
        plugs.extend(rg.children)
        p = V(bx, by, 0) + Rz @ V(xmm / 1000, -0.01577, 0)
        out = (Rz @ V(0, -1, 0)).normalized()
        rg.location = (p.x, p.y, zc)
        rg.rotation_euler = (0, 0, math.atan2(out.y, out.x))
        return p + out * end, out
    a, o = port(8.95, "#17181a")   # USB: the data port, 41.4 mm along the board
    b, o2 = port(21.55, "#dcdcd8")  # PWR IN, 54 mm
    back = V(px, py, 0) + Matrix.Rotation(math.radians(turn), 4, "Z") @ V(0, 0.056, 0)
    usb = F.tube("usb", [(*(a - o * 0.004).xy, zc), (*(a + o * 0.012).xy, zc - 0.0004), (a.x + o.x * 0.05, a.y + o.y * 0.05 - 0.004, 0.0021), (0.050, 0.128, 0.0021), (0.020, 0.176, 0.0021),
                   (back.x + 0.035, back.y + 0.040, 0.010), (back.x + 0.018, back.y + 0.022, 0.030), (back.x + 0.018, back.y + 0.002, 0.030)], 0.0020, black)
    power = F.tube("power", [(*(b - o2 * 0.004).xy, zc), (*(b + o2 * 0.012).xy, zc - 0.0005), (b.x + o2.x * 0.035, b.y + o2.y * 0.035, 0.0018), (0.026, 0.104, 0.0018), (-0.004, 0.152, 0.0018),
                     (-0.05, 0.200, 0.0018), (-0.16, 0.215, 0.0018), (-0.40, 0.20, 0.0018)], 0.0016, white)
    R.subject([*parts, sheet, usb, power, *plugs])

    m = F.mug("mug", "#c6bba8")
    m.location, m.rotation_euler = (0.138, 0.120, 0), (0, 0, math.radians(-35))
    cloth("towel", (0.222, -0.040, 0), (0.17, 0.24), -24, linen("linen", "#d5c8b0", "#6f7f8d"), folds=4, lift=0.014)

    R.sky("comfy_cafe", 0.55, turn=120, tint="#fff0dc")
    R.lamp((-1.1, -0.1, 0.95), (0, 0, 0), (0.9, 1.1), 16, DAY)
    R.lamp((0.7, -1.0, 1.2), (0, 0, 0), (0.9, 0.9), 6, (1.0, 0.93, 0.85))
    F.softbox((-0.75, -0.30, 0.55), (px, py, 0.08), (2, 2), (0.22, 0.3), 3.0, DAY)
    F.softbox((0.10, 0.75, 0.95), (px, py, 0.11), (2, 1), (0.25, 0.4), 2.4, DAY)
    d = V(0.78, -0.30, -0.50)
    R.sun(d, 12.0, 1.0, WARM)
    F.gobo_window(-d.normalized(), 1.5, 0.46, 0.52, (2, 3), 0.034, centre=(-0.02, 0.045, 0.02))
    R.shoot((0.020, -0.440, 0.410), (0.003, -0.004, 0.022), 44, 9.0, focus=(-0.03, -0.045, 0.02), exposure=0.15)


SCENES = {"fridge-calendar": fridge_calendar, "old-echo-muse-speaker": old_echo, "morning-printer": morning_printer}
if __name__ == "__main__":
    R.main(SCENES)
