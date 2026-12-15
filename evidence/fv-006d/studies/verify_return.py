"""Independently verify the captured re-entry against the Capital Fleet source tree."""
from pathlib import Path
from hashlib import sha256
import sys, json
from verify_network import verify_leg, balance, check
folder=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent/'return'
r=json.loads((folder/'preflight.json').read_bytes())
source=Path('evidence/fv-006c/voyages/fighter.json')
target=folder/'surface.json'
def digest(f):
    return sha256(f.read_bytes()).hexdigest()
check(digest(source)==r['source'] and digest(target)==r['journals']['surface'],'journals')
check(r['zipSha256']==digest(Path('dist/Free-Vector-v0.6.3-Offline.zip'))==
      'd70c8ee86f6efdf82047e92f7c9cdafe012c29eba25557c1329f8b49f3295e4e','package')
check(r['offline'] and r['status']=='PASS' and not r['errors'] and not r['unexpectedRequests'],'offline')
a,b=map(lambda p:json.loads(p.read_bytes()),(source,target))
check(b['id']==a['id'] and b['entries'][:-1]==a['entries'],'retained history')
check(set(r['screenshots'])=={'origin.jpg','reentry.jpg','reopened.jpg'} and
      all(digest(folder/f)==sha for f,sha in r['screenshots'].items()),'screenshots')
old,new=a['player'],b['player']
check(old['rev']==377 and new['rev']==378 and b['entries'][-1]['id']==b['id']+'/378','revision')
check(old['capital']==new['capital'] and new['capital']['active'] is None and
      old['station']=='cinderEast' and old['credits']==new['credits']==242525,'assets')
check(balance(old)==balance(new),'account balances')
leg=r['legs']['surface']
verify_leg('return',leg,b['entries'][-1],old,new)
print(json.dumps(dict(status='PASS',zipSha256=r['zipSha256'],source=r['source'],
  result=digest(target),berths=[old['station'],new['station']],revisions=[old['rev'],new['rev']],
  originalEntries=len(a['entries']),ticks=leg['last']['tick'],domains=leg['domains'],screens=len(r['screenshots']),
  capital=new['capital'],credits=new['credits'],vessel=new['vessel'],accounts=balance(new)),indent=2))
