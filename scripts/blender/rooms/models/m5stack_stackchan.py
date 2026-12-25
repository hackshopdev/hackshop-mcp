"""M5Stack StackChan (K151): M5Stack's own body, servo frame and base STLs with a CoreS3 for the head.

M5Stack publish the shells one by one; the offsets seat them as in their Model_Size drawing: 54 wide, 61.5 deep, 70.5 tall,
glass 1.35 mm in front of the foot. The body's mating face is 0.7 mm behind the tongue that enters the head. Light bars,
stickers and ports are placed from the same drawing, their colours read off K151_stack_chan_main_pictures_03 to _11.
The open back shows a board, a servo, the battery holder and its cell: M5Stack publish no files for those, so they are
plain shapes at the drawing's positions. Metres; stands on z = 0, screen facing -Y.
"""

import math

import bpy
import film_lib as F
from mathutils import Matrix

from . import desk_common as C
from . import m5stack_cores3

HEAD_Z = 0.0435  # middle of the glass above the table
SEAM = 0.0155  # head and body meet this far behind the glass


def _stl(path, mat, name, shift):
    before = set(bpy.data.objects)
    bpy.ops.wm.stl_import(filepath=str(path))
    o = next(x for x in bpy.data.objects if x not in before)
    C.weld(o, 0.001)
    o.data.transform(Matrix.Scale(0.001, 4) @ Matrix.Translation(shift))
    o.matrix_world = Matrix.Identity(4)
    return C.dress(o, mat, name, 28, 0.00012)


def _sticker(path, side):
    """Name sticker in its recess on one cheek (side -1 is the viewer's left), 5.5 x 40.3 mm."""
    w, h = 0.0055, 0.0403
    m = F.Mat("sc-sticker")
    m.to(m.image(path, "sRGB", ext="EXTEND"), "Base Color").set(Roughness=0.4)
    pts = F.rounded_outline(w, h, 0.0009, 6)
    me = bpy.data.meshes.new("sc-sticker")
    me.from_pydata([(x, 0, z) for x, z in pts], [], [tuple(range(len(pts)))])
    uv = me.uv_layers.new(name="UVMap")
    for lp in me.loops:
        x, z = pts[lp.vertex_index]
        # the art reads upwards; on the viewer's left it is stuck on the other way up
        uv.data[lp.index].uv = (0.5 + side * x / w, 0.5 + side * z / h)
    me.materials.append(m.mat)
    o = F.link(bpy.data.objects.new("sc-sticker", me))
    turn = Matrix(((0, -side, 0), (side, 0, 0), (0, 0, 1))).to_4x4()  # -Y -> the cheek
    o.matrix_world = Matrix.Translation((side * 0.02697, SEAM + 0.00395, HEAD_Z - 0.0001)) @ turn
    return o


def _light_bar(side, mat):
    """Diffuser behind the slot on the body's rounded upper edge (radius 5 mm)."""
    n, y0, y1 = 8, SEAM + 0.0036, SEAM + 0.0342
    ring = []
    for r, order in ((0.00492, range(n + 1)), (0.0036, range(n, -1, -1))):
        for k in order:
            a = math.radians(24 + 42 * k / n)
            ring.append((side * (0.022 + r * math.sin(a)), HEAD_Z + 0.022 + r * math.cos(a)))
    k = len(ring)
    faces = [(j, (j + 1) % k, (j + 1) % k + k, j + k) for j in range(k)] + [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))]
    import bmesh
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for y in (y0, y1) for x, z in ring]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return F.mesh_obj("sc-light-bar", bm, mat, smooth=True, sharp=30)


def build(cache, screen, labels, glow=4.5):
    """labels: folder with stackchan-ce.png and stackchan-side.png. Returns the meshes."""
    d = cache / "cad/m5stack-stackchan"
    white = F.plastic("sc-white", "#d3d4d5", 0.5, grain=5200.0, grain_depth=0.000012)
    grey = F.plastic("sc-grey", "#5b5c5e", 0.55, grain=5200.0, grain_depth=0.000012)
    dark = F.plastic("sc-dark", "#101113", 0.55)
    head = m5stack_cores3.shell(cache, screen, labels, glow, colour="#d3d4d5", base=False, port_a="#5e1512", port_c="#128da0", approval="stackchan-ce")
    for o in head:
        o.matrix_world = Matrix.Translation((0, 0, HEAD_Z)) @ o.matrix_world
    parts = [
        _stl(d / "StackChan-Base.stl", grey, "sc-base", (-106.73, 352.55 + 1.35, 32.6)),
        _stl(d / "StackChan-ServoBody.stl", white, "sc-servo", (-229.73, 343.56 + 10.3, 33.9)),
        _stl(d / "StackChan-MainBody.stl", white, "sc-body", (-475.73, 351.3 + 1000 * SEAM, 34.2)),
        *head,
    ]
    bar = F.plastic("sc-bar", "#7db3c1", 0.35, grain_depth=0.0)
    for side in (-1, 1):
        parts += [_sticker(labels / "stackchan-side.png", side), _light_bar(side, bar)]

    def box(name, x0, x1, y0, y1, z0, z1, mat, bevel=0.0004):  # millimetres, z from the middle of the glass
        o = F.rbox(name, tuple(abs(b - a) / 1000 for a, b in ((x0, x1), (y0, y1), (z0, z1))),
                   ((x0 + x1) / 2000, (y0 + y1) / 2000, HEAD_Z + (z0 + z1) / 2000), mat, bevel)
        parts.append(o)
        return o
    # inside: board, tilt servo, battery holder with the blue cell showing below it, status light, USB-C in the foot
    board = F.plastic("sc-board", "#0c1f22", 0.45)
    box("sc-board", -23.5, 23.5, 17.4, 18.6, -23.0, 23.0, board, 0.0)
    box("sc-tab", 26.0, 26.9, 14.5, 15.5, -18.9, -11.2, dark, 0.0)
    box("sc-tilt-servo", -19.2, -11.4, 33.0, 47.0, -5.4, 5.6, dark)
    box("sc-battery-holder", -17.0, 17.0, 24.0, 52.6, -24.6, -6.6, grey, 0.0008)
    box("sc-battery-holder", -6.4, 6.4, 24.0, 52.6, -7.0, -5.2, grey, 0.0004)
    box("sc-cell", -7.0, 7.0, 50.0, 52.8, -25.2, -23.2, F.plastic("sc-cell", "#1a86d0", 0.4), 0.0002)
    box("sc-status", -1.0, 1.0, 53.0, 55.2, -30.0, -26.6, F.plastic("sc-status", "#c23a1c", 0.3), 0.0002)
    steel = F.metal("sc-usb", "#8b8c8f", 0.32)
    usb = C.upright_slab("sc-usb", 0.0090, 0.0032, 0.00159, 0.006, steel, 0.0001)
    F.boolean(usb, C.upright_slab("cut", 0.0083, 0.0025, 0.00124, 0.02, dark, 0, -0.01))
    tongue = F.rbox("sc-usb-tongue", (0.0066, 0.0045, 0.0007), (0, 0.0033, 0), dark, bevel=0.0001)
    for o in (usb, tongue):
        o.matrix_world = Matrix.Translation((0, 0.0571, 0.0076)) @ Matrix.Rotation(math.pi, 4, "Z") @ o.matrix_basis
        parts.append(o)
    bpy.context.view_layer.update()
    return parts
