"""With Python 3, run 'python fetch_v1.py' from the extracted folder.
Downloads six Mini V1 body files including 05b. Add --filter if the kit
has no polarizer. Add --all for the three other holder sizes as well.
"""
from pathlib import Path
from urllib.request import urlopen
from hashlib import sha256
import json, sys

folder=Path(__file__).resolve().parent
for item in json.loads((folder/'cad.json').read_text(encoding='utf8'))['references']:
    if '--all' not in sys.argv:
        if item['selection']=='alternative':continue
        if item['selection']=='replacement' and '--filter' not in sys.argv:continue
    url=item['href']
    if not url.startswith('https://raw.githubusercontent.com/OpenScan-org/OpenScan-Design/97ad6fa477382877efcc01d277b37c3bbeb0dcef/files/Mini/V1/'):
        raise ValueError('Unexpected source')
    dest=folder/Path(item['file']).name
    data=dest.read_bytes() if dest.exists() else urlopen(url,timeout=40).read()
    if sha256(data).hexdigest()!=item['sha256']:raise ValueError('Check revision of '+dest.name)
    if not dest.exists():
        with dest.open('xb') as f:f.write(data)
    print('Verified',dest.name)
