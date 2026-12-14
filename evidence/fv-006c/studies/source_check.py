"""Check immutable source records from existing clones, without modifying donor files."""
from pathlib import Path
import json, hashlib, subprocess, argparse
here=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument("clones",type=Path,help="parent of repository directories")
parser.add_argument("free_vector",type=Path)
args=parser.parse_args()
sources=[json.loads((here/'offline.json').read_bytes()),*json.loads((here/'refs.json').read_bytes())['sources']]
seen=set()
for source in sources:
    name=source['repository'].split('/')[1]
    path=args.free_vector if name=='Free-Vector' else args.clones/name
    if name=='OFFLINE-GAMES' and not path.exists():path=args.clones/'offline'
    git=lambda *args:subprocess.check_output(['git','-C',str(path),*args])
    head=source['commit']
    assert git('rev-parse',head+'^{tree}').decode().strip()==source['tree']
    for entry in source['files']:
        key=(name,head,entry['path'])
        assert key not in seen
        seen.add(key)
        blob=git('rev-parse',head+':'+entry['path']).decode().strip()
        raw=git('cat-file','blob',blob)
        assert entry['blob']==blob==hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
        assert hashlib.sha256(raw).hexdigest()==entry['sha256'],key
    print(source['repository'],head,len(source['files']))
print('Verified unique paths',len(seen))
