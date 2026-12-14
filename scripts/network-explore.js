// SPDX-License-Identifier: Apache-2.0
// These pilots start at an exchange fixture. All subsequent changes of
// position, cargo, bank balance or destination go through flight and orders.
import assert from 'node:assert/strict';
import {newV3,transact,offers} from '../src/career.js';
import {createGame,step} from '../src/sim.js';
import {WORLDS} from '../src/worlds.js';
import {steer} from './ascension-flight.js';

function order(p,a){
  const r=transact(p,a);
  assert(r.ok,r.text);
  return r.player;
}
function pilot(world){
  const p=order(newV3(49619),{type:'charter'});
  p.world=world;
  p.station=world+'West';
  p.berth={domain:'orbit',id:p.station};
  return p;
}
function fly(p,kind){
  const world=p.world;
  const target=world+(p.station.endsWith('West')?'East':'West');
  if(kind){
    const m=offers(p).find(m=>m.kind===kind);
    assert(m);
    p=order(p,{type:'accept',id:m.id});
  }
  const g=createGame(p.seed,'career',{player:p,ascension:true,to:target,density:'peaceful'});
  const [ark,lens]=g.network.sites,field=g.network.field;
  const path=kind?(g.career.field?[g.career.field.pos]:[]):[
    [field.pos[0],23500,field.pos[2]-8800],ark.pos,
    [field.pos[0],23500,field.pos[2]+8700],lens.pos
  ];
  path.push(g.career.dock.pos);
  const flight={world,task:kind??'freelance',from:p.station,to:target,events:[]};
  let i=0;
  for(;g.tick<36000&&g.status==='flying';){
    const target=path[i],c=steer(g,target);
    if(kind==='patrol')c.fire=true;
    if(target===lens.pos&&Math.hypot(...g.pos.map((x,j)=>x-target[j]))<2500){
      c.boost=false;
      c.throttle=-1;
    }
    step(g,c);
    if(i<path.length-1&&Math.hypot(...g.pos.map((x,j)=>x-target[j]))<115)i++;
    for(const e of g.events)if(['checkpoint','discover','won','destroy'].includes(e.type))flight.events.push([g.tick,e.type,e.id]);
  }
  const detail=JSON.stringify([world,kind,g.tick,g.pos,g.reason,i,flight.events]);
  assert(g.status==='won'&&g.career.action.to===target,detail);
  const end=order(p,g.career.action);
  assert.equal(end.station,target);
  assert(!transact(end,g.career.action).ok);
  if(kind){
    assert(!end.mission&&end.stats.missions===p.stats.missions+1);
    assert.equal(end.credits-p.credits,p.mission.reward);
    if(kind==='patrol')assert(g.combat.airKills>0);
  }else{
    assert.deepEqual(end.discoveries,[ark.id,lens.id],detail);
    assert.equal(end.credits-p.credits,p.discoveries.length?0:1420);
  }
  return [end,{...flight,ticks:g.tick,reward:end.credits-p.credits}];
}

const legs=[];
for(const world of Object.keys(WORLDS)){
  const p=pilot(world),[end,first]=fly(p);
  legs.push(first,fly(end)[1]);
  for(const kind of ['salvage','survey','patrol','courier'])legs.push(fly(p,kind)[1]);
}
console.log(JSON.stringify({status:'PASS',scope:'Seed 49619. Synthetic starting berth. Physics ticks using controller-neutral mouse commands. Peaceful except an explicit patrol target.',legs},null,2));
