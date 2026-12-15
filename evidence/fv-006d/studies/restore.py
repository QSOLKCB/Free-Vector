"""Read-only FV-006C flight preflight. Run from a clean Capital Fleet tree with PYTHONPATH=scripts."""
from smoke_network import Pilot
from smoke_ascension import start, extract, restore
from playwright.sync_api import sync_playwright
from types import SimpleNamespace
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import sys,json
out=Path(sys.argv[2])
out.mkdir(exist_ok=True)
a=SimpleNamespace(hardware=False, quality='retro', chromium=Path(sys.argv[1]), out=out)
r=dict(status='FAIL',offline=True,quality='retro',viewport=dict(width=1280,height=720),errors=[], unexpectedRequests=[], screenshots={}, journals={}, legs={}, milestones={}, focused=[], reconnectChecks=[], heldArrivals=[],requestedHardware=False,scope="Synthetic standard gamepad, FV-006C return to surface and restoration only")
src=Path('evidence/fv-006c/voyages/fighter.json').read_bytes()
r['source']=sha256(src).hexdigest()
try:
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        path=Path(folder)/'index.html'
        r['zipSha256']=extract(Path('dist/Free-Vector-v0.6.3-Offline.zip'),path)
        with start(pw,path.as_uri(),a,r) as page:
            restore(page,src)
            pilot=Pilot(page,a,r)
            pilot.shot('origin')
            arrival=pilot.leg('surface','pad',[(7500,'reentry')],peaceful=True)
            assert pilot.export()==arrival
        with start(pw,path.as_uri(),a,r) as page:
            restore(page,arrival)
            old,new=map(json.loads,(src,arrival))
            assert all(new['player'][k]==old['player'][k] for k in ['capital','equipment','cargo','vessel','hull'])
            assert new['entries'][:-1]==old['entries'] and new['player']['station']=='pad' and not new['player'].get('berth')
            Pilot(page,a,r).shot('reopened')
        assert not r['errors'] and not r['unexpectedRequests']
        r['status']='PASS'
finally:
    (out/'preflight.json').write_text(json.dumps(r,indent=2)+'\n')
    print(r['status'])
