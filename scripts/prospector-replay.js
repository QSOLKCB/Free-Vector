// SPDX-License-Identifier: Apache-2.0
// Replay only observed DOM commands. Never use a sampled position, a mining
// result, or a supplied receipt as a simulation input.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';
import {createGame,step} from '../src/sim.js';
import {industrialTraffic} from '../src/industry-traffic.js';
import {restoreGalactic} from '../src/galactic-log.js';
import {command,execute} from '../src/pilot-log.js';

const dir=process.argv[2];
const file=name=>readFileSync(join(dir,name+'.json'),'utf8');
const report=JSON.parse(file('voyage'));
const source=new URL('../evidence/fv-006d/studies/return/surface.json',import.meta.url);
const log=await restoreGalactic(readFileSync(source,'utf8'));
const hash=raw=>new Bun.CryptoHasher('sha256').update(raw).digest('hex');

function replayLeg(name,player,to){
  const leg=report.legs[name];
  const g=createGame(player.seed,'career',{player,to,ascension:true,density:'peaceful',deposit:leg.siteId});
  assert.deepEqual(g.waypoint,leg.departure);
  assert.deepEqual(g.prospect.target,leg.site);
  assert.ok(Number.isInteger(leg.lockTick)&&leg.lockTick>=0&&leg.inputs[0][0]>=leg.lockTick,
    'Unexpected input before pointer capture');
  const keys={KeyW:'throttle',KeyI:'scan',KeyK:'mine',KeyO:'collect',KeyU:'brake',ShiftLeft:'boost'};
  const held={};
  let at=0,observations=0;
  const recorded=[...leg.route,...leg.transfers].sort((a,b)=>a.tick-b.tick);
  while(true){
    let dx=0,dy=0;
    while(leg.inputs[at]?.[0]===g.tick){
      const [,key,x,y]=leg.inputs[at++];
      if(key==='mouse'){
        assert.ok([x,y].every(v=>Number.isInteger(v)&&Math.abs(v)<=160));
        dx+=x;dy-=y;
      }else{
        assert.ok(Object.hasOwn(keys,key)&&typeof x==='boolean'&&!!held[keys[key]]!==x);
        held[keys[key]]=x;
      }
    }
    while(recorded[observations]?.tick===g.tick){
      const m=g.prospect,fix=recorded[observations++];
      assert.ok(Math.hypot(...g.pos.map((n,i)=>n-fix.pos[i]))<1e-5,'Route drift at tick '+g.tick);
      assert.ok(Math.abs(g.speed-fix.speed)<1e-6&&g.status===fix.status&&g.orbit.domain===fix.domain);
      assert.equal(m.target.id,fix.target);
      assert.equal(m.collected,fix.collected);
      assert.equal(m.target.remaining,fix.remaining);
      assert.equal(m.target.scanned,fix.scanned);
      assert.equal(m.fragment?.qty??0,fix.loose);
      assert.equal(m.free,fix.free);
      assert.equal(m.mode,fix.mode);
    }
    if(g.tick===leg.tender.tick){
      const tender=industrialTraffic(g).find(t=>t.id==='tender/'+leg.siteId);
      assert.ok(Math.hypot(...tender.pos.map((n,i)=>n-leg.tender.pos[i]))<1e-5);
    }
    if(g.tick===leg.drone.tick){
      assert.ok(Math.hypot(...g.prospect.drone.pos.map((n,i)=>n-leg.drone.pos[i]))<1e-5);
      assert.deepEqual(g.prospect.fragment,leg.drone.fragment);
    }
    if(g.status!=='flying')break;
    assert.ok(g.tick<30000,'Voyage ran past the flight limit');
    step(g,{...held,throttle:held.throttle?1:0,dx:dx*.002,dy:dy*.002});
  }
  assert.equal(g.status,'won');
  assert.equal(at,leg.inputs.length);
  assert.equal(observations,recorded.length);
  assert.deepEqual(g.career.action,leg.action);
  return g.career.action;
}

for(const [index,obs] of report.receipts.entries()){
  const a=obs.entry.action;
  const ground=log.player.station==='pad';
  const action=a.type==='flight'?replayLeg(ground?'orbital':'surface',log.player,ground?'cinderEast':'pad'):a;
  const {player,receipt}=execute(log,command(action));
  assert.deepEqual(receipt,obs.entry);
  assert.deepEqual(player.industry,obs.industry);
  assert.deepEqual([player.credits,player.hull,player.vessel,player.station,player.markets[player.station].credits],
    [obs.credits,obs.hull,obs.vessel,obs.station,obs.market]);
  log.entries.push(receipt);
  log.player=player;
  const raw=JSON.stringify(log);
  assert.equal(hash(raw),obs.sha256);
  const save=a.type==='flight'?(ground?'orbital':'surface'):
    report.receipts[index+1]?.entry.action.type==='flight'&&!ground?'industrial':null;
  if(save)assert.equal(hash(file(save)),hash(raw));
}
