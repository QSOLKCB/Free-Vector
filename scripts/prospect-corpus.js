// SPDX-License-Identifier: Apache-2.0
// Synthetic fixtures at the work site. Travel, the shared flight clock,
// station approach and the return journal have separate packaged checks.
import assert from 'node:assert/strict';
import {depositsFor} from '../src/deposits.js';
import {beginProspecting,prospectTick,visibleFace} from '../src/prospect-flight.js';
import {installDepths} from '../src/depths.js';
import {world,obstacle} from '../src/expedition.js';
import {networkFor} from '../src/orbital-layout.js';
import {stationFor} from '../src/orbit.js';
import {WORLDS} from '../src/worlds.js';
import {boxContact} from '../src/hull.js';

const worlds=Object.keys(WORLDS);
const result={format:'free-vector.prospecting.v1',
  series:'world i mod 7, seed uint32(i * 2654435761), i=0..1007',
  scope:'Generation and synthetic 120 Hz tool histories at exposed faces. No travel or settlement claim.',
  layouts:0,faces:0,histories:0,byWorld:{},byMineral:{},ticks:0,interruptions:0,occluded:0,
  blockedFull:0,partial:0,drone:0,manual:0,repeat:0,cut:0,taken:0,loose:0};
const hash=new Bun.CryptoHasher('sha256');
function geometry(g,s){
  const [x,y,z]=s.pos;
  assert.ok(Object.isFrozen(s)&&Object.isFrozen(s.pos)&&Object.isFrozen(s.normal));
  assert.ok(Number.isSafeInteger(s.initial)&&s.initial>0);
  assert.ok([1,2,3].includes(s.grade));
  assert.equal(g.worldId,s.world);
  assert.equal(g.seed,s.seed);
  assert.ok(Math.abs(1-Math.hypot(...s.normal))<1e-12);
  if(s.domain==='surface'){
    // Reconstruct the triangle independently from its three knots. Test
    // both barycentric inclusion and the 8.5 m radius of the visible ring.
    const i=Math.floor(x/40),j=Math.floor(z/40),a=x-40*i,b=z-40*j;
    assert.ok(Math.min(a,b,(40-a-b)/Math.SQRT2)>8.5);
    const knot=g.terrain.knot;
    const height=((40-a-b)*knot(i,j)+a*knot(i+1,j)+b*knot(i,j+1))/40;
    assert.ok(height>0&&Math.abs(height-y)<1e-7,s.id);
  }else{
    assert.equal(s.domain,'orbit');
    const rock=g.network.rocks.find(r=>r.id===s.id);
    const face=rock.boxes.find(b=>b.min[0]===x||b.max[0]===x);
    assert.equal(face.role,'mineral');
    assert.ok(Math.min(y-face.min[1],face.max[1]-y,z-face.min[2],face.max[2]-z)>15);
    assert.ok(rock.boxes.every(b=>s.normal[0]>0?b.max[0]<=x:b.min[0]>=x));
  }
  // A pilot can brake 490 m above a triangle or inboard of a rock.
  // Verify a 35 m clearance there and reproduce the physical contact just
  // beyond the declared point. Include the wreck and neighbouring bodies.
  const axis=s.domain==='surface'?[0,1,0]:s.normal;
  const fromFace=d=>s.pos.map((v,i)=>v+d*axis[i]);
  const end=fromFace(-1);
  g.pos=fromFace(490);
  assert.equal(obstacle(g,g.pos,g.pos,35),null,s.id);
  assert.ok(visibleFace(g,s),s.id);
  assert.ok(Math.abs(obstacle(g,g.pos,end)-490/491)<1e-8,s.id);
  if(s.domain==='orbit')assert.equal(boxContact(g.boxes,g.pos,end).site,s.id);
  g.pos=fromFace(-1);
  assert.equal(visibleFace(g,s),false);
  result.faces++;
  result.byMineral[s.mineral]=(result.byMineral[s.mineral]??0)+1;
}

