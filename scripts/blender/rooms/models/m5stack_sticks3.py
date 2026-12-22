"""M5Stack StickS3 (K150): what M5Stack's StickS3.stl leaves out. The case comes from that file, in photoreal_scenes.py.

Connectors, 2 x 8 header, infrared parts, fixings and labels, placed from M5Stack's size drawing and measured on their
product photos (09 to 12: straight-on views of the ends and sides). Metres, screen facing -Y, top +Z, centred on x = 0.
"""

import math

import bpy
import film_lib as F
from mathutils import Matrix


def ports(front):
    """What the maker's CAD of the case leaves empty: USB-C socket and white HY2.0-4P connector, placed from M5Stack's
    size drawing (USB-C 2.3 to 5.6 mm, HY2.0 7.0 to 11.7 mm behind the front face, both centred). Device coordinates."""
    steel, black = F.metal("s3-usb", "#c9cbcd", 0.22), F.plastic("s3-tongue", "#0c0c0d", 0.45)
    white, tin = F.plastic("s3-hy", "#ece9e2", 0.38, sss=0.05), F.metal("s3-pin", "#c9c6bd", 0.25)
    y = front + 0.00395
    shell = F.slab("s3-usb", F.rounded_outline(0.00894, 0.00326, 0.00162, 14), 0.0066, steel, 0.00012)
    hollow = F.slab("s3-cut", F.rounded_outline(0.00834, 0.00266, 0.00132, 14), 0.0060, steel, 0)
    hollow.location.z = -0.0005
    F.boolean(shell, hollow)
    shell.location = (0, y, 0.0002)
    back = F.slab("s3-usb-floor", F.rounded_outline(0.00834, 0.00266, 0.00132, 14), 0.0004, black)
    back.location = (0, y, 0.0056)
    tongue = F.rbox("s3-tongue", (0.0067, 0.0007, 0.0050), (0, y, 0.0033), black, 0.0001)
    y = front + 0.00935
    body = F.rbox("s3-hy", (0.0109, 0.0047, 0.0078), (0, y, 0.0043), white, 0.00015)
    for size, loc in (((0.0087, 0.0033, 0.0066), (0, y, 0.0031)), ((0.0058, 0.0030, 0.0052), (0, y + 0.0020, 0.0024))):
        F.boolean(body, F.rbox("s3-cut", size, loc, white, 0))
    pins = [F.rbox("s3-pin", (0.0005, 0.0005, 0.0050), (-0.003 + 0.002 * i, y, 0.0040), tin, 0.0001) for i in range(4)]
    for o in [o for o in bpy.data.objects if o.name.startswith("s3-cut")]:
        o.hide_render = True
    return [shell, back, tongue, body] + pins


def _label(name, png, w, h, place):
    m = F.Mat(name)
    m.to(m.image(png), "Base Color").set(Roughness=0.38)
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for lp, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp.uv = c
    me.materials.append(m.mat)
    o = F.link(bpy.data.objects.new(name, me))
    o.matrix_world = place
    return o


def header(front, top):
    """The black 2 x 8 socket (2.54 mm pitch) in the top edge, with the infrared LED and receiver in front of it."""
    black, dark = F.plastic("s3-header", "#111214", 0.42), F.plastic("s3-hole", "#020202", 0.8)
    body = F.rbox("s3-header", (0.0211, 0.0050, 0.0085), (0, front + 0.01135, top - 0.0042), black, 0.0001)
    out = [body]
    for row in (0.0101, 0.0126):
        for k in range(8):
            x = 0.00254 * (k - 3.5)
            out.append(F.rbox("s3-hole", (0.0017, 0.0017, 0.0001), (x, front + row, top - 0.00001), dark, 0))
    clear = F.plastic("s3-ir-led", "#9aa0a3", 0.12, coat=1.0)
    out.append(F.rbox("s3-ir-board", (0.0033, 0.0020, 0.0010), (0.0065, front + 0.0079, top - 0.0016), dark, 0))
    out.append(F.lathe("s3-ir-led", [(0.00055, 0), (0.00055, 0.0002), (0.0004, 0.00045), (0, 0.00055)], clear, seg=32,
                       loc=(0.0065, front + 0.0079, top - 0.0011)))
    out.append(F.rbox("s3-ir-rx", (0.0033, 0.0021, 0.0012), (-0.0063, front + 0.0079, top - 0.0009), black, 0.0001))
    return out


def fixings(back):
    """At the foot of the back: two brass inserts, and two socket-head screws in the wells below them."""
    brass, steel = F.metal("s3-brass", "#c79a4a", 0.26), F.metal("s3-screw", "#8f9194", 0.32)
    dark, out = F.plastic("s3-hole", "#020202", 0.8), []
    face = Matrix.Rotation(math.radians(-90), 4, "X")  # +Z -> +Y
    for x in (-0.0090, 0.0090):
        ring = F.lathe("s3-insert", [(0.00095, -0.002), (0.00095, 0), (0.0015, 0), (0.00155, -0.0001), (0.00155, -0.002)], brass, seg=48)
        ring.matrix_world = Matrix.Translation((x, back + 0.00002, 0.0084)) @ face
        well = F.disc("s3-hole", 0.00095, dark, 32)
        well.matrix_world = Matrix.Translation((x, back - 0.0016, 0.0084)) @ face
        head = F.lathe("s3-screw", [(0.0018, 0), (0.0018, 0.0015), (0.00165, 0.0017), (0.00095, 0.0017)], steel, seg=48, sharp=50)
        hexa = F.lathe("s3-hex", [(0.00095, 0.0017), (0.00095, 0.0006), (0, 0.0006)], dark, seg=6, sharp=10)
        for o in (head, hexa):  # the well's floor is 4 mm in from the back face
            o.matrix_world = Matrix.Translation((x, back - 0.0040, 0.0030)) @ face
        out += [ring, well, head, hexa]
    return out


def fittings(box, art):
    """Everything above for a case whose bounds are box = (low corner, high corner); art holds the two label PNGs."""
    lo, hi = box
    front, foot = hi.y - 0.0140, lo.z  # the shells are 14.0 mm deep; the blue key stands proud of the front
    objs = ports(front)
    for o in objs:
        o.location.z += foot
    objs += header(front, hi.z)
    fixed = fixings(hi.y)
    for o in fixed:
        o.matrix_world = Matrix.Translation((0, 0, foot)) @ o.matrix_world
    objs += fixed
    # side label on the viewer's left, reading down the case; its foot 12 mm up, 1 mm behind the front face
    side = Matrix(((0, 0, -1, lo.x - 0.00003), (0, -1, 0, front + 0.0038), (-1, 0, 0, foot + 0.0120 + 0.0121), (0, 0, 0, 1)))
    objs.append(_label("s3-label-side", art / "sticks3-side.png", 0.0242, 0.0058, side))
    rear = Matrix(((-1, 0, 0, 0), (0, 0, 1, hi.y + 0.00003), (0, 1, 0, hi.z - 0.0002 - 0.01945), (0, 0, 0, 1)))
    objs.append(_label("s3-label-back", art / "sticks3-back.png", 0.0207, 0.0389, rear))
    bpy.context.view_layer.update()
    return objs
