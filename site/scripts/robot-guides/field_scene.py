"""Z-up millimeter display assemblies. Product shells are original measured-envelope
illustrations. Only the three print groups are fabrication geometry (see fixtures.py)."""
import sys, gzip, json, math, random
from pathlib import Path
from math import sin,cos,pi,radians
import numpy as np
from build123d import Pos, Rot, Box, Cylinder, Cone, Axis, fillet
from scene import add, pieces
from fixtures import fork,dock,gauge
out=Path(sys.argv[1])
def group(name,stage):
    global key,n
    key,n=name,stage
def part(label,s,c='cream',role='illustration'):
    add(label,s,c,key,n,role)
def box(label,p,d,c='cream',r=0):
    s=Box(*d)
    if r:s=fillet(s.edges().filter_by(Axis.Z),r)
    part(label,Pos(*p)*s,c)
def cyl(label,p,r,h,c='metal',angle=(0,0,0)):
    part(label,Pos(*p)*Rot(*angle)*Cylinder(r,h),c)
def mesh(label,v,t,c):
    pieces.append([label,c,key,n,'display',np.round(v,4).tolist(),t])
def arc(name,lo,hi,depth,c,a=138,b=340,y=0):
    v=[];f=[]
    for i,t in enumerate(np.linspace(radians(a),radians(b),121)):
        for r,j in [(lo,-1),(hi,-1),(hi,1),(lo,1)]:
            v.append([r*cos(t),y+j*depth/2,164+r*sin(t)])
        for j in range(4):
            if i:
                k=4*(i-1)+j;l=4*(i-1)+(j+1)%4
                f.extend([[k,k+4,l],[l,k+4,l+4]])
    z=len(v)-4
    mesh(name,v,f+[[0,1,2],[2,3,0],[z,z+2,z+1],[z,z+3,z+2]],c)
def tube(name,points,r,c):
    path=np.array(points,float);v=[];f=[]
    # Interpolating Catmull-Rom spline, parallel-transported cross sections.
    expanded=np.vstack([path[0],path,path[-1]])
    pts=[]
    for j in range(len(path)-1):
        a,b,d,e=expanded[j:j+4]
        for t in np.arange(8)/8:
            pts.append((2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*(b-d)+e-a)*t**3)/2)
    pts.append(path[-1])
    def norm(x):return x/np.linalg.norm(x)
    u=norm(np.array([.13,.78,.24]))
    for i,pt in enumerate(pts):
        axis=norm(pts[min(len(pts)-1,i+1)]-pts[max(0,i-1)])
        side=norm(np.cross(axis,u));u=np.cross(side,axis)
        for j in range(12):
            t=j*pi/6;v.append(pt+r*(cos(t)*u+sin(t)*side))
            if i:
                k=(i-1)*12+j;l=(i-1)*12+(j+1)%12
                f.extend([[k,l,k+12],[l,l+12,k+12]])
    mesh(name,v,f,c)
def save(slug):
    with gzip.open(out/(slug+'.mesh.gz'),'wt') as f:json.dump(pieces,f,separators=(',',':'))
    print(slug,len(pieces),sum(len(p[-1]) for p in pieces))
    pieces.clear()
