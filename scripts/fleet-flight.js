// SPDX-License-Identifier: Apache-2.0
// Controlled starting fleets. After each launch the only writes to the
// simulation come from the normal tick. This is not a purchase experiment.
import { strict as assert } from 'node:assert';
import { Vector3, Quaternion } from '../vendor/three/three.core.min.js';
import { createGame, step, HZ } from '../src/sim.js';
import { newV2, transact } from '../src/career.js';
import { ALL_SITES, DISCOVERIES } from '../src/discoveries.js';
import { FLEET } from '../src/fleet.js';
import { PORTS } from '../src/ports.js';

const seed=49619;
const pilots=Object.keys(FLEET);
const start=(hull,station='pad',to=station==='pad'?'outpost':'pad',handling='fv004',density='peaceful')=>{
  const player={...newV2(seed),hull,hp:FLEET[hull].hp,station};
  return createGame(seed,'career',{player,to,density,atmosphere:{handling}});
};

// Feedback pilot, 60 Hz. Up to sixteen pixels per axis at the default
// sensitivity. Brake before a turn and fly slowly through branch chambers.
const mouse=angle=>.002*Math.max(-16,Math.min(16,Math.round(angle/.002)));
const range=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
function steer(g,to,slow){
  const v=new Vector3(...to).sub(new Vector3(...g.pos)).applyQuaternion(new Quaternion(...g.q).invert());
  const d=v.length(),heading=-v.z/d;
  const fast=d>1250&&heading>.96&&!slow;
  step(g,{dx:g.tick%2?0:mouse(Math.atan2(v.x,-v.z)),
    dy:g.tick%2?0:mouse(Math.atan2(v.y,Math.hypot(v.x,v.z))),
    throttle:fast?1:-1,boost:fast&&d>2200});
}
const routes={
  rift:'siding relief depot hub arena escape exit outside',
  iron:'approach entry gate lab archive arena escape exit outside',
  ash:'approach entry gate bend hub stack flue escape exit outside',
  glass:'approach entry gate mine drift hub arena escape exit outside',
  verdant:'approach entry gate bend hub arena cistern weir escape exit outside'
};
function retrieve(hull,id,branch,diagonal=false){
  const site=ALL_SITES[id],home=PORTS[site.port].pos;
  const g=start(hull,site.port);
  const nodes=g.under.facilities[site.region].nodes;
  const legs=branch?routes[site.region].split(' ').map(key=>nodes[key]):[site.pos];
  // The side weir joins north of the moving leaf. Align in the
  // outflow corridor instead of approaching the shutter diagonally.
  if(branch&&site.region==='verdant'&&!diagonal){
    const [x,y,z]=nodes.escape;
    legs[legs.indexOf(nodes.escape)]=[x,y,z-215];
  }
  const high=([x,,z])=>[x,4000,z];
  const route=[high(legs[0]),...legs,high(legs.at(-1)),home];
  let i=0,found,impacts=0,crossings=[];
  while(g.status==='flying'&&g.tick<420*HZ){
    const target=route[i];
    steer(g,target,branch&&i>1&&i<=legs.length);
    for(const e of g.events){
      if(e.type==='discover'&&e.id===id){
        assert(!found);
        found=g.tick;
      }
      if(e.type==='impact')impacts++;
      if(e.type==='portal')crossings.push([e.id,e.entering]);
    }
    if(i<route.length-1&&range(g.pos,target)<75)i++;
  }
  const details=[hull,id,i,g.reason,g.tick,g.pos.map(Math.round),route[i],found,impacts,crossings];
  if(diagonal){
    assert.equal(g.status,'lost',JSON.stringify(details));
    assert.equal(g.reason,'Structure impact');
    assert(found);
    assert.equal(g.career.action,null);
    return {hull,id,route:'weir to escape centre, diagonal',found,contact:g.tick,
      pos:g.pos.map(Math.round),result:g.reason,settled:false};
  }
  assert.equal(g.status,'won',JSON.stringify(details));
  assert.equal(impacts,0,JSON.stringify(details));
  assert(found,JSON.stringify(details));
  assert.deepEqual(crossings,branch?[[site.region+(site.region==='rift'?'/relief':'/entry'),true],
    [site.region+'/exit',false]]:[]);
  const {ok,player,text}=transact(g.captain,g.career.action);
  assert(ok,text);
  assert.equal(player.station,site.port);
  assert.equal(player.discoveries.filter(key=>key===id).length,1);
  assert.equal(player.recovered.filter(key=>key===site.gear).length,1);
  return {hull,id,branch,gear:site.gear,crossings,impacts,found,docked:g.tick};
}

function sky(hull){
  const g=start(hull,'pad','outpost','classic-v1','frontier');
  let ascent=true,hits=0,incoming=0,peak=0,kills=0;
  while(g.tick<2600&&g.status==='flying'){
    if(g.pos[1]>6300)ascent=false;
    const pitch=2*Math.atan2(g.q[0],g.q[3]);
    const dy=g.tick%2?0:mouse((ascent?1.46:0)-pitch);
    step(g,{throttle:1,boost:ascent,fire:true,dy});
    if(g.pos[1]<5200)continue;
    for(const e of g.events){
      if(e.type==='hit'&&!e.ally)hits++;
      if(e.type==='incoming'&&!e.ally)incoming++;
      if(e.type==='destroy'&&e.bounty)kills++;
    }
    peak=Math.max(peak,g.combat.objects.filter(o=>o.air&&o.hp&&o.pos[1]>=5200).length);
  }
  assert(g.status==='flying'&&g.pos[1]>=5200&&peak&&hits&&incoming&&kills,hull);
  return {altitude:Math.round(g.pos[1]),hits,incoming,peak,kills};
}

const pairs={
  'bay-twelve':['kestrel','swift'],
  'freight-eye':['atlas','peregrine'],
  'boiler-loop':['nomad','vindicator'],
  'drift-matrix':['spectre','leviathan'],
  substation:['wraith','sovereign']
};
assert.deepEqual(Object.values(pairs).flat().sort(),pilots.slice().sort());
const counterexample=retrieve('sovereign','substation',true,true);
const recoveries=[];
for(const {id} of Object.values(ALL_SITES)){
  if(DISCOVERIES[id])continue;
  if(!pairs[id])recoveries.push(retrieve('kestrel',id,false));
  else for(const hull of pairs[id])recoveries.push(retrieve(hull,id,true));
}
const patrols=pilots.map(hull=>({hull,...sky(hull)}));
console.log(JSON.stringify({format:'free-vector.fleet-flight.v1',seed,hz:HZ,
  scope:'Simulation with test hulls and ports, synthetic controls only after launch',
  patrols,recoveries,counterexample},null,2));
