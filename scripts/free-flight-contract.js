// SPDX-License-Identifier: Apache-2.0
// Run the same cockpit inputs against either tree. No dependency on the
// candidate's sim, AI or world modules when measuring the historical tree.
import {resolve} from 'node:path';

const root=resolve(Bun.argv[2]??resolve(import.meta.dir,'..'));
const {createGame,step,HZ}=await import(resolve(root,'src/sim.js'));
if(HZ!==120)throw Error('Changed simulation clock');
const report={format:'free-vector.free-flight.v1',hz:HZ,seed:49619,flights:[]};
const regions=['rift','iron','ash','glass','verdant'];

function record(mode,start,handling,density,departure){
  const options={start,density,atmosphere:{handling,departure},scenario:'free',approach:false};
  const g=createGame(report.seed,mode,options);
  const trace=new Bun.CryptoHasher('sha256');
  const seen=new Set();
  let peak=0,first=null;
  function frame(){
    const c=g.combat;
    const hostile=c.objects.filter(v=>v.air&&v.hp);
    for(const t of hostile)seen.add(t.id);
    if(hostile.length)first??=g.tick;
    peak=Math.max(peak,hostile.length);
    const plane=t=>[t.id,t.pos,t.vel,t.hp,t.state,t.order];
    trace.update(JSON.stringify([g.tick,g.pos,g.q,g.speed,g.throttle,g.fuel,g.boosting,g.shield,
      c.hull,c.ammo,c.airKills,c.incoming,c.objects.filter(v=>v.air).map(plane),
      c.allies.map(plane),g.living.next,g.living.wave,g.shots,g.events,g.status,g.reason])+'\n');
  }
  frame();
  for(let i=0;i<3600&&g.status==='flying';i++){
    step(g,{throttle:i<600?1:0,dy:i<55?.005:0,boost:i>=540&&i<750,
      yaw:i>=1300&&i<1390?.35:0,roll:i>=1800&&i<1980?.5:0,
      fire:i<300||i>=1030&&i<1210,level:true,assist:true});
    frame();
  }
  report.flights.push({mode,start,handling,density,departure,ticks:g.tick,status:g.status,
    first,peak,observed:seen.size,sha256:trace.digest('hex')});
}
for(const start of regions){
  for(const handling of ['fv004','classic-v1'])record('underworld',start,handling,'frontier','surface');
}
for(const density of ['peaceful','hostile','warzone'])record('underworld','iron','fv004',density,'surface');
for(const departure of ['surface','cloud','upper'])record('living','rift','classic-v1','frontier',departure);
console.log(JSON.stringify(report,null,2));
