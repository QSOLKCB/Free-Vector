// SPDX-License-Identifier: Apache-2.0
// Deterministic probe of the actual renderer buffers, metric plans and contacts.
import assert from 'node:assert/strict';
import {HULLS,segmentHit,shipsContact} from '../src/capital-hulls.js';
import {capitalSkin} from '../src/capital-view.js';
import {ENVELOPES} from '../src/fleet-geometry.js';

const origin=[0,0,0];
const ship=(hull,pos=origin,q=[0,0,0,1])=>({hull,pos,q});
const axes=[0,1,2];
const capitals=Object.keys(HULLS).filter(id=>id!=='fighter'&&id!=='berth');
function corners(box){
  return Array.from({length:8},(_,i)=>axes.map(k=>(i&(1<<k)?box.max:box.min)[k]));
}

function inspect(id){
  const h=HULLS[id],s=ship(id);
  const connected=new Set([h.boxes[0]]);
  for(const a of connected)for(const b of h.boxes){
    if(axes.every(k=>Math.max(a.min[k],b.min[k])<=Math.min(a.max[k],b.max[k])+1e-8))connected.add(b);
  }
  assert.equal(connected.size,h.boxes.length,id+' disconnected structure');
  const vertices=h.boxes.flatMap(corners);
  assert(vertices.every(p=>Math.hypot(...p)<=h.radius+1e-8));
  const span=axes.map(k=>{
    const values=vertices.map(p=>p[k]);
    return +((Math.max(...values)-Math.min(...values)).toFixed(4));
  });
  const {metal,light}=capitalSkin(h);
  const visual=new Set();
  const key=p=>p.map(Math.fround).join(',');
  let error=0;
  for(const skin of [metal,light]){
    const g=skin.geometry;
    const {position,color,uv}=g.attributes;
    assert.equal(position.count,color.count);
    assert.equal(position.count,uv.count);
    assert(g.index.array.every(i=>i<position.count));
    for(let i=0;i<position.count;i++){
      const p=[position.getX(i),position.getY(i),position.getZ(i)];
      if(skin===metal)visual.add(key(p));
      let best=Infinity;
      // L-infinity distance to the closest bounded face of any solid.
      for(const {min,max} of h.boxes){
        let outside=0,face=Infinity;
        for(let k=0;k<3;k++){
          outside=Math.max(outside,min[k]-p[k],p[k]-max[k]);
          face=Math.min(face,Math.abs(p[k]-min[k]),Math.abs(p[k]-max[k]));
        }
        best=Math.min(best,Math.max(outside,face));
        if(best===0)break;
      }
      assert(best<=.00005,id+' floating panel '+p);
      error=Math.max(error,best);
    }
  }
  assert(vertices.every(v=>visual.has(key(v))),id+' unrepresented corner');
  const exposed={};
  for(const {id:part,pos} of h.systems){
    assert(metal.modules.has(part));
    let count=0;
    for(const k of axes)for(const sign of [-1,1]){
      const p=pos.slice();p[k]=sign*2000;
      if(segmentHit(s,p,pos)?.system===part)count++;
    }
    assert(count,id+' hidden target '+part);
    exposed[part]=count;
  }
  for(const {id:mount,kind,pos,normal} of h.mounts){
    assert(!segmentHit(s,pos,pos.map((x,i)=>x+2000*normal[i])),id+' occluded '+mount);
    const base=segmentHit(s,pos,pos.map((x,i)=>x-4*normal[i]));
    assert(base,id+' detached '+mount);
    if(kind==='turret'){
      assert.equal(base.system,mount);
      assert(!segmentHit(s,pos,[pos[0],pos[1],-2000]),id+' blocked tangent '+mount);
    }
  }
  return {spanMetres:span,connectedSolids:connected.size,sockets:h.mounts.length,
    exposedCardinalDirections:exposed,metalTriangles:metal.geometry.index.count/3,
    lightTriangles:light.geometry.index.count/3,largestFaceErrorMicrometres:Math.ceil(error*1e6)};
}

// Independent signed permutations give exact axis-aligned boxes at quarter
// turns. Enumerate all pairs, with no radius, hierarchy or SAT shortcuts.
function quarter(id,n){
  const angle=n*Math.PI/4;
  const boxes=HULLS[id].boxes.map(b=>{
    const points=corners(b).map(([x,y,z])=>[[x,y,z],[z,y,-x],[-x,y,-z],[-z,y,x]][n]);
    return axes.map(k=>[Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))]);
  });
  return {boxes,q:[0,Math.sin(angle),0,Math.cos(angle)]};
}
function oracle(left,right,start,end){
  for(const a of left)for(const b of right){
    let lo=0,hi=1;
    for(const k of axes){
      const min=a[k][0]-b[k][1],max=a[k][1]-b[k][0];
      const speed=end[k]-start[k];
      if(!speed){
        if(start[k]<min||start[k]>max){hi=-1;break}
      }else{
        const t=(min-start[k])/speed,u=(max-start[k])/speed;
        lo=Math.max(lo,Math.min(t,u));
        hi=Math.min(hi,Math.max(t,u));
      }
      if(lo>hi)break;
    }
    if(lo<=hi)return true;
  }
  return false;
}
function sweeps(){
  const ids=Object.keys(HULLS);
  const table=Object.fromEntries(ids.map(id=>[id,[0,1,2,3].map(n=>quarter(id,n))]));
  let seed=0x6c010;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  let contact=0,clear=0;
  for(let i=0;i<1024;i++){
    const a=ids[i%ids.length],b=ids[Math.floor(i/ids.length)%ids.length];
    const A=table[a][Math.floor(random()*4)],B=table[b][Math.floor(random()*4)];
    const r=HULLS[a].radius+HULLS[b].radius;
    const start=axes.map(()=>r*(2*random()-1));
    const end=axes.map(()=>r*(2*random()-1));
    const expected=oracle(A.boxes,B.boxes,start,end);
    const first=ship(a,origin,A.q),second=ship(b,end,B.q);
    assert.equal(shipsContact(first,second,origin,start),expected,'sweep '+i);
    assert.equal(shipsContact(second,first,start,origin),expected,'reverse '+i);
    if(expected)contact++;
    else clear++;
  }
  assert(contact&&clear);
  return {seed:0x6c010,contact,clear,bothOrders:true};
}

function corridors(){
  const out=[];
  for(const [id,admitted] of [['ark',['kestrel','swift','atlas',...Object.keys(ENVELOPES)]],['berth',['shrike','longhaul','resolute']]]){
    const host=ship(id),r=HULLS[id].gate.radius;
    for(const name of admitted){
      const craft=id==='ark'?{...ship('fighter'),airframe:name}:ship(name);
      for(const sign of [-1,1]){
        craft.pos=[0,0,900*sign];
        assert(!shipsContact(host,craft,origin,[0,0,-900*sign]),id+' fouled by '+name);
        craft.pos=[r+30,0,900*sign];
        assert(shipsContact(host,craft,origin,[r+30,0,-900*sign]),id+' missed rail '+name);
      }
    }
    out.push({id,radius:r,craft:admitted,centralPasses:2*admitted.length,railContacts:2*admitted.length});
  }
  return out;
}
console.log(JSON.stringify({models:Object.fromEntries([...capitals,'berth'].map(id=>[id,inspect(id)])),
  quarterTurnSweeps:sweeps(),corridors:corridors()},null,2));
