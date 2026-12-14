// Check the actual seeded spawn and core-to-core lines, including the
// untouched solids. Pilots can leave these lines and still hit terrain.
import { createGame } from '../src/sim.js';
import { boxSweep } from '../src/hull.js';
import { operations } from './combat-replay.js';

const digest=new Bun.CryptoHasher('sha256');
const totals={seeds:1000,departures:0,segments:0,required:0};
function verify(g,points){
  const c=g.combat;
  const ids=[...c.objects,...c.pickups,...g.route].map(o=>o.id);
  if(new Set(ids).size!==ids.length)throw Error('Duplicate identity');
  totals.departures++;
  totals.required+=c.total;
  digest.update(JSON.stringify([g.seed,c.mission,points,ids]));
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(g.terrain.sweep(a,b,32)!==null||boxSweep(g.boxes,a,b,25)!==null)
      throw Error(JSON.stringify([g.seed,g.mode,i,a,b]));
    totals.segments++;
  }
}
for(let seed=0;seed<totals.seeds;seed++){
  for(const mode of operations){
    const g=createGame(seed,mode);
    const targets=g.combat.objects.filter(t=>t.required).map(t=>t.pos);
    const course=[...targets,...g.route.map(r=>r.pos)];
    if(mode==='assault')course.sort((a,b)=>b[2]-a[2]);
    verify(g,[g.pos,...course]);
  }
  for(const start of ['rift','ash','glass','iron','verdant']){
    const g=createGame(seed,'roam',{start});
    const [x,y,z]=g.pos;
    verify(g,[g.pos,[x,y,z-850]]);
  }
}
console.log(JSON.stringify({status:'PASS',...totals,layoutSha256:digest.digest('hex')},null,2));