def scanner():
    group('base',3)
    box('V1 base',(11,0,26),(104,68,52),'blue',4)
    for y in [-28,28]:arc('Guide cheek',100.5,111,10,'blue',246,308,y)
    for x in [-29,51]:
        for y in [-24,24]:cyl('Pad',(x,y,1),6,2,'rubber')
    group('rotor',3)
    arc('Camera carrier',92,99,60,'blue')
    for y in [-27,27]:arc('Track',90,100,5,'blue',138,340,y)
    for i in range(69):
        t=140+i*2.85
        part('Rack',Pos(88*cos(radians(t)),0,164+88*sin(radians(t)))*Rot(0,-t,0)*Box(5,9,2.4),'blue')
    box('Ring light mount',(91,0,162),(8,61,72),'blue',2)
    group('drive',4)
    box('13 Ncm turntable motor',(0,0,41),(42,42,24),'ink',3)
    box('40 Ncm rotor motor',(46,54,103),(42,40,42),'graphite',3)
    box('Motor bracket',(46,52,75),(43,6,86),'blue',2)
    box('Motor foot',(46,37,40),(43,29,12),'blue',2)
    cyl('Axle',(46,19,103),3,37,'metal',(90,0,0))
    cyl('Turntable coupling',(0,0,66),8,44,'graphite')
    cyl('Motor shaft',(0,0,85),2.5,15)
    cyl('Rotor drive',(46,0,103),12,10,'orange',(90,0,0))
    cyl('Drive hub',(46,-7,103),4,5,'metal',(90,0,0))
    for i in range(13):
        t=i*2*pi/13
        part('Pinion tooth',Pos(46+12*cos(t),0,103+12*sin(t))*Rot(0,-math.degrees(t),0)*Box(3,10,3),'orange')
    group('pi',5)
    box('Pi 4B',(12,-34,31),(85,3,56),'green',1)
    for x in [-16,2,19]:box('Port',(x,-39,12),(14,9,8),'metal')
    box('Shield',(9,-39,40),(76,3,32),'board')
    for x in [-10,25]:
        box('A4988',(x,-43,40),(20,3,15),'orange')
        for h in range(5):box('Sink',(x-5+h*2.5,-47,40),(1,5,9),'metal')
    group('optics',6)
    box('Ring PCB',(85,0,164),(3,60,62),'board')
    for t in np.arange(16)*pi/8:
        box('LED',(83,25*cos(t),164+25*sin(t)),(2,5,5),'sand')
    cyl('IMX519 barrel',(82,0,164),9,19,'ink',(0,90,0))
    cyl('Optical glass',(72,0,164),6,2,'lens',(0,90,0))
    tube('3P lead',[(96,0,157),(101,0,124),(89,22,102),(61,27,68),(47,23,49)],1.8,'graphite')
    group('case',7)
    box('Shield cover',(10,-49,33),(105,5,65),'blue',1)
    box('Back plate',(10,36,29),(103,5,58),'blue',1)
    for x in [-34,54]:
        for z in [8,56]:
            cyl('Bolt',(x,-52,z),3,2,'metal',(90,0,0))
            cyl('Socket',(x,-53.2,z),1.5,.5,'graphite',(90,0,0))
    for i in range(9):box('Vent',(-13+i*5,-51.7,45),(2,1,17),'ink')
    for i,(x,w) in enumerate([(-18,13),(2,15),(21,13)]):
        box('Port trim',(x,-52,14),(w+2,2,10),'metal')
        box('Socket',(x,-53,14),(w-1,2,7),'rubber')
    group('filter',8)
    part('Polarizer',Pos(78,0,164)*(Box(8,70,74)-Rot(0,90,0)*Cylinder(11,10)),'cream')
    cyl('Foil',(73,0,164),11,1,'graphite',(0,90,0))
    cyl('Lens window',(72,0,164),7,1,'lens',(0,90,0))
    for z in [135,193]:
        for y in [-27,27]:cyl('Light screw',(73,y,z),2,2,'metal',(0,90,0))
    group('platter',9)
    cyl('05b stem',(0,0,115),4,76,'blue')
    cyl('05b table',(0,0,154),15,3,'blue')
    group('gauge',2)
    part('print-gauge',Pos(0,0,155.5)*gauge(),'orange','print')
    save('3d-scanner')
