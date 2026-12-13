"""Generate portable geometry-only 3MFs and verify each on an isolated PrusaSlicer bed.
Usage: python3 slice.py /path/to/PrusaSlicer. No machine-specific G-code is published.
"""
from collections import Counter
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED
import json, re, hashlib, struct, subprocess, sys
ROOT = Path(__file__).resolve().parents[2]/'public/robot-guides'
FIELD_SETTINGS = {
    '3d-scanner': [('gauge',1,'PLA',.2,3,20)],
    'plant-caretaker': [('fork',1,'PETG',.2,4,25),('dock',1,'PETG',.2,4,25)]
}
SETTINGS = {
    'voice-assistant': [('plinth',1,'PLA',.2,4,20)],
    'tracking-camera': [('tower',1,'PLA',.2,3,15),('target',1,'PLA',.2,3,12)],
    'camera-rover': [('cradle',1,'PLA',.2,4,100)],
    'twin-arm-table': [('fixed',2,'TPU',.15,3,100),('moving',2,'TPU',.15,3,100),('block',2,'PLA',.2,3,37)]
}


def convert(p):
    data = p.with_suffix('.stl').read_bytes()
    assert len(data) == 84 + 50*struct.unpack_from('<I',data,80)[0]
    ids, faces, edges = {}, [], Counter()
    for t in struct.iter_unpack('<12fH',data[84:]):
        a,b,c = [ids.setdefault(t[i:i+3], len(ids)) for i in (3,6,9)]
        assert len({a,b,c})==3
        faces.append(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>')
        edges.update([(a,b),(b,c),(c,a)])
    assert all(n==1 and edges[b,a]==1 for (a,b),n in edges.items()),p
    verts = ''.join(f'<vertex x="{x:.9g}" y="{y:.9g}" z="{z:.9g}"/>' for x,y,z in ids)
    model = f'<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model" name="{p.name}"><mesh><vertices>{verts}</vertices><triangles>{"".join(faces)}</triangles></mesh></object></resources><build><item objectid="1" transform="1 0 0 0 1 0 0 0 1 100 100 0"/></build></model>'
    with ZipFile(p.with_suffix('.3mf'),'w',ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr('3D/3dmodel.model',model)
    assert min(z for x,y,z in ids)==0
    return [round(max(row)-min(row),3) for row in zip(*ids)],len(faces)


def slice_part(exe,folder,name,qty,material,layer,walls,infill):
    p=folder/name
    bounds,triangles=convert(p)
    with TemporaryDirectory() as d:
        dest=Path(d)/'sample.gcode'
        cli=['--datadir',d,'--nozzle-diameter','0.4','--layer-height',str(layer),'--first-layer-height',str(layer),'--perimeters',str(walls),'--fill-pattern','rectilinear','--fill-density',f'{infill}%','--no-support-material','--skirts','0','--filament-diameter','1.75','--filament-density','1.24' if material=='PLA' else '1.27' if material=='PETG' else '1.2','--bed-shape','0x0,256x0,256x256,0x256']
        args=[exe,*cli,'--export-gcode','--output',str(dest),str(p.with_suffix('.3mf'))]
        r=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
        assert not r.returncode and dest.exists(),r.stdout[-900:]
        gc=dest.read_text()
        layers=gc.count(';LAYER_CHANGE')
        assert layers==round(bounds[2]/layer),(bounds,layers)
        assert re.search(r'^G1 .* E[0-9]',gc,re.M)
        mass=float(re.search(r'filament used \[g\] = ([.0-9]+)',gc)[1])
        entry=dict(id=name,quantity=qty,material=material,layer=layer,walls=walls,infill=infill,bounds=bounds,triangles=triangles,layers=layers,grams=mass,
                   sha256={ext:hashlib.sha256(p.with_suffix('.'+ext).read_bytes()).hexdigest() for ext in ('stl','3mf','step')})
        print(folder.name,name,bounds,layers,mass,flush=True)
        return entry


if __name__=='__main__':
    exe=sys.argv[1]
    version=subprocess.check_output([exe,'--help'],text=True).splitlines()[0]
    for project,parts in (FIELD_SETTINGS if 'field' in sys.argv else SETTINGS).items():
        folder=ROOT/project
        report={'project':project,'slicer':version,'units':'mm','nozzle':0.4,'support':False,'fillPattern':'rectilinear','firstLayer':'same as layer','filamentDiameter':1.75,'assumedDensity':{'PLA':1.24,'PETG':1.27} if project in FIELD_SETTINGS else {'PLA':1.24,'TPU':1.2},'physicalTest':False,
                'parts':[slice_part(exe,folder,*part) for part in parts]}
        (folder/'print.json').write_text(json.dumps(report,indent=2)+'\n')
