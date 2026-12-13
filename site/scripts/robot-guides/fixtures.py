"""Hackshop accessories in millimeters. Run with build123d 0.13 and print_parts.py."""
from build123d import *
from print_parts import slab,export,bottom
from pathlib import Path
import sys

def gauge():
    # 28.85 mm diagonal fits the 30 mm V1 holder. Two perpendicular witness faces.
    return (slab(24,16,4) + Pos(-6,0,4)*slab(8,12,18)
            +Pos(5,2,4)*Cylinder(4,10,align=bottom)
            +Pos(6,-4,4)*slab(7,3,4))

def fork():
    outline=Polygon((-12,59),(12,59),(12,-35),(2,-59),(-2,-59),(-12,-35))
    stake=extrude(make_face(outline),amount=4)
    for y in (27,48):
        for x in (-7,7):
            stake -= Pos(x,y,-1)*slab(4,6,6)
    return stake

def dock():
    # Two open sides clear the cable exits even if the base orientation changes.
    rim=slab(62,62,9,4)-slab(56,56,10)
    return slab(76,70,4,6)+(rim-slab(65,38,10)-slab(38,65,10))

if __name__=='__main__':
    out=Path(sys.argv[1]) if len(sys.argv)>1 else Path.cwd()
    for make in [gauge,fork,dock]:
        export(out,make.__name__,make())
