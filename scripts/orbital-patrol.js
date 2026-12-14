// SPDX-License-Identifier: Apache-2.0
// bun scripts/orbital-patrol.js > evidence/fv-006a/patrol.json
// A fresh standard Kestrel flies the real, populated orbital approach and
// return. No fixture placement, manual damage, respawns or save edits.
import { strict as assert } from 'node:assert';
import { createGame, step } from '../src/sim.js';
import { newV3, transact } from '../src/career.js';
import { ORBIT_FLOOR } from '../src/orbit.js';
import { WORLDS } from '../src/worlds.js';
import { boxSweep } from '../src/hull.js';

const seed=49619, input={throttle:1,boost:true,fire:true};
const report={format:'free-vector.orbital-patrol.v1',seed,input,density:'frontier',routes:[]};
function commit(player,action){
  const result=transact(player,action);
  assert(result.ok,result.text);
  return result.player;
}

function leg(player,to,handling){
  const g=createGame(seed,'career',{player,to,density:report.density,atmosphere:{handling},ascension:true});
  const c=g.combat, o=g.orbit, revision=player.rev;
  const killed=new Set(), pending=new Set(), names=new Map(), seenShots=new Map();
  const summary={world:player.world,handling,to,domains:[o.domain],threats:0,friends:0,shuttles:0,
    firstOrbitalShot:null,firstRaiderAttack:null,firstEscortShot:null,firstOrbitalKill:null,
    firstOrbitalWreck:null,lowShield:g.shield,maxInbound:0,maxOutgoing:0};
  const prefix='apex:v1:'+seed+'/'+player.world+'/';
  const first=key=>{summary[key]??=g.tick;};
  while(g.tick<12000&&g.status==='flying'){
    step(g,input);
    assert.equal(g.captain.rev,revision);
    summary.lowShield=Math.min(summary.lowShield,g.shield);
    summary.maxInbound=Math.max(summary.maxInbound,c.incoming.length);
    summary.maxOutgoing=Math.max(summary.maxOutgoing,g.shots.length);
    assert(g.shots.length<=48&&c.incoming.length<=32);
    const shots=new Set();
    for(const b of [...g.shots,...c.incoming]){
      assert(b.id&&!shots.has(b.id));
      shots.add(b.id);
      if(seenShots.has(b.id))assert.equal(b,seenShots.get(b.id));
      else seenShots.set(b.id,b);
    }
    const foes=c.objects.filter(t=>t.air&&t.hp), allies=c.allies.filter(t=>t.hp);
    assert(foes.length<=4&&allies.length<=8);
    for(const t of [...foes,...allies]){
      assert(!killed.has(t.id));
      if(names.has(t.id))assert.equal(names.get(t.id),t);
      else names.set(t.id,t);
      if(t.pos[1]<ORBIT_FLOOR)continue;
      assert.equal(boxSweep(o.station.boxes,t.previous??t.pos,t.pos,t.radius),null);
      assert(t.vel.every(Number.isFinite));
    }
    for(const event of g.events){
      if(event.type==='domain')summary.domains.push(event.to);
      if(event.type==='incoming'){
        assert(!killed.has(event.source));
        if(event.source.startsWith(prefix)){
          if(event.ally)first('firstEscortShot');
          else if(event.target.endsWith('/launch'))first('firstRaiderAttack');
          else if(event.target==='player'&&event.pos[1]>=ORBIT_FLOOR)first('firstOrbitalShot');
        }
      }
      if(event.type==='destroy'){
        assert(!killed.has(event.id));
        killed.add(event.id);
        if(event.bounty&&event.id.startsWith(prefix)&&event.pos[1]>=ORBIT_FLOOR)first('firstOrbitalKill');
      }
      if(event.type==='pickup'&&event.wreck){
        assert(!pending.has(event.wreck));
        pending.add(event.wreck);
        if(event.wreck.startsWith('wreck:'+prefix)&&event.pos[1]>=ORBIT_FLOOR)first('firstOrbitalWreck');
      }
    }
  }
  for(const t of names.values())if(t.id.startsWith(prefix)){
    if(t.kind==='cargo')summary.shuttles++;
    else if(t.ally)summary.friends++;
    else summary.threats++;
  }
  assert.equal(g.status,'won',g.reason);
  assert(summary.firstOrbitalShot&&summary.firstOrbitalKill&&summary.firstOrbitalWreck);
  assert(summary.shuttles&&summary.friends&&summary.threats);
  assert.equal(g.career.events.filter(e=>e.kind==='salvage').length,pending.size);
  for(const subject of pending){
    assert(killed.has(subject.slice('wreck:'.length)));
    assert(g.career.events.some(e=>e.id==='v1/'+revision+'/salvage/'+subject));
  }
  const next=commit(player,g.career.action);
  assert.equal(next.berth?.id??next.station,to==='orbit'?o.station.id:to);
  summary.ticks=g.tick;
  summary.killCount=next.stats.kills-player.stats.kills;
  summary.loggedWrecks=pending.size;
  summary.creditsEarned=next.credits-player.credits;
  report.routes.push(summary);
  return next;
}
for(const [world,{hub}] of Object.entries(WORLDS)){
  const fresh=newV3(seed);
  const captain=world==='cinder'?fresh:commit(fresh,{type:'transfer',id:world});
  const handling=world==='cinder'?['fv004','classic-v1']:['fv004'];
  for(const profile of handling)leg(leg(captain,'orbit',profile),hub,profile);
}
assert(report.routes.some(r=>r.firstRaiderAttack&&r.firstEscortShot));
console.log(JSON.stringify(report,null,2));
