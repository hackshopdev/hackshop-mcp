"""M5Stack CoreS3 (K128) with its DIN base, as sold: M5Stack's own STL for both shells, everything else measured on their photos.

M5Stack's CoreS3.stl holds an exploded copy of the two shells; here they are put together (54 x 54 x 31.5 mm, as in their drawing).
Orientation from M5Stack's product photos: the camera, light sensor and microphones sit below the screen, on the same side as
the microSD slot and the reset button; power button, USB-C and the red port are on the viewer's left. The 40.8 x 30.6 mm
picture is centred on the glass (homography on K128-V1B_CoreS3_main_pictures_02: within 0.6 mm).
"""

import math

import bpy
import film_lib as F
from mathutils import Matrix

from . import desk_common as C


def _port(name, colour, w, h, d):
    """Four-pin 2 mm socket, opening towards -Y at y = 0, centred; metres."""
    m = F.plastic(name, colour, 0.42)
    pin = F.metal(name + "-pin", "#d8d6cf", 0.25)
    b = F.rbox(name, (w, d, h), (0, d / 2, 0), m, bevel=0.00012, seg=2)
    F.boolean(b, F.rbox("cut", (w - 0.0016, 0.012, h - 0.0016), (0, 0.0005, 0), m, bevel=0))
    F.boolean(b, F.rbox("cut", (w * 0.62, 0.012, 0.002), (0, 0.0005, -h / 2), m, bevel=0))
    return [b] + [F.rbox(name + "-pin", (0.0005, 0.0045, 0.0005), (0.002 * (k - 1.5), d - 0.0045, 0), pin, bevel=0.0001) for k in range(4)]


def shell(cache, screen, labels, glow=1.5, colour="#55565a", base=True, port_a="#9c1f26", port_c="#1d8fc9", approval="cores3-ce"):
    """The loose parts, glass facing -Y at y = 0, middle of the glass at the origin. Without the DIN base this is StackChan's head."""
    before = set(bpy.data.objects)
    bpy.ops.wm.stl_import(filepath=str(cache / "cad/m5stack-cores3/CoreS3.stl"))
    o = next(x for x in bpy.data.objects if x not in before)
    C.weld(o, 0.001)
    bpy.context.view_layer.objects.active = o
    with bpy.context.temp_override(active_object=o, object=o, selected_objects=[o], selected_editable_objects=[o]):
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.separate(type="LOOSE")
        bpy.ops.object.mode_set(mode="OBJECT")
    grey = F.plastic("cores3-shell", colour, 0.52, grain=5200.0, grain_depth=0.000012)
    parts = []
    for x in [x for x in bpy.data.objects if x not in before]:
        lx = min(v.co.x for v in x.data.vertices)
        shift = {221: (-248.4, 17.9, 0.0), 127: (-154.5, 15.6, 0.6) if base else None}.get(int(lx))
        if shift is None:
            bpy.data.objects.remove(x, do_unlink=True)
            continue
        # STL: screen +Y at 11.2, up -Z  ->  ours: screen -Y at 0, up +Z
        m = Matrix.Scale(0.001, 4) @ Matrix(((1, 0, 0), (0, -1, 0), (0, 0, -1))).to_4x4() @ Matrix.Translation((shift[0], shift[1] - 11.2, shift[2]))
        x.data.transform(m)
        x.matrix_world = Matrix.Identity(4)
        parts.append(C.dress(x, grey, "cores3-shell", 28, 0.00012))
    g = C.glass("cores3-glass", 0.05, 0.12)
    parts.append(C.upright_slab("cores3-glass", 0.0511, 0.0511, 0.0032, 0.0011, g, 0.00022, 0.0004))
    parts.append(C.panel("cores3-screen", 0.0408, 0.0306, C.lit("cores3-screen", screen, glow, 0.05, 0.12), 0, 0.00036, 0))

    def dot(name, r, x, z, mat, y=0.00034):
        d = F.disc(name, r, mat, 64)
        d.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(90), 4, "X"))
        parts.append(d)
    copper = F.plastic("cores3-ring", "#a8623f", 0.35)
    clear = F.plastic("cores3-lens", "#5d7683", 0.12, coat=1.0)
    hole = F.plastic("cores3-hole", "#030303", 0.7)
    dot("cores3-ring", 0.00170, 0, -0.02145, copper)
    dot("cores3-ring-in", 0.00140, 0, -0.02145, hole, 0.00032)
    dot("cores3-lens", 0.00115, 0, -0.02145, clear, 0.00030)
    for x in (0.00646, 0.00891):
        dot("cores3-light", 0.00042, x, -0.02145, clear)
    for x in (-0.0141, 0.0141):
        dot("cores3-mic", 0.00052, x, -0.0204, hole)
    # viewer's left: USB-C and the red I2C port
    steel = F.metal("cores3-usb", "#77787b", 0.34)
    dark = F.plastic("cores3-dark", "#0b0b0c", 0.5)
    usb = C.upright_slab("cores3-usb", 0.0090, 0.0032, 0.00159, 0.006, steel, 0.0001)
    F.boolean(usb, C.upright_slab("cut", 0.0083, 0.0025, 0.00124, 0.02, dark, 0, -0.01))
    tongue = F.rbox("cores3-tongue", (0.0066, 0.0045, 0.0007), (0, 0.0033, 0), dark, bevel=0.0001)
    back = F.rbox("cores3-usb-back", (0.0082, 0.0004, 0.0024), (0, 0.0055, 0), dark, bevel=0)
    left = Matrix(((0, 1, 0), (-1, 0, 0), (0, 0, 1))).to_4x4()  # -Y -> -X
    lay = Matrix.Rotation(math.radians(90), 4, "Y")
    for p in (usb, tongue, back):
        p.matrix_world = Matrix.Translation((-0.0268, 0.0082, 0.0)) @ left @ lay @ p.matrix_basis
        parts.append(p)
    for p in _port("cores3-port-a", port_a, 0.0101, 0.0052, 0.006):
        p.matrix_world = Matrix.Translation((-0.02695, 0.0092, -0.0140)) @ left @ lay @ p.matrix_basis
        parts.append(p)
    # the edge above the screen: approval label, port B and port C in the base
    up = Matrix(((-1, 0, 0), (0, 0, -1), (0, -1, 0))).to_4x4()  # faces +Z, its own up towards the screen
    for colour, name, x in ((port_c, "cores3-port-c", 0.0110), ("#17171a", "cores3-port-b", -0.0110)):
        for p in _port(name, colour, 0.0100, 0.0049, 0.007):
            p.matrix_world = Matrix.Translation((x, 0.0181, 0.02695)) @ up @ p.matrix_basis
            parts.append(p)

    def label(name, w, h, x, y):
        m = F.Mat(name)
        m.to(m.image(labels / f"{name}.png"), "Base Color").set(Roughness=0.35)
        p = C.panel(name, w, h, m)
        p.matrix_world = Matrix.Translation((x, y, 0.02702)) @ up
        parts.append(p)
    label(approval, 0.0158, 0.0121, -0.0081, 0.00795)
    if base:
        label("cores3-port-c", 0.0100, 0.0039, 0.0110, 0.0225)
        label("cores3-port-b", 0.0100, 0.0039, -0.0110, 0.0225)
    return parts


def build(cache, screen, labels, glow=1.5):
    """labels: folder with cores3-ce.png, cores3-port-b.png, cores3-port-c.png."""
    parts = shell(cache, screen, labels, glow)
    r = C.rig(parts, "cores3")
    r.location.z = 0.027
    return r, parts
