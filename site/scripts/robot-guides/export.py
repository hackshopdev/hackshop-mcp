"""Export the two reviewed offline prototypes into independently loadable web assets.

Run from the repo root after npm ci in root and site. The first argument is the
directory containing the approved guides and their sibling lab assets.
"""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile, ZIP_DEFLATED

here = Path(__file__).resolve().parent
site = here.parents[1]
assets = site / 'public/robot-guides'
inputs = Path(sys.argv[1]).resolve()
assets.mkdir(exist_ok=True)
text = (here/'viewer.html').read_text()
kit_name = 'kit.zip'

def export(name):
    slug=name.lower()
    path=assets/slug
    path.mkdir(exist_ok=True)
    html=(inputs/'guides'/(name+'.html')).read_text()
    book=json.loads(html.split('<script id="book" type="application/json">')[1].split('</script>',1)[0])
    project=inputs/book['project']
    kit=project/'kit'
    arm = slug=='twin-arm-table'
    def save(file, data):
        assert Path(file).name==file
        (path/file).write_bytes(base64.b64decode(data, validate=True))
        return file
    def photo(file,src,width):
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',src,'-vf',f'scale={width}:-2','-frames:v','1','-q:v','2',path/file],check=True)
    # Keep the HTML and the indexed article small. Scene and physics data load only on demand.
    for key in ('model','bench','layout','cad','reference','lab'):
        if key in book:
            book[key]=save(key+'.bin',book[key])
    receipt=json.loads((inputs/'guides'/(name+'-cad.json')).read_text())
    assert hashlib.sha256(gzip.decompress((path/'reference.bin').read_bytes())).hexdigest()==receipt['sha256']
    del book['hero']
    photo('poster.jpg',project/'Studio.png',1440)
    for key,src in book['stills'].items():
        book['stills'][key]=save(key+'.jpg',src)
    for key,svg in book['sheets'].items():
        (path/(key+'.svg')).write_text(svg)
    save('guide.pdf',book.pop('pdf'))
    aliases={name+'-template.pdf':'template.pdf',name+'-checklist.csv':'checklist.csv'}
    for key,src in book.pop('files').items():
        save(aliases.get(key,key),src)
    book['aliases']=aliases
    # Preserve the license texts in both the online distribution and each downloaded archive.
    notices = [
        'Hackshop digital prototype. No physical test or manufacturer endorsement.',
        (kit/'CREDITS.txt').read_text() if arm else
        'Create 3 reference geometry © 2021–22 iRobot Corporation. All Rights Reserved.\n'
        'https://github.com/iRobotEducation/create3_docs/blob/main/docs/hw/data/iRobot_Create_3_Public_Model.step\n'
        'Hackshop added the cradle, phone envelope, placements and display meshes.\n'+(here/'iRobot-LICENSE.txt').read_text(),
    ]
    if arm:
        notices.append('SO101 Assembly v4 and jaw parts from TheRobotStudio/SO-ARM100 at revision 141aea7bcac2744d92998e30268c413202a56f96. Hackshop added a second instance, bench, blocks, pads and viewer meshes.')
    for p in sorted(kit.iterdir()):
        if 'license' in p.name.lower():
            notices.append(p.name+'\n'+p.read_text())
    credits='\n\n'.join(notices)
    (path/'notices.txt').write_text(credits)
    with ZipFile(inputs/'guides'/(name+'.zip')) as src, ZipFile(path/kit_name,'w',compression=ZIP_DEFLATED,compresslevel=5) as dest:
        for n in src.namelist():
            if n.endswith(('.html','.mp4')): continue
            dest.writestr(n,src.read(n))
        dest.writestr('NOTICES.txt',credits)
        dest.writestr('START-HERE.txt', f'Open {name}.pdf first. Unzip Engineering-files.zip for the editable Blender scene and engineering sources. The interactive model and simulation run at https://www.hackshop.dev/guides/{slug}.\nDigital prototype only. Check the actual hardware before printing.\n')
    # The article and the viewer consume the same step records.
    article = {k:v for k,v in book.items() if k in ('number','parts','steps','tools','intro','note','sources','limits','match','results','scope')}
    (site/'lib/robot-guides'/(slug+'.json')).write_text(json.dumps(article,ensure_ascii=False,indent=2)+'\n')
    doc=text.replace('__TITLE__', book['title']).replace('__BOOK__',json.dumps(book,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'))
    (path/'viewer.html').write_text(doc)
    proof=json.loads((project/'proof.json').read_text())
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',project/proof['demo_video']['href'],'-map_metadata','-1','-c:v','libx264','-threads','4','-preset','fast','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart','-c:a','aac',path/'demo.mp4'],check=True)
    print(slug,'ready',flush=True)

for project in ['Twin-arm-table','Camera-rover']:
    export(project)
subprocess.run([site.parent/'node_modules/.bin/esbuild',here/'player.js','--bundle','--minify','--legal-comments=inline','--outfile='+str(assets/'player.js')],check=True)