def plant():
    group('pot',3)
    part('Planter',Pos(0,0,62.5)*(Cone(50,65,125)-Pos(0,0,4)*Cone(47,62,125)),'cream')
    part('Rim',Pos(0,0,121)*(Cylinder(67,9)-Cylinder(61,11)),'sand')
    cyl('Soil',(0,0,109),59,9,'soil')
    random.seed(83)
    for i in range(78):
        t=random.random()*6.28;r=random.uniform(18,56)
        cyl('Perlite',(r*cos(t),r*sin(t),113.7),random.uniform(.45,1.8),.65,'sand' if i%4==0 else 'bark')
    for i in range(10):
        t=i*2.4; h=170+i*7.3
        d=np.array([cos(t),sin(t),0]);s=np.array([-sin(t),cos(t),0])
        p=d*random.uniform(15,35)+[0,6,h]
        tube('Petiole',[(0,6,112),p*.5+[0,5,39],p],1.45,'moss')
        v=[];f=[]
        for j in range(17):
            u=j/16;w=sin(u*pi)**.75
            pt=p+d*48*u+[0,0,13*sin(pi*u)-14*u]
            for k in [-1,0,1]:v.append(pt+s*k*17*w+[0,0,-6*abs(k)*w])
            if j:
                for a in [j*3-3,j*3-2]:f.extend([[a,a+3,a+1],[a+1,a+3,a+4]])
        mesh('Leaf',v,f,['fern','green','moss'][i%3])
        tube('Vein',[p,p+d*24+[0,0,6],p+d*44+[0,0,-10]],.36,'lime')
    group('reservoir',3)
    part('Cup',Pos(-116,-7,40)*(Cylinder(38,80)-Pos(0,0,2)*Cylinder(35,80)),'glass')
    cyl('Supply',(-116,-7,32),34,60,'water')
    for z in range(10,76,10):box('Graduation',(-116,-45,z),(15 if z%20 else 22,1,1),'slate')
    group('tray',3)
    tray=lambda w,d,h,z,r:fillet((Pos(-45,0,z+h/2)*Box(w,d,h)).edges().filter_by(Axis.Z),r)
    part('Tray',tray(234,148,12,0,12)-tray(230,144,12,1,10),'graphite')
    group('fork',2)
    part('print-fork',Pos(-29,-26,117)*Rot(90,0,0)*fork(),'orange','print')
    group('dock',2)
    part('print-dock',Pos(116,-25,0)*dock(),'orange','print')
    group('probe',4)
    box('U101 electrode',(39,-21,98),(22,2,101),'board',.75)
    box('U101 body',(39,-21,192),(26,29,91),'cream',4)
    box('Pump',(39,-37,200),(24,8,54),'ink',3)
    cyl('Pump cap',(39,-42,193),10,5,'slate',(90,0,0))
    for x in [32,46]:cyl('Hose barb',(x,-22,240),3.4,9,'cream')
    box('Grove',(53,-23,170),(8,12,7),'cream')
    group('controller',5)
    box('CoreS3 Din base',(116,-25,13),(54,54,18),'slate',3)
    box('CoreS3 K128',(116,-25,28),(54,54,14),'cream',3)
    box('LCD bezel',(116,-25,35),(52,52,1),'rubber',2)
    box('Display',(116,-25,35.7),(44,35,.6),'lens')
    for j,col in enumerate(['cyan','cream','green']):box('Readout',(110-j*2,-14-6*j,36.1),(24-j*4,1.8,.28),col)
    box('Touch button',(116,-36,36.1),(35,7,.3),'green',1)
    box('Port B',(89,-25,17),(4,12,7),'ink')
    group('cable',6)
    tube('HY2.0',[(56,-23,170),(78,-24,162),(89,-24,96),(80,-24,32),(87,-25,17)],2.4,'rubber')
    group('hoses',7)
    tube('IN',[(46,-22,244),(43,-22,266),(-64,-14,267),(-108,-9,173),(-115,-7,12)],3.2,'cyan')
    tube('OUT',[(32,-22,244),(12,-42,259),(-29,-33,214),(-29,-33,140)],3.2,'slate')
    for z in [144,165]:box('Tie',(-29,-32,z),(17,10,2.5),'ink',3)
    save('plant-caretaker')
scanner()
plant()
