// SPDX-License-Identifier: Apache-2.0
// Deterministic source replay. Reuse the normal port dispatch to obtain all
// funded manifests. Move the inspection point only, never the docked pilot.
import assert from 'node:assert/strict';
import {Scene} from '../vendor/three/three.module.min.js';
import {newV3,transact} from '../src/career.js';
import {merchantTraffic} from '../src/merchant-traffic.js';
import {merchantView} from '../src/merchant-view.js';
import {networkChart} from '../src/orbital-layout.js';
import {WORLDS} from '../src/worlds.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';
import {evaluateCrossing,obstruction,TRANSIT} from '../src/jump-verify.js';
import {SYSTEMS,mapFrame} from '../src/stellar.js';

export function post(p,action){
  const result=transact(p,action);
  assert.ok(result.ok,result.text);
  return result.player;
}

// A laboratory departure checkpoint, not a credit or hull grant. The
// independent merchant voyage separately reflies the atmospheric approach.
export function departure(seed,active=true){
  let p=post(newV3(seed),{type:'charter'});
  if(active)p=post(p,{type:'merchantCharter'});
  return post(p,{type:'flight',to:'cinderEast',outpost:'cinderEast',kills:0,hp:p.hp,
    ammo:p.ammo.slice(),ticks:18000,lost:false,proof:null});
}

export function actors(){
  const hash=new Bun.CryptoHasher('sha256'),routes=new Set(),worlds=Object.keys(WORLDS);
  const histories=1000,scene=new Scene();
  let checks=0,peak=0,passages=0,instances=0;
  const equal=(a,b)=>{assert.deepEqual(a,b);checks++;};
  const confirm=x=>{assert.ok(x);checks++;};
  for(let n=0;n<histories;n++){
    const seed=(Math.imul(n,2654435761)+49619)>>>0;
    const captain=departure(seed),initial=JSON.stringify(captain);
    const network=networkChart(worlds[n%worlds.length]),[a,b]=network.stations;
    const pos=a.pos.map((x,i)=>(x+b.pos[i])/2);
    const g={captain,network,pos,career:{}},view=merchantView(scene);
    const mesh=scene.children[0];
    const disposed=new Set();
    for(const part of [mesh,mesh.material,mesh.geometry])
      part.addEventListener('dispose',()=>disposed.add(part));
    // Same clock, two cameras, repeated unload/re-entry and paused redraw.
    for(const tick of [0,428,seed%1790,1358,1515,1516,1790,36000].sort((a,b)=>a-b)){
      g.tick=tick;
      const near=merchantTraffic(g);
      equal(near.length,2);
      peak=Math.max(peak,near.length);
      equal(new Set(near.map(r=>r.carrier)).size,near.length);
      for(const row of near){
        const order=captain.merchant.transit.find(s=>s.id===row.id);
        routes.add(row.from);
        equal([row.qty,row.value,row.carrier],[order.qty,order.value,order.carrier]);
        equal(row.phase==='lost',tick>=1516&&order.threat);
        equal(row.phase==='moored',tick>=1790&&!order.threat);
        confirm(row.pos.every(Number.isFinite)&&Math.hypot(...row.vel)<=800+1e-6);
      }
      view.update(g,{effects:true,motion:true});
      instances=Math.max(instances,mesh.count);
      confirm(mesh.count>0&&mesh.count<=48);
      g.pos=[pos[0],pos[1],pos[2]+8000];
      view.update(g,{effects:true,motion:true});
      equal(mesh.count,0);
      equal(merchantTraffic(g),[]);
      g.pos=pos;
      view.update(g,{effects:false,motion:false});
      equal(merchantTraffic(g),near);
      hash.update(JSON.stringify(near));
    }
    view.dispose();
    equal(scene.children.length,0);
    equal(disposed.size,3);
    equal(JSON.stringify(captain),initial);
  }

  // All four directed routes. Independently retest the swept aperture,
  // mapped sample and the receiving manifest against the departure account.
  let p=post(departure(49619),{type:'jumpCharter'});
  for(const to of ['lyra','veil','lyra','reach']){
    const b=createPassage(p,{to,site:null}),m=b.manifest;
    const original=p.jump.transit.find(t=>t.id===b.shipment);
    equal(m.id,original.id);
    equal(m.hull,b.gate.heavy?'longhaul':'titan');
    equal(m.carrier,'carrier:v1/'+m.hull+'/'+m.id);
    const outbound=b.convoy;
    while(b.convoy&&b.tick<740){
      passageTick(b);
      equal(obstruction(SYSTEMS[b.from],{...outbound,radius:m.radius}),null);
    }
    equal(b.convoy,null);
    equal(evaluateCrossing(b.gate,outbound,m.radius,true),'accepted');
    equal(m.gate.pos,outbound.pos);
    equal(m.exit,{tick:b.tick+TRANSIT,...mapFrame(b.gate,outbound)});
    equal(obstruction(SYSTEMS[to],{...m.exit,radius:m.radius}),null);
    while(b.status==='flying'&&b.tick<8500){
      passageTick(b);
      if(b.phase==='arrival'&&b.convoy&&!b.convoy.retired){
        equal(obstruction(SYSTEMS[to],{...b.convoy,radius:m.radius}),null);
        confirm(Math.hypot(...b.convoy.vel)<=800+1e-6);
      }
    }
    equal(b.status,'won');
    confirm(m.moored>b.arrivalTick+2400);
    equal(m.unloaded,m.moored>b.tick);
    equal(b.convoy.retired,true);
    equal(b.convoy.id,original.id);
    equal(b.convoy.hull,m.hull);
    confirm(m.exit.tick<b.arrivalTick);
    const plain={...p};
    delete plain.merchant;
    const legacy=createPassage(plain,{to,site:null});
    while(legacy.status==='flying'&&legacy.tick<8500)passageTick(legacy);
    equal(passageReceipt(b),passageReceipt(legacy));
    p=post(p,{type:'jumpFlight',rev:p.rev,receipt:passageReceipt(b)});
    confirm(!p.jump.transit.some(s=>s.id===original.id));
    hash.update(JSON.stringify([b.tick,m,p.jump.delivered]));
    passages++;
  }
  equal(routes.size,14);
  return {format:'fv.merchant.actors.v1',histories,checks,hash:hash.digest('hex'),peak,instances,
    lanes:routes.size,passages,status:'PASS'};
}

if(import.meta.main)console.log(JSON.stringify(actors(),null,2));
