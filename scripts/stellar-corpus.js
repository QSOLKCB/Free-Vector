// SPDX-License-Identifier: Apache-2.0
// Independent signed basis projections. An inverse pair alone can hide the
// same sign error in each direction. No production rotation in the oracle.
import assert from 'node:assert/strict';
import {SYSTEMS,gateFor,mapFrame,planRoute} from '../src/stellar.js';
import {WORLDS} from '../src/worlds.js';

const sha=new Bun.CryptoHasher('sha256');
const systems=Object.values(SYSTEMS),gates=systems.flatMap(s=>s.gates);
let seed=0x156e,frameCases=0,routeCases=0,maxPosition=0,maxVelocity=0,maxForward=0;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)*2-1;
const error=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const nose=([x,y,z,w])=>[-2*(x*z+y*w),-2*(y*z-x*w),2*(x*x+y*y)-1];
const norm=v=>Math.hypot(...v);

for(const g of gates){
  const h=gateFor(g.to,g.from);
  assert.equal(g.arrivalId,h.id);
  const [x,,z]=g.normal,[u,,w]=h.normal;
  function transform([a,b,c]){
    const along=x*a+z*c,right=x*c-z*a;
    return [-u*along+w*right,b,-w*along-u*right];
  }
  for(let i=0;i<1000;i++){
    const d=[random()*142,random()*142,random()*142],pos=d.map((v,k)=>g.pos[k]+v);
    const vel=[random()*180,random()*180,random()*180];
    const raw=Array.from({length:4},random),q=raw.map(v=>v/norm(raw));
    const out=mapFrame(g,{pos,vel,q}),back=mapFrame(h,out);
    maxPosition=Math.max(maxPosition,error(out.pos,transform(d).map((v,k)=>v+h.pos[k])),error(pos,back.pos));
    maxVelocity=Math.max(maxVelocity,error(out.vel,transform(vel)),error(vel,back.vel),Math.abs(norm(out.vel)-norm(vel)));
    maxForward=Math.max(maxForward,error(nose(out.q),transform(nose(q))),Math.abs(norm(out.q)-1));
    assert(Math.min(error(back.q,q),error(back.q,q.map(v=>-v)))<1e-12);
    sha.update(JSON.stringify([g.id,out])+'\n');
    frameCases++;
  }
}
assert(maxPosition<1e-7&&maxVelocity<1e-9&&maxForward<1e-12);
let rejected=0,hops=0;
for(let i=0;i<1000;i++){
  let at=0;
  const heavy=i%4===0;
  for(let leg=0;leg<12;leg++){
    const dst=Math.floor((random()+1)*1.5),path=planRoute(systems[at].id,systems[dst].id,heavy);
    if(heavy&&dst===2){
      assert(!path.ok&&path.reason&&path.gates.length===0);
      rejected++;
    }else{
      assert(path.ok);
      assert.equal(path.gates.length,Math.abs(dst-at));
      let cost=0;
      for(const g of path.gates){
        assert.equal(g.from,systems[at].id);
        at+=Math.sign(dst-at);
        assert.equal(g.to,systems[at].id);
        assert(!heavy||g.heavy);
        cost+=g.cost;
        hops++;
      }
      assert.equal(at,dst);
      assert.equal(cost,path.cost);
    }
    sha.update(JSON.stringify([i,leg,dst,at,path.ok,path.cost])+'\n');
  }
  assert.equal(planRoute(systems[at].id,'reach',heavy).cost,0);
  routeCases++;
}
console.log(JSON.stringify({status:'PASS',systems:systems.length,worlds:Object.keys(WORLDS).length,
  connections:gates.length,frameCases,routeCases,hops,rejected,maxPosition,maxVelocity,maxForward,
  sha256:sha.digest('hex')},null,2));