function exercise(g,s,i){
  const n=Math.floor(i/16),room=n%5,drone=n%2===0,fast=i%3===0;
  const equipment=[fast?'extractor':'cutter'];
  if(drone)equipment.push('collector');
  const before=n%4===0?1:n%4===1?2:s.initial;
  g.captain={version:3,network:{version:1},rev:17,vessel:'fixture/17',hull:'kestrel',equipment,
    industry:{version:1,spent:{[s.id]:s.initial-before},hold:{}},cargo:{rawore:14-room}};
  g.orbit={};
  g.events=[];
  g.speed=0;
  g.combat={energy:80};
  const axis=s.domain==='surface'?[0,1,0]:s.normal;
  const at=d=>s.pos.map((v,i)=>v+axis[i]*d);
  g.pos=at(490);
  const nose={x:-axis[0],y:-axis[1],z:-axis[2]};
  beginProspecting(g,s.id);
  const m=g.prospect,site=m.sites.find(p=>p.id===s.id);
  const records=JSON.stringify(g.captain);
  assert.equal(m.free,room);
  function run(count,input){
    for(let tick=0;tick<count;tick++){
      g.combat.energy=Math.min(80,g.combat.energy+.15);
      prospectTick(g,nose,input);
      const loose=m.fragment?.qty??0;
      assert.equal(site.remaining+m.collected+loose,before);
      assert.equal(m.free+m.collected,room);
      assert.ok(site.remaining>=0&&m.free>=0&&loose>=0);
    }
    result.ticks+=count;
  }
  const scan={scan:true},mine={mine:true},take={collect:true};
  run(144,scan);
  assert.equal(site.scanned,true);
  // A temporary solid severs a partially completed cut.
  const ticks=fast?120:240;
  run(ticks-1,mine);
  const boxes=g.boxes;
  g.boxes=[{min:at(240).map(v=>v-3),max:at(240).map(v=>v+3)}];
  run(1,mine);
  assert.equal(m.progress,0);
  assert.equal(site.remaining,before);
  g.boxes=boxes;
  if(room){
    result.interruptions++;
    result.occluded++;
    run(ticks,mine);
    assert.equal(m.fragment.qty,Math.min(before,3));
    const fragment=m.fragment;
    run(71,take);
    g.pos=at(980);
    run(1,take);
    assert.equal(m.progress,0);
    assert.equal(m.fragment,fragment);
    assert.equal(m.collected,0);
    result.interruptions++;
    g.pos=at(490);
    run(72,drone?{}:take);
    assert.equal(m.collected,Math.min(room,before,3));
    assert.equal(m.lots[0].id,s.id);
    assert.equal(m.lots[0].taken,m.collected);
    assert.equal(m.lots[0].cut,Math.min(before,3));
    if(m.fragment)result.partial++;
    result[drone?'drone':'manual']++;
  }else{
    assert.equal(m.lots.length,0);
    result.blockedFull++;
  }
  const final=JSON.stringify([m.lots,m.fragment,m.collected,m.free,site.remaining]);
  run(88,take);
  assert.equal(JSON.stringify([m.lots,m.fragment,m.collected,m.free,site.remaining]),final);
  assert.equal(JSON.stringify(g.captain),records);
  hash.update(final);
  result.cut+=before-site.remaining;
  result.taken+=m.collected;
  result.loose+=m.fragment?.qty??0;
  result.repeat++;
  result.histories++;
}
for(let i=0;i<1008;i++){
  const worldId=worlds[i%7],seed=Math.imul(i,2654435761)>>>0;
  const sites=depositsFor(worldId,seed),network=networkFor(worldId,seed);
  assert.equal(sites.length,16);
  assert.equal(new Set(sites.map(s=>s.id)).size,16);
  assert.equal(sites.filter(s=>s.domain==='orbit').length,12);
  const g={seed,worldId,network,...world(seed,64000,worldId)};
  installDepths(g);
  g.boxes=Object.freeze([...g.boxes,...stationFor(worldId).boxes,...network.boxes]);
  for(const s of sites)geometry(g,s);
  hash.update(JSON.stringify(sites.map(({id,initial,grade,mineral})=>[id,initial,grade,mineral])));
  exercise(g,sites[i%16],i);
  exercise(g,sites[(i+9)%16],i+1008);
  result.byWorld[worldId]=(result.byWorld[worldId]??0)+1;
  result.layouts++;
}
assert.equal(result.cut,result.taken+result.loose);
assert.ok(result.layouts>=1000&&result.manual+result.drone>=1000);
console.log(JSON.stringify({...result,identityAndHistorySha256:hash.digest('hex')},null,2));
