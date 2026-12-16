// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {colonyStudy} from '../scripts/colony-histories.js';
import {colonyVoyage} from '../scripts/colony-voyage.js';
import {store} from '../scripts/command-voyage.js';
import {transact} from '../src/career.js';
import {journalSlot,reservedLandings,landingBytes} from '../src/fleet-log.js';
import {restoreGalactic,SLOT} from '../src/galactic-log.js';
import {WORLDS} from '../src/worlds.js';
import {layout} from '../src/atlas.js';
import {createWorld} from '../src/terrain.js';
import {buildStructures} from '../src/structures.js';
import {networkFor} from '../src/orbital-layout.js';
import {fitOut} from '../src/enterprise-view.js';
import {catalogue} from '../src/enterprise-registry.js';

test('each installation balances independently',async()=>{
  expect((await colonyStudy(6)).counts).toEqual({mine:1,plant:1,exchange:1,research:1,platform:1,station:1});
});
test('construction fits all 39 host envelopes without moving a solid or aperture',()=>{
  let plots=0;
  function inspect(boxes,id,orbit){
    const before=JSON.stringify(boxes);
    const facilities=Object.fromEntries(catalogue(id).map(f=>[f.id,{...f,condition:100,work:[],queue:[],stock:{},
      modules:[],site:{modules:['core','racks','repair','dock']}}]));
    const visible=fitOut(boxes,{facilities},id,orbit);
    const removed=boxes.filter(b=>!visible.includes(b));
    expect(removed.length).toBe(1);
    const [host]=removed;
    expect(visible.filter(b=>!boxes.includes(b)).every(b=>b.min.every((x,i)=>
      x>=host.min[i]&&b.max[i]<=host.max[i]&&b.max[i]>x))).toBe(true);
    expect(JSON.stringify(boxes)).toBe(before);
    plots++;
  }
  for(const world of Object.values(WORLDS)){
    const sites=layout(49619,64000,world.id).filter(s=>world.ports.includes(s.id));
    const boxes=buildStructures(createWorld(49619,64000,world.id),sites);
    for(const site of sites)inspect(boxes.filter(b=>b.site===site.id),site.id,false);
    for(const port of networkFor(world.id,49619).stations)inspect(port.boxes,port.id,true);
  }
  expect(plots).toBe(39);
  expect([...catalogue('rime'),...catalogue('ione')]).toEqual([]);
});
test('duplicate service, forged title, cut power, and the last construction exit',async()=>{
  const {p,serial,log,reserved:raw}=await colonyVoyage();
  expect(transact(p(),{type:'siteFuel',id:store,serial}).ok).toBe(false);
  const bad=JSON.parse(log.raw);
  bad.player.enterprise.facilities[store].site.owner='other';
  await expect(restoreGalactic(JSON.stringify(bad))).rejects.toThrow();
  const original=JSON.parse(raw).player,slots=reservedLandings(original);
  let data=null,fail=false;
  const limited=journalSlot({getItem:()=>data,setItem:(_,v)=>{if(fail)throw Error('quota');data=v;}},null,
    {SLOT,create:null,previous:[],restore:restoreGalactic,MAX_ENTRIES:original.rev+slots,
      MAX_BYTES:new TextEncoder().encode(raw).length+slots*landingBytes(original)});
  await limited.restore(raw);
  const t=limited.ticket,a={type:'releaseEnterprise'};
  await expect(limited.commit(t,{type:'buildShift',id:store})).rejects.toThrow(/reserved/);
  fail=true;
  await expect(limited.commit(t,a)).rejects.toThrow(/save/);
  expect(data).toBe(raw);
  fail=false;
  const receipt=await limited.commit(t,a);
  expect(await limited.commit(t,a)).toEqual(receipt);
  expect((await restoreGalactic(data)).player.enterprise.facilities[store].stock.truss).toBe(1);
},30000);
