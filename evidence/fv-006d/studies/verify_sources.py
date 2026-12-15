"""Verify all pinned input files independently via read-only Git objects."""
from pathlib import Path
import sys, json, hashlib, subprocess
folder = Path(__file__).resolve().parent
root = Path(sys.argv[1])
repo = Path(sys.argv[2])
total = 0
sources = [json.loads((folder/'offline.json').read_bytes())]
for name in ('accounts','geometry'):
    sources += json.loads((folder/(name+'.json')).read_bytes())['sources']
for row in sources:
    name = row['repository'].split('/')[-1]
    path = repo if name=='Free-Vector' else root/('offline' if name=='OFFLINE-GAMES' else name)
    def read(*args):
        return subprocess.check_output(['git','-C',str(path),*args])
    head = row['commit']
    if read('rev-parse',head+'^{tree}').decode().strip()!=row['tree']:
        raise ValueError('Tree mismatch in '+name)
    for rel,expected in row['files'].items():
        data=read('show',head+':'+rel)
        blob=hashlib.sha1(('blob '+str(len(data))+'\0').encode()+data).hexdigest()
        if blob!=expected['blob'] or hashlib.sha256(data).hexdigest()!=expected['sha256']:
            raise ValueError(name+' '+rel)
        total+=1
    print(name,head,len(row['files']))
print('Verified paths',total)
